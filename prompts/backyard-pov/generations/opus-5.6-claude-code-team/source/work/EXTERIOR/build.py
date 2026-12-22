"""Builds the back of the house + patio. python tools/q.py cpu -- blender -b -Y --factory-startup --python work/EXTERIOR/build.py -- [--publish]
Writes work/EXTERIOR/test.blend, with --publish also publish/EXTERIOR.blend (temp name, then os.replace)."""
import bpy, sys, os, time, shutil; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__))]
import kit; from kit import *; from house import *; import ground
T0=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); COL=bpy.data.collections.new('EXTERIOR'); bpy.context.scene.collection.children.link(COL); R=np.random.default_rng(4)
def sines(x,seed,a,wl): r=np.random.default_rng(abs(int(seed))); return a*sum(np.sin(np.asarray(x)*2*np.pi/(wl*r.uniform(.5,1.6))+r.random()*6.28)*r.uniform(.4,1) for _ in range(4))/2.
# ================= SIDING =================
def siding():
    for i in range(NC):
        z0=ZB+i*EXPO; e=[X0]+JOINTS[i]+[X1]
        for bi,(a,b) in enumerate(zip(e[:-1],e[1:])):
            r=np.random.default_rng(1000+i*50+bi); g=.0005 if b<X1 else 0; a2=a+(.0005 if a>X0 else 0); b2=b-g; d0,d1=r.normal(0,.0009,2); sd=int(r.integers(1e6)); y0=r.normal(0,.0007); cup=r.normal(.0004,.0007); go=r.random(2)
            cuts=sorted({a2,b2}|{c for h in HOLES for c in h[:2] if a2<c<b2})
            for p,q in zip(cuts[:-1],cuts[1:]):
                lo,hi=0.,1.; mid=(p+q)/2; skip=False
                for h in HOLES:
                    if h[0]-1e-6<=mid<=h[1]+1e-6:
                        t0,t1=(h[2]-z0)/EXPO,(h[3]-z0)/EXPO
                        if t0<=0 and t1>=1.02: skip=True
                        elif 0<t0<1.02: hi=min(hi,t0)
                        elif 0<t1<1.02: lo=max(lo,t1)
                if skip or hi-lo<.01: continue
                n=max(2,int((q-p)/.05)+1); x=np.linspace(p,q,n); f=(x-a)/(b-a); dz=d0*(1-f)+d1*f+sines(x,sd,.0006,1.5); dy=y0+sines(x,sd+1,.0011,1.8)
                vs=[v for v in (0,.012,.33,.66,1.035) if lo<v<hi]; vs=[lo]+vs+([hi] if hi<1 else [1.035]) if lo>0 or hi<1 else [0,.012,.33,.66,1.035]
                rows=[]
                def P(v,yy): rows.append(np.c_[x,yy+dy,z0+v*EXPO+dz*(1-v)])
                if lo==0: P(-.0,np.full(n,-.0075)); P(-.004,np.full(n,.0028))
                for v in sorted(set(vs)): P(v,np.full(n,.0042-.0118*v+cup*4*v*(1-v)))
                V=np.concatenate(rows); U0=np.c_[(V[:,0]-X0)/(X1-X0),(np.clip(V[:,2],z0+.0008,None)-MZ0)/(MZ1-MZ0)]; add('siding',V,grid_faces(n,len(rows)),U0,np.c_[V[:,0]/1.2+go[0],V[:,2]/1.2+go[1]])
    # sheathing behind, closes gaps (dark), with the same holes
    xs=sorted({X0,X1}|{c for h in HOLES for c in h[:2]}); zs=sorted({ZB-.03,3.02}|{min(max(c,ZB-.03),3.02) for h in HOLES for c in h[2:]}); 
    for a,b in zip(xs[:-1],xs[1:]):
        for c,d in zip(zs[:-1],zs[1:]):
            if any(h[0]-1e-6<=(a+b)/2<=h[1]+1e-6 and h[2]<(c+d)/2<h[3] for h in HOLES): continue
            add('dark',[(a,-.022,c),(b,-.022,c),(b,-.022,d),(a,-.022,d)],[(0,1,2,3)])
    # side walls: same boards, no openings. never seen close
    for sx,s in ((X0,-1),(X1,1)):
        for i in range(NC):
            z0=ZB+i*EXPO; y=np.linspace(-9,0,37); dz=sines(y,i+77,.0012,2); rows=[np.c_[np.full(37,sx+s*o),y,z0+v*EXPO+dz] for v,o in ((0,-.007),(-.004,.004),(.012,.0045),(1.03,-.0075))]; V=np.concatenate(rows); add('siding',V,grid_faces(37,4,flip=s<0),np.c_[(-V[:,1])/13+.02,(V[:,2]-MZ0)/(MZ1-MZ0)],np.c_[V[:,1]/1.2+i*.37,V[:,2]/1.2])
        add('siding',[(sx,-9,ZT),(sx,0,ZT),(sx,0,3.06),(sx,RIDGE_Y,4.93),(sx,-9,3.06)],[(0,1,2,3,4) if s>0 else (4,3,2,1,0)],np.array([(.7,.9),(.1,.9),(.1,.95),(.4,.97),(.7,.95)]))
        add('dark',[(sx-s*.03,-9,-.3),(sx-s*.03,0,-.3),(sx-s*.03,0,3.),(sx-s*.03,-9,3.)],[(0,1,2,3)])
    add('dark',[(X0,-9,-.3),(X1,-9,-.3),(X1,-9,3.05),(X0,-9,3.05)],[(0,1,2,3)])
# ================= TRIM =================
def trim():
    for (a,b,c,d),s in ((WL,1),(WK,2)):
        o=.009; f=.0225; rr=np.random.default_rng(300+s); gx=np.linspace(a-.3,b+.3,40); gn=np.interp
        n1,n2=rr.random(40),rr.random(40); foot=lambda V:.62*np.exp(-np.maximum(V[:,2]-c,0)/.045)+.16*np.exp(-np.maximum(d-V[:,2],0)/.05)+.10*gn(V[:,2]*3%(b-a)+a,gx,n1)      # rain stands on the sill and wicks up
        nose=lambda V:.30+.55*gn(V[:,0],gx,n1)**2+.25*(V[:,1]<.026); low=lambda V:.12+.55*gn(V[:,0],gx,n2)**3; head=lambda V:.05+.35*np.exp(-np.maximum(d+CAS-V[:,2],0)/.02)
        box('trim',a-CAS,a+o,-.0135,f,c-.004,d+.004,.002,.035,seed=s,dirt=foot); box('trim',b-o,b+CAS,-.0135,f+.0007,c-.004,d+.004,.002,.035,seed=s+5,dirt=foot)
        for x0,x1 in ((a-CAS+.001,a+o-.002),(b-o+.002,b+CAS-.001)): box('dark',x0,x1,-.01,f+.0011,d-o-.0016,d-o+.0004,0,0,w=0)      # paint cracked open under the head board
        box('trim',a-CAS-.004,b+CAS+.003,-.0135,f+.0015,d-o,d+CAS,.002,.10,seed=s+9,dirt=head)                                       # head board
        box('trim',a-CAS-.016,b+CAS+.015,-.02,.043,d+CAS,d+CAS+.016,.003,.3,rot=Matrix.Rotation(math.radians(-7),3,'X'),piv=(0,-.02,d+CAS),seed=s+3,dirt=.35)   # drip cap
        box('trim',a-CAS-.022,b+CAS+.022,-.0135,.058,c-.030,c+.010,.004,.05,rot=Matrix.Rotation(math.radians(-9),3,'X'),piv=(0,-.0135,c+.010),seed=s+2,dirt=nose) # sloped sill
        box('trim',a-CAS+.004,b+CAS-.004,-.012,.0185,c-.082,c-.036,.002,.05,seed=s+11,dirt=low)                                 # apron
        for x,z0,z1 in ((a-CAS,c,d+CAS),(b+CAS,c,d+CAS)): caulk([(x,z) for z in np.arange(z0,z1,.012)],1 if x>a else -1,0)
        caulk([(x,d+o*-1+.0) for x in np.arange(a+.01,b,.012)],0,-1,y=-.0145); 
    for x,s in ((X0,-1),(X1,1)): 
        box('trim',min(x-s*.088,x+s*.020),max(x-s*.088,x+s*.020),-.012,.0225,ZB-.004,2.712,.002,.25,seed=20+s); box('trim',min(x-s*.0,x+s*.020),max(x-s*.0,x+s*.020),-.09,-.010,ZB-.004,2.712,.002,.25,seed=22+s)
    box('trim',X0+.089,X1-.089,-.012,.020,2.625,2.714,.002,.3,seed=31,dirt=.2)          # frieze board under the soffit
def caulk(P,dx,dz,y=.0045):
    r=np.random.default_rng(int(abs(P[0][0])*1000)); P=np.array([(x+dx*.0015+r.normal(0,.0004),y,z+dz*.0015+r.normal(0,.0004)) for x,z in P]); rr=.0032*(1+.35*np.interp(np.arange(len(P)),np.linspace(0,len(P),len(P)//4+2),r.standard_normal(len(P)//4+2))).clip(.3,2); tube('trim',P,rr,6,dirt=.55)
# ================= FOUNDATION, STEP, PADS =================
def concrete():
    x=np.r_[np.arange(X0-.005,X1+.006,.05)]; zz=np.array([-.020,-.05,-.09,-.13,-.17,-.36]); V=np.concatenate([np.c_[x,-.013+sines(x+z*9,3,.0016,.5)+sines(x*3+z*20,5,.0010,.3),np.full(len(x),z)] for z in zz]); add('conc',V,grid_faces(len(x),len(zz),flip=True),dirt=np.clip(.25+.5*np.exp(-(V[:,2]+.17)/.05)+.35*((V[:,0]<-1.35)|(V[:,0]>4)),0,1))
    for sx,s in ((X0,-1),(X1,1)): add('conc',[(sx+s*-.012,-9,-.36),(sx+s*-.012,0,-.36),(sx+s*-.012,0,-.02),(sx+s*-.012,-9,-.02)],[(0,1,2,3)],dirt=.5)
    # nose under the door sill: worn round, dished in the middle by feet
    n=420; x=np.linspace(-.62,.62,n); pr=np.array([(-.045,-.038),(.0,-.038),(.02,-.0382),(.034,-.0386),(.046,-.0396),(.055,-.0418),(.0625,-.0460),(.0675,-.0520),(.0705,-.0590),(.0725,-.070),(.0735,-.082),(.0745,-.096),(.0755,-.110),(.0765,-.124),(.078,-.137),(.081,-.148),(.088,-.156),(.098,-.166)])
    tt=np.r_[0,np.cumsum(np.hypot(*np.diff(pr,axis=0).T))]; t2=np.unique(np.r_[np.linspace(0,tt[-1],34),np.linspace(tt[4],tt[9],14)]); pr=np.c_[np.interp(t2,tt,pr[:,0]),np.interp(t2,tt,pr[:,1])]; m=len(pr); X_,T_=np.meshgrid(x,t2); Y_=np.repeat(pr[:,:1],n,1); Z_=np.repeat(pr[:,1:],n,1)
    def vn(cx,ct,seed):   # smooth value noise on (length, profile) coordinates
        g=np.random.default_rng(seed).standard_normal((int(.4/ct)+4,int(1.3/cx)+4)); u,v=(X_+.62)/cx+.5,T_/ct+.5; i,j=u.astype(int),v.astype(int); f,h=u-i,v-j; f,h=f*f*(3-2*f),h*h*(3-2*h); return (g[j,i]*(1-f)+g[j,i+1]*f)*(1-h)+(g[j+1,i]*(1-f)+g[j+1,i+1]*f)*h
    lip=float(np.interp(-.052,-pr[:,1][::1],t2)) if False else float(t2[np.argmin(np.abs(pr[:,1]+.050))]); d=.0011*vn(.09,.05,1)+.0006*vn(.022,.018,2)+.00035*vn(.008,.008,3); rough=.0016*vn(.011,.010,4)+.0009*vn(.0055,.006,5)
    d-=.0040*np.exp(-(X_/.26)**2)*np.exp(-((T_-lip)/.030)**2)       # worn by feet in the middle
    for c,w,h,dp in ((-.412,.030,.020,.0125),(.525,.042,.017,.0100),(.118,.013,.010,.0050),(-.205,.009,.008,.0035),(.301,.017,.009,.0045),(-.545,.016,.013,.0060),(.60,.03,.03,.012)):   # broken-out chips: steep rim, rough bottom
        q=np.hypot((X_-c)/w,(T_-lip-.003)/h)+.30*vn(.012,.012,int(abs(c)*900)); k=np.clip((1.05-q)/.22,0,1); d=d*(1-k)+k*(-dp*(.75+.25*np.clip(1-q,0,1))+rough*1.3)
    nr=np.gradient(pr,axis=0); nr=np.c_[-nr[:,1],nr[:,0]]; nr/=np.linalg.norm(nr,axis=1,keepdims=True); fade=np.clip(np.minimum((T_-tt[1]*.6)/.02,1),0,1); V=np.c_[X_.ravel(),(Y_+nr[:,:1]*d*fade).ravel(),(Z_+nr[:,1:]*d*fade).ravel()]; dirt=np.where(V[:,2]<-.135,.75,np.where(V[:,2]>-.05,.10,.26))+.22*np.clip(-d.ravel()/.006,0,1); add('conc',V,grid_faces(n,m),dirt=np.clip(dirt,0,1))
    for s in (0,n-1): c=V.reshape(m,n,3)[:,s]; W_=np.vstack([c,(c[0][0],-.05,-.2),(c[0][0],.09,-.2)]); f=tuple(range(m))+(m+1,m); add('conc',W_,[f if s else f[::-1]],dirt=.4)
    a,b,c,d=AC; gz=ground.z((a+b)/2,(c+d)/2); box('conc',a,b,c,d,gz-.05,-.128,.008,.12,w=.004,dirt=.45,seed=3)
    for x in DSP:   # splash block: tray sloping away
        gz=ground.z(x,.5); o=[(-.15,0),(.15,0),(.17,.62),(-.17,.62)]; 
        for (x0,x1,h) in ((-.16,-.115,.075),(.115,.16,.075),(-.13,.13,.040)): box('conc',x+x0,x+x1,.055,.70,gz-.03,gz+h,.006,.1,rot=Matrix.Rotation(math.radians(-2.5),3,'X'),w=.003,dirt=.6,seed=int(x0*100))
        box('conc',x-.15,x+.15,.05,.095,gz-.03,gz+.085,.006,.1,w=.003,dirt=.6)
# ================= PATIO =================
def patio():
    M=np.load(os.path.join(ROOT,'work/EXTERIOR/prev/patio_macro.npy')).astype(float); H,W=M.shape
    def smp(x,y): u=np.clip((x+4)/8*W-.5,0,W-1.001); v=np.clip((3.6-y)/3.6*H-.5,0,H-1.001); i,j=u.astype(int),v.astype(int); f,g=u-i,v-j; return (M[j,i]*(1-f)+M[j,i+1]*f)*(1-g)+(M[j+1,i]*(1-f)+M[j+1,i+1]*f)*g
    off=np.array([-.016,-.0105,-.0075,-.005,-.0025,0,.0025,.005,.0075,.0105,.016]); VJ=[-2.667,-1.333,0.,1.333,2.667]; HJ=[1.2,2.4]
    def lines(a,b,fine,jo,extra):
        l=[a]; 
        while l[-1]<b: l.append(l[-1]+fine(l[-1]))
        l=np.array(l); l=l*(b-a)/(l[-1]-a)+a*(1-(b-a)/(l[-1]-a)); 
        for j in jo: l=l[np.abs(l-j)>.019]
        for e in extra: l=l[np.abs(l-e)>.004]
        return np.unique(np.r_[l,np.concatenate([j+off for j in jo]),extra])
    I=.011; bx,by=-1.35,.5; x=lines(-4+I,4-I,lambda t:.008 if -1.6<t<1.15 else .024,VJ,[bx+I]); y=lines(-.02,3.6-I,lambda t:.0095,HJ,[by+I]); nx,ny=len(x),len(y); X,Y=np.meshgrid(x,y)
    wf=lambda t,s:sines(t,s,.004,.9)+sines(t,s+1,.0015,.13); ex=np.exp(-(4-np.abs(X))/.05)*np.sign(X)*np.where(X>0,wf(Y,91),wf(Y,92)); ey=np.exp(-(3.6-Y)/.05)*wf(X,93)
    Z=-.150+smp(X,Y)/1000; chips=[(-1.9,3.6,.05,.013),(1.12,3.6,.035,.010),(4.,2.1,.045,.012),(2.35,3.6,.02,.006),(-.72,3.6,.018,.005)]
    for (a,b,r,d) in chips: Z-=d*np.exp(-(np.hypot(X-a,Y-b)/r)**4)*(1+.3*np.sin(X*230)*np.sin(Y*190))
    idx=np.arange(nx*ny).reshape(ny,nx); ibx=int(np.argmin(abs(x-(bx+I)))); iby=int(np.argmin(abs(y-(by+I)))); keep=~((X<bx+I-1e-6)&(Y<by+I-1e-6)); F=grid_faces(nx,ny); cx=(F[:,0]%nx); cy=(F[:,0]//nx); F=F[~((cx<ibx)&(cy<iby))]
    V=np.c_[(X+ex).ravel(),(Y+ey).ravel(),Z.ravel()]
    loop=[idx[0,i] for i in range(ibx,nx)][-1:]+[idx[j,nx-1] for j in range(1,ny)]+[idx[ny-1,i] for i in range(nx-2,-1,-1)]+[idx[j,0] for j in range(ny-2,iby-1,-1)]+[idx[iby,i] for i in range(1,ibx+1)]+[idx[j,ibx] for j in range(iby-1,-1,-1)]
    P=V[loop]; T=np.gradient(P[:,:2],axis=0); N_=np.c_[T[:,1],-T[:,0]]; N_/=np.linalg.norm(N_,axis=1,keepdims=True); 
    for _ in range(3): N_[1:-1]=(N_[:-2]+N_[1:-1]*2+N_[2:])/4
    N_/=np.linalg.norm(N_,axis=1,keepdims=True); q=len(loop); s=np.arange(q)*1.; rn=lambda k,a:np.interp(s,np.linspace(0,q,q//3),np.random.default_rng(k).standard_normal(q//3))*a
    rings=[P]+[np.c_[P[:,:2]+N_*(o+rn(k,.0005+.0014*(k>2)))[:,None],P[:,2]-d] for k,(o,d) in enumerate(((.0045,.0010),(.0085,.0040),(.0108,.0100),(.0112,.035),(.0125,.075),(.013,.19)))]
    keepv=np.zeros(len(V),bool); keepv[F.ravel()]=True; mp=np.cumsum(keepv)-1; F=mp[F]; V2=V[keepv]; n0=len(V2); S=np.concatenate(rings[1:]); top=mp[np.array(loop)]; ff=[]
    for k in range(6):
        a=top if k==0 else n0+(k-1)*q+np.arange(q); b=n0+k*q+np.arange(q); ff.append(np.stack([a[:-1],b[:-1],b[1:],a[1:]],1))
    VV=np.r_[V2,S]; uv=np.c_[(VV[:,0]+4)/8,VV[:,1]/3.6]; sk=np.zeros(len(VV)); sk[n0+q:]=np.repeat([.05,.22,.50,.78,1.],q); al=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,:2],axis=0).T))]; g1=np.r_[V2[:,:2],np.concatenate([np.c_[al,r_[:,2]] for r_ in rings[1:]])]; add('patio',VV,np.concatenate([F,*ff]),uv,g1,dirt=sk)
# ================= ROOF =================
ca,sa=(EAVE_Y-RIDGE_Y)/RL,(RIDGE_Z-EAVE_Z)/RL
def roofP(x,s,h):
    x=np.asarray(x,float); s=np.asarray(s,float); sag=-.020*np.sin(np.clip((x-RX0)/(RX1-RX0),0,1)*np.pi)*np.clip(s/RL,0,1)-.0035*np.cos(x*2*np.pi/.61)*np.sin(np.clip(s/RL,0,1)*np.pi)+sines(x,501,.004,4); h=h+sag
    return np.stack(np.broadcast_arrays(x,EAVE_Y-s*ca+h*sa,EAVE_Z+s*sa+h*ca),-1)
def roof():
    exp_=.1432; n=int(RL/exp_)+1; pal=np.array([(.060,.055,.050),(.074,.066,.058),(.086,.077,.068),(.098,.087,.075),(.080,.075,.069),(.068,.060,.052)]); uv=lambda x,s:np.c_[(np.asarray(x)-RX0)/(RX1-RX0),np.asarray(s)/RL]; r=np.random.default_rng(8)
    def slab(k,x0,x1,s0,s1,hf,hr,he,hb,col,tap=0.,lift=(0,0),cut=1,band=.42):
        """hf top at the front edge, hr top where the next row starts, he top at the hidden end, hb underside of the front edge"""
        nx=max(2,int((x1-x0)/.25)+2) if cut else 2; f=np.linspace(0,1,nx); xb=x0+(x1-x0)*f; xt=x0+tap+(x1-x0-2*tap)*f; l=lift[0]*(1-f)+lift[1]*f; sw=s0+sines(xb,4000+k,.0018,2.5)
        rows=[(xb,sw,hb+l*.6),(xb,sw-.0004,hf+l-.0008),(xb,sw+.0012,hf+l),(xb+(xt-xb)*.6,sw+exp_*.6,hf+(hr-hf)*.6+l*.3),(xb+(xt-xb)*.93,sw+exp_*.92,hf+(hr-hf)*.92),(xt,np.full(nx,s1),np.full(nx,he))]; V=np.concatenate([roofP(a,np.minimum(b,RL+.01),h) for a,b,h in rows]); U=np.concatenate([uv(a,b) for a,b,h in rows]); m=len(rows); F=grid_faces(nx,m).tolist()
        F=[tuple(f) for f in F]+[tuple([0]+[j*nx for j in range(1,m)])[::-1],tuple([nx-1]+[j*nx+nx-1 for j in range(1,m)])]; add('shingle',V,F,U,None,col=np.asarray(col)*np.concatenate([np.full(nx,.10),np.full(nx,.28),np.ones(2*nx),np.full(2*nx,band)])[:,None])
    for k in range(n):
        s0=k*exp_-.018; x=RX0-r.random()*.9
        while x<RX1:
            c=pal[r.integers(6)]*r.uniform(.90,1.10); x2=x+1.0; a,b=max(x,RX0-.012),min(x2,RX1+.012)
            if b-a>.03: slab(k,a+.0006,b-.0006,s0,s0+exp_*2.02,.0118,.0060,.0010,.0050,c*.80)
            x=x2
        x=RX0-r.random()*.2
        while x<RX1:
            w=r.uniform(.10,.27); a,b=max(x,RX0-.012),min(x+w,RX1+.012); lf=(0,0) if r.random()>.02 else (r.uniform(0,.005),r.uniform(0,.005))
            if b-a>.03: slab(k,a,b,s0+r.normal(0,.0008),s0+exp_*1.06,.0152,.0085,.0078,.0098,np.clip(pal[r.integers(6)]*r.uniform(.86,1.16)*(1+r.normal(0,.012,3)),.02,.3),tap=r.uniform(-.004,.012),lift=lf,cut=0)
            x+=w+r.uniform(.05,.20)
    x=np.linspace(RX0,RX1,40)   # deck under it, far slope
    for (s,h) in (((0.,RL),-.004),): V=np.concatenate([roofP(x,np.full(40,q),h) for q in s]); add('dark',V,grid_faces(40,2))
    V=np.concatenate([roofP(x,np.full(40,RL),.012),np.c_[x,np.full(40,2*RIDGE_Y-EAVE_Y),np.full(40,EAVE_Z)]]); add('shingle',V,grid_faces(40,2),np.concatenate([uv(x,np.full(40,RL)),uv(x,np.zeros(40))]),col=(.09,.08,.07))
    x=RX0-.01; k=0
    while x<RX1:     # ridge caps, bent over the ridge
        l=.30; t=np.linspace(-1,1,7); prof=[(y*.150,-abs(y)**1.35*.150*SLOPE*.93) for y in t]; z=roofP(x,RL,0.)[2]; c=pal[r.integers(6)]*r.uniform(.8,1.1); V=[]
        for (dx,h) in ((0,.010),(0,.0265),(l,.014)): V+=[(x+dx+r.normal(0,.0008),RIDGE_Y+a,z+b+h+r.normal(0,.0008)) for a,b in prof]
        add('shingle',V,grid_faces(7,3),uv(np.full(21,x),np.full(21,RL*.97)),col=np.asarray(c)*np.r_[np.full(7,.4),np.ones(14)][:,None]); x+=.146; k+=1
    # rake boards + eave drip edge
    for x0,s in ((RX0,1),(RX1,-1)):
        a,b=roofP(x0,-.0,-.006),roofP(x0,RL,-.006); d=.14; w=.02*s; add('trim',[(x0,a[1],a[2]),(x0,b[1],b[2]),(x0,b[1],b[2]-d),(x0,a[1],a[2]-d)]+[(x0+w,a[1],a[2]),(x0+w,b[1],b[2]),(x0+w,b[1],b[2]-d),(x0+w,a[1],a[2]-d)],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(2,6,7,3),(1,5,6,2),(0,3,7,4)],dirt=.2)
        h=sorted((x0,X0 if s>0 else X1)); add('soffit',[(h[0],EAVE_Y-.03,2.717),(h[1],EAVE_Y-.03,2.717),(h[1],RIDGE_Y,4.85),(h[0],RIDGE_Y,4.85)],[(0,1,2,3)])
    V=np.concatenate([roofP(x_,np.full(40,q),h)+np.array([0,o,0]) for x_,q,h,o in ((np.linspace(RX0,RX1,40),.03,.0035,0),(np.linspace(RX0,RX1,40),-.006,.0035,0),(np.linspace(RX0,RX1,40),-.006,-.03,.004))]); add('alu',V,grid_faces(40,3),dirt=.3)
    # box vents
    for x,f in VENTS:
        s=f*RL; o=roofP(x,s,.018); Mx=Matrix.Rotation(-math.asin(sa),3,'X')
        def B(a0,a1,b0,b1,c0,c1,bev,g='vent',d=.2): box(g,o[0]+a0,o[0]+a1,o[1]+b0,o[1]+b1,o[2]+c0,o[2]+c1,bev,0,rot=Mx,piv=o,w=.002,dirt=d)
        B(-.24,.24,-.22,.24,-.002,.002,.001); B(-.13,.13,-.13,.13,0,.075,.004); B(-.17,.17,-.165,.175,.070,.112,.022); B(-.135,.135,.125,.131,.012,.062,.001,'dark')
    # plumbing stack with rubber boot, flue with storm collar and cap
    x,f=STACK; o=roofP(x,f*RL,.0165); box('galv',x-.16,x+.16,o[1]-.17,o[1]+.16,o[2]-.002,o[2]+.002,.001,rot=Matrix.Rotation(-math.asin(sa),3,'X'),piv=o,dirt=.5); lathe('rubber',o-(0,0,.03),(0,0,1),[(0,.075),(.05,.062),(.075,.050),(.09,.0465)],20); lathe('pvc',o-(0,0,.05),(.015,.01,1),[(0,.0445),(.38,.0445),(.381,.043),(.382,.038),(.33,.037)],20,dirt=.35,cap=False)
    x,f=FLUE; o=roofP(x,f*RL,.012); lathe('galv',o-(0,0,.05),(0,0,1),[(0,.17),(.05,.15),(.17,.095),(.18,.092)],28,dirt=.4); lathe('galv',o,(.012,0,1),[(0,.077),(.60,.077)],28,dirt=.3); lathe('galv',o+(0,0,.13),(.012,0,1),[(0,.12),(.004,.121),(.045,.080)],28,dirt=.3)
    c=o+(.007,0,.60); lathe('galv',c,(.012,0,1),[(-.03,.079),(.02,.094),(.06,.094),(.065,.079)],28,dirt=.35,cap=False); lathe('dark',c,(.012,0,1),[(.0,.076),(.10,.076)],20); lathe('galv',c,(.012,0,1),[(.085,.135),(.09,.137),(.10,.135),(.155,.03),(.158,.0)],28,dirt=.4,cap=False)
# ================= EAVE: soffit, vents, fascia, gutter, downspouts =================
def gutz(x): return -.006*np.sin(np.clip((np.asarray(x)-X0)/(X1-X0),0,1)*np.pi)*-1.6+sines(x,601,.0010,4.5)-.004
def eave():
    e=2.7155; seams=np.arange(X0-.2,X1+.3,2.44)[1:]; br=sorted(set([RX0+.02,RX1-.02]+list(seams)))
    for a,b in zip(br[:-1],br[1:]):
        x=np.linspace(a+.0012,b-.0012,20); y=np.linspace(.019,.501,5); Xx,Yy=np.meshgrid(x,y); Zz=e+sines(Xx+Yy*2,int(abs(a)*100),.0016,1.6)+.0; dd=np.clip(.10+.35*np.exp(-(.50-Yy)/.06)+.28*np.exp(-(Yy-.02)/.04),0,1); add('soffit',np.c_[Xx.ravel(),Yy.ravel(),Zz.ravel()],grid_faces(20,5,flip=True),dirt=dd.ravel())
    add('dark',[(RX0,.0,e+.012),(RX1,.0,e+.012),(RX1,.52,e+.012),(RX0,.52,e+.012)],[(0,3,2,1)])
    for x in np.arange(X0+.75,X1,1.22):     # pressed louvre vents
        x+=float(R.normal(0,.02)); w,d,y=.205,.052,.27+float(R.normal(0,.006)); z=e-.0015
        for (a0,a1,b0,b1) in ((-w,w,-d,-d+.014),(-w,w,d-.014,d),(-w,-w+.014,-d,d),(w-.014,w,-d,d)): box('soffit',x+a0,x+a1,y+b0,y+b1,z-.004,z+.001,.001,w=.0004,dirt=.35)
        add('dark',[(x-w+.01,y-d+.01,z-.0004),(x+w-.01,y-d+.01,z-.0004),(x+w-.01,y+d-.01,z-.0004),(x-w+.01,y+d-.01,z-.0004)],[(3,2,1,0)])
        for q in np.linspace(-d+.019,d-.019,6): box('soffit',x-w+.012,x+w-.012,y+q-.0055,y+q+.0055,z-.0036,z-.0026,0,rot=Matrix.Rotation(math.radians(28),3,'X'),w=.0003,dirt=.45)
    box('trim',RX0+.02,RX1-.02,.500,.520,2.709,2.884,.002,.25,seed=41,dirt=.3)
    ST=[(X0+3.05,.020,.9),(X0+3.09,.008,.8),(X0+6.1,.014,.7),(X0+9.15,.026,.85),(X0+9.12,.008,.9),(-5.02,.035,.7),(-1.60,.030,.75),(-1.52,.010,.9),(2.24,.022,.6),(6.65,.018,.6)]; x=np.unique(np.r_[np.arange(RX0+.02,RX1-.01,.12),[c+w*k for c,w,_ in ST for k in (-2.2,-1.1,-.4,.4,1.1,2.2)]]); prof=np.array([(.5215,2.884),(.5215,2.751),(.5235,2.748),(.593,2.748),(.597,2.751),(.601,2.768),(.609,2.789),(.621,2.806),(.634,2.819),(.6415,2.834),(.6435,2.862),(.6425,2.866),(.637,2.866),(.6355,2.860)]); gz=gutz(x)
    V=np.concatenate([np.c_[np.full(len(prof),a),prof[:,0]+.0006*np.sin(a*3.1)*(prof[:,0]>.55),prof[:,1]+b] for a,b in zip(x,gz)]); m=len(prof); F=grid_faces(m,len(x),flip=False); dirt=np.tile(np.interp(prof[:,1],[2.748,2.76,2.80,2.866],[.42,.16,.04,.10]),len(x))+np.clip(sum(k*np.exp(-((x-c)/w)**2) for c,w,k in ST),0,1).repeat(m)*np.tile(np.interp(prof[:,1],[2.75,2.80,2.866],[.75,.55,.9]),len(x)); add('alu',V,F,dirt=np.clip(dirt,0,1))
    for a in (0,-1): add('alu',np.c_[np.full(m-3,x[a]),prof[:-3,0],prof[:-3,1]+gz[a]],[tuple(range(m-3)) if a==0 else tuple(range(m-3))[::-1]],dirt=.3)
    for xs in (X0+3.05,X0+6.1,X0+9.15): sweep('alu',[(xs-.012,0,gutz(xs)),(xs+.012,0,gutz(xs))],[np.array([0,1,0])]*2,[np.array([0,0,1])]*2,prof[1:-1]+np.array([[0.0009,-.0009]]),dirt=.55)
    x2=np.linspace(RX0+.03,RX1-.03,120); add('litter',np.r_[np.c_[x2,np.full(120,.523),2.815+sines(x2,8,.014,.7)+gutz(x2)],np.c_[x2,np.full(120,.602),2.800+sines(x2,9,.009,.6)+gutz(x2)]],grid_faces(120,2))
    for xd in DSP:
        z=2.752+float(gutz(xd)); P=spline([(xd,.560,z),(xd,.560,z-.05),(xd,.50,z-.125),(xd,.16,z-.265),(xd,.052,z-.33),(xd,.046,z-.42)],7); P=np.vstack([P,np.c_[np.full(24,xd),np.full(24,.046),np.linspace(z-.44,.03,24)],spline([(xd,.046,.01),(xd,.055,-.03),(xd,.11,-.075),(xd,.19,-.10)],6)])
        T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); U=np.tile([1.,0,0],(len(P),1)); Wd=np.cross(T,U); w,d=.0385,.0255; pr=[]; 
        for (a,b),(c,dd) in zip([(-w,-d),(w,-d),(w,d),(-w,d)],[(w,-d),(w,d),(-w,d),(-w,-d)]):
            for t in np.linspace(.07,.93,13): k=.0022*max(0,math.sin(t*2*np.pi*(3 if a==-c else 2)))**.7*-1; nx,ny=(0,1 if b>0 else -1) if b==dd else (1 if a>0 else -1,0); pr.append((a+(c-a)*t+nx*k,b+(dd-b)*t+ny*k))
        sweep('alu',P,U,Wd,pr,closed=True,dirt=np.repeat(np.clip(.12+.7*np.exp(-(P[:,2]+.1)/.12),0,1),len(pr)))
        for zz in (2.0,.62): box('alu',xd-.056,xd+.056,.019,.0745,zz-.012,zz+.012,.002,w=.0006,dirt=.3)
def materials():
    M={}; 
    m=Mat('siding'); c=m.img(TEX+'/siding_col.jpg',ext='EXTEND'); rh=m.sep(m.img(TEX+'/siding_rh.jpg',data=True,ext='EXTEND')); g=m.img(TEX+'/paint_grain.jpg','UVgrain',data=True); c=m.mix(.5,c,m.mix(1.,(.5,.5,.5),g,'MULTIPLY'),'OVERLAY') if False else m.mix(m.math('MULTIPLY',m.math('SUBTRACT',.62,g,clamp=True),.45),c,m.mix(1.,c,(.62,.62,.61),'MULTIPLY'))
    M['siding']=m.done(c,m.math('MULTIPLY_ADD',m.math('SUBTRACT',g,.5),-.18,rh[0]),m.bump(rh[1],.004,1.,m.bump(g,.0011,.8)),spec=.35)
    m=Mat('patio'); c=m.img(TEX+'/patio_col.jpg',ext='EXTEND',interp='Cubic'); d=m.attr('dirt').outputs['Fac']; r=m.img(TEX+'/patio_rough.jpg',data=True,ext='EXTEND'); h=m.img(TEX+'/patio_micro.png',data=True,ext='EXTEND',interp='Cubic'); side=m.mix(1.,m.img(PH+'/gravel_concrete/gravel_concrete_Diffuse_2k.jpg','UVgrain',scale=.6),(.80,.94,1.06),'MULTIPLY')
    pos=m.N('ShaderNodeNewGeometry').outputs['Position']; n1=m.noise(38,4,pos); fine=m.noise(900,2,pos); c=m.mix(m.math('MULTIPLY',d,4.5,clamp=True),c,side); soil=m.math('MULTIPLY',m.math('MULTIPLY',d,d),m.math('MULTIPLY_ADD',n1,1.5,.25),clamp=True); c=m.mix(soil,c,(.085,.064,.042)); c=m.mix(1.,c,m.mix(fine,(.84,.84,.83),(1.16,1.16,1.15)),'MULTIPLY')
    M['patio']=m.done(c,r,m.bump(h,.008,1.,m.bump(fine,.00045,.7,m.bump(n1,.004,m.math('MULTIPLY',d,.8)) )) if False else m.bump(h,.008,1.,m.bump(fine,.00045,.7)),spec=.35)
    m=Mat('concrete'); s=1/1.7; c=m.img(PH+'/gravel_concrete/gravel_concrete_Diffuse_2k.jpg',scale=s); h=m.img(PH+'/concrete_floor_worn_02/concrete_floor_worn_02_Displacement_2k.png',scale=s,data=True); lo=m.sep(m.img(TEX+'/grime.jpg',scale=.33,data=True,off=(.4,.1))); g=m.sep(m.img(TEX+'/grime.jpg',scale=.9,data=True)); d=m.attr('dirt').outputs['Fac']
    c=m.mix(1.,c,(.90,1.06,1.22),'MULTIPLY'); c=m.mix(m.math('MULTIPLY',lo[0],.35),c,(.17,.165,.15)); f=m.math('MULTIPLY',d,m.math('MULTIPLY_ADD',g[0],1.1,.2),clamp=True); c=m.mix(f,c,(.120,.100,.072)); c=m.mix(m.math('MULTIPLY',g[2],.16),c,(.12,.115,.10)); fine=m.noise(700,2); c=m.mix(1.,c,m.mix(fine,(.75,.75,.74),(1.25,1.25,1.24)),'MULTIPLY'); M['conc']=m.done(c,.86,m.bump(h,.006,.7,m.bump(fine,.0006,.8)),spec=.3)
    m=Mat('shingle'); a=m.attr('tone').outputs['Color']; mod=m.img(TEX+'/roof_mod.jpg',data=True,ext='EXTEND'); c=m.mix(1.,m.mix(1.,a,mod,'MULTIPLY'),(1.75,1.72,1.68),'MULTIPLY'); gr=m.noise(420,2); c=m.mix(1.,c,m.mix(gr,(.45,.45,.45),(1.6,1.58,1.55)),'MULTIPLY'); M['shingle']=m.done(c,.93,m.bump(gr,.0016,.7),spec=.25)
    M['trim']=painted('trim',(.69,.660,.590),.52,.32,.16,.22,(.21,.185,.145),grain=.5); M['soffit']=painted('soffit',(.62,.60,.55),.6,.38,.18,.05,(.20,.175,.14),grain=.4)
    M['alu']=painted('alu',(.72,.72,.69),.36,.26,.14,.20,(.115,.108,.090),scale=.7); M['vent']=painted('vent',(.075,.062,.052),.55,.5,.5,.4,(.16,.145,.12),rust=.25); M['galv']=painted('galv',(.42,.43,.43),.42,.6,.4,.5,(.20,.18,.15),rust=.32,metal=.75)
    M['pvc']=painted('pvc',(.52,.51,.47),.5,.5,.4,.5); M['rubber']=painted('rubber',(.028,.028,.029),.6,.5,.4,.2,(.12,.11,.095)); M['cable']=painted('cable',(.020,.020,.021),.55,.5,.4,.1,(.12,.11,.10)); M['grey']=painted('grey',(.30,.315,.32),.45,.5,.4,.6,rust=.12,fade=.8)
    M['black']=painted('black',(.030,.029,.028),.48,.6,.6,.3,(.15,.13,.105),rust=.30,fade=.5); M['brass']=painted('brass',(.40,.28,.13),.42,.8,.6,.6,(.10,.085,.06),metal=.9); M['red']=painted('red',(.26,.045,.030),.5,.5,.5,.2,fade=.7,rust=.3); M['beige']=painted('beige',(.43,.405,.345),.5,.5,.35,.6,rust=.16,fade=.4); M['copper']=painted('copper',(.40,.20,.11),.45,.6,.5,.2,(.07,.08,.06),metal=.8)
    m=Mat('jar'); g=m.sep(m.img(TEX+'/grime.jpg',scale=2.,data=True)); M['jar']=m.done(m.mix(m.math('MULTIPLY',g[0],.5),(.66,.64,.58),(.32,.28,.21)),.22); m.b.inputs['Subsurface Weight'].default_value=.0
    m=Mat('dark'); M['dark']=m.done((.012,.011,.010),.95); m=Mat('litter'); M['litter']=m.done(m.mix(m.noise(60,4),(.035,.024,.014),(.12,.08,.045)),.95,m.bump(m.noise(140,3),.01,1.))
    m=Mat('meterglass'); g=m.N('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.03; t=m.N('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(.9,.92,.9,1); lw=m.N('ShaderNodeFresnel'); lw.inputs[0].default_value=1.7; x=m.N('ShaderNodeMixShader'); m.L(lw.outputs[0],x.inputs[0]); m.L(t.outputs[0],x.inputs[1]); m.L(g.outputs[0],x.inputs[2]); m.L(x.outputs[0],m.out.inputs[0]); M['meterglass']=m.m
    return M
def main():
    import things; siding(); trim(); concrete(); patio(); roof(); eave(); things.fixtures(roofP,gutz); print('geometry',round(time.time()-T0,1)); M=materials()
    sm=dict(patio=180,shingle=25,siding=28,conc=50,alu=32,cable=180)
    for g in list(G): finish(COL,g,g,M[g],sm.get(g,35))
    import scatter; scatter.build(COL,roofP,gutz)
    bpy.context.scene.unit_settings.system='METRIC'; bpy.context.preferences.filepaths.save_version=0
    def save(p):
        tmp=os.path.join(os.path.dirname(p),f'_tmp_{os.getpid()}_'+os.path.basename(p)); bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True); 
        for i in bpy.data.images:
            if i.filepath: i.filepath=bpy.path.relpath(os.path.abspath(bpy.path.abspath(i.filepath)))
        bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True); os.replace(tmp,p)
        for i in bpy.data.images: 
            if i.filepath: i.filepath=os.path.normpath(bpy.path.abspath(i.filepath,start=os.path.dirname(p)))
        print('SAVED',p,os.path.getsize(p)//1024,'KB')
    save(os.path.join(ROOT,'work/EXTERIOR/test.blend'))
    if '--publish' in sys.argv: save(os.path.join(ROOT,'publish/EXTERIOR.blend')); 
    print('total',round(time.time()-T0,1))
main()
