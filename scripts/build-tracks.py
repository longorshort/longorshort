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

def fin(x,peak):
    F=np.fft.rfft(filt(x,30,16500));w=np.fft.rfftfreq(N,1/SR);F*=10**((-4.5/(1+(w/105)**3)+5/(1+(1500/np.maximum(w,1))**1.6))/20);x=np.fft.irfft(F,N);x=np.tanh(x/np.percentile(abs(x),99.5)*.9);return x/abs(x).max()*peak
TR=dict(midnight=midnight,liquid=liquid,margin=margin,blackvault=blackvault)
if __name__=='__main__':
    name=sys.argv[1];out=sys.argv[2] if len(sys.argv)>2 else 'music';H=SR//2
    for lay,x in zip(('menu','match'),TR[name]()):
        x=fin(x,.8 if lay=='menu' else .7);y=np.concatenate([x[:,-H:],x,x[:,:H]],1);p=(np.clip(y.T,-1,1)*32767).astype('<i2').tobytes();fn=f'{out}/{name}-{lay}.mp3'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k',fn],input=p,check=True)
        F=np.abs(np.fft.rfft(x[0]))**2;w=np.fft.rfftfreq(N,1/SR);B=[F[(w>=a)&(w<z)].sum()/F.sum() for a,z in((0,60),(60,150),(150,500),(500,2000),(2000,16000))]
        print(name,lay,'rms',round(float(np.sqrt((x**2).mean())),3),'bands',[round(float(q),3) for q in B],'per 8 parts',[round(float(np.sqrt((q**2).mean())),2) for q in np.array_split(x[0],8)],os.path.getsize(fn))
