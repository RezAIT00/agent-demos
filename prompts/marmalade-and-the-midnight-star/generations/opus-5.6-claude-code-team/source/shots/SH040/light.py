"""08. SH040 light. The aurora does the work, above and below; gate and village are a warm strip in the distance. Moon from behind makes the ice shine and the snow white, its shade is blue-violet; the lanterns of the shore light his face, the aurora is the rim (lib/dp_look.py). Levels are brightness on white (lib/dp_light.py)."""
import numpy as np

from lib import dp_light as L, dp_look as C, hero_path as hp, stage


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(sky=1.4, moon=9.0, moon_from=(22, 26), reach=40.0, lamps=1.5, windows=0.8)
    C.skylight(r, 0.2)
    C.blue_shade(r, 0.4)
    C.air(r)
    C.from_above(r, 0.34, 0.32)                                    # the shore and the roofs as in the opening: f252 looks at the same houses
    C.lantern(r, hp.track("head", a, b, 6), 0.06, 0.45, 0.25, on_world=7.0)       # it burned the glove and made the coat neon green (00, 03)
    C.him(r, hp.track("head", a, b, 5), 0.8, 3.0, 0.2, key_colour="#FFC48A", rim_colour="#5FE8D8")
    r.face("CHR_marmalade", hp.track("head", a, b, 8), key=0.22, rim=1.0, side=-1, key_colour="#FFD9B0", dist=3.0)
    for k, n in ((0, "A"), (1, "B"), (3, "C")):
        r.face(f"CHR_penguin_{n}", stage.conga(k, np.arange(a, b + 1)).pos + (0, 0, 0.4), key=0.16, rim=1.2, side=-1, key_colour="#FFD9B0", dist=3.0)
        C.him(r, stage.conga(k, np.arange(a, b + 1)).pos + (0, 0, 0.4), 0.6, 3.0, 0.0, who=f"CHR_penguin_{n}", key_colour="#FFD2A0", rim_colour="#9A7BFF")
    crowd = [i for i in objs if i.startswith("CRD_") or i == "CHR_fergus"]                                          # on the shore they were dark strokes: a warm sun from our side, a gold edge from the gate, on them alone (as the skaters in SH010)
    for name, colour, level, way in (("front", "#FFE6CA", 1.5, (0.25, -1.0, 0.95)), ("edge", "#FFC46A", 1.6, (-0.35, 1.0, 0.6))):
        r.lamp(f"shore_{name}", "SUN", colour, level, at=np.array(way) * 50.0, to=(0, 0, 0), angle=8.0, only=crowd, glossy=False)
