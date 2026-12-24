"""Numbers about a performance: foot slide, ground, pops. Reads the .npz of _bl_act.py. Plain Python."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")   # 01: numpy reserves 770 MB otherwise
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))


def report(p, quiet=False):
    from core import world as W
    D = np.load(p, allow_pickle=True)
    a = int(D["first"])
    C = json.loads(str(D["contacts"]))
    C = json.loads(C) if isinstance(C, str) else C
    n = len(D["hips"])
    out = {}
    worst = []
    for side, on, off, air in C:
        i0, i1 = max(0, int(np.ceil(on)) - a), min(n - 1, int(np.floor(off)) - a)
        if i1 - i0 < 1 or air:
            continue
        ball, heel = D[f"ball.{side}"][i0:i1 + 1], D[f"heel.{side}"][i0:i1 + 1]
        g = W.ground_z(ball[:, 0], ball[:, 1])
        # what is on the ground must not move: the ball while the heel is up, the heel while the toes are up
        kb = ball[:, 2] - g < 0.004 * 1.2
        kh = heel[:, 2] - g < 0.004 * 1.2
        s = np.zeros(i1 - i0)
        for k in range(i1 - i0):
            m = []
            if kb[k] and kb[k + 1]:
                m.append(np.linalg.norm(ball[k + 1, :2] - ball[k, :2]))
            if kh[k] and kh[k + 1]:
                m.append(np.linalg.norm(heel[k + 1, :2] - heel[k, :2]))
            s[k] = min(m) if m else 0
        low = min(ball[:, 2].min() - g.min(), heel[:, 2].min() - g.min())
        lift = np.minimum(ball[:, 2] - g, heel[:, 2] - g)
        worst.append((1000 * s.sum(), 1000 * s.max(), side, i0 + a, i1 + a, 1000 * low, 1000 * lift.max(), a + i0 + int(lift.argmax())))
    if worst:
        w = max(worst)
        lo = min(worst, key=lambda q: q[5])
        hi = max(worst, key=lambda q: q[6])
        print(f"  feet: {len(worst)} contacts; slide in one contact at most {w[0]:.1f} mm ({w[2]} f{w[3]}-{w[4]}), median {np.median([q[0] for q in worst]):.1f} mm; deepest {lo[5]:.1f} mm ({lo[2]} f{lo[3]}), "
              f"highest off the ground while planted {hi[6]:.1f} mm ({hi[2]} f{hi[7]})")
    for k in ("knee.L", "knee.R", "elbow.L", "elbow.R", "hips", "head", "hand.L", "hand.R"):
        v = D[k] - D["hips"] if k != "hips" else D[k]
        acc = np.linalg.norm(np.diff(v, 2, axis=0), axis=1) * 1000
        jerk = np.linalg.norm(np.diff(v, 3, axis=0), axis=1) * 1000
        out[k] = (acc.max(), a + 1 + int(acc.argmax()), jerk.max(), a + 1 + int(jerk.argmax()))
    print("  biggest change of speed (mm/frame^2): " + ", ".join(f"{k} {v[0]:.0f} f{v[1]}" for k, v in out.items()))
    return worst


if __name__ == "__main__":
    report(sys.argv[1])
