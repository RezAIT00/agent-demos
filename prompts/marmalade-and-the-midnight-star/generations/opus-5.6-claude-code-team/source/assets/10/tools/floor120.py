"""10. SH120 without Blender: which couples are in the picture, how far, and where the floor is bare. Reads 08's move() and lib/stage.py.
    python assets/10/tools/floor120.py            one line for every 12 frames: the picture in 16 columns (number = metres to the nearest dancer there, . = nobody), then passes per bar, then who comes too near"""
import importlib.util, math, sys
import numpy as np
sys.path.insert(0, ".")
from lib import dp, stage
from core import registry as R

sp = importlib.util.spec_from_file_location("cam120", "shots/SH120/camera.py")
cam = importlib.util.module_from_spec(sp); sp.loader.exec_module(cam)
MV = cam.move(); F0, F1 = cam.F0, cam.F1


def view(f, p):
    """(x 0-1, y 0-1 from below, metres ahead, metres on the floor) of a world point."""
    i = int(f) - F0
    P, A, L = MV.pos[i], MV.aim[i], float(np.ravel(MV.lens)[i])
    w = A - P; w = w / np.linalg.norm(w); r = np.cross(w, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, w)
    q = np.asarray(p, float) - P; z = q @ w
    k = L / 36 / max(z, 1e-3)
    return 0.5 + q @ r * k, 0.5 + q @ u * k * 1920 / 804, z, math.hypot(q[0], q[1])


def dancers(couples):
    return [(n, c) for n, c in couples.items()]


def table(couples, step=12, cols=16):
    out, near = [], {}
    for f in range(F0, F1 + 1, step):
        row = ["  . "] * cols; best = [99.0] * cols
        for n, c in couples.items():
            p = stage.waltz(n, f).pos
            x, y, z, d = view(f, p + (0, 0, 0.6))
            if z < 0.8: continue
            half = 0.65 * 35 / 36 / z
            for k in range(cols):
                if x - half < (k + 0.5) / cols < x + half and d < best[k]:
                    best[k] = d; row[k] = f"{d:4.0f}"
        out.append((f, row, sum(b < 9 for b in best)))
    return out


def passes(couples):
    """Closest point of every couple while it is in the picture (or within 15 % of its edge)."""
    out = []
    for n in couples:
        D = [(view(f, stage.waltz(n, f).pos + (0, 0, 0.6)), f) for f in range(F0, F1 + 1)]
        V = [(v[3], f, v[0]) for v, f in D if v[2] > 0.6 and -0.15 < v[0] < 1.15]
        if V: out.append((*min(V), n, min(v[3] for v, f in D)))
    return sorted(out, key=lambda t: t[1])


if __name__ == "__main__":
    C = stage.COUPLES
    for f, row, k in table(C): print(f, "".join(row), k)
    print("passes nearer than 3.5 m:")
    for d, f, x, n, dd in passes(C):
        if d < 4.2: print(f"   bar {(f - 2209) // 48 + 1} f{f} {n:12s} {d:.1f} m at x {x:.2f}   (nearest ever {dd:.1f} m)")
