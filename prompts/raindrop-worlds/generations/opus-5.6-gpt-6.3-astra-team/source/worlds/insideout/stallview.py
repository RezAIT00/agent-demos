"""plain python (no Blender): how big stalls and kerb lamps are in the picture, frame by frame"""
import sys, types
for n in ("bpy", "mathutils"): sys.modules[n] = types.ModuleType(n)
for k in ("Vector", "Matrix", "Quaternion", "noise", "Euler"): setattr(sys.modules["mathutils"], k, object)
sys.path[:0] = [r"{{FOLDER}}\worlds\insideout", r"{{FOLDER}}\shared"]
import numpy as np, math
import io_cam as C, io_town as T
from io_geo import *
G = {"ncsq": [], "scsq": [], "av0": [], "av5": [], "quay": [], "lamps": []}
for k in range(20):
    for b, sg in (("ncsq", 1), ("scsq", -1)): G[b].append(sph(2*pi*(k+.5)/20, sg*(T.POLE-22.6), 2.6)[0])
for s in np.arange(9, 118, 3.5):
    for sd in (1, -1):
        G["av0"].append(sph(T.AV[0]+sd*T.dphi(3.2, s), s, 2.6)[0]); G["av5"] += [sph(T.AV[5]+sd*T.dphi(3.2, s*q), s*q, 2.6)[0] for q in (1, -1)]
        G["lamps"] += [sph(C.PHI_AV+sd*T.dphi(o, s), s, .2)[0] for o in (1.35, 4.8)]
for j in range(46): G["quay"] += [sph(2*pi*j/46, sg*(T.CANAL_W+3.4), 2.6)[0] for sg in (1, -1)]
F = list(range(91, 300, 3)); p, M, l = C.cam(F)
print("PHI_AV", C.PHI_AV, "AV", np.round(T.AV, 2), "POLE", T.POLE); print("frame  " + "  ".join("%-12s" % k for k in G))
for i, f in enumerate(F):
    row = []
    for k, P in G.items():
        q = (np.array(P)-p[i]) @ M[i]; z = -q[:, 2]; fx = l[i]/36*1350; x = q[:, 0]/z*fx; y = q[:, 1]/z*fx; ok = (z > 1) & (abs(x) < 580) & (abs(y) < 715); w = 3.5 if k != "lamps" else .3; row.append("%3d %4.0fpx   " % (ok.sum(), (w*fx/z[ok]).max() if ok.any() else 0))
    print("%4d   %s" % (f, "  ".join(row)))
