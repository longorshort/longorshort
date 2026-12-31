/* Compete: live duels, knockouts, private tables and the Daily Tournament. The trading screen is replay.js, the shared rules
   are arena-core.js, live play runs over Supabase Realtime. A seat nobody takes goes to a House desk, and it says so. */
(function(){
'use strict';
const B=window.LOSB,A=window.LOS_AC,RP=window.LOS_RP,{esc,nf,store}=B,box=document.getElementById('arBox'),$=s=>box.querySelector(s),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const pc=(v,d=2)=>(v>=0?'+':'−')+Math.abs(v*100).toFixed(d)+'%',ret=eq=>eq/A.RULES.cash-1,cls=v=>v>0?'up':v<0?'dn':'',ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th'),rid=()=>Math.random().toString(36).slice(2,10);
const VER='a1d',LEAD=7000;let IX=null,Q=null,T=null,M=null,DAY=null,dayAt=0,F={};
const index=async()=>IX||(IX=await fetch('/intraday/index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw 0;return r.json()})),load=n=>F[n]=F[n]||fetch(`/intraday/${n}.json${A.ver(IX,n)}`).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{delete F[n];throw e});
const me=()=>({id:B.mpId(),name:B.P.name,look:B.myLook(),r:B.rt('versus'),st:LOS_FIT.myStats()});
const pub=({id,name,look,r,st})=>({id,name,look,r,st});
/* the House desks have a face and a record like everyone else. rec: rating, win rate against the other desks, average result,
   best match and match count, from running all seven on the same 1,000 dealt charts (5-minute, 180 candles). */
const SEAT={trend:[{skin:'#c68a5d',hair:'short',hairC:'#1c1410',face:'smirk',shape:'3',top:'polo',bot:'slacks',shoes:'loafers',eyes:'readers',frameC:'#4ea3ff'},1211,51.8,.7,66],break:[{skin:'#7a4a2b',hair:'mohawk',hairC:'#ffb020',face:'grin',shape:'2',top:'varsity',bot:'cargo',shoes:'hightops',frameC:'#ffb020'},1187,47.9,0,76],fade:[{skin:'#f4d3b5',hair:'bun',hairC:'#5a2d1c',face:'cool',shape:'5',top:'leather',bot:'jeans',shoes:'boots',eyes:'neonshades',frameC:'#ff5fa8'},1203,50.6,-.6,104],mom:[{skin:'#a5683f',hair:'curly',hairC:'#1c1410',face:'smile',shape:'4',top:'hoodie',bot:'joggers',shoes:'hightops',hat:'headset',frameC:'#35d399'},1180,46.7,-.4,75],range:[{skin:'#4f2f1c',hair:'buzz',hairC:'#1c1410',face:'cool',shape:'6',top:'pit',bot:'slacks',shoes:'loafers',neck:'lanyard',frameC:'#b45cff'},1208,51.3,.3,162],swing:[{skin:'#e7b48f',hair:'long',hairC:'#8a5a2b',face:'smile',shape:'7',top:'polo',bot:'jeans',shoes:'boots',hat:'bucket',frameC:'#6ff0e0'},1210,51.7,1,74],vwap:[{skin:'#c68a5d',hair:'bald',hairC:'#1c1410',face:'smirk',shape:'1',top:'tux',bot:'slacks',shoes:'loafers',neck:'bowtie',eyes:'monocle',frameC:'#cbff4d'},1200,50.1,1,74]};
for(const d of A.DESKS){const s=SEAT[d.id];if(s){d.look=s[0];d.rec={r:s[1],w:Math.round(s[2]),a:s[3],b:s[4],n:1000}}}
const deskSeat=d=>({id:'d-'+d.id,name:d.n,desk:d,look:d.look,r:d.rec?d.rec.r:1200});
const face=(x,sz)=>x.desk&&!x.desk.look?`<span class="dsf" style="--c:${x.desk.c};--sz:${sz}px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="${{trend:'M3 17l6-6 4 3 8-9',break:'M3 16h9V8M8 11l4-4 4 4M14 4h7',fade:'M3 6c6 0 6 12 12 12h6M17 14l4 4-4 3',mom:'M13 2L5 13h6l-1 9 9-12h-6z',range:'M3 5h18M3 19h18M4 16l4-8 4 8 4-8 4 8',swing:'M2 14c3-8 6-8 9 0s6 8 11-2',vwap:'M3 12h18M5 17l4-9 4 7 3-5 3 4'}[x.desk.id]}"/></svg></span>`:B.ringAv(x.look||x.desk&&x.desk.look||{},sz);
const nm=x=>x.desk?`${esc(x.name)} <i class="hs">House</i>`:B.nameH(x.name,x.look)+' '+B.flagH(x.look,15);
const toast=(a,b)=>B.toast(`<div><b>${a}</b>${b?`<span>${b}</span>`:''}</div>`);

/* ---------- the Compete page ---------- */
const ZAP='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3l9 9-2 2-9-9V3zM20 3v2l-9 9M6 14l4 4-2 2-1.500-1.500L4 21l-1-1 2.500-2.500L4 16zM18 14l-4 4 2 2 1.500-1.500L20 21l1-1-2.500-2.500L20 16z"/></svg>';
function brk(){const y=[22,62,102,142,182,222,262,302];return `<svg class="brk" viewBox="0 0 420 324" aria-hidden="true">${y.map((v,i)=>`<rect x="2" y="${v-14}" width="96" height="28" rx="9" class="${i%2?'':'w'}"/>`).join('')}${[42,122,202,282].map((v,i)=>`<path d="M98 ${v-20}h22v40H98M120 ${v}h22" class="${i%2?'':'w'}"/><rect x="142" y="${v-14}" width="96" height="28" rx="9" class="${i%2?'':'w'}"/>`).join('')}${[82,242].map((v,i)=>`<path d="M238 ${v-40}h22v80h-22M260 ${v}h22" class="${i?'':'w'}"/><rect x="282" y="${v-14}" width="96" height="28" rx="9" class="${i?'':'w'}"/>`).join('')}<path d="M378 82h20v160h-20M398 162h20" class="w"/></svg>`}
function home(){
  if(M&&!M.over)return;const a=B.P.ar||{n:0,w:0},r=B.rt('versus');clearInterval(home.t);
  box.innerHTML=`<div class="band arh"><div class="arhd"><div><h1 class="pt">Compete</h1><p class="lead">Same chart, same candles, same clock. Trade it better than they do.</p></div>
  <div class="arme">${B.ringAv(B.myLook(),52)}<div><b>${B.nameH(B.P.name,B.myLook())} ${B.flagH(B.myLook(),16)}</b><span>${B.badge(r)} <span class="num">${nf(r)}</span></span></div><dl><div><dt>Matches</dt><dd class="num">${nf(a.n)}</dd></div><div><dt>Won</dt><dd class="num">${nf(a.w)}</dd></div></dl><button class="ghost" id="arDesk">My setup</button></div></div>
  <div id="arTf">${tfUi()}</div>
  <div class="arg">
   <div class="arc1"><canvas id="arDemo" aria-hidden="true"></canvas><div class="arcc"><span class="tagl">1 v 1</span><h2>Duel</h2><p>One mystery chart, dealt to both of you at the same second. You both start with $100,000. The bigger account at the end wins.</p><div class="btns"><button class="mega" id="arDuel">Find an opponent</button><span class="st">750 t-bits for a win, plus rating</span></div></div></div>
   <div class="arc2">${brk()}<div class="arcc"><span class="tagl">8 traders</span><h2>Knockout</h2><p>The bottom half goes home a third of the way in, and again at two thirds. Two traders fight over the rest.</p><div class="btns"><button class="mega" id="arKo">Join the next one</button><span class="st">2,500 for first</span></div></div></div>
   <div class="arc3 foil"><div class="arcc"><span class="tagl foiltx">Daily Tournament</span><h2 id="dyH">One chart. One try.</h2><p>Everyone trades the same 240 candles today. Highest account value takes ${nf(A.DAY_PRIZES[0])} t-bits and the champion ring.</p><div id="dyMe"></div><div class="btns"><button class="mega" id="arDay">Enter today's tournament</button><span class="st" id="dyEnd"></span></div></div><div class="dyb" id="dyB"></div></div>
   <div class="arc4"><div class="arcc"><span class="tagl">Private</span><h2>Table with friends</h2><p>Up to 8 traders on one link. You pick the format and when it starts.</p><div class="btns"><button class="primary" id="arNew">Make a table</button></div><form class="jn" id="arJ"><input id="arC" maxlength="5" placeholder="Table code" autocomplete="off" aria-label="Table code"><button class="ghost">Join</button></form></div></div>
  </div>
  <h2 class="sh">House desks <span class="st">They take the empty seats. Each one trades a fixed, public rule on the same candles you see.</span></h2>
  <div class="dsks">${A.DESKS.map(d=>`<div style="--c:${d.c}">${face({desk:d},44)}<b>${d.n}</b><span>${d.d}</span></div>`).join('')}</div><p class="dcr">${A.CREDIT}</p></div>`;
  $('#arDuel').onclick=()=>queue('duel');$('#arKo').onclick=()=>queue('ko');$('#arDay').onclick=enterDay;$('#arNew').onclick=()=>table(code(),true);$('#arJ').onsubmit=e=>{e.preventDefault();const c=$('#arC').value.trim().toUpperCase();if(/^[A-Z0-9]{5}$/.test(c))table(c,false);else toast('Codes are 5 letters or numbers')};$('#arDesk').onclick=()=>window.LOS_DESK.open();
  const tfr=()=>{const e=$('#arTf');if(!e)return;e.innerHTML=tfUi();tfOn(e,tfr)};tfr();
  demo($('#arDemo'));paintDay();if(Date.now()-dayAt>20000)getDay();home.t=setInterval(()=>{if(!box.closest('.screen').classList.contains('on')){clearInterval(home.t);return}const e=$('#dyEnd');if(e)e.textContent='Closes in '+left()},1000);{const e=$('#dyEnd');e.textContent='Closes in '+left()}}
const left=()=>{const t=864e5-Date.now()%864e5,h=Math.floor(t/36e5),m=Math.floor(t/6e4)%60;return h?`${h}h ${m}m`:`${m}m ${Math.floor(t/1000)%60}s`};
/* two equity curves chasing each other, from real desk runs */
async function demo(c,full){if(!c||c._on)return;c._on=1;let d;try{d=await A.deal(77123,180,await index(),load)}catch(e){c._on=0;return}const E=[A.desk(A.DESKS[3],d.bars,d.at),A.desk(A.DESKS[0],d.bars,d.at)],mn=Math.min(...E.flat()),mx=Math.max(...E.flat()),t0=performance.now(),cs=getComputedStyle(document.documentElement),col=['#ff6b5e',cs.getPropertyValue('--bone').trim()];
  const f=t=>{if(!c.isConnected||!c.offsetParent){c._on=0;return}const w=c.clientWidth,h=c.clientHeight,q=Math.min(2,devicePixelRatio||1);if(c.width!==Math.round(w*q)){c.width=Math.round(w*q);c.height=Math.round(h*q)}const g=c.getContext('2d');g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,w,h);const k=clamp(((t-t0)/9000)%1.25,0.02,1),n=Math.max(2,Math.floor(180*k)),X=i=>i/179*(w-90)+20,Y=v=>(full?16+(mx-v)/(mx-mn)*(h-44):h*.1+(mx-v)/(mx-mn)*h*.34);
    E.forEach((e,j)=>{g.beginPath();for(let i=0;i<n;i++)g[i?'lineTo':'moveTo'](X(i),Y(e[i]));g.strokeStyle=col[j];g.lineWidth=3;g.lineJoin='round';g.stroke();g.lineTo(X(n-1),h);g.lineTo(X(0),h);g.closePath();const G=g.createLinearGradient(0,0,0,h*.8);G.addColorStop(0,col[j]+'44');G.addColorStop(1,col[j]+'00');g.fillStyle=G;g.fill();g.beginPath();g.arc(X(n-1),Y(e[n-1]),6,0,7);g.fillStyle=col[j];g.fill();g.font='700 15px "Geist Mono",monospace';g.fillText(pc(ret(e[n-1]),1),X(n-1)+12,Y(e[n-1])+5)});requestAnimationFrame(f)};requestAnimationFrame(f)}

/* ---------- candle size and match length ---------- */
const TFS=A.SIZES,LENS=[90,120,180,240,300],SPD=[[1000,'Fast'],[1500,'Normal'],[2500,'Slow'],[4000,'Very slow']];
const PK=(()=>{const d={tf:5,n:180,st:1500,cu:0};try{Object.assign(d,JSON.parse(localStorage.getItem('los_arpk'))||{})}catch(e){}if(!A.okTf(d.tf))d.tf=5;if(!LENS.includes(d.n))d.n=180;if(!SPD.some(x=>x[0]===d.st))d.st=1500;return d})();
const savePk=()=>{try{localStorage.setItem('los_arpk',JSON.stringify(PK))}catch(e){}},tfN=t=>t<60?t+'m':t<1440?t/60+'h':'Daily',tfL=t=>t<60?t+'-minute':t<1440?t/60+'-hour':'daily',mins=(n,st)=>{const s=n*st/1000,m=Math.floor(s/60),x=Math.round(s%60);return x?`${m}m ${x}s`:`${m} min`};
/* one queue per setup, so both sides always asked for the same candles */
const setup=()=>PK.cu?{tf:PK.tf,n:PK.n,st:PK.st}:{tf:PK.tf,n:180,st:1500},rulesOf=g=>{const b=g.k==='ko'?A.RULES.ko:g.k==='day'?A.RULES.day:A.RULES.duel;if(g.k==='day')return {...b,tf:5};const n=LENS.includes(g.n)?g.n:180,st=SPD.some(x=>x[0]===g.st)?g.st:1500;return {...b,bars:n,step:st,tf:A.okTf(g.tf)?g.tf:5,...(g.tf===1440?{lev:5}:{}),...(b.cuts?{cuts:[Math.round(n/3),Math.round(n*2/3)]}:{})}};
const tfUi=()=>{const s=setup();return `<div class="tfp"><span class="tfl">Candles</span><div class="tfs" role="group" aria-label="Candle size">${TFS.map(([t,l])=>`<button data-tfp="${t}" class="${!PK.cu&&PK.tf===t?'on':''}">${l}</button>`).join('')}<button data-tfp="c" class="${PK.cu?'on':''}">Custom</button></div>${PK.cu?`<div class="tfc"><label>Candle size<span><input id="tfN" type="number" inputmode="numeric" min="1" max="${PK.tf>=60?4:45}" step="1" value="${PK.tf>=60?PK.tf/60:PK.tf}"><select id="tfU" aria-label="Unit"><option value="1"${PK.tf<60?' selected':''}>minutes</option><option value="60"${PK.tf>=60?' selected':''}>hours</option></select></span></label><label>Match length<select id="tfB">${LENS.map(n=>`<option value="${n}"${n===PK.n?' selected':''}>${n} candles</option>`).join('')}</select></label><label>Speed<select id="tfS">${SPD.map(([v,l])=>`<option value="${v}"${v===PK.st?' selected':''}>${l}, ${v/1000}s a candle</option>`).join('')}</select></label></div>`:''}<span class="tft">${s.n} candles of ${tfL(s.tf)} price history. Matches last ${mins(s.n,s.st)}.</span></div>`};
function tfOn(root,after){root.querySelectorAll('[data-tfp]').forEach(b=>b.onclick=()=>{const v=b.dataset.tfp;if(v==='c'){PK.cu=1;if(PK.tf>240)PK.tf=240}else{PK.cu=0;PK.tf=+v}savePk();after()});const q=s=>root.querySelector(s);if(!q('#tfN'))return;
  const rd=()=>{const u=+q('#tfU').value,v=Math.max(1,Math.min(u===60?4:45,Math.round(+q('#tfN').value)||1));PK.tf=v*u;PK.n=+q('#tfB').value;PK.st=+q('#tfS').value;savePk();after()};for(const k of['#tfN','#tfU','#tfB','#tfS'])q(k).onchange=rd}

/* ---------- finding a match ---------- */
const ov=document.getElementById('ov');
function dlg(h){const st=!ov.hidden&&ov.querySelector('.arq')?' still':'';ov.hidden=false;ov.innerHTML=`<div class="ovb rdy arq${st}">${h}</div>`;return s=>ov.querySelector(s)}
const vsUi=(ros,cap)=>`<div class="seats n${cap}">${Array.from({length:cap},(_,i)=>ros[i]?`<div class="on">${face(ros[i],cap>2?52:92)}<b>${nm(ros[i])}</b><span class="num">${nf(ros[i].r)}</span></div>`:`<div><span class="nos" style="--sz:${cap>2?52:92}px"></span><b>Open seat</b><span>&nbsp;</span></div>`).join('')}</div>`;
function queue(k){
  if(!B.hasGame('replay',()=>queue(k)))return;leaveQ();const cap=k==='ko'?A.RULES.ko.cap:2,my={...me(),at:Date.now()},SB=B.SB,wait=k==='ko'?25:20,pk=setup(),q=Q={k,cap,pk,list:[my],t0:Date.now(),done:false};
  const sz=cap>2?(innerWidth<620?52:64):innerWidth<620?104:132,seat=x=>({id:x.id,look:x.look||{},html:`${face(x,sz)}<b>${nm(x)}</b><span class="${x.desk?'':'num'}">${x.desk&&cap===2?x.desk.d+', ':''}${nf(x.r)}</span>`}),mine=L=>L.slice().sort((a,b)=>(b.id===my.id)-(a.id===my.id)).slice(0,cap);
  const paint=()=>{if(Q!==q||q.done)return;const s=Math.floor((Date.now()-q.t0)/1000),o={title:(k==='ko'?'Knockout':'Duel')+` <small>${tfN(pk.tf)}${pk.n!==180||pk.st!==1500?`, ${pk.n} candles`:''}</small>`,cap,seats:mine(q.list.slice(0,cap)).map(seat),head:k==='ko'?'Filling the table':!SB||s>=wait?'Nobody free yet':'Hunting for an opponent',sub:!SB?'Live play needs a connection to our servers, and it isn\'t up right now.':k==='ko'?`Starts in ${Math.max(0,wait-s)}s, or when 8 are in. House desks fill the seats left over.`:s<wait?'Looking for a trader near your rating.':'Keep waiting, or play a House desk.',btns:[{label:k==='ko'?'Start now with House desks':'Play a House desk',id:'qH',primary:k==='duel'&&s>=wait||!SB,fn:()=>launch(q,true)},{label:'Cancel',id:'qX',fn(){leaveQ();q.v.close()}}]};if(q.v)q.v.set(o);else q.v=LOS_Q.open(o)};
  const slam=g=>{const L=mine([...g.ros,...g.dk.map(i=>deskSeat(A.DESKS.find(d=>d.id===i)))]);q.v?q.v.found({head:k==='ko'?'Table full':'Match found',sub:'Get ready.',seats:L.map(seat)},()=>begin(g),g.k==='ko'?1300:2400):begin(g)};
  const host=()=>{const L=q.list;return L[0]&&L[0].id===my.id};
  const launch=(q,solo)=>{if(q.done)return;q.done=true;const seed=Math.floor(Math.random()*4294967296),hu=(solo?[my]:q.list.slice(0,cap)).map(pub),go={mid:rid(),k,seed,...pk,ros:hu,dk:pickDesks(seed,cap-hu.length)};if(hu.length>1)q.ch.send({type:'broadcast',event:'go',payload:go});setTimeout(leaveQ,900);slam(go)};
  if(SB){const ch=q.ch=SB.channel(`los-ar-q-${k}-${pk.tf}-${pk.n}-${pk.st}-${VER}`,{config:{presence:{key:my.id},broadcast:{self:false}}});
    ch.on('presence',{event:'sync'},()=>{if(q.done)return;const L=Object.values(ch.presenceState()).map(a=>a&&a[a.length-1]).filter(x=>x&&x.id&&typeof x.at==='number');if(!L.some(x=>x.id===my.id))L.push(my);q.list=L.sort((a,b)=>a.at-b.at||(a.id<b.id?-1:1));q.sy=Date.now();paint()});
    ch.on('broadcast',{event:'go'},({payload:g})=>{if(q.done||!g||!Array.isArray(g.ros)||!g.ros.some(x=>x.id===my.id))return;q.done=true;setTimeout(leaveQ,300);slam(g)});
    ch.subscribe(s=>{if(s==='SUBSCRIBED'&&Q===q)ch.track(my)})}
  q.iv=setInterval(()=>{if(Q!==q||q.done)return;if(ov.hidden){leaveQ();return}const s=(Date.now()-q.t0)/1000;if(SB&&host()&&Date.now()-(q.sy||0)>900&&(k==='duel'?q.list.length>1:q.list.length>=cap||s>=wait)){launch(q);return}paint()},1000);paint()}
function leaveQ(){const q=Q;Q=null;if(q){clearInterval(q.iv);if(q.ch)try{B.SB.removeChannel(q.ch)}catch(e){}}}
function pickDesks(seed,n){const r=A.rng(seed^0x5bd1e995),L=A.DESKS.map(d=>d.id);for(let i=L.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[L[i],L[j]]=[L[j],L[i]]}return L.slice(0,Math.max(0,n))}

/* ---------- private tables ---------- */
const code=()=>Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*31)]).join('');
function table(c,host){
  const SB=B.SB;if(!SB){toast('Tables need a connection','Try again in a moment');return}if(!B.hasGame('replay',()=>table(c,host)))return;leaveT();const my={...me(),at:Date.now(),host:host?1:0},t=T={c,host,list:[my],k:'duel',fill:false,pk:null,t0:Date.now()},url=location.origin+'/#table-'+c;
  const paint=()=>{if(T!==t)return;const H=t.list.find(x=>x.host),n=t.list.length;const h=dlg(`<h2>Table ${c}</h2>${vsUi(t.list.slice(0,8),8)}${!host&&!H?`<p class="st">${Date.now()-t.t0>5000?'No table with that code is open.':'Looking for the table…'}</p>`:host?`<div class="chips">${[['duel','Highest account wins'],['ko','Knockout']].map(([k,l])=>`<button data-tk="${k}" class="${t.k===k?'on':''}">${l}</button>`).join('')}<button id="tF" class="${t.fill?'on':''}">Fill with House desks</button></div>${tfUi()}<div class="lnk"><input readonly value="${esc(url)}" aria-label="Table link"><button class="ghost" id="tC">Copy link</button></div>`:`<p class="st">${esc(H.name)} starts the match.</p>`}<div class="btns">${host?`<button class="primary" id="tS" ${n<2&&!t.fill?'disabled':''}>Start</button>`:''}<button class="ghost" id="tX">Leave</button></div>`);
    h('#tX').onclick=()=>{leaveT();ov.hidden=true};if(host){tfOn(ov,paint);ov.querySelectorAll('[data-tk]').forEach(b=>b.onclick=()=>{t.k=b.dataset.tk;paint()});h('#tF').onclick=()=>{t.fill=!t.fill;paint()};h('#tC').onclick=()=>{const i=ov.querySelector('.lnk input');i.select();navigator.clipboard&&navigator.clipboard.writeText(url).then(()=>toast('Link copied'),()=>{})};h('#tS').onclick=()=>{const seed=Math.floor(Math.random()*4294967296),ros=t.list.slice(0,8).map(pub),g={mid:rid(),k:t.k,seed,...setup(),ros,dk:t.fill?pickDesks(seed,8-ros.length):[],priv:1};t.ch.send({type:'broadcast',event:'go',payload:g});setTimeout(leaveT,900);begin(g)}}};
  const ch=t.ch=SB.channel(`los-ar-t-${c}-${VER}`,{config:{presence:{key:my.id},broadcast:{self:false}}});
  ch.on('presence',{event:'sync'},()=>{const L=Object.values(ch.presenceState()).map(a=>a&&a[a.length-1]).filter(x=>x&&x.id);if(!L.some(x=>x.id===my.id))L.push(my);t.list=L.sort((a,b)=>(b.host||0)-(a.host||0)||a.at-b.at);paint()});
  ch.on('broadcast',{event:'go'},({payload:g})=>{if(T!==t||host||!g||!g.ros.some(x=>x.id===my.id))return;setTimeout(leaveT,300);begin(g)});ch.subscribe(s=>{if(s==='SUBSCRIBED'&&T===t)ch.track(my)});paint();if(!host)setTimeout(()=>{if(T===t)paint()},5200)}
function leaveT(){const t=T;T=null;if(t&&t.ch)try{B.SB.removeChannel(t.ch)}catch(e){}}

/* ---------- a match ---------- */
/* the daily charts load with the page, so a match that starts first waits for them */
const daily=async()=>{for(let k=0;k<40&&!B.DATA;k++)await new Promise(r=>setTimeout(r,250));if(!B.DATA)throw 0;return B.DATA};
async function begin(g){
  const recv=performance.now(),R=rulesOf(g),mine=B.mpId();dlg(`<h2>${g.k==='day'?'Daily Tournament':g.k==='ko'?'Knockout':'Match found'}</h2>${g.k==='day'?'':vsUi([...g.ros,...g.dk.map(i=>deskSeat(A.DESKS.find(d=>d.id===i)))],Math.max(2,g.ros.length+g.dk.length))}<p class="st">Dealing the chart…</p>`);ov.firstChild.classList.remove('rdy');
  let d;try{d=R.tf===1440?A.dealDay(g.seed,R.bars,await daily()):await A.deal(g.seed,R.bars,await index(),load,R.tf)}catch(e){ov.hidden=true;toast('That chart didn\'t load','Check your connection and try again');return}
  const m=M={g,k:g.k,R,mine,over:false,out:null,fin:{},cut:{},res:{},ros:[...g.ros.map(x=>({...x,h:1,eq:A.RULES.cash})),...(g.dk||[]).map(i=>{const x=deskSeat(A.DESKS.find(d=>d.id===i));return {...x,cur:A.desk(x.desk,d.bars,d.at,R.tf),eq:A.RULES.cash}}),...(g.goals||[])]};m.humans=g.ros.length;
  if(m.humans>1&&B.SB)net(m);
  const wait=(g.wait??LEAD)-(performance.now()-recv);ov.hidden=true;
  await RP.begin({mode:'arena',free:!!g.free,name:'Mystery chart',full:d.name,sym:d.sym,bars:d.bars,at:d.at,cash:A.RULES.cash,lev:R.lev||A.RULES.lev,floor:A.RULES.cash*.5,base:R.tf,hide:true,kind:d.kind,...(d.key?{key:d.key,dec:d.dec,cr:1}:{nv:d.nv}),t0:Date.now()+wait,stepMs:R.step,
    onBar:(i,eq)=>bar(m,i,eq),onEnd:e=>end(m,e),onLeave:f=>quit(m,f)});if(!RP.on){kill(m);M=null;home();return}race(m)}
function net(m){const ch=m.ch=B.SB.channel('los-ar-m-'+m.g.mid,{config:{presence:{key:m.mine},broadcast:{self:false}}});m.seen=new Set([m.mine]);
  ch.on('presence',{event:'sync'},()=>{const on=new Set(Object.keys(ch.presenceState()));on.forEach(x=>m.seen.add(x));for(const x of m.ros)if(x.h&&x.id!==m.mine&&m.seen.has(x.id)){const gone=!on.has(x.id);if(gone&&!x.gone){x.gone=1;x.gt=Date.now()}else if(!gone)x.gone=0}});
  const P=id=>m.ros.find(x=>x.h&&x.id===id&&id!==m.mine);
  ch.on('broadcast',{event:'eq'},({payload:p})=>{const x=p&&P(p.id);if(x&&isFinite(p.eq)&&!m.fin[p.id]){x.eq=+p.eq;x.i=p.i;race(m)}});
  ch.on('broadcast',{event:'cut'},({payload:p})=>{if(p&&P(p.id)&&isFinite(p.eq))(m.cut[p.i]=m.cut[p.i]||{})[p.id]=+p.eq});
  ch.on('broadcast',{event:'res'},({payload:p})=>{if(p&&Array.isArray(p.out))apply(m,p.i,p.out)});
  ch.on('broadcast',{event:'fin'},({payload:p})=>{const x=p&&P(p.id);if(x&&isFinite(p.eq)){m.fin[p.id]=+p.eq;x.eq=+p.eq;x.left=p.left||0;race(m);if(m.wait)m.wait()}});
  ch.subscribe(s=>{if(s==='SUBSCRIBED')ch.track({id:m.mine})})}
const say=(m,event,payload)=>{if(m.ch)m.ch.send({type:'broadcast',event,payload:{id:m.mine,...payload}})};
const kill=m=>{clearInterval(m.iv);const c=m.ch;m.ch=null;if(c)setTimeout(()=>{try{B.SB.removeChannel(c)}catch(e){}},1500)};
const my=m=>m.ros.find(x=>x.id===m.mine),alive=m=>m.ros.filter(x=>!x.out&&!x.goal);
function bar(m,i,eq){my(m).eq=eq;m.i=i;for(const x of m.ros)if(x.cur&&!x.out)x.eq=x.cur[Math.min(i,x.cur.length)-1];if(i%2===0)say(m,'eq',{eq:Math.round(eq*100)/100,i});
  if(m.k==='ko'&&m.R.cuts.includes(i)&&alive(m).length>2)cut(m,i,eq);race(m);
  if(m.k==='duel'&&m.humans>1){const o=m.ros.filter(x=>x.h&&x.id!==m.mine);if(o.every(x=>x.left||x.gone&&Date.now()-x.gt>9000)&&!m.ros.some(x=>x.desk)){m.walk=1;setTimeout(()=>RP.end('They left the match'),0)}}}
/* the cut: every live player reports the account at that candle, and the first name on the list settles it for all */
function cut(m,i,eq){say(m,'cut',{i,eq});(m.cut[i]=m.cut[i]||{})[m.mine]=eq;const al=alive(m),hs=al.filter(x=>x.h&&!x.gone&&!x.left).map(x=>x.id).sort(),boss=hs[0]===m.mine,desk={};al.forEach(x=>{if(x.cur)desk[x.id]=x.cur[i-1]});
  const calc=()=>{const v=x=>desk[x.id]??m.cut[i][x.id]??(x.gone||x.left?-1:x.eq),L=al.slice().sort((a,b)=>v(b)-v(a)||(a.id<b.id?-1:1));return L.slice(Math.ceil(L.length/2)).map(x=>x.id)};
  const t0=Date.now(),t=setInterval(()=>{if(m.res[i]){clearInterval(t);return}const all=hs.every(id=>m.cut[i][id]!=null),w=Date.now()-t0;if(boss&&(all||w>2500)||w>6000){clearInterval(t);const out=calc();if(boss)say(m,'res',{i,out});apply(m,i,out)}},150)}
function apply(m,i,out){if(m.res[i])return;m.res[i]=out;const n=alive(m).length;out.forEach((id,k)=>{const x=m.ros.find(y=>y.id===id);if(x&&!x.out){x.out=n-out.length+k+1}});race(m);
  if(my(m).out){m.cutOut=1;setTimeout(()=>RP.end('You were in the bottom half at the cut'),0)}else toast(`Cut survived. ${alive(m).length} left.`)}
function order(m){return m.ros.slice().sort((a,b)=>(a.out?1:0)-(b.out?1:0)||(a.out&&b.out?a.out-b.out:b.eq-a.eq))}
/* one on one: both traders stand over the chart with their rating and record, and the lead shows between them */
const rowsOf=x=>x.id===B.mpId()?{...x,st:LOS_FIT.myStats()}:x;
function faceOff(m,e){
  const a=my(m),b=m.ros.find(x=>x!==a);
  if(e._m!==m){e._m=m;e.className='rp-race fo';const side=(x,o)=>{const f=LOS_FIT.facts(rowsOf(x)).slice(0,4);return `<button class="fp${o?' o':' me'}" data-who="${esc(x.id)}" aria-label="See ${o?esc(x.name)+"'s":'your'} stats"><span class="fpa">${LOS_FIT.bust(x.look,110)}</span><span class="fpn"><b>${x.desk?esc(x.name):nm(x)}</b><span class="fpr">${x.desk?'<i class="hs">House</i>':B.badge(x.r)}<b class="num">${nf(x.r)}</b></span></span><span class="fps">${f.map(([l,v])=>`<span><i>${l}</i><b class="num">${v}</b></span>`).join('')}</span><b class="num fopc"></b></button>`};
    e.innerHTML=side(a)+'<div class="fom"><b></b><span></span></div>'+side(b,1)}
  [a,b].forEach((x,i)=>{const v=e.querySelectorAll('.fopc')[i],r=ret(x.eq);v.textContent=pc(r);v.className='num fopc '+cls(r)});
  const d=ret(a.eq)-ret(b.eq),z=Math.abs(d)<5e-5,q=e.querySelector('.fom');q.className='fom '+(z?'':d>0?'w':'l');q.firstChild.textContent=z?'VS':pc(Math.abs(d)).slice(1);q.lastChild.textContent=b.left||b.gone?'They left':z?'All square':d>0?'You lead':'They lead'}
/* tap anyone in the strip for their full card. The match keeps running behind it. */
function wire(m,e){if(e._w)return;e._w=1;const open=t=>{const x=m.ros.find(y=>y.id===t.dataset.who);if(x)LOS_FIT.peek(e,rowsOf(x),t)};
  e.addEventListener('click',v=>{const t=v.target.closest('[data-who]');if(t)open(t)});e.addEventListener('keydown',v=>{const t=v.target.closest('div[data-who]');if(t&&(v.key==='Enter'||v.key===' ')){v.preventDefault();v.stopPropagation();open(t)}})}
function race(m){const e=document.getElementById('rpRace');if(!e)return;wire(m,e);if(m.k==='duel'&&m.ros.length===2){faceOff(m,e);return}const L=order(m),nx=m.k==='ko'&&(m.R.cuts.find(c=>c>(m.i||0)&&alive(m).length>2)||m.R.bars),half=m.k==='ko'?Math.ceil(alive(m).length/2):0;
  e.innerHTML=`<div class="rcs">${L.map((x,i)=>`<div ${x.goal?'':`data-who="${esc(x.id)}" role="button" tabindex="0" aria-label="See ${esc(x.name)}'s stats"`} class="rc${x.id===m.mine?' me':''}${x.out?' out':''}${half&&!x.out&&i>=half&&alive(m).length>1?' dg':''}"><b class="ps">${x.out?ord(x.out):i+1}</b>${face(x,32)}<div><span>${x.id===m.mine?'You':x.goal?esc(x.name):nm(x)}</span><b class="num ${cls(ret(x.eq))}">${pc(ret(x.eq))}</b>${x.goal?'':` <i class="num rr">${nf(x.r)}</i>`}</div></div>`).join('')}</div>${nx?`<div class="nx"><span>${alive(m).length>2?'Next cut':'Final bell'}</span><b class="num">${Math.max(0,nx-(m.i||0))}</b></div>`:''}`}

/* ---------- the result ---------- */
function end(m,e){
  if(m.over)return;const x=my(m);e.eq=Math.round(e.eq*100)/100;x.eq=e.eq;m.e=e;say(m,'fin',{eq:Math.round(e.eq*100)/100});m.fin[m.mine]=e.eq;race(m);
  if(m.k==='day'){finDay(m,e);return}
  const need=()=>m.ros.filter(y=>y.h&&!y.out&&!y.left&&m.fin[y.id]==null&&!(y.gone&&Date.now()-y.gt>4000)),t0=Date.now(),full=m.g.k!=='ko'||!x.out,done=()=>{clearInterval(m.iv);m.wait=null;if(!m.over)settle(m)};
  for(const y of m.ros)if(y.cur&&!y.out)y.eq=y.cur[y.cur.length-1];if(e.bust&&m.humans===1)return settle(m);
  if(!full||m.walk||!need().length)return settle(m);sheet(`<h1>Counting it up</h1><p class="st">Waiting for the other account${need().length>1?'s':''} to close.</p>`);
  /* a blown account waits for the bell with everyone else */
  const lim=(e.bust?(m.R.bars-(m.i||0))*m.R.step:0)+9000;m.wait=()=>{if(!need().length)done()};m.iv=setInterval(()=>{if(!need().length||Date.now()-t0>lim)done()},400)}
function settle(m){
  m.over=true;const x=my(m),e=m.e,n=m.ros.length,o=m.ros.filter(y=>y.id!==m.mine);if(m.walk)o.forEach(y=>{y.eq=Math.min(y.eq,x.eq-.01)});const F0=order(m),pl=x.out||F0.findIndex(y=>y.id===m.mine)+1,tie=m.k==='duel'&&n===2&&!m.walk&&Math.abs(o[0].eq-x.eq)<.01,win=pl===1&&!e.bust&&!tie,live=m.humans>1,priv=m.g.priv;
  const earn=m.g.lob?(win?150:50):priv?100:m.k==='ko'?Math.round(([2500,1000,400,400][pl-1]||100)*(live?1:.4)):win?(live?750:300):(live?100:50);let rc=null;
  if(live&&!priv){const h=o.filter(y=>y.h),avg=h.reduce((s,y)=>s+(y.r||1200),0)/h.length,S=tie?.5:h.filter(y=>(F0.indexOf(y)>F0.indexOf(x))||y.out&&!x.out).length/h.length;rc=B.rate('versus',S,avg);B.mpReport('versus',m.g.mid,rc,S,avg,m.humans)}
  const title=tie?'Dead even':win?(n>2?'You won it all':'You win'):n>2?`${ord(pl)} of ${n}`:'You lose',x2=B.arenaDone({win:win&&(live||m.k!=='ko'||!0),k:m.k,earn,title});result(m,{title,win,earn:x2.earn,xp:x2.xp,rc,list:F0});kill(m)}
function sheet(h){const rp=document.querySelector('#rpBox .rp');if(!rp)return null;rp.querySelectorAll('.rp-rep').forEach(z=>z.remove());const e=document.createElement('div');e.className='rp-rep arr';e.innerHTML=`<div class="rrw">${h}</div>`;rp.append(e);return e}
function result(m,o){const e=m.e,s=RP._s(),L=o.list||[],top=L.slice(0,3);
  const el=sheet(`<div class="arrh ${o.win?'won':''}"><div class="frs"><div class="fstage"></div></div><h1 class="${o.win?'foiltx':''}">${esc(o.title)}</h1><p>${esc(o.sub||(m.walk?'Your opponent left the match.':m.cutOut?'You were in the bottom half at the cut.':e.bust?'Your account hit the 50% loss limit.':`You finished ${pc(ret(e.eq))} on ${s.full}.`))}</p><div class="arrs">${o.earn?`<span>${B.COIN}+${nf(o.earn)}</span>`:''}<span>+${o.xp} XP</span>${o.rc?`<span class="${o.rc.d>=0?'up':'dn'}">${o.rc.d>=0?'+':'−'}${Math.abs(o.rc.d)} rating, ${nf(o.rc.to)}</span>`:''}</div></div>
   <div class="arr2"><div><h3>Standings</h3><table class="lb"><tbody>${L.map((x,i)=>`<tr class="${x.id===m.mine||x.me?'me':''}"><td class="num">${x.place||x.out||i+1}</td><td class="pl">${face(x,30)}<span>${x.id===m.mine||x.me?'You':nm(x)}</span></td><td class="r num ${cls(ret(x.eq))}">${pc(ret(x.eq))}</td></tr>`).join('')}</tbody></table></div>
   <div><h3>Your account</h3><canvas id="arEq"></canvas><div class="sts">${[['Trades',e.st.n],['Won',e.st.n?Math.round(e.st.wr*100)+'%':'0%'],['Best trade',e.st.n?money(e.st.best):'None'],['Biggest dip',pc(-e.st.dd||0)]].map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('')}</div><p class="st">The chart was ${esc(s.full)}, ${esc(s.sym)}, ${tfL(m.R.tf)} candles, ${new Date(s.bars[s.n0].t*1e3).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:s.key?'America/New_York':'UTC'})}. ${s.key?A.CREDIT:''}</p></div></div>
   <div class="btns">${m.k==='day'?'':`<button class="primary" id="arA">${m.g.lob?'Back to Friends':m.g.priv?'Back to Compete':'Play again'}</button>`}<button class="ghost" id="arV">Look at the chart</button><button class="ghost" id="arM">All of Compete</button></div>`);if(!el)return;
  const q=z=>el.querySelector(z);if(window.LOS_FIT)LOS_FIT.react(q('.fstage'),o.win);if(e.eqs&&e.eqs.length)RP.eqChart(q('#arEq'),[e.start,...e.eqs],e.start,[]);const out=()=>{RP.stop();B.show('arena');M=null;home()};s.onLeave=out;
  if(q('#arA'))q('#arA').onclick=()=>{out();if(m.g.lob)B.go('social');else if(!m.g.priv)queue(m.k)};q('#arM').onclick=out;q('#arV').onclick=()=>{el.hidden=true;const b=document.getElementById('rpEnd');b.textContent='Result';b.onclick=()=>{el.hidden=false}}}
const money=v=>(v<0?'−$':'+$')+nf(Math.round(Math.abs(v)));
function quit(m,f){if(f&&!m.over){m.over=true;say(m,'fin',{eq:0,left:1});if(m.humans>1&&!m.g.priv&&m.k!=='day'){const o=m.ros.filter(y=>y.h&&y.id!==m.mine),avg=o.reduce((s,y)=>s+(y.r||1200),0)/o.length;const rc=B.rate('versus',0,avg);B.mpReport('versus',m.g.mid,rc,0,avg,m.humans)}B.arenaDone({win:false,k:m.k,earn:0,title:'Left the match'})}kill(m);RP.stop();M=null;B.show('arena');home();if(m.g.lob)B.go('social')}

/* ---------- Daily Tournament ---------- */
async function getDay(){dayAt=Date.now();try{const r=await fetch('/api/arena'+(B.USER?'?me=1':''),B.USER?{headers:await B.authHdr()}:{});if(!r.ok)throw 0;DAY=await r.json()}catch(e){DAY={off:1}}paintDay()}
const seat=x=>({...x,id:x.me?B.mpId():'p'+x.place});
function paintDay(){const e=$('#dyB');if(!e)return;const d=DAY,b=$('#arDay');if(!d){e.innerHTML='<p class="st">Loading the standings…</p>';return}
  if(d.off||!d.board.length)e.innerHTML=`<h3>Prizes</h3><ol class="dyl">${[['1st',5000],['2nd',2500],['3rd',1500],['4th to 10th',500]].map(([a,p],i)=>`<li><b>${a}</b><span></span><b class="num">${B.COIN}${nf(p)}</b></li>`).join('')}</ol>${d.off?'':'<p class="st">No finished entries yet today. Set the mark.</p>'}`;
  else e.innerHTML=`<h3>Today, ${d.players} finished</h3><ol class="dyl">${d.board.slice(0,6).map(x=>`<li class="${x.me?'me':''}"><b class="num">${x.place}</b><span class="pl">${B.ringAv(x.look||{},26)}${B.nameH(x.name,x.look)}</span><b class="num ${cls(ret(x.eq))}">${pc(ret(x.eq))}</b></li>`).join('')}</ol>`;
  const w=$('#dyMe');if(d.me&&d.me.place){w.innerHTML=`<p class="dyr"><b>${ord(d.me.place)} of ${d.players}</b> at <b class="num ${cls(ret(d.me.eq))}">${pc(ret(d.me.eq))}</b></p>`;b.textContent='Played today';b.disabled=true;const P=B.P,k=d.last&&d.last.winners&&d.last.winners[0]&&d.last.winners[0].me;if(k&&P.arD!==d.last.day){P.arD=d.last.day;(P.ar=P.ar||{n:0,w:0}).day=(P.ar.day||0)+1;B.saveP();toast('You won yesterday\'s Daily Tournament','The champion ring is yours')}}else{if(d.off||!B.USER)b.textContent=B.USER||!B.SB||d.off?'Play the practice run':'Sign in and enter'}}
async function enterDay(){
  const d=DAY;if(!d)return;if(d.off||!B.SB){practice();return}if(!B.USER){B.signInDlg('Sign in to enter the Daily Tournament, so your result and prize land in your account.');return}
  let r;try{const q=await fetch('/api/arena',{method:'POST',headers:await B.authHdr(),body:JSON.stringify({a:'start',name:B.P.name,look:B.myLook()})});r=await q.json();if(!q.ok)throw r.error}catch(e){toast(typeof e==='string'?esc(e):'The tournament didn\'t answer','');getDay();return}
  begin({mid:rid(),k:'day',seed:r.seed,wait:r.wait,day:r.day,ros:[me()],dk:[],free:1,goals:(d.board||[]).filter(x=>!x.me).slice(0,5).map(x=>({...seat(x),goal:1,name:ord(x.place)+' '+x.name}))})}
function practice(){const s=A.hash('practice-'+new Date().toISOString().slice(0,10));begin({mid:rid(),k:'day',prac:1,seed:s,ros:[me()],dk:pickDesks(s,5),free:1})}
async function finDay(m,e){
  m.over=true;for(const y of m.ros)if(y.cur)y.eq=y.cur[y.cur.length-1];kill(m);
  if(m.g.prac){const L=order(m),pl=L.findIndex(y=>y.id===m.mine)+1,x=B.arenaDone({win:false,k:'prac',earn:100,title:'Practice run'});result(m,{title:`${ord(pl)} of ${L.length}`,win:pl===1,earn:x.earn,xp:x.xp,list:L});return}
  sheet('<h1>Checking your result</h1><p class="st">The server is replaying your orders.</p>');let r=null,er='';for(let k=0;k<4&&!r;k++){try{const q=await fetch('/api/arena',{method:'POST',headers:await B.authHdr(),body:JSON.stringify({a:'finish',day:m.g.day,log:e.log})});const j=await q.json();if(q.ok)r=j;else{er=j.error;if(q.status===410||q.status===400)break}}catch(x){er='No connection'}if(!r)await new Promise(y=>setTimeout(y,2500))}
  const x=B.arenaDone({win:false,k:'day',earn:200,title:r?`${ord(r.me.place)} today`:'Daily Tournament'});dayAt=0;result(m,r?{title:`${ord(r.me.place)} of ${r.players}`,sub:`Your account finished ${pc(ret(r.me.eq))}. Prizes go out after midnight UTC.`,win:r.me.place===1,earn:x.earn,xp:x.xp,list:r.board.slice(0,10).map(seat)}:{title:'Not recorded',sub:er||'The server didn\'t answer.',earn:x.earn,xp:x.xp,list:order(m)})}

{const h=/^#table-([A-Za-z0-9]{5})$/.exec(location.hash);if(h){history.replaceState(null,'',location.pathname+location.search);const c=h[1].toUpperCase();let n=0;const t=setInterval(()=>{if(B.SB||n++>20){clearInterval(t);B.go('arena');table(c,false)}},400)}}
/* the moving pieces on the front page */
/* called every time Home opens: restarts the race if it stopped, and tries again if the charts didn't load */
let fr=0,frT=0;async function front(){const q=s=>document.querySelector(s);clearTimeout(frT);if(!q('#home').classList.contains('on'))return;if(!q('#hBrk').firstChild)q('#hBrk').innerHTML=brk();if(fr)return;fr=1;
  let d;try{d=await A.deal(4411,180,await index(),load)}catch(e){fr=0;frT=setTimeout(front,5000);return}if(!q('#hD1').clientWidth){fr=0;return}const cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue(n).trim();
  [[q('#hD1'),3,46],[q('#hD2'),1,64]].forEach(([c,m,n])=>{const w=c.clientWidth,h=c.clientHeight;if(!w)return;c.width=w*2;c.height=h*2;const g=c.getContext('2d');g.scale(2,2);const B0=d.bars.slice(d.at,d.at+n*m),L=[];for(let i=0;i<B0.length;i+=m){const s=B0.slice(i,i+m);L.push({o:s[0].o,c:s[s.length-1].c,h:Math.max(...s.map(b=>b.h)),l:Math.min(...s.map(b=>b.l))})}
    const mx=Math.max(...L.map(b=>b.h)),mn=Math.min(...L.map(b=>b.l)),Y=p=>10+(mx-p)/(mx-mn)*(h-20),k=(w-14)/L.length;L.forEach((b,i)=>{const x=8+i*k+k/2;g.strokeStyle=g.fillStyle=b.c>=b.o?v('--up'):v('--dn');g.beginPath();g.moveTo(x,Y(b.h));g.lineTo(x,Y(b.l));g.stroke();g.fillRect(x-k*.34,Math.min(Y(b.o),Y(b.c)),k*.68,Math.max(1,Math.abs(Y(b.o)-Y(b.c))))});
    [[9,v('--bone')],[21,v('--vio')]].forEach(([p,col])=>{let e=L[0].c;g.beginPath();L.forEach((b,i)=>{e+=(b.c-e)*2/(p+1);g[i?'lineTo':'moveTo'](8+i*k+k/2,Y(e))});g.strokeStyle=col;g.lineWidth=1.6;g.stroke()})})}
/* a duel started from a private lobby on the Friends page */
const lobbyDuel=ros=>({mid:rid(),k:'duel',seed:Math.floor(Math.random()*4294967296),...setup(),ros,dk:[],priv:1,lob:1});
window.LOS_AR={lobbyDuel,tfUi,tfOn,front,demo,brk,day:()=>DAY,home,queue,table,_m:()=>M,_begin:begin,_prac:practice};
})();
