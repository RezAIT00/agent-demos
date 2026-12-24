"""09. How Marmalade moves on a tree: hop by hop from hero_path.CLIMB. Used by shots/SH080/hero.py and SH090.

A pull: crouch, jump, both paws catch the bough above (frame `catch`), the body swings under it, the feet kick, up over the edge (frame `up`).
A leap: crouch, off, one long stretched picture in the air, lands on `catch` with a deep give. Every move is fast (4 to 7 frames) and every perch is a short hold: that is the rhythm of the shot.
"""
import math

import numpy as np

from lib import hero_path as hp, motion as mo

CROUCH = {"body": (0, -0.02, -0.080), "hips": (26, 0, 0), "torso": (20, 0, 0), "neck": (-10, 0, 0), "head": (-22, 0, 0), "arms": (-46, 14, 0), "elbows": 36, "ears": (-22, 12, 0), "tail": (2, 0, -4)}
LAND = {"body": (0, 0.0, -0.072), "hips": (24, 0, 3), "torso": (18, 0, -5), "neck": (-6, 0, 0), "head": (-16, 0, 3), "arm.L": (30, 52, 0), "elbow.L": 40, "arm.R": (10, 70, 0), "elbow.R": 26, "grips": 0.0, "ears": (-14, 18, 0), "tail": (44, 0, 6)}
STRETCH = {"body": (0, 0.0, 0.01), "hips": (-6, 0, 0), "torso": (-10, 0, 0), "head": (-14, 0, 0), "legs": (-18, 5, 0), "knees": 22, "ankles": -44, "ears": (-20, 6, 0), "tail": (-14, 0, 0), "grips": 0.0}
HANG = {"body": (0, 0, 0.0), "hips": (-10, 0, 3), "torso": (-8, 0, -4), "head": (-12, 0, 4), "leg.L": (16, 10, 0), "knee.L": 34, "leg.R": (-14, 6, 0), "knee.R": 46, "ankles": -34, "ears": (0, 10, 0), "tail": (-10, 0, 2)}
OVER = {"body": (0, 0.02, 0.0), "hips": (34, 0, -6), "torso": (30, 0, 6), "neck": (-14, 0, 0), "head": (-26, 0, 0), "leg.L": (84, 14, 0), "knee.L": 104, "leg.R": (-8, 8, 0), "knee.R": 40, "ankles": -20, "ears": (-8, 10, 0), "tail": (36, 0, 6)}


def leap_pose(side):
    p = {"body": (0, 0, 0.0), "hips": (4, 0, 0), "torso": (-8, 0, 0), "head": (-10, 0, 0), "leg.L": (58, 8, 0), "knee.L": 70, "ankle.L": -14, "leg.R": (-44, 6, 0), "knee.R": 26, "ankle.R": -52, "arm.L": (20, 104, 0), "elbow.L": 20,
         "arm.R": (62, 64, 0), "elbow.R": 24, "grips": 0.0, "ears": (-26, 8, 0), "tail": (30, 0, 6)}
    return p if side > 0 else mo.mirror(p)


WIDE = 0.30                                                      # half the distance of the paws: the arms make a V, between them there is room for his head


def on_edge(P, k, up=0.02):
    """Where a wrist holds the bough: on its outer edge. k = +1 his left paw, -1 his right."""
    o = hp.outward(P)
    side = np.array((-o[1], o[0], 0.0))                        # he faces the trunk, so his left is ...
    yaw = math.atan2(-P[0], P[1])
    left = np.array((math.cos(yaw), math.sin(yaw), 0.0))
    s = left if abs(np.dot(left, side)) < 1e-6 else side * np.sign(np.dot(side, left))
    return P + o * 0.12 + s * WIDE * k + np.array((0, 0, up))


def _bump(F, f, up, down):
    """0 to 1 at frame f and back to 0, `up` frames before and `down` frames after."""
    return mo.smooth(np.where(F < f, 1 - (f - F) / up, 1 - (F - f) / down))


def perform(a, hops=None, looks=True, reach=(0.0, 0.0), climb=0.0, swing=0.0, count=0):
    """Adds feet, paws and poses of all hops to the Actor. The body path is hero_path's.
    reach: how far the paws swing out and forward (arm lengths) on their way up to the bough, so that they go round his jaw and not through it. climb: the paws slide apart while his head comes up between them.
    swing: degrees the arms open sideways as he takes off. count: hops already done, for left and right in turn."""
    a.has_ground = False
    hops = hops or hp.CLIMB
    prev_land = None
    for n, h in enumerate(hops):
        P = hp.perch(h.to)
        nxt = hops[n + 1] if n + 1 < len(hops) else None
        stay = (nxt.leave if nxt else a.last + 20) - h.up
        flip = 1 if (n + count) % 2 else -1
        if h.kind == "leap":
            a.pose(h.leave, CROUCH, move=max(3, min(5, h.leave - (hops[n - 1].up if n else h.leave - 5))), style="soft")
            a.air("LR", h.leave, h.catch, 2)
            a.pose(h.leave + (h.catch - h.leave) * 0.55, leap_pose(flip), move=(h.catch - h.leave) * 0.6, style="snap", overlap=0.3)
            _stand(a, h.catch, h.catch - h.leave)
            a.pose(h.catch + 2, LAND if flip > 0 else mo.mirror(LAND), move=3, style="snap", overlap=0.4)
        elif h.kind == "pull":
            a.pose(h.leave, CROUCH, move=max(3, min(5, h.leave - (hops[n - 1].up if n else h.leave - 5))), style="soft")
            a.air("LR", h.leave, h.up, 2)
            a.pose(h.catch, STRETCH, move=h.catch - h.leave, style="snap", overlap=0)
            for s, k, late in (("L", 1, 0), ("R", -1, 1 if flip > 0 else 0)):
                a.paw(s, h.catch + late, tuple(on_edge(P, k)), "world", move=h.catch - h.leave + late, style="snap", swivel=10)
                a.paw(s, h.up + 1 + late, (0, 0, 0), "free", move=3)
                a.tweak(h.catch + late, {f"grip.{s}": 0.9}, move=1, overlap=0)
                b, c = _bump(a.F, h.catch + late - 1.5, 2.5, 2.0), _bump(a.F, h.catch + 3.5, 3.0, 3.5)
                a.add(f"arm.{s}", np.stack([0 * b, swing * _bump(a.F, h.leave + 1, 2.0, 2.5), 0 * b], 1))
                a.sway(s, np.stack([reach[0] * b + climb * c, reach[1] * b, 0 * b], 1))
            a.pose(h.catch + 2, HANG if flip > 0 else mo.mirror(HANG), move=2, style="soft", overlap=0, keep=("grip.L", "grip.R"))
            a.pose(h.up - 3, OVER if flip > 0 else mo.mirror(OVER), move=max(3, h.up - h.catch - 5), style="soft", overlap=0, keep=("grip.L", "grip.R"))
            _stand(a, h.up, 4)
            a.pose(h.up + 2, mo.mix(LAND, {}, 0.45), move=4, style="soft", overlap=0.4)
        if looks and nxt is not None:
            Q = hp.perch(nxt.to)
            a.look(h.up - 1, tuple(Q + (0, 0, 0.3)), head=0.55, move=4, blink=False)


def _stand(a, f, move):
    for s in "LR":
        a._rooted(s)
        a._land(s, f, a.spot(s, f), a.yaw[a.i(f)] + mo.SIDE[s] * 10, move=move, lift=0.02, peel=30, strike=2)


def steady(a, f0, f1, sigma=0.0, blend=4.0, limit=0.30, bow=(0, 0, 0)):
    """The head stays, the body works under it (a cat that climbs): from f0 to f1 the middle of his head goes from where it is on f0 to where it is on f1 at a nearly even speed, and the body is carried along.
    sigma > 0 keeps this much of its own way (frames of smoothing). Feet and paws that hold something stay where they are. limit: metres the body may be moved.
    bow: how far (world, metres) the way swings out in the middle, round the edge of a bough. (Stands here and not in motion.py, or every shot of the film would have to be built again.)"""
    if not hasattr(a, "steadies"):
        a.steadies, look = [], a._look

        def both():
            look()
            for k in a.steadies:
                _steady(a, *k)
        a._look = both
    a.steadies.append((f0, f1, sigma, blend, limit, np.asarray(bow, float)))


def _steady(a, f0, f1, sigma, blend, limit, bow):
    M = a.W["head"]
    H = M[:, :3, 3] + 0.5 * a.B["head"]["len"] * M[:, :3, 1]
    i, j = a.i(f0), a.i(f1)
    t = np.linspace(0, 1, j - i + 1)[:, None]
    line = H[i] + (H[j] - H[i]) * (0.4 * t + 0.6 * mo.smooth(t)) + bow * 4 * t * (1 - t)
    if sigma > 0:
        line = line + mo.gauss(H[i:j + 1] - line, sigma) * mo.smooth(np.minimum(t, 1 - t) * (j - i) / max(blend, 1e-6))
    d = np.zeros_like(H)
    d[i:j + 1] = line - H[i:j + 1]
    n = np.linalg.norm(d, axis=1)
    if n.max() > limit:
        print(f"[climb] steady f{f0}-{f1} wants {100 * n.max():.0f} cm on f{a.F[int(n.argmax())]:.0f}, limit {100 * limit:.0f}")
    d = d * np.minimum(1.0, limit / np.maximum(n, 1e-6))[:, None]
    a.base, a.gaze = a.base + d, a.gaze + d
    a._object()
    a.W = {"root": a.O @ a.B["root"]["rest"]}
    a._torso()
