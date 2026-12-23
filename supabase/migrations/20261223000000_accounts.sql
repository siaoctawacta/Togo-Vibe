-- TogoPulse user accounts: profiles, saved places and reviews.
-- Each user reads and writes only their own rows. The 'admin' role is reserved
-- for the dashboard. `npm run check:db` checks these rules.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  lang text,
  settings jsonb not null default '{}',
  member_since date,
  app_rating smallint,
  rated_at date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.favorites (
  user_id uuid references auth.users (id) on delete cascade,
  -- The app's FavoriteKey, e.g. 'place:koutammakou'.
  key text,
  created_at timestamptz default now(),
  primary key (user_id, key)
);

create table public.reviews (
  user_id uuid references auth.users (id) on delete cascade,
  id text,
  target_type text,
  target_id text,
  rating smallint check (rating between 1 and 5),
  comment text,
  lang text,
  date date,
  status text default 'pending',
  created_at timestamptz default now(),
  primary key (user_id, id)
);

-- Privileges. Supabase may grant everything on new tables to the API roles, so
-- start from nothing. Revoking UPDATE on one column does not override a grant on
-- the whole table: list the columns a user may change, without `role`.
revoke all on public.profiles, public.favorites, public.reviews from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, lang, settings, member_since, app_rating, rated_at, updated_at)
  on public.profiles to authenticated;
grant select, insert, update, delete on public.favorites, public.reviews to authenticated;

-- Row-level security.
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;
alter table public.reviews enable row level security;

-- Profiles are created by the trigger below and removed with the account, so
-- there is no insert or delete policy.
create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Own favorites" on public.favorites
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Own reviews" on public.reviews
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Every new account gets a profile, named after Google or Apple when they say.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
