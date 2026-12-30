/* Settings. LOS_SET holds the choices (saved under los_set, so they follow the account); LOS_SET.open() shows the menu.
   Sound, music and graphics keep their own stores (sfx.js, music.js, gfx.js) and are only shown here.
   Loaded before the game code: off() and clock() feed the intraday charts, calm switches the motion. */
(()=>{
'use strict';
const KEY='los_set',DEF={tz:'ny',h12:false,calm:false,ud:'theme',cd:true},NY='America/New_York';
/* value, name in the menu, short name next to the clock */
const ZONES=[['ny','New York','ET'],['local','',''],['UTC','UTC','UTC'],['America/Chicago','Chicago','CT'],['America/Denver','Denver','MT'],['America/Los_Angeles','Los Angeles','PT'],['America/Sao_Paulo','São Paulo','São Paulo'],['Europe/London','London','London'],['Europe/Berlin','Frankfurt, Paris, Madrid','Frankfurt'],['Asia/Dubai','Dubai','Dubai'],['Asia/Kolkata','Mumbai','Mumbai'],['Asia/Singapore','Singapore, Hong Kong','Singapore'],['Asia/Tokyo','Tokyo','Tokyo'],['Australia/Sydney','Sydney','Sydney']];
const c={...DEF};try{const s=JSON.parse(localStorage.getItem(KEY))||{};for(const k in DEF)if(typeof s[k]===typeof DEF[k])c[k]=s[k]}catch(e){}
if(!ZONES.some(z=>z[0]===c.tz))c.tz='ny';if(c.ud!=='blue')c.ud='theme';
const mm=matchMedia('(prefers-reduced-motion: reduce)'),iana=()=>c.tz==='ny'?NY:c.tz==='local'?undefined:c.tz;
let dtf=null,mem=new Map();
/* seconds to add to a UTC time to get the wall clock of the chosen zone */
function off(t){const k=Math.floor(t/900);let v=mem.get(k);if(v!=null)return v;
  dtf=dtf||new Intl.DateTimeFormat('en-US',{timeZone:iana(),hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
  const p={};for(const x of dtf.formatToParts(k*9e5))p[x.type]=+x.value;v=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)/1e3-k*900;if(mem.size>2e4)mem.clear();mem.set(k,v);return v}
/* a wall-clock time in seconds as text */
const clock=w=>{const s=new Date(w*1e3).toISOString().slice(11,16);if(!c.h12)return s;const h=+s.slice(0,2);return (h%12||12)+s.slice(2)+(h<12?' AM':' PM')};
const zone=t=>{const z=ZONES.find(z=>z[0]===c.tz);if(z[2])return z[2];try{return new Intl.DateTimeFormat('en-US',{timeZoneName:'short'}).formatToParts(t*1e3).find(p=>p.type==='timeZoneName').value}catch(e){return ''}};
const paint=()=>document.documentElement.classList.toggle('calm',L.calm);
const L=window.LOS_SET={off,clock,zone,get calm(){return c.calm||mm.matches},get blue(){return c.ud==='blue'},get countdown(){return c.cd},
  get(k){return c[k]},
  set(k,v){c[k]=v;try{localStorage.setItem(KEY,JSON.stringify(c))}catch(e){}if(k==='tz'){dtf=null;mem.clear()}paint();dispatchEvent(new CustomEvent('los-set',{detail:k}))},
  open};
paint();mm.addEventListener&&mm.addEventListener('change',()=>{paint();dispatchEvent(new CustomEvent('los-set',{detail:'calm'}))});

/* ---------- the menu ---------- */
const TABS=[['you','Player','M12 11a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM3 22c0-6 4-9 9-9s9 3 9 9z'],['charts','Charts','M7 2h2v4h2v10H9v5H7v-5H5V6h2zM15 5h2v4h2v8h-2v4h-2v-4h-2V9h2z'],['sound','Sound','M4 9h4l5-4v14l-5-4H4zM16 8c3 2 3 6 0 8zM18 4c6 4 6 12 0 16v-2.500c4-3 4-8 0-11z'],['gfx','Graphics','M3 4h18v13H3zM8 19h8v2H8z'],['game','Gameplay','M7 7h10c4 0 6 11 3 11-2 0-3-3-4-3H8c-1 0-2 3-4 3C1 18 3 7 7 7zM8 9v2H6v2h2v2h2v-2h2v-2h-2V9zM16 10v2h2v-2z'],['acct','Account','M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zM9 10h6V7a3 3 0 0 0-6 0z']];
let tab='you';
const row=(l,d,ctl,id)=>`<div class="st-r"><div><b${id?` id="${id}"`:''}>${l}</b>${d?`<span>${d}</span>`:''}</div>${ctl}</div>`;
const sw=(k,on,l,dis)=>`<button class="st-sw" role="switch" data-sw="${k}" aria-checked="${!!on}" aria-label="${l}"${dis?' disabled':''}><i></i></button>`;
const seg=(k,v,o,l)=>`<div class="st-sg" role="group" aria-label="${l}">${o.map(([a,b])=>`<button data-sg="${k}" data-v="${a}" aria-pressed="${a===v}">${b}</button>`).join('')}</div>`;
const rng=(k,v,l)=>`<div class="st-rg"><input type="range" min="0" max="100" step="1" data-rg="${k}" value="${Math.round(v*100)}" aria-label="${l}"><b class="num">${Math.round(v*100)}%</b></div>`;
const opt=(a,v)=>a.map(([k,l])=>`<option value="${k}"${k===v?' selected':''}>${l}</option>`).join('');
const keys=a=>`<dl class="st-k">${a.map(([k,l])=>`<div><dt>${k.map(x=>`<kbd>${x}</kbd>`).join(' ')}</dt><dd>${l}</dd></div>`).join('')}</dl>`;
function open(t){
  const B=window.LOSB,ov=document.getElementById('ov');if(!B||!ov.hidden&&!ov.querySelector('.rsh'))return;if(typeof t==='string')tab=t;
  const {P,esc}=B,S=window.SFX,M=window.MUSIC,X=window.GFX,R=window.LOS_RP,q=s=>ov.querySelector(s);
  const now=()=>{const t=Date.now()/1e3;return `It is ${clock(t+off(t))} ${zone(t)} right now.`};
  const V={
    you:()=>`<form id="stN">${row('Username','3 to 16 letters, numbers, spaces, dots, dashes or underscores.',`<div class="st-nm"><input id="stNi" maxlength="16" value="${esc(P.name)}" aria-label="Username" autocomplete="off"><button class="primary">Save</button></div>`)}<p class="st-e" id="stE" role="alert"></p></form>
      ${row('Country','Your flag, next to your name.',`<select id="stC" aria-label="Country"><option value="">Not shown</option>${opt(Object.entries(B.CCS).sort((a,b)=>a[1].localeCompare(b[1])),B.myLook().cc)}</select>`)}
      ${row('Profile','Title, bio, ring and what you trade.','<button class="ghost" id="stP">Edit profile</button>')}${row('Avatar','Face, clothes, frame and backdrop.','<button class="ghost" id="stA">Edit avatar</button>')}`,
    charts:()=>`${row('Time zone',`For the intraday charts in Compete and Replay. <i id="stZ">${now()}</i>`,`<select id="stT" aria-label="Time zone">${opt(ZONES.map(z=>[z[0],z[0]==='local'?'Same as this device':z[1]]),c.tz)}</select>`)}
      ${row('Clock','',seg('h12',c.h12?'1':'0',[['0','16:00'],['1','4:00 PM']],'Clock'))}
      ${row('Mystery chart axis','What runs along the bottom while the name is hidden.',seg('axis',R.axis(),[['bar','Bar numbers'],['time','Time']],'Mystery chart axis'))}
      ${row('New York session','Tints 9:30 to 16:00 New York time on intraday charts.',sw('ses',window.LOS_DESK.look().ses!==0,'New York session'))}
      ${row('Up and down colors','Blue and orange are easier to tell apart if you are color blind.',seg('ud',c.ud,[['theme','Theme colors'],['blue','<i style="background:#4DA3FF"></i><i style="background:#FF9F43"></i>Blue and orange']],'Up and down colors'))}
      ${row('My setup','Layout, timeframes, indicators and candle colors.','<button class="ghost" id="stD">Open my setup</button>')}`,
    sound:()=>`${row('Sound effects','Press M any time to mute.',sw('snd',S.on,'Sound effects'))}${row('Effects volume','',rng('snd',S.vol,'Effects volume'))}
      ${M?`${row('Music','Music also stops when sound effects are off.',sw('mus',M.on,'Music'))}${row('Music volume','',rng('mus',M.vol,'Music volume'))}${row('Track','More tracks are in the shop.',`<select id="stM" aria-label="Track">${opt(Object.keys(M.tracks).filter(k=>!M.tracks[k][1]||k===M.track||M.owns&&M.owns(k)).map(k=>[k,M.tracks[k][0]]),M.track)}</select>`)}`:''}`,
    gfx:()=>`${row('Graphics',`<i id="stG">${gn()}</i>`,seg('gfx',X.mode,[['auto','Auto'],['high','High'],['low','Low']],'Graphics'))}${row('Reduce motion',mm.matches?'Your device asks for less motion, so this is on.':'Turns off most animation, 3D idle moves and confetti.',sw('calm',L.calm,'Reduce motion',mm.matches))}`,
    game:()=>`${row('3, 2, 1 before a game','Quick games against the clock. Live matches always count down together.',sw('cd',c.cd,'Countdown before a game'))}
      ${row('Emotes and chat from other players','',sw('emo',!B.store.get('emute',0),'Emotes and chat from other players'))}
      <div class="st-ks"><h3>Keyboard shortcuts</h3><div><div><h4>Quick games</h4>${keys([[['↑','L'],'Long'],[['↓','S'],'Short'],[['Z'],'Zoom out'],[['P'],'Peek'],[['F'],'Freeze'],[['E'],'Emotes']])}</div><div><h4>Replay and Compete</h4>${keys([[['B'],'Buy'],[['S'],'Sell'],[['X'],'Close everything'],[['Space'],'Play or pause (Replay)'],[['→'],'Next candle (Replay)'],[['M'],'Mute']])}</div></div></div>`,
    acct:()=>`${B.SB?B.USER?row('Signed in',esc(B.USER.email||''),'<button class="ghost" id="stU">Your account</button>'):row('Not signed in','Sign in to keep your progress on every device.','<button class="primary" id="stU">Sign in</button>'):''}
      ${row('Reset settings','Puts everything in this menu back to how it started. Your name, items and t-bits stay.','<button class="ghost" id="stX">Reset settings</button>')}
      ${row('Help','Questions, bugs and ideas.','<a class="ghost" href="/contact">Contact us</a>')}`};
  const gn=()=>X.mode==='auto'?`Auto picked ${X.low?'Low':'High'} for this device.`:X.low?'Lighter 3D, fewer effects, smoother play.':'Full 3D and every effect.';
  const close=()=>{ov.hidden=true;const b=document.getElementById('setBtn');b&&b.offsetParent&&b.focus({preventScroll:true})};
  const act={h12:v=>L.set('h12',v==='1'),axis:v=>R.axis(v),ud:v=>L.set('ud',v),gfx:v=>{X.set(v);q('#stG').textContent=gn()}};
  const flip={ses:v=>window.LOS_DESK.ses(v),snd:v=>S.setOn(v),mus:v=>M.setOn(v),calm:v=>L.set('calm',v),cd:v=>L.set('cd',v),emo:v=>B.store.set('emute',v?0:1)};
  const body=()=>{const b=q('#stB');b.innerHTML=`<h2>${TABS.find(x=>x[0]===tab)[1]}</h2>${V[tab]()}`;b.scrollTop=0;ov.querySelectorAll('[data-st]').forEach(x=>{const on=x.dataset.st===tab;x.classList.toggle('on',on);on?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current')});
    const on=(id,ev,f)=>{const e=q(id);if(e)e[ev]=f};
    on('#stN','onsubmit',async e=>{e.preventDefault();const v=q('#stNi').value.trim(),x=await B.setName(v);if(!q('#stE'))return;q('#stE').textContent=x||'';if(!x)B.toast(`<div><b>Name saved</b><span>You're ${esc(v)}</span></div>`)});
    on('#stC','onchange',e=>B.setLook({cc:e.target.value}));on('#stP','onclick',()=>{ov.hidden=true;B.profDlg()});on('#stA','onclick',()=>{ov.hidden=true;B.go('avatar')});
    on('#stT','onchange',e=>{L.set('tz',e.target.value);q('#stZ').textContent=now()});on('#stD','onclick',()=>window.LOS_DESK.open());
    on('#stM','onchange',e=>M.setTrack(e.target.value));on('#stU','onclick',()=>B.acctDlg());
    on('#stX','onclick',e=>{const b=e.currentTarget;if(!b.dataset.c){b.dataset.c=1;b.textContent='Tap again to reset';setTimeout(()=>{if(b.isConnected){delete b.dataset.c;b.textContent='Reset settings'}},4000);return}
      for(const k in DEF)L.set(k,DEF[k]);R.axis('bar');window.LOS_DESK.ses(true);S.setOn(true);S.setVol(S.defVol);if(M){M.setOn(true);M.setVol(.45)}X.set('auto');B.store.set('emute',0);body();B.toast('<div><b>Settings reset</b></div>')})};
  ov.hidden=false;ov.innerHTML=`<div class="ovb rdy stg" role="dialog" aria-modal="true" aria-label="Settings"><button class="x" id="stQ" aria-label="Close">✕</button><nav aria-label="Settings"><h1>Settings</h1><div>${TABS.map(([k,l,d])=>`<button data-st="${k}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>${l}</button>`).join('')}</div></nav><div class="st-b" id="stB"></div></div>`;
  q('#stQ').onclick=close;
  q('.stg').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.st){tab=b.dataset.st;body();b.scrollIntoView({block:'nearest',inline:'nearest'})}
    else if(b.dataset.sw){const v=b.getAttribute('aria-checked')!=='true';b.setAttribute('aria-checked',v);flip[b.dataset.sw](v)}
    else if(b.dataset.sg){b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));act[b.dataset.sg](b.dataset.v);const z=q('#stZ');if(z)z.textContent=now()}};
  q('.stg').oninput=e=>{const k=e.target.dataset.rg;if(!k)return;const v=e.target.value/100;e.target.nextElementSibling.textContent=e.target.value+'%';const o=k==='snd'?S:M;o.setVol(v);if(v&&!o.on){o.setOn(true);const s=q(`[data-sw="${k}"]`);s&&s.setAttribute('aria-checked','true')}};
  q('.stg').onchange=e=>{if(e.target.dataset.rg==='snd')S.play('coins',300)};
  body();q('#stQ').focus({preventScroll:true});
}
})();
