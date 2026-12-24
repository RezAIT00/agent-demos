import sys; sys.path[:0]=['core','work/COURT']
from common import *; import drips, numpy as np
append_collection("publish/COURT.blend","COURT")
class S: n=100; time=staticmethod(lambda f:(f/24,1/24))
drips.key_time(S); print("DRIPS copies",[o.name for o in bpy.data.objects if "DRIPS" in o.name])
o=[x for x in bpy.data.objects if x.name.startswith("COURT_big_paper")][0]
for f in (1,20,40): bpy.context.scene.frame_set(f); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); print("DRIPS sway",f,[round(v,5) for v in e.rotation_euler])
o=bpy.data.objects["COURT_banner0_cloth"]
for f in (1,20,40): bpy.context.scene.frame_set(f); m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; print("DRIPS banner",f,[round(k.value,3) for k in o.data.shape_keys.key_blocks], [round(x,3) for x in m.vertices[len(m.vertices)-1].co])
