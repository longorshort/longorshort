// Accounts allowed to use the owner tools. Set OWNER_EMAILS in Vercel (comma separated)
// to change the list without a code change.
const DEFAULT_OWNERS = [];

export function isOwner(user) {
  const list = (process.env.OWNER_EMAILS || DEFAULT_OWNERS.join(','))
    .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const email = (user?.email || '').toLowerCase();
  return !!email && list.includes(email);
}
