"""Mesh and material helpers for the EXTERIOR build (runs inside Blender)."""
import bpy, bmesh, numpy as np, math, os
from mathutils import Vector, Matrix
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); TEX=os.path.join(ROOT,'assets','EXTERIOR'); PH=os.path.join(ROOT,'assets','ph')
G={}   # group name -> dict(V=[],F=[],uv0=[],uv1=[],dirt=[],n=0)
def grp(g): return G.setdefault(g,dict(V=[],F=[],U0=[],U1=[],D=[],C=[],n=0))
def add(g,V,F,uv0=None,uv1=None,dirt=0.,col=None):
    """V (n,3); F list of index tuples or (m,4) int array; uv0/uv1 per vertex or None (box mapped later); dirt per vertex or scalar; col per vertex rgb"""
    q=grp(g); V=np.asarray(V,float).reshape(-1,3); n=len(V); q['V'].append(V); o=q['n']
    q['F'].append((np.asarray(F,int)+o) if isinstance(F,np.ndarray) else [tuple(i+o for i in f) for f in F])
    nan=np.full((n,2),np.nan); q['U0'].append(nan if uv0 is None else np.asarray(uv0,float)); q['U1'].append(nan if uv1 is None else np.asarray(uv1,float))
    q['D'].append(np.broadcast_to(np.asarray(dirt,float),(n,)).copy()); q['C'].append(np.ones((n,3)) if col is None else np.broadcast_to(np.asarray(col,float),(n,3)).copy()); q['n']+=n
def grid_faces(nx,ny,off=0,flip=False):
    i=np.arange(nx-1)[None]+np.arange(ny-1)[:,None]*nx; i=i.ravel()+off; f=np.stack([i,i+1,i+1+nx,i+nx],1); return f[:,::-1] if flip else f
_s=[(1.9,.7,.3),(3.7,1.3,2.1),(.8,2.2,4.)]
def wob(P,a=.0012,seed=0):
    P=np.array(P,float); 
    for k in range(3):
        for i,(f,g,p) in enumerate(_s): P[:,k]+=a/3*np.sin(P@np.array([f,g*1.1,f*.9+g])*1.7+p*3+k*2.1+seed*1.7+i)
    return P
def box(g,x0,x1,y0,y1,z0,z1,bev=.0015,cut=0,rot=None,piv=None,w=.0012,dirt=0.,seed=0,col=None,seg=2):
    """bevelled box, long side cut every `cut` metres and slightly wavy"""
    b=bmesh.new(); bmesh.ops.create_cube(b,size=1); s=(x1-x0,y1-y0,z1-z0); c=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
    for v in b.verts: v.co=Vector((v.co[i]*s[i] for i in range(3)))
    if bev: bmesh.ops.bevel(b,geom=list(b.edges),offset=min(bev,min(map(abs,s))*.45),segments=seg,affect='EDGES',profile=.6)
    if cut:
        a=int(np.argmax(np.abs(s))); n=int(abs(s[a])/cut); 
        for t in np.linspace(-abs(s[a])/2,abs(s[a])/2,n+2)[1:-1]: co=Vector((0,0,0)); co[a]=t; no=Vector((0,0,0)); no[a]=1; bmesh.ops.bisect_plane(b,geom=list(b.verts)+list(b.edges)+list(b.faces),plane_co=co,plane_no=no)
    V=np.array([v.co for v in b.verts])+c; F=[tuple(v.index for v in f.verts) for f in (b.verts.index_update() or b.faces)]; b.free()
    if rot is not None: M=np.array(rot.to_3x3()); p=np.array(piv if piv is not None else c); V=(V-p)@M.T+p
    if callable(dirt): dirt=dirt(V)
    add(g,wob(V,w,seed) if w else V,F,dirt=dirt,col=col)
def frame(axis):
    a=Vector(axis).normalized(); t=Vector((0,0,1)) if abs(a.z)<.9 else Vector((1,0,0)); u=a.cross(t).normalized(); return np.array(u),np.array(a.cross(u)),np.array(a)
def lathe(g,o,axis,prof,seg=24,dirt=0.,col=None,cap=True,sx=1.):
    """prof: list of (along axis, radius)"""
    u,v,a=frame(axis); o=np.array(o,float); t=np.arange(seg)/seg*2*np.pi; V=np.concatenate([o+a*h+r*(np.cos(t)[:,None]*u*sx+np.sin(t)[:,None]*v) for h,r in prof]); n=len(prof); F=[]
    for i in range(n-1):
        for j in range(seg): k=(j+1)%seg; F.append((i*seg+j,(i+1)*seg+j,(i+1)*seg+k,i*seg+k))
    if cap: F+= [tuple(range(seg)),tuple(range((n-1)*seg,n*seg))[::-1]]
    add(g,V,F,dirt=dirt,col=col)
def tube(g,P,r,seg=10,dirt=0.,col=None,cap=True):
    P=np.asarray(P,float); n=len(P); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-12; r=np.broadcast_to(r,(n,)); u=frame(T[0])[0]; V=[]; t=np.arange(seg)/seg*2*np.pi
    for i in range(n):
        u=u-T[i]*(u@T[i]); u/=np.linalg.norm(u)+1e-12; v=np.cross(T[i],u); V.append(P[i]+r[i]*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*v))
    F=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(n-1) for j in range(seg)]
    if cap: F+=[tuple(range(seg))[::-1],tuple(range((n-1)*seg,n*seg))]
    add(g,np.concatenate(V),F,dirt=dirt,col=col)
def spline(pts,n=8):
    """Catmull-Rom through pts"""
    p=np.asarray(pts,float); p=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); o=[]
    for i in range(1,len(p)-2):
        t=np.linspace(0,1,n,endpoint=False)[:,None]; a,b,c,d=p[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack([*o,p[-2:-1]])
def sweep(g,P,U,W,prof,closed=False,dirt=0.,uvs=False):
    """sweep 2D prof (a,b) along points P with per-point axes U,W"""
    P=np.asarray(P,float); prof=np.asarray(prof,float); m=len(prof); V=np.concatenate([p+prof[:,:1]*u+prof[:,1:]*w for p,u,w in zip(P,U,W)]); F=[]
    for i in range(len(P)-1):
        for j in range(m if closed else m-1): k=(j+1)%m; F.append((i*m+j,(i+1)*m+j,(i+1)*m+k,i*m+k))
    add(g,V,F,dirt=dirt)
def finish(coll,name,g,mat,smooth=35,tex_m=1.):
    q=G.pop(g); V=np.concatenate(q['V']); D=np.concatenate(q['D']); C=np.concatenate(q['C']); U0=np.concatenate(q['U0']); U1=np.concatenate(q['U1'])
    F=[]; 
    for f in q['F']: F+=f.tolist() if isinstance(f,np.ndarray) else f
    me=bpy.data.meshes.new('EXTERIOR_'+name); me.from_pydata(V.tolist(),[],F); me.update(); nl=len(me.loops); li=np.empty(nl,int); me.loops.foreach_get('vertex_index',li)
    pn=np.empty(len(me.polygons)*3); me.polygons.foreach_get('normal',pn); pn=pn.reshape(-1,3); lt=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_total',lt); ln=np.repeat(np.abs(pn),lt,0); p=V[li]
    ax=ln.argmax(1); bx=np.where((ax==1)[:,None],p[:,[0,2]],np.where((ax==0)[:,None],p[:,[1,2]],p[:,[0,1]]))
    for nm,U in (('UVMap',U0),('UVgrain',U1)):
        l=me.uv_layers.new(name=nm); u=U[li]; u=np.where(np.isnan(u),bx,u); l.data.foreach_set('uv',u.astype(np.float32).ravel())
    a=me.attributes.new('dirt','FLOAT','POINT'); a.data.foreach_set('value',D.astype(np.float32))
    a=me.attributes.new('tone','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype(np.float32).ravel())
    me.materials.append(mat); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); 
    if smooth<180: me.set_sharp_from_angle(angle=math.radians(smooth))
    me.update(); o=bpy.data.objects.new('EXTERIOR_'+name,me); coll.objects.link(o); print(f'  {name}: {len(V)} verts {int((lt-2).sum())} tris'); return o
# ---------------- materials
class Mat:
    def __init__(s,name):
        s.m=bpy.data.materials.new('EXTERIOR_'+name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.N('ShaderNodeOutputMaterial'); s.b=s.N('ShaderNodeBsdfPrincipled'); s.L(s.b.outputs[0],s.out.inputs[0])
    def N(s,k,**a):
        n=s.t.nodes.new(k)
        for x,y in a.items(): setattr(n,x,y)
        return n
    def L(s,a,b): s.t.links.new(a,b)
    def set(s,inp,v): 
        if hasattr(v,'is_output'): s.L(v,inp)
        elif isinstance(v,(tuple,list)): inp.default_value=(*v,1) if len(v)==3 and len(inp.default_value)==4 else v
        else: inp.default_value=v
    def img(s,path,uv='UVMap',scale=1.,data=False,off=(0,0),ext='REPEAT',vec=None,interp='Linear'):
        i=s.N('ShaderNodeTexImage'); i.image=bpy.data.images.load(path,check_existing=True); i.extension=ext; i.interpolation=interp
        if data: i.image.colorspace_settings.name='Non-Color'
        u=vec or s.uv(uv,scale,off); s.L(u,i.inputs[0]); return i.outputs[0]
    def uv(s,uv='UVMap',scale=1.,off=(0,0)):
        u=s.N('ShaderNodeUVMap',uv_map=uv); 
        if scale==1. and off==(0,0): return u.outputs[0]
        m=s.N('ShaderNodeMapping'); m.inputs['Scale'].default_value=(scale,scale,1) if not isinstance(scale,tuple) else (*scale,1); m.inputs['Location'].default_value=(*off,0); s.L(u.outputs[0],m.inputs[0]); return m.outputs[0]
    def sep(s,c): n=s.N('ShaderNodeSeparateColor'); s.L(c,n.inputs[0]); return n.outputs
    def math(s,op,a,b=None,c=None,clamp=False):
        n=s.N('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is not None: s.set(n.inputs[i],v)
        return n.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        n=s.N('ShaderNodeMix',data_type='RGBA',blend_type=mode); s.set(n.inputs[0],f); s.set(n.inputs[6],a); s.set(n.inputs[7],b); return n.outputs[2]
    def attr(s,name): n=s.N('ShaderNodeAttribute',attribute_name=name); return n
    def noise(s,scale,detail=3.,vec=None,rough=.55):
        n=s.N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough
        if vec is None: vec=s.N('ShaderNodeNewGeometry').outputs['Position']
        s.L(vec,n.inputs['Vector']); return n.outputs[0]
    def bump(s,h,dist,strength=1.,prev=None):
        n=s.N('ShaderNodeBump'); n.inputs['Distance'].default_value=dist; n.inputs['Strength'].default_value=strength; s.L(h,n.inputs['Height']); 
        if prev: s.L(prev,n.inputs['Normal'])
        return n.outputs[0]
    def done(s,col=None,rough=None,normal=None,metal=None,spec=None):
        for k,v in (('Base Color',col),('Roughness',rough),('Normal',normal),('Metallic',metal),('Specular IOR Level',spec)):
            if v is not None: s.set(s.b.inputs[k],v)
        return s.m
def painted(name,base,rough=.5,film=.5,speck=.3,streak=.4,dirtcol=(.17,.145,.11),rust=0.,metal=0.,grain=.0,scale=.5,tone=False,fade=0.):
    """old paint / plastic / metal: base colour under cloudy film, specks, vertical rain streaks, plus per-vertex dirt"""
    m=Mat(name); g=m.sep(m.img(TEX+'/grime.jpg',scale=scale,data=True)); g2=m.sep(m.img(TEX+'/grime.jpg',scale=scale*3.1,data=True,off=(.37,.61))); d=m.attr('dirt').outputs['Fac']; c=base
    if tone: c=m.mix(1.,base,m.attr('tone').outputs['Color'],'MULTIPLY')
    if fade: c=m.mix(m.math('MULTIPLY',g[0],fade),c,tuple(min(1,x*1.25+.06) for x in base))
    f=m.math('MULTIPLY',m.math('MULTIPLY',g[0],g2[0]),film); f=m.math('ADD',f,m.math('MULTIPLY',g2[1],speck)); lo=m.sep(m.img(TEX+'/grime.jpg',scale=scale*.21,data=True,off=(.13,.29))); f=m.math('ADD',f,m.math('MULTIPLY',m.math('MULTIPLY',g[2],m.math('MULTIPLY',m.math('SUBTRACT',lo[0],.42,clamp=True),3.2,clamp=True)),streak)); f=m.math('ADD',f,m.math('MULTIPLY',d,m.math('MULTIPLY_ADD',g2[0],1.,.35)),clamp=True)
    c=m.mix(f,c,dirtcol)
    if rust: r=m.math('MULTIPLY',m.math('SUBTRACT',m.math('MULTIPLY',g2[0],g[0]),1.-rust,clamp=True),6.,clamp=True); c=m.mix(r,c,(.19,.075,.028)); f=m.math('ADD',f,r,clamp=True)
    h=m.math('ADD',g2[0],m.math('MULTIPLY',g2[1],.4)); n=m.bump(h,.0006,.5)
    if grain: n=m.bump(m.img(TEX+'/paint_grain.jpg',scale=1/1.2,data=True),.0005,grain,n)
    return m.done(c,m.math('MULTIPLY_ADD',f,.35,rough,clamp=True),n,metal)
