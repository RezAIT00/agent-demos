from armlib import *
class NT:
    def __init__(s,name):
        s.m=bpy.data.materials.get(name) or bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear()
        s.o=s.n('ShaderNodeOutputMaterial'); s.b=s.n('ShaderNodeBsdfPrincipled'); s.l(s.b.outputs[0],s.o.inputs[0])
    def n(s,t,**k):
        x=s.t.nodes.new(t); [setattr(x,a,b) for a,b in k.items()]; return x
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,v,i):
        if hasattr(v,'links') or hasattr(v,'is_linked'): s.l(v,i)
        else: i.default_value=v
    def m_(s,op,a,b=0.,c=0.,cl=False):
        x=s.n('ShaderNodeMath',operation=op,use_clamp=cl); s.put(a,x.inputs[0]); s.put(b,x.inputs[1]); s.put(c,x.inputs[2]); return x.outputs[0]
    def mr(s,v,a,b,c=0.,d=1.,smooth=True):
        x=s.n('ShaderNodeMapRange',clamp=True); x.interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR'
        for q,i in zip((v,a,b,c,d),x.inputs[:5]): s.put(q,i)
        return x.outputs[0]
    def noise(s,scale,det=5,rough=.6,vec=None,dist=0.,seed=0.):
        x=s.n('ShaderNodeTexNoise',noise_dimensions='4D'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=det; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist; x.inputs['W'].default_value=seed
        s.l(vec if vec is not None else s.obj(),x.inputs['Vector']); return x.outputs[0]
    def obj(s): 
        if not hasattr(s,'_o'): s._o=s.n('ShaderNodeTexCoord').outputs['Object']
        return s._o
    def uv(s):
        if not hasattr(s,'_uv'):
            x=s.n('ShaderNodeSeparateXYZ'); s.l(s.n('ShaderNodeUVMap').outputs[0],x.inputs[0]); s._uv=(x.outputs[0],x.outputs[1])
        return s._uv
    def attr(s,n): return s.n('ShaderNodeAttribute',attribute_name=n).outputs['Fac']
    def mix(s,f,a,b):
        x=s.n('ShaderNodeMix',data_type='RGBA'); s.put(f,x.inputs[0]); c=[i for i in x.inputs if i.type=='RGBA']; s.put(a,c[0]); s.put(b,c[1]); return [o for o in x.outputs if o.type=='RGBA'][0]
    def bump(s,h,dist,strength=1.,prev=None):
        x=s.n('ShaderNodeBump'); x.inputs['Strength'].default_value=strength; x.inputs['Distance'].default_value=dist; s.l(h,x.inputs['Height'])
        if prev: s.l(prev,x.inputs['Normal'])
        return x.outputs[0]
    def set(s,**k):
        M=dict(col='Base Color',met='Metallic',rough='Roughness',nor='Normal',coat='Coat Weight',coatr='Coat Roughness',spec='Specular IOR Level',sheen='Sheen Weight',coatn='Coat Normal')
        for a,v in k.items(): s.put(v,s.b.inputs[M[a]])
def hx(r,g,b): return (r,g,b,1)
def cloth_mat(name,c1,c2,seed):
    """plain woven hemp, soaked, quilted; uv in metres"""
    n=NT(name); u,v=n.uv(); p=.00085
    wob=n.noise(35,3,.6,seed=seed); fu=n.m_('ADD',n.m_('DIVIDE',u,p),n.m_('MULTIPLY',wob,2.2)); fv=n.m_('ADD',n.m_('DIVIDE',v,p),n.m_('MULTIPLY',wob,2.6))
    par=n.m_('MODULO',n.m_('ADD',n.m_('FLOOR',fu),n.m_('FLOOR',fv)),2.); par=n.m_('ABSOLUTE',par)
    su=n.m_('ABSOLUTE',n.m_('SINE',n.m_('MULTIPLY',fu,math.pi))); sv=n.m_('ABSOLUTE',n.m_('SINE',n.m_('MULTIPLY',fv,math.pi)))
    a=n.m_('MULTIPLY',su,n.m_('MULTIPLY_ADD',sv,.5,.5)); b=n.m_('MULTIPLY',sv,n.m_('MULTIPLY_ADD',su,.5,.5))
    h=n.m_('MAXIMUM',n.m_('MULTIPLY',a,n.m_('MULTIPLY_ADD',par,.55,.45)),n.m_('MULTIPLY',b,n.m_('SUBTRACT',1.,n.m_('MULTIPLY',par,.55))))
    slub=n.noise(420,2,.5,seed=seed+1); h=n.m_('MULTIPLY',h,n.mr(slub,.3,.7,.6,1.15,False))
    big=n.noise(14,6,.62,seed=seed+2); fine=n.noise(160,4,.65,seed=seed+3)
    col=n.mix(n.mr(big,.35,.68),c1,c2); col=n.mix(n.mr(h,.1,.8,.75,0.,False),col,tuple(x*.25 for x in c1[:3])+(1,)); col=n.mix(n.mr(fine,.55,.8,0,.35),col,tuple(min(1,x*2.2+.01) for x in c2[:3])+(1,))
    n.set(col=col,rough=n.mr(big,.3,.7,.42,.72),spec=.22,sheen=.15,nor=n.bump(h,.00028,.9),coat=n.mr(big,.45,.62,.20,.04),coatr=.34); return n.m
def iron_mat(name,dark,rust,seed,rust_amt=.5):
    """blackened iron: worn bright on top, brown rust in the hollows"""
    n=NT(name); ri=n.n('ShaderNodeObjectInfo').outputs['Random']; vec=n.obj()
    q=n.n('ShaderNodeVectorMath',operation='ADD'); cx=n.n('ShaderNodeCombineXYZ'); n.l(n.m_('MULTIPLY',ri,7.3),cx.inputs[0]); n.l(n.m_('MULTIPLY',ri,3.1),cx.inputs[1]); n.l(vec,q.inputs[0]); n.l(cx.outputs[0],q.inputs[1]); vec=q.outputs[0]
    a=n.noise(420,5,.7,vec,seed=seed); b=n.noise(1500,3,.6,vec,seed=seed+4); f=n.m_('ADD',a,n.m_('MULTIPLY',n.m_('SUBTRACT',ri,.5),.35))
    r=n.mr(f,.62-.22*rust_amt,.72-.1*rust_amt); col=n.mix(r,dark,rust); col=n.mix(n.mr(b,.6,.75,0,.5),col,tuple(min(1,x*2.4+.04) for x in dark[:3])+(1,))
    n.set(col=col,met=n.mr(r,0,1,1,.25,False),rough=n.m_('ADD',n.mr(a,.3,.7,.26,.42),n.m_('MULTIPLY',r,.3)),nor=n.bump(a,.00012,.7),coat=.25,coatr=.12); return n.m
def cord_mat(name,c1,c2,seed,rad=.0025,braid=.0032):
    """round silk/hemp braid: uv.x metres along, uv.y 0..1 round"""
    n=NT(name); u,v=n.uv(); s=n.m_('DIVIDE',u,braid); k=n.m_('MULTIPLY',v,3.)
    a=n.m_('SINE',n.m_('MULTIPLY',n.m_('ADD',s,k),2*math.pi)); b=n.m_('SINE',n.m_('MULTIPLY',n.m_('SUBTRACT',s,k),2*math.pi)); h=n.m_('MAXIMUM',a,b); h=n.mr(h,-.4,1,0,1,False)
    fib=n.noise(1800,3,.6,seed=seed); big=n.noise(28,5,.6,seed=seed+1); hh=n.m_('ADD',h,n.m_('MULTIPLY',fib,.35))
    col=n.mix(n.mr(big,.35,.65),c1,c2); col=n.mix(n.mr(h,0,.6,.8,0),col,tuple(x*.3 for x in c1[:3])+(1,))
    n.set(col=col,rough=n.mr(fib,.3,.7,.35,.6),sheen=.25,nor=n.bump(hh,.0004,.9),coat=.20,coatr=.34,spec=.22); return n.m
def leather_mat(name,c1,c2,seed):
    n=NT(name); a=n.noise(60,6,.65,seed=seed); vo=n.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=900; n.l(n.obj(),vo.inputs['Vector']); g=n.mr(vo.outputs[0],0,.25)
    n.set(col=n.mix(n.mr(a,.4,.66),c1,c2),rough=n.mr(a,.3,.7,.35,.6),nor=n.bump(n.m_('ADD',g,n.m_('MULTIPLY',a,2.)),.00012,.7),coat=.2,coatr=.2); return n.m
def lacquer_mat(name,lac,under,iron,seed,craq=0.,wear=.5):
    """urushi over primer over iron. 'edge' attribute = metres to the nearest plate edge"""
    n=NT(name); e=n.attr('edge'); a=n.noise(55,8,.68,seed=seed); b=n.noise(380,4,.6,seed=seed+3); c=n.noise(9,4,.55,seed=seed+5)
    ew=n.mr(e,0,.0045,1,0); f=n.m_('ADD',n.m_('MULTIPLY',ew,.33),n.m_('ADD',n.m_('MULTIPLY',a,.72),n.m_('MULTIPLY',b,.22))); f=n.m_('ADD',f,n.m_('MULTIPLY',n.m_('SUBTRACT',c,.5),.45))
    t=.80-.14*wear; chip=n.mr(f,t,t+.012); deep=n.mr(f,t+.07,t+.095)
    st=n.n('ShaderNodeMapping'); st.inputs['Scale'].default_value=(1,1,.05); st.inputs['Rotation'].default_value=(.5,.8,.3); n.l(n.obj(),st.inputs[0]); sc=n.mr(n.noise(700,2,.5,st.outputs[0],seed=seed+7),.70,.74)
    col=n.mix(n.mr(c,.35,.7),lac,tuple(x*.55 for x in lac[:3])+(1,)); dirt=n.mr(n.noise(24,7,.7,seed=seed+9),.5,.72,0,.55)
    col=n.mix(n.m_('MULTIPLY',dirt,n.mr(e,0,.010,1,.35)),col,hx(.030,.024,.018)); col=n.mix(n.m_('MULTIPLY',sc,.35),col,under); col=n.mix(chip,col,under); col=n.mix(deep,col,iron)
    hgt=n.m_('SUBTRACT',n.m_('MULTIPLY',c,.6),n.m_('ADD',n.m_('MULTIPLY',chip,.6),n.m_('MULTIPLY',deep,.6)))
    if craq:
        vo=n.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=210; w=n.n('ShaderNodeVectorMath',operation='ADD'); cc=n.n('ShaderNodeCombineXYZ'); n.l(n.m_('MULTIPLY',a,.012),cc.inputs[0]); n.l(n.m_('MULTIPLY',b,.004),cc.inputs[1]); n.l(n.obj(),w.inputs[0]); n.l(cc.outputs[0],w.inputs[1]); n.l(w.outputs[0],vo.inputs['Vector'])
        cr=n.m_('MULTIPLY',n.mr(vo.outputs[0],.0,.045,1,0),n.mr(c,.42,.6)); col=n.mix(n.m_('MULTIPLY',cr,.8),col,hx(.012,.008,.006)); hgt=n.m_('SUBTRACT',hgt,n.m_('MULTIPLY',cr,craq))
    ro=n.m_('ADD',n.mr(b,.3,.7,.10,.20),n.m_('MULTIPLY',dirt,.32)); ro=n.m_('ADD',ro,n.m_('ADD',n.m_('MULTIPLY',chip,.32),n.m_('MULTIPLY',sc,.12)),cl=False)
    orange=n.noise(230,2,.5,seed=seed+11); nn=n.bump(orange,.00006,.6); nn=n.bump(hgt,.00016,.9,nn)
    n.set(col=col,met=n.m_('MULTIPLY',deep,.85),rough=ro,nor=nn,coat=n.mr(chip,0,1,.6,0,False),coatr=.06,spec=.5); return n.m
