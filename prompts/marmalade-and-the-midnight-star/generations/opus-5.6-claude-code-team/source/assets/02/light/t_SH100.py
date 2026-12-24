"""02. Lamps to try for SH100, the ignition. All white, level 1.0 on white; mix.py finds colours and levels.
The star burns, he does not: star, flash and comet do not reach him and his nest any more, he has a key of his own from the side of the star."""
import math

import bpy
import numpy as np

from core import world as W


def spare(r, parts, name="L8_LINK_not_top"):
    """Star, flash, comet and the core of the star light everything but `parts`."""
    c = bpy.data.collections.new(name)
    for o in parts:
        c.objects.link(o)
    for m in c.collection_objects:
        m.light_linking.link_state = "EXCLUDE"
    for n in ("L8_star", "LGT_FX_flash", "LGT_FX_comet", "PRP_star_core"):
        o = bpy.data.objects.get(n)
        print("[film] spares him:", n, bool(o))
        if o:
            o.light_linking.receiver_collection = c


def lamps(r, P, F):
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)                       # right of the picture
    up = np.array((0, 0, 1.0))
    him = [o for o in r.objs["CHR_marmalade"].children_recursive if o.type in ("MESH", "CURVES", "CURVE")]
    nest = [o for o in bpy.data.objects if o.name.startswith("PRP_greattree_nest") and o.type == "MESH"]
    print("[film] nest", [o.name for o in nest], "him", len(him))
    spare(r, him + nest)
    d = np.array(W.STAR) - P
    d /= np.linalg.norm(d, axis=1)[:, None]

    def add(name, off, size, parts="CHR_marmalade", to=(0, 0, 0)):
        L = np.linalg.norm(off, axis=1)
        o = r.lamp("t_" + name, "AREA", "#FFFFFF", math.pi ** 2 * L * L, at=P + off, to=P + np.array(to), size=size, only=parts if isinstance(parts, str) else None, glossy=False)
        if not isinstance(parts, str):
            c = bpy.data.collections.new("L8_LINK_" + name)
            for q in parts:
                c.objects.link(q)
            o.light_linking.receiver_collection = c
    add("key", d * 1.7 + b * 1.1 + up * 0.35, 1.1)
    add("side", d * 1.9 + b * 0.1 + up * 0.3, 0.8)                            # straight from the star
    add("rim_moon", -b * 1.5 + s * 1.5 + up * 0.9, 0.5)
    add("rim_top", -b * 1.4 + up * 1.9, 0.7)
    add("front", b * 2.6 + s * 0.4 + up * 0.4, 2.2)
    add("snow", b * 1.3 - up * 0.95, 1.8)
    add("nest", d * 1.7 + b * 1.1 + up * 0.35, 1.1, nest, to=(0, 0, -0.5))
    add("nest_moon", -b * 1.5 + s * 1.5 + up * 0.9, 1.0, nest, to=(0, 0, -0.5))
    for name, az, el, soft in (("top", 0, 89, 150), ("north", 0, 32, 90), ("east", 90, 38, 90), ("south", 180, 38, 90), ("west", 270, 38, 90)):
        a, e = math.radians(az), math.radians(el)
        r.lamp(f"t_sky_{name}", "SUN", "#FFFFFF", math.pi, at=np.array((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))) * 100, to=(0, 0, 0), angle=soft, glossy=False)
