/* Usernames, friends and game invites between real accounts. The database functions are in supabase/06_friends.sql; until that
   has been run every call answers "not there" and the game carries on without them.
   LOS_FR.slot(id) is the one-tap Add friend button: put it next to any live player and it keeps itself up to date. */
(()=>{
'use strict';
const B=window.LOSB,{esc}=B,ov=document.getElementById('ov'),D=document;
const UID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,BAD='Use 3 to 16 letters, numbers, spaces, dots, dashes or underscores.',NET='Couldn\'t reach the server. Check your connection and try again.';
let who='',me=null,ready=false,off=false,L=[],inv=[],epoch=0,busy=false,at=0,asked=new Set(),seen=new Set();
const toast=(a,b)=>B.toast(`<div><b>${a}</b>${b?`<span>${b}</span>`:''}</div>`);
/* looks come from other players, so only plain color and item ids get through */
const look=o=>{const r={};for(const k in o||{})if(typeof o[k]==='string'&&/^#?[\w-]{0,24}$/.test(o[k]))r[k]=o[k];return r};
const gone=e=>e&&(/^(PGRST202|42883)$/.test(e.code||'')||e.status===404);
async function rpc(fn,a){
  try{const {data,error}=await B.SB.rpc(fn,a);if(error){if(gone(error)){off=true;return {off:1}}return {err:1}}return {data}}catch(e){return {err:1}}
}
/* a different account signed in or out: forget the last one */
function reset(){who=B.USER?B.USER.id:'';me=null;ready=false;L=[];inv=[];asked.clear();epoch++;at=0}
async function sync(){
  if(busy||off||!B.SB||!B.USER||B.PULLED!==B.USER.id)return;busy=true;at=Date.now();const e=epoch,r=await rpc('social_sync',{p_look:look(B.myLook())});busy=false;
  if(e!==epoch||!r.data)return;const first=!ready,old=new Map(L.map(p=>[p.id,p.st])),was=JSON.stringify(L);ready=true;me=r.data.name;
  if(me&&me!==B.P.name)B.nameIs(me);
  L=(r.data.friends||[]).map(p=>({id:p.id,name:String(p.name),look:look(p.look),rating:p.rating,st:p.st,on:!!p.on,real:1}));
  if(first){const n=L.filter(p=>p.st==='in').length;if(n)toast(n===1?`${esc(L.find(p=>p.st==='in').name)} wants to be friends`:`${n} friend requests`,'Answer in Friends and clans')}
  else for(const p of L){const o=old.get(p.id);if(p.st==='in'&&!o)toast(`${esc(p.name)} wants to be friends`,'Answer in Friends and clans');if(p.st==='friend'&&o==='out')toast(`${esc(p.name)} accepted`,'You\'re friends now')}
  for(const i of r.data.invites||[]){const k=i.id+i.code+i.at;if(!seen.has(k)){seen.add(k);inv.push({...i,look:look(i.look),t:Date.now()})}}
  if(first||JSON.stringify(L)!==was)paint();
}
const by=id=>L.find(p=>p.id===id),stOf=id=>(by(id)||{}).st||(asked.has(id)?'out':'');
function badge(){const n=L.filter(p=>p.st==='in').length;for(const b of D.querySelectorAll('[data-tab="social"]')){let i=b.querySelector('.frn');if(!n){if(i)i.remove();continue}if(!i){i=D.createElement('i');i.className='frn num';b.append(i)}if(i.textContent!==String(n)){i.textContent=n;i.title=n===1?'1 friend request':n+' friend requests'}}}
function paint(){badge();for(const s of D.querySelectorAll('[data-frslot]'))s.innerHTML=btn(s.dataset.frslot);B.socRefresh()}
const btn=id=>{const s=stOf(id);return s==='friend'?'<span class="frok">Friends</span>':s==='out'?'<button class="ghost sm" disabled>Request sent</button>':`<button class="primary sm" data-fradd="${id}">${s==='in'?'Accept friend':'Add friend'}</button>`};
const slot=id=>off||!B.SB||!UID.test(id||'')||id===B.mpId()?'':`<span class="frbt" data-frslot="${id}">${btn(id)}</span>`;
const signIn=()=>B.signInDlg('Sign in to add friends. It takes a moment, and your progress is saved too.');

/* send a request by username ({n}) or by id ({id}); answers with what to tell the player */
async function add({n,id}){
  if(!B.USER){signIn();return ''}
  if(id){asked.add(id);paint()}
  const r=await rpc('friend_request',id?{p_id:id}:{p_name:n}),d=r.data;
  if(!d||!/^(sent|friend)$/.test(d.st)){if(id){asked.delete(id);paint()}}
  if(r.off)return null;if(r.err||!d)return NET;
  if(d.st==='noname'){ready=true;me=null;gate();return ''}
  if(d.st==='self')return 'That\'s you.';if(d.st==='full')return 'You have a lot of requests waiting. Give people a chance to answer first.';
  if(d.st==='none')return id?'They haven\'t picked a username yet.':{none:1,near:d.near||[]};
  epoch++;busy=false;sync();
  if(d.st==='friend'){if(!d.was)toast(`You and ${esc(d.name)} are friends now`);return d.was?`${d.name} is already your friend.`:`${d.name} is now your friend.`}
  toast('Friend request sent',esc(d.name));return `Friend request sent to ${d.name}.`;
}
async function act(fn,a){const r=await rpc(fn,a);epoch++;busy=false;if(r.err)toast('That didn\'t go through','Check your connection and try again');await sync();return r}
D.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.fradd){const m=await add({id:d.fradd});if(m&&stOf(d.fradd)!=='out'&&stOf(d.fradd)!=='friend'&&!/now your friend|sent/.test(m))toast(esc(m))}
  else if(d.fryes||d.frno){const id=d.fryes||d.frno,p=by(id);b.disabled=true;const r=await act('friend_answer',{p_id:id,p_yes:!!d.fryes});if(d.fryes&&r.data&&p)toast(`You and ${esc(p.name)} are friends now`)}
});

/* take a username on the server. '' means it is yours, anything else is what to say */
async function claim(n){
  if(off||!B.SB||!B.USER)return '';epoch++;const r=await rpc('claim_name',{p_name:n,p_look:look(B.myLook())});epoch++;busy=false;
  if(r.off)return '';if(r.err)return NET;if(r.data==='taken')return 'That name is taken. Try another one.';if(r.data!=='ok')return BAD;
  me=n;ready=true;at=0;return '';
}
/* every account needs a username. This has no close button; signing out is the only other way on */
function gate(){
  if(off||!ready||me||!B.USER||!ov.hidden||B.inGame())return;
  const cur=B.P.name==='You'?'':B.P.name;ov.hidden=false;
  ov.innerHTML=`<div class="ovb sgn unm" role="dialog" aria-modal="true" aria-labelledby="unH"><aside><div class="sg-me">${B.ringAv(B.myLook(),84)}<div><b id="unP">${esc(cur||'Your name here')}</b><span>This is what other players see.</span></div></div></aside><div class="sg-b"><h2 id="unH">Pick your username</h2><p class="sg-w">Friends use it to find you, and it shows in every game and on the leaderboards. You can change it later.</p>
    <form id="unF" novalidate><label for="unN">Username</label><input id="unN" maxlength="16" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(cur)}" aria-describedby="unE unT"><p class="sg-e" id="unE" role="alert"></p><button class="primary" type="submit">Save username</button></form><p class="st" id="unT">3 to 16 characters: letters, numbers, spaces, dots, dashes or underscores. <button type="button" class="sg-l" id="unO">Sign out instead</button></p></div></div>`;
  const q=s=>ov.querySelector(s),N=q('#unN'),E=q('#unE'),err=t=>{E.textContent=t;N.setAttribute('aria-invalid',t?'true':'false')};N.focus();
  N.oninput=()=>{err('');q('#unP').textContent=N.value.trim()||'Your name here'};
  q('#unF').onsubmit=async e=>{e.preventDefault();const b=q('#unF button'),v=N.value.trim();if(b.disabled)return;if(!v){err('Type a username first.');N.focus();return}
    b.disabled=true;b.textContent='Saving…';const x=await B.setName(v);if(!b.isConnected)return;if(x){b.disabled=false;b.textContent='Save username';err(x);N.focus();return}
    ov.hidden=true;toast(`You're ${esc(v)}`,'Friends can add you by that name')};
  q('#unO').onclick=()=>B.signOut();
}
/* a friend's invite waits until you're out of a game and nothing else is open */
function invite(){
  inv=inv.filter(i=>Date.now()-i.t<150000&&!(B.LOBBY&&B.LOBBY.code===i.code));if(!inv.length||!ov.hidden||B.inGame()||!me)return;const i=inv.shift();ov.hidden=false;
  ov.innerHTML=`<div class="ovb frinv">${B.ringAv(i.look,84)}<h2>${esc(i.name)} invited you to play</h2><p class="st">${i.mode?esc(i.mode)+'. ':''}They're waiting in a private ${i.kind==='table'?'table':'lobby'}.</p><div class="btns"><button class="primary" id="fiY">Join</button><button class="ghost" id="fiN">Not now</button></div></div>`;
  ov.querySelector('#fiN').onclick=()=>{ov.hidden=true};ov.querySelector('#fiY').onclick=()=>{ov.hidden=true;if(/^[A-Z0-9]{5}$/.test(i.code)){if(i.kind==='table'){B.go('arena');window.LOS_AR.table(i.code,false)}else B.joinLobby(i.code)}};ov.querySelector('#fiY').focus();
}
setInterval(()=>{
  if((B.USER?B.USER.id:'')!==who){reset();paint()}
  if(off||!B.USER||D.hidden)return;
  const soc=D.getElementById('social').classList.contains('on');if(Date.now()-at>(B.inGame()?30000:soc||!ready?4000:10000))sync();
  badge();gate();invite();
},700);

window.LOS_FR={slot,add,claim,get off(){return off},
  friends:()=>L.filter(p=>p.st==='friend'),waiting:()=>L.filter(p=>p.st==='in'),sent:()=>L.filter(p=>p.st==='out'),
  remove:id=>act('friend_remove',{p_id:id}),
  /* tell a friend to come to a lobby ('lobby') or Compete table ('table') by its code; mode is the game's name as shown to them */
  invite:async(id,kind,code,mode)=>{const r=await rpc('game_invite',{p_id:id,p_kind:kind,p_code:code,p_mode:mode||''});if(!r.data)toast('That invite didn\'t send','Check your connection and try again');return !!r.data}};
})();
