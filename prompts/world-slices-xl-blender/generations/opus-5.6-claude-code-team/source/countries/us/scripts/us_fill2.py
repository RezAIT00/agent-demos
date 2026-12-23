"""more places on the red benches between river and rim: buttes, arches, hoodoo groves, a great house, a ghost town, a wagon ring, springs with falls, camps, mule strings, desert scrub, fallen blocks, and daylight for the canyon floor. After us_fill.py"""
# ---------------- materials for the scrub
MU+=[leaf('usf_bunch',(.42,.31,.12),(.58,.45,.20),.4),leaf('usf_blackbrush',(.085,.090,.045),(.165,.165,.085),.3),leaf('usf_pear',(.070,.125,.060),(.130,.185,.085),.15),leaf('usf_agave',(.12,.17,.12),(.21,.27,.18),.2),A.flat('usf_travertine',(.52,.40,.27),.7)]
BG,BB_,PR_,AG_,TV_=range(len(MU)-5,len(MU));rg=np.random.default_rng(77);cN_=bpy.data.collections['us_NEAR']
def slope(x,y,d=3.): return np.maximum(np.abs(gz(x+d,y)-gz(x-d,y)),np.abs(gz(x,y+d)-gz(x,y-d)))/(2*d)
def camd(x,y): x,y=np.ravel(x),np.ravel(y);return np.concatenate([np.min(np.hypot(CAM[::3,None,0]-x[None,i:i+4000],CAM[::3,None,1]-y[None,i:i+4000]),0) for i in range(0,len(x),4000)])
USED=[]
# ---------------- buttes
def butte(x,y,R,h,seed):
    th=np.linspace(0,2*pi,181);c,s=np.cos(th),np.sin(th);q=np.r_[np.linspace(0,.34,9),np.linspace(.35,.97,44),.985,1.];zb=G1(x,y);lo=1+.55*wd.fbm(c*1.1+seed,s*1.1,3,seed);j1=wd.fbm(c*4.5+seed,s*4.5,3,seed+1);fin=1-1.1*np.abs(j1);X=[]
    for k in q:
        tl=np.clip(k/.34,0,1);ph=.04*wd.fbm(c*2+seed,s*2,2,seed+9);kk=k+ph;r=(2.15-1.05*tl**.75) if k<=.34 else 1.06-.10*(kk>.50)-.13*(kk>.70)-.07*(kk>.86)-.10*(k-.34)
        amp=min(1.,max(0,(k-.18)/.2));f=lo**(.6+.4*amp)*(1+amp*(.30*(fin-.75)+.085*wd.fbm(c*9+seed,s*9+k*9,3,seed+2))+amp*.075*wd.fbm(np.full_like(c,k*h*.55),c*.8+s*.6,3,seed+3))
        if k>.98: f=f*(.80 if k<1 else .0)
        u,v=x+R*r*f*c+h*.05*k*math.sin(seed),y+R*r*f*s+h*.05*k*math.cos(seed);g_=gz(u,v);z=zb+h*(k if k<=.985 else .985+.02*(k==1.))*(1+.10*wd.fbm(c*1.3,s*1.3+seed,2,5)*(k>.5));z=np.where(k<.34,np.maximum(z*tl+(1-tl)*(g_-1.)*1.,g_-1.),z) if k>0 else g_-1.2
        X.append(np.stack([u,v,z],-1))
    X=np.stack(X);X[:,-1]=X[:,0];A.mesh(f'us_butte_{int(x)}_{int(y)}',X.reshape(-1,3),quads=wd._quads(len(q),181,False)[:,::-1],mats=[M_wall],coll=cM,attrs=dict(depth=np.full(X[...,0].size,20.)))
    B=A.Build()
    for i in range(70): a=rg.uniform(0,6.28);e=R*rg.uniform(1.0,2.1);u,v=x+e*math.cos(a),y+e*math.sin(a);D4.rock(B,u,v,G1(u,v)+max(0,(1.5-e/R))*h*.20,.3+rg.gamma(1.6,.5),rg,SR)
    outm(B,f'us_butte_rocks_{int(x)}_{int(y)}',cM);USED.append((x,y,R*2.05+3))
for i,(x,y,R,h) in enumerate(((-28,1076,13.,43),(264,988,10.,38),(156,648,12.,40),(-30,1168,9.5,34),(-200,1152,9.,40),(36,856,9.,31))): butte(x,y,R,h,11+i*7)
log('buttes',A.tris())
# ---------------- more arches and hoodoo groves
def arch(x,y,s,rz,seed):
    B=A.Build();t=np.linspace(0,1,34);a=pi*t;c=np.c_[-14.5*np.cos(a),1.8*np.sin(3*a+seed),(17+4*math.sin(seed))*np.sin(a)**.7];r=2.6+3.2*np.abs(2*t-1)**2.+.7*wd.fbm(t*7+seed,0*t,3,3);th=np.linspace(0,2*pi,17);rad=np.stack([-np.cos(a),0*a,np.sin(a)],1)
    P=np.stack([c+rad*(r*math.cos(b)*(1+.28*wd.fbm(t*9+math.cos(b)+seed,0*t+math.sin(b),4,4)))[:,None]+np.array([0,1,0])*(r*.8*math.sin(b))[:,None] for b in th]);P[-1]=P[0];B.grid(P,SR,flip=True)
    for i in range(18): q=rg.normal(0,1,2)*[11,6];D4.rock(B,q[0],q[1],-.2,rg.uniform(.4,2.),rg,SR)
    outm(B,f'us_arch_{int(x)}_{int(y)}',cM,(x,y,G1(x,y)-1.6),rz,s);USED.append((x,y,17*s))
for q in((72,476,.62,.5,1.),(-36,1142,.80,1.9,2.4),(-12,546,.72,-.5,4.1),(268,1080,.60,.2,5.3)): arch(*q)
def grove(x,y,R,n,hm,k):
    B=A.Build();m=0
    for i in range(n*3):
        a,r=rg.uniform(0,6.28),R*math.sqrt(rg.random());u,v=x+r*math.cos(a),y+r*math.sin(a)
        if edge(u,v)<14 or slope(np.array([u]),np.array([v]))[0]>.7 or m>=n: continue
        m+=1;z=G1(u,v);h=rg.uniform(.35,1.)*hm*(1-.35*r/R);R_=rg.uniform(1.3,2.7)*(h/14)**.45;t=np.linspace(0,1,17);k_=rg.integers(1,999);pr=R_*(1.45-.85*t+.55*wd.fbm(t*7+k_,0*t+i,3,3)+.42*(np.abs(t-.88)<.06))*np.where(t>.97,.45,1.);th=np.linspace(0,2*pi,13);d=1+.24*wd.fbm(np.cos(th)*1.2+k_,np.sin(th)*1.2,3,4);d[-1]=d[0];t=np.r_[t,1.012];pr=np.r_[pr,.0];B.grid(np.stack([np.c_[u+pr*d[j]*math.cos(b),v+pr*d[j]*math.sin(b),z-1.5+(h+1.5)*t] for j,b in enumerate(th)]),SR,smooth=True)
    outm(B,f'us_grove_{k}',cM);USED.append((x,y,R*.8))
for i,q in enumerate(((44,512,13,16,13),(318,1122,12,13,15),(-172,1166,14,18,18),(-66,742,12,14,14),(74,542,11,12,12),(104,1086,12,14,14))): grove(*q,i)
log('arches and groves',A.tris())
# ---------------- a great house on the mesa: a D of roofless rooms round its kivas
gx,gy=20.,560.;B=A.Build()
for row,(R,hm) in enumerate(((21,4.6),(17.4,3.4),(13.8,2.2))):
    n=int(pi*R/3.6);a=np.linspace(-.04*pi,1.04*pi,n+1)
    for i in range(n+1):
        c,s=math.cos(a[i]),math.sin(a[i]);u,v=gx+(R-1.8)*c,gy+(R-1.8)*s;B.box((u,v,G1(u,v)+hm*.33),(3.6,.42,hm*rg.uniform(.5,1.)),AD if (i+row)%3 else ST_,rz=a[i],rnd=rg.random())
        if i<n: b=(a[i]+a[i+1])/2;h=hm*rg.uniform(.55,1.);u,v=gx+R*math.cos(b),gy+R*math.sin(b);B.box((u,v,G1(u,v)+h/2-.5),(.46,3.7*R/21+.3 if row==0 else 3.6,h+1),[ST_,AD][row%2],rz=b,rnd=rg.random());h>2.4 and B.box((u,v,G1(u,v)+1.),(.5,.75,1.3),BL,rz=b)
for i in range(11): u=gx-19+i*3.8;h=rg.uniform(1.,2.6);B.box((u,gy-2.5,G1(u,gy-2.5)+h/2-.5),(3.9,.45,h+1),AD,rnd=rg.random())
for u,v,r in((gx-7,gy+4,4.),(gx+6,gy+5,3.),(gx+.5,gy+9.5,2.2),(gx-13,gy-7.5,2.6),(gx+11,gy-8,5.2)): D4.lathe(B,[(r,-.4),(r,1.1),(r-.5,1.1),(r-.5,.10),(0,.08)],ST_,26,M=A.rotz(0,(u,v,G1(u,v))));D4.lathe(B,[(r-.5,.45),(r-1.,.45),(r-1.,.1)],AD,26,M=A.rotz(0,(u,v,G1(u,v))));B.tube([(u,v,G1(u,v)),(u+.6,v,G1(u,v)+2.4)],.05,4,TRM)
outm(B,'us_great_house',cM);USED.append((gx,gy,27))
for i,(k,u,v) in enumerate((('plaza',gx-3,gy-1),('audience',gx+11,gy-15),('plaza',gx-9,gy-13))): pp.group(k,(u,v,G1(u,v)+.03),i*110,kind='us',lod=2,coll=cM,seed=60+i,fit=lambda a,b:G1(a,b)+.03);npe+=22
# ---------------- ghost town on the bench by the mine
tx0,ty0=92.,438.;ta=.55;ca,sa=math.cos(ta),math.sin(ta);TW=lambda a,b:(tx0+a*ca-b*sa,ty0+a*sa+b*ca)
def front(w,l,h,wall,sg,seed): B=house(w,l,h,1.5,wall,RU,True,seed%2==0,sg,seed);M=A.rotz(0,(0,l/2+.06,0));B.box((0,0,h+1.1),(w+.5,.18,2.5),wall,M=M);B.box((0,.02,h+2.45),(w+.8,.34,.18),TRM,M=M);return B
FR=[front(w,l,h,wl,sg,90+i).out(f'us_ghost_{i}',MU,None) for i,(w,l,h,wl,sg) in enumerate(((7,9,3.4,PK,28),(6,8,3.,LOG,16),(8,10,4.6,PK,29),(5.5,7,2.8,RU,18)))];k=0
for i in range(5):
    for s in(-1,1):
        u,v=TW(-18+i*9.,s*9.);
        if camd([u],[v])[0]>17 and slope(np.array([u]),np.array([v]))[0]<.35 and dl(np.array(PL.SLOTS[0]),u,v)>9 and dl(np.array(PL.SLOTS[1]),u,v)>9: place(FR[(i*2+(s>0))%4],u,v,ta+(pi if s>0 else 0),.95);k+=1
B=A.Build();D4.ribbon(B,[(*TW(a,0),0) for a in np.linspace(-24,24,13)],8.,DI,h=.06,gz=gz);[B.box((*TW(a,b),G1(*TW(a,b))+.4),(1.,.7,.8),PK,rz=a,rnd=rg.random()) for a,b in zip(rg.uniform(-20,20,14),rg.choice([-4.4,4.4],14))];[D4.beast(B,*TW(a,4.2),G1(*TW(a,4.2)),ta+pi/2,'horse',rg,[TN_,BI][i%2],HO,.95,graze=False) for i,a in enumerate((-9,-7.4,5,6.6))]
u,v=TW(21,-7);z=G1(u,v);[B.tube([(u+a*1.9,v+b*1.9,z-1),(u+a*1.4,v+b*1.4,z+6)],.14,4,TRM) for a in(-1,1) for b in(-1,1)];D4.lathe(B,[(0,6),(2.3,6),(2.3,9.4),(2.6,9.4),(0,10.9)],PK,16,M=A.rotz(0,(u,v,z)));outm(B,'us_ghost_street',cM);USED.append((tx0,ty0,26))
pp.group('street',(*TW(0,0),G1(*TW(0,0))+.1),90-math.degrees(ta),kind='us',lod=2,coll=cM,seed=5,fit=lambda a,b:G1(a,b)+.1);npe+=26;log('ghost town houses',k)
# ---------------- wagon ring
def wagon():
    B=A.Build();B.box((0,0,1.25),(1.3,3.6,.7),PK);t=np.linspace(-.1,pi+.1,11)
    B.grid(np.stack([np.c_[1.02*np.cos(t),0*t+y,1.6+1.35*np.sin(t)*(1+.08*abs(y)/2)] for y in np.linspace(-2.1,2.1,6)]),CV,smooth=True);B.grid(np.stack([np.c_[1.02*np.cos(t),0*t-2.1,1.6+1.35*np.sin(t)],np.c_[.3*np.cos(t),0*t-1.8,1.9+.7*np.sin(t)]]),CV)
    for x in(-.85,.85):
        for y,R in((-1.25,.72),(1.25,.58)): q=np.linspace(0,2*pi,17);B.tube(np.c_[0*q+x,y+R*np.cos(q),R+R*np.sin(q)],.05,5,TRM);[B.tube([(x,y,R),(x,y+R*math.cos(e),R+R*math.sin(e))],.028,3,TRM) for e in np.linspace(0,2*pi,9)[:-1]]
    B.tube([(0,1.8,.8),(0,4.6,.75)],.05,4,TRM);return B
WG=wagon().out('us_wagon',MU,None);wx,wy=48.,424.;B=A.Build()
for i in range(10):
    a=i*2*pi/10;u,v=wx+13.5*math.cos(a),wy+13.5*math.sin(a)
    if edge(u,v)>12 and camd([u],[v])[0]>13: place(WG,u,v,a+.25,1.05)
    if i%2==0: u,v=wx+20*math.cos(a+.3),wy+20*math.sin(a+.3);D4.beast(B,u,v,G1(u,v),a,'horse',rg,[TN_,BI][i%4==0],HO,1.)
z=G1(wx,wy);[B.tube([(wx+.7*math.cos(a),wy+.7*math.sin(a),z+.05),(wx,wy,z+.7)],.08,5,BK) for a in np.arange(0,6.28,.8)];outm(B,'us_wagon_camp',cM);pp.group('cafe',(wx,wy,z+.03),30,kind='us',lod=2,coll=cM,seed=9,fit=lambda a,b:G1(a,b)+.03);npe+=20;USED.append((wx,wy,20));log('wagons')
# ---------------- springs: water comes over the ledge into a turquoise pool, and runs on down to the river
def descend(x,y,n=170,st=1.5):
    P=[(x,y)];d=np.zeros(2)
    for i in range(n):
        x,y=P[-1];g=np.array([G1(x+3,y)-G1(x-3,y),G1(x,y+3)-G1(x,y-3)]);g=-g/max(np.hypot(*g),1e-6);d=d*.72+g*.28;d/=max(np.hypot(*d),1e-6);P.append((x+d[0]*st,y+d[1]*st))
        if G1(*P[-1])<-145.6 or edge(*P[-1])<6: break
    return np.array(P)
WRL=W.river('us_rill_w',color=(.085,.120,.085),speed=1.6,clear=.55,chop=.45,foam=.5)
def rill(name,P,w):
    P=np.asarray(P,float)[:,:2];q=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];T=np.gradient(P,axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-6);N=np.c_[T[:,1],-T[:,0]];v=np.linspace(-1,1,9);ww=w*(1+.35*wd.fbm(q/6,0*q,3,4));X=P[:,None]+N[:,None]*(v[None]*ww[:,None])[...,None];zc=gz(*P.T);z=np.maximum(gz(X[...,0].ravel(),X[...,1].ravel()).reshape(X.shape[:2]),zc[:,None]-.25)+.05;sl=np.abs(np.gradient(zc,np.maximum(q,1e-3)+np.arange(len(q))*1e-6))
    A.mesh(name,np.concatenate([X,z[...,None]],-1).reshape(-1,3),quads=wd._quads(len(P),9,True),uv=np.stack([np.repeat(q[:,None],9,1),v[None]*ww[:,None]],-1).reshape(-1,2),attrs=dict(foam=(np.clip(sl*.45,0,.55)[:,None]*(1-v[None]**2)).ravel(),depth=np.repeat(((1-v**2)*.20+.004)[None],len(P),0).ravel()),mats=[WRL],coll=cM)
SPR=[(138,597,300,1.7),(209,830,20,1.9),(64,984,340,2.1),(-52,872,0,1.7),(194,1124,80,1.8),(-110,496,280,1.4)];nf=0
for i,(x,y,hd,w) in enumerate(SPR):
    a=math.radians(hd);d=np.array([math.sin(a),math.cos(a)]);t=np.arange(-8,16,.5);zz=gz(x+d[0]*t,y+d[1]*t);k0=int(np.argmax(zz[:-9]-zz[9:]));k1=k0+9;lip=np.array([x,y])+d*t[k0];ft=np.array([x,y])+d*(t[k1]+.6);H=zz[k0]-zz[k1]
    if H<11 or camd([ft[0]],[ft[1]])[0]<13: log('spring skipped',x,y,round(H,1));continue
    zl=float(zz[k0])+.15;zp=float(G1(*ft))+.35;W.fall(f'us_spring{i}_fall',cM,(float(lip[0]),float(lip[1]),zl),hd,w*1.3,zl-zp,v0=4.6/math.sqrt(max(H,4)/4.9),layers=3,clumps=500,mist=2,density=.4);rill(f'us_spring{i}_up',[lip-d*s for s in np.arange(16,-.6,-1.)],w*.55)
    th=np.linspace(0,2*pi,33);R=(2.6+w)*(1+.28*wd.fbm(np.cos(th)*1.4+i,np.sin(th)*1.4,3,8));R[-1]=R[0]
    for j_ in range(33):      # the pool ends where the ledge ends
        rr_=np.arange(1.2,R[j_]*1.12+.3,.3);bad=np.nonzero(gz(ft[0]+d[0]*2+rr_*np.cos(th[j_]),ft[1]+d[1]*2+rr_*np.sin(th[j_]))<zp-2.4)[0]
        if len(bad): R[j_]=max(1.4,(rr_[bad[0]]-.3)/1.12)
    R=np.minimum(R,np.convolve(np.r_[R[-3:-1],R,R[1:3]],np.ones(5)/5,'valid')+.15);R[-1]=R[0]=min(R[0],R[-1]);e=np.linspace(0,1,8)[:,None];X=ft[0]+d[0]*2+e*R*np.cos(th);Y_=ft[1]+d[1]*2+e*R*np.sin(th);A.mesh(f'us_spring{i}_pool',np.stack([X,Y_,0*X+zp],-1).reshape(-1,3),quads=wd._quads(8,33,True),uv=np.stack([X,Y_],-1).reshape(-1,2),attrs=dict(foam=np.clip(1.2-np.hypot(X-ft[0],Y_-ft[1])/3.2,0,.9).ravel(),depth=((1-e**2)*2.2+.1+0*X).ravel()),mats=[WC],coll=cM)
    B=A.Build();o=np.linspace(.96,1.0,2);XX=[];
    pc=np.array([ft[0]+d[0]*2,ft[1]+d[1]*2]);rim_=lambda f:(pc[0]+f*R*np.cos(th),pc[1]+f*R*np.sin(th));lo_=np.minimum(gz(*rim_(1.75)),np.minimum(gz(*rim_(1.4)),gz(*rim_(1.15))));D_=np.clip(zp-lo_,.3,5.5);D_=np.minimum(D_,np.convolve(np.r_[D_[-3:-1],D_,D_[1:3]],np.ones(5)/5,'valid')+.6);sc_=1+.09*np.sin(th*7+i)+.05*np.sin(th*17+2*i)
    for f_,dz,q_ in[(.93,-.5,0.),(.985,.10,0.),(1.02,.17,0.),(1.07,.13,0.)]+[(1.10+.60*(m_+a_)/5,b_,(m_+c_)/5) for m_ in range(5) for a_,b_,c_ in((.0,.02,.80),(.30,-.02,.86),(.72,.02,.94),(.88,.10,.96),(1.,-.1,1.05))]+[(1.75,-1.2,1.1)]:
        u,v=rim_(f_*(sc_ if f_>1.05 else 1));XX.append(np.stack([u,v,zp+dz*(1+.4*wd.fbm(u/1.2,v/1.2,3,5))-D_*q_+.10*wd.fbm(u/.8,v/.8,3,6)],-1))
    XX=np.stack(XX);XX[:,-1]=XX[:,0];B.grid(XX,TV_,smooth=False)
    for m_ in range(5):      # a little water standing on every step
        u,v=rim_((1.10+.60*(m_+.55)/5)*sc_);w__=[np.stack([*rim_((1.10+.60*(m_+a_)/5)*sc_),zp-D_*(m_+.90)/5+.03],-1) for a_ in(.30,.74)];w__=np.stack(w__);w__[:,-1]=w__[:,0];B.grid(w__,PO,smooth=False)
    for m_ in range(0):pass
    for q in range(26): a_=rg.uniform(0,6.28);r_=(2.6+w)*rg.uniform(1.05,1.8);u,v=ft[0]+d[0]*2+r_*math.cos(a_),ft[1]+d[1]*2+r_*math.sin(a_);D4.bush(B,u,v,G1(u,v),rg.uniform(.5,1.7),rg,CW,30,.30)
    for q in range(10): s=rg.uniform(-1,1)*w*2.2;hz=rg.uniform(.15,.95);kk=int(np.clip(k0+(k1-k0)*(1-hz),0,len(t)-1));n_=np.array([d[1],-d[0]]);u,v=np.array([x,y])+d*(t[kk]+.4)+n_*s;D4.bush(B,u,v,zz[kk]-.2,rg.uniform(.5,1.3),rg,CW,24,.28)
    outm(B,f'us_spring{i}_green',cM)
    for q in range(4): a_=q*1.7+i;u,v=ft[0]+d[0]*2+11*math.cos(a_),ft[1]+d[1]*2+11*math.sin(a_);abs(G1(u,v)-zp)<3.5 and place(CT[(q+i)%5],u,v,a_,.72)
    L=descend(*(ft+d*(6+w)));len(L)>6 and rill(f'us_spring{i}_run',L,.55);nf+=1;USED.append((*ft,9));gq=ft+d*4+np.array([d[1],-d[0]])*9.;ok_=np.max(slope(gq[0]+np.array([0,4,-4,0,0]),gq[1]+np.array([0,0,0,4,-4])))<.35;npe-=0 if ok_ else 20;ok_ and pp.group('cafe',(*gq,G1(*gq)+.05),hd,kind='us',lod=2,coll=cM,seed=i+80,fit=lambda a,b:G1(a,b)+.05);npe+=20
log('springs',nf,A.tris())
# ---------------- bench camps and hogans
for i,(x,y) in enumerate(((228,968),(-24,600),(8,842),(-24,1040),(132,1060),(-36,1110),(152,1028))):
    if camd([x],[y])[0]<15: continue
    for j in range(6): a=j*1.05+i;u,v=x+6.5*math.cos(a),y+6.5*math.sin(a);slope(np.array([u]),np.array([v]))[0]<.4 and place(TNT[(i+j)%4],u,v,a+pi/2)
    place(tb,x,y,i);pp.group('cafe',(x,y,G1(x,y)+.03),i*50,kind='us',lod=2,coll=cM,seed=90+i,fit=lambda a,b:G1(a,b)+.03);npe+=18;USED.append((x,y,10))
for x,y,a in((204,1088,1.),(216,1096,2.),(196,1100,.2),(286,1090,.6)): place(hg,x,y,a,.95);USED.append((x,y,6))
# ---------------- mule strings on every trail
ML=[]
for c in range(3):
    B=A.Build();D4.beast(B,0,0,0,0,'horse',rg,[BI,TN_,RU][c],HO,.92,graze=False,step=.6);VH.rider(B,0,-.05,1.0,1,.1,[RD,TE,YE][c],[TN_,CV,BL][c]);B.box((0,-.72,1.18),(.95,.5,.34),[CV,TN_,TE][c]);ML.append(B.out(f'us_mule_l{c}',MU,None))
nm=0
for i,q in enumerate(TRL[1:]):
    L=np.asarray(q,float)[::3,:3].copy();L[:,2]=gz(L[:,0],L[:,1])+.05;S_=float(np.linalg.norm(np.diff(L,axis=0),axis=1).sum());s0=np.concatenate([np.arange(6)*3.4+b for b in np.arange(8,max(9,S_-26),62.)]);TR.run(f'us_mules_far{i}',cM,ML,L,s0,1.15*(-1 if i%2 else 1),np.zeros(len(s0)),[int(k)%3 for k in range(len(s0))],fade=3.,joined=True);nm+=len(s0)
log('mules on trails',nm)
# ---------------- desert scrub on all the bare red ground, fallen blocks under the cliffs
SC=[]
for k in range(8):
    B=A.Build();n=[150,110,190,70,130,90,160,60][k];c=np.c_[rg.uniform(-5,5,(n,2)),np.zeros(n)];h=rg.uniform(.25,.62,n);D4.leaves(B,c+np.c_[0*h,0*h,h*.1],7,h,BG,rg,6.,.95,.10)
    for j in range([9,14,6,12,10,16,8,11][k]): q=rg.uniform(-5,5,2);D4.bush(B,q[0],q[1],-.05,rg.uniform(.30,.95),rg,[BB_,SA,BB_,BG][j%4],34,.17)
    for j in range([2,1,3,2,1,2,2,3][k]):      # prickly pear and century plants
        q=rg.uniform(-4.5,4.5,2)
        for m in range(9): a=rg.uniform(0,6.28);r=rg.uniform(0,.6);z=.18+.28*(m%3);e=np.linspace(0,2*pi,9)[:-1];u=np.array([math.cos(a),math.sin(a),0]);B.add([np.array([q[0]+r*math.cos(a*2),q[1]+r*math.sin(a*2),z])+u*.19*math.cos(b)+np.array([0,0,.24*math.sin(b)]) for b in e],tris=[(0,b,b+1) for b in range(1,7)],mat=PR_,rnd=rg.random())
        q=rg.uniform(-4.5,4.5,2);D4.leaves(B,[[q[0],q[1],.12]],26,.75,AG_,rg,5.,.75,.05);j%2 or B.tube([(q[0],q[1],0),(q[0]+.1,q[1],2.6)],[.04,.02],4,AG_)
    for j in range(7): q=rg.uniform(-5,5,2);D4.rock(B,q[0],q[1],-.08,rg.uniform(.12,.55),rg,SR)
    SC.append(B.out(f'us_scrubtile_{k}',MU,None))
GSC=A.group('us_src_scrubtile',SC);a,b=np.meshgrid(np.arange(-480,480,8.2),np.arange(72,1194,8.2),indexing='ij');x=(a+rg.uniform(-2.5,2.5,a.shape)).ravel();y=(b+rg.uniform(-2.5,2.5,a.shape)).ravel();k=(np.abs(x)<y*.41);x,y=x[k],y[k];z=gz(x,y);k=(z<-11)&(z>-145)&(edge(x,y)>5.5)&(np.hypot(x,y)<1192)&(slope(x,y,4.)<.55);x,y,z=x[k],y[k],z[k];k=(wd.fbm(x/34,y/34,3,41)>-.20)&(camd(x,y)>5.5)
for C in(PL.CREEK_A,PL.CREEK_B,*PL.SLOTS): k&=dl(np.array(C)[:,:2],x,y)>6
for q in TRL: k&=dl(q[::8],x,y)>3.2
for u,v,r in [(px,py,24),(*PL.MINE,15)]+[(u,v,r*.86) for u,v,r in USED]: k&=np.hypot(x-u,y-v)>r
x,y=x[k],y[k];z,RT_,k=seat(x,y,5.,.75);xr_,yr_=x[~k],y[~k];x,y,z,RT_=x[k],y[k],z[k],RT_[k];A.scatter('us_benchscrub',GSC,np.c_[x,y,z-.10],RT_,rg.uniform(.85,1.2,len(x)),None,cM)
SCM=[]      # small groups for uneven ground, each one seated by itself
for k in range(9):
    B=A.Build();n=[26,18,30,12,22,16,20,14,24][k];rr=1.75*np.sqrt(rg.random(n));aa=rg.uniform(0,6.28,n);h=rg.uniform(.25,.60,n);D4.leaves(B,np.c_[rr*np.cos(aa),rr*np.sin(aa),h*.1],7,h,BG,rg,6.,.95,.10)
    for j in range([4,3,5,2,3,2,4,2,3][k]): a_=rg.uniform(0,6.28);r_=rg.uniform(.1,1.4);D4.bush(B,r_*math.cos(a_),r_*math.sin(a_),-.08,rg.uniform(.35,.85),rg,[BB_,SA,BB_,BG][j%4],40,.16)
    for j in range(2): a_=rg.uniform(0,6.28);D4.rock(B,1.3*math.cos(a_),1.3*math.sin(a_),-.10,rg.uniform(.14,.42),rg,SR)
    if k%3:      # a crooked pinyon or juniper, two to four metres
        hh=rg.uniform(2.2,4.);tp=np.array([rg.uniform(-.4,.4),rg.uniform(-.4,.4),hh*.45]);B.tube([(0,0,-.3),tuple(tp*.5+[.12,-.1,0]),tuple(tp)],[.13,.09,.06],5,BK);q=rg.normal(size=(60,3));q/=np.linalg.norm(q,axis=1,keepdims=True);D4.leaves(B,tp+[0,0,hh*.18]+q*[hh*.40,hh*.40,hh*.32]*rg.uniform(.35,1.,(60,1)),26,.17,SA,rg,1.9,.35,1.1)
    SCM.append(B.out(f'us_scrubmini_{k}',MU,None))
GSM=A.group('us_src_scrubmini',SCM)
def minis(name,X,Y,n,spread,zlo,zhi):
    x=np.repeat(X,n)+rg.uniform(-spread,spread,len(X)*n);y=np.repeat(Y,n)+rg.uniform(-spread,spread,len(X)*n);z=gz(x,y);k=(z<zhi)&(z>zlo)&(np.abs(x)<y*.4142-3.2)&(np.hypot(x,y)<1194)&(camd(x,y)>4.5)
    for C in(PL.CREEK_A,PL.CREEK_B): k&=dl(np.array(C)[:,:2],x,y)>4
    for q in TRL: k&=dl(q[::8],x,y)>2.2
    for u,v,r in [(px,py,24),(*PL.MINE,15)]+[(u,v,r*.86) for u,v,r in USED]: k&=np.hypot(x-u,y-v)>r
    x,y=x[k],y[k];z,R_,k=seat(x,y,1.6,.32);k&=(np.abs(R_[:,:2])<.62).all(1);x,y,z,R_=x[k],y[k],z[k],R_[k];z=ground(x,y,z,1.0);A.scatter(name,GSM,np.c_[x,y,z-.06],R_,rg.uniform(.75,1.25,len(x)),None,cM);log(name,len(x))
q_=rg.uniform(.02,1.,(2,5200));yb_=np.sqrt(q_[0])*1188;xb_=(q_[1]*2-1)*yb_*.41;kb_=wd.fbm(xb_/38,yb_/38,3,52)>-.02;minis('us_benchscrub_s',np.r_[xr_,xb_[kb_]],np.r_[yr_,yb_[kb_]],4,5.2,-145,-11);log('scrub tiles',len(x))
n=5200;y=rg.uniform(72,1190,n);x=rg.uniform(-1,1,n)*y*.41;z=gz(x,y);k=(z>-8)&(np.hypot(x,y)<1186)&(edge(x,y)>5.5)&(slope(x,y,4.)<.4)&(camd(x,y)>9)&(dl(RALL[:,:2],x,y)>10)&(dl(VS3,x,y)>10)&(dl(PL.RAIL,x,y)>7)&(np.min([dl(q_,x,y) for q_ in PL.DIRT],0)>6.5)&(wd.fbm(x/30,y/30,3,43)>-.05)
for a,b,c in KEEP: k&=np.hypot(x-a,y-b)>c*.8
x,y,z=x[k],y[k],z[k];k=np.ones(len(x),bool)
for i in range(1,len(x)): k[i]=not (np.hypot(x[:i][k[:i]]-x[i],y[:i][k[:i]]-y[i])<8.).any()
x,y=x[k],y[k];z,RT_,k=seat(x,y,5.,.45);xr_,yr_=x[~k],y[~k];A.scatter('us_rimscrub',GSC,np.c_[x[k],y[k],z[k]-.08],RT_[k],rg.uniform(.8,1.15,k.sum()),None,cM);minis('us_rimscrub_s',xr_,yr_,7,4.8,-9,15);log('rim scrub tiles',int(k.sum()))
def blockmat(n,a,b,c):
    g=A.mat(n);p=g.obj();r=g.rand();n1=g.noise(p+g.xyz(r*31.,r*17.,0.),1.6,9,.70);im=tx(g,'rock_face_03',p+g.xyz(r*5.,r*3.,r*9.),1.9);im2=tx(g,'cliff_side',p+g.xyz(r*2.,r*7.,r*4.),.8,off=.3);ck=g.voro(g.xyz(p.x*1.1,p.y*1.1,p.z*2.4)+g.xyz(r*13.,(n1-.5)*.5,0.),1.,'DISTANCE_TO_EDGE');n2=g.noise(g.xyz(p.x*.5,p.y*.5,p.z*5.)+g.xyz(r*9.,0.,r*23.),1.3,5,.7);c_=g.mix(g.mix(a,b,n1.ss(.36,.64)),c,n2.ss(.54,.70)*.7);dk=g.map(ck,.0,.022,.45,1.);du=g.sep(g.vt(g.nrm()))[2].ss(.55,.95);return g.out(g.bsdf(g.mix(c_*g.mix((1,1,1),im,.75)*g.mix((1,1,1),im2,.55)*dk,c,du*n1.ss(.35,.6)*.55)*g.map(r,0,1,.72,1.18),.93,g.bump(n1*.8+n2*.5+dk*.35,.10,.9),Specular_IOR_Level=.25))
MU+=[blockmat('usf_block_red',(.33,.125,.062),(.52,.26,.145),(.58,.40,.27)),blockmat('usf_block_dark',(.085,.068,.060),(.21,.165,.130),(.30,.20,.14))];BKR,BKD=len(MU)-2,len(MU)-1
RK=[]
for k in range(7): B=A.Build();D4.boulder(B,0,0,0,1.,rg,BKR,.8);[D4.boulder(B,1.02*math.cos(q_),1.02*math.sin(q_),-.55,rg.uniform(.16,.34),rg,BKR,.8,22,14) for q_ in rg.uniform(0,6.28,3)];RK.append(B.out(f'us_block_{k}',MU,None))
RKD=[]
for o_ in RK:
    e_=bpy.data.objects.new(o_.name+'_dark',o_.data.copy());RKD.append(e_)
    for m_ in range(len(e_.data.materials)):
        if e_.data.materials[m_] and e_.data.materials[m_].name=='usf_block_red': e_.data.materials[m_]=bpy.data.materials['usf_block_dark']
GRK=A.group('us_src_blocks',RK);GRD=A.group('us_src_blocks_dark',RKD);n=26000;y=rg.uniform(72,1190,n);x=rg.uniform(-1,1,n)*y*.41;s=slope(x,y,5.);up_=np.maximum.reduce([gz(x+12*math.cos(a),y+12*math.sin(a)) for a in np.arange(0,6.28,.785)])-gz(x,y);k=(s<.75)&(up_>12)&(gz(x,y)<-9)&(gz(x,y)>-146)&(np.hypot(x,y)<1190)&(edge(x,y)>4);x,y=x[k],y[k];k=camd(x,y)>7
for C in(PL.CREEK_A,PL.CREEK_B,*PL.SLOTS): k&=dl(np.array(C)[:,:2],x,y)>4.5
for q in TRL: k&=dl(q[::8],x,y)>3
for u,v,r in [(px,py,24),(37,722,30)]+USED: k&=np.hypot(x-u,y-v)>r*.8
x,y=x[k][:3600],y[k][:3600];z=gz(x,y);s_b=np.minimum(.45+rg.gamma(1.7,.55,len(x)),np.interp(slope(x,y,3.),[.25,.75],[4.2,1.5]));rz_=np.c_[rg.normal(0,.22,(len(x),2)),rg.uniform(0,6.28,len(x))];[A.scatter(n_,g_,np.c_[x,y,z-.1][q_],rz_[q_],s_b[q_],None,cM) for n_,g_,q_ in(('us_blocks',GRK,z>-112),('us_blocks_dark',GRD,z<=-112))];log('fallen blocks',len(x),A.tris())
# ---------------- the canyon floor by day: big soft warm bounce from the lit walls, so the river level stays readable
S_=np.r_[0,np.cumsum(np.hypot(*np.diff(RW[:,:2],axis=0).T))];nb=0
for s in np.arange(70,S_[-1]-30,88.):
    i=int(np.searchsorted(S_,s));q=RW[i];d=RW[min(i+4,len(RW)-1),:2]-RW[max(i-4,0),:2];l=bpy.data.lights.new(f'us_bounce_{nb}','AREA');l.shape='RECTANGLE';l.size=26;l.size_y=70;l.color=(1.,.68,.44);NIT._drive(l,'energy','us','7000*(1-n)');o=bpy.data.objects.new(l.name,l);cM.objects.link(o);o.location=(q[0],q[1],-84.);o.rotation_euler[2]=math.atan2(-d[0],d[1]);o.visible_camera=False;o.visible_glossy=False;nb+=1
log('bounce lamps',nb,'people',npe,'tris',A.tris())
