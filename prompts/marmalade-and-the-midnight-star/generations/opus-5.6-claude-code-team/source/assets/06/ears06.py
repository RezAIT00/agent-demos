"""06: which lights and baubles of the tree stand at Marmalade's ears in SH010 f392-480 and SH020, in pixels of the full picture (CPU, seconds): python assets/06/ears06.py"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[1]), str(HERE)]
import skirt06 as SK                                                  # noqa: E402
import tree06 as T                                                   # noqa: E402

W, H = 1920, 804
D = json.loads((HERE / "cams.json").read_text())


def view(e):
    M = np.array(e["m"]).reshape(4, 4)
    s = e["lens"] / 36 * W

    def pix(X):
        v = (np.atleast_2d(X) - M[:3, 3]) @ M[:3, :3]
        d = np.maximum(-v[:, 2], 1e-3)
        return np.stack([W / 2 + v[:, 0] / d * s, H / 2 - v[:, 1] / d * s], 1), np.where(-v[:, 2] > 0.05, d, np.nan)
    f = e["lens"] / 1000
    blur = lambda d: 0.5 * f * f / e["fstop"] / (e["focus"] - f) * np.abs(d - e["focus"]) / d / 0.036 * W      # radius of the soft disc
    return pix, s, blur


def seg(P, a, b):
    t = np.clip(((P - a) @ (b - a)) / max(((b - a) @ (b - a)), 1e-9), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)


b = T.bulbs()
gb = T.garland_bulbs()[0]
sets = {"bulb": (b["pos"], b["size"]), "garland bulb": (gb, np.full(len(gb), 0.06))}
for n, o in (("bauble", T.ornaments()), ("garland bauble", T.garland_baubles()), ("toy", [(q["c"], q["r"], 0) for q in SK.trinkets()]), ("low bulb", [(p, z, 0) for p, z in zip(*SK.bulbs()[:2])])):
    P = np.array([q["pos"] if isinstance(q, dict) else q[0] for q in o]) if not isinstance(o, dict) else o["pos"]
    r = np.array([q["r"] if isinstance(q, dict) else q[1] for q in o]) if not isinstance(o, dict) else o.get("r", o.get("size"))
    sets[n] = (np.asarray(P, float), np.asarray(r, float).ravel()[:len(P)])
tips = T.sprays()["tip"]
if __name__ == "__main__":
    for sid in ("SH010", "SH020"):
        for k, e in sorted(D[sid].items(), key=lambda q: int(q[0])):
            pix, s, blur = view(e)
            B = e["bones"]
            ears = [pix(np.array([B[f"ear_01.{q}"][:3], B[f"ear_02.{q}"][3:]]))[0] for q in "LR"]
            hd = pix(np.array([B["head"][:3], B["head"][3:]]))[0]
            line = f"{sid} f{k:>3} ears L {ears[0][1].round()} R {ears[1][1].round()}"
            for n, (P, r) in sets.items():
                p, d = pix(P)
                front = np.hypot(P[:, 0], P[:, 1] + 1e-9) > 0
                front &= ((P[:, :2] @ (np.array(e["m"])[[3, 7]])) > 0) & np.isfinite(d)      # the side of the tree that looks at the lens
                R = r * s / d + blur(d)
                for q, E in zip("LR", ears):
                    g = seg(p, E[0], E[1]) - R - 26                                       # an ear is about 50 px wide here
                    hit = np.flatnonzero(front & (g < 6))
                    if len(hit):
                        line += f" | {n} at {q}: " + " ".join(f"#{i}({p[i,0]:.0f},{p[i,1]:.0f} r{R[i]:.0f})" for i in hit[:4])
            p, d = pix(tips)
            low = []
            for E in ears:
                m = np.abs(p[:, 0] - E[1, 0]) < 40
                low.append(int(np.nanmax(p[m, 1])) if m.any() else -1)
            print(line + f" | lower edge of the boughs above the ears at y {low}")
