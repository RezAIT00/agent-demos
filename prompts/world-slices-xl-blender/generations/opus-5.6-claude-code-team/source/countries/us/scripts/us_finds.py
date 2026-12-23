"""what the saw found in the canyon rock: caves, mines, stone logs, bones, tracks, geodes, shells. In us_CUT, with dark backs in MAIN"""
# ---------------- finds: materials
import a4finds as FD
g=A.mat('usd_matrix');p=g.obj();q=g.noise(p,.7,7,.7);c=g.ramp((p.z*.35+q*.8).frac(),[(0,(.42,.26,.16)),(.4,(.52,.34,.21)),(.7,(.38,.20,.12)),(1,(.42,.26,.16))]);M_mx=g.out(g.bsdf(c*g.map(q,.3,.7,.65,1.2),.95,g.bump(g.noise(p,5.,6,.7),.06,.9)))
g=A.mat('usd_bone');p=g.obj();q=g.noise(p,3.,7,.7);c=g.mix(g.mix((.40,.30,.21),(.60,.49,.36),g.attr('rnd')),(.17,.11,.075),q.ss(.52,.66));M_bn=g.out(g.bsdf(c,.8,g.bump(q,.03,.8)))
g=A.mat('usd_core');u=g.uv();q=g.noise(g.obj(),1.6,6,.65);k=(u.x+(q-.5)*.35+g.attr('rnd')*.7).frac();c=g.ramp(k,[(0,(.62,.50,.36)),(.2,(.55,.11,.05)),(.38,(.72,.36,.10)),(.52,(.30,.05,.06)),(.66,(.66,.58,.50)),(.80,(.20,.09,.14)),(1,(.62,.50,.36))]);ring=((u.x*34.+q*4.).sin()*.5+.5);M_cr=g.out(g.bsdf(c*g.map(ring,0,1,.72,1.08),.22,g.bump(q,.01,.5),Specular_IOR_Level=.6))
g=A.mat('usd_cave');p=g.obj();q=g.noise(p,.5,7,.65);w_=g.noise(g.xyz(p.x*2,p.y*2,p.z*.3),1.,5);M_cv=g.out(g.bsdf(g.mix((.20,.125,.080),(.42,.29,.19),q.ss(.35,.65))*g.map(w_,.3,.7,.7,1.15),g.map(q,.3,.7,.35,.8),g.bump(q,.2,.8)))
g=A.mat('usd_drip');q=g.noise(g.obj(),1.2,6,.6);M_dr=g.out(g.bsdf(g.mix((.62,.47,.32),(.78,.66,.50),q),.28,g.bump(q,.05,.6),Subsurface_Weight=.25,Subsurface_Radius=(1.,.5,.25),Subsurface_Scale=.12))
g=A.mat('usd_amethyst');r_q=g.attr('rnd');u_=g.uv();c_=g.mix(g.mix((.62,.55,.72),(.34,.16,.55),r_q),(.13,.03,.30),r_q.ss(.55,.95));M_am=g.out(g.mixs(g.mixs(g.bsdf(c_,.10,Specular_IOR_Level=.8),g.shader('BsdfTranslucent',Color=c_*(1.5,1.2,1.7)),.45),g.shader('BsdfTransparent',Color=(.80,.66,.95,1)),.22))
g=A.mat('usd_agate');u_=g.uv();q=g.noise(g.obj(),2.6,5,.6);k_=(u_.y*5.+q*1.1).frac();M_ag=g.out(g.bsdf(g.ramp(k_,[(0,(.60,.56,.52)),(.22,(.24,.27,.34)),(.40,(.70,.66,.62)),(.58,(.36,.24,.20)),(.78,(.66,.60,.56)),(1,(.60,.56,.52))]),.25,g.bump(q,.02,.5)))
g=A.mat('usd_bonelight');p=g.obj();q=g.noise(p,2.,7,.7);M_bl=g.out(g.bsdf(g.mix(g.mix((.66,.56,.41),(.86,.77,.60),g.attr('rnd')),(.30,.20,.12),q.ss(.58,.72)),.7,g.bump(q,.03,.8)))
g=A.mat('usd_darkmatrix');p=g.obj();q=g.noise(p,.8,7,.7);M_dm=g.out(g.bsdf(g.mix((.115,.050,.034),(.21,.10,.066),q.ss(.35,.65)),.95,g.bump(g.noise(p,4.,6,.7),.07,.9)))
g=A.mat('usd_cavewater');q=g.noise(g.obj(),1.5,3);M_cw=g.out(g.adds(g.bsdf((.010,.075,.080),.03,g.bump(q,.02,.4),Specular_IOR_Level=.8),g.shader('Emission',Color=(.03,.26,.27),Strength=.05+NIT.val(g,'us')*.55)))
MD=[M_mx,M_bn,M_cr,M_cv,M_dr,M_am,M_cw,MU[TRM],MU[IR],NIT.emit('usd_lamp','us',(1.,.58,.24),40.,day=14.),MU[RU],MU[AD],A.flat('usd_black',(.006,.005,.005),1.),A.flat('usd_gold',(.85,.55,.12),.25,Metallic=1.),M_ag,M_bl,M_dm,MU[PK],MU[CV],M_face]
MX,BN,CRR,CVV,DRP,AMY,CWT,TB,IRR,LMP,RSS,CLY,DRK_,GDD,AGT,BLT,DMX,PLK,CNV,FCE=range(20);cC_=bpy.data.collections['us_CUT'];rd=np.random.default_rng(12);LAMPS=[]
def crew(M,L,n):
    for q in range(n):
        x,y,z=L[q%len(L)];p=(M@np.array([x+rd.normal(0,.6),y+rd.normal(0,.2),z,1.]))[:3];a=rd.uniform(-1.1,1.1);v=M[:2,0]*math.sin(a)+M[:2,1]*math.cos(a);w_,ac=[('plaid',('stoop','stand','photo')),('polo',('sit','stand','photo')),('hiker',('stand','photo')),('shirt',('stand','talk'))][q%4];pp.place('us_'+w_,ac[int(rd.integers(0,len(ac)))],tuple(float(e) for e in p),(float(v[0]),float(v[1])),lod=1,coll=cC_)
# ---------------- finds: place them
for side,L in PL.FINDS.items():
    for i,(k,r,dp,w,h) in enumerate(L):
        z=topz(side,r)-dp;M=FD.frame(side,r,z);B=A.Build();sd=int(r)%89
        if k=='tracks':
            FD.plate(B,M,17,8.5,FCE,.40,.05,sd)
            for a,(x0,z0,ang,st,sz) in enumerate(((-7,-2.6,1.2,1.75,.85),(-6.,2.6,1.9,1.55,.62),(5.5,-3.,-.5,1.1,.42))):
                for j in range(8 if a<2 else 6): x=x0+math.sin(ang)*st*j+(.32 if j%2 else -.32)*math.cos(ang);zz=z0+math.cos(ang)*st*j-(.32 if j%2 else -.32)*math.sin(ang);FD.track3(B,M,x,zz,sz,ang,MX,.24) if abs(x)<7.2 and abs(zz)<3.4 else None
        elif k=='logs':
            FD.plate(B,M,19,9,FCE,.55,.14,sd)
            for x,zz,R in((-6.8,-1.9,1.25),(-3.2,-2.4,.8),(-1.2,-1.2,1.5),(2.6,-2.3,.95),(5.6,-1.5,1.3),(4.0,1.0,.55)): FD.log_end(B,M,x,zz,R,TB if 0 else MX,CRR,2.2,.10,int(x*7)+50)
            FD.log_lying(B,M,-3.5,1.7,.62,9.,MX,CRR,.62,3,.07)
            for j in range(3): x=7.2+j*.9;B.tube([(x,.35,-2.6),(x+.1,.4,.4),(x+.05,.45,2.3+.4*j)],[.42,.30,.24],9,CRR,M=M,rnd=.2*j)
        elif k in('bones','saur','titan'):
            M0=M;ti=k=='titan';BN_,MX_=(BLT,DMX) if ti else (BN,MX)
            if ti: FD.room(B,M,2*w,2*h,8.5,DMX,sd,.20,4.,.06,80,8);M=M@A.rotz(0,(1.8,3.6,h*.02));M[:3,:3]*=1.55;k='saur'
            FD.plate(B,M,20 if k=='saur' else 13,8.5,MX_,.42,.12,sd)
            if k=='saur':
                FD.ribs(B,M,13,3.1,19,BN_,rd,1.,1.0,.36,.19 if ti else .15);x=np.linspace(-9.,-5.6,8);[B.box((a,.36,2.9-.10*(j-7)**2*.35+rd.normal(0,.06)),(.42,.42,.42),BN_,bev=.08,M=M,rnd=rd.random()) for j,a in enumerate(x)];FD.skull(B,M,-9.2,1.6,.75,BN_,.38,-1)
                for a,b,c_,d,e in((4.6,.6,5.2,-2.7,.24),(-3.4,.5,-4.4,-2.5,.22),(6.4,-1.6,8.6,-2.9,.16),(-1.8,-3.1,1.4,-2.8,.2)): FD.bone(B,M,(a,.36,b),(c_,.40,d),e,BN_,.5)
                if ti:      # the dig: scaffolds, ladders, floodlights, crates, people
                    fl=-h*.80*1.06;FD.scaffold(B,M0,-w*.84,-w*.44,1.3,fl,3,PLK,IRR,rd);FD.scaffold(B,M0,w*.42,w*.80,1.3,fl,2,PLK,IRR,rd);FD.ladder(B,M0,-w*.10,1.1,fl,fl+5.6,PLK,1.8);FD.ladder(B,M0,w*.18,1.2,fl,fl+4.2,PLK,1.6);[FD.flood(B,M0,x,1.15,fl,IRR,LMP) for x in(-w*.34,-w*.02,w*.30)];[B.box((rd.uniform(-w*.4,w*.4),rd.uniform(1.,2.),fl+.25),(.8,.5,.45),PLK,rz=rd.uniform(0,3),M=M0,rnd=rd.random()) for q in range(11)]
                    B.add([(w*.30,1.0,fl+2.6),(w*.40,1.0,fl+2.5),(w*.40,3.4,fl+2.9),(w*.30,3.4,fl+3.)],quads=[(0,1,2,3)],mat=CNV,M=M0);[B.tube([(x,y_,fl),(x,y_,fl+2.7)],.04,4,IRR,M=M0) for x in(w*.30,w*.40) for y_ in(1.,3.4)];crew(M0,[(-w*.64,1.9,fl+2.12),(-w*.64,1.9,fl+4.17),(-w*.64,1.9,fl+6.22),(w*.6,1.9,fl+2.12),(-w*.2,1.8,fl),(w*.12,1.7,fl),(w*.33,1.6,fl)],14);LAMPS+=[(M0,(x*w,1.5,-h*.12),150,(1.,.88,.70)) for x in(-.6,-.22,.2,.6)]
                M=M0
            else:
                FD.skull(B,M,-3.4,.6,1.7,BN,.4,-1);[B.tube([(-3.4-.5-.28*j,.24,.45),(-3.4-.5-.28*j,.22,.45-.36)],[.07,.01],6,BN,M=M,rnd=.8) for j in range(6)]
                for j in range(11): a=rd.uniform(-1.5,5.8);b=rd.uniform(-2.8,2.6);t=rd.uniform(0,3.1);l=rd.uniform(.7,2.4);FD.bone(B,M,(a,.38,b),(a+l*math.cos(t),.42,b+l*math.sin(t)),.10+.05*l,BN,rd.random())
        elif k=='shells':
            FD.plate(B,M,14,7,FCE,.42,.06,sd)
            for j in range(38): FD.spiral(B,M,rd.uniform(-5.6,5.6),rd.uniform(-2.7,2.7),.18+rd.gamma(2.,.22),[BN,GDD,DRP][int(rd.choice(3,p=[.6,.12,.28]))],.30,2.4,rd.uniform(0,6),rd.random())
            for j in range(16): x,zz=rd.uniform(-5.6,5.6),rd.uniform(-2.7,2.7);a=rd.uniform(0,6);t=np.linspace(0,1,9);B.tube(np.c_[x+1.5*t*math.cos(a),0*t+.32,zz+1.5*t*math.sin(a)],.05,6,BN,M=M,rnd=rd.random())
        elif k=='fish':
            FD.plate(B,M,14,6.5,FCE,.36,.04,sd)
            for j in range(17): FD.fish(B,M,rd.uniform(-5.4,5.4),rd.uniform(-2.5,2.5),.6+rd.gamma(2.,.4),BN,.22,rd.choice([-1,1]),rd.random())
        elif k=='dyke':
            t=np.linspace(-1,1,40)
            for j,(o,wd_) in enumerate(((0,1.1),(2.4,.35),(-2.1,.22))): x=o+t*2.4+.5*wd.fbm(t*3+j,0*t,3,sd);B.grid(np.stack([np.c_[x-wd_/2,0*t+.9,t*13],np.c_[x-wd_/2,0*t+.16+.1*wd.fbm(t*9,0*t+j,3,4),t*13],np.c_[x+wd_/2,0*t+.16+.1*wd.fbm(t*9,0*t+j+5,3,4),t*13],np.c_[x+wd_/2,0*t+.9,t*13]]),[DRP,GDD,DRP][j],smooth=False,M=M)
            for j in range(40): q=rd.uniform(-1,1);B.box((q*2.4+rd.normal(0,.5),.18,q*13),(.22,.2,.16),GDD,rz=rd.uniform(0,3),M=M)
        elif k=='mine':
            FD.room(B,M,2*w,2*h,15,CVV,sd,.22,3.2,.08);fl=-h*.78*1.06;FD.timbers(B,M,2*w-1.1,2*h*.80,13,TB,LMP,fl+h*.80);FD.rails(B,M,0,fl,13.5,TB,IRR,.75)
            B.box((0,4.2,fl+.95),(1.15,1.7,.85),RSS,M=M);[B.cyl((s*.42,4.2+e,fl+.32),(s*.55,4.2+e,fl+.32),.24,None,10,IRR,M=M) for s in(-1,1) for e in(-.5,.5)];[D4.rock(B,*(M@np.array([rd.uniform(-.4,.4),4.2+rd.uniform(-.6,.6),fl+1.45,1.]))[:3],rd.uniform(.12,.3),rd,GDD if j%3==0 else MX) for j in range(12)]
            for j in range(5): t=np.linspace(0,1,8);x=(-1)**j*w*.93;B.tube(np.c_[0*t+x,.6+2.4*j+2.2*t,(t-.5)*1.2+.3*np.sin(t*9)],.05,5,GDD,M=M)
            for j,x in enumerate((-1.35,1.4)): B.tube([(x,2.5+3*j,fl),(x,2.5+3*j,fl+.85)],[.16,.17],7,IRR if j else RSS,M=M);B.tube([(x,2.5+3*j,fl+.85),(x,2.6+3*j,fl+1.45)],[.20,.17],8,RSS if j else CLY,M=M);D4.lathe(B,[(0,1.5),(.12,1.55),(.13,1.68),(.2,1.72),(.0,1.84)],LMP if 0 else CLY,9,M=M,c=(x,2.6+3*j))
            LAMPS.append((M,(0,3.,h*.3),60 if 1 else 0,(1.,.60,.28)))
        elif k in('works','works2'):      # an old gold mine sawn open: drifts on three levels, one shaft
            sx=1 if side=='out' else -1;H_=[(sx*(a-r),z_d-(topz(side,a)-topz(side,r)),w_,h_,a) for q_,a,b_,w_,h_ in L if q_=='hole' for z_d in(dp-b_+(topz(side,a)-topz(side,r)),)]
            for gx,gz_,w_,h_,a in H_:
                Mg=M@A.rotz(0,(gx,0,gz_));sh=h_>10
                if sh:
                    FD.room(B,Mg,2*w_,2*h_,5,CVV,sd,0.,3.5,.06,60,8)
                    for j in range(int(2*h_/2.2)): zz=-h_+1.+j*2.2;[B.box((s*w_*.86,1.6,zz),(.22,2.4,.22),TB,M=Mg,rnd=rd.random()) for s in(-1,1)];B.box((0,2.8,zz),(w_*1.7,.2,.22),TB,M=Mg,rnd=rd.random())
                    for x_ in(-1.25,-.75): B.tube([(x_,1.1,-h_*.97),(x_,1.1,h_*.97)],.05,4,TB,M=Mg)
                    for j in range(int(h_*1.9/.45)): B.tube([(-1.25,1.1,-h_*.95+j*.45),(-.75,1.1,-h_*.95+j*.45)],.03,3,TB,M=Mg)
                    B.tube([(.55,1.7,h_),(.55,1.7,3.4)],.035,4,IRR,M=Mg);B.box((.55,1.7,2.2),(1.3,1.3,2.3),RSS,M=Mg);B.box((.55,1.02,2.3),(1.0,.04,1.5),LMP,M=Mg);continue
                FD.room(B,Mg,2*w_,2*h_,5.2,CVV,int(a),.24,4.,.07,110,8);fl=-h_*.76*1.06;hh_=h_*1.42
                for x_ in np.arange(-w_*.9,w_*.91,3.6):
                    e=math.sqrt(max(0,1-(x_/w_)**2))**.5;k_=hh_*e
                    for y_ in(.75,4.2): B.box((x_+rd.normal(0,.08),y_,fl+k_/2),(.28,.28,k_),TB,M=Mg,rnd=rd.random())
                    B.box((x_,2.5,fl+k_),(.32,4.2,.30),TB,M=Mg,rnd=rd.random());[B.box((x_+1.8,.9+j*.8,fl+k_+.2),(3.6,.62,.07),TB,M=Mg,rnd=rd.random()) for j in range(5)] if abs(x_+1.8)<w_*.88 else None
                    B.box((x_+.9,.95,fl+k_-.35),(.18,.18,.28),LMP,M=Mg)
                for y_ in(2.0,2.75): B.box((0,y_,fl+.12),(w_*1.72,.07,.12),IRR,M=Mg)
                for x_ in np.arange(-w_*.85,w_*.85,.8): B.box((x_,2.37,fl+.03),(.2,1.3,.1),TB,M=Mg)
                for j in range(5):
                    x_=(-.72+.33*j)*w_+rd.uniform(-1,1);B.box((x_,2.37,fl+.85),(1.7,1.1,.8),RSS,M=Mg,rnd=rd.random());[B.cyl((x_+e,2.37+s*.42,fl+.33),(x_+e,2.37+s*.55,fl+.33),.23,None,9,IRR,M=Mg) for s in(-1,1) for e in(-.5,.5)]
                    for q_ in range(9): D4.rock(B,*(Mg@np.array([x_+rd.uniform(-.65,.65),2.37+rd.uniform(-.4,.4),fl+1.3,1.]))[:3],rd.uniform(.14,.32),rd,GDD if q_%2 else MX)
                for j in range(4): t=np.linspace(-1,1,26);B.tube(np.c_[t*w_*.8,0*t+4.75,.3*h_*np.sin(t*5+j)+(j-1.5)*.5],.05+.05*(j%2),5,GDD,M=Mg)
                for x_ in(-.6,-.2,.2,.6): LAMPS.append((Mg,(x_*w_,1.7,fl+hh_*.72),38,(1.,.58,.26)))
                ln=[tuple(float(v) for v in (Mg@np.array([x_,1.35,fl+.05,1.]))[:3]) for x_ in np.linspace(-.75*w_,.75*w_,9)];pp.walkers([ln[:4],ln[3:7][::-1],ln[5:]],'us',seed=int(a),coll=cC_,lod=1,at_frame=800,many=2,name=f'us_miners_{side}_{int(a)}')
            if k=='works':      # head frame over the shaft
                B2=A.Build();c=(M@np.array([0,7.,0,1.]))[:3];c[2]=G1(c[0],c[1]);Mh=M.copy();Mh[:3,3]=c
                for sx_ in(-1,1):
                    for y0_,y1_ in((-2,-.7),(2.2,.7)): B2.box((0,0,0),(.01,.01,.01),TB,M=Mh);B2.tube([(sx_*2.2,y0_,-.4),(sx_*1.1,y1_,12)],[.24,.2],4,TB,M=Mh)
                    B2.tube([(sx_*1.2,7.5,-.4),(sx_*1.0,.6,11.6)],[.22,.18],4,TB,M=Mh);[B2.tube([(sx_*(2.2-1.1*z0/12),-2+1.3*z0/12,z0),(sx_*(2.2-1.1*(z0+3)/12),2.2-1.5*(z0+3)/12,z0+3)],.09,4,TB,M=Mh) for z0 in(.3,3.4,6.5,9)]
                for z0 in(3.2,6.4,9.4,12): B2.tube([(-2.2+1.1*z0/12,-2+1.3*z0/12,z0),(2.2-1.1*z0/12,-2+1.3*z0/12,z0)],.12,4,TB,M=Mh);B2.tube([(-2.2+1.1*z0/12,2.2-1.5*z0/12,z0),(2.2-1.1*z0/12,2.2-1.5*z0/12,z0)],.12,4,TB,M=Mh)
                for s in(-.5,.5): t=np.linspace(0,2*pi,21);B2.tube(np.c_[0*t+s,1.15*np.cos(t),12.9+1.15*np.sin(t)],.07,5,IRR,M=Mh);[B2.tube([(s,0,12.9),(s,1.15*math.cos(a_),12.9+1.15*math.sin(a_))],.035,3,IRR,M=Mh) for a_ in np.linspace(0,2*pi,9)[:-1]]
                B2.box((0,10.5,1.7),(6,5,3.6),TB,M=Mh);B2.add([(-3.4,7.6,3.4),(3.4,7.6,3.4),(3.4,13.4,3.4),(-3.4,13.4,3.4),(-3.4,10.5,5.3),(3.4,10.5,5.3)],quads=[(0,1,5,4),(2,3,4,5)],tris=[(0,4,3),(1,2,5)],mat=RSS,M=Mh);B2.tube([(0,1.1,12.9),(0,8.2,2.6)],.03,3,IRR,M=Mh);B2.out('us_headframe',MD,cM)
        elif k=='geode':      # a hollow in rough rock: banded agate skin, then small clear crystals pointing inwards
            FD.room(B,M,2*w,2*h,2.6*w,CVV,sd,.0,2.,.12,40,8);u=np.linspace(-1,1,40);hi,lo=FD.outline(r,z,w,h,u);sx=1 if side=='out' else -1;U=np.r_[u,u[::-1],u[:1]];E=np.r_[hi,-lo[::-1],hi[:1]];B.grid(np.stack([np.c_[sx*U*w*q,0*U+y_,E*h*q] for y_,q in((.80,1.02),(.84,.95),(.92,.89),(1.3,.90),(2.0,.96))]),AGT,uv=np.stack([np.repeat(U[None],5,0),np.repeat(np.array([0,.25,.5,.8,1.])[:,None],len(U),1)],-1),smooth=False,M=M)
            for j in range(520):
                a_=rd.uniform(0,2*pi);y_=rd.uniform(.95,2.3*w);s_=math.sqrt(max(.05,1-(max(0,y_-1.)/(2.5*w))**2));p_=np.array([w*.93*s_*math.cos(a_),y_,h*.90*s_*math.sin(a_)]);v=np.array([-p_[0]/w,-.25-.5*(y_/(2.*w)),-p_[2]/h])+rd.normal(0,.30,3);v/=np.linalg.norm(v);l=w*rd.uniform(.07,.24);e_=p_+v*l;B.cyl(p_-v*.05,e_,l*.20,l*.18,6,AMY,False,M=M,smooth=False,rnd=rd.random());B.cyl(e_,e_+v*l*.32,l*.18,.003,6,AMY,False,M=M,smooth=False,rnd=rd.random())
            LAMPS.append((M,(0,1.1,.1*h),7*w,(1.,.90,.82)))
        elif k=='pass':      # side passage of a cave: narrow, dark, one lamp deep inside
            FD.room(B,M,2*w,2*h,11,CVV,sd,.12,2.2,.24,40,12);FD.drips(B,M,2*w,2*h,8,DRP,16,rd,True,sd);LAMPS.append((M,(w*.2,7.5,0),46,(1.,.62,.32)))
        elif k=='cave':
            FD.room(B,M,2*w,2*h,24,CVV,sd,.10,2.3,.16,56,20);FD.drips(B,M,2*w,2*h,20,DRP,70,rd,True,sd);u=np.linspace(-1,1,20);wl=-h*.52;P=np.stack([np.c_[u*w*1.12,0*u+y,0*u+wl] for y in(.55,6,14,25)]);B.grid(P,CWT,smooth=False,M=M)
            for j in range(9): x,y=rd.uniform(-.7,.7)*w,rd.uniform(2,16);p_=(M@np.array([x,y,wl,1.]))[:3];D4.rock(B,*p_,rd.uniform(.5,1.6),rd,CVV)
            LAMPS+=[(M,(-w*.4,6,h*.1),260,(1.,.70,.42)),(M,(w*.45,12,-h*.1),150,(.74,.92,1.)),(M,(0,18,h*.2),260,(1.,.62,.34))]
        if w: FD.lip(B,M,side,r,z,w,h,DMX if 'tit' in L[i][0] else (MX if k in('geode','mine') else CVV),3. if w>2.5 else 1.5,sd,rd,int(min(w,28)*.7) if k!='hole' and w>2.5 else 0)
        B.out(f'us_find_{side}_{i}_{L[i][0]}',MD,cC_) if B.V else None
        if w: B=A.Build();t=np.linspace(0,2*pi,25);y=dict(cave=29.,mine=18.,hole=7.,saur=11.).get(k,13. if k=='pass' else 7.);B.add((M@np.c_[1.15*w*np.cos(t),0*t+y,1.15*h*np.sin(t),0*t+1].T).T[:,:3],tris=[(0,j,j+1) for j in range(1,24)],mat=DRK_);B.out(f'us_back_{side}_{i}',MD,cM)
for i,(M,p,e,c) in enumerate(LAMPS): l=bpy.data.lights.new(f'us_findlamp_{i}','POINT');l.energy=e*6;l.color=c;l.shadow_soft_size=.25;o=bpy.data.objects.new(l.name,l);cC_.objects.link(o);o.location=(M@np.array([*p,1.]))[:3]
log('finds',sum(len(v) for v in PL.FINDS.values()),'lamps',len(LAMPS),A.tris())
import a4shell as SHL;SHL.split('us',{'usd_cave','usd_matrix','usd_darkmatrix','usd_core','usd_cavewater','usd_lamp','usd_bonelight','usd_bone','usd_black','usf_adobe'})
