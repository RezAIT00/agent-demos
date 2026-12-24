import sys; sys.path[:0]=['core','work/COURT']
from common import *
import drips
s=reset(); append_collection("publish/COURT.blend","COURT")
class S:
    id="S10"; scene=s; n=20
    @staticmethod
    def time(f): return (f/240.,)
drips.key_time(S)
for f in (1,11,20):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for n in ("COURT_water",): m=bpy.data.materials[n].evaluated_get(dg); print("SEC",f,n,round(m.node_tree.nodes["SEC"].outputs[0].default_value,4),"want",round(40+f/240.,4))
print("NEARMAT",[m.name for m in bpy.data.materials if "water" in m.name],"DRV",[len(m.node_tree.animation_data.drivers) for m in bpy.data.materials if m.name.startswith("COURT_water")])
