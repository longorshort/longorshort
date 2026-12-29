// Share card image for challenge links: /api/og?m=classic&s=1840&r=9&n=Mac&q=1101111011&g=A
import { ImageResponse } from '@vercel/og';
import fs from 'node:fs/promises';
import { readScore, lines } from '../lib/challenge.js';

const font = f => fs.readFile(new URL(`../lib/fonts/${f}`, import.meta.url));
let FONTS, LOGO;
const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter(c => c !== null && c !== undefined && c !== false) } });

export async function GET(request) {
  const q = new URL(request.url).searchParams, x = readScore(q, q.get('m')), L = lines(x);
  LOGO ||= 'data:image/svg+xml;base64,' + (await fs.readFile(new URL('../logo.svg', import.meta.url))).toString('base64');
  FONTS ||= await Promise.all([font('Archivo-Wide.ttf'), font('Archivo-SemiBold.ttf'), font('JetBrainsMono-Bold.ttf')]);
  const sq = x.calls ? x.calls.split('') : [], sz = sq.length > 20 ? 30 : 46;
  const tree = h('div', { boxSizing: 'border-box', width: 1200, height: 630, flexDirection: 'column', padding: '46px 56px', color: '#F2F4F7', fontFamily: 'Archivo', backgroundColor: '#0B0E12', borderBottom: '14px solid #8B85FF' },
    h('div', { alignItems: 'center', fontFamily: 'Wide', fontSize: 30 },
      { type: 'img', props: { src: LOGO, width: 50, height: 55, style: { marginRight: 18 } } },
      'Long or Short',
      h('div', { marginLeft: 'auto', fontFamily: 'Archivo', fontSize: 27, color: '#98A3B0' }, x.mode)),
    h('div', { marginTop: 50, fontSize: 42, lineHeight: 1.15, color: '#D5DAE1', maxWidth: 1080 }, L.head),
    h('div', { alignItems: 'flex-end', marginTop: 14 },
      h('div', { fontFamily: 'Mono', fontSize: 160, lineHeight: 1, letterSpacing: -10 }, L.big),
      h('div', { fontSize: 38, color: '#98A3B0', marginLeft: 26, marginBottom: 20 }, L.small),
      x.g ? h('div', { marginLeft: 'auto', marginBottom: 12, fontFamily: 'Wide', fontSize: 72, padding: '4px 30px', borderRadius: 10, background: '#8B85FF', color: '#0B0E12' }, x.g) : null),
    sq.length ? h('div', { marginTop: 24, flexWrap: 'wrap', maxWidth: 1088 }, sq.map(c => h('div', { width: sz, height: sz, borderRadius: 5, marginRight: 9, marginBottom: 9, background: c === '1' ? '#35D399' : '#141A22', border: c === '1' ? '2px solid #35D399' : '2px solid #F36B76' }))) : null,
    h('div', { marginTop: 'auto', alignItems: 'center' },
      h('div', { fontFamily: 'Wide', fontSize: 34, padding: '14px 28px', borderRadius: 8, background: '#F2F4F7', color: '#0B0E12' }, L.ask),
      h('div', { marginLeft: 'auto', fontSize: 28, color: '#98A3B0' }, 'longorshort.win')));
  return new ImageResponse(tree, {
    width: 1200, height: 630,
    fonts: [{ name: 'Wide', data: FONTS[0], weight: 800, style: 'normal' }, { name: 'Archivo', data: FONTS[1], weight: 600, style: 'normal' }, { name: 'Mono', data: FONTS[2], weight: 700, style: 'normal' }],
    headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' },
  });
}
