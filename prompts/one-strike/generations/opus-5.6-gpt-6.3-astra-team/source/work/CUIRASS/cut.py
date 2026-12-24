import sys; sys.path[:0]=['core']; from common import *; import samurai, skirt
for k in args()[0].split(','):
    reset(); c=samurai.load(*k.split('_')); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    obs=[o for o in c.all_objects if o.type=='MESH']; H=skirt._bvh([o for o in obs if 'haidate' in o.name],dg)
    print('CUT',k,{o.name[4:]:len(H.overlap(skirt._bvh([o],dg))) for o in obs if 'kusazuri' in o.name})
    m={s.material for o in obs for s in o.material_slots if s.material and 'lacquer' in s.material.name.lower()}
    print('LAC',k,sorted((x.name,(x.library.name if x.library else '-')) for x in m))
