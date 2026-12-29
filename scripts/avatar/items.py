
from bake import *
U='expression/units/caucasian/'
E={'blink':[('eye-left-closure',1),('eye-right-closure',1)],
 'smile':[('mouth-corner-puller',.55),('eye-left-slit',.18),('eye-right-slit',.18)],
 'grin':[('mouth-corner-puller',.9),('mouth-part-later',.55),('mouth-upward-retraction',.35),('mouth-open',.12),('eye-left-slit',.35),('eye-right-slit',.35)],
 'cool':[('eye-left-slit',.45),('eye-right-slit',.45),('eyebrows-left-down',.25),('eyebrows-right-down',.25),('mouth-corner-puller',.12)],
 'smirk':[('mouth-corner-puller',.8),('eyebrows-left-up',.45)],
 'brow':[('eyebrows-left-up',.7),('eyebrows-right-up',.7),('eyebrows-left-inner-up',.3),('eyebrows-right-inner-up',.3)]}
def ex(n):
    d=np.zeros((N,3))
    for t,w in E[n]:
        q=T(U+t)*w
        if n=='smirk' and 'mouth' in t:q=q*np.clip(.5+V[:,0:1]/.35,0.05,1)
        d+=q
    return d
EX={n:ex(n) for n in E}
def mbody(n):return lambda k:EX[n]
def mprox(name,n):
    m,a=load('proxies/'+name+'.pack');r=a['refs'].reshape(-1,3);w=a['weights'].reshape(-1,3,1);return lambda k:(EX[n][r]*w).sum(1)
fv=BA['faceVerts'].reshape(-1,4).astype(int);fu=BA['faceUVs'].reshape(-1,4).astype(int);BUV=BA['uvs'].reshape(-1,2).astype(float)
R0=rest(P[0]);bi=B.index
def tri4(sel):
    t=[];u=[]
    for q,w in zip(fv[sel],fu[sel]):
        t.append(q[[0,1,2]]);u.append(w[[0,1,2]])
        if q[3]!=q[0]:t.append(q[[0,2,3]]);u.append(w[[0,2,3]])
    return np.array(t),np.array(u)
def armT(p,R=R0):
    """0 at the shoulder, 1 at the elbow, 2 at the wrist"""
    s=np.where(p[:,0]>0,1,-1);o=np.zeros(len(p))
    for sg,S in((1,'L'),(-1,'R')):
        a,b,c=R[bi('uarm'+S)],R[bi('farm'+S)],R[bi('hand'+S)];i=s==sg;d=b-a;L=np.linalg.norm(d);t=(p[i]-a)@d/L/L;d2=c-b;L2=np.linalg.norm(d2);t2=1+(p[i]-b)@d2/L2/L2;o[i]=np.where(t<1,t,np.maximum(t2,1))
    return o
if __name__=='__main__':
    only=sys.argv[1:]
    def go(n):return not only or n in only
    v0=P[0];arm=W[:,[i for i,b in enumerate(B) if b[:4] in('uarm','farm','wris','hand') or (b[0]=='f' and b[1].isdigit())]].sum(1)
    if go('body'):
        at=armT(v0);ny=R0[bi('neck')][1];print('neck y',ny,'chest',R0[bi('chest')][1])
        Z=np.full(len(fv),-1)
        for i,q in enumerate(fv):
            if q.max()>=13380:continue
            y=v0[q,1];
            if arm[q].min()>.6:
                a=at[q].min();Z[i]=1 if a>1.72 else 2 if a>.30 else -1
            elif y.min()>4.2 and abs(v0[q,0]).max()<1.5:Z[i]=0
        n=normals(v0,tri4(np.where(fv.max(1)<13380)[0])[0]);hid=np.clip((ny+.15-v0[:,1])/.5,0,1)*(arm<.3)
        t=[];u=[];z=[]
        for g in(0,1,2):a,b=tri4(np.where(Z==g)[0]);t.append(a);u.append(b);z+=[g]*len(a)
        ps=[v-n*(.07*hid)[:,None] for v in P]
        save('body',ps,np.concatenate(t),np.concatenate(u),BUV,W,z,{k:mbody(k) for k in E})
        json.dump(dict(bones=B,rest=[tf(k,rest(P[k])).round(5).tolist() for k in range(7)],tips=[tf(k,tips(P[k])).round(5).tolist() for k in range(7)]),open(OUT+'rig.json','w'),separators=(',',':'))
    if go('scalp'):
        n=normals(v0,tri4(np.where(fv.max(1)<13380)[0])[0]);im=np.asarray(Image.open(TX+'skin_young_caucasian_male.jpg').convert('L').resize((1024,1024),Image.LANCZOS)).astype(float);ib=np.asarray(Image.open(TX+'skin_young_caucasian_male_bare.jpg').convert('L').resize((1024,1024),Image.LANCZOS)).astype(float)
        a=np.clip((ib-im-6)/70,0,1);yy,xx=np.mgrid[0:1024,0:1024];a[(xx<630)]=0
        Image.fromarray((a*255).astype('u1')).save('/tmp/scalp.png')
        uvc=lambda q:a[np.clip(((1-BUV[q,1])*1023).astype(int),0,1023),np.clip((BUV[q,0]*1023).astype(int),0,1023)]
        sel=[i for i,(q,w) in enumerate(zip(fv,fu)) if q.max()<13380 and v0[q,1].min()>6.6 and uvc(w).max()>.05]
        t,u=tri4(np.array(sel));save('scalp',[v+n*.025 for v in P],t,u,BUV,W);
        from scipy.ndimage import gaussian_filter as GF
        b=np.clip(a*2.2,0,1);b=np.clip(.55*b+.75*np.clip(GF(b,5)*1.5,0,1)*(.75+.5*np.random.default_rng(3).random(b.shape)),0,1);Image.fromarray((b*255).astype('u1')).convert('RGB').save(OUT+'scalp.webp',quality=88)
    def P_(name,out,zone=None,mor=None,edit=None,ww=None):
        o=proxy(name)
        if ww is not None:o['w']=ww(o)
        if edit:o=edit(o)
        save(out,o['ps'],o['t'],o['u'],o['uv'],o['w'],o.get('z'),{k:mprox(name,k) for k in mor} if mor else None)
    if go('eyes'):
        def ww(o):
            w=np.zeros((len(o['ps'][0]),len(B)));x=o['ps'][0][:,0];w[x>0,bi('eyeL')]=1;w[x<=0,bi('eyeR')]=1;return w
        def cz(o):
            al=np.asarray(Image.open(TX+'eyes_brown.png').convert('RGBA').resize((1024,1024)))[...,3];c=o['uv'][o['u']].mean(1);o['z']=(al[np.clip(((1-c[:,1])*1023).astype(int),0,1023),np.clip((c[:,0]*1023).astype(int),0,1023)]<128).astype(int);print('cornea',o['z'].sum());return o
        P_('eyes_high-poly','eyes',ww=ww,edit=cz)
    hw=lambda o:np.eye(len(B))[np.full(len(o['ps'][0]),bi('head'))]
    if go('teeth'):P_('teeth_teeth_base','teeth',mor=['grin'],ww=hw)
    if go('lash'):P_('eyelashes_eyelashes02','lashm',mor=list(E),ww=hw);P_('eyelashes_eyelashes01','lashf',mor=list(E),ww=hw)
    if go('brow'):P_('eyebrows_eyebrow001','browm',mor=list(E),ww=hw);P_('eyebrows_eyebrow010','browf',mor=list(E),ww=hw)
    hy=R0[bi('eyeL')][1]
    def hz(o):
        p=o['ps'][0];c=p[o['t']].mean(1);o['z']=((c[:,1]-hy)>.62-.25*np.clip(-c[:,2]/1.0,0,1)).astype(int);return o
    for a,b in(('short02','short'),('short04','crop'),('short03','swept'),('afro01','afro'),('long01','long'),('rehmanpolanski_hair_bun_brown','bun'),('ponytail01','pony')):
        if go('h_'+b):P_('hair_'+a,'h_'+b,edit=hz)
    def tuck(o):
        n0=normals(o['ps'][0],o['t']);y=tf(0,o['ps'][0])[:,1];k=np.clip((y-.93)/.045,0,1)
        for i in range(7):o['ps'][i]=o['ps'][i]-normals(o['ps'][i],o['t'])*(k*.024/NM[i][0])[:,None]
        return o
    def part(big):
        def f(o):
            ids,c=np.unique(o['r'][o['t'][:,0]],return_counts=True);ids=ids[np.argsort(-c)];y=[o['ps'][0][o['r']==i,1].max() for i in ids]
            top=[i for i,q in zip(ids,y) if (q>3)];k=np.isin(o['r'][o['t'][:,0]],top)
            return sub(o,k if big=='top' else ~k)
        return f
    def sleeve(o,t0):
        p=o['ps'][0];at=armT(p);a=o['w'][:,[i for i,b in enumerate(B) if b[:4] in('uarm','farm','wris','hand')]].sum(1);bad=(a>.5)&(at>t0);return sub(o,~bad[o['t']].any(1))
    def bright(o,tx,th,y0=2.2):
        im=np.asarray(Image.open(TX+tx).convert('RGB').resize((1024,1024))).astype(float).max(2);c=o['uv'][o['u']].mean(1);b=im[np.clip(((1-c[:,1])*1023).astype(int),0,1023),np.clip((c[:,0]*1023).astype(int),0,1023)];o['z']=(b>th).astype(int);return o
    g=lambda n:go('t_'+n) or go('t')
    if g('tee'):P_('outfit_male_casualsuit06','t_tee',edit=part('top'))
    ax=[i for i,b in enumerate(B) if b[:4] in('uarm','farm','wris','hand')]
    def slz(o):
        w=o['w'][:,ax].sum(1);o['z']=(w[o['t']].mean(1)>.42).astype(int);return o
    if g('crew'):P_('outfit_male_casualsuit02','t_crew',edit=lambda o:slz(part('top')(o)))
    def subdiv(o):
        t=o['t'];u=o['u'];n=len(o['ps'][0]);m={};mu={};A=[];Au=[]
        def mid(d,L,n0,a,b):
            k=(min(a,b),max(a,b))
            if k not in d:d[k]=n0+len(L);L.append(k)
            return d[k]
        nt=[];nu=[];nU=len(o['uv'])
        for q,w in zip(t.tolist(),u.tolist()):
            e=[mid(m,A,n,q[i],q[(i+1)%3]) for i in range(3)];f=[mid(mu,Au,nU,w[i],w[(i+1)%3]) for i in range(3)]
            for a,b in(((q[0],e[0],e[2]),(w[0],f[0],f[2])),((e[0],q[1],e[1]),(f[0],w[1],f[1])),((e[2],e[1],q[2]),(f[2],f[1],w[2])),((e[0],e[1],e[2]),(f[0],f[1],f[2]))):nt.append(a);nu.append(b)
        A=np.array(A);Au=np.array(Au);c=lambda x,K:np.concatenate([x,(x[K[:,0]]+x[K[:,1]])/2])
        return dict(ps=[c(p,A) for p in o['ps']],w=c(o['w'],A),uv=c(o['uv'],Au),t=np.array(nt),u=np.array(nu))
    def compact(o):
        i=np.unique(o['t']);r=np.full(len(o['ps'][0]),-1);r[i]=range(len(i));return dict(ps=[p[i] for p in o['ps']],w=o['w'][i],uv=o['uv'],t=r[o['t']],u=o['u'])
    def shell(fn,keep,lv=2):
        o=slz(part('top')(proxy('outfit_male_casualsuit02')));o=sub(o,o['z']==0)
        if keep is not None:o=sub(o,keep(tf(0,o['ps'][0])[o['t']]))
        o=compact(o)
        for _ in range(lv):o=subdiv(o)
        # one shared profile, measured on the first person, so every size gets the same quilting
        p0=tf(0,o['ps'][0]);d=fn(p0,o)
        for k in range(7):
            n=normals(o['ps'][k],o['t']);
            for _ in range(3):
                q=np.zeros_like(n);c=np.zeros(len(n));
                for a,b in((0,1),(1,2),(2,0)):np.add.at(q,o['t'][:,a],n[o['t'][:,b]]);np.add.at(q,o['t'][:,b],n[o['t'][:,a]])
                n=q/np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9)
            o['ps'][k]=o['ps'][k]+n*(d/NM[k][0])[:,None]
        return o
    if g('vest'):
        def q(p,o):
            y=(p[:,1]-.98)/.070;return .010+.017*np.abs(np.sin(y*np.pi))**.55*(1-np.exp(-(p[:,0]/.012)**2)*(p[:,2]>0))
        o=shell(q,None);save('t_vest',o['ps'],o['t'],o['u'],o['uv'],o['w'])
    if g('plate'):
        def ed(o):  # distance from the open edge, for a rolled border
            t=o['t'];e={}
            for a,b in((0,1),(1,2),(2,0)):
                for x,y in t[:,[a,b]].tolist():k=(min(x,y),max(x,y));e[k]=e.get(k,0)+1
            bd=np.array(sorted({v for k,c in e.items() if c==1 for v in k}));p=tf(0,o['ps'][0]);return np.sqrt(((p[:,None]-p[bd][None])**2).sum(2)).min(1)
        def q(p,o):
            d=np.clip(ed(o)/.022,0,1);return .008+.016*np.sqrt(1-(1-d)**2)
        o=shell(q,lambda c:(c[:,:,1].min(1)>1.13)&(c[:,:,1].max(1)<1.47)&(np.abs(c[:,:,0]).max(1)<.17)&(np.abs(c[:,:,0]).min(1)>.004));save('t_plate',o['ps'],o['t'],o['u'],o['uv'],o['w'])
        def q2(p,o):
            y=(p[:,1]-.98)/.05;return .008+.008*np.abs(np.sin(y*np.pi))**.4
        o=shell(q2,lambda c:(c[:,:,1].max(1)<1.17)&(c[:,:,1].min(1)>.93));save('t_abs',o['ps'],o['t'],o['u'],o['uv'],o['w'])
    def shirt(o):
        # one connected piece: split at the belt by the texture islands
        c=o['uv'][o['u']].mean(1);y=o['ps'][0][o['t']][:,:,1].mean(1);tr=(c[:,0]>.34)&(c[:,0]<.72);return o,tr
    if g('shirt') or go('p_denim'):
        o=proxy('outfit_male_casualsuit01');o,tr=shirt(o);s_=sub(o,~tr);j_=sub(o,tr);yy=o['ps'][0][:,1]
        print('shirt tris',(~tr).sum(),'y',yy[s_['t']].min(),'jeans',tr.sum(),yy[j_['t']].min(),yy[j_['t']].max())
        save('t_shirt',s_['ps'],s_['t'],s_['u'],s_['uv'],s_['w']);q=sleeve(s_,.72);save('t_polo',q['ps'],q['t'],q['u'],q['uv'],q['w'])
        j_=tuck(j_);save('p_denim',j_['ps'],j_['t'],j_['u'],j_['uv'],j_['w'])
    if g('field'):
        def f(o):
            o=part('top')(o);r=o['r'][o['t'][:,0]];ids,c=np.unique(r,return_counts=True);o['z']=(r!=ids[c.argmax()]).astype(int);return o
        P_('outfit_male_casualsuit05','t_field',edit=f)
    if g('suit'):P_('outfit_male_elegantsuit01','t_suit',edit=lambda o:bright(part('top')(o),'outfit_male_elegantsuit01.jpg',95))
    if g('tux'):P_('outfit_toigo_suit_with_jacket_and_bowtie','t_tux',edit=lambda o:(lambda q:(q.__setitem__('z',(q['uv'][q['u']].mean(1)[:,0]>.74).astype(int)+((q['uv'][q['u']].mean(1)[:,0]>.8)&(q['uv'][q['u']].mean(1)[:,1]<.78)&(q['uv'][q['u']].mean(1)[:,1]>.5)).astype(int)),q)[1])(part('top')(o)))
    if go('p'):P_('outfit_male_casualsuit06','p_jeans',edit=lambda o:tuck(part('bot')(o)));P_('outfit_male_elegantsuit01','p_slacks',edit=lambda o:tuck(part('bot')(o)));P_('outfit_toigo_suit_with_jacket_and_bowtie','p_wool',edit=lambda o:tuck(part('bot')(o)))
    if go('s'):
        for a,b in(('01','derby'),('02','trainer'),('03','loafer'),('05','runner')):P_('shoes_shoes'+a,'s_'+b)
