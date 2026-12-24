"""08. Trial lamps for phase C, one file for all shots (relight.py ... trial=assets/08/tools/trial_c.py). All white, level 1.0; mix.py gives level and colour.
    t_key  t_fill  t_rimsky  t_rimwarm      Marmalade: key from SIDE, fill from the lens, rim from the other side, rim from the side of the key
    t_fkey t_frim                           his friends in that shot
    t_ring t_houses                         the great tree as a lamp (as in SH120), only near the square
    t_sky_top _north _east _south _west     the sky from five sides;   t_room, t_window: SH150B"""
import math

import numpy as np

from lib import dp_light as L, hero_path as hp, stage

SIDE = {"SH110": -1, "SH150B": 1}
FRIENDS = {"SH030": ("CHR_hazel", "CHR_pip", "CHR_bramble"), "SH110": ("CHR_pip", "CHR_bramble", "CHR_hazel", "CHR_fergus"), "SH130": ("CHR_pip",), "SH140": ("CHR_pip",), "SH150": ("CHR_pip",)}
UP = np.array((0, 0, 1.0))


def lamps(r, P, F, off=()):
    sid, a, b = r.shot.id, r.shot.first, r.shot.last
    B = r.back * (1, 1, 0)
    B /= np.linalg.norm(B, axis=1)[:, None]
    S = np.stack([-B[:, 1], B[:, 0], 0 * B[:, 0]], 1) * SIDE.get(sid, 1)

    def put(name, at, off3, size, only):
        o = r.lamp(name, "AREA", "#FFFFFF", math.pi ** 2 * float(np.dot(off3, off3)), at=at + B * off3[0] + S * off3[1] + UP * off3[2], to=at, size=size, only=only, glossy=False)
        return o
    if sid != "SH160":
        head = hp.track("head", a, b, 5)
        k = 0.45 if sid == "SH150B" else 1.0
        put("t_key", head, np.array((1.5, 2.0, 1.3)) * k, 1.1 * k, "CHR_marmalade")
        put("t_fill", head, np.array((2.0, -0.3, 0.3)) * k, 0.8 * k, "CHR_marmalade")
        put("t_rimsky", head, np.array((-1.6, -1.5, 1.1)) * k, 0.5 * k, "CHR_marmalade")
        put("t_rimwarm", head, np.array((-1.6, 1.5, 1.1)) * k, 0.5 * k, "CHR_marmalade")
        who = [i for i in FRIENDS.get(sid, ()) if i in r.objs]
        if who and sid != "SH110":
            put("t_fkey", head * (1, 1, 1), np.array((3.0, 3.6, 2.4)), 2.0, who)
            put("t_frim", head * (1, 1, 1), np.array((-3.0, -3.0, 2.2)), 1.0, who)
    if sid == "SH040":
        for i, (n, q) in enumerate(((0, "A"), (1, "B"), (3, "C"))):
            at = stage.conga(n, np.arange(a, b + 1)).pos + (0, 0, 0.4)
            put("t_fkey", at, np.array((1.5, 2.0, 1.3)), 1.1, f"CHR_penguin_{q}")
            put("t_frim", at, np.array((-1.6, -1.5, 1.1)), 0.5, f"CHR_penguin_{q}")
    if sid in ("SH050", "SH110", "SH100"):
        houses = [i for i in ("ENV_village", "ENV_clocktower") if i in r.objs]
        for tag in ("ring", "houses"):
            o = r.lamp(f"t_{tag}", "SPOT", "#FFFFFF", 4 * math.pi ** 2 * 17.2 ** 2, at=(0, 0, 14.0), to=(0, 0, 0), size=1.3, only=houses if tag == "houses" else None, glossy=False)
            o.data.spot_size, o.data.spot_blend = math.radians(116 if sid != "SH110" else 135), 1.0
            if tag == "ring":
                o.light_linking.receiver_collection = r.all_but(("PRP_greattree", *houses))
            o.light_linking.blocker_collection = r.all_but("PRP_greattree")
    if sid != "SH150B":
        for n, (az, el, soft) in {"top": (0, 89, 150), "north": (0, 32, 90), "east": (90, 38, 90), "south": (180, 38, 90), "west": (270, 38, 90)}.items():
            q, e = math.radians(az), math.radians(el)
            r.lamp(f"t_sky_{n}", "SUN", "#FFFFFF", math.pi, at=np.array((math.sin(q) * math.cos(e), math.cos(q) * math.cos(e), math.sin(e))) * 100, to=(0, 0, 0), angle=soft, glossy=False)
    else:                                                          # the room behind him: a cool light from the window behind the lens, a coloured one from the tree in the corner
        c = r.cam.mean(0)
        f = -B.mean(0)
        s = np.array((f[1], -f[0], 0))
        r.lamp("t_window", "AREA", "#FFFFFF", math.pi ** 2 * 9.0, at=c - f * 0.6 - s * 1.2 + UP * 1.4, to=c + f * 2.4, size=1.2, glossy=False)
        r.lamp("t_room", "AREA", "#FFFFFF", math.pi ** 2 * 4.0, at=c + f * 2.2 + s * 1.6 + UP * 1.5, to=c + f * 3.2, size=0.8, glossy=False)
