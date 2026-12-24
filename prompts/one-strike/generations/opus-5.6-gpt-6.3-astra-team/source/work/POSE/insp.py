import bpy,sys
sys.path.insert(0,'core')
from common import *
for f in args():
    reset()
    with bpy.data.libraries.load(P(f)) as (a,b):
        print(f, a.collections); b.collections=a.collections
    for c in b.collections:
        for o in c.all_objects:
            print(c.name,'|',o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '',dict((k,(tuple(v) if hasattr(v,'__len__') and not isinstance(v,str) else v)) for k,v in o.items() if k[0]!='_' and k!='cycles'),[m.type for m in o.modifiers],[g.name for g in o.vertex_groups][:40],o.parent and o.parent.name,[round(x,2) for x in o.location],[round(x,2) for x in o.dimensions])
