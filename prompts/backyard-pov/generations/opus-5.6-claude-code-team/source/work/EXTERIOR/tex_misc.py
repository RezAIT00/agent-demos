"""Tileable detail maps (FFT noise, wraps by construction) and the roof modulation map."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tx import *; from house import *
def fft(n,seed,fn):
    r=rng(seed); F=np.fft.rfft2(r.standard_normal((n,n)).astype(f32)); fy=np.fft.fftfreq(n)[:,None]*n; fx=np.fft.rfftfreq(n)[None]*n; a=np.fft.irfft2(F*fn(np.abs(fx),np.abs(fy)),s=(n,n)); a-=a.mean(); return (a/a.std()).astype(f32)
band=lambda f,lo,hi:np.exp(-(f/hi)**2)*(1-np.exp(-(f/lo)**2))
N=2048
def wood():   # brush strokes + grain telegraphing through paint, runs along x. tile 1.2 m
    a=fft(N,1,lambda x,y:band(y,20,420)*np.exp(-(x/9)**2)); b=fft(N,2,lambda x,y:band(y,60,800)*np.exp(-(x/26)**2)); c=fft(N,3,lambda x,y:np.exp(-(np.hypot(x,y)/500)**2)); d=fft(N,4,lambda x,y:band(np.hypot(x,y),3,24)); g=a*.55+b*.5*ss(-1,1,d)+.18*c
    save('paint_grain.jpg',np.clip(128+38*g,0,255).astype(np.uint8),94)
def grime():  # R cloudy film, G specks, B vertical streaks. tile 2 m
    p=fft(N,11,lambda x,y:1/(1+np.hypot(x,y)/3)**1.25); q=fft(N,12,lambda x,y:band(np.hypot(x,y),60,360)); e=fft(N,13,lambda x,y:1/(1+np.hypot(x,y)/6)**1.1); s=fft(N,14,lambda x,y:band(x,6,260)*np.exp(-(y/3.2)**2)); s2=fft(N,15,lambda x,y:band(x,20,500)*np.exp(-(y/9)**2)); b=fft(N,16,lambda x,y:np.exp(-(np.hypot(x,y)/9)**2))
    save('grime.jpg',(np.dstack([ss(-1.6,2.6,p),ss(1.1,2.4,q*.8+e*.75),ss(.1,2.6,.75*s+.5*s2+.4*b)])*255).astype(np.uint8),94)
def roof():   # modulation of the shingle colour, x RX0..RX1 across, up the slope = up
    S=300; W,H=int((RX1-RX0)*S),int(RL*S); xs=RX0+(np.arange(W)+.5)/S; u=1-(np.arange(H)+.5)/H; X,U=np.meshgrid(xs.astype(f32),u.astype(f32)); D=U*RL
    c=np.ones((H,W,3),f32); g=noise(H,W,1.4,1.4,1); c*=(1+.10*g+.05*fbm(H,W,60,4,2)+.07*fbm(H,W,500,3,3))[...,None]; c*=np.dstack([1+.03*noise(H,W,1.6,1.6,4),1+0*g,1+.03*noise(H,W,1.6,1.6,5)])
    st=blur(noise(H,W,46,900,6)*.55+noise(H,W,16,500,7)*.35+.75*noise(H,W,420,700,8),5)+.18*fbm(H,W,30,3,12); al=ss(.0,2.6,st)*ss(-.05,.65,U+.10*fbm(H,W,120,3,9))*.62       # black algae streaks
    clean=np.zeros((H,W),f32)
    for (x,f),w in zip(VENTS+[STACK,FLUE],(.17,.17,.07,.13)): m=np.exp(-((X-x-.02*np.sin(D*3))/(w*(1+.25*(f*RL-D)/RL)))**4)*(D<f*RL); clean=np.maximum(clean,m*ss(0,1.,D/(f*RL)*1.0+.25)*ss(0,.12,f*RL-D)); 
    al*=1-.85*clean; c=c*(1-al[...,None])+c*np.array([.50,.51,.53],f32)*al[...,None]; c*=(1+.12*clean)[...,None]
    for (x,f) in (STACK,FLUE): m=np.exp(-((X-x-.03)/.035)**2)*(D<f*RL)*np.exp(-(f*RL-D)/.7)*.6; c=c*(1-m[...,None])+c*np.array([1.3,.85,.6],f32)*m[...,None]
    mo=ss(1.5,2.6,.55*fbm(H,W,60,4,10)+.35*fbm(H,W,9,2,11)+1.5*np.exp(-D/.16)+.5*ss(-4.6,-5.9,X)); c=c*(1-.55*mo[...,None])+np.array([.62,.68,.36],f32)*.55*mo[...,None]
    save('roof_mod.jpg',(np.clip((c/1.6),0,1)*255).astype(np.uint8),93); cv2.imwrite(PRE+'/roof.jpg',cv2.resize((np.clip(c/1.6,0,1)*255).astype(np.uint8),(2048,int(2048*H/W)),interpolation=cv2.INTER_AREA)[...,::-1])
dict(wood=wood,grime=grime,roof=roof)[sys.argv[1]]()
