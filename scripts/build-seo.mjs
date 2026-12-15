// Builds the static SEO pages, sitemap.xml, robots.txt and Open Graph images.
// Run: node scripts/build-seo.mjs   (the PNG step needs Playwright; pass --no-images to skip it)
// Rerun after editing MOMENTS in index.html or the page copy below, then commit the output.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SITE, momentCharts } from './seo-data.mjs';
import { LANDINGS } from './seo-copy.mjs';

const W = (p, s) => { const f = path.join(ROOT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s) };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const fmon = t => new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const iso = t => new Date(t).toISOString().slice(0, 10);
const pct = v => (v > 0 ? '+' : '') + v.toFixed(1) + '%';
const price = (v, dp) => dp ? v.toFixed(dp) : v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v.toFixed(2);
const KIND = { big: 'stock', index: 'index', crypto: 'crypto', fx: 'currency pair', meme: 'meme stock' };
const UNIT = 'trading days';
const LOGO = fs.readFileSync(path.join(ROOT, 'logo.svg'), 'utf8').trim();
const TODAY = new Date().toISOString().slice(0, 10);

/* ---------- candlestick SVG ---------- */
// reveal=false: the future zone is a shaded "?" box. reveal=true: future candles drawn bright, post candles faded.
function chartSVG(ch, { w = 720, h = 360, reveal = false, post = true, cls = 'chart' } = {}) {
  const all = reveal ? ch.c.concat(post ? ch.post : []) : ch.c.slice(0, ch.N), T = ch.N + ch.H + (reveal && post ? ch.post.length : 0);
  let lo = Infinity, hi = -Infinity; for (const c of all) { lo = Math.min(lo, c.l); hi = Math.max(hi, c.h) }
  if (!reveal) { const p = (hi - lo) * .12; lo -= p; hi += p } else { const p = (hi - lo) * .06; lo -= p; hi += p }
  const padL = 8, padR = 8, padT = 14, padB = 14, sw = (w - padL - padR) / T, X = i => padL + i * sw + sw / 2, Y = p => padT + (hi - p) / (hi - lo) * (h - padT - padB);
  const f = n => Math.round(n * 10) / 10;
  let s = `<svg class="${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(reveal ? 'Candlestick chart with the outcome shown' : 'Candlestick chart, outcome hidden')}" preserveAspectRatio="none">`;
  for (let k = 1; k < 5; k++) { const y = f(padT + k * (h - padT - padB) / 5); s += `<line x1="0" x2="${w}" y1="${y}" y2="${y}" class="gl"/>` }
  const zx = f(X(ch.N) - sw / 2), zw = f(ch.H * sw);
  if (!reveal) s += `<rect x="${zx}" y="0" width="${zw}" height="${h}" class="zone"/><text x="${f(zx + zw / 2)}" y="${f(h / 2)}" class="q">?</text>`;
  else s += `<rect x="${zx}" y="0" width="${zw}" height="${h}" class="${ch.ans === 'long' ? 'zup' : 'zdn'}"/>`;
  for (let i = 0; i < all.length; i++) {
    const c = all[i], up = c.c >= c.o, x = f(X(i)), bw = Math.max(1, f(sw * .66)), y1 = f(Y(Math.max(c.o, c.c))), y2 = f(Y(Math.min(c.o, c.c)));
    const op = !reveal ? 1 : i < ch.N ? .55 : i < ch.N + ch.H ? 1 : .45;
    s += `<g class="${up ? 'u' : 'd'}"${op < 1 ? ` opacity="${op}"` : ''}><line x1="${x}" x2="${x}" y1="${f(Y(c.h))}" y2="${f(Y(c.l))}"/><rect x="${f(x - bw / 2)}" y="${y1}" width="${bw}" height="${Math.max(1, f(y2 - y1))}"/></g>`;
  }
  const ey = f(Y(ch.entry)); s += `<line x1="${f(X(ch.N - 1))}" x2="${w}" y1="${ey}" y2="${ey}" class="entry"/>`;
  return s + '</svg>';
}
function spark(ch, w = 160, h = 48) {
  const cs = ch.c.slice(0, ch.N).map(c => c.c); const lo = Math.min(...cs), hi = Math.max(...cs);
  const pts = cs.map((v, i) => `${(i / (cs.length - 1) * w).toFixed(1)},${(h - 3 - (v - lo) / (hi - lo || 1) * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}"/><rect x="${w - 2}" y="0" width="2" height="${h}"/></svg>`;
}

/* ---------- page shell ---------- */
function page({ url, title, desc, og, body, ld = [] }) {
  const canon = SITE + url;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<link rel="icon" href="/logo.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="Long or Short">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon}"><meta property="og:image" content="${SITE}${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@playlongorshort"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SITE}${og}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=Chakra+Petch:wght@600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/seo.css">
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head><body>
<header class="top"><a class="logo" href="/">${LOGO}<span>Long <i>or</i> Short</span></a><nav><a href="/moments">Famous moments</a><a href="/stock-market-game">Stock market game</a><a class="play" href="/">Play free</a></nav></header>
<main>${body}</main>
<footer><div class="fl"><a href="/">Play Long or Short</a><a href="/moments">Famous market moments</a>${LANDINGS.map(l => `<a href="/${l.slug}">${esc(l.short)}</a>`).join('')}<a href="/about">About</a><a href="/contact">Contact</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a></div><p>Real price history from 2010 to 2025. Free to play in your browser.</p></footer>
<script src="/seo.js" defer></script>
</body></html>
`;
}
const crumbs = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })) });
const faqLD = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const GAME_LD = { '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], name: 'Long or Short', url: SITE + '/', applicationCategory: 'GameApplication', genre: ['Trivia', 'Simulation', 'Strategy'], gamePlatform: 'Web browser', operatingSystem: 'Any', playMode: ['SinglePlayer', 'MultiPlayer'], description: 'A real stock, crypto or forex chart appears. Call it long or short, then watch the hidden candles play out. Solo modes, head to head duels and a 100-player battle royale.', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, image: SITE + '/og/home.jpg' };

/* ---------- the "try one" widget ---------- */
function tryIt(ch, { heading = 'Long or short?', lead = '', play } = {}) {
  return `<section class="try" data-ans="${ch.ans}">
  <div class="tryh"><h2>${heading}</h2>${lead ? `<p>${lead}</p>` : ''}</div>
  <div class="fig"><div class="pre">${chartSVG(ch)}</div><div class="post" hidden>${chartSVG(ch, { reveal: true })}</div></div>
  <div class="calls"><button class="long" data-call="long">Long</button><button class="short" data-call="short">Short</button></div>
  <div class="verdict" hidden><b class="v"></b><span>Over the next ${ch.H} ${ch.H === 1 ? 'trading day' : UNIT} ${esc(ch.sym)} went from ${price(ch.entry, ch.dp)} to ${price(ch.exit, ch.dp)}, <b class="${ch.move >= 0 ? 'up' : 'dn'}">${pct(ch.move)}</b>.</span><a class="btn" href="${play}">Play 10 more charts</a></div>
</section>`;
}

/* ---------- build ---------- */
const CH = momentCharts();
const byDate = CH.slice().sort((a, b) => a.c[a.N - 1].t - b.c[b.N - 1].t);
const ogJobs = []; // {file, title, sub, ch}
const urls = [['/', '1.0'], ['/moments', '0.8']];

// moment pages
for (const ch of CH) {
  const mo = ch.mo, when = ch.c[ch.N - 1].t, kind = KIND[ch.k] || 'chart', url = `/moments/${ch.slug}`;
  const title = `${mo.name}: Long or Short? Call the ${ch.sym} chart`;
  const desc = `${fdate(when)}. ${ch.name} (${ch.sym}) after 60 trading days. Would you go long or short for the next ${ch.H} ${ch.H === 1 ? 'day' : 'days'}? Make the call, then see what happened.`;
  const i = byDate.indexOf(ch), prev = byDate[i - 1], next = byDate[i + 1];
  const more = CH.filter(x => x !== ch && (x.sym === ch.sym || x.k === ch.k)).slice(0, 6);
  const play = `/#play?mo=${ch.slug}`;
  const body = `<nav class="crumbs"><a href="/">Long or Short</a> / <a href="/moments">Famous moments</a> / <span>${esc(mo.name)}</span></nav>
<h1>${esc(mo.name)}</h1>
<p class="lead">${esc(ch.name)} (${esc(ch.sym)}), daily chart, ending ${fdate(when)}. You see the 60 trading days before the moment. The shaded box hides the next ${ch.H === 1 ? 'day' : ch.H + ' trading days'}. Do you go <b class="up">long</b> or <b class="dn">short</b>?</p>
${tryIt(ch, { heading: 'Make the call', play })}
<section class="what"><h2>What happened</h2><details><summary>Show the answer</summary>
<p>${esc(mo.blurb)}</p>
<div class="stats"><div><span>Call</span><b class="${ch.ans === 'long' ? 'up' : 'dn'}">${ch.ans === 'long' ? 'Long' : 'Short'}</b></div><div><span>Entry</span><b>${price(ch.entry, ch.dp)}</b></div><div><span>${ch.H} days later</span><b>${price(ch.exit, ch.dp)}</b></div><div><span>Move</span><b class="${ch.move >= 0 ? 'up' : 'dn'}">${pct(ch.move)}</b></div></div>
</details></section>
<section class="cta"><h2>Play this chart in the game</h2><p>Open Long or Short with ${esc(mo.name)} as your first chart, then nine more real charts. Score points for right calls and more for fast ones, and send the same charts to a friend to see who calls them better.</p><a class="btn big" href="${play}">Play it now</a> <a class="btn ghost" href="/#play?cat=moments">Play all ${CH.length} famous moments</a></section>
<nav class="pn">${prev ? `<a href="/moments/${prev.slug}">← ${esc(prev.mo.name)}</a>` : '<span></span>'}${next ? `<a href="/moments/${next.slug}">${esc(next.mo.name)} →</a>` : '<span></span>'}</nav>
${more.length ? `<section><h2>More ${esc(kind)} moments</h2><div class="grid">${more.map(card).join('')}</div></section>` : ''}`;
  W(`moments/${ch.slug}.html`, page({ url, title, desc, og: `/og/moments/${ch.slug}.jpg`, body, ld: [crumbs([['Long or Short', '/'], ['Famous moments', '/moments'], [mo.name, url]])] }));
  ogJobs.push({ file: `og/moments/${ch.slug}.jpg`, kicker: 'Famous moment · ' + fmon(when), title: mo.name, sub: `${ch.sym} · Long or short?`, ch });
  urls.push([url, '0.6']);
}
function card(ch) { return `<a class="card" href="/moments/${ch.slug}">${spark(ch)}<b>${esc(ch.mo.name)}</b><span>${esc(ch.sym)} · ${fmon(ch.c[ch.N - 1].t)}</span></a>` }

// moments index
{
  const years = {}; for (const ch of byDate) (years[new Date(ch.c[ch.N - 1].t).getUTCFullYear()] ||= []).push(ch);
  const feat = CH.find(x => x.slug === 'the-gamestop-squeeze') || CH[0];
  const body = `<nav class="crumbs"><a href="/">Long or Short</a> / <span>Famous moments</span></nav>
<h1>Famous stock market moments. Could you have called them?</h1>
<p class="lead">${CH.length} real market moments from 2015 to 2025: crashes, squeezes, earnings blowouts, central bank shocks and crypto manias. Each one shows you the chart right before it happened. Pick long or short, then see what the market did.</p>
${tryIt(feat, { heading: 'Try one: ' + esc(feat.mo.name), lead: `${esc(feat.sym)}, ${fdate(feat.c[feat.N - 1].t)}`, play: `/#play?mo=${feat.slug}` })}
${Object.keys(years).sort().map(y => `<section><h2>${y}</h2><div class="grid">${years[y].map(card).join('')}</div></section>`).join('')}
<section class="cta"><h2>Play them all</h2><p>The Famous Moments category deals these charts into every game mode. Names and dates stay hidden until you call it.</p><a class="btn big" href="/#play?cat=moments">Play famous moments</a></section>`;
  W('moments.html', page({ url: '/moments', title: `${CH.length} Famous Stock Market Moments: Can You Call Them? | Long or Short`, desc: `GameStop, the COVID crash, Nvidia's AI run, the FTX collapse and ${CH.length - 4} more. See the chart before each famous market moment and call it long or short.`, og: '/og/moments.jpg', body, ld: [crumbs([['Long or Short', '/'], ['Famous moments', '/moments']]), { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: byDate.map((ch, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/moments/${ch.slug}`, name: ch.mo.name })) }] }));
  ogJobs.push({ file: 'og/moments.jpg', kicker: `${CH.length} famous market moments`, title: 'Could you have called it?', sub: 'GameStop · COVID · Nvidia · FTX', ch: feat });
}

const MODES = [['classic', 'Classic', '10 real charts. Points for right calls, bonus for speed.'], ['strikes', '3 Strikes', 'Keep calling until you miss three.'], ['trial', 'Time Trial', '60 seconds. Every right call counts.'], ['flash', 'Flash', 'Each chart shows for one second. Call it from memory.'], ['h2h', 'Head to Head', 'You and a rival on the same 10 charts.'], ['royale', 'Battle Royale', '100 traders, 3 hearts each, last one standing wins.'], ['trivia', 'Trivia', '10 questions on markets and trading.']];
// landing pages
for (const L of LANDINGS) {
  const ch = CH.find(x => x.slug === L.chart) || CH[0];
  const body = `<h1>${L.h1}</h1>
<p class="lead">${L.lead}</p>
<p><a class="btn big" href="/">Play free now</a> <a class="btn ghost" href="/#play?m=classic">Start a Classic game</a></p>
${tryIt(ch, { heading: L.tryHead, lead: `A real ${KIND[ch.k] || 'chart'}: ${esc(ch.sym)}, daily candles. The shaded box hides the next ${ch.H} trading days.`, play: '/#play?m=classic' })}
${L.sections.map(([h, p]) => `<section><h2>${h}</h2>${p}</section>`).join('')}
<section><h2>Game modes</h2><div class="modes">${MODES.map(([k, n, d]) => `<a class="mode" href="/#play?m=${k}"><b>${n}</b><span>${d}</span></a>`).join('')}</div></section>
<section><h2>Famous moments to try</h2><div class="grid">${L.moments.map(s => CH.find(x => x.slug === s)).filter(Boolean).map(card).join('')}</div><p><a href="/moments">See all ${CH.length} famous moments →</a></p></section>
<section class="faq"><h2>Questions</h2>${L.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<section class="cta"><h2>${L.ctaHead}</h2><p>Free in your browser. No download, no sign up needed to start.</p><a class="btn big" href="/">Play Long or Short</a></section>`;
  W(`${L.slug}.html`, page({ url: '/' + L.slug, title: L.title, desc: L.desc, og: `/og/${L.slug}.jpg`, body, ld: [GAME_LD, faqLD(L.faq), crumbs([['Long or Short', '/'], [L.short, '/' + L.slug]])] }));
  ogJobs.push({ file: `og/${L.slug}.jpg`, kicker: L.ogKicker, title: L.ogTitle, sub: 'Real charts · Free to play', ch });
  urls.push(['/' + L.slug, '0.9']);
}

// about + contact (AdSense asks for both as real, crawlable pages)
{
  const n = CH.length;
  const about = `<nav class="crumbs"><a href="/">Long or Short</a> / <span>About</span></nav>
<h1>About Long or Short</h1>
<p class="lead">Long or Short is a free browser game about reading price charts. A real chart appears with the name and date hidden, you call whether price goes up (long) or down (short), and then the hidden candles play out so you see what really happened.</p>
<p><a class="btn big" href="/">Play free now</a></p>
<section><h2>Why we built it</h2><p>Most people learn to read charts by staring at them after the fact, when the answer is already obvious. Long or Short flips that around. You only ever see what a trader would have seen in the moment, you commit to a call, and you get the answer right away. A few hundred charts in, you start to notice which setups tend to keep going and which ones tend to reverse. It is practice with instant feedback, packaged as a game you can play in a few minutes.</p></section>
<section><h2>The charts are real</h2><p>Every chart in the game uses real daily or weekly price history from 2010 to 2025: large US companies like Apple, Microsoft, Nvidia and Tesla, major indexes, crypto, forex pairs and well known meme stocks. Nothing is generated or smoothed. The game also has ${n} <a href="/moments">famous market moments</a>, such as the COVID crash, the GameStop squeeze and the FTX collapse, so you can test yourself on the charts that made headlines.</p></section>
<section><h2>Ways to play</h2><ul>
<li><b>Solo:</b> Classic (10 charts, scored on accuracy and speed), 3 Strikes, Time Trial, Flash (each chart shows for one second) and a Daily Challenge that is the same for everyone.</li>
<li><b>Head to head:</b> duel another player on the same charts, with a chess style rating that matches you against players near your level.</li>
<li><b>Battle Royale:</b> up to 100 players, three hearts each, last one standing wins.</li>
<li><b>Trivia:</b> market history and trading questions, solo or with friends.</li>
<li><b>Friends and lobbies:</b> private lobbies, challenge links you can send to anyone, and spectating live matches.</li>
</ul></section>
<section><h2>T-bits, avatars and the shop</h2><p>Games pay out t-bits, the in-game currency. You spend them on themes, avatar gear, frames, name colors and chests. T-bits and items are just for fun and have no cash value. There are also stats, trophies, a leaderboard, seasons and a battle pass for players who want to chase progress.</p></section>
<section><h2>What it is not</h2><p>Long or Short is a game for entertainment. Nothing on this site is financial or investment advice, and doing well in the game does not mean you will do well trading real money. Some partner links on the in-game Pro Tools page are affiliate links, which means we may earn a commission at no cost to you if you sign up.</p></section>
<section><h2>Who runs it</h2><p>Long or Short is a small independent game studio based in the United States. We read every message. For support, billing, partnerships or press, see our <a href="/contact">contact page</a> or email <a href="mailto:support@longorshort.win">support@longorshort.win</a>.</p></section>
<section class="cta"><h2>Think you can read a chart?</h2><p>Free in your browser. No download, no sign up needed to start.</p><a class="btn big" href="/">Play Long or Short</a></section>`;
  W('about.html', page({ url: '/about', title: 'About Long or Short: The Chart Calling Game', desc: 'Long or Short is a free browser game built on real stock, crypto and forex charts from 2010 to 2025. Learn how it works, what modes there are and who makes it.', og: '/og/home.jpg', body: about, ld: [crumbs([['Long or Short', '/'], ['About', '/about']])] }));
  urls.push(['/about', '0.5']);

  const contact = `<nav class="crumbs"><a href="/">Long or Short</a> / <span>Contact</span></nav>
<h1>Contact us</h1>
<p class="lead">Questions, bug reports, billing help, partnerships or ideas for the game. Every message gets read, and we usually reply within one business day.</p>
<section><h2>Email</h2><p><a class="btn big" href="mailto:support@longorshort.win">support@longorshort.win</a></p><p>To help us sort it quickly, start the subject with one of these:</p><ul>
<li><b>Support:</b> sign in problems, lost progress, anything not working.</li>
<li><b>Bug report:</b> what you did, what you expected, and your device and browser.</li>
<li><b>Billing:</b> a purchase or refund. Send it from the email on your account and include the date of the purchase.</li>
<li><b>Data request:</b> to see, correct or delete your account data. Send it from the email on your account.</li>
<li><b>Partnerships and press:</b> sponsorships, affiliate offers, creators and media.</li>
</ul></section>
<section><h2>Follow us</h2><p>New chart clips and challenges go up every day.</p><ul>
<li><a href="https://www.tiktok.com/@playlongorshort" rel="noopener">TikTok @playlongorshort</a></li>
<li><a href="https://www.instagram.com/playlongorshort" rel="noopener">Instagram @playlongorshort</a></li>
<li><a href="https://www.youtube.com/@playlongorshort" rel="noopener">YouTube @playlongorshort</a></li>
</ul></section>
<section><h2>More</h2><p>Read <a href="/about">about Long or Short</a>, our <a href="/terms">Terms of Service</a> and our <a href="/privacy">Privacy Policy</a>.</p></section>`;
  W('contact.html', page({ url: '/contact', title: 'Contact Long or Short', desc: 'Get in touch with Long or Short for support, bug reports, billing, data requests, partnerships or press. Email support@longorshort.win.', og: '/og/home.jpg', body: contact, ld: [crumbs([['Long or Short', '/'], ['Contact', '/contact']])] }));
  urls.push(['/contact', '0.5']);
}

// home OG
ogJobs.push({ file: 'og/home.jpg', kicker: 'The chart calling game', title: 'Long or Short?', sub: 'Real charts · Solo, PvP, Battle Royale', ch: CH.find(x => x.slug === 'nvidias-ai-blowout') || CH[0], home: true });

// sitemap + robots
urls.push(['/terms', '0.2'], ['/privacy', '0.2']);
W('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p]) => `  <url><loc>${SITE}${u === '/' ? '/' : u}</loc><lastmod>${TODAY}</lastmod><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`);
W('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /c/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`pages: ${CH.length} moments + index + ${LANDINGS.length} landings; sitemap ${urls.length} urls`);

/* ---------- Open Graph PNGs (Playwright) ---------- */
if (!process.argv.includes('--no-images')) {
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
  const css = fs.readFileSync(path.join(ROOT, 'scripts/og.css'), 'utf8');
  const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const j of ogJobs) {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Bungee&family=Chakra+Petch:wght@600;700&display=swap" rel="stylesheet"><style>${css}</style></head><body${j.home ? ' class="home"' : ''}>
<div class="brand">${LOGO}<span>Long <i>or</i> Short</span></div>
<div class="txt"><p class="k">${esc(j.kicker)}</p><h1>${esc(j.title)}</h1><p class="s">${esc(j.sub)}</p></div>
<div class="ch">${chartSVG(j.ch, { w: 560, h: 380 })}</div>
<div class="btns"><b class="l">▲ Long</b><b class="sh">▼ Short</b></div><p class="url">longorshort.win</p></body></html>`;
    await pg.setContent(html, { waitUntil: 'networkidle' }); await pg.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(path.join(ROOT, j.file)), { recursive: true });
    await pg.screenshot({ path: path.join(ROOT, j.file), type: 'jpeg', quality: 84 });
  }
  await br.close(); console.log(`og images: ${ogJobs.length}`);
}
