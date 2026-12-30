# Writes the dark soundtrack and the shop tracks (numpy + ffmpeg): music/<track>-menu.mp3 and music/<track>-match.mp3.
# Every track is one loop of exactly N samples in two layers. The menu layer always plays, the match layer fades in on top
# during games. Run: python3 scripts/build-tracks.py <track> [out dir]. The first track of the site (lo-fi) is build-music.py.
import numpy as np, subprocess, os, sys
from functools import lru_cache
SR=44100;N=2**14*225
f=lambda m:440*2**((m-69)/12)
rg=np.random.default_rng(11)
def mk():return np.zeros((2,N))
def add(b,t,x,g=1,pan=0):
    i=int(round(t*SR))%N
    x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)])*g*1.414 if x.ndim==1 else x*g
    n=x.shape[1];k=min(n,N-i);b[:,i:i+k]+=x[:,:k]
    if n>k:b[:,:n-k]+=x[:,k:]
def filt(x,lo=None,hi=None,o=2):
    F=np.fft.rfft(x);w=np.fft.rfftfreq(x.shape[-1],1/SR)
    if hi:F*=1/np.sqrt(1+(w/hi)**(2*o))
    if lo:F*=1/np.sqrt(1+(lo/np.maximum(w,1e-6))**(2*o))
    return np.fft.irfft(F,x.shape[-1])
@lru_cache(None)
def _saw(fr,n,ph,cut):
    t=np.arange(n)/SR;y=np.zeros(n);k=1
    while k*fr<min(cut*2.4,15000) and k<70:
        y+=np.sin(2*np.pi*k*fr*t+ph*k)/k/np.sqrt(1+(k*fr/cut)**4);k+=1
    return y*.6
saw=lambda fr,n,ph=0,cut=3000:_saw(round(fr,3),n,ph,cut)
def adsr(n,a,r,s=1,d=0):
    A=min(max(1,int(a*SR)),n);Q=min(max(1,int(r*SR)),n);e=np.ones(n)*s
    if d:e=s+(1-s)*np.exp(-np.arange(n)/SR/d)
    e[:A]*=np.linspace(0,1,A)**1.5;e[-Q:]*=np.linspace(1,0,Q)**1.5;return e
def nz(d,lo,hi,dec):n=int(d*SR);return filt(rg.standard_normal(n),lo,hi)*np.exp(-np.arange(n)/SR*dec)
def reverb(x,sec,wet,lo=220,hi=5200):
    n=int(min(sec*3*SR,N));t=np.arange(n)/SR;out=[]
    for c in range(2):
        ir=np.random.default_rng(20+c).standard_normal(n)*np.exp(-t/sec*2.2);ir[:int(.012*SR)]*=.1;ir=filt(ir,lo,hi);ir/=np.sqrt((ir**2).sum());b=np.zeros(N);b[:n]=ir
        out.append(np.fft.irfft(np.fft.rfft(x[c])*np.fft.rfft(b),N))
    return x+wet*np.stack(out)
def delay(x,t,fb,wet,lo=300,hi=3400):
    o=x.copy();g=wet
    for k in range(1,6):y=np.roll(x,int(k*t*SR),axis=1);y=y[::-1] if k%2 else y;o+=filt(y,lo,hi)*g;g*=fb
    return o
def kick(fl=46,p=130,d=8,dr=2.2):
    t=np.arange(int(.45*SR))/SR;x=np.sin(2*np.pi*(fl*t+p*(1-np.exp(-t*36))/36))*np.exp(-t*d);return np.tanh(x*dr)+.16*np.exp(-t*500)
def snare(b=1,tone=176,dec=15):
    t=np.arange(int(.34*SR))/SR;return np.tanh(np.sin(2*np.pi*tone*t)*np.exp(-t*24)*.8+nz(.34,900,8200*b,dec)*.9)
def hit808(m,d,sl=0,dr=2.6):
    n=int(d*SR);t=np.arange(n)/SR;q=f(m)*2**(sl/12*np.clip((t-d*.55)/(d*.25),0,1));ph=2*np.pi*np.cumsum(q*(1+1.6*np.exp(-t*55)))/SR;return np.tanh(np.sin(ph)*dr)*adsr(n,.003,.10,.55,d*.5)
def bell(m,d=2.6):
    n=int(d*SR);t=np.arange(n)/SR;q=f(m);return np.sin(2*np.pi*q*t+2.4*np.exp(-t*4)*np.sin(2*np.pi*q*3.51*t))*np.exp(-t*2.4)*np.minimum(1,t*600)+.3*np.sin(2*np.pi*q*2.01*t)*np.exp(-t*4)
def boom():t=np.arange(int(2.6*SR))/SR;return np.tanh(np.sin(2*np.pi*(31*t+60*(1-np.exp(-t*12))/12))*np.exp(-t*1.7)*2.4)+nz(2.6,60,900,3.2)*.35
def metal(d=.5):
    n=int(d*SR);t=np.arange(n)/SR;return sum(np.sin(2*np.pi*q*t+i) for i,q in enumerate((411,783,1163,1877,2741)))*np.exp(-t*13)*.22+nz(d,1500,9000,22)*.5
def riser(d,lo=500,hi=8000):n=int(d*SR);return filt(rg.standard_normal(n),lo,hi)*np.linspace(0,1,n)**2.6
def reese(m,n,cut,ph=1):return saw(f(m)*.994,n,ph,cut)+saw(f(m)*1.006,n,ph+1,cut)+.7*saw(f(m)*.5,n,ph+2,cut)
def choir(m,n):
    y=sum(saw(f(m+d),n,p,2600) for d,p in((-.12,1),(.02,2),(.13,3)));return filt(y,320,900)+.45*filt(y,1900,2700)*.6
class Tr:
    def __init__(s,bars):s.B=bars;s.b=N/SR/bars/4;s.duck=np.ones(N)
    def pump(s,beat,dep=.5,rel=9):i=int(beat*s.b*SR);n=int(.34*SR);ix=(i+np.arange(n))%N;s.duck[ix]=np.minimum(s.duck[ix],1-dep*np.exp(-np.arange(n)/SR*rel))

def midnight():
    """Midnight Tape. Default. 138 BPM half time, C sharp minor with the flat second: sub 808s, cold bells, choir, metal."""
    T=Tr(48);b=T.b;pad=mk();bl=mk();lo=mk();dr=mk();fx=mk();m1=mk();m2=mk();m3=mk()
    R0=[25,25,26,25,21,21,20,20];C=[[49,56,61,64],[49,56,61,64],[50,57,62,66],[49,56,61,64],[45,52,57,61],[45,52,57,64],[44,51,56,60],[44,51,54,60]]
    mot=[(0,73),(1.5,76),(3,74),(4.5,73),(6,68)];mot2=[(0,76),(1.5,80),(3,79),(6,73)]
    for q in range(24):
        ro=R0[q%8];n=int(8*b*SR+.7*SR);t0=q*8*b
        for j,m in enumerate(C[q%8]):add(pad,t0,(saw(f(m-.07),n,j,620)+saw(f(m+.06),n,j+2,620))*adsr(n,.9,1.1),.05,(j-1.5)*.5)
        if q%8>=4:add(pad,t0,choir(C[q%8][2],n)*adsr(n,1.4,1.4),.16,-.2)
        for k,(h,m) in enumerate(mot if q%4<2 else mot2 if q%4==2 else mot[:2]):add(bl,t0+h*b,bell(m if q%8<4 else m-(4 if q%8<6 else 5)),.085,.45*(-1)**k)
        for h,l,s in((0,2.6,0),(3.5,1,0),(5,2.4,-5 if q%4==3 else 0)):add(lo,t0+h*b,hit808(ro,l*b,s),.40);T.pump(q*8+h,.35,7)
        for h in((0,3.5,5) if q%2 else(0,5)):add(dr,t0+h*b,kick(),.34)
        for h in(2,6):add(dr,t0+h*b,snare(.8),.24);add(dr,t0+h*b,metal(),.05,.3)
        for k in range(16):
            v=.055*(1 if k%4==2 else .55)
            if q%4==3 and k in(13,14):
                for z in range(3):add(dr,t0+(k*.5+z/6)*b,nz(.04,8000,15000,120),v*1.2,.35)
            else:add(dr,t0+k*.5*b,nz(.05,8000,15000,95),v,.3)
        if q%8==0:add(fx,t0,boom(),.30)
        if q%8==7:add(fx,t0,riser(8*b,300,4200),.05)
        # match layer
        n2=int(8*b*SR);x=np.tanh(reese(ro+12,n2,520,q%3)*1.6);g=np.zeros(n2);pat=[1,0,1,1,0,1,1,0,1,0,1,1,0,1,1,1]
        for k in range(16):
            i=int(k*.5*b*SR);w=int(.5*b*SR)
            if pat[k]:s=g[i:i+w];s[:]=np.concatenate([np.linspace(0,1,200),np.exp(-np.arange(max(0,w-200))/SR*5)])[:len(s)]
        add(m1,t0,x*g,.24)
        S=[C[q%8][1]+12,C[q%8][2]+12,C[q%8][3]+12,C[q%8][2]+24]
        for k in range(32):
            if k%8 in(0,3,6,1,4):n3=int(.2*SR);add(m2,t0+k*.25*b,saw(f(S[[0,2,1,3,2,1,0,2][k%8]]),n3,0,1500+900*((q%4)/3))*np.exp(-np.arange(n3)/SR*17),.10,.6*np.sin(k*2.1))
        for h in range(0,8):
            if h%2==0:add(m3,t0+h*b,kick(48,150,10,2.8),.26)
        for h in(2,6):add(m3,t0+h*b,snare(1.2,190,12),.22)
        for h in(3.75,7.25,7.75):add(m3,t0+h*b,metal(.3),.07,-.4)
        for k in range(32):add(m3,t0+k*.25*b,nz(.035,9000,15500,140),.06*(1.3 if k%4==2 else .6),-.35 if k%2 else .35)
        if q%4==3:
            for k in range(8):add(m3,t0+(6+k*.25)*b,snare(1),.03+.014*k)
    menu=reverb(pad*T.duck,2.4,.7)+reverb(delay(bl,.75*b*2,.5,.38),2.6,.7)+lo+reverb(dr,.7,.14)+reverb(fx,2.4,.4)
    return menu,m1*(.4+.6*T.duck)+reverb(delay(m2,.75*b,.45,.35),1.4,.35)+reverb(m3,.5,.10)

def liquid():
    """Liquidation. 126 BPM darksynth, E minor: rolling octave bass, gated snare, snarling lead."""
    T=Tr(44);b=T.b;pad=mk();bs=mk();dr=mk();ld=mk();m1=mk();m2=mk();m3=mk()
    P=[(28,[52,55,59,64]),(28,[52,55,59,64]),(24,[48,55,60,64]),(26,[50,54,57,62]),(28,[52,55,59,64]),(28,[52,55,59,64]),(33,[45,52,57,60]),(35,[47,54,59,63])]+[(24,[48,55,60,64]),(26,[50,54,57,62]),(28,[52,55,59,64])]
    for q in range(44):
        ro,ns=P[q%11];t0=q*4*b;n=int(4*b*SR+.3*SR)
        for j,m in enumerate(ns):add(pad,t0,(saw(f(m-.08),n,j,900)+saw(f(m+.08),n,j+1,900))*adsr(n,.05,.35),.045,(j-1.5)*.5)
        for h in range(4):add(dr,(q*4+h)*b,kick(50,140,10),.33);T.pump(q*4+h,.6,9)
        for k in range(16):
            n2=int(.23*b*SR*1.1);add(bs,t0+k*.25*b,np.tanh(saw(f(ro+(12 if k%4==2 else 0)),n2,0,620+240*np.sin(q*.7))*2.2)*np.exp(-np.arange(n2)/SR*7),.20)
        for h in(1,3):add(dr,(q*4+h)*b,snare(.8,170,11),.18)
        for k in range(4):add(dr,(q*4+k+.5)*b,nz(.08,7000,14000,45),.07,.2)
        L=[(0,76,1.5),(1.5,79,.5),(2,78,1),(3,74,1)] if q%4==0 else [(0,71,3)] if q%4==1 else [(0,72,1.5),(1.5,76,.5),(2,74,2)] if q%4==2 else [(0,71,1),(1,67,1),(2,66,2)]
        for h,m,l in L:
            n3=int((l*b+.2)*SR);t=np.arange(n3)/SR;x=np.tanh((saw(f(m-12),n3,0,2300)+saw(f(m-12+.09),n3,1,2300))*1.5)*adsr(n3,.01,.2,.7,.5)
            if q>=11:add(ld if q%22>=11 else m2,t0+h*b,x,.075,-.1)
        for k in range(16):
            n4=int(.15*SR);add(m2,t0+k*.25*b,saw(f(ns[[0,2,1,3][k%4]]+12),n4,0,2600)*np.exp(-np.arange(n4)/SR*22),.085,.6*(-1)**k)
        x=np.tanh(reese(ro+12,int(4*b*SR),900,q%2)*2);add(m1,t0,x*adsr(len(x),.01,.05),.11)
        for h in range(4):add(m3,(q*4+h)*b,kick(52,170,12,3),.18)
        for h in(1,3):add(m3,(q*4+h)*b,snare(1.2,200,9),.20);add(m3,(q*4+h)*b+.02,metal(.35),.05,-.3)
        for k in range(16):add(m3,t0+k*.25*b,nz(.04,9000,15500,110),.06*(1.4 if k%4==2 else .6),.3*(-1)**k)
        if q%11==10:add(m3,t0,riser(4*b),.12)
        if q%11==0:add(m3,t0,boom(),.2);add(m3,t0,nz(2.4,3000,12000,1.8),.09)
    D=T.duck
    return reverb(pad*D,1.8,.6)+bs*(.4+.6*D)+reverb(dr,.8,.16)+reverb(delay(ld,.75*b,.45,.35),1.8,.5),m1*D+reverb(delay(m2,.75*b,.45,.35),1.2,.3)*(.5+.5*D)+reverb(m3,.6,.13)

def margin():
    """Margin Call. 172 BPM drum and bass, F minor: broken drums, growling bass, thin high pads."""
    T=Tr(60);b=T.b;pad=mk();bs=mk();dr=mk();kb=mk();m1=mk();m2=mk();m3=mk()
    P=[(29,[53,56,60,67]),(25,[49,56,61,65]),(32,[51,56,60,63]),(28,[52,55,58,61]),(29,[53,56,60,68])]
    for q in range(30):
        ro,ns=P[q%5];t0=q*8*b;n=int(8*b*SR+.8*SR)
        for j,m in enumerate(ns):add(pad,t0,(saw(f(m+12-.06),n,j,1100)+saw(f(m+.07),n,j+1,800))*adsr(n,1.1,1.2),.04,(j-1.5)*.55)
        n1=int(8*b*SR);add(bs,t0,np.tanh(np.sin(2*np.pi*f(ro+12)*np.arange(n1)/SR)*1.8)*adsr(n1,.02,.12),.27)
        for h,m in((0,ns[3]+12),(1.5,ns[2]+12),(3.5,ns[1]+12),(6,ns[2]+12)):add(kb,t0+h*b,bell(m,1.8),.06,.4*np.sin(h+q))
        for z in(0,4):
            for h in(0,2.5):add(dr,t0+(z+h)*b,kick(50,150,12),.32);T.pump(q*8+z+h,.45,10)
            for h in(1,3):add(dr,t0+(z+h)*b,snare(.85,196,17),.21)
            for k in range(8):add(dr,t0+(z+k*.5)*b,nz(.05,7500,14500,80),.06*(1 if k%2 else .6),.25)
        w=2*np.pi*(3 if q%2 else 1.5)/(4*b);t=np.arange(n1)/SR;x=reese(ro+12,n1,1500,q%4);y=filt(x,90,380);x=np.tanh((y+(x-y)*(.5-.5*np.cos(w*t))**2)*2.4);add(m1,t0,x*adsr(n1,.01,.05),.19)
        for k in range(32):
            if (k*5)%8<3:add(m2,t0+k*.25*b,saw(f(ns[k%4]+24),int(.12*SR),0,3200)*np.exp(-np.arange(int(.12*SR))/SR*28),.06,.7*np.sin(k*1.3))
        for z in(0,4):
            for h in(0,1.75,2.5):add(m3,t0+(z+h)*b,kick(54,190,13,3.2),.20)
            for h,v in((1,1),(3,1),(1.75,.3),(2.25,.35),(3.75,.4)):add(m3,t0+(z+h)*b,snare(1.25,215,15),.23*v,.1)
            for k in range(16):add(m3,t0+(z+k*.25)*b,nz(.03,9000,15500,150),.065*(1.3 if k%4==2 else .55),.35*(-1)**k)
        if q%5==0:add(m3,t0,boom(),.22);add(m3,t0,nz(2.2,3500,13000,2),.10)
        if q%5==4:add(m3,t0+4*b,riser(4*b),.11)
    D=T.duck
    return reverb(pad*D,2.6,.8)+bs*D+reverb(dr,.6,.13)+reverb(delay(kb,.75*b*2,.5,.4),2.2,.6),m1*D+reverb(delay(m2,.75*b,.45,.4),1.3,.35)+reverb(m3,.5,.12)

def blackvault():
    """Black Vault. 80 BPM, D minor: war drums, low strings, choir. The match layer adds a marching string line."""
    T=Tr(28);b=T.b;st=mk();ch=mk();dr=mk();bl=mk();m1=mk();m2=mk();m3=mk()
    P=[(26,[50,57,62,65]),(22,[46,53,58,62]),(31,[43,50,55,58]),(21,[45,52,57,61]),(26,[50,57,62,65]),(29,[41,48,53,57]),(21,[45,52,55,61])]
    for q in range(28):
        ro,ns=P[(q//2)%7];t0=q*4*b;n=int(4*b*SR+.8*SR)
        for j,m in enumerate(ns):add(st,t0,(saw(f(m-.06),n,j,1000)+saw(f(m+.07),n,j+2,1000)+saw(f(m-12),n,j+1,700))*adsr(n,.35,.8),.040,(j-1.5)*.5)
        for m in(ns[1]+12,ns[3]+12):add(ch,t0,choir(m,n)*adsr(n,.8,1),.20*(.5+.5*(q%4>1)),.3 if m==ns[1]+12 else -.3)
        add(dr,t0,boom(),.36);T.pump(q*4,.3,5)
        for h,v in((1.5,.4),(2,.8),(3.5,.5),(3.75,.35)):add(dr,t0+h*b,kick(58,70,9,1.8),.30*v,.2);add(dr,t0+h*b,nz(.3,80,1200,16),.16*v,.2)
        if q%2:add(bl,t0+2*b,bell(ns[3]+12,3),.09,.3)
        else:add(bl,t0,bell(ns[2]+24,3),.06,-.3)
        for k in range(16):
            m=[ns[0],ns[0],ns[2],ns[0],ns[3],ns[0],ns[2],ns[1]][k%8]+12;n2=int(.24*SR);add(m1,t0+k*.25*b,(saw(f(m-.05),n2,0,2200)+saw(f(m+.05),n2,2,2200))*adsr(n2,.012,.10,.4,.07),.095*(1.25 if k%4==0 else .85),-.35+.1*(k%3))
            add(m3,t0+k*.25*b,nz(.05,5000,13000,75),.05*(1.4 if k%4==2 else .6),.4)
        for h,v in((0,1),(.75,.6),(1,.8),(1.5,.6),(2,1),(2.75,.6),(3,.8),(3.25,.5),(3.5,.7)):add(m3,t0+h*b,kick(64,100,11,2.4),.24*v,-.15);add(m3,t0+h*b,nz(.2,150,2600,24),.14*v,-.2)
        for h in(1,3):add(m3,t0+h*b,snare(1,165,10),.22);add(m3,t0+h*b,metal(.6),.06)
        n3=int(4*b*SR);add(m2,t0,np.tanh(reese(ro+12,n3,700,q%2)*1.8)*adsr(n3,.02,.1),.15)
        if q%7==6:add(m3,t0,riser(4*b),.09)
    return reverb(st,2.8,.7)+reverb(ch,3.2,.9)+reverb(dr,2,.35,60)+reverb(delay(bl,1.5*b,.5,.4),3,.7),reverb(m1,1.4,.35)+m2+reverb(m3,1.2,.2)

def acid(m,n,c0,c1,dec,res,dr=2.2):
    """one 303-style note: a saw whose resonant filter closes from c1 to c0"""
    t=np.arange(n)/SR;q=f(m);c=c0+(c1-c0)*np.exp(-t*dec);y=np.zeros(n)
    for k in range(1,int(min(9000/q,48))+1):
        w=k*q/c;y+=np.sin(2*np.pi*k*q*t)/k*(1/np.sqrt(1+w**6)+res*np.exp(-((w-1)/.2)**2))
    return np.tanh(y*dr)
def cow(m,d=.42,br=3200):
    n=int(d*SR);t=np.arange(n)/SR;q=f(m);y=sum(np.sin(2*np.pi*q*r*k*t)/k for r in(1,1.483) for k in(1,3,5,7) if q*r*k<9000)
    return np.tanh(filt(y,q*.8,br)*1.7)*(.75*np.exp(-t*9)+.25*np.exp(-t*50))*np.minimum(1,t*1200)
def clap():
    y=np.zeros(int(.34*SR))
    for o,g in((0,.6),(.011,.7),(.023,1)):i=int(o*SR);x=nz(.3,900,7500,20 if g==1 else 90);y[i:i+len(x)]+=x*g
    return np.tanh(y*1.3)
def string(m,d,br=.5,seed=3):
    """plucked string (Karplus-Strong, one period at a time)"""
    n=int(d*SR);P=SR/f(m)-.5;L=int(P);x=filt(np.random.default_rng(seed+m).uniform(-1,1,L),None,1200+6500*br);out=[];c=0
    while c<n:out.append(x);c+=L;x=.996*(.5*x+.5*np.roll(x,1))
    y=np.concatenate(out)[:n];r=(L+.5)/(SR/f(m));y=np.interp(np.arange(n)*r,np.arange(n),y);return y*adsr(n,.002,.05)
def crash(d=2.4,g=1):return nz(d,2800,14000,2)*g+nz(d,5000,9000,5)*.5*g

def redcandle():
    """Red Candle. Free. 126 BPM drift phonk, G minor with the flat second: cowbell hook, blown-out gliding 808."""
    T=Tr(44);b=T.b;pad=mk();cb=mk();lo=mk();dr=mk();m1=mk();m2=mk();m3=mk()
    R0=[31,31,27,32];C=[[50,55,58,62],[50,55,58,62],[51,55,58,63],[51,56,60,63]]
    H=[[(0,67),(3,67),(6,70),(8,68),(11,67),(14,62)],[(0,67),(3,67),(6,70),(8,74),(11,72),(14,70)],[(0,75),(3,74),(6,70),(8,72),(11,70),(14,67)],[(0,68),(3,68),(6,72),(8,70),(10,68),(12,67),(14,65)]]
    for q in range(44):
        ph=q//4;br=ph in(5,10);ro=R0[q%4];ns=C[q%4];t0=q*4*b;n=int(4*b*SR+.5*SR)
        for j,m in enumerate(ns):add(pad,t0,(saw(f(m-.08),n,j,700)+saw(f(m+.07),n,j+2,700))*adsr(n,.4,.6),.045,(j-1.5)*.5)
        add(pad,t0,choir(ns[2],n)*adsr(n,.6,.7),.13,.25)
        for k,m in H[q%4]:
            add(cb,t0+k*.25*b,cow(m,.42,1700),.10,-.15)
            if ph%5:add(m2,t0+k*.25*b,cow(m+12 if ph%5>2 else m,.45,5200),.19,.12)
        if ph%5>=3:
            for k in(2,5,10,13):add(m2,t0+k*.25*b,cow(ns[(k+q)%4]+12,.2,3800),.07,.6*(-1)**k)
        for h,l,s in((0,1.4,0),(1.5,.9,0),(2.5,1.4,-5 if q%4==3 else 12 if q%4==1 else 0)):
            add(lo,t0+h*b,hit808(ro,l*b,s,2),.32);add(m1,t0+h*b,filt(np.tanh(hit808(ro+12,l*b,s,6)*3),70,2400),.17)
        for h in range(4):
            if not br or h==0:add(dr,(q*4+h)*b,kick(50,140,10),.33);add(m3,(q*4+h)*b,kick(54,180,12,3.4),.17)
            T.pump(q*4+h,.55,9)
        for h in(1,3):add(dr,(q*4+h)*b,clap(),.17);add(m3,(q*4+h)*b,snare(1.1,190,14),.17)
        for k in range(8):add(dr,t0+k*.5*b,nz(.06,7500,14000,70),.06*(1.2 if k%2 else .5),.25)
        for k in range(16):add(m3,t0+k*.25*b,nz(.035,9000,15500,130),.065*(1.4 if k%4==2 else .6),.35*(-1)**k)
        if br:
            for k in range(8 if q%4<3 else 16):add(m3,t0+k*(.5 if q%4<3 else .25)*b,snare(.9),.03+.008*k)
            if q%4==3:add(m3,t0,riser(4*b),.10)
        if q%4==0 and ph%5==1:add(dr,t0,boom(),.2);add(m3,t0,crash(),.10)
    D=T.duck
    return reverb(pad*D,2,.6)+reverb(delay(cb,.75*b,.45,.35),1.8,.5)+lo*(.35+.65*D)+reverb(dr,.6,.13),m1*(.3+.7*D)+reverb(delay(m2,.75*b,.35,.22),.9,.25)+reverb(m3,.5,.11)

def darkpool():
    """Dark Pool. Free. 115 BPM dub techno, C minor: soft kick, chord stabs drifting through long echoes."""
    T=Tr(40);b=T.b;pad=mk();st=mk();lo=mk();dr=mk();m1=mk();m2=mk();m3=mk();air=filt(np.random.default_rng(5).standard_normal((2,N)),500,3200)
    C=[(36,[55,58,62,63]),(36,[55,58,62,65]),(32,[55,58,60,63]),(29,[56,60,63,67]),(31,[53,58,62,65])]
    for q in range(40):
        ro,ns=C[(q//2)%5 if q%20>=10 else q//4%2 if q%10<8 else 2];t0=q*4*b;n=int(4*b*SR+1.2*SR);op=.5-.5*np.cos(2*np.pi*q/20)
        for j,m in enumerate(ns):add(pad,t0,(saw(f(m-.07),n,j,420+300*op)+saw(f(m+.07),n,j+2,420+300*op))*adsr(n,1.2,1.4),.05,(j-1.5)*.6)
        for h,v in((.5,1),(1.75,.6),(3.25,.45)) if q%2==0 else((.5,1),(2.5,.7)):
            n2=int(.32*SR)
            for j,m in enumerate(ns):x=saw(f(m),n2,j,700+1500*op)*np.exp(-np.arange(n2)/SR*13);x[:60]*=np.linspace(0,1,60);add(st,t0+h*b,x,.17*v,(j-1.5)*.3)
        for h,l in((.5,.4),(1.5,.4),(2.25,.2),(2.5,.4),(3.5,.4)):
            n2=int(l*b*SR+.06*SR);t=np.arange(n2)/SR;q0=f(ro if ro>=31 else ro+12);add(lo,t0+h*b,np.tanh((np.sin(2*np.pi*q0*t)+.3*np.sin(4*np.pi*q0*t))*1.4)*adsr(n2,.008,.07),.20)
        for h in range(4):add(dr,(q*4+h)*b,filt(kick(47,95,9,1.7),None,3200),.36);T.pump(q*4+h,.5,8)
        for h in range(4):add(dr,(q*4+h+.5)*b,nz(.09,6500,12500,42),.10,.2)
        if q%2:add(dr,t0+3.75*b,nz(.12,400,2200,30),.10,-.4)
        # match layer
        for h in(1,3):add(m3,(q*4+h)*b,clap(),.20)
        for h in range(4):add(m3,(q*4+h)*b,kick(50,150,11,2.6),.17)
        for k in range(16):add(m3,t0+k*.25*b,nz(.04,8500,15000,100),.075*(1.4 if k%4==2 else .55),.35*(-1)**k)
        for k in(3,6,11,14):add(m3,t0+k*.25*b,np.sin(2*np.pi*(320 if k%2 else 240)*np.arange(4000)/SR)*np.exp(-np.arange(4000)/SR*38),.09,.5*(-1)**(k//3))
        A=[ns[0],ns[2],ns[1],ns[3],ns[2]]
        for k in range(16):
            if k%8 not in(5,7):n2=int(.2*SR);add(m2,t0+k*.25*b,acid(A[(q*16+k)%5]+(12 if k%3==0 else 0),n2,420,900+2000*op,16,.8,1.2)*adsr(n2,.003,.08,0,.07),.115,.55*np.sin(k*1.9+q))
        n3=int(4*b*SR);r=ro if ro>=31 else ro+12;x=np.tanh(reese(r+12,n3,480+500*op,q%2)*1.5);add(m1,t0,x*adsr(n3,.02,.08),.13)
        if q%10==0:add(m3,t0,crash(2.6),.07);add(dr,t0,boom(),.14)
        if q%10==9:add(m3,t0,riser(4*b,400,6000),.07)
    D=T.duck;air*=.010*(1+.5*np.sin(2*np.pi*3*np.arange(N)/N))
    return reverb(pad*D,3,.8)+reverb(delay(st,.75*b,.62,.6,250,2600),2.8,.6)*(.45+.55*D)+lo+reverb(dr,.8,.12)+air*D,m1*D+reverb(delay(m2,.75*b,.5,.45),1.8,.4)+reverb(m3,.7,.15)

def squeeze():
    """Short Squeeze. 149 BPM hard acid techno, A minor: screaming 303, distorted kick, rave stabs."""
    T=Tr(52);b=T.b;pad=mk();ac=mk();dr=mk();rm=mk();m1=mk();m2=mk();m3=mk()
    L=[0,0,12,0,3,0,0,10,0,12,0,1,0,0,7,12];L2=[0,12,0,0,3,0,15,0,0,10,0,12,1,0,0,-2];C=[45,45,41,43]
    for q in range(52):
        ph=q//4;hd=ph%13;br=hd in(6,12);t0=q*4*b;tr=(0,0,-4,-2)[ph%4] if q%4>1 else 0;op=.5-.5*np.cos(2*np.pi*(q%26)/26);ln=L if ph%2==0 else L2
        n=int(4*b*SR+.4*SR);r=45+tr
        for j,m in enumerate((r+12,r+19,r+24,r+27)):add(pad,t0,(saw(f(m-.08),n,j,520+500*op)+saw(f(m+.08),n,j+1,520+500*op))*adsr(n,.3,.5),.036,(j-1.5)*.5)
        for k in range(16):
            ac0=k%16 in(2,7,9,14);n2=int((.25*b if not ac0 else .36*b)*SR);x=acid(33+tr+ln[k],n2,260+380*op,(1300+2300*op)*(1.5 if ac0 else 1),14,1.6)*adsr(n2,.003,.02)
            add(ac,t0+k*.25*b,x,.155*(1.2 if ac0 else .85),-.1)
            if hd not in(0,):
                y=np.tanh(acid(45+tr+ln[(k+(8 if ph%3==2 else 0))%16],n2,500+500*op,(1700+3300*op)*(1.4 if ac0 else 1),11,2.4,3.4)*1.6)*adsr(n2,.002,.02);add(m2,t0+k*.25*b,y,.105*(1.2 if ac0 else .85),.2)
        for h in range(4):
            if not br:add(dr,(q*4+h)*b,kick(48,170,9.5,3),.36);add(m1,(q*4+h)*b,np.tanh(kick(50,240,8,5)*2.4),.17)
            elif h%2==0:add(dr,(q*4+h)*b,kick(46,110,8,2),.28)
            T.pump(q*4+h,.65,8.5)
            for k,v in((.25,.55),(.5,.8),(.75,.65)):n2=int(.24*b*SR);add(rm,(q*4+h+k)*b,np.tanh(np.sin(2*np.pi*f(r-12)*np.arange(n2)/SR)*2.2)*adsr(n2,.012,.03),.17*v)
            add(dr,(q*4+h+.5)*b,nz(.10,7000,14500,36),.085,.15)
        for h in(1,3):add(dr,(q*4+h)*b,clap(),.13);add(m3,(q*4+h)*b,clap(),.20);add(m3,(q*4+h)*b,snare(1.2,210,16),.10)
        for k in range(16):add(m3,t0+k*.25*b,nz(.03,9500,15800,140),.07*(1.4 if k%4==2 else .6),.4*(-1)**k)
        if hd in(3,4,5,9,10,11):
            for h in((0,.75,1.5,2.75) if q%2 else(0,.75,2.25,3)):
                n2=int(.24*SR)
                for j,m in enumerate((r+12,r+19,r+24,r+27)):add(m3,t0+h*b,np.tanh((saw(f(m-.12),n2,j,4200)+saw(f(m+.13),n2,j+1,4200))*1.2)*adsr(n2,.003,.09,.5,.09),.055,(j-1.5)*.5)
        if br:
            for k in range([4,8,16,16][q%4]):add(m3,t0+k*(4/[4,8,16,16][q%4])*b,snare(1),(.04+.02*(q%4))*(1+k/24))
            if q%4==0:add(m3,t0,riser(16*b),.13)
        if q%4==0 and hd in(0,1,3,7,9):add(m3,t0,crash(),.13)
        if q%26==0:add(dr,t0,boom(),.18)
    D=T.duck
    return reverb(pad*D,1.8,.6)+reverb(delay(ac,.75*b,.4,.28),1.3,.25)*(.35+.65*D)+rm*D+reverb(dr,.5,.12),reverb(m1,.5,.08)+reverb(delay(m2,.75*b,.35,.22),.9,.2)*(.45+.55*D)+reverb(m3,.7,.15)

def flashcrash():
    """Flash Crash. 138 BPM dubstep, F minor: eerie plucks up top, a tearing wobble bass and a huge half-time snare."""
    T=Tr(48);b=T.b;pad=mk();pl=mk();lo=mk();dr=mk();m1=mk();m2=mk();m3=mk()
    P=[(29,[53,56,60,65]),(29,[53,56,60,67]),(25,[53,56,61,65]),(24,[52,55,60,64])]
    W=[[(0,1.5,2),(1.5,.5,4),(2,1,3),(3,1,6),(4,1.5,1.5),(5.5,.5,8),(6,2,4)],[(0,1,4),(1,1,3),(2,2,2),(4,.75,8),(4.75,.75,6),(5.5,1.5,3),(7,1,8)],[(0,2,3),(2,.5,8),(2.5,.5,6),(3,1,4),(4,2,1),(6,1,6),(7,1,3)]]
    def wob(m,n,rate,v):
        """rate = filter sweeps per beat"""
        t=np.arange(n)/SR;q=f(m);l=(.5-.5*np.cos(2*np.pi*rate*t/b))**1.4;c=140+(2600 if v%2 else 1700)*l;y=np.zeros(n)
        for k in range(1,int(min(6500/q,56))+1):
            w=k*q/c;a=(1/np.sqrt(1+w**6)+1.5*np.exp(-((w-1)/.22)**2))/k;y+=a*(np.sin(2*np.pi*k*q*1.004*t+k)+np.sin(2*np.pi*k*q*.996*t+k*2))
        y=np.tanh(y*1.8);y=y+.7*filt(y,650+250*v,1100+500*v)*l;return np.tanh(y*1.7)*adsr(n,.006,.025)
    for q in range(24):
        sec=q//4;ro,ns=P[q%4];t0=q*8*b;n=int(8*b*SR+.9*SR);br=sec==3
        for j,m in enumerate(ns):add(pad,t0,(saw(f(m-.07),n,j,650)+saw(f(m+.08),n,j+2,650))*adsr(n,1,1.2),.045,(j-1.5)*.55)
        if sec%2:add(pad,t0,choir(ns[2],n)*adsr(n,1.2,1.3),.10,-.3)
        A=[ns[0]+12,ns[2]+12,ns[3]+12,ns[1]+12,ns[2]+12,ns[3]+12]
        for k in range(16):
            if k%16 in(0,3,6,8,11,13,14):add(pl,t0+k*.5*b,bell(A[k%6],1.1)*.6+string(A[k%6],1.1,.35)*.9,.095,.6*np.sin(k*1.7+q))
        n1=int(8*b*SR);r=ro if ro>=28 else ro+12;add(lo,t0,np.tanh(np.sin(2*np.pi*f(r)*np.arange(n1)/SR)*1.5)*adsr(n1,.02,.1),.24)
        for z in(0,4):
            for h in((0,) if z==0 else(0,.75)):add(dr,t0+(z+h)*b,kick(48,150,9),.38);T.pump(q*8+z+h,.6,7);add(m3,t0+(z+h)*b,kick(52,200,11,3.4),.24)
            add(dr,t0+(z+2)*b,snare(.8,180,11),.27);add(m3,t0+(z+2)*b,snare(1.3,205,8.5),.33);add(m3,t0+(z+2)*b,clap(),.20);T.pump(q*8+z+2,.45,8)
            for k in range(8):add(dr,t0+(z+k*.5)*b,nz(.05,8000,15000,90),.055*(1 if k%2 else .6),.3)
            for k in range(12):add(m3,t0+(z+k/3)*b,nz(.035,9000,15500,130),.055*(1.3 if k%3==0 else .6),.4*(-1)**k)
        if not br:
            for i,(h,l,rt) in enumerate(W[(q+sec)%3]):
                sh=(0,0,0,12,0,3,0)[i];add(m1,t0+h*b,wob(r+12+(sh if r==29 else 0),int(l*b*SR),rt,(i+sec)%3),.20)
        else:
            n3=int(8*b*SR);add(m1,t0,np.tanh(reese(r+12,n3,300+180*(q%4),q%3)*1.7)*adsr(n3,.05,.1),.15)
            for k in range([4,8,16,32][q%4]):add(m3,t0+k*8/[4,8,16,32][q%4]*b,snare(1),(.05+.02*(q%4)))
        if sec%3!=0 and q%2:
            for i,m in enumerate((ns[3]+24,ns[2]+24,ns[1]+24)):n3=int(.5*b*SR);x=np.tanh((saw(f(m),n3,0,3600)+saw(f(m+.1),n3,1,3600))*1.4)*adsr(n3,.004,.12);add(m2,t0+(6.5+i*.5)*b,x,.07,.3)
        if q%4==0:add(dr,t0,boom(),.26);add(m3,t0,crash(),.14)
        if q%8==3 or q%12==11:add(m3,t0+4*b,riser(4*b),.12)
    D=T.duck
    return reverb(pad*D,2.8,.8)+reverb(delay(pl,.75*b*2,.5,.42),2.6,.7)+lo*(.35+.65*D)+reverb(dr,1,.2),m1*(.25+.75*D)+reverb(delay(m2,.75*b,.45,.4),1.6,.4)+reverb(m3,.9,.18)

def bullrun():
    """Bull Run. 103 BPM metal, D minor: clean picked guitar and low strings, then the wall of guitars and double kick."""
    T=Tr(36);b=T.b;cl=mk();st=mk();bs=mk();dr=mk();gt=mk();ld=mk();m3=mk()
    P=[(38,[50,57,62,65]),(38,[50,57,62,65]),(34,[53,58,62,65]),(36,[52,55,60,64]),(38,[50,57,62,65]),(41,[53,57,60,65]),(43,[50,55,58,62]),(45,[49,52,57,61])]
    # riffs in 16ths: (step, length, semitones over the root, palm muted)
    RF=[[(0,2,0,0),(2,1,0,1),(3,1,0,1),(4,1,0,1),(5,1,0,1),(6,2,3,0),(8,1,0,1),(9,1,0,1),(10,2,5,0),(12,1,0,1),(13,1,0,1),(14,2,3,0)],
        [(0,3,0,0),(3,1,0,1),(4,1,0,1),(6,1,0,1),(7,1,0,1),(8,3,7,0),(11,1,0,1),(12,2,5,0),(14,2,3,0)],
        [(0,8,0,0),(8,8,0,0)]]
    @lru_cache(None)
    def guitar(ro,rf,take):
        n=int(4*b*SR);x=np.zeros(n+SR);d=(-.05,.06)[take]
        for s,l,u,pm in RF[rf]:
            i=int((s*.25*b+(.004 if take else 0))*SR);m=int(l*.25*b*SR);t=np.arange(m)/SR;cu=750 if pm else 2600;r=ro+{(3,34):4,(3,29):4,(3,41):4,(3,36):2,(3,33):1,(5,34):7}.get((u,ro),u)
            y=sum(g*saw(f(r+o+d),m,take*2+j,cu) for j,(o,g) in enumerate(((0,1),(7,.75),(12,.6))))+.25*rg.standard_normal(m)*np.exp(-t*160)
            x[i:i+m]+=y*(np.exp(-t*15) if pm else .55+.45*np.exp(-t*2))*adsr(m,.002,.012)*(1.25 if pm else 1)
        y=np.tanh(filt(x,110)*7);y=np.tanh(filt(y,90,5200)*1.6);y=filt(y,85,4300,3);y+=.45*filt(y,90,190)+.35*filt(y,1800,3400);return y[:n]
    def solo(m,l,bend=0):
        n=int((l*b+.12)*SR);t=np.arange(n)/SR;q=f(m)*2**((-bend*np.exp(-t*16)+.22*np.sin(2*np.pi*5.6*t)*np.clip(t*3-.6,0,1))/12);ph=2*np.pi*np.cumsum(q)/SR
        y=sum(np.sin(k*ph)/k for k in range(1,10));return filt(np.tanh(np.tanh(y*3)*1.5),350,4200)*adsr(n,.008,.11)
    M=[[(0,69,1.5,2),(1.5,72,.5,0),(2,74,2,2)],[(0,77,1,1),(1,76,.5,0),(1.5,74,.5,0),(2,69,2,0)],[(0,70,1,0),(1,74,1,0),(2,77,1.5,2),(3.5,76,.5,0)],[(0,79,1.5,2),(1.5,76,.5,0),(2,72,2,0)],[(0,81,1.5,2),(1.5,77,.5,0),(2,74,1,0),(3,77,1,0)],[(0,72,1,0),(1,77,1,0),(2,81,2,2)],[(0,82,1.5,2),(1.5,79,.5,0),(2,74,2,0)],[(0,76,1,0),(1,73,1,0),(2,81,2,2)]]
    for q in range(36):
        ph=q//4;ro,ns=P[q%8];t0=q*4*b;br=ph in(4,);n=int(4*b*SR+.6*SR);ch=ph in(2,3,6,7)
        for k in range(8):m=[ns[0],ns[2],ns[3],ns[1],ns[2],ns[3],ns[1],ns[2]][k]+(12 if ch and k in(2,5) else 0);add(cl,t0+k*.5*b,string(m,2.2,.55),.21,.5*np.sin(k*2.3))
        for j,m in enumerate(ns):add(st,t0,(saw(f(m-.06),n,j,800)+saw(f(m+.07),n,j+2,800))*adsr(n,.4,.6),.042,(j-1.5)*.5)
        if ch or br:add(st,t0,choir(ns[2]+(12 if ns[2]<58 else 0),n)*adsr(n,.6,.7),.17,.2)
        for k in range(8):n2=int(.5*b*SR);x=np.tanh(saw(f(ro-12 if ro>=40 else ro),n2,0,700)*1.8)*adsr(n2,.004,.03,.7,.2);add(bs,t0+k*.5*b,x,.21)
        for h in(0,2.5) if q%2==0 else(0,1.5,2.5):add(dr,t0+h*b,kick(52,120,11),.36);T.pump(q*4+h,.25,9)
        for h in(1,3):add(dr,t0+h*b,snare(.85,190,13),.23)
        for k in range(8):add(dr,t0+k*.5*b,nz(.09,6500,13500,40),.05*(1 if k%2==0 else .6),.3)
        # match layer
        rf=2 if br else 1 if ch else 0
        for tk,p in((0,-.85),(1,.85)):add(gt,t0,guitar(ro if ro<42 else ro-12,rf if q%4<3 or br else 1-rf,tk),.20,p)
        for k in range(16):
            if (not br and (ch or k%4 in(0,2,3))) or (br and k%8==0):add(m3,t0+k*.25*b,kick(56,210,17,3),.20*(1 if k%4==0 else .8))
            if br and q%4==3:add(m3,t0+k*.25*b,snare(1),.06+.012*k)
        for h in(1,3):add(m3,t0+h*b,snare(1.3,200,11),.32)
        for h in range(4):add(m3,t0+h*b,nz(.35,5000,13500,9),.09,-.35)
        if q%4==0:add(m3,t0,crash(2.8),.20,.3)
        if q%4==3 and not br:
            for i,p in enumerate((150,150,118,118,92,92)):t=np.arange(int(.3*SR))/SR;add(m3,t0+(2.5+i*.25)*b,np.tanh(np.sin(2*np.pi*(p*t+50*(1-np.exp(-t*30))/30))*np.exp(-t*11)*2),.24,-.5+.2*i)
        if ch or br:
            for h,m,l,bd in M[q%8]:
                add(ld,t0+h*b,solo(m,l,bd),.115,.08)
                if ph in(3,7):add(ld,t0+h*b,solo(m-(5 if q%8==7 else 12),l,bd),.06,-.3)
        if q%18==0:add(dr,t0,boom(),.2)
    return reverb(delay(cl,.75*b,.35,.25),2.2,.45)+reverb(st,2.4,.6)+bs*T.duck+reverb(dr,1,.18),reverb(gt,.5,.07)+reverb(delay(ld,.75*b,.4,.3),1.8,.4)+reverb(m3,.9,.16)

def fin(x,peak):
    F=np.fft.rfft(filt(x,30,16500));w=np.fft.rfftfreq(N,1/SR);F*=10**((-4.5/(1+(w/105)**3)+5/(1+(1500/np.maximum(w,1))**1.6))/20);x=np.fft.irfft(F,N);x=np.tanh(x/np.percentile(abs(x),99.5)*.9);return x/abs(x).max()*peak
TR=dict(midnight=midnight,liquid=liquid,margin=margin,blackvault=blackvault,redcandle=redcandle,darkpool=darkpool,squeeze=squeeze,flashcrash=flashcrash,bullrun=bullrun)
# keeps the newer, denser tracks as loud as the first ones
TRIM={('redcandle','menu'):.93,('redcandle','match'):.9,('darkpool','match'):.92,('squeeze','menu'):.86,('squeeze','match'):.9,('flashcrash','menu'):.9,('flashcrash','match'):.79,('bullrun','menu'):.9,('bullrun','match'):.77}
if __name__=='__main__':
    name=sys.argv[1];out=sys.argv[2] if len(sys.argv)>2 else 'music';H=SR//2
    for lay,x in zip(('menu','match'),TR[name]()):
        x=fin(x,(.8 if lay=='menu' else .7)*TRIM.get((name,lay),1));y=np.concatenate([x[:,-H:],x,x[:,:H]],1);p=(np.clip(y.T,-1,1)*32767).astype('<i2').tobytes();fn=f'{out}/{name}-{lay}.mp3'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k',fn],input=p,check=True)
        F=np.abs(np.fft.rfft(x[0]))**2;w=np.fft.rfftfreq(N,1/SR);B=[F[(w>=a)&(w<z)].sum()/F.sum() for a,z in((0,60),(60,150),(150,500),(500,2000),(2000,16000))]
        print(name,lay,'rms',round(float(np.sqrt((x**2).mean())),3),'bands',[round(float(q),3) for q in B],'per 8 parts',[round(float(np.sqrt((q**2).mean())),2) for q in np.array_split(x[0],8)],os.path.getsize(fn))
