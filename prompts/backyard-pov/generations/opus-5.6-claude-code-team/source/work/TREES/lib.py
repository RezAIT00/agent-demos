"""Blender-side helpers for TREES: node DSL, leaf meshes, tubes, materials, wind."""
import bpy, numpy as np, math, json, os, sys
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0,os.path.join(R,"core")); import layout as L, wind, ground
AST=os.path.join(R,"assets"); LEAVES={l["id"]:l for l in json.load(open(os.path.join(R,"work","TREES","data","leaves.json")))}
PET=(.45,.8,1.15); nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
# ---------- small expression language over nodes
class E:
    def __init__(s,g,k): s.g=g; s.k=k
    def __add__(s,b): return s.g.m("ADD",s,b)
    def __radd__(s,b): return s.g.m("ADD",s,b)
    def __mul__(s,b): return s.g.m("MULTIPLY",s,b)
    def __rmul__(s,b): return s.g.m("MULTIPLY",s,b)
    def __sub__(s,b): return s.g.m("SUBTRACT",s,b)
    def __rsub__(s,b): return s.g.m("SUBTRACT",b,s)
    def __truediv__(s,b): return s.g.m("DIVIDE",s,b)
    def __pow__(s,b): return s.g.m("POWER",s,b)
class G:
    def __init__(s,tree): s.t=tree; s.N=tree.nodes; s.K=tree.links
    def n(s,typ,ins=None,**props):
        k=s.N.new(typ)
        for a,b in props.items(): setattr(k,a,b)
        for a,b in (ins or {}).items(): s.put(k.inputs[a],b)
        return k
    def put(s,sock,v):
        if isinstance(v,E): s.K.new(v.k,sock)
        elif isinstance(v,bpy.types.NodeSocket): s.K.new(v,sock)
        elif v is not None:
            if isinstance(v,(tuple,list)):
                n=len(sock.default_value); v=tuple(v)[:n]+(1.,)*(n-len(v))
            sock.default_value=v
    def m(s,op,a,b=None,c=None):
        k=s.N.new("ShaderNodeMath"); k.operation=op
        for i,v in enumerate((a,b,c)):
            if v is not None: s.put(k.inputs[i],v)
        return E(s,k.outputs[0])
    def sin(s,a): return s.m("SINE",a)
    def step(s,a,lo,hi,to0=0.,to1=1.): k=s.n("ShaderNodeMapRange",{0:a,1:lo,2:hi,3:to0,4:to1},interpolation_type="SMOOTHSTEP"); return E(s,k.outputs[0])
    def xyz(s,x,y,z): k=s.n("ShaderNodeCombineXYZ",{0:x,1:y,2:z}); return k.outputs[0]
    def sep(s,v): k=s.n("ShaderNodeSeparateXYZ",{0:v}); return [E(s,o) for o in k.outputs]
    def attr(s,name,typ="FLOAT"): k=s.n("GeometryNodeInputNamedAttribute",{0:name},data_type=typ); return k.outputs[0]
    def mix(s,f,a,b): k=s.n("ShaderNodeMix",data_type="RGBA"); s.put(k.inputs[0],f); s.put(k.inputs[6],a); s.put(k.inputs[7],b); return k.outputs[2]
    def vm(s,op,a,b=None,scale=None):
        k=s.N.new("ShaderNodeVectorMath"); k.operation=op; s.put(k.inputs[0],a)
        if b is not None: s.put(k.inputs[1],b)
        if scale is not None: s.put(k.inputs[3],scale)
        return k.outputs[0]
# ---------- wind
def wind_group():
    g=bpy.data.node_groups.get("TREES_WIND")
    if not g: g=wind.node_group("TREES_WIND")
    return g
def sway_group():
    """in: w (vector, m at full gust for limb/branch/twig level), ph (vector). out: Offset, Strength, Vector. wood and leaves share it so nothing tears."""
    n="TREES_SWAY"
    if n in bpy.data.node_groups: return bpy.data.node_groups[n]
    t=bpy.data.node_groups.new(n,"GeometryNodeTree"); I=t.interface; I.new_socket("Pull",in_out="INPUT",socket_type="NodeSocketVector"); I.new_socket("Hold",in_out="INPUT",socket_type="NodeSocketFloat"); I.new_socket("Offset",in_out="OUTPUT",socket_type="NodeSocketVector"); I.new_socket("Strength",in_out="OUTPUT",socket_type="NodeSocketFloat"); I.new_socket("Wind",in_out="OUTPUT",socket_type="NodeSocketVector")
    g=G(t); W=wind_group(); T=E(g,g.n("GeometryNodeInputSceneTime").outputs["Seconds"]); w=g.sep(g.attr("w","FLOAT_VECTOR")); p=g.sep(g.attr("ph","FLOAT_VECTOR")); ax=ay=az=None
    for i,(lag,f,lean,osc) in enumerate(((-.8,.36,1.0,.34),(-.3,.78,.75,.50),(0.,1.65,.55,.75))):
        q=g.n("GeometryNodeGroup"); q.node_tree=W; q.inputs["Time Offset"].default_value=lag; s=E(g,q.outputs[0]); v=q.outputs[1]
        if i==2: s0,v0=s,v
        vx,vy,_=g.sep(v); fr=(p[i]*(.30/6.283)+.85)*(f*6.283); th=T*fr+p[i]; l=(s**.6)*lean; o=s*osc; a=g.sin(th)*o; c=g.sin(T*fr*.83+p[i]*1.7)*o*.7; z=(g.sin(T*fr*1.21+p[i]*2.3)*o*.8)-(s**1.6)*(lean*.25)
        X=(vx*l+a*wind.DIR[0]-c*wind.DIR[1])*w[i]; Y=(vy*l+a*wind.DIR[1]+c*wind.DIR[0])*w[i]; Z=z*w[i]; ax,ay,az=(X,Y,Z) if ax is None else (ax+X,ay+Y,az+Z)
    gi=g.n("NodeGroupInput"); pw=E(g,g.attr("pull")); k=1.-E(g,gi.outputs[1])*pw; off=g.vm("ADD",g.vm("SCALE",g.xyz(ax,ay,az),scale=k),g.vm("SCALE",gi.outputs[0],scale=pw))
    o=g.n("NodeGroupOutput"); g.put(o.inputs[0],off); g.put(o.inputs[1],s0*k); g.K.new(v0,o.inputs[2]); return t
def sway_np(T,p,w,ph):
    """the same formula in numpy for one point. T = frame/30 like Scene Time"""
    out=np.zeros(3); t=T-1/30
    for i,(lag,f,lean,osc) in enumerate(((-.8,.36,1.0,.34),(-.3,.78,.75,.50),(0.,1.65,.55,.75))):
        s=wind.at(t+lag,float(p[0]),float(p[1])); vx,vy=wind.vec(t+lag,float(p[0]),float(p[1])); fr=(ph[i]*(.30/6.283)+.85)*(f*6.283); l=s**.6*lean; o=s*osc; a=math.sin(T*fr+ph[i])*o; c=math.sin(T*fr*.83+ph[i]*1.7)*o*.7; z=math.sin(T*fr*1.21+ph[i]*2.3)*o*.8-s**1.6*lean*.25
        out+=np.array([vx*l+a*wind.DIR[0]-c*wind.DIR[1],vy*l+a*wind.DIR[1]+c*wind.DIR[0],z])*w[i]
    return out
def minput(m,name): return getattr(m.properties.inputs,[i.identifier for i in m.node_group.interface.items_tree if i.item_type=="SOCKET" and i.in_out=="INPUT" and i.name==name][0])
def sockets(t):
    I=t.interface; I.new_socket("Geometry",in_out="INPUT",socket_type="NodeSocketGeometry"); I.new_socket("Blur",in_out="INPUT",socket_type="NodeSocketFloat"); I.new_socket("Pull",in_out="INPUT",socket_type="NodeSocketVector"); I.new_socket("Hold",in_out="INPUT",socket_type="NodeSocketFloat"); I.new_socket("Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
def key(st,path_owner,prop,frames,vals):
    for f,v in zip(frames,vals): setattr(path_owner,prop,v); path_owner.keyframe_insert(prop,frame=int(f))
def mod(ob,group):
    """a keyed input makes Cycles treat the mesh as deforming, so motion blur works"""
    m=ob.modifiers.new("TREES_wind","NODES"); m.node_group=group; x=minput(m,"Blur"); x.value=0.; x.keyframe_insert("value",frame=1); x.value=1.; x.keyframe_insert("value",frame=1800); return m
def wood_tree():
    n="TREES_WOOD"
    if n in bpy.data.node_groups: return bpy.data.node_groups[n]
    t=bpy.data.node_groups.new(n,"GeometryNodeTree"); sockets(t); g=G(t); i=g.n("NodeGroupInput"); s=g.n("GeometryNodeGroup"); s.node_tree=sway_group(); g.K.new(i.outputs[2],s.inputs[0]); g.K.new(i.outputs[3],s.inputs[1]); sp=g.n("GeometryNodeSetPosition",{"Geometry":i.outputs[0],"Offset":s.outputs[0]}); g.K.new(sp.outputs[0],g.n("NodeGroupOutput").inputs[0]); return t
def leaf_tree(name,coll,flutter=1.,lean=.65):
    t=bpy.data.node_groups.new(name,"GeometryNodeTree"); sockets(t); g=G(t); i=g.n("NodeGroupInput"); sw=g.n("GeometryNodeGroup"); sw.node_tree=sway_group(); g.K.new(i.outputs[2],sw.inputs[0]); g.K.new(i.outputs[3],sw.inputs[1]); T=E(g,g.n("GeometryNodeInputSceneTime").outputs["Seconds"]); s=E(g,sw.outputs[1]); vx,vy,_=g.sep(sw.outputs[2])
    ph=E(g,g.attr("lph")); f=E(g,g.attr("lfreq"))*(3.7*6.283); A=(g.step(s,.16,.85)*.42+s*.10)*flutter*(g.sin(T*3.1+ph*3)*.38+.62)
    roll=(g.sin(T*f+ph)*.62+g.sin(T*f*1.73+ph*2.1)*.38)*A; pitch=(g.sin(T*f*.81+ph*1.3)*.75+g.sin(T*f*.31+ph*4)*.5)*A*.8; yaw=g.sin(T*f*.43+ph*.7)*A*.6
    e=g.n("FunctionNodeEulerToRotation",{0:g.xyz(pitch,roll,yaw)}); r=g.n("FunctionNodeRotateRotation",{0:g.attr("rot","QUATERNION"),1:e.outputs[0]},rotation_space="LOCAL")
    ln=g.n("FunctionNodeAxisAngleToRotation",{0:g.xyz(vy*-1.,vx,.0001),1:(s**1.6)*lean*flutter*(ph*.12+.6)}); r2=g.n("FunctionNodeRotateRotation",{0:r.outputs[0],1:ln.outputs[0]},rotation_space="GLOBAL")
    sp=g.n("GeometryNodeSetPosition",{"Geometry":i.outputs[0],"Offset":sw.outputs[0]}); ci=g.n("GeometryNodeCollectionInfo",{1:True,2:True}); ci.inputs[0].default_value=coll
    io=g.n("GeometryNodeInstanceOnPoints",{"Points":sp.outputs[0],"Instance":ci.outputs[0],"Pick Instance":True,"Instance Index":g.attr("proto","INT"),"Rotation":r2.outputs[0],"Scale":g.attr("size")}); g.K.new(io.outputs[0],g.n("NodeGroupOutput").inputs[0]); return t
def petiole_tree():
    """a stalk from P0 (direction T0) to P1 (direction T1), vertices carry u along it and their ring offset a,b"""
    t=bpy.data.node_groups.new("TREES_PETIOLE","GeometryNodeTree"); sockets(t); I=t.interface; [I.new_socket(n,in_out="INPUT",socket_type="NodeSocketVector") for n in ("P0","T0","P1","T1")]; g=G(t); i=g.n("NodeGroupInput"); P0,T0,P1,T1=[i.outputs[n] for n in ("P0","T0","P1","T1")]; u=E(g,g.attr("u")); u2=u*u; u3=u2*u
    S=lambda v,k:g.vm("SCALE",v,scale=k); A=lambda *v:v[0] if len(v)==1 else g.vm("ADD",v[0],A(*v[1:])); C=A(S(P0,u3*2.-u2*3.+1.),S(T0,u3-u2*2.+u),S(P1,u2*3.-u3*2.),S(T1,u3-u2)); D=g.vm("NORMALIZE",A(S(P0,u2*6.-u*6.),S(T0,u2*3.-u*4.+1.),S(P1,u*6.-u2*6.),S(T1,u2*3.-u*2.)))
    a=g.vm("NORMALIZE",g.vm("CROSS_PRODUCT",D,(.8,.6,.05))); b=g.vm("CROSS_PRODUCT",D,a); sp=g.n("GeometryNodeSetPosition",{"Geometry":i.outputs[0],"Position":A(C,S(a,E(g,g.attr("ra"))),S(b,E(g,g.attr("rb"))))}); g.K.new(sp.outputs[0],g.n("NodeGroupOutput").inputs[0]); return t
# ---------- leaf meshes. unit = blade length, origin = foot of the petiole, +Y outwards, +Z upper face
def blade(leaf,rng,hi=False,mirror=False,spacing=.15,holes=0,bites=0,curl=1.,fold=.16,birch=False):
    """returns verts(3D, blade base at 0), tris, uv, dmg"""
    P=np.array(leaf["hi" if hi else "lo"]); H=[]
    def pip(q,poly):
        x,y=q[:,0:1],q[:,1:2]; a=poly; b=np.roll(poly,-1,0); c=((a[:,1]>y)!=(b[:,1]>y))&(x<(b[:,0]-a[:,0])*(y-a[:,1])/(b[:,1]-a[:,1]+1e-12)+a[:,0]); return c.sum(1)%2==1
    if bites:
        for _ in range(bites):
            c=P[rng.integers(len(P))]+rng.normal(0,.01,2); r_=rng.uniform(.03,.075)
            if np.hypot(*c)<.25: continue
            d=np.hypot(*(P-c).T); m=d<r_*rng.uniform(.8,1.2,len(P)); P=P[~m] if m.sum()<len(P)*.2 else P
    for _ in range(holes):
        for tr in range(20):
            c=np.array([rng.uniform(-.45,.45),rng.uniform(.12,.8)]); r_=rng.uniform(.010,.034); k=9 if hi else 6; a=np.linspace(0,6.283,k,endpoint=False)
            h=c+np.stack([np.cos(a),np.sin(a)],1)*(r_*rng.uniform(.6,1.35,k))[:,None]
            if pip(h,P).all() and np.min(np.linalg.norm(P-c,axis=1))>r_*1.8: H.append(h); break
    pts=[P]; edges=[(i,(i+1)%len(P)) for i in range(len(P))]; o=len(P)
    for h in H: pts.append(h); edges+=[(o+i,o+(i+1)%len(h)) for i in range(len(h))]; o+=len(h)
    if hi:
        for h in H: c=h.mean(0); pts.append(c+(h-c)*1.5)     # ring of verts round a hole for its brown rim
    V=[np.array(v) for v in leaf["veins"]]; vp=np.vstack([v[1:-1:1 if hi else 3] for v in V]+[np.zeros((1,2))+[0,.02]]); vp=vp[pip(vp,P)]; pts.append(vp)
    x0,y0=P.min(0); x1,y1=P.max(0); gx,gy=np.meshgrid(np.arange(x0,x1,spacing),np.arange(y0,y1,spacing*.87)); gx[1::2]+=spacing/2; q=np.stack([gx.ravel(),gy.ravel()],1)+rng.uniform(-.2,.2,(gx.size,2))*spacing; q=q[pip(q,P)]
    dm=np.min(np.linalg.norm(q[:,None]-np.vstack(pts)[None],axis=2),1); q=q[dm>spacing*.45]; pts.append(q); A=np.vstack(pts)
    r=delaunay_2d_cdt([Vector(a) for a in A],edges,[],1,1e-6); v2=np.array([tuple(a) for a in r[0]]); F=np.array([f for f in r[2] if len(f)==3]); c=v2[F].mean(1); ok=pip(c,P)
    for h in H: ok&=~pip(c,h)
    F=F[ok]; e1=v2[F[:,1]]-v2[F[:,0]]; e2=v2[F[:,2]]-v2[F[:,0]]; fl=(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])<0; F[fl]=F[fl][:,::-1]; us=np.unique(F); mp=-np.ones(len(v2),int); mp[us]=range(len(us)); v2=v2[us]; F=mp[F]
    uv=np.array(leaf["base_uv"])+v2[:,:1]*np.array(leaf["side_uv"])+v2[:,1:]*np.array(leaf["ax_uv"]); dmg=np.zeros(len(v2))
    for h in H: d=np.min(np.linalg.norm(v2[:,None]-h[None],axis=2),1); dmg=np.maximum(dmg,np.clip(1-d/.02,0,1))
    # relief: veins are creases seen from above, blade bulges between them, lobes droop, edges curl
    dv=np.full(len(v2),9.)
    for v in V:
        a,b=v[:-1],v[1:]; ab=b-a; t=np.clip(((v2[:,None]-a)*ab).sum(2)/((ab**2).sum(1)+1e-9),0,1); dv=np.minimum(dv,np.linalg.norm(v2[:,None]-(a+t[...,None]*ab),axis=2).min(1))
    x,y=v2.T; rr=np.hypot(x,y); th=np.arctan2(x,y); z=.075*(1-np.exp(-dv/.09))*rng.uniform(.6,1.4)+fold*np.abs(x)*rng.uniform(.3,1.3)-curl*.23*rr**2.2*rng.uniform(.5,1.4)
    ph=rng.uniform(0,6.28,4); z+=.030*np.sin(5.1*x+ph[0])*np.cos(4.3*y+ph[1])+.05*curl*rr**2*np.sin(2*th+ph[2])+.045*curl*rr**2*np.sin(3*th+ph[3])
    if hi: z+=.006*np.sin(31*x+ph[1])*np.sin(27*y+ph[2])
    if birch: x=x*np.interp(y,[-.05,.05,.25,.5,.75,.92,1.1],[1.1,1.35,1.28,.98,.68,.42,.3])
    tw=curl*.25*rng.normal()*y; X=x*np.cos(tw)+z*np.sin(tw); Z=z*np.cos(tw)-x*np.sin(tw); X*=1-.10*rr**2*curl; Yy=y*(1-.10*rr**2*curl); out=np.stack([X,Yy,Z],1)
    if mirror: out[:,0]*=-1; F=F[:,::-1]
    return out,F,uv,dmg
def tube(P,r,k,twist=0.,caps=True):
    """simple tube through points P with radii r. verts, quads"""
    P=np.asarray(P,float); r=np.broadcast_to(r,len(P)); t=nrm(np.gradient(P,axis=0)); a=np.cross(t[0],[0,0,1.]) if abs(t[0][2])<.9 else np.cross(t[0],[1.,0,0]); a=a/np.linalg.norm(a); V=[]; th=np.arange(k)*2*math.pi/k
    for i in range(len(P)):
        a=a-t[i]*(a@t[i]); a/=np.linalg.norm(a); b=np.cross(t[i],a); V.append(P[i]+(np.cos(th)[:,None]*a+np.sin(th)[:,None]*b)*r[i])
    n=len(P); q=np.arange(n-1)[:,None]*k; j=np.arange(k); F=np.stack([q+j,q+(j+1)%k,q+k+(j+1)%k,q+k+j],2).reshape(-1,4); return np.vstack(V),F
def mesh(name,V,faces,mats,uv=None,matid=None,smooth=True,attrs=None,corner_uv=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in np.asarray(V,float)] if len(V)<5e4 else np.asarray(V,float).tolist(),[],[tuple(int(a) for a in f) for f in faces]); [me.materials.append(m) for m in mats]
    if uv is not None: l=np.empty(len(me.loops),np.int32); me.loops.foreach_get("vertex_index",l); me.uv_layers.new(name="UVMap").data.foreach_set("uv",np.asarray(uv,np.float32)[l].ravel())
    if corner_uv is not None: me.uv_layers.new(name="UVMap").data.foreach_set("uv",np.asarray(corner_uv,np.float32).ravel())
    if matid is not None: me.polygons.foreach_set("material_index",np.asarray(matid,np.int32))
    for a,v in (attrs or {}).items(): put_attr(me,a,v)
    me.polygons.foreach_set("use_smooth",np.full(len(me.polygons),smooth)); me.update(); return me
def put_attr(me,name,v,typ=None):
    v=np.asarray(v); typ=typ or ("INT" if v.dtype.kind in "iu" else "FLOAT" if v.ndim==1 else "FLOAT_VECTOR"); a=me.attributes.new(name,typ,"POINT"); a.data.foreach_set("vector" if typ=="FLOAT_VECTOR" else "value",v.astype(np.int32 if typ=="INT" else np.float32).ravel())
def leaf_mesh(name,leaf,rng,mats,cls,scale_blade=1.,hi=False,birch=False,droop=None,petr=.0125,**k):
    V,F,uv,d=blade(leaf,rng,hi=hi,birch=birch,**k); lp=PET[cls]*(.45 if birch else 1.); u=np.linspace(0,1,7 if hi else 4); up=rng.uniform(.15,.5); C=np.stack([rng.normal(0,.05)*np.sin(u*3),lp*u*(1-.06*u),lp*(up*u-(up+.18)*.75*u**2.2)],1); C[:,0]-=C[-1,0]*u
    dr=math.radians(rng.uniform(12,46)) if droop is None else droop; c,s=math.cos(dr),math.sin(dr); Q=V@np.array([[1,0,0],[0,c,-s],[0,s,c]]) + C[-1]
    rad=petr*(1+.55*np.exp(-u*9)+.35*np.exp(-(1-u)*9)); tv,tf=tube(C,rad,6 if hi else 3); o=len(Q); fs=[tuple(f) for f in F]+[tuple(f+o) for f in tf]
    return mesh(name,np.vstack([Q,tv]),fs,mats,uv=np.vstack([uv,np.zeros((len(tv),2))]),matid=[0]*len(F)+[1]*len(tf),attrs=dict(dmg=np.r_[d,np.zeros(len(tv))].astype(np.float32)))
def data(me):
    V=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get("co",V); F=[tuple(p.vertices) for p in me.polygons]; l=np.empty(len(me.loops),np.int32); me.loops.foreach_get("vertex_index",l); u=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get("uv",u); uv=np.zeros((len(me.vertices),2),np.float32); uv[l]=u.reshape(-1,2); m=np.empty(len(F),np.int32); me.polygons.foreach_get("material_index",m); d=np.empty(len(me.vertices),np.float32); me.attributes["dmg"].data.foreach_get("value",d); return V.reshape(-1,3),F,uv,m,d
def shoot_mesh(name,q,leafs,mats):
    """joins a whole shoot (twig + its leaves) into one mesh; every vertex knows the pivot, direction and phase of its leaf"""
    Vs,Fs,Us,Ms=[],[],[],[]; A={k:[] for k in ("dmg","piv","fwd","lph","lw","lt","rad")}; o=0
    v,f=tube(q["P"],np.linspace(q["rad"],q["rad"]*.6,len(q["P"])),4); parts=[(v,[tuple(a) for a in f],np.zeros((len(v),2)),np.full(len(f),2),np.zeros(len(v)),np.zeros(3),np.array([1.,0,0]),0.,0.,0.)]
    for i in range(len(q["pos"])):
        V,F,uv,m,d=leafs[q["leaf"][i]]; parts.append(((V*q["size"][i])@q["M"][i].T+q["pos"][i],F,uv,m,d,q["pos"][i],q["M"][i][:,1],q["phase"][i],1.,q["tint"][i]))
    for v,f,u,m,d,pv,fw,ph,lw,lt in parts:
        n=len(v); Vs.append(v); Fs+=[tuple(a+o for a in x) for x in f]; Us.append(u); Ms.append(m); o+=n
        for k,a in zip(A,(d,np.tile(pv,(n,1)),np.tile(fw,(n,1)),np.full(n,ph),np.full(n,lw),np.full(n,lt),np.full(n,.002))): A[k].append(a)
    return mesh(name,np.vstack(Vs),Fs,mats,uv=np.vstack(Us),matid=np.concatenate(Ms),attrs={k:np.concatenate(a).astype(np.float32) for k,a in A.items()})
def flutter_tree(zone,pos):
    """leaves of a shoot prototype flutter round the foot of their stalks, wind taken at one place of the crown (pos)"""
    t=bpy.data.node_groups.new("TREES_FLUTTER_"+zone,"GeometryNodeTree"); sockets(t); g=G(t); i=g.n("NodeGroupInput"); w=g.n("GeometryNodeGroup"); w.node_tree=wind_group(); w.inputs["Position"].default_value=pos; s=E(g,w.outputs[0]); T=E(g,g.n("GeometryNodeInputSceneTime").outputs["Seconds"]); ph=E(g,g.attr("lph")); f=(g.sin(ph*7.)*.18+1.)*(3.7*6.283); A=(g.step(s,.16,.85)*.42+s*.10)*(g.sin(T*3.1+ph*3)*.38+.62)*E(g,g.attr("lw"))
    roll=(g.sin(T*f+ph)*.62+g.sin(T*f*1.73+ph*2.1)*.38)*A; pitch=(g.sin(T*f*.81+ph*1.3)*.75+g.sin(T*f*.31+ph*4)*.5)*A*.8; fw=g.attr("fwd","FLOAT_VECTOR"); pv=g.attr("piv","FLOAT_VECTOR"); p=g.n("GeometryNodeInputPosition").outputs[0]
    r=g.n("ShaderNodeVectorRotate",{"Vector":p,"Center":pv,"Axis":fw,"Angle":roll}); r2=g.n("ShaderNodeVectorRotate",{"Vector":r.outputs[0],"Center":pv,"Axis":g.vm("CROSS_PRODUCT",(0.,0.,1.),fw),"Angle":pitch}); sp=g.n("GeometryNodeSetPosition",{"Geometry":i.outputs[0],"Position":r2.outputs[0]}); g.K.new(sp.outputs[0],g.n("NodeGroupOutput").inputs[0]); return t
# ---------- materials
def img(path,noncolor=False):
    i=bpy.data.images.load(path,check_existing=True); i.name="TREES_"+os.path.basename(path); i.colorspace_settings.name="Non-Color" if noncolor else "sRGB"; return i
def new_mat(name): m=bpy.data.materials.new(name); m.use_nodes=True; m.node_tree.nodes.clear(); return m,G(m.node_tree)
def leaf_mat(name,tex,ttex,mean,top,bot,trans,nor=None,yellow=True,inst=True,fixed=None,vein=1.):
    m,g=new_mat(name); t=g.n("ShaderNodeTexImage"); t.image=img(tex); uvn=g.n("ShaderNodeUVMap",uv_map="UVMap"); g.K.new(uvn.outputs[0],t.inputs[0]); k=g.vm("DIVIDE",t.outputs[0],mean)
    A=lambda n,d:(E(g,g.n("ShaderNodeAttribute",attribute_type="INSTANCER",attribute_name=n).outputs["Fac"]) if fixed is None else d); tint=A("tint",(fixed or {}).get("tint",.5)); age=A("age",(fixed or {}).get("age",.05))
    if fixed is not None: v=g.n("ShaderNodeValue"); v.outputs[0].default_value=tint; tint=E(g,v.outputs[0]); v=g.n("ShaderNodeValue"); v.outputs[0].default_value=age; age=E(g,v.outputs[0])
    tint=tint+E(g,g.n("ShaderNodeAttribute",attribute_name="lt").outputs["Fac"]); back=E(g,g.n("ShaderNodeNewGeometry").outputs["Backfacing"]); dmg=E(g,g.n("ShaderNodeAttribute",attribute_name="dmg").outputs["Fac"]); val=tint*.55+.72; warm=tint*.36+.82
    nz=g.n("ShaderNodeTexNoise",{"Vector":uvn.outputs[0],"Scale":46.,"Detail":2.}); n=E(g,nz.outputs[0]); ye=g.step(age+(n-.5)*.5,.30,.72) if yellow else None
    # round tar spots, different on every leaf: dark rim, paler dry centre
    of=g.vm("ADD",uvn.outputs[0],g.xyz(tint*7.3,tint*3.1+age*5,0.)); vo=g.n("ShaderNodeTexVoronoi",{"Vector":of,"Scale":15.}); d=E(g,vo.outputs["Distance"])+(n-.5)*.22; c0,c1,_=g.sep(vo.outputs["Color"])
    on=g.m("GREATER_THAN",c0+age*.10,.915); sz=c1*.17+.07; spot=on*(1.-g.step(d-sz,-.02,.02)); rim=g.step(d-sz,-.10,-.01); hurt=g.m("MAXIMUM",spot*.92,dmg); brown_=lambda c:g.mix(rim,(c[0]*2.4,c[1]*3.,c[2]*3.2,1),c)
    tt=g.n("ShaderNodeTexImage"); tt.image=img(ttex,True); g.K.new(uvn.outputs[0],tt.inputs[0]); th=E(g,tt.outputs[0])*2.
    if vein>1: th=g.m("POWER",th,vein)        # close leaves: main veins clearly darker than the blade, fine net between them
    def col(c,yel,brown,pw,q0=None):
        q0=q0 or g.n("ShaderNodeGamma",{0:k,1:pw}).outputs[0]; q=g.vm("MULTIPLY",g.vm("MULTIPLY",q0,c),g.xyz(val*warm,val,val)); q=g.mix(ye,q,g.vm("MULTIPLY",g.n("ShaderNodeGamma",{0:q0,1:.5}).outputs[0],yel)) if yellow else q
        return g.mix(hurt,q,brown_(brown))
    ct=col(top,(.36,.27,.035),(.10,.045,.016,1),.9); cb=col(bot,(.42,.35,.10),(.12,.06,.025,1),.55); cb=g.vm("SCALE",cb,scale=th*.55+.45) if vein>1 else cb; tr=col(trans,(.42,.27,.012),(.045,.013,.002,1),1.,g.xyz(th*1.03,th,th)); refl=g.mix(back,ct,cb)
    p=g.n("ShaderNodeBsdfPrincipled",{"Base Color":g.vm("SCALE",refl,scale=2.),"Roughness":g.m("ADD",back*.22,.40),"Specular IOR Level":1.-back*.45,"IOR":1.42}); tl=g.n("ShaderNodeBsdfTranslucent",{0:g.vm("SCALE",tr,scale=2.)})
    if nor: nt=g.n("ShaderNodeTexImage"); nt.image=img(nor,True); g.K.new(uvn.outputs[0],nt.inputs[0]); nm=g.n("ShaderNodeNormalMap",{"Strength":1.1,"Color":nt.outputs[0]},uv_map="UVMap"); g.K.new(nm.outputs[0],p.inputs["Normal"])
    mx=g.n("ShaderNodeMixShader",{0:.5}); g.K.new(p.outputs[0],mx.inputs[1]); g.K.new(tl.outputs[0],mx.inputs[2]); g.K.new(mx.outputs[0],g.n("ShaderNodeOutputMaterial").inputs[0]); return m
def plain(name,col,rough=.6,trans=None):
    m,g=new_mat(name); p=g.n("ShaderNodeBsdfPrincipled",{"Base Color":(*col,1),"Roughness":rough}); g.K.new(p.outputs[0],g.n("ShaderNodeOutputMaterial").inputs[0]); return m
def bark_mat():
    m,g=new_mat("TREES_bark"); d=os.path.join(AST,"ph","tree_bark_03","tree_bark_03_"); uv=g.n("ShaderNodeUVMap",uv_map="UVMap").outputs[0]; T=lambda f,nc:(lambda k:(setattr(k,"image",img(d+f,nc)),g.K.new(uv,k.inputs[0]),k.outputs[0])[2])(g.n("ShaderNodeTexImage"))
    at=lambda n:E(g,g.n("ShaderNodeAttribute",attribute_name=n).outputs["Fac"]); rad,moss,scar,bud=at("rad"),at("moss"),at("scar"),at("bud"); ob=g.n("ShaderNodeTexCoord").outputs["Object"]
    dif=T("Diffuse_2k.jpg",0); ro=T("Rough_2k.jpg",1); no=T("nor_gl_2k.jpg",1); cav=E(g,T("Displacement_2k.png",1)); dif=g.vm("MULTIPLY",g.n("ShaderNodeHueSaturation",{"Saturation":.40,"Value":1.18,"Color":dif}).outputs[0],(1.07,.98,.88)); dif=g.mix(1.-g.step(cav,0.496,0.568),dif,(.040,.031,.024,1))      # dark fissures between grey-brown plates
    big=E(g,g.n("ShaderNodeTexNoise",{"Vector":ob,"Scale":5.,"Detail":4.}).outputs[0]); fine=E(g,g.n("ShaderNodeTexNoise",{"Vector":ob,"Scale":130.,"Detail":3.}).outputs[0]); len_=g.step(E(g,g.n("ShaderNodeTexNoise",{"Vector":ob,"Scale":900.,"Detail":1.}).outputs[0]),.66,.72)
    young=g.mix(g.step(rad,.0016,.006),(.150,.105,.055,1),(.215,.188,.150,1)); young=g.mix(len_*.55,young,(.36,.29,.19,1)); young=g.vm("SCALE",young,scale=big*.7+.5+fine*.3); c=g.mix(g.step(rad+(big-.5)*.02,.013,.045),young,dif)
    lich=g.step(big+(fine-.5)*.35,.60,.68)*g.step(rad,.006,.02)*.55; c=g.mix(lich,c,(.36,.38,.31,1)); gold=g.step(E(g,g.n("ShaderNodeTexNoise",{"Vector":ob,"Scale":11.,"Detail":5.}).outputs[0])+(fine-.5)*.3,.66,.71)*g.step(rad,.008,.02)*.6; c=g.mix(gold,c,(.38,.27,.055,1)); mo=g.m("MULTIPLY",moss,g.step(fine+big*.7,.62,.86)); c=g.mix(mo,c,g.vm("SCALE",(.085,.110,.022),scale=fine*1.3+.35)); c=g.mix(scar,c,g.vm("SCALE",(.21,.165,.115),scale=big+.45)); c=g.mix(bud,c,(.115,.036,.022,1))
    nm=g.n("ShaderNodeNormalMap",{"Color":no,"Strength":g.step(rad,.012,.06)*1.4},uv_map="UVMap"); bp=g.n("ShaderNodeBump",{"Height":fine,"Strength":.25,"Distance":.0012,"Normal":nm.outputs[0]})
    p=g.n("ShaderNodeBsdfPrincipled",{"Base Color":c,"Roughness":g.m("MAXIMUM",.5,E(g,ro)),"Specular IOR Level":.35,"Normal":bp.outputs[0]}); g.K.new(p.outputs[0],g.n("ShaderNodeOutputMaterial").inputs[0]); return m
def birch_mat():
    m,g=new_mat("TREES_birch_bark"); at=lambda n:E(g,g.n("ShaderNodeAttribute",attribute_name=n).outputs["Fac"]); rad,moss=at("rad"),at("moss"); ob=g.n("ShaderNodeTexCoord").outputs["Object"]; uv=g.n("ShaderNodeUVMap",uv_map="UVMap").outputs[0]; no=lambda v,s,d,sc=(1,1,1):E(g,g.n("ShaderNodeTexNoise",{"Vector":g.vm("MULTIPLY",v,sc),"Scale":s,"Detail":d}).outputs[0])
    big=no(ob,7.,4.); dash=no(ob,9.,2.,(1,1,9.)); fine=no(ob,90.,3.); z=g.sep(ob)[2]
    w=g.mix(big,(.62,.58,.50,1),(.80,.78,.72,1)); w=g.mix(g.step(dash,.60,.66)*.75,w,(.13,.105,.085,1)); base=g.step(z+(big-.5)*1.4,.55,-.15); w=g.mix(base,w,g.vm("SCALE",(.075,.062,.05),scale=fine*1.4+.3)); w=g.mix(g.step(big,.63,.69),w,(.10,.08,.065,1))
    c=g.mix(g.step(rad+(big-.5)*.012,.009,.019),g.vm("SCALE",(.105,.055,.038),scale=fine+.6),w); bp=g.n("ShaderNodeBump",{"Height":dash+base*fine*3,"Strength":.5,"Distance":.003}); p=g.n("ShaderNodeBsdfPrincipled",{"Base Color":c,"Roughness":.62,"Normal":bp.outputs[0]}); g.K.new(p.outputs[0],g.n("ShaderNodeOutputMaterial").inputs[0]); return m
