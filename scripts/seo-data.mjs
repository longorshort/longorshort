// Shared helpers for the SEO build: reads MOMENTS from index.html and price history from data.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = 'https://www.longorshort.win';
export const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function moments() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const a = html.indexOf('const MOMENTS=['), b = html.indexOf('];', a);
  return Function('return ' + html.slice(a + 'const MOMENTS='.length, b + 1))();
}
export function decode(t) {
  const dy = []; let c = 0, tm = Date.parse(t.d + 'T00:00:00Z'); const M = t.m || 100;
  for (let i = 0; i < t.c.length; i++) { c += t.c[i]; tm += (+t.g[i]) * 864e5; dy.push({ o: (c + t.o[i]) / M, h: (c + t.h[i]) / M, l: (c + t.l[i]) / M, c: c / M, t: tm }) }
  return { s: t.s, n: t.n, k: t.k || 'big', dp: t.m === 10000 ? 4 : t.m === 1000 ? 3 : 0, dy };
}
export function momentCharts() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data.json'), 'utf8')).map(decode);
  return moments().map(mo => {
    const t = data.find(x => x.s === mo.s); if (!t) return null;
    const src = t.dy, cut = Date.parse(mo.d + 'T23:59:59Z'); let i = -1; for (let j = 0; j < src.length; j++) if (src[j].t <= cut) i = j;
    const N = 60, H = mo.h; if (i < N || i + H >= src.length) return null;
    const s0 = i - N + 1, c = src.slice(s0, i + 1 + H), entry = c[N - 1].c, exit = c[N + H - 1].c;
    return { mo, slug: slug(mo.name), sym: t.s, name: t.n, k: t.k, dp: t.dp, c, N, H, entry, exit, ans: exit > entry ? 'long' : 'short', move: (exit / entry - 1) * 100, post: src.slice(i + 1 + H, i + 1 + H + 30) };
  }).filter(Boolean);
}
