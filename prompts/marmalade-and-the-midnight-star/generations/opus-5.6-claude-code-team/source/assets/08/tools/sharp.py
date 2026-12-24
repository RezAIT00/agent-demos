"""08. How sharp are Marmalade's eyes? Blur circle in pixels of the 1920 picture, only where he is in the picture and his head is at least 12 % of its height.
    python assets/08/tools/sharp.py [SH020 ...]"""
import sys

import numpy as np

sys.path[:0] = [".", "assets/08/tools"]
from plot import load                                              # noqa: E402
from core import shots                                             # noqa: E402
from lib import hero_path as hp                                    # noqa: E402

for S in shots.SHOTS:
    if sys.argv[1:] and S.id not in sys.argv[1:]:
        continue
    m, row = load(S.id), []
    for f in range(S.first, S.last + 1, 6):
        e = hp.eyes(f, S.id) if hp.at(f, S.id) is not None else None
        if e is None:
            continue
        i, (x, y, z) = f - S.first, m.project(f, e)
        if z <= 0 or not (0 < x < 1 and 0 < y < 1) or m.size(f, 0.66, e) < 0.12:
            continue
        d, s, fl = float(((np.asarray(e, float) - m.pos[i]) * m.fwd[i]).sum()), float(m.focus[i]), float(m.lens[i]) / 1000
        n = float(np.atleast_1d(m.fstop)[i if np.size(m.fstop) > 1 else 0])
        row.append((fl * fl / n * abs(d - s) / (d * max(s - fl, 1e-3)) / 0.036 * 1920, f, d, s))
    print(S.id, "never large" if not row else "worst " + ", ".join(f"f{f} {b:.0f}px (eyes {d:.2f} focus {s:.2f})" for b, f, d, s in sorted(row, reverse=True)[:5]))
