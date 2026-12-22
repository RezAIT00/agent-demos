"""Cloth sims, result baked to a plain mesh in work/PROPS/lib. Local space: origin = hook point on the wall face, wall plane y=0, room toward -Y.
  ... --python work/PROPS/sim.py -- jacket|tote|hoodie"""
import bpy,bmesh,os,sys,math,glob,random
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import prep
from mathutils import Vector,Matrix
what=sys.argv[sys.argv.index("--")+1];bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def collider(o,t=.004,f=8):
    m=o.modifiers.new("c","COLLISION");o.collision.thickness_outer=t;o.collision.cloth_friction=f
def box(n,a,b):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);
    for v in bm.verts:v.co=Vector([a[i]+(b[i]-a[i])*(v.co[i]+.5) for i in range(3)])
    me=bpy.data.meshes.new(n);bm.to_mesh(me);o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);return o
def cloth(o,frames,mass,ten,bend,selfd,pin,press=None,shrink=0,damp=6):
    m=o.modifiers.new("cl","CLOTH");s=m.settings;s.quality=9;s.mass=mass;s.tension_stiffness=s.compression_stiffness=ten;s.shear_stiffness=ten*.4;s.bending_stiffness=bend;s.tension_damping=s.compression_damping=damp;s.bending_damping=.8;s.air_damping=1.6
    s.vertex_group_mass=pin;s.pin_stiffness=1.;s.shrink_min=shrink
    if press:s.use_pressure=True;s.uniform_pressure_force=press
    c=m.collision_settings;c.collision_quality=4;c.distance_min=.004;c.use_self_collision=True;c.self_distance_min=selfd;c.self_friction=8;m.point_cache.frame_start=1;m.point_cache.frame_end=frames;sc.frame_end=frames
    c.impulse_clamp=20;c.self_impulse_clamp=8;import time,numpy as np;t0=time.time()
    for f in range(1,frames+1):
        sc.frame_set(f)
        if f%8==0 or f==frames:
            e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;q=np.empty(len(e.vertices)*3,"f");e.vertices.foreach_get("co",q);q=q.reshape(-1,3);v=0 if f==8 else float(np.abs(q-last).max()) if len(last)==len(q) else -1;last=q;print("sim",f,q.min(0).round(2),q.max(0).round(2),"moved",round(v,3),round(time.time()-t0),"s",flush=True)
            if np.abs(q).max()>2.5 or not np.isfinite(q).all():print("BLEW UP",flush=True);sys.exit(1)
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.vertex_groups.clear();o.data=me;return o
def save(o,name):
    for x in list(bpy.data.objects):
        if x is not o:bpy.data.objects.remove(x)
    o.name=name;o.data.name="PROPS_"+name;o.data.polygons.foreach_set("use_smooth",[True]*len(o.data.polygons));bpy.data.orphans_purge(do_recursive=True);bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(prep.LIB,name+".blend"));c=[v.co for v in o.data.vertices];print("LIB",name,[(round(min(v[i] for v in c),3),round(max(v[i] for v in c),3)) for i in range(3)],"v",len(c),flush=True)
wall=box("wall",(-1.5,0,-1.7),(1.5,.2,.8));collider(wall)
if what=="jacket":
    bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(prep.OBJ,"9aed1de5*.glb"))[0]);bpy.context.view_layer.update();obs=[o for o in sc.objects if o.type=="MESH" and o is not wall]
    for o in obs:M=o.matrix_world.copy();o.parent=None;o.data.transform(M);o.matrix_world=Matrix();o.modifiers.clear()
    # hi = every layer joined (what we render); px = welded outer shell only (what we simulate), hi follows it by Surface Deform
    for o in obs:o.data.transform(Matrix.Scale(.84,4))
    allv=[v.co for o in obs for v in o.data.vertices];top=max((c for c in allv if abs(c.x)<.03 and c.y>0),key=lambda c:c.z).copy();yb=max(c.y for c in allv);off=Vector((-top.x,-yb-.02,-top.z+.035))
    def arms(c):
        c=c+off;s=1 if c.x>0 else -1;w=min(1,max(0,(abs(c.x)-.15)/.15));w=w*w*(3-2*w);p=Vector((s*.185,c.y,-.12));q=c-p;q=Matrix.Rotation(math.radians(58)*w*s,3,"Y")@q;return p+q
    def loose(me,co):
        par=list(range(len(co)));kd=__import__("mathutils").kdtree.KDTree(len(co))
        def root(i):
            while par[i]!=i:par[i]=par[par[i]];i=par[i]
            return i
        for i,c in enumerate(co):kd.insert(c,i)
        kd.balance()
        for e in me.edges:par[root(e.vertices[0])]=root(e.vertices[1])
        for i,c in enumerate(co):
            for _,j,_ in kd.find_range(c,.0002):par[root(i)]=root(j)
        P={}
        for i in range(len(co)):P.setdefault(root(i),[]).append(i)
        return list(P.values())
    for o in obs:
        co=[v.co.copy() for v in o.data.vertices]
        for ix in loose(o.data,co):
            c=sum((co[i] for i in ix),Vector())/len(ix);sz=max(max(co[i][k] for i in ix)-min(co[i][k] for i in ix) for k in range(3))
            if sz>.05:
                for i in ix:o.data.vertices[i].co=arms(co[i])
            else:                                                        # buttons keep their shape when the arms are lowered
                h_=1e-3;R=Matrix([(arms(c+Vector((h_ if k==0 else 0,h_ if k==1 else 0,h_ if k==2 else 0)))-arms(c))/h_ for k in range(3)]).transposed().to_quaternion().to_matrix();a=arms(c)
                for i in ix:o.data.vertices[i].co=a+R@(co[i]-c)
    big=max(obs,key=lambda o:max(v.co.x for v in o.data.vertices)-min(v.co.x for v in o.data.vertices));px=bpy.data.objects.new("px",big.data.copy());sc.collection.objects.link(px);bm=bmesh.new();bm.from_mesh(px.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.002);bmesh.ops.triangulate(bm,faces=bm.faces)
    bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.032],cuts=1);bmesh.ops.triangulate(bm,faces=bm.faces);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=.001);t=off+top-Vector((0,0,.035));pins=[v.index for v in bm.verts if (v.co-t).length<.045];bm.verts.index_update();pins=[v.index for v in bm.verts if (v.co-t).length<.045];bm.to_mesh(px.data);nv=len(bm.verts);bm.free();print("proxy verts",nv,"pins",len(pins),"pin at",t,flush=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();hi=bpy.context.view_layer.objects.active;me=hi.data;done={}
    for m in me.materials:
        m.name="PROPS_jacket"
        for q in m.node_tree.nodes:
            if q.type=="TEX_IMAGE" and q.image:
                if q.image.name not in done:done[q.image.name]=prep.ext(q.image,"jacket",str(len(done)),2048 if not done else 1024,any(l.to_node.type=="NORMAL_MAP" for l in q.outputs[0].links))
                q.image=done[q.image.name]
    from mathutils.bvhtree import BVHTree
    F=[tuple(f.vertices) for f in px.data.polygons];P0=[v.co.copy() for v in px.data.vertices];tree=BVHTree.FromPolygons(P0,F);bind=[];rest=[v.co.copy() for v in me.vertices]
    for v in me.vertices:
        l,n,i,d=tree.find_nearest(v.co);A,B,C=[P0[k] for k in F[i]];u,w=B-A,C-A;r=l-A;d00,d01,d11,d20,d21=u.dot(u),u.dot(w),w.dot(w),r.dot(u),r.dot(w);D=d00*d11-d01*d01 or 1e-12;y=(d11*d20-d01*d21)/D;z=(d00*d21-d01*d20)/D;bind.append((i,1-y-z,y,z,(v.co-l).dot(u.cross(w).normalized())))
    g=px.vertex_groups.new(name="pin");g.add(pins,1,"REPLACE");e=bpy.data.objects.new("e",None);sc.collection.objects.link(e);e.location=t;h=px.modifiers.new("h","HOOK");h.object=e;h.vertex_group="pin";bpy.context.view_layer.update();h.matrix_inverse=e.matrix_world.inverted();e.keyframe_insert("location",frame=1);e.location=(0,-.05,0);e.keyframe_insert("location",frame=16)
    cloth(px,72,.4,14,1.2,.0035,"pin",damp=9);P1=[v.co.copy() for v in px.data.vertices];m2=hi.data
    for v,(i,x,y,z,d) in zip(m2.vertices,bind):A,B,C=[P1[k] for k in F[i]];v.co=A*x+B*y+C*z+(B-A).cross(C-A).normalized()*max(-.03,min(.03,d))
    # buttons and studs: every small loose part rides rigidly on the one cloth triangle under its centre
    def frame3(A,B,C):x=(B-A).normalized();z=(B-A).cross(C-A).normalized();return Matrix((x,z.cross(x),z)).transposed()
    par=list(range(len(m2.vertices)))
    def root(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    kd=__import__("mathutils").kdtree.KDTree(len(rest));[kd.insert(c,i) for i,c in enumerate(rest)];kd.balance()
    for ed in m2.edges:par[root(ed.vertices[0])]=root(ed.vertices[1])
    for i,c in enumerate(rest):
        for _,j,_ in kd.find_range(c,.0002):par[root(i)]=root(j)
    parts={}
    for i in range(len(rest)):parts.setdefault(root(i),[]).append(i)
    small=0;sizes=[]
    for ix in parts.values():
        lo=[min(rest[i][k] for i in ix) for k in range(3)];hi_=[max(rest[i][k] for i in ix) for k in range(3)];sz=max(b-a for a,b in zip(lo,hi_));sizes.append((len(ix),round(sz,3)))
        if sz>.05:continue
        c=Vector([(a+b)/2 for a,b in zip(lo,hi_)]);l,_,k,_=tree.find_nearest(c);f0=F[k];R=frame3(*[P1[j] for j in f0])@frame3(*[P0[j] for j in f0]).transposed();o1=sum((P1[j] for j in f0),Vector())/3;o0=sum((P0[j] for j in f0),Vector())/3;small+=1
        for i in ix:m2.vertices[i].co=o1+R@(rest[i]-o0)
    print("parts",sorted(sizes,reverse=True)[:14],"rigid",small,flush=True)
    m2.update();bm=bmesh.new();bm.from_mesh(m2);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004);bm.to_mesh(m2);bm.free();sb=hi.modifiers.new("s","SUBSURF");sb.levels=1;sb.boundary_smooth="ALL";m2=bpy.data.meshes.new_from_object(hi.evaluated_get(bpy.context.evaluated_depsgraph_get()));hi.modifiers.clear();hi.data=m2
    if m2.attributes.get("custom_normal"):m2.attributes.remove(m2.attributes["custom_normal"])
    save(hi,"jacket")
elif what=="tote":
    W,H,D=.36,.38,.07;bm=bmesh.new();uv=bm.loops.layers.uv.new("UV");n=30;random.seed(4)
    def panel(y):
        g=[[bm.verts.new((-W/2+W*i/n,y*(1-(2*abs(i/n-.5))**6)*min(1,(j+1)/6),-H+H*j/n)) for i in range(n+1)] for j in range(n+1)]
        for j in range(n):
            for i in range(n):
                f=bm.faces.new([g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]])
                for l,(a,b) in zip(f.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))):l[uv].uv=(a/n*.7,b/n*.7)
        return g
    A=panel(-D/2);B=panel(D/2)
    for j in range(n+1):bmesh.ops.pointmerge(bm,verts=[A[j][0],B[j][0]],merge_co=A[j][0].co);bmesh.ops.pointmerge(bm,verts=[A[j][n],B[j][n]],merge_co=A[j][n].co)
    for i in range(1,n):bmesh.ops.pointmerge(bm,verts=[A[0][i],B[0][i]],merge_co=A[0][i].co)
    bm.verts.index_update();S=22;pins=[]
    for G in (A,B):
        i0,i1=8,22;p0=[G[n][i0],G[n][i0+2]];p1=[G[n][i1-2],G[n][i1]];prev=p0
        a=(p0[0].co+p0[1].co)/2;b=(p1[0].co+p1[1].co)/2
        for k in range(1,S+1):
            u=k/S
            if k==S:cur=[p1[1],p1[0]]
            else:
                c=a.lerp(b,u)+Vector((0,0,.27*math.sin(math.pi*u)**.7));dx=Vector((math.cos(math.pi*u),0,math.sin(math.pi*u)*.9)).normalized()*.012;cur=[bm.verts.new(c-dx),bm.verts.new(c+dx)]
                if abs(u-.5)<.08:pins+=cur
            f=bm.faces.new([prev[0],prev[1],cur[1],cur[0]])
            for l,q in zip(f.loops,((0,k-1),(1,k-1),(1,k),(0,k))):l[uv].uv=(.75+.03*q[0],q[1]/S*.6)
            prev=cur
    z=max(v.co.z for v in pins)
    for v in bm.verts:v.co.z-=z;v.co.y-=D/2+.02
    bm.normal_update();bm.verts.index_update();P=[v.index for v in pins];me=bpy.data.meshes.new("tote");bm.to_mesh(me);bm.free();o=bpy.data.objects.new("tote",me);sc.collection.objects.link(o)
    g=o.vertex_groups.new(name="pin");g.add(P,1,"REPLACE");e=bpy.data.objects.new("e",None);sc.collection.objects.link(e);bpy.context.view_layer.objects.active=o
    # straps squeeze together onto one hook
    for G,nm in ((0,"a"),(1,"b")):
        pass
    h=o.modifiers.new("h","HOOK");h.object=e;h.vertex_group="pin";bpy.context.view_layer.update();e.scale=(1,1,1);e.location=(0,-.04,0);bpy.context.view_layer.update();h.matrix_inverse=e.matrix_world.inverted();e.keyframe_insert("scale",frame=1);e.scale=(.6,.35,1);e.keyframe_insert("scale",frame=25)
    # a few things inside pull the bottom down
    bx=box("inside",(-.125,-.075,-z-H+.006),(.13,-.034,-z-H+.27));bx.rotation_euler=(0,.05,0);bm=bmesh.new();bm.from_mesh(bx.data);bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.012,segments=3,affect="EDGES");bm.to_mesh(bx.data);bm.free();collider(bx,.003,3)   # a book and a folder in it keep it open
    save(cloth(o,90,.32,14,3.5,.003,"pin",damp=10),"tote")
elif what=="hoodie":
    import hoodie_shape as HS,numpy as np;from mathutils.geometry import delaunay_2d_cdt as CDT
    random.seed(8);h=.0125;P,op=HS.full();n=len(P);B=[];tag=[]                                   # outline resampled at h; tag True = sewn to the other sheet
    for i in range(n):
        a,b=P[i],P[(i+1)%n];k=max(1,round(math.dist(a,b)/h))
        for j in range(k):B.append((a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k));tag.append(not(i in op and j>0))
    B=np.array(B);F0=np.array(HS.FACE);F=[]
    for i in range(len(F0)):
        a,b=F0[i],F0[(i+1)%len(F0)];k=max(1,round(np.hypot(*(b-a))/h));F+=[a+(b-a)*j/k for j in range(k)]
    F=np.array(F)
    def dist(q,L):
        a=L;b=np.roll(L,-1,0);d=b-a;t=np.clip(((q[:,None]-a)*d).sum(2)/((d*d).sum(1)+1e-12),0,1);return np.hypot(*(q[:,None]-(a+t[...,None]*d)).transpose(2,0,1)).min(1)
    def inside(q,L):
        a=L;b=np.roll(L,-1,0);y=q[:,1:2];c=(a[:,1]>y)!=(b[:,1]>y);x=(b[:,0]-a[:,0])*(y-a[:,1])/(b[:,1]-a[:,1]+1e-15)+a[:,0];return ((q[:,:1]<x)&c).sum(1)%2==1
    G=np.array([(x+(.5*h if j%2 else 0)+random.uniform(-.0012,.0012),z+random.uniform(-.0012,.0012)) for j,z in enumerate(np.arange(-.70,.37,h*.866)) for x in np.arange(-.70,.70,h)]);G=G[inside(G,B)];G=G[dist(G,B)>h*.6]
    def sheet(face):
        g=G[(~inside(G,F))&(dist(G,F)>h*.55)] if face else G;pts=[Vector(p) for p in B]+([Vector(p) for p in F] if face else [])+[Vector(p) for p in g];nb=len(B);ed=[(nb+i,nb+(i+1)%len(F)) for i in range(len(F))] if face else []
        v,_,f,ov,_,_=CDT(pts,ed,[list(range(nb))],1,1e-6);v=np.array([tuple(x) for x in v]);f=[t for t in f];idx=[(o[0] if o else -1) for o in ov];c=np.array([v[list(t)].mean(0) for t in f]);ok=~inside(c,F) if face else np.ones(len(f),bool);return v,[t for t,k in zip(f,ok) if k],idx
    R_=.062;TH=math.radians(158)
    def place(q,side):
        d=dist(q,B);inf=(.046*np.minimum(1,d/.11)**.6)*side;o=[]
        for (x,z),t in zip(q,inf):
            y0=-.085+t*1.0
            if z<=.01:o.append((x,y0,z));continue
            th=min((z-.01)/R_,TH);r=R_+t;y=-.085-R_+r*math.cos(th);zz=.01+r*math.sin(th);e=(z-.01)-R_*TH          # hood already flopped forward over the front
            if e>0:y+=-math.sin(TH)*e;zz+=math.cos(TH)*e
            o.append((x,y,zz))
        return o
    V=[];T_=[];U=[];key={}
    for side,face in ((1,False),(-1,True)):                                                        # +1 back sheet (wall side), -1 front sheet with the hood opening
        v,f,idx=sheet(face);p=place(v,side);m={}
        for i in range(len(v)):
            k=("s",idx[i]) if 0<=idx[i]<len(B) and tag[idx[i]] else (side,i)
            if k not in key:
                key[k]=len(V);q=p[i]
                if k[0]!="s" and 0<=idx[i]<len(B):q=(q[0],q[1]+side*.012,q[2])                   # hem and cuffs start open
                V.append(q)
            m[i]=key[k]
        off=0 if face else .5
        for t in f:
            t=t if (v[t[1]][0]-v[t[0]][0])*(v[t[2]][1]-v[t[0]][1])-(v[t[2]][0]-v[t[0]][0])*(v[t[1]][1]-v[t[0]][1])>0 else t[::-1];t=t if side<0 else t[::-1]
            T_.append([m[i] for i in t]);U+=[((v[i][0]+.53)/2.12+off,1-(.365-v[i][1])/1.06) for i in t]
    me=bpy.data.meshes.new("hoodie");me.from_pydata(V,[],T_);uv=me.uv_layers.new(name="UV");uv.data.foreach_set("uv",np.array(U,"f").ravel());me.update();o=bpy.data.objects.new("hoodie",me);sc.collection.objects.link(o)
    used={i for t in T_ for i in t};pin=[i for i in used if (Vector(V[i])-Vector((0,-.040,-.004))).length<.024 and V[i][1]>-.075];print("hoodie verts",len(V),"unused",len(V)-len(used),"tris",len(T_),"pins",len(pin),flush=True)
    g=o.vertex_groups.new(name="pin");g.add(pin,1,"REPLACE");collider(box("curtain",(-.75,-.15,-1.6),(-.125,-.03,.6)),.004,4)
    cloth(o,110,.42,11,1.6,.0035,"pin",damp=8);m=o.modifiers.new("sm","CORRECTIVE_SMOOTH") if False else None
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context="VERTS");bmesh.ops.smooth_vert(bm,verts=bm.verts,factor=.35,use_axis_x=True,use_axis_y=True,use_axis_z=True);bm.to_mesh(o.data);bm.free()
    s=o.modifiers.new("s","SUBSURF");s.levels=1;s=o.modifiers.new("t","SOLIDIFY");s.thickness=.0026;s.offset=-1;s.use_rim=True;o.data=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();save(o,"hoodie")
