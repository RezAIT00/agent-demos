"""PROPS master build.  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/PROPS/build.py -- [out.blend] [--only table,door,...]"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from h import *;import plan as LV
av=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [];OUT=next((a for a in av if a.endswith(".blend")),"work/PROPS/test.blend");ONLY=av[av.index("--only")+1].split(",") if "--only" in av else None
random.seed(11);RN=np.random.default_rng(11);COL=start();sin,cos,pi=math.sin,math.cos,math.pi
TB=LV.TABLE;TF=T(TB["x"],TB["y"],TB["top"],TB["rot"]);BW=-.16;FW=-5.66;LW=-3.6      # back wall, far wall, left wall faces
# ---------- books: appended once so they share textures. canonical: upright, spine toward +Y, thickness along X, base centre at 0
BN=["book_hardcover_01_cover%s"%n for n in "02 06 07 08 13 34 36 42 47 48 49 51 54 62 65 75 80 83 85 87".split()]+["book_softcover_01_cover%s"%n for n in "04 09 11 12 14 25 27 31 33 38 40 46 58 59 61 67 70 77 78 86".split()]+["catalogue_hardcover_01_cover%s"%n for n in "03 44 55".split()]+["catalogue_softcover_01_cover57"]+["magazine_01_cover%s"%n for n in "16 17 19 43 50".split()]
BK={}
if ONLY is None or set(ONLY)&{"table","floor","shelf","kitchen"}:
    for o in ph("decorative_book_set_01",BN,dust=.4,smudge=.2):
        n=o.name.replace("PROPS_","").split(".")[0];o.data.transform(T(0,0,0,180));k=(1,1,1)
        if n.startswith("book_soft"):q=random.uniform(.76,.96);k=(random.uniform(.7,1.05),q*random.uniform(.96,1.03),q)
        elif n.startswith("book_hard"):q=random.uniform(.88,1.08);k=(random.uniform(.6,1.0),q*random.uniform(.95,1.05),q)
        o.data.transform(Matrix.Diagonal((*k,1)));s=base(o);BK[n]=(o,[float(x) for x in s]);COL.objects.unlink(o)
USED={}
for o_,_ in BK.values():                                                    # a second copy of a title gets another cover colour, through the object colour (hue, saturation, value)
    for m in o_.data.materials:
        t=m.node_tree;pr=next((x for x in t.nodes if x.type=="BSDF_PRINCIPLED"),None)
        if t.nodes.get("copycol") or not pr or not pr.inputs["Base Color"].is_linked:continue
        src=pr.inputs["Base Color"].links[0].from_socket;oi=t.nodes.new("ShaderNodeObjectInfo");sp=t.nodes.new("ShaderNodeSeparateColor");hs=t.nodes.new("ShaderNodeHueSaturation");hs.name="copycol";t.links.new(oi.outputs["Color"],sp.inputs[0])
        for k,q in enumerate(("Hue","Saturation","Value")):t.links.new(sp.outputs[k],hs.inputs[q])
        t.links.new(src,hs.inputs["Color"]);t.links.new(hs.outputs[0],pr.inputs["Base Color"])
def book(n,M,flat=False):
    o,s=BK[n];q=bpy.data.objects.new("PROPS_"+n,o.data);COL.objects.link(q);k=USED.get(n,0);USED[n]=k+1;q.color=((.5,1,1,1) if not k else ((.5+(.17,.36,-.24)[(k-1)%3])%1.,(.75,1.15,.9)[(k-1)%3],(.62,.85,1.1)[(k-1)%3],1));q.matrix_world=M@(T(0,0,s[0]/2)@T(-s[2]/2,0,0,0,0,90) if flat else Matrix());return s[0] if flat else s[0]
# ---------- shared materials
paper=mat("paper",(.8,.77,.7),.8,breakup=.25);pagee=mat("page_edges",(.62,.53,.38),.85,bump=900,bdist=.0002,breakup=.6);blackpl=mat("black_plastic",(.022,.022,.024),.42,smudge=.6,dust=.35);whitepl=mat("white_plastic",(.72,.71,.67),.38,smudge=.4,dust=.2,breakup=.2)
steel=mat("steel",(.55,.54,.52),.32,metal=1,smudge=.6,scratch=.5);brass=mat("brass",(.55,.38,.16),.35,metal=1,smudge=.7,scratch=.4)

def jit(a):return random.uniform(-a,a)
def attr_col(me,fn):
    a=me.color_attributes.new("col","FLOAT_COLOR","POINT")
    for i,v in enumerate(me.vertices):a.data[i].color=(*fn(v.co),1)
def mug():
    R0,H=.041,.094
    p=[(0,.004),(.024,.004),(.026,0),(.030,0),(.032,.003),(.037,.008),(.0405,.018),(R0,.035),(R0,.06),(R0+.0004,.085),(R0+.0002,.0925),(R0-.0018,H),(R0-.0038,.0925),(R0-.0046,.085),(R0-.005,.05),(R0-.0055,.02),(R0-.009,.0095),(.022,.007),(0,.0068)]
    prof=smoothprof(p,5);me=lathe(prof,144,lambda a,z:.004*sin(2*a+.6)+.0025*sin(3*a+z*40))
    lev=.0565;q=lambda x,s:math.exp(-(x/s)**2);rn=[RN.normal(0,1) for _ in range(12)];ns=lambda a:sum(rn[k]*sin((k+1)*a+rn[-k-1]*3)/(k+1) for k in range(6))*.5
    glaze,clay,cof=np.array((.52,.49,.42)),np.array((.33,.22,.14)),np.array((.10,.045,.018))
    def col(c):
        r=math.hypot(c.x,c.y);a=math.atan2(c.y,c.x);g=glaze*(1+.10*ns(a+c.z*20))
        inside=r<R0-.0025 and c.z>.007
        if c.z>.089:g=g*.55+np.array((.30,.17,.08))*.45                      # glaze breaks brown on the lip
        if not inside and c.z<.012+.003*ns(a):g=clay
        if inside:
            k=.75*q(c.z-lev-.002,.0022)+.35*q(c.z-lev-.011-.0015*ns(a),.0016)+.22*q(c.z-lev-.019,.0012)+.16*(c.z>lev)*(c.z<lev+.02);g=g*(1-min(k,.9))+cof*min(k,.9)
        d=((a+1.9+pi)%(2*pi))-pi;w=.075+.03*sin(c.z*190)                       # sip mark and a run down the side facing the armchair
        if not inside:
            k=.75*q(d,w)*(1 if c.z>.052 else q(c.z-.052,.004))*(.45 if c.z<.085 else .8);g=g*(1-k)+cof*k
        return g
    attr_col(me,col);m=mat("mug",img="@col",rough=.2,smudge=.35,dust=.12,coat=.3,breakup=.25)
    o=[add(me,"mug",mats=[m])]
    sh=[];A=.0
    for t in np.linspace(0,1,28):a=-pi/2+pi*t;sh.append((R0-.003+.0305*max(0,cos(a))**.72,0,.049+.0285*sin(a)+.004*(t-.5)))
    hm=tube(sh,lambda t:.0052+.0022*abs(2*t-1)**3,14,flat=1.35);attr_col(hm,lambda c:glaze*(1+.06*sin(c.z*300)));o.append(add(hm,"mug_handle",mats=[m]))
    r=R0-.0051;co=grid(96,14,lambda u,v:(r*v*cos(2*pi*u),r*v*sin(2*pi*u),lev+.0011*max(0,(v-.86)/.14)**2),lambda u,v:(.5+.5*v*cos(2*pi*u),.5+.5*v*sin(2*pi*u)),closeu=True)
    o.append(add(co,"coffee",mats=[mat("coffee",img="coffee.png",rimg="coffee_rough.png",spec=.35)]));return o
def paperback():
    """lies open, face down. returns objects at origin, spine along Y"""
    W,H,S=.129,.198,.024;tl,tr=.0095,.0175;pk=.031;O=[]
    def top(x):
        s=-1 if x<0 else 1;t=tl if x<0 else tr;a=abs(x)
        if a<S/2:return pk-.0035*(a/(S/2))**2
        u=(a-S/2)/(W-.0);return t+(pk-.0035-t)*(1-u)**2.1*(1-.12*sin(pi*u))
    n=72;Lx=W*.965+S/2;xs=[-Lx+2*Lx*i/n for i in range(n+1)]
    def cov(u,v):
        x=-Lx+2*Lx*u;a=abs(x)/Lx;e=(abs(v-.5)*2);fl=.0075*max(0,a-.62)**2/.1444*(.45+.8*e**3)*(1.3 if x>0 else .8);return (x+(.0015*sin(9*v) if a>.95 else 0),(v-.5)*(H+.0005),top(x)+.0006+fl)
    me=grid(n,24,cov);cm=mat("paperback",img="paperback.jpg",rough=.38,smudge=.5,scratch=.35,dust=.1);o=add(me,"book_cover",mats=[cm]);sm=o.modifiers.new("t","SOLIDIFY");sm.thickness=.0004;sm.offset=1;O.append(o)
    for s,t in ((-1,tl),(1,tr)):
        v=[];N=40;K=6
        for j in range(K+1):
            for i in range(N+1):
                x=s*(.0012+(Lx-.0025)*i/N);a=abs(x);zt=top(x)-.0002;zb=.0002 if a>.034 else .0002+.0155*(1-a/.034)**1.6;g=j/K;v.append((x-s*.0022*sin(pi*g)*(i/N)**3,0,zb+(zt-zb)*g))
        m=len(v);y0,y1=-H/2+.0008,H/2-.0008;V=[(x,y0,z) for x,_,z in v]+[(x,y1,z) for x,_,z in v];f=[];ix=lambda i,j:j*(N+1)+i
        for j in range(K):
            for i in range(N):q=(ix(i,j),ix(i+1,j),ix(i+1,j+1),ix(i,j+1));f+=[q if s>0 else q[::-1],tuple(k+m for k in (q[::-1] if s>0 else q))]
        for i in range(N):f+=[(ix(i,0),ix(i,0)+m,ix(i+1,0)+m,ix(i+1,0))[::s],(ix(i,K),ix(i+1,K),ix(i+1,K)+m,ix(i,K)+m)[::s]]
        for j in range(K):f.append((ix(N,j),ix(N,j)+m,ix(N,j+1)+m,ix(N,j+1))[::s])
        O.append(add(mesh(V,f),"book_pages",mats=[pagee],smooth=False))
    return O
def move(O,M):
    for o in (O if isinstance(O,(list,tuple)) else [O]):o.matrix_world=M@o.matrix_world
    return O
def phone():
    O=[add(rslab(.0765,.158,.0102,.0125,.0034),"phone_case",mats=[mat("phone_case",(.035,.05,.075),.55,smudge=.55,scratch=.3,dust=.4,breakup=.3)])]
    isl=rslab(.036,.040,.0018,.009,.0012);O.append(add(isl,"phone_cam",T(-.0165,.0555,.0098),[mat("phone_island",(.03,.032,.036),.25,smudge=.4,dust=.3)]))
    for x,y in ((-.0245,.0645),(-.0245,.0465),(-.0085,.0555)):
        l=lathe(smoothprof([(0,0),(.0066,0),(.0074,.0006),(.0074,.0016),(.0068,.0021),(.0061,.0021),(.0058,.0014),(0,.0013)],3),40);O.append(add(l,"phone_lens",T(x,y,.0112),[mat("lens",(.012,.013,.018),.08,smudge=.25,coat=1)]))
    return O
def sheet(name,w,h,z,m,nu=16,nv=40,th=0):
    me=grid(nu,nv,lambda u,v:((u-.5)*w,(v-.5)*h,z(u,v)));o=add(me,name,mats=[m]);return o
def crumbs(name,M,n,rad,smin=.0007,smax=.0024,col=(.42,.24,.10)):
    ms=[]
    for k in range(4):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
        for v in bm.verts:v.co*=1+RN.normal(0,.16);v.co.z*=.72
        me=bpy.data.meshes.new(f"PROPS_{name}{k}");bm.to_mesh(me);bm.free();me.materials.append(mat("crumb_"+name,col,.9,breakup=1.));ms.append(me)
    for i in range(n):
        r=rad*abs(RN.normal(0,.55));a=RN.uniform(0,2*pi);s=RN.uniform(smin,smax)*(1 if RN.random()<.8 else 1.5);W=M@T(r*cos(a),r*sin(a)*.7,s*.55,RN.uniform(0,360),0,0,s);w=W.translation
        if w.y>BW-.012:continue
        if name=="grit" and abs(w.x)<.375 and abs(w.y+.62)<.225:W=T(0,0,.0112)@W
        add(random.choice(ms),name,W,smooth=False)
def tiny(name,M):return M

def thin(m):
    t=m.node_tree;t.nodes.clear();o=t.nodes.new("ShaderNodeOutputMaterial");x=t.nodes.new("ShaderNodeMixShader");f=t.nodes.new("ShaderNodeLayerWeight");f.inputs[0].default_value=.12;a=t.nodes.new("ShaderNodeBsdfTransparent");a.inputs[0].default_value=(.94,.95,.94,1);g=t.nodes.new("ShaderNodeBsdfAnisotropic");g.inputs["Roughness"].default_value=.05;t.links.new(f.outputs[0],x.inputs[0]);t.links.new(a.outputs[0],x.inputs[1]);t.links.new(g.outputs[0],x.inputs[2]);t.links.new(x.outputs[0],o.inputs[0])
def do_table():
    P=lambda O,u,v,rz=0,z=0:move(O,TF@T(u,v,z,rz))
    # the mug he drank from, on a cork coaster that is not quite under it
    ck=mat("cork",(.36,.21,.11),.85,bump=700,bdist=.0006,breakup=1.,dust=.2,dirt=0)
    co=add(lathe(smoothprof([(0,0),(.046,0),(.0478,.0012),(.0478,.0034),(.0465,.0044),(0,.0044)],3),72),"coaster",mats=[ck]);P(co,.118,-.205,10);P(mug(),.127,-.197,-62,.0044)
    rg=mat("ring_stain",(.075,.032,.012),.22);t=rg.node_tree;x=t.nodes.new("ShaderNodeTexImage");x.image=tex("ring_alpha.png","Non-Color");q=t.nodes.new("ShaderNodeMath");q.operation="MULTIPLY";q.inputs[1].default_value=.62;t.links.new(x.outputs[0],q.inputs[0]);t.links.new(q.outputs[0],t.nodes["Principled BSDF"].inputs["Alpha"])
    P(add(grid(1,1,lambda u,v:((u-.5)*.125,(v-.5)*.125,0)),"ring_stain",mats=[rg]),.005,-.335,25,.0005);P(paperback(),-.085,-.13,63)
    P(lib("remote",Matrix(),smudge=.8,dust=.3),.135,.055,-38);g=ph("round_spectacles",join=True,out="glasses");base(g);thin(bpy.data.materials["PROPS_round_spectacles_glass"]);P(g,-.015,.122,197);P(phone(),-.155,-.375,-14)
    rc=mat("receipt",img="receipt.jpg",rough=.55,trans=.25);r=sheet("receipt",.058,.158,lambda u,v:.0006+.021*max(0,abs(v-.46)-.05)**1.35*(1+.4*(u-.5))+.004*sin(pi*u)*(v>.6),rc);P(r,-.172,.165,52)
    # pen, two magazines and an envelope at the far end
    pn=add(lathe([(0,0),(.0009,.0005),(.0011,.003),(.0032,.012),(.0038,.016),(.0039,.05),(.0039,.128),(.0036,.1295),(0,.1297)],20),"pen",mats=[mat("pen",(.03,.055,.22),.25,smudge=.4)]);pn.data.transform(T(0,0,.0039,0,0,90));PEN=pn
    cl=add(bbox((-.0012,-.0012,.0),(.0012,.034,.0016),.0005),"pen_clip",mats=[mat("pen",(.03,.055,.22))]);cl.data.transform(T(.128,0,.0072,90));PEN=(pn,cl)
    z=0.
    for n,u,v,a in (("magazine_01_cover50",.03,.380,86),("magazine_01_cover19",.014,.376,96)):
        z+=book(n,TF@T(u,v,z,a),True)+.0008
    for o in PEN:P(o,-.035,.348,31,z+.0004)
    crumbs("toast",TF@T(.04,-.27,0),34,.09);crumbs("toast",TF@T(-.02,-.02,0),12,.12)
    # lower shelf
    zs=LV.TABLE["shelf"]-LV.TABLE["top"];gb=add(bbox((-.15,-.15,0),(.15,.15,.072),.0012),"gamebox",smooth=False);side=mat("gamebox_side",img="gamebox_side.jpg",rough=.4,scratch=.4,dust=.3);top=mat("gamebox_top",img="gamebox.jpg",rough=.35,scratch=.4,dust=.5,smudge=.3);gb.data.materials.append(side);gb.data.materials.append(top)
    for p in gb.data.polygons:p.material_index=1 if p.normal.z>.9 else 0
    P(gb,.01,.22,4,zs);np_=mat("newspaper",img="newspaper.jpg",rough=.9,dust=.2);z=zs+.0005
    for k in range(3):P(sheet("newspaper",.29,.375,lambda u,v,k=k:.0015+k*.0042+.006*(1-u)**5*(1+k*.5)+.0022*sin(5*v+k)*u,np_),-.0,-.22,8+k*2.2,z)
    P(add(bbox((-.142,-.186,0),(.142,.186,.0085),.002),"newspaper_core",mats=[mat("newsprint",(.6,.57,.5),.9)]),-.0,-.22,9,zs)
def frame(name,art,w,h,M,prof=.018,depth=.02,mt=.05,fc=(.03,.028,.026),mc=(.78,.76,.71),rough=.35,wood=None):
    """w,h outer size. local: wall plane y=0, front toward -Y, centre at origin"""
    fm=mat("frame_"+wood,img=None,col=fc,rough=rough,smudge=.25,dust=.6,breakup=.5,wear=(.45,.34,.22),bump=260 if wood!="black" else None,bdist=.0004) if wood else mat("frame_black",fc,rough,dust=.6,smudge=.3)
    a,b=w/2,h/2;P=[(0,0),(0,depth-.002),(.002,depth),(prof-.003,depth-.001),(prof,depth-.004),(prof,depth-.011),(prof,0)];v=[];f=[];n=len(P)
    for sx,sz in ((-1,-1),(1,-1),(1,1),(-1,1)):
        for i,d in P:v.append((sx*(a-i),-d-.004,sz*(b-i)))
    for k in range(4):
        for i in range(n-1):f.append((k*n+i,((k+1)%4)*n+i,((k+1)%4)*n+i+1,k*n+i+1)[::-1])
    O=[add(mesh(v,f),name+"_frame",mats=[fm],smooth=False)];ia,ib=a-prof,b-prof;y=-(depth-.0105)-.004
    def quad(x0,x1,z0,z1,y,uv=((0,0),(1,0),(1,1),(0,1))):return mesh([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],[(0,1,2,3)],uv)
    gl=dict(coat=1.,smudge=.06,dust=.06);im=tex("art/"+art+".jpg");ar=im.size[0]/im.size[1]
    if mt:
        aw=min(2*(ia-mt),2*(ib-mt*1.12)*ar);ah=aw/ar;zc=mt*.06;p=[(-ia,-ib),(ia,-ib),(ia,ib),(-ia,ib)];q=[(-aw/2,zc-ah/2),(aw/2,zc-ah/2),(aw/2,zc+ah/2),(-aw/2,zc+ah/2)];k=[(x*(1-.0016/aw*2),zc+(z-zc)*(1-.0016/ah*2)) for x,z in q]
        V=[(x,y,z) for x,z in p]+[(x,y,z) for x,z in q]+[(x,y+.0015,z) for x,z in k];F=[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]+[(i+4,(i+1)%4+4,(i+1)%4+8,i+8) for i in range(4)]
        O.append(add(mesh(V,F),name+"_mat",mats=[mat("matboard_%d"%int(mc[2]*100),mc,.9,breakup=.12,**gl)],smooth=False));y+=.0016
    else:aw,ah,zc=2*ia,2*ib,0
    e=max(0,(1-(aw/ah)/ar)/2) if aw/ah<ar else 0;e2=max(0,(1-ar/(aw/ah))/2) if aw/ah>ar else 0
    O.append(add(quad(-aw/2,aw/2,zc-ah/2,zc+ah/2,y,((e,e2),(1-e,e2),(1-e,1-e2),(e,1-e2))),name+"_art",mats=[mat("art_"+art,img="art/"+art+".jpg",rough=.75,**gl)],smooth=False));return move(O,M)
def do_walls():
    fw=lambda x,z,tilt=0,lean=.6:T(x,FW+.0005,z,180)@T(0,0,0,0,0,tilt)@T(0,0,0,0,lean)           # far wall, front faces +Y
    lw=lambda y,z,tilt=0,lean=.6:T(LW+.0005,y,z,90)@T(0,0,0,0,0,tilt)@T(0,0,0,0,lean)
    oak=dict(fc=(.33,.20,.10),wood="oak",rough=.5);wal=dict(fc=(.11,.06,.035),wood="walnut",rough=.4);wh=dict(fc=(.62,.60,.55),wood="white",rough=.45)
    frame("alps","mountain",.80,.62,fw(-2.95,1.60,1.1),mt=.065,prof=.022);frame("bridge","bridge",.35,.47,fw(-2.22,1.70,-2.1),mt=.045,**oak);frame("olive","etchtrees",.37,.31,fw(-2.245,1.255,.5),mt=.05,prof=.014)
    frame("wood","wood",.76,.62,lw(-2.86,1.56,-1.0),mt=0,prof=.045,depth=.032,**wal);frame("birds","birds",.31,.40,lw(-2.17,1.63,2.0),mt=.035,**wh);frame("willow","willow",.33,.255,lw(-2.205,1.245,-.4),mt=.04,prof=.013,**oak)
    frame("lily","lily",.40,.54,fw(2.15,1.62,-.8),mt=.05,**oak);frame("thicket","thicket",.34,.27,fw(1.60,1.50,1.6),mt=.045,prof=.013)
    # calendar on a nail, spiral bound
    M=fw(1.02,1.50,-2.3,0);cal=mat("calendar",img="calendar.jpg",rough=.5,breakup=.1);W,H=.235,.347
    move(sheet("calendar",W,H,lambda u,v:.0035+.014*max(0,.22-v)**1.4*(.6+u),cal,14,24),M@T(0,0,0,0,90));M2=M@T(0,-.004,H/2-.004);sp=mat("wire",(.03,.03,.03),.4,metal=1)
    for i in range(26):move(add(bpy.data.meshes.get("PROPS_calwire") or tube([(0,.0032*cos(a),.0036*sin(a)) for a in np.linspace(0,2*pi,13)],.0005,5),"calwire",mats=[sp] if i==0 else []),M2@T(-W/2+.012+i*(W-.024)/25,0,0))
    # wall clock: ticks once a second, rebounds a little
    C=T(-1.32,FW+.001,2.14,180)@T(0,0,0,0,0,-1.5);r=.14;rim=lathe(smoothprof([(r-.012,0),(r,0),(r,0),(r+.001,.012),(r-.003,.03),(r-.009,.0345),(r-.014,.031),(r-.0155,.021),(r-.0155,.021)],5),120);rim.transform(T(0,0,0,0,90));move(add(rim,"clock_rim",mats=[mat("clock_rim",(.035,.035,.037),.35,dust=.7,smudge=.25)]),C)
    fc=grid(64,2,lambda u,v:((r-.013)*v*cos(2*pi*u),-.0165,(r-.013)*v*sin(2*pi*u)),lambda u,v:(.5+.5*.97*v*cos(2*pi*u),.5+.5*.97*v*sin(2*pi*u)),closeu=True);move(add(fc,"clock_face",mats=[mat("clock_face",img="clockface.jpg",rough=.7,coat=.9,dust=.05,smudge=.08)]),C)
    hand=mat("clock_hand",(.015,.015,.017),.45);red=mat("clock_second",(.42,.03,.02),.4);h0,m0=17,22.0
    def hnd(n,l,w,y,back,m):return add(mesh([(-w/2,y,-back),(w/2,y,-back),(w*.32,y,l),(-w*.32,y,l),(-w/2,y-.0008,-back),(w/2,y-.0008,-back),(w*.32,y-.0008,l),(-w*.32,y-.0008,l)],[(4,5,6,7),(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),n,mats=[m],smooth=False)
    a=hnd("clock_hour",.066,.0075,-.0185,.014,hand);a.matrix_world=C@T(0,0,0,0,0,(h0%12+m0/60)*30);b=hnd("clock_minute",.098,.0055,-.0205,.018,hand);s=hnd("clock_sec",.106,.0016,-.0225,.03,red)
    for o,k,o0 in ((b,.1,m0*6),(s,6.,0.)):
        o.matrix_world=C.copy();o.rotation_mode="XYZ";e=C.to_euler();par=bpy.data.objects.new(o.name+"_axis",None);COL.objects.link(par);par.matrix_world=C;o.parent=par;o.matrix_parent_inverse=Matrix();o.location=(0,0,0);o.rotation_euler=(0,0,0)
        for q in range(0,62):
            f=1+30*q
            for df,x in ((-1,q-1 if q else 0),(0,q-.25 if q else 0),(1,q+.055),(2,q-.02),(3,q)):
                if o is b and df in (0,1,2):continue
                o.rotation_euler=(0,math.radians(o0+k*x),0);o.keyframe_insert("rotation_euler",index=1,frame=f+df)
        an=o.animation_data.action
        for l in an.layers:
            for st in l.strips:
                for cb in st.channelbags:
                    for fcu in cb.fcurves:
                        for kp in fcu.keyframe_points:kp.interpolation="LINEAR"
    move(add(lathe([(0,0),(.006,0),(.006,.003),(0,.0035)],20),"clock_cap",mats=[red]),C@T(0,-.0215,0,0,90))
def cord(o,m):
    """two drawstrings from under the hood, lying on the cloth in front"""
    from mathutils.bvhtree import BVHTree
    me=o.data;co=[v.co for v in me.vertices];bv=BVHTree.FromPolygons(co,[tuple(f.vertices) for f in me.polygons]);cm=mat("cord",(.50,.49,.46),.85,bump=900,bdist=.0004)
    fy=lambda x,z:(lambda h:h.y if h else -.10)(bv.ray_cast(Vector((x,-1,z)),Vector((0,1,0)))[0])
    for x0,L,w in ((-.030,.105,.004),(.034,.135,-.005)):
        zs=[-.14-.004*k for k in range(70)];ys=[fy(x0,z) for z in zs];k=max(range(len(zs)-3),key=lambda k:ys[k+3]-ys[k]);z0=zs[k+3]-.004;yb=min(fy(x0,z0-.01),fy(x0,z0-.03));P=[(x0,yb-.002,z0+.022),(x0,yb-.003,z0+.008)]   # hidden start under the hood
        for i in range(1,24):t=i/23;x=x0+w*sin(4*t+x0*60);z=z0-L*t;P.append((x,fy(x,z)-.0027,z))
        for _ in range(4):P=P[:2]+[(b[0],min(b[1],(a[1]+c[1])/2),b[2]) for a,b,c in zip(P[1:],P[2:],P[3:])]+[P[-1]]
        add(tube(P,lambda t:.0021 if t<.90 else .0040 if t<.955 else .0023,10),"cord",o.matrix_world,[cm]);print("cord from z",round(z0,3),"hood edge step",round(ys[k+3]-ys[k],3),flush=True)
def do_door():
    # hook rail
    x0,x1=-1.205,-.715;z=1.62;w=x1-x0;rm=mat("rail",(.50,.50,.45),.5,wear=(.36,.24,.14),dirt=.6,dust=.35,smudge=.35,breakup=.3);rb=bbox((-w/2,-.019,-.045),(w/2,0,.045),.0035,3);bm=bmesh.new();bm.from_mesh(rb);bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.2],cuts=40);bm.to_mesh(rb);bm.free()
    move(add(rb,"rail",mats=[rm],wear=True),T((x0+x1)/2,BW,z,0,0,.4));hk=mat("hook",(.045,.04,.035),.45,metal=.8,wear=(.4,.36,.3),smudge=.4,dust=.3)
    up=tube(curve([(0,0,0),(0,-.012,-.001),(0,-.034,.004),(0,-.052,.022),(0,-.058,.044)],7),lambda t:.0042+.0022*max(0,t-.85)/.15,12);dn=tube(curve([(0,0,-.02),(0,-.01,-.03),(0,-.024,-.034),(0,-.034,-.026),(0,-.036,-.014)],6),lambda t:.0036+.0018*max(0,t-.8)/.2,12);pl=rslab(.022,.062,.003,.01,.0012);pl.transform(T(0,0,-.006,0,90))
    HX=[-1.115,-.945,-.785]
    for i,x in enumerate(HX):
        for me,n in ((up,"hook_up"),(dn,"hook_dn"),(pl,"hook_plate")):move(add(me,n,mats=[hk] if i==0 else []),T(x,BW-.019,z+.002,0,0,jit(2)))
    hm=mat("hoodie",(.235,.245,.262),.92,sheen=.35);t=hm.node_tree;p=t.nodes["Principled BSDF"];K=t.links;ux=t.nodes["Texture Coordinate"].outputs["UV"]
    a=t.nodes.new("ShaderNodeTexImage");a.image=tex("hoodie_atlas.jpg","Non-Color");K.new(ux,a.inputs[0]);sx=t.nodes.new("ShaderNodeSeparateColor");K.new(a.outputs[0],sx.inputs[0])
    mp=t.nodes.new("ShaderNodeMapping");mp.inputs["Scale"].default_value=(2.12,1.06,1);K.new(ux,mp.inputs[0])                                    # metres on the cloth
    def nz(sc,det,rgh=.6):n=t.nodes.new("ShaderNodeTexNoise");n.inputs["Scale"].default_value=sc;n.inputs["Detail"].default_value=det;n.inputs["Roughness"].default_value=rgh;K.new(mp.outputs[0],n.inputs[0]);return n.outputs[0]
    def mth(op,x,y,z=None):
        n=t.nodes.new("ShaderNodeMath");n.operation=op
        for k,q in enumerate((x,y,z)):
            if q is None:continue
            if isinstance(q,(int,float)):n.inputs[k].default_value=q
            else:K.new(q,n.inputs[k])
        return n.outputs[0]
    heather=mth("MULTIPLY_ADD",nz(620,2),1.5,.25);tone=mth("MULTIPLY",mth("MULTIPLY",sx.outputs[1],1.5),heather);cm=t.nodes.new("ShaderNodeVectorMath");cm.operation="SCALE";cm.inputs[0].default_value=(.235,.245,.262);K.new(tone,cm.inputs["Scale"]);K.new(cm.outputs[0],p.inputs["Base Color"])
    bh=mth("MULTIPLY_ADD",nz(900,3,.7),.22,mth("MULTIPLY",sx.outputs[0],1.));bu=t.nodes.new("ShaderNodeBump");bu.inputs["Distance"].default_value=.0022;K.new(bh,bu.inputs["Height"]);K.new(bu.outputs[0],p.inputs["Normal"]);grime.dress(hm,dust=.08)
    if os.path.exists(os.path.join(LIB,"hoodie.blend")):
        ho=lib("hoodie",T(HX[0],BW-.012,z+.018));ho.data.materials.clear();ho.data.materials.append(hm);cord(ho,hm)
    c=lib("cap",Matrix(),dust=.3,breakup=.3);c.matrix_world=T(HX[1]+.006,BW-.030,z-.048,7,78)
    # dog lead: webbing doubled over the hook, brass clip at the bottom, keys on the same hook
    lm=mat("webbing",(.21,.032,.028),.78,bump="webbing.png",bdist=.0007);x,y,zt=HX[2],BW-.07,z+.028
    # the weave and the two rows of pale stitches also show as colour: from the door the bump alone read as smooth plastic (frame 330)
    lt=lm.node_tree
    if "weave" not in lt.nodes:
        r=lt.nodes.new("ShaderNodeValToRGB");r.name="weave";e=r.color_ramp.elements;e[0].position=.05;e[0].color=(.05,.008,.007,1);e[1].position=.80;e[1].color=(.27,.044,.038,1)
        for q,c in ((.95,(.27,.044,.038,1)),(.985,(.50,.40,.31,1))):k=e.new(q);k.color=c
        im=next(n for n in lt.nodes if n.type=="TEX_IMAGE");lt.links.new(im.outputs[0],r.inputs[0]);lt.links.new(r.outputs[0],lt.nodes["Principled BSDF"].inputs["Base Color"]);grime.dress(lm,breakup=.9,dust=.2,dirt=.3)
    def web(P,w=.0095,t=.0011):
        P=curve(P,9);v=[];f=[];uv=[];n=len(P);L=0
        for i,p in enumerate(P):
            q=Vector(P[min(i+1,n-1)])-Vector(P[max(i-1,0)]);q.normalize();s=Vector((cos(.5*sin(i*.05)),sin(.5*sin(i*.05)),0));s=(s-q*s.dot(q)).normalized();u=q.cross(s)*t;p=Vector(p);v+=[tuple(p-s*w+u),tuple(p+s*w+u),tuple(p+s*w-u),tuple(p-s*w-u)]
        for i in range(n-1):
            d=(Vector(P[i+1])-Vector(P[i])).length
            for k in range(4):f.append((i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k));a,b=((0,1),(1,1.1),(1,0),(0,-.1))[k];uv+=[(a,L/.019),(b,L/.019),(b,(L+d)/.019),(a,(L+d)/.019)]
            L+=d
        f+=[(3,2,1,0),tuple(range(n*4-4,n*4))];uv+=[(0,0),(1,0),(1,.1),(0,.1)]*2;return mesh(v,f,uv)
    J=[(-.001,.030,-.190),(-.021,.031,-.10),(-.009,.016,.010),(0,.012,.030),(.010,.016,.010),(.021,.031,-.10),(.001,.0275,-.190),(.010,.026,-.42),(.030,.025,-.66),(.010,.025,-.735),(-.014,.024,-.68),(-.020,.024,-.40),(-.026,.024,-.12),(-.013,.011,.008),(-.002,.007,.0345),(.009,.011,.010),(.034,.022,-.10),(.041,.025,-.33),(.036,.027,-.545)]
    add(web([(x+a,y+b,z+c) for a,b,c in J]),"lead",mats=[lm],smooth=False);add(bbox((-.0101,-.0021,-.017),(.0101,.0021,.017),.0006),"lead_stitch",T(x,y+.0287,z-.200),[lm])
    cx,cy,cz=x+.036,y+.027,z-.545;clp=tube(curve([(0,0,0),(.008,0,-.008),(.009,0,-.028),(0,0,-.04),(-.009,0,-.028),(-.007,0,-.012)],6),.0026,10);add(clp,"lead_clip",T(cx,cy,cz-.012),[brass]);add(lathe([(0,0),(.006,0),(.0065,.006),(.0045,.016),(0,.016)],20),"lead_swivel",T(cx,cy,cz-.014),[brass])
    k=lib("keys",T(x+.012,BW-.058,z-.155,75,0,4),smudge=.5)
    # umbrella: furled, 8 ribs, leaning in the corner by the window casing
    L=.60;um=mat("umbrella",(.012,.018,.035),.62,sheen=.3,bump=900,bdist=.0002,dust=.35,breakup=.4)
    def fold(u,v):
        a=2*pi*u;t=v;r=.007+.026*sin(pi*min(1,t*.97+.04))**.55*(.55+.45*t);k=(.5+.5*cos(8*a+t*5.5+.6*sin(3*a)));r=r*(.62+.5*k**.7)+.0015*sin(23*t+3*a);return (r*cos(a+t*1.6),r*sin(a+t*1.6),.10+L*t)
    U=[add(grid(160,60,fold,closeu=True),"umbrella",mats=[um]),add(lathe([(0,0),(.0042,0),(.0052,.003),(.0052,.014),(.0062,.05),(.0070,.11),(0,.112)],20),"umbrella_tip",mats=[mat("umbrella_ferrule",(.012,.012,.014),.42,scratch=.4,dust=.2)]),add(tube([(0,0,.68),(0,0,.80)],.0042,12),"umbrella_shaft",mats=[steel]),
       add(tube(curve([(0,0,.77),(0,0,.84),(0,0,.875),(-.018,0,.905),(-.045,0,.905),(-.062,0,.88),(-.064,0,.855)],7),lambda t:.0092+.0012*sin(9*t),16),"umbrella_handle",mats=[mat("handle_wood",(.20,.09,.035),.32,smudge=.4,scratch=.4,breakup=.5)]),add(tube([(.034*cos(a),.034*sin(a),.47+.004*sin(a)) for a in np.linspace(0,2*pi,30)],.0011,6,flat=6),"umbrella_strap",mats=[um])]
    b=Vector((-1.270,-.300,.001));t=Vector((-1.190,-.1700,.752));d=(t-b).normalized();Q=Matrix.Translation(b)@d.to_track_quat("Z","Y").to_matrix().to_4x4()      # leans on the wall in the corner of the curtain, below the hoodie
    move(U,Q@T(0,0,0,max(range(0,360,5),key=lambda a:(Q@T(0,0,0,a)).to_3x3()@Vector((-1,0,0))@Vector((.6,-.8,0))),0,0,.86))
    # shoes: boots he took off properly, sneakers he kicked off. scans are left or right only, so mirror
    S=dict(dust=.35,breakup=.25);lib("chukka",T(-1.085,-.385,0,166),**S);lib("chukka",T(-.93,-.455,0,214),mirror=True,**S);S=dict(dust=.3,dirt=.4,breakup=.3);lib("sneaker",T(-.745,-.335,0,112),**S)
    s=lib("sneaker",Matrix(),mirror=True,**S);s.matrix_world=T(-.70,-.60,.047,38,0,-84);settle(s)
    mat_in();crumbs("grit",T(-.1,-.45,.0),46,.55,.0006,.0018,(.12,.08,.05));straws(T(-.05,-.55,.0),70,.6)
def settle(o,z=0):
    c=[(o.matrix_world@v.co).z for v in o.data.vertices];o.matrix_world=Matrix.Translation((0,0,z-min(c)))@o.matrix_world
def straws(M,n,rad,col=(.42,.33,.15),zf=0.):
    ms=[]
    for k in range(5):
        L=RN.uniform(.012,.032);w=RN.uniform(.0006,.0013);c=RN.uniform(-.3,.3);P=[(L*(i/6-.5),c*L*(i/6-.5)**2*4,.0006+.002*abs(i/6-.5)) for i in range(7)];v=[];f=[]
        for i,p in enumerate(P):ww=w*(1-abs(i/6-.45)*1.1);v+=[(p[0],p[1]-ww/2,p[2]),(p[0],p[1]+ww/2,p[2]+.0003)]
        for i in range(6):f.append((i*2,i*2+2,i*2+3,i*2+1))
        me=mesh(v,f);me.name=f"PROPS_straw{k}";me.materials.append(mat("straw",col,.7,breakup=1.,trans=.2));ms.append(me)
    for i in range(n):
        a=RN.uniform(0,2*pi);r=rad*abs(RN.normal(0,.5));x,y=r*cos(a),r*sin(a)*.6;p=M@Vector((x,y,0))
        if p.y>BW-.01 or (p.x>.2 and p.y>-.3):continue
        on=abs(p.x)<.375 and abs(p.y+.62)<.225;add(random.choice(ms),"straw",T(p.x,p.y,.0125 if on else .0005,RN.uniform(0,360)),smooth=False)
def mat_in():
    """coir doormat, 12 mm: tufts of stiff fibres on a rubber back, trodden flat in the middle"""
    import layout as LY;Q=LY.MAT_IN;W,D=Q["w"],Q["d"];M=T(Q["x"]+.012,Q["y"],0,-2.3);add(bbox((-W/2,-D/2,0),(W/2,D/2,.0045),.0015),"mat_back",M,[mat("mat_back",(.13,.085,.045),.95)])
    c1=mat("coir",(.47,.32,.165),.9,breakup=1.,dirt=0,trans=.12);tiles=[]
    for k in range(5):
        v=[];f=[];ts=.0454
        for i in range(620):
            x,y=RN.uniform(-ts/2,ts/2,2)+RN.normal(0,.0042,2);h=RN.uniform(.0045,.0078)*(1-.1*k);a=RN.uniform(0,2*pi);l=RN.uniform(0,.0045)*(1+.25*k);w=.00033;dx,dy=cos(a)*l,sin(a)*l;px,py=-sin(a)*w,cos(a)*w;n=len(v)
            v+=[(x-px,y-py,.004),(x+px,y+py,.004),(x+dx*.4-px,y+dy*.4-py,.004+h*.6),(x+dx*.4+px,y+dy*.4+py,.004+h*.6),(x+dx,y+dy,.004+h)];f+=[(n,n+1,n+3,n+2),(n+2,n+3,n+4)]
        me=mesh(v,f);me.name=f"PROPS_coir{k}";me.materials.append(c1);tiles.append(me)
    nx,ny=16,9
    for i in range(nx):
        for j in range(ny):
            x,y=(i+.5)/nx-.5,(j+.5)/ny-.5;worn=math.exp(-(x/.24)**2-(y/.3)**2);k=min(4,max(0,int(worn*4.2+RN.uniform(-.6,.9))));add(tiles[k],"coir",M@T(x*(W-.035)+jit(.002),y*(D-.035)+jit(.002),jit(.0006),RN.choice([0,90,180,270])+jit(6)),smooth=False)
def bookrow(z,x0,x1,yf,names,lean=None):
    """upright books left to right on a shelf whose front edge is y=yf, spines toward +Y; `lean` = the last one leans"""
    x=x0
    for i,n in enumerate(names):
        o,s=BK[n]
        if x+s[0]>x1:break
        last=lean and i==len(names)-1
        if last:a=lean;M=T(x+s[0]/2+s[2]/2*sin(math.radians(a))+.003,yf-.022-s[1]/2,z+s[0]/2*sin(math.radians(a)),0,0,-a)
        else:M=T(x+s[0]/2,yf-.022-s[1]/2-abs(jit(.022)),z,jit(1.0),0,-jit(.5))
        book(n,M);x+=s[0]+.0006+max(0,jit(.0025))
    return x
def fillrow(z,x0,x1,yf,seed,first=()):
    """fill x0..x1 with upright books: `first` in order, then a shuffled pool, never the same title twice in a row; the last one leans on the others"""
    rr=random.Random(seed);pool=[n for n in BK if n.startswith(("book_hard","book_soft")) and n not in first];rr.shuffle(pool);pool.sort(key=lambda n:(USED.get(n,0),n.startswith("book_soft"),round(BK[n][1][2]/.02)*rr.uniform(.8,1.2)));L=[];x=x0
    for n in list(first)+pool:
        w=BK[n][1][0]+.0022
        if x+w>x1-.062:break
        L.append(n);x+=w
    k=min((n for n in pool if n not in L and BK[n][1][0]<.034),key=lambda n:USED.get(n,0));return bookrow(z,x0,x1+.05,yf,L+[k],rr.uniform(7,12))
def pile(z,x,yf,names,seed):
    """flat pile, spines to the room, edges not flush. returns the top"""
    rr=random.Random(seed)
    for n in names:z+=book(n,T(x+rr.uniform(-.012,.012),yf-.105+rr.uniform(-.014,.008),z,rr.uniform(-6,6)),True)+.0003
    return z
def brown_tips(o,frac=.22,reach=.22,seed=3):
    """dry tips on a share of the leaves: vertex attribute 'brown' per loose part, 0 at the stalk, 1 at the far end"""
    me=o.data;n=len(me.vertices);e=np.empty(len(me.edges)*2,int);me.edges.foreach_get("vertices",e);e=e.reshape(-1,2);c=np.empty(n*3,"f");me.vertices.foreach_get("co",c);c=c.reshape(-1,3);lab=np.arange(n)
    while True:
        m=np.minimum(lab[e[:,0]],lab[e[:,1]]);q=lab.copy();np.minimum.at(q,e[:,0],m);np.minimum.at(q,e[:,1],m);q=q[q]
        if (q==lab).all():break
        lab=q
    ids,inv,cnt=np.unique(lab,return_inverse=True,return_counts=True);r=np.random.default_rng(seed);b=np.full(n,-1.);leaf=np.zeros(n,bool);sz=[]
    for pl in me.polygons:
        if "leav" in me.materials[pl.material_index].name.lower() or len(me.materials)==1:leaf[list(pl.vertices)]=True
    order=np.argsort(inv,kind="stable");cut=np.split(order,np.cumsum(cnt)[:-1]);k=0;ax=np.array([c[:,0].mean(),c[:,1].mean()])
    for ix in cut:
        if len(ix)<4 or not leaf[ix[0]]:continue
        sz.append(len(ix))
        if r.random()>frac:continue
        P=c[ix];d=P-P.mean(0);w=np.linalg.svd(d,full_matrices=False)[2][0];t=d@w;f=lambda s:np.hypot(*(P[t>=np.quantile(t,.9)] if s else P[t<=np.quantile(t,.1)])[:,:2].mean(0)-ax)
        if f(1)<f(0):t=-t
        t=(t-t.min())/max(t.max()-t.min(),1e-6);a=reach*r.uniform(.4,1.5);b[ix]=np.maximum((t-(1-a))/a,-1/a);k+=1      # linear, clamped in the shader, so it also works on leaves of a single quad
    at=me.attributes.new("brown","FLOAT","POINT");at.data.foreach_set("value",b.astype("f"))
    for m in me.materials:
        T_=m.node_tree;p=next((x for x in T_.nodes if x.type=="BSDF_PRINCIPLED"),None)
        if not p or not p.inputs["Base Color"].is_linked or ("leav" not in m.name.lower() and len(me.materials)>1):continue
        src=p.inputs["Base Color"].links[0].from_socket;A=T_.nodes.new("ShaderNodeAttribute");A.attribute_name="brown";N=T_.nodes.new("ShaderNodeTexNoise");N.inputs["Scale"].default_value=90;ad=T_.nodes.new("ShaderNodeMath");ad.operation="MAXIMUM";ad.inputs[1].default_value=-1.;T_.links.new(A.outputs["Fac"],ad.inputs[0])
        mr=T_.nodes.new("ShaderNodeMath");mr.operation="MULTIPLY_ADD";T_.links.new(N.outputs[0],mr.inputs[0]);mr.inputs[1].default_value=.5;mr.inputs[2].default_value=-.25;su=T_.nodes.new("ShaderNodeMath");T_.links.new(ad.outputs[0],su.inputs[0]);T_.links.new(mr.outputs[0],su.inputs[1])
        R=T_.nodes.new("ShaderNodeValToRGB");E=R.color_ramp.elements;E[0].position=.12;E[0].color=(0,0,0,1);E[1].position=.42;E[1].color=(1,1,1,1);T_.links.new(su.outputs[0],R.inputs[0]);X=T_.nodes.new("ShaderNodeMix");X.data_type="RGBA";X.inputs[7].default_value=(.23,.125,.045,1);T_.links.new(R.outputs[0],X.inputs[0]);T_.links.new(src,X.inputs[6]);T_.links.new(X.outputs[2],p.inputs["Base Color"])
    print("TIPS",o.name,[m.name for m in me.materials],len(ids),"parts",len(sz),"leaves, verts",np.percentile(sz or [0],[5,50,95]).tolist(),k,"brown",flush=True)
def do_plants():
    # money tree in front of the living window, left side, backlit
    S=dict(dust=.35,breakup=.3);O=ph("pachira_aquatica_01",["pachira_aquatica_01_leaves_c","pachira_aquatica_01_bark_c"],join=True,out="pachira",**S);base(O);c=np.array([v.co for v in O.data.vertices]);c=c[c[:,2]<.03].mean(0);O.data.transform(T(-c[0],-c[1],0));O.matrix_world=T(-2.78,-.80,.232,40,0,0,.88);brown_tips(O,.14,.2,1)
    pot=lathe(smoothprof([(0,0),(.10,0),(.10,0),(.108,.02),(.135,.20),(.142,.255),(.146,.26),(.146,.262),(.138,.264),(.134,.255),(.13,.235),(.13,.235)],4),80);add(pot,"pot",T(-2.78,-.80,.0058),[mat("pot_glazed",(.36,.37,.33),.35,dust=.35,smudge=.3,breakup=.6,scratch=.2)])
    add(grid(40,8,lambda u,v:(.131*v*cos(2*pi*u),.131*v*sin(2*pi*u),.238+.006*sin(9*v+5*u)*(1-v)+RN.normal(0,.0016)),closeu=True),"soil",T(-2.78,-.80,.012),[mat("soil",(.035,.024,.016),.95,bump=300,bdist=.003,breakup=1.)]);add(lathe(smoothprof([(0,0),(.13,0),(.13,0),(.150,.018),(.146,.02),(.128,.006),(0,.005)],3),64),"saucer",T(-2.78,-.80,0),[mat("terracotta",(.42,.20,.11),.8,dust=.4,breakup=.8)])
    o=ph("potted_plant_02",join=True,out="corner_plant",**S);s=base(o);o.matrix_world=T(-3.13,-5.20,0,70);brown_tips(o,.25,.22,2)
    o=ph("potted_plant_04",join=True,out="sill_plant",**S);base(o);o.matrix_world=T(-1.62,-.163,.642,20,0,0,.62);brown_tips(o,.25,.25,5)
    o2=bpy.data.objects.new("PROPS_side_plant",o.data);COL.objects.link(o2);o2.matrix_world=T(-2.578,-4.150,LV.SIDE["top"],200)
def cablep(name,pts,r,m):return add(tube(curve(pts,10),r,8),name,mats=[m])
def rz(x,y):
    a=math.radians(-LV.RUG["rot"]);u,v=x-LV.RUG["x"],y-LV.RUG["y"];return LV.RUG["top"] if abs(u*cos(a)-v*sin(a))<LV.RUG["w"]/2-.01 and abs(u*sin(a)+v*cos(a))<LV.RUG["d"]/2-.01 else 0.
def envelope(M,k,curl=.004):
    me=grid(10,6,lambda u,v:((u-.5)*.22,(v-.5)*.11,.0006+curl*abs(2*u-1)**3*(.4+.6*v)),lambda u,v:(u,1-(k+1-v)/3));add(me,"envelope",M,[mat("envelopes",img="envelopes.jpg",rough=.75)]);
def do_kitchen():
    z=.91;c=(1.93,-.47)                                       # KITCHEN left this patch of worktop for me
    n=book("magazine_01_cover50",T(c[0],c[1],z,78),True) if BK else 0
    for i,(dx,dy,a,k) in enumerate(((.01,.02,64,0),(-.012,.0,92,2),(.02,-.015,81,1),(.0,.03,49,0))):envelope(T(c[0]+dx,c[1]+dy,z+n+.0008+i*.0022,a),k,.003+.0015*i)
    lib("dogbowl",T(1.55,-1.0,0,20),dust=.2);lib("backpack",T(1.40,-4.06,0,-25),dust=.15)
    # chewed tennis ball
    b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=4,radius=.033);[setattr(v,"co",v.co*(1+RN.normal(0,.006))) for v in b.verts];me=bpy.data.meshes.new("ball");b.to_mesh(me);b.free();M=T(.76,-3.66,.0325,40,35,20);add(me,"tennis_ball",M,[mat("tennis_felt",(.42,.46,.10),1.,sheen=.6,bump=900,bdist=.0012,breakup=1.,dirt=0,dust=.3)])
    P=[];
    for t in np.linspace(0,2*pi,70):A,B=.75,.25;P.append(tuple(.0333*Vector((A*cos(t)+B*cos(3*t),A*sin(t)-B*sin(3*t),2*math.sqrt(A*B)*sin(2*t)))))
    add(tube(P,.0011,6,flat=2),"tennis_seam",M,[mat("seam",(.52,.50,.42),.8,dust=.3)]);crumbs("toast",T(1.25,-3.05,0),40,.55,.0007,.0022);crumbs("grit",T(.45,-2.6,0),30,.8,.0005,.0014,(.12,.08,.05))
    # on the TV unit
    g=ph("gamepad",join=True,smudge=.6,dust=.4);base(g);g.matrix_world=T(-3.27,-1.36,LV.TVU["top"],-35)
def do_floor():
    # charger strip by the armchair, white phone cable to the side table
    M=T(-2.78,-5.42,0,14);st=add(rslab(.30,.055,.032,.012,.005),"strip",M,[whitepl])
    for i in range(4):
        add(bpy.data.meshes.get("PROPS_strip_socket") or lathe([(0,.0325),(.0165,.0325),(.018,.0333),(.0185,.0328),(.0185,.0318)],32),"strip_socket",M@T(-.105+i*.062,0,0),[mat("socket",(.45,.44,.41),.5,dust=.3)] if i==0 else [])
    add(rslab(.032,.032,.045,.005,.004),"charger",M@T(.081,0,.031,4),[whitepl]);add(rslab(.028,.040,.026,.006,.004),"plug_lamp",M@T(-.105,0,.031,-8),[blackpl])
    cablep("strip_cord",[(-2.925,-5.455,.017),(-2.99,-5.49,.006),(-3.02,-5.57,.004),(-2.90,-5.615,.004),(-2.74,-5.60,.004),(-2.64,-5.615,.02),(-2.605,-5.638,.16),(-2.60,-5.640,.285)],.0036,whitepl);add(rslab(.034,.038,.024,.006,.004),"strip_plug",T(-2.60,FW,.30,180,90),[whitepl])
    z=LV.SIDE["top"];z+=book("book_hardcover_01_cover65",T(-2.505,-3.965,z,12),True);z+=.0004+book("book_softcover_01_cover46",T(-2.50,-3.965,z+.0004,29),True);ZB=z
    cablep("phone_cable",[(-2.70,-5.40,.055),(-2.69,-5.37,.03),(-2.66,-5.30,.0035),(-2.72,-5.12,.0022),(-2.58,-4.98,.0022),(-2.66,-4.80,.0022),(-2.80,-4.72,.0022),(-2.74,-4.60,.0022),(-2.58,-4.62,.0022),(-2.60,-4.45,.0022),(-2.73,-4.33,.0024),(-2.745,-4.20,.06),(-2.716,-4.12,.42),(-2.692,-4.06,.505),(-2.665,-4.015,.512),(-2.625,-3.985,ZB+.004),(-2.56,-3.965,ZB+.0021),(-2.515,-3.945,ZB+.0021),(-2.49,-3.95,ZB+.0021)],.0017,whitepl);add(rslab(.0085,.022,.0055,.0025,.0015),"usb",T(-2.480,-3.953,ZB-.0002,-107),[whitepl])
    lib("slipper",T(-2.60,-3.42,.012,205),dust=.25);lib("slipper",T(-2.475,-3.30,.012,238),mirror=True,dust=.25);lib("plushdog",T(-1.47,-1.74,rz(-1.47,-1.74),-35),dust=.2,breakup=.4)
    bk=lib("basket2",T(-3.36,-1.72,0,8),dust=.3)
    # dust bunnies and lint
    lint=mat("lint",(.33,.31,.29),.95);B=[]
    for k in range(4):
        v=[];f=[]
        for i in range(90):
            p=RN.normal(0,.0075,3);p[2]=abs(p[2])*.55;d=RN.normal(0,1,3);d/=np.linalg.norm(d);c=RN.normal(0,.8,3);n=len(v);m=6
            for j in range(m):
                t=(j/(m-1)-.5)*RN.uniform(.012,.02);q=p+d*t+c*t*t*35;q[2]=max(q[2],.0003);v+=[tuple(q),(q[0]+.00016,q[1]+.0001,q[2]+.00012)]
            f+=[(n+2*j,n+2*j+1,n+2*j+3,n+2*j+2) for j in range(m-1)]
        me=mesh(v,f);me.name=f"PROPS_bunny{k}";me.materials.append(lint);B.append(me)
    for x,y,s in ((-2.60,-2.0,1.3),(-2.64,-2.35,.9),(-2.62,-3.1,1.1),(-3.12,-1.35,1.2),(-3.15,-.62,1.),(-1.02,-5.34,1.),(-1.63,-5.33,.8),(-.80,-5.60,1.2),(-3.5,-3.75,1.4),(-1.33,-.21,1.),(-.93,-.20,.9),(-.56,-.215,.8),(.78,-5.6,1.1),(-2.3,-5.6,1.2)):add(random.choice(B),"bunny",T(x,y,rz(x,y),RN.uniform(0,360),0,0,s),smooth=False)
    F=[]
    for k in range(6):
        P=[];h=RN.uniform(0,6);p=np.zeros(2)
        for i in range(12):h+=RN.normal(0,.5);p=p+np.array((cos(h),sin(h)))*RN.uniform(.0008,.0022);P.append((p[0],p[1],.0004+abs(RN.normal(0,.0006))))
        me=tube(P,.00009,3,cap=False);me.name=f"PROPS_fibre{k}";me.materials.append(mat("fibre%d"%(k%3),((.55,.53,.5),(.08,.08,.1),(.3,.12,.08))[k%3],.9));F.append(me)
    for i in range(190):
        x,y=(RN.uniform(-2.75,-1.2),RN.uniform(-3.7,-1.5)) if i<110 else (RN.uniform(-3.4,1.6),RN.uniform(-5.5,-.3));add(random.choice(F),"fibre",T(x,y,rz(x,y)+.0004,RN.uniform(0,360)),smooth=False)
def speaker(M):
    w,d,h=.112,.105,.185;move([add(bbox((-w/2,-d/2,0),(w/2,d/2,h),.009,4),"speaker",mats=[mat("speaker_wood",(.10,.055,.03),.45,dust=.7,smudge=.2,breakup=.4)]),add(bbox((-w/2+.006,d/2-.002,.008),(w/2-.006,d/2+.006,h-.008),.004,3),"speaker_cloth",mats=[mat("speaker_cloth",(.055,.055,.058),.95,bump="../other/ambientcg/Fabric030_2K/Fabric030_2K-JPG_Displacement.jpg",uvs=3,bdist=.0006,dust=.4)])],M)
def candle(M):
    g=mat("jar",(.55,.56,.54),.08,dust=.25,smudge=.5);g.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value=.28
    move([add(lathe(smoothprof([(0,0),(.036,0),(.038,.003),(.038,.085),(.0365,.0865),(.0352,.085),(.035,.006),(0,.005)],4),64),"jar",mats=[g]),add(lathe(smoothprof([(0,.006),(.0345,.006),(.0345,.006),(.0348,.049),(.033,.047),(.018,.043),(0,.0415)],4),48),"wax",mats=[mat("wax",(.58,.49,.33),.45,dust=.2,breakup=.4)]),add(tube([(0,0,.041),(.001,0,.047),(.0025,.001,.052)],.0008,6),"wick",mats=[mat("wick",(.01,.01,.01),.9)])],M)
def do_shelf():
    S=LV.SHELF;cx,yf,yb=S["x"],S["y"]+S["d"]/2,S["y"]-S["d"]/2;x0,x1=cx-.378,cx+.378;Z=[.083,.4305,.750,1.061,1.3915,1.80];H=lambda *k:["book_hardcover_01_cover%s"%n for n in k];F=lambda *k:["book_softcover_01_cover%s"%n for n in k]
    # seen from the room, +X is on the left of the picture
    lib("basket2",T(cx+.22,yf-.15,Z[0],4),dust=.4);z=Z[0]
    for n,a in (("magazine_01_cover17",2),("magazine_01_cover43",-5),("magazine_01_cover16",3),("catalogue_softcover_01_cover57",-8)):z+=book(n,T(cx-.18+jit(.01),yf-.13+jit(.01),z,90+a),True)+.0004
    fillrow(Z[1],x0,x1-.01,yf,3,H("02","36","07","48","80")+["catalogue_hardcover_01_cover44","catalogue_hardcover_01_cover55"])
    fillrow(Z[2],x0,x1-.425,yf,5,F("04","25","33","78"));speaker(T(x1-.085,yf-.085,Z[2],-7));zt=pile(Z[2],x1-.275,yf,H("54","83","13")+F("40"),4)
    e=ph("carved_wooden_elephant",join=True,dust=.5);es=base(e);e.matrix_world=T(x1-.265,yf-.10,zt,152,0,0,min(1,.15/float(es[2])))
    fillrow(Z[3],x0+.30,x1-.005,yf,7,F("58","12","67","14","59"));bx=mat("bookend",(.03,.03,.033),.5,metal=.6,dust=.5);add(bbox((-.001,-.05,0),(.001,.05,.14),.0005),"bookend",T(x0+.297,yf-.09,Z[3]),[bx])
    lib("alarm",T(x0+.09,yf-.06,Z[3],168),dust=.5);l=ph("lambis_shell",join=True,dust=.4);base(l);l.matrix_world=T(x0+.215,yf-.075,Z[3],25)
    pc=sheet("postcard",.148,.105,lambda u,v:.006*(2*u-1)**2,mat("postcard",img="art/cliff.jpg",rough=.4),12,8);pc.matrix_world=T(x0+.52,yf-.012,Z[3]+.0525,184)@T(0,0,0,0,90-11)
    fillrow(Z[4],x0,x0+.44,yf,9,H("75","42","51"));candle(T(x1-.075,yf-.07,Z[4]+.0046,20));v=ph("ceramic_vase_02",join=True,dust=.5);base(v);v.matrix_world=T(x1-.225,yf-.13,Z[4],60,0,0,.78)
    z=Z[5];gz=book("catalogue_hardcover_01_cover03",T(cx-.17,S["y"],z,86),True);bs=lib("basket",T(cx+.19,S["y"],z,4));w=ph("ceramic_vase_04",join=True,dust=.7);base(w);w.matrix_world=T(cx-.18,S["y"]+.01,z+gz,0,0,0,.62)
for n,f in dict(table=do_table,walls=do_walls,door=do_door,plants=do_plants,floor=do_floor,kitchen=do_kitchen,shelf=do_shelf).items():
    if ONLY is None or n in ONLY:
        f();print("DONE",n,len(COL.all_objects),flush=True)
finish(os.path.join(ROOT,OUT))
