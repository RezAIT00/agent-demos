import sys; sys.path.insert(0,'core'); from common import *
reset()
for w in 'AB':
    c=append_collection(f'publish/SAM_{w}_CLASH.blend',f'SAM_{w}_CLASH')
    for o in c.all_objects:
        print('OBJ',w,o.name,o.type,o.parent.name if o.parent else None,o.parent_bone,o.get('bone'),len(o.data.vertices) if o.type=='MESH' else '',[m.type for m in o.modifiers],[round(x,3) for x in o.matrix_world.translation], [round(x,2) for x in o.dimensions])
