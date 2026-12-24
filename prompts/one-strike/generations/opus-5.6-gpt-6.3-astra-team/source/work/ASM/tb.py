import sys, os; sys.path[:0] = ["core", "render"]
import shot, finalset; from common import *
a = args(); sid, f = a[0], int(a[1]); bpy.ops.wm.open_mainfile(filepath=P("render/scenes", a[2] + ".blend")); s = bpy.context.scene; s.frame_set(f)
print("TB saved values", {k: getattr(s.cycles, k) for k in ("max_bounces", "transparent_max_bounces", "transmission_bounces", "samples")}, "simplify", s.render.use_simplify)
# how many surfaces does the centre ray cross before the mask?
dg = bpy.context.evaluated_depsgraph_get(); M = s.camera.matrix_world; o = M.translation.copy(); d = (M.to_3x3() @ Vector((0, 0, -1))).normalized(); hits = []
for _ in range(40):
    ok, p, n, i, ob, _m = s.ray_cast(dg, o, d)
    if not ok: break
    hits.append(ob.name[:22]); o = p + d * 1e-4
print("TB centre ray:", hits)
for n, ex in (("tb8", {}), ("tb16", {"transparent_max_bounces": 16}), ("tb8b10", {"max_bounces": 10}), ("tb32", {"transparent_max_bounces": 32})):
    finalset.apply(s, finalset.table(sid, {**ex, "percent": 40, "samples": 24})); shot.fmt(s, "png"); s.view_settings.view_transform = 'AgX'; s.render.filepath = P("tmp/final", f"{a[2]}_{n}.png"); bpy.ops.render.render(write_still=True)
print("TB done")
