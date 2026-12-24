"""08. How far star, gate and houses move from frame to frame across the join f3072/f3073, measured in the pictures (matching of small patches) and as the camera says. Pixels at 1920.
    python assets/08/tools/join.py FOLDER_A FOLDER_B [ext]     folders with f_3070.jpg ..., SH150 and SH150B"""
import sys
import numpy as np
from PIL import Image
sys.path[:0] = [".", "assets/08/tools"]
from lib import globe150 as G                                      # noqa: E402
from core import world as W                                        # noqa: E402

A, B = sys.argv[1], sys.argv[2]
P = {"star": (0, 0, 25.5), "gate": (0, -76, 5), "house_w": (-30, -40, 6), "house_e": (32, -50, 6), "house_sw": (-24, -70, 5), "house_se": (26, -72, 5), "tree_foot": (0, -6, 2)}
ma, mb = G.move("SH150"), G.move("SH150B")
S = lambda p: np.array(W.GLOBE_CENTRE) + (np.array(p, float) - np.array(W.GLOBE_VILLAGE_POINT)) * W.GLOBE_SCALE
at = lambda f, p: np.array(ma.project(f, np.array(p, float)) if f < 3073 else mb.project(f, S(p)))[:2]
g = {}
for f in range(3069, 3077):
    try:
        im = Image.open(f"{A if f < 3073 else B}/f_{f}.jpg").convert("L").resize((1920, 804), 3)
        g[f] = np.asarray(im, float)
    except FileNotFoundError:
        pass
R = 34
for n, p in P.items():
    out = []
    for f in sorted(g):
        if f + 1 not in g:
            continue
        q, t = at(f, p), at(f + 1, p)
        u, v = int(q[0] * 1920), int((1 - q[1]) * 804)
        want = ((t[0] - q[0]) * 1920, -(t[1] - q[1]) * 804)
        v = min(max(v, R + 1), 803 - R)
        a = g[f][v - R:v + R, u - R:u + R]
        a = (a - a.mean()) / (a.std() + 1e-6)
        best = (-2, 0, 0)
        for dy in range(-46, 47):
            for dx in range(-30, 31):
                b = g[f + 1][v + dy - R:v + dy + R, u + dx - R:u + dx + R]
                if b.shape != a.shape:
                    continue
                c = float((a * (b - b.mean())).mean() / (b.std() + 1e-6))
                best = max(best, (c, dx, dy))
        out.append(f"{f}>{f + 1}: {best[1]:+d},{best[2]:+d} (want {want[0]:+.0f},{want[1]:+.0f}; {best[0]:.2f})")
    print(f"{n:10}", " | ".join(out))
