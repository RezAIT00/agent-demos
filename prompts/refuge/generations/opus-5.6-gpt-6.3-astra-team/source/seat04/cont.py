"""continuity check: biggest per-frame change of any instance's scale / position, by growth object"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat04/out/growth.blend"); s = bpy.context.scene
prev = {}; worst = {}
rng = [f for f in list(range(36, 110)) + list(range(196, 330)) + list(range(330, 720, 60))]
for f in rng:
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); cur = {}
    for i in dg.object_instances:
        if i.is_instance and i.parent: cur[(i.parent.name, i.persistent_id[0], i.object.name)] = (i.matrix_world.to_scale().x, i.matrix_world.translation.copy())
    if f - 1 in rng:
        for k, (sc, p) in cur.items():
            q = prev.get(k); ds = abs(sc - (q[0] if q else 0)); dp = (p - q[1]).length if q else 0; w = worst.setdefault(k[0], [0, 0, 0, 0, 0])
            if ds > w[0]: w[0] = ds; w[1] = f
            if dp > w[2]: w[2] = dp; w[3] = f
            w[4] = max(w[4], sc)
        for k in prev:
            if k not in cur and prev[k][0] > 0.02: print("VANISH", f, k, prev[k][0])
    prev = cur
for k, w in sorted(worst.items()): print("%-26s max dscale %.3f @f%d  max dpos %.4f m @f%d  max scale %.2f" % (k, *w))
print("instances", len(prev))
