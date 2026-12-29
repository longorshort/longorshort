import numpy as np,gzip,json,os
from functools import lru_cache
from pack import load
R='/home/user/mh/an/anny/data/mpfb2/targets/'
BM,BA=load('base.pack');V=BA['positions'].reshape(-1,3).astype(float);N=len(V)
@lru_cache(None)
def T(p):
    d=np.zeros((N,3))
    for L in gzip.open(R+p+'.target.gz','rt'):
        if L.strip() and L[0] not in '#"':
            a=L.split();d[int(a[0])]=[float(q) for q in a[1:4]]
    return d
def ident(eth,sex,muscle=.5,weight=.5,extra=()):
    v=V.copy()
    for e,w in eth.items():
        for s,g in sex.items():v+=T(f'macrodetails/{e}-{s}-young')*w*g
    mus={'averagemuscle':1-abs(muscle-.5)*2,'maxmuscle':max(0,muscle*2-1),'minmuscle':max(0,1-muscle*2)};wei={'averageweight':1-abs(weight-.5)*2,'maxweight':max(0,weight*2-1),'minweight':max(0,1-weight*2)}
    for s,g in sex.items():
        for m,a in mus.items():
            for w,b in wei.items():
                if a*b*g>1e-6:v+=T(f'macrodetails/universal-{s}-young-{m}-{w}')*a*b*g
    for p,w in extra:
        for q in ([p.replace('*-','l-'),p.replace('*-','r-')] if '*-' in p else [p]):v+=T(q)*w
    return v
def fit(name,v):
    m,a=load('proxies/'+name+'.pack');r=a['refs'].reshape(-1,3);w=a['weights'].reshape(-1,3,1);o=a['offsets'].reshape(-1,3)
    s=np.array([1. if e is None else abs(v[e[0],i]-v[e[1],i])/e[2] for i,e in enumerate(m['scale'])])
    return m,a,(v[r]*w).sum(1)+o*s
def tris(a,skip=None):
    out=[];uvi=[];k=0;f=a['faceVerts'];u=a['faceUVs']
    for n in a['faceSizes'].tolist():
        q=f[k:k+n];t=u[k:k+n];k+=n
        if skip is not None and any(i in skip for i in q):continue
        if len(q)==4 and q[3]==q[0]:q=q[:3];t=t[:3]
        for i in range(1,len(q)-1):out.append((q[0],q[i],q[i+1]));uvi.append((t[0],t[i],t[i+1]))
    return np.array(out),np.array(uvi)
