import sys; sys.path[:0]=['core']
from common import *; import numpy as np
for n in ("SAM_A_CLASH","SAM_B_AFTER"):
    c=append_collection(f"publish/{n}.blend",n); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); r=[]
    for o in c.all_objects:
        if o.type!='MESH' or o.hide_render: continue
        e=o.evaluated_get(dg); m=e.data; v=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get("co",v); M=np.array(o.matrix_world); z=(v.reshape(-1,3)@M[:3,:3].T+M[:3,3])[:,2]
        if len(z): r.append((round(float(z.min()),4),o.name))
    print("SOLE",n,sorted(r)[:6])
