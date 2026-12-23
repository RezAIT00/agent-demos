import bpy, json, math, random, numpy as np
import refuge_common as rc
from s2_util import *
from s2_params import *
from s2_hoses import Path, CL, frames
WHITE,YEL,CON,DARK,BARE,RUST,CHR,RUB,GREY="M_enamel_white","M_enamel_yellow","M_connector_yellow","M_steel_dark","M_steel_bare","M_rust_torn","M_chrome","M_rubber_black","M_rubber_grey"
def lerp(a,b,t): return a+(b-a)*t
def ss(x,a,b): x=min(1,max(0,(x-a)/(b-a))); return x*x*(3-2*x)
def tear(seed,n,amp,fine=.12):
    """irregular saw-tooth skyline fn(u) in about -amp..amp"""
    r=random.Random(seed); xs=[0.];hs=[]
    while xs[-1]<1: xs.append(xs[-1]+r.uniform(.35,1.7)/n)
    hi=r.random()<.5
    for _ in xs: hs.append(r.uniform(.25,1.)*(1 if hi else -1)); hi=not hi
    xs=np.array(xs);hs=np.array(hs); r2=random.Random(seed+99); xf=np.sort(np.array([r2.random() for _ in range(n*5)])); hf=np.array([r2.uniform(-1,1) for _ in xf])
    return lambda u: amp*(float(np.interp(u,xs,hs))+fine*2.2*float(np.interp(u,xf,hf)))
def ragged(seed,big=.045,mid=.022,cuts=2):
    """torn-edge profile: broad ridges, small teeth, a few deep V tears"""
    r=random.Random(seed); cu=[(r.uniform(.1,.9),r.uniform(.05,.13),r.uniform(.015,.035)) for _ in range(cuts)]
    teeth=tear(seed+7,16,1.,.25); o=seed*3.17
    def h(u):
        a=1-2*abs(noise.noise(Vector((u*3.1+o,o,0)))*1.6); b=abs(noise.noise(Vector((u*7.7-o,o,4)))*1.7)
        v=big*(a-.45)+mid*(b-.4)*1.6+.0085*teeth(u)+.004*noise.noise(Vector((u*70,o,9)))
        for c,d,w in cu: v-=d*max(0,1-abs(u-c-.01*math.sin(u*90))/w)**1.3
        return v
    return h
def wp(ph,z,inset=.02): p=math.radians(ph); return bowl(p,z,-inset)
CX,CY,AX,BY=0.0,0.05,0.30,0.23
def bowl(phi,z,off=0.):
    k=.80+.20*ss(z,.44,.70); return Vector((CX+(AX*k+off)*math.cos(phi),CY+(BY*k+off)*math.sin(phi),z))
CUTS=[(107.,.905,9.0,.24),(149.,.985,4.5,.12)]   # deep tears through both skins: phi, bottom z, half width deg, rise
def torn_wall(mb,ph0,ph1,z0,topf,seed,mat_,back,edge,off=0.,nu=150,nv=20,th=.0035,curl=.05,curl_len=.06,dent=.006,jag=(16,.05),front=False,bend=0.,rag=None,plan=None,span=None):
    """span = share of a 0.6 m wall, keeps dents, teeth and curls at one real size whatever the plate width"""
    span=span or (abs(ph1-ph0)/165 if plan is None else 1.); T=ragged(seed,*rag) if rag else tear(seed,*jag); P=[]; U=[i/(nu-1) for i in range(nu)]; sh=(seed*.37)%1; ue=[sh*(1-span)+u*span for u in U]
    C=lambda u:1.15*noise.noise(Vector((u*4.3,seed*1.7,2.)))+.35*noise.noise(Vector((u*11,seed*1.7,5.)))
    PH=[math.radians(lerp(ph0,ph1,u)) for u in U]; zb=[z0(u) if callable(z0) else z0 for u in U]; zt=[]
    for i,u in enumerate(U):
        z=topf(u)+T(ue[i])
        if rag and plan is None:
            for c_,zc,hw,ri in CUTS: z=min(z,zc+ri*(abs(math.degrees(PH[i])-c_+1.2*math.sin(ue[i]*37))/hw)**1.4+.006*math.sin(ue[i]*60+seed*2))
        zt.append(max(z,zb[i]+.02))
    zt=np.array(zt); k=max(1,int(nu*.022/(span*.62))); ker=np.hanning(2*k+3); zs=np.convolve(np.pad(zt,k+1,mode="edge"),ker/ker.sum(),mode="valid")
    for i,u in enumerate(U):
        ph=PH[i]; n=(Vector((math.cos(ph)/AX,math.sin(ph)/BY,0))).normalized()*(1 if front else -1)     # toward viewer side of sheet
        if plan: n=plan(u,zt[i])[1]
        c=curl*(.35+1.5*C(ue[i])); H=max(zs[i]-zb[i],.02); col=[]
        for j in range(nv):
            w=j/(nv-1); w=1-(1-w)**1.55; z=lerp(zb[i],zt[i],w); p=bowl(ph,z,off) if plan is None else plan(u,z)[0]; wb=min(1.25,(z-zb[i])/H)
            d=dent*fbm(ue[i]*7,z*9,seed,3)*(.3+ss(w,0,.4)); q=min(1.6,max(0,(z-(zs[i]-curl_len))/curl_len))
            p+=n*(d+c*q*q+bend*wb*wb); p.z-=abs(c)*.35*q**2.5
            col.append(p)
        P.append(col)
    mb.sheet(P,th,mat_,back,edge); return P
def fold(mb,P,u0,u1,L,turn,seed,nv=16,outer="M_steel_dark"):
    """bend a strip of sheet P (list of columns) over towards the viewer, starting at its torn rim"""
    N=len(P)-1; i0,i1=int(u0*N),int(u1*N); m=i1-i0; G=[]; r=random.Random(seed); jl=tear(seed+60,3,.07,.3); pk=r.uniform(.35,.65); zs=np.array([P[i][-2].z for i in range(max(0,i0-6),min(N,i1+6)+1)]); q_=max(3,m//3); zs=np.convolve(np.pad(np.array([zs[max(0,j-2):j+3].min() for j in range(len(zs))]),q_,mode='edge'),np.ones(2*q_+1)/(2*q_+1),mode='valid')[i0-max(0,i0-6):]
    for k in range(m+1):
        v=k/m; i=i0+k; b=min(P[i],key=lambda p:abs(p.z-zs[k])).copy(); b.z=zs[k]; t=(P[min(i+1,N)][-3]-P[max(i-1,0)][-3]); t.z=0; t.normalize(); n=Vector((t.y,-t.x,0)); up=Vector((0,0,1)); H=(1-.45*abs(v-pk))*(1+jl(v))*min(1,min(v,1-v)*9+.55); p=b+n*.0012; col=[]
        for j in range(nv):
            w=j/(nv-1); a=turn*2.0*(.86*ss(w,.0,.38)+.14*w)*(.90+.18*v); d=up*math.cos(a)+n*math.sin(a)+t*(v-.5)*-.12
            if j: p=p+d*(L*H/(nv-1))
            col.append(p+n*.004*fbm(v*3,w*3,seed,2)*w)
        G.append(col)
    mb.sheet(G,.0040,RUST,outer,RUST)
def cavity_shells(col):
    a=MB("S2_backwall")
    prof=lambda xs,hs:(lambda u: float(np.interp(u,xs,hs)))
    #      phi0 phi1  top profile            off    bend   curl  back
    plates=[(166,139,(1.00,1.07,1.10),0.,-.012,.016,RUST),(141,116,(1.13,1.10,1.12),.005,.012,.022,RUST),(118,97,(1.10,1.09,1.06),0.,-.022,-.012,RUST),(99,76,(1.02,1.04,1.06),.005,.012,.024,RUST),
            (78,59,(1.05,1.02,.90),-.001,-.020,-.018,RUST),(62,39,(.96,.93,.96),.005,.004,.018,RUST),(42,20,(.93,.88,.74),0.,-.016,.020,RUST)]
    for k,(p0,p1,t,of,bd,cu,bk) in enumerate(plates):
        torn_wall(a,p0,p1,.45,prof([0,.5,1],t),11+k*3,DARK,bk,RUST,off=of,nu=28,nv=38,curl=cu,curl_len=.055,bend=bd,rag=(.050,.030,2),dent=.007,th=.0036)
        for q in range(9):      # rivet row on each lap joint
            z=lerp(.53,min(t[0],.98)-.05,q/8); p=math.radians(p0-1.2); n=-Vector((math.cos(p)/AX,math.sin(p)/BY,0)).normalized(); w=((z-.45)/(t[0]-.45)); w=ss(w,0,1)
            pos=bowl(p,z,of)+n*(bd*w*w*.9+.001); a.lathe(pos,n,[(0,.0042),(.0012,.0040),(.0024,.0026),(.0028,.0008)],10,DARK,cap0=False)
    b=MB("S2_backwall_outer"); OUT=[]
    for k,(p0,p1,t,bd) in enumerate([(166,128,(1.08,1.12,1.08),.010),(126,92,(1.06,1.12,1.09),.014),(90,58,(1.10,1.02,.96),.012),(66,20,(.95,.95,.80),.010)]):
        OUT.append(torn_wall(b,p0,p1,.55,prof([0,.5,1],t),53+k*5,RUST,WHITE,RUST,off=.030,nu=38,nv=30,curl=-.030,curl_len=.08,bend=-bd,rag=(.050,.026,2),th=.0045))
    # far half of the chest shell: runs up behind the collar and down to the pelvis so the bowl belongs to the body
    def path(pts):
        c=spline([Vector((x,y,0)) for x,y in pts],60); 
        def f(u,z):
            q=u*59; k=min(int(q),58); p=c[k].lerp(c[k+1],q-k); t=(c[min(k+2,59)]-c[max(k-1,0)]).normalized(); n=Vector((t.y,-t.x,0)); p=p.copy(); p.z=z; return p+n*(-.018*math.sin((z-.2)*3.1)),n
        return f
    fl=MB("S2_flank")
    PL=path([(-.600,.215),(-.46,.212),(-.34,.208),(-.215,.232)]); PR=path([(.205,.245),(.30,.282),(.42,.312),(.56,.318),(.74,.300)])
    ztL=lambda u: 1.11+.075+(-.46-(-.60+.385*u))*.80+.030; ztR=prof([0,.14,.30,.45,.62,.80,1],[.93,.90,.80,.70,.625,.54,.40])
    FL=torn_wall(fl,0,0,lambda u: ztL(u)-.36,ztL,91,DARK,WHITE,RUST,nu=74,nv=26,curl=.020,curl_len=.05,rag=(.030,.022,3),plan=PL,th=.0042)
    FR=torn_wall(fl,0,0,.12,ztR,97,DARK,WHITE,RUST,nu=92,nv=46,curl=.024,curl_len=.06,rag=(.050,.028,4),plan=PR,th=.0042,bend=-.02)
    PR2=path([(.26,.255),(.36,.284),(.47,.300),(.62,.292)]); torn_wall(fl,0,0,.12,prof([0,.3,.6,1],[.70,.64,.50,.44]),103,RUST,DARK,RUST,nu=62,nv=30,curl=.030,curl_len=.06,rag=(.045,.030,2),plan=PR2,th=.003,bend=.012)
    for k,(u,zt) in enumerate(((.22,.97),(.44,.80),(.66,.60),(.88,.47))):       # frames of the far shell, ends snapped
        pa=[]
        for j in range(16):
            z=lerp(.14,zt,j/15); q_=max(0,(z-zt+.12)/.12); p,n=PR(u,z); t=Vector((-n.y,n.x,0)); c0=p+n*.004+t*(.03*q_*q_*(1 if k%2 else -1)); w=.018*(1-.4*q_); h=.016; pa.append([c0-t*w*1.7,c0-t*w,c0-t*w*.72+n*h,c0+t*w*.72+n*h,c0+t*w,c0+t*w*1.7])
        fl.sheet(pa[::-1],.0024,DARK,RUST,RUST)
        for j in range(5): p,n=PR(u,lerp(.2,zt-.14,j/4)); fl.bolt(p+n*.0185,n,.006,BARE if j%2 else RUST,ph=j)
    # pieces of outer skin folded over the edge, white side out: they continue the sheet's own columns
    fold(fl,OUT[0],.10,.60,.150,.98,1,outer=WHITE); fold(fl,OUT[3],.52,.90,.165,.95,3)
    fl.obj(col)
    c=MB("S2_backwall_flap")
    torn_wall(c,160,96,.52,prof([0,.2,.45,.7,1],[.90,.86,.80,.70,.58]),31,RUST,DARK,RUST,off=-.022,nu=44,nv=26,curl=.05,curl_len=.07,jag=(9,.045))
    torn_wall(c,62,26,.50,prof([0,.3,.7,1],[.60,.72,.70,.58]),37,RUST,DARK,RUST,off=-.020,nu=34,nv=20,curl=.045,curl_len=.06,jag=(8,.035))
    # near lip: outer white armour + inner dark layer, curled out to the camera
    d=MB("S2_nearlip")
    lipz=prof([0,.12,.3,.5,.7,.88,1],[.55,.515,.495,.49,.495,.505,.52])
    torn_wall(d,254,354,.10,lipz,41,WHITE,DARK,RUST,off=.012,nu=84,nv=34,curl=.030,curl_len=.05,jag=(15,.022),front=True,th=.005,bend=0.)
    for ph in range(259,349,9):      # belly armour: bolt row, seam strip, rubbed yellow band
        p=math.radians(ph); n=Vector((math.cos(p)/AX,math.sin(p)/BY,0)).normalized(); d.bolt(bowl(p,.405,.0125)+n*.003,n,.0062,BARE if ph%2 else RUST,ph=ph)
    d.sheet([[bowl(math.radians(q),z,.0155+(.0015 if 0<k<3 else 0)) for k,z in enumerate((.372,.375,.389,.392))] for q in range(256,350,4)],.003,DARK)
    torn_wall(d,258,352,.36,prof([0,.3,.6,1],[.53,.500,.485,.505]),43,RUST,RUST,RUST,off=-.012,nu=80,nv=16,curl=.022,curl_len=.05,jag=(19,.024),front=True,th=.003)
    torn_wall(d,260,335,.38,prof([0,.3,.6,1],[.50,.475,.47,.49]),47,DARK,DARK,RUST,off=-.034,nu=64,nv=12,curl=-.022,curl_len=.04,jag=(16,.018),front=True,th=.003)
    # floor dish
    e=MB("S2_floor"); P=[]
    for i in range(48):
        r=[]
        for j in range(9):
            q=j/8; ph=2*math.pi*i/48; p=bowl(ph,.455,.0); r.append(Vector((CX+(p.x-CX)*q,CY+(p.y-CY)*q,.425+.03*q*q+.004*fbm(p.x*q*14,p.y*q*14,3))))
        P.append(r)
    e.grid(P,DARK,cu=True)
    # wall stiffeners (pressed hat ribs) with bolts, inside the liner
    for k,ph in enumerate((158,134,119,92,70,47)):
        top=[1.03,1.05,.99,1.00,1.09,.93][k]; pa=[]; bn=[.10,-.07,-.09,.06,.13,-.10][k]
        for j in range(18):
            z=lerp(.50,top,j/17); q_=max(0,(z-.90)/.25); p=math.radians(ph+bn*110*q_*q_); n=-Vector((math.cos(p)/AX,math.sin(p)/BY,0)).normalized(); t=Vector((-n.y,n.x,0)); c0=bowl(p,z,-.006)+n*(bn*q_*1.2); w=.0115*(1-.75*max(0,(j-13)/4)**2*(.6+.4*math.sin(k*2.))); h=.011
            pa.append([c0-t*w*1.7,c0-t*w,c0-t*w*.72+n*h,c0+t*w*.72+n*h,c0+t*w,c0+t*w*1.7])
        a.sheet(pa[::-1],.0022,DARK,RUST,RUST)
        for j in range(5):
            z=lerp(.54,min(top,.93)-.03,j/4); p=math.radians(ph); n=-Vector((math.cos(p)/AX,math.sin(p)/BY,0)).normalized(); t=Vector((-n.y,n.x,0)); a.bolt(bowl(p,z,-.006)+n*.0125,n,.0052,BARE if (j+k)%3 else RUST,ph=j)
    for m in (a,b,c,d,e): m.obj(col)
E1=(Vector((-.62,-.02,1.24))-Vector((-.30,-.04,.98))); LC=E1.length; E1.normalize()
YD=(Vector((0,1,0))-E1*E1.y).normalized(); NC=YD.cross(E1)*-1
if NC.z<0: NC=-NC
def text_poly(col,txt,size,M,o,mat_,name,th=.0004):
    cu=bpy.data.curves.new(name,"FONT"); cu.body=txt; cu.size=size; cu.align_x="CENTER"; cu.align_y="CENTER"; cu.extrude=th/2; cu.resolution_u=3
    try: cu.font=bpy.data.fonts.load(r"C:/Windows/Fonts/bahnschrift.ttf",check_existing=True)
    except Exception: pass
    t=bpy.data.objects.new(name+"_t",cu); bpy.context.scene.collection.objects.link(t); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(t.evaluated_get(dg)); bpy.data.objects.remove(t)
    M4=M.to_4x4(); M4.translation=Vector(o); me.transform(M4); me.materials.clear(); me.materials.append(mat(mat_)); me.name=name; ob=bpy.data.objects.new(name,me); col.objects.link(ob); return ob
def collar(col):
    m=MB("S2_collar"); o=Vector((-.30,-.04,.98)); R3=Matrix((-E1,-YD if (-E1).cross(-YD).dot(NC)<0 else YD,NC)).transposed()   # local x = down the diagonal, z = outward
    X,Y,Z=R3.col[0].copy(),R3.col[1].copy(),R3.col[2].copy()
    def at(t,y,n): return o+E1*t+Y*y+Z*n
    m.box(at(LC/2-.01,0,-.034),(LC+.02,.246,.040),R3,DARK,.006); m.box(at(LC/2,0,-.006),(LC-.01,.222,.022),R3,RUST,.003)
    # white armour in two panels, chamfered
    for t0,t1 in ((0.004,.150),(.156,.300)): m.box(at((t0+t1)/2,0,.030),(t1-t0,.262,.050),R3,WHITE,.011,3)
    m.box(at(.075,0,.056),(.10,.15,.006),R3,WHITE,.003); m.box(at(.228,0,.056),(.09,.19,.006),R3,WHITE,.003)
    for t in (.012,.142,.164,.292):
        for y in (-.112,.112): m.bolt(at(t,y,.054),Z,.0055,BARE,ph=t*50)
    # camera-side skirt with slot vents
    ys=-.131 if Y.y>0 else .131; Yo=Y*(1 if ys>0 else -1)
    for k in range(5): m.box(at(.185+k*.021,ys*1.0,.028),(.009,.006,.028),R3,DARK,.002)
    for t in (.022,.136): m.bolt(at(t,ys,.020),Yo,.006,BARE,ph=t*70)
    for t in (.03,.12,.21,.30,.38): m.bolt(at(t,ys*.94,-.034),Yo,.0062,RUST if t>.2 else BARE,ph=t*40)
    # dark bolted plate near the top end
    m.box(at(.352,0,.018),(.100,.250,.060),R3,DARK,.008); m.box(at(.352,0,.052),(.088,.210,.012),R3,DARK,.004)
    for t in (.320,.384):
        for y in (-.085,-.028,.028,.085): m.bolt(at(t,y,.058),Z,.0075,BARE,ph=y*90)
    # lower end: socket ring that takes the connector, two lugs
    for y in (-.095,.095): m.box(at(-.012,y,.0),(.040,.030,.070),R3,DARK,.006); m.bolt(at(-.034,y,.0),-E1,.008,BARE)
    # lower inner web down to the bowl wall (closes the gap behind the connector)
    m.box(at(.06,.07 if Y.y>0 else -.07,-.09),(.16,.012,.12),R3,DARK,.003)
    ob=m.obj(col)
    M=Matrix((X,Yo.cross(X)*(1 if (Yo.cross(X)).z>0 else -1),Yo)).transposed()
    text_poly(col,"LIFT  HERE",.0258,M,at(.079,ys*1.0042,.031),"M_decal_black","S2_collar_text")
    return at
def shard(mb,o,d,side,L,w,seed,mat_,curl,th=.0024,nu=16,nv=9,back=None,twist=.5,spikes=2,petal=0.):
    """torn plate: straight base of width w, jagged spiky far edge, bends as one sheet"""
    d=Vector(d).normalized(); side=(Vector(side)-d*Vector(side).dot(d)).normalized(); n=d.cross(side); r=random.Random(seed)
    nv=max(nv,spikes*6+1); pk=[(r.uniform(.05,.95),r.uniform(.55,1.),r.uniform(.10,.26)) for _ in range(spikes)]; pk[0]=(r.uniform(.3,.7),1.,r.uniform(.22,.34)); jl=tear(seed,7,.10); P=[]; tw=r.uniform(-twist,twist); fold=r.uniform(-.5,.5); fx=r.uniform(.3,.7)
    for j in range(nv):
        v=j/(nv-1); H=max(.16+.10*r.random(),max(h*max(0,1-abs(v-c)/k)**.85 for c,h,k in pk)); H*=(1+jl(v)); H=lerp(H,max(.2,(1-abs(2*v-1)**2.6)**.7*(.90+1.5*jl(v)+.10*math.sin(v*9+seed))),petal); col=[]; p=Vector(o)+side*(v-.5)*w; 
        for i in range(nu):
            u=i/(nu-1); a=curl*(u*H)**1.6*1.9; dd=(d*math.cos(a)+n*math.sin(a)); a2=tw*u*H
            if i: p=p+(dd+side*(-(v-.5)*.35*u)).normalized()*(L*H/(nu-1))
            col.append(p+n*(abs(v-fx)*fold*w*.5*(.3+u)+ (v-.5)*w*math.sin(a2)+.005*fbm(v*3,u*H*4,seed,3)))
        P.append(col)
    mb.sheet(P,th,mat_,back or mat_,RUST)
def burst(col,at):
    m=MB("S2_burst"); r=random.Random(12); base=Vector((-.585,.0,1.255)); tip=Vector((-.36,.05,1.46)); ax=(tip-base).normalized(); out=ax.cross(YD)
    if out.z<0: out=-out        # up-left side of the burst
    #     y     along  ang   yaw   length width curl  mat   back  spikes      ang = fan angle in the picture plane, + = towards the head
    rows=[(-.120,-.030, -40,  .25, .205, .110,  .38, WHITE,RUST ,3),(-.112, .030,  -2, -.20, .240, .125, -.32, WHITE,RUST ,3),(-.070,-.030, -50, -.30, .180, .100,  .25, RUST ,DARK ,2),
          (-.060, .000, -18,  .30, .255, .120,  .28, RUST ,DARK ,3),(-.045, .050,  10, -.35, .190, .100, -.45, DARK ,RUST ,2),(-.010,-.030, -40,  .20, .230, .110,  .30, DARK ,RUST ,3),
          ( .015, .030,   0,  .40, .250, .110, -.35, RUST ,RUST ,3),( .060,-.020, -30, -.30, .255, .115,  .30, RUST ,DARK ,3),( .095, .035,   6,  .25, .215, .115, -.45, WHITE,RUST ,3),( .080,-.030, -54,  .20, .190, .100, -.25, DARK ,RUST ,2)]
    def fit(o,d,L):      # keep the outline of the face free: nothing above z 1.41 left of x -0.42
        d=d.normalized()
        while L>.06 and any((o+d*L*q).z>1.378 and (o+d*L*q).x<-.415 for q in (.6,.8,1.)): L-=.006
        return L
    P2=(E1-ax*E1.dot(ax)).normalized()
    for k,(y,al,ang,yaw,L,w,cu,mt,bk,sp) in enumerate(rows):
        a=math.radians(ang); d=ax*math.cos(a)+P2*math.sin(a)+YD*(y*1.1); sd=P2*math.cos(a)-ax*math.sin(a)+YD*yaw
        o=base+YD*y+P2*al*.75-ax*.030; shard(m,o,d,sd,fit(o,d,L+.03),w*1.12,300+k,bk,cu,back=mt,spikes=sp,twist=.35,nu=20,nv=22,petal=(.75,.62,.85,.35,.7,.8,.3,.7,.6,.8)[k],th=.0026 if mt!=WHITE else .0044)
    # splinters
    for k in range(6):
        y=r.uniform(-.10,.10); o=base+YD*y+P2*r.uniform(-.05,.03); d=ax-P2*r.uniform(-.1,1.)+YD*y*2; shard(m,o,d,P2+YD*r.uniform(-.8,.8),fit(o,d,r.uniform(.12,.24)),r.uniform(.016,.030),400+k,RUST,r.uniform(-.5,.5),spikes=1,twist=1.2)
    m.box(base-ax*.004+NC*-.006,(.050,.235,.085),Matrix((E1,YD,NC)).transposed(),DARK,.010)
    m.obj(col)
    w=MB("S2_burst_wires"); hues=[RUB,GREY,"M_hose_orange",RUB,RUB,GREY]
    ends=[((-.405,-.115,1.370),(-.310,-.145,1.405),(-.250,-.150,1.335)),((-.395,-.050,1.430),(-.325,-.060,1.492),(-.262,-.055,1.455)),((-.430,.060,1.350),(-.345,.080,1.372),(-.300,.080,1.300)),((-.385,.000,1.425),(-.352,-.005,1.500),(-.372,-.010,1.548))]
    for k,q in enumerate(ends):
        p0=base+YD*lerp(-.07,.07,(k*3%4)/3); kink=random.Random(k+20); pts=[p0,p0+ax*.07]+[Vector(x) for x in q]; c=spline(pts,40)
        c=[p+Vector((math.sin(i*.42+k),math.sin(i*.3+k*2)*.6,math.cos(i*.37+k)))*.0040*(i/39) for i,p in enumerate(c)]
        rr=[.0046,.0030,.0036,.0052,.0026][k]; w.tube(c[:-3],rr,10,hues[k]); T=(c[-3]-c[-6]).normalized()
        for z_ in range(6): a=z_*1.047; e=[c[-4]+T*(i*.0042)+Vector((math.cos(a),math.sin(a),math.sin(a*2)))*(rr*.45+.0010*i*i*.30) for i in range(6)]; w.tube(e,.00055,5,"S2_copper")
    w.obj(col)
def connector(col):
    P=Path(CL["main"]); T0=Vector(P.at(np.array([.012]))[0]-P.at(np.array([0.]))[0]).normalized(); o=Vector(P.at(np.array([0.]))[0]); m=MB("CONNECTOR")
    N=(Vector((0,0,1))-T0*T0.z).normalized(); C=T0.cross(N); L_=lambda t:o+T0*t
    def lat(prof,mt,seg=48,**k): m.lathe(o,T0,prof,seg,mt,**k)
    lat([(-.100,.030),(-.100,.036),(-.078,.036),(-.076,.040)],DARK)
    lat([(-.078,.043),(-.074,.0475),(-.030,.0475),(-.028,.0455),(-.024,.0455),(-.022,.0475),(.014,.0475),(.018,.0455),(.024,.0455),(.026,.0475),(.038,.0475),(.043,.0435),(.043,.034)],CON,cap1=False)
    # two hex clamp rings with bevels, bolts on flats
    M=frame(T0); ph0=math.atan2(C.dot(M.col[1]),C.dot(M.col[0]))
    for t0,t1,r in ((-.064,-.040,.0560),(.004,.030,.0575)):
        m.lathe(o,T0,[(t0,r-.0075),(t0+.0025,r-.0012),(t0+.004,r),(t1-.004,r),(t1-.0025,r-.0012),(t1,r-.0075)],6,CON,sides=6,phase=ph0+math.pi/6,cap0=False,cap1=False)
        for k in range(6):
            a=ph0+k*math.pi/3; d=M.col[0]*math.cos(a)+M.col[1]*math.sin(a); side=T0.cross(d)
            for q in ((-.015,.015) if k in(0,) else (0,)): m.bolt(L_((t0+t1)/2)+d*(r*math.cos(math.pi/6))+side*q,d,.0052 if q else .0062,DARK if k%2 else BARE,ph=k)
    # clamp split with ears and a through bolt, upper camera side
    d=(C*.35+N*.94).normalized(); side=T0.cross(d)
    for sg in (-1,1): m.box(L_(.017)+d*.0615+side*sg*.0062,(.0065,.020,.024),Matrix((side,d,T0)).transposed(),CON,.0015)
    m.bolt(L_(.017)+d*.064+side*.0095,side,.0048,BARE); m.bolt(L_(.017)+d*.064-side*.0095,-side,.0048,BARE)
    # decal pad facing the camera
    X=-T0; Yp=C.cross(X); Mp=Matrix((X,Yp,C)).transposed(); pc=L_(-.018)+C*.0475
    m.box(pc-C*.002,(.038,.046,.010),Mp,CON,.0025,3)
    for sx in (-1,1):
        for sy in (-1,1): m.bolt(pc+X*sx*.0145+Yp*sy*.0185+C*.0028,C,.0021,DARK,washer=False)
    bolt_=[(.35,1.),(-.42,.02),(-.02,.06),(-.30,-1.),(.46,.20),(.06,.16)]; s=.0155
    u2=Vector((0,0,1)); yy=(u2-C*u2.dot(C)).normalized(); xx=yy.cross(C); Md=Matrix((xx,yy,C)).transposed()
    m.prism([(x*s*.8,y*s) for x,y in bolt_],Md,pc+C*.00305,.0004,"M_decal_black",0)
    # rubber gland following the hose axis
    c=P.at(np.linspace(.036,.092,30)); n=len(c); rr=[]
    for i in range(n):
        u=i/(n-1); base=lerp(.0425,.0332,u**.8); rr.append(base+.0022*max(0,math.sin(u*math.pi*2*4.5))**.6*(1-u*.4) if u<.93 else base*(1-(u-.93)*.3))
    m.tube([Vector(x) for x in c],rr,48,RUB,cap=False)
    # side fittings for the orange hose and the black cable
    for key,r0,mt in (("orange",rc.HOSE_ORANGE_R,DARK),("cable",rc.CABLE_BLACK_R,DARK)):
        Q=Path(CL[key]); q=Q.at(np.linspace(0,.05,12)); d=Vector(q[3]-q[0]).normalized(); q0=Vector(q[0])
        m.lathe(q0-d*.045,d,[(0,r0*1.0),(0,r0*1.35),(.030,r0*1.35),(.031,r0*1.15)],24,CON if key=="orange" else DARK); m.lathe(q0-d*.014,d,[(0,r0*1.75),(.002,r0*1.9),(.013,r0*1.9),(.015,r0*1.75)],6,BARE if key=="orange" else DARK,sides=6)
        m.tube([Vector(x) for x in q[:9]],[r0*1.55,r0*1.5,r0*1.42,r0*1.45,r0*1.3,r0*1.33,r0*1.2,r0*1.18,r0*1.06],24,RUB,cap=False)
    m.obj(col)
def mat_bolt():
    m=bpy.data.materials.new("S2_bolt_wet_rust"); t=NT(m); g=t.n("ShaderNodeNewGeometry"); p=g.outputs["Position"]
    nL=t.noise(p,90.,5.,.62); nM=t.noise(p,420.,5.,.65); nF=t.noise(p,1900.,3.,.6); pit=t.n("ShaderNodeTexVoronoi"); t.put(pit.inputs["Vector"],p); pit.inputs["Scale"].default_value=620.
    c=t.mix(t.ss(nL,.35,.65),(.055,.018,.008),(.20,.062,.014)); c=t.mix(t.mul(t.ss(nM,.50,.68),.8),c,(.36,.125,.024)); c=t.mix(t.mul(t.ss(nM,.46,.32),.8),c,(.018,.010,.008))
    c=t.mix(t.mul(t.ss(t.noise(p,160.,3.,.5),.60,.68),.7),c,(.10,.098,.095))
    h=t.add(t.mul(nM,1.),t.add(t.mul(nF,.35),t.mul(t.ss(pit.outputs[0],.0,.5),.5))); wet=t.ss(t.noise(p,130.,3.,.5),.30,.52)
    t.out(c,t.fmix(wet,.62,.16),t.bump(h,1.,.0007),spec=.5,coat=t.mul(wet,1.),coat_r=.04,coat_n=t.bump(t.add(t.mul(nL,1.5),t.mul(nM,.5)),1.,.0005)); return m
def bolt_drip(col):
    mat_bolt(); B="S2_bolt_wet_rust"; m=MB("BOLT_drip"); ax=Vector((.035,-.075,-1)).normalized(); M=frame(ax); n=72; AF=.0100
    def hexr(a,r,k):  # k 0 circle .. 1 hex
        q=((a+math.pi/6)%(math.pi/3))-math.pi/6; hx=min(r/math.cos(q),r*1.142); return r*(1-k)+hx*k
    prof=[(0,.0142,0),(.0006,.0150,0),(.0022,.0150,0),(.0030,.0142,0),(.0031,.0102,1),(.0036,AF,1),(.0060,AF,1),(.0086,AF,1),(.0106,AF,1),(.0114,AF*.985,.80),(.0118,AF*.955,.32),(.0121,AF*.90,0),(.0126,AF*.60,0),(.0131,AF*.34,0),(.01330,AF*.12,0)]
    P=[]
    for z,r,k in prof:
        row=[]
        for i in range(n):
            a=2*math.pi*i/n; rr=hexr(a,r,k); q=M@Vector((rr*math.cos(a+.22),rr*math.sin(a+.22),z)); q+=M@Vector((math.cos(a),math.sin(a),.4))*(.00016*fbm(q.x*260,q.y*260+q.z*200,3,3)); row.append(q)
        P.append(row)
    low=min((q for r in P for q in r),key=lambda q:q.z); sh=Vector(rc.BOLT_TIP)-low; P=[[q+sh for q in r] for r in P]; org=sh
    m.grid(P,B,cv=True,flip=True); m.s=None
    cap=P[-1]; b=len(m.v); m.v.append(tuple(sum(cap,Vector())/n)); st=b-n; k=m.mi(B)
    for i in range(0,n,2): m.f.append((st+i,st+(i+1)%n,st+(i+2)%n,b)); m.m.append(k)
    # broken strut: C-channel from the collar's lower end, over the hose, torn past the bolt
    top=org-ax*0.0; up=-ax
    path=[Vector((-.345,-.035,1.045)),Vector((-.300,-.037,1.034)),Vector((-.255,-.034,1.012)),Vector((-.222,-.028,.990)),Vector((-.196,-.022,.9775)),org.copy(),org+Vector((.022,.004,.0022)),org+Vector((.045,.008,.007))]
    q=np.array(path); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; N=46; u=np.linspace(0,s[-1],N)
    from numpy import interp
    c=np.stack([interp(u,s,q[:,k]) for k in range(3)],1)
    for _ in range(3): c[1:-1]=(c[:-2]+c[1:-1]*2+c[2:])/4
    T,_,_=frames(c); sec=[(-.0165,.0125),(-.0165,.006),(-.0165,.0015),(-.014,0),(-.007,0),(0,0),(.007,0),(.014,0),(.0165,.0015),(.0165,.006),(.0165,.0125)]; te=tear(77,9,.007); G=[]
    for i in range(N):
        t=Vector(T[i]); w=Vector((0,1,0)); w=(w-t*w.dot(t)).normalized(); nn=t.cross(w)*-1; nn=nn if nn.z>0 else -nn; row=[]
        for j,(a,h) in enumerate(sec):
            e=ss(i,N-9,N-1); pp=Vector(c[i])+w*a+nn*h*(1-.35*e)+t*(te(j/10)*e*1.7)+nn*(.004*e*math.sin(j*1.7))+Vector((0,0,1))*.0005*fbm(i*.35,j*.6,9,2); row.append(pp)
        G.append(row)
    m.sheet(G,-.0032,B,B,B)
    # nut on top and collar foot plate
    m.lathe(org+up*.0035,up,[(0,.0098),(.007,.0098),(.0082,.0086)],6,B,sides=6); m.lathe(org+up*.011,up,[(0,.0054),(.006,.0054),(.007,.0045)],20,B)
    m.box(Vector((-.335,-.035,1.052)),(.060,.052,.008),(0,32,0),DARK,.002); m.bolt(Vector((-.325,-.050,1.050)),(.5,0,.85),.005,BARE); m.bolt(Vector((-.325,-.020,1.050)),(.5,0,.85),.005,BARE)
    o=m.obj(col,angle=32); o["tip"]=list(rc.BOLT_TIP); return o
def mat_amber():
    m=bpy.data.materials.new("M_amber_glass"); t=NT(m); v=t.value("S2_amber"); rc.drive(v.outputs[0],"default_value","amber"); lw=t.n("ShaderNodeLayerWeight"); lw.inputs[0].default_value=.45
    g=t.n("ShaderNodeNewGeometry"); d=t.noise(g.outputs["Position"],150.,3.,.6); fc=t.sub(1.,lw.outputs[1]); core=t.math("POWER",t.mx(fc,0.),5.)
    t.out(t.mix(d,(.16,.050,.008),(.30,.105,.016)),t.ss(d,.4,.7,.12,.45),spec=.6,emi=t.mix(core,(1.,.17,.012),(1.,.40,.085)),emi_s=t.mul(t.mul(v.outputs[0],t.ss(d,.25,.6,.6,1.)),t.add(.9,t.mul(core,3.6)))); return m
def lamp(col):
    mat_amber(); m=MB("AMBER_lamp"); c=Vector(rc.AMBER_POS); up=Vector((.05,-.10,1)).normalized(); r=.0195; h=.054; A=lambda z:c+up*z
    m.lathe(A(-h/2),up,[(0,.002),(.0015,r*.55),(.005,r*.86),(.011,r),(h-.006,r),(h,r*.96)],32,"M_amber_glass")
    m.lathe(A(h/2-.001),up,[(0,r*1.05),(0,r*1.32),(.004,r*1.38),(.010,r*1.38),(.013,r*1.15),(.016,r*1.15),(.018,r*.95),(.026,r*.62),(.034,r*.5),(.036,r*.40)],32,DARK)
    M=frame(up)
    for k in range(8):
        a=k*math.pi/4+.2; d=M.col[0]*math.cos(a)+M.col[1]*math.sin(a); pts=[A(h/2+.004)+d*r*1.34]+[A(lerp(h/2,-h/2+.004,i/7))+d*r*1.36 for i in range(8)]+[A(-h/2-.006)+d*r*1.10,A(-h/2-.012)+d*r*.62,A(-h/2-.014)+d*r*.16]; m.tube(pts,.00125,8,BARE)
    for z,q in ((h*.22,1.36),(-h*.16,1.36),(-h/2-.012,.62)):
        m.grid([[A(z)+(M.col[0]*math.cos(a)+M.col[1]*math.sin(a))*(r*q+.0013*math.cos(b))+up*.0013*math.sin(b) for b in [k*math.pi/4 for k in range(8)]] for a in [i*2*math.pi/32 for i in range(32)]],BARE,cu=True,cv=True)
    # wall bracket
    m.box((c.x+.003,.268,c.z+.050),(.050,.020,.060),(0,4,0),DARK,.004); m.tube([(c.x+.003,.262,c.z+.052),(c.x+.003,.240,c.z+.060),(c.x+.002,.215,c.z+.067),A(h/2+.031)],.0065,14,DARK)
    for x in(-.017,.020):
        for z in (.028,.073): m.bolt((c.x+x,.258,c.z+z),(0,-1,0),.0042,BARE)
    pts=[A(h/2+.032)+Vector((.004,.003,.0)),(c.x+.030,.225,c.z+.095),(c.x+.055,.250,c.z+.080),(c.x+.075,.255,c.z+.030),(c.x+.085,.250,c.z-.060),(c.x+.080,.24,c.z-.16)]; m.tube(spline(pts,30),.0036,10,RUB)
    return m.obj(col)
def spline(p,n):
    p=[Vector(x) for x in p]; q=[p[0]*2-p[1]]+p+[p[-1]*2-p[-2]]; out=[]
    for i in range(n):
        t=i/(n-1)*(len(p)-1); k=min(int(t),len(p)-2); t-=k; a,b,c,d=q[k:k+4]; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-3*c+d-a)*t**3))
    return out
def gear(m,c,n,R0,teeth,th,mt):
    M=frame(n); c=Vector(c); P=[]; N=teeth*4
    prof=[(0,.16,0),(0,.62,0),(.25,.66,0),(.25,.84,0),(0,.87,0),(0,1.,1),(1,1.,1),(1,.87,0),(.75,.84,0),(.75,.66,0),(1,.62,0),(1,.16,0)]
    for z,r,k in prof:
        row=[]
        for i in range(N):
            q=i%4; f=(1.13 if q in(1,2) else .94) if k else 1.; a=2*math.pi*(i+(.18 if q==1 else -.18 if q==2 else 0))/N; row.append(c+M@Vector((R0*r*f*math.cos(a),R0*r*f*math.sin(a),z*th)))
        P.append(row)
    m.grid(P,mt,cv=True,flip=True); m.lathe(c-M.col[2]*th*.5,n,[(0,R0*.24),(th*1.9,R0*.24),(th*2.1,R0*.20)],24,DARK)
    for k in range(5): a=k*2*math.pi/5; m.bolt(c+M@Vector((R0*.42*math.cos(a),R0*.42*math.sin(a),th)),n,R0*.075,BARE,ph=k)
def actuator(m,a,b,r,frac=.6):
    a,b=Vector(a),Vector(b); d=(b-a).normalized(); L=(b-a).length; l1=L*frac
    m.lathe(a,d,[(0,r*.7),(.002,r*1.12),(.016,r*1.12),(.018,r),(l1-.02,r),(l1-.018,r*1.15),(l1-.004,r*1.15),(l1,r*.95),(l1+.003,r*.6)],28,DARK); m.lathe(a+d*l1,d,[(0,r*.42),(L-l1,r*.42)],20,CHR)
    for z in (.03,.045,l1-.045): m.lathe(a+d*z,d,[(0,r*1.0),(.001,r*1.06),(.005,r*1.06),(.006,r)],28,BARE,cap0=False,cap1=False)
    y=d.cross(Vector((0,1,0))).normalized(); Mx=Matrix((y,d.cross(y),d)).transposed(); m.box(b,(r*1.5,r*1.2,r*1.8),Mx,DARK,r*.2); m.bolt(b-Vector((0,r*.6,0)),(0,-1,0),r*.42,BARE); m.box(a-d*r*.4,(r*1.7,r*1.3,r*1.6),Mx,DARK,r*.2)
    n=Vector((0,-1,0)); m.tube(spline([a+d*.02+n*r,a+d*.02+n*(r+.012),a+d*l1*.5+n*(r+.014)+y*.01,a+d*(l1-.012)+n*(r+.010),a+d*(l1-.012)+n*r],20),.0032,8,BARE)
def machinery(col):
    m=MB("S2_machinery"); r=random.Random(3)
    # finned motor housing low at the back
    prof=[(0,.030),(.002,.046),(.016,.046)]
    for k in range(11): z=.020+k*.0165; prof+=[(z,.044),(z+.001,.060),(z+.007,.060),(z+.008,.044)]
    prof+=[(.208,.044),(.210,.050),(.232,.050),(.236,.044),(.238,.018),(.252,.018)]; m.lathe((-.215,.195,.565),(1,.05,-.03),prof,40,DARK)
    m.box((-.10,.195,.635),(.075,.055,.030),(0,2,0),DARK,.005); [m.bolt((-.128+.056*(k%2),.175+.04*(k//2),.650),(0,0,1),.004,BARE) for k in range(4)]
    gear(m,(-.150,.232,.775),(.12,-1,.10),.060,26,.013,DARK); gear(m,(-.072,.240,.728),(.12,-1,.10),.030,13,.013,DARK); m.lathe((-.150,.275,.775),(0,-1,0),[(0,.075),(.018,.075),(.022,.070)],36,DARK)
    actuator(m,(.235,.175,.545),(.150,.225,.885),.021); actuator(m,wp(152,.60,.035),wp(141,.885,.030),.017,.55); actuator(m,wp(22,.53,.035),wp(33,.80,.028),.012,.6)
    # ribbed bellows + pipes
    pf=[]; 
    for k in range(13): pf+=[(k*.009,.0165),(k*.009+.0045,.0225)]
    m.lathe((.075,.225,.50),(-.05,.05,1),pf,26,RUB); m.lathe((.075,.225,.495),(-.05,.05,1),[(-.02,.027),(.006,.027),(.008,.022)],26,BARE); m.lathe((.0695,.2305,.615),(-.05,.05,1),[(0,.025),(.012,.025),(.014,.012),(.045,.012)],24,DARK)
    # valve block / electronics box with ports
    m.box((-.005,.262,.895),(.110,.045,.075),(3,-3,0),DARK,.005); m.box((-.005,.238,.895),(.094,.010,.060),(3,-3,0),DARK,.003)
    for k,(x,z,q) in enumerate(((-.041,.905,.0085),(-.041,.878,.0060),(-.014,.884,.0095),(.016,.905,.0060),(.031,.880,.0080))):
        m.lathe((x,.236,z),(0,-1,.1),[(0,q),(.006,q),(.007,q*.76),(.014,q*.76)],16,BARE if k%2 else DARK)
        if k in (0,1,4): m.tube(spline([(x,.224,z),(x-.004,.205,z-.008),(x-.012-.01*k,.207,z-.05),(x-.03+.02*k,.238,z-.11),(x-.06+.05*k,.250,z-.19)],24),q*.5,10,[RUB,GREY,RUB,RUB,RUB][k])
    m.tube(spline([(-.014,.224,.884),(-.012,.196,.878),(-.004,.190,.850),(-.016,.193,.829)],16),.0048,10,"M_hose_orange")
    for x in (-.044,.036):
        for z in (.872,.920): m.bolt((x,.233,z),(0,-1,0),.0038,BARE)
    # cable looms along the wall, with ties
    def loom(pts,n,rw,rad,seed):
        q=random.Random(seed); c=spline(pts,44); T,N,C=frames(np.array([tuple(p) for p in c]))
        for k in range(n):
            a=2*math.pi*k/max(1,n-1); rr=rad if k else 0; ph=q.uniform(0,6); w=[c[i]+Vector(N[i])*(rr*math.cos(a+i*.045))+Vector(C[i])*(rr*math.sin(a+i*.045))+Vector((0,0,1))*.0016*math.sin(i*.35+ph) for i in range(44)]; m.tube(w,rw,8,[RUB,GREY,RUB,"M_hose_orange",RUB,GREY,RUB][k%7])
        for i in range(5,42,9): m.lathe(c[i]-Vector(T[i])*.004,Vector(T[i]),[(0,rad+rw*.9),(.001,rad+rw*1.35),(.007,rad+rw*1.35),(.008,rad+rw*.9)],16,DARK,cap0=False,cap1=False)
    loom([wp(166,.985,.0),wp(152,.950,.018),wp(128,.915,.018),wp(100,.965,.020),wp(74,.950,.018),wp(48,.865,.020),wp(36,.74,.022),wp(40,.60,.035),(.17,.15,.47)],7,.0043,.0088,1)
    loom([wp(146,.975,.012),wp(134,.86,.016),wp(138,.72,.018),wp(130,.62,.03),(-.15,.15,.50)],6,.0036,.0072,2); loom([wp(66,.950,.016),wp(70,.84,.016),wp(63,.71,.018),wp(56,.60,.03),(.13,.16,.48)],7,.0038,.0078,3)
    # perforated cross beam behind the nest, snapped at the right end
    o=Vector((-.185,.232,.668)); ux=Vector((1,.03,.045)).normalized(); uz=Vector((0,0,1)); uy=ux.cross(uz); cell=.036; nx=9
    for f_,fl in ((0,False),(.004,True)):
        for i in range(nx):
            cc=o+ux*(i+.5)*cell+uy*f_; ring=[]; sq=[]
            for q in range(16):
                a=q*math.pi/8; c_,s_=math.cos(a),math.sin(a); k=.5*cell/max(abs(c_),abs(s_)); ring.append(cc+(ux*c_+uz*s_)*.0105); sq.append(cc+(ux*c_*k+uz*s_*k*(1.0 if i<nx-1 else .8)))
            m.grid([sq,ring],DARK,cv=True,flip=fl)
            if not fl: m.grid([ring,[p+uy*.004 for p in ring]],RUST,cv=True)
    for z in (-.5,.5): m.box(o+ux*cell*nx/2+uz*cell*z+uy*-.006,(cell*nx,.018,.003),Matrix((ux,-uy,uz)).transposed(),DARK,.001)
    # right-hand pressure bottle with straps, half hidden
    d=Vector((.06,.02,1)).normalized(); q0=Vector((.215,.205,.60)); m.lathe(q0,d,[(0,.012),(.004,.024),(.014,.032),(.026,.034),(.150,.034),(.164,.031),(.174,.022),(.180,.012),(.196,.012),(.198,.008)],32,DARK)
    for z in (.045,.125): m.lathe(q0+d*z,d,[(0,.034),(.001,.0365),(.013,.0365),(.014,.034)],32,DARK,cap0=False,cap1=False)
    # floor clutter: pipes, brackets, shaft
    m.lathe((-.16,.03,.475),(1,.12,.02),[(0,.012),(.34,.012)],20,DARK); m.lathe((-.20,-.03,.468),(1,.30,.0),[(0,.017),(.02,.017),(.021,.010),(.22,.010)],20,BARE)
    for k in range(7): x=r.uniform(-.2,.2); y=r.uniform(-.06,.16); m.box((x,y,.462),(r.uniform(.03,.08),r.uniform(.02,.05),r.uniform(.012,.03)),(r.uniform(-15,15),r.uniform(-15,15),r.uniform(0,90)),DARK if k%2 else RUST,.003)
    m.obj(col)
def torso(col):
    """dark hull behind the ribs, between shoulder box and bowl; belongs to nobody else"""
    m=MB("S2_torso"); A=math.radians(40); ex=Vector((math.cos(A),0,-math.sin(A))); ez=Vector((math.sin(A),0,math.cos(A))); ey=Vector((0,1,0)); M=Matrix((ex,ey,ez)).transposed(); c=Vector((-.64,.10,.97))
    at=lambda x,y,z:c+ex*x+ey*y+ez*z
    m.box(at(-.03,.02,-.02),(.62,.34,.30),M,DARK,.02)
    for k in range(6): x=-.31+k*.115; m.box(at(x,.0,-.02),(.022,.43,.345),M,DARK,.008); [m.bolt(at(x,-.215,z),(0,-1,0),.0062,BARE if (k+j)%3 else RUST,ph=j+k) for j,z in enumerate((-.15,-.05,.05,.12))]
    for z in (-.135,.0,.125): m.box(at(-.02,-.185,z),(.60,.022,.026),M,DARK,.005)
    for k in range(5): x=-.2525+k*.115; m.box(at(x,-.155,-.066),(.082,.016,.10),M,DARK,.006); m.box(at(x,-.155,.062),(.082,.016,.095),M,RUST if k in(1,3) else DARK,.006)
    m.lathe(at(-.30,-.165,.07),ex,[(0,.012),(.55,.012)],16,BARE); m.lathe(at(-.30,-.170,-.085),ex,[(0,.009),(.58,.009)],16,RUB)
    m.obj(col)
TORSO=False
def build(col):
    for n,c,r,me in (("S2_copper",(.42,.19,.09),.4,.9),("M_hose_orange",(.42,.11,.015),.5,0)): rc.placeholder_material(n,c,r,me)
    cavity_shells(col); at=collar(col); burst(col,at); connector(col); bolt_drip(col); lamp(col); machinery(col)
    if TORSO: torso(col)
