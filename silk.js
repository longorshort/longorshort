/* Flowing iridescent silk behind the Daily and Weekly Cup heroes ({gold:1} tints it gold). One canvas is reused; it stops when its page is hidden,
   and draws a single still frame on Low graphics or with reduced motion. LOS_SILK.into(host) */
(()=>{
'use strict';
let cv=null,g=null,U={},host=null,on=false,last=0,dead=false;const rm=matchMedia('(prefers-reduced-motion:reduce)'),t0=performance.now();
const FS=`precision highp float;uniform vec2 r;uniform float t;uniform vec2 m;uniform float gd;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float H(vec2 p){float a=t*.10;vec2 q=vec2(n(p*.9+vec2(a,-a*.6)),n(p*.9+vec2(5.2-a*.7,1.3+a)));vec2 s=p+1.7*q;return n(s*1.15+vec2(a*.5,a*.3))*.65+.30*sin(s.x*2.3+s.y*3.1+q.x*5.+a*3.)*.5+.12*n(s*3.);}
vec3 film(float x){return vec3(.62,.60,.70)+vec3(.38,.40,.30)*cos(6.2832*(x+vec3(.02,.40,.70)));}
void main(){vec2 u=gl_FragCoord.xy/r,p=(gl_FragCoord.xy-.5*r)/r.y*1.55;p+=m*.06;float e=.012,z=H(p),dx=(H(p+vec2(e,0.))-z)/e,dy=(H(p+vec2(0.,e))-z)/e;vec3 N=normalize(vec3(-dx*.85,-dy*.85,1.));
vec3 L=normalize(vec3(-.45+m.x*.3,.65+m.y*.3,.6)),V=vec3(0.,0.,1.);float d=max(0.,dot(N,L)),f=1.-N.z,s=pow(max(0.,dot(reflect(-L,N),V)),26.),s2=pow(max(0.,dot(reflect(-normalize(vec3(.8,-.2,.45)),N),V)),9.);
vec3 c=film(f*1.55+z*.85+t*.012);float lu=dot(c,vec3(.33));c=mix(c,vec3(lu),.12);c=mix(c,vec3(1.,.66,.20)*(.35+.95*lu*lu)+c*vec3(.34,.16,.30),gd);vec3 o=c*(.10+.62*pow(d,1.6)+.55*smoothstep(.15,.8,f))+s*vec3(1.,.97,.92)*.75+s2*film(z*1.3+.35)*.45;
float k=smoothstep(.22,.80,u.x+.10*(1.-u.y));o=mix(vec3(.030,.040,.052)+o*.10,o,k);o*=mix(.72,1.,smoothstep(0.,.35,u.y));gl_FragColor=vec4(pow(o,vec3(.92)),1.);}`;
let gold=0,mx=0,my=0,sx=0,sy=0;addEventListener('pointermove',e=>{mx=e.clientX/innerWidth*2-1;my=1-e.clientY/innerHeight*2},{passive:true});
function boot(){
  cv=document.createElement('canvas');cv.className='silk';cv.setAttribute('aria-hidden','true');g=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power',preserveDrawingBuffer:true});if(!g){dead=true;return}
  const mk=(k,s)=>{const o=g.createShader(k);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)){console.error(g.getShaderInfoLog(o));dead=true}return o},p=g.createProgram();
  g.attachShader(p,mk(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(p,mk(g.FRAGMENT_SHADER,FS));g.linkProgram(p);if(dead)return;g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.bindAttribLocation(p,0,'a');g.vertexAttribPointer(g.getAttribLocation(p,'a'),2,g.FLOAT,false,0,0);for(const k of['r','t','m','gd'])U[k]=g.getUniformLocation(p,k);
}
const still=()=>rm.matches||window.GFX&&GFX.low;
function draw(now){const w=host.clientWidth,h=host.clientHeight,k=Math.min(.6,900/w);if(!w)return;const W=Math.round(w*k),Hh=Math.round(h*k);if(cv.width!==W||cv.height!==Hh){cv.width=W;cv.height=Hh;g.viewport(0,0,W,Hh)}sx+=(mx-sx)*.05;sy+=(my-sy)*.05;g.uniform2f(U.r,W,Hh);g.uniform1f(U.t,(now-t0)/1000+40);g.uniform2f(U.m,sx,sy);g.uniform1f(U.gd,gold);g.drawArrays(g.TRIANGLES,0,3)}
function loop(now){if(!cv.isConnected||!cv.offsetParent){on=false;return}if(still()){draw(now);on=false;return}requestAnimationFrame(loop);if(document.hidden||now-last<30)return;if(window.GFX)GFX.tick('silk',now);last=now;draw(now)}
window.LOS_SILK={into(el,o){if(dead)return;gold=o&&o.gold||0;if(!cv)boot();if(dead)return;host=el;el.prepend(cv);if(!on){on=true;requestAnimationFrame(loop)}}};
addEventListener('gfx',()=>{if(cv&&cv.isConnected&&!on){on=true;requestAnimationFrame(loop)}});addEventListener('resize',()=>{if(cv&&cv.isConnected&&!on&&host)draw(performance.now())});
})();
