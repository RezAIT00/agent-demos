"""Floor maps. floor_macro.png: whole room 8.0 x 5.5 m + hall (x -3.6..4.4, y -8.3..-0.1), R = wear (gloss lost, finish thinned), G = dust and dirt, B = mop/foot haze. scratch.png: tileable 1.6 m hairlines (R) + dents (G)."""
import numpy as np, cv2, sys
import cv2, os
def save(p, a): q = p + ".part.png"; assert cv2.imwrite(q, a), p; os.replace(q, p)      # never leave a half-written file for a running render
sys.path.insert(0,'core'); import layout as L
rng=np.random.default_rng(5); X0,X1,Y0,Y1=-3.6,4.4,-8.3,-0.1; P=400        # px per m
W,H=int((X1-X0)*P),int((Y1-Y0)*P)
def fbm(h,w,oct,cell,seed,g=.55):   # cell = px of the first octave
    r=np.random.default_rng(seed); o=np.zeros((h,w),np.float32); a=1.; s=0
    for k in range(oct):
        c=max(cell/2**k,1.5); q=r.standard_normal((int(h/c)+4,int(w/c)+4)).astype(np.float32); o+=a*cv2.resize(q,(w,h),interpolation=cv2.INTER_CUBIC); s+=a*a; a*=g
    return o/np.sqrt(s)
px=lambda x,y:(int((x-X0)*P*16),int((Y1-y)*P*16))
wear=np.zeros((H,W),np.float32); dirt=np.zeros((H,W),np.float32); haze=np.zeros((H,W),np.float32)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); wx=X0+xx/P; wy=Y1-yy/P
def lane(pts,width,val,blur):
    t=np.zeros((H,W),np.float32); cv2.polylines(t,[np.int32([px(*p) for p in pts])],False,1.,int(width*P),cv2.LINE_AA,4); return cv2.GaussianBlur(t,(0,0),blur*P)*val
wear=np.maximum.reduce([lane([(-1.7,-3.55)]+L.WALK_LANE_IN+[(0,-.1)],.42,1.0,.13),lane([(0,-.3),(.1,-1.8),(-.2,-4.6),(-.2,-8.3)],.38,.85,.13),lane([(.1,-1.3),(1.2,-1.5),(3.0,-1.15),(3.5,-1.3)],.4,.8,.15),lane([(-.3,-3.2),(-1.6,-3.6)],.4,.5,.15)])
wear+=np.exp(-(((wx-0)/.55)**2+((wy+.75)/.5)**2)**1.5)*.55+np.exp(-(((wx+1.75)/.38)**2+((wy+3.5)/.28)**2)**1.5)*.6
wear*=.72+.28*fbm(H,W,5,90,1); wear=np.clip(wear,0,1.2)
d=np.minimum(np.minimum(np.where(wy>-5.66,wx-X0,99),np.where(wy>-5.66,X1-wx,99)),np.minimum(np.where((wy>-5.66)&(abs(wx)>.55),-.16-wy,99),np.where((wy>-5.66)&((wx<-.75)|(wx>.36)),wy+5.66,99)))
hall=np.where(wy<-5.66,np.minimum(wx+.75,.35-wx),99); d=np.clip(np.minimum(d,np.where(hall>-.01,hall,99)),0,99)-.028
dirt=np.exp(-np.clip(d,0,9)/.035)*.9+np.exp(-np.clip(d,0,9)/.16)*.28
dirt+=np.exp(-((wx/.5)**2+((wy+.55)/.45)**2)**2)*.30                                  # grit tracked in by the door
dirt+=np.exp(-(((wx+3.05)/.6)**4+((wy+2.6)/1.15)**4))*.5                               # under the sofa edge
dirt*=np.clip(.75+.5*fbm(H,W,6,60,2),0,2); dirt+=np.clip(fbm(H,W,4,14,3)-1.5,0,3)*.25
for i in range(5200):                                                                 # specks, crumbs, lint seen as dots
    e=rng.random()<.55; x=rng.uniform(X0,X1); y=rng.uniform(Y0,Y1)
    if e: y=-.16-abs(rng.normal(0,.12)) if rng.random()<.6 else y; x=(X0+abs(rng.normal(0,.12))) if (rng.random()<.4) else x
    cv2.circle(dirt,px(x,y),int(rng.choice([4,6,9,13])),float(rng.uniform(.5,1.4)),-1,cv2.LINE_AA,4)
for i in range(420):                                                                  # hairs and lint
    x,y=rng.uniform(X0,X1),rng.uniform(Y0,Y1); a=rng.uniform(0,6.3); pts=[]
    for k in range(rng.integers(8,28)): a+=rng.normal(0,.35); x+=.004*np.cos(a); y+=.004*np.sin(a); pts.append(px(x,y))
    cv2.polylines(dirt,[np.int32(pts)],False,float(rng.uniform(.3,.8)),1,cv2.LINE_AA,4)
# mop swipes, shoe scuffs, drips dried on the finish
for i in range(150):
    c=(rng.uniform(X0,X1),rng.uniform(Y0,Y1)); a0=rng.uniform(0,360); r=rng.uniform(.5,1.3); cv2.ellipse(haze,px(*c),(int(r*P*16),int(r*P*.8*16)),0,a0,a0+rng.uniform(25,70),float(rng.uniform(.1,.45)),int(rng.integers(20,70)),cv2.LINE_AA,4)
haze=cv2.GaussianBlur(haze,(0,0),5); streak=np.zeros((H,W),np.float32)
for i in range(900):
    c=(rng.uniform(X0,X1),rng.uniform(Y0,Y1)); a0=rng.uniform(0,360); r=rng.uniform(.4,1.4); cv2.ellipse(streak,px(*c),(int(r*P*16),int(r*P*.8*16)),0,a0,a0+rng.uniform(10,45),float(rng.uniform(.1,.5)),int(rng.integers(1,5)),cv2.LINE_AA,4)
haze=.55*haze+.5*cv2.GaussianBlur(streak,(0,0),1.6); haze+=.25*np.clip(fbm(H,W,5,160,7)*.5+.5,0,1)
for i in range(130):                                                                  # dried drips and footprints of dust
    x,y=(rng.normal(0,.6),-.2-abs(rng.normal(0,.9))) if i<45 else (rng.uniform(1.2,4),rng.uniform(-2,-.6)) if i<85 else (rng.uniform(X0,X1),rng.uniform(-5.6,-.2))
    r=int(rng.gamma(2,2.2)+2)*16; cv2.circle(haze,px(x,y),r,float(rng.uniform(.2,.6)),1 if rng.random()<.6 else -1,cv2.LINE_AA,4)
def shoe(x,y,a,v):
    t=np.zeros((160,160),np.float32); cv2.ellipse(t,(80,50),(19,27),0,0,360,1.,-1,cv2.LINE_AA); cv2.ellipse(t,(80,112),(14,17),0,0,360,1.,-1,cv2.LINE_AA)
    t[(np.arange(160)//4%2==0)]*=.25; t*=np.clip(.5+.6*fbm(160,160,4,30,int(abs(x*1000))),0,1); M=cv2.getRotationMatrix2D((80,80),a,.95); t=cv2.GaussianBlur(cv2.warpAffine(t,M,(160,160)),(0,0),1.2)*v
    cx,cy=px(x,y); cx//=16; cy//=16; x0,y0=cx-80,cy-80
    if x0>=0 and y0>=0 and x0+160<W and y0+160<H: haze[y0:y0+160,x0:x0+160]+=t
for i in range(16): t=i/15; y=-.95-t*2.6; x=np.interp(-y,[.75,1.2,2.6,3.65],[0,-.1,-.75,-1.6])+(.11 if i%2 else -.11); shoe(x+rng.normal(0,.03),y+rng.normal(0,.05),float(rng.normal(18 if y<-1.4 else 4,8)),float(rng.uniform(.12,.42)))
o=np.dstack([haze,dirt,wear]).clip(0,1); save('assets/SHELL/floor_macro.png',(o*255).astype(np.uint8)); print(o.shape,o.mean((0,1)))
# tileable hairline scratches, 1.6 m = 2048 px
N=2048; sc=np.zeros((N,N),np.float32); de=np.zeros((N,N),np.float32)
def tl(img,pts,v,w):
    p=np.array(pts); 
    for dx in (-N,0,N):
        for dy in (-N,0,N):
            q=p+[dx,dy]
            if q[:,0].max()<0 or q[:,1].max()<0 or q[:,0].min()>N or q[:,1].min()>N: continue
            cv2.polylines(img,[np.int32(q*16)],False,v,w,cv2.LINE_AA,4)
for i in range(5200):
    p=rng.uniform(0,N,2); L_=rng.gamma(1.6,55)+12; a=rng.normal(np.pi/2,.9) if rng.random()<.6 else rng.uniform(0,np.pi); c=rng.normal(0,.0025); n=max(3,int(L_/14)); pts=[p]
    for k in range(n): a+=c*14; p=p+[14*np.cos(a),14*np.sin(a)]; pts.append(p)
    v=float(np.clip(rng.exponential(.22)+.06,0,1)); t=np.zeros(1); tl(sc,pts,v,1 if rng.random()<.96 else 2)
for i in range(90):                                    # drag marks: parallel bundles
    p=rng.uniform(0,N,2); a=rng.uniform(0,np.pi); m=rng.integers(3,9); L_=rng.uniform(60,260)
    for j in range(m): q=p+rng.normal(0,7,2); tl(sc,[q,q+[L_*np.cos(a),L_*np.sin(a)]],float(rng.uniform(.15,.7)),1)
for i in range(260):
    p=rng.uniform(4,N-4,2); cv2.ellipse(de,(int(p[0]),int(p[1])),(int(rng.integers(2,7)),int(rng.integers(1,4))),float(rng.uniform(0,180)),0,360,float(rng.uniform(.3,1)),-1,cv2.LINE_AA)
de=cv2.GaussianBlur(de,(0,0),1.1); save('assets/SHELL/scratch.png',(np.dstack([sc*0,de,sc]).clip(0,1)*255).astype(np.uint8))
a=cv2.resize((o*255).astype(np.uint8),(900,int(900*H/W)),interpolation=cv2.INTER_AREA); b=cv2.resize((np.dstack([sc*0,de,sc]).clip(0,1)*255).astype(np.uint8)[:900,:900],(a.shape[0],a.shape[0])); cv2.imwrite('work/SHELL/tmp/floor_prev.jpg',np.hstack([a,b]))
