"""How far the canopy over the square stays from everybody in the air and from every lens (system Python, needs build/tmp05/air_<shot>.json from tools/air05.py; --dev reads dev/):
    python assets/05/tools/canopy05check.py [--dev] [SH120 ...]        shots named: also where the strings lie in the picture"""
import json
import sys
from pathlib import Path

ROOT = next(p for p in Path(__file__).resolve().parents if (p / "core").is_dir())
sys.path[:0] = [str(ROOT / "assets" / "05" / ("dev" if "--dev" in sys.argv else "")), str(ROOT)]
import numpy as np  # noqa: E402

import canopy05  # noqa: E402

S = canopy05.strings()
for s in S:
    low = s["P"][:, 2].argmin()
    print(f"{s['name']:14s} {s['length']:5.1f} m, tree z {s['P'][0][2]:.1f}, house z {s['P'][-1][2]:.1f}, lowest {s['P'][low][2]:.2f} at r {np.hypot(*s['P'][low][:2]):.1f}, lowest star {min(p[2] - l - 0.56 * k for p, l, k, _ in s['stars']):.2f}")
fine = []
for s in S:                                                       # the string itself and, for every star, its middle and its lowest tip
    t = np.linspace(0, 1, 160)
    P = np.stack([np.interp(t, np.linspace(0, 1, len(s["P"])), s["P"][:, j]) for j in range(3)], 1)
    fine.append(np.r_[P, [p - (0, 0, l + q * k) for p, l, k, _ in s["stars"] for q in (0.0, 0.28, 0.56)]])
bad = 0
for f in sorted((ROOT / "build" / "tmp05").glob("air_SH*.json")):
    d = json.loads(f.read_text())
    shot = f.stem[4:]
    C = np.array(d["cam"], float)
    best = []
    for s, F in zip(S, fine):
        q = np.linalg.norm(F[None] - C[:, None, 1:4], axis=2)
        i = np.unravel_index(q.argmin(), q.shape)
        best.append((float(q.min()), "lens", int(C[i[0], 0]), s["name"]))
        for who, p in d["air"].items():
            p = np.array(p, float)
            q = np.linalg.norm(F[None] - p[:, None, 1:4], axis=2)
            i = np.unravel_index(q.argmin(), q.shape)
            best.append((float(q.min()), who, int(p[i[0], 0]), s["name"]))
    best.sort()
    print(shot, "; ".join(f"{q:.2f} m {w} f{n} {s}" for q, w, n, s in best[:4]))
    bad += sum(q < (1.0 if w == "lens" else 1.3) for q, w, n, s in best)
    if shot in sys.argv:
        for c in C[:: max(1, len(C) // 8)]:
            v = c[4:7] / np.linalg.norm(c[4:7])
            r = np.cross(v, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, v)
            seen = []
            for s, F in zip(S, fine):
                w = (F - c[1:4]) @ v
                x, y = (F - c[1:4]) @ r / np.maximum(w, 1e-3) * c[7] / 18, (F - c[1:4]) @ u / np.maximum(w, 1e-3) * c[7] / 18 * 2.39
                ok = (w > 0.5) & (abs(x) < 1) & (abs(y) < 1)
                if ok.any():
                    seen.append(f"{s['name']} x {x[ok].min():.1f}..{x[ok].max():.1f} y {y[ok].min():.1f}..{y[ok].max():.1f} ({w[ok].min():.0f} m)")
            print("   f%d" % c[0], len(seen), " | ".join(seen))
print("too close:", bad)
