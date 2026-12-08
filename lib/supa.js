const URL_ = () => process.env.SUPABASE_URL;
const SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY;

// Returns the signed-in Supabase user for a browser access token, or null.
export async function userFromToken(token) {
  if (!token) return null;
  const r = await fetch(`${URL_()}/auth/v1/user`, {
    headers: { apikey: SERVICE(), Authorization: `Bearer ${token}` },
  });
  if (!r.ok) return null;
  return r.json();
}

// PostgREST call with the service key (bypasses row level security; server only).
export async function db(path, init = {}) {
  const r = await fetch(`${URL_()}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE(),
      // legacy service_role keys are JWTs and go in Authorization too; new sb_secret_ keys only go in apikey
      ...(SERVICE().startsWith('eyJ') ? { Authorization: `Bearer ${SERVICE()}` } : {}),
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}
