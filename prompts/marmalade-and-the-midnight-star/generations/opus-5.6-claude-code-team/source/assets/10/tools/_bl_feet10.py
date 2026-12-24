"""10. Laboratory for steps: solve single actors or couples of a shot again, without the rest, and measure their feet the way validate.py does.
    python tools/bl.py --blend build/shots/SH120_only-camera-hero-ensemble.blend --label feet10 assets/10/tools/_bl_feet10.py -- <file.py>       file.py defines tests(en, C) -> [(name, function that returns actors)]"""
import runpy
import sys

import bpy
import numpy as np
from mathutils import Vector

from core import rig_core, shots, world
from lib import ensemble as en

sc = bpy.context.scene
S = shots.shot(sc["film_shot"])
objs = {o.get("film_root") or o.name: o for o in bpy.data.objects if o.get("film_root") and o.name.split("_RIG")[0].split(".")[0] in (o["film_root"], o.name)}
for o in bpy.data.objects:
    if o.type == "ARMATURE":
        objs.setdefault(o.name.replace("_RIG", ""), o)
C = en.Cast(S, sc, objs)
keep = [o for o in sc.objects if o.type != "ARMATURE"]
for o in keep:
    o.hide_viewport = True


def measure(rigs):
    X = {r: [] for r in rigs}
    pts = {}
    for r in rigs:
        inf = rig_core.info(r)
        pts[r] = [(b, r.data.bones[b].matrix_local.inverted() @ Vector(p[k]), k) for b, p in inf["sole"].items() for k in ("heel", "ball")]
    for f in range(S.first, S.last + 1):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        for r in rigs:
            ev = r.evaluated_get(dg)
            X[r].append([tuple(ev.matrix_world @ ev.pose.bones[b].matrix @ p) for b, p, _ in pts[r]])
    for r in rigs:
        x = np.array(X[r])
        up = x[..., 2] - world.ground_z(x[..., 0], x[..., 1])
        slides, below = [], int((up < -0.012).sum())
        for j in range(x.shape[1]):
            d = np.abs(up[:, j]) < 0.006
            k = 0
            while k < len(d):
                if not d[k]:
                    k += 1
                    continue
                e = k
                while e + 1 < len(d) and d[e + 1]:
                    e += 1
                if e - k >= 2:
                    seg = x[k:e + 1, j, :2]
                    m = np.linalg.norm(seg - np.median(seg, 0), axis=1).max()
                    if m > 0.01:
                        slides.append((round(100 * m, 1), S.first + k, S.first + e, pts[r][j][0][-1] + pts[r][j][2]))
                k = e + 1
        low = up.min(1)
        slides.sort(reverse=True)
        print(f"      {r.name:22s} slides {len(slides):3d} {slides[:4]}   below {below:3d} (deepest {100 * up.min():.1f} cm)   lower foot on the ground {100 * (low < 0.006).mean():.0f} %, highest {100 * low.max():.0f} cm")


for name, fn in runpy.run_path(sys.argv[1])["tests"](en, C):
    acts = fn()
    for a in acts:
        C.bake(a)
    print(f"[feet10] {name}: " + ", ".join(f"{a.aid} pulled {100 * getattr(a, 'pulled', 0):.1f} cm at f{getattr(a, 'pulled_at', 0)}, cycle {getattr(a, 'beat_steps', '-')}" for a in acts))
    measure([a.rig for a in acts])
