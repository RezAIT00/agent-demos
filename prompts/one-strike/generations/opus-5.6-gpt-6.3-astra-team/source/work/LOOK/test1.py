import sys, time; sys.path.insert(0,'core')
from common import *; import look, random
a=args(); tag=a[0]; opts=dict(x.split('=') for x in a[1:])
reset(); s=bpy.context.scene
append_collection('publish/BODY.blend','BODY')
def mat(n,col,rough,metal=0,coat=0,bump=0,bs=40):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.06
    if bump:
        nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=bs; nz.inputs['Detail'].default_value=6; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02
        co=nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(co.outputs['Position'],nz.inputs['Vector']); nt.links.new(nz.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
lac=mat('lac',(.012,.012,.014),.32,0,1,.12,18); red=mat('red',(.09,.008,.005),.35,0,1,.12,18); st=mat('st',(.55,.55,.56),.16,1)
bodies=[o for o in bpy.data.collections['BODY'].objects if o.type=='MESH']
rig=bpy.data.objects.get('RIG')
for o in list(bpy.data.collections['BODY'].objects):
    print(o.name,o.type,o.data.name if o.data else '')
src=[o for o in bodies]
for o in src: o.hide_render=True
dg=bpy.context.evaluated_depsgraph_get()
for sx,m,rz in ((-1.9,lac,math.pi/2),(1.9,red,-math.pi/2)):
    for o in src:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.materials.clear(); me.materials.append(m)
        q=bpy.data.objects.new('F',me); s.collection.objects.link(q); q.matrix_world=Matrix.Translation((sx,0,0))@Matrix.Rotation(rz,4,'Z')@o.matrix_world
        for p in me.polygons: p.use_smooth=True; p.material_index=0
    bpy.ops.mesh.primitive_cube_add(size=1,location=(sx*.55,-.12,1.35)); k=bpy.context.object; k.scale=(.75,.006,.03); k.rotation_euler=(0,math.radians(28*(1 if sx>0 else -1)),0); k.data.materials.append(st)
# water
bpy.ops.mesh.primitive_plane_add(size=80); w=bpy.context.object; w['water']=1; w.data.materials.append(mat('wat',(.006,.008,.009),.045,0,0,.10,5))
# gate silhouettes, lantern globes
dk=mat('dk',(.02,.016,.013),.5,0,0,.2)
for loc,sc in [((-3.6,17,2.5),(.5,.5,5)),((3.6,17,2.5),(.5,.5,5)),((0,17,5.4),(10,1.6,.6)),((0,17,6.6),(12.5,5,.35)),((-9,17,1.5),(9,.4,3)),((9,17,1.5),(9,.4,3))]:
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.scale=sc; o.data.materials.append(dk)
em=bpy.data.materials.new('em'); em.use_nodes=True; b=next(x for x in em.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Emission Color'].default_value=(1,.42,.12,1); b.inputs['Emission Strength'].default_value=9; b.inputs['Base Color'].default_value=(.1,.05,.02,1)
for p in look.LANTERNS:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.2,location=p); o=bpy.context.object; o.scale.z=1.35; o.data.materials.append(em); o.visible_shadow=False
# rain streaks: glass capsules (stand in)
gl=bpy.data.materials.new('gl'); gl.use_nodes=True; b=next(x for x in gl.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.33; b.inputs['Roughness'].default_value=.0
random.seed(3); V=[];F=[]
for i in range(9000):
    x,y,z=random.uniform(-7,7),random.uniform(-6.2,12),random.uniform(0,6); L=random.uniform(.03,.10); R=random.uniform(.0006,.0014); n=len(V); lean=.06
    for t,rr in ((0,.1),(.25,1),(.75,1),(1,.1)):
        for q in range(6):
            a_=q*math.pi/3; V.append((x+rr*R*math.cos(a_)+lean*L*t,y+rr*R*math.sin(a_),z+L*t))
    for j in range(3):
        for q in range(6): F.append((n+j*6+q,n+j*6+(q+1)%6,n+(j+1)*6+(q+1)%6,n+(j+1)*6+q))
me=bpy.data.meshes.new('rain'); me.from_pydata(V,[],F); me.materials.append(gl); ro=bpy.data.objects.new('rain',me); s.collection.objects.link(ro)
for p in me.polygons: p.use_smooth=True
setup_render(s,960,540,48)
bpy.data.collections['BODY'].hide_render=True
W=camera((.6,-7.2,.75),(0,0,1.15),50,2.0); C=camera((-1.0,-1.5,1.6),(-1.9,0,1.55),85,2.0)
haze=opts.get('haze'); over={'haze':float(haze)} if haze else {}
for shot,cam in (('S10',W),('S02',C)):
    if opts.get('only') and opts['only']!=shot: continue
    s.camera=cam; look.apply(s,shot,over=over); t=time.time()
    s.render.image_settings.media_type='IMAGE' if hasattr(s.render.image_settings,'media_type') else None
    s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='16'; s.render.filepath=P('work/LOOK',f'{tag}_{shot}.exr'); bpy.ops.render.render(write_still=True)
    print('TIME',shot,over,round(time.time()-t,1)); bpy.data.images['Render Result'].save_render(P('stills/LOOK',f'{tag}_{shot}.png'),scene=s) if False else None
    s.render.image_settings.file_format='PNG'; bpy.data.images['Render Result'].save_render(P('stills/LOOK',f'{tag}_{shot}.png'))
