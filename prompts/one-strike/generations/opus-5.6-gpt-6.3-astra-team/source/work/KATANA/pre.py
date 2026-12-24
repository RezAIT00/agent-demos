"""venv part: marching-cubes meshes -> tmp/KAT_*.npz"""
import numpy as np, cv2, sys
from skimage import measure
from scipy.ndimage import distance_transform_edt, gaussian_filter
rng=np.random.default_rng(4)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ---------------------------------------------------------------- tsuba
def tsuba(sw,h=.36,tag=''):
    k=20; S=84*k; yy,xx=np.mgrid[0:S,0:S]; x=(xx+.5)/k-42; y=(yy+.5)/k-42; r=np.hypot(x,y*.985); th=np.arctan2(y,x)
    im=np.zeros((S,S),np.uint8); q=lambda a: (np.asarray(a)*k+42*k).astype(np.int32)
    def stroke(pts,w0,w1=None):
        pts=np.asarray(pts,float); w1=w0 if w1 is None else w1
        for i in range(len(pts)-1):
            w=w0+(w1-w0)*i/len(pts); cv2.line(im,tuple(q(pts[i])),tuple(q(pts[i+1])),255,int(max(1,w*k)),cv2.LINE_AA)
    rel=np.zeros((S,S),np.float32)
    if sw=='A':
        rim=(r<38.6)&(r>33.2); im[rim]=255
        # wheel: spokes, inner felly; the lower part is swallowed by breaking waves
        for i in range(16):
            a=2*np.pi*(i+.5)/16+rng.normal(0,.012); s=np.linspace(12,35,12); w=1.5+rng.normal(0,.12); stroke(np.stack([s*np.cos(a),s*np.sin(a)],-1),w,w*1.25)
        cv2.circle(im,tuple(q((0,0))),int(27.2*k),255,int(1.7*k),cv2.LINE_AA)
        for i,(a0,R,sg) in enumerate(((-150,9.2,1),(-108,10.5,1),(-64,9.6,1),(-28,7.6,1),(158,7.5,1),(38,7.2,-1))):
            c=np.array([np.cos(np.radians(a0)),np.sin(np.radians(a0))])*25.5; t=np.linspace(0,1,80); an=np.radians(a0)+np.pi+sg*(t*4.9-1.2); rr=R*(1-.80*t)
            p=c+np.stack([rr*np.cos(an),rr*np.sin(an)],-1); cv2.fillPoly(im,[q(p[:44])],0); stroke(p,2.9,1.2)
            for b in (1.0,.62): cv2.circle(im,tuple(q(p[-1]+rng.normal(0,1.6,2))),int(b*k),255,-1,cv2.LINE_AA)
        hub=(np.abs(x/11.8)**2.3+np.abs(y/21.)**2.3)<1; im[hub]=255; im[r>38.6]=0
        for j in range(5): rel-=.16*np.exp(-((r-34.4-j*.85-.35*np.sin(th*22+j*2.2))/.16)**2)*(np.sin(th*3+1)>-.2)*(r>33.4)
        re=1.6
    else:
        rr=36.6+2.1*np.cos(4*th); im[r<rr]=255
        for a0 in (40,140,220,320):                                         # boar's-eye hearts
            c=np.radians(a0); u=(x*np.cos(c)+y*np.sin(c)-25.5)/5.2; v=(-x*np.sin(c)+y*np.cos(c))/5.2; ht=(u*u+(v*1.02)**2-1)**3-(v*1.02)**2*(-u*1.0)**3*0
            im[(u*u+(1.25*v-.75*np.sqrt(np.abs(u)+1e-6)*0)**2<1)&~(((u-.95)**2+v*v)<.32)]=0
        for sg in (1,-1):                                                  # two waning moons
            m=(np.hypot(x-sg*20.5,y)<10.5)&~(np.hypot(x-sg*14.8,y+1.5)<10.6); im[m]=0
        for sg in (1,-1): im[np.hypot(x-2*sg,y-sg*29)<2.3]=0
        rel+=.55*sm(rr-3.4,rr-2.7,r)
        for i in range(26):
            a=rng.uniform(0,2*np.pi); R=rng.uniform(14,33); s=np.linspace(0,1,20)*rng.uniform(4,12); w=a+s/ max(R,1); px=(R+1.2*np.sin(s*.7))*np.cos(w); py=(R+1.2*np.sin(s*.7))*np.sin(w); l=np.zeros((S,S),np.uint8); cv2.polylines(l,[q(np.stack([px,py],-1))],False,255,int(.28*k),cv2.LINE_AA); rel-=.13*(l/255.)
        re=1.1
    im=cv2.GaussianBlur(im,(0,0),.12*k); inn=im>127; sdf=(distance_transform_edt(inn)-distance_transform_edt(~inn))/k; sdf=gaussian_filter(sdf,1.5)
    ham=cv2.resize(rng.standard_normal((30,30)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC)*.075+cv2.resize(rng.standard_normal((90,90)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC)*.015
    rel=gaussian_filter(rel,2.2)+ham
    ax=np.arange(-41,41,h); iu=((ax+42)*k).astype(int); s2=sdf[np.ix_(iu,iu)].T; r2=rel[np.ix_(iu,iu)].T; az=np.arange(-3.6,3.6,h); Z=np.abs(az)[None,None]
    a=re-s2[...,None]; b=re-(2.35+r2[...,None]-Z); f=re-np.hypot(np.maximum(a,0),np.maximum(b,0))-np.maximum(np.minimum(-np.maximum(a,b),0),0)
    f=np.where((a<0)&(b<0),re-np.maximum(a,b),f)
    V,F,_,_=measure.marching_cubes(f.astype(np.float32),0.,spacing=(h,)*3); V=(V+[-41,-41,-3.6])*1e-3
    np.savez(f'tmp/KAT_tsuba{tag}_{sw}.npz',V=V,F=F); print(len(F))
def kuri():
    hk=.0085; h=.00025; lo=(-.001,-.0063,-.0135); hi=(.0093,.0063,.0135); X,Y,Z=np.meshgrid(*[np.arange(lo[i],hi[i]+h,h) for i in range(3)],indexing='ij')
    e=1-np.sqrt((X/hk)**2+np.abs(Y/.0056)**2+np.abs(Z/.0125)**2.6); hol=np.hypot((X-.0038)/.0030,Y/.0036)-1; v=np.minimum(e*.0056,hol*.003)
    V,F,_,_=measure.marching_cubes(v.astype(np.float32),0.,spacing=(h,)*3); np.savez('tmp/KAT_kuri.npz',V=V+np.array(lo),F=F)
for a in sys.argv[1:]: kuri() if a=='K' else tsuba(a[0],.75,'L') if a.endswith('L') else tsuba(a)
