"""08. Do we see his face? Angle between the way his face points and the way to the lens, frame by frame, without Blender (Gate A rule of 00, 22 Dec).
    python assets/08/tools/face.py                 table of all shots
    python assets/08/tools/face.py SH090 [step]    also every step-th frame: angle, side, tall, place of the head in the picture
Rule: where he is taller than a quarter of the picture (whole body 1.2 m, head in the picture) the angle is at most 75 degrees in 60 % of the frames, and at most 50 at the named places.
Face direction: from 09's baked head, eyes and nose (assets/09/track), so it knows nod and turn of the real acting; run assets/09/tools/track.py after the acting has changed."""
import sys

import numpy as np

sys.path[:0] = [".", "assets/08/tools"]
from plot import load                                              # noqa: E402
from core import shots                                             # noqa: E402
from lib import hero_path as hp                                    # noqa: E402

NEAR = {"SH090": [(1745, 1824)], "SH080": [(1472, 1500), (1545, 1560), (1585, 1612), (1628, 1645)], "SH110": [(2017, 2059)], "SH130": [(2570, 2600), (2622, 2688)],
        "SH030": [(625, 640), (700, 715), (790, 816)], "SH120": [(2215, 2240), (2400, 2440)]}
ALL = ["SH010", "SH020", "SH030", "SH040", "SH050", "SH060", "SH070", "SH080", "SH090", "SH100", "SH110", "SH120", "SH130", "SH140", "SH150B"]


def facing(sid, a, b):
    """One unit vector per frame: straight out of his face."""
    h, e, n = (np.asarray(hp.track(k, a, b, 0, sid)) for k in ("head", "eyes", "nose"))
    v = 9.043 * (e - h) - 2.660 * (n - h)                          # at rest: eyes (0, -.20, -.025), nose (0, -.304, -.085) from the middle of the head -> (0, -1, 0)
    return v / np.linalg.norm(v, axis=1)[:, None], h


def angles(sid, m=None):
    """Per frame: frame, angle in degrees, + = we see him from his left (his face points to the right of the picture), tall (body as share of the picture), x, y of the head, seen"""
    m = m or load(sid)
    d, h = facing(sid, m.first, m.last)
    out = []
    for i, f in enumerate(m.frames):
        w = m.pos[i] - h[i]
        w /= np.linalg.norm(w)
        x, y, z = m.project(f, h[i])
        t = m.size(f, 1.2, h[i])
        out.append((f, np.degrees(np.arccos(np.clip(d[i] @ w, -1, 1))), np.sign(m.basis(i)[0] @ d[i]), t, x, y, z > 0 and -0.03 < x < 1.03 and -0.05 < y < 1.08))
    return np.array(out, float)


def table(ids):
    print("shot    frames he counts in   up to 75 deg   named places (share up to 50 deg, worst)")
    for s in ids:
        q = angles(s)
        c = (q[:, 3] > 0.25) & (q[:, 6] > 0)
        share = 100 * (q[c, 1] <= 75).mean() if c.any() else float("nan")
        near = []
        for a, b in NEAR.get(s, []):
            k = (q[:, 0] >= a) & (q[:, 0] <= b)
            near.append(f"{a}-{b}: {100 * ((q[k, 1] <= 50) & (q[k, 6] > 0)).mean():.0f} %, {q[k, 1].max():.0f}")
        print(f"{s:7} {c.sum():4d} of {len(q):4d}        {share:4.0f} % {'ok ' if not share < 60 else 'NO '}      {'   '.join(near)}")


if __name__ == "__main__":
    ids = [a for a in sys.argv[1:] if a.startswith("SH")]
    table(ids or ALL)
    if ids:
        step = int(sys.argv[2]) if len(sys.argv) > 2 else 12
        for s in ids:
            for f, a, side, t, x, y, seen in angles(s)[::step]:
                print(f"  f{f:.0f} {a:4.0f} deg {'nose right' if side > 0 else 'nose left '} tall {t:4.2f}  head {x:5.2f} {y:5.2f}{'' if seen else '  not in the picture'}")
