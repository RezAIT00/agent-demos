import bpy, numpy as np
from mathutils import Vector
def hair_mat(name,wet=(.105,.080,.048),dry=(.185,.150,.100)):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
    out=N('ShaderNodeOutputMaterial'); h=N('ShaderNodeBsdfHairPrincipled'); h.model='CHIANG'; h.parametrization='COLOR'
    a=N('ShaderNodeAttribute'); a.attribute_name='rnd'; b=N('ShaderNodeAttribute'); b.attribute_name='sub'; ci=N('ShaderNodeHairInfo')
    cr=N('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=0; e[0].color=(*[c*.62 for c in wet],1); e[1].position=1; e[1].color=(*dry,1)
    x=e.new(.55); x.color=(*wet,1)
    mx=N('ShaderNodeMath'); mx.operation='MULTIPLY_ADD'; mx.inputs[1].default_value=.62; L(b.outputs['Fac'],mx.inputs[0])
    m2=N('ShaderNodeMath'); m2.operation='MULTIPLY'; m2.inputs[1].default_value=.38; L(a.outputs['Fac'],m2.inputs[0]); L(m2.outputs[0],mx.inputs[2]); L(mx.outputs[0],cr.inputs[0]); L(cr.outputs[0],h.inputs['Color'])
    h.inputs['Roughness'].default_value=.17; h.inputs['Radial Roughness'].default_value=.22; h.inputs['Coat'].default_value=.25; h.inputs['Random Roughness'].default_value=.35; h.inputs['IOR'].default_value=1.5
    L(a.outputs['Fac'],h.inputs['Random']); L(h.outputs[0],out.inputs[0]); return m
def water_mat(name='HAIR_water'):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    p.inputs['Transmission Weight'].default_value=1; p.inputs['Roughness'].default_value=0; p.inputs['IOR'].default_value=1.333; p.inputs['Base Color'].default_value=(1,1,1,1); return m
def poly_gn(name='HAIR_motion'):
    """position = c0 + t(c1 + t(c2 + t c3)), t = 'Time' input 0..1"""
    g=bpy.data.node_groups.get(name)
    if g: return g
    g=bpy.data.node_groups.new(name,'GeometryNodeTree'); I=g.interface
    I.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); t=I.new_socket('Time',in_out='INPUT',socket_type='NodeSocketFloat'); t.default_value=0
    I.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N=g.nodes.new; L=g.links.new; gi=N('NodeGroupInput'); go=N('NodeGroupOutput'); sp=N('GeometryNodeSetPosition')
    def at(k): n=N('GeometryNodeInputNamedAttribute'); n.data_type='FLOAT_VECTOR'; n.inputs[0].default_value=k; return next(o for o in n.outputs if o.enabled and o.name=='Attribute')
    cur=at('c3')
    for k in ('c2','c1',None):
        n=N('ShaderNodeVectorMath'); n.operation='MULTIPLY_ADD' if k else 'SCALE'; L(cur,n.inputs[0])
        if k:
            L(gi.outputs['Time'],n.inputs[1]); L(at(k),n.inputs[2])
        else: L(gi.outputs['Time'],n.inputs['Scale'])
        cur=n.outputs[0]
    L(gi.outputs['Geometry'],sp.inputs[0]); L(cur,sp.inputs['Offset']); L(sp.outputs[0],go.inputs[0]); return g
def add_motion(o):
    m=o.modifiers.new('HAIR_motion','NODES'); m.node_group=poly_gn(); return m
def set_time(o,t,frame=None):
    m=o.modifiers.get('HAIR_motion'); g=m.node_group; k=next(i.identifier for i in g.interface.items_tree if i.name=='Time' and i.in_out=='INPUT'); q=getattr(m.properties.inputs,k); q.value=float(t)
    if frame is not None: q.keyframe_insert('value',frame=frame)
def curves(name,co,radius,mat,rnd=None,sub=None,coll=None):
    """co (D,N,M,3) polynomial coefficients or (1,N,M,3) static"""
    co=np.asarray(co,'f8').copy(); co[0]=np.round(co[0]*32768)/32768; co[1:]=np.round(co[1:]*8192)/8192   # coarse grids pack far smaller
    D,Nn,M=co.shape[:3]; c=bpy.data.hair_curves.new(name); c.add_curves([M]*Nn)
    c.attributes['position'].data.foreach_set('vector',co[0].astype('f4').ravel())
    a=c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',radius.astype('f4').ravel())
    for k,v in (('rnd',rnd),('sub',sub)):
        if v is not None: c.attributes.new(k,'FLOAT','CURVE').data.foreach_set('value',v.astype('f4'))
    for i in range(1,D): c.attributes.new(f'c{i}','FLOAT_VECTOR','POINT').data.foreach_set('vector',co[i].astype('f4').ravel())
    c.materials.append(mat); o=bpy.data.objects.new(name,c); (coll or bpy.context.scene.collection).objects.link(o)
    if D>1: add_motion(o)
    return o
def drops(name,dp,dr,dd,hang,mat,coll=None,gdir=(0,0,-1)):
    """dp (D,K,3) centres; teardrops hanging"""
    import bmesh
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=2,radius=1); v=np.array([x.co for x in b.verts]); f=np.array([[x.index for x in q.verts] for q in b.faces]); b.free()
    K=len(dr); g=np.array(gdir,'f8'); g/=np.linalg.norm(g); d=np.where(hang[:,None]>0,g[None]*1.0+0*dd,dd); d=d/(np.linalg.norm(d,axis=1)[:,None]+1e-9)
    up=-d; x=np.cross(up,[.3,.9,.1]); x/=np.linalg.norm(x,axis=1)[:,None]; y=np.cross(up,x)
    z=v[:,2]; neck=np.where(z>0,1-.72*np.abs(z)**1.5,1); VV=[]
    h=hang[:,None]; zz=np.where(z>0,z*1.0,z)[None]*np.where(h>0,1+.75*np.clip(z,0,1)[None],1.25); nr=np.where(h>0,neck[None],1.0)
    P=(x[:,None]*(v[None,:,0]*nr)[...,None]+y[:,None]*(v[None,:,1]*nr)[...,None]+up[:,None]*(zz-.9*h*1)[...,None])*dr[:,None,None]
    me=bpy.data.meshes.new(name); n=len(v); FF=(f[None]+np.arange(K)[:,None,None]*n).reshape(-1,3)
    me.vertices.add(K*n); me.vertices.foreach_set('co',(dp[0][:,None]+P).astype('f4').ravel()); me.loops.add(FF.size); me.loops.foreach_set('vertex_index',FF.ravel().astype('i4'))
    me.polygons.add(len(FF)); me.polygons.foreach_set('loop_start',np.arange(0,FF.size,3,dtype='i4')); me.polygons.foreach_set('use_smooth',np.ones(len(FF),bool)); me.update()
    for i in range(1,len(dp)): me.attributes.new(f'c{i}','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.repeat(dp[i],n,0).astype('f4').ravel())
    me.materials.append(mat); o=bpy.data.objects.new(name,me); (coll or bpy.context.scene.collection).objects.link(o)
    if len(dp)>1: add_motion(o)
    return o
def mane(pose,coll=None):
    import os; d=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),f'mane_{pose}.npz')); g=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),f'guides_{pose}.npz')); F=g['F']
    o=curves(f'HAIR_B_{pose}_mane',d['co'],d['radius'],hair_mat('HAIR_yak_wet'),d['rnd'],d['sub'],coll)
    w=drops(f'HAIR_B_{pose}_drops',d['dp'],d['dr'],d['dd'],d['hang'],water_mat(),coll,gdir=np.linalg.inv(F[:3,:3])@[0,0,-1.])
    for q in (o,w): q['bone']='head'
    return o,w,F

def world_drop_mat(axis,name='HAIR_worlddrop',strength=1.0,mix=.8,zoom=1.1,centre=(.43,.38)):
    """Ball lens. Two-sided refraction is worked out in the shader and looks up inside.exr (samurai A before the glowing gate),
    so the picture stands on its head inside the drop. Outside camera rays and at mix<1 it is real glass. axis = camera->drop (unit)."""
    import os; from mathutils import Vector
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
    def put(sock,v): L(v,sock) if isinstance(v,bpy.types.NodeSocket) else setattr(sock,'default_value',v)
    def vm(op,a,b=None,sc=None):
        n=N('ShaderNodeVectorMath'); n.operation=op; put(n.inputs[0],a)
        if b is not None: put(n.inputs[1],b)
        if sc is not None: put(n.inputs['Scale'],sc)
        return n.outputs['Value'] if op=='DOT_PRODUCT' else n.outputs[0]
    def fm(op,a,b=0.,c=None):
        n=N('ShaderNodeMath'); n.operation=op; put(n.inputs[0],a); put(n.inputs[1],b)
        if c is not None: put(n.inputs[2],c)
        return n.outputs[0]
    g=N('ShaderNodeNewGeometry'); I=vm('SCALE',g.outputs['Incoming'],sc=-1.0); Nn=g.outputs['Normal']; ax=I; rt=vm('NORMALIZE',vm('CROSS_PRODUCT',ax,(0,0,1))); up=vm('CROSS_PRODUCT',rt,ax)      # the viewing ray itself is the axis, so the picture follows the moving camera
    T=vm('REFRACT',I,Nn,1/1.333); Q=vm('NORMALIZE',vm('ADD',Nn,vm('SCALE',T,sc=fm('MULTIPLY',vm('DOT_PRODUCT',Nn,T),-2.))))
    O=vm('REFRACT',T,vm('SCALE',Q,sc=-1.0),1.333); den=fm('ADD',vm('DOT_PRODUCT',O,ax),1.0); den=fm('MAXIMUM',den,.05)
    u=fm('MULTIPLY_ADD',fm('DIVIDE',vm('DOT_PRODUCT',O,rt),den),zoom,centre[0]); v=fm('MULTIPLY_ADD',fm('DIVIDE',vm('DOT_PRODUCT',O,up),den),zoom,centre[1])
    cb=N('ShaderNodeCombineXYZ'); L(u,cb.inputs[0]); L(v,cb.inputs[1]); e=N('ShaderNodeTexImage'); e.extension='EXTEND'
    e.image=bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'inside.exr'),check_existing=True); L(cb.outputs[0],e.inputs[0])
    em=N('ShaderNodeEmission'); em.inputs[1].default_value=strength; L(e.outputs[0],em.inputs[0])
    gl=N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=0; gl.inputs[0].default_value=(1,1,1,1); fr=N('ShaderNodeFresnel'); fr.inputs[0].default_value=1.333
    pic=N('ShaderNodeMixShader'); L(fr.outputs[0],pic.inputs[0]); L(em.outputs[0],pic.inputs[1]); L(gl.outputs[0],pic.inputs[2])
    real=N('ShaderNodeBsdfGlass'); real.inputs['IOR'].default_value=1.333; real.inputs['Roughness'].default_value=0; lp=N('ShaderNodeLightPath'); val=N('ShaderNodeValue'); val.name=val.label='world_mix'; val.outputs[0].default_value=mix
    k=fm('MULTIPLY',fm('MULTIPLY',lp.outputs['Is Camera Ray'],val.outputs[0]),fm('SUBTRACT',1.0,g.outputs['Backfacing']))
    fin=N('ShaderNodeMixShader'); L(k,fin.inputs[0]); L(real.outputs[0],fin.inputs[1]); L(pic.outputs[0],fin.inputs[2]); out=N('ShaderNodeOutputMaterial'); L(fin.outputs[0],out.inputs[0]); return m
def recolor(wet,dry,rough=.17):
    """override fibre colour of every HAIR material already in the scene (SAM files carry an older copy)"""
    for m in bpy.data.materials:
        if m.name.startswith('HAIR_yak') and m.node_tree:
            r=next(n for n in m.node_tree.nodes if n.type=='VALTORGB').color_ramp.elements; r[0].color=(*[c*.62 for c in wet],1); r[1].color=(*wet,1); r[2].color=(*dry,1)
