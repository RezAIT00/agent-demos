import os; os.environ["OPENCV_IO_ENABLE_OPENEXR"]="1"
import numpy as np, cv2
from scipy.ndimage import map_coordinates, gaussian_filter
T=os.path.join(os.path.dirname(os.path.abspath(__file__)),"tex")
def spec(h,w,beta,seed,aniso=1.0,lo=0):
    r=np.random.default_rng(seed); fy=np.fft.fftfreq(h)[:,None]*h; fx=np.fft.rfftfreq(w)[None]*w
    k=np.sqrt((fx*h/w*aniso)**2+fy**2); k[0,0]=1; a=k**(-beta); a[k<lo]=0; a[0,0]=0
    n=np.fft.irfft2(a*np.exp(2j*np.pi*r.random(k.shape)),s=(h,w)); n-=n.mean(); return (n/n.std()).astype(np.float32)
def samp(a,u,v): return map_coordinates(a,[np.mod(v,1)*a.shape[0],np.mod(u,1)*a.shape[1]],order=1,mode='wrap')
# --- shared haze formula (same in build.py) ---
MOON=np.array([.09,.90,.43]); MOON/=np.linalg.norm(MOON)
A=np.array([.0085,.0128,.0195])*.8; B=np.array([.020,.031,.047]); C=np.array([.055,.078,.105])
def haze(d):
    m=np.clip(d@MOON,0,1)[...,None]; return A+B*m**5+C*m**32
if __name__=="__main__":
    H,W=1024,4096
    el=(1-(np.arange(H)+.5)/H)*np.pi/2; az=(np.arange(W)+.5)/W*2*np.pi-np.pi
    E,Z=np.meshgrid(el,az,indexing='ij'); d=np.stack([np.cos(E)*np.cos(Z),np.cos(E)*np.sin(Z),np.sin(E)],-1)
    n1=spec(2048,2048,1.75,1); n2=spec(2048,2048,1.55,2); n3=spec(2048,2048,1.4,3,lo=8)
    q=.052/(d[...,2]+.22); u=d[...,0]*q+.31; v=d[...,1]*q+.12
    wx=samp(n1,u*.7+.4,v*.7)*.030; wy=samp(n2,u*.7,v*.7+.6)*.030
    c=samp(n1,u+wx,v+wy)*.75+samp(n2,u*1.7+wy,v*1.7-wx)*.42+samp(n3,u*2.6+wx*2,v*2.6)*.09
    dens=np.log1p(np.exp((c+.30)*3))/2.0           # optical depth, soft
    lit=samp(n1,u+wx+.012*0,v+wy+.006)*.75+samp(n2,u*1.7+wy,v*1.7-wx+.014)*.42
    edge=np.clip((c-lit)*1.6,0,1.6)                   # side facing the glow is brighter
    m=np.clip(d@MOON,0,1)[...,None]
    glow=C*2.2*m**26+B*1.6*m**6+A*1.2
    T1=np.exp(-dens*1.35)[...,None]
    sky=glow*(.12+1.25*T1)+ (A*1.6+B*.9*m**4)*(edge[...,None]*.8+.35)
    hz=haze(d); f=np.exp(-np.clip(d[...,2],0,1)/.10)[...,None]   # sinks into the fog at the horizon
    sky=sky*(1-f)+hz*f
    sky=np.maximum(sky,0).astype(np.float32); print("sky max",sky.max(),"mean",sky.mean())
    cv2.imwrite(T+"/sky.hdr",sky[...,::-1])
    for i in range(3):                                # tileable fog strips, tall wisps stretched sideways
        a=spec(512,4096,1.75,20+i,1.6)+.45*spec(512,4096,1.45,40+i,1.2); wrp=spec(512,4096,2.0,60+i)
        yy,xx=np.mgrid[0:512,0:4096].astype(np.float32); a=map_coordinates(a,[yy+wrp*14,xx+wrp[::-1]*20],order=1,mode='wrap')
        a=(a-a.mean())/a.std(); a=1/(1+np.exp(-(a*1.35-.15)))
        cv2.imwrite(T+f"/fog{i}.png",(a*65535).astype(np.uint16))
    cv2.imwrite(T+"/_sky_preview.png",(np.clip(sky[...,::-1]*6,0,1)**(1/2.2)*255).astype(np.uint8)[::2,::2])
