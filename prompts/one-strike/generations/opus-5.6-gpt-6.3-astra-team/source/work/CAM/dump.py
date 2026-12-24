import sys; sys.path.insert(0,'core')
from common import *
for c in ("MASK_A","MASK_B"):
    append_collection("publish/MASK.blend", c)
    for o in bpy.data.collections[c].all_objects:
        bb=[o.matrix_world@Vector(x) for x in o.bound_box]; print("OB",o.name,[round(min(b[i] for b in bb),3) for i in range(3)],[round(max(b[i] for b in bb),3) for i in range(3)],list(o.get("pivot",[])))
reset()
for f in ("SAM_A_STANCE",):
    c=append_collection(f"publish/{f}.blend",f)
    for o in c.all_objects: print("SA",o.name,o.type,o.get("bone"),len(o.data.vertices) if o.type=='MESH' else '', o.hide_render)
