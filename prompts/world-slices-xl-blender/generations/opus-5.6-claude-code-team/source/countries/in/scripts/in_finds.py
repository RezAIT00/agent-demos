"""what the saw found in the plain: a buried city, wells, a coin hoard, elephant bones, urns, a sunken temple, an old boat. In in_CUT, with dark backs in MAIN"""
# ---------------- finds: materials
import a4finds as FD
M_soil_=M_soil;g=A.mat('ind_bone');p=g.obj();q=g.noise(p,3.,7,.7);M_bn=g.out(g.bsdf(g.mix(g.mix((.50,.41,.29),(.68,.59,.44),g.attr('rnd')),(.22,.15,.09),q.ss(.52,.66)),.8,g.bump(q,.03,.8)))
g=A.mat('ind_terra');q=g.noise(g.obj(),2.2,6,.65);M_tc=g.out(g.bsdf(g.mix((.34,.125,.06),(.52,.24,.12),g.attr('rnd'))*g.map(q,.3,.7,.65,1.15),.85,g.bump(q,.02,.6)))
g=A.mat('ind_oldbrick');q=g.noise(g.obj(),2.5,6,.65);M_ob=g.out(g.bsdf(g.mix((.30,.125,.065),(.50,.255,.135),g.attr('rnd'))*g.map(q,.3,.7,.6,1.2),.95,g.bump(q,.03,.8)))
MD=[M_soil,M_bn,M_tc,M_ob,A.flat('ind_goldcoin',(.95,.62,.16),.22,Metallic=1.),MI[WOD],SAN[0],SAN[8],A.flat('ind_black',(.008,.006,.005),1.),MI[WAT],NIT.emit('ind_lamp','in',(1.,.56,.20),40.,day=12.),MI[SOI],MI[CLO],M_gold]
g=A.mat('ind_painted');p=g.obj();q=g.noise(p,3.,5,.6);u=g.uv();b_=((u.y*46.).sin()).gt(.35)*u.y.gt(.35);M_pt=g.out(g.bsdf(g.mix(g.mix((.50,.20,.10),(.62,.29,.15),g.attr('rnd'))*g.map(q,.3,.7,.8,1.1),(.035,.025,.02),b_),.6,g.bump(q,.01,.5)))
g=A.mat('ind_lime');p=g.obj();q=g.noise(p,.5,7,.65);w_=g.noise(g.xyz(p.x*2,p.y*2,p.z*.3),1.,5);M_lm=g.out(g.bsdf(g.mix((.22,.17,.125),(.46,.37,.27),q.ss(.35,.65))*g.map(w_,.3,.7,.7,1.15),g.map(q,.3,.7,.35,.8),g.bump(q,.2,.8)))
g=A.mat('ind_drip');q=g.noise(g.obj(),1.2,6,.6);M_dp=g.out(g.bsdf(g.mix((.60,.47,.33),(.80,.70,.55),q),.28,g.bump(q,.05,.6),Subsurface_Weight=.25,Subsurface_Radius=(1.,.5,.25),Subsurface_Scale=.12))
g=A.mat('ind_cavewater');q=g.noise(g.obj(),1.5,3);M_cwt=g.out(g.adds(g.bsdf((.010,.060,.070),.03,g.bump(q,.02,.4),Specular_IOR_Level=.8),g.shader('Emission',Color=(.03,.22,.26),Strength=.03+NIT.val(g,'in')*.45)))
g=A.mat('ind_bonelight');p=g.obj();q=g.noise(p,2.,7,.7);M_bl=g.out(g.bsdf(g.mix(g.mix((.66,.56,.41),(.86,.77,.60),g.attr('rnd')),(.30,.20,.12),q.ss(.58,.72)),.7,g.bump(q,.03,.8)))
g=A.mat('ind_darkmatrix');p=g.obj();q=g.noise(p,.8,7,.7);M_dm=g.out(g.bsdf(g.mix((.105,.062,.042),(.20,.120,.078),q.ss(.35,.65)),.95,g.bump(g.noise(p,4.,6,.7),.07,.9)))
MD+=[M_pt,MI[HAY],M_lm,M_dp,M_cwt,M_bl,M_dm,A.flat('ind_iron',(.10,.085,.075),.55,Metallic=.6),NIT.emit('ind_fire','in',(1.,.30,.05),26.,day=.5),MI[WHT]]
SO,BN,TC,OB,GC,WD_,SS_,SL_,BK_,WT_,LM_,FL_,CL_,GO_,PT_,HY_,LS_,DS_,CW_,BL_,DM_,IR_,FI_,GN_=range(24);rd=np.random.default_rng(15);LAMPS=[]
def man(M,x,y,z,who,act,yaw=0.):
    p=(M@np.array([x,y,z,1.]))[:3];a=math.radians(yaw);v=M[:2,0]*math.sin(a)+M[:2,1]*math.cos(a);pp.place('in_'+who,act,tuple(float(q) for q in p),(float(v[0]),float(v[1])),lod=1,coll=cC)
def crew(M,L,n):
    for q in range(n): x,y,z=L[q%len(L)];man(M,x+rd.normal(0,.5),y+rd.normal(0,.2),z,['shirt','kurta','salwar','man'][q%4],[['squat','sit','stand'],['stoop','squat','talk'],['stoop','carry','stand'],['squat','talk','walk']][q%4][int(rd.integers(0,3))] if q%4!=3 else ['squat','talk'][q%2],rd.uniform(-60,60))
# ---------------- finds: place them
for side,L in PL.FINDS.items():
    for i,(k,r,dp,w,h) in enumerate(L):
        z=topz(side,r)-dp;M=FD.frame(side,r,z);B=A.Build();sd=int(abs(r))%83;fl=-h*.80*1.06
        if k=='street':
            FD.room(B,M,2*w,2*h,7.5,SO,sd,.20,5.,.05,44,10);n=4 if w>10 else 3;xs=np.linspace(-w*.92,w*.92,n+1)
            for j in range(n):
                a,b=xs[j],xs[j+1];ga=.9 if j==1 else .0;FD.courses(B,M,a+.2,b-1.1-ga,fl,fl+h*1.25,OB,.40,.16,.42,4.6+.5*(j%2),rd,.45,sd+j);FD.courses(B,M,a+.0,a+.5,fl,fl+h*1.1,OB,.40,.16,4.6,.45,rd,.5,sd+9+j)
                if j%2==0: FD.courses(B,M,a+.5,b-2.4,fl,fl+h*.62,OB,.40,.16,.42,2.3,rd,.7,sd+20+j)
                for q in range(3): FD.pot(B,M,rd.uniform(a+1.,b-1.),fl,rd.uniform(.5,1.15),TC,rd.uniform(1.2,3.6),rd.normal(0,.25),rd.random())
            x=xs[1]+1.4;[B.box((x+s*.34,3.,fl+.12),(.18,6.,.36),OB,M=M,rnd=.3) for s in(-1,1)];B.box((x,3.,fl+.0),(.5,6.,.06),WT_,M=M);[B.box((x,1.6+q*.62,fl+.34),(1.,.42,.12),OB,M=M,rnd=rd.random()) for q in range(3)]      # covered drain
            FD.ringwell(B,M,xs[-2]+2.4,fl+.9,4.2,.95,OB,SO,WT_,fl-2.2,.32);[B.box((rd.uniform(-w*.85,w*.85),rd.uniform(.6,4.),fl+.08),(.4,.25,.16),OB,rz=rd.uniform(0,3),M=M,rnd=rd.random()) for q in range(60)]
            [FD.pot(B,M,xs[0]+1.+q*.7,fl+.05,.8,TC,.75,0,rd.random()) for q in range(3)];LAMPS+=[(M,(-w*.5,1.6,h*.55),70,(1.,.72,.44)),(M,(w*.5,1.6,h*.55),70,(1.,.72,.44))]
            for q in(-w*.55,w*.35): B.tube([(q,1.5,fl),(q,1.5,fl+2.0)],.03,5,WD_,M=M);B.box((q,1.5,fl+2.1),(.2,.2,.28),LM_,M=M)
            if w<10: [B.box((-w*.30+q*.34,2.6,fl+.13+q*.26),(.36,1.3,.26+q*.0),OB,M=M,rnd=rd.random()) for q in range(9)];[B.box((-w*.30+q*.34,2.6,fl+q*.13),(.34,1.2,q*.26),OB,M=M,rnd=rd.random()) for q in range(1,9)]
            FD.ladder(B,M,w*.10,.9,fl,fl+3.4,WD_,1.2);crew(M,[(-w*.5,1.3,fl),(w*.2,1.4,fl),(w*.55,1.5,fl)],5)
        elif k=='bath':      # the great bath, sawn through the middle: steps, water, colonnade, cells
            FD.room(B,M,2*w,2*h,14,SO,sd,.20,5.,.05,64,12);W_=min(w*.52,9.);up=2.5;pz=fl+up
            for s in(-1,1):
                FD.courses(B,M,min(s*W_,s*w*.93),max(s*W_,s*w*.93),fl,pz,OB,.42,.17,.5,.35,rd,.0,sd+s);B.box((s*(W_+w*.93)/2,5.6,fl+up/2-.06),(w*.93-W_,9.8,up-.12),OB,M=M,rnd=.4)
                for q in range(7): B.box((s*(W_-.24-q*.48),3.9,fl+(up-.34*(q+1))/2),(.48,7.0,up-.34*(q+1)),OB,M=M,rnd=rd.random());B.box((s*(W_-.24-q*.48),.42,fl+up-.34*(q+1)+.02),(.5,.10,.06),TC,M=M)
            FD.courses(B,M,-W_,W_,fl,pz,OB,.42,.17,.6,7.3,rd,.0,sd+5);B.box((0,9.2,pz-.2),(2*W_,3.4,.4),OB,M=M);B.box((0,3.8,fl+.62),(2*W_-1.2,6.9,1.24),CW_,M=M)
            for x in np.arange(-w*.80,w*.81,2.7):
                g_=rd.uniform(.35,1.);FD.courses(B,M,x-.55,x+.55,pz,pz+3.4*g_,OB,.37,.17,1.,8.6,rd,.12,int(x*9)+50)
                if g_>.7: B.box((x+1.35,9.1,pz+3.2*g_),(2.7,.5,.26),WD_,M=M,rnd=rd.random())
            FD.courses(B,M,-w*.88,w*.88,pz,pz+3.0,OB,.42,.17,.5,12.2,rd,.5,sd+7);[B.box((x,12.2,pz+1.),(1.1,.4,2.),BK_,M=M) for x in np.arange(-w*.7,w*.71,3.6)]
            FD.ringwell(B,M,-w*.72,pz+.7,3.6,.9,OB,SO,WT_,fl-.4,.32);[FD.pot(B,M,s*rd.uniform(W_+.6,w*.8),pz,rd.uniform(.6,1.2),[TC,PT_][q%2],rd.uniform(.9,6.),0,rd.random()) for q in range(16) for s in(-1,1)]
            FD.scaffold(B,M,w*.52,w*.80,1.2,pz,1,WD_,IR_,rd);FD.flood(B,M,-W_-1.6,1.2,pz,IR_,LM_);FD.flood(B,M,W_+1.,1.1,pz,IR_,LM_);crew(M,[(-W_-3,1.2,pz),(W_+2,1.4,pz),(-W_-1,2.5,pz),(0,8.6,pz)],8);LAMPS+=[(M,(-w*.6,2.,pz+2.6),75,(1.,.74,.46)),(M,(w*.6,2.,pz+2.6),75,(1.,.74,.46)),(M,(0,4.5,pz+2.4),110,(1.,.80,.55)),(M,(0,10.6,pz+1.8),50,(1.,.62,.30))]
        elif k=='granary':      # brick podium with air channels, store jars, grain, threshing floors
            FD.room(B,M,2*w,2*h,12,SO,sd,.20,5.,.05,50,10);nb=max(3,int(w*1.25/3.1))
            for q in range(nb):
                for y_ in(1.0,4.6): x=(q-(nb-1)/2)*3.1-w*.10;FD.courses(B,M,x-1.15,x+1.15,fl,fl+1.55,OB,.38,.17,.4,y_,rd,.08,q*7+int(y_));B.box((x,y_+1.6,fl+.70),(2.3,2.5,1.4),OB,M=M,rnd=rd.random())
            wx=nb*3.1/2;[B.box((-w*.10,y_,fl+1.68),(2*wx,.22,.22),WD_,M=M,rnd=rd.random()) for y_ in(1.3,2.6,3.9,5.2,6.5)];[B.box((-w*.10-wx+.3+q*.62,3.2+rd.normal(0,.2),fl+1.83),(.50,rd.uniform(2.2,4.8),.08),WD_,M=M,rnd=rd.random()) for q in range(int(2*wx/.62)) if rd.random()<.72]
            for q in range(nb*2): x=-w*.10-wx+1.+q*1.5;FD.pot(B,M,x,fl+1.85,rd.uniform(1.3,1.9),[TC,PT_,TC][q%3],3.+(q%2)*1.5,0,rd.random())
            for x,s in((w*.60,1.5),(w*.78,1.0),(-w*.86,1.1)): D4.lathe(B,[(s,0),(s*.72,s*.30),(s*.35,s*.55),(0,s*.62)],GN_,16,M=M@A.rotz(0,(x,2.4,fl)));[FD.pot(B,M,x+e,fl,.7,TC,1.2,.0,rd.random()) for e in(-s*.8,s*.8)]
            for x in(w*.52,w*.80): [D4.lathe(B,[(q*.42+.40,.0),(q*.42+.40,.22),(q*.42,.22)],OB,22,M=M@A.rotz(0,(x,6.4,fl)),smooth=False,rnd=rd.random()) for q in range(4)]
            FD.courses(B,M,-w*.9,w*.9,fl,fl+h*1.1,OB,.42,.17,.5,9.6,rd,.55,sd);FD.ladder(B,M,-w*.10-wx-.6,1.,fl,fl+3.2,WD_,1.0);FD.flood(B,M,w*.36,.95,fl,IR_,LM_);crew(M,[(w*.45,1.5,fl),(-w*.7,1.4,fl),(w*.7,3.8,fl)],7);LAMPS+=[(M,(-w*.5,1.4,h*.5),70,(1.,.74,.46)),(M,(w*.45,1.8,h*.5),80,(1.,.72,.42)),(M,(0,8.6,h*.2),45,(1.,.62,.30))]
        elif k=='potters':      # potters' quarter: kilns sawn open, drying rows, wheel, heaps of sherds
            FD.room(B,M,2*w,2*h,11,SO,sd,.20,5.,.05,50,10);KX=(-w*.62,-w*.18,w*.60) if w>12 else (-w*.45,)
            for q,x in enumerate(KX):
                R=1.75-.25*(q%2);m=M@A.rotz(0,(x,3.4,fl));a_=np.linspace(-.35*pi,1.35*pi,19);P=[np.c_[(R*c1)*np.cos(a_),(R*c1)*np.sin(a_),0*a_+z1] for c1,z1 in((1.12,0),(1.10,.9),(1.0,1.5),(.78,2.2),(.42,2.75),(.24,2.95),(.24,3.25))];Pi=[p_*[.86,.86,1.] for p_ in P[::-1]];B.grid(np.stack(P+Pi),[TC,OB][q%2],smooth=False,M=m)
                B.cyl((0,0,.72),(0,0,.86),R*.95,None,18,OB,M=m);B.box((0,0,.25),(1.2,1.6,.4),FI_,M=m);[FD.pot(B,M,x+rd.uniform(-.9,.9),fl+.86+.5*(j//5),.5,PT_ if j%2 else TC,3.4+rd.uniform(-.8,.8),0,rd.random()) for j in range(12)];LAMPS.append((M,(x,2.6,fl+.7),26,(1.,.36,.10)))
            for y_ in(1.1,1.8,6.2,7.0):
                for x in np.arange(-w*.88,w*.88,.62):
                    if min(abs(x-e) for e in KX)>2.1 and rd.random()<.80: FD.pot(B,M,x,fl,rd.uniform(.40,.95),[TC,PT_,TC,CL_ if 0 else PT_][int(rd.integers(0,4))],y_,0,rd.random())
            for q in range(260): x=w*.22+rd.normal(0,1.3);B.box((x,2.2+rd.normal(0,.7),fl+max(.03,1.0-.62*abs(x-w*.22))*rd.random()),(.24,.18,.04),[TC,PT_][q%2],rz=rd.uniform(0,3),M=M,rnd=rd.random())
            for x in(-w*.40,w*.38): D4.lathe(B,[(0,.38),(.48,.38),(.48,.46),(.16,.46),(.20,.62),(.12,.80),(.05,.80)],TC,16,M=M@A.rotz(0,(x,1.5,fl)));man(M,x,2.3,fl,'kurta','squat',180.)
            [B.tube([(x,y_,fl),(x,y_,fl+2.7)],.07,5,WD_,M=M) for x in(w*.30,w*.52,w*.80) for y_ in(5.4,8.4)];B.box((w*.55,6.9,fl+2.8),(w*.58,3.8,.16),HY_,M=M);FD.courses(B,M,-w*.9,w*.9,fl,fl+h*1.15,OB,.42,.17,.5,9.4,rd,.6,sd);FD.ladder(B,M,-w*.02,.9,fl,fl+3.2,WD_,1.);crew(M,[(-w*.35,1.3,fl),(w*.1,1.3,fl),(w*.7,1.5,fl)],6);LAMPS+=[(M,(-w*.4,1.5,h*.5),65,(1.,.74,.46)),(M,(w*.45,1.6,h*.5),65,(1.,.74,.46))]
        elif k=='cavern':      # limestone cave with an underground lake and bathing pilgrims' lamps
            FD.room(B,M,2*w,2*h,26,LS_,sd,.10,2.3,.16,60,20);FD.drips(B,M,2*w,2*h,20,DS_,80,rd,True,sd);u=np.linspace(-1,1,20);wl=-h*.50;B.grid(np.stack([np.c_[u*w*1.12,0*u+y,0*u+wl] for y in(.62,6,14,27)]),CW_,smooth=False,M=M)
            for j in range(12): x,y=rd.uniform(-.75,.75)*w,rd.uniform(2,18);D4.rock(B,*(M@np.array([x,y,wl,1.]))[:3],rd.uniform(.5,1.8),rd,LS_)
            for x in(-w*.55,w*.30): D4.lathe(B,[(1.2,-h*.9),(.7,-h*.4),(.55,0),(.8,h*.5),(1.7,h*1.0)],DS_,12,M=M@A.rotz(0,(x,rd.uniform(3,7),0)))
            LAMPS+=[(M,(-w*.45,5,h*.15),260,(1.,.66,.36)),(M,(w*.42,11,-h*.1),160,(.74,.92,1.)),(M,(0,19,h*.2),260,(1.,.60,.32)),(M,(w*.75,3.,0),90,(1.,.62,.30))]
        elif k=='drift':      # diamond diggings: timbered drift with ore carts and lamps
            FD.room(B,M,2*w,2*h,5.4,DM_,sd,.24,4.,.08,90,8);fl=-h*.76*1.06;hh_=h*1.42
            for x in np.arange(-w*.86,w*.87,3.2):
                e=math.sqrt(max(0,1-(x/w)**2))**.5;k_=hh_*e;[B.box((x+rd.normal(0,.08),y_,fl+k_/2),(.26,.26,k_),WD_,M=M,rnd=rd.random()) for y_ in(.95,4.3)];B.box((x,2.6,fl+k_),(.3,4.,.28),WD_,M=M,rnd=rd.random());B.box((x+.8,1.0,fl+k_-.35),(.18,.18,.28),LM_,M=M)
            for y_ in(2.,2.75): B.box((0,y_,fl+.10),(w*1.7,.07,.12),IR_,M=M)
            for q in range(5): x=(-.7+.34*q)*w+rd.uniform(-1,1);B.box((x,2.37,fl+.80),(1.6,1.05,.75),WD_,M=M,rnd=rd.random());[D4.rock(B,*(M@np.array([x+rd.uniform(-.6,.6),2.37+rd.uniform(-.4,.4),fl+1.2,1.]))[:3],rd.uniform(.14,.30),rd,[SO,SL_,DS_][j%3]) for j in range(8)]
            for j in range(90): x=rd.uniform(-w*.8,w*.8);a_=rd.normal(size=3);a_/=np.linalg.norm(a_);q=np.array([x,4.9+rd.uniform(-.2,.2),rd.uniform(-h*.6,h*.6)]);l=rd.uniform(.12,.4);B.cyl(q-a_*l,q,.02,l*.5,6,CW_ if j%3==0 else DS_,False,M=M,smooth=False);B.cyl(q,q+a_*l*.5,l*.5,.02,6,CW_ if j%3==0 else DS_,False,M=M,smooth=False)
            crew(M,[(x*w,1.4,fl) for x in(-.6,-.3,.05,.35,.65)],9);LAMPS+=[(M,(x*w,1.6,fl+hh_*.7),40,(1.,.60,.28)) for x in(-.6,-.2,.2,.6)]
        elif k=='hoard':
            FD.plate(B,M,7,4.4,SO,.40,.07,sd,back=2.5);FD.pot(B,M,-.6,-1.0,2.1,TC,.62,-.75,.4);FD.pot(B,M,1.9,-1.1,1.1,TC,.5,.2,.8);FD.coins(B,M,.75,-.95,190,.55,GC,rd,.30,.42);FD.coins(B,M,-.5,-.2,60,.3,GC,rd,.34,.5)
            for q in range(4): t=np.linspace(0,2*pi,17);B.tube(np.c_[1.3+q*.36+.20*np.cos(t),0*t+.26,-.9+.2*(q%2)+.20*np.sin(t)],.035,6,GC,M=M)
            LAMPS.append((M,(.3,-.0+.2,1.6),6,(1.,.80,.5)))
        elif k=='wells':
            for q,(x,d,R) in enumerate(((-4.2,13.,.75),(0,19.,1.0),(4.6,10.,.62))): FD.ringwell(B,M,x,dp-.25,d,R,TC if q!=1 else OB,SO,WT_,dp-d+2.2+q*.2,.55 if q!=1 else .30);FD.pot(B,M,x+.1,dp-d+.1,.55,TC,R*.5,1.2,.3)
        elif k=='hall':      # rock-cut hall with pillars, stupa and oil lamps
            H_=1.62*h;FD.room(B,M,2*w,2*h,15,SS_,sd,.20,7.,.025,72,12);fl=-h*.80*1.06;n=2*int(w/5.2)+1
            for y_ in(1.9,6.6):
                for x in np.linspace(-w*.84,w*.84,n):
                    if abs(x)<1 and y_>6: continue
                    B.box((x,y_,fl+.55),(1.75,1.75,1.1),SL_,M=M,rnd=rd.random());B.box((x,y_,fl+H_-.55),(2.5,1.7,.55),SL_,M=M,rnd=rd.random());D4.lathe(B,[(.78,1.1),(.84,1.5),(.62,1.9),(.60,H_*.42),(.74,H_*.45),(.60,H_*.48),(.55,H_*.72),(.66,H_*.74),(.98,H_*.80),(.98,H_*.83),(.62,H_*.87),(.9,H_-.8),(0,H_-.8)],SS_,14,M=M@A.rotz(0,(x,y_,fl)),rnd=rd.random());B.tube([(x-.5,y_-1.1,fl+.02),(x-.5,y_-1.1,fl+.35)],[.16,.22],7,TC,M=M);B.box((x-.5,y_-1.1,fl+.42),(.14,.14,.22),LM_,M=M)
                B.box((0,y_,fl+H_-.05),(w*1.86,1.3,.6),SS_,M=M)
            for x in np.arange(-w*.86,w*.86,1.15): B.box((x,1.2,fl+H_-.05),(.8,.16,.42),SL_,M=M,rnd=rd.random());B.box((x,1.1,fl+H_-.02),(.4,.12,.3),SS_,M=M,rnd=rd.random())
            D4.lathe(B,[(4.2,0),(4.2,.9),(3.9,1.),(3.9,1.7),(3.3,1.9),(3.45,2.8),(3.0,3.9),(2.1,4.7),(1.0,5.1),(0,5.15)],SL_,26,M=M@A.rotz(0,(0,9.6,fl)));B.box((0,9.6,fl+5.4),(1.3,1.3,.7),SS_,M=M);[D4.lathe(B,[(0,5.8+q*.45),(.95-.22*q,5.78+q*.45),(0,5.95+q*.45)],GO_,14,M=M@A.rotz(0,(0,9.6,fl))) for q in range(3) if 6.8+q*.45<H_]
            for q in range(3): B.box((0,.95+.0*q,fl-.1-q*.12),(9-q,.6,.25),SL_,M=M)
            for x in(-w*.62,-w*.22,w*.22,w*.62): LAMPS.append((M,(x,4.2,fl+H_*.45),150,(1.,.62,.27)))
            LAMPS.append((M,(0,6.2,fl+2.2),170,(1.,.66,.32)));c_=(M@np.array([0,4.4,fl+.03,1.]))[:3];pp.group('audience',tuple(float(v) for v in c_),(float(M[0,1]),float(M[1,1])),kind='in',lod=2,coll=cC,seed=sd)
        elif k in('elephant','stegodon'):
            M0=M
            if k=='stegodon':
                s_=w/8.4;FD.room(B,M,2*w,2*h,8,DM_,sd,.20,4.,.06,70,8);M=M@A.rotz(0,(0,3.3,h*.12));M[:3,:3]*=s_
            BN_=BL_ if w else BN;FD.plate(B,M,13,7.5,DM_ if w else SO,.44,.10,sd);FD.ribs(B,M,6.8,2.7,17,BN_,rd,1.2,.7,.38,.15 if w else .13);FD.skull(B,M,-3.3,.9,1.55,BN_,.42,-1)
            for s in(0,1): t=np.linspace(0,1,12);B.tube(np.c_[-4.4-2.1*np.sin(t*1.7),0*t+.30+.12*s,.2-1.5*t+1.7*t*t-.25*s],.15*(1-t*.86),9,BN_,M=M,rnd=.95)
            for a,b,c_,d,e in((3.6,.4,4.3,-1.2,.20),(4.3,-1.3,4.0,-2.7,.15),(-1.6,.3,-2.3,-1.3,.2),(-2.3,-1.4,-1.7,-2.8,.15),(.5,-2.9,2.4,-2.6,.16)): FD.bone(B,M,(a,.38,b),(c_,.4,d),e,BN_,.5)
            M=M0
            if w:
                FD.scaffold(B,M,-w*.80,-w*.42,1.3,fl,3,WD_,IR_,rd);FD.scaffold(B,M,w*.46,w*.82,1.3,fl,2,WD_,IR_,rd);FD.ladder(B,M,w*.02,1.2,fl,fl+4.6,WD_,1.6);[FD.flood(B,M,x,1.2,fl,IR_,LM_) for x in(-w*.32,-w*.05,w*.30)];[B.box((rd.uniform(-w*.4,w*.4),rd.uniform(1.,1.9),fl+.25),(.8,.5,.45),WD_,rz=rd.uniform(0,3),M=M,rnd=rd.random()) for q in range(9)]
                crew(M,[(-w*.6,1.8,fl+2.12),(-w*.6,1.8,fl+4.17),(w*.6,1.8,fl+2.12),(-w*.2,1.6,fl),(w*.2,1.6,fl)],11);LAMPS+=[(M,(x*w,1.5,-h*.15),130,(1.,.86,.66)) for x in(-.55,-.15,.25,.6)]
        elif k=='urns':
            FD.plate(B,M,10,4.6,SO,.46,.08,sd)
            for q in range(9): s=rd.uniform(.7,1.5);x=-4.+q*1.0;FD.pot(B,M,x,-1.3+.45*(q%3),s,TC,.55,rd.normal(0,.2),rd.random());D4.lathe(B,[(0,s*.86),(.30*s,s*.88),(.34*s,s*.95),(0,s*1.02)],TC,12,M=M@A.rotz(0,(0,0,-1.3+.45*(q%3))),c=(x,.55))
            for q in range(16): FD.bone(B,M,(rd.uniform(-4,4),.40,rd.uniform(-1.7,-.6)),(rd.uniform(-4,4),.42,-1.5),.05,BN,rd.random()) if q%4==0 else FD.spiral(B,M,rd.uniform(-4,4),rd.uniform(-1.6,1.6),.12,GC if q%5==0 else TC,.32,1.6,0,rd.random())
        elif k=='temple':
            FD.room(B,M,2*w,2*h,9,SO,sd,.20,4.,.06,40,10)
            for q in range(3): B.box((0,4.6+q*.4,fl+.25+q*.45),(w*1.6-q*1.,6.-q*.5,.45),SS_,M=M)
            for x in(-w*.52,-w*.18,w*.18,w*.52): H_=h*1.2*(1. if abs(x)<w*.3 else rd.uniform(.45,.8));B.box((x,3.,fl+1.5),(1.,1.,.5),SL_,M=M);D4.lathe(B,[(.36,1.7),(.40,1.9),(.33,2.1),(.31,H_*.55),(.38,H_*.58),(.30,H_*.62),(.28,H_+1.),(.5,H_+1.25),(0,H_+1.25)],SS_,12,M=M@A.rotz(0,(x,3.,fl)))
            B.box((0,3.,fl+h*1.2+1.5),(w*.62,1.1,.55),SL_,M=M);B.tube([(w*.36,1.6,fl+.5),(w*.74,2.1,fl+.75)],.33,12,SS_,M=M)
            FD.courses(B,M,-w*.42,w*.42,fl+1.6,fl+h*1.4,SS_,.9,.45,.4,6.2,rd,.3,sd);m=M@A.rotz(0,(0,4.6,fl+1.6));B.tube([(0,0,0),(0,0,.8),(0,0,1.3)],[.62,.40,.36],10,GO_,M=m);B.tube([(0,0,1.3),(0,0,1.6),(0,0,1.95)],[.14,.27,.17],10,GO_,M=m);B.tube([(-.9,0,.18),(0,-.25,.25),(.9,0,.18)],[.18,.26,.18],8,GO_,M=m);[B.tube([(s*.36,0,1.2),(s*.62,-.05,.75),(s*.2,-.32,.5)],[.12,.10,.08],7,GO_,M=m) for s in(-1,1)];[FD.pot(B,M,x,fl+1.55,.4,LM_ if 0 else GC,2.6,0,.5) for x in(-.9,.9)]
            LAMPS+=[(M,(0,2.4,h*.2),90,(1.,.70,.38)),(M,(-w*.5,2.,h*.35),45,(1.,.74,.46)),(M,(w*.5,2.,h*.35),45,(1.,.74,.46))]
        elif k=='boat':
            FD.plate(B,M,15,5.5,SO,.7,.10,sd);t=np.linspace(-1,1,17)
            for s in range(7): zz=-1.7+s*.36;L_=5.1+s*.26;B.grid(np.stack([np.c_[t*L_,.70-.42*(1-t*t)+0*t,zz+.95*t**4+e] for e in(0,.31)]),WD_,smooth=False,M=M,rnd=(s*.31)%1)
            for x in np.linspace(-4.4,4.4,12): u=np.linspace(0,1,6);B.tube(np.c_[0*u+x+rd.normal(0,.05),.24+.42*(x/5.2)**2+0*u,-1.7+u*rd.uniform(1.5,3.1)+.9*(x/5.2)**4],.075,5,WD_,M=M,rnd=rd.random())
            [FD.pot(B,M,rd.uniform(-3,3),-1.0,.6,TC,.45,rd.normal(0,.6),rd.random()) for q in range(6)]
        if w: FD.lip(B,M,side,r,z,w,h,{'hall':SS_,'cavern':LS_,'drift':DM_,'stegodon':DM_}.get(k,SO),3.,sd,rd,int(w*.7))
        B.out(f'in_find_{side}_{i}_{k}',MD,cC)
        if w: B=A.Build();t=np.linspace(0,2*pi,25);B.add((M@np.c_[1.15*w*np.cos(t),0*t+{'hall':17.5,'bath':16.5,'granary':14.5,'potters':13.5,'cavern':31.}.get(k,11.5),1.15*h*np.sin(t),0*t+1].T).T[:,:3],tris=[(0,j,j+1) for j in range(1,24)],mat=BK_);B.out(f'in_back_{side}_{i}',MD,cM)
for i,(M,p,e,c) in enumerate(LAMPS): l=bpy.data.lights.new(f'in_findlamp_{i}','POINT');l.energy=e*5;l.color=c;l.shadow_soft_size=.25;o=bpy.data.objects.new(l.name,l);cC.objects.link(o);o.location=(M@np.array([*p,1.]))[:3]
log('finds',sum(len(v) for v in PL.FINDS.values()),'lamps',len(LAMPS),A.tris())
import a4shell as SHL;SHL.split('in',{'ind_oldbrick','ind_darkmatrix','in_soil','in_sand_wall','in_sand_trim','ind_lime','ind_bonelight','ind_cavewater','ind_lamp','ind_fire','ind_black'})
