# tiling greyscale grime maps -> assets/props_tex/g_*.jpg
import numpy as np,cv2,os
A='assets/other/ambientcg/';O='assets/props_tex/';N=2048;R=np.random.default_rng(7)
def L(p): return cv2.resize(cv2.imread(p,0),(N,N),interpolation=cv2.INTER_AREA).astype(np.float32)/255
def S(n,a,q=90): cv2.imwrite(O+n,(np.clip(a,0,1)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,q])
def fbm(cells,oct=4,seed=0):          # tiling value noise
    r=np.random.default_rng(seed);o=np.zeros((N,N),np.float32);w=1;t=0
    for k in range(oct):
        c=cells*2**k;g=r.random((c,c),dtype=np.float32);g=np.pad(g,2,mode='wrap')
        z=cv2.resize(g,None,fx=N/c,fy=N/c,interpolation=cv2.INTER_CUBIC);p=int(2*N/c);o+=w*z[p:p+N,p:p+N];t+=w;w*=.55
    o/=t;return (o-o.min())/(o.max()-o.min())
def wrapdraw(img,fn):
    P=256;big=np.zeros((N+2*P,N+2*P),np.float32);fn(big,P);b=big.copy()
    b[P:2*P]+=big[N+P:];b[N:N+P]+=big[:P];b[:,P:2*P]+=b[:,N+P:];b[:,N:N+P]+=b[:,:P];return img+b[P:P+N,P:P+N]
# dust: 2048 px = 0.40 m. fine film + specks + lint fibres + a few hairs
film=.35*R.random((N,N)).astype(np.float32);film=cv2.GaussianBlur(np.pad(film,8,mode='wrap'),(0,0),.8)[8:-8,8:-8];film=(film-film.mean())*2.2+.25
d=np.clip(film,0,1)*(.45+.75*fbm(5,4,1))
def specks(b,P):
    for r,n,a in ((1,5200,.5),(2,800,.65),(3,120,.8)):
        for x,y,v in zip(R.integers(P,N+P,n),R.integers(P,N+P,n),R.random(n)): cv2.circle(b,(int(x),int(y)),r if v>.4 else max(1,r-1),float(a*(.4+.6*v)),-1,cv2.LINE_AA)
def fibres(b,P):
    for n,ln,a in ((240,(20,60),.55),(60,(60,170),.6),(7,(260,420),.5)):
        for _ in range(n):
            l=R.uniform(*ln);m=14;h=R.uniform(0,6.28);c=R.normal(0,.12);p=[R.uniform(P,N+P,2)];
            for i in range(m): h+=c+R.normal(0,.13);p.append(p[-1]+l/m*np.array([np.cos(h),np.sin(h)]))
            cv2.polylines(b,[np.round(np.array(p)*16).astype(np.int32)],False,float(a*R.uniform(.5,1)),1,cv2.LINE_AA,4)
d=np.clip(d,0,1)*.55;d=wrapdraw(d,specks);d=wrapdraw(d,fibres);S('g_dust.jpg',d)
# finger smudges, wiping arcs, micro scratches
f=L(A+'Fingerprints002_2K/Fingerprints002_2K-JPG_Opacity.jpg');S('g_finger.jpg',f*np.clip(fbm(4,3,3)*1.9-.45,0,1)*1.3)
s=.55*L(A+'SurfaceImperfections001_2K/SurfaceImperfections001_2K-JPG_Opacity.jpg')+.35*L(A+'Smear003_2K/Smear003_2K-JPG_Roughness.jpg')+.35*fbm(6,5,4);S('g_smudge.jpg',s*.9)
S('g_scratch.jpg',L(A+'Scratches003_2K/Scratches003_2K-JPG_Opacity.jpg')*2.4)
S('g_spots.jpg',L(A+'SurfaceImperfections013_2K/SurfaceImperfections013_2K-JPG_Opacity.jpg')*1.3)
S('g_cloud.jpg',fbm(4,7,9))
