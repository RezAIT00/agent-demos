import sys; sys.path[:0]=['core']
from common import *
import numpy as np
reset()
with bpy.data.libraries.load(P('publish/COURT.blend')) as (a,b): print('COLLS',a.collections)
c=append_collection('publish/COURT.blend','COURT_NEAR' if 'COURT_NEAR' in a.collections else 'COURT_WATER_NEAR')
for o in c.all_objects:
    print('OBJ',o.name,o.type,o.location[:],o.dimensions[:],len(o.data.vertices),[(m.name,m.type,m.node_group.name if m.type=='NODES' else '') for m in o.modifiers],o.hide_render,[m.name for m in o.data.materials],dict(o.items()))
    for m in o.data.materials: print('MAT',m.name,[(n.type,n.name) for n in m.node_tree.nodes][:40])
