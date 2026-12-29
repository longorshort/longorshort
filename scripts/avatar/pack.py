import gzip,struct,json,numpy as np
A='/home/user/mhx/np/a/package/assets/'
def load(f):
    b=gzip.decompress(open(A+f,'rb').read());n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);o=8+n;o+=(-o)%4
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int32Array':'<i4','Int8Array':'i1'}
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
if __name__=='__main__':
    for f in ['base.pack','proxies/hair_short02.pack','proxies/outfit_male_casualsuit01.pack','targets.pack']:
        m,a=load(f);print(f,{k:(v if not hasattr(v,'__len__') else (type(v).__name__,len(v),str(v)[:160])) for k,v in m.items()});print({k:(v.shape,v.dtype.str,v[:6].tolist(),float(v.max())) for k,v in a.items()})
