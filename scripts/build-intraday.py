import io,zipfile,json,urllib.request,concurrent.futures as cf,os,time
B='https://data.binance.vision/data/spot/monthly/klines/';OUT='intraday';os.makedirs(OUT,exist_ok=True)
C=[('BTC',2,1e3),('ETH',2,1e3),('SOL',2,1e3),('XRP',4,1),('DOGE',5,1)]
def get(s,tf,m):
    u=f'{B}{s}USDT/{tf}/{s}USDT-{tf}-{m}.zip'
    for k in range(3):
        try: d=urllib.request.urlopen(u,timeout=30).read();break
        except urllib.error.HTTPError as e:
            if e.code==404:return []
        except Exception: time.sleep(1)
    else: raise SystemExit('fail '+u)
    z=zipfile.ZipFile(io.BytesIO(d));R=[]
    for l in z.read(z.namelist()[0]).decode().splitlines():
        p=l.split(',')
        if not p[0].isdigit():continue
        t=int(p[0]);t=t//1000000 if t>1e14 else t//1000
        R.append((t,*map(float,p[1:6])))
    return R
def enc(s,tf,R,dec,name):
    k=10**dec;st=3600 if tf=='1h' else 300;g=[];a=[];pc=round(R[0][1]*k);t=R[0][0];p0=pc
    for i,(T,o,h,l,c,v) in enumerate(R):
        if T!=t: g.append([i,(T-t)//st])
        t=T+st;o,h,l,c=[round(x*k) for x in(o,h,l,c)]
        a+=[o-pc,h-max(o,c),min(o,c)-l,c-o,round(v if v<1e4 else v/1000) if False else int(float(f'{v:.3g}'))];pc=c
    json.dump({'t':R[0][0],'s':st,'d':dec,'p':p0,'g':g,'a':a},open(f'{OUT}/{name}.json','w'),separators=(',',':'))
    return [name,R[0][0],R[-1][0],len(R)]
M5=['2021-05','2022-06','2022-11','2023-03','2023-10','2024-03','2024-08','2024-11','2025-04','2025-10','2026-03','2026-09']
jobs=[]
for s,d,_ in C:
    for y in range(2020,2027): jobs.append((s,d,'1h',[f'{y}-{m:02}' for m in range(1,13)],f'{s}-1h-{y}'))
    for m in M5: jobs.append((s,d,'5m',[m],f'{s}-5m-{m}'))
def run(j):
    s,d,tf,ms,n=j;R=[r for m in ms for r in get(s,tf,m)]
    return enc(s,tf,R,d,n) if len(R)>3000 else None
with cf.ThreadPoolExecutor(12) as x: I=[r for r in x.map(run,jobs) if r]
json.dump(I,open(OUT+'/index.json','w'),separators=(',',':'));print(len(I),I[0],I[-1])
