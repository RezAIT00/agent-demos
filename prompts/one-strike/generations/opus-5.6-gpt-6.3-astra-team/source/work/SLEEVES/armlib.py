"""Arm surface + mesh helpers for SLEEVES. Everything is computed for the LEFT arm, mirrored for the right."""
import sys; sys.path.insert(0,'core')
from common import *
import numpy as np, armour_kit as K
from mathutils.bvhtree import BVHTree
J=json.load(open(P('core/joints.json')))
A0=np.array(J['upperarm.L'][0]);A1=np.array(J['upperarm.L'][1]);A2=np.array(J['forearm.L'][1])
L1=np.linalg.norm(A1-A0);L2=np.linalg.norm(A2-A1);TE=L1;TW=L1+L2
T0,T1=-0.06,TW+.02; NT=300;NA=180          # surface table
def ss(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
class Noise:
    """smooth random field from sines; f(p[...,d]) about -1..1"""
    def __init__(s,seed,scale,d=3,n=14):
        r=np.random.default_rng(seed); k=r.normal(size=(n,d)); s.k=nrm(k)*(r.uniform(.5,1.6,(n,1))/scale*2*np.pi); s.p=r.uniform(0,6.28,n); s.n=n
    def __call__(s,x): return np.sin(np.asarray(x)@s.k.T+s.p).sum(-1)/np.sqrt(s.n)
def gauss1(a,sig,axis,wrap=False):
    n=int(sig*3)+1; k=np.exp(-.5*(np.arange(-n,n+1)/sig)**2); k/=k.sum()
    p=[(0,0)]*a.ndim; p[axis]=(n,n); b=np.pad(a,p,mode='wrap' if wrap else 'edge')
    return np.apply_along_axis(lambda v:np.convolve(v,k,'valid'),axis,b)
class Arm:
    def __init__(s,seed,body):
        s.seed=seed; t=s.t=np.linspace(T0,T1,NT)
        d1=(A1-A0)/L1;d2=(A2-A1)/L2
        C=np.where((t<TE)[:,None],A0+d1*t[:,None],A1+d2*(t-TE)[:,None]); s.dt=t[1]-t[0]
        ext=gauss1(C,.022/s.dt,0); m=(ss(TE-.09,TE-.05,t)*(1-ss(TE+.05,TE+.09,t)))[:,None]; C=C*(1-m)+ext*m; s.C=C
        T=nrm(np.gradient(C,axis=0)); f=np.array([0,-1.,0]); F=nrm(f-T*(T@f)[:,None]); O=-np.cross(T,F)
        s.T,s.F,s.O=T,F,O; th=s.th=np.arange(NA)/NA*2*np.pi-np.pi     # theta 0=outside, +90 front(thumb side), 180 inside
        D=s.D=np.cos(th)[None,:,None]*O[:,None]+np.sin(th)[None,:,None]*F[:,None]
        R=np.full((NT,NA),np.nan)
        for i in range(NT):
            for j in range(0,NA,3):
                q=body.ray_cast(Vector(C[i]),Vector(D[i,j]),.085)
                R[i,j:j+3]=q[3] if q[3] else .072
        top=ss(.10,.17,t)[:,None]; R=np.minimum(R,.066*top+.075*(1-top)*1.0)
        R=gauss1(gauss1(R,5,0),8,1,True)
        R+= (.014*(1-ss(TE-.02,TE+.05,t))+.0085*ss(TE-.02,TE+.05,t))[:,None]
        ell=1/np.sqrt((np.cos(th)/.032)**2+(np.sin(th)/.039)**2); m=ss(TW-.085,TW-.008,t)[:,None]
        s.R=R*(1-m)+ell[None]*m                                   # smooth sleeve radius
        # folds of wet quilted cloth
        tt,aa=np.meshgrid(t,th,indexing='ij'); P3=C[:,None]+D*s.R[...,None]
        n1,n2,n3=Noise(seed+1,.09),Noise(seed+2,.035),Noise(seed+3,.16)
        fr=.5+.5*np.sin(aa); el=np.exp(-((tt-TE)/.05)**2)
        ph=(tt-TE)/.021*2*np.pi+1.3*n1(P3)+1.1*np.cos(aa-.8); ridge=1-np.abs(np.sin(ph/2)); ridge=ridge**1.4-.35
        fo=.0052*el*(.25+.75*fr)*ridge*(1+.4*n2(P3))
        ph2=(tt/.055+aa*.55)*2*np.pi*.8+1.6*n3(P3); up=1-ss(TE-.05,TE,tt)
        fo+=.0026*up*np.sin(ph2)*(.6+.4*n1(P3))+.0010*n2(P3)*(1-.6*ss(TE+.03,TE+.06,tt))
        fo*=1-ss(TW-.03,TW-.012,tt); s.fold=fo
        s.P0=P3; s.N0=s._norm(P3); s.P1=C[:,None]+D*(s.R+fo)[...,None]; s.N1=s._norm(s.P1)
        # signed arc length round the tube from theta 0
        seg=np.linalg.norm(np.diff(np.concatenate([P3,P3[:,:1]],1),axis=1),axis=-1); c=np.concatenate([np.zeros((NT,1)),np.cumsum(seg,1)],1)
        s.arc=c-c[:,[NA//2]]; s.half=(s.arc[:,-1]-s.arc[:,0])/2
    def _norm(s,Pp):
        a=np.gradient(Pp,axis=0); b=(np.roll(Pp,-1,1)-np.roll(Pp,1,1)); return nrm(np.cross(b,a)) * 1.0
    def _samp(s,G,t,th):
        x=np.clip((np.asarray(t)-T0)/s.dt,0,NT-1.001); y=(np.asarray(th)+np.pi)/(2*np.pi)*NA
        i=np.floor(x).astype(int); j=np.floor(y).astype(int); fx=(x-i)[...,None]; fy=(y-j)[...,None]; j0=j%NA; j1=(j+1)%NA
        return (G[i,j0]*(1-fx)+G[i+1,j0]*fx)*(1-fy)+(G[i,j1]*(1-fx)+G[i+1,j1]*fx)*fy
    def pos(s,t,th,h=0,fold=True):
        t,th=np.broadcast_arrays(np.asarray(t,float),np.asarray(th,float)); p=s._samp(s.P1 if fold else s.P0,t,th); n=nrm(s._samp(s.N1 if fold else s.N0,t,th))
        return p+n*np.broadcast_to(np.asarray(h,float),t.shape)[...,None], n
    def th_of(s,t,a):
        """theta at signed arc distance a (metres) from the outside line"""
        t,a=np.broadcast_arrays(np.asarray(t,float),np.asarray(a,float)); sh=t.shape; t=t.ravel(); a=a.ravel(); o=np.empty_like(a)
        ii=np.clip(((t-T0)/s.dt).round().astype(int),0,NT-1); g=np.linspace(-np.pi,np.pi,NA+1)
        for i in np.unique(ii): m=ii==i; o[m]=np.interp(a[m],s.arc[i],g)
        return o.reshape(sh)
    def halfarc(s,t): return np.interp(t,s.t,s.half)
def weights(t,th=0):
    """skin weights by arm position: clav / upperarm / forearm"""
    t,th=np.broadcast_arrays(np.asarray(t,float),np.asarray(th,float)); f=ss(TE-.048,TE+.048,t); c=.55*ss(.07,-.05,t) if False else .55*(1-ss(-.05,.07,t))
    return dict(clav=c*(1-f),upperarm=(1-c)*(1-f),forearm=f)
class MB:
    """mesh builder with per-vertex uv (metres), 'edge' distance and weights"""
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.e=[];s.w={'clav':[],'upperarm':[],'forearm':[]};s.m=[];s.n=0;s.rn=[]
    def grid(s,Pp,uv=None,edge=None,w=None,mat=0,closeu=False,closev=False,flip=False):
        a,b=Pp.shape[:2]; idx=np.arange(a*b).reshape(a,b)+s.n
        I=np.concatenate([idx,idx[:1]]) if closeu else idx; I=np.concatenate([I,I[:,:1]],1) if closev else I
        q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4)
        if flip: q=q[:,::-1]
        s.add(Pp.reshape(-1,3),q,uv.reshape(-1,2) if uv is not None else None,edge.ravel() if edge is not None else None,w,mat); return idx
    def add(s,v,f,uv=None,edge=None,w=None,mat=0):
        n=len(v); s.rn.append(np.full(n,getattr(s,'rnd',.5))); s.v.append(v); s.f.extend(f.tolist() if hasattr(f,'tolist') else f); s.m.extend([mat]*(len(f)))
        s.uv.append(uv if uv is not None else np.zeros((n,2))); s.e.append(edge if edge is not None else np.full(n,.01))
        for k in s.w: s.w[k].append(np.broadcast_to(np.asarray(w[k],float).ravel() if w and k in w else 0.,(n,)))
        s.n+=n
    def tube(s,pts,r,ns=8,w=None,mat=0,closed=False,flat=None,nor=None,caps=True):
        """swept tube; r scalar or array; flat=(width scale, height scale) with nor = up vectors for ribbons"""
        pts=np.asarray(pts,float); n=len(pts); r=np.broadcast_to(np.asarray(r,float),(n,))
        T=nrm(np.roll(pts,-1,0)-np.roll(pts,1,0)) if closed else nrm(np.gradient(pts,axis=0))
        if nor is None:
            up=np.array([.3,.5,.8]); N=np.empty_like(pts); u=nrm(np.cross(T[0],up))
            for i in range(n): u=nrm(u-T[i]*(u@T[i])); N[i]=u
        else: N=nrm(nor-T*(nor*T).sum(-1,keepdims=True))
        B=np.cross(T,N); a=np.arange(ns)/ns*2*np.pi; fx,fy=flat or (1,1)
        Pp=pts[:,None]+(r[:,None,None])*(np.cos(a)[None,:,None]*N[:,None]*fy+np.sin(a)[None,:,None]*B[:,None]*fx)
        L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))])
        uv=np.stack(np.broadcast_arrays(L[:,None],a[None]/(2*np.pi)),-1); ww={k:np.repeat(np.broadcast_to(np.asarray(v,float),(n,)),ns) for k,v in w.items()} if w else None
        i0=s.n; s.grid(Pp,uv,None,ww,mat,closeu=closed,closev=True)
        if caps and not closed: s.f+= [[i0+k for k in range(ns)][::1],[i0+(n-1)*ns+k for k in range(ns)][::-1]]; s.m+=[mat,mat]
    def build(s,name,mats,side=1,smooth=True):
        v=np.concatenate(s.v).copy(); f=s.f
        if side<0: v[:,0]*=-1; f=[q[::-1] for q in f]
        me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],f); me.polygons.foreach_set('material_index',s.m); me.polygons.foreach_set('use_smooth',[smooth]*len(f))
        li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.concatenate(s.uv)[li].ravel())
        a=me.attributes.new('edge','FLOAT','POINT'); a.data.foreach_set('value',np.concatenate(s.e)); e=np.concatenate(s.e); q0=np.concatenate(s.v); wn=Noise(len(name)*7+ord(name[8]),.022)(q0)+.6*Noise(5,.007)(q0); lim=.0026*np.clip(1+.55*wn,.25,2.2)
        me.attributes.new('wear','FLOAT','POINT').data.foreach_set('value',(1-ss(0,1,e/lim))*np.clip(.8+.25*wn,.35,1).astype('f')); me.attributes.new('rnd','FLOAT','POINT').data.foreach_set('value',np.concatenate(s.rn).astype('f')); set_rco(me,name)
        me.attributes.new('cuv','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.c_[np.concatenate(s.uv),np.zeros(len(e))].astype('f').ravel())
        for m in mats: me.materials.append(m)
        me.validate(); o=bpy.data.objects.new(name,me); sfx='.L' if side>0 else '.R'
        W={k:np.concatenate(x) for k,x in s.w.items()}
        if sum(x.sum() for x in W.values())>0:
            for k,x in W.items():
                g=o.vertex_groups.new(name=k+sfx); q=np.round(x,2)
                for val in np.unique(q):
                    if val>0: g.add(np.nonzero(q==val)[0].tolist(),float(val),'REPLACE')
        return o
class Carrier:
    """one little triangle per instance (p, x axis, y axis); skinned by the armature, instanced after it"""
    def __init__(s): s.p=[];s.x=[];s.y=[];s.sc=[];s.w={'clav':[],'upperarm':[],'forearm':[]}
    def add(s,p,x,y,sc,w):
        n=len(p); x=nrm(x); z=nrm(np.cross(x,y)); y=np.cross(z,x)
        s.p.append(p);s.x.append(x);s.y.append(y);s.sc.append(np.broadcast_to(sc,(n,3)))
        for k in s.w: s.w[k].append(np.broadcast_to(np.asarray(w.get(k,0.),float),(n,)))
    def build(s,name,inst,side):
        p=np.concatenate(s.p);x=np.concatenate(s.x);y=np.concatenate(s.y);sc=np.concatenate(s.sc); n=len(p)
        if side<0:
            m=np.array([-1,1,1]); p=p*m; x=x*m; y=-y*m
        V=np.stack([p,p+x*.001,p+y*.001],1).reshape(-1,3); F=np.arange(3*n).reshape(-1,3)
        me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],F.tolist()); a=me.attributes.new('sc','FLOAT_VECTOR','FACE'); a.data.foreach_set('vector',sc.astype('f').ravel())
        o=bpy.data.objects.new(name,me); sfx='.L' if side>0 else '.R'
        for k in s.w:
            q=np.round(np.concatenate(s.w[k]),2); g=o.vertex_groups.new(name=k+sfx)
            for val in np.unique(q):
                if val>0:
                    i=np.nonzero(q==val)[0]; g.add(np.concatenate([3*i,3*i+1,3*i+2]).tolist(),float(val),'REPLACE')
        am=o.modifiers.new('Armature','ARMATURE'); am.use_deform_preserve_volume=True
        md=o.modifiers.new('RINGS','NODES'); md.node_group=ring_group(inst); print(name,'instances',n); return o
def ring_group(inst):
    nm='SLEEVES_inst_'+inst.name
    if nm in bpy.data.node_groups: return bpy.data.node_groups[nm]
    g=bpy.data.node_groups.new(nm,'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N=g.nodes; L=g.links.new; gi=N.new('NodeGroupInput'); go=N.new('NodeGroupOutput')
    mp=N.new('GeometryNodeMeshToPoints'); mp.mode='FACES'; L(gi.outputs[0],mp.inputs[0])
    idx=N.new('GeometryNodeInputIndex'); pos=N.new('GeometryNodeInputPosition'); S=[]
    for k in range(3):
        m=N.new('ShaderNodeMath'); m.operation='MULTIPLY_ADD'; L(idx.outputs[0],m.inputs[0]); m.inputs[1].default_value=3; m.inputs[2].default_value=k
        si=N.new('GeometryNodeSampleIndex'); si.data_type='FLOAT_VECTOR'; si.domain='POINT'; L(gi.outputs[0],si.inputs[0]); L(pos.outputs[0],si.inputs['Value']); L(m.outputs[0],si.inputs['Index']); S.append(si)
    def vm(op,a,b):
        v=N.new('ShaderNodeVectorMath'); v.operation=op; L(a,v.inputs[0]); L(b,v.inputs[1]); return v.outputs[0]
    X=vm('SUBTRACT',S[1].outputs[0],S[0].outputs[0]); Y=vm('SUBTRACT',S[2].outputs[0],S[0].outputs[0]); Z=vm('CROSS_PRODUCT',X,Y)
    ar=N.new('FunctionNodeAxesToRotation'); ar.primary_axis='Z'; ar.secondary_axis='X'
    vs=[i for i in ar.inputs if i.type=='VECTOR']; L(Z,vs[0]); L(X,vs[1])
    sp=N.new('GeometryNodeSetPosition'); L(mp.outputs[0],sp.inputs[0]); L(S[0].outputs[0],sp.inputs['Position'])
    oi=N.new('GeometryNodeObjectInfo'); oi.inputs[0].default_value=inst; at=N.new('GeometryNodeInputNamedAttribute'); at.data_type='FLOAT_VECTOR'; at.inputs[0].default_value='sc'
    ip=N.new('GeometryNodeInstanceOnPoints'); L(sp.outputs[0],ip.inputs['Points']); L(oi.outputs['Geometry'],ip.inputs['Instance']); L(ar.outputs[0],ip.inputs['Rotation']); L(at.outputs[0],ip.inputs['Scale']); L(ip.outputs[0],go.inputs[0]); return g
def inst_obj(name,pts,r,ns,mat,closed=True):
    b=MB(); b.tube(pts,r,ns,closed=closed); return b.build(name,[mat])

def set_rco(me,name):
    """rest coordinates for the kit materials, shifted per suit and side so the wear never repeats"""
    n=len(me.vertices); v=np.empty(n*3,'f'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); h=sum(ord(c)*(i+3) for i,c in enumerate(name))%97
    v=v+np.array([.37*h,.23*(h%13),0]); a=me.attributes.get('rco') or me.attributes.new('rco','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',v.astype('f').ravel())
def kit_obj(km,name,side,arm=None,bone=None,pivot=None):
    """finish a K.MB: weights along the arm, mirror for the right side"""
    c=coll('_tmp'); sfx='.L' if side>0 else '.R'
    def wf(V):
        ii=np.concatenate([np.argmin(((V[i:i+4000,None]-arm.C[None])**2).sum(-1),1) for i in range(0,len(V),4000)]); w=weights(arm.t[ii]); return {k+sfx:v for k,v in w.items()}
    o=km.object(name,c,bone=bone,weights=wf if arm is not None and not bone else None,pivot=pivot)
    if side<0:
        o.data.transform(Matrix.Diagonal((-1,1,1,1))); o.data.flip_normals()
        if pivot is not None: o['pivot']=[-pivot[0],pivot[1],pivot[2]]
    set_rco(o.data,name); c.objects.unlink(o)
    if arm is not None and not bone: am=o.modifiers.new('Armature','ARMATURE'); am.use_deform_preserve_volume=True
    return o
