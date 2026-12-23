# stepwell: Chand Baori cut in half by the wedge face. local frame: x along the edge (e), y inward (m), z down from the rim
def wstone(name,a,b,c):
    g=A.mat(name);p=g.obj();r=g.attr('rnd');n=g.noise(p,1.1,7,.65);col=g.mix(a,b,r)*g.map(n,.25,.75,.60,1.25);t=nt(g,'large_sandstone_blocks_01',p,2.4,(.30,.244,.144));col=col*g.mix((1,1,1),t,.6)
    st=g.noise(g.xyz(p.x*.8,p.y*.8,p.z*.10),1.,6,.65).ss(.50,.70);col=g.mix(col,(.065,.052,.040),st*.55);al=g.map(p.z,-14.,-26.,0.,1.);col=g.mix(col,(.075,.095,.040),al*g.noise(p,.7,6,.7).ss(.40,.62)*.75);col=g.mix(col,c,g.noise(p,.35,5).ss(.58,.72)*.5)
    return g.out(g.bsdf(col,g.map(al,0,1,.9,.62),g.bump(n*.5+t.x*.4,.04,.8)))
M_ws=wstone('in_wellstone',(.34,.235,.14),(.45,.33,.21),(.50,.40,.28));M_wd=wstone('in_wellstone_dark',(.22,.145,.085),(.30,.20,.12),(.33,.25,.17))
def brick_mat():
    g=A.mat('in_brick');p=g.obj();r=g.attr('rnd');n=g.noise(p,3.,6,.65);c=g.ramp(r,[(0,(.17,.066,.038)),(.3,(.235,.105,.060)),(.6,(.145,.060,.040)),(.85,(.29,.16,.095)),(1,(.10,.055,.040))]);c=c*g.map(n,.3,.7,.6,1.25);c=g.mix(c,(.31,.23,.15),g.noise(p,1.1,6,.7).ss(.44,.62)*.8);return g.out(g.bsdf(c,.94,g.bump(n,.03,.9)))
M_brick=brick_mat()
B=A.Build();NM=13;MW=2*Y.WW/NM;D_=.80;TR=.52;NS=7
WX=np.array([[Y.e[0],Y.m[0],0,Y.E0[0]],[Y.e[1],Y.m[1],0,Y.E0[1]],[0,0,1,Y.RIM],[0,0,0,1.]])           # note: x=e, y=m gives a left-handed frame, boxes are symmetric so only flips matter
def bx(c,d,mat=0,bev=0.,rnd=None): B.box(c,d,mat,bev=bev,rnd=rnd)
rw=random.Random(8)
for k in range(NL):
    zt=-k*LH;zb=zt-LH;hw=Y.WW-k*SBK;dp=Y.WD-k*SBK;m_=zb+LH/2
    # retaining walls of this level (behind the stairs), stone courses
    for sg in(-1,1):
        x=sg*(hw+.45)
        for j in range(4): zc=zb+(j+.5)*LH/4;L=dp+.9;bx((x+rw.uniform(-.03,.03),L/2,zc),(.9,L-.02,LH/4-.015),1 if j%2 else 0,.02)
    for j in range(4): zc=zb+(j+.5)*LH/4;bx((0,dp+.45+rw.uniform(-.03,.03),zc),(2*hw+1.8,.9,LH/4-.015),1 if j%2 else 0,.02)
    # terrace slab at the foot of this level
    if k<NL-1 or 1:
        for sg in(-1,1): bx((sg*(hw-SBK/2),dp/2,zb-.09),(SBK+.06,dp+.02,.18),0,.02)
        bx((0,dp-SBK/2,zb-.09),(2*hw,SBK+.06,.18),0,.02)
    # zig-zag stairs: stepped triangles standing against the wall
    def stairs(n,pos,ax):
        for i in range(n):
            c=pos(i)
            for j in range(NS):
                w=MW*.94*(1-j/NS);h=LH/NS;zc=zb+(j+.5)*h
                if j<NS-1: w0=w
                d=(w,D_,h) if ax=='x' else (D_,w,h);o=c+np.array([0,0,zc]);B.box(o,d,0 if (i+j)%2 else 0,bev=.018)
    nb=max(int(round(2*hw/MW)),1);off=lambda i,n,L:(-L/2+(i+.5)*L/n)
    stairs(nb,lambda i:np.array([off(i,nb,2*hw),dp-D_/2,0.]),'x')
    ns=max(int(round(dp/MW)),1)
    for sg in(-1,1): stairs(ns,lambda i:np.array([sg*(hw-D_/2),(i+.5)*dp/ns,0.]),'y')
    # masonry cut open by the slice: rough blocks at the section
    for sg in(-1,1):
        for j in range(3): bx((sg*(hw+1.25+rw.uniform(-.1,.1)),.35,zb+(j+.5)*LH/3),(1.5+rw.uniform(0,.5),.75,LH/3-.03),2 if j%2 else 1,.03)
hw=Y.WW-NL*SBK+SBK;dp=Y.WD-NL*SBK+SBK;zb=-Y.WH
for sg in(-1,1): bx((sg*(hw-SBK+.3),dp/2,zb-1.3),(.6,dp,2.6),1,.03)
bx((0,dp-SBK+.3,zb-1.3),(2*hw,.6,2.6),1,.03);bx((0,dp/2,zb-2.75),(2*hw,dp+.4,.35),1,.03);bx((0,.2,zb-2.3),(2*hw-2*SBK,.4,1.0),1,.03)
# coping and platform round the rim
for sg in(-1,1): bx((sg*(Y.WW+1.3),Y.WD/2+1.1,.06),(2.6,Y.WD+2.4,.34),0,.04)
bx((0,Y.WD+1.3,.06),(2*Y.WW+5.2,2.6,.34),0,.04)
for sg in(-1,1):
    for y in np.arange(1.5,Y.WD+2,2.6): bx((sg*(Y.WW+.35),y,.62),(.34,.34,.80),0,.04)
    bx((sg*(Y.WW+.35),Y.WD/2+1,1.08),(.30,Y.WD,.16),0,.04)
for x in np.arange(-Y.WW,Y.WW+.1,2.75):
    if abs(x)>3.: bx((x,Y.WD+.35,.62),(.34,.34,.80),0,.04)
for sg in(-1,1): bx((sg*(Y.WW/2+1.5),Y.WD+.35,1.08),(Y.WW-3.,.30,.16),0,.04)
# small domed pavilions at the inner corners
well_ob=B.out('in_stepwell',[M_ws,M_wd,M_brick],cC);co=np.empty(len(well_ob.data.vertices)*3,np.float32);well_ob.data.vertices.foreach_get('co',co);co=np.c_[co.reshape(-1,3),np.ones(len(co)//3)]@WX.T;well_ob.data.vertices.foreach_set('co',co[:,:3].astype(np.float32).ravel());well_ob.data.flip_normals();well_ob.data.update()
B=A.Build()
for sg in(-1,1): x,y=(Y.E0+Y.m*(Y.WD+1.2)+Y.e*sg*(Y.WW+1.2));K.chhatri(B,K.T(x,y,Y.RIM+.2,math.atan2(Y.m[1],Y.m[0])),1.7,2.5,n=4,fin=1.2)
B.out('in_well_kiosk',SAN,cC)
# green water with a cut front
import water as W;M_gw=W.pool('in_wellwater',color=(.010,.045,.026),shallow=(.045,.120,.055),clear=.7,ripple=.55)
zw=-Y.WH+LH*1.35          # the water stands above the lowest flights
ln=lambda i,l,z:(*(Y.E0+Y.m*i+Y.e*l),Y.RIM+z);hb=Y.WW-(NL-2)*SBK+.3;db=Y.WD-(NL-2)*SBK+.3
A.mesh('in_well_water',[ln(.42,-hb,zw),ln(.42,hb,zw),ln(db,hb,zw),ln(db,-hb,zw)],quads=[(3,2,1,0)],mats=[M_gw],coll=cC)
g=A.mat('in_watercut');p=g.obj();dz=g.map(p.z,Y.RIM+zw-3.9,Y.RIM+zw,0,1);nd_=g.n('ShaderNodeValue');nd_.outputs[0].driver_add('default_value').driver.expression='frame/30';tm_=A.S(g,nd_.outputs[0]);la=(p.x*Y.e[0]+p.y*Y.e[1]);sv_=la+(p.z-Y.RIM-zw)*.55;s1=g.noise(g.xyz(sv_*.55,tm_*.10,1.),1.,4,.6);s2=g.noise(g.xyz(sv_*1.7,tm_*.16,5.),1.,3,.6);shf=(s1.ss(.50,.68)*.8+s2.ss(.54,.70)*.45)*dz;murk=g.mix((.004,.022,.013),(.030,.125,.060),dz)*(1.+shf*2.6);srf=g.map(p.z,Y.RIM+zw-.10,Y.RIM+zw-.02)
cg_=g.mixs(g.shader('BsdfTransparent',Color=(.62,.88,.68,1)),g.adds(g.shader('Emission',Color=murk,Strength=1.15-.95*NIT.val(g,'in')),g.bsdf((.006,.022,.013),.06,g.bump(g.noise(p,.8,3),.03,.4),Specular_IOR_Level=.35)),g.mixf(.80,.52,dz));M_wc=g.out(g.mixs(cg_,g.bsdf((.35,.52,.38),.2),srf*.8))
A.mesh('in_well_watercut',[ln(.42,-hb,-Y.WH-2.7),ln(.42,hb,-Y.WH-2.7),ln(.42,hb,zw),ln(.42,-hb,zw)],quads=[(3,2,1,0)],mats=[M_wc],coll=cC)
# under water: the last flights go on, a carved panel, fish; on top: lily pads, petals, boys in the water
B=A.Build();rq=np.random.default_rng(6);wm_=lambda i,l,z:np.array(ln(i,l,z));FM=np.eye(4);FM[:2,0]=Y.e;FM[:2,1]=Y.m;FM[:3,3]=[*Y.E0,Y.RIM]
for j in range(7): B.box((0,db-1.6-j*.62,zw-3.7+j*.0+.27*(7-j)),(2*hb-1.6*j*.0,.64,.55+.54*(7-j)),0,M=FM,rnd=(j*.37)%1)
for sg in(-1,1):
    for j in range(5): B.box((sg*(hb-.4-j*.62),db/2,zw-3.7+.30*(5-j)),(.64,db,.55+.60*(5-j)),1 if j%2 else 0,M=FM,rnd=(j*.31)%1)
B.box((0,db/2,zw-3.95),(2*hb,db,.5),0,M=FM)
for i in range(26):
    l=rq.uniform(-hb+3,hb-3);y=rq.uniform(.9,3.6);z=zw-rq.uniform(.5,3.);s=rq.uniform(.22,.5);e=rq.choice([-1,1]);c=2 if i%3 else 3;B.tube([(l-e*s,y,z),(l-e*s*.5,y,z+.02),(l+e*s*.2,y,z),(l+e*s,y,z)],[.03*s,.24*s,.27*s,.05*s],7,c,M=FM,rnd=rq.random());B.add([(l-e*s*.9,y,z),(l-e*s*1.5,y,z+.24*s),(l-e*s*1.5,y,z-.24*s)],tris=[(0,1,2)],mat=c,M=FM)
for i in range(70):
    l,y=rq.uniform(-hb+.6,hb-.6),rq.uniform(1.0,db-.6)
    if abs(l)<hb-2.6 and y<db-2.6 and rq.random()<.8: continue
    q=rq.uniform(.14,.34);t_=np.linspace(.35,2*np.pi-.05,11);B.add(np.r_[[(l,y,zw+.035)],np.c_[l+q*np.cos(t_),y+q*np.sin(t_),0*t_+zw+.03]],tris=[(0,j,j+1) for j in range(1,11)],mat=4,M=FM,rnd=rq.random())
    if i%6==0: B.add([(l+.06*np.cos(k*.9)*(1+k%2),y+.06*np.sin(k*.9)*(1+k%2),zw+.06+.05*(k%2)) for k in range(7)]+[(l,y,zw+.05)],tris=[(7,k,(k+1)%7) for k in range(7)],mat=5,M=FM,rnd=.9)
for l,y in((-6.,4.2),(-3.2,6.1),(2.5,3.4),(5.4,5.8),(.4,7.6)):      # boys in the water
    K.lathe(B,FM@K.T(l,y,zw-.05),[(0,.36),(.09,.34),(.12,.24),(.10,.12),(.06,.06),(.10,.02),(.19,-.05),(.17,-.4)],12,6);K.lathe(B,FM@K.T(l,y+.02,zw-.05),[(0,.385),(.10,.36),(.128,.27),(.125,.22)],12,7);[B.tube([(l+e*.17,y,zw-.12),(l+e*.42,y-.25,zw+.02),(l+e*.5,y-.55,zw+.03)],[.05,.04,.03],6,6,M=FM) for e in(-1,1)]
B.out('in_well_under',[M_ws,M_wd,A.flat('in_carp',(.62,.19,.05),.35),A.flat('in_carp2',(.46,.44,.40),.35),A.flat('in_lilypad',(.055,.13,.035),.45),A.flat('in_lotus',(.72,.24,.36),.6),A.flat('in_boyskin',(.23,.115,.066),.5),A.flat('in_boyhair',(.012,.010,.009),.5)],cC)
B=A.Build()
for sg in(-1,1):
    for j in range(6): B.box((sg*(Y.WW-(NL-1)*SBK+1.6),1.,-Y.WH-2.6+j*.55),(3.2,2.,.53),1 if j%2 else 0,bev=.03)
for j in range(2): B.box((0,1.,-Y.WH-2.95-j*.5),(2*(Y.WW-(NL-1)*SBK)+6.,2.,.48),1-j,bev=.03)
fb=B.out('in_well_footing',[M_ws,M_wd],cC);co=np.empty(len(fb.data.vertices)*3,np.float32);fb.data.vertices.foreach_get('co',co);co=np.c_[co.reshape(-1,3),np.ones(len(co)//3)]@WX.T;fb.data.vertices.foreach_set('co',co[:,:3].astype(np.float32).ravel());fb.data.flip_normals();fb.data.update()
# ------------ older cities in the soil: broken brick walls, ring wells, pots, floors
B=A.Build();rw=random.Random(21)
def fpt(r,z,out=0.): n=-Y.m;c=r*Y.e/1.;return np.array([-r*math.sin(HALF)+n[0]*out,r*math.cos(HALF)+n[1]*out,z])
def inside(r,z): return bool(well_hole(np.array([r-1.]),np.array([z]))[0] or well_hole(np.array([r+1.]),np.array([z]))[0])
for z0,n,hm in((-3.6,11,1.6),(-8.2,13,2.6),(-12.6,12,2.2),(-17.8,11,3.2),(-23.4,10,2.2),(-29.5,7,2.6)):
    for i in range(n):
        r0=rw.uniform(612,790);Lw=rw.uniform(4,17);H=rw.uniform(.6,hm);
        if any(inside(r0+k*Lw/4,z0+H/2) for k in range(5)): continue
        tl=rw.gauss(0,.03);sd=rw.randrange(9999);stp=[rw.uniform(.45,1.) for _ in range(9)];top=lambda s_:H*stp[int(abs(s_)/1.7)%9]
        P,Q,rn=ST.masonry(lambda s,z,d:tuple(np.moveaxis(np.stack([-(r0+s)*math.sin(HALF)-Y.m[0]*(d-.95),(r0+s)*math.cos(HALF)-Y.m[1]*(d-.95),z0+z+s*tl],-1),-1,0)),Lw,H,h=(.085,.10),w=(.26,.36),gap=.022,depth=.7,bulge=.008,rough=.012,res=2,seed=sd,proud=.10,hole=lambda a,b,c,d:c>top(a));ST.add(B,P,Q,rn,0,flip=True,smooth=False)
for i in range(7):       # terracotta ring wells
    r0=rw.uniform(620,780);z0=rw.uniform(-9,-4)
    for j in range(rw.randint(6,13)):
        zz=z0-j*.52
        if inside(r0,zz): break
        c=fpt(r0,zz,-.55);K.lathe(B,K.T(*c),[(.62,0),(.66,.03),(.60,.08),(.60,.40),(.66,.46),(.62,.50),(.54,.48),(.54,.02),(.62,0)],24,1)
for i in range(60):      # pots
    r0=rw.gauss(700,45);z0=rw.choice([-4.9,-9.0,-12.8,-18.2,-23.6])+rw.uniform(-.7,.5);s=rw.uniform(.28,.62)
    if inside(r0,z0): continue
    c=fpt(r0,z0,-.75);M=K.T(*c)@np.array(Matrix.Rotation(rw.uniform(-1.4,1.4),4,Vector((*Y.e,0)))@Matrix.Rotation(rw.uniform(-.4,.4),4,Vector((*Y.m,0))));K.lathe(B,M,K.spl(np.array([(.02,0),(.55,.12),(.95,.55),(.85,.95),(.45,1.2),(.40,1.32),(.58,1.45),(.52,1.47),(.36,1.3)])*s,22),20,1)
g=A.mat('in_terracotta');p=g.obj();n=g.noise(p,4.,6,.6);M_tc=g.out(g.bsdf(g.mix((.37,.15,.075),(.21,.085,.05),n.ss(.35,.7))*g.map(g.attr('rnd'),0,1,.7,1.2),.88,g.bump(n,.02,.7)))
B.out('in_old_cities',[M_brick,M_tc],cC)
