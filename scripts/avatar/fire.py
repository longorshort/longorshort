"""Bakes av/fire.webp: a looping strip of flames that tiles sideways, used under the player cards (skin.css, .pcf).
Run: python3 scripts/avatar/fire.py   Needs numpy and Pillow."""
import numpy as np
from PIL import Image
W,H,N=256,96,24
rs=np.random.RandomState(11)
def noise(x,y,t,px,py,pt,g):
    """value noise on a lattice that repeats every px, py, pt cells"""
    xi,yi,ti=[np.floor(v).astype(int) for v in(x,y,t)];f=[v-np.floor(v) for v in(x,y,t)];s=[q*q*q*(q*(q*6-15)+10) for q in f];o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                w=(s[0] if a else 1-s[0])*(s[1] if b else 1-s[1])*(s[2] if c else 1-s[2])
                o=o+w*g[(xi+a)%px,(yi+b)%py,(ti+c)%pt]
    return o
G=[rs.rand(64,64,8) for _ in range(4)]
u,v=np.meshgrid(np.arange(W)/W,1-(np.arange(H)+.5)/H)   # v: 0 at the base, 1 at the tips
out=Image.new('RGBA',(W,H*N))
for k in range(N):
    p=k/N
    wx=noise(u*6,v*2.2-p*4,np.full_like(u,p*2),6,4,2,G[3])-.5
    n=0;amp=0
    for i,(cx,cy,sp,a) in enumerate([(14,1.3,3,.55),(28,2.4,5,.30),(52,4.0,8,.15)]):
        py=sp
        n=n+a*noise((u+wx*.055*(.3+v))*cx,v*cy-p*sp,np.full_like(u,p*2),cx,py,2,G[i]);amp+=a
    n/=amp
    big=noise(u*5,v*0+.5,np.full_like(u,p*2),5,4,2,G[2])          # some tongues stand taller than others
    n=np.clip((n-.5)*1.9+.5,0,1)                                       # deeper gaps between the tongues
    heat=n*(.62+.5*v)+.30*(1-v)**3-v*(.98-.42*big)-.10
    heat=np.clip(heat,0,1)*np.clip((1-v)*6,0,1)
    a=np.clip(heat*4.6,0,1)
    h=np.clip(heat*1.5,0,1)
    st=np.array([0,.22,.45,.72,1.0]);cols=np.array([[150,16,4],[236,58,6],[255,128,14],[255,206,64],[255,250,214]],float)
    rgb=np.stack([np.interp(h,st,cols[:,c]) for c in range(3)],-1)
    im=np.concatenate([rgb,(a*255)[...,None]],-1).astype(np.uint8)
    out.paste(Image.fromarray(im,'RGBA'),(0,k*H))
out.save('av/fire.webp',quality=72,method=6,alpha_quality=70)
