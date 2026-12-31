"""Builds every chart in /intraday from Hydromancer Reservoir's free 1-minute candles (CC BY 4.0, https://hydromancer.xyz/docs/reservoir).
Stocks, indexes and metals keep New York trading hours only, 9:30 to 4:00 (1:00 on early-close days). Crypto keeps the full day.
Needs duckdb. Run from the repository root: python3 scripts/build-intraday.py [folder that keeps the ~2 GB of downloads]
intraday/m1 holds the same sessions as 1-minute candles, one file per market and month, for the smaller timeframes inside a game.
Changed from the source: candles are combined into 5 minutes and 1 hour, a minute with no trade repeats the last price with no volume,
sessions with thin trading or a stray print are left out, prices are rounded, volume is in thousands of dollars."""
import concurrent.futures as cf,datetime as D,glob,json,os,shutil,sys,time,urllib.request as U
import duckdb
SRC=sys.argv[1] if len(sys.argv)>1 else '/tmp/reservoir';OUT='intraday';A,B=D.date(2025,11,18),D.date(2026,12,20)
URL='https://huggingface.co/datasets/Hydromancer/hyperliquid-reservoir/resolve/main/candles_1m/candles_1m_%s.parquet'
# file name: (market, decimals)
NY={'NAS100':('xyz:XYZ100',0),'SP500':('xyz:SP500',1),'NVDA':('xyz:NVDA',2),'TSLA':('xyz:TSLA',2),'AAPL':('xyz:AAPL',2),'MSFT':('xyz:MSFT',2),'GOOGL':('xyz:GOOGL',2),'AMZN':('xyz:AMZN',2),'META':('xyz:META',2),
 'AMD':('xyz:AMD',2),'MU':('xyz:MU',2),'INTC':('xyz:INTC',2),'COIN':('xyz:COIN',2),'HOOD':('xyz:HOOD',2),'PLTR':('xyz:PLTR',2),'GOLD':('xyz:GOLD',1),'SILVER':('xyz:SILVER',2),'OIL':('xyz:CL',2)}
CRYPTO={'BTC':0,'ETH':1,'SOL':2,'XRP':4,'DOGE':5}
PERIODS=[('2025-11','2025-11-18','2026-03-01'),('2026-03','2026-03-01','2026-06-01'),('2026-06','2026-06-01','2026-09-01'),('2026-09','2026-09-01','2026-12-21')]
MIN1={'2026-03':('NAS100','SP500','NVDA','TSLA'),'2026-09':tuple(NY)}
CLOSED={'2025-11-27','2025-12-25','2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25'}
EARLY={'2025-11-28','2025-12-24','2026-11-27','2026-12-24'}

def fetch(d):
    p=f'{SRC}/{d}.parquet'
    for k in range(9):
        if os.path.exists(p):return
        try:
            b=U.urlopen(URL%d,timeout=60).read();open(p+'.part','wb').write(b);os.rename(p+'.part',p)
        except Exception as e:
            if k==8:raise
            time.sleep(12*(k+1) if '429' in str(e) else 2)

def group(R,m,anchor):
    """1-minute rows into m-minute ones. anchor(t) is the second its first bucket starts at."""
    out=[];q=m*60
    for t,o,h,l,c,v in R:
        a=anchor(t);k=a+(t-a)//q*q
        if out and out[-1][0]==k:x=out[-1];x[2]=max(x[2],h);x[3]=min(x[3],l);x[4]=c;x[5]+=v
        else:out.append([k,o,h,l,c,v])
    return out

def write(name,R,step,dec,ny):
    k=10**dec;g=[];a=[];t=R[0][0];p=p0=round(R[0][1]*k)
    for i,(T,o,h,l,c,v) in enumerate(R):
        if T!=t:
            assert (T-t)%step==0 and T>t,(name,i);g.append([i,(T-t)//step])
        t=T+step;o,h,l,c=(round(x*k) for x in(o,h,l,c));a+=[o-p,h-max(o,c),min(o,c)-l,c-o,int(float(f'{max(1,v/1000):.3g}')) if v else 0];p=c
    d={'t':R[0][0],'s':step,'d':dec,'p':p0,'g':g,'a':a}
    if ny:d['r']=1
    json.dump(d,open(f'{OUT}/{name}.json','w'),separators=(',',':'));return [name,R[0][0],R[-1][0],len(R)]

def months(s,R,dec,ny,V):
    """R: [(New York or UTC date, 1-minute row)], split into one file a month"""
    by={}
    for d,r in R:by.setdefault(d[:7],[]).append(r)
    V[s]=[[m,*write(f'm1/{s}-{m}',L,60,dec,ny)[1:]] for m,L in sorted(by.items())]

def main():
    os.makedirs(SRC,exist_ok=True)
    with cf.ThreadPoolExecutor(4) as x:list(x.map(fetch,[(A+D.timedelta(i)).isoformat() for i in range((B-A).days+1)]))
    shutil.rmtree(OUT,ignore_errors=True);os.makedirs(OUT+'/m1');V={};db=duckdb.connect();db.execute("set TimeZone='UTC'");I=[]
    names=[m for m,_ in NY.values()]+list(CRYPTO)
    db.execute(f"""create table v as select coin,epoch(minute)::bigint t,strftime(minute at time zone 'America/New_York','%Y-%m-%d') d,
      date_part('hour',minute at time zone 'America/New_York')*60+date_part('minute',minute at time zone 'America/New_York') m,open::double o,high::double h,low::double l,close::double c,(volume*close)::double usd
      from read_parquet('{SRC}/*.parquet') where asset_class='perp' and coin in ({','.join("'%s'"%n for n in names)})""")
    for s,(coin,dec) in NY.items():
        days={}
        for t,d,m,o,h,l,c,u in db.execute("select t,d,m,o,h,l,c,usd from v where coin=? and m>=570 and m<960 and dayofweek(d::date) between 1 and 5 order by t",[coin]).fetchall():
            if d in CLOSED or d in EARLY and m>=780:continue
            days.setdefault(d,{})[int(m)]=(t,o,h,l,c,u)
        good={}
        for d,M in days.items():
            n=210 if d in EARLY else 390
            if len({m//5 for m in M})<n/5*.97 or len(M)<n*.85 or max(x[2]/x[3] for x in M.values())>1.05 or min(M)>575:continue
            t0=next(iter(M.values()))[0]-(min(M)-570)*60;last=M[min(M)][1];R=[]
            for k in range(n):
                x=M.get(570+k)
                if x:R.append((t0+k*60,*x[1:]));last=x[4]
                else:R.append((t0+k*60,last,last,last,last,0))
            good[d]=(t0,R,len(M)/n)
        start={}
        for t0,R,_ in good.values():
            for r in R:start[r[0]]=t0
        an=start.__getitem__
        for p,a,b in PERIODS:
            L=[x for d,x in good.items() if a<=d<b]
            if len(L)<25:print('skip',s,p,len(L));continue
            R=[r for x in L for r in x[1]];I.append(write(f'{s}-5m-{p}',group(R,5,an),300,dec,1));cov=sum(x[2] for x in L)/len(L)
            if s in MIN1.get(p,()):
                if cov>=.96:I.append(write(f'{s}-1m-{p}',R,60,dec,1))
                else:print('no 1m',s,p,round(cov,3))
        R=[r for x in good.values() for r in x[1]];I.append(write(f'{s}-1h-2025',group(R,60,an),3600,dec,1));months(s,[(d,r) for d,x in good.items() for r in x[1]],dec,1,V);print(s,len(good),'sessions of',len(days))
    for s,dec in CRYPTO.items():
        R=db.execute("select t,o,h,l,c,usd from v where coin=? order by t",[s]).fetchall();zero=lambda t:0
        I.append(write(f'{s}-1h-2025',group(R,60,zero),3600,dec,0));months(s,[(D.datetime.fromtimestamp(r[0],D.timezone.utc).strftime('%Y-%m'),r) for r in R],dec,0,V);mon=lambda y,m,n=0:int(D.datetime(y,m,1,tzinfo=D.timezone.utc).timestamp())+n*86400
        for y,m in((2025,12),(2026,3),(2026,7),(2026,10)):
            lo,hi=mon(y,m),mon(y+m//12,m%12+1);I.append(write(f'{s}-5m-{y}-{m:02}',group([r for r in R if lo<=r[0]<hi],5,zero),300,dec,0))
        lo=mon(2026,10);I.append(write(f'{s}-1m-2026-10',[r for r in R if lo<=r[0]<lo+20*86400],60,dec,0))
    json.dump(V,open(f'{OUT}/m1/index.json','w'),separators=(',',':'))
    json.dump(I,open(f'{OUT}/index.json','w'),separators=(',',':'));print(len(I),'charts')
main()
