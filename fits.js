/* Outfits: what your clothes are worth, matching sets, the item you are saving for, and the full-body figure on Home,
   in match intros and on result screens.
   LOS_FITS(ctx) is called once from index.html, which hands over what this needs, and becomes window.LOS_FIT.
   To add a set: one row in SETS. Ids come from AP in index.html, one item per slot. */
window.LOS_FITS=c=>{
'use strict';
const {AP,APM,SLOTS,P,AV3,store,nf,esc,COIN}=c,OFF=15;
/* id, name (also the title you earn), glow, extra t-bits in percent, items */
const SETS=[
 ['desk','Desk Rookie','#58A6FF',5,['readers','polo','lanyard','jeans']],
 ['weekend','Weekend Trader','#35D399',5,['bucket','hoodie','joggers','hightops']],
 ['after','After Hours','#FF5FD2',8,['neonshades','varsity','joggers','hightops']],
 ['rider','Bull Rider','#FF8A4C',10,['cowboy','leather','jeans','boots']],
 ['pit','Pit Legend','#FFB454',10,['headset','pit','lanyard','slacks','loafers']],
 ['tie','Black Tie','#B9A7FF',12,['tophat','monocle','tux','bowtie','slacks','loafers']],
 ['ice','On Ice','#7FE6FF',15,['diamondjk','diamondchain','ice','icekicks']],
 ['gold','Gold Standard','#FFC94A',20,['crown','goldsuit','goldchain','goldpants','goldkicks']]
].map(([id,name,col,pct,ids])=>({id,name,col,pct,its:ids.map(i=>APM[i])}));
const WEAR=[...Object.keys(SLOTS),'shape'],PACKV={C:2500,U:10000,R:30000,L:90000},has=id=>c.inv().includes(id),low=()=>!!(window.GFX&&GFX.low);
const on=(L,it)=>L[it.slot]===it.id;
/* looks also arrive from other players, so only known items in their own slot count */
const worth=L=>WEAR.reduce((n,k)=>{const it=APM[L&&L[k]];return n+(it&&it.slot===k?it.price||PACKV[it.r]||0:0)},0);
const setOf=L=>SETS.filter(s=>L&&s.its.every(i=>on(L,i))).sort((a,b)=>b.pct-a.pct)[0]||null;
const missing=s=>s.its.filter(i=>!has(i.id)),costOf=s=>Math.round(missing(s).reduce((n,i)=>n+i.price,0)*(100-OFF)/1e4)*100,packOnly=s=>missing(s).some(i=>!i.price);
const withSet=(L,s)=>s.its.reduce((o,i)=>(o[i.slot]=i.id,o),Object.assign({},L));
/* a worn set pays a little extra on every game */
const extra=n=>{const s=setOf(c.myLook());return s&&n>0?Math.round(n*s.pct/100):0},pay=n=>n+extra(n);
/* owning a whole set earns its name as a title, once */
function earned(){for(const s of SETS)if(!missing(s).length&&!P.titles.includes(s.name)){P.titles.push(s.name);c.saveP();c.toast(`<div><b>${s.name} set complete</b><span>You earned the ${s.name} title. Wear the set for +${s.pct}% t-bits</span></div>`)}}

/* ---------- saving for something ---------- */
const canBuy=it=>it&&it.price&&!has(it.id);
/* nothing picked: the cheapest piece left in the set you are closest to finishing */
function suggest(){const s=SETS.filter(s=>missing(s).length&&!packOnly(s)).sort((a,b)=>costOf(a)-costOf(b))[0];return s?missing(s).sort((a,b)=>a.price-b.price)[0]:null}
function goal(){const g=APM[P.goal];if(canBuy(g))return {it:g,mine:true};const it=suggest();return it?{it,mine:false}:null}
const bal=()=>store.get('bits',0);
function goalCard(){
  const g=goal();if(!g)return '';const it=g.it,b=bal(),p=Math.min(100,Math.floor(b/it.price*100)),s=SETS.find(s=>s.its.includes(it)&&missing(s).length);
  return `<div class="fgoal"><span class="fgp">${c.itemPic(c.myLook(),it.slot,it.id,120)}</span><div class="fgx"><span class="st">${g.mine?'Saving for':'Next up'}</span><b>${esc(it.name)}</b><span class="fgb" role="progressbar" aria-label="Saved for ${esc(it.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></span><span class="st num">${nf(Math.min(b,it.price))} / ${nf(it.price)}</span>${s?`<span class="fgs" style="--fc:${s.col}">${s.its.length-missing(s).length} of ${s.its.length} in ${s.name}, +${s.pct}% t-bits</span>`:''}</div>
  ${b>=it.price?`<button class="primary" data-fit-buy="${it.id}">Buy and wear</button>`:`<button class="ghost" data-fit-shop="${it.slot}">${g.mine?'See it':'Pick another'}</button>`}</div>`}
/* the button under a shop item you can't afford yet */
const goalBtn=(it,short)=>P.goal===it.id?`<button class="eq fsv" data-fit-goal="${it.id}" aria-pressed="true"><i style="width:${Math.floor(bal()/it.price*100)}%"></i><span>Saving, ${nf(short)} to go</span></button>`:`<button class="eq" data-fit-goal="${it.id}">Save for it, ${nf(short)} more</button>`;

/* ---------- sets in the shop ---------- */
let sure='',sureT=0;
function setCard(s){
  const L=c.myLook(),m=missing(s),worn=setOf(L)===s,cost=costOf(s),b=bal(),full=m.reduce((n,i)=>n+i.price,0);
  const btn=worn?'<button class="eq" disabled>Wearing it</button>':!m.length?`<button data-fit-wear="${s.id}">Wear the set</button>`:packOnly(s)?`<button data-fit-packs="1">${m.length} left, some only in packs</button>`:b<cost?`<button disabled>Need ${nf(cost-b)} more</button>`:`<button data-fit-set="${s.id}" class="${sure===s.id?'cfm':''}">${sure===s.id?'Tap again to buy':m.length===s.its.length?'Buy the set':`Buy the last ${m.length===1?'piece':m.length}`}</button>`;
  return `<div class="sk fset${worn?' on':''}" style="--rc:${s.col}"><div class="apv">${c.avatar(Object.assign(withSet(Object.assign(L,{hat:'',eyes:'',neck:''}),s),{bgi:''}),130,'full:cut')}</div><div class="b"><div class="rr"><span class="fpc">+${s.pct}% t-bits</span></div><h3>${s.name}</h3>
  <ul>${s.its.map(i=>`<li class="${has(i.id)?'have':''}"><span>${esc(i.name)}</span><b class="num">${has(i.id)?'Yours':i.price?nf(i.price):'Packs'}</b></li>`).join('')}</ul>
  <div class="pr">${!m.length?'Complete':packOnly(s)?'':`${COIN}${nf(cost)} <s>${nf(full)}</s>`}</div>${btn}</div></div>`}
const shelf=all=>{const l=all?SETS:SETS.slice().sort((a,b)=>!missing(a).length-!missing(b).length||packOnly(a)-packOnly(b)||costOf(a)-costOf(b)).slice(0,4);
  return `<div class="group shelf"><div class="shh"><h2>Outfit sets</h2>${all?'':`<button class="ghost" data-stab="set" data-top="1" aria-label="See all ${SETS.length} outfit sets">See all ${SETS.length}</button>`}</div><p class="lead fsl">Wear a full set and you glow in every match, earn its title and make extra t-bits on every game. Finishing one here takes ${OFF}% off the pieces you're missing.</p><div class="cards">${l.map(setCard).join('')}</div></div>`};
function take(its,cost,msg){
  if(bal()<cost)return false;c.setBits(-cost);P.s.spent+=cost;for(const i of its)c.grant(i);if(its.some(i=>i.id===P.goal))P.goal='';c.saveP();c.toast(msg);return true}
function repaint(){const s=document.querySelector('.screen.on'),id=s&&s.id;if(id==='shop')c.renderShop();else{document.querySelectorAll('[data-fit-card]').forEach(e=>{e.innerHTML=goalCard()});homePlate();if(stage&&stage.el.isConnected){AV3.mountLive(stage.el,c.myLook());aura(stage.el.parentNode,c.myLook());AV3.act('cheer')}}}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-fit-buy],[data-fit-shop],[data-fit-goal],[data-fit-set],[data-fit-wear],[data-fit-packs],[data-fit-go]');if(!b)return;const d=b.dataset;
  if(d.fitGo){c.go(d.fitGo);return}
  if(d.fitPacks){c.go('chests');return}
  if(d.fitShop){c.openShop(d.fitShop);return}
  if(d.fitGoal){P.goal=P.goal===d.fitGoal?'':d.fitGoal;c.saveP();if(P.goal)c.toast(`<div><b>Saving for ${esc(APM[P.goal].name)}</b><span>Your progress shows on Home and after every game</span></div>`);c.renderShop();return}
  if(d.fitBuy){const it=APM[d.fitBuy];if(canBuy(it)&&take([it],it.price,`<div><b>${esc(it.name)} bought and equipped</b><span>Change it anytime on the Avatar tab</span></div>`)){c.wearIt(it);c.checkTrophies();repaint()}return}
  const s=SETS.find(x=>x.id===(d.fitSet||d.fitWear));if(!s)return;
  if(d.fitSet){if(sure!==s.id){sure=s.id;clearTimeout(sureT);sureT=setTimeout(()=>{sure='';const o=document.querySelector('.screen.on');if(o&&o.id==='shop')c.renderShop()},4000);c.renderShop();return}
    sure='';clearTimeout(sureT);if(packOnly(s)||!take(missing(s),costOf(s),`<div><b>${s.name} set is yours</b><span>+${s.pct}% t-bits on every game while you wear it</span></div>`))return}
  if(missing(s).length)return;c.setLook(withSet(c.myLook(),s));c.checkTrophies();repaint()});

/* ---------- the figure ---------- */
let stage=null;const PIC=new Map();
function aura(box,L){const s=setOf(L);box.classList.toggle('fglow',!!s);box.style.setProperty('--fc',s?s.col:'#8f86ff')}
/* a sharp still, cut out, for screens where two people stand side by side */
function still(el,L,pose='',k=2.2){if(!AV3)return;L=Object.assign({},c.AV0,L,{bgi:''});delete L.frame;delete L.frameC;delete L.name;const mode='full'+pose+':cut',key=mode+JSON.stringify(L);
  const put=u=>{if(!el.isConnected)return;const i=new Image();i.alt='';i.src=u;el.replaceChildren(i);const q=el.closest('.qs');if(q)q.classList.add('fg')};if(PIC.has(key)){put(PIC.get(key));return}
  AV3.load(L).then(ok=>{if(!ok||!el.isConnected)return;const u=AV3.shot(L,mode,low()?1.2:k);if(PIC.size>12)PIC.delete(PIC.keys().next().value);PIC.set(key,u);put(u)}).catch(()=>{})}
/* you, live. Backdrops show here too, so they are worth owning */
function live(el,play){if(!AV3)return;const L=c.myLook();aura(el.parentNode,L);el.classList.toggle('bd',!!L.bgi);if(low()){still(el,L);return}
  stage={el};AV3.mountLive(el,L,{focus:'full',clear:!L.bgi,fidget:true,play})}
const tag=L=>{const s=setOf(L),w=worth(L);return s||w?`<span class="ftag${s?' set':''}"${s?` style="--fc:${s.col}"`:''}>${s?`<b>${s.name}</b>`:''}<span class="num">${nf(w)} t-bit fit</span></span>`:''};

/* Home: you in front of the moving chart, with your numbers beside you */
function homePlate(){
  const e=document.getElementById('hFitP'),g=document.getElementById('hFitG');if(!e)return;const L=c.myLook(),t=c.stats();
  e.innerHTML=`<div class="hfn">${c.nameH(P.name,L)}${tag(L)}</div>
  <button class="hflv" data-fit-go="level" style="--c:${t.col}"><span><b>Level ${t.lv}</b><span class="num">${nf(t.into)} / ${nf(t.need)} XP</span></span><span class="fgb"><i style="width:${Math.min(100,t.into/t.need*100)}%"></i></span></button>
  <dl class="hfs">${t.rows.map(([n,v,sub,col])=>`<div><dt>${n}</dt><dd class="num"${col?` style="color:${col}"`:''}${sub?` title="${sub}"`:''}>${v}</dd></div>`).join('')}</dl><button class="primary sm" data-fit-go="avatar" aria-label="Change outfit">Outfit</button>`;
  g.innerHTML=goalCard()}
/* the dances you own come up here too */
function home(){const el=document.getElementById('hFit');if(!el||!AV3)return;homePlate();const L=c.myLook();aura(el.parentNode,L);stage={el};
  AV3.mountLive(el,L,{focus:'stage',clear:true,play:'wave',gap:1100,moves:[...AV3.stand,'point','point',...c.dances().slice(0,4)]})}
/* the trade on the chart behind you just ended */
function chart(won){if(!stage||stage.el.id!=='hFit'||!AV3||!stage.el.clientWidth)return;const d=c.dances();AV3.act(won?(d.length&&Math.random()<.5?d[Math.floor(Math.random()*d.length)]:Math.random()<.5?'pump':'cheer'):Math.random()<.5?'palm':'shrug')}
/* ---------- who you are up against ----------
   Players send st with their name: [level, games, wins, hit rate or -1, best streak, Compete matches, Compete wins].
   It comes from another browser, so anything that isn't seven sane numbers is dropped. */
const myStats=()=>c.rawStats();
const okSt=a=>Array.isArray(a)&&a.length===7&&a.every(n=>typeof n==='number'&&isFinite(n)&&n>=-1&&n<1e7)?a.map(Math.round):null;
/* [label, value] pairs, most telling first */
function facts(x){
  if(x.desk){const r=x.desk.rec;return r?[['Win rate',r.w+'%'],['Average result',(r.a<0?'−':'+')+Math.abs(r.a).toFixed(1)+'%'],['Best match','+'+r.b+'%'],['Matches',nf(r.n)]]:[]}
  const s=okSt(x.st);if(!s)return [];const [lv,g,w,h,b,cm,cw]=s;
  return [['Win rate',cm?Math.min(100,Math.round(cw/cm*100))+'%':'—'],['Compete wins',cm?`${nf(cw)} of ${nf(cm)}`:'0'],['Level',lv],['Games',nf(g)],['Wins',nf(w)],['Right calls',h<0?'—':h+'%'],['Best streak',nf(b)]]}
const bust=(L,sz)=>c.avatar(Object.assign({},L,{bgi:''}),sz,'shape:cut'),dl=f=>f.length?`<dl class="hfs">${f.map(([a,b])=>`<div><dt>${a}</dt><dd class="num">${b}</dd></div>`).join('')}</dl>`:'';
/* full card: figure, name, rating and every stat. x: {name, look, r, st, desk} */
function card(x){const s=setOf(x.look||{}),f=facts(x);
  return `<div class="wc${s?' fglow':''}" style="--fc:${s?s.col:x.desk?x.desk.c:'#8f86ff'}"><div class="wcf">${c.avatar(Object.assign({},x.look,{bgi:''}),200,'full:cut')}</div><div class="wcx"><b class="wcn">${x.desk?esc(x.name):c.nameH(x.name,x.look)}</b><span class="wcr">${c.badge(x.r)}<b class="num">${nf(x.r)}</b></span>${x.desk?`<span class="st">House desk. ${esc(x.desk.d)}.</span>`:''}${dl(f)}</div></div>`}

/* the same card as a popover under a bar, until the next tap elsewhere */
function peek(bar,x,at){const box=bar.parentNode,old=box.querySelector('.whoc'),key=x.id||x.name;if(old){old.remove();if(old._k===key)return}
  const e=document.createElement('div');e.className='whoc';e._k=key;e.innerHTML=`<button class="x" aria-label="Close">✕</button>${card(x)}`;if(getComputedStyle(box).position==='static')box.style.position='relative';box.append(e);
  const E=bar.getBoundingClientRect(),W=box.getBoundingClientRect(),R=(at||bar).getBoundingClientRect(),mid=at?R.left+R.width/2:R.right;e.style.top=E.bottom-W.top+8+'px';e.style.left=Math.max(10,Math.min(W.width-e.offsetWidth-10,mid-e.offsetWidth/2-W.left))+'px';
  const off=v=>{if(e.isConnected&&(e.contains(v.target)||bar.contains(v.target)))return;e.remove();document.removeEventListener('pointerdown',off)};document.addEventListener('pointerdown',off);e.querySelector('.x').onclick=()=>e.remove()}
/* the two sides of a quick one-on-one. Career numbers show when the other side sent them, this match's calls always do. */
const vsPic=L=>`<button class="vpic" aria-label="See stats">${bust(L,96)}</button>`;
const vsStats=(x,live)=>{const f=facts(x).filter(a=>/^(Wins|Right|Best)/.test(a[0]));return `<div class="fps">${live?'<span><i>Right this match</i><b class="num vnow">—</b></span>':''}${f.map(([l,v])=>`<span><i>${l}</i><b class="num">${v}</b></span>`).join('')}</div>`};

/* match intro: both traders full height, facing off */
function vs(seat,look,i){const f=document.createElement('div');f.className='qfig';f.innerHTML='<div></div>';seat.prepend(f);aura(f,look);still(f.firstChild,look,i?':arms:.5':'');const t=tag(Object.assign({},look));if(t)seat.insertAdjacentHTML('beforeend',t)}
/* result screens: your trader reacts. A win plays the newest dance you own */
function react(el,won){const d=c.dances();live(el,won?d[0]||'cheer':Math.random()<.5?'shrug':'palm')}
function result(box,won,earn){const r=box.querySelector('.resh');if(!r)return;const s=setOf(c.myLook()),e=document.createElement('div');e.className='fres';
  /* earn already includes the bonus */
  const plus=s?earn-Math.round(earn/(1+s.pct/100)):0;
  e.innerHTML='<div class="frs"><div class="fstage"></div></div>';r.replaceWith(e);
  box.querySelector('.rin>.btns').insertAdjacentHTML('afterend',`${plus?`<p class="frb">Your ${s.name} set made you <b class="num">${nf(plus)}</b> of those t-bits.</p>`:''}<div data-fit-card>${goalCard()}</div>`);react(e.querySelector('.fstage'),won)}
return {myStats,facts,bust,card,peek,vsPic,vsStats,SETS,worth,setOf,pay,goalBtn,shelf,earned,home,chart,vs,react,result,tag};
};
