/* Fake Out: spot the real ending among fakes, or draw a fake and send it to a friend. Rules and candle building are in fakeout-core.js. */
(function(){
'use strict';
const B=window.LOSB,F=window.LOS_FC,{esc}=B,box=document.getElementById('foBox'),$=s=>box.querySelector(s),$$=s=>[...box.querySelectorAll(s)],{N,H}=F,LET='ABCD',ROUNDS=5;
const css=()=>{const s=getComputedStyle(document.documentElement),g=k=>s.getPropertyValue(k).trim();return {up:g('--up'),dn:g('--dn'),ink:g('--ink'),mute:g('--mute'),grid:g('--line'),pick:'#FFC45C'}};
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,fd=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}),pct=(a,b)=>{const m=(b/a-1)*100;return (m>=0?'+':'−')+Math.abs(m).toFixed(1)+'%'};
let R=null,run=0;

/* ---------- dealing: everything comes from one seed, so a link rebuilds the same four endings ---------- */
const bars=t=>B.DATA[t].dy;
function clean(t,s){const c=bars(t).slice(s,s+N+H);return c.length===N+H&&!c.slice(1).some(x=>x.b)&&!c.some(x=>x.l<5||!(x.v>1))?c:null}
function draw(r,kind){
  for(let k=0;k<4000;k++){const t=Math.floor(r()*B.DATA.length),T=B.DATA[t];if(T.nv||kind&&T.k!==kind||T.dy.length<N+H+2)continue;const c=clean(t,Math.floor(r()*(T.dy.length-N-H)));if(c)return {T,c}}return null}
function deal(seed,line){
  const r=F.rngOf(seed),a=draw(r),hist=a.c.slice(0,N),s=F.vol(hist),o={seed,T:a.T,hist,s,real:a.c.slice(N),post:a.c,line};
  const E=[{k:'real',c:o.real}],other=draw(r,a.T.k).c;o.other=other;
  if(line)E.push({k:'you',c:F.drawn(hist,line,other,a.T.dp)});
  for(let k=0;E.length<F.K&&k<60;k++){const c=F.house(hist,draw(r,a.T.k).c,r()<.5,a.T.dp);if(k>40||E.every(e=>F.apart(e.c,c,s)>.45))E.push({k:'house',c})}
  for(let i=E.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[E[i],E[j]]=[E[j],E[i]]}
  o.E=E;return o}
const newSeed=()=>1+Math.floor(Math.random()*4e9);

/* ---------- charts ---------- */
function plot(cv,o){
  const W=cv.clientWidth,h=cv.clientHeight;if(!W||!h)return null;const q=Math.min(2,devicePixelRatio||1);cv.width=W*q;cv.height=h*q;const x=cv.getContext('2d');x.scale(q,q);
  const C=css(),hist=o.hist.slice(-(o.tail||N)),n=hist.length,sp=W*(o.split||n/(n+H)),pt=o.pt??16,pb=o.pb??16,Y=p=>pt+(o.hi-p)/(o.hi-o.lo)*(h-pt-pb),w0=(sp-6)/n,w1=(W-sp-6)/H,X=i=>i<n?6+(i+.5)*w0:sp+(i-n+.5)*w1,ey=Y(hist[n-1].c);
  if(!o.small){x.strokeStyle=C.grid;x.globalAlpha=.55;for(let k=1;k<5;k++){const y=Math.round(h*k/5)+.5;x.beginPath();x.moveTo(0,y);x.lineTo(W,y);x.stroke()}x.globalAlpha=1}
  if(o.zone){x.fillStyle=o.zone;x.globalAlpha=.09;x.fillRect(sp,0,W-sp,h);x.globalAlpha=1}
  const can=(b,i,w,a)=>{const up=b.c>=b.o,bw=Math.max(1.5,Math.min(w*.7,16));x.globalAlpha=a;x.fillStyle=up?C.up:C.dn;x.fillRect(X(i)-(o.small?.5:.75),Y(b.h),o.small?1:1.5,Math.max(1,Y(b.l)-Y(b.h)));x.fillRect(X(i)-bw/2,Y(Math.max(b.o,b.c)),bw,Math.max(1.5,Math.abs(Y(b.o)-Y(b.c))))};
  hist.forEach((b,i)=>can(b,i,w0,o.dim?.45:1));(o.end||[]).slice(0,o.shown??H).forEach((b,i)=>can(b,n+i,w1,1));x.globalAlpha=1;
  x.strokeStyle=C.ink;x.lineWidth=o.small?1.2:2;x.beginPath();x.moveTo(sp,0);x.lineTo(sp,h);x.stroke();
  if(!o.small){x.lineWidth=1;x.setLineDash([4,5]);x.strokeStyle=C.mute;x.beginPath();x.moveTo(sp,ey);x.lineTo(W,ey);x.stroke();x.setLineDash([])}
  if(o.pen&&o.pen.length>1){x.strokeStyle=C.pick;x.lineWidth=3;x.lineJoin=x.lineCap='round';x.beginPath();o.pen.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](a,b));x.stroke()}
  return {sp,W,h,ey,Y,w1,P:y=>o.hi-(y-pt)/(h-pt-pb)*(o.hi-o.lo)}}
function range(c,pad=.06){let lo=1e99,hi=0;for(const b of c){lo=Math.min(lo,b.l);hi=Math.max(hi,b.h)}const p=(hi-lo)*pad;return {lo:lo-p,hi:hi+p}}

/* ---------- the four endings ---------- */
function vote(o,top,done){scrollTo(0,0);
  let sel=0,locked=false;const all=range(o.hist.concat(...o.E.map(e=>e.c))),near=range(o.hist.slice(-24).concat(...o.E.map(e=>e.c)));
  box.innerHTML=`<div class="fo"><div class="foh">${top}<button class="ghost sm" id="foX">Leave</button></div>
   <div class="fog"><div class="foc"><canvas id="foBig" aria-label="The chart with the ending you picked"></canvas><div class="fon" id="foN"><b>One of these really happened</b><span>${o.T.k==='crypto'?'Mystery crypto':o.T.k==='index'?'Mystery index':'Mystery stock'}, daily candles, 20 days each</span></div></div>
   <div class="foe" role="radiogroup" aria-label="Endings">${o.E.map((e,i)=>`<button role="radio" data-e="${i}"><canvas></canvas><b>${LET[i]}</b><span class="fow"></span></button>`).join('')}</div></div>
   <div class="fob" id="foB"><button class="primary mega" id="foGo"></button></div></div>`;
  const big=n=>plot($('#foBig'),{hist:o.hist,end:o.E[sel].c,shown:n,...all,pt:78,zone:'#B98CFF'}),paint=()=>{$$('.foe button').forEach((b,i)=>{b.classList.toggle('on',i===sel);b.setAttribute('aria-checked',i===sel);plot(b.firstChild,{hist:o.hist,tail:24,end:o.E[i].c,...near,small:1,split:.42,dim:1,pt:locked?10:16,pb:locked?40:16})});if(!locked)$('#foGo').textContent=`${LET[sel]} is the real one`};
  let an=0;const play=()=>{const id=++an,t0=performance.now();if(still){big(H);return}const f=t=>{if(id!==an||!$('#foBig'))return;const k=Math.min(1,(t-t0)/420);big(Math.ceil(H*k));if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
  const pick=i=>{sel=i;paint();play()};
  $$('.foe button').forEach((b,i)=>b.onclick=()=>pick(i));$('#foX').onclick=home;
  onKey=e=>{const i='1234'.indexOf(e.key);if(i>=0&&i<4)pick(i);else if(e.key==='Enter'&&!locked&&document.activeElement===document.body)lock()};
  onSize=()=>{an++;paint();big(H)};
  const lock=()=>{if(locked)return;locked=true;const e=o.E[sel],ok=e.k==='real',ri=o.E.findIndex(x=>x.k==='real');
    $$('.foe button').forEach((b,i)=>{const k=o.E[i].k;b.classList.add('k-'+k);if(i===sel)b.classList.add('mine');b.querySelector('.fow').textContent=k==='real'?'Real':k==='you'?`Drawn by ${o.by||'you'}`:'House fake'});
    const L=o.hist[N-1].c,c=o.real[H-1].c;$('#foN').innerHTML=`<b>${esc(o.T.n)} <i>${pct(L,c)}</i></b><span>${esc(o.T.s)}, ${fd(o.hist[0].t)} to ${fd(o.real[H-1].t)}</span>`;$('#foN').classList.add(c>=L?'up':'dn');paint();
    if(window.SFX)try{SFX.play(ok?'correct':'wrong')}catch(e){}
    done({ok,e,ri,sel,show:pick},$('#foB'))};
  $('#foGo').onclick=lock;paint();play()}
let onKey=null,onSize=null;
addEventListener('keydown',e=>{if(onKey&&box.offsetParent&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))onKey(e)});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(onSize&&box.offsetParent)onSize()},120)});

/* ---------- solo: five charts ---------- */
function spot(n=1,pts=[]){
  if(n===1){if(!B.gate('fakeout',()=>spot()))return;B.useFree();if(window.losTrack)losTrack('start','fakeout')}
  const o=deal(newSeed()),dots=`<div class="fod" aria-label="Chart ${n} of ${ROUNDS}">${Array.from({length:ROUNDS},(_,i)=>`<i class="${i<pts.length?pts[i]?'y':'n':i===pts.length?'c':''}"></i>`).join('')}</div>`;
  vote(o,`<h1>Fake Out</h1>${dots}`,(r,bar)=>{pts.push(r.ok);$$('.fod i')[n-1].className=r.ok?'y':'n';
    bar.innerHTML=`<p><b class="${r.ok?'up':'dn'}">${r.ok?'You spotted it.':`Fooled. It was ${LET[r.ri]}.`}</b> <span>${r.ok?'The other three were House fakes.':'You picked a House fake.'}</span></p><div class="btns">${r.ok?'':`<button class="ghost" id="foR">Show ${LET[r.ri]}</button>`}<button class="primary" id="foNx">${n<ROUNDS?'Next chart':'See your score'}</button></div>`;
    if(!r.ok)$('#foR').onclick=()=>r.show(r.ri);$('#foNx').onclick=()=>n<ROUNDS?spot(n+1,pts):score(pts)})}
function score(pts){const g=pts.filter(Boolean).length,x=B.fakeDone({k:'spot',right:g});onKey=onSize=null;scrollTo(0,0);
  box.innerHTML=`<div class="fo foend"><div class="fod big">${pts.map(p=>`<i class="${p?'y':'n'}"></i>`).join('')}</div><h1>${g} of 5 spotted</h1><p class="lead">${g>=4?'You have the eye. Now find out if you can fool someone else.':g>=2?'Guessing blind gets you about 1 in 5. You beat that.':'The House got you. Draw a fake and get someone back.'}</p>${paid(x)}<div class="btns"><button class="primary mega" id="foD">Draw a fake</button><button class="ghost fob2" id="foA">Five more</button></div></div>`;
  $('#foD').onclick=()=>pen();$('#foA').onclick=()=>spot()}

/* ---------- drawing ---------- */
function pen(seed){scrollTo(0,0);
  const o=deal(seed||newSeed()),L=o.hist[N-1].c,lim=F.LIM(o.s)*1.02,rg=range(o.hist),v={lo:Math.min(rg.lo,L*Math.exp(-lim)),hi:Math.max(rg.hi,L*Math.exp(lim))};let ys=Array(H).fill(null),line=null,down=false,last=null,g=null;
  box.innerHTML=`<div class="fo"><div class="foh"><h1>Draw the ending</h1><button class="ghost sm" id="foX">Leave</button></div>
   <div class="fog one"><div class="foc draw"><canvas id="foBig" aria-label="Drag across the shaded area to draw what happens next"></canvas><div class="fon"><b id="foT">Drag across the purple area</b><span id="foS">Your line turns into candles that match this chart</span></div><div class="foi" id="foI"><svg viewBox="0 0 120 60" aria-hidden="true"><path d="M4 34C22 8 34 12 46 30s26 22 40 2 18-18 30-20"/></svg><b>Draw here</b></div></div></div>
   <div class="fob" id="foB"><p><span>Three other endings go up next to yours, and one is real. Make them pick yours.</span></p><div class="btns"><button class="ghost" id="foO">New chart</button><button class="ghost" id="foU" disabled>Clear</button><button class="primary" id="foK" disabled>Use it</button></div></div></div>`;
  const cv=$('#foBig'),logs=()=>ys.map(p=>Math.max(-F.LIM(o.s),Math.min(F.LIM(o.s),Math.log(p/L)))),
    paint=()=>{const f=ys.every(x=>x!=null),pts=[];if(f)line=F.unpack(F.pack(logs(),o.s),o.s);g=plot(cv,{hist:o.hist,split:innerWidth<700?.5:.6,...v,pt:70,zone:'#B98CFF',end:f?F.drawn(o.hist,line,o.other,o.T.dp):null});if(!g)return;
      if(!f||down){const x=cv.getContext('2d');x.strokeStyle='#FFC45C';x.globalAlpha=f?.75:1;x.lineWidth=3.5;x.lineJoin=x.lineCap='round';x.beginPath();x.moveTo(g.sp,g.ey);ys.forEach((p,i)=>{if(p!=null)x.lineTo(g.sp+(i+.5)*g.w1,g.Y(p))});x.stroke();x.globalAlpha=1}
      $('#foK').disabled=!f||down;$('#foU').disabled=!ys.some(x=>x!=null)};
  const at=e=>{const b=cv.getBoundingClientRect();return [e.clientX-b.left,Math.max(8,Math.min(g.h-8,e.clientY-b.top))]},
    put=(x,y)=>{const i=Math.max(0,Math.min(H-1,Math.floor((x-g.sp)/g.w1))),p=g.P(y);if(x<g.sp-24&&!last)return;
      const a=last||[ys.findIndex(q=>q==null)<=0&&ys[0]==null?-1:i,last?0:ys[0]==null?L:p];const [j,q]=a;if(i===j)ys[i]=p;else for(let k=Math.min(i,j);k<=Math.max(i,j);k++)if(k>=0)ys[k]=q+(p-q)*(k-j)/(i-j);last=[i,p];paint()};
  cv.onpointerdown=e=>{if(!g)return;const [x,y]=at(e);if(x<g.sp-24)return;down=true;last=null;cv.setPointerCapture(e.pointerId);$('#foI').hidden=true;put(x,y);e.preventDefault()};
  cv.onpointermove=e=>{if(!down)return;for(const q of e.getCoalescedEvents&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e])put(...at(q))};
  cv.onpointerup=cv.onpointercancel=()=>{if(!down)return;down=false;last=null;
    /* lifted early: the rest carries on flat from where the line stopped */
    let p=null;ys=ys.map(x=>x!=null?(p=x):p);paint();$('#foT').textContent='That is your fake';$('#foS').textContent='Real charts wobble, and smooth curves get caught. Draw over any part to change it.'};
  $('#foU').onclick=()=>{ys=Array(H).fill(null);line=null;$('#foI').hidden=false;$('#foT').textContent='Drag across the purple area';paint()};
  $('#foO').onclick=()=>pen();$('#foX').onclick=home;$('#foK').onclick=()=>send(o.seed,line,o.s);onKey=null;onSize=paint;paint()}

/* ---------- the link ---------- */
const mine=()=>B.P.name&&B.P.name!=='You'?B.P.name:'',tag=()=>encodeURIComponent(mine()).replace(/-/g,'%2D'),lid=(seed,line,s)=>`${seed.toString(36)}-${F.pack(line,s)}`;
const url=(seed,line,s)=>`${location.origin}/#fo-${lid(seed,line,s)}-${tag()}`;
/* what this player has drawn, answered and heard back about, so each one pays once */
const memo=()=>{const f=B.P.fo=B.P.fo||{};for(const k of ['made','seen','back'])f[k]=f[k]||[];return f},mark=(k,v)=>{const l=memo()[k];if(l.includes(v))return false;l.push(v);if(l.length>120)l.shift();B.saveP();return true};
const paid=x=>x&&(x.earn||x.xp)?`<p class="fop">${x.earn?`<span>${B.COIN}<b class="num">+${B.nf(x.earn)}</b></span>`:''}<span><b class="num">+${x.xp}</b> XP</span></p>`:'';
async function share(btn,text,u){if(navigator.share){navigator.share({title:'Fake Out',text,url:u}).catch(()=>{});return}
  try{await navigator.clipboard.writeText(u);btn.textContent='Copied'}catch(e){const i=document.createElement('input');i.readOnly=true;i.value=u;i.className='fol';i.setAttribute('aria-label','Your link');btn.replaceWith(i);i.select()}}
function send(seed,line,s){
  const o=deal(seed,line),u=url(seed,line,s),me=o.E.findIndex(e=>e.k==='you'),re=o.E.findIndex(e=>e.k==='real'),v=range(o.hist.slice(-24).concat(...o.E.map(e=>e.c)));onKey=null;scrollTo(0,0);mark('made',lid(seed,line,s));
  box.innerHTML=`<div class="fo"><div class="foh"><h1>Will they fall for it?</h1><button class="ghost sm" id="foX">Leave</button></div><p class="lead">Your friend sees these four without the labels. If they fall for yours and send you the result, you get 150 t-bits.</p>
   <div class="foe row">${o.E.map((e,i)=>`<div class="k-${e.k}"><canvas></canvas><b>${LET[i]}</b><span class="fow">${i===me?'Yours':i===re?'Real':'House fake'}</span></div>`).join('')}</div>
   <div class="fos"><input readonly id="foUrl" value="${esc(u)}" aria-label="Your Fake Out link"><button class="primary mega" id="foSh">${navigator.share?'Send it':'Copy the link'}</button><button class="ghost fob2" id="foTry">See it as they do</button></div></div>`;
  const pt=()=>$$('.foe canvas').forEach((c,i)=>plot(c,{hist:o.hist,tail:24,end:o.E[i].c,...v,small:1,split:.42,dim:1,pt:10,pb:40}));onSize=pt;pt();$('#foX').onclick=home;
  $('#foUrl').onclick=e=>e.target.select();$('#foSh').onclick=()=>share($('#foSh'),'One of these four chart endings is real. One is mine. Find the real one.',u);
  $('#foTry').onclick=()=>friend(seed,line,mine()||'Your friend',true)}
function friend(seed,line,by,self){
  const o=deal(seed,line);const nm=esc(by),mid=by==='Your friend'?'your friend':nm,id=lid(seed,line,o.s);o.by=by==='Your friend'?mid:by;self=self||memo().made.includes(id);
  vote(o,`<h1>${nm} drew one of these</h1><p>Find the ending that really happened.</p>`,(r,bar)=>{const f=r.e.k==='you',x=!self&&mark('seen',id)&&r.ok?B.fakeDone({k:'link'}):null;
    bar.innerHTML=`<p><b class="${r.ok?'up':'dn'}">${r.ok?`You saw through ${mid}.`:f?`${nm} fooled you.`:'A House fake got you.'}</b> <span>It was ${LET[r.ri]}.${x&&x.earn?` +${B.nf(x.earn)} t-bits`:''}</span></p><div class="btns">${r.ok?'':`<button class="ghost" id="foR">Show ${LET[r.ri]}</button>`}${self?'':`<button class="ghost" id="foTell">Tell them</button>`}<button class="primary" id="foBk">Draw one back</button></div>`;
    if(!r.ok)$('#foR').onclick=()=>r.show(r.ri);$('#foBk').onclick=()=>pen();
    if(!self)$('#foTell').onclick=()=>share($('#foTell'),r.ok?'I saw through your fake.':f?'Your fake got me.':'A House fake got me, not yours.',`${location.origin}/#fr-${id}-${r.sel}-${tag()}`)})}
/* the friend's answer, opened by whoever drew the fake */
function heard(seed,line,sel,by){
  const o=deal(seed,line),e=o.E[sel],f=e.k==='you',id=lid(seed,line,o.s),own=memo().made.includes(id),v=range(o.hist.slice(-24).concat(...o.E.map(e=>e.c))),nm=esc(by);onKey=null;scrollTo(0,0);
  /* one link can go to several friends: each named friend counts once, up to five a link */
  const x=own&&f&&memo().back.filter(k=>k.startsWith(id)).length<5&&mark('back',id+by.toLowerCase())?B.fakeDone({k:'fooled'}):null;
  box.innerHTML=`<div class="fo"><div class="foh"><h1>${f?`${nm} fell for ${own?'your':'the'} fake`:e.k==='real'?`${nm} saw through it`:`${nm} fell for the House`}</h1><button class="ghost sm" id="foX">Leave</button></div><p class="lead">${f?`They were sure ${LET[sel]} really happened.`:e.k==='real'?'They picked the ending that really happened.':`They picked ${LET[sel]}, a House fake.`}</p>${paid(x)}
   <div class="foe row">${o.E.map((e,i)=>`<div class="k-${e.k}${i===sel?' mine':''}"><canvas></canvas><b>${LET[i]}</b><span class="fow">${e.k==='you'?own?'Yours':'The drawing':e.k==='real'?'Real':'House fake'}${i===sel?', their pick':''}</span></div>`).join('')}</div>
   <div class="btns fobk"><button class="primary mega" id="foBk">Draw another</button><button class="ghost fob2" id="foP">Spot the real one</button></div></div>`;
  const pt=()=>$$('.foe canvas').forEach((c,i)=>plot(c,{hist:o.hist,tail:24,end:o.E[i].c,...v,small:1,split:.42,dim:1,pt:10,pb:40}));onSize=pt;pt();$('#foX').onclick=home;$('#foBk').onclick=()=>pen();$('#foP').onclick=()=>spot();
  if(f&&own&&window.SFX)try{SFX.play('correct')}catch(e){}}
function hash(){
  const m=/^#f(o|r)-([0-9a-z]{1,8})-([0-9a-zA-Y]{20})(?:-([0-3])(?=-))?-?([^-]{0,120})$/.exec(location.hash);if(!m||!B.DATA||(m[1]==='r')!==(m[4]!=null))return;history.replaceState(null,'',location.pathname+location.search);
  const seed=parseInt(m[2],36);let by='';try{by=decodeURIComponent(m[5])}catch(e){}by=by.replace(/\s+/g,' ').trim().slice(0,20)||'Your friend';if(!(seed>0&&seed<=4e9+1))return;
  const o=deal(seed),line=F.unpack(m[3],o.s);B.show('fakeout');if(m[1]==='r')heard(seed,line,+m[4],by);else friend(seed,line,by)}

/* ---------- front page ---------- */
function home(){
  onKey=null;const id=++run;if(!B.DATA){box.innerHTML='<div class="fo"><p class="lead">Loading real price history…</p></div>';setTimeout(()=>{if(id===run&&box.offsetParent)home()},400);return}
  box.innerHTML=`<div class="fo fof"><div class="fot"><h1>Fake Out</h1><p class="lead">Four endings to the same chart. One really happened. The rest are fakes, and one of them could be yours.</p><div class="btns"><button class="primary mega" id="foP">Spot the real one</button><button class="ghost fob2" id="foD">Draw a fake</button></div></div><canvas id="foHero" aria-hidden="true"></canvas></div>`;
  $('#foP').onclick=()=>spot();$('#foD').onclick=()=>pen();
  const o=deal(20261230),cv=$('#foHero'),all=o.hist.slice(-34).concat(...o.E.map(e=>e.c)),v=range(all),col=['#B98CFF','#FFC45C','#4CD7F0','#CBFF4D'];
  const frame=k=>{const g=plot(cv,{hist:o.hist,tail:34,...v,split:.5,small:1});if(!g)return;const x=cv.getContext('2d');o.E.forEach((e,j)=>{x.strokeStyle=col[j];x.lineWidth=4;x.lineJoin=x.lineCap='round';x.beginPath();x.moveTo(g.sp,g.ey);const m=k*H;for(let i=0;i<m;i++){const f=Math.min(1,m-i),p=i?e.c[i-1].c:o.hist[N-1].c,y=p+(e.c[i].c-p)*f;x.lineTo(g.sp+(i-.5+f)*g.w1,g.Y(y))}x.stroke()})};
  onSize=()=>frame(1);if(still){frame(1);return}const t0=performance.now(),f=t=>{if(id!==run||!cv.isConnected||!cv.offsetParent)return;const k=Math.min(1,(t-t0)/1500);frame(1-(1-k)**2);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
window.LOS_FO={home,hash,deal,_:F,busy:()=>!!box.offsetParent&&!!$('.foc,.fos')};
document.addEventListener('click',e=>{if(e.target.closest('[data-fo]'))B.go('fakeout')});
addEventListener('hashchange',hash);
})();
