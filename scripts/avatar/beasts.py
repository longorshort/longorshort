"""Sculpts the monkey, elephant and alligator heads as smooth solids and writes them for avatar3d.js.
Units are metres in the avatar's space: eyes near y=1.70, face looks along +z."""
import numpy as np,json,struct,sys,os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','av','')
Y0=1.70
def ell(P,c,r,rot=None):
    q=P-np.array(c)
    if rot is not None:q=q@rot
    r=np.array(r);k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1);return k0*(k0-1)/np.maximum(k1,1e-9)
def cone(P,a,b,ra,rb,sx=1):
    a=np.array(a,float);b=np.array(b,float);q=P-a;d=b-a;t=np.clip((q@d)/(d@d),0,1);w=q-t[...,None]*d;w=w/np.array([sx,1,1]);return np.linalg.norm(w,axis=-1)-(ra+(rb-ra)*t)
def su(a,b,k):h=np.maximum(k-abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def sd(a,b,k):return -su(-a,b,k)
def rotm(y=0,x=0,z=0):
    cy,sy,cx,sx,cz,sz=np.cos(y),np.sin(y),np.cos(x),np.sin(x),np.cos(z),np.sin(z)
    return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
def mir(P):Q=P.copy();Q[...,0]=abs(Q[...,0]);return Q
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def neck(P,d,r=.064,r2=.072,top=-.06,k=.05):return su(d,cone(P,(0,-.27,-.004),(0,top,.03),r,r2),k)
# ---------- monkey ----------
def monkey(P):
    M=mir(P);d=ell(M,(0,.040,.040),(.078,.078,.090))
    d=su(d,ell(M,(.040,-.030,.085),(.040,.045,.050)),.035)
    d=su(d,cone(M,(0,.024,.128),(.048,.018,.108),.0135,.013),.020)
    d=su(d,ell(M,(0,-.068,.130),(.056,.043,.052)),.030)
    d=su(d,ell(M,(0,-.102,.105),(.046,.030,.055)),.022)
    d=su(d,cone(M,(0,.010,.132),(0,-.030,.164),.010,.012),.018)
    d=su(d,ell(M,(.0095,-.036,.171),(.0105,.0085,.011)),.010)
    d=sd(d,ell(M,(.031,.0,.146),(.0215,.0155,.020)),.012)
    d=sd(d,ell(M,(.0085,-.042,.183),(.0050,.0042,.0085)),.004)
    # ears
    R=rotm(y=.55);d=su(d,ell(M,(.100,.008,.030),(.031,.038,.011),R),.012);d=sd(d,ell(M,(.106,.009,.046),(.021,.027,.011),R),.007)
    d=neck(P,d)
    x=P[...,0];ym=-.082+4.2*np.minimum(abs(x),.05)**2;m=np.maximum(np.maximum(abs(P[...,1]-ym)-.0024,abs(x)-.047),.118-P[...,2]);return sd(d,m,.007)
def monkey_c(p,n):
    x,y,z=abs(p[:,0]),p[:,1],p[:,2]
    face=np.minimum(np.sqrt(((x-.030)/.034)**2+((y-.004)/.030)**2),np.sqrt((x/.060)**2+((y+.066)/.056)**2));face=np.where(z>.075,face,9);f=1-ss(.90,1.08,face)
    ear=(1-ss(.0,.012,.082-x))*ss(-.045,-.03,y);skin=np.maximum(f,ear)
    lip=np.exp(-((y-(-.082+4.2*np.minimum(x,.05)**2))/.010)**2)*(x<.05)*(z>.12)
    dark=np.exp(-((y-(-.082+4.2*np.minimum(x,.05)**2))/.0030)**2)*(x<.049)*(z>.115)
    dark=np.maximum(dark,(np.hypot(x-.0085,(y+.042))<.0055)*(z>.165)*.9);eye=np.exp(-(np.hypot((x-.031)/1.25,y)/.017)**2)*(z>.09)
    fur=(1-skin)*ss(-.20,-.13,y)*np.where(y<-.05,1,1.)
    return np.stack([skin,np.clip(dark+.35*eye,0,1),lip,fur],1)
# ---------- elephant ----------
TR=[((0,.005,.125),.056),((0,-.055,.178),.044),((0,-.125,.200),.0345),((0,-.200,.200),.0275),((0,-.265,.204),.0225),((0,-.315,.228),.0195),((0,-.335,.262),.018)]
def earf(M):
    x,y,z=M[...,0],M[...,1],M[...,2];u=x-.085;v=y-.005
    a=np.sqrt(((u-.055)/.098)**2+((v-.022)/.098)**2);b=np.sqrt(((u-.045)/.070)**2+((v+.075)/.105)**2);e=su((a-1)*.09,(b-1)*.072,.05)
    zc=-.005-.32*u-1.0*np.maximum(u,0)**2*.6+.010*np.sin(v*42+u*18)*ss(.02,.13,u)+.022*ss(.09,.16,u);f=abs(z-zc)-.0050
    return np.maximum(np.maximum(e,f*.85),-u-.02)
def elephant(P):
    M=mir(P);d=ell(M,(.034,.075,.020),(.070,.080,.092))
    d=su(d,ell(M,(0,.040,.075),(.070,.080,.062)),.05);d=su(d,ell(M,(.050,-.035,.065),(.050,.062,.070)),.045)
    d=su(d,cone(M,(.048,.026,.118),(.074,.020,.086),.013,.012),.022)
    t=None
    for (a,ra),(b,rb) in zip(TR,TR[1:]):
        c=cone(M,a,b,ra,rb,1.06);t=c if t is None else su(t,c,.012)
    # rings round the trunk
    s=np.clip((.0-P[...,1])/.33,0,1);t=t+.0011*np.sin(P[...,1]*330+P[...,2]*150*ss(.25,.32,-P[...,1]))*ss(.05,.2,s)
    d=su(d,t,.035);d=su(d,ell(M,(.050,-.075,.118),(.024,.026,.032)),.02)
    d=su(d,ell(M,(0,-.108,.088),(.036,.030,.050)),.025)
    d=sd(d,ell(M,(.0065,-.337,.280),(.0045,.0065,.010)),.003)
    d=sd(d,ell(M,(.068,-.001,.112),(.017,.012,.016)),.012)
    d=neck(P,d);d=su(d,earf(M),.014);return d
def elephant_c(p,n):
    x,y,z=abs(p[:,0]),p[:,1],p[:,2];pink=ss(.12,.21,x)*.7+.25*ss(-.18,-.32,y)*(z>.15)+.35*np.exp(-(np.hypot(x-.035,y-.03)/.05)**2)*(z>.09)
    dark=np.exp(-(np.hypot(x-.068,(y+.001)*1.2)/.017)**2)*(z>.08)*.6;dark=np.maximum(dark,(np.hypot(x-.0065,y+.337)<.007)*(z>.262))
    ring=ss(-.03,-.12,y)*(z>.12)*(x<.06);return np.stack([np.clip(pink,0,1),dark,ring,np.zeros(len(x))],1)
def tusk():
    c=[((.045,-.082,.118),.0135),((.056,-.122,.170),.0125),((.063,-.140,.222),.0098),((.062,-.134,.268),.0062),((.058,-.118,.296),.0022)]
    def f(P):
        M=mir(P);t=None
        for (a,ra),(b,rb) in zip(c,c[1:]):
            q=cone(M,a,b,ra,rb);t=q if t is None else su(t,q,.006)
        return t
    return f
# ---------- alligator ----------
def gw(z):return np.interp(z,[.02,.10,.18,.28,.345,.38],[.084,.070,.054,.047,.052,.034])
def gym(z):return -.024+.0050*np.sin((z-.10)*48)*ss(.12,.17,z)+.022*ss(.125,.05,z)
def gator(P):
    M=mir(P);x,y,z=M[...,0],M[...,1],M[...,2]
    d=ell(M,(0,.018,.025),(.084,.056,.082))
    w=gw(z);top=np.interp(z,[.05,.12,.20,.30,.35,.38],[.050,.034,.018,.010,.013,.004]);bot=np.interp(z,[.05,.20,.35,.38],[-.075,-.064,-.054,-.042])
    cy=(top+bot)/2;hy=(top-bot)/2
    q=np.sqrt((x/w)**2.0+(abs(y-cy)/hy)**2.6*1.0);sn=(q-1)*np.minimum(w,hy)*.8;sn=np.maximum(sn,np.maximum(z-.372,.03-z));sn=su(sn,ell(M,(0,-.018,.352),(.049,.033,.030)),.015)
    d=su(d,sn,.03);d=su(d,ell(M,(.056,-.030,.040),(.038,.050,.062)),.03)
    d=su(d,ell(M,(.044,.060,.066),(.025,.026,.036)),.020);d=su(d,ell(M,(.014,.012,.352),(.012,.009,.014)),.012)
    d=su(d,cone(M,(.030,.045,.10),(.022,.018,.20),.008,.004),.015)
    d=sd(d,ell(M,(.015,.020,.360),(.0045,.0050,.0075)),.004);d=sd(d,ell(M,(.064,.062,.080),(.014,.0165,.019)),.007)
    d=neck(P,d,.064,.080,-.05,.06)
    # rows of ridges down the back of the head
    for i,(yy,zz) in enumerate([(.055,-.035),(.030,-.058),(.0,-.070),(-.035,-.072),(-.070,-.070),(-.105,-.070),(-.14,-.069)]):
        for xx in(.016,.046):d=su(d,ell(M,(xx,yy-(.0 if xx<.03 else .012),zz+(0 if xx<.03 else .012)),(.009,.012,.012)),.008)
    m=np.maximum(np.maximum(abs(y-gym(z))-.0028,.052-z),-(x-w*.55));front=np.maximum(np.maximum(abs(y-gym(z))-.0028,.33-z),z-1);return sd(d,np.minimum(m,front),.006)
def gator_c(p,n):
    x,y,z=abs(p[:,0]),p[:,1],p[:,2];belly=ss(.012,-.045,y-gym(np.maximum(z,.05))*.9)*ss(-.03,.03,z);belly=np.maximum(belly,ss(-.03,.02,z)*ss(-.035,-.06,y));dark=np.exp(-((y-gym(z))/.0034)**2)*(z>.052)*((x>gw(z)*.5)|(z>.33));dark=np.maximum(dark,(np.hypot(x-.015,z-.360)<.006)*(y>.008));eye=np.exp(-(np.hypot(y-.062,z-.082)/.018)**2)*(x>.045)
    return np.stack([belly,np.clip(dark+.4*eye,0,1),ss(.02,.05,y)*(z<.12),np.zeros(len(x))],1)
def teeth():
    V=[];F=[];C=[];rg=np.random.default_rng(4)
    def tooth(b,d,r,h,out,jaw):
        d=np.array(d,float);d/=np.linalg.norm(d);u=np.cross(d,[0,0,1.]);u/=np.linalg.norm(u);v=np.cross(d,u);k=len(V);N=9;L=5
        for l in range(L+1):
            t=l/L;rr=r*(1-t**1.5)*(1.0 if l else .85);c=np.array(b)+d*h*(t-.18)+np.array(out)*np.sin(t*2.2)*h*.18
            for a in range(N):V.append(c+(u*np.cos(a/N*2*np.pi)+v*np.sin(a/N*2*np.pi))*rr);C.append((t,jaw))
        for l in range(L):
            for a in range(N):
                i=k+l*N+a;j=k+l*N+(a+1)%N;F.append((i,j,i+N));F.append((j,j+N,i+N))
    for s in(1,-1):
        for i,z in enumerate(np.linspace(.125,.352,15)):
            w=gw(z)*(.93 if z<.33 else .86);big=1.55 if i in(3,4,10,11) else 1;h=(.0125+.003*rg.random())*big;tooth((s*w,gym(z)+.001,z),(s*.12,-1,0),.0030*big**.5,h,(s*.2,0,0),0)
        for i,z in enumerate(np.linspace(.133,.345,13)):
            w=gw(z)*.86;big=1.5 if i in(8,9,12) else 1;tooth((s*w,gym(z)-.001,z),(s*.10,1,0),.0027*big**.5,(.0100+.003*rg.random())*big,(s*.15,0,0),1)
    return np.array(V),np.array(F),np.array(C)
# ---------- write ----------
def pad(b):return b+b'\0'*(-len(b)%4)
def normals(p,t):
    n=np.zeros_like(p);f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in range(3):np.add.at(n,t[:,i],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def solid(f,lo,hi,h):
    from skimage.measure import marching_cubes
    ax=[np.arange(l,u+h,h) for l,u in zip(lo,hi)];G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype('f4');D=f(G.reshape(-1,G.shape[1]*G.shape[2],3).astype(float)).reshape(G.shape[:3])
    v,t,_,_=marching_cubes(D,0,spacing=(h,h,h));v=v+np.array(lo);return clean(v,t)
def clean(v,t):
    par=np.arange(len(v))
    for _ in range(200):
        m=np.minimum(np.minimum(par[t[:,0]],par[t[:,1]]),par[t[:,2]]);q=par.copy()
        for i in range(3):np.minimum.at(q,t[:,i],m)
        q=q[q]
        if (q==par).all():break
        par=q
    c=np.bincount(par,minlength=len(v));b=c.argmax();k=par==b;ix=-np.ones(len(v),int);ix[k]=np.arange(k.sum());t=t[k[t[:,0]]];return v[k],ix[t]
def rotx(p,c,a):q=p-np.array(c);ca,sa=np.cos(a),np.sin(a);return np.stack([q[:,0],q[:,1]*ca-q[:,2]*sa,q[:,1]*sa+q[:,2]*ca],1)+np.array(c)
def out(name,v,t,col,morph,n=None,coat=None):
    # weld nothing, just write; skin to neck and head bones
    given=n is not None
    if not given:n=normals(v,t)
    if not given and ((n*(v-v.mean(0))).sum(1)).mean()<0:t=t[:,::-1];n=-n
    P=v+np.array([0,Y0,0]);y=v[:,1];h=ss(-.20,-.09,y);c=(P.max(0)+P.min(0))/2;m=abs(P-c).max()/32767
    A=dict(p=np.round((P-c)/m).astype('<i2'),nn=np.pad(np.round(n*127),((0,0),(0,1))).astype('i1'),c=np.round(np.clip(col,0,1)*255).astype('u1'),i=t.ravel().astype('<u2'),w=np.round(h*255).astype('u1'));H=dict(n=len(v),o=c.round(6).tolist(),m=float(m))
    if coat is not None:A['k']=np.round(np.clip(coat,0,1)*255).astype('u1')
    for k,d in morph.items():
        I=np.where(np.linalg.norm(d,axis=1)>2e-5)[0];s=abs(d).max()/127;A['mi_'+k]=I.astype('<u2');A['md_'+k]=np.round(d[I]/s).astype('i1');H['s_'+k]=float(s)
    assert len(v)<65536,len(v)
    h=[];d=b''
    for k,a in A.items():h.append([k,a.dtype.str[1:],len(d),a.size]);d+=pad(a.tobytes())
    j=json.dumps(dict(H,a=h),separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(OUT+name+'.bin','wb').write(struct.pack('<I',len(j))+j+d);print(name,len(v),len(t),len(d)//1024,'KB')
if __name__=='__main__':
    only=sys.argv[1:]
    if not only or 'monkey' in only:
        v,t=solid(monkey,(-.15,-.27,-.075),(.15,.14,.21),.0034);x,y,z=v.T;ym=-.082+4.2*np.minimum(abs(x),.05)**2
        low=ss(.0,-.004,y-ym)*ss(.06,.11,z)*ss(-.19,-.13,y);jaw=(rotx(v,(0,-.055,.045),.20)-v)*low[:,None];up=np.exp(-((y-ym-.012)/.016)**2)*(z>.12)*(y>ym);jaw[:,1]+=up*.006
        cr=np.exp(-(np.hypot(abs(x)-.045,y+.074)/.018)**2)*(z>.09);sm=np.stack([np.sign(x)*cr*.004,cr*.008,-cr*.002],1);side=sm*(x>0)[:,None]*1.3
        br=np.exp(-(np.hypot((abs(x)-.028)/2,y-.024)/.014)**2)*(z>.09);bw=np.stack([0*x,br*.007,0*x],1)
        out('b_monkey',v,t,monkey_c(v,None),dict(smile=sm*.7,grin=jaw+sm,cool=-bw*.6,smirk=side*1.4,brow=bw))
    if not only or 'elephant' in only:
        v,t=solid(elephant,(-.29,-.36,-.20),(.29,.18,.30),.0048);x,y,z=v.T
        low=ss(-.082,-.100,y)*(z<.150)*ss(.03,.08,z)*ss(-.19,-.13,y)*(abs(x)<.06);jaw=(rotx(v,(0,-.06,.02),.26)-v)*low[:,None]
        tr=ss(-.08,-.33,y)*(z>.145)*(abs(x)<.05);lift=(rotx(v,(0,-.06,.17),-.42)-v)*tr[:,None]
        fl=ss(.09,.27,abs(x));flap=np.stack([-np.sign(x)*fl*.018,0*x,fl*.060],1);cr=np.exp(-(np.hypot(abs(x)-.055,y+.085)/.022)**2)*(z>.06);sm=np.stack([np.sign(x)*cr*.004,cr*.009,0*x],1)
        br=np.exp(-(np.hypot((abs(x)-.062)/1.6,y-.024)/.016)**2)*(z>.05);bw=np.stack([0*x,br*.008,0*x],1)
        out('b_elephant',v,t,elephant_c(v,None),dict(smile=sm+lift*.25,grin=jaw+sm+lift,cool=-bw*.7,smirk=sm*1.2+lift*.45,brow=bw,flap=flap))
        v,t=solid(tusk(),(-.10,-.17,.09),(.10,-.05,.31),.0030);
        # both tusks are kept: clean() keeps one side, mirror it
        s=np.sign(v[:,0].mean());v2=v*np.array([-1,1,1]);v,t=np.concatenate([v,v2]),np.concatenate([t,t[:,::-1]+len(v)]);out('b_tusk',v,t,np.stack([ss(.12,.30,v[:,2])]*4,1),{})
    if not only or 'gator' in only:
        v,t=solid(gator,(-.12,-.27,-.10),(.12,.10,.39),.0036);x,y,z=v.T
        def J(v,a):
            low=ss(.001,-.002,v[:,1]-gym(v[:,2]))*ss(.045,.075,v[:,2])*ss(-.19,-.12,v[:,1]);return (rotx(v,(0,-.03,.045),a)-v)*low[:,None]
        cr=np.exp(-(np.hypot(y+.002,z-.06)/.022)**2)*(abs(x)>.045);sm=np.stack([0*x,cr*.007,-cr*.003],1);br=np.exp(-(np.hypot(y-.082,z-.07)/.02)**2);bw=np.stack([0*x,br*.006,0*x],1)
        out('b_gator',v,t,gator_c(v,None),dict(smile=J(v,.05)+sm,grin=J(v,.24)+sm,cool=-bw,smirk=J(v,.03)+sm*(x>0)[:,None]*1.6,brow=bw))
        v,t,c=teeth();lo=c[:,1:2]
        def JT(a):return (rotx(v,(0,-.03,.045),a)-v)*lo
        out('b_fang',v,t,np.stack([c[:,0]]*4,1),dict(smile=JT(.05),grin=JT(.24),smirk=JT(.03)))
