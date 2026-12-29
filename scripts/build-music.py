# Writes the site's background music: two stems of the same 32 bar loop (numpy + ffmpeg).
# menu.mp3 is the calm bed, match.mp3 is the layer that fades in on top during games.
# Everything is written into a circular buffer, so the loop has no seam. The files carry
# half a second of the loop on each side, and music.js loops the part between.
import numpy as np, subprocess, os, sys, time
SR=44100;BARS=32;N=2**14*225;BEAT=N/SR/BARS/4;R=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
def mk():return np.zeros((2,N))
def add(b,t,x,g=1,pan=0):
    i=int(round(t*SR))%N;l=np.cos((pan+1)*np.pi/4)*g*1.414;r=np.sin((pan+1)*np.pi/4)*g*1.414
    if x.ndim==1:x=np.stack([x*l,x*r])
    else:x=x*g
    n=x.shape[1];k=min(n,N-i);b[:,i:i+k]+=x[:,:k]
    if n>k:b[:,:n-k]+=x[:,k:]
def filt(x,lo=None,hi=None,o=2):
    F=np.fft.rfft(x);w=np.fft.rfftfreq(x.shape[-1],1/SR)
    if hi:F*=1/np.sqrt(1+(w/hi)**(2*o))
    if lo:F*=1/np.sqrt(1+(lo/np.maximum(w,1e-6))**(2*o))
    return np.fft.irfft(F,x.shape[-1])
from functools import lru_cache
@lru_cache(None)
def kick0(p):return kick(p)
def saw(fr,n,ph=0,cut=3000):
    t=np.arange(n)/SR;y=np.zeros(n);k=1
    while k*fr<min(cut*2.2,16000) and k<60:
        y+=np.sin(2*np.pi*k*fr*t+ph*k)/k/np.sqrt(1+(k*fr/cut)**4);k+=1
    return y*.6
@lru_cache(None)
def plk(m,n,cut):return saw(f(m),n,0,cut)
def adsr(n,a,r,s=1,d=0):
    e=np.ones(n)*s;A=max(1,int(a*SR));Q=max(1,int(r*SR));A=min(A,n);Q=min(Q,n)
    if d:t=np.arange(n)/SR;e=s+(1-s)*np.exp(-t/d)
    e[:A]*=np.linspace(0,1,A)**1.5;e[-Q:]*=np.linspace(1,0,Q)**1.5;return e
def reverb(x,sec,wet,lo=250,hi=5200):
    n=int(sec*3*SR);t=np.arange(n)/SR;out=[]
    for c in range(2):
        ir=np.random.default_rng(20+c).standard_normal(n)*np.exp(-t/sec*2.2);ir[:int(.012*SR)]*=.1;ir=filt(ir,lo,hi);ir/=np.sqrt((ir**2).sum());b=np.zeros(N);b[:n]=ir[:N]
        out.append(np.fft.irfft(np.fft.rfft(x[c])*np.fft.rfft(b),N))
    return x+wet*np.stack(out)
def delay(x,t,fb,wet):
    o=x.copy();g=wet
    for k in range(1,6):
        y=np.roll(x,int(k*t*SR),axis=1);y=y[::-1] if k%2 else y;o+=filt(y,300,3800)*g;g*=fb
    return o
# D minor: Dm9, Bbmaj9, Fmaj7, C6/9, then Gm9, Dm9/F, Bbmaj9, Asus-A7
CH=[(38,[53,57,60,64]),(34,[53,57,60,62]),(41,[52,57,60,67]),(36,[52,55,57,62]),(31,[53,58,62,69]),(41,[52,57,62,65]),(34,[53,57,60,65]),(33,[52,55,58,62])]
bar=4*BEAT;chord=lambda b:CH[(b//2)%8] if b<16 else CH[[0,1,4,7,0,2,6,7][(b//2)%8]]
pad=mk();keys=mk();bass=mk();dr=mk();duck=np.ones(N)
for b in range(0,BARS,2):
    ro,ns=chord(b);n=int(2*bar*SR+.9*SR)
    for j,m in enumerate(ns):
        for d in(-.07,.06,.13):
            add(pad,b*bar,saw(f(m+d),n,R.random()*6,900+260*np.sin(b))*adsr(n,.7,1.1),.045,(j-1.5)*.45+d)
    for bb,hits in((b,(0,1.5,2.75)),(b+1,(.5,2,3.25))):
        for k,h in enumerate(hits):
            t=np.arange(int(1.9*SR))/SR
            for j,m in enumerate(ns if k!=1 else ns[1:]):
                q=f(m);x=np.sin(2*np.pi*q*t+1.5*np.exp(-t*5)*np.sin(2*np.pi*q*2*t)+.22*np.exp(-t*16)*np.sin(2*np.pi*q*14*t))*np.exp(-t*2.3);x[:80]*=np.linspace(0,1,80)
                add(keys,bb*bar+(h+.012*j)*BEAT+R.normal(0,.004),x,(.075 if k==0 else .05),(j-1.5)*.3)
    for bb in(b,b+1):
        for h,l,o in((0,1.4,0),(1.75,.6,0),(2.5,1.2,0 if bb%2==0 else 7)):
            n=int(l*BEAT*SR);t=np.arange(n)/SR;q=f(ro+o);x=(np.sin(2*np.pi*q*t)+.28*np.sin(4*np.pi*q*t)+.10*np.sin(6*np.pi*q*t))*adsr(n,.012,.09,.75,.4);add(bass,bb*bar+h*BEAT,np.tanh(x*1.3),.30)
def kick(p=1):
    t=np.arange(int(.38*SR))/SR;return np.tanh(np.sin(2*np.pi*(47*t+ (105*p)*(1-np.exp(-t*34))/34))*np.exp(-t*9.5)*1.7)+.12*np.exp(-t*420)
def nz(d,lo,hi,dec):
    n=int(d*SR);return filt(R.standard_normal(n),lo,hi)*np.exp(-np.arange(n)/SR*dec)
def snare(b=1):
    t=np.arange(int(.26*SR))/SR;return np.sin(2*np.pi*188*t)*np.exp(-t*26)*.5+nz(.26,1300,7600*b,17)*.55
for b in range(BARS):
    sw=.05
    for h in((0,2.5) if b%2==0 else(0,1.75,2.5)):
        add(dr,(b*4+h)*BEAT,kick(),.42);i=int((b*4+h)*BEAT*SR);n=int(.30*SR);ix=(i+np.arange(n))%N;duck[ix]=np.minimum(duck[ix],1-.34*np.exp(-np.arange(n)/SR*9))
    for h in(1,3):add(dr,(b*4+h)*BEAT+.006,snare(.8),.20,.05)
    for k in range(8):
        if R.random()<.94:add(dr,(b*4+k*.5+(sw if k%2 else 0))*BEAT,nz(.07,7200,13500,70),.10*(1 if k%2 else .6)*R.uniform(.8,1.1),.3)
    if b%4==3:add(dr,(b*4+3.75)*BEAT,snare(.7),.08,-.2)
crk=mk();ii=R.integers(0,N,420);crk[0,ii]=R.normal(0,1,420);crk[1,(ii+9)%N]=R.normal(0,1,420);crk=filt(crk,900,6500)*.10
# lead line that comes and goes
lead=mk();MEL={8:[(0,69,1.5),(1.5,72,.5),(2,74,2)],9:[(0,72,1),(1,69,1),(2,65,2)],12:[(0,70,1.5),(1.5,69,.5),(2,65,2)],13:[(1,67,1),(2,69,2)],24:[(0,74,1.5),(1.5,77,.5),(2,76,2)],25:[(0,72,1),(1,69,3)],28:[(0,70,1),(1,72,1),(2,74,2)],29:[(0,76,1.5),(1.5,74,.5),(2,69,2)]}
for b,L in MEL.items():
    for h,m,l in L:
        n=int((l*BEAT+.5)*SR);t=np.arange(n)/SR;q=f(m);vib=1+.004*np.sin(2*np.pi*4.8*t)*np.clip(t*2-.4,0,1);ph=2*np.pi*np.cumsum(q*vib)/SR;add(lead,(b*4+h)*BEAT,(np.sin(ph)+.25*np.sin(2*ph)+.1*np.sin(3*ph))*adsr(n,.03,.5,.6,.5),.075,-.12)
menu=reverb(pad*duck,1.6,.55)+reverb(delay(keys,.75*BEAT,.45,.30),1.3,.38)*(.6+.4*duck)+bass*duck+reverb(dr,.5,.10)+reverb(delay(lead,.75*BEAT,.5,.4),2,.6)+crk
# match layer: arpeggio, driving drums, reese bass, risers
arp=mk();rs=mk();d2=mk();fx=mk()
for b in range(BARS):
    ro,ns=chord(b);S=sorted(ns)+[ns[0]+12,sorted(ns)[1]+12];pt=[0,2,3,4,1,3,5,3,0,2,4,3,5,4,3,2]
    for k in range(16):
        acc=1 if k%4==0 else .7;n=int(.24*SR);cut=1100+100*round(15*(.5-.5*np.cos(2*np.pi*(b+k/16)/8)));x=plk(S[pt[k]]+12,n,cut)*np.exp(-np.arange(n)/SR*15);x[:60]*=np.linspace(0,1,60);add(arp,(b*4+k/4)*BEAT,x,.115*acc,.55*np.sin(k*1.7+b))
    n=int(bar*SR);x=(saw(f(ro+12)-.35,n,1,420)+saw(f(ro+12)+.35,n,2,420));g=np.ones(n)
    for k in range(8):i=int(k*.5*BEAT*SR);w=int(.5*BEAT*SR);g[i:i+w]=np.concatenate([np.linspace(.1,1,int(w*.35)),np.ones(w-int(w*.35))])[:len(g[i:i+w])]
    add(rs,b*bar,x*g*adsr(n,.005,.02),.15)
    for h in(0,1,2,3):add(d2,(b*4+h)*BEAT,kick(1.35),.30)
    for h in(1,3):add(d2,(b*4+h)*BEAT,snare(1.2),.22);add(d2,(b*4+h)*BEAT+.011,nz(.2,900,6000,24),.10,-.25)
    for k in range(16):add(d2,(b*4+k/4)*BEAT,nz(.045,8000,15000,105),.10*(1.2 if k%4==2 else .65),-.3 if k%2 else .3)
    if b%8==7:
        for k in range(8):add(d2,(b*4+2+k/4)*BEAT,snare(1),.05+.016*k)
        n=int(bar*SR);t=np.linspace(0,1,n);add(fx,b*bar,filt(R.standard_normal(n),700,7000)*t**2.5,.09)
    if b%8==0:add(fx,b*bar,nz(2.2,3000,12000,1.9),.10)
match=reverb(delay(arp,.75*BEAT,.4,.32),1.2,.30)*(.5+.5*duck)+rs*duck+reverb(d2,.6,.10)+reverb(fx,1.8,.4)
def fin(x,peak):
    # less sub, more air, so it reads on laptop speakers
    F=np.fft.rfft(filt(x,34,16500));w=np.fft.rfftfreq(N,1/SR);F*=10**((-6/(1+(w/115)**3)+7/(1+(1300/np.maximum(w,1))**1.6))/20);x=np.fft.irfft(F,N);x=np.tanh(x/np.percentile(abs(x),99.6)*.85);return x/abs(x).max()*peak
out=sys.argv[1] if len(sys.argv)>1 else 'music';H=SR//2
for nme,x in(('menu',fin(menu,.8)),('match',fin(match,.7))):
    y=np.concatenate([x[:,-H:],x,x[:,:H]],1);p=(np.clip(y.T,-1,1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k',f'{out}/lofi-{nme}.mp3'],input=p,check=True)
    print(nme,'loop',N/SR,'s rms',round(float(np.sqrt((x**2).mean())),3),os.path.getsize(f'{out}/lofi-{nme}.mp3'))
