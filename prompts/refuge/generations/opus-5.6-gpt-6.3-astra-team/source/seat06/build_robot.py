"""REFUGE / 06. Build only, with Blender -b --factory-startup -noaudio -P build_robot.py
All layout and manufacturing dimensions below are millimetres. Generated meshes are in metres.
"""
import os, sys
if sys.platform == "win32":
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode=True
from pathlib import Path
import time, math, random
from math import sin, cos, pi, radians, sqrt, atan2, hypot, tau
import bpy, bmesh
from mathutils import Matrix, Vector
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE.parent/"common"),str(HERE.parent/"seat07")]
import refuge_common as rc
START=time.perf_counter()
scene=rc.reset("REFUGE 06 | salvage")
ROOT=rc.collection("ROBOT")
def mat(name,col,r=.5,m=.05):
    a=rc.placeholder_material("M_"+name,col,r,m)
    a.diffuse_color=(*col,1)
    return a
W=mat("enamel_white",(.66,.624,.528),.42,.15)
Y=mat("enamel_yellow",(.89,.48,.043),.44,.17)
D=mat("steel_dark",(.061,.071,.075),.43,.74)
S=mat("steel_bare",(.28,.294,.28),.35,.82)
C=mat("chrome",(.69,.72,.74),.18,.93)
R=mat("rust_torn",(.205,.057,.017),.81,.39)
SOIL=mat("soil_crust",(.084,.048,.024),.89,0)
B=mat("rubber_black",(.011,.014,.016),.62)
T=mat("rubber_grey",(.055,.064,.069),.58)
K=mat("decal_black",(.009,.011,.011),.68)
G=mat("decal_grey",(.127,.136,.133),.7)
P=mat("decal_pale",(.699,.65,.497),.58)
L=mat("glass_lens",(.023,.16,.231),.14,.24)
H=mat("glass_lamp",(.27,.27,.22),.25,.18)
for glass,wt in [(L,.45),(H,.54)]:
    bs=next(x for x in glass.node_tree.nodes if x.type=="BSDF_PRINCIPLED")
    bs.inputs["Transmission Weight"].default_value=wt
    bs.inputs["Coat Weight"].default_value=.45
    bs.inputs["IOR"].default_value=1.49
V=Vector
X=V((1,0,0)); Z=V((0,0,1)); F=V((0,-1,0))
I=Matrix.Identity(4)
def tr(xyz): return Matrix.Translation(V(xyz))
def rot(a,axis="Y"):return Matrix.Rotation(radians(a),4,axis)
def basis(n,x=None):
    n=V(n).normalized()
    if x is None: x=X if abs(n.x)<.92 else -F
    x=(V(x)-n*n.dot(V(x))).normalized()
    y=n.cross(x)
    return Matrix((x,y,n)).transposed().to_4x4()
def station(name):
    global COL, TAG
    TAG=name
    COL=rc.collection("S6_"+name,ROOT)
def idname(name):
    if name.startswith("RIB_"):return name
    return TAG+"_"+name
def link(name,mesh,M):
    obj=bpy.data.objects.new(idname(name),mesh)
    COL.objects.link(obj)
    m=M.copy(); m.translation/=1000
    obj.matrix_world=m
    return obj
def model(name,verts,faces,m,M=I,b=0,smooth=False,segments=2,orient=True):
    me=bpy.data.meshes.new("S6_"+idname(name))
    me.from_pydata([V(p)*.001 for p in verts],[],faces)
    me.materials.append(m)
    if orient:
        bm=bmesh.new(); bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(me); bm.free()
    me.update()
    if smooth:
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    obj=link(name,me,M)
    if b:
        mod=obj.modifiers.new("Rolled edges","BEVEL")
        mod.width=b*.001
        mod.segments=segments
        mod.limit_method="ANGLE"; mod.angle_limit=radians(28); mod.harden_normals=True
        wn=obj.modifiers.new("Sheet normals","WEIGHTED_NORMAL")
        wn.keep_sharp=True; wn.weight=45
    return obj
def walls(n,j,k):
    return [(j*n+i,j*n+(i+1)%n,k*n+(i+1)%n,k*n+i) for i in range(n)]
def loft(name,loops,m,M=I,b=0,smooth=False,closed=False,segments=2):
    n=len(loops[0]); h=len(loops)
    assert all(len(l)==n for l in loops),name
    verts=sum(loops,[])
    faces=[]
    for j in range(h-1):faces+=walls(n,j,j+1)
    if closed:faces+=walls(n,h-1,0)
    else:faces+=[tuple(reversed(range(n))),tuple(range(n*(h-1),n*h))]
    return model(name,verts,faces,m,M,b,smooth,segments)
def plate(name,poly,y,d,m,M=I,b=1.5,segments=2):
    return loft(name,[[(x,t,z) for x,z in poly] for t in (y+d/2,y-d/2)],m,M,b,segments=segments)
def rect(x,z,w,h,c=0):
    a=x-w/2; l=z-h/2; r=x+w/2; u=z+h/2
    if not c:return [(a,l),(r,l),(r,u),(a,u)]
    return [(a+c,l),(r-c,l),(r,l+c),(r,u-c),(r-c,u),(a+c,u),(a,u-c),(a,l+c)]
def box(name,pos,size,m,M=I,b=2,c=0):
    w,d,h=size
    c=min(c,.35*min(w,h))
    b=min(b,.40*d,.42*(min(w,h)-2*c))
    return plate(name,rect(0,0,w,h,c),0,d,m,M@tr(pos),b)
def turn(name,pos,n,profile,m,M=I,N=32,smooth=True,b=0,closed=False,phase=0):
    angles=[tau*i/N+radians(phase) for i in range(N)]
    loops=[[(r*cos(a),r*sin(a),z) for a in angles] for r,z in profile]
    return loft(name,loops,m,M@tr(pos)@basis(n),b,smooth,closed)
def cyl(name,pos,n,r,d,m,M=I,N=32,b=1,phase=0):
    return turn(name,pos,n,[(r,-d/2),(r,d/2)],m,M,N,False,b,phase=phase)
def spindle(name,a,b,r,m,M=I,N=28,bev=1):
    a=V(a); v=V(b)-a
    return cyl(name,a+v*.5,v,r,v.length,m,M,N,bev)
def ring(name,pos,n,ri,ro,d,m,M=I,N=40,b=.75):
    h=d/2
    b=min(b,h*.8,(ro-ri)*.36)
    prof=[(ri,-h+b),(ri+b,-h),(ro-b,-h),(ro,-h+b),(ro,h-b),(ro-b,h),(ri+b,h),(ri,h-b)]
    return turn(name,pos,n,prof,m,M,N,True,closed=True)
def rawring(name,pos,n,ri,ro,d,m,M=I,N=40,b=1):
    h=d/2
    return turn(name,pos,n,[(ri,-h),(ro,-h),(ro,h),(ri,h)],m,M,N,False,b,True)
def oval(name,pos,rx,ry,h,m,M=I,N=48,b=1):
    return loft(name,[[(rx*cos(i*tau/N),ry*sin(i*tau/N),z) for i in range(N)] for z in (-h/2,h/2)],m,M@tr(pos),b)
def band(name,outer,inner,y,d,m,M=I,b=1):
    return loft(name,[[(x,t,z) for x,z in p] for p,t in [(outer,y+d/2),(outer,y-d/2),(inner,y-d/2),(inner,y+d/2)]],m,M,b,closed=True)
def beam(name,a,b,w,d,m,M=I,bev=2,c=0):
    a=V(a); v=V(b)-a
    return box(name,(0,0,0),(w,d,v.length),m,M@tr(a+v*.5)@basis(v,F.cross(v)),bev,c)
def spline(points,steps):
    p=[V(k) for k in points]
    out=[]
    for i,(a,b) in enumerate(zip(p,p[1:])):
        ma=(b-p[i-1])/2 if i else b-a
        mb=(p[i+2]-a)/2 if i+2<len(p) else b-a
        for j in range(steps):
            t=j/steps
            out.append(a+(b-a)*(t*t*(3-2*t))+ma*t*(1-t)**2-mb*t*t*(1-t))
    return out+[p[-1]]
def hose(name,pts,r,m,M=I,N=10,steps=5):
    line=spline(pts,steps)
    rings=[]; u=None
    for i,p in enumerate(line):
        t=(line[min(len(line)-1,i+1)]-line[max(0,i-1)]).normalized()
        if u is None:u=X if abs(t.x)<.92 else Z
        u=(u-u.dot(t)*t).normalized()
        v=t.cross(u)
        rad=r(i/(len(line)-1)) if callable(r) else r
        rings.append([p+rad*(u*cos(j*tau/N)+v*sin(j*tau/N)) for j in range(N)])
    return loft(name,rings,m,M,smooth=True)
FAST={}
def screw(name,pos,r,M=I,n=F,m=S,angle=0):
    # Linked production hardware. One mesh for each size and finish, recessed hex drive.
    Ma=M@tr(pos)@basis(n)@rot(angle,"Z")
    key=(r,m.name)
    if key in FAST:
        for suffix,me in FAST[key]:
            link(name+suffix,me,Ma)
        return
    w=turn(name+"_seat",(0,0,0),Z,[(r*.67,-r*.22),(r*1.26,-r*.22),(r*1.26,r*.13),(r*1.12,r*.23),(r*.67,r*.23)],D,Ma,16,True,closed=True)
    stud=turn(name,(0,0,0),Z,[(.62*r,-r),(.62*r,.08*r),(r,.08*r),(r,.54*r),(.85*r,.68*r),(.49*r,.68*r),(.4*r,.59*r),(.4*r,.27*r)],m,Ma,6,False)
    FAST[key]=[("_seat",w.data),("",stud.data)]
def dialbolts(name,pos,rho,count,r,M=I,offset=0,n=F,m=S):
    q=M@tr(pos)@basis(n)
    for j in range(count):
        a=tau*j/count+radians(offset)
        screw(name,(rho*cos(a),rho*sin(a),0),r,q,Z,m,angle=17*j+7)


def signed(x,power):return math.copysign(abs(x)**power,x)
def shaped(name,profiles,m,M,N=48,smooth=True,power=.8,b=0):
    # loft skin over parallel waterlines, optionally with fore/aft rake and upturned rim
    loops=[]
    for z,x,rx,ry,*curve in profiles:
        lip=curve[0] if curve else 0
        loops.append([(x+rx*signed(cos(t),power),ry*signed(sin(t),power),
                       z+lip*(.7*cos(t)**2+.3*cos(t))) for t in (tau*i/N for i in range(N))])
    return loft(name,loops,m,M,b,smooth)
def optic(name,pos,axis,r,M,glass=L,worklight=False):
    # Origin seats the objective in its socket. Each optical surface has separate geometry.
    q=M@tr(pos)@basis(axis)
    def p(pro):return [(x*r,z*r) for x,z in pro]
    def cut(s,pro,material,n=40,closed=True):
        return turn(name+s,(0,0,0),Z,p(pro),material,q,n,True,closed=closed)
    cut("_cup",[(.84,-.44),(.97,-.27),(1,-.17),(1,.012),(.955,.084),(.87,.084),(.859,-.16)],W if worklight else D)
    cut("_boot",[(.73,-.23),(.93,-.09),(.935,.136),(.884,.177),(.74,.16)],B)
    cut("_lockring",[(.728,-.09),(.888,.132),(.896,.20),(.842,.257),(.755,.25),(.736,.218)],S if worklight or r>42 else T)
    cut("_bright_edge",[(.714,.161),(.741,.20),(.793,.224),(.790,.253),(.736,.27),(.711,.24)],C)
    cut("_barrel",[(.54,-.2),(.732,-.19),(.731,.209),(.68,.26),(.637,.216),(.62,.13)],D)
    cut("_iris",[(.08,-.24),(.715,-.212),(.714,.05),(.64,.123),(.535,.052),(.455,-.065),(.08,-.13)],C if worklight else S)
    if worklight:
        cyl(name+"_bulb",(0,0,0),Z,.215*r,r*.28,P,q,24,.8)
    else:
        cyl(name+"_pupil",(0,0,-r*.05),Z,r*.47,r*.09,K,q,36,.35)
        # A recessed aperture, two dark radial baffles and a ground chrome stop.
        # The turned glass is closed in front of the housing. Generated XY remains
        # centred on the optical axis for seat 07's concentric coating.
        ring(name+"_inner",(0,0,0),Z,r*.315,r*.37,r*.06,C,q,32,.3)
        ring(name+"_field_stop",(0,0,.029*r),Z,r*.354,r*.472,r*.046,B,q,32,.26)
        rawring(name+"_iris_blades",(0,0,.015*r),Z,r*.247,r*.339,r*.060,D,q,10,.28)
        ring(name+"_iris_edge",(0,0,.043*r),Z,r*.252,r*.277,r*.024,S,q,32,.17)
    dome=cut("_dome",[(.085,.067),(.44,.074),(.655,.10),(.686,.154),(.674,.248),(.609,.344),(.496,.432),(.352,.50),(.177,.544),(.055,.551)],glass,48 if r>=40 else 36,False)
    if not worklight:
        # Match the lens coating to the real aperture behind the glass. A larger
        # texture-space diameter widens the central black stop without scaling the dome.
        me=dome.data
        me.use_auto_texspace=False
        me.texspace_location=(0,0,r*.00031)
        me.texspace_size=(r*.000847,r*.000847,r*.00026)
    if r>=35:
        # Thin opposing notches in the retaining ring
        for i in range(4):
            mm=q@rot(i*90+24,"Z")
            box(name+"_tab",(.84*r,0,.24*r),(.12*r,.107*r,.056*r),S,mm,b=.43)
def helmet(M):
    # Pressed mineral-fibre hat, curled front bill and the rolled safety edge
    dome=[(52,-6,159,129),(60,-6,171,139),(72,-6,171,140),(92,-6,166,137),
          (116,-6,155,128),(138,-6,135,113),(155,-6,108,93),(168,-6,73,63),
          (174,-6,38,34),(175.8,-6,13,12)]
    # Interpolate the pressing to keep the two shallow dents visible in glancing light.
    hatlines=[]
    for j,(a,b) in enumerate(zip(dome,dome[1:])):
        hatlines.append(a)
        hatlines.append(tuple((u+v)*.5+((v-dome[max(0,j-1)][i])-(dome[min(len(dome)-1,j+2)][i]-u))*.0625 for i,(u,v) in enumerate(zip(a,b))))
    hatlines.append(dome[-1])
    shaped("Crown",hatlines,W,M,80,True,.89)
    shaped("Hat_underseal",[(47,12,183,143,-8),(50,18,196,154,-9),(55,18,197,155,-9),(60,10,184,142,-5)],B,M,56,True,.82)
    shaped("Brim",[(50,18,192,150,-10),(53,18,202,159,-11),(59,18,203,160,-11),
                   (62,18,201,158,-11),(69,1,182,147,-5),(77,-6,172,141,-2)],W,M,64,True,.82)
    shaped("Brim_bead",[(63,18,195,155,-10),(64,17,195,155,-10),(67,13,190,151,-9)],S,M,64,True,.82)
    # Raised longitudinal ribs fit the actual waterlines, including a thicker yellow spine
    path=[]
    for direction in [-1,1]:
        rows=dome[2:] if direction==-1 else reversed(dome[2:])
        for z,x,rx,ry in rows:
            path.append((x+direction*rx,z,ry))
    def ridge(name,base,width,relief,m,under=False):
        # Points on the crown interpolated on transverse sections
        profile=[]
        for j,(x,z,ry) in enumerate(path):
            v=(x+6)/171
            h=z-65
            a=atan2(h/112,v)
            off=base
            # Cosine-adjusted longitudinal oval for the shell flutes
            fi=abs(off)/140
            sx=1-.47*fi**2; sz=1-.40*fi**2
            x=-6+(x+6)*sx
            z=65+(z-65)*sz
            n=V((cos(a)*.72,0,sin(a))).normalized()
            mid=V((x,off,z-(1 if name=="Crown_spine_seat" else 0)))
            wid=width*(.9+.10*sin(a))
            inset=-13 if name=="Crown_spine_seat" else -10
            profile.append([mid+V((0,sg*wid/2,0))+n*dz for sg,dz in [(-1,inset),(1,inset),(1,relief-2),(.8,relief),(-.8,relief),(-1,relief-2)]])
        return loft(name,profile,m,M,b=1.1,smooth=False)
    ridge("Crown_spine_seat",0,46,6,D)
    ridge("Crown_spine",0,39,12,Y)
    for s in [-1,1]:
        ridge("Pressed_flute",s*71,15,6,W)
        ridge("Pressed_flute",s*99,11,4.5,W)
    # Circumferential retaining strap
    shaped("Helmet_band",[(77,-6,170,140),(78,-6,173,142),(88,-6,172,141),(89,-6,169,138)],D,M,56,True,.89)
    for s in (-1,1):
        box("Hat_clasp",(-76,s*135,82),(31,11,23),S,M,2,4)
        screw("Hat_catch",(-76,s*141,82),4.5,M,(0,s,0))
    # Miner's lamp on a riveted fork. Tilt toward camera independently of the skull.
    axis=V((.87,-.47,.10)).normalized()
    lamp=V((147,-56,108))
    spindle("Lamp_post",lamp-axis*28,lamp+axis*11,40,D,M,36,2)
    spindle("Lamp_housing",lamp-axis*10,lamp+axis*16,43,Y,M,40,3)
    optic("Lamp",lamp+axis*23,axis,43,M,H,True)
    hose("Lamp_wire",[(-153,-57,73),(-164,-61,124),(-135,-62,172),(-67,-55,205),
                      (13,-44,187),(86,-32,170),(121,-42,138),(143,-53,134)],2.65,B,M,10,7)
    hose("Lamp_return",[(-167,-48,71),(-182,-36,125),(-129,-17,172),(-43,21,190),
                        (35,28,181),(117,4,156),(151,-20,116)],1.7,D,M,8,6)
def crush_helmet(M):
    # Low, glancing impact above the right temple. Distort the assembly together,
    # so the flutes crease with the shell and the folded lip still fits the brim.
    impact=[((30,-119,125),(45,46,24),(1,6,-3.5)),((65,-109,140),(31,36,18),(-1,2,-1.5)),
            ((163,-101,53),(36,44,33),(-3,4.5,4.7)),((-58,-154,57),(27,32,24),(2,3,-2.4))]
    for ob in COL.objects:
        if not ob.name.startswith(("HEAD_Crown","HEAD_Brim","HEAD_Hat","HEAD_Pressed","HEAD_Helmet")):continue
        for v in ob.data.vertices:
            p=v.co*1000
            for center,width,delta in impact:
                q=p-V(center)
                d=sum((u/w)**2 for u,w in zip(q,width))
                if d < 2.25:
                    p+=V(delta)*(math.exp(-d*2.6)-.16*math.exp(-((d-.80)/.36)**2))
            v.co=p*.001
        ob.data.update()
def head():
    station("HEAD")
    M=tr(rc.HEAD_C*1000)@rot(-18,"Z")@rot(23)@Matrix.Scale(1.15,4)
    helmet(M)
    crush_helmet(M)
    # Near-continuous dark face band. Gentle downward slope at the brow.
    shaped("Skull",[(-131,-12,112,82),(-116,-10,136,99),(-66,-4,156,119),
           (-40,-3,163,123),(28,-4,167,124),(58,-2,153,120)],D,M,48,True,.78)
    shaped("Visor_gasket",[(-54,-2,159,118),(-43,-2,171,129),(-33,-2,171,131),
           (41,-2,172,131),(59,-2,167,128)],B,M,56,True,.79)
    shaped("Visor_rail",[(-48,1,169,129),(-45,1,174,133),(-41,1,174,133),(-38,1,171,129)],S,M,52,True,.79)
    for i,(pos,n,r) in enumerate([((15,-145,1),(.18,-1,-.065),53),((105,-133,2),(.51,-.91,-.085),40),
                                    ((179,-79,1),(.83,-.54,-.11),32)]):
        axis=V(n).normalized()
        reach=.81 if i==2 else .51
        ring("Lens_spacer",V(pos)-axis*r*(.055+.5*reach),axis,.65*r,.972*r,r*reach,D,M,40,1.1)
        ring("Lens_gasket",V(pos)-axis*r*.17,axis,.88*r,1.025*r,r*.14,B,M,40,.85)
        optic("Eye_"+str(i+1),pos,axis,r,M)
    # Enamel jaw and its isolated dark shock gasket
    shaped("Jaw_seal",[(-145,20,107,74),(-134,16,129,92),(-118,14,137,103),
                       (-83,12,144,113),(-58,9,154,116)],B,M,32,False,.67,b=2)
    shaped("Mandible",[(-155,22,86,55),(-150,23,102,69),(-132,24,129,95),
                       (-101,24,140,100),(-92,24,141,101)],W,M,32,False,.6,b=2.5)
    shaped("Chin_pad",[(-143,37,116,76),(-135,43,118,85),(-127,42,119,88)],D,M,32,True,.63)
    jaw=[(-89,-100),(-52,-89),(125,-82),(132,-99),(118,-123),(79,-144),(-29,-140),(-93,-115)]
    plate("Jaw_support",jaw,-94,30,D,M,3)
    plate("Jaw",[(x,z-5) for x,z in [(-67,-104),(-47,-100),(122,-90),(116,-115),(76,-135),(-22,-131)]],-109,13,W,M,2.5)
    # Cheek follows the angled jaw. Black channel separates the plates.
    outline=[(-136,-54),(-107,-25),(-59,-14),(-41,-20),(-17,-44),(95,-43),(116,-57),(107,-90),
             (83,-108),(5,-112),(-40,-99),(-78,-70),(-114,-73)]
    plate("Cheek_gasket",outline,-118,26,B,M,3)
    shell=[(-130,-52),(-111,-32),(-59,-21),(-46,-24),(-21,-49),(94,-48),(111,-59),
           (103,-87),(81,-103),(5,-107),(-36,-94),(-76,-65),(-115,-68)]
    plate("Cheek",shell,-134,15,W,M,2.7)
    # Short wrap ending at the respiratory inlet
    q=M@tr((106,-124,-77))@rot(39,"Z")
    box("Cheek_fold",(30,0,0),(77,17,47),W,q,4,9)
    box("Muzzle",(71,10,0),(18,54,50),D,q,3,6)
    for j in range(3):
        box("Muzzle_grille",(72,-16.7,13*j-13),(15,4,4.5),S,q,1)
    for x,z in [(-28,-69),(87,-63),(79,-92),(-31,-121),(91,-123)]:
        screw("Guard_lock",(x,-142 if z>-110 else -116,z),4.3,M)
    vent=M@tr((25,-142,-76))@rot(-2)
    def ellipse(a,b):
        return [(a*signed(cos(tau*i/32),.83),b*signed(sin(tau*i/32),.83)) for i in range(32)]
    plate("Vent_inset",ellipse(45,20),0,3,K,vent,.7)
    band("Vent_lip",ellipse(47,22),ellipse(42,17),-1.4,5,S,vent,.65)
    for i in range(-2,3):
        z=i*6.1
        box("Vent_louvre",(0,-3.3,z),(80-5*i*i,5,2.5),D,vent@tr((0,0,z))@rot(-23,"X")@tr((0,0,-z)),.6)
    # Ribbed earpiece, housing, and external service loop
    ear=M@tr((-106,-132,-6))
    box("Receiver_case",(0,17,1),(131,70,139),D,ear,5,25)
    box("Ear_guard",(-6,-10,2),(124,31,131),W,ear,4,22)
    cyl("Ear_socket",(0,-26,0),F,58,17,B,ear,40,2)
    ring("Ear_band",(0,-34,0),F,44,55,14,S,ear,44,1.5)
    cyl("Receiver",(0,-39,0),F,42,12,W,ear,44,2.3)
    ring("Receiver_port",(0,-44,0),F,14,23,6,D,ear,36)
    cyl("Receiver_hub",(0,-49,0),F,13.5,10,Y,ear,12,1.4)
    screw("Receiver_nut",(0,-54,0),6,ear)
    dialbolts("Ear_bolt",(0,-41,0),49,6,3.8,ear,15,m=D)
    for s in (-1,1):
        base=V((-155,-75 if s<0 else 67,26))
        aim=V((-.82,-.17*s,.75 if s<0 else 1)).normalized()
        spindle("Aerial_socket",base,base+aim*43,12,D,M,16,1.6)
        spindle("Aerial_nut",base+aim*37,base+aim*51,9,S,M,6,1.3)
        p=base+aim*50
        path=[p,p+aim*47,p+aim*61+V((-9,0,4)),V((-309,-79,109) if s<0 else (-250,57,118)),
              V((-359,-80,78) if s<0 else (-277,48,143))]
        hose("Aerial",path,2.8,T,M,8,4)
        spindle("Aerial_cap",path[-1],path[-1]+(path[-1]-path[-2]).normalized()*11,4.1,B,M,10,.6)
    hose("Ear_loop",[(-131,-156,-42),(-173,-170,-73),(-233,-143,-80),(-255,-108,-28),
                     (-218,-91,7),(-165,-86,18)],6.4,B,M,12,7)
    hose("Ear_core",[(-125,-150,-46),(-171,-158,-80),(-219,-138,-83),(-248,-106,-35),
                     (-222,-84,5),(-159,-74,29)],2.3,R,M,8,6)
    # Rear power pack, cooling fins
    box("Occipital",(-151,2,-22),(57,204,115),D,M,6,14)
    for i in range(5):
        box("Heat_sink",(-182,1,16-i*14),(12,165,7),S if i==0 else D,M,1.4)


# Purpose-drawn stencil, units 70 x 100. Every island is a separate actual cut mask.
def quad(x1,z1,x2,z2):return [(x1,z1),(x2,z1),(x2,z2),(x1,z2)]
GLYPHS={
 "R":[quad(0,0,19,100),[(26,100),(57,100),(70,87),(70,53),(58,41),(53,41),(72,0),(49,0),
        (31,41),(26,41),(26,60),(47,60),(50,63),(50,78),(47,81),(26,81)]],
 "E":[[(0,0),(0,100),(67,100),(67,81),(21,81),(21,19),(67,19),(67,0)],quad(28,42,58,60)],
 "F":[[(0,0),(0,100),(67,100),(67,80),(21,80),(21,0)],quad(28,41,58,60)],
 "U":[[(0,100),(21,100),(21,24),(26,19),(32,19),(32,0),(14,0),(0,14)],
      [(39,0),(56,0),(70,14),(70,100),(49,100),(49,24),(44,19),(39,19)]],
 "G":[[(33,100),(14,100),(0,86),(0,14),(14,0),(33,0),(33,19),(25,19),(21,23),(21,77),(25,81),(33,81)],
      [(40,100),(56,100),(70,86),(70,70),(49,70),(49,77),(45,81),(40,81)],
      [(33,56),(70,56),(70,0),(40,0),(40,19),(49,19),(49,38),(33,38)]],
 "M":[[(0,0),(0,100),(20,100),(35,53),(50,100),(70,100),(70,0),(53,0),(53,61),(41,19),(29,19),(17,61),(17,0)]],
 "I":[quad(24,0,46,100)],
 "N":[[(0,0),(0,100),(19,100),(51,39),(51,100),(70,100),(70,0),(51,0),(19,62),(19,0)]],
 "1":[[(6,78),(31,100),(49,100),(49,18),(66,18),(66,0),(7,0),(7,18),(29,18),(29,75),(6,57)]],
 "2":[[(0,67),(0,86),(14,100),(56,100),(70,86),(70,62),(22,20),(70,20),(70,0),(0,0),(0,24),
        (49,68),(49,78),(46,81),(24,81),(21,78),(21,67)]],
 "3":[[(0,100),(56,100),(70,86),(70,59),(60,50),(70,41),(70,14),(56,0),(0,0),(0,19),
       (46,19),(49,22),(49,38),(46,41),(19,41),(19,59),(46,59),(49,62),(49,78),(46,81),(0,81)]],
 "4":[[(39,0),(39,20),(0,20),(0,39),(35,100),(55,100),(21,39),(39,39),(39,56),(59,56),
       (59,39),(70,39),(70,20),(59,20),(59,0)]],
 "7":[[(0,100),(70,100),(70,81),(34,0),(11,0),(48,81),(0,81)]],
 "S":[[(70,72),(50,72),(50,81),(20,81),(20,61),(56,61),(70,47),(70,14),(56,0),(14,0),(0,14),
       (0,29),(20,29),(20,19),(50,19),(50,42),(14,42),(0,56),(0,86),(14,100),(56,100),(70,86)]],
 "C":[[(70,67),(50,67),(50,81),(21,81),(21,19),(50,19),(50,33),(70,33),(70,14),(56,0),(14,0),
       (0,14),(0,86),(14,100),(56,100),(70,86)]],
 "-":[quad(12,40,58,58)],
 " ":[]
}
def marks(name,polys,m,M):
    pts=[];faces=[]
    for p in polys:
        area=sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(p,p[1:]+p[:1]))
        if area<0:p=p[::-1]
        n=len(pts);pts.extend((x,0,z) for x,z in p)
        faces.append(tuple(range(n,n+len(p))))
    return model(name,pts,faces,m,M,orient=False)
def stencil(name,letters,pos,w,h,m,M=I,gap=13):
    widths=[{"I":22," ":29,"-":46}.get(a,70) for a in letters]
    advance=sum(widths)+gap*(len(letters)-1)
    x=-advance*.5
    polys=[]
    for a,span in zip(letters,widths):
        for shape in GLYPHS[a]:
            polys.append([((x+u-(70-span)*.5)*w/advance,(v-50)*h/100) for u,v in shape])
        x+=span+gap
    return marks(name,polys,m,M@tr(pos))
def insignia(M):
    # Rescue service badge with an arrow cut from a hexagonal shield
    q=M@tr((-168,-133.43,14))
    h=[(-31,-18),(0,-36),(31,-18),(31,18),(0,36),(-31,18)]
    inn=[(x*.77,z*.77) for x,z in h]
    band("Chevron_edge",h,inn,0,.16,K,q,0)
    marks("Chevron",[[(-17,1),(0,18),(17,1),(17,-11),(5,1),(5,-16),(-5,-16),(-5,1),(-17,-11)]],K,q)
    stencil("REFUGE","REFUGE",(39,-133.43,13),310,70,K,M,12)
    stencil("Mine_ID","MINE 17",(-81,-130.93,-80),148,24,G,M,18)
    box("Rescue_plate",(125,-132.1,-76),(112,3.2,33),D,M,1.3,4)
    stencil("RESCUE","RESCUE",(125,-134.12,-76),84,17,P,M,14)
    for x in [76,174]:
        screw("Tag_pin",(x,-134,-76),2.15,M)
def shoulder():
    station("SHOULDER")
    q=tr(rc.SHOULDER_C*1000)@rot(9.5)
    box("Transom",(8,59,2),(439,190,291),D,q,11,53)
    box("Isolation_seam",(0,18,0),(454,200,314),B,q,7,56)
    box("Rear_pan",(0,72,0),(458,110,318),W,q,7,51)
    box("Case",(0,-56,0),(460,143,320),W,q,9,51)
    # Three pressings on the broad shoulder in the plane of the lettering
    plate("Top_fascia",[(-221,72),(221,72),(221,104),(177,148),(-177,148),(-221,104)],-126,9,W,q,2.2)
    plate("Lower_fascia",[(-220,-46),(220,-46),(220,-103),(178,-146),(63,-146),(50,-134),
                           (-51,-134),(-64,-146),(-178,-146),(-220,-103)],-126,9,W,q,2.2)
    box("Safety_stripe",(0,-127,13),(454,12,111),Y,q,2,5)
    for s in (-1,1):
        box("Stripe_return",(s*228,-59,13),(6,132,111),Y,q,1.8)
        box("Rear_stripe",(s*228,71,13),(6,104,111),Y,q,1.8)
        box("Side_rail",(s*228,12,21),(13,28,193),S,q,3,6)
        box("Crown_latch",(s*139,12,162),(40,50,13),S,q,3)
        box("Top_lug",(s*137,-48,159),(57,111,13),W,q,4)
    for i,(x,z) in enumerate([(-181,99),(-143,122),(182,100),(146,122),(-187,-88),(-154,-118),(188,-94),(152,-118)]):
        screw("Armour_bolt",(x,-131,z),7,q,m=S,angle=19*i+3)
    box("Top_recess",(0,-131,111),(190,3,25),D,q,1.2,8)
    box("Top_handle",(0,-134,108),(161,9,9),S,q,2,3)
    for x in [-66,66]:
        box("Latch",(x,-134,117),(18,12,22),D,q,1.25,4)
    insignia(q)
    # Concentric shoulder bearing centred exactly on the common joint
    j=tr(rc.JOINT_C*1000)
    box("Yoke",(0,16,151),(201,156,112),D,j,7,17)
    for s in (-1,1):
        box("Hanger",(s*88,-13,144),(39,128,101),S,j,5,9)
    cyl("Main_pivot",(0,55,0),F,133,279,D,j,56,4)
    cyl("Joint_drum",(0,-55,0),F,148.5,105,D,j,64,5)
    ring("Impact_band",(0,-102,0),F,126,150,22,S,j,64,2.5)
    ring("Dust_seal",(0,-111,0),F,115,130,15,B,j,64,1.5)
    ring("Joint_flange",(0,-112,0),F,82,117,22,D,j,56,2.5)
    ring("Joint_stator",(0,-120,0),F,74,95,12,S,j,56,1.6)
    ring("Inner_groove",(0,-128,0),F,71,79,8,B,j,48,1.2)
    ring("Bearing",(0,-125,0),F,40,68,28,D,j,48,2.4)
    ring("Lock_washer",(0,-138,0),F,26,48,14,S,j,40,2)
    cyl("Hub",(0,-147,0),F,36,31,C,j,6,3,16)
    cyl("Hex_recess",(0,-162,0),F,15,4,D,j,6,.8,16)
    dialbolts("Rim_lock",(0,-114,0),138,18,7,j,10,m=D)
    dialbolts("Stator_lock",(0,-124,0),105,9,5,j,20,m=S)
    for i in range(3):
        m=j@rot(i*120+30)
        plate("Radial_saddle",[(-17,62),(17,62),(29,132),(18,153),(-18,153),(-29,132)],-122,25,W,m,3.2)
        box("Bracket_foot",(0,-91,147),(40,73,16),S,m,2.5)
        screw("Bracket_lock",(0,-136,128),10,m,m=D)
        screw("Bracket_pin",(0,-135,84),6,m)


def neck():
    station("NECK")
    a=V((-864,43,1344)); v=V((-742,15,1494))-a
    bow=V((-v.z,0,v.x)).normalized()*(v.length*.48)
    def pivot(t):
        return tr(a+v*t+bow*(t*(1-t)))@basis(v+bow*(1-2*t),-F)
    q=pivot(0)
    cyl("Socket",(0,0,-20),Z,105,69,D,q,40,4)
    ring("Socket_clamp",(0,0,5),Z,67,94,22,S,q,40,2)
    # Wide base supporting the folds. The back edge tucks inside the nape.
    turn("Gaiter_socket",(0,0,0),Z,[(90,-32),(111,-21),(114,-10),(114,13),(109,18),(97,21),(93,30),
            (92,35),(86,41),(75,41),(75,-24)],D,q,44,True,closed=True)
    ring("Socket_lip",(0,0,36.5),Z,80,96,14,S,q,44,1.3)
    for aa in [210,240,270,300,330]:
        qq=q@rot(aa,"Z")
        screw("Base_bolt",(112,0,3),6.5,qq,X)
    hose("Spindle",[a+v*t+bow*t*(1-t) for t in [0,.25,.5,.75,1,1.13]],55,D,I,24,4)
    pr=[(68,1)]
    for j in range(9):
        for dr,dz in [(66,0),(67,3),(83,8),(84,11),(82,14),(68,19)]:
            pr.append((dr-4*j/8,9+j*19+dz))
    pr.append((65,184))
    # Flex the bellows along the loaded arc. Rib spacing compresses on the inside.
    rings=[]
    for r,z in pr:
        rot0=pivot(z/193)
        rings.append([rot0@V((r*cos(j*tau/36),r*sin(j*tau/36),0)) for j in range(36)])
    loft("Bellows",rings,B,I,smooth=True)
    # Two crimped chrome bands run around the ends of the gaiter. They are narrow
    # enough to keep the rubber ribs dominant in the wide silhouette.
    for s in (.20,.827):
        ring("Bellows_crimp",(0,0,0),Z,72,87.5,8,S,pivot(s),36,.9)
        ring("Bellows_bead",(0,0,0),Z,83.5,88.5,3.4,C,pivot(s),36,.65)
    ring("Head_clamp",(0,0,0),Z,58,80,24,S,pivot(.96),40,2)
    cyl("Turntable",(0,0,16),Z,83,31,D,pivot(1),40,3)
    path=[(-914,57,1309),(-976,34,1386),(-981,-6,1457),(-947,-30,1501),
          (-856,-52,1516),(-796,-65,1533)]
    hose("Power_conduit",path,21,B,I,16,8)
    for j,(p0,p1) in enumerate([(path[0],path[1]),(path[-1],path[-2])]):
        p0=V(p0);ax=(V(p1)-p0).normalized()
        spindle("Flex_gland",p0,p0+ax*39,28,D,I,12,2)
        ring("Flex_collar",p0+ax*40,ax,18,25,14,S,I,24,1.2)
    for a,b in [(path[1],path[2]),(path[3],path[4])]:
        q0=V(a); q1=V(b); v=(q1-q0).normalized()
        ring("Conduit_clamp",q0,v,18,23.5,14,S,I,24,1)
        ring("Conduit_sleeve",q0+v*11,v,18,23.9,7,D,I,24,.8)
    hose("Control_line",[(-936,-29,1326),(-966,-58,1407),(-949,-69,1470),
                        (-894,-88,1502),(-800,-101,1525)],7,T,I,10,6)
    hose("Harness",[(-759,63,1354),(-722,42,1393),(-691,21,1440),(-685,18,1515)],12,D,I,12,6)
def frame():
    station("SPINE")
    # One deep structural backbone with separate access panels and rail.
    beam("Backbone",(-941,64,1199),(-391,71,709),202,206,D,I,11,37)
    beam("Underslung",(-897,76,1008),(-335,65,468),147,217,D,I,9,37)
    body=[(-1020,1190),(-945,1349),(-819,1393),(-671,1291),(-582,1164),
          (-370,932),(-332,758),(-315,540),(-223,375),(-258,248),(-395,328),
          (-799,684),(-946,873)]
    plate("Spar",body,33,296,D,I,13)
    # Bevelled shoulder socket ties the upper arm to the central keel
    cyl("Cross_shaft",(-1000,1,1213),F,130,343,D,I,44,8)
    box("Collar_foot",(-859,43,1317),(234,249,122),S,I,8,36)
    q=tr((-718,-60,1200))@rot(39)
    box("Nape",(0,21,0),(291,153,178),W,q,8,32)
    box("Nape_flange",(-76,-58,-8),(97,28,191),D,q,5,16)
    for z in (-71,52):
        screw("Spine_lock",(-76,-73,z),10,q)
    plate("Gusset",[(-909,1198),(-802,1258),(-624,1101),(-726,960),(-902,1051)],-125,32,W,I,6)
    plate("Scapula",[(-897,1135),(-831,1175),(-647,1028),(-667,906),(-749,797),
                      (-937,957)],-146,48,D,I,6)
    plate("Scapula_plate",[(-914,1069),(-832,1143),(-685,1017),(-742,921),(-826,926),(-917,964)],-173,18,W,I,4)
    for j in range(4):
        q=tr((-809,-183,1028))@rot(39)
        box("Scapula_louvre",(0,-1,36-24*j),(117,5,12),B,q,1.2,5)
        box("Scapula_fins",(0,-5,40-24*j),(105,5,4),S,q,1.1)
    # Chest wall stops below the bowl. Dark liner behind the separated ribs.
    plate("Thorax",[(-847,840),(-682,1084),(-590,1065),(-420,927),(-213,593),
          (-193,465),(-196,317),(-250,203),(-512,351),(-741,559)],-138,60,D,I,8)
    plate("Flank",[(-810,824),(-691,999),(-561,969),(-159,531),(-123,442),
          (-157,330),(-311,196),(-716,487),(-796,596)],-162,36,B,I,5)
    for j in range(7):
        x=-697+j*82; z=821-j*68
        beam("Recessed_fin",(x,-182,z),(x-75,-182,z-210),44,25,D,I,3,7)
    beam("Top_rail",(-622,-156,1027),(-115,-168,523),82,58,S,I,5,14)
    beam("Seat_rail",(-744,-136,610),(-155,-137,183),81,97,D,I,4,11)
    hose("Oil_return",[(-848,-134,798),(-831,-170,638),(-741,-189,504),(-523,-165,317),
                        (-229,-112,193),(-81,-77,214)],23,B,I,14,6)
    hose("Air_return",[(-812,-136,758),(-818,-146,645),(-732,-146,534),
                        (-549,-175,363),(-307,-135,253)],11,T,I,12,6)
    # Shadowed joint between the near plate and the shell. Only a few centimetres
    # survive above the ground even on bare rock.
    beam("Undercarriage",(247,64,197),(710,66,22),185,285,D,I,8,26)
    for i in range(4):
        x=335+i*55
        beam("Abdomen_lug",(x,-71,213-i*11),(x+74,-72,11-i*11),38,82,S if i==1 else D,I,4,8)
    # Rigid seat under cavity, sloping down into the buried tail
    plate("Abdominal_beam",[(-340,472),(-218,385),(380,343),(532,301),(398,68),
           (148,62),(-324,200)],39,295,D,I,8)
    plate("Belly_pan",[(-300,323),(-141,417),(86,368),(300,230),(273,94),
           (47,71),(-165,132)],-111,58,S,I,6)
    for i in range(6):
        x=-140+i*66; z=330-i*21
        beam("Belly_rail",(x,-165,z),(x+83,-160,z-162),37,47,D,I,4,7)
def arm():
    station("ARM")
    j=rc.JOINT_C*1000
    elbow=V((-1475,-300,94))
    v=j-elbow; length=v.length
    q=tr(elbow)@basis(v,(-F).cross(v))
    # The arm is square at its fixed end, polished piston toward the elbow.
    box("Humerus",(0,22,length*.5),(113,122,length-106),D,q,7,28)
    drop=length-770
    box("Rigid_bar",(-45,0,391+drop/2),(94,130,462+drop),S,q,6,22)
    box("Rear_guard",(-61,-28,433+drop*.60),(91,129,356+drop*.8),W,q,7,29)
    box("Guard_seam",(-60,-95,437+drop*.60),(53,9,300+drop*.8),D,q,2,12)
    box("Guard_rail",(-61,-100,443+drop*.60),(28,11,265+drop*.8),W,q,2,6)
    for z in (314+drop*.2,566+drop):
        screw("Guard_pin",(-60,-105,z),6,q)
    p=V((38,-70,0))
    spindle("Cylinder",p+Z*(370+drop*.60),p+Z*(669+drop),43,D,q,32,3)
    spindle("Pressure_tube",p+Z*(384+drop*.6),p+Z*(573+drop),42,W,q,32,2)
    spindle("Piston",p+Z*95,p+Z*(413+drop*.6),22,C,q,32,.7)
    for z,d,r,m in [(379,23,48,S),(358,20,39,B),(342,17,33,S),(589,39,46,Y),
                    (619,16,46,S),(155,12,30,S),(131,32,33,D)]:
        z+=drop*(1 if z>500 else .6 if z>300 else 0)
        cyl("Ram_gland",p+Z*z,Z,r,d,m,q,28,1.9)
    hose("Feed",[(42,-30,621+drop),(91,-33,566+drop),(99,-37,385+drop*.6),(102,-44,229),(67,-52,146),
                 (33,-38,105)],10,B,q,10,7)
    cyl("Elbow",(0,0,0),F,132,212,D,q,44,5)
    cyl("Elbow_face",(0,-111,0),F,115,29,S,q,48,3)
    ring("Elbow_rim",(0,-123,0),F,76,104,21,D,q,48,2)
    ring("Elbow_axle",(0,-132,0),F,23,68,24,W,q,44,2.2)
    cyl("Elbow_pin",(0,-142,0),F,31,34,D,q,8,2)
    dialbolts("Elbow_lock",(0,-134,0),91,10,7,q,18)
    box("Buried_forearm",(3,9,-176),(188,199,320),D,q,10,44)
    box("Cuff",(0,2,-156),(205,222,91),W,q,7,24)
def ribs():
    station("RIB")
    for i in range(4):
        p=V((-560,-220,980)).lerp(V((-160,-240,560)),i/3)
        q=tr(p)@rot(20)
        # Matching rings around a real through-slot. Clevis seat includes a backing lug.
        outer=[(-26,-396),(26,-396),(37.5,-384),(37.5,-360),(37.5,-56),
               (37.5,3),(21,24),(-21,24),(-37.5,3),(-37.5,-56),(-37.5,-360),(-37.5,-384)]
        inner=[(-5,-320),(5,-320),(10,-315),(10,-300),(10,-155),(10,-139),(5,-134),
               (-5,-134),(-10,-139),(-10,-155),(-10,-300),(-10,-315)]
        band("RIB_"+str(i+1),outer,inner,0,24,W,q,2.6)
        box("Bridge",(0,31,-5),(99,67,78),D,q,4,19)
        for j in [-1,1]:
            box("Cheek",(j*43,10,-7),(14,68,66),S,q,2.4,6)
        cyl("Hinge",(0,-12,0),F,27,19,D,q,24,1.5)
        ring("Retainer",(0,-20,0),F,13,22,8,S,q,28)
        cyl("Clevis_pin",(0,-23,0),F,12,15,S,q,12,1.2)
        # Split cotter, its two unequal tails uncurl below the clevis.
        keep=q@rot([38,-32,46,31][i])
        box("Keeper",(0,-30,0),(12,3.2,7),B,keep,.6)
        hose("Cotter",[(-3,-28,-20),(-2.5,-31,-9),(-2.5,-32,7),(-4.9,-32,14),
                       (0,-32,19),(4.9,-32,14),(2.5,-32,7),(2.5,-32,-10),
                       (8,-29,-23)],1.55,S,keep,8,3)
        # Same underpaint, even on the partly oxidized R-2.
        edge=[(-32,-87),(-28,-92),(-7,-92),(1,-90),(10,-92),(32,-92),(32,-53),(29,-50),
              (4,-50),(-1,-52),(-7,-50),(-29,-50),(-32,-53)]
        marks("ID_pad_"+str(i+1),[edge],P,q@tr((0,-12.16,0)))
        stencil("ID_"+str(i+1),"R-"+str(i+1),(0,-12.50,-71),57,29,K,q,9)
        box("Slider",(0,28,-222),(31,20,259),D,q,2,5)
        p=-236+i*15
        cyl("Follower",(0,10,p),F,9,31,S,q,16,.8)
        screw("Guide_lock",(0,-5.5,p),5,q,m=D)
        for z in (-108,-340):
            box("Stamped_seam",(0,-12.4,z),(43,2,4),S,q,.6)
        for j in [-1,1]:
            box("Rail",(j*25,-12,-235),(4,3,206),W,q,1.15)
        box("Foot",(0,8,-366),(81,56,49),D,q,3,11)
        box("Toe",(0,-19,-369),(69,10,39),W,q,2.3,7)
        for j in [-1,1]:screw("Heel_bolt",(j*18,-24,-370),5.8,q)
        if i==1:
            # Worn-through spots continue the chipped lip along the second slot
            for z in [-152,-226,-310]:
                plate("Rust_lip",[(10,z+10),(12,z+12),(15,z+6),(16,z-4),(12,z-17),(10,z-18)],-12.25,.7,R,q,0)


def pelvis():
    station("PELVIS")
    q=tr((620,50,220))@rot(24)
    box("Core",(0,0,0),(556,394,369),D,q,11,77)
    box("Hip",(-47,-128,19),(376,162,340),S,q,7,53)
    box("Rear_shell",(118,19,-16),(249,400,386),D,q,8,46)
    box("Rear_guard",(95,18,166),(283,411,67),W,q,6,18)
    for j in range(7):
        x=63+j*38
        box("Cooling_rib",(x,-11,-57),(21,434,340-j*6),S if j in [0,6] else D,q,4,20)
    for z in [44,-65]:
        box("Runner",(169,-226,z),(274,22,38),D,q,3,8)
    cyl("Hip_housing",(8,-196,-4),F,143,55,D,q,48,4)
    ring("Hip_front",(8,-225,-4),F,85,131,32,S,q,44,2)
    cyl("Hip_axle",(8,-233,-4),F,82,43,D,q,32,2.2)
    dialbolts("Hip_bolt",(8,-242,-4),110,9,8,q,m=D)
    box("Buried_leg",(124,-124,-237),(313,251,267),D,q,9,35)
    # Fractured upper struts. Vary the tooth size and sweep on each.
    for j,(y,x0,z0) in enumerate([(120,0,0),(222,-42,-14)]):
        line=spline([(496+x0,y,348),(545+x0,y+2,504),(636+x0,y+10,700),(791+x0,y+27,880+z0),
                     (883+x0,y+30,995+z0)],4)
        if j:
            line=spline([(482,220,353),(502,233,505),(539,248,690),(583,254,779),(684,264,882)],4)
        l=[];r=[];mid=[]
        for i,v in enumerate(line):
            n=line[min(len(line)-1,i+1)]-line[max(0,i-1)]
            t=V((n.z,0,-n.x)).normalized()
            w=42-i*1.45
            l.append(v-t*w);r.append(v+t*w)
            mid.append(v)
        apex=line[-1]; f=(line[-1]-line[-2]).normalized()
        split=[apex-t*20+f*(17+25*j),apex-t*9-f*3,apex-t*4+f*15,apex+t*3-f*2,
               apex+t*12+f*(47-30*j),apex+t*14+f*11]
        # Side walls and long quads along both broad faces, small jagged end
        loops=[]
        for a,b in zip(l,r):
            loops.append([a+F*21,b+F*21,b-F*21,a-F*21])
        loft("Bent_spar",loops,D,I,2.8)
        # Spalled channel flanges peel away from a dark web near the impact point.
        for sign in (-1,1):
            lips=[]
            for k,(a,b) in enumerate(zip(l,r)):
                t0=(b-a).normalized()*sign
                u=(a if sign<0 else b)
                u=u+t0*max(0,k-12)**2*(1 if (j==0)==(sign>0) else .15)
                u+=F*(.75*max(0,k-11)**2)
                lips.append([u+t0*s+F*y0 for s,y0 in [(-7,-20),(2,-20),(2,23),(-7,23)]])
            lips[0]=[p+f*2 for p in lips[0]]
            lips[-1]=[p-f*3 for p in lips[-1]]
            if (j==0)==(sign>0):
                lips[-1]=[p+f*17+F*5+sign*t*5 for p in lips[-1]]
            loft("Jacket",lips,R,I,1.1)
        u=tr(apex)@rot(math.degrees(atan2(f.x,f.z)))
        plate("Broken_web",[(-16,-54),(-10,-76),(-6,-59),(10,-73),(16,-51),(16,0),
            (9,16),(7,-12),(4,4),(-5,-12),(-14,6)],-22,5,R,u,.17,1)
        poly=[(p.x,p.z) for p in [l[-1]-f*15]+split+[r[-1]-f*15]]
        plate("Fracture",poly,apex.y,43,R,I,.14,1)
        hose("Spar_spine",[p+F*20 for p in mid[:-1]],5,D,I,8,2)
        for i in (3,8,13):
            p=line[i]; n=line[i+1]-line[i-1]
            u=tr(p)@rot(math.degrees(atan2(n.x,n.z)))
            box("Spar_tie",(0,0,0),(94-i*3,54,19),W if i==3 else D,u,2,5)
            screw("Spar_nut",(0,-27,0),5,u)
    # A cast forward web extends from the pelvic bearing to the clevis.
    web=tr((596,-185,236))@rot(-37)
    plate("Pelvic_web",[(-132,-111),(78,-96),(112,-40),(96,67),(29,90),(-61,36),
          (-130,9)],28,65,D,web,5)
    box("Gusset",(-44,-9,10),(111,16,52),S,web,3,10)
    for x in (-79,-11):screw("Gusset_pin",(x,-18,10),7,web)
    # Open clevis, with separate rear fork and an empty radial bore
    q=tr((500,-260,360))@rot(-33)
    for i,off in enumerate([0,76]):
        m=q@tr((0,off,0))
        ring("Clevis_eye",(0,0,0),F,39,81,39,W if i==0 else D,m,44,3)
        ring("Bush",(0,0,0),F,29,44,48,S,m,40,2)
        plate("Clevis_fork",[(-53,-54),(-34,-38),(34,-38),(53,-54),(47,-176),
                            (30,-196),(-30,-196),(-47,-176)],0,34,W if i==0 else D,m,3.2)
    box("Clevis_shank",(0,50,-194),(113,156,139),D,q,7,24)
    for x in [-23,23]:
        screw("Fork_pin",(x,-18,-92),8,q)
    spindle("Load_pin",(0,-33,-164),(0,130,-164),27,S,q,24,2)
    screw("Load_nut",(0,-33,-164),15,q,m=D)
def deposits():
    # Fine gravel, baked into dense soil where the machine has sunk. The large
    # banks, stones, grass and plant motion belong to the terrain collection.
    station("SILT")
    rng=random.Random(1706)
    def clod(label,p,size,m=SOIL,M=I,tilt=0,N=10,slope=0):
        rx,ry,rz=size
        rings=[]
        phase=rng.uniform(0,tau)
        plan=[rng.uniform(.81,1.15) for i in range(N)]
        for z,a in [(-1,.32),(-.56,.82),(-.12,1),(.38,.94),(.76,.66),(.98,.32)]:
            points=[]
            for i in range(N):
                t=i*tau/N+phase
                u=a*plan[i]*rng.uniform(.90,1.1)
                points.append((rx*cos(t)*u,ry*sin(t)*u,rz*(z+rng.uniform(-.17,.15))))
            rings.append(points)
        return loft(label,rings,m,M@tr(p)@rot(slope,"X")@rot(tilt),smooth=N>=11)
    # The elbow axis sits at z94. The ground here varies from 83 to 122 mm.
    # Keep the knuckle and its rim readable above the soil packed against them.
    for i,(x,y,z,w,d,h) in enumerate([(-1580,-386,79,47,46,41),(-1542,-419,89,54,51,32),
                    (-1495,-434,101,48,41,34),(-1448,-429,114,49,48,37),
                    (-1400,-396,121,59,53,43),(-1365,-363,115,55,62,48)]):
        clod("Elbow_scree",(x,y,z-7),(w,d*1.18,h*.75),tilt=-4-i*.3,N=15,slope=11)
        for j in range(11):
            e=rng.uniform(4,11)
            dx=rng.uniform(-.70,.70)*w
            dy=rng.uniform(.10,.54)*d
            clod("Elbow_grit",(x+dx,y-dy,z-7+h*(.56-.15*abs(dx/w))-.15*dy),
                 (e*1.38,e,e*.67),tilt=rng.uniform(-52,43),N=7)
    # A broken tideline on the rib toes, with packed earth in the ends of the slots.
    for i in (1,2,3):
        p=V((-560,-220,980)).lerp(V((-160,-240,560)),i/3)
        q=tr(p)@rot(20)
        h=[0,-379,-384,-318][i]
        y=-21 if i<3 else -10
        if i>=2:
            # Taper the front of the deposits down the measured 40 degree bank.
            clod("Toe_scree",(-17,y+2,h-12),(46,65,15),M=q,tilt=-8,N=14,slope=44)
            clod("Toe_scree",(21,y+4,h-8),(56,69,20),M=q,tilt=-15,N=14,slope=45)
            for k in range(12):
                x=rng.uniform(-39,35);dist=rng.uniform(12,34)
                e=rng.uniform(4,10)
                clod("Crumbs",(x,y-dist,h+2-dist+.18*x),
                     (1.27*e,e,e),M=q,tilt=rng.uniform(-15,45),N=7,slope=39)
        for j in range(12 if i>=2 else 5):
            x=rng.uniform(-29,29)
            z=h+rng.uniform(-7,18)+x*.20 if i>=2 else -379+rng.uniform(-5,7)
            e=rng.uniform(4.2,10.5) if i>=2 else rng.uniform(2.5,5.5)
            clod("Toe_grit",(x,y-3,z),(e*1.42,e*.80,e*.91),M=q,tilt=rng.uniform(-37,37),N=7)
        if i>=2:
            for j in (-1,1):
                hose("Fibres",[(23*j,y-4,h-5),(32*j,y-14,h+1),(39*j,y-20,h-6),
                        (45*j,y-29,h-20),(57*j,y-31,h-31)],lambda t:2.25-1.7*t,SOIL,q,6,4)
def finish():
    # Evaluate once per unique mesh so all shared fasteners remain instances.
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    groups={}
    for ob in ROOT.all_objects:
        groups.setdefault(ob.data,[]).append(ob)
    for src,objects in groups.items():
        obj=objects[0]
        if not obj.modifiers:continue
        ev=obj.evaluated_get(dg)
        me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg)
        mesh_name=src.name
        for o in objects:
            o.modifiers.clear()
            o.data=me
        if src.users==0:bpy.data.meshes.remove(src)
        me.name=mesh_name
    try:
        from wear import bake_wear
    except ImportError:
        print("Waiting for wear.py")
        bake_wear=None
    seen=set(); count=total=quads=faces=0
    for ob in ROOT.all_objects:
        me=ob.data
        total+=sum(len(p.vertices)-2 for p in me.polygons)
        if me in seen: continue
        seen.add(me)
        if bake_wear:bake_wear(ob)
        me.calc_loop_triangles()
        count+=len(me.loop_triangles)
        faces+=len(me.polygons)
        quads+=sum(len(p.vertices)==4 for p in me.polygons)
    print("ROBOT objects",len(ROOT.all_objects),"meshes",len(seen),"tris",count,"including instances",total,"quads",round(quads*100/faces,2),"%")
    assert count<500000
    assert all(bpy.data.objects.get("RIB_"+str(j)) for j in range(1,5))
    assert all(not o.modifiers for o in ROOT.all_objects)
    bpy.context.view_layer.update()
    t=time.perf_counter()
    for f in (150,181,230,380):
        scene.frame_set(f)
    print("Eval time",(time.perf_counter()-t)/4,"s")
    scene.frame_set(181)
    bpy.context.preferences.filepaths.save_version=0
    out=HERE/"out"
    out.mkdir(exist_ok=True)
    versioned=out/("robot_work.blend" if "--work" in sys.argv else "robot_next.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(versioned),compress=True)
    if "--stage" not in sys.argv and "--work" not in sys.argv:
        os.replace(versioned,out/"robot.blend")
    print("Build in",round(time.perf_counter()-START,2),"seconds")
if __name__=="__main__":
    head();neck();shoulder();arm();frame();ribs();pelvis();deposits()
    finish()
