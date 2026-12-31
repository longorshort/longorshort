/* Hot Bag: hold the trade, keep it alive, pass it on. Alone against three House desks, or friend to friend by link. Rules are in hotbag-core.js. */
(function(){
'use strict';
const B=window.LOSB,H=window.LOS_HC,{esc,nf}=B,box=document.getElementById('hbBox'),$=s=>box.querySelector(s),{BACK,MAX,TURNS}=H;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,sfx=(n,a)=>{if(window.SFX)try{SFX.play(n,a)}catch(e){}};
const css=()=>{const s=getComputedStyle(document.documentElement),g=k=>s.getPropertyValue(k).trim();return {up:g('--up'),dn:g('--dn'),ink:g('--ink'),mute:g('--mute'),grid:g('--line'),bg:g('--panel')}};
const HUE=['#FFC45C','#4CD7F0','#B98CFF','#FF8FB8'],HOUSE=['House Blue','House Violet','House Pink'],fd=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
let run=0,raf=0,live=false,redraw=null,keys=null;
const mine=()=>B.P.name&&B.P.name!=='You'?B.P.name:'';

/* ---------- the chart: one seed gives everyone the same hidden candles ---------- */
function deal(seed){
  const r=H.rngOf(seed);
  for(let k=0;k<4000;k++){const T=B.DATA[Math.floor(r()*B.DATA.length)];if(T.nv||T.dy.length<H.LEN+2)continue;const a=Math.floor(r()*(T.dy.length-H.LEN)),bars=T.dy.slice(a,a+H.LEN);if(!bars.slice(1).some(x=>x.b)&&!bars.some(x=>x.l<5||!(x.v>1)))return {seed,T,bars}}
  return null}
const newSeed=()=>1+Math.floor(Math.random()*4e9);

/* ---------- drawing ---------- */
const BAG=`<svg viewBox="0 0 200 220" aria-hidden="true"><defs><radialGradient id="hbG" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="var(--b1)"/><stop offset=".55" stop-color="var(--b2)"/><stop offset="1" stop-color="var(--b3)"/></radialGradient></defs><path class="hbf" d="M100 6c10 24 34 30 34 58 0 14-8 24-18 28 4-12-2-20-10-28-2 12-12 14-14 26-14-4-26-14-26-30 0-24 26-28 34-54z"/><path d="M72 62c-6-12-16-16-12-24 6-8 16 4 24 0s10-8 16-8 8 4 16 8 18-8 24 0c4 8-6 12-12 24z" fill="url(#hbG)"/><path d="M72 74C34 98 14 136 18 172c4 30 34 40 82 40s78-10 82-40c4-36-16-74-54-98z" fill="url(#hbG)"/><rect x="64" y="60" width="72" height="17" rx="8.500" fill="var(--b4)"/><path d="M36 150c2-20 12-38 28-50" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="9" stroke-linecap="round"/></svg>`;
function heat(k,near){const h=Math.max(0,Math.min(1,.62*k/(TURNS-1)+.5*near)),e=$('#hbBag');if(e){e.style.setProperty('--h',h.toFixed(3));e.classList.toggle('hot',h>.55)}}
function setVal(v){const e=$('#hbV');if(e)e.textContent='$'+nf(v)}
/* o: past turns, bars shown, the candle being drawn, the line or both lines, and whose turn it is */
function paint(g,o){
  const cv=$('#hbC');if(!cv)return;const W=cv.clientWidth,h=cv.clientHeight;if(!W||!h)return;const q=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(W*q)||cv.height!==Math.round(h*q)){cv.width=Math.round(W*q);cv.height=Math.round(h*q)}
  const x=cv.getContext('2d');x.setTransform(q,0,0,q,0,0);x.clearRect(0,0,W,h);const C=css(),slots=o.view,i0=o.i0,pt=W<560?56:66,pb=34,rw=W<560?58:78,cw=(W-rw)/slots,X=i=>(i-i0+.5)*cw,Y=p=>pt+(o.hi-p)/(o.hi-o.lo)*(h-pt-pb);
  x.strokeStyle=C.grid;x.globalAlpha=.5;x.lineWidth=1;for(let k=1;k<5;k++){const y=Math.round(pt+(h-pt-pb)*k/5)+.5;x.beginPath();x.moveTo(0,y);x.lineTo(W,y);x.stroke()}x.globalAlpha=1;
  /* who held it when */
  x.textBaseline='middle';x.textAlign='center';for(const t of o.turns){const a=X(t.from)-cw/2,b=a+t.n*cw,c=t.col;if(b<0)continue;x.fillStyle=c;x.globalAlpha=.09;x.fillRect(a,0,b-a,h);x.globalAlpha=1;x.fillRect(a+1,h-26,Math.max(2,b-a-2),4);x.font='600 12px '+getComputedStyle(document.body).fontFamily;const nm=t.name.replace(/^House /,'');if(x.measureText(nm).width<b-a-2&&a>-4)x.fillText(nm,(a+b)/2,h-11)}
  const lines=(o.lines||[]).filter(Boolean);
  for(const l of lines){const y=Y(l.p),low=l.dir>0;x.fillStyle=C.dn;x.globalAlpha=l.soft?.07:.13;if(low)x.fillRect(X(l.from)-cw/2,y,W,h-pb-y);else x.fillRect(X(l.from)-cw/2,0,W,y);x.globalAlpha=l.soft?.6:1;x.strokeStyle=C.dn;x.lineWidth=l.soft?1.5:2.500;x.setLineDash([7,5]);x.beginPath();x.moveTo(X(l.from)-cw/2,y);x.lineTo(W,y);x.stroke();x.setLineDash([]);
    x.fillStyle=C.dn;x.font='700 13px '+getComputedStyle(document.body).fontFamily;x.textAlign='right';x.fillText(l.t,W-8,y+(low?13:-12));x.textAlign='center';x.globalAlpha=1}
  const can=(b,i,f)=>{const up=b.c>=b.o,w=Math.max(2,Math.min(cw*.66,18));x.fillStyle=up?C.up:C.dn;x.globalAlpha=f?1:i<BACK?.6:1;x.fillRect(X(i)-.75,Y(b.h),1.500,Math.max(1,Y(b.l)-Y(b.h)));x.fillRect(X(i)-w/2,Y(Math.max(b.o,b.c)),w,Math.max(2,Math.abs(Y(b.o)-Y(b.c))));x.globalAlpha=1};
  for(let i=Math.max(0,i0);i<o.at;i++)can(g.bars[i],i);if(o.part)can(o.part,o.at,1);
  const p=o.part?o.part.c:g.bars[o.at-1].c,y=Y(p);if(!o.end){x.strokeStyle=o.col||C.ink;x.globalAlpha=.7;x.lineWidth=1;x.setLineDash([2,4]);x.beginPath();x.moveTo(X(o.at-(o.part?0:1)),y);x.lineTo(W-rw+6,y);x.stroke();x.setLineDash([]);x.globalAlpha=1;
    x.fillStyle=o.col||C.ink;x.beginPath();x.roundRect(W-rw+4,y-11,rw-8,22,6);x.fill();x.fillStyle='#0b0d10';x.font=`700 ${W<560?11:13}px ui-monospace,monospace`;x.fillText(p>=1000?p.toFixed(0):p.toFixed(2),W-rw/2,y+1)}}
/* a frame that fits the last stretch, the next five candles and both lines */
function frame(g,at,k,s){const view=innerWidth<700?24:40,i0=Math.max(0,at-view+MAX+1),e=g.bars[at-1].c;let lo=H.line(e,s,k,1),hi=H.line(e,s,k,-1);for(const b of g.bars.slice(i0,at)){lo=Math.min(lo,b.l);hi=Math.max(hi,b.h)}const p=(hi-lo)*.09;return {i0,view,lo:lo-p,hi:hi+p}}
const past=(g,R)=>R.turns.map(t=>({...t,name:who(g,t.k),col:HUE[g.solo?t.k%4:t.k%HUE.length]}));
const who=(g,k)=>g.solo?(k%4?HOUSE[k%4-1]:'You'):(g.names[k]||'A friend');

/* ---------- the table ---------- */
function shell(g,head,sub){
  box.innerHTML=`<div class="hb"><div class="foh"><h1 id="hbH">${head}</h1><p id="hbP">${sub||''}</p><button class="ghost sm" id="hbX">Leave</button></div>
  <div class="hbg"><div class="hbc"><canvas id="hbC" aria-label="The chart. Price must stay off the red line."></canvas><div class="fon" id="hbN"></div></div>
  <div class="hbs"><div class="hbb" id="hbBag">${BAG}<b class="num" id="hbV">$1,000</b></div><ol class="hbl" id="hbL" aria-label="Who has held the bag"></ol></div></div>
  <div class="hbk" id="hbK"></div></div>`;
  $('#hbX').onclick=()=>{stop();home()}}
function list(g,R,now){
  const L=past(g,R),k=R.pop<0&&now!=null?now:-1;let h=L.map(t=>`<li style="--c:${t.col}"${R.pop===t.k?' class="pop"':''}><i></i><b>${esc(t.name)}</b><span>${t.dir>0?'Long':'Short'}, ${t.n} candle${t.n===1?'':'s'}</span><em class="num">${R.pop===t.k?'Burst':'$'+nf(t.v1)}</em></li>`).join('');
  if(k>=0)h+=`<li class="now" style="--c:${HUE[k%4]}"><i></i><b>${g.solo?esc(who(g,k)):'You'}</b><span>Holding it now</span></li>`;
  $('#hbL').innerHTML=h;const e=$('#hbL');e.scrollTop=e.scrollHeight;e.scrollLeft=e.scrollWidth}
const stop=()=>{run++;cancelAnimationFrame(raf);live=false;redraw=null;keys=null};
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* one holder's stretch. bot: null for the player. Resolves to the digit that was played. */
function hold(g,bot){
  const id=++run,k=g.turns.length,R=H.replay(g.bars,g.turns),{s,at}=R,F=frame(g,at,k,s),col=HUE[k%4],T=past(g,R),e=g.bars[at-1].c,ok=()=>id===run&&box.offsetParent&&$('#hbC');live=true;list(g,R,k);setVal(R.val);heat(k,0);
  const both=[{p:H.line(e,s,k,1),dir:1,from:at,t:'Long bursts here',soft:1},{p:H.line(e,s,k,-1),dir:-1,from:at,t:'Short bursts here',soft:1}];let o={...F,turns:T,at,lines:both,col};const draw=()=>paint(g,o);redraw=draw;draw();
  return new Promise(done=>{
    const go=dir=>{keys=null;const ln=H.line(e,s,k,dir),t={k,from:at,n:1,dir,name:who(g,k),col};let i=0,passing=bot?bot.n===1:false;o={...o,lines:[{p:ln,dir,from:at,t:'Bursts here'}],turns:[...T,t]};sfx(dir>0?'long':'short');
      const K=$('#hbK');if(!bot){K.innerHTML=`<div class="hbp" aria-hidden="true">${'<i></i>'.repeat(MAX)}</div><button class="primary mega" id="hbGo" disabled>Pass it</button><p id="hbT">Hold for at least one candle.</p>`;const pass=()=>{if($('#hbGo').disabled)return;passing=true;$('#hbGo').disabled=true;$('#hbGo').textContent='Passing';$('#hbT').textContent='It leaves your hands when this candle closes.'};$('#hbGo').onclick=pass;keys=v=>{if(v===' '||v==='Enter')pass()}}
      else K.innerHTML=`<p class="hbw"><b style="color:${col}">${esc(who(g,k))}</b> went ${dir>0?'long':'short'}.</p>`;
      const finish=(n,pop)=>{keys=null;redraw=draw;done({digit:H.enc(dir,n),n,pop})};
      const candle=()=>{const b=g.bars[at+i],up=b.c>=b.o,P=[b.o,up?b.l:b.h,up?b.h:b.l,b.c],ms=still?1:bot?430:1050,t0=performance.now();t.n=i+1;let hi=b.o,lo=b.o,j=0;
        const f=now=>{if(!ok())return;const u=Math.max(0,Math.min(1,(now-t0)/ms)),z=u*3,m=Math.min(2,Math.floor(z)),px=P[m]+(P[m+1]-P[m])*(z-m);for(;j<=m;j++){hi=Math.max(hi,P[j]);lo=Math.min(lo,P[j])}hi=Math.max(hi,px);lo=Math.min(lo,px);
          const hit=dir>0?lo<=ln:hi>=ln;o={...o,at:at+i,part:{o:b.o,h:hi,l:lo,c:hit?ln:px}};draw();const near=1-Math.min(1,Math.max(0,Math.log(px/ln)*dir)/Math.abs(Math.log(e/ln)));heat(k,hit?1:near);setVal(hit?0:Math.max(1,Math.round(R.val*(1+dir*Math.log(px/e)/s*.12))));
          if(hit){finish(i+1,true);return}if(u<1){raf=requestAnimationFrame(f);return}
          i++;o={...o,at:at+i,part:null};draw();if(!bot){const pips=$('#hbK').querySelectorAll('.hbp i');if(pips[i-1])pips[i-1].className='y';sfx(near>.6?'tickUrgent':'tick')}
          const last=i>=MAX||passing||(bot&&(i>=bot.n||H.nervous(b.c,{line:ln,entry:e})));if(last){finish(i,false);return}
          if(!bot&&$('#hbGo').disabled&&!passing){$('#hbGo').disabled=false;$('#hbGo').focus({preventScroll:true})}
          if(!bot)$('#hbT').textContent=i===MAX-1?'Last candle. Then it has to go.':`You can hold ${MAX-i} more. Every candle you survive pays.`;
          setTimeout(()=>{if(ok())candle()},still?300:bot?90:380)};raf=requestAnimationFrame(f)};
      candle()};
    if(bot){$('#hbK').innerHTML=`<p class="hbw"><b style="color:${col}">${esc(who(g,k))}</b> has the bag.</p>`;setTimeout(()=>{if(ok())go(bot.dir)},still?200:650);return}
    $('#hbK').innerHTML='<button class="hbd up" data-d="1"><b>Long</b><span>It goes up</span></button><button class="hbd dn" data-d="-1"><b>Short</b><span>It goes down</span></button>';
    $('#hbK').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>go(+b.dataset.d));keys=v=>{if(v==='ArrowUp'||v==='l'||v==='L')go(1);else if(v==='ArrowDown'||v==='s'||v==='S')go(-1)}})}
function burst(){
  const b=$('#hbBag');if(!b)return;sfx('eliminated');b.style.setProperty('--h',1);b.classList.add('boom');if(still)return;
  for(let i=0;i<22;i++){const p=document.createElement('i'),a=Math.random()*6.28,d=70+Math.random()*130;p.className='hbx';p.style.cssText=`--x:${(Math.cos(a)*d).toFixed(0)}px;--y:${(Math.sin(a)*d+40).toFixed(0)}px;--r:${(Math.random()*720-360).toFixed(0)}deg;--c:${['#FFC45C','#FF7A3D','#FF4D5E','#FFE9B0'][i%4]}`;b.append(p)}}
/* the finished chart, with its real name */
function reveal(g,R){box.firstChild.classList.add('fin');const F=frame(g,R.at,Math.max(0,R.turns.length-1),R.s),T=past(g,R),t=T[T.length-1];let lo=F.lo,hi=F.hi;const d=()=>paint(g,{...F,lo,hi,turns:T,at:R.at,lines:R.pop>=0?[{p:t.line,dir:t.dir,from:t.from,t:'Burst here'}]:[],end:1});redraw=d;d();
  $('#hbN').innerHTML=`<b>${esc(g.T.n)}</b><span>${esc(g.T.s)}, ${fd(g.bars[BACK].t)} to ${fd(g.bars[R.at-1].t)}</span>`;list(g,R,null);setVal(R.val);live=false}
const paid=x=>x&&(x.earn||x.xp)?`<span class="fop">${x.earn?`<span>${B.COIN}<b class="num">+${nf(x.earn)}</b></span>`:''}<span><b class="num">+${x.xp}</b> XP</span></span>`:'';

/* ---------- alone: you and three House desks ---------- */
async function solo(){
  if(!B.gate('hotbag',()=>solo()))return;B.useFree();if(window.losTrack)losTrack('start','hotbag');stop();
  const g={...deal(newSeed()),solo:true,turns:'',names:[]};let held=0;scrollTo(0,0);shell(g,'Your bag','Pick a side. Keep price off the red line.');const r=Math.random;
  for(;;){const k=g.turns.length,me=k%4===0,R=H.replay(g.bars,g.turns);$('#hbH').textContent=me?k?'It came back to you':'Your bag':`${who(g,k)} is holding`;$('#hbP').textContent=me?k?'The line is closer than last time.':'Pick a side. Keep price off the red line.':'Hope it bursts on them.';
    const x=await hold(g,me?null:H.desk(g.bars,R.at,r));if(me&&!x.pop)held+=x.n;g.turns+=x.digit;
    if(x.pop||g.turns.length>=TURNS){const E=H.replay(g.bars,g.turns);stop();if(x.pop)burst();await wait(still?0:x.pop?900:300);if(!$('#hbC'))return;reveal(g,E);const win=!(x.pop&&me),v=E.turns[E.turns.length-1].v0,pay=B.bagDone({k:'solo',win,held});
      $('#hbH').textContent=win?x.pop?`It burst on ${who(g,k)}`:'The bag made it':'It burst on you';$('#hbP').textContent=x.pop?`The bag was worth $${nf(v)}.`:`All ${TURNS} holders got it through, worth $${nf(E.val)}.`;sfx(win?'victory':'defeat');
      box.firstChild.classList.add('fin');$('#hbK').innerHTML=`${paid(pay)}<button class="primary mega" id="hbA">Play again</button><button class="ghost fob2" id="hbF">Pass one to a friend</button>`;$('#hbA').onclick=()=>solo();$('#hbF').onclick=()=>start();return}
    if(me)sfx('confirm')}}

/* ---------- friend to friend ---------- */
const lid=g=>`${g.seed.toString(36)}-${g.turns}`,tidy=n=>encodeURIComponent(n||'_').replace(/-/g,'%2D').replace(/\./g,'%2E'),url=g=>`${location.origin}/#hb-${lid(g)}-${g.names.map(tidy).join('.')}`;
/* what this player already did with a bag, so opening a link twice doesn't give a second try */
const memo=()=>{const f=B.P.hb=B.P.hb||{};f.did=f.did||[];return f},did=id=>(memo().did.find(x=>x[0]===id)||[])[1],note=(id,t)=>{const l=memo().did;l.push([id,t]);if(l.length>80)l.shift();B.saveP()};
async function share(btn,text,u){if(navigator.share){navigator.share({title:'Hot Bag',text,url:u}).catch(()=>{});return}
  try{await navigator.clipboard.writeText(u);btn.textContent='Copied'}catch(e){const i=$('#hbU');if(i){i.focus();i.select()}}}
function start(){stop();const g={...deal(newSeed()),turns:'',names:[]};if(window.losTrack)losTrack('start','hotbag');shell(g,'Your bag','Get it through at least one candle, then pass it to a friend.');scrollTo(0,0);take(g)}
async function take(g){
  const from=lid(g),x=await hold(g,null);g.turns+=x.digit;g.names=[...g.names,mine()];while(g.names.length<g.turns.length)g.names.unshift('');note(from,g.turns);note(lid(g),g.turns);
  const pay=B.bagDone({k:'turn',ok:!x.pop,held:x.pop?0:x.n});stop();if(x.pop)burst();await wait(still?0:x.pop?900:350);if($('#hbC'))after(g,pay,true)}
/* after your stretch, when a finished bag is opened, or when the bag is still out there */
function after(g,pay,me){
  const R=H.replay(g.bars,g.turns),n=g.turns.length,pop=R.pop>=0,over=pop||R.out,last=esc(who(g,n-1)),v=R.turns[n-1].v0,f=n===1;
  if(over)reveal(g,R);else{const F=frame(g,R.at,n,R.s),T=past(g,R),d=()=>paint(g,{...F,turns:T,at:R.at});redraw=d;d();list(g,R,null);setVal(R.val);heat(n,0);live=false}
  $('#hbH').innerHTML=pop?me?'It burst on you':`It burst on ${last}`:R.out?'The bag made it':me?'Safe. Now get rid of it.':'The bag is out there';
  $('#hbP').innerHTML=pop?`Worth $${nf(v)}, after ${n} holder${f?'':'s'}.`:R.out?`All ${TURNS} holders got it through, worth $${nf(R.val)}.`:'The line moves closer for the next holder.';
  const u=url(g),text=pop?`The bag burst on ${me?'me':who(g,n-1)}. It was worth $${nf(v)}.`:R.out?`We got the bag all the way through. It's worth $${nf(R.val)}.`:`You're holding the bag now. It's worth $${nf(R.val)}. Don't let it burst.`,send=over?'Tell the others':'Pass it on';
  box.firstChild.classList.add('fin');$('#hbK').innerHTML=`${paid(pay)}${over?'':`<input readonly id="hbU" value="${esc(u)}" aria-label="Your Hot Bag link">`}<button class="${over?'ghost fob2':'primary mega'}" id="hbS">${over?send:navigator.share?send:'Copy the link'}</button><button class="${over?'primary mega':'ghost fob2'}" id="hbA">${over?'Start a new bag':'Play the House'}</button>`;
  const i=$('#hbU');if(i)i.onclick=()=>i.select();$('#hbS').onclick=()=>share($('#hbS'),text,u);$('#hbA').onclick=()=>over?start():solo()}
function hash(){
  const m=/^#hb-([0-9a-z]{1,8})-([0-9]{1,12})-([^-]{0,900})$/.exec(location.hash);if(!m||!B.DATA)return;history.replaceState(null,'',location.pathname+location.search);
  const seed=parseInt(m[1],36);if(!(seed>0&&seed<=4e9+1))return;const d=deal(seed);if(!d)return;
  const nm=m[3].split('.').map(x=>{let v='';try{v=decodeURIComponent(x)}catch(e){}v=v.replace(/\s+/g,' ').trim().slice(0,20);return v==='_'?'':v});let g={...d,turns:m[2],names:nm},R=H.replay(g.bars,g.turns);
  /* the string has to be a game that could have happened */
  if(R.turns.length!==g.turns.length||nm.length>TURNS)return;if(R.pop>=0&&R.turns[R.pop].n!==H.dec(g.turns[R.pop]).n)return;
  stop();B.show('hotbag');scrollTo(0,0);const was=did(lid(g));
  if(was&&was!==g.turns&&was.startsWith(g.turns)){g={...g,turns:was,names:[...nm,...Array(was.length-g.turns.length).fill(mine())]}}
  const over=R.pop>=0||R.out;if(over||was){shell(g,'','');after(g,null,was&&!over);return}
  const by=who(g,g.turns.length-1);shell(g,`${esc(by)} passed you the bag`,`Worth $${nf(R.val)}. Get it through at least one candle, then pass it on.`);take(g)}

/* ---------- front page ---------- */
function home(){
  stop();const id=run;if(!B.DATA){box.innerHTML='<div class="hb"><p class="lead">Loading real price history…</p></div>';setTimeout(()=>{if(id===run&&box.offsetParent)home()},400);return}
  box.innerHTML=`<div class="hb hbh"><div><h1>Hot Bag</h1><p class="lead">One live trade, passed from hand to hand. Hold it up to five candles, then get rid of it. The red line moves closer every time, and nobody wants to be holding when price hits it.</p><div class="btns"><button class="primary mega" id="hbP1">Play the House</button><button class="ghost fob2" id="hbP2">Start one with friends</button></div></div><div class="hbb big" id="hbBag" style="--h:.35">${BAG}<b class="num">$1,000</b></div></div>`;
  $('#hbP1').onclick=()=>solo();$('#hbP2').onclick=()=>start()}
addEventListener('keydown',e=>{if(keys&&box.offsetParent&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)&&document.getElementById('ov').hidden){if(/^(Arrow|\s$)/.test(e.key))e.preventDefault();keys(e.key)}});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(redraw&&box.offsetParent)redraw()},100)});
window.LOS_HB={home,hash,deal,busy:()=>(live||!!$('#hbU'))&&!!box.offsetParent};
document.addEventListener('click',e=>{if(e.target.closest('[data-hb]'))B.go('hotbag')});
addEventListener('hashchange',hash);
})();
