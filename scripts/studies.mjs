// Counts used by the study pages in /learn. Everything is computed from data.json at build time, so the tables always match the charts in the game.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, decode } from './seo-data.mjs';

const END = Date.parse('2025-12-31');
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data.json'), 'utf8'));
export const SERIES = raw.map(decode);
// Histories that start in 2010 change source on January 2, 2015 and are not adjusted the same way before it, so they are split there and nothing is measured across the join.
const SEAM = Date.parse('2015-01-02');
const PARTS = SERIES.flatMap(t => {
  const out = []; let cur = [];
  t.dy.forEach((d, i) => { if (d.t === SEAM && cur.length) { out.push(cur); cur = [] } if (d.t <= END) cur.push(d) });
  if (cur.length) out.push(cur);
  return out.map(dy => ({ s: t.s, n: t.n, k: t.k, dy }));
});
export const G = {
  big: PARTS.filter(x => x.k === 'big'),
  index: PARTS.filter(x => x.k === 'index' && x.s !== 'VIX'),
  crypto: PARTS.filter(x => x.k === 'crypto'),
  meme: PARTS.filter(x => x.k === 'meme'),
  fx: PARTS.filter(x => x.k === 'fx'),
};
G.eq = [...G.big, ...G.index];
export const CANDLES = PARTS.reduce((a, x) => a + x.dy.length, 0);
export const CHARTS = SERIES.length;

const med = a => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0 };
export const ret = (d, i) => d[i].c / d[i - 1].c - 1;
const tr = (d, i, n) => d[i].c / d[i - n].c - 1;
const body = c => Math.abs(c.c - c.o), rng = c => c.h - c.l, up = c => c.c > c.o, top = c => Math.max(c.o, c.c), bot = c => Math.min(c.o, c.c);

// Share of cases that closed higher H days after every day where cond is true. from: days of history needed first.
export function forward(group, H, cond = () => true, from = 60) {
  let u = 0, n = 0; const r = [];
  for (const x of group) for (let i = from; i + H < x.dy.length; i++) if (cond(x.dy, i)) { const q = x.dy[i + H].c / x.dy[i].c - 1; n++; if (q > 0) u++; r.push(q * 100) }
  return { n, up: u / n * 100, med: med(r) };
}
export function typicalMove(group, H) { const r = []; for (const x of group) for (let i = 0; i + H < x.dy.length; i++) r.push(Math.abs(x.dy[i + H].c / x.dy[i].c - 1) * 100); return med(r) }

export const PATTERNS = {
  hammer: (d, i) => { const c = d[i], r = rng(c); return r > 0 && bot(c) - c.l >= 2 * body(c) && c.h - top(c) <= .1 * r && body(c) >= .05 * r && tr(d, i, 10) < -.03 },
  star: (d, i) => { const c = d[i], r = rng(c); return r > 0 && c.h - top(c) >= 2 * body(c) && bot(c) - c.l <= .1 * r && body(c) >= .05 * r && tr(d, i, 10) > .03 },
  bullEngulf: (d, i) => { const p = d[i - 1], c = d[i]; return p.c < p.o && up(c) && c.o <= p.c && c.c >= p.o && body(c) > body(p) && tr(d, i - 1, 10) < -.03 },
  bearEngulf: (d, i) => { const p = d[i - 1], c = d[i]; return up(p) && c.c < c.o && c.o >= p.c && c.c <= p.o && body(c) > body(p) && tr(d, i - 1, 10) > .03 },
  doji: (d, i) => { const c = d[i]; return rng(c) > 0 && body(c) <= .05 * rng(c) },
  soldiers: (d, i) => [0, 1, 2].every(k => up(d[i - k]) && body(d[i - k]) >= .5 * rng(d[i - k]) && d[i - k].c > d[i - k - 1].c),
  crows: (d, i) => [0, 1, 2].every(k => d[i - k].c < d[i - k].o && body(d[i - k]) >= .5 * rng(d[i - k]) && d[i - k].c < d[i - k - 1].c),
};
export const between = (a, b) => (d, i) => { const r = ret(d, i) * 100; return r >= a && r < b };
export const trend60 = (a, b) => (d, i) => { const r = tr(d, i, 59) * 100; return r >= a && r < b };
export const newHigh = (d, i) => { for (let k = 1; k < 60; k++) if (d[i - k].c >= d[i].c) return false; return true };
export const newLow = (d, i) => { for (let k = 1; k < 60; k++) if (d[i - k].c <= d[i].c) return false; return true };

export function gaps(lo, hi, dir) {
  let n = 0, same = 0, week = 0, month = 0;
  for (const x of G.big) for (let i = 1; i + 20 < x.dy.length; i++) {
    const p = x.dy[i - 1].c, g = (x.dy[i].o / p - 1) * 100 * dir; if (g < lo || g >= hi) continue;
    n++; let f = 99; for (let j = 0; j <= 20; j++) if (dir > 0 ? x.dy[i + j].l <= p : x.dy[i + j].h >= p) { f = j; break }
    if (f === 0) same++; if (f <= 5) week++; if (f <= 20) month++;
  }
  return { n, same: same / n * 100, week: week / n * 100, month: month / n * 100 };
}
export function moveAfter(lo, hi) {
  let n = 0, s = 0;
  for (const x of G.big) for (let i = 1; i + 5 < x.dy.length; i++) { const a = Math.abs(ret(x.dy, i)) * 100; if (a < lo || a >= hi) continue; n++; for (let j = 1; j <= 5; j++) s += Math.abs(ret(x.dy, i + j)) * 20 }
  return { n, avg: s / n };
}
export function dayMoves(group) { const m = []; for (const x of group) for (let i = 1; i < x.dy.length; i++) m.push({ s: x.s, n: x.n, t: x.dy[i].t, r: ret(x.dy, i) * 100 }); return m.sort((a, b) => a.r - b.r) }
export function bigDaysByYear(min) { const o = {}; for (const m of dayMoves(G.big)) if (Math.abs(m.r) >= min) { const y = new Date(m.t).getUTCFullYear(); o[y] = (o[y] || 0) + 1 } return o }
export function spyWithout(n) {
  const d = SERIES.find(x => x.s === 'SPY').dy.filter(x => x.t <= END), m = d.slice(1).map((_, i) => [ret(d, i + 1), i + 1]).sort((a, b) => b[0] - a[0]);
  const skip = set => (d.slice(1).reduce((a, _, i) => set.has(i + 1) ? a : a * (1 + ret(d, i + 1)), 1) - 1) * 100;
  return { from: d[0].t, all: skip(new Set()), noBest: skip(new Set(m.slice(0, n).map(x => x[1]))), noWorst: skip(new Set(m.slice(-n).map(x => x[1]))), best: m.slice(0, n).map(x => ({ t: d[x[1]].t, r: x[0] * 100 })), worst: m.slice(-n).reverse().map(x => ({ t: d[x[1]].t, r: x[0] * 100 })) };
}
// The game deals weekly candles too: same question, 20 weeks out.
export function weeklyUp(group, H = 20) {
  let u = 0, n = 0;
  for (const x of group) { const w = []; let key = -1; for (const d of x.dy) { const k = Math.floor((d.t / 864e5 + 3) / 7); if (k !== key) { key = k; w.push(d.c) } else w[w.length - 1] = d.c } for (let i = 0; i + H < w.length; i++) { n++; if (w[i + H] > w[i]) u++ } }
  return { n, up: u / n * 100 };
}
