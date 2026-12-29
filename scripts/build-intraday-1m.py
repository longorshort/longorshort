"""Builds the 1-minute crypto charts in /intraday from Binance's public monthly files: 15 days a month, four months each.
Run after build-intraday.py, from the repository root: python3 scripts/build-intraday-1m.py"""
import json,re,concurrent.futures as cf
src=open('scripts/build-intraday.py').read().split('M5=[')[0];exec(src)
MONTHS=['2022-11','2024-03','2025-04','2026-09'];jobs=[(s,d,m) for s,d,_ in C for m in MONTHS]
def run(j):
    s,d,m=j;R=get(s,'1m',m)
    if len(R)<20000:return None
    R=R[:15*1440];k=10**d;g=[];a=[];pc=round(R[0][1]*k);t=R[0][0];p0=pc
    for i,(T,o,h,l,c,v) in enumerate(R):
        if T!=t:g.append([i,(T-t)//60])
        t=T+60;o,h,l,c=[round(x*k) for x in(o,h,l,c)];a+=[o-pc,h-max(o,c),min(o,c)-l,c-o,int(float(f'{v:.3g}'))];pc=c
    n=f'{s}-1m-{m}';json.dump({'t':R[0][0],'s':60,'d':d,'p':p0,'g':g,'a':a},open(f'{OUT}/{n}.json','w'),separators=(',',':'));return [n,R[0][0],R[-1][0],len(R)]
with cf.ThreadPoolExecutor(5) as x:I=[r for r in x.map(run,jobs) if r]
L=[x for x in json.load(open(OUT+'/index.json')) if '-1m-' not in x[0]]+I
json.dump(L,open(OUT+'/index.json','w'),separators=(',',':'));print(len(I),'charts')
