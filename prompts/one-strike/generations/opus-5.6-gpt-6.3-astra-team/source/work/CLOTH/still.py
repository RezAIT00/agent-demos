"""blender: still.py -- out A_CLASH az zoom h lens  : cloth + SAM mannequin under the stand-in film light"""
import sys; sys.path.insert(0,'core'); sys.path.insert(0,'work/CLOTH'); from common import *; import build as B; import numpy as np
a=args(); out=a[0]; nm=a[1]; views=a[2:]; reset(); c,ob=B.build(*nm.split('_')[:2])
me_=ob[1].data; co=np.zeros(len(me_.vertices)*3,np.float32); me_.vertices.foreach_get('co',co); cen=Vector(co.reshape(-1,3).mean(0).tolist()); cen.z=.85
try:
    if os.environ.get('NOSAM'): raise KeyError('off')
    s=append_collection(f'publish/SAM_{nm}.blend',f'SAM_{nm}')
    for o in list(s.all_objects):
        if 'CLOTH' in o.name and o.get('part')=='CLOTH' or o.name.startswith('CLOTH_'): bpy.data.objects.remove(o)
    print('SAM objs',[o.name for o in s.all_objects][:60])
except Exception as e: print('no sam',e)
bpy.ops.mesh.primitive_plane_add(size=30); pl=bpy.context.object; m=bpy.data.materials.new('w'); m.use_nodes=True; p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value=(.01,.011,.013,1); p.inputs['Roughness'].default_value=.12; pl.data.materials.append(m)
night_studio(tuple(cen),1.3); area('KEYB',(cen.x+1,cen.y+6,4.5),tuple(cen),2.5,2500,(.62,.78,1)) if os.environ.get('HARD') else None; setup_render(w=1120,h=840,spp=40)
if os.environ.get('EV'):
    sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=24; sc.eevee.use_raytracing=True; sc.render.resolution_x,sc.render.resolution_y=1100,825
if os.environ.get('EV')=='wb':
    sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.cavity_type='BOTH'; sc.world.color=(.25,.25,.25)
    CC={'trousers':(.2,.35,.9,1),'robe':(.1,.8,.3,1),'collar':(.95,.9,.3,1),'tailA':(.9,.45,.1,1),'sash1':(.9,.45,.1,1),'sash2':(.8,.3,.6,1)}
    for o in bpy.data.objects: o.color=(.45,.45,.45,1)
    for o in ob: o.color=CC.get(o.name.split('_')[-1],(.9,.6,.3,1))
    for o in bpy.data.objects:
        if 'HAIR' in o.name: o.hide_render=True
for i,v in enumerate(views):   # az,dist,targetz,lens[,dx]
    f=[float(x) for x in v.split(',')]; A=math.radians(f[0]); t=Vector((cen.x+(f[4] if len(f)>4 else 0),cen.y,f[2])); camera(t+Vector((math.sin(A)*f[1],-math.cos(A)*f[1],.15*f[1])),t,f[3]); DRY=os.environ.get('DRY'); (print('dry') if DRY else render(out.replace('.png',f'_{i}.png')))
