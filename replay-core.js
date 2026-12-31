/* Replay: the parts with no screen in them. Order fills, indicators, timeframes and chart file reading.
   Works in the browser (window.LOS_RC) and in node, so scripts/test-replay.mjs can check it. */
(function(root){
'use strict';
const DAY=86400,abs=Math.abs;

/* ---------- account and fills ---------- */
/* One account that trades one chart. Bars are {o,h,l,c,v,t}. Inside a bar price is walked open, nearer extreme,
   other extreme, close, and every order that sits on that path fills in the order price reaches it. */
class Account{
  constructor(o={}){this.start=o.cash||100000;this.bal=this.start;this.lev=o.lev||5;this.pv=o.pv||1;this.inv=!!o.inv;this.floor=o.floor||0;this.pos=[];this.ord=[];this.hist=[];this.eq=[];this.n=0;this.bust=false;this.peak=this.start;this.dd=0;this.ev=[]}
  /* money for a move from a to b on q units. inv: the quote currency isn't dollars, so convert at the exit price. */
  pnlAt(p,px){const d=p.side*(px-p.entry)*p.qty*this.pv;return this.inv?d/px:d}
  val(q,px){return this.inv?q*this.pv:q*px*this.pv}
  open(px){let s=0;for(const p of this.pos)s+=this.pnlAt(p,px);return s}
  equity(px){return this.bal+this.open(px)}
  used(px){let s=0;for(const p of this.pos)s+=this.val(p.qty,px);return s}
  room(px){return Math.max(0,this.equity(px)*this.lev-this.used(px))}
  maxQty(px){return this.room(px)/this.val(1,px)}
  market(side,qty,px,i,o={}){
    if(!(qty>0))return {err:'Set a size first.'};
    if(this.val(qty,px)>this.room(px)*1.0001)return {err:'That is more than your buying power.'};
    const bad=this.badExits(side,px,o.sl,o.tp);if(bad)return {err:bad};
    const p={id:++this.n,side,qty,q0:qty,entry:px,sl:o.sl||0,tp:o.tp||0,risk:o.sl?abs(px-o.sl)*qty*this.pv/(this.inv?px:1):0,i0:i,t0:o.t||0,hi:px,lo:px};this.pos.push(p);this.ev.push({k:'open',p,px});return {pos:p}}
  badExits(side,px,sl,tp){if(sl&&(sl-px)*side>=0)return side>0?'A stop loss on a long goes below the entry.':'A stop loss on a short goes above the entry.';if(tp&&(tp-px)*side<=0)return side>0?'A take profit on a long goes above the entry.':'A take profit on a short goes below the entry.';return ''}
  place(type,side,qty,at,now,o={}){
    if(!(qty>0))return {err:'Set a size first.'};if(!(at>0))return {err:'Set an order price.'};
    if(type==='limit'&&(at-now)*side>=0)return {err:side>0?'A buy limit goes below the current price.':'A sell limit goes above the current price.'};
    if(type==='stop'&&(at-now)*side<=0)return {err:side>0?'A buy stop goes above the current price.':'A sell stop goes below the current price.'};
    if(this.val(qty,at)>this.room(now)*1.0001)return {err:'That is more than your buying power.'};
    const bad=this.badExits(side,at,o.sl,o.tp);if(bad)return {err:bad};
    const r={id:++this.n,type,side,qty,at,sl:o.sl||0,tp:o.tp||0};this.ord.push(r);return {ord:r}}
  cancel(id){this.ord=this.ord.filter(o=>o.id!==id)}
  close(id,px,i,why='Closed',frac=1,t=0){
    const p=this.pos.find(x=>x.id===id);if(!p)return null;const q=frac>=1?p.qty:p.qty*frac,part=Object.assign({},p,{qty:q}),pnl=this.pnlAt(part,px);this.bal+=pnl;
    const risk=p.risk*(q/p.q0),h={id:p.id,side:p.side,qty:q,entry:p.entry,exit:px,pnl,r:risk?pnl/risk:null,i0:p.i0,i1:i,t0:p.t0,t1:t,why,sl:p.sl,tp:p.tp,mfe:p.side>0?p.hi-p.entry:p.entry-p.lo,mae:p.side>0?p.entry-p.lo:p.hi-p.entry};this.hist.push(h);this.ev.push({k:'close',h,px});
    if(frac>=1)this.pos=this.pos.filter(x=>x!==p);else p.qty-=q;return h}
  flat(px,i,why,t){for(const p of this.pos.slice())this.close(p.id,px,i,why,1,t)}
  /* every level price could touch while it moves from a to b, nearest first */
  next(a,b){
    const up=b>=a,hit=[];const add=(lv,f)=>{if(up?lv>=a&&lv<=b:lv<=a&&lv>=b)hit.push([abs(lv-a),lv,f])};
    for(const p of this.pos){if(p.sl&&(p.side>0?!up:up))add(p.sl,{k:'sl',p});if(p.tp&&(p.side>0?up:!up))add(p.tp,{k:'tp',p})}
    for(const o of this.ord){const wantsUp=(o.type==='stop')===(o.side>0);if(wantsUp===up)add(o.at,{k:'ord',o})}
    if(this.floor&&this.pos.length){let q=0,k=this.bal;for(const p of this.pos){const m=p.side*p.qty*this.pv/(this.inv?a:1);q+=m;k-=m*p.entry}if(q){const lv=(this.floor-k)/q;if(lv>0)add(lv,{k:'floor'})}}
    hit.sort((x,y)=>x[0]-y[0]||(x[2].k==='sl'?-1:1));return hit[0]}
  run(f,px,i,t){
    if(f.k==='sl')this.close(f.p.id,px,i,'Stop loss',1,t);else if(f.k==='tp')this.close(f.p.id,px,i,'Take profit',1,t);
    else if(f.k==='floor'){this.bust=true;this.flat(px,i,'Loss limit',t);this.ord=[]}
    else{this.cancel(f.o.id);if(this.val(f.o.qty,px)<=this.room(px)*1.0001){const r=this.market(f.o.side,f.o.qty,px,i,{sl:f.o.sl,tp:f.o.tp,t});if(r.err)this.ev.push({k:'rej',o:f.o,err:r.err})}else this.ev.push({k:'rej',o:f.o,err:'Order dropped. Not enough buying power.'})}}
  mark(px){const e=this.equity(px);if(e>this.peak)this.peak=e;this.dd=Math.max(this.dd,this.peak>0?(this.peak-e)/this.peak:0);for(const p of this.pos){if(px>p.hi)p.hi=px;if(px<p.lo)p.lo=px}return e}
  step(b,i){
    this.ev=[];const t=b.t;
    /* the open can jump past a level: those fill at the open */
    let g=60;while(g--&&!this.bust){let f=null;for(const p of this.pos){if(p.sl&&(p.sl-b.o)*p.side>=0){f={k:'sl',p};break}if(p.tp&&(p.tp-b.o)*p.side<=0){f={k:'tp',p};break}}
      if(!f)for(const o of this.ord){const wantsUp=(o.type==='stop')===(o.side>0);if(wantsUp?b.o>=o.at:b.o<=o.at){f={k:'ord',o};break}}
      if(!f&&this.floor&&this.pos.length&&this.equity(b.o)<=this.floor)f={k:'floor'};if(!f)break;this.run(f,b.o,i,t)}
    this.mark(b.o);let cur=b.o;const path=b.h-b.o<=b.o-b.l?[b.h,b.l,b.c]:[b.l,b.h,b.c];
    for(const to of path){let n=60;while(n--&&!this.bust){const f=this.next(cur,to);if(!f)break;cur=f[1];this.mark(cur);this.run(f[2],cur,i,t)}cur=to;this.mark(cur)}
    this.eq.push(this.equity(b.c));return this.ev}
  stats(px){
    const h=this.hist,w=h.filter(x=>x.pnl>0),l=h.filter(x=>x.pnl<0),sum=a=>a.reduce((s,x)=>s+x.pnl,0),gw=sum(w),gl=-sum(l),rs=h.filter(x=>x.r!=null),net=this.equity(px)-this.start;let ws=0,ls=0,bw=0,bl=0;for(const x of h){if(x.pnl>0){ws++;ls=0}else if(x.pnl<0){ls++;ws=0}bw=Math.max(bw,ws);bl=Math.max(bl,ls)}
    const sd=k=>{const a=h.filter(x=>x.side===k);return {n:a.length,w:a.filter(x=>x.pnl>0).length,net:sum(a)}};
    return {net,ret:net/this.start,n:h.length,wins:w.length,losses:l.length,wr:h.length?w.length/h.length:0,pf:gl?gw/gl:gw?Infinity:0,avgW:w.length?gw/w.length:0,avgL:l.length?gl/l.length:0,exp:h.length?sum(h)/h.length:0,avgR:rs.length?rs.reduce((s,x)=>s+x.r,0)/rs.length:null,dd:this.dd,best:h.length?Math.max(...h.map(x=>x.pnl)):0,worst:h.length?Math.min(...h.map(x=>x.pnl)):0,hold:h.length?h.reduce((s,x)=>s+x.i1-x.i0,0)/h.length:0,bw,bl,long:sd(1),short:sd(-1)}}
}

/* ---------- timeframes ---------- */
const TF=[['1m',1],['2m',2],['3m',3],['5m',5],['10m',10],['15m',15],['30m',30],['45m',45],['1h',60],['2h',120],['4h',240],['D',1440],['W',10080],['M',43200]];
const tfName=m=>(TF.find(x=>x[1]===m)||[m<60?m+'m':m<1440?m/60+'h':Math.round(m/1440)+'D'])[0];
/* New York clock. ny(bars) gives each bar n, its New York wall time in seconds, and days are cut on that when it is there. */
const nth=(y,m,w,k)=>{const d=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(w-d+7)%7+7*(k-1))/1e3},YR={};
function year(y){if(YR[y])return YR[y];const D=864e2,at=(m,d)=>Date.UTC(y,m,d)/1e3,wd=t=>new Date(t*1e3).getUTCDay(),h=new Set(),add=(m,d,sat=1)=>{const t=at(m,d),w=wd(t);if(w===6){if(sat)h.add(t-D)}else h.add(w===0?t+D:t)};
  add(0,1,0);h.add(nth(y,0,1,3));h.add(nth(y,1,1,3));let t=at(4,31);while(wd(t)!==1)t-=D;h.add(t);if(y>=2022)add(5,19);add(6,4);h.add(nth(y,8,1,1));h.add(nth(y,10,4,4));add(11,25);if(y===2025)h.add(at(0,9));
  /* Good Friday is two days before Easter */const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),q=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-q-k)%7,m=Math.floor((a+11*q+22*l)/451),z=q+l-7*m+114;h.add(at(Math.floor(z/31)-1,z%31+1)-2*D);
  return YR[y]={a:nth(y,2,0,2)+7*3600,b:nth(y,10,0,1)+6*3600,h}}
const nyOff=t=>{const y=year(new Date(t*1e3).getUTCFullYear());return t>=y.a&&t<y.b?-14400:-18000};
function ny(bars){for(const b of bars)b.n=b.t+nyOff(b.t);return bars}
/* is the stock market open that day? n is New York wall time */
const mktDay=n=>{const d=Math.floor(n/DAY),w=(d+4)%7;return w>0&&w<6&&!year(new Date(n*1e3).getUTCFullYear()).h.has(d*DAY)};
const OPEN=34200,CLOSE=57600;
/* bars that hold the 9:30 opening bell */
const opens=(b,m)=>{const o=[];for(let i=0;i<b.length;i++){const s=b[i].n%DAY;if(s<=OPEN&&s+m*60>OPEN&&mktDay(b[i].n))o.push(i)}return o};
const wall=b=>b.n??b.t;
/* charts cut to New York hours (r) count their candles from each day's opening bell */
const sess=(b,m)=>Math.floor(b.n/DAY)*1440+Math.floor((b.n%DAY-OPEN)/(m*60));
/* which candle a timestamp belongs to */
function bucket(t,m){if(m===43200){const d=new Date(t*1000);return d.getUTCFullYear()*12+d.getUTCMonth()}if(m===10080)return Math.floor((t/DAY+3)/7);return Math.floor(t/(m*60))}
function baseTf(b){if(b.length<3)return 1440;const d=[];for(let i=1;i<b.length&&i<600;i++)d.push(b[i].t-b[i-1].t);d.sort((x,y)=>x-y);const m=Math.round(d[Math.floor(d.length*.4)]/60);if(m>=27*1440)return 43200;if(m>=6*1440)return 10080;if(m>=1000)return 1440;return Math.max(1,m)}
/* bars[0..n) grouped into candles of m minutes. Each keeps i = the last base bar in it. */
function group(bars,n,m,base){const out=[];if(m<=base){for(let i=0;i<n;i++){const b=bars[i];out.push({t:b.t,n:b.n,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,i})}return out}
  let k=null,c=null;for(let i=0;i<n;i++){const b=bars[i],q=b.r&&m<1440?sess(b,m):bucket(m>60?wall(b):b.t,m);if(q!==k){k=q;c={t:b.t,n:b.n,r:b.r,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,i};out.push(c)}else{if(b.h>c.h)c.h=b.h;if(b.l<c.l)c.l=b.l;c.c=b.c;c.v+=b.v;c.i=i}}return out}

/* Candles of m minutes for a chart that plays in base-minute steps, m smaller or larger than base. Only what has printed by now
   is used. o.h1 and o.m1 are stored 1-hour and 1-minute candles of the same market. They fill in the history before bars[0], and
   one of them also draws every size the played candles can't make. o.from is the oldest second to use from them. i is the played candle
   each one ends in, below zero for history. Returns null when what m needs isn't there yet. */
const upTo=(b,t)=>{let a=0,z=b.length;while(a<z){const m=a+z>>1;if(b[m].t<t)a=m+1;else z=m}return a};
const fine=(m,base)=>m<base||m<10080&&m%base>0,useH1=(m,base)=>m>=60&&base%60===0;
function view(bars,n,m,base,o={}){
  if(m===base||!n)return group(bars,n,m,base);
  const F=fine(m,base),t0=bars[0].t,now=bars[n-1].t+base*60,lo=o.from??-Infinity,H=m>=60?o.h1:o.m1,s=m>=60?60:1,M=useH1(m,base)?o.h1:o.m1,A=[],put=(b,i)=>A.push({t:b.t,n:b.n,r:b.r,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,i});
  if(F&&!M)return null;
  if(H){let e=upTo(H,t0);while(e&&H[e-1].t+s*60>t0)e--;for(let j=upTo(H,lo);j<e;j++)put(H[j],Math.floor((j-e)*s/base))}
  if(F){const e=upTo(M,now);let k=0;for(let j=Math.max(upTo(M,t0),upTo(M,lo));j<e;j++){while(k+1<n&&bars[k+1].t<=M[j].t)k++;put(M[j],k)}}
  else for(let i=0;i<n;i++)put(bars[i],i);
  const C=group(A,A.length,m,m===1?1:0);for(const c of C)c.i=A[c.i].i;return C}

/* ---------- indicators: each takes candles and returns arrays the same length, null until ready ---------- */
const nul=n=>new Array(n).fill(null);
function sma(x,n){const o=nul(x.length);let s=0,k=0;for(let i=0;i<x.length;i++){if(x[i]==null)continue;s+=x[i];k++;if(k>n){s-=x[i-n];k=n}if(k===n)o[i]=s/n}return o}
function smooth(x,n,a){const o=nul(x.length);let s=0,k=0,e=null;for(let i=0;i<x.length;i++){if(x[i]==null)continue;if(e==null){s+=x[i];if(++k===n)o[i]=e=s/n}else o[i]=e=e+(x[i]-e)*a}return o}
const ema=(x,n)=>smooth(x,n,2/(n+1)),rma=(x,n)=>smooth(x,n,1/n);
function wma(x,n){const o=nul(x.length),d=n*(n+1)/2;for(let i=n-1;i<x.length;i++){let s=0,ok=1;for(let k=0;k<n;k++){const v=x[i-k];if(v==null){ok=0;break}s+=v*(n-k)}if(ok)o[i]=s/d}return o}
function trange(c){return c.map((b,i)=>i?Math.max(b.h-b.l,abs(b.h-c[i-1].c),abs(b.l-c[i-1].c)):b.h-b.l)}
const atr=(c,n)=>rma(trange(c),n),cl=c=>c.map(b=>b.c);
function rsi(x,n){const u=x.map((v,i)=>i?Math.max(0,v-x[i-1]):null),d=x.map((v,i)=>i?Math.max(0,x[i-1]-v):null),a=rma(u,n),b=rma(d,n);return a.map((v,i)=>v==null?null:b[i]===0?100:100-100/(1+v/b[i]))}
function hl(c,n){const hi=nul(c.length),lo=nul(c.length);for(let i=n-1;i<c.length;i++){let a=-Infinity,b=Infinity;for(let k=i-n+1;k<=i;k++){if(c[k].h>a)a=c[k].h;if(c[k].l<b)b=c[k].l}hi[i]=a;lo[i]=b}return [hi,lo]}
const IND={
  ema:{n:'EMA',f:'Exponential moving average',on:1,p:[['Length',20]],col:['#f5c542'],calc:(c,[n])=>[ema(cl(c),n)]},
  sma:{n:'SMA',f:'Simple moving average',on:1,p:[['Length',50]],col:['#4ea3ff'],calc:(c,[n])=>[sma(cl(c),n)]},
  wma:{n:'WMA',f:'Weighted moving average',on:1,p:[['Length',20]],col:['#ff9f5a'],calc:(c,[n])=>[wma(cl(c),n)]},
  bb:{n:'BB',f:'Bollinger Bands',on:1,p:[['Length',20],['Width',2]],col:['#8fb4ff','#8b93a3','#8fb4ff'],calc:(c,[n,k])=>{const x=cl(c),m=sma(x,n),u=nul(x.length),d=nul(x.length);for(let i=n-1;i<x.length;i++){let s=0;for(let j=i-n+1;j<=i;j++)s+=(x[j]-m[i])**2;s=Math.sqrt(s/n)*k;u[i]=m[i]+s;d[i]=m[i]-s}return [u,m,d]}},
  vwap:{n:'VWAP',f:'Volume weighted average price',on:1,p:[],col:['#c08bff'],calc:(c,_,m)=>{let k=null,a=0,v=0;return [c.map(b=>{const q=bucket(wall(b),m<1440?1440:43200);if(q!==k){k=q;a=v=0}const w=b.v>0?b.v:1;a+=(b.h+b.l+b.c)/3*w;v+=w;return a/v})]}},
  st:{n:'Supertrend',f:'Trend line that flips with price',on:1,p:[['Length',10],['Factor',3]],col:['#35d399','#f36b76'],calc:(c,[n,k])=>{const a=atr(c,n),up=nul(c.length),dn=nul(c.length);let U=0,D=0,dir=1;for(let i=0;i<c.length;i++){if(a[i]==null)continue;const m=(c[i].h+c[i].l)/2,u=m+k*a[i],d=m-k*a[i],pc=i?c[i-1].c:c[i].c;D=D&&(d>D||pc<D)?d:D||d;U=U&&(u<U||pc>U)?u:U||u;if(dir>0&&c[i].c<D){dir=-1;U=u}else if(dir<0&&c[i].c>U){dir=1;D=d}if(dir>0)up[i]=D;else dn[i]=U}return [up,dn]}},
  don:{n:'Donchian',f:'Highest high and lowest low',on:1,p:[['Length',20]],col:['#5ce1e6','#5ce1e6'],calc:(c,[n])=>hl(c,n)},
  ob:{n:'Order blocks',f:'Zones left by heavy volume, until price breaks them',on:1,p:[['Volume swing',5],['Zones each side',3]],col:[],calc:()=>[],boxes:(c,[n,m])=>{const B=[];let os=0;for(let i=n*2;i<c.length;i++){let H=-Infinity,L=Infinity;for(let j=i-n+1;j<=i;j++){H=Math.max(H,c[j].h);L=Math.min(L,c[j].l)}const p=c[i-n];if(p.h>H)os=-1;else if(p.l<L)os=1;for(const b of B)if(!b.end&&(b.up?c[i].c<b.lo:c[i].c>b.hi))b.end=c[i].t;let pk=os!==0;for(let j=i-n*2;pk&&j<=i;j++)if(j!==i-n&&c[j].v>=p.v)pk=false;if(pk)B.push(os>0?{up:1,t:p.t,lo:p.l,hi:(p.h+p.l)/2}:{up:0,t:p.t,lo:(p.h+p.l)/2,hi:p.h})}const live=B.filter(b=>!b.end);return [...live.filter(b=>b.up).slice(-m),...live.filter(b=>!b.up).slice(-m)]}},
  orb:{n:'Opening range',f:'High and low of the first minutes after the open',on:1,p:[['Minutes',30]],col:['#ff9f5a','#ff9f5a'],calc:(c,[n],m)=>{const u=nul(c.length),d=nul(c.length);if(m>=1440)return [u,d];let q=null,t0=0,h=0,l=0;c.forEach((b,i)=>{const k=b.n==null?bucket(b.t,1440):Math.floor((b.n-OPEN)/DAY);if(k!==q){q=k;t0=b.t;h=b.h;l=b.l}else if(b.t-t0<n*60){h=Math.max(h,b.h);l=Math.min(l,b.l)}if(b.t-t0>=(n-m)*60){u[i]=h;d[i]=l}});return [u,d]}},
  pd:{n:'Prior day',f:'High and low of the day before, or the week before on daily charts',on:1,p:[],col:['#e7e9ee','#e7e9ee'],calc:(c,_,m)=>{const M=m>=10080?43200:m>=1440?10080:1440,u=nul(c.length),d=nul(c.length);let q=null,h=0,l=0,H=null,L=null;c.forEach((b,i)=>{const k=bucket(wall(b),M);if(k!==q){if(q!=null){H=h;L=l}q=k;h=b.h;l=b.l}else{h=Math.max(h,b.h);l=Math.min(l,b.l)}u[i]=H;d[i]=L});return [u,d]}},
  sw:{n:'Swing points',f:'Dots on confirmed highs and lows',on:1,p:[['Candles each side',5]],col:[],calc:()=>[],dots:(c,[n])=>{const o=[];for(let i=n;i<c.length-n;i++){let h=1,l=1;for(let j=i-n;j<=i+n;j++)if(j!==i){if(c[j].h>=c[i].h)h=0;if(c[j].l<=c[i].l)l=0}if(h)o.push([i,1]);if(l)o.push([i,-1])}return o}},
  rsi:{n:'RSI',f:'Relative strength index',p:[['Length',14]],col:['#c08bff'],lv:[30,70],calc:(c,[n])=>[rsi(cl(c),n)]},
  macd:{n:'MACD',f:'Moving average convergence divergence',p:[['Fast',12],['Slow',26],['Signal',9]],col:['#4ea3ff','#ff9f5a','hist'],lv:[0],calc:(c,[a,b,s])=>{const x=cl(c),f=ema(x,a),g=ema(x,b),m=f.map((v,i)=>v==null||g[i]==null?null:v-g[i]),q=ema(m,s);return [m,q,m.map((v,i)=>v==null||q[i]==null?null:v-q[i])]}},
  sto:{n:'Stoch',f:'Stochastic',p:[['Length',14],['Smooth',3]],col:['#4ea3ff','#ff9f5a'],lv:[20,80],calc:(c,[n,s])=>{const [h,l]=hl(c,n),k=sma(c.map((b,i)=>h[i]==null?null:h[i]===l[i]?50:(b.c-l[i])/(h[i]-l[i])*100),s);return [k,sma(k,s)]}},
  atr:{n:'ATR',f:'Average true range',p:[['Length',14]],col:['#ff9f5a'],calc:(c,[n])=>[atr(c,n)]}
};

/* ---------- reading chart files ---------- */
const PVAL=[[/\bMNQ/,2],[/\bNQ/,20],[/\bMES/,5],[/\bES(?=[A-Z]?\d|1!|$|\b)/,50],[/\bMYM/,.5],[/\bYM/,5],[/\bM2K/,5],[/\bRTY/,50],[/\bMCL/,100],[/\bCL/,1000],[/\bMGC/,10],[/\bGC/,100],[/\bSI(?=1!|[A-Z]\d)/,5000]];
function pointValue(name){const s=String(name).toUpperCase().replace(/^[A-Z_]+:/,'').replace(/[_,]/g,' ');for(const [r,v] of PVAL)if(r.test(s))return v;return 1}
function splitLine(l,d){if(d===' ')return l.trim().split(/\s+/);const o=[];let c='',q=false;for(let i=0;i<l.length;i++){const x=l[i];if(x==='"'){if(q&&l[i+1]==='"'){c+='"';i++}else q=!q}else if(x===d&&!q){o.push(c.trim());c=''}else c+=x}o.push(c.trim());return o}
function toNum(s,comma){if(s==null)return NaN;s=String(s).replace(/[$\s"%]/g,'');if(!s||/^(nan|null|na|n\/a|-|∅)$/i.test(s))return NaN;let k=1;if(/^[-+]?[\d.,]+[kmb]$/i.test(s)){k={k:1e3,m:1e6,b:1e9}[s.slice(-1).toLowerCase()];s=s.slice(0,-1)}s=comma?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');return s===''?NaN:+s*k}
function dateParts(s){return s.split(/[^\d]+/).filter(Boolean).map(Number)}
/* returns seconds, or NaN. dmy: day comes before month */
function toTime(d,t,dmy){
  let s=(d+(t?' '+t:'')).trim();if(/^\d{9,10}(\.\d+)?$/.test(s))return Math.floor(+s);if(/^\d{13}$/.test(s))return Math.floor(+s/1e3);if(/^\d{16}$/.test(s))return Math.floor(+s/1e6);
  let m=s.match(/^(\d{4})(\d{2})(\d{2})(?:[ T]?(\d{2}):?(\d{2}):?(\d{2})?)?$/);if(m)return Date.UTC(+m[1],m[2]-1,+m[3],+m[4]||0,+m[5]||0,+m[6]||0)/1e3;
  m=s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(am|pm)?\s*(Z|[+-]\d{2}:?\d{2})?)?/i);let y,mo,da,H=0,M=0,S=0,ap='',z='';
  if(m){[y,mo,da]=[+m[1],+m[2],+m[3]];H=+m[4]||0;M=+m[5]||0;S=+m[6]||0;ap=m[7]||'';z=m[8]||''}
  else{m=s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})(?:[ T,]+(\d{1,2}):?(\d{2})(?::?(\d{2}))?\s*(am|pm)?)?/i);if(m){y=+m[3];if(y<100)y+=y<70?2000:1900;mo=dmy?+m[2]:+m[1];da=dmy?+m[1]:+m[2];H=+m[4]||0;M=+m[5]||0;S=+m[6]||0;ap=m[7]||''}
    else{const q=Date.parse(s+(/\d:\d/.test(s)?' UTC':' 00:00 UTC'));return isNaN(q)?NaN:q/1e3}}
  if(/pm/i.test(ap)&&H<12)H+=12;if(/am/i.test(ap)&&H===12)H=0;if(mo<1||mo>12||da<1||da>31)return NaN;
  let r=Date.UTC(y,mo-1,da,H,M,S)/1e3;const q=z&&z.match(/([+-])(\d{2}):?(\d{2})/);if(q)r-=(q[1]==='-'?-1:1)*(+q[2]*3600+q[3]*60);return r}
const NAMES={time:/^(time|date|datetime|date\/time|timestamp|date time|open ?time|unix|bar ?time|gmt time|local time|time \(.*\))$/i,open:/^(open|o|opening|open price)$/i,high:/^(high|h|high price|max)$/i,low:/^(low|l|low price|min)$/i,close:/^(close|c|last|price|close price|close\/last|settle)$/i,vol:/^(volume|vol\.?|v|tickvol|tick volume|total volume|vol from tick|real volume)$/i};
const SKIPCOL=/^(adj\.? close|adjusted close|spread|change ?%?|chg|close ?time|quote asset volume|number of trades|taker.*|ignore|openint|open interest|symbol|ticker|unix|up|down|bar index|time)$/i;
/* text of a CSV file -> {bars, plots:[{name,vals,kind}], name, tf} or {err} */
function parseChart(text,file=''){
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');const lines=text.split('\n').filter(l=>l.trim()&&!/^(https?:|\/\/|sep=)/i.test(l.trim()));
  if(lines.length<30)return {err:'That file has fewer than 30 rows. Scroll your chart back to load more history, then export it again.'};
  const at=lines[Math.min(lines.length-1,5)],cnt=d=>at.split(d).length-1;let d=[';','\t',','].sort((a,b)=>cnt(b)-cnt(a))[0];if(!cnt(d))d=cnt('|')?'|':' ';
  const comma=d!==','&&/\d,\d/.test(at)&&!at.split(d).some(x=>/^\d+\.\d+$/.test(x.trim()));
  let hi=-1;for(let i=0;i<Math.min(12,lines.length);i++){const c=splitLine(lines[i],d).map(x=>x.replace(/[<>\[\]]/g,'').trim());if(c.filter(x=>NAMES.open.test(x)||NAMES.high.test(x)||NAMES.low.test(x)||NAMES.close.test(x)).length>=3){hi=i;break}}
  let head,rows;if(hi>=0){head=splitLine(lines[hi],d).map(x=>x.replace(/[<>\[\]]/g,'').trim());rows=lines.slice(hi+1)}else{const a=splitLine(lines[2],d);rows=lines;const two=/^\d{1,2}:\d{2}/.test(a[1]||'')||/^\d{6}$/.test(a[1]||''),n=two?2:1;if(a.length<n+4)return {err:"I couldn't find open, high, low and close columns in that file."};head=(two?['date','time']:['time']).concat(['open','high','low','close','volume']).concat(a.slice(n+5).map(()=>'ignore'))}
  const F=r=>head.findIndex(x=>r.test(x));let iT=F(NAMES.time),iT2=-1;const io=F(NAMES.open),ih=F(NAMES.high),il=F(NAMES.low);let ic=head.findIndex(x=>/^(close|c|close price|close\/last)$/i.test(x));if(ic<0)ic=F(NAMES.close);const iv=F(NAMES.vol);
  if(io<0||ih<0||il<0||ic<0)return {err:"I couldn't find open, high, low and close columns in that file."};if(iT<0)iT=0;
  const second=head.findIndex((x,i)=>i!==iT&&/^time$/i.test(x));if(second>=0&&/^date/i.test(head[iT]))iT2=second;
  const cells=rows.map(l=>splitLine(l,d)).filter(c=>c.length>=5);
  let dmy=false,sure=false;for(const c of cells){const p=dateParts(String(c[iT]).split(/[ T]/)[0]);if(p.length===3&&p[0]<=31){if(p[0]>12){dmy=true;sure=true;break}if(p[1]>12){sure=true;break}}}if(!sure&&/^\d{1,2}\./.test(cells[0][iT]))dmy=true;
  const used=new Set([iT,iT2,io,ih,il,ic,iv]),px=head.map((n,i)=>i).filter(i=>!used.has(i)&&head[i]&&!SKIPCOL.test(head[i]));
  let bars=[];for(const c of cells){const t=toTime(c[iT],iT2>=0?c[iT2]:'',dmy),o=toNum(c[io],comma),h=toNum(c[ih],comma),l=toNum(c[il],comma),q=toNum(c[ic],comma);if(!(t>0)||!(o>0)||!(h>0)||!(l>0)||!(q>0))continue;const v=iv>=0?toNum(c[iv],comma):0;bars.push({t,o,h:Math.max(h,o,q),l:Math.min(l,o,q),c:q,v:v>0?v:0,x:px.map(i=>toNum(c[i],comma))})}
  if(bars.length<30)return {err:"I found the columns, but couldn't read enough rows. The dates or prices look unusual."};
  if(bars[0].t>bars[bars.length-1].t)bars.reverse();bars.sort((a,b)=>a.t-b.t);bars=bars.filter((b,i)=>!i||b.t!==bars[i-1].t);
  const plots=[],seen={};px.forEach((ci,k)=>{const vals=bars.map(b=>Number.isFinite(b.x[k])?b.x[k]:null),have=vals.filter(v=>v!=null);if(have.length<2)return;
    let name=head[ci].replace(/\.\d+$/,'');const uq=new Set(have);let kind='pane';
    if([...uq].every(v=>v===0||v===1||v===-1)){if(uq.size===1&&uq.has(0))return;kind='mark'}
    else{let near=0,m=0;bars.forEach((b,i)=>{if(vals[i]!=null){m++;const r=vals[i]/b.c;if(r>.6&&r<1.6)near++}});if(near/m>.85)kind='price'}
    seen[name]=(seen[name]||0)+1;if(seen[name]>1)name+=' '+seen[name];const so=have.slice().sort((a,b)=>a-b);plots.push({name,vals,kind,hist:/hist|volume|delta/i.test(name),lo:so[Math.floor(so.length*.02)],hi:so[Math.floor(so.length*.98)],pane:0})});
  /* lines that move in the same range belong in one panel: RSI with its average, MACD with its signal and bars */
  let pn=0,pr=null,last='';for(const p of plots)if(p.kind==='pane'){const w=Math.max(p.hi-p.lo,1e-12),kin=pr&&(/^hist/i.test(last)&&/macd/i.test(p.name)||/macd/i.test(last)&&/^(hist|signal)/i.test(p.name));last=p.name;if(pr&&(kin||Math.min(p.hi,pr.hi)-Math.max(p.lo,pr.lo)>.35*Math.max(w,pr.hi-pr.lo))){pr={lo:Math.min(pr.lo,p.lo),hi:Math.max(pr.hi,p.hi)}}else{pn++;pr={lo:p.lo,hi:p.hi}}p.pane=pn}
  bars.forEach(b=>delete b.x);
  const raw=file.replace(/\.[a-z]+$/i,''),name=(raw.replace(/^([A-Z]+)_(?=[A-Z0-9])/,'').replace(/[_ ,-]+(\d+[SDWMh]?|1D|1W|1M)([_ ,-].*)?$/i,'').replace(/_/g,' ')||raw||'My chart').slice(0,40);
  return {bars,plots,name,tf:baseTf(bars),pv:pointValue(name)}}

/* work out which indicator and which settings a line from someone's own chart is, by matching the numbers */
function recognize(bars,plots){const N=bars.length,from=Math.floor(N*.7),x=bars.map(b=>b.c),mb=baseTf(bars),out=[],used=new Set();
  const err=(a,b)=>{let s=0,n=0,r=0;for(let i=from;i<N;i+=Math.max(1,Math.floor((N-from)/160))){if(a[i]==null||b[i]==null)continue;s+=Math.abs(a[i]-b[i]);r+=bars[i].h-bars[i].l;n++}return n>20?s/r:9};
  const best=(v,L)=>{let b=[9];for(const [k,p,f] of L){const e=err(v,f());if(e<b[0])b=[e,k,p]}return b},rng=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i),lens=[...rng(2,60),...rng(61,400)].filter(n=>n<from);
  plots.forEach((p,q)=>{if(used.has(q)||p.kind==='mark')return;const v=p.vals;let b;
    if(p.kind==='price'){b=best(v,[['vwap',[],()=>IND.vwap.calc(bars,[],mb)[0]],...lens.flatMap(n=>[['ema',[n],()=>ema(x,n)],['sma',[n],()=>sma(x,n)]]),...lens.filter(n=>n<=60).map(n=>['wma',[n],()=>wma(x,n)])]);
      if(b[0]>.04){const c=[];for(const n of [10,14,20,21,50])for(const w of [1,1.5,2,2.5,3])c.push(['bb',[n,w],()=>IND.bb.calc(bars,[n,w])[0]]);for(const n of [7,10,11,12,14])for(const w of [1,1.5,2,2.5,3,4])c.push(['st',[n,w],()=>{const r=IND.st.calc(bars,[n,w]);return r[0].map((y,i)=>y??r[1][i])}]);const b2=best(v,c);if(b2[0]<b[0])b=b2}
      if(b[0]<.04)out.push({k:b[1],p:b[2],c:p.col,name:p.name})}
    else{const sc=(v,f)=>{let s=0,n=0;const w=f();for(let i=from;i<N;i+=7)if(v[i]!=null&&w[i]!=null){s+=Math.abs(v[i]-w[i]);n++}return n>10?s/n:1e9};let r=[1e9];for(let n=2;n<=50;n++){const e=sc(v,()=>rsi(x,n));if(e<r[0])r=[e,n]}if(r[0]<.25){out.push({k:'rsi',p:[r[1]],c:p.col,name:p.name});return}
      const amp=Math.max(1e-12,(p.hi-p.lo)||1);for(const [f,s] of [[12,26],[5,35],[8,21],[3,10],[8,17]])if(sc(v,()=>IND.macd.calc(bars,[f,s,9])[0])<amp*.02){out.push({k:'macd',p:[f,s,9],name:p.name});return}
      for(let n=5;n<=21;n++)if(sc(v,()=>atr(bars,n))<amp*.02){out.push({k:'atr',p:[n],c:p.col,name:p.name});return}}});
  const seen=new Set();return out.filter(d=>{const k=d.k+d.p;if(seen.has(k))return false;seen.add(k);return true})}
const api={sess,ny,nyOff,mktDay,opens,OPEN,CLOSE,recognize,Account,IND,TF,tfName,baseTf,group,bucket,view,fine,useH1,parseChart,pointValue,sma,ema,atr,rsi};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LOS_RC=api;
})(typeof window!=='undefined'?window:globalThis);
