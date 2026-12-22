"""Paints the unique patio slab: colour, roughness, micro height (bump) and macro height (mesh). 1 px = 1/1024 m. Row 0 is y=3.6. Preview with --prev"""
import sys,time; sys.path.insert(0,__file__.rsplit('\\',1)[0].rsplit('/',1)[0])
from tx import *
def _32(f): return lambda *q,**k:np.asarray(f(*q,**k),np.float32)      # numpy float64 scalars creep in and double the memory
fbm,noise,ss,blur=map(_32,(fbm,noise,ss,blur))
t0=time.time(); S=int(1024*K); W,H=8*S,int(3.6*S); X0,Y1=-4.,3.6
def px(x,y): return (x-X0)*S,(Y1-y)*S
xs=X0+(np.arange(W,dtype=f32)+.5)/S; ys=Y1-(np.arange(H,dtype=f32)+.5)/S; X=np.broadcast_to(xs,(H,W)); Y=np.broadcast_to(ys[:,None],(H,W)); R=rng(5)
# ---- photoscanned grain, low frequencies removed so nothing recognisable repeats
def tile(id,dn='Diffuse',dh='Displacement',hp=90):
    c=lin(rd(f'{PH}/{id}/{id}_{dn}_2k.jpg')); h=rd(f'{PH}/{id}/{id}_{dh}_2k.png',True).astype(f32)
    cw=np.pad(c,((256,256),(256,256),(0,0)),mode='wrap'); hw=np.pad(h,256,mode='wrap'); d=slice(256,-256)
    hh=(h-blur(hw,hp)[d,d]); hh/=hh.std()+1e-6; return c/np.maximum(blur(cw,hp)[d,d],.01),np.clip(hh,-4,4)
GR=dict(F=('gravel_concrete',90,1,1.),A=('concrete_floor_01',90,2,1.15),V=('concrete_floor_worn_02',60,3,1.))
def grain(k): id,hp,sd,sc=GR[k]; return cached('grain_'+k,lambda:patchwork(list(tile(id,hp=hp)),H,W,sd,sc=sc))
if '--grain' in sys.argv: grain(sys.argv[sys.argv.index('--grain')+1]); sys.exit()
F,A,V=grain('F'),grain('A'),grain('V'); print('grain',round(time.time()-t0,1),flush=True)
lane=np.exp(-((X-(-.05-.09*Y))/.42)**2)*ss(4.2,2.,Y)   # where people walk
big=fbm(H,W,700,4,11); mid=fbm(H,W,160,4,12); small=fbm(H,W,36,3,13)
worn=np.clip(ss(-.1,1.3,.55*big+.35*mid+1.5*lane-.25+.25*small),0,1)       # cement skin gone, sand and pebbles showing
flake=ss(1.35,1.9,.8*fbm(H,W,240,4,14)+.75*fbm(H,W,60,3,15)+.35*lane)     # scaled (spalled) patches
Ac=A[...,:3]; Al=Ac.mean(2,keepdims=True); Ac=Al+(Ac-Al)*.6; Ac=np.where(Ac>1.25,1.25+(Ac-1.25)*.38,Ac); det=F[...,:3]*(1-worn[...,None]*.75)+Ac*worn[...,None]*.75; det=det*(1-.35*flake[...,None])+V[...,:3]*.35*flake[...,None]
hm=.10*F[...,3]*(1-worn)+.20*A[...,3]*worn+.10*V[...,3]*flake-.9*flake+.12*small*flake      # mm
del F,A,V
# ---- joints. tooled groove with smooth margins
VJ=[-2.667,-1.333,0.0,1.333,2.667]; HJ=[1.2,2.4]
wob=lambda s:.0035*np.interp(np.linspace(0,9,8192),np.arange(12),rng(s).standard_normal(12)).astype(f32)[::int(1/K)]
dj=np.full((H,W),9.,f32); hj=np.zeros((H,W),f32)
for i,x in enumerate(VJ):
    d=np.abs(X-x-wob(40+i)[:H,None]); 
    if x<-1.35: d=np.where(Y<.5,9,d)
    dj=np.minimum(dj,d)
for i,y in enumerate(HJ): dj=np.minimum(dj,np.abs(Y-y-wob(50+i)[None,:W]))
marg=ss(.048,.040,dj)*(1-.65*worn); lineE=np.exp(-((dj-.045)/.0022)**2)*(.5+.5*ss(-.5,.8,mid))
gro=ss(.0085,.0035,dj+.0012*small); hj=-9.*gro-2.2*ss(.016,.006,dj)
chip=ss(1.1,1.8,fbm(H,W,40,3,61))*ss(.030,.006,dj); hj-=4*chip
# ---- cracks: first from the inner corner of the bed cut-out, as real slabs do
def walk(p,q,n,amp,seed,forks=0):
    r=rng(seed); t=np.linspace(0,1,n); P=np.outer(1-t,p)+np.outer(t,q); d=np.subtract(q,p); nn=np.array([-d[1],d[0]])/np.hypot(*d); o=np.zeros(n)
    for k,a in ((3,1),(7,.45),(17,.2),(45,.09),(110,.045)): o+=a*np.interp(t,np.linspace(0,1,k+2),np.r_[0,r.standard_normal(k),0])
    return P+np.outer(o*amp,nn)
CR=[(walk((-1.35,.5),(-.55,1.72),260,.055,71),1.9),(walk((-.55,1.72),(.33,2.72),240,.06,72),1.6),(walk((.33,2.72),(.52,3.6),200,.05,73),2.3),(walk((-.62,1.62),(-1.333,2.05),150,.04,74),.8),
    (walk((.18,2.55),(1.333,2.31),220,.035,75),.7),(walk((3.05,3.6),(4,2.75),240,.05,76),1.7),(walk((2.667,.55),(1.333,.86),240,.05,77),.6),(walk((-3.2,.5),(-2.95,1.2),160,.04,78),.8),(walk((-4,2.9),(-2.667,2.62),220,.05,79),.9)]
crk=np.zeros((H,W),np.uint8); r=rng(80)
for P,w in CR:
    n=len(P); wd=np.clip(K*w*(.55+.6*np.interp(np.arange(n),np.linspace(0,n,14),r.random(14)))*np.minimum(1,np.minimum(np.arange(n)+18,n+30-np.arange(n))/40),.25*K,4*K)
    for i in range(n-1):
        a,b=np.array(px(*P[i])),np.array(px(*P[i+1])); c=np.zeros(1); v=int(255*min(1,wd[i])); cv2.line(crk,tuple((a*16).astype(int)),tuple((b*16).astype(int)),v,max(1,int(round(wd[i]))),cv2.LINE_AA,4)
np.save(PRE+'/cracks.npy',np.array([np.c_[P,np.full(len(P),w)] for P,w in CR],dtype=object),allow_pickle=True)
crf=crk.astype(f32)/255; dc=cv2.distanceTransform((crk<60).astype(np.uint8),cv2.DIST_L2,5)/S; 
spall=ss(.010,.001,dc+.004*small+.003)*ss(.2,1.4,fbm(H,W,55,3,81)); hc=-5*cv2.GaussianBlur(crf,(0,0),.7*K)-1.6*spall
print('cracks',round(time.time()-t0,1),flush=True)
# ---- pop-outs, craze
pit=np.zeros((H,W),f32)
for _ in range(420):
    x,y=R.random()*W,R.random()*H; rr=(R.gamma(2.2,1.6)+1.5)*K; x0,y0=int(x),int(y); q=int(rr*2.5)+2; yy,xx=np.mgrid[-q:q+1,-q:q+1]; b=np.exp(-((xx**2+(yy*R.uniform(.7,1.4))**2)/(rr*rr))**2)*min(3.,.35*rr/K)
    if q<x0<W-q-1 and q<y0<H-q-1: pit[y0-q:y0+q+1,x0-q:x0+q+1]=np.maximum(pit[y0-q:y0+q+1,x0-q:x0+q+1],b)
broom=noise(H,W,2.6,900,90)*.5+noise(H,W,5.,1500,91)*.35; broomA=.13*(1-worn)*(1-marg)*(.5+.5*ss(-1,1,big))
micro=hm*(1-.75*marg)+broomA*broom+hc-pit-.6*lineE
# ---- colour
base=np.array([.335,.315,.278],f32); tone=1+.075*big+.05*mid+.03*small
pan=np.ones((H,W),f32); xe=[-4]+VJ+[4]; ye=[0]+HJ+[3.6]; warm=np.zeros((H,W),f32)
for i in range(6):
    for j in range(3): m=(X>=xe[i])&(X<xe[i+1])&(Y>=ye[j])&(Y<ye[j+1]); pan[m]=R.uniform(.92,1.06); warm[m]=R.uniform(-.02,.03)
pan=blur(pan,4*K)
C=base*det*(tone*pan)[...,None]*np.dstack([1+warm,1+0*warm,1-1.2*warm]); C*=(1+.10*marg)[...,None]; C*=(1+.05*broom*(1-worn)*(1-marg))[...,None]
C*=(1+.10*lane*ss(-1,1,mid))[...,None]
C=C.astype(f32); micro=micro.astype(f32); del det,hm
def tint(m,c,k=1.): 
    global C; m=np.clip(m*k,0,1)[...,None]; C=C*(1-m)+C*np.array(c,f32)*m
def paint(m,c): 
    global C; m=np.clip(m,0,1)[...,None]; C=C*(1-m)+np.array(c,f32)*m
rough=.86-.10*marg-.05*lane+.04*small
# grey-black biofilm and general grime: blotchy, heavier in low spots, near the bed, the wall and the lawn, lighter where feet go
shade=np.clip(.9*np.exp(-Y/.22)+.7*np.exp(-(3.6-Y)/.28)+.5*np.exp(-(4-np.abs(X))/.35)+.8*np.exp(-np.maximum(Y-.5,0)/.25)*ss(-1.2,-1.5,X)+.25,0,1.3)
bio=ss(.2,1.7,.75*fbm(H,W,420,5,20)+.55*fbm(H,W,90,4,21)+1.1*shade-.75*lane-.15)*(.55+.45*ss(-.6,.9,fbm(H,W,9,2,22))); tint(bio,(.54,.545,.53),.80)
grn=ss(.9,2.2,.7*fbm(H,W,260,4,23)+.5*fbm(H,W,40,3,24)+1.35*shade-.6*lane); grn*=ss(-1.1,.9,fbm(H,W,14,3,27)); tint(grn,(.62,.68,.48),.42)
soil=np.clip(ss(1.0,2.9,.42*fbm(H,W,210,5,25)+.45*fbm(H,W,26,3,28)+2.6*np.exp(-(3.6-Y)/.10)+1.8*np.exp(-(4-np.abs(X))/.12)+2.6*np.exp(-np.maximum(Y-.5,0)/.09)*ss(-1.28,-1.42,X)),0,1); paint(soil*(.50+.12*small),(.115,.082,.052)); rough+=.05*soil
# dirt lines: joints, margins, cracks
tint(lineE,(.62,.60,.57)); jd=ss(.020,.004,dj+.004*mid); tint(jd,(.55,.52,.47),.8); paint(gro*(.75+.2*small),(.055,.046,.034)); mossJ=gro*ss(.1,1.0,.8*fbm(H,W,130,3,26)+.8*shade-.3*lane); paint(mossJ*np.clip(.45+.3*fbm(H,W,30,3,29),0,.85),(.062,.078,.026))
tint(np.exp(-dc/.006),(.60,.57,.52),.75*1); tint(np.exp(-dc/.028)*ss(-.6,1,mid),(.78,.76,.72),.8); paint(np.clip(crf*1.1,0,1)*.93,(.040,.034,.027)); tint(spall,(1.10,1.09,1.06),.6)
paint(np.clip(pit*.45,0,.55),(.12,.10,.08))
print('grime',round(time.time()-t0,1),flush=True)
# lichen dots: black specks in families and pale rosettes
dot=np.zeros((H,W),np.uint8); pale=np.zeros((H,W),np.uint8); dens=ss(-.2,1.6,fbm(H,W,500,3,30)+.8*shade-1.2*lane)
for _ in range(15000):
    x,y=int(R.random()*W),int(R.random()*H)
    if R.random()<dens[y,x]: cv2.ellipse(dot,(x*8,y*8),(int(8*K*R.gamma(2,.75)+4),int(8*K*R.gamma(2,.75)+4)),R.random()*180,0,360,int(R.uniform(60,200)),-1,cv2.LINE_AA,3)
for _ in range(260):
    x,y=int(R.random()*W),int(R.random()*H)
    if R.random()<dens[y,x]: cv2.circle(pale,(x,y),int(K*(R.gamma(3,2.6)+3)+1),int(R.uniform(60,170)),-1,cv2.LINE_AA)
tint(cv2.GaussianBlur(dot.astype(f32)/255,(0,0),.8*K),(.42,.42,.41)); pl=cv2.GaussianBlur(pale.astype(f32)/255,(0,0),1.5*K)*ss(-.9,.4,fbm(H,W,7,2,31)); tint(pl,(1.16,1.22,1.10),.8)
# old leaf prints (tannin)
lp=np.zeros((H,W),np.uint8)
def leafpoly(cx,cy,s,a):
    n=5; pts=[]
    for i in range(41):
        t=i/40*2*np.pi; rr=.55+.45*abs(np.cos(2.5*t))**1.5; rr*=1-.25*abs(np.sin(t/2+1.57))**6; pts.append((cx+s*rr*np.cos(t+a),cy+s*rr*np.sin(t+a)*.9))
    return (np.array(pts)*8).astype(np.int32)
for _ in range(95):
    x,y=R.random()*W,R.random()*H
    if R.random()<.35+shade[int(y),int(x)]: 
        m=np.zeros((160,160),np.uint8); cv2.fillPoly(m,[leafpoly(80,80,K*R.uniform(20,42),R.random()*6.28)],255,cv2.LINE_AA,3); m=cv2.GaussianBlur(m.astype(f32),(0,0),K*R.uniform(1.2,4)); m=m*R.uniform(.15,.75); xi,yi=int(x)-80,int(y)-80
        if 0<xi<W-160 and 0<yi<H-160: lp[yi:yi+160,xi:xi+160]=np.maximum(lp[yi:yi+160,xi:xi+160],m.astype(np.uint8))
tint(lp.astype(f32)/255*(.7+.3*small),(.66,.55,.42),.75)
# rings, rust, grease, paint drops, damp
def ring(x,y,r,w,c,k,seed,brk=.6):
    d=np.hypot(X-x,Y-y)+.0025*small; a=np.arctan2(Y-y,X-x); n=np.interp(a,np.linspace(-np.pi,np.pi,25),np.r_[(q:=rng(seed).random(24)),q[0]]); m=np.exp(-((d-r)/w)**2)*ss(brk-.35,brk+.25,n+.2)*k; tint(m,c); return d
d=ring(.98,.62,.155,.007,(.50,.46,.40),.95,1); tint(ss(.15,.13,d),(.80,.79,.74),.6); ring(.965,.64,.16,.004,(1.35,1.33,1.28),.5,2,.7)     # pot that was moved
ring(-1.02,1.32,.12,.006,(.62,.56,.50),.6,3)
for k,(x,y,dia) in enumerate([(a_,b_,2*c_) for a_,b_,c_ in __import__('house').POTS]):   # PLANTS' pots: damp ring, lime, crumbs of soil
    d=ring(x,y,dia/2+.004,.010,(.50,.47,.42),.9,60+k,.35); ring(x+.006,y-.004,dia/2+.022,.005,(1.30,1.28,1.22),.45,70+k,.6); tint(np.exp(-((d-dia/2)/.055)**2)*ss(-.3,1.,mid+.6*small)*(d>dia/2-.02),(.62,.58,.52),.8); paint(np.exp(-((d-dia/2)/.05)**2)*ss(1.1,1.9,fbm(H,W,9,2,80+k)+.4*mid)*.8,(.075,.052,.034))
rust=np.zeros((H,W),f32)
import json,os
_c=json.load(open(os.path.join(ROOT,'work','YARD','patio_contacts.json'))); _r=rng(66); RU=[(x+_r.normal(0,.004),y+_r.normal(0,.004),.014 if 'chair' in k else .017,_r.uniform(.25,1.)) for k,v in _c.items() if k in ('table','chair_fold_a','chair_fold_b','grill_wheels_legs') for x,y in v]+[(1.98,1.72,.017,.8),(1.61,2.46,.012,.5),(2.45,2.05,.016,.6),(1.27,.09,.012,.9)]
for (x,y,r_,k) in RU:
    d=np.hypot(X-x,Y-y)+.004*small; rust+=k*(np.exp(-((d-r_)/.006)**2)+.45*np.exp(-(d/(r_*2.4))**2))
paint(np.clip(rust*.40*(.8+.3*small),0,.6),(.165,.088,.045))
gr=np.zeros((H,W),np.uint8)
for _ in range(620):
    a,rr=R.random()*6.283,R.gamma(1.6,.16); x,y=px(3.43+rr*np.cos(a),.88+.75*rr*np.sin(a))
    if 0<x<W and 0<y<H: cv2.ellipse(gr,(int(x*8),int(y*8)),(int(8*K*R.gamma(1.4,2.2)+6),int(8*K*R.gamma(1.4,2.)+6)),R.random()*180,0,360,int(R.uniform(50,230)),-1,cv2.LINE_AA,3)
gr=cv2.GaussianBlur(gr.astype(f32)/255,(0,0),1.6*K)+.55*ss(.6,1.9,1.7*np.exp(-(((X-3.43)/.34)**2+((Y-.88)/.25)**2))+.45*mid); gr=np.clip(gr,0,1); tint(gr,(.36,.32,.27),.85); rough-=.22*gr
pd=np.zeros((H,W),np.uint8)
for (cx,cy,n,sx,sy) in [(-.62,.22,26,.12,.10),(2.6,.16,34,.3,.08),(.7,.3,14,.1,.12),(3.6,.2,12,.1,.06),(-.9,.62,10,.12,.06)]:
    for _ in range(n): x,y=px(cx+R.normal()*sx,cy+abs(R.normal())*sy); cv2.ellipse(pd,(int(x*8),int(y*8)),(int(8*K*R.gamma(1.6,1.0)+4),int(8*K*R.gamma(1.6,1.0)+4)),R.random()*180,0,360,int(R.uniform(110,235)),-1,cv2.LINE_AA,3)
pdf=pd.astype(f32)/255*ss(-1.2,.1,fbm(H,W,4,2,33)); paint(pdf*.85,(.62,.59,.52)); micro+=.25*pdf; rough-=.2*pdf
dd=np.hypot((X-1.36)/.40,(Y-.42)/.30)+.16*fbm(H,W,150,4,34)+.05*mid; riv=np.hypot((X-(1.333+.03*np.sin(Y*7)))/.05,1)-1+ss(1.35,1.9,Y)*3+ss(.5,.3,Y)*2; damp=np.maximum(ss(1.0,.86,dd),ss(.9,.55,riv+.18*mid)*.8); wet=damp*ss(1.05,.5,dd)
C*=(1-.42*damp)[...,None]; C=C**(1+.12*damp[...,None]); rough=rough-.34*damp-.16*wet; tint(np.exp(-((dd-1.03)/.03)**2),(1.10,1.09,1.05),.5)
# bright worn sand grains sparkle, final speck noise
C*=(1+.035*noise(H,W,1.3,1.3,99)*(1-damp))[...,None]
print('mean linear',C.reshape(-1,3).mean(0),round(time.time()-t0,1),flush=True)
macro=hj+1.3*fbm(H,W,900,3,95)+.35*fbm(H,W,150,2,96)-1.2*ss(.03,.0,dc)*0; np.save(PRE+'/patio_macro.npy',cv2.resize(macro.astype(f32),(2048,922),interpolation=cv2.INTER_AREA).astype(np.float16))
micro=micro+.0*hj; lo,hi=-6.,2.; col=srgb(C)
save('patio_col.jpg',col,92); save('patio_rough.jpg',(np.clip(cv2.resize(rough,(W//2,H//2),interpolation=cv2.INTER_AREA),0,1)*255).astype(np.uint8),92); save('patio_micro.png',(np.clip((cv2.GaussianBlur(micro,(0,0),.6*K)-lo)/(hi-lo),0,1)*255).astype(np.uint8))
cv2.imwrite(PRE+'/patio_all.jpg',cv2.resize(col,(2048,922),interpolation=cv2.INTER_AREA)[...,::-1])
for n,(x,y) in enumerate([(-.8,2.2),(.7,1.3)]): a,b=map(int,px(x,y)); cv2.imwrite(PRE+f'/patio_crop{n}.jpg',cv2.resize(col[b:b+int(1.05*S),a:a+int(1.75*S)],(1792,1075),interpolation=cv2.INTER_AREA)[...,::-1])
print('done',round(time.time()-t0,1))
