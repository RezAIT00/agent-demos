import bpy,bmesh,os,sys,math,random
import numpy as np
from mathutils import Vector,Matrix,Euler
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));sys.path[:0]=[os.path.join(ROOT,"core"),os.path.join(ROOT,"work","PROPS"),os.path.join(ROOT,"work","LIVING")]
import grime
TEX=os.path.join(ROOT,"assets","props_tex");LIB=os.path.join(ROOT,"work","PROPS","lib");PH=os.path.join(ROOT,"assets","ph");COL=None
def start():
    global COL
    bpy.ops.wm.read_factory_settings(use_empty=True);COL=bpy.data.collections.new("PROPS");bpy.context.scene.collection.children.link(COL);grime.load();return COL
def T(x,y,z,rz=0,rx=0,ry=0,s=1):return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(rz),4,"Z")@Matrix.Rotation(math.radians(ry),4,"Y")@Matrix.Rotation(math.radians(rx),4,"X")@Matrix.Scale(s,4)
def tex(path,cs="sRGB"):
    p=path if os.path.isabs(path) else os.path.join(TEX,path);n="PROPS_"+os.path.splitext(os.path.basename(p))[0];i=bpy.data.images.get(n)
    if not i:i=bpy.data.images.load(p);i.name=n
    i.colorspace_settings.name=cs;return i
def mat(name,col=(.5,.5,.5),rough=.5,img=None,bump=None,bdist=.0003,rimg=None,uvs=1,metal=0,spec=.5,coat=0,sheen=0,trans=0,**g):
    """Principled material + grime.dress(**g). img = file or colour attribute name with '@'"""
    m=bpy.data.materials.get("PROPS_"+name)
    if m:return m
    m=bpy.data.materials.new("PROPS_"+name);m.use_nodes=True;t=m.node_tree;p=t.nodes["Principled BSDF"];I=p.inputs;I["Base Color"].default_value=(*col,1);I["Roughness"].default_value=rough;I["Metallic"].default_value=metal;I["Specular IOR Level"].default_value=spec;I["Coat Weight"].default_value=coat;I["Coat Roughness"].default_value=.04
    if sheen:I["Sheen Weight"].default_value=sheen;I["Sheen Roughness"].default_value=.5
    uv=t.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    if uvs!=1:q=t.nodes.new("ShaderNodeMapping");q.inputs["Scale"].default_value=(uvs,uvs,uvs);t.links.new(uv,q.inputs[0]);uv=q.outputs[0]
    def im(f,cs):x=t.nodes.new("ShaderNodeTexImage");x.image=tex(f,cs);t.links.new(uv,x.inputs[0]);return x.outputs[0]
    if img and img[0]=="@":x=t.nodes.new("ShaderNodeAttribute");x.attribute_name=img[1:];t.links.new(x.outputs["Color"],I["Base Color"])
    elif img:
        c=im(img,"sRGB")
        if col!=(.5,.5,.5):x=t.nodes.new("ShaderNodeMix");x.data_type="RGBA";x.blend_type="MULTIPLY";x.inputs[0].default_value=1;x.inputs[7].default_value=(*col,1);t.links.new(c,x.inputs[6]);c=x.outputs[2]
        t.links.new(c,I["Base Color"])
    if rimg:t.links.new(im(rimg,"Non-Color"),I["Roughness"])
    if bump:
        b=t.nodes.new("ShaderNodeBump");b.inputs["Distance"].default_value=bdist;t.links.new(b.outputs[0],I["Normal"])
        if isinstance(bump,str):t.links.new(im(bump,"Non-Color"),b.inputs["Height"])
        else:n=t.nodes.new("ShaderNodeTexNoise");n.inputs["Scale"].default_value=bump;n.inputs["Detail"].default_value=4;t.links.new(t.nodes["Texture Coordinate"].outputs["Object"],n.inputs[0]);t.links.new(n.outputs[0],b.inputs["Height"])
    if trans:
        d=t.nodes.new("ShaderNodeBsdfTranslucent");d.inputs[0].default_value=(*[c*.9 for c in col],1);s=I["Base Color"]
        if s.is_linked:t.links.new(s.links[0].from_socket,d.inputs[0])
        a=t.nodes.new("ShaderNodeMixShader");a.inputs[0].default_value=trans;o=t.nodes["Material Output"];t.links.new(p.outputs[0],a.inputs[1]);t.links.new(d.outputs[0],a.inputs[2]);t.links.new(a.outputs[0],o.inputs[0])
    if g:grime.dress(m,**g)
    return m
def add(me,name,M=None,mats=(),smooth=True,wear=False):
    o=bpy.data.objects.new("PROPS_"+name,me);COL.objects.link(o)
    if me.name[:6]!="PROPS_":me.name="PROPS_"+name
    if M is not None:o.matrix_world=M
    for m in mats:me.materials.append(m)
    if smooth:me.polygons.foreach_set("use_smooth",[True]*len(me.polygons))
    if wear:grime.bake_wear(o)
    return o
def mesh(v,f,uv=None,name="m"):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f)
    if uv is not None:
        l=me.uv_layers.new(name="UV")
        for i,c in enumerate(uv):l.data[i].uv=c
    me.update();return me
def grid(nu,nv,fn,uvfn=None,closeu=False):
    """fn(u,v)->xyz for u,v in 0..1. closeu wraps u"""
    v=[tuple(fn(i/nu,j/nv)) for j in range(nv+1) for i in range(nu if closeu else nu+1)];w=nu if closeu else nu+1;f=[];uv=[];g=uvfn or (lambda a,b:(a,b))
    for j in range(nv):
        for i in range(nu):f.append((j*w+i,j*w+(i+1)%w,(j+1)*w+(i+1)%w,(j+1)*w+i));uv+=[g(i/nu,j/nv),g((i+1)/nu,j/nv),g((i+1)/nu,(j+1)/nv),g(i/nu,(j+1)/nv)]
    return mesh(v,f,uv)
def lathe(prof,seg=96,wob=None):
    """prof [(r,z)] bottom to top outside, then down inside"""
    n=len(prof)
    def fn(u,v):
        r,z=prof[min(n-1,int(round(v*(n-1))))];a=2*math.pi*u;r*=1+(wob(a,z) if wob else 0);return (r*math.cos(a),r*math.sin(a),z)
    return grid(seg,n-1,fn,closeu=True)
def smoothprof(p,k=6):
    """Catmull-Rom through points; repeat a point to keep a corner"""
    o=[];q=[p[0]]+list(p)+[p[-1]]
    for i in range(1,len(q)-2):
        a,b,c,d=[np.array(x,float) for x in q[i-1:i+3]]
        for j in range(k):t=j/k;o.append(tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return o+[tuple(p[-1])]
def tube(pts,r,seg=10,cap=True,flat=1.,uvlen=False):
    """swept tube, r number or fn(t), flat = cross-section squash"""
    P=[Vector(p) for p in pts];n=len(P);R=r if callable(r) else (lambda t:r);v=[];f=[];up=Vector((0,0,1));t0=(P[1]-P[0]).normalized();N=t0.orthogonal().normalized() if abs(t0.z)>.9 else t0.cross(up).normalized()
    for i in range(n):
        t=(P[min(i+1,n-1)]-P[max(i-1,0)]).normalized();N=(N-t*N.dot(t)).normalized();B=t.cross(N);rr=R(i/(n-1))
        for k in range(seg):a=2*math.pi*k/seg;v.append(tuple(P[i]+N*math.cos(a)*rr+B*math.sin(a)*rr*flat))
    for i in range(n-1):
        for k in range(seg):f.append((i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k))
    if cap:f+=[tuple(range(seg))[::-1],tuple(range((n-1)*seg,n*seg))]
    return mesh(v,f)
def curve(p,k=12):return [tuple(x) for x in smoothprof(p,k)]
def rslab(w,h,t,rc,re,n=7,m=4):
    """rounded slab, w x h outline with corner radius rc, edges rounded re, bottom at z 0"""
    def ring(ins,z):
        o=[];a,b,r=w/2-ins,h/2-ins,max(rc-ins,.0004)
        for q,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for k in range(n+1):g=math.pi/2*(q+k/n);o.append((sx*(a-r)+r*math.cos(g),sy*(b-r)+r*math.sin(g),z))
        return o
    L=[(re*(1-math.sin(math.pi/2*k/m)),re*(1-math.cos(math.pi/2*k/m))) for k in range(m+1)];L=[(re-math.sin(math.pi/2*k/m)*re,re-math.cos(math.pi/2*k/m)*re) for k in range(m+1)];L+=[(i,t-z) for i,z in L[::-1]]
    v=[];f=[];c=4*(n+1)
    for i,z in L:v+=ring(i,z)
    for j in range(len(L)-1):f+=[(j*c+k,j*c+(k+1)%c,(j+1)*c+(k+1)%c,(j+1)*c+k) for k in range(c)]
    f+=[tuple(range(c))[::-1],tuple(range((len(L)-1)*c,len(L)*c))];return mesh(v,f,[((v[i][0]/w+.5),(v[i][1]/h+.5)) for q in f for i in q])
def bbox(a,b,bev=.002,seg=2):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:v.co=Vector([a[i]+(b[i]-a[i])*(v.co[i]+.5) for i in range(3)])
    if bev:bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bev,segments=seg,profile=.5,affect="EDGES")
    uv=bm.loops.layers.uv.new("UV")
    for f in bm.faces:
        n=f.normal;k=max(range(3),key=lambda i:abs(n[i]));p,q=[(1,2),(0,2),(0,1)][k]
        fl=(k==1 and n.y>0) or (k==0 and n.x<0) or (k==2 and n.z<0)      # faces seen from the other side: flip, or print reads mirrored
        for l in f.loops:c=(l.vert.co[p]-a[p])/(b[p]-a[p]);l[uv].uv=(1-c if fl else c,(l.vert.co[q]-a[q])/(b[q]-a[q]))
    me=bpy.data.meshes.new("b");bm.to_mesh(me);bm.free();return me
_c={}
def lib(name,M,mirror=False,**g):
    """instance of a prepared prop (work/PROPS/lib)"""
    k=(name,mirror)
    if k not in _c:
        if name not in _c:
            with bpy.data.libraries.load(os.path.join(LIB,name+".blend"),link=False) as (s,d):d.objects=[name]
            o=d.objects[0];_c[name]=o.data;_c[(name,False)]=o.data;bpy.data.objects.remove(o)
            for m in _c[name].materials:grime.dress(m,**g) if g else None
        if mirror:me=_c[name].copy();me.name="PROPS_"+name+"_L";me.transform(Matrix.Scale(-1,4,(1,0,0)));me.flip_normals();_c[k]=me
    return add(_c[k],name,M,smooth=False)
def ph(asset,names=None,join=False,M=None,out=None,**g):
    """append objects of a Poly Haven model, transforms kept relative to the asset origin. returns list, or one joined object"""
    f=[x for x in os.listdir(os.path.join(PH,asset)) if x.endswith(".blend")][0];have=set(bpy.data.materials)
    with bpy.data.libraries.load(os.path.join(PH,asset,f),link=False) as (s,d):d.objects=[n for n in s.objects if names is None or n in names]
    O=[]
    for o in d.objects:
        if o.type!="MESH" or "stash" in o.name:bpy.data.objects.remove(o);continue
        COL.objects.link(o);O.append(o)
    bpy.context.view_layer.update()
    for o in O:
        W=o.matrix_world.copy();o.parent=None;o.modifiers.clear();o.data.transform(W);o.matrix_world=Matrix();o.name="PROPS_"+o.name;o.data.name=o.name
    for m in set(bpy.data.materials)-have:
        if m.name[:6]!="PROPS_":m.name="PROPS_"+m.name
        if g:grime.dress(m,**g)
    if join and len(O)>1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in O:o.select_set(True)
        bpy.context.view_layer.objects.active=O[0];bpy.ops.object.join();O=[O[0]]
    if out:O[0].name="PROPS_"+out
    if M is not None:
        for o in O:o.matrix_world=M
    return O[0] if join else O
def base(o,xy=True):
    """move the mesh so its base centre is the origin, returns size"""
    c=np.empty(len(o.data.vertices)*3,"f");o.data.vertices.foreach_get("co",c);c=c.reshape(-1,3);a,b=c.min(0),c.max(0);o.data.transform(Matrix.Translation((-(a[0]+b[0])/2 if xy else 0,-(a[1]+b[1])/2 if xy else 0,-a[2])));return b-a
def finish(path):
    sc=bpy.context.scene
    for i in bpy.data.images:
        if i.packed_file:i.unpack(method="REMOVE")
    bpy.data.orphans_purge(do_recursive=True);bpy.context.preferences.filepaths.save_version=0;tmp=path+".tmp.blend";bpy.ops.wm.save_as_mainfile(filepath=tmp);bpy.ops.file.make_paths_relative();bpy.ops.wm.save_mainfile();os.replace(tmp,path)
    print("SAVED",path,len(COL.all_objects),"objects",flush=True)
