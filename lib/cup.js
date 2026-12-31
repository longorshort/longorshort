// Weekly Cup: 10 charts a day, the same for everyone, dealt and scored on the server.
// A week runs Monday 00:00 UTC to the next Monday, the same week the game uses for clans.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

export const ROUNDS = 10, LIMIT = 15, BEST_DAYS = 3;
export const PRIZES = [50000, 25000, 25000, 25000, 25000, 5000, 5000, 5000, 5000, 5000];
const DAY = 864e5;
export const GRACE = 6;              // seconds for the last reveal and the network before the server's clock counts
export const CLOSE_LAG = 5 * 60e3;   // a run started just before midnight can still finish

export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const weekOf = (t = Date.now()) => Math.floor((t / DAY + 3) / 7);
export const weekStart = w => (w * 7 - 3) * DAY;
export const weekEnd = w => weekStart(w + 1);
export const dayEnd = day => Date.parse(day) + DAY;

export const points = (ok, dt) => ok ? 100 + Math.max(0, Math.round(100 * (1 - dt / 10))) : 0;

// Decide one call. `elapsed` is the server's own clock since the chart was dealt, so a claimed
// time can't be much faster than what really passed.
export function judge(ans, dir, claimed, elapsed) {
  const c = Number.isFinite(claimed) ? claimed : LIMIT;
  const dt = Math.round(Math.max(.3, c, elapsed - GRACE) * 100) / 100;
  const ok = dt <= LIMIT + .5 && (dir === 'long' || dir === 'short') && dir === ans;
  return { ok, dt: Math.min(LIMIT, dt), pts: points(ok, dt) };
}

/* ---------- charts ---------- */
let DATA;
// Same format and unpacking as decode() in index.html
function decode(t) {
  const dy = [], brk = new Set(t.b), M = t.m || 100;
  let c = 0, tm = Date.parse(t.d + 'T00:00:00Z');
  for (let i = 0; i < t.c.length; i++) {
    c += t.c[i]; tm += (+t.g[i]) * DAY;
    dy.push({ o: (c + t.o[i]) / M, h: (c + t.h[i]) / M, l: (c + t.l[i]) / M, c: c / M, v: t.v[i] + 1, t: tm, b: brk.has(i) });
  }
  const wk = []; let cur = null, key = -1;
  for (const d of dy) {
    const k = Math.floor((d.t / DAY + 3) / 7);
    if (k !== key) { key = k; cur = { ...d }; wk.push(cur) }
    else { cur.h = Math.max(cur.h, d.h); cur.l = Math.min(cur.l, d.l); cur.c = d.c; cur.v += d.v; cur.b = cur.b || d.b }
  }
  return { s: t.s, n: t.n, k: t.k || 'big', dp: t.m === 10000 ? 4 : t.m === 1000 ? 3 : 0, nv: !!t.nv, dy, wk };
}
async function data() {
  return DATA ||= JSON.parse(await fs.readFile(new URL('../data.json', import.meta.url), 'utf8')).map(decode);
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

const MIX = ['big', 'big', 'big', 'big', 'big', 'index', 'crypto', 'fx', 'meme', 'meme'];
const N = 60, H = 20;
function pickChart(rows, r) {
  const want = r() < .5 ? 'long' : 'short';   // a coin flip picks the answer, so always calling Long is no edge
  for (;;) {
    const t = rows[Math.floor(r() * rows.length)], weekly = r() < .3, src = weekly ? t.wk : t.dy;
    if (src.length <= N + H + 1) continue;
    const s = Math.floor(r() * (src.length - N - H)), c = src.slice(s, s + N + H);
    if (c.slice(1).some(d => d.b)) continue;
    const entry = c[N - 1].c, exit = c[N + H - 1].c, move = (exit / entry - 1) * 100;
    if (Math.abs(move) < (t.k === 'fx' ? .15 : .4) || (exit > entry ? 'long' : 'short') !== want) continue;
    let a = s; while (a > 0 && s - a < 120 && !src[a].b) a--;
    let e = s + N + H; while (e < src.length && e < s + N + H + 40 && !src[e].b) e++;
    return { c, N, H, entry, exit, ans: want, sym: t.s, name: t.n, tf: weekly ? 'Weekly' : 'Daily', move, real: true, from: c[0].t, to: c[N + H - 1].t, k: t.k, dp: t.dp, nv: t.nv, pre: src.slice(a, s), post: src.slice(s + N + H, e) };
  }
}
let SET = {};
// The day's charts. The seed is keyed with a server secret because this repo is public.
export async function chartsFor(day) {
  if (SET.day === day) return SET.charts;
  const seed = crypto.createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY).update('cup-' + day).digest().readUInt32BE(0);
  const r = mulberry(seed), rows = await data(), mix = MIX.slice();
  for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]] }
  const used = new Set(), charts = mix.map(k => {   // no ticker twice in one day
    const ch = pickChart(rows.filter(t => t.k === k && !used.has(t.s)), r);
    used.add(ch.sym); return ch;
  });
  SET = { day, charts };
  return charts;
}
// What a player sees before calling: no ticker, dates or future candles.
export const blank = ch => ({ c: ch.c.slice(0, N).map(({ o, h, l, c, v }) => ({ o, h, l, c, v })), N, H, entry: ch.entry, tf: ch.tf, real: true, k: ch.k, dp: ch.dp, nv: ch.nv });

/* ---------- names and avatars other players will see ---------- */
export function cleanName(s, id) {
  const n = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
  return n && n.toLowerCase() !== 'you' ? n : 'Trader' + (parseInt(id.replace(/\D/g, '').slice(0, 6) || '0', 10) % 9000 + 1000);
}
const LOOK = ['skin', 'hair', 'hairC', 'face', 'shape', 'bg', 'hat', 'eyes', 'top', 'neck', 'bot', 'shoes', 'bgi', 'frame', 'frameC', 'name', 'halo', 'cc', 'eye', 'hlen', 'tall', 'build', 'coat', 'lv'];
export function cleanLook(o) {
  const out = {};
  for (const k of LOOK) if (o && typeof o[k] === 'string' && /^#?[\w-]{0,24}$/.test(o[k])) out[k] = o[k];
  return out;
}
