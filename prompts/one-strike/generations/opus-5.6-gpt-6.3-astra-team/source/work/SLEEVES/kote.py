from mats import *
ELB=TE; PITCH=.0079
def edge_loops(car,P,N,Tan,w):
    """small loops through the edge holes of a plate. P edge points, N surface normal, Tan along the edge"""
    q=np.random.default_rng(int(abs(P).sum()*1e4)); m=q.uniform(size=len(P))>.05; P=P+Tan*q.normal(0,.0007,(len(P),1)); P,N,Tan=P[m],N[m],nrm(Tan[m]+N[m]*q.normal(0,.12,(m.sum(),1))); out=nrm(np.cross(Tan,N)+Tan*q.normal(0,.16,(len(P),1))); car.add(P+N*.0000,out,N+Tan*(.35+q.normal(0,.3,(len(P),1))),(.92,.86,1.0),w)
def plate(mb,arm,t0,t1,a,hw,h,ridge,rng,nl,nw,mat,w,round_=(.5,.35),lip=0.,flat=0.,tilt=0.,cross=0.):
    """plate lying on the sleeve; a(s), hw(s) arc position and half width along s 0..1. returns edge samples"""
    s=np.linspace(0,1,nl); x=np.linspace(-1,1,nw); L=t1-t0
    # superellipse style rounded ends
    HW=hw(s); d0=s*L; d1=(1-s)*L; ra,rb=round_[0]*HW,round_[1]*HW
    k=np.where(d0<ra,np.sqrt(np.clip(1-((ra-d0)/ra)**2,0.0,1)),1.)*np.where(d1<rb,np.sqrt(np.clip(1-((rb-d1)/rb)**2,0.0,1)),1.); k=.28+.72*k
    S,X=np.meshgrid(s,x,indexing='ij'); ww=(HW*k)[:,None]*X; tt=t0+S*L+tilt*ww; aa=a(s)[:,None]+ww
    mb.rnd=rng['r'].uniform()
    ax=np.abs(ww)/HW[:,None]; e=np.minimum((HW*k)[:,None]*(1-np.abs(X)),np.minimum(d0,d1)[:,None])
    e=np.minimum(e,.0024+ax*.012+.0012*rng['n'](np.stack([S*L*3,X*.02,X*0+t0+a(np.zeros(1))[0]*9],-1)))
    prof=ridge*np.exp(-(ax/.16)**2)+ .0011*(1-ax**2)+lip*np.exp(-(d1[:,None]/.006)**2)+cross*np.exp(-((S-.62)*L/.0022)**2)
    P,N=arm.pos(tt,arm.th_of(tt,aa),h+prof,fold=False)
    P=P+N*(.00035*rng['n'](P))[...,None]
    uv=np.stack([ww,S*L],-1); mb.grid(P,uv,e,w,mat)
    # closed rim: thickness 1.5 mm rolled under
    i=[(p,0) for p in range(nl)]+[(nl-1,q) for q in range(1,nw)]+[(p,nw-1) for p in range(nl-2,-1,-1)]+[(0,q) for q in range(nw-2,0,-1)]
    I=np.array(i); B=P[I[:,0],I[:,1]]; BN=N[I[:,0],I[:,1]]; tang=nrm(np.roll(B,-1,0)-np.roll(B,1,0)); out=-np.cross(tang,BN)
    c=(P.reshape(-1,3).mean(0)); out*=np.sign((out*(B-c)).sum(1).mean())
    prof2=[(0,0),(.00035,-.0001),(.0006,-.0005),(.0006,-.0011),(.0002,-.0015),(-.003,-.0016)]
    R=np.stack([B+out*x_+BN*z_ for x_,z_ in prof2],1); mb.grid(R,np.stack([np.zeros((len(I),6)),np.zeros((len(I),6))],-1),np.zeros((len(I),6)),w,mat,closeu=True,flip=True)
    Lc=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(np.concatenate([B,B[:1]]),axis=0),axis=1))]); m=int(Lc[-1]/.0085); q=(np.arange(m)+.5)/m*Lc[-1]
    f=lambda V:np.stack([np.interp(q,Lc,np.concatenate([V[:,j],V[:1,j]])) for j in range(3)],1)
    return f(B-out*.0011),nrm(f(BN)),nrm(f(tang)),(t0,t1,a,hw)
def build_kote(suit,side,seed,M,body,OBJ,tag):
    arm=Arm(seed,body); r=np.random.default_rng(seed); rng=dict(r=r,n=Noise(seed+40,.03)); obs=[]
    car_r,car_c,car_s=Carrier(),Carrier(),Carrier(); FW={'forearm':1.};UW={'upperarm':1.}
    foot=[]                                                     # plate footprints for masking the mail
    # ---- forearm splints (7) -------------------------------------------------
    mb=MB(); n=7; t0,t1=TE+.040,TW-.016
    for k in range(n):
        x=(k-(n-1)/2); j=r.normal(size=6)
        a=lambda s,x=x,j=j:x*(.0312-.0098*s)+.0006*j[0]+.0010*j[1]*(s-.5)
        hw=lambda s,j=j:(.0116-.0040*s)*(1+.02*j[2])
        ed=plate(mb,arm,t0+.0045*abs(x)*.8+.0012*j[3],t1-.0014*abs(x)+.001*j[4],a,hw,.0036+.0003*j[5],.0021,rng,96,23,0,None,lip=.0012,tilt=.02*j[1],cross=.0009)
        edge_loops(car_c,*ed[:3],FW); foot.append(ed[3])
    o=mb.build(f'SLEEVES_{suit}_splints{tag}',[M['lacquer']],side); o['bone']='forearm'+tag; obs.append(o)
    # ---- upper arm splints, two staggered rows ----------------------------------
    mb=MB()
    for row,(ta,tb,xs) in enumerate([(.055,.128,(-2,-1,0,1,2)),(.142,.215,(-1.5,-.5,.5,1.5))]):
        for x in xs:
            j=r.normal(size=6); a=lambda s,x=x,j=j:x*.036+.0008*j[0]+0*s; hw=lambda s,j=j:.0112*(1+.03*j[2])+0*s
            ed=plate(mb,arm,ta+.0012*j[3],tb+.0012*j[4],a,hw,.0036+.0003*j[5],.0019,rng,44,21,0,None,round_=(.6,.6),tilt=.03*j[1]); edge_loops(car_c,*ed[:3],UW); foot.append(ed[3])
    o=mb.build(f'SLEEVES_{suit}_upperplates{tag}',[M['lacquer']],side); o['bone']='upperarm'+tag; obs.append(o)
    # ---- elbow cop: fluted dish + 4 petals -----------------------------------------
    mb=MB(); tc,thc=TE-.003,-.95; c0,cn=arm.pos(tc,thc,0,fold=False); ct=arm.pos(tc+.004,thc,0,fold=False)[0]-c0; ct=nrm(ct-cn*(ct@cn)); cb=np.cross(cn,ct)
    def cop(rad,ang,z):
        u=rad*np.cos(ang);v=rad*np.sin(ang); fl=c0+ct*u[...,None]+cb*v[...,None]
        ac=np.interp(tc,arm.t,arm.arc[:,int((thc+np.pi)/(2*np.pi)*NA)]); sg=np.sign((arm.pos(tc,thc+.05,0,fold=False)[0]-c0)@cb); q,_=arm.pos(tc+u,arm.th_of(tc+u,ac+sg*v),0,fold=False)
        p=fl*.45+q*.55; return p+cn*z[...,None]
    NR,NAa=34,128; rr=np.linspace(0,1,NR); an=np.arange(NAa)/NAa*2*np.pi; Rr,An=np.meshgrid(rr,an,indexing='ij'); np_=16; Rmax=.0315
    pet=np.abs(np.sin(An*np_/2)); outl=1+.035*pet; z=.0125*(1-Rr**2.3)+.0018*(pet**.6-.4)*ss(.30,.45,Rr)*(1-ss(.93,1,Rr)*.6)+.0016*np.exp(-((Rr-.27)/.035)**2)+.0009*np.exp(-((Rr-.99)/.02)**2)
    Pc=cop(Rr*Rmax*outl,An,z+.0042); uv=np.stack([Rr*Rmax*np.cos(An),Rr*Rmax*np.sin(An)],-1); i=mb.grid(Pc,uv,(1-Rr)*Rmax*.8+.0022*(1-pet)*0,None,0,closev=True)
    lo=cop(np.stack([Rmax*outl[-1]*q for q in (1,1.012,1.012,.9)]),np.stack([an]*4),np.array([[.0042],[.0036],[.0028],[.0026]])*np.ones((4,NAa))); mb.grid(lo,None,np.zeros((4,NAa)),None,0,closev=True)
    bz=np.linspace(0,1,14); bR,bA=np.meshgrid(bz,np.arange(40)/40*2*np.pi,indexing='ij'); mb.grid(cop(bR*.0046,bA,.0166+.0030*np.sqrt(np.clip(1-bR**2,0,1))),None,(1-bR)*.004+.001,None,1,closev=True)
    m=22; an2=np.arange(m)/m*2*np.pi; pe=cop(np.full(m,Rmax*.965),an2,np.full(m,.0052)); car_c.add(pe,nrm(pe-c0-cn*((pe-c0)@cn)[:,None]),np.broadcast_to(cn,(m,3)),(1.,1.1,1.),FW)
    for k in range(4):
        ca=k*np.pi/2+np.pi/4+.02*r.normal(); A,Rq=np.meshgrid(np.linspace(-.62,.62,60),np.linspace(0,1,20),indexing='ij'); sh=np.sqrt(np.clip(1-(A/.66)**2,0,1)); fl=np.abs(np.sin((A/.62)*np.pi*4)); rad=.0385+Rq*(.0135*sh+.0015)
        zz=.0040+.0032*np.sin(np.pi*np.clip(Rq,0,1))*sh+.0010*(fl**.6)*np.sin(np.pi*Rq)
        Pp=cop(rad,A+ca,zz); ed=np.minimum(np.minimum(Rq,1-Rq)*.014,(.62-np.abs(A))*.045); mb.grid(Pp,np.stack([A*.045,rad],-1),ed,None,0,flip=True)
        rim=np.concatenate([Pp[:,0],Pp[-1,1:],Pp[-2::-1,-1],Pp[0,-2:0:-1]]); cc=Pp.mean((0,1)); oo=nrm(rim-cc-cn*((rim-cc)@cn)[:,None]); mb.grid(np.stack([rim,rim+oo*.0005-cn*.0004,rim+oo*.0004-cn*.0014,rim-oo*.002-cn*.0015],1),None,np.zeros((len(rim),4)),None,0,closeu=True,flip=False)
        q=np.linspace(0,len(rim)-1,13).astype(int)[:-1]; car_c.add(rim[q]-oo[q]*.0010+cn*.0003,oo[q],np.broadcast_to(cn,(len(q),3)),(1.,1.1,1.),FW)
    o=mb.build(f'SLEEVES_{suit}_elbow{tag}',[M['lacquer'],M['gold']],side); o['bone']='forearm'+tag; obs.append(o)
    # ---- quilted cloth ------------------------------------------------------------------
    gap=lambda t:.013+.006*ss(TE+.02,TW,t)*0                 # half width of the open seam on the inside
    nt,na=290,152; tb,te_=-.004,TW-.005; S,X=np.meshgrid(np.linspace(0,1,nt),np.linspace(-1,1,na),indexing='ij')
    H=lambda t:arm.halfarc(t)-gap(t)
    ang=X*np.pi; tstart=tb+(.130)*((1-np.cos(ang))/2)**1.3+.010*np.sin(ang)**2; tt=tstart+(te_-tstart)*S; aa=X*H(tt)
    ch=.0215; chan=np.abs(np.sin(aa/ch*np.pi)); quilt=.0016*(chan**.45-1); pk=.00035*Noise(seed+9,.011)(np.stack([tt,aa*1.,aa*0],-1))
    Pp,_=arm.pos(tt,arm.th_of(tt,aa),quilt+pk); W=weights(tt); mb=MB(); mb.grid(Pp,np.stack([aa,tt],-1),None,{k:v for k,v in W.items()},0,flip=True)
    # lining side, just inside, so the wrist and seam look thick
    Pi,_=arm.pos(tt[::3,::3],arm.th_of(tt[::3,::3],aa[::3,::3]),-.0028); mb.grid(Pi,np.stack([aa,tt],-1)[::3,::3],None,{k:v[::3,::3] for k,v in W.items()},0)
    # leather bindings: wrist hem, seam edges, top edge
    def bind(t,a,rad=.0026,h=-.0006):
        p,nn=arm.pos(t,arm.th_of(t,a),h); mb.tube(p,rad*(1+.08*Noise(seed+77,.02)(p)),10,weights(t),1,nor=nn,flat=(1.25,.9))
    tw=np.full(120,te_); bind(tw,np.linspace(-1,1,120)*H(tw)); 
    for sg in (-1,1): t=np.linspace(tstart[0,0],te_,260); bind(t,sg*H(t),.0022)
    bind(tstart[0,::2],X[0,::2]*H(tstart[0,::2]),.0028)
    o=mb.build(f'SLEEVES_{suit}_cloth{tag}',[M['kcloth'],M['leather']],side); am=o.modifiers.new('Armature','ARMATURE'); am.use_deform_preserve_volume=True; obs.append(o)
    # ---- seam lining strip under the lacing + lacing -------------------------------------
    mb=MB(); t=np.linspace(.13,TW-.004,260); T_,Y=np.meshgrid(t,np.linspace(-1.5,1.5,16),indexing='ij'); hh=arm.halfarc(T_); P_,_=arm.pos(T_,arm.th_of(T_,np.where(Y<0,-1,1)*(hh-np.abs(Y)*gap(T_))),-.0032); mb.grid(P_,np.stack([Y*.013,T_],-1),None,weights(T_),0)
    # zigzag cord through the seam
    tz=np.arange(.17,TW-.02,.0155); pts=[];tts=[]
    for i,tq in enumerate(tz[:-1]):
        sg=1 if i%2 else -1
        for f in np.linspace(0,1,12,endpoint=False):
            x=sg*(1-2*f); tq2=tq+f*.0155; hf=arm.halfarc(tq2); off=x*(gap(tq2)+.006); thq=arm.th_of(np.array([tq2]),np.array([(hf-abs(off))*(1 if off>0 else -1)]))[0]
            p,_=arm.pos(np.array([tq2]),np.array([thq]),.0022*(1-abs(x)**6*1.6)+.0006*r.normal()*.3); pts.append(p[0]); tts.append(tq2)
    km=K.MB(); np.random.seed(seed); pts=np.array(pts); K.cord(km,M['cord'],gauss1(pts,1.0,0),.0015,3,k=9,step=.0011,sm=1)
    for sg in (-1,1):                                     # eyelets
        for i,tq in enumerate(tz):
            if (i%2==0)==(sg==-1):
                hf=arm.halfarc(tq); p,nn=arm.pos(np.array([tq]),arm.th_of(np.array([tq]),np.array([sg*(hf-gap(tq)-.006)])),.0004); tx=nrm(np.cross(nn[0],[0,0,1.])); ty=np.cross(nn[0],tx); q=np.arange(21)/20*2*np.pi
                K.tube(km,M['iron'],p[0]+.0026*(np.cos(q)[:,None]*tx+np.sin(q)[:,None]*ty),.0006,6,step=.0008)
    # tie cords round the forearm: below the elbow and above the wrist
    for tc_,turns in ((TW-.030,2),(TE+.052,2)):
        m=turns*110; q=np.linspace(0,turns*2*np.pi,m); t_=tc_+.0056*(q/(2*np.pi)-.5)+.0016*np.sin(q*1.+r.uniform(0,6))+.0009*np.sin(q*3+1); th_=(q+np.pi*.62)%(2*np.pi)-np.pi
        p,_=arm.pos(t_,th_,.0084); K.cord(km,M['cord'],gauss1(p,3,0),.0025,3,k=11,step=.0018)
        ka=np.pi*.62-np.pi; kp,kn=arm.pos(tc_,ka,.0110); kt=nrm(arm.pos(tc_+.004,ka,.0110)[0]-kp); kb=np.cross(kn,kt); q=np.linspace(0,2*np.pi,61)   # overhand knot
        kn_=np.stack([np.sin(q)+2*np.sin(2*q),np.cos(q)-2*np.cos(2*q),-np.sin(3*q)],1)*np.array([.0021,.0024,.0020]); K.cord(km,M['cord'],kp+kn_[:,:1]*kt+kn_[:,1:2]*kb+kn_[:,2:]*kn,.0024,3,k=11,step=.0018)
        for sg,ln in ((1,.050),(-1,.066)):               # soaked loose ends hanging along the sleeve
            q=np.linspace(0,1,26); up=tc_<TE+.1; t_=tc_-sg*.004+(ln*.8*q if up else .010*q); aend=np.interp(tc_,arm.t,arm.arc[:,int((ka+np.pi)/(2*np.pi)*NA)])+sg*(.004+ln*(.55 if up else 1)*q*(1-.25*q)); p,_=arm.pos(t_,arm.th_of(t_,aend),.0100-.0045*ss(0,.4,q)+.001*np.sin(q*7+sg)); K.cord(km,M['cord'],p,.0024,3,k=11,step=.0018); K.fray(km,M['cord'],p[-1],p[-1]-p[-3],n=26,L=.014,spread=.3)
    obs.append(kit_obj(km,f'SLEEVES_{suit}_lacing{tag}',side,arm)); o=mb.build(f'SLEEVES_{suit}_seam{tag}',[M['lining2']],side); am=o.modifiers.new('Armature','ARMATURE'); am.use_deform_preserve_volume=True; obs.append(o)
    # ---- stitches of the quilting -----------------------------------------------------------
    Kq=np.arange(-9,10)*ch; ts=np.arange(-.02,TW-.012,.0056); Tq,Aq=np.meshgrid(ts,Kq,indexing='ij'); Tq=(Tq+r.normal(0,.0004,Tq.shape)).ravel(); Aq=(Aq+r.normal(0,.0003,Aq.shape)).ravel()
    m=np.abs(Aq)<H(Tq)-.004; m&=Tq>np.interp(Aq/np.maximum(H(Tq),.01),X[0],tstart[0])+.006; Tq,Aq=Tq[m],Aq[m]; p,nn=arm.pos(Tq,arm.th_of(Tq,Aq),-.0014); p2,_=arm.pos(Tq+.002,arm.th_of(Tq+.002,Aq),-.0014); car_s.add(p,p2-p,np.cross(nn,p2-p),np.stack([r.uniform(.85,1.15,len(p)),np.ones(len(p)),np.ones(len(p))],1),weights(Tq))
    # ---- mail ----------------------------------------------------------------------------------
    rows=np.arange(.0,TW-.012,PITCH); half=int(.2/PITCH); Kq=np.arange(-half,half+1); Ti,Ki=np.meshgrid(rows,Kq,indexing='ij'); Ai=Ki*PITCH
    jt=r.normal(0,.00055,Ti.shape); ja=r.normal(0,.00055,Ti.shape); sag=.0012*np.sin(Ki*1.0/3+2*Noise(seed+5,.05,1)(rows[:,None,None]*np.ones((1,len(Kq),1))))
    Tj=Ti+jt+sag; Aj=Ai+ja; ok=np.abs(Aj)<H(Tj)-.0065; ok&=Tj>np.interp(np.clip(Aj/np.maximum(H(Tj),.01),-1,1),X[0],tstart[0])+.008
    for (a0,a1,a,hw) in foot:
        s=(Tj-a0)/(a1-a0); s_=np.clip(s,0,1); mg=.0012; ok&=~((Tj>a0+mg)&(Tj<a1-mg)&(np.abs(Aj-a(s_))<hw(s_)-mg))
    ri=np.arange(len(rows))[:,None]*np.ones_like(Ki)
    pr,nr=arm.pos(Tj,arm.th_of(Tj,Aj),.0012); dcop=np.linalg.norm(pr-c0,axis=-1); ok&=dcop>-1
    thj=arm.th_of(Tj,Aj); win=(np.abs(Tj-TE)<.052)&(thj>.75)&(thj<2.35); ok&=~(win&(ri%3!=0)&(Ki%3!=0))
    ok&=r.uniform(size=ok.shape)>.006                    # a few lost rings
    rn=r.normal(size=pr.shape); t1_=nrm(np.cross(nr,rn)); n_=nrm(nr+.20*r.normal(size=nr.shape)); w=weights(Tj)
    I=ok; sc=r.uniform(.94,1.06,(I.sum(),1))*np.ones((1,3)); car_r.add(pr[I],np.cross(n_[I],t1_[I]),t1_[I],sc,{k:v[I] for k,v in w.items()})
    for ax in (0,1):
        a_=(slice(None,-1),slice(None)) if ax==0 else (slice(None),slice(None,-1)); b_=(slice(1,None),slice(None)) if ax==0 else (slice(None),slice(1,None))
        I=ok[a_]&ok[b_]&(r.uniform(size=ok[a_].shape)>.01); pa,pb=pr[a_][I],pr[b_][I]; na_=nr[a_][I]; d=pb-pa; ln=np.linalg.norm(d,axis=1); u=d/ln[:,None]; s_=np.cross(na_,u); an=r.normal(.62,.16,len(u))*np.where(r.uniform(size=len(u))<.5,1,-1); y=na_*np.cos(an)[:,None]+s_*np.sin(an)[:,None]
        gapc=np.clip((ln-2*.0028)+.0021,.0030,.0075); car_c.add((pa+pb)/2+na_*.0004,u,y,np.stack([gapc/.0044,np.ones(len(u)),np.ones(len(u))],1),{k:(v[a_][I]+v[b_][I])/2 for k,v in w.items()})
    for nm,c,i in (('mail',car_r,OBJ['ring']),('links',car_c,OBJ['link']),('stitch',car_s,OBJ['stitch'])): obs.append(c.build(f'SLEEVES_{suit}_{nm}{tag}',i,side))
    return obs,arm
