"""hamon + hada maps. u = z/0.72, v = side/2 + d_edge/0.064 ; 32768x2048 (1024 px / 32 mm per side)"""
import numpy as np, cv2, sys, os
W,H=32768,1024; L=0.72; D=0.032
def noise(rng,cu,cv,w=W,h=H,oct=1,gain=.5):
    """cubic value noise, cell size cu,cv in mm"""
    out=np.zeros((h,w),np.float32); a=1.
    for o in range(oct):
        nu=max(4,int(L*1000/cu*2**o)); nv=max(4,int(D*1000/cv*2**o))
        g=rng.standard_normal((nv+3,nu+3)).astype(np.float32)
        if nu>w: out+=a*cv2.resize(g,(w,h),interpolation=cv2.INTER_AREA)
        else: out+=a*cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC)
        a*=gain
    return out/out.std()
def gn(rng,su,sv,oct=2,gain=.45):
    """isotropic-looking gaussian noise (no grid), sigma in mm"""
    w,h=W//8,H//4; out=np.zeros((h,w),np.float32); a=1.
    for o in range(oct):
        g=cv2.GaussianBlur(rng.standard_normal((h,w)).astype(np.float32),(0,0),su/2**o*pxu/8,sigmaY=sv/2**o*pxv/4); out+=a*g/g.std(); a*=gain
    return cv2.resize(out/out.std(),(W,H),interpolation=cv2.INTER_CUBIC)
def n1(rng,c,oct=1,gain=.5):
    x=np.linspace(0,L*1000,W); out=np.zeros(W); a=1
    for o in range(oct):
        n=int(L*1000/c*2**o)+4; g=rng.standard_normal(n).astype(np.float32)[None]
        out+=a*cv2.resize(g,(W,1),interpolation=cv2.INTER_CUBIC)[0]; a*=gain
    return out/out.std()
def ss(a,b,x):
    x=np.asarray(x,np.float32); t=np.clip((x-np.float32(a))/np.float32(b-a) if np.isscalar(b) and np.isscalar(a) else (x-a)/(b-a),0,1).astype(np.float32); return t*t*(3-2*t)
def warp(img,dx,dy):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); return cv2.remap(img,xx+dx.astype(np.float32),yy+dy.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
pxu=W/(L*1000); pxv=H/(D*1000)
def side(sw,sd):
    rng=np.random.default_rng(100*sd+(7 if sw=='A' else 31)); base=np.random.default_rng(5 if sw=='A' else 9)
    x=np.linspace(0,L*1000,W); d=((np.arange(H)+.5)/pxv).astype(np.float32)
    if sw=='A':   # flowing notare with small gunome riding on it
        ph=np.cumsum(1/(26+7*n1(base,60)))*(x[1]-x[0])
        h=6.3+1.6*np.sin(2*np.pi*ph)+1.0*n1(base,34)+.55*n1(rng,9)+.33*n1(rng,3.2,2)
        ph2=np.cumsum(1/(7.5+1.8*n1(rng,20)))*(x[1]-x[0]); h+=(.75+.4*n1(base,45))*(np.abs(np.sin(np.pi*ph2))**.7-.6)
    else:         # aggressive clove / horse-tooth peaks
        ph=np.cumsum(1/(10.5+2.6*n1(base,24)))*(x[1]-x[0]); q=ph%1; k=np.floor(ph).astype(int)
        amp=base.uniform(1.6,6.2,k.max()+2)[k]; skew=base.uniform(.38,.62,k.max()+2)[k]
        t=np.where(q<skew,q/skew,(1-q)/(1-skew)); h=5.3+amp*ss(0,.8,t)+.7*n1(rng,5)+.4*n1(rng,1.8,2)
        h=cv2.GaussianBlur(h.astype(np.float32)[None],(0,0),14)[0]
    h=np.clip(h,2.6,15.5); h=np.where(x<40,h*ss(-10,40,x)*.9+.1*h,h)
    # past the yokote the temper line runs parallel to the edge
    ys=ss(672,684,x); h=h*(1-ys)+ys*(4.6+.5*n1(rng,8)+.25*n1(rng,2.5))
    lob=gn(rng,1.9,1.25); f=gn(rng,.6,.42); f2=noise(rng,.35,.28)
    amp=1.15 if sw=='A' else 1.7
    sg=(h[None]-d[:,None]).astype(np.float32)+amp*lob*ss(0,4,d)[:,None]+.22*f+.05*f2   # >0 = hardened; lobed like cloud
    soft=1.0+.5*np.clip(gn(rng,7,4,1),-1.2,1.8)                    # line goes from tight to misty along the blade
    body=ss(-1,1,sg/soft); band=np.exp(-((sg-.5)/.7)**2)
    streak=noise(rng,9,.12,oct=2); mist=noise(rng,6,2.6,oct=3); ashi=noise(rng,1.3,8,oct=2)
    deep=ss(.6,4,sg)
    w=body*(.70+.05*mist)+.10*band*body+deep*(.03*streak+.12-.10*ss(.5,1.9,ashi)*ss(6.5,1.5,sg))
    gr=noise(rng,.13,.11); near=np.exp(-(sg/1.0)**2)
    w+=near*(.055*gr+.22*ss(1.7,2.6,gr))                              # nie grains along the line only
    if sw=='B':
        isl=gn(rng,2.2,.95); w=np.maximum(w,.55*ss(1.25,2.3,isl)*ss(-6.5,-1.2,sg))
    w+=.05*ss(.2,1.6,noise(rng,30,3,oct=3))*(1-body)                 # utsuri, ghost of the hamon
    w+=.10*ss(1.1,.15,d)[:,None]                                     # milky edge
    # hada: folded grain = contour lines of a warped, stretched field
    g=noise(rng,38,3.4,oct=2,gain=.45)*1.15+.34*noise(rng,7.5,2.0,oct=2)
    burl=noise(rng,11,5.0); g+=.55*ss(.8,2.2,burl)*burl
    ln=.5+.5*np.sin(2*np.pi*(g*4.2+d[:,None]/2.0)); ln2=.5+.5*np.sin(2*np.pi*(g*10.5+d[:,None]/.75+.3*noise(rng,3,.8)))
    vis=ss(-.6,1.5,noise(rng,24,7)); brk=.35+.65*ss(-.7,.8,noise(rng,2.2,.35))
    tick=ss(2.1,3.0,noise(rng,1.1,.09))                                 # short bright polishing flecks
    hd=.30+vis*brk*(.30*ln**7+.34*ln2**5)+.05*noise(rng,2.5,.07)+.35*tick+.03*noise(rng,14,5)
    return w,hd,h
if __name__=="__main__":
    sw=sys.argv[1]; o=[side(sw,s) for s in (0,1)]
    for i,n in ((0,"hamon"),(1,"hada")):
        a=np.vstack([o[0][i],o[1][i]]); a=(np.clip(a,0,1)*255+np.random.default_rng(1).random(a.shape)*.999).clip(0,255).astype(np.uint8)
        cv2.imwrite(f"publish/tex/KATANA/{sw}_{n}.png",a[::-1],[cv2.IMWRITE_PNG_COMPRESSION,3])   # v up
        cv2.imwrite(f"publish/tex/KATANA/{sw}_{n}_lite.png",cv2.resize(a[::-1],(8192,1024),interpolation=cv2.INTER_AREA))
        c=a[:1024,12000:12000+5400]; cv2.imwrite(f"tmp/KAT_{sw}_{n}.jpg",cv2.resize(c[::-1],(1800,341),interpolation=cv2.INTER_AREA))
