// Shared by api/og.js and api/challenge.js: read and clean the score params from a share link.
export const MODE_NAME = { classic: 'Classic', strikes: '3 Strikes', trial: 'Time Trial', flash: 'Flash', h2h: 'Head to Head', duel: 'Survival Duel', flashvs: 'Flash Duel', race: 'Profit Race', royale: 'Battle Royale', trivia: 'Trivia', party: 'Trivia Party' };
export const SEEDED = { classic: 1, strikes: 1, trial: 1, flash: 1 };
const int = (v, max) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0 };
export function readScore(q, mode) {
  const m = MODE_NAME[mode] ? mode : 'classic';
  const name = (q.get('n') || 'A trader').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'A trader';
  const g = /^[SABCD]$/.test(q.get('g') || '') ? q.get('g') : '';
  const calls = (q.get('q') || '').replace(/[^01]/g, '').slice(0, 40);
  return { m, mode: MODE_NAME[m], name, s: int(q.get('s'), 99999), r: int(q.get('r'), 99), o: int(q.get('o'), 99999), of: int(q.get('of'), 100) || 100, g, calls };
}
const nf = n => n.toLocaleString('en-US');
// Headline and big stat for the card and the link preview title.
export function lines(x) {
  if (x.m === 'royale') return { big: `#${x.s}`, small: `of ${x.of}`, head: x.s === 1 ? `${x.name} won Battle Royale` : `${x.name} finished #${x.s} of ${x.of}`, ask: 'Can you outlast me?' };
  if (x.m === 'race') return { big: `$${nf(x.s)}`, small: 'from $10,000', head: `${x.name} finished a Profit Race with $${nf(x.s)}`, ask: 'Come race me.' };
  if (x.m === 'h2h' || x.m === 'flashvs' || x.m === 'duel') return { big: `${nf(x.s)}`, small: x.m === 'duel' ? 'right calls' : 'points', head: `${x.name} won ${x.mode}`, ask: 'Come take me on.' };
  if (x.m === 'strikes') return { big: nf(x.s), small: 'right calls', head: `${x.name} made ${x.s} right calls before 3 strikes`, ask: 'Same charts. Beat me?' };
  if (x.m === 'trial') return { big: nf(x.s), small: 'in 60 sec', head: `${x.name} made ${x.s} right calls in 60 seconds`, ask: 'Same charts. Beat me?' };
  if (x.m === 'trivia' || x.m === 'party') return { big: `${x.r}/10`, small: 'right', head: `${x.name} got ${x.r}/10 in ${x.mode}`, ask: 'Think you know markets?' };
  const n = x.calls.length || 10;
  return { big: nf(x.s), small: 'points', head: `${x.name} called ${x.r}/${n} charts`, ask: 'Same charts. Beat me?' };
}
