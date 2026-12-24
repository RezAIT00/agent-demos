import sys; sys.path.insert(0,'core')
from common import *
import bpy
with bpy.data.libraries.load(P('publish','SAM_B_AFTER.blend'),link=False) as (a,b): b.collections=[c for c in a.collections if c.startswith('SAM')]
c=b.collections[0]; bpy.context.scene.collection.children.link(c); bpy.context.view_layer.update()
for o in c.all_objects:
    m=[x.name for x in o.data.materials if x] if o.type=='MESH' else []
    print('OBJ',o.name,o.type,o.get('bone'),o.parent and o.parent.name,o.parent_type,o.parent_bone,len(o.data.polygons) if o.type=='MESH' else '',m[:3],[x.type for x in o.modifiers])
