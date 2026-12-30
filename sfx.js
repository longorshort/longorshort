/* Long or Short: sound effects.
   Every sound is synthesized live with the Web Audio API (no audio files).
   The engine listens to the page (buttons, verdicts, timers, overlays, toasts,
   the t-bits counter) so the game code itself does not need to call it.
   Settings persist in localStorage under los_sfx. Press M to mute. */
(()=>{
'use strict';
const KEY='los_sfx';
const cfg={on:true,vol:.7};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(KEY))||{})}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({on:cfg.on,vol:cfg.vol}))}catch(e){}};
const AC=window.AudioContext||window.webkitAudioContext;

/* ---------- audio graph ---------- */
let ctx=null,master=null,bus=null,rv=null,NOISE=null;
function graph(c){
  const out={c};
  out.master=c.createGain();out.master.gain.value=1;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.18;
  out.master.connect(comp);comp.connect(c.destination);
  out.bus=c.createGain();out.bus.gain.value=.9;out.bus.connect(out.master);
  // small hall reverb from a generated impulse response
  const len=Math.floor(c.sampleRate*1.6),ir=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++){const k=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-k,3.2)*(i<c.sampleRate*.008?i/(c.sampleRate*.008):1)}}
  const conv=c.createConvolver();conv.buffer=ir;
  const wet=c.createGain();wet.gain.value=.32;
  out.rv=c.createGain();out.rv.connect(conv);conv.connect(wet);wet.connect(out.master);
  const nl=c.sampleRate*2;out.noise=c.createBuffer(1,nl,c.sampleRate);const nd=out.noise.getChannelData(0);for(let i=0;i<nl;i++)nd[i]=Math.random()*2-1;
  return out;
}
function ensure(){
  if(!AC)return null;
  if(!ctx){try{ctx=new AC({latencyHint:'interactive'})}catch(e){return null}const g=graph(ctx);master=g.master;bus=g.bus;rv=g.rv;NOISE=g.noise;applyVol()}
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  return ctx;
}
function applyVol(){if(master)master.gain.setTargetAtTime(cfg.on?Math.pow(cfg.vol,1.6)*1.1:0,ctx.currentTime,.02)}
['pointerdown','touchend','keydown','click'].forEach(ev=>addEventListener(ev,()=>{if(cfg.on)ensure()},{capture:true,passive:true}));

/* ---------- synth helpers (A = active graph: {c,bus,rv,noise}) ---------- */
let A=null;
const env=(g,t,vol,a,dur,hold=0)=>{g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+a);if(hold)g.gain.setValueAtTime(vol,t+a+hold);g.gain.exponentialRampToValueAtTime(0.0001,t+a+hold+dur)};
function route(node,o){const g=A.c.createGain();g.gain.value=1;node.connect(g);
  if(o.pan&&A.c.createStereoPanner){const p=A.c.createStereoPanner();p.pan.value=o.pan;g.connect(p);p.connect(A.bus);if(o.rev)p.connect(sendTo(o.rev))}
  else{g.connect(A.bus);if(o.rev)g.connect(sendTo(o.rev))}return g}
function sendTo(amt){const s=A.c.createGain();s.gain.value=amt;s.connect(A.rv);return s}
/* tone: oscillator with envelope, optional pitch slide, filter, vibrato */
function tone(f,t,dur,o={}){
  const c=A.c,os=c.createOscillator(),g=c.createGain();
  os.type=o.type||'sine';os.frequency.setValueAtTime(f,t);if(o.detune)os.detune.value=o.detune;
  if(o.to)os.frequency.exponentialRampToValueAtTime(o.to,t+(o.slide||dur));
  if(o.vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=o.vib;lg.gain.value=o.vibD||f*.012;l.connect(lg);lg.connect(os.frequency);l.start(t);l.stop(t+(o.a||.005)+(o.hold||0)+dur+.05)}
  let n=os;
  if(o.lp||o.hp||o.bp){const fl=c.createBiquadFilter();fl.type=o.lp?'lowpass':o.hp?'highpass':'bandpass';const ff=o.lp||o.hp||o.bp;fl.frequency.setValueAtTime(ff,t);if(o.ff)fl.frequency.exponentialRampToValueAtTime(o.ff,t+(o.fslide||dur));fl.Q.value=o.q||.8;n.connect(fl);n=fl}
  n.connect(g);env(g,t,o.vol||.2,o.a||.005,dur,o.hold||0);route(g,o);
  os.start(t);os.stop(t+(o.a||.005)+(o.hold||0)+dur+.05);return {os,g};
}
/* noise burst through a filter, optionally swept */
function noise(t,dur,o={}){
  const c=A.c,s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();
  s.buffer=A.noise;s.loop=true;fl.type=o.type||'bandpass';fl.frequency.setValueAtTime(o.f||2000,t);if(o.f2)fl.frequency.exponentialRampToValueAtTime(o.f2,t+(o.slide||dur));fl.Q.value=o.q||1;
  s.connect(fl);fl.connect(g);env(g,t,o.vol||.15,o.a||.003,dur,o.hold||0);route(g,o);
  s.start(t,Math.random()*1.5);s.stop(t+(o.a||.003)+(o.hold||0)+dur+.05);return {s,g,fl};
}
const N=n=>440*Math.pow(2,(n-69)/12); // midi to Hz
const bell=(f,t,dur,vol,o={})=>{tone(f,t,dur,Object.assign({vol,rev:.35},o));tone(f*2.76,t,dur*.45,Object.assign({},o,{vol:vol*.28,rev:.35}));tone(f*5.4,t,dur*.2,Object.assign({},o,{vol:vol*.12,rev:.3}))};
const brass=(f,t,dur,vol,o={})=>{tone(f,t,dur,Object.assign({type:'sawtooth',vol,a:.03,lp:f*2,ff:f*5,fslide:.08,q:1.2,rev:.3,vib:5.5,vibD:f*.006},o));tone(f*1.003,t,dur,Object.assign({type:'sawtooth',vol:vol*.6,a:.03,lp:f*2.5,rev:.3,detune:7},o))};
const thump=(t,f=120,to=40,vol=.5,dur=.35)=>tone(f,t,dur,{to,slide:dur*.6,vol,a:.002});
const sparkle=(t,n,vol=.05,lo=2200,hi=6000,span=.6)=>{for(let i=0;i<n;i++)tone(lo+Math.random()*(hi-lo),t+Math.random()*span,.12+Math.random()*.15,{vol:vol*(.5+Math.random()*.5),rev:.6,pan:Math.random()*1.6-.8})};
const arp=(notes,t,step,fn)=>notes.forEach((m,i)=>fn(N(m),t+i*step,i));

/* ---------- the sound set ---------- */
let build=null; // live chest build-up nodes
const SND={
  hover(t){tone(2400,t,.03,{vol:.025,type:'sine'});},
  click(t){tone(1100,t,.05,{to:700,vol:.13,type:'triangle'});noise(t,.012,{type:'highpass',f:4000,vol:.05});},
  tab(t){tone(620,t,.06,{to:980,slide:.05,vol:.13,type:'triangle'});tone(1240,t+.045,.08,{vol:.06,rev:.2});noise(t,.03,{f:3000,f2:6000,vol:.04});},
  select(t){tone(N(72),t,.07,{type:'square',vol:.05,lp:3000});tone(N(79),t+.06,.14,{type:'square',vol:.05,lp:3200,rev:.25});tone(N(84),t+.06,.18,{vol:.07,rev:.3});noise(t,.12,{f:2500,f2:7000,vol:.04});},
  confirm(t){tone(N(79),t,.06,{type:'triangle',vol:.14});tone(N(86),t+.06,.16,{type:'triangle',vol:.14,rev:.25});tone(N(91),t+.06,.12,{vol:.05,rev:.3});},
  back(t){tone(760,t,.08,{to:420,vol:.12,type:'triangle'});noise(t,.06,{f:2200,f2:700,vol:.04});},
  open(t){noise(t,.28,{f:380,f2:2600,q:1.4,vol:.11,a:.06,slide:.25,rev:.25});tone(330,t,.22,{to:620,vol:.05,a:.04,rev:.2});},
  close(t){noise(t,.2,{f:2400,f2:420,q:1.4,vol:.08,a:.02,slide:.18});},
  long(t){ // bullish zap upward
    tone(N(57),t,.16,{to:N(81),slide:.11,type:'sawtooth',vol:.12,lp:900,ff:5000,fslide:.1,q:3});
    tone(N(69),t+.02,.2,{to:N(88),slide:.12,type:'triangle',vol:.14,rev:.2});
    noise(t,.1,{f:900,f2:6000,vol:.09,slide:.09});thump(t,160,70,.35,.14);},
  short(t){ // bearish drop
    tone(N(81),t,.18,{to:N(55),slide:.13,type:'sawtooth',vol:.12,lp:5000,ff:700,fslide:.12,q:3});
    tone(N(76),t+.02,.2,{to:N(57),slide:.14,type:'triangle',vol:.14,rev:.2});
    noise(t,.1,{f:6000,f2:800,vol:.09,slide:.09});thump(t,140,55,.38,.16);},
  correct(t){
    arp([84,88,91],t,.055,(f,tt)=>{tone(f,tt,.18,{type:'triangle',vol:.13,rev:.3});tone(f*2,tt,.1,{vol:.04,rev:.3})});
    bell(N(96),t+.17,.6,.09);sparkle(t+.12,6,.035,3000,7000,.35);thump(t,180,90,.2,.1);},
  wrong(t){
    tone(N(43),t,.32,{to:N(38),type:'square',vol:.09,lp:900,ff:300});tone(N(42),t,.32,{to:N(37),type:'sawtooth',vol:.08,lp:700,detune:-12});
    thump(t,110,45,.45,.32);noise(t,.18,{type:'lowpass',f:600,vol:.08});},
  timeout(t){
    tone(N(41),t,.5,{type:'sawtooth',vol:.1,lp:1100,vib:11,vibD:6});tone(N(41)*1.5,t,.5,{type:'square',vol:.05,lp:900,vib:11,vibD:9});thump(t,100,40,.35,.3);},
  tick(t){tone(1250,t,.035,{vol:.12});noise(t,.018,{f:2600,q:4,vol:.08});},
  tickUrgent(t){tone(1700,t,.05,{vol:.16,type:'triangle'});tone(850,t,.06,{vol:.08});noise(t,.02,{f:3200,q:4,vol:.1});},
  streak(t,n=3){
    const k=Math.min(n,15)-3,b=72+k;arp([b,b+4,b+7,b+12],t,.045,(f,tt,i)=>tone(f,tt,.16,{type:'square',vol:.045,lp:4200,rev:.35,pan:(i-1.5)*.3}));
    noise(t,.35,{f:3000,f2:9000,vol:.05,a:.02,rev:.4});if(n>=5)sparkle(t+.15,4+Math.min(10,n),.03);if(n>=10)bell(N(b+24),t+.2,.8,.06);},
  heart(t){ // life / heart lost: heartbeat + crack + falling tone
    thump(t,95,45,.5,.18);thump(t+.17,85,40,.4,.2);
    noise(t+.05,.22,{f:1800,f2:500,q:2,vol:.12});tone(N(72),t+.08,.45,{to:N(55),type:'triangle',vol:.1,rev:.35});tone(N(67),t+.08,.45,{to:N(50),vol:.05,rev:.3});},
  ko(t,n=1){const k=Math.min(6,Math.max(1,n));for(let i=0;i<k;i++){const tt=t+i*.06+Math.random()*.02;tone(300+Math.random()*300,tt,.08,{to:120,vol:.06,type:'triangle',pan:Math.random()*1.4-.7});noise(tt,.05,{f:1500,vol:.04})}},
  eliminated(t){
    tone(600,t,1.2,{to:55,slide:1.1,type:'sawtooth',vol:.12,lp:3000,ff:200,fslide:1.1});
    tone(300,t+.02,1.2,{to:40,slide:1.1,type:'square',vol:.06,lp:1500,ff:150,fslide:1.1});
    noise(t,1.3,{type:'lowpass',f:2000,f2:120,vol:.18,slide:1.2,rev:.3});thump(t,80,28,.6,.9);},
  gameStart(t){
    tone(N(76),t,.09,{type:'square',vol:.06,lp:3500});tone(N(76),t+.16,.09,{type:'square',vol:.06,lp:3500});
    [76,83,88].forEach(m=>tone(N(m),t+.32,.45,{type:'square',vol:.045,lp:4000,rev:.35,hold:.05}));
    noise(t+.3,.4,{f:1200,f2:8000,vol:.07,a:.04,rev:.3});thump(t+.32,150,50,.4,.3);},
  round(t){noise(t,.16,{f:1800,f2:5000,q:1.2,vol:.05,a:.04});tone(N(84),t+.05,.08,{vol:.03,rev:.3});},
  flash(t){noise(t,.03,{type:'highpass',f:3000,vol:.14});tone(2200,t,.05,{vol:.05});},
  hide(t){noise(t,.18,{f:3000,f2:600,vol:.07});},
  victory(t){
    thump(t,130,45,.5,.5);noise(t,.6,{f:1000,f2:9000,vol:.08,a:.02,rev:.4});
    [[67,0],[67,.11],[67,.22]].forEach(([m,d])=>brass(N(m),t+d,.08,.07));
    [[72,76,79,84]].forEach(ch=>ch.forEach(m=>brass(N(m),t+.36,.9,.055,{hold:.35})));
    bell(N(96),t+.4,1.2,.06);sparkle(t+.4,16,.035,2500,8000,1);thump(t+.36,110,40,.45,.6);},
  complete(t){arp([72,76,79],t,.08,(f,tt)=>tone(f,tt,.25,{type:'triangle',vol:.11,rev:.3}));[72,76,79,84].forEach(m=>tone(N(m),t+.26,.7,{type:'triangle',vol:.06,rev:.4,a:.02}));sparkle(t+.26,6,.03);},
  defeat(t){
    [[64,0],[63,.32],[62,.64]].forEach(([m,d])=>brass(N(m)/2,t+d,.26,.08,{lp:500,ff:900}));
    brass(N(61)/2,t+.96,.9,.08,{lp:500,ff:300,fslide:.9,vib:4.5,vibD:4});thump(t+.96,90,35,.35,.6);},
  coins(t,amt=100){
    const n=Math.max(1,Math.min(14,Math.round(Math.log10(Math.max(1,amt))*2.6-2)));
    for(let i=0;i<n;i++){const tt=t+i*.06,j=1+(Math.random()-.5)*.03;
      tone(N(83)*j,tt,.05,{type:'square',vol:.035,lp:6000,pan:(Math.random()-.5)*.8});tone(N(88)*j,tt+.05,.22,{type:'square',vol:.035,lp:6000,rev:.25,pan:(Math.random()-.5)*.8})}
    if(amt>=5000){bell(N(96),t+n*.06,1,.06);sparkle(t+n*.06,10,.03)}},
  buy(t){ // cash register
    noise(t,.04,{f:2500,q:3,vol:.15});tone(180,t,.05,{to:90,vol:.2});
    bell(N(100),t+.07,.9,.09);bell(N(105),t+.11,.9,.07);
    for(let i=0;i<4;i++)tone(N(88)+Math.random()*80,t+.18+i*.045,.08,{type:'square',vol:.025,lp:6000,rev:.3});},
  denied(t){tone(N(47),t,.08,{type:'square',vol:.06,lp:1000});tone(N(47),t+.11,.12,{type:'square',vol:.06,lp:1000});},
  chestBuild(t,dur=2.1){
    stopBuild();const c=A.c,nodes=[];
    const o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),trem=c.createOscillator(),tg=c.createGain(),am=c.createGain();
    o.type='sawtooth';o.frequency.setValueAtTime(70,t);o.frequency.exponentialRampToValueAtTime(420,t+dur);
    f.type='lowpass';f.Q.value=6;f.frequency.setValueAtTime(250,t);f.frequency.exponentialRampToValueAtTime(5000,t+dur);
    trem.frequency.setValueAtTime(5,t);trem.frequency.exponentialRampToValueAtTime(26,t+dur);tg.gain.value=.5;am.gain.value=.5;
    trem.connect(tg);tg.connect(am.gain);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+dur*.9);
    o.connect(f);f.connect(am);am.connect(g);route(g,{rev:.25});
    const o2=c.createOscillator();o2.type='square';o2.frequency.setValueAtTime(140,t);o2.frequency.exponentialRampToValueAtTime(840,t+dur);o2.detune.value=8;const g2=c.createGain();g2.gain.value=.25;o2.connect(g2);g2.connect(f);
    const nz=noise(t,dur,{f:500,f2:7000,q:1.5,vol:.11,a:dur*.9,slide:dur});
    [o,o2,trem].forEach(x=>{x.start(t);x.stop(t+dur+1.5)});
    // rattling lid clicks getting faster
    let k=t;for(let i=0;i<22&&k<t+dur;i++){noise(k,.02,{f:2200+i*120,q:5,vol:.03+i*.003});k+=Math.max(.04,.24-i*.012)}
    nodes.push(o,o2,trem,nz.s);build={nodes,g,nzg:nz.g};},
  chestOpen(t,r='C'){
    stopBuild(t);
    thump(t,140,32,.7,.8);noise(t,1.1,{type:'lowpass',f:6000,f2:150,vol:.32,slide:1,rev:.4});noise(t,.08,{type:'highpass',f:2000,vol:.2});
    const tier={C:0,U:1,R:2,L:3}[r]||0,root=[72,74,77,72][tier];
    const ch=[root,root+4,root+7,root+12];
    arp(ch,t+.05,.06,(f,tt)=>tone(f,tt,.35,{type:'triangle',vol:.1,rev:.4}));
    ch.forEach(m=>tone(N(m),t+.3,1.1+tier*.3,{type:tier>=2?'sawtooth':'triangle',vol:.04,a:.05,lp:tier>=2?3500:0||undefined,rev:.5,vib:tier>=2?5:0}));
    sparkle(t+.1,10+tier*10,.035,2500,8500,.9+tier*.3);
    if(tier>=1)bell(N(root+24),t+.3,1.2,.07);
    if(tier>=2){brass(N(root),t+.32,1,.05,{hold:.3});brass(N(root+7),t+.32,1,.04,{hold:.3})}
    if(tier>=3){[0,4,7,12,16,19,24].forEach((d,i)=>tone(N(root+12+d),t+.6+i*.05,.5,{type:'square',vol:.03,lp:5000,rev:.5}));
      [root-12,root,root+7].forEach(m=>{tone(N(m),t+.3,2.2,{type:'sawtooth',vol:.03,a:.3,lp:1800,rev:.6,detune:-9});tone(N(m),t+.3,2.2,{type:'sawtooth',vol:.03,a:.3,lp:1800,rev:.6,detune:9})});
      bell(N(root+31),t+1,1.6,.05)}},
  packSlam(t){thump(t,110,26,.8,1);noise(t,.5,{type:'lowpass',f:1400,f2:90,vol:.4,slide:1,rev:.5});noise(t,.05,{type:'highpass',f:3000,vol:.12})},
  packStep(t,i=0){thump(t,150+i*18,36,.45,.8);noise(t,.18,{type:'bandpass',f:900+i*500,q:1.4,vol:.2,rev:.4});tone(N(43+i*5),t,.5,{type:'sawtooth',vol:.06,lp:900+i*700,rev:.5})},
  packHit(t,r='C'){const k={C:0,U:1,R:2,L:3}[r]||0;thump(t,120,30,.6,.9);noise(t,.6,{type:'lowpass',f:5000,f2:200,vol:.2,slide:1,rev:.5});if(k)bell(N(74+k*4),t+.05,1.4,.06);if(k>1)brass(N(50+k*2),t+.02,.9,.05,{hold:.3})},
  firework(t){thump(t,120,38,.35,.3);noise(t+.03,.5,{f:5200,f2:1400,q:.8,vol:.05,slide:.5,rev:.5});},
  jackpot(t){SND.chestOpen(t,'L')},
  rankUp(t){
    arp([67,71,74,79,83,86,91],t,.05,(f,tt,i)=>tone(f,tt,.18,{type:'square',vol:.04,lp:5000,rev:.35,pan:(i-3)*.15}));
    [79,83,86,91].forEach(m=>brass(N(m),t+.38,.9,.04,{hold:.2}));bell(N(98),t+.4,1.2,.06);sparkle(t+.4,14,.03);thump(t+.38,120,40,.4,.4);},
  rankDown(t){arp([74,70,67,62],t,.09,(f,tt)=>tone(f,tt,.22,{type:'triangle',vol:.09,rev:.3}))},
  trophy(t){bell(N(79),t,1.4,.1);bell(N(84),t+.12,1.4,.09);bell(N(88),t+.24,1.6,.09);bell(N(91),t+.36,1.8,.08);sparkle(t+.3,10,.03);},
  notify(t){tone(N(81),t,.18,{vol:.08,rev:.3});tone(N(88),t+.08,.3,{vol:.08,rev:.35});},
  quest(t){tone(N(79),t,.12,{type:'triangle',vol:.09,rev:.3});tone(N(84),t+.07,.12,{type:'triangle',vol:.09,rev:.3});tone(N(91),t+.14,.35,{type:'triangle',vol:.09,rev:.4});sparkle(t+.14,6,.03);},
  levelup(t){tone(N(60),t,.5,{to:N(84),slide:.35,type:'sawtooth',vol:.06,lp:800,ff:6000,fslide:.35,q:4});arp([84,88,91,96],t+.33,.06,(f,tt)=>tone(f,tt,.3,{type:'triangle',vol:.09,rev:.4}));sparkle(t+.35,8,.03);},
  unlock(t){noise(t,.05,{f:3000,q:3,vol:.08});tone(N(76),t+.04,.3,{type:'triangle',vol:.09,rev:.3});tone(N(83),t+.1,.5,{type:'triangle',vol:.09,rev:.4});sparkle(t+.1,8,.03);},
  powerup(t,kind){
    if(kind==='freeze'){for(let i=0;i<14;i++)tone(3000+Math.random()*4000,t+i*.025,.25,{vol:.035,rev:.6,pan:Math.random()*1.6-.8});tone(N(96),t,.8,{to:N(84),vol:.05,rev:.6});noise(t,.6,{f:8000,f2:3000,vol:.05,rev:.5});return}
    if(kind==='peek'){tone(N(88),t,.1,{vol:.09});tone(N(95),t+.07,.4,{vol:.09,rev:.4});noise(t,.25,{f:4000,f2:9000,vol:.04});return}
    if(kind==='zoom'){noise(t,.35,{f:5000,f2:500,q:2,vol:.1,slide:.3});tone(N(84),t,.35,{to:N(60),slide:.3,type:'triangle',vol:.08});return}
    arp([60,64,67,72,76,79,84,88],t,.03,(f,tt)=>tone(f,tt,.08,{type:'square',vol:.04,lp:5000}));},
  matchSearch(t){tone(N(81),t,.25,{vol:.05,rev:.6});tone(N(93),t,.08,{vol:.015,rev:.6});},
  matchFound(t){thump(t,140,45,.45,.3);noise(t,.3,{f:800,f2:6000,vol:.08,a:.02});[69,73,76,81].forEach(m=>brass(N(m),t+.05,.5,.04));bell(N(93),t+.1,.9,.06);},
  emote(t,mine){const b=mine?79:74;tone(N(b),t,.07,{to:N(b+7),slide:.05,type:'triangle',vol:.12});tone(N(b+12),t+.06,.14,{type:'triangle',vol:.09,rev:.25});noise(t,.02,{f:3200,vol:.05});},
  newBest(t){arp([88,91,96,100],t,.06,(f,tt)=>tone(f,tt,.3,{vol:.06,rev:.5}));sparkle(t,10,.03);}
};
const BIG={victory:1.2,defeat:1.5,chestOpen:1.1,jackpot:1.4,eliminated:1.2,rankUp:1,trophy:.6,gameStart:.5,matchFound:.4,buy:.3};
function stopBuild(t){if(!build)return;const now=t||A.c.currentTime;try{build.g.gain.cancelScheduledValues(now);build.g.gain.setTargetAtTime(.0001,now,.03);build.nzg.gain.cancelScheduledValues(now);build.nzg.gain.setTargetAtTime(.0001,now,.03);build.nodes.forEach(n=>{try{n.stop(now+.3)}catch(e){}})}catch(e){}build=null}

/* ---------- public API ---------- */
const last={};let busyUntil=0;
function play(name,arg,opt){
  if(SFX.log)SFX.log.push(name);
  if(!cfg.on||!SND[name])return;
  const c=ensure();if(!c||c.state==='closed')return;
  const nowMs=performance.now(),gap=name==='hover'?45:name==='tick'||name==='tickUrgent'?150:30;
  if(last[name]&&nowMs-last[name]<gap)return;last[name]=nowMs;
  A={c,bus,rv,noise:NOISE};
  try{SND[name](c.currentTime+.005+((opt&&opt.delay)||0),arg)}catch(e){}
  if(BIG[name])busyUntil=Math.max(busyUntil,nowMs+BIG[name]*1000);
}
/* render one sound offline (used for testing levels) */
async function render(name,arg,secs=3){
  const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new OC(2,44100*secs,44100),g=graph(c);
  A={c,bus:g.bus,rv:g.rv,noise:g.noise};SND[name](.01,arg);const buf=await c.startRendering();
  let pk=0,sum=0;const d=buf.getChannelData(0);for(let i=0;i<d.length;i++){const v=Math.abs(d[i]);if(v>pk)pk=v;sum+=v*v}
  return {peak:+pk.toFixed(3),rms:+Math.sqrt(sum/d.length).toFixed(4)};
}
const SFX=window.SFX={play,render,names:Object.keys(SND),get on(){return cfg.on},get vol(){return cfg.vol},defVol:.7,
  setOn(v){cfg.on=!!v;save();if(cfg.on)ensure();applyVol();paintBtn()},setVol(v){cfg.vol=Math.max(0,Math.min(1,+v));save();if(ctx)applyVol();paintBtn()}};

/* ---------- sound button + panel in the top bar ---------- */
const css=document.createElement('style');
css.textContent=`.sndb{display:grid;place-items:center;width:44px;height:44px;min-height:44px;padding:0;border-radius:999px;background:var(--panel2);border:1px solid var(--line);color:var(--ink);cursor:pointer;flex:none}
.sndb svg{width:22px;height:22px}.sndb.off{opacity:.6}
.sndp{position:fixed;z-index:60;width:230px;padding:14px 16px;border-radius:16px;background:var(--panel);border:1px solid var(--line);box-shadow:0 18px 50px rgba(0,0,0,.5);color:var(--ink)}
.sndp[hidden]{display:none}.sndp h4{margin:0 0 10px;font:700 14px var(--disp),sans-serif;letter-spacing:1px;text-transform:uppercase}
.sndp .r{display:flex;align-items:center;gap:10px;margin:8px 0}.sndp input[type=range]{flex:1;accent-color:var(--bone)}
.sndp .tg{flex:1;min-height:38px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);font:600 14px var(--disp),sans-serif;cursor:pointer}
.sndp h4.gh{margin:16px 0 8px}.sndp .gn{display:block;line-height:1.35}.sndp .tg.on{background:var(--bone);color:var(--boneInk);border-color:transparent}.sndp small{color:var(--mute);font-size:12px}
@media(max-width:520px){.sndb{width:40px;height:40px;min-height:40px}}`;
document.head.appendChild(css);
const ICON_ON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_OFF='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
let btn=null,pop=null;
function paintBtn(){if(!btn)return;btn.innerHTML=cfg.on&&cfg.vol>0?ICON_ON:ICON_OFF;btn.classList.toggle('off',!(cfg.on&&cfg.vol>0));btn.setAttribute('aria-label',cfg.on?'Sound on':'Sound off');
  if(pop){const t=pop.querySelector('.tg');t.textContent=cfg.on?'Sound on':'Sound off';t.classList.toggle('on',cfg.on);pop.querySelector('input').value=Math.round(cfg.vol*100);pop.querySelector('.pv').textContent=Math.round(cfg.vol*100)+'%'}}
function mountUI(){
  const hr=document.querySelector('header .hr');if(!hr||document.getElementById('sndBtn'))return;
  btn=document.createElement('button');btn.id='sndBtn';btn.className='sndb';btn.title='Sound and graphics (M mutes)';btn.dataset.sfx='none';
  const bits=document.getElementById('bits');hr.insertBefore(btn,bits||null);
  pop=document.createElement('div');pop.className='sndp';pop.id='sndPop';pop.hidden=true;pop.dataset.sfx='none';
  pop.innerHTML='<h4>Sound</h4><div class="r"><button class="tg" data-sfx="none"></button></div><div class="r"><small>Volume</small><input type="range" min="0" max="100" step="1" aria-label="Volume"><small class="pv"></small></div><small>Press M any time to mute.</small><h4 class="gh">Graphics</h4><div class="r gq">'+[['auto','Auto'],['high','High'],['low','Low']].map(([k,l])=>'<button class="tg" data-gq="'+k+'">'+l+'</button>').join('')+'</div><small class="gn"></small>';
  document.body.appendChild(pop);
  const gq=()=>{const G=window.GFX;if(!G)return;pop.querySelectorAll('[data-gq]').forEach(b=>{const on=b.dataset.gq===G.mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});pop.querySelector('.gn').textContent=G.mode==='auto'?`Auto picked ${G.low?'Low':'High'} for this device.`:G.low?'Lighter 3D, fewer effects, smoother play.':'Full 3D and every effect.'};
  pop.querySelectorAll('[data-gq]').forEach(b=>b.onclick=()=>{GFX.set(b.dataset.gq);gq();play('select')});addEventListener('gfx',gq);gq();
  const place=()=>{const r=btn.getBoundingClientRect();pop.style.top=(r.bottom+8)+'px';pop.style.left=Math.max(8,Math.min(innerWidth-238,r.right-230))+'px'};
  btn.onclick=e=>{e.stopPropagation();pop.hidden=!pop.hidden;if(!pop.hidden){gq();place();play('open')}else play('close')};
  pop.querySelector('.tg').onclick=()=>{SFX.setOn(!cfg.on);if(cfg.on)play('confirm')};
  const rg=pop.querySelector('input');let tt=0;
  rg.oninput=()=>{SFX.setVol(rg.value/100);if(!cfg.on&&cfg.vol>0)SFX.setOn(true);clearTimeout(tt);tt=setTimeout(()=>play('coins',300),120)};
  document.addEventListener('click',e=>{if(!pop.hidden&&!pop.contains(e.target)&&e.target!==btn)pop.hidden=true});
  addEventListener('resize',()=>{if(!pop.hidden)place()});
  paintBtn();
}
document.addEventListener('keydown',e=>{if((e.key==='m'||e.key==='M')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&!e.target.isContentEditable){SFX.setOn(!cfg.on);if(cfg.on)play('confirm')}});

/* ---------- wiring: UI clicks and hovers ---------- */
const $=s=>document.querySelector(s);
const CLICKABLE='button,a[href],[role=button],[data-tab],[data-mode],summary,label,input[type=checkbox],input[type=radio],select';
const isOn=id=>{const e=document.getElementById(id);return !!e&&e.classList.contains('on')};
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest(CLICKABLE);if(!b||b.disabled)return;
  if(b.closest('[data-sfx="none"]'))return;
  if(b.id==='bL'||b.id==='bS'||b.closest('#opts')||b.closest('#pubar')&&!b.dataset.pushop||b.dataset.chest)return;
  const txt=(b.textContent||'').trim().toLowerCase();
  if(b.closest('#tabs')||b.dataset.tab)return play('tab');
  if(b.dataset.mode||b.closest('#qp,#qr'))return play('select');
  if(b.id==='menuBtn'||b.id==='back'||b.id==='skp'||/^(back|cancel|not now|close|no thanks|maybe later)\b/.test(txt))return play('back');
  if(b.classList.contains('primary')||b.id==='again')return play('confirm');
  play('click');
},true);
let hovEl=null;
document.addEventListener('pointerover',e=>{
  if(e.pointerType&&e.pointerType!=='mouse')return;
  const b=e.target.closest&&e.target.closest('button,a[href],[data-mode],[data-tab],.card');
  if(b===hovEl)return;hovEl=b;if(!b||b.disabled||b.closest('[data-sfx="none"]'))return;play('hover');
},{passive:true});

/* ---------- wiring: game events ---------- */
const obs=(el,fn,o)=>{if(el)new MutationObserver(fn).observe(el,o||{attributes:true,attributeFilter:['class'],childList:true,subtree:false,characterData:false})};
const g={streak:0,lives:null,meH:null,alive:null,oppL:null,lastT:null,startAt:0};
function resetGame(){g.streak=0;g.lives=null;g.alive=null;g.oppL=null;g.lastT=null;g.startAt=performance.now()}
let gameOn=false,resOn=false;
function screens(){
  const gOn=isOn('game'),rOn=isOn('result');
  if(gOn&&!gameOn){resetGame();play('gameStart')}
  if(rOn&&!resOn)resultSound();
  gameOn=gOn;resOn=rOn;
}
function resultSound(){
  const h=($('#resBox h1')||{}).textContent||'',sub=($('#resBox .sub')||{}).textContent||'';
  let s='complete';
  if(/you win|last trader standing|grade s|grade a/i.test(h))s='victory';
  else if(/you lose|busted/i.test(h))s='defeat';
  else{const m=h.match(/^#(\d+) of (\d+)/);if(m)s=+m[1]===1?'victory':(+m[1]<=Math.max(3,Math.ceil(+m[2]/10))?'complete':'defeat')}
  play(s);
  if(/new best/i.test(sub))setTimeout(()=>play('newBest'),s==='victory'?1100:700);
  if(/dropped to/i.test(sub))setTimeout(()=>play('rankDown'),1600);
}
function verdict(){
  const v=$('#verdict');if(!v)return;const cl=v.className,tx=(v.textContent||'').trim();
  if(!cl.includes('on')){if(gameOn&&performance.now()-g.startAt>400)play('round');return}
  if(/^time'?s up/i.test(tx)){g.streak=0;play('timeout')}
  else if(cl.includes('ok')){g.streak++;play('correct');if(g.streak>=3)play('streak',g.streak,{delay:.22})}
  else if(cl.includes('bad')){g.streak=0;play('wrong')}
}
function trivia(){
  const q=$('#qcat');if(!q||!gameOn)return;const tx=(q.textContent||'').trim();
  if(/^correct/i.test(tx)){g.streak++;play('correct');if(g.streak>=3)play('streak',g.streak,{delay:.22})}
  else if(/^wrong/i.test(tx)){g.streak=0;play('wrong')}
  else if(/^time'?s up/i.test(tx)){g.streak=0;play('timeout')}
  else if(/^question/i.test(tx)&&performance.now()-g.startAt>400)play('round');
}
const countOn=el=>el?[...el.children].filter(x=>!x.classList.contains('x')).length:null;
function hud(){
  if(!gameOn)return;
  const its=[...document.querySelectorAll('#hud .it')],lv=its.find(i=>/^(lives|hearts)/i.test(i.textContent.trim()));
  const n=lv?countOn(lv.querySelector('.dots,.hearts')):null;
  if(n!=null&&g.lives!=null&&n<g.lives)play(n===0?'eliminated':'heart',null,{delay:.3});
  g.lives=n;
}
function side(){
  if(!gameOn)return;const s=$('#side');if(!s)return;
  const big=s.querySelector('.big.num');
  if(big){const a=parseInt(big.textContent,10);if(g.alive!=null&&a<g.alive)play('ko',g.alive-a,{delay:.45});g.alive=a}
  const rows=s.querySelectorAll('.row');
  if(rows.length>=2&&!big){const d=rows[1].querySelector('.dots,.hearts');if(d){const n=countOn(d);if(g.oppL!=null&&n<g.oppL)play('ko',1,{delay:.45});g.oppL=n}}
}
// countdown ticks, polled while a game is on screen
setInterval(()=>{
  if(!gameOn)return;const t=document.getElementById('hudT');if(!t){g.lastT=null;return}
  const v=parseFloat(t.textContent);if(isNaN(v)){g.lastT=null;return}
  const clock=/^clock/i.test(((t.closest('.it')||{}).textContent||'').trim()),thr=clock?10:3,s=Math.ceil(v);
  if(g.lastT!=null&&s<g.lastT&&s>=1&&s<=thr)play(s<=3?'tickUrgent':'tick');
  g.lastT=s;
},50);
// long / short picks
['bL','bS'].forEach(id=>{const b=document.getElementById(id);let had=false;obs(b,()=>{const p=b.classList.contains('pick');if(p&&!had)play(id==='bL'?'long':'short');had=p},{attributes:true,attributeFilter:['class']})});
// flash mode chart hide
(()=>{const f=$('.fig');let was=false;obs(f,()=>{const on=f.classList.contains('flashing');if(on&&!was)play('flash');if(!on&&was&&gameOn)play('hide');was=on},{attributes:true,attributeFilter:['class']})})();

/* ---------- wiring: overlays (chests, matchmaking, popups) ---------- */
let ovKind=null,ovFound=false,lastBlip=0,boomObs=null;
function overlay(){
  const ov=$('#ov');if(!ov)return;
  if(ov.hidden){if(ovKind&&ovKind!=='chest'&&ovKind!=='wel')play('close');if(ovKind==='chest'&&build)stopBuild();ovKind=null;ovFound=false;return}
  const sh=ov.querySelector('.show'),mm=ov.querySelector('.ovb.mm'),box=ov.firstElementChild;
  if(sh&&sh.classList.contains('wel')){if(ovKind!=='wel'||ov._sfxEl!==sh){ov._sfxEl=sh;play('jackpot')}ovKind='wel';return}
  if(sh){if(ov._sfxEl!==sh){ov._sfxEl=sh;ovKind='chest';if(!sh.classList.contains('rip'))play('chestBuild');
      if(boomObs)boomObs.disconnect();boomObs=new MutationObserver(()=>{if(sh.classList.contains('tear')&&!sh._t){sh._t=1;play('chestBuild',+sh.dataset.dur||.9)}if(sh.classList.contains('boom')&&!sh._b){sh._b=1;const li=sh.querySelector('.loot li')||sh.querySelector('.fan');const r=li&&['L','R','U','C'].find(x=>li.classList.contains(x)||li.querySelector('.lc.r'+x))||'C';play('chestOpen',r)}});boomObs.observe(sh,{attributes:true,attributeFilter:['class']})}
    return}
  if(mm){const h=(mm.querySelector('h2')||{}).textContent||'';
    if(ovKind!=='mm'){ovKind='mm';ovFound=false;play('open')}
    if(/match found/i.test(h)){if(!ovFound){ovFound=true;play('matchFound')}}
    else if(performance.now()-lastBlip>700){lastBlip=performance.now();play('matchSearch')}
    return}
  if(box&&ov._sfxEl!==box){ov._sfxEl=box;const k=box.classList.contains('pw')?'pw':'box';if(ovKind!==k||k==='pw')play('open');ovKind=k}
}

/* ---------- wiring: toasts and the t-bits counter ---------- */
let toastHTML='';
function toastSnd(){
  const el=$('#toast');if(!el||!el.classList.contains('on'))return;const h=el.innerHTML;if(h===toastHTML)return;toastHTML=h;
  const tx=(el.textContent||'').trim();
  if(/^trophy:/i.test(tx))return play('trophy');
  if(/^rank up/i.test(tx))return play('rankUp');
  if(/^quest complete/i.test(tx))return play('quest');
  if(/^battle pass tier/i.test(tx))return play('levelup');
  if(/^unlocked|unlocked\b|membership active/i.test(tx))return play('unlock');
  const pu=tx.match(/^(zoom out|peek|freeze) used/i);if(pu)return play('powerup',{'zoom out':'zoom',peek:'peek',freeze:'freeze'}[pu[1].toLowerCase()]);
  if(/^\+[\d,]+ t-bits/i.test(tx))return; // coin sound already plays from the counter
  if(/^\+\d+ (zoom|peek|freeze)/i.test(tx))return play('powerup');
  play('notify');
}
let bitsV=null;const loadAt=performance.now();
function bitsSnd(){
  const el=document.getElementById('bitsN');if(!el)return;const v=parseInt((el.textContent||'').replace(/[^\d-]/g,''),10);if(isNaN(v))return;
  const prev=bitsV;bitsV=v;if(prev==null||v===prev||performance.now()-loadAt<2500)return;
  const d=v-prev;
  setTimeout(()=>{const wait=Math.max(0,busyUntil-performance.now()-250);setTimeout(()=>play(d>0?'coins':'buy',Math.abs(d)),d>0?wait:0)},30);
}

function wire(){
  mountUI();
  ['game','result'].forEach(id=>obs(document.getElementById(id),screens,{attributes:true,attributeFilter:['class']}));
  screens();
  obs($('#verdict'),verdict,{attributes:true,attributeFilter:['class'],childList:true});
  obs($('#qcat'),trivia,{childList:true,characterData:true,subtree:true});
  obs($('#hud'),hud,{childList:true});
  obs($('#side'),side,{childList:true});
  obs($('#ov'),overlay,{attributes:true,attributeFilter:['hidden'],childList:true,subtree:true});
  obs($('#toast'),toastSnd,{attributes:true,attributeFilter:['class'],childList:true});
  obs($('#bitsN'),bitsSnd,{childList:true,characterData:true,subtree:true});bitsSnd();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire);else wire();
})();
