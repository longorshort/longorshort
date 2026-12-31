/* Compete: the parts every player and the server must agree on. Which chart a seed deals, what the House desks do on it,
   and how a list of orders replays into a result. Browser: window.LOS_AC. Node: globalThis.LOS_AC (after replay-core.js). */
(function(root){
'use strict';
const RC=root.LOS_RC,abs=Math.abs;
const RULES={cash:100000,lev:20,past:700,duel:{bars:180,step:1500},ko:{bars:180,step:1500,cuts:[60,120],cap:8},day:{bars:240,step:1500}};
/* the markets in /intraday: name and group. Stocks, indexes and metals are cut to New York hours, crypto runs all day. */
const MKT={NAS100:['Nasdaq-100','index'],SP500:['S&P 500','index'],NVDA:['Nvidia','stock'],TSLA:['Tesla','stock'],AAPL:['Apple','stock'],MSFT:['Microsoft','stock'],GOOGL:['Alphabet','stock'],AMZN:['Amazon','stock'],META:['Meta','stock'],AMD:['AMD','stock'],MU:['Micron','stock'],INTC:['Intel','stock'],COIN:['Coinbase','stock'],HOOD:['Robinhood','stock'],PLTR:['Palantir','stock'],
 GOLD:['Gold','metal'],SILVER:['Silver','metal'],OIL:['Crude oil','metal'],BTC:['Bitcoin','crypto'],ETH:['Ethereum','crypto'],SOL:['Solana','crypto'],XRP:['XRP','crypto'],DOGE:['Dogecoin','crypto']},tick=s=>({crypto:s+'/USD',index:'US index',metal:'commodity'})[MKT[s][1]]||s;
/* how often each group is dealt, whatever number of files it has */
const MIX=[['index',.35],['stock',.65],['metal',.75],['crypto',1]];
function pick(L,r){let k=r();k=MIX.find(x=>k<x[1])[0];const G=L.filter(x=>MKT[x[0].split('-')[0]][1]===k),Q=G.length?G:L;return Q[Math.floor(r()*Q.length)]}
const CREDIT='<a href="https://hydromancer.xyz/docs/reservoir" target="_blank" rel="noopener">Data: Hydromancer Reservoir</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>';
const DAY_PRIZES=[5000,2500,1500,500,500,500,500,500,500,500];
function rng(a){a>>>=0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function decode(d){const k=10**d.d,b=[],a=d.a;let t=d.t,p=d.p,g=0;for(let i=0;i*5<a.length;i++){if(d.g[g]&&d.g[g][0]===i)t+=d.g[g++][1]*d.s;const q=i*5,o=p+a[q],c=o+a[q+3];b.push({t,o:o/k,h:(Math.max(o,c)+a[q+1])/k,l:(Math.min(o,c)-a[q+2])/k,c:c/k,v:a[q+4],...(d.r?{r:1}:{})});t+=d.s;p=c}return RC.ny(b)}
/* every chart starts at a 9:30 New York open. index rows are [name,t0,t1,count]; load(name) returns the file. Dead stretches are dealt again. */
/* the candle sizes on every picker. Compete's Custom also takes any whole minute from 1 to 45 and 2 or 3 hours.
   Each is built from the closest stored size below it. Daily comes from data.json, dealt by dealDay. */
const SIZES=[[1,'1 min'],[3,'3 min'],[5,'5 min'],[10,'10 min'],[15,'15 min'],[30,'30 min'],[60,'1 hour'],[240,'4 hour'],[1440,'Daily']];
const okTf=t=>Number.isInteger(t)&&(t>=1&&t<=45||t===60||t===120||t===180||t===240||t===1440);
/* candles a file gives at m minutes. New York days are 390 minutes, so their last candle can be short. */
const fits=(x,sm,m)=>MKT[x[0].split('-')[0]][1]==='crypto'?x[3]*sm/m:x[3]/Math.ceil(390/sm)*Math.ceil(390/m);
const src=t=>t>=60?['1h',60]:t%5?['1m',1]:['5m',5];
function merge(B,k,tf){if(k===1)return B;const o=[],q=tf*60;let c=null,id=null;for(const b of B){const n=b.r?RC.sess(b,tf):Math.floor(b.t/q);if(n!==id){if(c)o.push(c);id=n;c={t:b.r?b.t:n*q,r:b.r,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v}}else{if(b.h>c.h)c.h=b.h;if(b.l<c.l)c.l=b.l;c.c=b.c;c.v+=b.v}}if(c)o.push(c);return o}
/* cache key for a chart file: changes when the file is rebuilt, so a browser never mixes old and new charts */
const ver=(ix,n)=>{const x=(ix||[]).find(y=>y[0]===n);return x?`?v=${x[2]}-${x[3]}`:''};
async function deal(seed,bars,index,load,tf=5){
  const past=tf<20?RULES.past:tf>=180?120:300,[sz,m]=src(tf),k=tf/m,r=rng(seed),L=index.filter(x=>x[0].includes('-'+sz+'-')&&(tf<60?x[3]/k:fits(x,m,tf)-20)>past+bars+4),flat=.022*Math.min(3,Math.sqrt(tf/5));
  for(let z=0;;z++){const [name,,,n0]=pick(L,r),f=await load(name),A=merge(decode(f),k,tf),n=k===1?n0:A.length,O=RC.opens(RC.ny(A),tf).filter(i=>i>=past&&i<n-bars),x=r(),at=O.length?O[Math.floor(x*O.length)]:past+Math.floor(x*(n-past-bars-1)),B=A.slice(at-past,at+bars),P=B.slice(past),hi=Math.max(...P.map(b=>b.h)),lo=Math.min(...P.map(b=>b.l));
    const s=name.split('-')[0];if((hi/lo-1)<flat*(MKT[s][1]==='index'?.3:MKT[s][1]==='crypto'?1:.7)&&z<12)continue;return {bars:B,at:past,dec:f.d,key:s,sym:tick(s),name:MKT[s][0],kind:MKT[s][1]}}}
/* a daily chart from data.json, 2010 on. Currencies are left out: most only have closing prices. */
function dealDay(seed,bars,D){
  const past=320,r=rng(seed),L=D.filter(e=>e.k!=='fx'&&e.s!=='VIX'&&e.dy.length>past+bars+20);
  for(let z=0;;z++){const e=L[Math.floor(r()*L.length)],at=past+Math.floor(r()*(e.dy.length-bars-past)),w=e.dy.slice(at-past,at+bars);if(z<400&&w.some((d,j)=>j&&d.b))continue;
    return {bars:w.map(d=>({t:d.t/1e3,o:d.o,h:d.h,l:d.l,c:d.c,v:d.v>1?d.v:0})),at:past,sym:e.s,name:e.n,kind:e.k,nv:e.nv}}}
/* the House desks: published rules, no peeking. Each one sees only candles that have closed. */
const cross=(a,b,i)=>a[i]==null||b[i]==null?0:Math.sign(a[i]-b[i]);
const DESKS=[
 {id:'trend',n:'Trend Desk',c:'#4ea3ff',d:'Follows the 9 and 21 EMA',f:x=>{const a=RC.ema(x.c,9),b=RC.ema(x.c,21);return i=>cross(a,b,i)}},
 {id:'break',n:'Breakout Desk',c:'#ffb020',d:'Buys 24-candle highs, sells lows',f:x=>{let s=0;return i=>{let h=-1/0,l=1/0;for(let j=i-24;j<i;j++){h=Math.max(h,x.h[j]);l=Math.min(l,x.l[j])}if(x.c[i]>h)s=1;else if(x.c[i]<l)s=-1;return s}}},
 {id:'fade',n:'Reversal Desk',c:'#ff5fa8',d:'Fades RSI extremes',f:x=>{const r=RC.rsi(x.c,14);let s=0;return i=>{if(r[i]<30)s=1;else if(r[i]>70)s=-1;else if(s>0&&r[i]>55||s<0&&r[i]<45)s=0;return s}}},
 {id:'mom',n:'Momentum Desk',c:'#35d399',d:'Goes with the last 12 candles',f:x=>i=>{const m=x.c[i]/x.c[i-12]-1;return abs(m)<.002?0:Math.sign(m)}},
 {id:'range',n:'Range Desk',c:'#b45cff',d:'Sells the top band, buys the bottom',f:x=>{const B=RC.IND.bb.calc(x.b,[20,2]);let s=0;return i=>{if(x.c[i]>B[0][i])s=-1;else if(x.c[i]<B[2][i])s=1;return s}}},
 {id:'swing',n:'Swing Desk',c:'#6ff0e0',d:'20 and 50 EMA, slow and steady',f:x=>{const a=RC.ema(x.c,20),b=RC.ema(x.c,50);return i=>cross(a,b,i)}},
 {id:'vwap',n:'VWAP Desk',c:'#cbff4d',d:'Long above VWAP, short below',f:x=>{const v=RC.IND.vwap.calc(x.b,[],x.tf)[0];return i=>v[i]==null?0:Math.sign(x.c[i]-v[i])}}];
/* equity after each played candle */
function desk(d,bars,at,tf=5){
  const x={b:bars,tf,c:bars.map(b=>b.c),h:bars.map(b=>b.h),l:bars.map(b=>b.l)},sig=d.f(x),a=new RC.Account({cash:RULES.cash,lev:RULES.lev}),eq=[];let cur=0,hold=0;for(let i=at-40;i<at;i++)sig(i);
  for(let i=at;i<bars.length;i++){const s=sig(i-1);hold++;if(s!==cur&&hold>5){a.flat(bars[i-1].c,i-1,'x',0);if(s)a.market(s,a.bal*3.5/bars[i-1].c,bars[i-1].c,i-1);cur=s;hold=0}a.step(bars[i],i);eq.push(a.equity(bars[i].c))}return eq}
/* log rows are [barIndex, op, ...]. Same order as the player made them. */
function replay(bars,at,log){
  const a=new RC.Account({cash:RULES.cash,lev:RULES.lev,floor:RULES.cash*.5});let k=0,i=at;const fin=v=>typeof v==='number'&&isFinite(v)?v:0;
  for(;i<=bars.length;i++){const px=bars[i-1].c;while(k<log.length&&log[k][0]===i){const [,op,p,q,r,s,t]=log[k++],f=id=>a.pos.find(x=>x.id===id)||a.ord.find(x=>x.id===id);
      if(op==='m')a.market(p>0?1:-1,fin(q),px,i-1,{sl:fin(r),tp:fin(s)});else if(op==='l'||op==='s')a.place(op==='l'?'limit':'stop',p>0?1:-1,fin(q),fin(r),px,{sl:fin(s),tp:fin(t)});
      else if(op==='c')a.close(p,px,i-1,'Closed',q>0&&q<1?q:1);else if(op==='x')a.cancel(p);else if(op==='e'){const o=f(p);if(o){const pos=a.pos.includes(o),ref=pos?px:fin(s)||o.at;if(!pos&&fin(s)){o.at=s;o.type=(s-px)*o.side<0?'limit':'stop'}o.sl=fin(q)&&(q-ref)*o.side<0?q:0;o.tp=fin(r)&&(r-ref)*o.side>0?r:0}}}
    if(k<log.length&&log[k][0]<i)return {err:'order'};if(i===bars.length||a.bust)break;a.step(bars[i],i)}
  const px=bars[Math.min(i,bars.length-1)].c;if(!a.bust)a.flat(bars[bars.length-1].c,bars.length-1,'Session end',0);const st=a.stats(px);return {eq:a.bal,trades:st.n,wins:st.wins,bust:a.bust}}
root.LOS_AC={RULES,MKT,pick,tick,CREDIT,okTf,SIZES,src,merge,dealDay,DAY_PRIZES,rng,hash,decode,deal,DESKS,desk,replay,ver};
})(typeof window!=='undefined'?window:globalThis);
