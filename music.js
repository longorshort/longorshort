/* Background music. Each track is two layers of one loop (scripts/build-tracks.py, scripts/build-music.py): the first always
   plays, the second fades in during games. Starts as the page opens where the browser allows sound, otherwise on
   the first tap, click or key press anywhere (it is loaded and waiting by then). Stops while the tab is hidden, and follows
   the main sound switch. Saved in los_music. Everyone starts with "midnight". Tracks priced 0 are free for everyone; the rest are shop items (slot "music"). */
(()=>{
'use strict';
const AC=window.AudioContext||window.webkitAudioContext,KEY='los_music',LOOP=2**14*225/44100;
const TR={midnight:['Midnight Tape',0,'C','Cold bells, sub bass and a half-time beat. Where everyone starts.','#8b85ff'],
  redcandle:['Red Candle',0,'C','Cowbells and a blown-out 808. Drift phonk for a red day.','#ff4d5e'],
  darkpool:['Dark Pool',0,'C','Deep, slow techno with echoes that never quite land.','#4fb7c9'],
  mu_lofi:['Late Session',4000,'C','Dusty keys and a slow beat for long nights.','#e0a35c','lofi'],
  mu_liquid:['Liquidation',12000,'U','Relentless darksynth. Somebody is getting margin called.','#f36b76','liquid'],
  mu_squeeze:['Short Squeeze',15000,'U','Hard acid techno at 149 BPM. It only goes up.','#b6f03c','squeeze'],
  mu_margin:['Margin Call',22000,'R','172 BPM drum and bass with a growling low end.','#cbff4d','margin'],
  mu_crash:['Flash Crash',30000,'R','Dubstep with a tearing wobble bass and a huge snare.','#a970ff','flashcrash'],
  mu_vault:['Black Vault',45000,'L','War drums, low strings and a choir under the city.','#d9b25a','blackvault'],
  mu_bull:['Bull Run',60000,'L','Metal. A wall of guitars, double kick and a soaring solo.','#ff8a3d','bullrun']};
const cfg={on:true,vol:.45,track:'midnight'};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(KEY))||{})}catch(e){}if(!TR[cfg.track])cfg.track='midnight';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}},$=s=>document.querySelector(s);
let ctx=null,out,deck=null,hot=false,hearing=null,hearT=0,tok=0;const buf={};
const want=()=>AC&&cfg.on&&cfg.vol>0&&(!window.SFX||SFX.on&&SFX.vol>0);
const file=id=>TR[id][5]||id;
function load(id){return buf[id]||(buf[id]=Promise.all(['menu','match'].map(n=>fetch(`/music/${file(id)}-${n}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((y,n)=>ctx.decodeAudioData(b,y,n))))).catch(e=>{delete buf[id];throw e}))}
async function play(id){
  if(!ctx)return;const k=++tok;let B;try{B=await load(id)}catch(e){return}if(k!==tok||!ctx)return;
  const t=ctx.currentTime+.05,d={id,g:ctx.createGain(),a:ctx.createGain(),b:ctx.createGain(),src:[]};d.g.gain.setValueAtTime(0,t);d.g.gain.linearRampToValueAtTime(1,t+1.2);d.a.connect(d.g);d.b.connect(d.g);d.b.gain.value=0;d.g.connect(out);
  B.forEach((b,i)=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;/* mp3 decoders pad the start, so take the loop from inside the file */const x=Math.max(0,b.duration-LOOP)/2;s.loopStart=x;s.loopEnd=x+LOOP;s.connect(i?d.b:d.a);s.start(t,x);d.src.push(s)});
  if(deck){const o=deck;o.g.gain.cancelScheduledValues(t);o.g.gain.setTargetAtTime(0,t,.3);setTimeout(()=>{o.src.forEach(s=>s.stop());o.g.disconnect()},1800);if(o.id!==cfg.track&&o.id!==id)delete buf[o.id]}
  deck=d;level(1.5)}
function start(){if(ctx||!want())return;ctx=new AC();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);play(cfg.track)}
function level(s=.6){if(!ctx)return;const on=want()&&!document.hidden,t=ctx.currentTime,h=hot||hearing;if(on&&ctx.state==='suspended')ctx.resume();
  out.gain.cancelScheduledValues(t);out.gain.setTargetAtTime(on?Math.pow(cfg.vol,1.5)*(window.SFX?.4+.6*SFX.vol:1):0,t,s/3);if(deck){deck.a.gain.setTargetAtTime(h?.72:1,t,.8);deck.b.gain.setTargetAtTime(h?.75:0,t,h?.5:1.2)}
  if(!on)setTimeout(()=>{if(ctx&&(!want()||document.hidden))ctx.suspend()},900)}
const kick=()=>{if(!ctx)start();else level()};
/* phones only count some of these as a real tap, so keep asking until the sound is running */
const wake=()=>{if(!ctx)start();else if(want()&&!document.hidden){if(ctx.state!=='running')ctx.resume();if(!deck&&!buf[cfg.track])play(cfg.track)}};
['pointerdown','pointerup','touchend','click','keydown'].forEach(e=>addEventListener(e,wake,{capture:true,passive:true}));
if(document.readyState==='complete')start();else addEventListener('load',()=>start());
document.addEventListener('visibilitychange',()=>level(.3));
function unhear(){clearTimeout(hearT);if(!hearing)return;hearing=null;if(!deck||deck.id!==cfg.track)play(cfg.track);level();mark()}
const mark=()=>document.querySelectorAll('[data-hear]').forEach(b=>{const on=b.dataset.hear===hearing;b.classList.toggle('on',on);b.setAttribute('aria-label',(on?'Stop ':'Listen to ')+TR[b.dataset.hear][0])});
const M=window.MUSIC={get on(){return cfg.on},get vol(){return cfg.vol},get track(){return cfg.track},get hearing(){return hearing},tracks:TR,
  setOn(v){cfg.on=!!v;save();kick();paint()},setVol(v){cfg.vol=Math.min(1,Math.max(0,+v));save();kick();paint()},
  setTrack(id){if(!TR[id])id='midnight';cfg.track=id;save();clearTimeout(hearT);hearing=null;if(!ctx)start();else if(!deck||deck.id!==id)play(id);level();paint();mark()},
  /* twenty seconds of any track, full layers, then back to your own */
  hear(id){if(!TR[id]||hearing===id){unhear();return}if(!cfg.on||!cfg.vol){cfg.on=true;if(!cfg.vol)cfg.vol=.45;save();paint()}if(!ctx)start();if(!ctx)return;hearing=id;clearTimeout(hearT);if(!deck||deck.id!==id)play(id);level();mark();hearT=setTimeout(unhear,20000)},
  get state(){return {ready:!!deck,deck:deck&&deck.id,hot,want:want(),ctx:ctx&&ctx.state,gain:out&&out.gain.value,b:deck&&deck.b.gain.value}},_out:()=>[ctx,out]};
/* the switch lives in the sound panel */
let tg,rg,pv,sl;const owned=()=>{return Object.keys(TR).filter(k=>!TR[k][1]||k===cfg.track||(M.owns&&M.owns(k)))};
function paint(){if(!tg)return;tg.textContent=cfg.on?'Music on':'Music off';tg.classList.toggle('on',cfg.on);rg.value=Math.round(cfg.vol*100);pv.textContent=Math.round(cfg.vol*100)+'%';const o=owned();sl.innerHTML=o.map(k=>`<option value="${k}"${k===cfg.track?' selected':''}>${TR[k][0]}</option>`).join('')}
function ui(){const p=$('#sndPop');if(!p||tg)return;const d=document.createElement('div');d.innerHTML='<h4 style="margin-top:16px">Music</h4><div class="r"><button class="tg" data-sfx="none"></button><select class="mutr" aria-label="Track"></select></div><div class="r"><small>Volume</small><input type="range" min="0" max="100" step="1" aria-label="Music volume"><small class="pv"></small></div>';p.append(d);tg=d.querySelector('.tg');rg=d.querySelector('input');pv=d.querySelector('.pv');sl=d.querySelector('select');tg.onclick=()=>M.setOn(!cfg.on);sl.onpointerdown=()=>paint();sl.onchange=()=>M.setTrack(sl.value);rg.oninput=()=>{if(!cfg.on&&+rg.value)cfg.on=true;M.setVol(rg.value/100)};paint()}
let last='';setInterval(()=>{ui();const rp=window.LOS_RP&&LOS_RP._s&&LOS_RP._s(),q=!!(window.LOS_Q&&LOS_Q.isOn()),h=!!(q||$('#game.on')||$('#replay.on')&&rp&&!rp.done),k=h+'|'+want()+(window.SFX?SFX.vol:'');if(k!==last){last=k;hot=h;if(ctx)level()}if(hearing&&!$('#shop.on'))unhear()},400);
})();
