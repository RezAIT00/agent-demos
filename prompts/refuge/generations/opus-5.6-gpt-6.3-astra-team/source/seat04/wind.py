import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat04/out/growth.blend"); s = bpy.context.scene; P = {}; Q = {}
for f in range(370, 395):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name in ("BIRCH_hero", "BIRCH_2", "BIRCH_bg_00", "BIRCH_bg_07", "BIRCH_bg_20"):
            m = i.matrix_world; P.setdefault((i.parent.name, i.persistent_id[0]), []).append((m.translation.copy(), m @ Vector((0.25, 0, -0.1))))
import collections
out = collections.defaultdict(list)
for (n, k), v in P.items():
    if len(v) < 25: continue
    o = [a for a, _ in v]; t = [b for _, b in v]
    out[n].append((max((a - b).length for a, b in zip(o, o[1:])), max((a - b).length for a, b in zip(t, t[1:])), (max(x.x for x in t) - min(x.x for x in t))))
for n, r in out.items():
    r = np.array(r); print("WIND", n, len(r), "origin step mm med/max %.1f %.1f | twig tip step mm med/max %.1f %.1f | tip travel in 1 s mm med %.0f max %.0f" % (np.median(r[:, 0]) * 1e3, r[:, 0].max() * 1e3, np.median(r[:, 1]) * 1e3, r[:, 1].max() * 1e3, np.median(r[:, 2]) * 1e3, r[:, 2].max() * 1e3))
