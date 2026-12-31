/* Fake Out rules, no page needed: turns a drawn line into candles that move like the chart they continue.
   Every candle's body, gap and wicks are borrowed from a real candle earlier in the same chart, so the texture matches. */
(function(root){
'use strict';
const N=60,H=20,K=4;
const rngOf=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const L=Math.log,sd=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)};
/* what the real candles look like: move, gap from the last close, wicks, volume */
function shapes(c){const s=[];for(let i=1;i<c.length;i++){const p=c[i-1].c,b=c[i];s.push({r:L(b.c/p),g:L(b.o/p),u:L(b.h/Math.max(b.o,b.c)),d:L(Math.min(b.o,b.c)/b.l),v:b.v})}return s}
const vol=c=>{const s=shapes(c).map(x=>x.r);return Math.max(1e-6,.45*sd(s)+.55*sd(s.slice(-22)))};
const mean=(S,k)=>S.reduce((a,x)=>a+Math.abs(x[k]),0)/S.length+1e-7;
/* what a different real chart did after its own 60 candles, resized to this chart: moves, gaps, wicks and volume all come along */
function donor(hist,other,flip){
  const a=other.slice(0,N),A=shapes(a),B=shapes(other.slice(N-1,N+H)),S=shapes(hist),k=vol(hist)/vol(a),f=flip?-1:1,z={};for(const q of ['g','u','d','v'])z[q]=q==='v'?mean(S,q)/mean(A,q):Math.min(4,mean(S,q)/mean(A,q));
  return B.map(x=>({r:x.r*k*f,g:x.g*z.g*f,u:(flip?x.d:x.u)*z[flip?'d':'u'],d:(flip?x.u:x.d)*z[flip?'u':'d'],v:x.v*z.v}))}
function build(hist,path,D,dp){
  const e0=hist[hist.length-1].c,m=10**(dp||2),rd=p=>Math.max(1,Math.round(p*m))/m;let pc=e0;
  return path.map((v,i)=>{const b=D[i],c=rd(e0*Math.exp(v)),o=rd(pc*Math.exp(b.g)),h=rd(Math.max(o,c)*Math.exp(b.u)),l=rd(Math.min(o,c)*Math.exp(-b.d));pc=c;return {o,h:Math.max(h,o,c),l:Math.min(l,o,c),c,v:Math.max(1,Math.round(b.v))}})}
/* a House fake: the donor's ending as it was */
function house(hist,other,flip,dp){let t=0;const D=donor(hist,other,flip);return build(hist,D.map(x=>t+=x.r),D,dp)}
/* a drawn fake: the player's 20 closes (log moves from the last price) carry the direction, the donor supplies the day-to-day noise */
function drawn(hist,line,other,dp){
  const D=donor(hist,other,false),s=vol(hist),st=line.map((v,i)=>v-(i?line[i-1]:0)),lv=st.reduce((a,x)=>a+x*x,0)/H,ds=sd(D.map(x=>x.r)),q=Math.sqrt(Math.max(.45*ds*ds,ds*ds-lv));
  let t=0;const cum=D.map(x=>t+=x.r),kn=[-1,4,9,14,19],at=i=>i<0?0:cum[i],w=cum.map((v,i)=>{let j=0;while(i>kn[j+1])j++;return v-(at(kn[j])+(at(kn[j+1])-at(kn[j]))*(i-kn[j])/(kn[j+1]-kn[j]))}),
    ws=sd(w.map((v,i)=>v-(i?w[i-1]:0)))||1e-7,path=line.map((v,i)=>v+w[i]*Math.min(1.6,q/ws)),r=path.map((v,i)=>v-(i?path[i-1]:0));
  /* biggest move gets the donor's biggest candle, and so on down */
  const by=a=>a.map((v,i)=>[Math.abs(v),i]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]),R=by(r),Q=by(D.map(x=>x.r)),E=[];R.forEach((i,k)=>{const x=D[Q[k]],f=x.r*r[i]<0;E[i]={g:f?-x.g:x.g,u:f?x.d:x.u,d:f?x.u:x.d,v:x.v}});
  return build(hist,path,E,dp)}
const apart=(a,b,s)=>Math.max(...a.map((x,i)=>Math.abs(L(x.c/b[i].c))))/(s*Math.sqrt(H));
/* a drawn line travels in a link as 20 numbers, each one a step on a 61-step ladder of this chart's own swings */
const AZ='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LIM=s=>3.2*s*Math.sqrt(H),pack=(line,s)=>line.map(v=>AZ[30+Math.max(-30,Math.min(30,Math.round(v/LIM(s)*30)))]).join(''),unpack=(t,s)=>/^[0-9a-zA-Y]{20}$/.test(t)?[...t].map(x=>(AZ.indexOf(x)-30)/30*LIM(s)):null;
const api={N,H,K,rngOf,shapes,vol,house,drawn,apart,pack,unpack,LIM,sd};
root.LOS_FC=api;
})(typeof window!=='undefined'?window:globalThis);
