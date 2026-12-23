import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix, noise
import refuge_common as rc

def V(*a): return Vector(a if len(a)==3 else a[0])
def frame(d, up=Vector((0,0,1))):
    """matrix 3x3 whose Z is d"""
    d=Vector(d).normalized(); u=up if abs(d.dot(up))<.98 else Vector((0,1,0))
    x=u.cross(d).normalized(); y=d.cross(x); return Matrix((x,y,d)).transposed()
def fbm(x,y,seed=0,oct=4,rough=.5):
    a=1;s=0;f=1
    for i in range(oct): s+=a*noise.noise(Vector((x*f+seed*13.7,y*f-seed*7.1,seed*3.3+i*5.5))); a*=rough; f*=2.03
    return s

class MB:
    """mesh builder: collects parts, each with a material name"""
    def __init__(s,name): s.name=name; s.v=[]; s.f=[]; s.m=[]; s.mats=[]; s.uv=[]
    def mi(s,mat):
        if mat not in s.mats: s.mats.append(mat)
        return s.mats.index(mat)
    def add(s,verts,faces,mat):
        o=len(s.v); k=s.mi(mat); s.v+= [tuple(p) for p in verts]; s.f+=[tuple(i+o for i in f) for f in faces]; s.m+=[k]*len(faces)
    def grid(s,P,mat,cu=False,cv=False,flip=False):
        nu,nv=len(P),len(P[0]); f=[]
        for i in range(nu if cu else nu-1):
            for j in range(nv if cv else nv-1):
                a,b,c,d=i*nv+j,((i+1)%nu)*nv+j,((i+1)%nu)*nv+(j+1)%nv,i*nv+(j+1)%nv
                f.append((a,d,c,b) if flip else (a,b,c,d))
        s.add([p for r in P for p in r],f,mat)
    def lathe(s,o,d,prof,seg,mat,cap0=True,cap1=True,sides=None,phase=0.):
        """prof: list of (z,r) along d from o. sides: polygon count -> hex etc"""
        M=frame(d); o=Vector(o); n=sides or seg; P=[]
        for z,r in prof: P.append([o+M@Vector((r*math.cos(2*math.pi*k/n+phase),r*math.sin(2*math.pi*k/n+phase),z)) for k in range(n)])
        s.grid(P,mat,cv=True,flip=True)
        b=len(s.v)-n*len(prof); k=s.mi(mat)
        for cap,off,rev in ((cap0,0,True),(cap1,n*(len(prof)-1),False)):
            if cap:
                ring=[b+off+i for i in range(n)]
                if n<=8: s.f.append(tuple(ring[::-1] if rev else ring)); s.m.append(k)
                else:
                    c=sum((Vector(s.v[i]) for i in ring),Vector())/n; s.v.append(tuple(c)); ci=len(s.v)-1
                    for i in range(0,n,2):   # quads to centre
                        q=(ring[i],ring[(i+1)%n],ring[(i+2)%n],ci); s.f.append(q[::-1] if rev else q); s.m.append(k)
    def box(s,c,size,rot,mat,bev=.004,seg=2):
        """rot: 3x3 matrix or euler degrees"""
        if not isinstance(rot,Matrix):
            from mathutils import Euler
            rot=Euler([math.radians(a) for a in rot]).to_matrix()
        bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1.)
        for v in bm.verts: v.co=Vector((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
        if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(size)*.45),segments=seg,profile=.6,affect="EDGES")
        c=Vector(c); bm.verts.index_update()
        s.add([c+rot@v.co for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],mat); bm.free()
    def prism(s,pts2d,M,o,th,mat,bev=.002):
        """extruded polygon in local xy of M, thickness th along local z, bevelled front edge"""
        bm=bmesh.new(); vs=[bm.verts.new((x,y,0)) for x,y in pts2d]; f=bm.faces.new(vs); bm.normal_update()
        if f.normal.z<0: f.normal_flip()
        r=bmesh.ops.extrude_face_region(bm,geom=[f]); top=[e for e in r["geom"] if isinstance(e,bmesh.types.BMVert)]
        for v in top: v.co.z+=th
        bmesh.ops.reverse_faces(bm,faces=[f])
        bm.normal_update()
        if bev: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if all(v.co.z>th*.99 for v in e.verts)],offset=bev,segments=2,profile=.6,affect="EDGES")
        bm.verts.index_update(); o=Vector(o)
        s.add([o+M@v.co for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],mat); bm.free()
    def tube(s,pts,r,seg,mat,cap=True,twist=0.):
        pts=[Vector(p) for p in pts]; n=len(pts); rr=r if hasattr(r,"__len__") else [r]*n
        T=[(pts[min(i+1,n-1)]-pts[max(i-1,0)]).normalized() for i in range(n)]
        x=frame(T[0]).col[0].copy(); P=[]
        for i in range(n):
            x=(x-T[i]*x.dot(T[i])).normalized(); y=T[i].cross(x)
            P.append([pts[i]+(x*math.cos(a)+y*math.sin(a))*rr[i] for a in [2*math.pi*k/seg+twist*i for k in range(seg)]])
        s.grid(P,mat,cv=True,flip=True)
        if cap:
            b=len(s.v)-n*seg; k=s.mi(mat); s.f+= [tuple(b+i for i in range(seg))[::-1],tuple(b+(n-1)*seg+i for i in range(seg))]; s.m+=[k,k]
    def sheet(s,P,th,mat,mat_back=None,mat_edge=None):
        """thick sheet from a point grid; th thickness (float or fn(i,j)), offset to the back along -normal"""
        nu,nv=len(P),len(P[0]); A=np.array([[tuple(p) for p in r] for r in P],float)
        du=np.gradient(A,axis=0); dv=np.gradient(A,axis=1); N=np.cross(du,dv); N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
        t=np.array([[th(i,j) if callable(th) else th for j in range(nv)] for i in range(nu)])[...,None]
        B=A-N*t; s.grid(A.tolist(),mat); s.grid(B.tolist(),mat_back or mat,flip=True)
        me=mat_edge or mat
        def rim(a,b,fl): s.grid([a.tolist(),b.tolist()],me,flip=fl)
        rim(A[0],B[0],True); rim(A[-1],B[-1],False); rim(A[:,0],B[:,0],False); rim(A[:,-1],B[:,-1],True)
    def bolt(s,p,n,r,mat="M_steel_bare",h=None,washer=True,ph=.3):
        h=h or r*.75; p=Vector(p); n=Vector(n).normalized()
        if washer: s.lathe(p,n,[(0,r*1.45),(r*.16,r*1.45),(r*.22,r*1.36)],16,mat,cap0=False)
        s.lathe(p+n*r*.2,n,[(0,r),(h*.8,r),(h,r*.84)],6,mat,cap0=False,sides=6,phase=ph)
    def obj(s,col,angle=35,smooth=True,merge=1e-6):
        me=bpy.data.meshes.new(s.name); me.from_pydata(s.v,[],s.f)
        for m in s.mats: me.materials.append(mat(m))
        me.polygons.foreach_set("material_index",s.m)
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=merge); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-7); bm.to_mesh(me); bm.free()
        if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
        o=bpy.data.objects.new(s.name,me); col.objects.link(o); return o

PH={"M_enamel_white":((.56,.54,.48),.45,0),"M_enamel_yellow":((.62,.36,.03),.45,0),"M_connector_yellow":((.68,.36,.02),.42,0),"M_steel_dark":((.045,.048,.052),.5,.6),
"M_steel_bare":((.32,.32,.32),.38,1),"M_rust_torn":((.17,.062,.022),.8,.15),"M_chrome":((.6,.61,.62),.12,1),"M_rubber_black":((.012,.012,.013),.5,0),"M_rubber_grey":((.05,.052,.055),.6,0),
"M_decal_black":((.012,.012,.012),.5,0),"M_decal_grey":((.18,.18,.18),.6,0),"M_decal_pale":((.5,.48,.42),.6,0),"M_soil_crust":((.07,.055,.04),.95,0)}
def mat(n):
    if n in bpy.data.materials: return bpy.data.materials[n]
    if n in PH: return rc.placeholder_material(n,*PH[n])
    return rc.placeholder_material(n)

class NT:
    """tiny node helper"""
    def __init__(s,m):
        s.m=m; m.use_nodes=True; s.t=m.node_tree; s.t.nodes.clear(); s.x=0
    def n(s,typ,**kw):
        nd=s.t.nodes.new(typ); s.x+=1; nd.location=((s.x%14)*180,-(s.x//14)*260)
        for k,v in kw.items(): setattr(nd,k,v)
        return nd
    def put(s,sock,v):
        if v is None: return
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,sock)
        elif isinstance(v,bpy.types.Node): s.t.links.new(v.outputs[0],sock)
        elif isinstance(v,(tuple,list)) and sock.type=="RGBA" and len(v)==3: sock.default_value=(*v,1)
        else: sock.default_value=v
    def math(s,op,a,b=None,c=None,clamp=False):
        nd=s.n("ShaderNodeMath",operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)): s.put(nd.inputs[i],v)
        return nd.outputs[0]
    def add(s,a,b): return s.math("ADD",a,b)
    def mul(s,a,b): return s.math("MULTIPLY",a,b)
    def sub(s,a,b): return s.math("SUBTRACT",a,b)
    def mx(s,a,b): return s.math("MAXIMUM",a,b)
    def mn(s,a,b): return s.math("MINIMUM",a,b)
    def ss(s,v,a,b,o0=0.,o1=1.):
        nd=s.n("ShaderNodeMapRange",interpolation_type="SMOOTHSTEP"); s.put(nd.inputs[0],v); s.put(nd.inputs[1],a); s.put(nd.inputs[2],b); s.put(nd.inputs[3],o0); s.put(nd.inputs[4],o1); return nd.outputs[0]
    def mix(s,f,a,b,blend="MIX"):
        nd=s.n("ShaderNodeMix",data_type="RGBA",blend_type=blend,clamp_factor=True); s.put(nd.inputs[0],f)
        s.put(nd.inputs[6],a); s.put(nd.inputs[7],b); return nd.outputs[2]
    def fmix(s,f,a,b):
        nd=s.n("ShaderNodeMix",data_type="FLOAT",clamp_factor=True); s.put(nd.inputs[0],f); s.put(nd.inputs[2],a); s.put(nd.inputs[3],b); return nd.outputs[0]
    def xyz(s,x,y,z): 
        nd=s.n("ShaderNodeCombineXYZ"); s.put(nd.inputs[0],x); s.put(nd.inputs[1],y); s.put(nd.inputs[2],z); return nd.outputs[0]
    def noise(s,vec,scale,detail=3.,rough=.55,dist=0.):
        nd=s.n("ShaderNodeTexNoise"); s.put(nd.inputs["Vector"],vec); nd.inputs["Scale"].default_value=scale; nd.inputs["Detail"].default_value=detail; nd.inputs["Roughness"].default_value=rough; nd.inputs["Distortion"].default_value=dist; return nd.outputs[0]
    def voro_edge(s,vec,scale,rand=1.):
        nd=s.n("ShaderNodeTexVoronoi",feature="DISTANCE_TO_EDGE"); s.put(nd.inputs["Vector"],vec); nd.inputs["Scale"].default_value=scale; nd.inputs["Randomness"].default_value=rand; return nd.outputs[0]
    def attr(s,name): nd=s.n("ShaderNodeAttribute"); nd.attribute_name=name; return nd.outputs["Fac"]
    def bump(s,h,strength,dist,nrm=None):
        nd=s.n("ShaderNodeBump"); s.put(nd.inputs["Strength"],strength); s.put(nd.inputs["Distance"],dist); s.put(nd.inputs["Height"],h)
        if nrm: s.put(nd.inputs["Normal"],nrm)
        return nd.outputs[0]
    def value(s,label,v=0.): nd=s.n("ShaderNodeValue"); nd.label=nd.name=label; nd.outputs[0].default_value=v; return nd
    def out(s,col,rough,nrm=None,metal=0.,spec=.5,coat=None,coat_r=.05,emi=None,emi_s=None,coat_n=None):
        b=s.n("ShaderNodeBsdfPrincipled"); o=s.n("ShaderNodeOutputMaterial"); s.t.links.new(b.outputs[0],o.inputs[0])
        s.put(b.inputs["Base Color"],col); s.put(b.inputs["Roughness"],rough); s.put(b.inputs["Metallic"],metal); s.put(b.inputs["Specular IOR Level"],spec)
        if nrm: s.put(b.inputs["Normal"],nrm)
        if coat is not None: s.put(b.inputs["Coat Weight"],coat); s.put(b.inputs["Coat Roughness"],coat_r)
        if coat_n: s.put(b.inputs["Coat Normal"],coat_n)
        if emi is not None: s.put(b.inputs["Emission Color"],emi); s.put(b.inputs["Emission Strength"],emi_s)
        return b
