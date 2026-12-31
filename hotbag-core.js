/* Hot Bag rules, no page needed. One chart, one bag. Whoever holds it picks a side, sits through one to five candles and passes it on.
   If price touches the line, the bag bursts in their hands. Every pass moves the line closer.
   A game is a seed plus a string of digits, one per holder, so a link carries the whole thing. */
(function(root){
'use strict';
const BACK=40,MAX=5,TURNS=12,LEN=BACK+MAX*TURNS;
/* how far the line sits from the holder's entry, in daily swings of this chart: 3.4 for the first holder, then closer with every pass */
const gap=k=>Math.max(1.15,3.4*Math.pow(.885,k));
const rngOf=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const vol=c=>{const r=[];for(let i=1;i<c.length;i++)r.push(Math.log(c[i].c/c[i-1].c));const f=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)};return Math.max(1e-6,.45*f(r)+.55*f(r.slice(-20)))};
/* one digit per holder: 0-4 long for 1-5 candles, 5-9 short for 1-5 candles */
const enc=(dir,n)=>String((dir>0?0:5)+n-1),dec=d=>({dir:+d<5?1:-1,n:+d%5+1});
const line=(px,s,k,dir)=>px*Math.exp(-dir*gap(k)*s);
/* plays the string back: where each holder came in, what the bag was worth, and who it burst on */
function replay(bars,turns){
  const s=vol(bars.slice(0,BACK));let at=BACK,val=1000,pop=-1;const L=[];
  for(let k=0;k<turns.length&&pop<0;k++){
    const {dir,n}=dec(turns[k]),e=bars[at-1].c,ln=line(e,s,k,dir),v0=val,t={k,dir,from:at,n:0,entry:e,line:ln,v0};
    for(let i=0;i<n;i++){const b=bars[at++];t.n++;if(dir>0?b.l<=ln:b.h>=ln){pop=k;break}}
    val=pop>=0?0:Math.max(1,Math.round(v0*(1+dir*Math.log(bars[at-1].c/e)/s*.12)));t.v1=val;L.push(t)}
  return {s,at,val,pop,turns:L,out:pop<0&&L.length>=TURNS}}
/* a House desk: leans with the last few candles, gets nervous near the line. It only ever sees candles that have already printed. */
function desk(bars,at,r){const m=bars[at-1].c-bars[at-5].c;return {dir:(r()<.6)===(m>=0)?1:-1,n:1+[.28,.55,.78,.92].filter(x=>r()>x).length}}
const nervous=(px,t)=>Math.abs(Math.log(px/t.line))<.35*Math.abs(Math.log(t.entry/t.line));
root.LOS_HC={BACK,MAX,TURNS,LEN,gap,rngOf,vol,enc,dec,line,replay,desk,nervous};
})(typeof window!=='undefined'?window:globalThis);
