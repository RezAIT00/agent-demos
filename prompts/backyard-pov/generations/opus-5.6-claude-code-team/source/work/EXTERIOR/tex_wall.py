"""Paints the unique back wall: siding_col.jpg and siding_rh.png (R roughness, G height). 630 px per metre. Row 0 = top."""
import sys,time,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tx import *; from house import *
t0=time.time(); S=630*K; W,H=int((X1-X0)*S),int((MZ1-MZ0)*S); xs=X0+(np.arange(W,dtype=f32)+.5)/S; zs=MZ1-(np.arange(H,dtype=f32)+.5)/S; X=np.broadcast_to(xs,(H,W)); Z=np.broadcast_to(zs[:,None],(H,W)); R=rng(9)
def px(x,z): return (x-X0)*S,(MZ1-z)*S
ci=np.clip(np.floor((Z-ZB)/EXPO),0,NC-1).astype(int); v=(Z-ZB)/EXPO-ci       # course, position inside it (0 = butt edge)
bt=np.ones((H,W),f32); bh=np.zeros((H,W),f32); jd=np.full((H,W),9.,f32)
for i in range(NC):
    rows=(ci[:,0]==i); e=[X0]+JOINTS[i]+[X1]
    for a,b in zip(e[:-1],e[1:]):
        c0,c1=int((a-X0)*S),int((b-X0)*S); t,h=1+R.normal()*.028,R.normal()*.012
        if (i,a<0) in ((15,True),(12,False),(9,True),(4,False)) and R.random()<.55: t+=R.choice([-.13,-.10,.09]); h+=R.choice([-.03,.025])   # odd boards: replaced or painted from another tin
        bt[np.ix_(rows,range(c0,c1))]=t; bh[np.ix_(rows,range(c0,c1))]=h
    for a in JOINTS[i]: jd[rows]=np.minimum(jd[rows],np.abs(X[rows]-a))
big=fbm(H,W,900,4,1); mid=fbm(H,W,200,4,2,ay=.6); sm=fbm(H,W,40,3,3); hs=noise(H,W,220,3,4)*.6+noise(H,W,90,1.6,5)*.5       # hs: brush strokes along the board
fade=np.clip(ss(2.62,1.95,Z)*(.80+.09*big)+.03*mid,0,1.1)   # below the eave shadow the sun has chalked the paint
C=np.array([.232,.262,.281],f32)*np.ones((H,W,1),f32); C=C*(1-fade[...,None])+np.array([.312,.330,.333],f32)*fade[...,None]
C*=(bt*(1+.022*hs+.030*mid+.018*sm))[...,None]; C*=np.dstack([1+bh,1+0*bh,1-bh])
rough=.50+.17*fade+.03*hs; hgt=.10*hs*0
def tint(m,c,k=1.):
    global C; m=np.clip(m*k,0,1)[...,None]; C=C*(1-m)+C*np.array(c,f32)*m
def paint(m,c):
    global C; m=np.clip(m,0,1)[...,None]; C=C*(1-m)+np.array(c,f32)*m
def under(x0,x1,z,k=1.): return ss(x0-.01,x0+.02,X)*ss(x1+.01,x1-.02,X)*(Z<z)
# touch-up patch by the tap, somebody rolled a slightly different grey on it
tp=ss(.0,.05,.62-np.abs(X-1.15)+.02*mid)*ss(0,.05,.40-np.abs(Z-.38)+.03*sm); C=C*(1-.8*tp[...,None])+C*np.array([.90,.945,.985],f32)*.8*tp[...,None]; rough-=.06*tp
# dirt that hangs under every lap, dust on the lower half
lap=np.exp(-(1-v)/.045)*(.6+.3*mid+.2*noise(H,W,60,30,7)); tint(lap,(.50,.49,.46),.75); tint(np.exp(-v/.05)*ss(-.3,1.5,mid+.4*sm),(.74,.71,.66),.55)
tint(ss(.0,2.4,.75*fbm(H,W,320,5,8,ay=1.6)+.25*sm),(.80,.785,.745),.6)
# rain washing: long soft vertical streaks, broken at each lap
st=noise(H,W,16,1100,10)*.6+noise(H,W,45,1700,11)*.6; brk=np.stack([R.uniform(.35,1,W//int(14*K)+2) for _ in range(NC)]).astype(f32); brk=cv2.resize(brk,(W,NC),interpolation=cv2.INTER_LINEAR)[ci[:,0]]
tint(ss(.5,2.1,st)*brk*ss(2.5,1.9,Z),(.76,.74,.70),.65); tint(ss(.8,2.2,-st)*brk*ss(2.4,1.8,Z),(1.10,1.10,1.10),.6)
# drips: (x, top z, length, width, strength, colour)
dr=np.zeros((H,W),f32)
def drip(x,z,l,w,k,seed,wig=.004):
    r=rng(seed); a,b=px(x,z); n=int(l*S); y0=int(b); c=int(5*w*S)+6; xi=int(a)
    if xi-c<0 or xi+c>=W: return np.zeros((1,1)),slice(0,1),slice(0,1)
    y1=min(H,y0+n); t=np.linspace(0,1,max(2,y1-y0)); off=np.interp(t,np.linspace(0,1,9),np.cumsum(r.normal(0,wig,9)))*S; ww=w*S*np.interp(t,[0,.15,1],[1,.8,.45])*(1+.25*np.sin(t*23+r.random()*6)); gx=np.arange(-c,c)[None]
    m=np.exp(-((gx-off[:,None])/ww[:,None])**2)*(1-t[:,None])**.8*k*np.interp(t,np.linspace(0,1,14),r.uniform(.45,1,14))[:,None]; return m.astype(f32),slice(y0,y1),slice(xi-c,xi+c)
def drips(L_,c,k=1.):
    m=np.zeros((H,W),f32)
    for i,(x,z,l,w,s) in enumerate(L_): a,sy,sx=drip(x,z,l,w,s,1000+i+int(abs(x)*977)); m[sy,sx]=np.maximum(m[sy,sx],a[:sy.stop-sy.start])
    m*=(.75+.25*ss(-1,.6,noise(H,W,6,30,12))); tint(m,c,k)
D=[]
for a,b,z0,_ in (WL,WK):
    for e in (a-CAS+.01,b+CAS-.01): D+=[(e+R.normal()*.012,z0-.05,R.uniform(.35,.6),R.uniform(.007,.013),R.uniform(.6,1)) for _ in range(4)]
    D+=[(R.uniform(a,b),z0-.05,R.gamma(2,.10)+.05,R.uniform(.003,.010),R.uniform(.25,.75)) for _ in range(int((b-a)*13))]
D+=[(LIGHTX+R.normal()*.03,LIGHTZ-.10,R.uniform(.2,.6),.006,.55) for _ in range(4)]+[(METER[0]+R.uniform(-.13,.13),METER[1]-.30,R.uniform(.3,.8),.008,.6) for _ in range(6)]+[(R.uniform(X0,X1),2.60,R.uniform(.3,1.4),R.uniform(.004,.012),R.uniform(.15,.5)) for _ in range(46)]
drips(D,(.42,.40,.36),.95)
for a,b,z0,z1 in (WL,WK):
    for e in (a-CAS+.02,b+CAS-.02): q=np.hypot((X-e)/.10,np.minimum((Z-z0+.06),0)/.42)+np.where(Z>z0-.055,9,0)+.22*fbm(H,W,60,3,50); tint(ss(1.05,.2,q),(.62,.60,.545),.62)      # grey fan of dirt under each sill end
drips([(DRYER[0]+R.uniform(-.07,.07),DRYER[1]-.07,.3,.009,.5) for _ in range(5)],(.8,.79,.78)); drips([(BIB[0]+.004,BIB[1]-.03,.42,.010,.9),(BIB[0]-.014,BIB[1]-.03,.30,.005,.6),(OUTLET[0]-.03,OUTLET[1]-.06,.22,.004,.5)],(.78,.52,.33)); drips([(BIB[0]+.02,BIB[1]-.03,.36,.007,.7)],(1.5,1.48,1.42))
print('drips',round(time.time()-t0,1),flush=True)
# nails, 25 mm above each butt, about every 40 cm, a few bleed rust
nl=[]; nm=np.zeros((H,W),f32)
for i in range(NC):
    x=X0+R.uniform(.05,.3)
    while x<X1-.03:
        z=ZB+i*EXPO+.024+R.normal()*.004
        if not any(h[0]-.01<x<h[1]+.01 and h[2]-.01<z<h[3]+.01 for h in HOLES): nl.append((x,z))
        x+=.406+R.normal()*.025
q=int(9*K)+2; yy,xx=np.mgrid[-q:q+1,-q:q+1].astype(f32); rust=[]
for x,z in nl:
    a,b=map(int,px(x,z)); 
    if q<a<W-q-1 and q<b<H-q-1: nm[b-q:b+q+1,a-q:a+q+1]+=np.exp(-((xx*xx+yy*yy)/(2.6*K+.4)**2)**2)*R.choice([-1,-.6,.7],p=[.5,.3,.2])
    if R.random()<.10: rust.append((x,z,R.gamma(2,.05)+.02,R.uniform(.0025,.0045),R.uniform(.35,1)))
tint(np.abs(nm)*.8,(.86,.84,.80)); drips(rust,(.66,.40,.24),1.); hgt+=.9*nm
# splash-back above the ground, up to 30 cm, brown film plus thousands of specks. more over soil than over concrete
soilx=np.clip(ss(-1.2,-1.45,X)+ss(3.9,4.1,X),.0,1); hh=(.10+.10*soilx)*np.clip(1+.28*noise(H,W,260,4000,13)+.18*noise(H,W,60,4000,14),.35,1.9); f=np.exp(-np.clip(Z+.06,0,9)/hh); paint(f*np.clip(.50+.16*mid+.10*sm,.1,.9)*(.60+.40*soilx),(.150,.118,.082))
sp=np.zeros((H,W),np.uint8); n=9000
for x,u,k in zip(R.uniform(X0,X1,n),R.random(n),R.random(n)):
    s_=1 if (x<-1.35 or x>4) else .55; z=-.05-np.log(u+1e-6)*.10*(.6+.6*s_)
    if k<.45+.55*s_: a,b=px(x,z); cv2.ellipse(sp,(int(a*8),int(b*8)),(int(8*K*R.gamma(1.6,.55)+3),int(8*K*R.gamma(1.8,.6)+3)),0,0,360,int(R.uniform(70,230)),-1,cv2.LINE_AA,3)
paint(sp.astype(f32)/255*.75,(.125,.095,.062)); rough+=.12*np.clip(f,0,1)
# mildew: green-grey low down in the damp spots, black freckles right under the soffit
gm=ss(1.2,3.0,.40*fbm(H,W,170,5,15)+.34*fbm(H,W,12,3,16)+2.1*np.exp(-(Z+.05)/.22)*(.30+.70*soilx)+.7*np.exp(-(X-X0)/.35)); paint(gm*.42,(.105,.122,.078))
bk=ss(1.25,2.9,.42*fbm(H,W,130,4,17)+.50*fbm(H,W,5,2,18)+1.55*np.exp(-np.clip(2.66-Z,0,9)/.20)+.6*np.exp(-(X-X0)/.3)); tint(bk,(.52,.52,.50),.7)
# paint loss: at board ends, low boards and next to the sills. primer rim, grey wood inside
near=.85*np.exp(-jd/.04)+.95*np.exp(-np.clip(Z+.05,0,9)/.14)+.8*np.exp(-np.minimum(v,1)/.06)*.6
for a,b,z0,_ in (WL,WK):
    for e in (a-CAS,b+CAS): near+=1.1*np.exp(-np.hypot((X-e)/.12,(Z-z0+.09)/.12))
pn=.40*fbm(H,W,90,4,19,ay=.35)+.36*fbm(H,W,18,3,20,ay=.45)+near; pe=ss(2.10,2.18,pn); pr=ss(1.98,2.04,pn)*(1-pe); wood=np.array([.215,.190,.160],f32)*(1+.18*noise(H,W,240,1.8,21)+.08*noise(H,W,60,1.3,22))[...,None]
paint(pr*.85,(.47,.46,.43)); m=np.clip(pe,0,1)[...,None]; C=C*(1-m)+wood*m; hgt-=1.1*pe+.35*pr; rough+=.2*pe
# caulked joints, scuffs by the door, dark end grain line
cj=ss(.0035,.0015,jd); gap=ss(.0011,.0004,jd+.0006*sm)*ss(.1,.9,noise(H,W,50,25,23)); tint(cj,(1.12,1.11,1.08),.7); paint(gap*.75,(.07,.066,.06)); hgt-=1.2*gap-.4*cj
sc=np.zeros((H,W),np.uint8)
for _ in range(60):
    s_=R.choice([-1,1]); x,z=s_*(.60+abs(R.normal())*.18),abs(R.normal())*.22; a,b=px(x,z); l,an=R.gamma(2,14)*K,R.normal()*.5; cv2.line(sc,(int(a),int(b)),(int(a+l*np.cos(an)),int(b+l*np.sin(an))),int(R.uniform(40,150)),max(1,int(R.integers(1,4)*K)),cv2.LINE_AA)
tint(cv2.GaussianBlur(sc.astype(f32)/255,(0,0),1.),(.55,.54,.53)); 
C*=(1+.022*noise(H,W,1.5,1.5,30))[...,None]; print('mean linear',C.reshape(-1,3).mean(0),round(time.time()-t0,1),flush=True)
col=srgb(C); save('siding_col.jpg',col,93); rh=np.dstack([np.clip(rough,0,1)*255,np.clip(.5+hgt/4,0,1)*255,np.zeros((H,W),f32)]).astype(np.uint8); save('siding_rh.jpg',rh,94)
cv2.imwrite(PRE+'/wall_all.jpg',cv2.resize(col,(2600,int(2600*H/W)),interpolation=cv2.INTER_AREA)[...,::-1])
for n_,(x,z) in enumerate([(-3.6,1.0),(.4,.95)]): a,b=map(int,px(x,z)); cv2.imwrite(PRE+f'/wall_crop{n_}.jpg',cv2.resize(col[b:b+int(1.05*S),a:a+int(1.75*S)],(1792,1075),interpolation=cv2.INTER_CUBIC)[...,::-1])
print('done',round(time.time()-t0,1))
