"""08. Where the people are in the picture, without Blender: x, y from 0 to 1 (origin bottom left) and size of a face or body as a share of the picture height.
    python assets/08/tools/where.py SH030 [step]"""
import sys

import numpy as np

sys.path[:0] = [".", "assets/08/tools"]
from plot import load                                              # noqa: E402
from core import shots, world as W                                 # noqa: E402
from lib import hero_path as hp, stage                             # noqa: E402


def people(sid, f):
    """{name: (point, height in metres)}"""
    o = {}
    if sid == "SH150B":
        o["globe"] = (W.GLOBE_CENTRE, 0.31)
    if hp.at(f, sid) is not None:
        s = hp.at(f, sid)
        o["M.head"] = (s.head, 0.66)
        o["M.feet"] = (s.pos, 0.1)
    q = stage.SQUARE_SPOTS
    if sid in ("SH050", "SH060", "SH070"):
        o["pip"], o["hoot"] = ((*q["CHR_pip"], 0.36), 0.3), ((*q["CHR_hoot"], 0.9), 0.9)
    if sid == "SH030":
        o["hazel"], o["bramble"] = ((*stage.HAZEL_030.at(f)[0], 0.9), 1.15), ((*stage.BRAMBLE_030.at(f)[0], 1.7), 2.2)
    if sid == "SH040":
        for k, n in ((0, "A"), (1, "B"), (3, "C")):
            o["peng" + n] = (stage.conga(k, f).pos + (0, 0, .4), .7)
        o["fergus"] = ((*stage.FERGUS_SPIN, 0.2), 1.35)
    if sid in ("SH050", "SH060", "SH090", "SH100", "SH110", "SH120", "SH140", "SH150"):
        o["star"] = (W.STAR, 1.6)
    if sid == "SH130":
        o["juniper"], o["train"] = (stage.juniper(f).pos + (0, 0, .8), 1.6), (stage.train_point("loco", f, z=2, shot="SH130"), 4)
    if sid in ("SH120",):
        o["pip"] = (stage.waltz_partner("hero", 1, f).pos + (0, 0, .6), .45)
    if sid in ("SH140", "SH150"):
        o["pip"] = (stage.ridge()[1] + (0, 0, .35), .45)
    return o


if __name__ == "__main__":
    sid, step = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 24
    m, S = load(sid), shots.shot(sid)
    for f in sorted({*range(S.first, S.last + 1, step), S.last}):
        row = []
        for n, (p, h) in people(sid, f).items():
            x, y, z = m.project(f, p)
            d = float(np.linalg.norm(np.asarray(p, float) - m.pos[f - m.first]))
            row.append(f"{n} {'behind' if z < 0 else f'{x:5.2f} {y:5.2f} h{m.size(f, h, p):4.2f}'} {d:5.1f}m")
        print(f"f{f} {m.lens[f - m.first]:3.0f}mm foc{m.focus[f - m.first]:5.1f} | " + " | ".join(row))
