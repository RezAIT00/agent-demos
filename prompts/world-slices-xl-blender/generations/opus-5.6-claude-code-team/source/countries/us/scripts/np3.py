import numpy as np
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def _h(*k):
    h=np.uint32(2166136261)
    for v in k: h=(h^(np.asarray(v).astype(np.int64)&0xffffffff).astype(np.uint32))*np.uint32(16777619);h^=h>>np.uint32(13)
    h=h*np.uint32(1274126177);return (h^(h>>np.uint32(16)))
def _r(*k): return (_h(*k)&np.uint32(0xffff)).astype(np.float32)/65535
def _f(t): return t*t*t*(t*(t*6-15)+10)
def noise1(x,s=0): i=np.floor(x);f=_f(x-i);return ((_r(i,s)*(1-f)+_r(i+1,s)*f)*2-1).astype(np.float32)
def noise2(x,y,s=0):
    i,j=np.floor(x),np.floor(y);fx,fy=(x-i).astype(np.float32),(y-j).astype(np.float32);u,v=_f(fx),_f(fy)
    def g(a,b): t=_r(i+a,j+b,s)*6.2831853;return np.cos(t)*(fx-a)+np.sin(t)*(fy-b)
    return 1.5*((g(0,0)*(1-u)+g(1,0)*u)*(1-v)+(g(0,1)*(1-u)+g(1,1)*u)*v)
def noise3(x,y,z,s=0):
    i,j,k=np.floor(x),np.floor(y),np.floor(z);fx,fy,fz=[(p-q).astype(np.float32) for p,q in((x,i),(y,j),(z,k))];u,v,w=_f(fx),_f(fy),_f(fz);o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                h=_h(i+a,j+b,k+c,s);gx=(h&np.uint32(255)).astype(np.float32)/127.5-1;gy=((h>>np.uint32(8))&np.uint32(255)).astype(np.float32)/127.5-1;gz=((h>>np.uint32(16))&np.uint32(255)).astype(np.float32)/127.5-1
                o=o+(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)*(gx*(fx-a)+gy*(fy-b)+gz*(fz-c))
    return 1.1*o
from concurrent.futures import ThreadPoolExecutor as _T
_ex=_T(8)
def _fb(n,c,o,s,ridged):
    def one(c):
        t=0;a=1.;q=0
        for i in range(o):
            v=n(*c,s+i*17);t=t+a*((1-2*np.abs(v)) if ridged else v);q+=a;a*=.5;c=[p*2.03+13.7 for p in c]
        return t/q
    c=[np.asarray(p,np.float64) for p in c]
    if c[0].ndim==0 or c[0].size<60000: return one(c)
    k=min(24,c[0].shape[0]);P=[np.array_split(p,k) for p in c];return np.concatenate(list(_ex.map(one,[list(q) for q in zip(*P)])))
def fbm2(x,y,o=5,s=0,ridged=False): x,y=np.broadcast_arrays(x,y);return _fb(noise2,[x,y],o,s,ridged)
def fbm3(x,y,z,o=5,s=0,ridged=False): x,y,z=np.broadcast_arrays(x,y,z);return _fb(noise3,[x,y,z],o,s,ridged)
