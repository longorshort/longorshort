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
  FONTS ||= await Promise.all([font('Bungee-Regular.ttf'), font('ChakraPetch-Bold.ttf')]);
  const sq = x.calls ? x.calls.split('') : [];
  const tree = h('div', { width: 1200, height: 630, flexDirection: 'column', padding: '48px 56px', color: '#eef0e6', fontFamily: 'Chakra', backgroundColor: '#0b1a14', backgroundImage: 'radial-gradient(circle at 88% 12%, #1f5a3e 0%, rgba(11,26,20,0) 55%), radial-gradient(circle at 0% 100%, #3a1a5a 0%, rgba(11,26,20,0) 55%)' },
    h('div', { alignItems: 'center', fontFamily: 'Bungee', fontSize: 34 },
      { type: 'img', props: { src: LOGO, width: 64, height: 66, style: { marginRight: 14 } } },
      'LONG', h('span', { color: '#ffcc2e', fontSize: 24, margin: '0 10px' }, 'OR'), 'SHORT',
      h('div', { marginLeft: 'auto', fontFamily: 'Chakra', fontSize: 26, color: '#ffcc2e', letterSpacing: 3 }, x.mode.toUpperCase())),
    h('div', { marginTop: 56, fontSize: 46, lineHeight: 1.1, color: '#fff', maxWidth: 1080 }, L.head),
    h('div', { alignItems: 'flex-end', marginTop: 18 },
      h('div', { fontFamily: 'Bungee', fontSize: 150, lineHeight: 1, color: '#7dffb2', textShadow: '0 0 40px rgba(34,192,110,.55)' }, L.big),
      h('div', { fontSize: 40, color: '#bfd3c5', marginLeft: 20, marginBottom: 18 }, L.small),
      x.g ? h('div', { marginLeft: 'auto', marginBottom: 10, fontFamily: 'Bungee', fontSize: 64, padding: '6px 26px', borderRadius: 18, background: '#ffcc2e', color: '#0b1a14' }, x.g) : null),
    sq.length ? h('div', { marginTop: 18, flexWrap: 'wrap', maxWidth: 1080 }, sq.map(c => h('div', { width: sq.length > 20 ? 28 : 38, height: sq.length > 20 ? 28 : 38, borderRadius: 8, marginRight: 8, marginBottom: 8, background: c === '1' ? '#22c06e' : '#ef4d45' }))) : null,
    h('div', { marginTop: 'auto', alignItems: 'center' },
      h('div', { fontFamily: 'Bungee', fontSize: 40, padding: '12px 28px', borderRadius: 16, background: 'linear-gradient(180deg,#ff6b63,#c9302a)', color: '#fff' }, L.ask),
      h('div', { marginLeft: 'auto', fontSize: 30, color: '#8fa597' }, 'longorshort.win')));
  return new ImageResponse(tree, {
    width: 1200, height: 630,
    fonts: [{ name: 'Bungee', data: FONTS[0], weight: 400, style: 'normal' }, { name: 'Chakra', data: FONTS[1], weight: 700, style: 'normal' }],
    headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' },
  });
}
