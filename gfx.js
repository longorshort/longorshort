/* Graphics level for this device. GFX.mode: auto | high | low (saved on the device, never synced to the account).
   Auto starts from what the machine reports, then drops to low when a 3D scene really runs slowly.
   GFX.low is read by avatar3d.js, pack-show.js and queue-fx.js; <html class="lofx"> switches the CSS. */
(()=>{
'use strict';
const g=k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},s=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},n=navigator;
function guess(){
  const mem=n.deviceMemory||8,cpu=n.hardwareConcurrency||8;let gpu='';
  try{const c=document.createElement('canvas').getContext('webgl');if(!c)return 'low';const x=c.getExtension('WEBGL_debug_renderer_info');gpu=String(x&&c.getParameter(x.UNMASKED_RENDERER_WEBGL)||c.getParameter(c.RENDERER)||'');const l=c.getExtension('WEBGL_lose_context');l&&l.loseContext()}catch(e){return 'low'}
  if(/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu))return 'low';
  if(/Intel.*HD Graphics (?:[2-5]\d{3}|Family)|GMA|Mali-(?:4|T)|Adreno \(TM\) [2-4]\d\d\b|PowerVR (?:SGX|Rogue G)/i.test(gpu))return 'low';
  return mem<=2||cpu<=2||mem<=4&&cpu<=4?'low':'high';
}
let mode=g('gfxmode');if(mode!=='low'&&mode!=='high')mode='auto';
let auto=g('gfxauto');if(auto!=='low'&&auto!=='high'){auto=guess();s('gfxauto',auto)}
const G=window.GFX={get mode(){return mode},get low(){return (mode==='auto'?auto:mode)==='low'},
  set(m){const was=G.low;mode=m;if(m==='auto'){auto=guess();s('gfxauto',auto)}s('gfxmode',m);paint(was)},
  /* scenes call this every frame; three slow seconds in a row on Auto means this device needs the low setting */
  tick(id,now){if(mode!=='auto'||auto==='low')return;if(id!==w.id||now-w.last>1500){w={id,last:now,t0:now,t1:now,n:0,skip:12};return}w.last=now;if(w.skip&&now-w.t1<1500){w.skip--;w.t0=now;return}w.skip=0;w.n++;const d=now-w.t0;if(d<3000)return;const f=w.n/d*1000;w.t0=now;w.n=0;if(f<25){auto='low';s('gfxauto','low');paint(false);if(G.onauto)G.onauto()}}};
let w={id:'',last:0,t0:0,n:0,skip:0};
function paint(was){document.documentElement.classList.toggle('lofx',G.low);if(was!==G.low)dispatchEvent(new Event('gfx'))}
paint(G.low);
})();
