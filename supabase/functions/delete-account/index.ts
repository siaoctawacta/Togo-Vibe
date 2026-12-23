// Deletes the caller's own account. Their profile, saved places and reviews go
// with it (on delete cascade). Runs on Supabase Edge Functions (Deno), which
// provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The service key stays here.
import { createClient } from 'npm:@supabase/supabase-js@2.121';

// The web build calls this from the browser, which asks permission first.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const reply = (status: number, body: { ok: true } | { error: string }) =>
  Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });

  const jwt = req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!jwt) return reply(401, { error: 'Not signed in' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // The account to delete comes from the verified session, never from the request body.
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user) return reply(401, { error: 'Not signed in' });

  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) {
    console.error('delete-account failed:', deleteError.message);
    return reply(500, { error: 'Could not delete the account' });
  }
  return reply(200, { ok: true });
});
