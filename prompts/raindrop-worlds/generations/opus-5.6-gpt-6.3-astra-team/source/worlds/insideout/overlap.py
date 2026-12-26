"""plain python (no Blender): runs the stall placement lines of build_dev.py and lists stalls that stand inside each other, with their size in the picture"""
import sys, types, re
for n in ("bpy", "mathutils"): sys.modules[n] = types.ModuleType(n)
for k in ("Vector", "Matrix", "Quaternion", "noise", "Euler"): setattr(sys.modules["mathutils"], k, object)
sys.path[:0] = [r"{{FOLDER}}\worlds\insideout", r"{{FOLDER}}\shared"]
import numpy as np, math, random, io_cam as C, io_town as T
from io_geo import *
L = open("build_dev.py", encoding="utf8").read().split("\n"); a = next(i for i, l in enumerate(L) if l.startswith("sta = {b: []")); e = next(i for i, l in enumerate(L) if l.startswith("STQ ="))
F0 = np.arange(91, 421); CP, CM, CL = C.cam(F0); BE = {b: None for b, _, _ in T.bands()}; R_ = R
def cam_dist(p, a=0, b=330): return float(np.min(np.linalg.norm(CP[a:b]-p, axis=1)))
def nop(*q, **k): return None
MB.mesh = nop; ns = dict(globals()); ns.update(ride=nop, obj=nop, curve=nop, points=nop, GM=[], mat={"water": None}, col=None, posts={b: [] for b in BE})
if "frame_at" not in ns:
    i0 = next(i for i, l in enumerate(L) if l.startswith("def frame_at")); i1 = i0+1
    while L[i1].startswith((" ", "\t")): i1 += 1
    exec("\n".join(L[i0:i1]), ns)
exec("\n".join(L[a:e]), ns); sta = ns["sta"]; STQ = (0, 5, 2, 4, 6, 3, 1); GO = ("fruit", "bread", "flowers", "pottery", "bottles", "spices", "cloth")
print("stalls", {b: len(v) for b, v in sta.items()})
for b, v in sta.items():
    for i in range(len(v)):
        for j in range(i+1, len(v)):
            (p, m, s, _), (q, n, t, _) = v[i], v[j]; d = q-p; x = abs(float(d @ m[:, 0])); y = abs(float(d @ m[:, 1])); ox = 1.75*(s+t)-x; oy = 1.18*(s+t)-y
            if ox > .12 and oy > .12:
                best = (0, 0); fr = []
                for k, f in enumerate(F0):
                    c = (np.stack([p, q])+m[:, 2]*2.2-CP[k]) @ CM[k]; z = -c[:, 2]; fx = CL[k]/36*1350
                    if (z > 1).all() and (abs(c[:, 0]/z*fx) < 640).all() and (abs(c[:, 1]/z*fx) < 780).all():
                        w = 3.5*s*fx/z.min(); fr.append(f) if w > 150 else 0; best = max(best, (round(float(w)), int(f)))
                print("OVERLAP %s #%d %s / #%d %s: %.2f m along, %.2f m deep; biggest %d px at f%d; over 150 px: %s" % (b, i, GO[STQ[i % 7]], j, GO[STQ[j % 7]], ox, oy, best[0], best[1], "%d-%d" % (fr[0], fr[-1]) if fr else "never"))
