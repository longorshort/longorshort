"""Sculpts the shop characters (animals, alien, skeleton) and writes them for avatar3d.js. Needs only numpy.
Each head is a solid described by a distance function; colour, coat length and shading are worked out per vertex.
Run all: python characters.py    Run some: python characters.py tiger bear"""
import numpy as np,sys
from beasts import ell,cone,su,sd,rotm,mir,ss,neck,rotx,clean,out
# ---------- solid to mesh ----------
def grad(f,v,e=.0007):
    g=np.empty_like(v)
    for i in range(3):
        o=np.zeros(3);o[i]=e;g[:,i]=f(v+o)-f(v-o)
    return g/(2*e)
def nets(f,lo,hi,h,keep=True):
    """surface nets: one vertex per crossed cell, then slid onto the true surface; normals come from the solid itself"""
    ax=[np.arange(l,u+h,h) for l,u in zip(lo,hi)];S=[len(a) for a in ax];D=np.empty(S)
    for i in range(0,S[0],16):
        G=np.stack(np.meshgrid(ax[0][i:i+16],ax[1],ax[2],indexing='ij'),-1);D[i:i+16]=f(G.reshape(-1,3)).reshape(G.shape[:3])
    B=D<0;C=[(a,b,c) for a in(0,1) for b in(0,1) for c in(0,1)];sl=lambda A,o:A[o[0]:S[0]-1+o[0],o[1]:S[1]-1+o[1],o[2]:S[2]-1+o[2]]
    n=sum(sl(B,o).astype(int) for o in C);cell=np.argwhere((n>0)&(n<8));ID=-np.ones([s-1 for s in S],int);ID[tuple(cell.T)]=np.arange(len(cell))
    acc=np.zeros((len(cell),3));cnt=np.zeros(len(cell))
    for a in C:
        for k in range(3):
            if a[k]:continue
            b=list(a);b[k]=1;da=D[tuple((cell+a).T)];db=D[tuple((cell+b).T)];m=(da<0)!=(db<0);t=np.where(m,da/np.where(m,da-db,1),0);p=np.tile(np.array(a,float),(len(cell),1));p[:,k]=t;acc+=p*m[:,None];cnt+=m
    v=np.array(lo)+(cell+acc/cnt[:,None])*h;T=[]
    for k in range(3):
        u,w=(k+1)%3,(k+2)%3;s0=[slice(None)]*3;s1=[slice(None)]*3;s0[k]=slice(0,-1);s1[k]=slice(1,None);A=B[tuple(s0)];E=np.argwhere(A!=B[tuple(s1)]);E=E[(E[:,u]>0)&(E[:,w]>0)&(E[:,u]<S[u]-1)&(E[:,w]<S[w]-1)]
        q=[]
        for du,dw in((1,1),(0,1),(0,0),(1,0)):
            c=E.copy();c[:,u]-=du;c[:,w]-=dw;q.append(ID[tuple(c.T)])
        q=np.stack(q,1);fl=~A[tuple(E.T)];q[fl]=q[fl][:,::-1];T.append(q)
    q=np.concatenate(T);d1=np.linalg.norm(v[q[:,0]]-v[q[:,2]],axis=1)<np.linalg.norm(v[q[:,1]]-v[q[:,3]],axis=1);t=np.concatenate([np.where(d1[:,None],q[:,[0,1,2]],q[:,[0,1,3]]),np.where(d1[:,None],q[:,[0,2,3]],q[:,[1,2,3]])])
    if keep:v,t=clean(v,t)
    v0=v.copy()
    for _ in range(3):
        g=grad(f,v);l=np.maximum(np.linalg.norm(g,axis=1),.2);s=np.clip(f(v)/l,-h*.4,h*.4);v=v-g/l[:,None]*s[:,None]
    v=v0+np.clip(v-v0,-h,h);g=grad(f,v);return v,t,g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def ao(f,v,n):
    s=0
    for d,w in((.004,.30),(.010,.30),(.022,.25),(.040,.15)):s=s+w*np.clip(f(v+n*d)/d,0,1)
    return s
def noise(p,s):
    q=p*s;i=np.floor(q).astype(int);f=q-i;f=f*f*(3-2*f);r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                k=(i[:,0]+a)*73856093^(i[:,1]+b)*19349663^(i[:,2]+c)*83492791;k=(k^(k>>13))*1274126177&0x7fffffff;r=r+((k%9973)/9973.)*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return r
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
def lay(C,c,m):return C*(1-m[:,None])+rgb(c)*m[:,None]
def g2(a,b,ra,rb):return np.exp(-((a/ra)**2+(b/rb)**2))
def chain(M,pts,k=.012,sx=1):
    t=None
    for (a,ra),(b,rb) in zip(pts,pts[1:]):
        c=cone(M,a,b,ra,rb,sx);t=c if t is None else su(t,c,k)
    return t
def flat(M,c,R,s,a,b,ra,rb):
    """a cone squashed along its own z, for ears and fins"""
    q=(M-np.array(c))@R;q=q*np.array([1,1,s]);return cone(q,a,b,ra,rb)/s**.5
class Mouth:
    """a cut between the lips that opens round a hinge; ym gives its height"""
    def __init__(s,ym,back,hinge,th=.0024,side=9,front=9):s.front=front;s.ym=ym;s.back=back;s.h=hinge;s.th=th;s.side=side
    def cut(s,M,d):
        x,y,z=M[...,0],M[...,1],M[...,2];return sd(d,np.maximum(np.maximum(np.maximum(abs(y-s.ym(x,z))-s.th,s.back-z),x-s.side),z-s.front),.004)
    def low(s,v):
        x,y,z=abs(v[:,0]),v[:,1],v[:,2];return ss(.0012,-.0012,y-s.ym(x,z))*ss(s.back-.035,s.back+.02,z)*ss(-.20,-.13,y)*(1-ss(s.front,s.front+.006,z))
    def jaw(s,v,a):return (rotx(v,s.h,a)-v)*s.low(v)[:,None]
    def morphs(s,v,corner,open_,brow=(.034,.028,.09),up=.007):
        x,y,z=v.T;c=np.exp(-(((abs(x)-corner[0])/.016)**2+((y-corner[1])/.016)**2+((z-corner[2])/.024)**2));S=np.stack([np.sign(x)*c*.003,c*up,-c*.003],1)
        b=np.exp(-(((abs(x)-brow[0])/.026)**2+((y-brow[1])/.013)**2))*(z>brow[2]-.05);B=np.stack([0*x,b*.005,0*x],1)
        return dict(smile=S*.8+s.jaw(v,open_*.02),grin=S+s.jaw(v,open_),cool=-B*.7,smirk=S*(x>0)[:,None]*1.5+s.jaw(v,open_*.03),brow=B)
def teeth(rows,mouth,seed=4):
    """rows of (x,y,z,radius,height,direction y,lean x,lean z,on the jaw)"""
    V=[];F=[];C=[];N=10;L=6
    for (x,y,z,r,h,dy,lx,lz,j) in rows:
        for s in((1,-1) if x>1e-6 else (1,)):
            d=np.array([s*lx,dy,lz],float);d/=np.linalg.norm(d);u=np.cross(d,[0,0,1.]);u/=np.linalg.norm(u);w=np.cross(d,u);k=len(V)
            for l in range(L+1):
                t=l/L;rr=r*(1-t**1.7)*(.86 if l==0 else 1);c=np.array([s*x,y,z])+d*h*(t-.2)-np.array([0,0,1])*h*.16*t*t
                for a in range(N):V.append(c+(u*np.cos(a/N*2*np.pi)+w*np.sin(a/N*2*np.pi)*1.15)*rr);C.append((t,j))
            for l in range(L):
                for a in range(N):
                    i=k+l*N+a;q=k+l*N+(a+1)%N;F+=[(i,q,i+N),(q,q+N,i+N)]
    return np.array(V),np.array(F),np.array(C,float)
def put_teeth(name,rows,mouth,open_):
    v,t,c=teeth(rows,mouth);J=lambda a:(rotx(v,mouth.h,a)-v)*c[:,1:2];out(name,v,t,np.stack([c[:,0]]*4,1),dict(smile=J(open_*.02),grin=J(open_),smirk=J(open_*.03)))
def head(name,f,lo,hi,h,paint,morph,ink=.7):
    v,t,n=nets(f,lo,hi,h);p=v.copy();p[:,0]=abs(p[:,0]);C,L,K=paint(p,n,v);a=np.maximum(ao(f,v,n),.85*K[:,0]);C=C*(1-ink+ink*a)[:,None];out(name,v,t,K,morph(v),n,np.concatenate([C,L[:,None]],1))
def part(name,f,lo,hi,h,col=None,morph=None,ink=.6):
    """horns, fins and the like: mirrored in the solid, so every piece is kept"""
    v,t,n=nets(f,lo,hi,h,False);C=np.ones((len(v),3)) if col is None else col(v,n);C=C*(1-ink+ink*ao(f,v,n))[:,None];z=np.zeros(len(v));out(name,v,t,np.stack([z]*4,1),morph(v) if morph else {},n,np.concatenate([C,z[:,None]],1))
def inside(f,v,a=-.0045,b=-.0015):return ss(b,a,f(v))
# ---------- big cats ----------
CATM=Mouth(lambda x,z:-.0660-.0065*np.exp(-((x-.021)/.011)**2)+.008*ss(.140,.100,z),.098,(0,-.050,.030))
def cat0(P):
    M=mir(P);d=ell(M,(0,.036,.012),(.084,.076,.090));d=su(d,ell(M,(.048,-.030,.045),(.043,.050,.058)),.04)
    d=su(d,cone(M,(0,.030,.092),(0,-.020,.150),.0300,.0225),.030);d=su(d,ell(M,(.0215,-.055,.143),(.0285,.0225,.034)),.016)
    d=su(d,cone(M,(0,-.078,.030),(0,-.086,.112),.040,.026),.030);d=su(d,ell(M,(0,-.088,.127),(.025,.0175,.026)),.016)
    d=su(d,cone(M,(.018,.030,.108),(.056,.028,.080),.0105,.010),.022)
    d=su(d,ell(M,(0,-.0255,.1655),(.0190,.0095,.0125)),.008);d=su(d,cone(M,(0,-.030,.169),(0,-.041,.170),.0095,.0045),.007)
    d=sd(d,ell(M,(.0110,-.0315,.1770),(.0050,.0036,.0085)),.003);d=sd(d,cone(M,(0,-.046,.180),(0,-.064,.178),.0018,.0018),.004)
    d=sd(d,ell(M,(.0385,.002,.120),(.0190,.0120,.0170),rotm(y=.25,z=.18)),.009)
    R=rotm(y=.45,z=-.38);d=su(d,ell(M,(.070,.097,-.004),(.029,.034,.0125),R),.016);d=sd(d,ell(M,(.074,.100,.012),(.0205,.025,.0125),R),.007)
    return neck(P,d,.064,.076)
cat=lambda P:CATM.cut(mir(P),cat0(P))
def cat_marks(p,n,v):
    x,y,z=p.T;nose=ss(1.10,.90,np.sqrt((x/np.interp(y,[-.045,-.018],[.006,.0205]))**2+((y+.0290)/.0155)**2))*(z>.155);mo=inside(cat0,v);eye=g2((x-.0385)/1.35,(y-.002),.0135,.0125)*(z>.075);lip=np.exp(-((y-CATM.ym(x,z))/.0042)**2)*ss(.094,.102,z);nos=(np.hypot(x-.011,(y+.0315)*1.3)<.0052)*(z>.171)
    ear=ss(.030,.012,np.hypot(x-.076,y-.101))*ss(.0,.5,n[:,2]);return nose,mo,eye,lip,nos,ear
def cat_finish(C,L,m,v):
    nose,mo,eye,lip,nos,ear=m;C=lay(C,'#17100e',np.clip(eye*1.25,0,1));C=lay(C,'#1c1311',lip*.9);C=lay(C,'#b0685c',nose);C=lay(C,'#9c4a46',mo);C=lay(C,'#0b0606',nos*1.);bare=np.clip(nose+mo+nos,0,1);L=L*(1-np.clip(bare+lip*.75+eye*1.1,0,1));return C,L,np.stack([np.clip(nose+mo,0,1),0*L,0*L,(L>.02)*1.],1)
def tiger_p(p,n,v):
    x,y,z=p.T;q=noise(p,38);w=noise(p,16);C=np.tile(rgb('#c8691c'),(len(x),1));C=lay(C,'#8f4412',ss(.03,.10,y)*.45)
    wh=np.clip(ss(-.036,-.050,y+.010*(q-.5))*ss(.05,.10,z)+g2(x-.034,y-.034,.020,.0105)*(z>.06)*1.1+ss(-.020,-.055,y+.02*(w-.5))*ss(.045,.065,x)+g2(x-.022,y+.052,.030,.022)*(z>.10)*1.2+ss(-.085,-.11,y)*ss(-.02,.03,z),0,1);C=lay(C,'#efe6d8',wh)
    # forehead arches, cheek bars, bands over the crown and neck
    s1=np.sin((y-.55*np.minimum(x,.05)+.016*(w-.5))*235);fore=ss(.15,.62,s1)*ss(.030,.044,y)*ss(.080,.055,x)*ss(.0,.05,z)*ss(.004,.010,x+.5*abs(y-.07))
    a=np.arctan2(y+.02,x);r=np.hypot(x-.03,(y+.012));s2=np.sin((r+.012*(w-.5)+.15*(z-.05))*215+a*1.2);chk=ss(.52,.85,s2)*ss(.052,.064,x)*ss(.09,.06,z)*ss(.045,.02,y)
    s3=np.sin((z*1.0+.35*y+.022*(w-.5))*190);bk=ss(.50,.85,s3)*ss(.045,.0,z)*(y>-.02);s4=np.sin((y+.35*z+.02*(w-.5))*165);nk=ss(.45,.85,s4)*ss(-.075,-.10,y)*ss(.030,.045,x+.5*np.maximum(0,-z))
    C=lay(C,'#140d0a',np.clip(fore+chk+bk*(1-chk)+nk,0,1)*.96);m=cat_marks(p,n,v);C=lay(C,'#e9ddcf',m[5]*.8);back=ss(.2,-.4,n[:,2])*ss(.095,.105,y)*(x>.045);C=lay(C,'#120c0a',back)
    L=.30+.55*ss(.045,.09,x)*ss(.02,-.03,y)+.40*ss(-.08,-.13,y)+.15*ss(.02,.09,y);L=np.where(z>.10,np.minimum(L,.24+.0*x),L);L=L*ss(-.265,-.22,y);return cat_finish(C,L,m,v)
def lion_p(p,n,v):
    x,y,z=p.T;w=noise(p,22);C=np.tile(rgb('#b98a52'),(len(x),1));C=lay(C,'#8b5f33',np.exp(-(x/.022)**2)*ss(.02,.08,y)*.5);C=lay(C,'#e6d6bb',np.clip(ss(-.040,-.058,y)*(z>.08)+g2(x-.036,y+.018,.018,.007)*(z>.07)*.8+g2(x-.022,y+.052,.028,.02)*(z>.11)*.7,0,1))
    # the mane starts behind a line from the brow round the cheeks to the chin
    line=.066-.034*ss(.03,.09,y)+.030*ss(-.03,-.09,y)-.034*ss(.060,.0,x)*ss(.05,.09,y);man=ss(.0,.016,line-z+.010*(w-.5))*ss(.054,.068,np.hypot(x,(y-.0)*.86));man=np.maximum(man,ss(-.098,-.112,y));man=np.maximum(man,ss(.074,.088,y+.10*np.minimum(x,.05))*ss(.075,.055,z));C=lay(C,'#7a4a20',man*ss(.03,-.02,z)*.8);C=lay(C,'#a86d32',man*ss(-.02,.05,z)*.6);C=lay(C,'#4a2a13',man*np.clip(ss(-.06,-.16,y)+ss(.0,-.05,z),0,1)*.75)
    m=cat_marks(p,n,v);er=ss(.040,.026,np.hypot(x-.072,y-.099))*(y>.075);man=man*(1-er);C=lay(C,'#c9a271',m[5]*.8);L=.22+0*x;L=np.where(man>.35,.55+.45*man,L);L=L*ss(-.262,-.235,y);return cat_finish(C,L,m,v)
CANT=[(.0175,-.0665,.1555,.0046,.0215,-1,.06,.08,0),(.0150,-.0760,.1470,.0040,.0170,1,.10,.06,1)]+[(.0022+.0042*i,-.0655,.1640-.0006*i*i,.0021,.0066,-1,0,.05,0) for i in range(3)]+[(.0020+.0036*i,-.0720,.1510-.0006*i*i,.0019,.0060,1,0,.05,1) for i in range(3)]+[(.0235+.002*i,-.0640,.132-.013*i,.0044,.0105,-1,.05,0,0) for i in range(3)]+[(.0200+.002*i,-.0730,.128-.013*i,.0042,.0095,1,.05,0,1) for i in range(3)]
# ---------- bear ----------
BEARM=Mouth(lambda x,z:-.0640-.004*np.exp(-((x-.018)/.010)**2)+.008*ss(.155,.115,z),.112,(0,-.050,.030))
def bear0(P):
    M=mir(P);d=ell(M,(0,.040,.006),(.096,.080,.094));d=su(d,ell(M,(.054,-.030,.030),(.050,.058,.062)),.045)
    d=su(d,cone(M,(0,-.004,.090),(0,-.028,.172),.0400,.0275),.034);d=su(d,ell(M,(.0170,-.052,.166),(.0245,.0190,.034)),.016)
    d=su(d,cone(M,(0,-.076,.030),(0,-.078,.140),.042,.0220),.030);d=su(d,ell(M,(0,-.081,.156),(.0185,.0135,.023)),.014)
    d=su(d,cone(M,(.022,.034,.098),(.062,.030,.070),.011,.011),.026);d=su(d,ell(M,(0,-.0170,.1955),(.0215,.0145,.0135)),.008);d=su(d,cone(M,(0,-.024,.199),(0,-.038,.197),.0100,.0055),.008)
    d=sd(d,ell(M,(.0120,-.0200,.2085),(.0060,.0048,.0090)),.003);d=sd(d,cone(M,(0,-.040,.207),(0,-.064,.203),.0017,.0017),.004)
    d=sd(d,ell(M,(.0415,.008,.111),(.0150,.0110,.0150)),.009);R=rotm(y=.45,z=-.5);d=su(d,ell(M,(.080,.092,-.010),(.029,.031,.014),R),.018);d=sd(d,ell(M,(.084,.095,.007),(.0190,.021,.0125),R),.008)
    return neck(P,d,.066,.084,-.06,.06)
bear=lambda P:BEARM.cut(mir(P),bear0(P))
def bear_p(p,n,v):
    x,y,z=p.T;w=noise(p,26);C=np.tile(rgb('#5a3a22'),(len(x),1));C=lay(C,'#a67c4e',ss(.085,.13,z)*ss(.036,.0,y)*.85);C=lay(C,'#7d5634',np.clip(ss(.02,.09,y)*.6+w*.35,0,1)*.7);C=lay(C,'#38220f',np.clip(ss(-.07,-.16,y)*.7+g2(x-.0415,y-.008,.024,.018)*(z>.06)*.7,0,1))
    nose=ss(1.08,.92,np.sqrt((x/np.interp(y,[-.040,-.012],[.0085,.0225]))**2+((y+.0195)/.0195)**2))*(z>.184);nos=(np.hypot(x-.012,(y+.020)*1.2)<.0062)*(z>.199);mo=inside(bear0,v);eye=g2((x-.0415)/1.2,y-.008,.0115,.0110)*(z>.07);lip=np.exp(-((y-BEARM.ym(x,z))/.0045)**2)*ss(.108,.116,z)
    C=lay(C,'#120c0a',np.clip(eye*1.3,0,1));C=lay(C,'#17100e',lip*.95);C=lay(C,'#191516',nose);C=lay(C,'#94474a',mo);C=lay(C,'#050303',nos*1.);L=.62-.36*ss(.075,.125,z)+.30*ss(-.03,-.10,y)*ss(.09,.05,z)+.20*ss(.055,.09,x);L=np.where(z>.12,.22,L);L*=ss(-.265,-.22,y)*(1-np.clip(nose+mo+nos+lip*.7+eye*1.1,0,1));return C,L,np.stack([np.clip(nose+mo,0,1),0*L,0*L,(L>.02)*1.],1)
BEART=[(.0155,-.0625,.1760,.0046,.0195,-1,.06,.08,0),(.0130,-.0735,.1670,.0042,.0165,1,.10,.06,1)]+[(.0021+.0040*i,-.0625,.1830-.0007*i*i,.0021,.0068,-1,0,.05,0) for i in range(3)]+[(.0019+.0034*i,-.0700,.1700-.0006*i*i,.0019,.0060,1,0,.05,1) for i in range(3)]+[(.0195+.0022*i,-.0600,.152-.014*i,.0044,.0095,-1,.05,0,0) for i in range(3)]+[(.0165+.0022*i,-.0690,.146-.014*i,.0042,.0088,1,.05,0,1) for i in range(3)]
# ---------- wolf ----------
WOLFM=Mouth(lambda x,z:-.0530-.002*np.exp(-((x-.011)/.007)**2)+.008*ss(.160,.105,z),.100,(0,-.042,.028),.0021)
def wolf_ear(M,g=0):
    R=rotm(y=.42,z=-.20,x=-.12);return flat(M,(.051,.078,-.006+g*1.25),R,2.3,(0,0,0),(.004,.084-g*.9,0),.0355-g*.75,.0045)
def wolf0(P):
    M=mir(P);d=ell(M,(0,.034,.008),(.078,.068,.088));d=su(d,ell(M,(.045,-.022,.032),(.042,.046,.056)),.04)
    d=su(d,cone(M,(0,.004,.086),(0,-.0215,.194),.0345,.0205),.032);d=su(d,ell(M,(.0130,-.0405,.176),(.0185,.0145,.038)),.012)
    d=su(d,cone(M,(0,-.064,.030),(0,-.0600,.168),.034,.0130),.026);d=su(d,ell(M,(0,-.0640,.177),(.0115,.0095,.020)),.010)
    d=su(d,cone(M,(.017,.029,.096),(.052,.030,.068),.009,.009),.022);d=su(d,ell(M,(0,-.0165,.2110),(.0140,.0105,.0115)),.006);d=su(d,cone(M,(0,-.020,.214),(0,-.032,.212),.0070,.0040),.006)
    d=sd(d,ell(M,(.0078,-.0195,.2220),(.0042,.0035,.0075)),.003);d=sd(d,cone(M,(0,-.034,.2185),(0,-.052,.2150),.0014,.0014),.003)
    d=sd(d,ell(M,(.0365,.004,.107),(.0165,.0095,.0150),rotm(y=.35,z=.32)),.008);d=su(d,wolf_ear(M),.014);d=sd(d,wolf_ear(M,.0085),.005)
    return neck(P,d,.064,.078,-.055,.055)
wolf=lambda P:WOLFM.cut(mir(P),wolf0(P))
def wolf_p(p,n,v):
    x,y,z=p.T;w=noise(p,30);w2=noise(p,75);C=np.tile(rgb('#857f7a'),(len(x),1));C=lay(C,'#3c3836',np.clip(ss(.018,.055,y+.012*(w-.5))*.75+ss(.02,-.05,z)*.45,0,1));C=lay(C,'#5b534c',ss(.10,.16,z)*ss(-.022,-.006,y)*np.exp(-(x/.016)**2)*.9);C=lay(C,'#a48663',g2(x-.030,y+.004,.03,.022)*(z>.09)*.35+ss(.05,.075,x)*ss(.05,.09,y)*.4)
    wh=np.clip(ss(-.020,-.034,y+.010*(w-.5))*ss(.045,.075,z)+g2(x-.024,y-.031,.0125,.0085)*(z>.07)*1.05+ss(-.018,-.050,y+.02*(w-.5))*ss(.030,.055,x)*ss(-.02,.03,z)+ss(-.075,-.10,y)*ss(-.01,.04,z),0,1);C=lay(C,'#e6e1d8',wh);C=lay(C,'#262220',ss(.62,.80,w2)*.35*(1-wh)*ss(.0,.04,y))
    nose=ss(1.10,.92,np.sqrt((x/np.interp(y,[-.034,-.012],[.0060,.0152]))**2+((y+.0185)/.0140)**2))*(z>.2000);nos=(np.hypot(x-.0078,(y+.0195)*1.2)<.0044)*(z>.2145);mo=inside(wolf0,v);eye=g2((x-.0365)/1.45,y-.003-.25*(x-.0365),.0110,.0095)*(z>.07);lip=np.exp(-((y-WOLFM.ym(x,z))/.0036)**2)*ss(.096,.104,z);inn=ss(.002,-.002,wolf_ear(p,.0070))*ss(.1,.5,n[:,2])*(y>.09)
    C=lay(C,'#cfc4b6',inn*.75);edge=(y>.10)*(1-inn);C=lay(C,'#2c2725',edge*.6);C=lay(C,'#100b0a',np.clip(eye*1.3,0,1));C=lay(C,'#17100f',lip*.95);C=lay(C,'#151214',nose);C=lay(C,'#94474a',mo);C=lay(C,'#040303',nos*1.)
    L=.42-.20*ss(.07,.11,z)+.58*ss(.040,.066,x)*ss(.030,-.02,y)*ss(.09,.05,z)+.45*ss(-.06,-.11,y);L=np.where(z>.115,.17,L);L=np.where(y>.092,.30,L);L=np.minimum(L,1)*ss(-.265,-.22,y)*(1-np.clip(nose+mo+nos+lip*.7+eye*1.1,0,1));return C,L,np.stack([np.clip(nose+mo,0,1),0*L,0*L,(L>.02)*1.],1)
WOLFT=[(.0100,-.0515,.1890,.0033,.0175,-1,.05,.08,0),(.0082,-.0580,.1810,.0030,.0150,1,.10,.06,1)]+[(.0014+.0027*i,-.0515,.1965-.0008*i*i,.0014,.0052,-1,0,.05,0) for i in range(3)]+[(.0013+.0023*i,-.0560,.1870-.0008*i*i,.0013,.0046,1,0,.05,1) for i in range(3)]+[(.0125+.0024*i,-.0490,.166-.014*i,.0034,.0085,-1,.05,0,0) for i in range(5)]+[(.0100+.0024*i,-.0550,.160-.014*i,.0032,.0078,1,.05,0,1) for i in range(5)]
# ---------- bull ----------
BULLM=Mouth(lambda x,z:-.1370-.10*x+.012*ss(.150,.105,z),.092,(0,-.060,.020),.0022)
def bull0(P):
    M=mir(P);d=ell(M,(0,.044,.004),(.080,.074,.082));d=su(d,ell(M,(0,.040,.058),(.064,.064,.040)),.035);d=su(d,cone(M,(0,.010,.072),(0,-.098,.140),.0500,.0360),.035);d=su(d,ell(M,(.042,-.045,.040),(.034,.066,.062)),.035)
    d=su(d,ell(M,(0,-.112,.150),(.0500,.0300,.0350)),.028);d=su(d,ell(M,(.027,-.103,.170),(.0190,.0165,.0150)),.014);d=su(d,ell(M,(0,-.147,.132),(.0340,.0160,.0350)),.018);d=su(d,cone(M,(0,-.100,.030),(0,-.140,.105),.034,.028),.03)
    d=su(d,cone(M,(.050,.031,.082),(.078,.024,.048),.0135,.0130),.016);d=su(d,ell(M,(0,.098,.012),(.052,.022,.036)),.025);d=sd(d,ell(M,(.0290,-.1010,.1835),(.0090,.0068,.0110),rotm(z=.5,y=.3)),.005);d=sd(d,cone(M,(0,-.094,.190),(0,-.132,.186),.0014,.0014),.006)
    d=sd(d,ell(M,(.0705,.006,.079),(.0155,.0125,.0170),rotm(y=.85)),.009);R=rotm(z=-1.62,x=.25,y=.15);d=su(d,flat(M,(.074,.058,-.006),R,2.2,(0,0,0),(0,.088,0),.019,.008),.014);d=sd(d,flat(M,(.082,.058,.006),R,2.2,(0,.004,0),(0,.074,0),.0125,.004),.005)
    return neck(P,d,.066,.088,-.05,.06)
bull=lambda P:BULLM.cut(mir(P),bull0(P))
def bull_p(p,n,v):
    x,y,z=p.T;w=noise(p,24);C=np.tile(rgb('#3a1f14'),(len(x),1));C=lay(C,'#5e3520',np.clip(w*.7+ss(.02,.09,y)*.3,0,1)*.6);C=lay(C,'#1a0e0a',np.clip(ss(-.02,-.10,y)*.6*ss(.10,.05,z)+ss(-.03,-.075,y)*ss(.08,.14,z)*.5,0,1))
    mz=ss(-.080,-.092,y+.006*(w-.5))*ss(.120,.138,z);ring=ss(-.060,-.076,y)*ss(.10,.13,z)*(1-mz);C=lay(C,'#b59a80',ring*.55);C=lay(C,'#2a211f',mz);nos=(np.hypot(x-.029,(y+.101)*1.25)<.0088)*(z>.1665);mo=inside(bull0,v);eye=g2((z-.080)/1.25,y-.006,.0120,.0100)*(x>.050);lip=np.exp(-((y-BULLM.ym(x,z))/.0040)**2)*(z>.10);ear=ss(.082,.10,x)*(y>.0)
    C=lay(C,'#c08a76',ear*ss(.3,.7,n[:,2])*.45);C=lay(C,'#0f0908',np.clip(eye*1.25,0,1));C=lay(C,'#120b0a',lip*.8);C=lay(C,'#94504e',mo);C=lay(C,'#050303',nos*1.);top=ss(.058,.085,y)*ss(.066,.045,x)*ss(-.03,.03,z)
    L=.20+.75*top+.35*ss(-.10,-.16,y)*ss(.09,.04,z)+.35*ear;L=np.minimum(L,1)*ss(-.265,-.22,y)*(1-np.clip(mz+mo+nos+eye*1.1,0,1));return C,L,np.stack([np.clip(mz+mo,0,1),0*L,0*L,(L>.02)*1.],1)
def curve(P,k=5):
    P=np.array(P,float);O=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for t in np.arange(k)/k:O.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    O.append(P[-1]);return [(tuple(q[:3]),max(q[3],.0015)) for q in O]
HORN=curve([(.044,.090,.000,.0290),(.092,.100,.002,.0265),(.138,.120,.012,.0210),(.166,.160,.030,.0145),(.170,.205,.046,.0080),(.160,.238,.054,.0018)])
horn=lambda P:chain(mir(P),HORN,.004)
def horn_c(v,n):
    x,y,z=abs(v[:,0]),v[:,1],v[:,2];s=ss(.10,.20,x*.55+np.maximum(y-.10,0)*.9);C=np.tile(rgb('#cdbb98'),(len(x),1));C=lay(C,'#17110d',ss(.55,1,s));return lay(C,'#8b7350',(1-s)*.55*noise(v*np.array([3.,1,1]),60))
# ---------- eagle ----------
EAGM=Mouth(lambda x,z:-.0235+.010*ss(.10,.15,z)*.6-.010*ss(.10,.075,z),.080,(0,-.012,.020),.0016,.034,.161)
BEAK=curve([(0,-.002,.070,.0300),(0,.004,.112,.0285),(0,.001,.150,.0235),(0,-.018,.180,.0160),(0,-.046,.192,.0085),(0,-.066,.187,.0025)],3)
def beak(P):
    M=mir(P);return su(chain(M*np.array([1.28,1,1]),BEAK,.006)/1.13,cone(M,(0,-.034,.070),(0,-.0370,.158),.0175,.0070),.006)
def eag0(P):
    M=mir(P);d=ell(M,(0,.022,-.002),(.068,.058,.082));d=su(d,ell(M,(0,-.010,.036),(.055,.050,.058)),.035);d=su(d,beak(P),.006)
    d=su(d,cone(M,(.020,.0235,.098),(.0590,.0270,.054),.0100,.0105),.012);d=sd(d,ell(M,(.0200,.0095,.1220),(.0050,.0032,.0070)),.002);d=sd(d,ell(M,(.0590,.003,.086),(.0150,.0115,.0150),rotm(y=.62)),.006);return neck(P,d,.070,.076,-.03,.06)
eag=lambda P:EAGM.cut(mir(P),eag0(P))
def eag_p(p,n,v):
    x,y,z=p.T;w=noise(p,45);b0=beak(p);bk=ss(.0040,.0010,b0+.004*ss(.100,.080,z))*ss(.074,.080,z);gape=np.exp(-((y-EAGM.ym(x,z))/.0050)**2)*(z>.066)*(x<.050);bk=np.maximum(bk,ss(.3,.6,gape))
    C=np.tile(rgb('#e9e6de'),(len(x),1));C=lay(C,'#c9c4b8',w*.55);C=lay(C,'#4a3423',ss(-.205,-.250,y+.02*(w-.5)));C=lay(C,'#e8a713',bk);C=lay(C,'#f3c544',bk*ss(.0,.02,y)*.6);C=lay(C,'#c47d0c',bk*ss(-.03,-.055,y)*.6);cere=ss(.116,.108,z)*bk;C=lay(C,'#f2c21d',cere*.8);mo=inside(eag0,v,-.004,-.0012);C=lay(C,'#b5604e',mo);nos=(np.hypot(y-.0095,(z-.122)*.7)<.0038)*(x>.0130)*(x<.026);C=lay(C,'#2a1404',nos*1.);eye=g2((z-.088)/1.2,y-.003,.0125,.0105)*(x>.036);C=lay(C,'#3b3325',np.clip(eye*1.3,0,1)*.9)
    L=.34+.50*ss(.02,-.06,z)+.45*ss(-.04,-.12,y);L=np.where(z>.07,.22,L);L=np.minimum(L,1)*ss(-.270,-.262,y)*(1-np.clip(bk+mo+eye*1.05,0,1));return C,L,np.stack([np.clip(bk+mo,0,1),0*L,bk,(L>.02)*1.],1)
# ---------- shark ----------
def smy(x,z):return -.026-4.6*np.minimum(x,.066)**2-.05*ss(.17,.08,z)*.35
SHM=Mouth(smy,.040,(0,-.040,-.010),.0065,.064)
def shark0(P):
    M=mir(P);x,y,z=M[...,0],M[...,1],M[...,2];d=ell(M,(0,.004,.010),(.086,.088,.100));q=M*np.array([1,1.22,1]);d=su(d,chain(q,curve([(0,.014,.055,.0720),(0,.019,.120,.0560),(0,.025,.162,.0385),(0,.029,.190,.0225)],3),.004)/1.1,.040);d=su(d,ell(M,(0,-.066,.058),(.0600,.0340,.0660)),.026);d=su(d,ell(M,(.045,-.030,.040),(.036,.045,.060)),.03)
    d=sd(d,ell(M,(.026,-.001,.178),(.0060,.0022,.0040),rotm(z=.5)),.003);d=sd(d,ell(M,(.0690,.020,.100),(.0100,.0100,.0110)),.006)
    d=neck(P,d,.068,.086,-.05,.06)
    for i in range(5):d=sd(d,ell(M,(.080-.0015*i,-.062-.006*i,.000-.0145*i),(.018,.036-.002*i,.0018),rotm(x=.22)),.004)
    return d
shark=lambda P:SHM.cut(mir(P),shark0(P))
def shark_p(p,n,v):
    x,y,z=p.T;w=noise(p,34)*.6+noise(p,90)*.4;b=-.010+.020*ss(.10,.20,z)-.050*ss(.02,-.06,z)+.016*(w-.5);wh=ss(.004,-.004,y-b);wh=np.maximum(wh,ss(-.11,-.12,y+.02*(w-.5))*ss(-.01,.02,z));C=np.tile(rgb('#59636c'),(len(x),1));C=lay(C,'#3f484f',np.clip(ss(.03,.09,y)*.8+w*.3,0,1));C=lay(C,'#e2e3e0',wh);C=lay(C,'#b9b4b0',wh*ss(.45,.75,w)*.35);mo=inside(shark0,v,-.006,-.001)*(z>.03)*(x<.068);C=lay(C,'#8e2f35',mo);gum=np.exp(-((abs(y-smy(x,z))-.0085)/.0045)**2)*(z>.045)*(x<.066);C=lay(C,'#c4686a',gum*.55*(1-mo));C=lay(C,'#5a1a20',mo*ss(.10,.06,z));C=lay(C,'#121315',np.clip(1.3*g2(y-.020,z-.100,.0085,.0085)*(x>.05),0,1));L=0*x
    return C,L,np.stack([mo,0*L,wh,0*L],1)
fin=lambda P:np.maximum(flat(P,(0,.070,-.020),rotm(y=np.pi/2),6.,(0,0,0),(.062,.092,0),.060,.005),-(P[...,1]-.045))
def sharkT():
    R=[];n=9
    for i in range(n):
        a=(i+.5)/n;x=.0585*np.sin(a*1.42);z=.052+.092*np.cos(a*1.42)**.9
        for r in(0,1):R.append((x*(1-.09*r),smy(x,z)+.0065,z-.008*r-.004,.0054*(1-.3*a),.0165*(1-.35*a)*(1-.25*r),-1,.12,.10,0));R.append((x*.95*(1-.09*r),smy(x,z)-.0075,z-.008*r-.010,.0046*(1-.3*a),.0140*(1-.35*a)*(1-.25*r),1,.12,.06,1))
    return R
# ---------- alien ----------
ALM=Mouth(lambda x,z:-.0790+3.*np.minimum(x,.03)**2,.060,(0,-.040,.010),.0016,.0165)
def alien0(P):
    M=mir(P);d=ell(M,(0,.072,-.004),(.092,.092,.104));d=su(d,cone(M,(0,.010,.036),(0,-.082,.064),.0640,.0230),.05);d=su(d,ell(M,(.041,-.030,.058),(.026,.026,.026)),.03);d=su(d,cone(M,(.010,.032,.095),(.060,.050,.062),.0100,.0090),.025)
    d=su(d,cone(M,(0,-.012,.095),(0,-.046,.096),.0065,.0078),.016);d=sd(d,ell(M,(.0040,-.0500,.1035),(.0020,.0024,.0050)),.002);d=su(d,ell(M,(0,-.0790,.083),(.0190,.0085,.0095)),.010);d=su(d,ell(M,(0,-.098,.070),(.015,.011,.014)),.014);R=rotm(y=.52,z=.46);d=sd(d,ell(M,(.0425,.000,.0905),(.0335,.0190,.0200),R),.007)
    d=su(d,cone(M,(.058,-.010,.0),(.060,-.045,.012),.012,.008),.02)
    return su(su(d,cone(P,(0,-.27,-.004),(0,-.145,.006),.077,.0665),.03),cone(P,(0,-.145,.006),(0,-.05,.022),.0665,.044),.03)
alien=lambda P:ALM.cut(mir(P),alien0(P))
alien_eye=lambda P:ell(mir(P),(.0410,.000,.0800),(.0330,.0186,.0205),rotm(y=.52,z=.46))
def alien_p(p,n,v):
    x,y,z=p.T;w=noise(p,18);C=np.tile(rgb('#9aa39a'),(len(x),1));C=lay(C,'#6f7a78',w*.55);C=lay(C,'#b9a9a0',g2(x-.045,y+.035,.025,.022)*(z>.04)*.35);C=lay(C,'#4c5557',np.clip(1.1*g2((x-.0425)*.8-.0*y,y-.45*(x-.0425),.026,.0185)*(z>.05),0,1)*.75);C=lay(C,'#54484a',np.exp(-((y-ALM.ym(x,z))/.0032)**2)*(x<.021)*(z>.07)*.7);C=lay(C,'#141414',((np.hypot(x-.004,y+.050)<.0026)&(z>.097))*1.);return C,0*x,np.stack([0*x,0*x,ss(.04,.12,y),0*x],1)
# ---------- skull ----------
def skull(P):
    M=mir(P);d=ell(M,(0,.048,-.012),(.071,.074,.092));d=su(d,ell(M,(0,.034,.038),(.057,.052,.052)),.035);d=su(d,cone(M,(.014,.018,.088),(.050,.017,.066),.0085,.0080),.012);d=su(d,ell(M,(0,-.046,.066),(.0330,.0290,.0290)),.018);d=su(d,ell(M,(.044,-.0235,.060),(.0150,.0115,.0125),rotm(y=.6)),.012);d=su(d,cone(M,(0,.014,.088),(0,-.0110,.1010),.0085,.0055),.010);d=su(d,cone(M,(.026,-.024,.080),(.049,-.024,.060),.0100,.0088),.012)
    d=sd(d,ell(M,(.076,.004,.046),(.0185,.032,.026)),.018);Q=M*np.array([1.5,1,1]);z=su(cone(Q,(.0750,-.022,.056),(.0980,-.0165,.024),.0088,.0070),cone(Q,(.0980,-.0165,.024),(.0940,-.010,-.014),.0070,.0085),.006)/1.4;d=su(d,z,.008);d=su(d,cone(M,(.052,.012,.066),(.050,-.020,.060),.0062,.0070),.008)
    d=sd(d,ell(M,(.0310,-.0010,.0880),(.0195,.0170,.0330),rotm(y=.22,z=-.12)),.005);d=sd(d,ell(M,(.0058,-.0310,.1000),(.0068,.0125,.0230),rotm(z=.20)),.003);d=su(d,cone(M,(0,-.020,.080),(0,-.044,.090),.0013,.0015),.002);d=sd(d,ell(M,(0,-.060,.030),(.026,.026,.040)),.012)
    a=np.arctan2(M[...,0],M[...,2]-.052);d=d+.0011*ss(-.052,-.060,M[...,1])*ss(-.082,-.07,M[...,1])*(.5-.5*np.cos(a*13.5));return np.maximum(d,-.0735-M[...,1])
def jawb(P):
    M=mir(P);d=ell(M,(.0520,-.050,.010),(.0056,.036,.0165),rotm(x=.12));d=su(d,ell(M,(.0560,-.0185,.0),(.0085,.0060,.0060)),.008);d=su(d,ell(M,(.0490,-.074,.012),(.0060,.0130,.0150)),.010);d=su(d,cone(M,(.0480,-.075,.016),(.0200,-.1020,.076),.0100,.0100),.012);d=su(d,cone(M,(.0200,-.1020,.076),(0,-.1030,.083),.0105,.0115),.010);d=su(d,ell(M,(0,-.111,.087),(.0155,.0070,.0080)),.008);
    for i in range(6):
        a=i/5*1.25;d=su(d,ell(M,(.0265*np.sin(a),-.0935,.0520+.0310*np.cos(a)),(.0060,.0080,.0062)),.006)
    return d
JH=(0,-.018,.0)
def jm(v):J=lambda a:rotx(v,JH,a)-v;return dict(smile=J(-.012),grin=J(.24),smirk=J(.05))
def bone_c(f):
    def g(v,n):
        w=noise(v,40)*.6+noise(v,110)*.4;C=np.tile(rgb('#e3d8bd'),(len(v),1));C=lay(C,'#a98f63',ss(.45,.85,w)*.55);return lay(C,'#4a3822',(1-ao(f,v,n))**1.3*.8)
    return g
def skT():
    V=[];F=[];C=[];N=12;L=8
    for j in(0,1):
        for s in(1,-1):
            for i in range(7):
                W=[.0082,.0066,.0074,.0070,.0070,.0092,.0090][i] if not j else [.0054,.0058,.0068,.0070,.0072,.0096,.0094][i];cum=sum(([.0082,.0066,.0074,.0070,.0070,.0092,.0090] if not j else [.0054,.0058,.0068,.0070,.0072,.0096,.0094])[:i])+W/2;R0=.0310 if not j else .0290;a=min(cum/.0325,1.75);tail=max(0,cum/.0325-1.55)*.0325;c=np.array([s*R0*np.sin(min(a,1.55)),-.0745 if not j else -.0850,.0520+.0370*np.cos(min(a,1.55))-tail*1.0-(.0025 if j else 0)]);tn=np.array([np.cos(a)*s,0,-np.sin(a)]);nn=np.array([np.sin(a)*s,0,np.cos(a)]);k=len(V);h=(.0105 if i<3 else .0082)*(.92 if j else 1);dp=.0040 if i<4 else .0052
                for l in range(L+1):
                    t=l/L*2-1;y=t*h/2+(.0018 if not j else -.0018);rw=W*.485*(1-.10*abs(t)**3)*(1-(max(0,(-t if not j else t))**8)*.35)*(.82 if (t>.6)!=bool(j) else 1);rd=dp*(1-.35*max(0,(-t if not j else t)))
                    for q in range(N):
                        b=q/N*2*np.pi;e=np.sign(np.cos(b))*abs(np.cos(b))**.6;g=np.sign(np.sin(b))*abs(np.sin(b))**.8;sc=0 if l in(0,L) else 1;V.append(c+np.array([0,y,0])+(tn*e*rw+nn*g*rd)*(sc if sc else .55));C.append((ss(-1,1,t if j else -t),j))
                for l in range(L):
                    for q in range(N):
                        o=k+l*N+q;r=k+l*N+(q+1)%N;F+=[(o,r,o+N),(r,r+N,o+N)] if s>0 else [(o,o+N,r),(r,o+N,r+N)]
                for l,o in((0,1),(L,-1)):
                    b0=k+l*N
                    for q in range(1,N-1):F.append((b0,b0+q,b0+q+1) if (o<0)==(s>0) else (b0,b0+q+1,b0+q))
    v=np.array(V);t=np.array(F);c=np.array(C,float);J=lambda a:(rotx(v,JH,a)-v)*c[:,1:2];out('c_skull_t',v,t,np.stack([c[:,0]]*4,1),dict(smile=J(-.012),grin=J(.24),smirk=J(.05)))
# ---------- write ----------
def do(k):
    if k=='tiger':head('c_tiger',cat,(-.12,-.27,-.095),(.12,.15,.19),.0030,tiger_p,lambda v:CATM.morphs(v,(.036,-.060,.108),.34));put_teeth('c_cat_t',CANT,CATM,.34)
    if k=='lion':head('c_lion',cat,(-.12,-.27,-.095),(.12,.15,.19),.0030,lion_p,lambda v:CATM.morphs(v,(.036,-.060,.108),.34))
    if k=='bear':head('c_bear',bear,(-.13,-.27,-.11),(.13,.15,.22),.0032,bear_p,lambda v:BEARM.morphs(v,(.032,-.058,.125),.32,(.042,.032,.08)));put_teeth('c_bear_t',BEART,BEARM,.32)
    if k=='wolf':head('c_wolf',wolf,(-.12,-.27,-.10),(.12,.20,.235),.0030,wolf_p,lambda v:WOLFM.morphs(v,(.025,-.047,.112),.30,(.034,.027,.08)));put_teeth('c_wolf_t',WOLFT,WOLFM,.30)
    if k=='bull':
        head('c_bull',bull,(-.19,-.27,-.105),(.19,.14,.20),.0034,bull_p,lambda v:BULLM.morphs(v,(.042,-.128,.115),.12,(.060,.026,.06)));part('c_bull_horn',horn,(-.23,.05,-.04),(.23,.27,.08),.0040,horn_c)
    if k=='eagle':head('c_eagle',eag,(-.11,-.27,-.10),(.11,.11,.20),.0026,eag_p,lambda v:EAGM.morphs(v,(.034,-.030,.060),.15,(.040,.027,.05),.003))
    if k=='shark':
        head('c_shark',shark,(-.12,-.27,-.115),(.12,.11,.245),.0032,shark_p,lambda v:SHM.morphs(v,(.060,-.050,.075),.16,(.066,.034,.07),.005));put_teeth('c_shark_t',sharkT(),SHM,.16);part('c_shark_fin',fin,(-.02,.04,-.13),(.02,.20,.05),.0028,lambda v,n:lay(np.tile(rgb('#4a545c'),(len(v),1)),'#2f363b',ss(.10,.18,v[:,1])))
    if k=='alien':head('c_alien',alien,(-.11,-.27,-.12),(.11,.18,.12),.0032,alien_p,lambda v:ALM.morphs(v,(.017,-.078,.080),.14,(.040,.040,.06),.0035));part('c_alien_eye',alien_eye,(-.09,-.04,.04),(.09,.04,.12),.0030)
    if k=='skull':part('c_skull',skull,(-.09,-.09,-.115),(.09,.135,.12),.0026,bone_c(skull));part('c_skull_jaw',jawb,(-.08,-.13,-.02),(.08,.0,.11),.0026,bone_c(jawb),jm);skT()
if __name__=='__main__':
    for k in sys.argv[1:] or ['tiger','lion','bear','wolf','bull','eagle','shark','alien','skull']:do(k)
