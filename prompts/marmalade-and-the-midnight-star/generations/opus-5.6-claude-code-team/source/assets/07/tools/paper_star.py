"""How near paper comes to a world point in the picture, from the built graph itself (not from the planning code). args: first last step share [x y z]. Prints the nearest piece of each layer and every piece inside `share` of the width."""
import sys
import bpy
import numpy as np
from core import world as W
a, b, st, share = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])
P = np.array([float(q) for q in sys.argv[5:8]] if len(sys.argv) > 7 else W.STAR, float)
old = bpy.context.scene
obs = [o for o in old.objects if o.name.startswith("FX_confetti")]
sc = bpy.data.scenes.new("paper")                                   # only lens and paper: a frame takes no time
sc.camera = old.camera
c = old.camera
while c:
    sc.collection.objects.link(c)
    c = c.parent
for o in obs:
    sc.collection.objects.link(o)
    o.hide_viewport = o.hide_render = False
bpy.context.window.scene = sc
worst, inside, count = {}, 0, {}
for f in range(a, b + 1, st):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    cam = sc.camera.evaluated_get(dg)
    m, k = np.array(cam.matrix_world.inverted()), cam.data.lens / 36.0
    s = m[:3, :3] @ P + m[:3, 3]
    su, sv = -s[0] / s[2] * k, -s[1] / s[2] * k
    for i in dg.object_instances:
        if not (i.is_instance and i.parent and i.parent.original in obs):
            continue
        w = np.array(i.matrix_world)
        r = np.linalg.norm(w[:3, 0]) * 1.0
        q = m[:3, :3] @ w[:3, 3] + m[:3, 3]
        if q[2] > -0.05 or r < 1e-4:
            continue
        n = i.parent.name
        u, v = -q[0] / q[2] * k, -q[1] / q[2] * k
        if abs(u) < 0.5 and abs(v) < 0.5 * 804 / 1920:
            count.setdefault((n, f), 0)
            count[n, f] += 1
        d = np.hypot(u - su, v - sv) - r * k / -q[2]
        if d < worst.get(n, (9,))[0]:
            worst[n] = (round(float(d), 4), f, (round(960 + u * 1920), round(402 - v * 1920)))
        if d < share:
            inside += 1
            if inside <= 40:
                print(f"[film] f{f} {n}: {d:.3f} of the width from the point, at pixel {round(960 + u * 1920)},{round(402 - v * 1920)}, {2 * r * k / -q[2] * 1920:.0f} px wide, {i.object.name}")
    if f in (a, b) or (f - a) % (10 * st) == 0:
        print(f"[film] f{f}: star at pixel {round(960 + su * 1920)},{round(402 - sv * 1920)}")
print(f"[film] nearest of each layer: {worst}")
print(f"[film] {inside} times a piece inside {share} of the width, f{a} to f{b} step {st}")
for n in sorted({q[0] for q in count}):
    print(f"[film] {n}: pieces in the picture on average {np.mean([v for (m_, f), v in count.items() if m_ == n]):.0f}")
