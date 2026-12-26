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
i0 = next(i for i, l in enumerate(L) if l.strip() == "kp_ = []"); body = "\n".join(l[8:] for l in L[i0:i0+3])
for b, v in sta.items():
    if v: ns.update(b=b, sta=sta); exec(body, ns); print(b, len(ns["kp_"]), "of", len(v), "left out:", [j for j in range(len(v)) if j not in ns["kp_"]])
