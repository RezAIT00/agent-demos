"""system python: makes tex/S2_hose_data.png  R=text SDF, G=wet arrival time, B=crack/tear SDF.
Region: s in [S0,S1] metres along hose (u axis), arc angle -180..180 deg (v axis, 0 deg = top, 90 = camera side)"""
import numpy as np, json
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
from s2_params import *
W,H=3072,1536
mmx=(S1-S0)*1000/W; mmy=360/H*np.pi/180*R*1000
print("mm per px",mmx,mmy)
def sdf(mask,rng):   # + inside, mm
    d=edt(mask,sampling=(mmy,mmx))-edt(~mask,sampling=(mmy,mmx))
    return np.clip(d/rng*0.5+0.5,0,1)
# ---- text (drawn at 0.05 mm/px then resampled)
k=20; cap=TEXT_CAP*1000
font=ImageFont.truetype(r"C:\Windows\Fonts\bahnschrift.ttf",int(cap*k/0.70))
try: font.set_variation_by_axes([700,88])
except Exception as e: print(e)
tw,th=int(230*k),int(40*k)
img=Image.new("L",(tw,th),0); dr=ImageDraw.Draw(img)
slit={"F":.36,"L":.40,"E":.38,"P":.36,"R":.36,"C":.55,"0":.5}
x=5*k; base=int(30*k); gap=1.15*k
for ch in TEXT:
    if ch==" ": x+=int(3.6*k); continue
    bb=dr.textbbox((x,base),ch,font=font,anchor="ls"); dr.text((x,base),ch,font=font,fill=255,anchor="ls")
    if ch in slit:
        cx=bb[0]+(bb[2]-bb[0])*slit[ch]; 
        dr.rectangle((cx-gap/2,bb[1]-4,cx+gap/2,bb[3]+4),fill=0)
    x=bb[2]+int(1.9*k)
print("text length mm",(x-5*k)/k)
T=np.array(img)>127
# map each pixel of the data map to text image: along s -> tx, theta decreasing(up=top of hose, theta smaller) -> ty
s=(np.arange(W)+.5)/W*(S1-S0)+S0; th_=((np.arange(H)+.5)/H*360-180)
tx=((s-TEXT_S)*1000*k+5*k).astype(int); arc=(th_-TEXT_TH)*np.pi/180*R*1000   # + = lower on hose
ty=(base-cap*k/2+arc*k).astype(int)
ok=(tx>=0)&(tx<tw); oy=(ty>=0)&(ty<th)
M=np.zeros((H,W),bool); M[np.ix_(oy,ok)]=T[np.ix_(ty[oy],tx[ok])]
Rch=sdf(M,3.0)
# ---- crack + side tears
rng=np.random.default_rng(7)
thc=crack_theta(s)              # deg
A=(th_[:,None]-thc[None,:])*np.pi/180*R*1000        # lateral mm from crack centre
Sg=np.broadcast_to(s[None,:],A.shape)
C=Image.new("L",(W,H),0); dc=ImageDraw.Draw(C)
def px(ss,tt): return ((ss-S0)/(S1-S0)*W,(tt+180)/360*H)
def walk(s0,t0,ds,dt,n,w):
    p=[(s0,t0)]
    for i in range(n):
        s0+=ds*rng.uniform(.5,1.5)+rng.normal(0,.0006); t0+=dt*rng.uniform(.4,1.6)+rng.normal(0,1.0); p.append((s0,t0))
    for i in range(n):
        a=px(*p[i]); b=px(*p[i+1]); dc.line([a,b],fill=255,width=max(1,int(round(w*(1-i/n)/mmx))))
cs=np.linspace(CR0,CR1,400); pts=[px(a,b) for a,b in zip(cs,crack_theta(cs))]
dc.line(pts,fill=255,width=3)
walk(CR1-.002,float(crack_theta(np.array([CR1]))[0]),.0022,.3,9,.35); walk(CR0+.002,float(crack_theta(np.array([CR0]))[0]),-.0022,-.2,7,.3)
for i in range(46):
    ss=rng.uniform(CR0+.006,CR1-.006); t=float(crack_theta(np.array([ss]))[0]); sg=rng.choice([-1,1]); L=rng.integers(3,9)
    walk(ss,t,rng.uniform(-.0006,.0012),sg*rng.uniform(1.4,2.6),L,rng.uniform(.18,.5))
Cm=np.array(C)>127
Bch=np.clip(1-edt(~Cm,sampling=(mmy,mmx))/4.0,0,1)
# ---- wet arrival time (0 first .. 1 last, 255 = never)
ds=(Sg-S_IMP)*1000
def nz(sig,seed,amp):
    n=gaussian_filter(np.random.default_rng(seed).normal(size=(H//2,W//2)),sig,mode="wrap"); n/=n.std(); 
    return amp*np.kron(n,np.ones((2,2)))
n1=nz(22,1,1); n2=nz(8,2,1); n3=nz(50,3,1)
dA=A
g1=ds*.80+A*.60; g2=-ds*.60+A*.80      # along / across gravity on the visible side
wa=nz(46,21,4.4)+nz(19,22,3.4)+nz(9,23,1.3); wb=nz(40,24,3.0)       # the border wanders by several mm
g2=g2+wb+.10*np.clip(g1,0,None); r=np.hypot(np.where(g1>0,g1*.98,g1*1.25),g2*(1.08+.020*np.clip(g1,0,30)))+wa
Tm=(np.clip(r,0,None)/18.5)**1.45*.30
lat=np.abs(dA+n1*.7); wlat=6.6-2.6*np.clip(ds/170,0,1)+n3*1.6+nz(16,25,1.5)
b=.12+.88*np.clip(ds,0,None)/170+ (lat/np.maximum(wlat,1.5))**2.6*.16; b[ds<0]=9
SRC=[Tm,b]
# rivulets run world-down = +s and +theta
RUNS=[(-2,40.,.16,40,1.25,11),(10,46.,.10,46,1.7,12)]
for d0,L,w,seed in ((6,34,2.6,1),(16,58,3.4,2),(31,40,2.4,3),(52,66,3.0,4),(75,36,2.2,5),(98,50,2.6,6),(126,30,2.0,7)):
    s0=S_IMP+d0/1000; t0=float(crack_theta(np.array([s0]))[0]); dirv=np.array([.66,.75])
    x=(Sg-s0)*1000; y=(th_[:,None]-t0)*np.pi/180*R*1000
    al=x*dirv[0]+y*dirv[1]; la=-x*dirv[1]+y*dirv[0]; la=la+1.3*np.sin(al/7+seed*2)+n1*.35+.6*np.sin(al/2.9+seed)
    ww=w*(.62+.38*np.clip(al/L,0,1)**3+.18*np.sin(al/5+seed)); q=np.hypot(np.clip(al-(L-w),0,None),la)
    t=.12+.88*d0/170+al/L*.45+(q/ww)**2*.02; t[(al<0)|(q>ww)]=9
    SRC.append(t)
for d0,t0,T0,L,w,seed in RUNS:      # runs out of the splash patch, straight down in the world
    s0=S_IMP+d0/1000; dirv=np.array([.84,.54]); x=(Sg-s0)*1000; y=(th_[:,None]-t0)*np.pi/180*R*1000
    al=x*dirv[0]+y*dirv[1]; la=-x*dirv[1]+y*dirv[0]+1.7*np.sin(al/9+seed)+.6*np.sin(al/3.7+seed*2)
    ww=w*(.60+.45*np.clip(al/L,0,1)**4+.15*np.sin(al/6+seed)); q=np.hypot(np.clip(al-(L-w),0,None),la); t=T0+al/L*.42+(q/ww)**2*.03; t[(al<0)|(q>ww)]=9; SRC.append(t)
G=np.full(A.shape,9.0)
for T_ in SRC:       # each source keeps its own soft shoulder, then the earliest wins (smooth minimum)
    ins=T_<=1.25; out,idx=edt(~ins,sampling=(mmy,mmx),return_indices=True); e=np.where(ins,T_,T_[idx[0],idx[1]]+out*.09); k=.10; h=np.clip(.5+.5*(G-e)/k,0,1); G=G*(1-h)+e*h-k*h*(1-h)*.5
G=gaussian_filter(G,4)
Gch=np.clip(G/1.5,0,1)
a=np.stack([Rch,Gch,Bch],-1); Image.fromarray((a[::-1]*255+.5).astype(np.uint8)).save("tex/S2_hose_data.png")   # row 0 = v bottom in Blender
Image.fromarray((a*255).astype(np.uint8)).resize((1536,768)).save("tests/map_preview.png")
