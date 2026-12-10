// /c/<mode>/<seed>?s=..&r=..&n=.. (rewritten here by vercel.json). Link previews read the tags and the
// score card; people are sent on to the game, which opens the challenge.
import { readScore, lines, SEEDED } from '../lib/challenge.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function GET(request) {
  const u = new URL(request.url), q = u.searchParams, x = readScore(q, q.get('mode'));
  const seed = /^[0-9a-z]{1,8}$/.test(q.get('seed') || '') && SEEDED[x.m] ? q.get('seed') : '0';
  const L = lines(x), site = process.env.SITE_URL || u.origin;
  const card = new URLSearchParams({ m: x.m, s: x.s, r: x.r, n: x.name }); for (const k of ['g', 'q', 'o', 'of']) if (q.get(k)) card.set(k, x[k === 'q' ? 'calls' : k]);
  const game = new URLSearchParams({ m: x.m, seed, s: x.s, r: x.r, n: x.name }); for (const k of ['cat', 'mo', 'ref']) { const v = q.get(k); if (v && /^[a-z0-9-]{1,40}$/i.test(v)) game.set(k, v) }
  const title = `${L.head}. ${L.ask}`, desc = SEEDED[x.m] ? `Play the exact same ${x.mode} charts on Long or Short and try to beat ${x.name}. Free in your browser.` : `Play ${x.mode} on Long or Short, the chart calling game. Free in your browser.`;
  const self = new URLSearchParams([...q].filter(([k]) => k !== 'mode' && k !== 'seed'));
  const img = `${site}/api/og?${card}`, to = `/#ch?${game}`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Long or Short"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(`${site}/c/${x.m}/${seed}?${self}`)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@playlongorshort"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<style>body{background:#0b1a14;color:#eef0e6;font:18px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center}a{color:#7dffb2}</style>
</head><body><p><a href="${esc(to)}">Take the challenge on Long or Short</a></p><script>location.replace(${JSON.stringify(to)})</script></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=86400' } });
}
