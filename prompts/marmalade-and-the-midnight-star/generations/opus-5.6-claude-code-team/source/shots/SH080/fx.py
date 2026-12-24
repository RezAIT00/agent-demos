"""07. SH080, The Climb: snow falls from every bough he lands on, the snowy bough (perch 10) gives way on f1585, he catches the candy cane on f1601; the lantern is the only warm light.
Ten large ornaments of mine (lib/fx_jewels.py) hang along his path. They do not glow: they live from his lantern and from a teal edge that reaches nothing else."""
import math

import bpy
import numpy as np
from mathutils import Vector

from core import anim
from core import world as W
from lib import fx_jewels as J
from lib import fx_make as M
from lib import fx_snow as S
from lib import hero_path as hp

A = M.A
BOUGH = A(W.perches()[9].pos) + A((-0.10, -0.04, 0.10))                             # the snow lies on top of perch 10


def bough(fx, objs):
    """perch10: bends, springs back past its rest and settles; its load of snow slides off and falls eight metres."""
    c = objs.get("CTRL_PRP_greattree")
    if c is not None and "perch10" in c:
        t = np.maximum(0, fx.F - 1585)
        v = np.where(t < 5, (t / 5.0) ** 1.4, 0.62 + 0.38 * np.exp(-(t - 5) / 11.0) * np.cos((t - 5) * 0.52))
        fx.bake(c, '["perch10"]', np.clip(np.where(fx.F < 1585, 0.0, v), 0, 1))
    r = np.random.default_rng(80)
    n = 2600
    out = A((-0.21, 0.98, 0))
    q = BOUGH + out * r.uniform(-0.5, 0.9, n)[:, None] + r.normal(0, 0.14, (n, 3)) * (1, 1, 0.4)
    b = 1586 + 9 * r.random(n) ** 1.6
    v = out * r.uniform(0.1, 0.9, n)[:, None] + r.normal(0, 0.25, (n, 3)) + A((0, 0, -0.4))
    k = np.ones(n, bool)
    if objs.get("CHR_marmalade") is not None:                                       # nothing falls between him and the lens while he slips and catches the cane
        k = fx.off_face(q, v, b, objs["CHR_marmalade"], range(1588, 1622, 2))
        print(f"[film] SH080: {int(k.sum())} of {n} grains stay out of his face")
    fx._pool("powder", q[k], v[k], b[k], r.uniform(26, 60, n)[k], (0.008 + 0.022 * r.random(n) ** 2)[k], -1e4)
    m = 260                                                                         # the load itself: lumps that break and tumble. No cloud: in the light of the lantern it hung over his head as a pink smudge (00)
    q = BOUGH + out * r.uniform(-0.4, 0.9, m)[:, None] + r.normal(0, 0.13, (m, 3)) * (1, 1, 0.4)
    b = 1586 + 7 * r.random(m) ** 1.5
    v = out * r.uniform(0.1, 0.8, m)[:, None] + r.normal(0, 0.30, (m, 3)) + A((0, 0, -0.5))
    k = np.ones(m, bool) if objs.get("CHR_marmalade") is None else fx.off_face(q, v, b, objs["CHR_marmalade"], range(1588, 1622, 2))
    fx._pool("clump", q[k], v[k], b[k], r.uniform(24, 46, m)[k], (0.016 + 0.050 * r.random(m) ** 2.5)[k], -1e4)
    fx.cue(1585, "branch_creak", tuple(BOUGH), 0.6)
    fx.cue(1587, "branch_snow", tuple(BOUGH), 0.9)


# kind, half width, middle, metres up to the bough, the frame on which the lens sees it best (it turns its face there), swings after he has passed.
# Places from assets/07/tools/hang.py: free air, a bough above, nothing of the tree inside, never before him, never within 0.3 m of any bone of his. Search again when the tree or the lens changes.
JEWELS = (("candy", 0.50, (6.09, -4.43, 3.24), 0.81, 1470, 0.0), ("bell", 0.50, (6.41, -1.87, 8.20), 1.45, 1508, 3.0), ("drop", 0.50, (6.57, 0.53, 9.80), 1.21, 1530, 0.0),
          ("reflector", 0.50, (6.41, 1.97, 10.60), 0.73, 1532, 3.5), ("star", 0.50, (3.69, 1.49, 13.64), 0.97, 1556, 0.0), ("icicle", 0.36, (1.29, 2.45, 17.00), 1.07, 1580, 0.0),
          ("house", 0.42, (-0.63, 2.93, 18.76), 1.03, 1634, 2.5), ("heart", 0.33, (-2.39, 1.49, 19.24), 1.39, 1641, 0.0), ("flakes", 0.46, (-2.39, 0.53, 20.52), 0.68, 1651, 2.0),
          ("cone", 0.25, (1.45, 0.21, 23.08), 1.29, 1671, 0.0))          # the cone was as big as he is and took the eye from him (00, f1671)


def jewels(fx):
    r = np.random.default_rng(808)
    only = bpy.data.collections.new("FX_only_jewels")
    way = hp.track("pos", fx.a, fx.b, 0, "SH080")
    for kind, rad, at, rope, best, swing in JEWELS:
        eye = A(fx.cam(best).translation) - A(at)
        turn = math.degrees(math.atan2(eye[1], eye[0])) + (0 if kind == "reflector" else 90)
        e, ob = J.hang(kind, fx.col, at, rad, rope, turn + r.uniform(-9, 9))
        only.objects.link(ob)
        w = math.sqrt(9.81 / rope) / 24                                              # a real pendulum: the longer the ribbon, the slower
        air = 0.35 * np.sin(fx.F * w * 0.31 + r.uniform(0, 6)) + 0.20 * np.sin(fx.F * w * 0.53 + r.uniform(0, 6))
        d = np.linalg.norm(way - A(at), axis=1)
        i = int(d.argmin())
        t = np.maximum(0, fx.F - (fx.a + i) - 2)
        go = swing * np.exp(-t / 34.0) * np.sin(t * w)
        side = way[min(i + 3, len(way) - 1)] - way[max(i - 3, 0)]
        side = side[:2] / max(np.linalg.norm(side[:2]), 1e-6)                        # it swings the way he went
        fx.bake(e, "rotation_euler", np.radians(np.stack([air - side[1] * go, 0.6 * air + side[0] * go, 0 * go], 1)))
    lamp = fx.light("jewel_edge", "#19D9C6", 0.1, kind="SUN", shadow=False)
    lamp.data.energy = 1.5
    lamp.light_linking.receiver_collection = only
    E, last = [], None
    for f in fx.F:                                                                   # always from behind them, a little from the upper left, whatever way the lens turns
        q = (fx.cam(int(f)).to_3x3() @ Vector((0.62, -0.62, 1.0))).to_track_quat("-Z", "Y").to_euler()
        if last is not None:
            q.make_compatible(last)
        last = q
        E.append(tuple(q))
    fx.bake(lamp, "rotation_euler", np.array(E))


def weather_on_him(fx, rig):
    """03's wish (07-from-03-weather-on-him.md): the tree snows on him. A dusting on hat and shoulders from the landing before f1536, more when the bough gives way over him, gone where he
    throws himself upwards. Loose patches, not the load of SH020."""
    hat, body = dict(parts=("hat",)), dict(parts=("coat", "scarf"), bone="chest")
    a, b = S.Skin(rig, 1537, **hat), S.Skin(rig, 1537, **body)
    fx.lies_on(rig, "hat_1", a, S.dusting(a, (-0.17, 0.17, -0.15, 0.17), 60, (0.004, 0.012), low=1.08, seed=1), 1533, 1602, seed=1)
    fx.lies_on(rig, "neck_1", b, S.dusting(b, (-0.17, 0.17, -0.17, 0.17), 70, (0.004, 0.011), low=0.56, seed=2), 1534, 1601, "chest", seed=2)
    c, d = S.Skin(rig, 1594, **hat), S.Skin(rig, 1594, **body)
    fx.lies_on(rig, "hat_2", c, S.dusting(c, (-0.17, 0.17, -0.15, 0.17), 90, (0.006, 0.018), bare=0.30, low=1.08, seed=3), 1590, 1631, seed=3)
    fx.lies_on(rig, "neck_2", d, S.dusting(d, (-0.17, 0.17, -0.17, 0.17), 80, (0.005, 0.015), bare=0.34, low=0.56, seed=4), 1591, 1645, "chest", seed=4)


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    bough(fx, objs)
    if objs.get("CHR_marmalade") is not None:
        weather_on_him(fx, objs["CHR_marmalade"])
    jewels(fx)
    from core import cues
    for c in [c for c in cues._list if c["name"].startswith(("land", "jump", "branch_land")) and any(c["pos"])]:
        r = np.random.default_rng(int(c["frame"]))                                  # each landing shakes a little curtain of snow out of the bough
        n = 90
        q = A(c["pos"]) + r.normal(0, 0.28, (n, 3)) * (1, 1, 0.15) + A((0, 0, -0.08))
        fx._pool("powder", q, r.normal(0, 0.14, (n, 3)), c["frame"] + 7 * r.random(n) ** 1.5, r.uniform(22, 44, n), 0.005 + 0.010 * r.random(n) ** 2, -1e4)
    fx.snow(clear=0.10)
    # no breath in this shot: he moves on and the puff stays behind as a white ball. A breath stays only if the lens sees it free of face, body and prop all its life and near its mouth while it is dense (00, 23 Dec 10:01 and 10:24)
    fx.finish()
    fx.out_of("lantern", [o for o in fx.col.objects if o.name.startswith(("FX_powder", "FX_clumps"))])          # blue-white against the night, not pink crumbs over his head (00)
