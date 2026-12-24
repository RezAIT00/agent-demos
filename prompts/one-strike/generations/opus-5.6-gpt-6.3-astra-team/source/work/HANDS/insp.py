import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
f=P('assets/human/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend')
with bpy.data.libraries.load(f) as (a,b):
    print('OBJ',a.objects); print('COL',a.collections)
    b.objects=[o for o in a.objects if 'hand' in o.lower()]
for o in b.objects:
    print(o.name,o.type,o.scale,o.dimensions,o.matrix_world, [m.type for m in o.modifiers])
    if o.type=='MESH':
        bpy.context.scene.collection.objects.link(o)
        n=len(o.data.vertices);v=np.zeros(n*3,'f');o.data.vertices.foreach_get('co',v);v=v.reshape(-1,3)
        print(n,len(o.data.polygons),v.min(0),v.max(0),[a.name for a in o.data.attributes],[g.name for g in o.vertex_groups],[m.name for m in o.data.materials])
bpy.ops.wm.save_as_mainfile(filepath=P('work/HANDS/raw.blend'))
