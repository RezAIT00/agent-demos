"""02. What the light of the dark act (SH060 to SH090) has in common: one small warm flame, one thin blue edge, and a night in blue, teal and violet instead of black.
Levels are brightness on white, as in lib/dp_light.py. The numbers come from light layers mixed offline: assets/02/light/t_dark.py, r_dark.py, r_SH090.py, review/lookdev/dev/mixoff.py."""
import math

import bpy
import numpy as np

from core import anim, lamps
from lib import dp_light as L, hero_path as hp

WARM, EDGE = "#FFC48A", "#5AB0F0"                                 # the flame on a face: paler than the flame itself, or his muzzle turns orange. The edge: bluer than teal, which is green speckle on orange fur
UP = np.array((0, 0, 1.0))


def keys(F, *k):
    """Values per frame, eased between (frame, value) pairs: no lamp starts or stops with a jerk."""
    out = np.full(len(F), float(k[0][1]))
    for (a, x), (b, y) in zip(k, k[1:]):
        t = np.clip((F - a) / max(b - a, 1), 0, 1)
        out += (y - x) * t * t * (3 - 2 * t)
    return out


def night(r, k=1.0, fade=None):
    """The night sky as light: violet from above and from the west, teal from the north, blue from the east."""
    r.sky_fill(k, 0.10, 0.08, 0.07, 0.07, 0.10, colours=("#6C5CFF", "#3FD8D0", "#4CC8E8", "#8A86FF", "#9A62FF"), fade=fade)


def aurora(r, *k):
    """Amount of the aurora in this shot, [(frame, amount), ...]. A key on EVERY frame: core/defaults.py has already set one every 24 frames (0 in the dark act), and two keys at the ends of the shot leave those in between."""
    F = np.arange(r.shot.first, r.shot.last + 1)
    anim.ctrl("ENV_sky", "aurora", [(int(f), float(v)) for f, v in zip(F, np.interp(F, [q[0] for q in k], [q[1] for q in k]))], "LINEAR")


def lantern(r, watts, sigma=3, at=(0, 0.10, 0.05), size=0.05, shadow=True, colour="#FF9A3C", but=()):
    """The flame on the world (snow, boughs, coats). 07's lamp inside the lantern keeps to its glass (agreed 22 Dec, 20:30), and this one does not fill the glass with orange. watts: a number or one per frame. but: ids it leaves alone, because they stand too close to it."""
    F = np.arange(r.shot.first, r.shot.last + 1)
    o = r.lamp("lantern", "POINT", colour, watts * (1 + 0.04 * np.sin(F * 0.9) + 0.03 * np.sin(F * 2.3)), at=hp.track("lantern", r.shot.first, r.shot.last, sigma) + np.array(at), size=size, shadow=shadow)
    if not shadow:
        lamps.aim_only(o)                                          # else a share of its light is lost in the lantern around it, another share in every frame (01, 22 Dec, 22:02)
    if "PRP_handlantern" in r.objs:
        o.light_linking.receiver_collection = r.all_but(["PRP_handlantern", *but])
        c = r.objs.get("CTRL_PRP_handlantern")
        if c is not None and "world" in c:
            c["world"] = 0.0
    return o


def his_lantern(r, level, who="CHR_marmalade", away=0.9, colour="#FFB866", size=0.35, sigma=5):
    """The lantern on himself, for the poses in which it hangs close to him: from the same side, but `away` metres further out. The flame itself is a hand's breadth from tail, paw or scarf, and burns that place out to a
    white and yellow streak long before his face has enough (SH080 f1594 "his tail is on fire", SH060 f1274 the pink scarf; 00, 22 Dec, 22:40). Then the lamp at the flame must leave him alone: lantern(..., but=["CHR_marmalade"]).
    level: brightness on white at his head, a number or one per frame."""
    n = r.shot.length
    P, Q = (hp.track(w, r.shot.first, r.shot.last, sigma) for w in ("head", "lantern"))
    v = Q - P
    d = np.maximum(np.linalg.norm(v, axis=1), 0.05)[:, None]
    at = Q + v / d * away
    o = r.lamp("lantern_" + who.split("_", 1)[-1], "POINT", colour, np.ones(n) * level * 4 * math.pi ** 2 * ((at - P) ** 2).sum(1), at=at, size=size, shadow=False, only=who, glossy=False)
    return lamps.aim_only(o)


def spare(r, who="CHR_marmalade", names=("sky_top", "sky_west")):
    """The violet part of the night sky leaves him alone. Where his own muzzle or lid shades the flame it was the only light left, and on white it looks like a stain (SH070 f1409)."""
    for n in names:
        bpy.data.objects[f"L8_{n}"].light_linking.receiver_collection = r.all_but([who] if isinstance(who, str) else who)


def scarf(r, at, level, who="CHR_marmalade", lamps_off=("flame_marmalade", "low_marmalade", "lantern"), sigma=6):
    """Red wool a hand's breadth from the flame gets more light than his face and turns to flat pink (SH060 f1274: 0.85 on the scarf, 0.2 on the hat, which is a good red). So the lamps for his face leave the scarf alone and it has a
    small one from the side of the lantern, which draws the folds. at: his head, one row per frame; level: brightness on white, about 0.35. Call it after lantern() and person()."""
    S = [o for o in r.objs[who].children_recursive if o.type in ("MESH", "CURVES", "CURVE") and "scarf" in o.name]
    assert S, "no scarf on " + who
    rest = bpy.data.collections.new(f"L8_LINK_{who}_no_scarf")
    for o in r.objs[who].children_recursive:
        if o.type in ("MESH", "CURVES", "CURVE") and o not in S:
            rest.objects.link(o)
    for n in lamps_off:
        o = bpy.data.objects[f"L8_{n}"]
        c = o.light_linking.receiver_collection
        if c is not None and len(c.children):                       # a list "all but ...": the scarf goes to the excluded ones
            for q in S:
                if q.name not in c.children[0].objects:
                    c.children[0].objects.link(q)
        else:
            o.light_linking.receiver_collection = rest
    own = bpy.data.collections.new(f"L8_LINK_{who}_scarf")
    for q in S:
        own.objects.link(q)
    P = np.asarray(at, float) - (0, 0, 0.30)
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    v = (hp.track("lantern", r.shot.first, r.shot.last, sigma) - P) * (1, 1, 0)
    v /= np.maximum(np.linalg.norm(v, axis=1), 0.05)[:, None]
    off = v * 0.85 + b * 0.35 + UP * 0.10
    o = r.lamp("scarf_" + who.split("_", 1)[-1], "AREA", WARM, np.ones(len(P)) * level * math.pi ** 2 * (off ** 2).sum(1), at=P + off, to=P, size=0.16, glossy=False)
    o.light_linking.receiver_collection = own
    return o


def eye_flame(r, at, to, level, who="CHR_marmalade", size=(0.09, 0.20), colour="#FFB04A"):
    """A flame in his pupils: an upright light that only the mirror of his eyes sees; it lights nothing. at: where the mirror needs it (work it out from gaze and lens, build/tmp02/eyes.py), to: between his eyes.
    level: brightness of the flame itself, about 100; the cornea throws back 3 in 100. A number or one per frame."""
    a, b = np.asarray(at, float), np.asarray(to, float)
    o = r.lamp("eyeflame_" + who.split("_", 1)[-1], "AREA", colour, np.ones(r.shot.length) * level * math.pi ** 2 / 4 * size[0] * size[1], at=a, to=b, size=size[0])
    o.data.shape, o.data.size, o.data.size_y = "ELLIPSE", size[0], size[1]
    o.visible_diffuse = o.visible_transmission = o.visible_volume_scatter = o.visible_camera = False
    c = bpy.data.collections.new("L8_LINK_eyes_" + who)
    for ob in r.objs[who].children_recursive:
        if ob.type == "MESH" and ob.name.endswith("_eyes"):
            c.objects.link(ob)
    assert len(c.objects) == 1, "03 has renamed his eyes"
    o.light_linking.receiver_collection = c
    return o


def person(r, who, at, flame=0.6, low=0.25, left=0.3, right=0.7, top=0.8, front=0.05, warm=WARM, edge=EDGE, sigma=6):
    """The flame on one face: a soft lamp that stays 0.9 m from the face on the side of the lantern, so it goes with the lantern and still cannot pump when he swings it. low: from clearly below, on muzzle and chin.
    left, right (of the picture), top: the edges. front: a breath of sky from our side. Each a number or one value per frame. All of them reach only `who`."""
    P = np.asarray(at, float)
    n = len(P)
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
    v = hp.track("lantern", r.shot.first, r.shot.last, sigma) - P
    v /= np.maximum(np.linalg.norm(v, axis=1), 0.05)[:, None]
    tag = who.split("_", 1)[-1]
    for name, level, colour, off, size in (("flame", flame, warm, v * 0.9 + b * 0.55, 0.45), ("low", low, warm, b * 1.0 - UP * 0.75, 0.7), ("left", left, edge, -b * 1.5 - s * 1.5 + UP * 0.9, 0.45),
                                           ("right", right, edge, -b * 1.5 + s * 1.5 + UP * 0.9, 0.45), ("top", top, "#6F9CFF", -b * 1.4 + UP * 1.9, 0.7), ("front", front, "#8FA8FF", b * 2.6 + UP * 0.5, 2.6)):
        level = np.ones(n) * level
        if level.max() > 0:
            r.lamp(f"{name}_{tag}", "AREA", colour, level * math.pi ** 2 * (off ** 2).sum(1), at=P + off, to=P, size=size, only=who, glossy=False)
