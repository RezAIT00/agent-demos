"""lens clearance: blender -b x.blend --python clear.py -- a b step. Prints the nearest solid thing per frame (water drops not counted)"""
import bpy, sys, numpy as np, math
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
from mathutils import Vector
a, b, st = [int(v) for v in sys.argv[sys.argv.index("--")+1:][:3]]; s = bpy.context.scene; r = np.random.default_rng(1); V = r.normal(size=(260, 3)); V /= np.linalg.norm(V, axis=1)[:, None]; bad = []
for o in s.objects:
    if o.name.startswith(("FR_hang", "FR_fall", "FR_streak", "FR_rush", "FR_near", "FR_wd", "FR_spl", "FR_ball", "FR_arc", "FR_halo", "FR_crown", "RW_", "FR_bite", "FR_drop", "FR_shockring", "FR_big", "FR_bolt")): o.hide_viewport = True
for f in range(a, b+1, st):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); C = s.camera.matrix_world.translation.copy(); best = (9e9, "")
    for v in V:
        hit, p, n, i, o, m = s.ray_cast(dg, C, Vector(v), distance=6.)
        if hit and (p-C).length < best[0] and not o.hide_render: best = ((p-C).length, o.name)
    if best[0] < 1.6: bad.append((f, round(best[0], 2), best[1]))
print("CLEAR", a, b, "nearest under 1.6 m:", bad)
