/* Long or Short: emotes and quick chat phrases.
   Every emote is a small SVG drawing with a CSS animation (no image files). index.html reads
   window.LOS_EMOTES: free ones are in every player's panel, the rest are shop or chest items.
   Players only ever send an id over the network, never text, so a match can only show what is listed here.
   Ids are saved in players' inventories. Don't rename or reuse one. */
(()=>{
'use strict';
const C={up:['#34dc85','#1aa85c','#0a4d2b'],dn:['#ff6d63','#d8362f','#5a100d'],gold:['#ffe06a','#f0a81c','#6b4200'],ice:['#d3f8ff','#6fd6f2','#16566b'],vio:['#c79bff','#8a4bea','#33115f']};
let uid=0;
const svg=(cls,s)=>`<svg class="em ${cls}" viewBox="0 0 72 72" aria-hidden="true">${s}</svg>`;
/* a candle with a face: the cast of every emote */
function candle(col,face,o={}){
  const [a,b,d]=C[col],id='emg'+(++uid),x=o.x||0,y=o.y||0;
  return `<g class="${o.c||'bd'}"><g transform="translate(${x} ${y}) scale(${o.s||1})"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <path d="M36 5V67" stroke="${d}" stroke-width="8" stroke-linecap="round"/><path d="M36 5V67" stroke="${b}" stroke-width="4" stroke-linecap="round"/>
  <rect x="15" y="13" width="42" height="46" rx="11" fill="url(#${id})" stroke="${d}" stroke-width="3"/><path d="M21 21q2-4 7-4" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>${face(d)}</g></g>`;
}
const dot=(x,y,r=3.6)=>`<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x+1.2}" cy="${y-1.3}" r="1.2" fill="#fff"/>`;
const EY={
  dot:()=>dot(27,33)+dot(45,33),
  joy:d=>`<path d="M22 34q5-7 10 0M40 34q5-7 10 0" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  shut:d=>`<path d="M22 32q5 5 10 0M40 32q5 5 10 0" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  squee:d=>`<path d="M22 28l8 5-8 5M50 28l-8 5 8 5" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  wide:d=>`<circle cx="27" cy="32" r="6.5" fill="#fff" stroke="${d}" stroke-width="2.4"/><circle cx="45" cy="32" r="6.5" fill="#fff" stroke="${d}" stroke-width="2.4"/><circle cx="27" cy="32" r="2.4"/><circle cx="45" cy="32" r="2.4"/>`,
  mad:d=>`${dot(28,35)}${dot(44,35)}<path d="M20 26l12 6M52 26l-12 6" stroke="${d}" stroke-width="4" stroke-linecap="round"/>`,
  sad:d=>`${dot(28,34)}${dot(44,34)}<path d="M20 29l10-4M52 29l-10-4" stroke="${d}" stroke-width="3.4" stroke-linecap="round"/>`,
  side:d=>`<ellipse cx="27" cy="32" rx="6" ry="5" fill="#fff" stroke="${d}" stroke-width="2.4"/><ellipse cx="45" cy="32" rx="6" ry="5" fill="#fff" stroke="${d}" stroke-width="2.4"/><circle cx="30" cy="30.5" r="2.4"/><circle cx="48" cy="30.5" r="2.4"/>`,
  shades:()=>`<g class="shd"><path d="M16 27h40v4q-1 9-9 9-7 0-8-8h-6q-1 8-8 8-8 0-9-9z" fill="#10141c"/><path d="M21 30l6 6M43 30l6 6" stroke="#fff" stroke-width="2" opacity=".55"/></g>`,
  gem:()=>`<path d="M21 30l3-4h6l3 4-6 8zM39 30l3-4h6l3 4-6 8z" fill="#fff" stroke="#16566b" stroke-width="2" stroke-linejoin="round"/>`,
  wink:d=>`${dot(27,33)}<path d="M40 34q5-6 10 0" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
};
const MO={
  smile:d=>`<path d="M28 43q8 8 16 0" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  open:d=>`<path d="M26 41h20q0 13-10 13T26 41z" fill="${d}"/><path d="M30 50q6-4 12 0-2 4-6 4t-6-4z" fill="#ff8f9c"/>`,
  frown:d=>`<path d="M28 49q8-8 16 0" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  oh:d=>`<ellipse cx="36" cy="48" rx="5" ry="6.5" fill="${d}"/>`,
  flat:d=>`<path d="M30 47h12" stroke="${d}" stroke-width="3.4" stroke-linecap="round"/>`,
  smirk:d=>`<path d="M29 46q8 5 15-3" stroke="${d}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  grit:d=>`<rect x="26" y="43" width="20" height="9" rx="3" fill="#fff" stroke="${d}" stroke-width="2.6"/><path d="M31 43v9M36 43v9M41 43v9M26 47.5h20" stroke="${d}" stroke-width="1.6"/>`,
  wob:d=>`<path d="M27 48q3-5 6 0t6 0 6 0" stroke="${d}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
};
const f=(e,m)=>d=>`<g class="fc" fill="${d}">${EY[e](d)}${MO[m](d)}</g>`;
const hand=(x,y,col,c='')=>`<circle class="${c}" cx="${x}" cy="${y}" r="6.5" fill="${C[col][0]}" stroke="${C[col][2]}" stroke-width="3"/>`;
const word=(t,y,fill,edge,size=22,c='')=>`<text class="${c}" x="36" y="${y}" text-anchor="middle" font-family="Archivo,Impact,sans-serif" font-weight="900" font-stretch="125%" font-size="${size}" fill="${fill}" stroke="${edge}" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${t}</text>`;
const tear=(x,c)=>`<path class="tear ${c}" d="M${x} 37q-4 6 0 9 4-3 0-9z" fill="#7fd4ff" stroke="#2878b8" stroke-width="1.4"/>`;
const gem=(x,y,s=1,c='')=>`<g class="${c}"><path transform="translate(${x} ${y}) scale(${s})" d="M-9-3l4-6H5l4 6L0 9z" fill="#c8f7ff" stroke="#16566b" stroke-width="2.4" stroke-linejoin="round"/><path transform="translate(${x} ${y}) scale(${s})" d="M-9-3H9M-3-3L0 9l3-12" stroke="#5cc7e4" stroke-width="1.5" fill="none"/></g>`;
const coin=(x,y,c)=>`<g class="${c}"><circle cx="${x}" cy="${y}" r="5.5" fill="#ffd84d" stroke="#8a5a00" stroke-width="2"/><path d="M${x-2} ${y-2}h4M${x} ${y-2}v5" stroke="#8a5a00" stroke-width="1.6" stroke-linecap="round"/></g>`;
const star=(x,y,c)=>`<path class="${c}" d="M${x} ${y-6}l1.6 4.4L${x+6} ${y}l-4.4 1.6L${x} ${y+6}l-1.6-4.4L${x-6} ${y}l4.4-1.6z" fill="#fff"/>`;

/* art: id -> drawing. The class on the svg picks its animation. */
const ART={
  e_hi:()=>svg('hop',candle('up',f('joy','open'),{x:-3})+hand(62,24,'up','wv')),
  e_gg:()=>svg('hop',candle('gold',f('joy','smile'),{s:.78,x:8,y:-3})+word('GG',66,'#fff','#4a2c00',30,'pp')),
  e_lol:()=>svg('jig',candle('up',f('squee','open'))+tear(18,'t1')+tear(54,'t2')),
  e_cry:()=>svg('sag',candle('dn',f('sad','frown'))+tear(26,'t1')+tear(46,'t2')),
  e_hmm:()=>svg('tilt',candle('up',f('side','flat'),{x:-5})+hand(38,57,'up')+word('?',26,'#ffe14d','#3a2a00',24,'pp').replace('x="36"','x="62"')),
  e_wow:()=>svg('jump',candle('dn',f('wide','oh'))),
  e_zzz:()=>svg('sag',candle('up',f('shut','flat'),{x:-6,y:3})+['Z','z','z'].map((z,i)=>`<text class="zz z${i}" x="${48+i*7}" y="${26-i*8}" font-family="Archivo,Impact,sans-serif" font-weight="900" font-stretch="125%" font-size="${17-i*3}" fill="#cfe6ff" stroke="#1d3350" stroke-width="3.5" paint-order="stroke">${z}</text>`).join('')),
  e_nice:()=>svg('hop',candle('up',f('wink','smile'),{x:-7})+`<g class="wv2"><path d="M50 44h5V32q0-6 5-6 3 0 3 4v9h5q4 0 3 5l-2 11q-1 4-5 4H50z" fill="${C.up[0]}" stroke="${C.up[2]}" stroke-width="3" stroke-linejoin="round"/></g>`),
  e_sweat:()=>svg('shk',candle('dn',f('wide','wob'))+tear(12,'t1')+tear(61,'t2')),
  e_oops:()=>svg('tilt',candle('dn',f('squee','wob'),{x:-2})+hand(12,30,'dn')),
  e_rage:()=>svg('shk',`<path class="fl" d="M12 30q-6-12 4-18 0 6 4 6 0-12 12-16-2 8 6 8 6 0 4-8 12 6 10 16 5 0 5-6 8 8 3 18z" fill="#ff9a1a" stroke="#7a2600" stroke-width="3" stroke-linejoin="round"/>`+candle('dn',f('mad','grit'),{y:3})),
  e_coffee:()=>svg('hop',candle('up',f('shut','smile'),{x:-7})+`<g class="sip"><path class="stm" d="M52 34q-4-4 0-8t0-8M61 34q-4-4 0-8t0-8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/><path d="M66 43h3q3 0 3 4t-6 5" fill="none" stroke="#5b3417" stroke-width="3"/><path d="M46 38h21v12q0 9-9 9h-3q-9 0-9-9z" fill="#fff6e2" stroke="#5b3417" stroke-width="3" stroke-linejoin="round"/><path d="M48 42h17" stroke="#8a4f22" stroke-width="4"/></g>`),
  e_easy:()=>svg('nod',candle('up',f('shades','smirk'))),
  e_popcorn:()=>svg('hop',candle('dn',f('wide','smile'),{s:.88,x:4,y:-6})+[[24,51,'k1'],[36,50,'k2'],[48,51,'k3']].map(([x,y,c])=>`<circle class="${c}" cx="${x}" cy="${y}" r="6" fill="#fff3c4" stroke="#9a6b12" stroke-width="2"/>`).join('')+`<path d="M15 52h42l-4 18H19z" fill="#fff" stroke="#7a1512" stroke-width="3" stroke-linejoin="round"/><path d="M23 53l2 16h6l-1-16zM42 53l-1 16h6l2-16z" fill="#e8403a"/>`),
  e_dip:()=>svg('jump',candle('dn',f('dot','smirk'),{s:.76,x:0,y:2})+`<g class="dp"><path d="M40 42h28q0 16-10 16h-8q-10 0-10-16z" fill="#f4f0e2" stroke="#4a3820" stroke-width="3" stroke-linejoin="round"/><path d="M41 43h26l-2 5H43z" fill="#5fbf3a"/><path d="M46 45l6-18 10 14z" fill="#ffcf5c" stroke="#8a5a00" stroke-width="2.6" stroke-linejoin="round"/></g>`+word('DIP',70,'#fff','#1d3350',15)),
  e_moon:()=>svg('fly',`<circle cx="58" cy="14" r="11" fill="#f3eecb" stroke="#77704a" stroke-width="2.6"/><circle cx="55" cy="11" r="2.4" fill="#cfc798"/><circle cx="61" cy="17" r="3" fill="#cfc798"/>${star(10,14,'tw1')}${star(18,48,'tw2')}<g class="rk3"><g transform="rotate(38 34 42)"><path class="fl" d="M27 58q7 20 14 0z" fill="#ffb020" stroke="#9a3a00" stroke-width="2.4"/><path d="M24 46l-8 13 10-2zM44 46l8 13-10-2z" fill="#ff5f57" stroke="#5a100d" stroke-width="2.6" stroke-linejoin="round"/><path d="M34 10q14 14 11 48H23Q20 24 34 10z" fill="#f6f8ff" stroke="#28324a" stroke-width="3" stroke-linejoin="round"/><path d="M34 10q7 7 9.5 17h-19Q27 17 34 10z" fill="#34dc85" stroke="#28324a" stroke-width="2.6"/><circle cx="34" cy="38" r="6" fill="#7fd4ff" stroke="#28324a" stroke-width="2.6"/></g></g>`),
  e_stonks:()=>svg('hop',`<path class="arw" d="M5 52L22 31l12 8 20-26" pathLength="100" fill="none" stroke="#0a4d2b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path class="arw" d="M5 52L22 31l12 8 20-26" pathLength="100" fill="none" stroke="#ffe14d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path class="hd" d="M42 11L62 0l1 22z" fill="#ffe14d" stroke="#0a4d2b" stroke-width="3" stroke-linejoin="round"/>`+candle('up',f('shades','smirk'),{s:.68,x:20,y:27})),
  e_bags:()=>svg('sag',candle('dn',f('sad','wob'),{y:-4})+[14,58].map((x,i)=>`<g class="${i?'bg2':'bg1'}"><path d="M${x-5} 41q5 4 10 0l-2 5q9 6 8 15 0 8-8 8h-6q-8 0-8-8-1-9 8-15z" fill="#c69254" stroke="#4b2d0e" stroke-width="2.8" stroke-linejoin="round"/><text x="${x}" y="64" text-anchor="middle" font-family="Archivo,Impact,sans-serif" font-weight="900" font-stretch="125%" font-size="13" fill="#4b2d0e">$</text></g>`).join('')),
  e_bull:()=>svg('chg',`<path d="M16 26Q2 24 5 8q6 10 17 11zM56 26Q70 24 67 8q-6 10-17 11z" fill="#fff1cf" stroke="#4b2d0e" stroke-width="3" stroke-linejoin="round"/>`+candle('up',f('mad','flat'),{y:3})+`<ellipse cx="36" cy="51" rx="13" ry="8" fill="#a8f5c9" stroke="#0a4d2b" stroke-width="2.6"/><circle cx="31" cy="51" r="2.2" fill="#0a4d2b"/><circle cx="41" cy="51" r="2.2" fill="#0a4d2b"/><path class="stm" d="M20 55q-7 1-11 6M52 55q7 1 11 6" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/>`),
  e_bear:()=>svg('chg',`<circle cx="18" cy="15" r="9" fill="#ff6d63" stroke="#5a100d" stroke-width="3"/><circle cx="54" cy="15" r="9" fill="#ff6d63" stroke="#5a100d" stroke-width="3"/><circle cx="18" cy="15" r="4" fill="#ffc1bb"/><circle cx="54" cy="15" r="4" fill="#ffc1bb"/>`+candle('dn',f('mad','grit'),{y:3})+`<path class="clw" d="M50 36l13 22M57 32l12 21M44 42l11 20" pathLength="100" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`),
  e_rug:()=>svg('jump',candle('dn',d=>`<g fill="${d}">${EY.wide(d)}${MO.oh(d)}</g>`,{c:'fal',s:.86,x:5,y:-3})+`<g class="rug"><path d="M4 62h56l8 7H12z" fill="#8a4bea" stroke="#33115f" stroke-width="3" stroke-linejoin="round"/><path d="M14 65.5h44" stroke="#ffe14d" stroke-width="2.4" stroke-dasharray="4 4"/></g>`),
  e_diamond:()=>svg('shn',candle('ice',f('gem','smile'))+hand(12,48,'ice')+hand(60,48,'ice')+gem(36,59,1.15,'pp')+star(12,14,'tw1')+star(62,20,'tw2')),
  e_rain:()=>svg('hop',candle('gold',f('joy','open'),{s:.88,x:4,y:8})+[[10,4,'r1'],[26,0,'r2'],[46,2,'r3'],[62,5,'r1'],[18,-4,'r3'],[56,-6,'r2']].map(([x,y,c])=>coin(x,y,c)).join('')),
  e_king:()=>svg('nod',candle('gold',f('shades','smirk'),{y:6})+`<g class="crn"><path d="M17 22L13 4l12 8L36 0l11 12 12-8-4 18z" fill="#ffd84d" stroke="#6b4200" stroke-width="3" stroke-linejoin="round"/><circle cx="36" cy="15" r="3.4" fill="#ff4f6d"/><circle cx="24" cy="17" r="2.6" fill="#4ea3ff"/><circle cx="48" cy="17" r="2.6" fill="#34dc85"/></g>`+star(8,30,'tw1')+star(64,34,'tw2')),
  e_liq:()=>svg('shk',[0,60,120,180,240,300].map(a=>`<g transform="rotate(${a} 36 36)"><path class="ray" d="M36 36L30 -2h12z" fill="#ffb020"/></g>`).join('')+candle('vio',f('squee','grit'),{s:.8,x:7,y:2})+word('REKT',66,'#ffe14d','#33115f',21,'pp'))
};
/* [id, name, price (0 = chest only), rarity, description] */
const SHOP=[
  ['e_zzz','Zzz',2000,'C','For the rival who needs all 15 seconds.'],['e_nice','Thumbs Up',2500,'C','Credit where it\'s due.'],['e_oops','Oops',3000,'C','That was a misclick. Obviously.'],['e_sweat','Sweating',4000,'C','One heart left and the clock is running.'],
  ['e_rage','Rage',6000,'U','Steam, fire, gritted teeth.'],['e_coffee','Coffee Break',7000,'U','Unbothered. Sipping.'],['e_easy','Too Easy',8000,'U','Shades down, streak up.'],['e_popcorn','Popcorn',10000,'U','Here for the drama.'],['e_dip','Buy the Dip',12000,'U','Comes with chips.'],
  ['e_moon','To the Moon',18000,'R','Countdown not included.'],['e_stonks','Stonks',20000,'R','Only up.'],['e_bags','Bag Holder',22000,'R','Heavy, and getting heavier.'],['e_bull','Bull Charge',25000,'R','Horns down, green candles.'],['e_bear','Bear Swipe',25000,'R','Claws out.'],['e_rug','Rugged',0,'R','Chest only. It was there a second ago.'],
  ['e_diamond','Diamond Hands',50000,'L','Never selling.'],['e_rain','Make It Rain',60000,'L','Gold falling from the sky.'],['e_king','King of the Tape',75000,'L','Bow.'],['e_liq','Rekt',0,'L','Chest only. The loudest way to end an argument.']
];
const FREE=[['e_hi','Hey'],['e_gg','GG'],['e_lol','Laughing'],['e_cry','Crying'],['e_hmm','Hmm'],['e_wow','Whoa']];
const SAY=[['q_luck','Good luck!'],['q_nice','Nice call!'],['q_gg','Good game!'],['q_close','So close!'],['q_easy','Too easy!'],['q_knew','I knew it!'],['q_noway','No way!'],['q_oops','Oops!'],['q_hurry','Tick tock!'],['q_thanks','Thanks!'],['q_well','Well played!'],['q_again','One more?']];
const NAME=Object.fromEntries([...FREE,...SHOP].map(e=>[e[0],e[1]])),TEXT=Object.fromEntries(SAY);
const has=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
window.LOS_EMOTES={shop:SHOP,free:FREE.map(e=>e[0]),say:SAY,name:id=>NAME[id]||'',text:id=>has(TEXT,id)?TEXT[id]:'',is:id=>has(ART,id)||has(TEXT,id),art:id=>has(ART,id)?ART[id]():''};

const css=document.createElement('style');
css.textContent=`
.em{display:block;width:100%;height:100%;overflow:visible}.em *{transform-box:fill-box;transform-origin:center}.em [transform]{transform-box:view-box;transform-origin:0 0}
.em .bd,.em .fal{transform-origin:50% 100%}
.em.hop .bd{animation:emHop 1s ease-in-out infinite}@keyframes emHop{0%,100%{transform:none}40%{transform:translateY(-4px) scale(.97,1.04)}70%{transform:scale(1.04,.96)}}
.em.jig .bd{animation:emJig .32s ease-in-out infinite}@keyframes emJig{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg) translateY(-2px)}}
.em.sag .bd{animation:emSag 2s ease-in-out infinite}@keyframes emSag{0%,100%{transform:none}50%{transform:scale(1.05,.93)}}
.em.tilt .bd{animation:emTilt 1.8s ease-in-out infinite}@keyframes emTilt{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(6deg)}}
.em.jump .bd{animation:emJump .9s cubic-bezier(.3,1.6,.5,1) infinite}@keyframes emJump{0%,55%,100%{transform:none}20%{transform:translateY(-7px) scale(.93,1.08)}}
.em.shk .bd{animation:emShk .22s linear infinite}@keyframes emShk{0%,100%{transform:translateX(-1.6px)}50%{transform:translateX(1.6px) rotate(1.5deg)}}
.em.nod .bd,.em .crn{animation:emNod 1.4s ease-in-out infinite}@keyframes emNod{0%,100%{transform:none}50%{transform:translateY(3px)}}
.em.chg .bd{animation:emChg .7s ease-in-out infinite}@keyframes emChg{0%,100%{transform:none}50%{transform:scale(1.08) translateY(2px)}}
.em.shn{filter:drop-shadow(0 0 5px #7df9ff)}.em.shn .bd{animation:emSag 1.6s ease-in-out infinite}
.em .wv{animation:emWv .5s ease-in-out infinite alternate}@keyframes emWv{from{transform:translate(-3px,2px)}to{transform:translate(4px,-5px)}}
.em .wv2{transform-origin:20% 90%;animation:emWv2 .8s ease-in-out infinite alternate}@keyframes emWv2{from{transform:rotate(-10deg)}to{transform:rotate(8deg) scale(1.08)}}
.em .pp{animation:emPp .8s ease-in-out infinite}@keyframes emPp{0%,100%{transform:none}50%{transform:scale(1.14)}}
.em .tear{animation:emTear 1s ease-in infinite}.em .t2{animation-delay:.45s}@keyframes emTear{0%{transform:scale(.3);opacity:0}25%{transform:none;opacity:1}100%{transform:translateY(22px);opacity:0}}
.em .zz{animation:emZz 1.8s ease-in-out infinite}.em .z1{animation-delay:.3s}.em .z2{animation-delay:.6s}@keyframes emZz{0%{opacity:0;transform:translateY(6px)}40%,70%{opacity:1}100%{opacity:0;transform:translate(3px,-6px)}}
.em .fl{transform-origin:50% 100%;animation:emFl .18s linear infinite alternate}@keyframes emFl{from{transform:scaleY(.86)}to{transform:scale(1.04,1.1)}}
.em .stm{animation:emStm 1.2s ease-in-out infinite}@keyframes emStm{0%{opacity:0;transform:translateY(5px)}50%{opacity:.9}100%{opacity:0;transform:translateY(-4px)}}
.em .sip{animation:emSip 2s ease-in-out infinite}@keyframes emSip{0%,60%,100%{transform:none}30%{transform:translate(-9px,-5px) rotate(-14deg)}}
.em .shd{animation:emShd 1.8s cubic-bezier(.3,1.5,.5,1) infinite}@keyframes emShd{0%{transform:translateY(-14px)}25%,100%{transform:none}}
.em .k1,.em .k2,.em .k3{animation:emK .7s ease-out infinite}.em .k2{animation-delay:.2s}.em .k3{animation-delay:.4s}@keyframes emK{0%,100%{transform:none}40%{transform:translateY(-10px)}}
.em .dp{animation:emSip 1.6s ease-in-out infinite}
.em .rk3{animation:emRk 1.1s ease-in-out infinite}@keyframes emRk{0%,100%{transform:translate(-3px,4px)}50%{transform:translate(4px,-5px)}}
.em .tw1,.em .tw2{animation:emTw 1s ease-in-out infinite alternate}.em .tw2{animation-delay:.5s}@keyframes emTw{from{opacity:.15;transform:scale(.5)}to{opacity:1;transform:none}}
.em .arw{stroke-dasharray:100;animation:emArw 1.6s ease-out infinite}@keyframes emArw{0%{stroke-dashoffset:100}50%,100%{stroke-dashoffset:0}}
.em .hd{animation:emHd 1.6s ease-out infinite}@keyframes emHd{0%,42%{opacity:0;transform:scale(.3)}55%,100%{opacity:1;transform:none}}
.em .bg1,.em .bg2{animation:emBg 1s ease-in-out infinite alternate}.em .bg2{animation-direction:alternate-reverse}@keyframes emBg{from{transform:none}to{transform:translateY(3px)}}
.em .clw{stroke-dasharray:100;animation:emClw 1.2s ease-out infinite}@keyframes emClw{0%{stroke-dashoffset:100}25%,70%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
.em .fal{animation:emFal 1.5s ease-in infinite}@keyframes emFal{0%,35%{transform:none}60%,85%{transform:translate(-14px,2px) rotate(80deg)}100%{transform:none}}
.em .rug{animation:emRug 1.5s ease-in-out infinite}@keyframes emRug{0%,25%{transform:none;opacity:1}45%,85%{transform:translateX(34px);opacity:0}100%{transform:none;opacity:1}}
.em .r1,.em .r2,.em .r3{animation:emR 1.1s linear infinite}.em .r2{animation-delay:.35s}.em .r3{animation-delay:.7s}@keyframes emR{0%{transform:translateY(-8px);opacity:0}15%{opacity:1}85%{opacity:1}100%{transform:translateY(68px) rotate(200deg);opacity:0}}
.em .ray{animation:emTw .4s linear infinite alternate}.em g:nth-child(even)>.ray{animation-delay:.2s}
@media(prefers-reduced-motion:reduce){.em *{animation:none!important}}`;
document.head.appendChild(css);
})();
