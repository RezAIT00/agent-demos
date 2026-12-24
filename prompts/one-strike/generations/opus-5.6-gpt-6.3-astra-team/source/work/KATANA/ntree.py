"""tiny node helper"""
import bpy
class NT:
    def __init__(s,name):
        old=bpy.data.materials.get(name)
        if old: bpy.data.materials.remove(old)
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.x=0
        s.out=s.n('ShaderNodeOutputMaterial')
    def n(s,ty,props=None,**inp):
        k=s.t.nodes.new(ty); k.location=(s.x,0); s.x+=180
        for a,b in (props or {}).items(): setattr(k,a,b)
        for a,b in inp.items(): s.set(k,a,b)
        return k
    def sock(s,k,a):
        if isinstance(a,str) and a.startswith('i') and a[1:].isdigit(): return k.inputs[int(a[1:])]
        a2=a.replace('_',' ')
        for i in k.inputs:
            if i.name.lower()==a2.lower(): return i
        raise KeyError((k.bl_idname,a,[i.name for i in k.inputs]))
    def set(s,k,a,v):
        i=s.sock(k,a)
        if isinstance(v,bpy.types.Node): v=v.outputs[0]
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,i)
        else:
            if i.type=='RGBA' and len(v)==3: v=(*v,1)
            i.default_value=v
    def math(s,op,a,b=0.,c=None,clamp=False):
        k=s.n('ShaderNodeMath',dict(operation=op,use_clamp=clamp)); s.set(k,'i0',a); s.set(k,'i1',b)
        if c is not None: s.set(k,'i2',c)
        return k.outputs[0]
    def mul(s,a,b): return s.math('MULTIPLY',a,b)
    def add(s,a,b): return s.math('ADD',a,b)
    def ramp(s,x,a,b,lo=0.,hi=1.,smooth=True):
        k=s.n('ShaderNodeMapRange',dict(interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR')); s.set(k,'i0',x)
        for i,v in enumerate((a,b,lo,hi)): s.set(k,f'i{i+1}',v)
        return k.outputs[0]
    def mix(s,f,a,b):
        k=s.n('ShaderNodeMix',dict(data_type='RGBA')); s.set(k,'i0',f); s.set(k,'i6',a); s.set(k,'i7',b); return k.outputs[2]
    def mixf(s,f,a,b): return s.add(s.mul(s.math('SUBTRACT',1.,f),a),s.mul(f,b))
    def attr(s,name): return s.n('ShaderNodeAttribute',dict(attribute_name=name)).outputs['Fac']
    def obj(s): return s.n('ShaderNodeTexCoord').outputs['Object']
    def vmul(s,v,k):
        n=s.n('ShaderNodeVectorMath',dict(operation='MULTIPLY')); s.set(n,'i0',v); s.set(n,'i1',k); return n.outputs[0]
    def noise(s,v,scale,detail=3.,rough=.5,dist=0.):
        k=s.n('ShaderNodeTexNoise',Vector=v,Scale=scale,Detail=detail,Roughness=rough,Distortion=dist); return k.outputs[0]
    def vor(s,v,scale,out=0,feature='F1'):
        k=s.n('ShaderNodeTexVoronoi',dict(feature=feature),Vector=v,Scale=scale); return k.outputs[out]
    def bump(s,h,dist,strength=1.,normal=None):
        k=s.n('ShaderNodeBump',Height=h,Distance=dist,Strength=strength)
        if normal: s.set(k,'Normal',normal)
        return k.outputs[0]
    def bsdf(s,**kw):
        k=s.n('ShaderNodeBsdfPrincipled')
        for a,b in kw.items(): s.set(k,a,b)
        return k
    def done(s,sh): s.t.links.new(sh.outputs[0] if isinstance(sh,bpy.types.Node) else sh,s.out.inputs[0]); return s.m
