import { db } from './supa.js';

// Accounts allowed to use the owner tools. Set OWNER_EMAILS in Vercel (comma separated)
// to change the list without a code change.
// The site's own support address always counts: only the person who runs the mailbox can sign in with it.
const ALWAYS = ['support@longorshort.win'];

export function isOwner(user) {
  const list = (process.env.OWNER_EMAILS || '')
    .split(',').concat(ALWAYS).map(s => s.trim().toLowerCase()).filter(Boolean);
  const email = (user?.email || '').toLowerCase();
  return !!email && list.includes(email);
}

// Also true for an account that already used the owner tools on production: those rows ("owner_...") can only be
// written by the server after the check above. It lets preview builds know the owner without a second copy of the list.
export async function ownerCheck(user) {
  if (!user?.id) return false;
  if (isOwner(user)) return true;
  try { return (await db(`purchases?select=id&user_id=eq.${user.id}&id=like.owner_*&amount_cents=eq.0&limit=1`)).length > 0; }
  catch (e) { return false; }
}
