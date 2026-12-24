import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
A=args(); reset(); ims=[]
for i,w in enumerate(A[0].split(',')):
    g=np.load(f'work/MASK/geo_{w}.npz')
    for nm,vk,fk,col in (('m','v','f',(.32,.3,.29,1)),('t','tv','tf',(.5,.45,.3,1))):
        me=bpy.data.meshes.new(w+nm); v=g[vk]*.001; f=g[fk]
        if not len(v): continue
        me.from_pydata([],[],[]); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,3)); me.polygons.foreach_set('use_smooth',np.ones(len(f),bool)); me.update(); me.validate()
        m=bpy.data.materials.new(w+nm); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=col; b.inputs['Roughness'].default_value=.42; me.materials.append(m)
        o=bpy.data.objects.new(w+nm,me); bpy.context.scene.collection.objects.link(o); o.location=(i*.5,0,0)
s=setup_render(w=960,h=540,spp=32)
wd=bpy.data.worlds.new('W'); s.world=wd; wd.use_nodes=True; bg=next(n for n in wd.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.4,.4,.4,1); bg.inputs[1].default_value=.35
for i,w in enumerate(A[0].split(',')):
    c=Vector((i*.5,-.13,-.005)); area('K',c+Vector((-.35,-.5,.6)),c,.25,9); area('R',c+Vector((.6,.05,.2)),c,.25,6)
    s.render.resolution_x=640; s.render.resolution_y=720
    for k,d in enumerate([(0,-1,0),(-.72,-.75,.05)]):
        camera(c+Vector(d)*.75,c,lens=105 if 1 else 85); s.camera.data.sensor_width=36; s.camera.data.lens=95; render(f'stills/MASK/f_{w}{k}.png'); ims.append(P(f'stills/MASK/f_{w}{k}.png'))
