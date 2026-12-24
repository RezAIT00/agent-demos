import sys; sys.path.insert(0,'core')
from common import *
import numpy as np
from mathutils import kdtree
V={}
for w in "AB":
    c=append_collection(f"publish/SAM_{w}_CLASH.blend",f"SAM_{w}_CLASH"); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    for o in c.all_objects:
        if 'BLADE' in o.name:
            e=o.evaluated_get(dg); me=e.to_mesh(); v=np.array([e.matrix_world@x.co for x in me.vertices]); V[w]=v; print(w,o.name,v.min(0),v.max(0), o.parent and o.parent.name)
            for z in (1.2,1.3,1.42,1.5,1.6): q=v[abs(v[:,2]-z)<.004]; print("  z",z,q.min(0).round(3),q.max(0).round(3)) if len(q) else 0
k=kdtree.KDTree(len(V["A"]))
for i,x in enumerate(V["A"]): k.insert(x,i)
k.balance(); b=min(((k.find(x)[2],tuple(x)) for x in V["B"][::7])); print("CLOSEST",b)
print("CLASH", json.load(open("core/clash.json")))
