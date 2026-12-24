import bpy
class NT:
    def __init__(s,t): s.t=t
    def n(s,typ,**k):
        o=s.t.nodes.new(typ)
        for a,b in k.items(): setattr(o,a,b)
        return o
    def put(s,sock,v):
        if hasattr(v,'is_output') : s.t.links.new(v,sock)
        elif v is not None: sock.default_value=v
    def m(s,op,a,b=None,c=None,clamp=False):
        o=s.n('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is not None: s.put(o.inputs[i],v)
        return o.outputs[0]
    def rng(s,v,a,b,c=0.,d=1.,smooth=True):
        o=s.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR'); s.put(o.inputs['Value'],v)
        for k,x in zip(('From Min','From Max','To Min','To Max'),(a,b,c,d)): s.put(o.inputs[k],x)
        return o.outputs['Result']
    def noise(s,vec,scale,detail=3,rough=.5,dist=0,typ='FBM'):
        o=s.n('ShaderNodeTexNoise'); 
        try: o.noise_type=typ
        except Exception as e: print(e)
        s.put(o.inputs['Vector'],vec); o.inputs['Scale'].default_value=scale; o.inputs['Detail'].default_value=detail; o.inputs['Roughness'].default_value=rough; o.inputs['Distortion'].default_value=dist
        return o.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        o=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode); s.put(o.inputs[0],f); s.put(o.inputs[6],a); s.put(o.inputs[7],b); return o.outputs[2]
    def vec(s,x,y,z=0.):
        o=s.n('ShaderNodeCombineXYZ'); [s.put(o.inputs[i],v) for i,v in enumerate((x,y,z))]; return o.outputs[0]
def cloth(name,dry,dry2=None,thread=.00085,trans=.15,stripe=0.,stripe_col=(.1,.1,.1,1),stain=None,wetmin=.55,crinkle=1.,coat=.75):
    """soaked plain weave. UV in metres. dry = linear colour of the dry cloth"""
    M=bpy.data.materials.new(name); M['wet']='none'; M.use_nodes=True; t=M.node_tree; t.nodes.clear(); g=NT(t)
    uv=g.n('ShaderNodeUVMap',uv_map='UVMap').outputs[0]; sep=g.n('ShaderNodeSeparateXYZ'); g.put(sep.inputs[0],uv); u,v=sep.outputs[0],sep.outputs[1]
    geo=g.n('ShaderNodeNewGeometry'); ps=g.n('ShaderNodeSeparateXYZ'); g.put(ps.inputs[0],geo.outputs['Position']); z=ps.outputs[2]
    wob=g.noise(uv,55,2); wv=g.m('MULTIPLY',g.m('SUBTRACT',wob,.5),.004)
    U=g.m('MULTIPLY',g.m('ADD',u,wv),3.14159/thread); V=g.m('MULTIPLY',g.m('SUBTRACT',v,wv),3.14159/(thread*1.12))
    su=g.m('SINE',U); sv=g.m('SINE',V); au=g.m('ABSOLUTE',su); av=g.m('ABSOLUTE',sv); s=g.m('SIGN',g.m('MULTIPLY',su,sv))
    wa=g.m('MULTIPLY',g.m('POWER',au,.6),g.m('MULTIPLY_ADD',g.m('MULTIPLY',s,av),.5,.5)); we=g.m('MULTIPLY',g.m('POWER',av,.6),g.m('MULTIPLY_ADD',g.m('MULTIPLY',s,au),-.5,.5))
    weave=g.m('MAXIMUM',wa,we)
    sl1=g.noise(g.vec(g.m('MULTIPLY',u,1/thread),g.m('MULTIPLY',v,22.)),1.,1); sl2=g.noise(g.vec(g.m('MULTIPLY',u,22.),g.m('MULTIPLY',v,1/thread)),1.,1)
    slub=g.m('MULTIPLY',g.m('ADD',sl1,sl2),.5)
    # wetness: patchy, always wetter low down
    big=g.noise(uv,5.5,4,.6,.4); wet=g.rng(g.m('ADD',big,g.rng(z,.9,.3,0,.16)),.40,.66,wetmin,1.); film=g.rng(g.noise(uv,21,6,.72,.8),.44,.66)
    film=g.m('MULTIPLY',film,g.rng(wet,wetmin,1.))
    fade=g.noise(uv,3.1,5,.65); worn=g.noise(uv,26,4,.7)
    c=g.mix(g.rng(fade,.35,.68),dry,dry2 or tuple(x*.6 for x in dry[:3])+(1,)); c=g.mix(g.rng(worn,.56,.74,0,.35),c,tuple(min(1,x*1.9) for x in dry[:3])+(1,))
    if stripe: c=g.mix(g.m('MULTIPLY',g.rng(g.m('PINGPONG',g.m('ADD',u,wv),stripe),stripe*.40,stripe*.44),g.rng(slub,.35,.6,.4,1.)),c,stripe_col)
    if stain:   # dye that ran: rising from the torn end
        col,va,vb=stain; c=g.mix(g.rng(g.m('ADD',v,g.m('MULTIPLY',g.m('SUBTRACT',g.noise(uv,9,5,.65,.6),.5),.5)),va,vb),c,col)
    dkw=g.rng(weave,.05,.75,.45,1.08); c=g.mix(1.,c,g.vec(dkw,dkw,dkw),'MULTIPLY'); sb=g.rng(slub,.3,.7,.72,1.22,False); c=g.mix(1.,c,g.vec(sb,sb,sb),'MULTIPLY')
    hs=g.n('ShaderNodeHueSaturation'); g.put(hs.inputs['Color'],c); g.put(hs.inputs['Saturation'],g.rng(wet,0,1,1.,1.12)); g.put(hs.inputs['Value'],g.rng(wet,0,1,1.,.40)); cw=hs.outputs[0]
    mud=g.m('MULTIPLY',g.rng(g.m('ADD',z,g.m('MULTIPLY',g.m('SUBTRACT',g.noise(uv,14,5,.7),.5),.34)),.44,.16),.75); cw=g.mix(mud,cw,(.034,.027,.019,1))
    dist=g.n('ShaderNodeCameraData').outputs['View Distance']; near=g.rng(dist,.5,3.2,1.,.10)
    # bumps: crinkle (wet cloth), thread relief
    cr=g.noise(g.vec(g.m('MULTIPLY',u,1.),g.m('MULTIPLY',v,.45)),70,4,.62,1.4); cr2=g.noise(uv,170,2,.5,.6)
    b1=g.n('ShaderNodeBump'); g.put(b1.inputs['Height'],g.m('ADD',cr,g.m('MULTIPLY',cr2,.25))); b1.inputs['Distance'].default_value=.0032*crinkle; b1.inputs['Strength'].default_value=.55
    b2=g.n('ShaderNodeBump'); g.put(b2.inputs['Height'],g.m('ADD',weave,g.m('MULTIPLY',slub,.8))); b2.inputs['Distance'].default_value=.00022; g.put(b2.inputs['Strength'],g.m('MULTIPLY',near,g.rng(film,0,1,1.,.6))); g.put(b2.inputs['Normal'],b1.outputs[0])
    p=g.n('ShaderNodeBsdfPrincipled'); g.put(p.inputs['Base Color'],cw); g.put(p.inputs['Roughness'],g.m('ADD',g.rng(wet,0,1,.90,.50),g.m('MULTIPLY',g.m('SUBTRACT',slub,.5),.2))); p.inputs['IOR'].default_value=1.40; p.inputs['Specular IOR Level'].default_value=.42
    p.inputs['Sheen Weight'].default_value=0.; g.put(p.inputs['Coat Weight'],g.m('MULTIPLY',film,coat)); g.put(p.inputs['Coat Roughness'],g.rng(film,0,1,.42,.17)); p.inputs['Coat IOR'].default_value=1.33
    g.put(p.inputs['Normal'],b2.outputs[0]); g.put(p.inputs['Coat Normal'],b2.outputs[0])
    tl=g.n('ShaderNodeBsdfTranslucent'); g.put(tl.inputs['Color'],cw); g.put(tl.inputs['Normal'],b1.outputs[0])
    mx=g.n('ShaderNodeMixShader'); mx.inputs[0].default_value=trans; g.put(mx.inputs[1],p.outputs[0]); g.put(mx.inputs[2],tl.outputs[0])
    out=g.n('ShaderNodeOutputMaterial'); g.put(out.inputs[0],mx.outputs[0]); return M
def thread_mat(name,col):
    M=bpy.data.materials.new(name); M['wet']='none'; M.use_nodes=True; p=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value=col; p.inputs['Roughness'].default_value=.4; return M
def fighter(F):
    if F=='A':
        ind=(.012,.0125,.0155,1)
        return dict(collar=cloth('CLOTH_A_collar',(.075,.070,.062,1),trans=.03,thread=.0007),robe=cloth('CLOTH_A_robe',(.024,.023,.023,1),trans=.03,thread=.0008),trousers=cloth('CLOTH_A_trousers',(.027,.028,.033,1),(.014,.0145,.018,1),stripe=.0045,stripe_col=(.052,.053,.057,1),trans=.02,thread=.0006,wetmin=.72,crinkle=1.25,coat=1.),
            tailA=cloth('CLOTH_A_tail',ind,(.006,.0062,.008,1),crinkle=.85,trans=.03,thread=.0011,wetmin=.7,coat=.7),fray=thread_mat('CLOTH_A_fray',(.013,.0135,.016,1)))
    bone=(.105,.086,.060,1)
    s=cloth('CLOTH_B_sash',bone,(.050,.039,.027,1),crinkle=1.0,trans=.03,thread=.0010,stain=((.050,.0075,.006,1),.50,1.02),wetmin=.70,coat=1.)
    return dict(collar=cloth('CLOTH_B_collar',(.20,.165,.12,1),trans=.03,thread=.0007),robe=cloth('CLOTH_B_robe',(.040,.033,.027,1),trans=.04,thread=.0008),trousers=cloth('CLOTH_B_trousers',(.085,.034,.026,1),(.040,.018,.015,1),trans=.02,thread=.0010),sash1=s,sash2=s,fray=thread_mat('CLOTH_B_fray',(.050,.038,.027,1)))
def water():
    M=bpy.data.materials.new('CLOTH_water'); M['wet']='none'; M.use_nodes=True; p=next(n for n in M.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value=(.95,.97,1,1); p.inputs['Roughness'].default_value=.02; p.inputs['IOR'].default_value=1.333; p.inputs['Transmission Weight'].default_value=1.; return M
