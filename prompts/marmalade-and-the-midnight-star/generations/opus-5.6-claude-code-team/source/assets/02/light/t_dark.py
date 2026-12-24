"""02. Lamps to try for the dark act, SH060 to SH090. All white, level 1.0 on white; assets/08/tools/mix.py finds colours and levels.
One small warm flame, one teal or blue edge, and a night that is blue, teal and violet instead of black."""
import math

import numpy as np

from lib import hero_path as hp, stage


def lamps(r, P, F):
    a, z = r.shot.first, r.shot.last
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)                       # right of the picture
    up = np.array((0, 0, 1.0))
    w = lambda off: math.pi ** 2 * (off ** 2).sum(1)
    fl = hp.track("lantern", a, z, 6)

    def add(name, at, to, size, who):
        r.lamp("t_" + name, "AREA", "#FFFFFF", w(at - to), at=at, to=to, size=size, only=who, glossy=False)

    def person(tag, who, Q):
        v = fl - Q                                                          # from the face to the lantern; the level stays the same however near it comes, so it cannot pump
        v = v / np.maximum(np.linalg.norm(v, axis=1), 0.05)[:, None]
        add(f"flame_{tag}", Q + v * 0.9 + b * 0.55, Q, 0.45, who)                        # soft, from the lantern, a little to our side, so that the eyes get it too
        add(f"low_{tag}", Q + b * 1.0 - up * 0.75, Q, 0.7, who)                       # clearly from below: chin, muzzle, cheeks
        add(f"rim_l_{tag}", Q - b * 1.5 - s * 1.5 + up * 0.9, Q, 0.45, who)
        add(f"rim_r_{tag}", Q - b * 1.5 + s * 1.5 + up * 0.9, Q, 0.45, who)
        add(f"rim_top_{tag}", Q - b * 1.4 + up * 1.9, Q, 0.7, who)
        add(f"front_{tag}", Q + b * 2.6 + up * 0.5, Q, 2.6, who)
    person("m", "CHR_marmalade", P)
    if r.shot.id in ("SH060", "SH070") and "CHR_pip" in r.objs:
        person("pip", "CHR_pip", np.array([stage.SQUARE_SPOTS["CHR_pip"] + (0.36,)] * len(F), float))
    for name, az, el, soft in (("top", 0, 89, 150), ("north", 0, 32, 90), ("east", 90, 38, 90), ("south", 180, 38, 90), ("west", 270, 38, 90)):
        q, e = math.radians(az), math.radians(el)
        r.lamp(f"t_sky_{name}", "SUN", "#FFFFFF", math.pi, at=np.array((math.sin(q) * math.cos(e), math.cos(q) * math.cos(e), math.sin(e))) * 100, to=(0, 0, 0), angle=soft, glossy=False)
