"""System Python: C2 camera path from a few keys -> handoff.json camera (every 5 frames) + clearance and speed report. python campath.py jp|eg"""
import sys, os, json, math, numpy as np, importlib
from scipy.interpolate import CubicSpline, PchipInterpolator
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); cc = sys.argv[1]; sys.path[:0] = [f"{ROOT}/countries/{cc}", ROOT + "/shared"]
import shot, layout as L
from a2np import edge, HALF
f0, f1 = shot.F; K = np.array(shot.POS, float); s, c = math.sin(HALF), math.cos(HALF); V = 120 / 30
cs = CubicSpline(K[:, 0], K[:, 1:], bc_type=((1, (V * c, V * s, shot.VZ[0])), (1, (V * c, -V * s, shot.VZ[1]))))
F = np.arange(f0, f1 + 1); P = cs(F); T = np.array(shot.LOOK, float); lk = PchipInterpolator(T[:, 0], T[:, 1:4])(F); O = np.array(shot.LENS, float); ln = PchipInterpolator(O[:, 0], O[:, 1])(F); B = np.array(shot.ROLL, float); ro = PchipInterpolator(B[:, 0], B[:, 1])(F)
sp = np.linalg.norm(np.diff(P, axis=0), axis=1) * 30; z = L.height(P[:, 0], P[:, 1]); e = edge(P[:, 0], P[:, 1]); gr = np.where(e > 0, np.maximum(z, getattr(L, "RIV_Z", -99)), -999)
if __name__ == "__main__":
    for i in range(0, len(F), 10): print(F[i], np.round(P[i], 1), f"v={sp[min(i, len(sp) - 1)]:.0f} m/s", f"above ground {P[i, 2] - gr[i]:.1f}" if e[i] > 0 else f"gap ({e[i]:.0f} m from face)")
    ok = e > 0; print("min clearance", (P[:, 2] - gr)[ok].min().round(2), "length", round(sp.sum() / 30), "m")
    h = f"{ROOT}/countries/{cc}/handoff.json"; D = json.load(open(h)) if os.path.exists(h) else {}
    D.update(shot.META); D["camera"] = [dict(f=int(F[i]), pos=[round(float(v), 3) for v in P[i]], look=[round(float(v), 3) for v in lk[i]], lens=round(float(ln[i]), 2), roll=round(float(ro[i]), 2)) for i in range(len(F)) if (F[i] - f0) % 3 == 0 or F[i] == f1]
    json.dump(D, open(h, "w"), indent=1)
