"""08. SH140 light. The most intimate light of the film: star gold on two faces, the aurora behind their heads and as an edge on fur and hat. Levels are brightness on white (lib/dp_light.py)."""
import math
import re

import bpy
import numpy as np

from lib import dp, dp_light as L, stage


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(star=0.48, tree=1.2, reach=34.0, moon=0.21)
    r.aurora_from(149.0, 2.0)                                      # south-east: over the two of them at f2720, and at f2940 a teal band with violet above it behind his head and Pip (looked at in steps of 12 degrees)
    r.dawn(level=0.066, radius=1000)
    F = np.arange(a, b + 1)
    near = dp.ramp(F, 2790, 2900)                                  # close to their faces the night goes down, so that the gold of the star has one clear side (00)
    r.sky_fill(top=0.06, north=0.03, east=0.05, south=0.04, west=0.035, colours=("#6A84FF", "#3FD8D0", "#9070FF", "#9070FF", "#6E8CFF"), fade=1 - 0.5 * near)
    s, p, _ = stage.ridge()
    s, p = np.array(s), np.array(p)
    mid = (s + p) / 2 + (0, 0, 0.62)
    d = np.array(L.W.STAR) - mid
    d /= np.linalg.norm(d)
    both = ("CHR_marmalade", "CHR_pip")
    # everything else is low, so that hat and scarf stay red (much light bleaches them to coral, measured on f2940) and the gold has a side of its own.
    # a soft lamp on the line to the star: on the star alone their faces would need a village twice as bright
    side = r.right[2940 - a] * (1, 1, 0)                           # about 24 degrees further to the left of the picture than the star itself: then the gold has a side and the other cheek stays violet
    # white fur wants a strong, nearly white key; on cloth the same key makes mint of the fir green (00). So two lamps in one place: one for fur, face and eyes, one a third as strong for coat, hat and scarf
    cloth = [o for o in objs["CHR_marmalade"].children_recursive if re.search(r"_(coat|hat|scarf)$", o.name) and "_fur_" not in o.name]
    assert len(cloth) >= 6, "parts of CHR_marmalade have other names now: coat, fuzz_coat, hat, fuzz_hat, scarf, fuzz_scarf"
    fur = [o for i in both for o in objs[i].children_recursive if o.type in ("MESH", "CURVES", "CURVE") and o not in cloth]
    for name, colour, level, parts in (("starkey", "#FFDDB8", 8.75, fur), ("starkey_cloth", "#FFB860", 3.2, cloth)):
        o = r.lamp(name, "AREA", colour, level * 9.87 * 4.2 ** 2, at=mid + d * 4.0 - side * 1.8, to=mid, size=1.5, glossy=False)
        c = bpy.data.collections.new(f"L8_EDGE_{name}")
        for q in parts:
            c.objects.link(q)
        o.light_linking.receiver_collection = c
    r.lamp("starkey_pip", "AREA", "#FFE6CC", 6.6 * 9.87 * 4.2 ** 2, at=mid + d * 4.0 - side * 1.8, to=mid, size=1.5, only="CHR_pip", glossy=False)                # grey fur needs more to look gold
    track = np.repeat(mid[None], len(F), 0)
    r.face(both, track, key=0.0, rim=0.85, side=1, rim_side=1)
    r.behind(both, track, left=19.0, right=3.2, front=0.0, colours=("#FFA024", "#A070FF", "#FFFFFF"), back=2.0, across=1.6, high=1.1, name="edge", size=0.7)
    # the string of bulbs along the ridge colours the snow beside them
    e = (p - s) * (1, 1, 0)
    e /= np.linalg.norm(e)
    for i, k in enumerate((-3.4, -2.2, -1.2, 1.6, 2.6, 3.8)):
        r.lamp(f"ridge_{i}", "POINT", list(L.HUES.values())[i % 4], 0.5 * 4 * math.pi ** 2 * 0.8 ** 2, at=(s + p) / 2 + e * k + (0, 0, 0.10), size=0.2, glossy=False)
    r.dim(("edge_l",), 0.12 + 0.88 * near)                         # the gold of the star is an edge and a glint, not a tint: white fur stays white (00: his cream was beige)
