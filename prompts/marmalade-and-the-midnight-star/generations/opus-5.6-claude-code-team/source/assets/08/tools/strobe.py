"""08. Does a fast flight strobe? The eye joins a detail to the NEAREST similar one in the next frame. For patches at both sides of the picture: the true step (from the camera and the walls) against the nearest good match.
A patch "lies" if a match as good as the true one stands clearly nearer or on the other side.   python assets/08/tools/strobe.py FOLDER first last"""
import sys
import numpy as np
from PIL import Image
sys.path[:0] = [".", "assets/08/tools"]
from lib import flight010 as F10                                   # noqa: E402

D, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
m = F10.move()
g = {f: np.asarray(Image.open(f"{D}/f_{f:04d}.jpg").convert("L"), float) for f in range(a, b + 1)}
H, W = g[a].shape
R = 14
back = near = n = 0
rows = {}
for f in range(a, b, 2):
    A, B = g[f], g[f + 1]
    for side in (-1, 1):
        for x0 in (0.14, 0.20, 0.26, 0.32):
            for z in (0.9, 1.5, 2.2, 3.4):
                xs = x0 if side < 0 else 1 - x0
                ys = np.arange(m.pos[f - 1][1] + 1, m.pos[f - 1][1] + 45, 0.1)
                q = np.array([m.project(f, np.array((4.0 * side, y, z))) for y in ys])
                k = int(np.abs(q[:, 0] - xs).argmin())
                p = np.array((4.0 * side, ys[k], z))
                u, v = q[k][0] * W, (1 - q[k][1]) * H
                t = m.project(f + 1, p)
                du, dv = t[0] * W - u, (1 - t[1]) * H - v
                u, v = int(round(u)), int(round(v))
                L = np.hypot(du, dv)
                if L < 6 or not (R < v < H - R):
                    continue
                P = A[v - R:v + R, max(0, u - R):u + R]
                if P.shape != (2 * R, 2 * R) or P.std() < 8:
                    continue
                P = (P - P.mean()) / P.std()
                e = np.array((du, dv)) / L
                sc = {}
                for s in range(-int(1.2 * L), int(1.4 * L) + 1):
                    best = -1
                    for o in (-3, 0, 3):
                        uu, vv = int(round(u + e[0] * s - e[1] * o)), int(round(v + e[1] * s + e[0] * o))
                        Q = B[vv - R:vv + R, uu - R:uu + R] if min(uu, vv) >= R else B[:0]
                        if Q.shape == P.shape and Q.std() > 4:
                            best = max(best, float((P * (Q - Q.mean())).mean() / Q.std()))
                    sc[s] = best
                true = max(c for s, c in sc.items() if s > 0.7 * L)
                if true < 0.5:
                    continue
                n += 1
                false = [s for s, c in sc.items() if c >= true - 0.02 and s < 0.5 * L]
                if false:
                    near += 1
                    back += min(false, key=abs) < 0
                    rows.setdefault(f, []).append((round(xs, 2), z, round(L), min(false, key=abs)))
print(f"{n} patches, {near} lie ({100 * near / max(1, n):.0f} %), {back} of them backwards")
for f, r in list(rows.items())[:12]:
    print("  f", f, r[:4])
