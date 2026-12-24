import sys; sys.path.insert(0,'core'); from common import *; import collections
reset(); c=append_collection('publish/SAM_B_AFTER.blend','SAM_B_AFTER')
for o in list(c.all_objects):
    if o.name.startswith('CLOTH_'): o.hide_viewport=True
    if o.hide_render: o.hide_viewport=True
    for m in o.modifiers: m.show_viewport=m.type!='SUBSURF' and m.show_viewport
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); n=collections.Counter(); me=next(o for o in c.all_objects if 'trousers' in o.name); 
import numpy as np
cen=sum((me.matrix_world@v.co for v in me.data.vertices),Vector())/len(me.data.vertices); cen.z=1.1; A=math.radians(150); e=cen+Vector((math.sin(A)*1.5,-math.cos(A)*1.5,.225)); f=(cen-e).normalized(); r=f.cross(Vector((0,0,1))).normalized(); u=r.cross(f)
w=36/50
for px in range(300,385,4):
    for py in range(50,170,4):
        d=(f+r*((px-250)/500*w)+u*((187-py)/500*w)).normalized(); h=bpy.context.scene.ray_cast(dg,e,d); n[(h[4].name if h[0] else None)]+=1
print('RAY',n.most_common(12))
