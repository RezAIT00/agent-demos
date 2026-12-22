import numpy as np, cv2, os
import cv2, os
def save(p, a): q = p + ".part.png"; assert cv2.imwrite(q, a), p; os.replace(q, p)      # never leave a half-written file for a running render
rng=np.random.default_rng(11); N=2048; O='assets/SHELL/'
def fbm(n,oct,base,seed,ax=1.0):
    r=np.random.default_rng(seed); o=np.zeros((n,n),np.float32); a=1.
    for k in range(oct):
        b=base*2**k; g=r.standard_normal((max(2,int(b))+3,max(2,int(b*ax))+3)).astype(np.float32); o+=a*cv2.resize(g,(n,n),interpolation=cv2.INTER_CUBIC); a*=.55
    o-=o.min(); return o/o.max()
y,x=np.mgrid[0:N,0:N].astype(np.float32)/N; v=1-y          # v up
edge=np.minimum(np.minimum(x,1-x),np.minimum(v,1-v))
film=.35*fbm(N,5,3,1)**1.6+.35*np.exp(-v/.10)*(.4+fbm(N,5,6,2))+.45*np.exp(-edge/.012)*fbm(N,5,20,3)+.4*np.exp(-np.hypot(np.minimum(x,1-x),v)/.07)
st=np.zeros((N,N),np.float32)                                # wipe arcs
for i in range(26):
    c=(int(rng.uniform(-.3,1.3)*N),int(rng.uniform(.4,1.6)*N)); r=rng.uniform(.4,1.1)*N; a0=rng.uniform(200,320)
    for k in range(rng.integers(4,16)):
        cv2.ellipse(st,c,(int(r+k*rng.uniform(3,9)),int(r*.8+k*rng.uniform(3,9))),0,a0,a0+rng.uniform(15,60),float(rng.uniform(.15,.8)),int(rng.integers(1,4)),cv2.LINE_AA)
st=cv2.GaussianBlur(st,(0,0),1.3)*fbm(N,4,5,5)**1.5
film+=.35*st
for i in range(2600):                                        # specks and lint
    p=(int(rng.uniform(0,N)),int(rng.uniform(0,N))); cv2.circle(film,p,int(rng.choice([0,0,1,1,2])),float(rng.uniform(.5,1.6)),-1,cv2.LINE_AA)
for i in range(60):
    p=rng.uniform(0,N,2); q=np.cumsum(np.vstack([p,rng.normal(0,5,(9,2))]),0); cv2.polylines(film,[np.int32(q*8)],False,.8,1,cv2.LINE_AA,3)
sm=np.zeros((N,N),np.float32)
def finger(cx,cy,s,a,smear):
    h=int(s*3+smear+6); Y,X=np.mgrid[-h:h,-h:h].astype(np.float32); X2=X*np.cos(a)+Y*np.sin(a); Y2=-X*np.sin(a)+Y*np.cos(a); Y3=np.where(Y2>0,np.maximum(Y2-smear,0),Y2)
    e=np.exp(-((X2/s)**2+(Y3/(s*1.45))**2)**2); rd=.55+.45*np.sin(np.hypot(X2*1.0,Y2*.8+s*.4)*1.9+fbm(2*h,3,3,int(cx*7+cy))*6); g=e*rd*rng.uniform(.3,1)
    x0,y0=int(cx)-h,int(cy)-h; xa,ya,xb,yb=max(x0,0),max(y0,0),min(x0+2*h,N),min(y0+2*h,N)
    if xb>xa and yb>ya: sm[ya:yb,xa:xb]=np.maximum(sm[ya:yb,xa:xb],g[ya-y0:yb-y0,xa-x0:xb-x0])
for hnd in range(7):
    cx,cy=rng.uniform(.1,.9)*N,rng.uniform(.35,.93)*N; a=rng.uniform(-.5,.5)
    for k in range(rng.integers(2,5)): finger(cx+(k-1.5)*46+rng.normal(0,8),cy+abs(k-1.4)*22+rng.normal(0,8),rng.uniform(12,17),a+rng.normal(0,.12),rng.choice([0,0,0,40,90]))
sm+=.25*np.clip(fbm(N,4,7,8)-.62,0,1)*3; sm=cv2.GaussianBlur(sm,(0,0),1)
sp=np.zeros((N,N),np.float32)
for i in range(420):
    p=(int(rng.uniform(0,N)*8),int((1-rng.beta(1.2,2.2))*N*8)); r=rng.gamma(2.2,2.6)+1.5; cv2.circle(sp,p,int(r*8),float(rng.uniform(.25,.9)),1 if r<6 else 2,cv2.LINE_AA,3); 
    if rng.random()<.5: cv2.circle(sp,p,int(r*.7*8),float(rng.uniform(.05,.25)),-1,cv2.LINE_AA,3)
for i in range(16):                                          # runs
    p=np.array([rng.uniform(0,N),rng.uniform(.3,.8)*N]); pts=[p.copy()]
    for k in range(rng.integers(20,80)): p=p+[rng.normal(0,1.4),9]; pts.append(p.copy())
    cv2.polylines(sp,[np.int32(np.array(pts)*8)],False,float(rng.uniform(.15,.45)),int(rng.integers(2,5)),cv2.LINE_AA,3)
sp=cv2.GaussianBlur(sp,(0,0),.9)*(.4+.6*fbm(N,4,30,9))
o=np.dstack([sp,sm,film]).clip(0,1)                          # BGR = B,G,R
save(O+'glass_dirt.png',(o*255).astype(np.uint8)); print('film',film.mean(),'sm',sm.mean(),'sp',sp.mean())
cv2.imwrite('work/SHELL/tmp/glass_prev.jpg',cv2.resize((np.hstack([o[...,2],o[...,1],o[...,0]])*255).astype(np.uint8),(1950,650),interpolation=cv2.INTER_AREA))
