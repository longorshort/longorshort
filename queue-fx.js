/* Full-screen matchmaking. One canvas runs for the whole wait: you hang in a tunnel of candles that speeds up the longer the
   search takes. The words and seats are patched in place, so nothing restarts between updates.
   LOS_Q.open({title,me,cap,seats,sub,btns}) -> view; view.set({...}); view.found(html,cb); view.close() */
(()=>{
'use strict';
const TAU=Math.PI*2,rm={get matches(){return LOS_SET.calm}};let cur=null;
function open(o){
  if(cur)cur.kill();const ov=document.getElementById('ov');ov.hidden=false;
  ov.innerHTML='<div class="qfx" role="dialog" aria-label="Finding a match"><canvas aria-hidden="true"></canvas><div class="qv"></div><div class="qtop"><span class="qm"></span><span class="qt num" role="timer">0:00</span></div><div class="qseats"></div><div class="qlow"><h2 aria-live="polite"></h2><p></p><div class="btns"></div></div><i class="qslash"></i></div>';
  const el=ov.firstElementChild,$=s=>el.querySelector(s),cv=$('canvas'),g=cv.getContext('2d'),box=$('.qseats'),t0=performance.now();let S={cap:2,seats:[],btns:[]},on=true,hit=0,seen={},bk='',W=0,H=0,D=1;
  const put=(q,v)=>{const n=$(q);if(v!=null&&n.innerHTML!==v&&n._v!==v){n.innerHTML=v;n._v=v}};
  /* seats: [{id,html}] ; empty ones stay as rings */
  function seats(){const n=S.cap;if(n>8){el.classList.add('crowd');if(!box._c){box._c=1;box.innerHTML='<div class="qs me on"></div><div class="qcount"><b class="num"></b><span></span></div>'}const m=box.firstElementChild,s=S.seats[0];if(s&&m._h!==s.html){m.innerHTML=s.html;m._h=s.html}box.querySelector('.qcount b').textContent=S.count||1;box.querySelector('.qcount span').textContent=`of ${n} traders in`;return}
    el.classList.toggle('duo',n===2);while(box.children.length<n){const d=document.createElement('div');d.className='qs';d.innerHTML='<span class="qr"><i></i></span><b>'+(n===2?'Searching':'Open')+'</b>';box.append(d)}
    for(let i=0;i<n;i++){const d=box.children[i],s=S.seats[i],k=s?s.id+'|'+s.html:'';if(d._k===k)continue;d._k=k;d.classList.toggle('on',!!s);d.classList.toggle('me',i===0);if(s){d.innerHTML=s.html;if(n===2&&s.look&&window.LOS_FIT)LOS_FIT.vs(d,s.look,i);if(i&&!seen[s.id]){seen[s.id]=1;d.classList.remove('in');void d.offsetWidth;d.classList.add('in');kick=1;if(window.SFX&&SFX.play)try{SFX.play('tick')}catch(e){}}}else d.innerHTML='<span class="qr"><i></i></span><b>'+(n===2?'Searching':'Open')+'</b>'}}
  let kick=0;
  function set(p){Object.assign(S,p);put('.qm',S.title);put('h2',S.head);put('.qlow p',S.sub);const k=S.btns.map(b=>b.label+(b.primary?1:0)).join('|');if(k!==bk){bk=k;$('.btns').innerHTML=S.btns.map((b,i)=>`<button class="${b.primary?'primary':'ghost'}" data-q="${i}"${b.id?` id="${b.id}"`:''}>${b.label}</button>`).join('')}seats()}
  $('.btns').onclick=e=>{const b=e.target.closest('[data-q]');if(b)S.btns[+b.dataset.q].fn()};
  const size=()=>{D=window.GFX&&GFX.low?.7:Math.min(1.5,devicePixelRatio||1);W=el.clientWidth;H=el.clientHeight;cv.width=W*D;cv.height=H*D};const ro=new ResizeObserver(size);ro.observe(el);size();
  /* the tunnel */
  const R=[];let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;const N=window.GFX&&GFX.low?110:W<700?170:300;for(let i=0;i<N;i++)R.push({a:rnd()*TAU,z:rnd()*40,r:3.2+rnd()*3.4,l:.8+rnd()*2.6,w:.05+rnd()*.10,u:rnd()<.5});
  const walk=[];for(let i=0;i<90;i++)walk.push(0);let wv=0,last=performance.now(),sp=6,cam=0,nx=0;
  function frame(now){
    if(!on)return;if(!cv.isConnected||ov.hidden){kill();return}requestAnimationFrame(frame);if(document.hidden)return;if(window.GFX){if(GFX.low){if(now-last<30)return}else GFX.tick('queue',now)}const dt=Math.min(.05,(now-last)/1000),t=(now-t0)/1000;last=now;
    const s=Math.floor(t),tt=(s/60|0)+':'+String(s%60).padStart(2,'0');if($('.qt').textContent!==tt)$('.qt').textContent=tt;
    const tgt=hit?46:6+Math.min(12,t*.55);sp+=(tgt-sp)*Math.min(1,dt*(hit?7:1));cam+=dt*(.05+sp*.004);kick*=Math.pow(.02,dt);const q=rm.matches?0:1,cx=W/2+Math.sin(t*.4)*W*.012*q,cy=H*(S.cap>8?.44:.43)+Math.cos(t*.33)*H*.012*q,F=Math.max(W,H)*.52;
    g.setTransform(D,0,0,D,0,0);g.globalCompositeOperation='source-over';g.fillStyle='#050608';g.fillRect(0,0,W,H);
    const gl=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*.6);gl.addColorStop(0,`rgba(139,133,255,${.13+.10*kick+(hit?.18:0)})`);gl.addColorStop(.35,'rgba(60,48,130,.07)');gl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gl;g.fillRect(0,0,W,H);
    g.globalCompositeOperation='lighter';
    for(const c of R){c.z-=dt*sp*q;if(c.z<.35){c.z+=40;c.a=rnd()*TAU;c.u=rnd()<.5}
      const z1=c.z,z2=c.z+c.l*(1+sp*.05),a=c.a+cam*.35+z1*.012,x=Math.cos(a)*c.r,y=Math.sin(a)*c.r*.72,k1=F/(z1+.6),k2=F/(z2+.6),x1=cx+x*k1*.28,y1=cy+y*k1*.28,x2=cx+x*k2*.28,y2=cy+y*k2*.28;if((x1<-90||x1>W+90||y1<-90||y1>H+90)&&(x2<0||x2>W||y2<0||y2>H))continue;
      const f=Math.min(1,(40-z1)/16)*Math.min(1,z1/1.6),w=Math.max(.6,c.w*k1*.42),col=c.u?'53,211,153':'243,107,118';
      /* wick, then body */
      const ex=x1-x2,ey=y1-y2;g.lineCap='butt';g.strokeStyle=`rgba(${col},${.32*f})`;g.lineWidth=Math.max(.5,w*.14);g.beginPath();g.moveTo(x2-ex*.35,y2-ey*.35);g.lineTo(x1+ex*.3,y1+ey*.3);g.stroke();
      g.strokeStyle=`rgba(${col},${(.20+.55*(1-z1/40))*f})`;g.lineWidth=w;g.beginPath();g.moveTo(x2,y2);g.lineTo(x1,y1);g.stroke()}
    /* the price line that runs between the two seats, looking for the other side */
    nx+=dt*(30+sp*2.2)*q;while(nx>1){nx--;wv+=(Math.random()-.5)*.55-walk[walk.length-1]*.16;wv*=.86;walk.push(walk[walk.length-1]+wv);walk.shift()}
    if(S.cap===2){const L=Math.min(W*.36,430),n=walk.length,am=Math.min(46,H*.055)*(hit?2.2:1);const y=i=>{const k=i/(n-1),e=Math.sin(Math.PI*k);return cy+walk[i]*am*e},x=i=>cx-L*.52+L*1.04*(i/(n-1)),sc=(t*.55%1.25);
      for(const [lw,al] of[[9,.08],[1.6,.85]]){g.lineWidth=lw;g.lineJoin='round';const G=g.createLinearGradient(x(0),0,x(n-1),0);G.addColorStop(0,`rgba(203,255,77,${al})`);G.addColorStop(hit?1:Math.min(.99,Math.max(.01,sc-.22)),`rgba(203,255,77,${hit?al:al*.18})`);if(!hit&&sc<1){G.addColorStop(Math.min(.995,Math.max(.012,sc)),`rgba(255,255,255,${al})`)}G.addColorStop(1,`rgba(139,133,255,${hit?al:al*.25})`);g.strokeStyle=G;g.beginPath();for(let i=0;i<n;i++)g[i?'lineTo':'moveTo'](x(i),y(i));g.stroke()}}
    /* a ring of ticks counts the lobby in */
    if(S.cap>2){const n=S.cap,c=S.cap>8?(S.count||1):S.seats.length,r0=Math.min(W*.40,H*.27,270),big=n<=8;if(!big){for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*TAU,lit=i<c,h=lit?(i%3?12:20):7,co=lit?(i%2?'53,211,153':'243,107,118'):'150,160,180';g.strokeStyle=`rgba(${co},${lit?.95:.28})`;g.lineWidth=lit?4:2;g.beginPath();g.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);g.lineTo(cx+Math.cos(a)*(r0+h),cy+Math.sin(a)*(r0+h));g.stroke()}}}
    if(hit){const k=Math.min(1,(now-hit)/520);g.fillStyle=`rgba(255,255,255,${.55*(1-k)**3})`;g.fillRect(0,0,W,H)}
  }
  requestAnimationFrame(frame);
  function kill(){on=false;ro.disconnect();if(cur===V)cur=null}
  const V=cur={set,el,kill,close(){kill();if(ov.firstElementChild===el){ov.hidden=true;ov.innerHTML=''}},
    /* the slam: flash, slash, then hand over */
    found(p,cb,ms=1500){if(hit)return;hit=performance.now();set(Object.assign({btns:[]},p));el.classList.add('hit');if(window.SFX&&SFX.play)try{SFX.play('start')}catch(e){}setTimeout(()=>{if(cb)cb()},rm.matches?700:ms)}};
  set(o);return V}
window.LOS_Q={open,isOn:()=>!!cur};
})();
