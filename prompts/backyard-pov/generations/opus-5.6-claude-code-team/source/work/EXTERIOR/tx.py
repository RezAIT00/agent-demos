"""Small numpy/opencv texture kit shared by the EXTERIOR texture scripts."""
import numpy as np, cv2, os, sys
K=.5 if '--half' in sys.argv else 1.   # half-size preview mode: every pixel size below is given at full size and scaled by K
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT=os.path.join(ROOT,'assets','EXTERIOR'); PRE=os.path.join(ROOT,'work','EXTERIOR','prev'); PH=os.path.join(ROOT,'assets','ph')
f32=np.float32
def rng(s): return np.random.default_rng(s)
def noise(h,w,cx,cy=None,seed=0):
    """smooth value noise 0-mean unit-std, cell size cx,cy in px"""
    cy=max((cy or cx)*K,1.01); cx=max(cx*K,1.01); r=rng(seed); g=r.standard_normal((int(h/cy)+5,int(w/cx)+5)).astype(f32)
    ox,oy=r.random()*1.5,r.random()*1.5
    M=np.array([[1/cx,0,1+ox],[0,1/cy,1+oy]],f32); return cv2.warpAffine(g,M,(w,h),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REFLECT)*1.35
def fbm(h,w,c,oct=4,seed=0,gain=.55,ay=1.0):
    o=np.zeros((h,w),f32);a=1.;n=0
    for i in range(oct):
        cc=max(c/2**i,1.01); o+=a*noise(h,w,cc,max(cc*ay,1.01),seed*97+i); n+=a*a; a*=gain
    return o/np.sqrt(n)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def blur(a,s,scale=False): 
    s=s*K if scale else s
    if s<12: return cv2.GaussianBlur(a,(0,0),s)
    k=int(max(2,s//5)); h,w=a.shape[:2]; b=cv2.resize(a,(max(2,w//k),max(2,h//k)),interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(b,(0,0),s/k),(w,h),interpolation=cv2.INTER_CUBIC)
def lin(im): return (im.astype(f32)/255.)**2.2
def srgb(a): return (np.clip(a,0,1)**(1/2.2)*255+.5).astype(np.uint8)
def rd(p,g=False):
    a=cv2.imread(p,cv2.IMREAD_UNCHANGED); assert a is not None,p
    if a.ndim==3: a=a[...,:3][...,::-1]
    if g and a.ndim==3: a=a[...,1]
    return a
def save(name,a,q=93):
    p=os.path.join(OUT if K==1 else PRE,name); cv2.imwrite(p,a[...,::-1] if a.ndim==3 else a,[cv2.IMWRITE_JPEG_QUALITY,q]); print('wrote',name,a.shape,os.path.getsize(p)//1024,'KB',flush=True)
def norm16(a,lo,hi): return (np.clip((a-lo)/(hi-lo),0,1)*65535).astype(np.uint16)
def wrapsample(t,h,w,ang,sc,ox,oy):
    """sample tile t (wraps) rotated/scaled over an h x w canvas"""
    c,s=float(np.cos(ang)*sc),float(np.sin(ang)*sc); ox,oy=float(ox),float(oy); T=t.shape[0]; out=np.empty((h,w)+t.shape[2:],t.dtype); B=1024
    for y0 in range(0,h,B):
        yy,xx=np.mgrid[y0:min(h,y0+B),0:w].astype(f32); mx=(xx*c-yy*s+ox)%T; my=(xx*s+yy*c+oy)%T
        out[y0:y0+B]=cv2.remap(t,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
    return out
def patchwork(ts,h,w,seed,cell=420,k=3,sc=1.,rot=True):
    """blend k random placements of tiles ts (list of aligned maps, concatenated channels) so nothing repeats"""
    r=rng(seed); t=np.dstack(ts).astype(f32); acc=None; ws=None
    for i in range(k):
        a=r.random()*6.283 if rot else 0; p=wrapsample(t,h,w,a,sc/K*r.uniform(.92,1.08),*(r.random(2)*t.shape[0]))
        m=np.exp(3.2*fbm(h,w,cell,3,seed*31+i))[...,None]; acc=p*m if acc is None else acc+p*m; ws=m if ws is None else ws+m
    return acc/ws

def cached(name,fn):
    """float16 cache of slow layers in work/EXTERIOR/prev, one per size"""
    p=os.path.join(PRE,f'{name}_{"half" if K<1 else "full"}.npy')
    if os.path.exists(p): return np.load(p).astype(f32)
    a=fn(); np.save(p,a.astype(np.float16)); return a.astype(f32)
