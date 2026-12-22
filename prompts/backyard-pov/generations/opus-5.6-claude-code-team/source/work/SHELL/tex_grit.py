"""grit.png, tileable 2.0 m: what low sun shows on any wooden floor. R = settled specks and grains, G = hair, lint, fibres, B = mottled dust film with wipe edges and dried droplets."""
import numpy as np
import cv2, os
def save(p, a): q = p + ".part.png"; assert cv2.imwrite(q, a), p; os.replace(q, p)
N=2048; rng=np.random.default_rng(404); S=np.zeros((N,N),np.float32); F=S.copy()
def band(lo,hi,seed): 
    f=np.fft.rfft2(np.random.default_rng(seed).standard_normal((N,N)).astype(np.float32)); k=np.hypot(np.fft.rfftfreq(N)[None],np.fft.fftfreq(N)[:,None]); f*=np.exp(-(k*lo)**2*1.2)*(1-np.exp(-(k*hi)**2*1.2)); o=np.fft.irfft2(f,(N,N)).astype(np.float32); return o/o.std()
dens=np.clip(.45+.55*band(60,420,1),.03,None); dens/=dens.max(); n=0
while n<26000:
    x,y=rng.uniform(0,N,2)
    if rng.random()>dens[int(y),int(x)]: continue
    n+=1; r=float(np.clip(rng.lognormal(-.85,.55),.22,3.0)); v=float(np.clip(rng.uniform(.25,1)*min(1,r*1.6),0,1)); p=(int(x*16),int(y*16))
    if r<.75: S[int(y),int(x)]=max(S[int(y),int(x)],v*r*1.3)
    else: cv2.ellipse(S,(int(x),int(y)),(int(round(r)),max(1,int(round(r*rng.uniform(.4,1))))),float(rng.uniform(0,180)),0,360,v,-1,cv2.LINE_AA)
for i in range(900):
    x,y=rng.uniform(0,N,2); a=rng.uniform(0,6.283); L=rng.gamma(2,16)+6; c=rng.normal(0,.04); pts=[]
    for k in range(int(L/3)+2): c+=rng.normal(0,.02); a+=c; x+=3*np.cos(a); y+=3*np.sin(a); pts.append((x,y))
    P=np.array(pts); v=float(rng.uniform(.25,.9))
    for dx in (-N,0,N):
        for dy in (-N,0,N): cv2.polylines(F,[np.int32((P+[dx,dy])*16)],False,v,1,cv2.LINE_AA,4)
film=np.clip(.42+.16*band(3,26,2)+.17*band(30,190,3)+.15*band(200,900,4),0,1); sm=band(6,700,5)
for i in range(110):
    x,y=rng.integers(20,N-20,2); r=int(rng.gamma(2,3)+3); cv2.circle(film,(int(x),int(y)),r,float(rng.uniform(.55,.9)),1,cv2.LINE_AA)
save("assets/SHELL/grit.png",(np.dstack([film,F,S]).clip(0,1)*255).astype(np.uint8)); print("grit",S.mean(),F.mean(),film.mean()); cv2.imwrite("work/SHELL/tmp/grit.jpg",(np.dstack([film,F,S]).clip(0,1)*255).astype(np.uint8)[:900,:900])
