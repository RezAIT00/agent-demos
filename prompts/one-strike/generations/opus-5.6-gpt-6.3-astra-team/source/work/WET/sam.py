import sys; sys.path.insert(0,'core')
from common import *
reset(); c=append_collection('publish/SAM_A_CLASH.blend','SAM_A_CLASH')
for o in list(c.all_objects)[:60]:
    print('OBJ',o.name,o.type,o.parent and o.parent.name,o.parent_type,o.parent_bone,[m.type for m in o.modifiers],len(o.data.vertices) if o.type=='MESH' else '',o.animation_data is not None,[m.name for m in o.data.materials] if o.type=='MESH' else '')
