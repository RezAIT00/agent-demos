import sys; sys.path[:0]=['core','work/COURT']
from common import *; import near
s=reset(); append_collection("publish/COURT.blend","COURT")
for sid in ("S10","S05"):
    class S: id=sid; scene=s
    fl=near.prepare(S); print("NEAR", sid, [(o.name,len(o.data.polygons)) for o in fl], "verts", len(bpy.data.objects["COURT_WATER"].data.vertices), "groups",[g.name for g in bpy.data.node_groups])
