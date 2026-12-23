// Applies the accounts migration to an in-memory Postgres (PGlite) with a stub of
// Supabase's auth schema and roles, then checks the rules the app relies on.
// Run with: npm run check:db
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';

const MIGRATION = new URL('../../supabase/migrations/20261223000000_accounts.sql', import.meta.url);

const AMA = '11111111-1111-1111-1111-111111111111';
const KOFI = '22222222-2222-2222-2222-222222222222';
const ESI = '33333333-3333-3333-3333-333333333333';

// Postgres error codes, so a statement cannot "fail" for the wrong reason.
const DENIED = '42501'; // missing privilege or row-level security
const CHECK_VIOLATION = '23514';

// Like Supabase, new tables in public are open to the API roles by default, so
// the migration's own revokes and policies are what gets tested.
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role supabase_auth_admin nologin;

  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

  grant usage on schema public, auth to anon, authenticated, supabase_auth_admin;
  grant select, insert, delete on auth.users to supabase_auth_admin;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

const db = new PGlite();

const rows = async (sql) => (await db.query(sql)).rows;
const affected = async (sql) => (await db.query(sql)).affectedRows;
const fails = (sql, code) => assert.rejects(db.query(sql), { code }, `expected error ${code}: ${sql}`);

async function as(role, userId, run) {
  await db.exec(`set role ${role}; set request.jwt.claim.sub = '${userId}';`);
  try {
    await run();
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
}

async function main() {
  await db.exec(SUPABASE_STUB);
  await db.exec(await readFile(MIGRATION, 'utf8'));

  // Sign-up: Supabase's auth role inserts the user; the trigger creates the profile.
  await as('supabase_auth_admin', '', () =>
    db.exec(`insert into auth.users values
      ('${AMA}', '{"full_name":"Ama"}'),
      ('${KOFI}', '{"name":"Kofi"}'),
      ('${ESI}', null)`),
  );
  assert.deepEqual(await rows('select display_name, role from public.profiles order by id'), [
    { display_name: 'Ama', role: 'user' },
    { display_name: 'Kofi', role: 'user' },
    { display_name: '', role: 'user' },
  ]);

  await as('authenticated', KOFI, async () => {
    await db.exec(`insert into public.favorites (user_id, key) values ('${KOFI}', 'place:koutammakou')`);
    await db.exec(`insert into public.reviews (user_id, id, rating) values ('${KOFI}', 'r1', 4)`);
  });

  await as('authenticated', AMA, async () => {
    // Own data: full access.
    await db.exec(`insert into public.favorites (user_id, key) values ('${AMA}', 'place:koutammakou')`);
    await db.exec(`insert into public.reviews
      (user_id, id, target_type, target_id, rating, comment, lang, date)
      values ('${AMA}', 'r1', 'place', 'koutammakou', 5, 'Superbe', 'fr', '2026-12-23')`);
    assert.equal(await affected(`update public.reviews set rating = 3 where id = 'r1'`), 1);
    assert.equal(
      await affected(`update public.profiles set display_name = 'Ama K.', lang = 'fr',
        settings = '{"currency":"XOF"}', member_since = '2026-12-23', app_rating = 5,
        rated_at = '2026-12-23', updated_at = now() where id = '${AMA}'`),
      1,
    );
    await fails(`insert into public.reviews (user_id, id, rating) values ('${AMA}', 'r2', 6)`, CHECK_VIOLATION);

    // Other people's data: invisible and untouchable.
    for (const table of ['favorites', 'reviews']) {
      assert.deepEqual(await rows(`select distinct user_id from public.${table}`), [{ user_id: AMA }]);
      assert.equal(await affected(`delete from public.${table} where user_id = '${KOFI}'`), 0);
    }
    assert.deepEqual(await rows('select id from public.profiles'), [{ id: AMA }]);
    assert.equal(await affected(`update public.reviews set rating = 1 where user_id = '${KOFI}'`), 0);
    assert.equal(await affected(`update public.profiles set display_name = 'x' where id = '${KOFI}'`), 0);
    await fails(`insert into public.favorites (user_id, key) values ('${KOFI}', 'place:kpalime')`, DENIED);
    await fails(`insert into public.reviews (user_id, id, rating) values ('${KOFI}', 'r2', 1)`, DENIED);
    await fails(`update public.favorites set user_id = '${KOFI}'`, DENIED);
    await fails(`update public.reviews set user_id = '${KOFI}', id = 'moved'`, DENIED);

    // The role is out of reach, and so are other ways around it.
    await fails(`update public.profiles set role = 'admin' where id = '${AMA}'`, DENIED);
    await fails(`delete from public.profiles where id = '${AMA}'`, DENIED);
    await fails(`insert into public.profiles (id, role) values ('${AMA}', 'admin')`, DENIED);
    await fails('truncate public.favorites', DENIED);
  });

  // The statements the app's sync sends through PostgREST (src/sync/remote.ts), in the same
  // shapes: upserts on the primary keys, the profile update with its columns, deletes by key.
  await checkClientStatements();

  await as('anon', '', async () => {
    for (const table of ['profiles', 'favorites', 'reviews']) {
      await fails(`select * from public.${table}`, DENIED);
    }
  });

  // Deleting the account removes everything it owned, and nothing else.
  await as('supabase_auth_admin', '', () => db.exec(`delete from auth.users where id = '${AMA}'`));
  for (const [table, column, left] of [
    ['profiles', 'id', [KOFI, ESI]],
    ['favorites', 'user_id', [KOFI]],
    ['reviews', 'user_id', [KOFI]],
  ]) {
    const found = await rows(`select ${column} as id from public.${table} order by 1`);
    assert.deepEqual(found.map((r) => r.id), left, table);
  }
}

/** favorites.upsert(rows, { onConflict: 'user_id,key', ignoreDuplicates: true }) */
const saveFavorites = (userId, keys) =>
  db.query(
    `insert into public.favorites (user_id, key, created_at)
     select $1::uuid, k, now() from unnest($2::text[]) as k
     on conflict (user_id, key) do nothing`,
    [userId, keys],
  );

/** reviews.upsert(rows, { onConflict: 'user_id,id' }): PostgREST sets every column it sends. */
const REVIEW_COLUMNS = ['user_id', 'id', 'target_type', 'target_id', 'rating', 'comment', 'lang', 'date'];
const saveReview = (userId, id, rating, comment) =>
  db.query(
    `insert into public.reviews (${REVIEW_COLUMNS.join(', ')})
     values ($1, $2, 'place', 'fazao', $3, $4, 'fr', '2026-12-23')
     on conflict (user_id, id) do update set ${REVIEW_COLUMNS.map((c) => `${c} = excluded.${c}`).join(', ')}`,
    [userId, id, rating, comment],
  );

/** profiles.update({...}).eq('id', uid).select('id') */
const saveProfile = (id) =>
  db.query(
    `update public.profiles set lang = 'fr', settings = '{"currency":"USD"}'::jsonb, member_since = '2025-03-01',
       app_rating = 4, rated_at = '2026-12-23', updated_at = now()
     where id = $1 returning id`,
    [id],
  );

/** .delete().eq('user_id', uid).filter(column, 'in', list) */
const deleteRows = (table, column, userId, values) =>
  db.query(`delete from public.${table} where user_id = $1 and ${column} = any($2::text[])`, [userId, values]);

async function checkClientStatements() {
  await as('authenticated', AMA, async () => {
    // Own rows: a first push, then the same push again (a retry) changes nothing.
    for (let i = 0; i < 2; i++) await saveFavorites(AMA, ['place:fazao', 'place:koutammakou']);
    assert.deepEqual(
      (await rows(`select key from public.favorites where user_id = '${AMA}' order by key`)).map((r) => r.key),
      ['place:fazao', 'place:koutammakou'],
    );
    await saveReview(AMA, 'r9', 4, 'Bien');
    await saveReview(AMA, 'r9', 5, 'Superbe');
    // Kofi also has a review r1: Ama's r1 is another row, and his is untouched.
    await saveReview(AMA, 'r1', 2, 'Moyen');
    assert.deepEqual(await rows(`select rating, comment, status from public.reviews where id = 'r9'`), [
      { rating: 5, comment: 'Superbe', status: 'pending' },
    ]);
    assert.deepEqual((await saveProfile(AMA)).rows, [{ id: AMA }]);
    assert.equal((await deleteRows('favorites', 'key', AMA, ['place:fazao'])).affectedRows, 1);
    assert.equal((await deleteRows('reviews', 'id', AMA, ['r9'])).affectedRows, 1);

    // Someone else's rows: refused, or nothing reached.
    await assert.rejects(saveFavorites(KOFI, ['place:kpalime']), { code: DENIED });
    await assert.rejects(saveReview(KOFI, 'r1', 1, 'Hacked'), { code: DENIED });
    assert.deepEqual((await saveProfile(KOFI)).rows, []);
    assert.equal((await deleteRows('favorites', 'key', KOFI, ['place:koutammakou'])).affectedRows, 0);
    assert.equal((await deleteRows('reviews', 'id', KOFI, ['r1'])).affectedRows, 0);
  });

  // Kofi's rows are as he left them.
  assert.deepEqual(await rows(`select key from public.favorites where user_id = '${KOFI}'`), [{ key: 'place:koutammakou' }]);
  assert.deepEqual(await rows(`select id, rating, comment from public.reviews where user_id = '${KOFI}'`), [
    { id: 'r1', rating: 4, comment: null },
  ]);
  assert.deepEqual(await rows(`select lang from public.profiles where id = '${KOFI}'`), [{ lang: null }]);
}

try {
  await main();
  console.log('migration OK');
} catch (error) {
  console.error(`migration check FAILED: ${error.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
