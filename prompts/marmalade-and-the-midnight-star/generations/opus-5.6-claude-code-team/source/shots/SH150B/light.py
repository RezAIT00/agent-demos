"""08. SH150B light. A dark warm room with a fire at the back, moonlight through the window behind us on glass and brass, and 05's four light places. His face glows from candle and fire, low from the left.
Levels are brightness on white (lib/dp_light.py)."""
import math

import bpy
import numpy as np

from lib import dp, dp_light as L, hero_path as hp

KNOWN = {"__builtins__": {}, "sin": math.sin, "cos": math.cos, "pi": math.pi}


def flicker(o, frames):
    """05 writes a formula in `frame` (about 1.0 +-0.15) on the light place, the same one that moves the flames; 1.0 where there is none."""
    t = o.get("flicker") if o is not None else None
    return np.array([float(eval(t, KNOWN, {"frame": f})) if t else 1.0 for f in frames])


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    for n, o in objs.items():
        if n.startswith("LGT_windowsill"):
            l = r.lamp(n[4:], "AREA" if n.endswith("moon") else "POINT", "#FFFFFF", o["energy"] * flicker(o, shot.frames), at=o.matrix_world.translation, to=(0, 0, 0.21) if n.endswith("moon") else None, size=o["size"])
            l.data.color = o.color[:3]
            if n.endswith("moon"):                                  # the round lamp was mirrored in the globe like a coin in the middle of the village (f3096, f3104); its small picture in his pupil stays (00, 05)
                glass = bpy.data.collections.new("L8_not_the_globe_glass")
                for ob in [x for x in bpy.data.objects if x.name.startswith("PRP_snowglobe_glass")]:
                    glass.objects.link(ob)
                for x in glass.collection_objects:
                    x.light_linking.link_state = "EXCLUDE"
                l.light_linking.receiver_collection = glass
    soft = 1.0 + 0.5 * (flicker(objs.get("LGT_windowsill_candle"), shot.frames) - 1.0)          # the face breathes half as much as the flames
    out = r.face("CHR_marmalade", hp.track("head", a, b, 5), key=0.95, rim=0.8, eye=0.0, side=-1, rim_side=-1, key_colour="#FFC890", rim_colour="#FF9A3C", dist=0.9, high=0.15, size=0.6, fade=soft)
    # the globe stands between this lamp and his face: it must not throw its shadow on him (05)
    c = bpy.data.collections.new("L8_not_in_the_way")
    for ob in bpy.data.objects:
        if ob.name.startswith(("PRP_snowglobe_glass", "PRP_snowglobe_base", "FX_globe_snow")):
            c.objects.link(ob)
    for x in c.collection_objects:
        x.light_linking.link_state = "EXCLUDE"
    out["key"].light_linking.blocker_collection = c
    # the other cheek and the bridge of the nose, about a stop, low from the right: the candle light that comes back from the wall and the window sill (00)
    P = np.array(hp.track("head", a, b, 5))
    ri = np.stack([r.right[:, 0], r.right[:, 1], 0 * r.right[:, 0]], 1)
    level = 0.32 + 0.45 * (1.0 - dp.ramp(np.arange(a, b + 1), 3128, 3156))          # behind the globe he needs twice as much as with his nose at the glass (mixed on f3120); both lamps less yellow since 08n1: orange fur in orange light went brown, 141 61 6
    f2 = r.lamp("fill_marmalade", "AREA", "#FFD8B0", level * math.pi ** 2 * soft, at=P + r.back * (0.80, 0.80, 0.0) + ri * 0.60 + np.array((0, 0, 0.12)), to=P, size=0.7, only="CHR_marmalade", glossy=False)
    f2.light_linking.blocker_collection = c
