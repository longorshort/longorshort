/* Long or Short: dances. Full-body moves for the 3D avatars, sold in the shop and played in matches and on the avatar page.
   Each move is a list of key poses, one per beat, that avatar3d.js bends the body through.
   Players only ever send an id over the network. Ids are saved in inventories: don't rename or reuse one. */
window.LOS_DANCES=(()=>{
'use strict';
/* [id, name, price, rarity, description, picture (which point of the loop the shop picture shows, 0 to 1)] */
const SHOP=[
  ['d_candle','Candle Bop',5000,'C','Green one up, red one down, repeat until rich.',.02],
  ['d_ticker','Ticker Step',7000,'C','Side to side, scrolling like the tape.',.14],
  ['d_dip','Dip and Rip',10000,'U','Get low, then get very high.',.40],
  ['d_squeeze','Short Squeeze',14000,'U','Pressure builds. Then it pops.',.78],
  ['d_bounce','Dead Cat Bounce',16000,'U','Both fists up, both fists down. It keeps bouncing.',.19],
  ['d_bell','Closing Bell',18000,'U','Grab the rope and ring it like you mean it.',.02],
  ['d_bull','Bull Stomp',25000,'R','Horns up, hooves down, charge.',.13],
  ['d_algo','Algo Bot',30000,'R','Every move executed in four milliseconds.',.14],
  ['d_pump','Pump and Dump',35000,'R','Straight up, straight down, then one more pop.',.13],
  ['d_wave','Volatility Wave',38000,'R','One long ripple from fingertip to fingertip.',.30],
  ['d_liftoff','Liftoff',65000,'L','Three, two, one. Comes with its own jets.',.60],
  ['d_money','Money Spin',85000,'L','Spin, stop, and flick hundreds at the camera.',.66]
];
const BY=Object.fromEntries(SHOP.map(d=>[d[0],d]));

/* the moves, given the helpers of avatar3d.js: id -> [seconds, pose function, effect] */
function moves({V,sm,lerp,blend}){
  const {sin,cos,abs,PI,max,min,floor}=Math,TAU=PI*2;
  const BODY=['hx','hy','hz','lean','twist','roll','hp','hw','hr','shr','brow'],FOOT=['x','y','z','ry','rx','k'],SIDE=['hx','twist','roll','hw','hr'];
  /* a hand: x runs outward from the body on either side, so a pose mirrors by swapping hands */
  const H=(x,y,z,o={})=>({w:[x,y,z],pole:o.pole||[.6,-1,-.3],palm:o.palm||[-1,0,0],curl:o.curl??.25,th:o.th??.2,thumb:o.thumb||0,pt:o.pt||0,wb:o.wb||0,tk:o.tk||0});
  const fist=(x,y,z,o)=>H(x,y,z,Object.assign({curl:1.05,th:.9,tk:1},o)),REST=H(.25,.93,.06,{pole:[.35,-.1,-1],palm:[-1,0,-.25],curl:.32,th:.4});
  const K=(b={},R=REST,L=REST,fR={},fL={})=>({b,R,L,fR,fL});
  const mir=k=>K(Object.assign({},k.b,Object.fromEntries(SIDE.filter(s=>k.b[s]).map(s=>[s,-k.b[s]]))),k.L,k.R,k.fL,k.fR);
  const mix3=(a,b,t,s)=>V(s*lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t));
  const hand=(a,b,t,s)=>({w:mix3(a.w,b.w,t,s),pole:mix3(a.pole,b.pole,t,s),palm:mix3(a.palm,b.palm,t,s),curl:lerp(a.curl,b.curl,t),th:lerp(a.th,b.th,t),thumb:lerp(a.thumb,b.thumb,t),pt:lerp(a.pt,b.pt,t),wb:lerp(a.wb,b.wb,t),tk:lerp(a.tk,b.tk,t)});
  /* stand on pose i at beat i, and spend the last `go` of the beat moving to the next one */
  function put(p,keys,beat,e,go){const n=keys.length,q=((beat%n)+n)%n,i=floor(q),A=keys[i],B=keys[(i+1)%n],t=sm(1-go,1,q-i);
    for(const k of BODY)p[k]+=lerp(A.b[k]||0,B.b[k]||0,t)*e;
    blend(p.R,hand(A.R,B.R,t,1),e);blend(p.L,hand(A.L,B.L,t,-1),e);
    for(const [k,s] of[['fR',1],['fL',-1]]){const o=p[k]||(p[k]={});for(const c of FOOT)o[c]=lerp(A[k][c]||0,B[k][c]||0,t)*e*(c==='x'||c==='ry'?s:1);
      /* a foot that travels lifts off the floor on the way */
      const d=Math.hypot((A[k].x||0)-(B[k].x||0),(A[k].z||0)-(B[k].z||0));if(d>.03)o.y+=min(.09,d*.5)*sin(PI*t)*e}}
  /* the same, for poses that land between beats: at[i] is the beat pose i lands on, and the last one lands on the loop point */
  function timed(p,keys,at,beat,e){const n=at[at.length-1],q=((beat%n)+n)%n;let i=0;while(at[i+1]<=q)i++;put(p,keys,i+(q-at[i])/(at[i+1]-at[i]),e,1)}
  const bob=(p,b,e,d=.028)=>{p.hy-=d*(.5+.5*cos(b*TAU))*e},dance=(beats,bpm,f,fx)=>[beats*60/bpm,(p,k,e)=>f(p,k*beats,e),fx];
  const M={};

  /* two moves by the site's owner, copied from a video: fists bouncing beside the face */
  {const o={palm:[0,0,-1],pole:[.35,-1,.1]},up=K({hy:.0,hp:-.05,brow:.5},fist(.170,1.53,.23,o),fist(.170,1.53,.23,o),{k:.02},{k:.02}),dn=K({hy:-.045,lean:.03,hp:.03,brow:.2},fist(.175,1.39,.25,o),fist(.175,1.39,.25,o),{k:.10},{k:.10}),
    lo=K({hy:-.055,lean:.04,hp:.02,brow:.2},fist(.215,1.245,.26,Object.assign({},o,{palm:[-.7,0,-.7]})),fist(.215,1.245,.26,Object.assign({},o,{palm:[-.7,0,-.7]})),{k:.12},{k:.12});
  M.d_bounce=dance(8,120,(p,b,e)=>put(p,[lo,up,dn,up,dn,up,dn,up,dn,up,dn,up,dn,up,dn,up],b*2,e,1))}

  /* arms float up with loose wrists, slam down to the hips, pop back up and drop */
  {const two=(b,x,y,z,o,f={})=>K(b,H(x,y,z,o),H(x,y,z,o),f,f),down=two({},.25,.93,.06,{pole:[.35,-.1,-1],palm:[-1,0,-.25],curl:.25,th:.3}),
    wing=two({shr:.5,hp:.04},.37,1.12,.13,{pole:[1,.6,-.3],palm:[-.5,-.2,-.8],curl:.12,wb:.45}),hang=two({hy:.015,shr:.8,hp:-.04},.43,1.42,.17,{pole:[1,.1,-.3],palm:[0,-1,0],curl:.10,wb:1.25},{rx:.15,y:.015}),
    top=two({hy:.035,lean:-.05,hp:-.10,shr:.5,brow:.8},.37,1.80,.05,{pole:[1,-.35,-.1],palm:[0,-.2,1],curl:.10,wb:.15},{rx:.35,y:.035}),fall=two({hy:.0,hp:-.02,brow:.4},.35,1.60,.13,{pole:[.7,-1,-.2],palm:[0,0,1],curl:.10}),
    slam=two({hy:-.10,lean:.12,hp:.05},.24,.95,.14,{pole:[.5,-.1,-1],palm:[-1,0,.1],curl:.15},{x:.03,k:.25}),pop=two({hy:-.01,lean:-.04,hp:-.08,brow:1},.43,1.60,.16,{pole:[.6,-1,-.3],palm:[-.55,.1,1],curl:.12},{x:.02}),
    pop2=two({hy:-.005,lean:-.04,hp:-.08,brow:1},.39,1.70,.13,{pole:[.7,-1,-.3],palm:[-.55,.1,1],curl:.12},{x:.02});
  const one=q=>[down,wing,hang,top,top,fall,slam,q,q,down],at=[0,.42,.68,.98,1.18,1.45,1.78,2.42,2.85,3.45];
  M.d_pump=dance(8,125,(p,b,e)=>timed(p,[...one(pop),...one(pop2)],[...at,...at.map(x=>x+4),8],b,e))}

  {const a=K({hx:.075,roll:.10,twist:.16,hr:-.10,brow:.5},fist(.27,1.68,.14),fist(.24,1.17,.24),{},{rx:.5,y:.05,k:.14}),up=K({hy:-.01,hp:-.12,brow:1},fist(.26,1.76,.12),fist(.26,1.76,.12)),dn=K({hy:-.10,lean:.12,hp:.05},fist(.22,1.16,.28),fist(.22,1.16,.28),{k:.2},{k:.2});
  M.d_candle=dance(8,124,(p,b,e)=>{put(p,[a,mir(a),a,mir(a),a,mir(a),dn,up],b,e,.55);bob(p,b,e)})}

  {const s=K({hx:.19,roll:-.08,twist:.12,hw:.25,hy:-.07},fist(.10,1.28,.30),fist(.10,1.28,.30),{x:.27,ry:.3,k:.1},{x:-.02,rx:.2,y:.01}),c=K({hx:.21,hy:-.01,roll:.04,hr:.06},fist(.10,1.34,.30),fist(.10,1.34,.30),{x:.25},{x:-.22,rx:.3,y:.03}),
    o={palm:[0,0,1],pole:[.6,-1,-.2],curl:1.05,th:.6,pt:1},pt=K({hy:-.05,hx:.06,roll:.10,twist:-.10,hw:-.35,hr:.08,brow:.8},H(.10,1.30,.28,{curl:1.05,th:.9}),H(.49,1.58,.10,o),{x:.10,k:.12,ry:.2},{x:.05,rx:.5,y:.05,k:.1});
  M.d_ticker=dance(8,118,(p,b,e)=>{put(p,[s,c,s,pt,mir(s),mir(c),mir(s),mir(pt)],b,e,.6);bob(p,b,e,.02);const q=b%4,on=q<3?1-sm(2.4,2.9,q):sm(3.5,4,q);
    /* the hands roll round each other */
    const w=b*PI*2;p.R.w.add(V(0,.085*sin(w),.075*cos(w)).multiplyScalar(e*on));p.L.w.add(V(0,-.085*sin(w),-.075*cos(w)).multiplyScalar(e*on))})}

  {const lo=K({hy:-.20,lean:.42,hp:-.25,hz:-.08},H(.20,1.02,.34,{palm:[0,1,.2]}),H(.20,1.02,.34,{palm:[0,1,.2]}),{x:.10,ry:.35,k:.35},{x:.10,ry:.35,k:.35}),
    lo2=K({hy:-.33,lean:.52,hp:-.32,hz:-.12,hx:.03},H(.14,.98,.34,{palm:[0,1,.2]}),H(.14,.98,.34,{palm:[0,1,.2]}),{x:.10,ry:.35,k:.45},{x:.10,ry:.35,k:.45}),
    rip=K({hy:.02,hx:.07,roll:-.12,twist:.18,lean:-.08,hp:-.22,brow:1},H(.40,1.80,.10,{palm:[0,0,1],pole:[1,-.4,-.3],curl:.05}),fist(.24,1.12,.05,{pole:[1,-.2,-.8]}),{x:.10,ry:.35},{x:.10,rx:.5,y:.05,k:.1}),
    pump=K({hy:-.05,hx:.07,roll:-.05,twist:.12,hp:-.1,brow:1},H(.36,1.62,.16,{palm:[0,0,1],pole:[1,-.4,-.3],curl:.05}),fist(.24,1.12,.05,{pole:[1,-.2,-.8]}),{x:.10,ry:.35,k:.1},{x:.10,rx:.3,y:.03,k:.15});
  M.d_dip=dance(8,116,(p,b,e)=>put(p,[lo,lo2,rip,pump,mir(lo),mir(lo2),mir(rip),mir(pump)],b,e,.6))}

  {const wide=K({hy:-.04,lean:-.05,hp:-.06,brow:.6},H(.46,1.42,.14,{palm:[-.3,0,1],curl:.1}),H(.46,1.42,.14,{palm:[-.3,0,1],curl:.1}),{x:.08,ry:.2},{x:.08,ry:.2}),
    q=(d,y)=>K({hy:-d,lean:.10+d,shr:.9+d*3,hp:.10,brow:-.6,roll:y},fist(.09,1.34-d*.4,.24,{pole:[1,-.5,-.1]}),fist(.09,1.25-d*.4,.24,{pole:[1,-.5,-.1]}),{x:.06,k:-.10},{x:.06,k:-.10}),
    pop=K({hy:.06,lean:-.14,hp:-.20,brow:1},H(.38,1.76,.10,{palm:[0,0,1],pole:[1,-.4,-.3],curl:.0,th:0}),H(.38,1.76,.10,{palm:[0,0,1],pole:[1,-.4,-.3],curl:0,th:0}),{x:.17,y:.07,rx:.5},{x:.17,y:.07,rx:.5}),
    land=K({hy:-.13,lean:.08},H(.44,1.30,.18,{palm:[0,-1,.2],curl:.1}),H(.44,1.30,.18,{palm:[0,-1,.2],curl:.1}),{x:.15,ry:.3,k:.3},{x:.15,ry:.3,k:.3});
  M.d_squeeze=dance(8,120,(p,b,e)=>{put(p,[wide,q(.06,.05),q(.10,-.05),q(.14,.05),q(.18,-.05),q(.21,0),pop,land],b,e,.5);if(b%8>1&&b%8<5.5){const w=(b%8-1)/4.5;p.hx+=.008*w*sin(b*52)*e}})}

  {const g=o=>Object.assign({palm:[-1,0,.2]},o),top=K({hx:-.06,roll:-.13,twist:.20,hp:-.24,hy:.01,hw:.15,brow:.8},fist(.20,1.80,.16,g({pole:[1,-.4,0]})),fist(-.07,1.86,.13,g({pole:[1,-.2,.5]})),{},{rx:.4,y:.04}),
    pull=K({hx:.09,hy:-.13,roll:.13,twist:-.32,lean:.22,hp:.0,hw:-.1},fist(-.02,1.14,.32,g({pole:[1,-.5,0]})),fist(.13,1.00,.30,g({pole:[1,-.5,-.2]})),{x:.05,k:.2,ry:.2},{x:.05,k:.2,ry:.2});
  M.d_bell=dance(8,112,(p,b,e)=>{put(p,[top,pull,top,pull,mir(top),mir(pull),mir(top),mir(pull)],b,e,.75)})}

  {const h=y=>H(.27,1.72+y,.05,{palm:[-.2,0,1],pole:[.7,-1,.05],curl:1.05,th:.9,pt:1}),st=K({hx:-.07,hy:-.05,lean:.24,roll:.06,hp:-.02,hr:.10,brow:-1},h(0),h(0),{y:.24,z:.10,k:.12,rx:.25,x:.05},{x:.08,ry:.25,k:.15}),
    pw=K({hy:-.10,lean:.40,hp:-.18,twist:.12,brow:-1},h(.02),h(.02),{x:.06,ry:.2,k:.2},{x:.02,z:-.26,rx:.75,y:.09}),pw0=K({hy:-.08,lean:.36,hp:-.16,twist:.08,brow:-1},h(.02),h(.02),{x:.06,ry:.2,k:.2},{x:.02,z:.08,y:.04}),
    ch=K({hy:-.20,hz:.10,lean:.62,hp:-.34,brow:-1},h(.03),h(.03),{x:.12,ry:.3,k:.3},{x:.12,ry:.3,k:.3}),up=K({hy:.0,lean:-.12,hp:-.26,brow:1},h(.06),h(.06),{x:.12,ry:.3},{x:.12,ry:.3});
  M.d_bull=dance(8,122,(p,b,e)=>{put(p,[mir(st),st,mir(st),st,pw0,pw,ch,up],b,e,.55);p.hr+=.10*sin(b*PI)*e*(b%8>6?0:1)})}

  {const P=(b,R,L,fR,fL)=>K(b,H(...R),H(...L),fR,fL),up={palm:[-1,0,0],pole:[1,0,0],curl:0,th:0},fw={palm:[0,-1,0],pole:[1,0,0],curl:0,th:0},dn={palm:[-1,0,0],pole:[1,.2,0],curl:0,th:0};
    const a=P({twist:.25,hw:.35},[.42,1.63,.0,up],[.42,1.15,.0,dn]),b1=P({twist:-.25,hw:-.35},[.42,1.15,.0,dn],[.42,1.63,.0,up]),c=P({lean:.35,hp:-.3,hy:-.04},[.20,1.38,.44,fw],[.20,1.38,.44,fw]),
      d=P({lean:0,roll:.16,hr:.25,hx:-.03},[.20,1.38,.44,fw],[.42,1.63,.0,up],{},{x:.04}),f=P({roll:-.16,hr:-.25,hx:.03},[.42,1.63,0,up],[.20,1.38,.44,fw]),g=P({hy:-.14,hw:0},[.42,1.15,.0,dn],[.42,1.15,.0,dn],{x:.08,k:.3},{x:.08,k:.3}),h=P({hy:0,hw:.5},[.42,1.63,0,up],[.42,1.63,0,up]),i=P({hy:0,hw:-.5},[.42,1.63,0,up],[.42,1.63,0,up]);
  M.d_algo=dance(8,116,(p,b,e)=>{put(p,[a,b1,c,d,f,g,h,i],b,e,.16);
    /* motors: each stop overshoots a hair and settles */
    const q=b%1;p.lean+=.022*Math.exp(-q*9)*sin(q*46)*e;p.hw+=.03*Math.exp(-q*9)*sin(q*46)*e;p.sz=0})}

  M.d_wave=dance(8,108,(p,b,e)=>{
    /* two beats out from one hand to the other, two beats back */
    const w=b/4*TAU,at=l=>sin(w-l),amp=.17,arm=(s,l0,l1)=>{const y=at(l0),el=at(l1);return {w:V(s*(.485-.045*abs(y)),1.40+amp*y,.10+.03*el),pole:V(s*.05,el*1.4+.05,-.55-.4*(1-abs(el))),palm:V(s*.25*at(l0+.6),-1,.15),curl:max(0,.20-.35*at(l0+.9)),th:.1,thumb:0}};
    blend(p.R,arm(1,0,.75),e);blend(p.L,arm(-1,3.9,3.15),e);const c=at(1.95);
    p.roll+=.10*cos(w-1.95)*e;p.shr+=.55*c*e;p.hx-=.075*cos(w-1.95)*e;p.lean-=.09*c*e;p.hp+=.10*at(2.4)*e;p.hr-=.14*cos(w-2.1)*e;p.hw+=.22*cos(w-.4)*e;p.hy-=(.055-.03*c)*e;p.brow+=.4*e;
    p.fR={x:.08*e,ry:.25*e,k:.12*e};p.fL={x:-.08*e,ry:-.25*e,k:.12*e};p.fR.rx=.30*max(0,cos(w-1.95))*e;p.fR.y=.03*max(0,cos(w-1.95))*e;p.fL.rx=.30*max(0,-cos(w-1.95))*e;p.fL.y=.03*max(0,-cos(w-1.95))*e});

  {const jet=(d,o={})=>K({hy:-d,lean:.10+d*.9,hp:-.1-d*.6,hz:-d*.3,brow:-.4},fist(.33,.98,-.10,{pole:[.6,.2,-1]}),fist(.33,.98,-.10,{pole:[.6,.2,-1]}),{x:.05,k:.12+d*.6,ry:.15},{x:.05,k:.12+d*.6,ry:.15}),
    fly=K({hy:.21,lean:-.04,hp:-.30,twist:-.12,brow:1},fist(.13,1.88,.08,{pole:[1,-.2,0],palm:[0,0,1]}),fist(.27,1.00,-.04,{pole:[.8,0,-1]}),{y:.21,rx:.95,x:-.06},{y:.30,rx:1.0,x:-.04,z:-.12,k:.05}),
    land=K({hy:-.36,lean:.50,hp:-.30,hz:-.10,hx:.03,brow:-.3},fist(.18,.90,.36,{pole:[1,-.2,-.3]}),H(.44,1.40,-.16,{palm:[0,-1,0],pole:[.4,.6,-1],curl:.1}),{x:.14,ry:.35,k:.35,z:.06},{x:.10,z:-.14,rx:.55,y:.06,k:.3}),
    pose=K({hy:0,twist:.2,roll:-.05,hp:-.12,hw:.1,brow:.8},fist(.27,1.80,.12,{palm:[0,0,1],pole:[1,-.6,0]}),fist(.235,1.03,.03,{pole:[1,0,-.6]}),{x:.08,ry:.3},{x:.06,ry:.2});
  M.d_liftoff=dance(8,112,(p,b,e)=>{const c=[jet(.08),jet(.17),jet(.27),jet(.34),fly,fly,land,pose];put(p,c,b,e,.5);
    const q=b%8;if(q<3.5){const s=.004+.010*q/3.5;p.hx+=s*sin(b*61)*e;p.R.w.y+=s*sin(b*47)*e;p.L.w.y+=s*cos(b*53)*e}
    if(q>4&&q<5.5){p.hy+=.03*sin((q-4)*9)*e;p.fR.y+=.03*sin((q-4)*9)*e;p.fL.y+=.03*sin((q-4)*9)*e}},'jets')}

  {const tuck=K({hy:.0,hp:-.05},fist(.05,1.34,.26,{pole:[1,-.4,0]}),fist(.05,1.26,.24,{pole:[1,-.4,0]}),{x:-.06,rx:.5,y:.05},{x:-.03,rx:.7,y:.09,k:.05}),wind=K({hy:-.10,twist:-.45,lean:.06,hw:.35},H(-.10,1.28,.32),H(.42,1.28,-.06),{x:.06,k:.15,ry:.2},{x:.06,k:.15,ry:.2}),
    set=K({hy:-.06,hx:.05,roll:.05,twist:.10,hp:.02,brow:.7},H(.06,1.33,.30,{palm:[0,-1,.1],curl:.12}),H(.02,1.23,.31,{palm:[0,1,.1],curl:.12}),{x:.12,ry:.35,k:.15},{x:.04,ry:.1}),
    flick=K({hy:-.03,hx:-.05,roll:-.05,twist:.16,hp:-.10,hr:-.08,brow:1},H(.33,1.42,.42,{palm:[0,-1,.5],curl:0,th:0}),H(.02,1.24,.31,{palm:[0,1,.1],curl:.12}),{x:.12,ry:.35},{x:.04,ry:.1,k:.12});
  M.d_money=dance(8,116,(p,b,e)=>{const h=b%8,q=h<3?h:3+(h-3);
    put(p,[wind,tuck,tuck,set],min(q,3),h<3?e:0,.6);
    if(h>=3){const f=(h-3)*2,i=floor(f);h>7?put(p,[set,wind],h-7,e,.8):put(p,[set,flick],f,e,.6)}
    const s=sm(.7,2.9,h);p.turn=(s>=1?0:s*TAU)*(e>.98||s<=0?1:e)},'bills')}
  return M;
}
return {shop:SHOP,is:id=>Object.prototype.hasOwnProperty.call(BY,id),name:id=>BY[id]?BY[id][1]:'',at:id=>BY[id]?BY[id][5]:0,moves};
})();
