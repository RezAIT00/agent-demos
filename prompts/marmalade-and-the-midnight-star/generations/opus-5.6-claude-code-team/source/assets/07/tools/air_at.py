"""Which flakes, grains and puffs of steam lie over a pixel (1920x804) of a frame: what_is_at.py sees only meshes. args: frame x,y [x,y ...]. Prints object, size, depth, when it was born and where."""
import sys
import bpy
import numpy as np
f = int(sys.argv[1])
old = bpy.context.scene
sc = bpy.data.scenes.new("air")                                     # only lens and air: a frame takes no time
sc.camera = c = old.camera
while c:
    sc.collection.objects.link(c)
    c = c.parent
obs = [o for o in old.objects if o.name.startswith("FX_") and o.type == "MESH" and any(m.type == "NODES" for m in o.modifiers)]
for o in obs:
    sc.collection.objects.link(o)
bpy.context.window.scene = sc
sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get()
cam = sc.camera.evaluated_get(dg)
m, k = np.array(cam.matrix_world.inverted()), cam.data.lens / 36.0
for o in obs:
    g = o.evaluated_get(dg).evaluated_geometry()
    pc = g.pointcloud
    if pc is None or not len(pc.points):
        continue
    n = len(pc.points)
    p, r = np.empty(n * 3, "f"), np.empty(n, "f")
    pc.attributes["position"].data.foreach_get("vector", p)
    if "radius" not in pc.attributes:
        continue
    pc.attributes["radius"].data.foreach_get("value", r)
    w = np.array(o.evaluated_get(dg).matrix_world)
    q = p.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]
    a = q @ m[:3, :3].T + m[:3, 3]
    z = -a[:, 2]
    ok = (z > 0.05) & (r > 1e-5)
    u, v = 960 + a[:, 0] / np.maximum(z, 0.05) * k * 1920, 402 - a[:, 1] / np.maximum(z, 0.05) * k * 1920
    R = r / np.maximum(z, 0.05) * k * 1920
    extra = {e: (lambda d: (d.foreach_get("value", (b := np.empty(n, "f"))), b)[1])(pc.attributes[e].data) for e in ("fade", "born") if e in pc.attributes and pc.attributes[e].data_type == "FLOAT"}
    for s in sys.argv[2:]:
        x, y = (float(t) for t in s.split(","))
        hit = np.where(ok & (np.hypot(u - x, v - y) < R) & (R > 3))[0]
        for i in hit[np.argsort(-R[hit])][:6]:
            print(f"[film] f{f} at {s}: {o.name}, {R[i]:.0f} px, {z[i]:.1f} m away, at {q[i].round(2).tolist()}, " + ", ".join(f"{e} {b[i]:.2f}" for e, b in extra.items()))
print("[film] done")
