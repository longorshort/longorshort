import sys,struct,json,os,warnings,numpy as np
from PIL import Image
warnings.filterwarnings('ignore')
from ident import *
OUT='/home/user/longorshort/av/';os.makedirs(OUT,exist_ok=True)
TX='/home/user/mhx/np/a/package/assets/textures/'
# ---------- the seven men ----------
M,F={'male':1},{'female':1}
P=[ident({'caucasian':.85,'asian':.1,'african':.05},M,.66,.44,[('head/head-oval',.5),('nose/nose-point-up',.2)]),
   ident({'caucasian':.95,'african':.05},M,.80,.60,[('head/head-fat-incr',.45),('head/head-square',.9),('chin/chin-width-incr',.7),('chin/chin-prominent-incr',.4),('nose/nose-hump-incr',.45),('nose/nose-scale-horiz-incr',.3),('cheek/*-cheek-volume-incr',.3),('neck/neck-scale-horiz-incr',.35)]),
   ident({'african':.8,'caucasian':.2},M,.70,.46,[('head/head-diamond',.6),('nose/nose-scale-horiz-incr',.5),('mouth/mouth-scale-horiz-incr',.4),('chin/chin-height-incr',.35)]),
   ident({'african':.75,'caucasian':.25},M,.76,.54,[('head/head-round',1.),('head/head-fat-incr',.35),('chin/chin-width-incr',.35),('nose/nose-scale-vert-decr',.3),('nose/nose-point-width-decr',.3),('cheek/*-cheek-bones-incr',.4),('ears/*-ear-scale-decr',.3)]),
   ident({'asian':.8,'caucasian':.2},M,.62,.44,[('head/head-invertedtriangular',.8),('chin/chin-width-decr',.5),('eyes/*-eye-scale-incr',.3),('nose/nose-scale-horiz-decr',.3)]),
   ident({'asian':.9,'african':.1},M,.72,.52,[('head/head-rectangular',1.),('mouth/mouth-scale-horiz-decr',.3),('chin/chin-height-incr',.3),('cheek/*-cheek-bones-incr',.5),('nose/nose-scale-horiz-incr',.35),('eyes/*-eye-height2-decr',.25)]),
   ident({'caucasian':.4,'asian':.3,'african':.3},M,.74,.52,[('head/head-square',.7),('chin/chin-cleft-incr',.8),('chin/chin-bones-incr',.7),('nose/nose-curve-convex',.6),('nose/nose-scale-vert-incr',.4),('forehead/forehead-trans-backward',.3)])]
# ---------- bones ----------
names=[b['name'] for b in BM['bones']]
SD=['clav','uarm','farm','wrist','hand']+[f'f{i}{j}' for i in range(1,6) for j in range(1,4)]+['thigh','shin','foot']
B=['root','spine','chest','neck','head']+[s+'L' for s in SD]+[s+'R' for s in SD]
def cb(n):
    if n[-2:] in('.L','.R') :
        s=n[-1];k=n[:-2]
        if k.startswith('finger'):return 'f'+k[6]+k[8]+s
        for a,b in(('clavicle','clav'),('shoulder01','clav'),('upperarm','uarm'),('lowerarm01','farm'),('lowerarm02','wrist'),('wrist','hand'),('metacarpal','hand'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','foot'),('pelvis','root'),('breast','chest')):
            if k.startswith(a):return b if b in('root','chest') else b+s
    if n in('root','spine05'):return 'root'
    if n in('spine04','spine03'):return 'spine'
    if n in('spine02','spine01'):return 'chest'
    if n in('neck01','neck02'):return 'neck'
    return 'head'
B+=['eyeL','eyeR']
cmap=np.array([B.index(cb(n)) for n in names])
W=np.zeros((N,len(B)))
o=BA['wOff'];wb=BA['wBone'];wv=BA['wVal']
vi=np.repeat(np.arange(N),np.diff(o.astype(int)));np.add.at(W,(vi,cmap[wb]),wv);W/=np.maximum(W.sum(1,keepdims=True),1e-9)
J=BM['joints'];bh={b['name']:(b['head'],b['tail']) for b in BM['bones']}
jp=lambda v,n,t=0:v[J[bh[n][t]]].mean(0)
def rest(v):
    r=[jp(v,'root'),jp(v,'spine04'),jp(v,'spine02'),jp(v,'neck01'),jp(v,'head')]
    for s in 'LR':
        r+=[jp(v,'clavicle.'+s),jp(v,'upperarm01.'+s),jp(v,'lowerarm01.'+s),jp(v,'lowerarm02.'+s),jp(v,'wrist.'+s)]
        r+=[jp(v,f'finger{i}-{j}.{s}') for i in range(1,6) for j in range(1,4)]
        r+=[jp(v,'upperleg01.'+s),jp(v,'lowerleg01.'+s),jp(v,'foot.'+s)]
    e=eyeP(v);r+=[e[e[:,0]>0].mean(0),e[e[:,0]<0].mean(0)]
    return np.array(r)
def eyeP(v):return fit('eyes_high-poly',v)[2]
def tips(v):return np.array([jp(v,f'finger{i}-3.{s}',1) for s in 'LR' for i in range(1,6)])
eye=[fit('eyes_high-poly',v)[2] for v in P]
def norm(k):
    v=P[k];e=eye[k];s=1.70/(e[:,1].mean()-v[:13380,1].min()+.18);return s,np.array([0,v[:13380,1].min()-.18,0])
NM=[norm(k) for k in range(7)]
for k in range(7):print(k+1,'scale %.4f'%NM[k][0],'top %.3f'%((P[k][:13380,1].max()-NM[k][1][1])*NM[k][0]))
tf=lambda k,p:(p-NM[k][1])*NM[k][0]
def normals(p,t):
    n=np.zeros_like(p);f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in range(3):np.add.at(n,t[:,i],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def pad(b):return b+b'\0'*(-len(b)%4)
def write(fn,meta,arrs):
    h=[];d=b''
    for n,a in arrs.items():h.append([n,a.dtype.str[1:],len(d),a.size]);d+=pad(a.tobytes())
    j=pad(json.dumps(dict(meta,a=h),separators=(',',':')).encode()+b' '*3)
    j=j.replace(b'\0',b' ');open(OUT+fn,'wb').write(struct.pack('<I',len(j))+j+d);return len(d)
def save(name,ps,t,u,uv,w,zone=None,morph=None,meta={}):
    zone=np.zeros(len(t),int) if zone is None else np.asarray(zone);od=np.argsort(zone,kind='stable');t=t[od];u=u[od];zone=zone[od]
    meta=dict(meta,g=[[int(np.where(zone==q)[0][0])*3,int((zone==q).sum())*3,int(q)] for q in sorted(set(zone.tolist()))])
    """ps: 7 position sets, t: triangles, u: uv triangles, zone per triangle"""
    z=zone
    key=np.stack([t.ravel(),u.ravel(),np.repeat(z,3)],1);q,ix=np.unique(key,axis=0,return_inverse=True);ix=ix.ravel()
    # vertex order by first use keeps the file compressible
    V0=q[:,0];top=np.argsort(-w[V0],axis=1)[:,:4];tw=np.take_along_axis(w[V0],top,1);tw/=tw.sum(1,keepdims=True);b=np.round(tw*255).astype(int);b[:,0]+=255-b.sum(1)
    top[b==0]=0
    A=dict(i=ix.astype('<u2'),uv=np.clip(np.round(uv[q[:,1]]*65535),0,65535).astype('<u2'),si=top.astype('u1'),sw=b.astype('u1'))
    mt=dict(meta,n=len(q));size=0
    if len(q)>65535:raise SystemExit(name+' too big')
    size+=write(name+'.bin',mt,A)
    for k in range(7):
        p=tf(k,ps[k]);nn=normals(p,t);c=(p.max(0)+p.min(0))/2;m=abs(p-c).max()/32767
        a=dict(p=np.round((p[V0]-c)/m).astype('<i2'),n=np.pad(np.round(nn[V0]*127),((0,0),(0,1))).astype('i1'));mm=dict(c=c.round(6).tolist(),m=float(m))
        if morph:
            for g,d in morph.items():
                dd=d(k)[V0]*NM[k][0];I=np.where(np.linalg.norm(dd,axis=1)>2e-5)[0];s=abs(dd).max()/127 if len(I) else 1;a['mi_'+g]=I.astype('<u2');a['md_'+g]=np.round(dd[I]/s).astype('i1');mm['s_'+g]=float(s)
        size+=write(f'{name}.{k+1}.bin',mm,a)
    print(name,len(q),'verts',len(t),'tris',size//1024,'KB')
def comps(t,n):
    par=np.arange(n)
    def f(x):
        while par[x]!=x:par[x]=par[par[x]];x=par[x]
        return x
    for a,b,c in t.tolist():
        r=f(a);par[f(b)]=r;par[f(c)]=r
    r=np.array([f(i) for i in range(n)]);return r
def proxy(name):
    m,a=load('proxies/'+name+'.pack');r=a['refs'].reshape(-1,3);ww=a['weights'].reshape(-1,3)
    ps=[fit(name,v)[2] for v in P];t,u=tris(a);w=np.einsum('ij,ijk->ik',ww,W[r]);w=np.maximum(w,0);w/=w.sum(1,keepdims=True)
    return dict(ps=ps,t=t,u=u,uv=a['uvs'].reshape(-1,2).astype(float),w=w,r=comps(t,len(r)))
def sub(o,keep):
    q=dict(o);q['t']=o['t'][keep];q['u']=o['u'][keep]
    if 'z' in o:q['z']=o['z'][keep]
    return q
# ---------- textures ----------
def gray(src,out,size=1024,lift=None,gain=1,fmt='webp',q=82,alpha=False):
    im=Image.open(TX+src)
    if im.mode=='P':im=im.convert('RGBA')
    im=im.resize((size,size),Image.LANCZOS);im.save(OUT+out+'.webp',quality=q,method=6)
