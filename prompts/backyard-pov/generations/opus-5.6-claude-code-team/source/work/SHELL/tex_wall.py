"""Wall paint maps. peel.png: tileable 1.2 m orange-peel/roller height (R) + fine stipple (G). wall_<back|far|left|right>.png at 400 px/m: R = grime darkening, G = gloss patches (touch-ups, hand grease), B = height (.5 = flat: nail pops, fills, runs). trim.png: brush strokes R, chips/dirt G, dents B, tileable 1.0 x 0.125 m."""
import numpy as np, cv2
import cv2, os
def save(p, a): q = p + ".part.png"; assert cv2.imwrite(q, a), p; os.replace(q, p)      # never leave a half-written file for a running render
rng=np.random.default_rng(21); N=2048
def band(n,lo,hi,seed,m=None):           # tileable band-pass noise, feature size in px lo..hi
    m=m or n; r=np.random.default_rng(seed); f=np.fft.rfft2(r.standard_normal((m,n)).astype(np.float32)); ky=np.fft.fftfreq(m)[:,None]; kx=np.fft.rfftfreq(n)[None]; k=np.hypot(kx,ky)+1e-9
    f*=np.exp(-(k*lo)**2*1.2)*(1-np.exp(-(k*hi)**2*1.2)); o=np.fft.irfft2(f,(m,n)).astype(np.float32); return o/o.std()
big=band(N,11,30,1); mod=band(N,150,500,2); blob=np.clip(big+.25*mod-.15,-.2,1.25); blob=np.where(blob>.85,.85+(blob-.85)*.3,blob)      # spatter blobs with flattened tops
h=.75*blob+.22*band(N,5,12,3)*(.6+.3*np.clip(mod,-1,1)); h=(h-h.min())/(h.max()-h.min()); st=band(N,2.2,5,4)*.14+.5+band(N,5,9,5)*.08
save('assets/SHELL/peel.png',(np.dstack([h*0,st,cv2.GaussianBlur(h,(0,0),1.2)]).clip(0,1)*255).astype(np.uint8))
P=400
def fbm(h,w,oct,cell,seed,g=.55):
    r=np.random.default_rng(seed); o=np.zeros((h,w),np.float32); a=1.; s=0
    for k in range(oct):
        c=max(cell/2**k,1.5); q=r.standard_normal((int(h/c)+4,int(w/c)+4)).astype(np.float32); o+=a*cv2.resize(q,(w,h),interpolation=cv2.INTER_CUBIC); s+=a*a; a*=g
    return o/np.sqrt(s)
def wall(name,a0,a1,z1,seed,hand=(),kick=(),nails=(),fills=(),rubs=(),holes=()):
    """a = coordinate along the wall (world x or y)"""
    rng=np.random.default_rng(seed); W,H=int((a1-a0)*P),int(z1*P); q=lambda a,z:(int((a-a0)*P*16),int((z1-z)*P*16))
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); z=z1-yy/P; a=a0+xx/P
    g=np.zeros((H,W),np.float32); gl=np.zeros((H,W),np.float32); hh=np.full((H,W),.5,np.float32)
    g+=np.exp(-np.clip(z-.09,0,9)/.10)*.055*np.clip(.6+.6*fbm(H,W,5,24,seed+1),0,2)+np.exp(-np.clip(z-.09,0,9)/.5)*.07
    g+=np.exp(-(z1-z)/.05)*.10+np.exp(-np.minimum(a-a0,a1-a)/.05)*.12
    g+=np.clip(fbm(H,W,5,260,seed+2),0,3)*.035
    for (ca,cz,ra,rz,v) in hand:                                    # smeared hand grease
        e=np.exp(-(((a-ca)/ra)**2+((z-cz)/rz)**2)); g+=e*v*.30*np.clip(.3+.9*fbm(H,W,6,9,seed+3),0,2); gl+=e*v*1.6
        for i in range(int(46*v/.2)):
            p=(ca+rng.normal(0,ra*.7),cz+rng.normal(0,rz*.7)); t=np.zeros((40,40),np.float32); cv2.ellipse(t,(20,20),(int(rng.integers(3,5)),int(rng.integers(4,8))),float(rng.uniform(-40,40)),0,360,1.,-1,cv2.LINE_AA); t=cv2.GaussianBlur(t,(0,0),1)*rng.uniform(.03,.20)*np.clip(.65+.5*fbm(40,40,3,5,int(rng.integers(1e6))),0,1.3)
            cx,cy=q(*p); cx=cx//16-20; cy=cy//16-20
            if cx>0 and cy>0 and cx+40<W and cy+40<H: g[cy:cy+40,cx:cx+40]+=t; gl[cy:cy+40,cx:cx+40]+=t
    sc=np.zeros((H,W),np.float32)
    for (ca,w,z0,z1_,n) in kick:                                     # shoe, vacuum and chair marks
        for i in range(n):
            x,y=ca+rng.normal(0,w),z0*0+.10+(z1_-.10)*rng.beta(1.1,2.6); an=rng.normal(0,.35)+(np.pi if rng.random()<.5 else 0); l=rng.gamma(1.6,.016)+.004; b=rng.normal(0,.4)
            m=(x+l*.5*np.cos(an),y+l*.5*np.sin(an)+l*b*.2); cv2.polylines(sc,[np.int32([q(x,y),q(*m),q(x+l*np.cos(an),y+l*np.sin(an))])],False,float(np.clip(rng.exponential(.17)+.05,0,.7)),int(rng.choice([1,1,1,1,2])),cv2.LINE_AA,4)
    g+=cv2.GaussianBlur(sc,(0,0),.6)*np.clip(.75+.5*fbm(H,W,3,5,seed+4),0,1.4)
    for i in range(int((a1-a0)*7)):                                  # odd tiny marks anywhere
        x,y=rng.uniform(a0,a1),rng.uniform(.2,z1-.1); cv2.circle(g,q(x,y),int(rng.integers(6,26)),float(rng.uniform(.06,.4)),-1,cv2.LINE_AA,4)
    for (na,nz) in nails: cv2.circle(hh,q(na,nz),int(3.4*16),.5+float(rng.uniform(.12,.3)),-1,cv2.LINE_AA,4)
    for i in range(int((a1-a0)*3)):                                  # screw heads on studs: some pop, some dimple
        s=round(rng.uniform(a0,a1)/.406)*.406+rng.normal(0,.012); y=rng.uniform(.15,z1-.1); cv2.circle(hh,q(s,y),int(rng.uniform(2.6,4)*16),.5+float(rng.choice([-.10,.10,.16,.05])),-1,cv2.LINE_AA,4)
    for (fa,fz,r) in fills:                                          # filled and touched-up: smoother, different gloss
        e=np.exp(-((np.hypot(a-fa,(z-fz)*1.3)+.12*r*fbm(H,W,3,20,seed+6))/r)**6); gl+=e*.6; g-=e*.05
    # brushed cut-in round every edge and opening, then roller laps with one crisp edge each
    dd=np.minimum(z1-z,np.minimum(a-a0,a1-a)); 
    for h in holes: dd=np.minimum(dd,np.maximum(np.maximum(h[0]-a,a-h[1]),np.maximum(h[2]-z,z-h[3])))
    dd=np.minimum(dd,z-.09); wob=.012*fbm(H,W,3,120,seed+8); cut=1/(1+np.exp((dd-.058-wob)/.006)); gl+=cut*.42; g+=cut*.012
    x=a0+rng.uniform(0,.2)
    while x<a1:
        zt=z1-rng.uniform(.05,.09); zb=rng.uniform(.10,.16) if rng.random()<.7 else rng.uniform(.8,1.5); w=.225; e=a-x-.004*fbm(H,W,2,300,seed+int(x*50)%97); v=float(rng.normal(0,.085)); lap=np.clip(e/.004,0,1)*np.clip((x+w-a)/.03,0,1)*np.clip((z-zb)/.05,0,1)*np.clip((zt-z)/.05,0,1); gl+=lap*v; g+=lap*max(v,0)*.10
        ridge=np.exp(-((e)/.0028)**2)*np.clip((z-zb)/.05,0,1)*np.clip((zt-z)/.05,0,1)*np.clip(.4+.8*fbm(H,W,3,60,seed+int(x*31)%89),0,1); hh+=ridge*.030*(rng.random()<.45); x+=w*rng.uniform(.72,1.02)
    for (ca,cz,l,n) in rubs:                                         # chair backs rubbing: short flat grey smears, all at one height
        t=np.zeros((H,W),np.float32)
        for i in range(n): x=ca+rng.normal(0,l*.4); y=cz+rng.normal(0,.012); k=rng.uniform(.02,l*.5); cv2.line(t,q(x,y),q(x+k,y+rng.normal(0,.004)),float(rng.uniform(.10,.42)),int(rng.integers(1,6)),cv2.LINE_AA,4)
        t=cv2.GaussianBlur(t,(0,0),1.4)*np.clip(.6+.8*fbm(H,W,3,9,seed+9),0,1.3); g+=t*.8; gl+=t
    hh=cv2.GaussianBlur(hh,(0,0),1.1); gl+=.12*fbm(H,W,4,300,seed+7)+.25
    save(f'assets/SHELL/wall_{name}.png',(np.dstack([hh,gl,g]).clip(0,1)*255).astype(np.uint8)); return np.dstack([hh,gl,g])
b=wall('back',-3.6,4.4,2.55,31,holes=[(-3.22,-1.38,.55,2.12),(-.527,.527,0,2.10),(2.38,3.72,1.04,2.12)],rubs=[(1.32,.86,.12,9)],hand=[(-.62,1.17,.10,.13,.22),(-.60,.95,.05,.22,.10),(-1.3,1.2,.05,.25,.05),(.62,1.0,.06,.25,.08)],kick=[(-.85,.2,.09,.32,34),(-1.6,.5,.10,.30,22),(.9,.25,.09,.4,26),(-3.0,.4,.1,.35,16)],nails=[(-1.02,1.92),(-.96,1.50),(1.15,1.62)],fills=[(1.28,1.45,.05),(-.95,2.05,.06),(-.72,.55,.035)])
wall('far',-3.6,4.4,2.55,32,holes=[(-.77,.37,0,2.12)],rubs=[(-1.75,.93,.30,16),(2.5,.84,.14,8)],hand=[(.46,1.17,.09,.12,.2),(-.84,1.1,.05,.3,.08),(.42,1.0,.04,.3,.09)],kick=[(-1.1,.35,.09,.35,34),(.8,.35,.09,.4,34),(-2.6,.7,.1,.4,30),(2.5,.9,.1,.5,30)],nails=[(-1.6,1.7),(1.35,1.6),(1.36,1.52)],fills=[(1.36,1.75,.07),(-2.0,1.0,.05)])
wall('left',-5.66,-.16,2.55,33,rubs=[(-2.6,.80,.5,14)],kick=[(-4.2,.6,.1,.45,34),(-2.6,.7,.4,.8,24),(-.8,.3,.1,.3,14)],nails=[(-1.4,1.7),(-3.3,1.8)],fills=[(-1.0,1.2,.05),(-4.8,1.5,.06)])
wall('right',-5.66,-.16,2.55,34,hand=[(-4.9,1.1,.2,.3,.05)],kick=[(-5.1,.4,.1,.5,30)],nails=[(-5.0,1.6)],fills=[(-5.2,1.2,.06)])
# ceiling: 250 px/m, R stain/dust, G gloss, B height
P=250; H,W=int(5.5*P),int(8*P); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); x=-3.6+xx/P; y=-.16-yy/P; r=np.hypot((x+2.3)/1.5,(y+.62))
g=np.exp(-np.clip(np.maximum(abs(x+2.3)-.18,abs(y+.62)-.08),0,9)/.06)*.35*np.clip(.5+.8*fbm(H,W,5,30,41),0,2); d=np.hypot(x-1.1,y+4.35)+.05*fbm(H,W,4,60,42)
g+=np.exp(-((d-.21)/.012)**2)*.20+np.exp(-(d/.2)**6)*.06; g+=np.clip(fbm(H,W,5,200,43),0,3)*.03; g+=np.exp(-np.minimum(np.minimum(x+3.6,4.4-x),np.minimum(-.16-y,y+5.66))/.06)*.08
hh=np.full((H,W),.5,np.float32); p=[(-3.2,-3.35)]; 
for i in range(90): p.append((p[-1][0]+.03,p[-1][1]+rng.normal(0,.0035)))
cv2.polylines(hh,[np.int32([((a+3.6)*P*16,(-.16-b_)*P*16) for a,b_ in p])],False,.36,1,cv2.LINE_AA,4)
save('assets/SHELL/wall_ceil.png',(np.dstack([hh,g*0+.3,g]).clip(0,1)*255).astype(np.uint8))
# trim paint
W,H=4096,512; br=band(W,1.2,14,51,H); f=np.fft.rfft2(np.random.default_rng(52).standard_normal((H,W))); ky=np.fft.fftfreq(H)[:,None]; kx=np.fft.rfftfreq(W)[None]
s=np.fft.irfft2(f*np.exp(-(kx*260)**2)*np.exp(-(ky*5)**2)*(1-np.exp(-(ky*60)**2)),(H,W)).astype(np.float32); s/=s.std(); s=.5+.13*s+.015*br
c=np.zeros((H,W),np.float32); dn=np.full((H,W),.5,np.float32)
for i in range(420):
    p=(int(rng.uniform(8,W-8)),int(rng.uniform(4,H-4))); cv2.ellipse(c,p,(int(rng.gamma(1.6,1.8)+1),int(rng.gamma(1.4,1.2)+1)),float(rng.uniform(0,180)),0,360,float(rng.uniform(.2,1)),-1,cv2.LINE_AA)
for i in range(70):
    p=(int(rng.uniform(20,W-20)),int(rng.uniform(6,H-6))); cv2.ellipse(dn,p,(int(rng.integers(5,22)),int(rng.integers(3,9))),float(rng.uniform(-20,20)),0,360,float(rng.uniform(.15,.42)),-1,cv2.LINE_AA)
for i in range(40):                                             # sags / runs
    p=(int(rng.uniform(20,W-20)),int(rng.uniform(0,H-60))); cv2.ellipse(dn,p,(int(rng.integers(3,7)),int(rng.integers(16,50))),0,0,180,float(rng.uniform(.6,.9)),-1,cv2.LINE_AA)
dn=cv2.GaussianBlur(dn,(0,0),2.2); save('assets/SHELL/trim.png',(np.dstack([dn,c,s]).clip(0,1)*255).astype(np.uint8))
pv=cv2.resize((b.clip(0,1)*255).astype(np.uint8),(1600,510),interpolation=cv2.INTER_AREA); pk=cv2.cvtColor((h[:510,:800]*255).astype(np.uint8),cv2.COLOR_GRAY2BGR); tr=cv2.resize(cv2.imread('assets/SHELL/trim.png')[:, :800],(800,510)); cv2.imwrite('work/SHELL/tmp/wall_prev.jpg',np.vstack([pv,np.hstack([pk,tr])]))
