"""S09 hanging water. Everything is a function of the shot's real time T (node group S09_T): pos = p0 + vel*T, shapes wobble in their own modes."""
import bpy, math, json, os
import numpy as np
from mathutils import Vector, Quaternion
def ng(name): return bpy.data.node_groups.new(name,'GeometryNodeTree')
def time_group(S):
    g=bpy.data.node_groups.get("S09_T")
    if g: return g
    g=ng("S09_T"); g.interface.new_socket("T",in_out='OUTPUT',socket_type='NodeSocketFloat'); v=g.nodes.new('ShaderNodeValue'); o=g.nodes.new('NodeGroupOutput'); g.links.new(v.outputs[0],o.inputs[0])
    t1=S.time(1)[0]
    for f in range(0,S.n+2): v.outputs[0].default_value=S.time(f)[0]-t1; v.outputs[0].keyframe_insert('default_value',frame=f)
    for fc in g.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for k in fc.keyframe_points: k.interpolation='LINEAR'
    return g
class N:
    def __init__(s,g): s.g=g
    def __call__(s,t,inp=None,**k):
        n=s.g.nodes.new(t)
        for a,b in k.items(): setattr(n,a,b)
        for i,v in (inp or {}).items():
            if isinstance(v,bpy.types.NodeSocket): s.g.links.new(v,n.inputs[i])
            else: n.inputs[i].default_value=v
        return n
    def attr(s,name,t='FLOAT_VECTOR'): return s('GeometryNodeInputNamedAttribute',{'Name':name},data_type=t).outputs[0]
    def io(s):
        for d in('INPUT','OUTPUT'): s.g.interface.new_socket("G",in_out=d,socket_type='NodeSocketGeometry')
        return s('NodeGroupInput').outputs[0],s('NodeGroupOutput').inputs[0]
    def T(s): n=s('GeometryNodeGroup'); n.node_tree=bpy.data.node_groups["S09_T"]; return n.outputs[0]
    def m(s,op,a,b=0.,c=0.): return s('ShaderNodeMath',{0:a,1:b,2:c},operation=op).outputs[0]
    def scale(s,a,k): return s('ShaderNodeVectorMath',{0:a,3:k},operation='SCALE').outputs[0]
    def add(s,a,b): return s('ShaderNodeVectorMath',{0:a,1:b},operation='ADD').outputs[0]
def water(name="S09_WATER",tint=(.985,.995,1)):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; g=m.node_tree; g.nodes.clear(); q=N(g)
    gl=q('ShaderNodeBsdfGlass',{'Color':(*tint,1),'Roughness':0.,'IOR':1.333}); tr=q('ShaderNodeBsdfTransparent',{0:(.86,.88,.9,1)}); lp=q('ShaderNodeLightPath')
    mx=q('ShaderNodeMixShader',{0:lp.outputs['Is Shadow Ray'],1:gl.outputs[0],2:tr.outputs[0]}); o=q('ShaderNodeOutputMaterial'); g.links.new(mx.outputs[0],o.inputs[0]); return m
def ico(sub):
    import bmesh; b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1); V=np.array([v.co[:] for v in b.verts]); F=np.array([[v.index for v in f.verts] for f in b.faces]); b.free(); V/=np.linalg.norm(V,axis=1)[:,None]; return V,F
def _harm(n,rg,V):
    """random smooth degree-n surface harmonic (sum of a few zonal ones in random directions), max ~1"""
    from numpy.polynomial import legendre as L
    c=np.zeros(n+1); c[n]=1; h=0
    for i in range(3 if n>2 else 1): d=rg.normal(0,1,3); d/=np.linalg.norm(d); h=h+L.legval(V@d,c)*rg.uniform(.5,1)
    return h/np.abs(h).max()
def protos(S,coll_name,count,sub,seed,mat,amp=1.,real_r=.0045):
    """unit-radius drops, each with its own rest shape + 3 travelling modes"""
    time_group(S); c=bpy.data.collections.new(coll_name); V,F=ico(sub); rg=np.random.default_rng(seed)
    for i in range(count):
        kind=rg.random(); ax=V.copy()
        a0=rg.uniform(-.16,.10)*amp                                   # flattened (rain) or stretched
        r=1+a0*(1.5*V[:,2]**2-.5)*1.0
        r+= -.09*amp*rg.random()*np.clip(-V[:,2],0,1)**3              # flat underside
        if kind<.16: r+=.34*amp*(1.5*V[:,2]**2-.5)*rg.uniform(.7,1.1) # still pulling apart: peanut
        elif kind<.26: r+=.55*amp*np.clip(V[:,2],0,1)**7*rg.uniform(.5,1.)   # little tail
        P0=V*r[:,None]; me=bpy.data.meshes.new(f"{coll_name}{i}"); me.from_pydata(P0.tolist(),[],F.tolist()); me.polygons.foreach_set("use_smooth",[True]*len(F)); me.materials.append(mat)
        g=ng(f"{coll_name}_gn{i}"); q=N(g); gi,go=q.io(); T=q.T(); off=None
        for n,A in((2,.085),(3,.055),(4,.030)):
            w=math.sqrt(n*(n-1)*(n+2)*.072/(1000*(real_r*rg.uniform(.8,1.3))**3)); p=rg.uniform(0,6.28); a=A*amp*rg.uniform(.4,1.3)
            me.attributes.new(f"h{n}",'FLOAT_VECTOR','POINT').data.foreach_set("vector",(V*(_harm(n,rg,V)*a)[:,None]).astype(np.float32).ravel())
            d=q.scale(q.attr(f"h{n}"),q.m('COSINE',q.m('MULTIPLY_ADD',T,w,p))); off=d if off is None else q.add(off,d)
        sp=q('GeometryNodeSetPosition',{'Geometry':gi,'Offset':off}); g.links.new(sp.outputs[0],go)
        o=bpy.data.objects.new(f"{coll_name}{i:02d}",me); c.objects.link(o); o.modifiers.new("GN",'NODES').node_group=g
    return c
def field(S,name,p,vel,rad,ix,src,coll,rot=None,aniso=None,rg=None):
    n=len(p); rg=rg or np.random.default_rng(1); me=bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co",np.asarray(p,np.float32).ravel())
    at=lambda nm,t,v,k: me.attributes.new(nm,t,'POINT').data.foreach_set(k,v)
    at("vel",'FLOAT_VECTOR',np.asarray(vel,np.float32).ravel(),"vector"); at("rad",'FLOAT',np.asarray(rad,np.float32),"value"); at("ix",'INT',np.asarray(ix,np.int32),"value")
    if rot is None: rot=np.stack([rg.normal(0,.35,n),rg.normal(0,.35,n),rg.uniform(0,6.28,n)],-1)
    at("rot",'FLOAT_VECTOR',np.asarray(rot,np.float32).ravel(),"vector")
    o=bpy.data.objects.new(name,me); coll.objects.link(o); g=ng(name+"_gn"); q=N(g); gi,go=q.io(); T=q.T()
    grav=q('ShaderNodeCombineXYZ',{2:q.m('MULTIPLY',q.m('MULTIPLY',T,T),-4.9)}).outputs[0]
    sp=q('GeometryNodeSetPosition',{'Geometry':gi,'Offset':q.add(q.scale(q.attr("vel"),T),grav)})
    ci=q('GeometryNodeCollectionInfo',{0:src,1:True,2:True}); er=q('FunctionNodeEulerToRotation',{0:q.attr("rot")})
    ip=q('GeometryNodeInstanceOnPoints',{'Points':sp.outputs[0],'Instance':ci.outputs[0],'Pick Instance':True,'Instance Index':q.attr("ix",'INT'),'Rotation':er.outputs[0],'Scale':q.attr("rad",'FLOAT')})
    g.links.new(ip.outputs[0],go); o.modifiers.new("GN",'NODES').node_group=g; return o
# ---------------------------------------------------------------- camera helper: where is a point on the picture at frame f
class Cam:
    def __init__(s,S,step=2):
        import cam; F=cam.data(S.id)["f"][1:S.n+1:step]; s.f=np.arange(1,S.n+1,step)[:len(F)]
        s.loc=np.array([e["loc"] for e in F]); s.R=np.array([np.array(Quaternion(e["quat"]).to_matrix()) for e in F]); s.lens=np.array([e["lens"] for e in F])*LENS(s.f); s.fst=np.interp(s.f,list(FSTOP),list(FSTOP.values())); s.foc=np.array([e["focus"] for e in F])
        s.t=np.array([S.time(f)[0]-S.time(1)[0] for f in s.f])
    def proj(s,p):
        """p (n,3) or (nf,n,3) -> x,y (picture widths from centre), depth : (nf,n)"""
        p=np.asarray(p); d=(p if p.ndim==3 else p[None])-s.loc[:,None]; q=np.einsum('fnj,fjk->fnk',d,s.R); z=-q[...,2]; k=(s.lens/36)[:,None]/np.where(np.abs(z)<1e-4,1e-4,z); return q[...,0]*k,q[...,1]*k,z
    def blur(s,z):
        """blur circle diameter in picture widths"""
        A=(s.lens/s.fst/1000)[:,None]; return A*np.abs(z-s.foc[:,None])/np.maximum(z,.01)/s.foc[:,None]*(s.lens/36)[:,None]
    def world(s,k,x,y,z): l=s.lens[k]/36; return s.loc[k]+s.R[k]@np.array([x*z/l,y*z/l,-z])
# ---------------------------------------------------------------- water thrown off the fighters
def LENS(f): f=np.asarray(f,float); return 1+.15*np.exp(-((f-84)/30.)**2)-.09*np.exp(-(f/28.)**2)     # tighter at the profile, a little wider at the start
FSTOP={1:4.0,30:4.5,62:5.6,105:5.6,135:4.5,156:4.0}
def cloud_cached(S,nm,col):
    f=os.path.join(os.path.dirname(os.path.abspath(__file__)),nm+'.npy')
    if col is None: return np.load(f)
    p=cloud(S.objs(col)); np.save(f,p); return p
def cloud(objs,maxn=60000,seed=3):
    """world vertices of the posed fighter (sub-sampled)"""
    dg=bpy.context.evaluated_depsgraph_get(); out=[]; rg=np.random.default_rng(seed)
    for o in objs:
        if o.type=='CURVES' and not o.hide_render:          # wet mane: its outer points
            try:
                e=o.evaluated_get(dg); a=e.data.attributes['position'].data; v=np.empty(len(a)*3,np.float32); a.foreach_get("vector",v); v=v.reshape(-1,3); v=v[rg.integers(0,len(v),20000)]; M=np.array(e.matrix_world); out.append(v@M[:3,:3].T+M[:3,3])
            except Exception as x: print("cloud curves",o.name,x)
        if o.type!='MESH' or o.hide_render: continue
        e=o.evaluated_get(dg); m=e.data; n=len(m.vertices)
        if n<8: continue
        v=np.empty(n*3,np.float32); m.vertices.foreach_get("co",v); v=v.reshape(-1,3)
        if n>4000: v=v[rg.integers(0,n,4000)]
        M=np.array(e.matrix_world); out.append(v@M[:3,:3].T+M[:3,3])
    return np.concatenate(out)
def strings(S,coll,pts,emit,seed,mat,src,nproto,name,ok=None):
    """emit: list of (zlo,zhi,az_deg,az_spread,count,length m,elev). Finds the outermost point of the body there and throws ligaments + beads from it."""
    rg=np.random.default_rng(seed); ctr=np.array([np.median(pts[:,0]),np.median(pts[:,1])]); P=[];VL=[];Rr=[]; tv=[];tf=[];tvel=[]; nb=0; NS=10
    for zl,zh,az,sp,cnt,LL,el in emit:
        gd=az+rg.normal(0,6); swirl=rg.choice([-1,1])*rg.uniform(.10,.24); lift=rg.uniform(-.05,.16); gage=rg.uniform(.05,.10)      # one flick of cloth: all its strings share direction and bend
        for _ in range(cnt):
            z=rg.uniform(zl,zh); a=np.radians(az+rg.normal(0,sp)); d=np.array([np.cos(a),np.sin(a)]); m=np.abs(pts[:,2]-z)<.03; q=pts[m]
            if len(q)<3: continue
            lat=np.abs((q[:,:2]-ctr)@np.array([-d[1],d[0]])-rg.normal(0,.08)); qq=q[lat<.05]; qq=qq if len(qq) else q; p0=qq[np.argmax(qq[:,:2]@d)]
            e=np.radians(el+rg.normal(0,9)); a3=np.radians(gd+(np.degrees(a)-az)*.35+rg.normal(0,7)); dr=np.array([np.cos(a3)*np.cos(e),np.sin(a3)*np.cos(e),np.sin(e)]); L=LL*rg.lognormal(0,.35); side=np.cross(dr,rg.normal(0,1,3)); side/=np.linalg.norm(side); side2=np.cross(dr,side); age=gage*rg.uniform(.85,1.2); h=np.array([-dr[1],dr[0],0]); bend=h*swirl*rg.uniform(.7,1.3)+np.array([0,0,lift])
            wa=rg.uniform(.005,.022)*L; k1=rg.uniform(2,6); ph=rg.uniform(0,6.28)
            path=lambda s: p0+dr*(s*L)[...,None]+bend*(L*s*s)[...,None]+side*(wa*np.sin(k1*s+ph)-wa*np.sin(ph))[...,None]+side2*(wa*.6*np.sin(k1*1.7*s))[...,None]-np.array([0,0,4.9])*((s*age)**2*1.6)[...,None]
            vel=lambda s: (dr+0*bend)*(s*L/age)[...,None]+bend*(2*s*L*s/age)[...,None]-np.array([0,0,9.81])*(age*s)[...,None]
            if ok is not None and not ok(path(np.linspace(0,1.3,14))): continue
            r0=rg.uniform(.0011,.0026)*(1+.4*L); cut=rg.uniform(.15,.7)
            # ligament: a tube that necks in and swells, breaking up at 'cut'
            m_=int(max(12,L*cut/.0022)); s=np.linspace(0,cut,m_); lam=r0*rg.uniform(8,12)/L; phs=np.cumsum(np.full(m_,(s[1]-s[0])/lam))*2*np.pi*(1+.25*np.sin(s*23+ph)); g=np.clip(s/cut,0,1)
            rad=r0*(1-.45*g)*(1+(.25+.62*g)*np.sin(phs)*.95); rad=np.maximum(rad,.00016); rad[-1]=1e-5; rad[0]*=1.8
            c=path(s); a2=np.arange(NS)/NS*2*np.pi; ring=c[:,None]+(np.cos(a2)[None,:,None]*side+np.sin(a2)[None,:,None]*side2)*rad[:,None,None]; tv.append(ring.reshape(-1,3)); tvel.append(np.repeat(vel(s),NS,0))
            i=np.arange(m_-1)[:,None]*NS; j=np.arange(NS)[None]; j2=(j+1)%NS; tf.append((np.stack([i+j,i+j2,i+NS+j2,i+NS+j],-1).reshape(-1,4)+nb)); nb+=m_*NS
            # beads beyond, irregular gaps, tiny satellites between the big ones
            s0=cut
            while s0<1.25:
                r=r0*rg.uniform(.9,2.1)*(1-.25*s0); s0+=(r*rg.uniform(3.2,9))/L; x=path(np.array([s0]))[0]+rg.normal(0,.0035+.012*max(0,s0-cut),3); P.append(x); VL.append(vel(np.array([s0]))[0]); Rr.append(r)
                if rg.random()<.45: P.append(x-dr*r*rg.uniform(1.6,3)); VL.append(VL[-1]); Rr.append(r*rg.uniform(.18,.4))
            if rg.random()<.5:
                for _k in range(rg.integers(3,12)): x=path(np.array([rg.uniform(.6,1.4)]))[0]+rg.normal(0,.05,3)*L*2; P.append(x); VL.append(vel(np.array([1.]))[0]); Rr.append(rg.uniform(.0006,.0019))
    me=bpy.data.meshes.new(name+"_lig"); V=np.concatenate(tv); F=np.concatenate(tf); me.vertices.add(len(V)); me.vertices.foreach_set("co",V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set("vertex_index",F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start",np.arange(len(F))*4); me.polygons.foreach_set("use_smooth",np.ones(len(F),bool)); me.materials.append(mat); me.update()
    me.attributes.new("vel",'FLOAT_VECTOR','POINT').data.foreach_set("vector",np.concatenate(tvel).astype(np.float32).ravel())
    o=bpy.data.objects.new(name+"_lig",me); coll.objects.link(o); g=ng(name+"_lig_gn"); q=N(g); gi,go=q.io(); sp=q('GeometryNodeSetPosition',{'Geometry':gi,'Offset':q.scale(q.attr("vel"),q.T())}); g.links.new(sp.outputs[0],go); o.modifiers.new("GN",'NODES').node_group=g
    n=len(P); print(name,"strings beads",n,"lig faces",len(F)); field(S,name+"_beads",np.array(P),np.array(VL),np.array(Rr),rg.integers(0,nproto,n),src,coll,rg=rg)
# ---------------------------------------------------------------- the drop as a lens: looks up a 360 picture of the real scene through its own refraction (no bounces, no grain)
PANOS=(5,33,70,95,119,148)
def lens(S,name="S09_LENS",gain=1.0,top=16.,lod=("a","b")):
    """a drop as a ball lens: looks up the panoramas along the refracted ray. lod: (in focus, defocused or rim) picture sharpness, "" sharp, "a" 5 deg, "b" 14 deg"""
    m=bpy.data.materials.get(name)
    if m: return m
    base=os.path.join(os.path.dirname(os.path.abspath(__file__)),"tex"); fs=[f for f in PANOS if os.path.exists(f"{base}/pano_{f:03d}.exr")]
    m=bpy.data.materials.new(name); m.use_nodes=True; g=m.node_tree; g.nodes.clear(); q=N(g); m.cycles.emission_sampling='NONE'
    vm=lambda op,a,b=(0,0,0),out=0: q('ShaderNodeVectorMath',{0:a,1:b},operation=op).outputs[out]
    geo=q('ShaderNodeNewGeometry'); n=geo.outputs['Normal']; I=geo.outputs['Incoming']; ct=q.m('MINIMUM',q.m('MAXIMUM',vm('DOT_PRODUCT',n,I,1),0.),1.)
    th=q.m('ARCCOSINE',ct); tt=q.m('ARCSINE',q.m('DIVIDE',q.m('SINE',th),1.333)); de=q.m('MULTIPLY',q.m('SUBTRACT',th,tt),2.)
    nt=vm('NORMALIZE',vm('SUBTRACT',n,q.scale(I,ct))); D=vm('SUBTRACT',q.scale(I,q.m('MULTIPLY',q.m('COSINE',de),-1.)),q.scale(nt,q.m('SINE',de))); R=vm('SUBTRACT',q.scale(n,q.m('MULTIPLY',ct,2.)),I)
    F=q.m('MULTIPLY_ADD',q.m('POWER',q.m('SUBTRACT',1.,ct),5.),.98,.02); W=[]
    for i,f in enumerate(fs):
        v=q('ShaderNodeValue'); W.append(v.outputs[0]); ks={f:1.}
        if i>0: ks[fs[i-1]]=0.
        if i<len(fs)-1: ks[fs[i+1]]=0.
        for k,x in sorted(ks.items()): v.outputs[0].default_value=x; v.outputs[0].keyframe_insert('default_value',frame=k)
    for l in g.animation_data.action.layers:
        for s in l.strips:
            for cb in s.channelbags:
                for fc in cb.fcurves:
                    for k in fc.keyframe_points: k.interpolation='LINEAR'
    def look(d,lv):
        s=None
        for f,w in zip(fs,W):
            im=bpy.data.images.load(f"{base}/pano_{f:03d}{lv}.exr",check_existing=True)
            e=q('ShaderNodeTexEnvironment',{0:d},image=im,interpolation='Cubic'); c=q.scale(vm('MINIMUM',vm('MAXIMUM',e.outputs[0],(0,)*3),(top,)*3),w); s=c if s is None else q.add(s,c)
        return s
    fv=q('ShaderNodeValue'); dr=fv.outputs[0].driver_add("default_value").driver; dr.type='SUM'; v=dr.variables.new(); v.targets[0].id_type='CAMERA'; v.targets[0].id=S.cam.data; v.targets[0].data_path="dof.focus_distance"
    z=q('ShaderNodeCameraData').outputs["View Z Depth"]; off=q.m('ABSOLUTE',q.m('SUBTRACT',1.,q.m('DIVIDE',z,fv.outputs[0]))); sat=lambda x: q.m('MINIMUM',q.m('MAXIMUM',x,0.),1.)
    rim=sat(q.m('MULTIPLY',q.m('SUBTRACT',.62,ct),3.)); t=q.m('MAXIMUM',rim,sat(q.m('MULTIPLY',q.m('SUBTRACT',off,.25),1.3))) if lod[0] else rim
    soft=look(D,lod[1]); col=q.add(q.scale(look(D,lod[0]),q.m('SUBTRACT',1.,t)),q.scale(soft,t))
    col=q.add(q.scale(col,q.m('SUBTRACT',1.,F)),q.scale(look(R,lod[1]),F)); em=q('ShaderNodeEmission',{0:col,1:gain/max(.05,float(S.opt.get("pano_exposure",1.)))}); o=q('ShaderNodeOutputMaterial'); g.links.new(em.outputs[0],o.inputs[0]); return m
def place(S,H,faces,fall):
    """big drops: keep (frame, x) and depth, slide the height until the drop crosses no face at any frame and piles up with no other. returns [(entry, world point, velocity)]"""
    c=Cam(S,1); done=[]; F=[c.proj(np.asarray(a)[None]) for a in faces]
    for f,x,y,z,mm in H:
        k=int(f)-1; r=mm*1e-3; vv=fall(r); best=None
        for y2 in sorted(np.linspace(-.27,.27,37),key=lambda q:abs(q-y)):
            w=c.world(k,x,y2,z); X,Y,Z=c.proj((w-vv*c.t[k])[None,None]+vv[None,None]*c.t[:,None,None]); X,Y,Z=X[:,0],Y[:,0],Z[:,0]; R=r*(c.lens/36)/np.maximum(Z,.02); see=(Z>.05)&(np.abs(X)<.5+R)&(np.abs(Y)<.2813+R); bad=0
            for fx,fy,fz in F:
                fr=.085*(c.lens/36)/fz[:,0]; bad+=100*(see&(Z<fz[:,0])&(np.hypot(X-fx[:,0],Y-fy[:,0])<R+fr)).sum()
            for X2,Y2,R2,s2 in done: bad+=(see&s2&(np.hypot(X-X2,Y-Y2)<(R+R2)*.95)).sum()
            if best is None or bad<best[0]: best=(bad,y2,w,X,Y,R,see)
            if bad==0: break
        bad,y2,w,X,Y,R,see=best
        if bad>=100: print("S09 big drop dropped: crosses a face",f,x,y,bad); continue
        done.append((X,Y,R,see)); yield (f,x,round(float(y2),3),z,mm),w-vv*c.t[k],vv; print(f"S09 big drop f{f} x {x} y {y}->{y2:.3f} overlap {bad} max {2*R[see].max()*1920:.0f}px seen {int(see.sum())} frames")
