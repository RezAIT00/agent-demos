"""02 (08 until 22 Dec, 20:06). SH090 light. The moon is the light: everything stands in front of it (f1720 is a poster: only the faint aurora is new there). The flame grows into the key as we come close, until it leaves the lantern (f1761).
Then the star answers: one step down from its first level, so that f1825 is the event. Levels are brightness on white (lib/dp_light.py)."""
import math

import numpy as np

from lib import dark_act as D, dp, dp_light as L, hero_path as hp


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    F = np.arange(a, b + 1)
    r = L.Rig(shot, scene, objs)
    r.base(star=0.6, tree=0, windows=0, lamps=0, moon=1.5, moon_from=(17.6, 24), lift=0.0)
    near = dp.ramp(F, 1722, 1768)
    D.lantern(r, 9.0 * (1 - dp.ramp(F, 1757, 1764)), at=(0, 0, 0), size=0.06)
    r.face("CHR_marmalade", hp.track("head", a, b, 6), key=0.05, rim=1.3, side=-1, key_colour=L.MOON, fade=dp.ramp(F, 1716, 1765))
    D.person(r, "CHR_marmalade", hp.track("head", a, b, 6), flame=0.0, low=0.0, left=1.6 * near, right=1.8 * near, top=0.8 * near, front=0.0)        # a thin blue edge on hat, back and tail
    D.night(r, 0.5, fade=near)
    # f1796 to 1819: he leans on the star, his face in its shade. The moon finds brow, nose and cheek, and the glass gives his muzzle a breath of teal
    P = hp.track("head", a, b, 6)
    c = r.back * (1, 1, 0) / np.linalg.norm(r.back * (1, 1, 0), axis=1)[:, None]
    s = np.stack([-c[:, 1], c[:, 0], 0 * c[:, 0]], 1)             # right of the picture
    lean = D.keys(F, (1792, 0), (1808, 1), (1816, 1), (1821, 0))
    for name, colour, level, off, size in (("lean", "#BCD2FF", 0.55, c * 0.75 - s * 0.95 + D.UP * 0.80, 0.4), ("glass", "#58DCE0", 0.22, c * 0.9 - s * 0.45 - D.UP * 0.35, 0.7)):
        r.lamp(name + "_marmalade", "AREA", colour, level * lean * math.pi ** 2 * (off ** 2).sum(1), at=P + off, to=P, size=size, only="CHR_marmalade", glossy=False)
    # a sleeping aurora low behind him, teal to violet, weak: there from the first frame, so that no cut or move brings a new sky
    az = math.degrees(math.atan2(-r.back[-1][0], -r.back[-1][1]))
    r.aurora_from(az + SLEEP[0])
    D.aurora(r, (a, SLEEP[1]))


SLEEP = (0.0, 0.30)                                               # degrees from the lens, amount (SH100 goes on from there)
