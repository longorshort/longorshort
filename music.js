/* Background music: two stems of one loop (scripts/build-music.py). The calm one always plays, the second fades in during games.
   Starts on the first click or key press, stops while the tab is hidden, and follows the main sound switch. Saved in los_music. */
(()=>{
'use strict';
const AC=window.AudioContext||window.webkitAudioContext,KEY='los_music',cfg={on:true,vol:.45},LOOP=2**14*225/44100,PRE=.5;if(!AC)return;
try{Object.assign(cfg,JSON.parse(localStorage.getItem(KEY))||{})}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}},$=s=>document.querySelector(s);
let ctx=null,out,gA,gB,ready=false,hot=false;
const want=()=>cfg.on&&cfg.vol>0&&(!window.SFX||SFX.on&&SFX.vol>0);
async function start(){
  if(ctx||!want())return;ctx=new AC();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);gA=ctx.createGain();gB=ctx.createGain();gB.gain.value=0;gA.connect(out);gB.connect(out);
  try{const B=await Promise.all(['menu','match'].map(n=>fetch(`/music/${n}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((y,n)=>ctx.decodeAudioData(b,y,n)))));
    const t=ctx.currentTime+.1;B.forEach((b,i)=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;/* mp3 decoders pad the start, so take the loop from inside the file */const x=Math.max(0,b.duration-LOOP)/2;s.loopStart=x;s.loopEnd=x+LOOP;s.connect(i?gB:gA);s.start(t,x)});ready=true;level(3)}catch(e){ctx.close();ctx=null}}
function level(s=.6){if(!ready)return;const on=want()&&!document.hidden,t=ctx.currentTime;if(on&&ctx.state==='suspended')ctx.resume();
  out.gain.cancelScheduledValues(t);out.gain.setTargetAtTime(on?Math.pow(cfg.vol,1.5)*(window.SFX?.4+.6*SFX.vol:1):0,t,s/3);gA.gain.setTargetAtTime(hot?.72:1,t,.8);gB.gain.setTargetAtTime(hot?.75:0,t,hot?.5:1.2);
  if(!on)setTimeout(()=>{if(!want()||document.hidden)ctx.suspend()},900)}
const kick=()=>{if(!ctx)start();else level()};
['pointerdown','keydown','touchend'].forEach(e=>addEventListener(e,()=>{if(!ctx)start()},{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>level(.3));
const M=window.MUSIC={get on(){return cfg.on},get vol(){return cfg.vol},setOn(v){cfg.on=!!v;save();kick();paint()},setVol(v){cfg.vol=Math.min(1,Math.max(0,+v));save();kick();paint()},get state(){return {ready,hot,want:want(),ctx:ctx&&ctx.state,gain:out&&out.gain.value,b:gB&&gB.gain.value}},_out:()=>[ctx,out]};
/* the switch lives in the sound panel */
let tg,rg,pv;function paint(){if(!tg)return;tg.textContent=cfg.on?'Music on':'Music off';tg.classList.toggle('on',cfg.on);rg.value=Math.round(cfg.vol*100);pv.textContent=Math.round(cfg.vol*100)+'%'}
function ui(){const p=$('#sndPop');if(!p||tg)return;const d=document.createElement('div');d.innerHTML='<h4 style="margin-top:16px">Music</h4><div class="r"><button class="tg" data-sfx="none"></button></div><div class="r"><small>Volume</small><input type="range" min="0" max="100" step="1" aria-label="Music volume"><small class="pv"></small></div>';p.append(d);tg=d.querySelector('.tg');rg=d.querySelector('input');pv=d.querySelector('.pv');tg.onclick=()=>M.setOn(!cfg.on);rg.oninput=()=>{if(!cfg.on&&+rg.value)cfg.on=true;M.setVol(rg.value/100)};paint()}
let last='';setInterval(()=>{ui();const rp=window.LOS_RP&&LOS_RP._s&&LOS_RP._s(),h=!!($('#game.on')||$('#replay.on')&&rp&&!rp.done),k=h+'|'+want()+(window.SFX?SFX.vol:'');if(k!==last){last=k;hot=h;if(ctx)level()}},400);
})();
