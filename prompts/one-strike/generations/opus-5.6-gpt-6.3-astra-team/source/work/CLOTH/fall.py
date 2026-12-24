"""blender: fall.py -- F   the published AFTER cloth on S10's real clock (24 fps from the shot start), frames 8,20,30,61"""
import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
F=args()[0]; reset(); c=append_collection(f'publish/CLOTH_{F}_AFTER.blend',f'CLOTH_{F}_AFTER'); s=append_collection(f'publish/SAM_{F}_AFTER.blend',f'SAM_{F}_AFTER')
for o in list(s.all_objects):
    if o.get('part')=='CLOTH': bpy.data.objects.remove(o)
for o in bpy.data.objects: o.color=(.45,.45,.45,1); o.hide_render=o.hide_render or 'HAIR' in o.name
for o in c.objects: o.color=(.9,.5,.1,1)
me=next(o for o in c.objects if 'trousers' in o.name).data; n=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',n); cx=n.reshape(-1,3).mean(0); back=-1 if F=='A' else 1
t=Vector((float(cx[0])+back*.4,float(cx[1]),.75)); camera(t+Vector((0,3.4 if F=='A' else -3.4,.2)),t,40); setup_render(w=480,h=480)
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sh.color_type='OBJECT'; sh.show_cavity=True
for f in (8,20,30,61):
    for o in c.objects:
        k=getattr(o.data,'shape_keys',None)
        if k: k.eval_time=float(np.interp(f/24*1000,list(c['keys_ms']),[b.frame for b in k.key_blocks]))
    render(f'stills/CLOTH/fall_{F}_{f:02d}.png')
