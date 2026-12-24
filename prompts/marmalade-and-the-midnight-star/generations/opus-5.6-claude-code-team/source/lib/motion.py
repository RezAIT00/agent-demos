"""THE MOTION LIBRARY (owner 09). Acting for every biped of the film: poses, holds, walks, skips, waltzes, looks, breath, blinks, springs.

It works like an animator, not like a spline: you say which POSE is reached on which FRAME and how the move feels. Between two poses
nothing moves except breath, so the holds are hard and the moves are fast. Everything is computed with numpy and baked on ones at the end.

    from lib import motion as mo

    def apply(shot, scene, objs):
        a = mo.Actor(objs["CHR_pip"], shot.first, shot.last, seed=3, pos=(1, -14, 0), yaw=180)       # yaw 0 faces -Y (south), 90 faces +X (east)
        a.pose(700, mo.POSES["crouch"], move=5, style="pop")             # whole body, reached ON frame 700; everything not named goes back to standing
        a.tweak(720, {"arm.R": (0, 95, 0), "elbow.R": 60}, move=6)       # only these joints change, the rest stays as it is
        a.look(690, (0, 0, 25), head=0.7)                                # eyes jump first, the head follows, a blink on a big turn
        a.mood(700, "delighted");  a.face(720, smile=0.4)                # whole face / only these shapes
        a.alive()                                                        # breath, tiny shifts, blinks every 2-4 s
        a.finish()                                                       # springs (tail, ears, scarf, hat), foot locks, bake. Always last

ONE-LINERS (they call finish themselves, and take the same keywords)
    mo.idle(rig, first, last, pos=(2, -15, 0), yaw=180, seed=7, mood="content", look=(0, 0, 20))
    mo.walk(rig, first, last, mo.path([(625, (0, -50)), (816, (0, -30))]), gait="walk", cycle=24)    also "skip", "run", "tiptoe", "trudge", "march", "waddle"
    mo.waltz(lead, follow, first, last, centre=fn(frame)->(x, y), turn=180)     a couple in 3/4: down on beat 1, up on 2 and 3, one half turn a bar
    v = mo.crowd(i)                                      v.delay, v.tempo, v.energy, v.phase, v.seed, v.mood: nobody is in unison
    mo.stagger(frames, i, spread=10)                     a beat everyone reacts to, each a little later or earlier

THE JOINTS (left and right take the SAME numbers: + is always forward, outward or up)
    body (left, forward, up) in heights of the character. hips spine torso chest neck head: (bend forward, turn to his left, lean to his left)
    arm.L (swing forward, raise sideways, twist)   elbow.L bend   wrist.L (curl to the palm, side, twist)   grip.L 0-1   index.L 0-1 thumb.L 0-1 (stick out of the fist)
    shoulder.L (forward, up)   leg.L (swing forward, outward, twist)   knee.L bend   ankle.L toes up    (legs only count while the foot is in the `air`)
    ears or ear.L (forward, outward, twist)   tail (lift, to his left, curl per bone)   tail_tip (lift, left)   hat (forward, left)   jaw open   squash (+ taller, - flatter)
    Any bone name of the rig works too: raw degrees in the bone's own axes.
    mo.mirror(pose) swaps left and right.  mo.mix(a, b, 0.5) blends.  mo.plus(a, b) adds.

PAWS THAT TOUCH THINGS: a.paw("R", frame, at, space, move=6)
    space "chest": at = (outward, forward, up) from the shoulder, in arm lengths: (0, 0.95, 0) is stretched straight forward
    space "head":  at = (outward, forward, up) from the middle of the head, in head radii: (0.2, 1.15, -0.4) is in front of the mouth
    space "hips":  the same from the hips, in arm lengths.   space "world": metres, or a function of the frame, or a Track of somebody else.   space "free": back to the pose
    swivel=30 lifts the elbow outward. If the target is out of reach the arm points at it.

FEET stand still until you move them. a.step("L", frame, to=(out, forward) in metres from the body, yaw=, move=8)   a.stand(frame) puts both under him
    a.jump(f0, f1, height, to=(x, y), legs={...})        a.air("LR", f0, f1)  gives the legs to leg./knee./ankle. of the pose (kicks, sitting, falling)
    a.travel(f0, f1, fn)  moves the body without walking (sledge, ice, being carried); fn(frame) -> (x, y) or (x, y, z).   a.turn(frame, yaw, move=10)
    a.ride(f0, f1)  the feet travel with the body (skates, sledge, running on the spot); place them with a.foot("L", frame, to=(out, forward, up), toe=, heel=, move=)
    a.skate(f0, f1, [(frame, "L"), (frame, "R")])  pushes and glides on the ice.   a.foot_track("L", f0, f1, fn, firm=True)  your own world path fn(frame) -> (pos, yaw, pitch)
    Feet use world.ground_z. A stretched leg lifts its heel, then lowers the hips: knees never pop.

STYLES of a move: "pop" (small wind-up, overshoot, settle), "snap" (fast, overshoot), "soft", "float" (no overshoot at all), "heavy", "slam" (accelerates into a stop), "linear"
    Bigger wind-up or overshoot for one move: a.pose(..., style=dict(mo.STYLES["pop"], dip=0.3, antic=6))

LAYERS: a.add("head", fn_or_array, f0, f1, fade=6)       adds (x, y, z) on top of the pose, for shivers, sobs, nods
    a.wave("R", f0, f1)  a.clap(f0, f1)  a.cheer(f0, f1)  a.nod(f)  a.shake_head(f0, f1)  a.shiver(f0, f1)  a.hops(f0, n, every)  a.laugh(f0, f1)
SPRINGS: set a.spring["tail"]["stiff"] = 1.5 to change one chain, a.wind(f0, f1, (x, y, z), gust=0.5) in m/s.
A HAND THAT WAVES: a.sway("L", (n, 3) offsets) moves the paw on top of its targets, a.open_palm("L", f0, f1, to=lens, up=directions) shows the palm.  finger_a_01.L takes raw degrees through a.add
AFTERWARDS: a.where("hand.R") is a Track: t(frame) -> (x, y, z); hand it to somebody else's paw, look or carry.
    a.carry(lantern, "R")  hangs a thing from a paw and lets it swing (call before finish).   a.stick(pole, "R", direction=fn, slide=, touch=[...])  a stick held in a paw.

Costs about 0.2 s for a crowd member and 1.5 s for the hero in 200 frames. mo.Actor(..., detail=0) skips scarf and hat springs, for distant crowd.
"""
import json
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

from core import anim, rig_core, world

SIDE = {"L": 1.0, "R": -1.0}
EYE_SIDE, EYE_DOWN, EYE_UP = 34.0, 24.0, 30.0          # degrees an eye turns in the head before the pupil disappears
PRE, POST = 30, 2                  # frames computed before the shot, so that springs and steps are already running, and after it, for motion blur


# ====================================================================================================== small mathematics
def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def smoother(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * t * (t * (6 * t - 15) + 10)


#                 antic: frames of wind-up, dip: how far back, over: overshoot, settle: frames, bias <1 leaves fast, >1 arrives fast, creep: keeps sinking in
STYLES = {
    "pop": dict(antic=3, dip=0.10, over=0.12, settle=9, bias=0.75, creep=0.03),
    "snap": dict(antic=1, dip=0.04, over=0.18, settle=8, bias=0.60, creep=0.0),
    "soft": dict(antic=0, dip=0.0, over=0.025, settle=12, bias=0.95, creep=0.04),
    "float": dict(antic=0, dip=0.0, over=0.0, settle=0, bias=1.0, creep=0.0),
    "heavy": dict(antic=7, dip=0.14, over=0.05, settle=16, bias=1.25, creep=0.04),
    "slam": dict(antic=0, dip=0.0, over=-0.12, settle=8, bias=2.2, creep=0.0, hit=True),
    "linear": dict(antic=0, dip=0.0, over=0.0, settle=0, bias=1.0, creep=0.0, line=True),
}


def step_curve(t, move, style="pop"):
    """0 before the move, 1 after it. t: frames relative to the arrival (0 = the pose is reached). The heart of the library."""
    s = STYLES[style] if isinstance(style, str) else style
    t = np.asarray(t, float)
    move = max(0.5, float(move))
    antic = s["antic"] * min(1.5, max(0.5, move / 7)) if s["antic"] else 0.0
    dip, over, creep = s["dip"], s["over"], s.get("creep", 0.0)
    out = np.zeros_like(t)
    if antic:
        q = (t + move + antic) / antic
        k = (q > 0) & (q < 1)
        out[k] = -dip * smooth(q[k])
    q = (t + move) / move
    k = (q >= 0) & (t < 0)
    if s.get("line"):
        main = q[k]
    elif s.get("hit"):
        main = q[k] ** s["bias"]
    else:
        main = smooth(q[k] ** s["bias"])
    top = 1.0 if s.get("hit") else 1.0 + over
    out[k] = -dip + (top + dip) * main
    k = t >= 0
    settle = s["settle"]
    if settle:
        u = np.clip(t[k] / settle, 0, 1)
        if s.get("hit"):                                        # bounces back from the stop
            out[k] = 1.0 + over * np.sin(math.pi * np.minimum(1, u * 1.6)) * (1 - u)
        else:
            out[k] = 1.0 + over * (1 - smooth(u)) * np.cos(1.5 * math.pi * u)
    else:
        out[k] = 1.0
    if creep:
        full = np.where(t > 0, 1 - np.exp(-np.maximum(t, 0) / 18.0), 0.0)
        out = out * (1 - creep) + creep * full
    return out


def rot_mats(deg):
    """(N, 3) degrees, Blender XYZ euler -> (N, 3, 3)"""
    a = np.radians(np.asarray(deg, float))
    cx, cy, cz = np.cos(a).T
    sx, sy, sz = np.sin(a).T
    R = np.empty((len(a), 3, 3))
    R[:, 0, 0], R[:, 0, 1], R[:, 0, 2] = cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx
    R[:, 1, 0], R[:, 1, 1], R[:, 1, 2] = sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx
    R[:, 2, 0], R[:, 2, 1], R[:, 2, 2] = -sy, cy * sx, cy * cx
    return R


def mats_to_euler(R):
    """(N, 3, 3) -> (N, 3) radians, XYZ euler, without jumps from frame to frame."""
    R = R / np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-9)
    y = np.arcsin(np.clip(-R[:, 2, 0], -1, 1))
    x = np.arctan2(R[:, 2, 1], R[:, 2, 2])
    z = np.arctan2(R[:, 1, 0], R[:, 0, 0])
    a = np.stack([x, y, z], 1)
    b = np.stack([x + math.pi, math.pi - y, z + math.pi], 1)
    out = np.empty_like(a)
    tau = 2 * math.pi
    prev = np.zeros(3)
    for i in range(len(a)):
        p = a[i] + tau * np.round((prev - a[i]) / tau)
        q = b[i] + tau * np.round((prev - b[i]) / tau)
        prev = p if np.abs(p - prev).sum() <= np.abs(q - prev).sum() else q
        out[i] = prev
    return out


def to4(R, p):
    M = np.zeros((len(R), 4, 4))
    M[:, :3, :3], M[:, :3, 3], M[:, 3, 3] = R, p, 1
    return M


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def gauss(x, sigma):
    """Smooth along the first axis, ends held."""
    if sigma <= 0:
        return np.asarray(x, float)
    r = int(3 * sigma + 1)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    x = np.asarray(x, float)
    p = np.concatenate([np.repeat(x[:1], r, 0), x, np.repeat(x[-1:], r, 0)])
    if x.ndim == 1:
        return np.convolve(p, k, "valid")
    return np.stack([np.convolve(p[:, i], k, "valid") for i in range(x.shape[1])], 1)


def envelope(x, grow, sigma):
    """A smooth curve that stays above x."""
    n = len(x)
    m = np.array([x[max(0, i - grow):min(n, i + grow + 1)].max() for i in range(n)])
    return np.maximum(gauss(m, sigma), x)


def wobble(F, period, seed, n=3):
    """Smooth endless noise, about -1 to 1, n columns."""
    r = random.Random(seed * 7919 + 17)
    out = []
    for _ in range(n):
        v = sum(a * np.sin(2 * math.pi * np.asarray(F, float) / (period * k * r.uniform(0.85, 1.2)) + r.uniform(0, 6.28)) for a, k in ((0.6, 1.0), (0.35, 0.53), (0.2, 0.31)))
        out.append(v)
    return np.stack(out, 1) if n > 1 else out[0]


class Track:
    """World positions over time that anybody may follow: track(frame) -> (x, y, z)."""

    def __init__(self, first, values):
        self.first, self.v = first, np.asarray(values, float)

    def __call__(self, f):
        k = min(max(f - self.first, 0), len(self.v) - 1)
        i = min(int(k), len(self.v) - 2) if len(self.v) > 1 else 0
        t = k - i
        return self.v[i] if len(self.v) == 1 else self.v[i] * (1 - t) + self.v[i + 1] * t

    def shifted(self, off):
        return Track(self.first, self.v + np.asarray(off, float))


# ====================================================================================================== paths
def path(points, tight=0.0):
    """Smooth way through [(frame, (x, y)) or (frame, (x, y, z)), ...]. Constant speed is kept where the points say so; repeat a point to stop."""
    f = np.array([p[0] for p in points], float)
    v = np.array([p[1] for p in points], float)
    if len(f) == 1:
        return lambda q: v[0]
    d = np.diff(v, axis=0) / np.diff(f)[:, None]
    m = np.empty_like(v)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(f) - 1):
        a, b = d[i - 1], d[i]
        if min(np.linalg.norm(a), np.linalg.norm(b)) < 1e-9:
            m[i] = 0
        else:
            w = (f[i] - f[i - 1]) / (f[i + 1] - f[i - 1])
            m[i] = (a * (1 - w) + b * w) * (1 - tight)

    def at(q):
        i = int(np.clip(np.searchsorted(f, q, side="right") - 1, 0, len(f) - 2))
        h = f[i + 1] - f[i]
        t = (q - f[i]) / h
        if t < 0:
            return v[0] + m[0] * (q - f[0])
        if t > 1:
            return v[-1] + m[-1] * (q - f[-1])
        return ((2 * t ** 3 - 3 * t ** 2 + 1) * v[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (-2 * t ** 3 + 3 * t ** 2) * v[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1])
    return at


def along(shape, f0, f1, ease=False):
    """Turn a shape t (0-1) -> (x, y), such as core.basic_motion.line or circle, into a path over frames."""
    def at(f):
        t = (f - f0) / (f1 - f0)
        return np.array(shape(float(smooth(t)) if ease else t), float)
    return at


def ring(centre, radius, a0, a1, f0, f1):
    """Round a circle at one speed. Angles in degrees, 0 = south of the centre, counted towards east."""
    def at(f):
        a = math.radians(a0 + (a1 - a0) * (f - f0) / (f1 - f0))
        return np.array((centre[0] + radius * math.sin(a), centre[1] - radius * math.cos(a)))
    return at


# ====================================================================================================== poses and faces
def _v3(v):
    if hasattr(v, "__len__"):
        t = tuple(float(x) for x in v)
        return np.array(t + (0.0,) * (3 - len(t)))
    return np.array((float(v), 0.0, 0.0))


_FLIP = {"body": (-1, 1, 1), "hips": (1, -1, -1), "spine": (1, -1, -1), "torso": (1, -1, -1), "chest": (1, -1, -1), "neck": (1, -1, -1), "head": (1, -1, -1), "tail": (1, -1, 1),
         "tail_tip": (1, -1, 1), "hat": (1, -1, 1)}


def mirror(pose):
    """The same pose with left and right swapped."""
    out = {}
    for k, v in pose.items():
        if k.endswith((".L", ".R")):
            out[k[:-1] + ("R" if k[-1] == "L" else "L")] = v
        else:
            out[k] = tuple(_v3(v) * np.array(_FLIP.get(k, (1, 1, 1))))
    return out


def _both(pose):
    """'arms' and 'ears' style names -> .L and .R"""
    out = {}
    for k, v in pose.items():
        base = {"arms": "arm", "ears": "ear", "elbows": "elbow", "wrists": "wrist", "grips": "grip", "shoulders": "shoulder", "legs": "leg", "knees": "knee", "ankles": "ankle"}.get(k)
        if base:
            out[f"{base}.L"], out[f"{base}.R"] = v, v
    for k, v in pose.items():
        if k not in ("arms", "ears", "elbows", "wrists", "grips", "shoulders", "legs", "knees", "ankles"):
            out[k] = v
    return out


def mix(a, b, t=0.5):
    a, b = _both(a), _both(b)
    return {k: tuple(_v3(a.get(k, STAND.get(k, 0))) * (1 - t) + _v3(b.get(k, STAND.get(k, 0))) * t) for k in set(a) | set(b)}


def plus(a, b):
    a, b = _both(a), _both(b)
    return {k: tuple(_v3(a.get(k, STAND.get(k, 0) if k in b else 0)) + _v3(b.get(k, 0))) for k in set(a) | set(b)}


STAND = {"body": (0, 0, -0.012), "arm.L": (4, -27, 0), "arm.R": (4, -27, 0), "elbow.L": 20, "elbow.R": 24, "wrist.L": (8, 0, 0), "wrist.R": (8, 0, 0), "grip.L": 0.25, "grip.R": 0.25}

# Clear line of action, hips and shoulders tilted against each other, arms never the same.
POSES = {
    "stand": {},
    "relaxed": {"body": (0.022, 0, -0.016), "hips": (0, 4, 5), "torso": (-2, -4, -7), "head": (2, 3, 5), "arm.L": (2, -28, 0), "arm.R": (9, -24, 0), "elbow.R": 38, "tail": (8, 10, 3)},
    "proud": {"body": (0.012, 0.012, -0.004), "hips": (-6, 5, 4), "torso": (-13, -4, -5), "neck": (4, 0, 0), "head": (-5, 6, 4), "arm.L": (-14, -20, 0), "elbow.L": 34, "arm.R": (10, -22, 0),
              "elbow.R": 60, "ears": (6, -4, 0), "tail": (26, 8, 6)},
    "hands_on_hips": {"hips": (-3, 6, 6), "torso": (-9, -3, -7), "head": (0, 4, 5), "arms": (-22, 12, 20), "elbows": 98, "wrists": (20, 0, 0), "grips": 0.6, "tail": (22, -14, 5)},
    "crouch": {"body": (0, -0.03, -0.085), "hips": (24, 0, 0), "torso": (22, 0, 0), "neck": (-14, 0, 0), "head": (-18, 0, 0), "arms": (-28, -18, 0), "elbows": 58, "ears": (-28, 14, 0),
               "tail": (-8, 0, -4)},
    "stretch_up": {"body": (0, 0.012, 0.01), "hips": (-6, 0, 0), "torso": (-14, 0, 0), "head": (-14, 0, 0), "arms": (14, 112, 0), "elbows": 14, "grips": 0.0, "ears": (8, 8, 0), "tail": (20, 0, 5)},
    "reach_up.R": {"body": (-0.02, 0.01, 0.006), "hips": (-3, -8, 6), "torso": (-12, 8, 12), "head": (-22, -10, -4), "arm.R": (18, 118, 0), "elbow.R": 8, "grip.R": 0.0, "arm.L": (-18, -14, 0),
                   "elbow.L": 30, "tail": (24, 16, 4)},
    "shy": {"body": (0.012, -0.01, -0.03), "hips": (6, -6, -4), "torso": (10, -5, 6), "head": (12, -10, 8), "arm.L": (34, -24, 0), "elbow.L": 92, "arm.R": (30, -26, 0), "elbow.R": 84, "ears": (-18, 22, 0),
            "tail": (-10, -26, 8)},
    "sad": {"body": (0, -0.006, -0.038), "hips": (6, 0, 2), "torso": (16, 0, -3), "neck": (10, 0, 0), "head": (14, 0, 4), "shoulders": (14, -14, 0), "arms": (7, -31, 0), "elbows": 10, "wrists": (2, 0, 0),
            "ears": (-34, 42, 0), "tail": (-26, 6, -8), "tail_tip": (12, 10)},
    "startled": {"body": (0, -0.05, -0.02), "hips": (-10, 0, 0), "torso": (-18, 0, 0), "neck": (6, 0, 0), "head": (2, 0, 0), "shoulders": (0, 16, 0), "arm.L": (22, 40, 0), "elbow.L": 74, "arm.R": (30, 26, 0),
                 "elbow.R": 88, "grips": 0.0, "ears": (12, -10, 0), "tail": (52, 0, -6)},
    "awe": {"body": (0, -0.02, -0.016), "hips": (-4, 0, 3), "torso": (-13, 0, -3), "neck": (-12, 0, 0), "head": (-16, 0, 3), "arm.L": (8, -26, 0), "elbow.L": 18, "arm.R": (16, -24, 0), "elbow.R": 44,
            "ears": (4, 2, 0), "tail": (-14, 8, 6)},
    "bow": {"body": (0, -0.055, -0.045), "hips": (30, 0, 0), "torso": (34, 0, 0), "neck": (4, 0, 0), "head": (10, 0, 6), "arm.R": (34, -14, 0), "elbow.R": 96, "arm.L": (-34, 34, 0), "elbow.L": 16, "grip.L": 0.0,
            "tail": (44, 14, 4), "ears": (-10, 10, 0)},
    "cheer": {"body": (0, 0, -0.002), "hips": (-6, 0, 5), "torso": (-14, 0, -7), "head": (-14, 6, 6), "arm.L": (12, 118, 0), "elbow.L": 18, "arm.R": (20, 92, 0), "elbow.R": 52, "grips": 0.9, "ears": (8, 6, 0),
              "tail": (34, 0, 4)},
    "point.R": {"body": (-0.02, 0.02, -0.02), "hips": (2, -12, 4), "torso": (-2, 14, 5), "head": (-4, -8, -4), "arm.R": (86, 4, 0), "elbow.R": 6, "grip.R": 1.0, "index.R": 1.0, "arm.L": (-20, -16, 0),
                "elbow.L": 40, "tail": (18, 12, 4)},
    "listen": {"body": (0.02, 0.02, -0.02), "hips": (6, 8, 5), "torso": (8, 8, -9), "head": (4, 14, 16), "arm.L": (24, 10, 0), "elbow.L": 122, "ear.L": (18, -6, 0), "ear.R": (6, 6, 0)},
    "think": {"hips": (0, -5, -4), "torso": (3, 4, 6), "head": (-6, -10, -9), "arm.R": (44, -30, 0), "elbow.R": 118, "grip.R": 0.8, "arm.L": (26, -34, 0), "elbow.L": 82, "ear.L": (10, 0, 0), "ear.R": (-8, 14, 0)},
    "sit": {"leg.L": (84, 7, 0), "leg.R": (76, 9, 0), "knee.L": 78, "knee.R": 60, "ankles": 6, "torso": (4, 0, 0)},
    "tuck": {"legs": (72, 8, 0), "knees": 96, "ankles": -20, "hips": (12, 0, 0), "torso": (18, 0, 0), "arms": (30, 14, 0), "elbows": 70},
    "leap": {"leg.L": (58, 6, 0), "knee.L": 74, "ankle.L": -10, "leg.R": (-38, 4, 0), "knee.R": 24, "ankle.R": -50, "hips": (4, 0, 0), "torso": (-10, 0, 0), "head": (-8, 0, 0), "arm.L": (-30, 46, 0), "elbow.L": 26,
             "arm.R": (64, 52, 0), "elbow.R": 30, "tail": (28, 0, 4)},
}

FACES = {
    "neutral": {},
    "content": dict(smile=0.45, squint=0.12, brow_up=0.12, pupil_big=0.25),
    "delighted": dict(smile=1.0, brow_up=0.75, wide=0.25, mouth_open=0.35, pupil_big=0.6),
    "grin": dict(grin=1.0, smile=0.55, squint=0.42, brow_up=0.5, cheek_puff=0.2),
    "presneeze": dict(nose_scrunch=0.9, squint=0.75, brow_sad=0.8, brow_up=0.35, mouth_open=0.62, frown=0.25),
    "sneeze": dict(blink=1.0, nose_scrunch=1.0, brow_down=1.0, mouth_open=1.0, tongue_out=0.35),
    "startled": dict(wide=1.0, brow_up=1.0, mouth_o=0.7, pupil_small=0.85),
    "worried": dict(brow_sad=0.8, frown=0.5, wide=0.25, pupil_big=0.25),
    "heartbroken": dict(brow_sad=1.0, frown=0.8, blink=0.14, pupil_big=0.7),
    "determined": dict(brow_down=0.75, squint=0.28, frown=0.22, nose_scrunch=0.12),
    "straining": dict(brow_down=0.8, squint=0.7, nose_scrunch=0.55, grin=0.55, frown=0.5),
    "awe": dict(wide=0.75, brow_up=0.9, mouth_open=0.3, pupil_big=0.85),
    "sleepy": dict(blink=0.5, smile=0.35, brow_up=0.15, pupil_big=0.4),
    "cross": dict(brow_up=0.55, brow_sad=0.2, wide=0.35, pupil_small=0.25),
    "smirk": {"smile.L": 0.9, "smile.R": 0.25, "brow_up.L": 0.8, "squint.R": 0.3},
    "gulp": dict(brow_sad=0.6, brow_up=0.5, wide=0.4, frown=0.6, cheek_puff=0.25, pupil_small=0.4),
}

# how one of the names above spreads over bones: name -> [(bone, share)]
_SPREAD = {"hips": [("hips", 1.0)], "spine": [("spine_01", 0.5), ("spine_02", 0.5)], "torso": [("spine_01", 0.30), ("spine_02", 0.35), ("chest", 0.35)], "chest": [("chest", 1.0)], "neck": [("neck", 1.0)],
           "head": [("head", 1.0)]}
_LAG = {"body": 0.0, "hips": 0.0, "spine": 0.8, "torso": 1.0, "chest": 1.4, "neck": 1.8, "head": 2.2, "shoulder": 1.0, "arm": 1.6, "elbow": 2.6, "wrist": 3.8, "grip": 3.0, "index": 3.0, "thumb": 3.0, "leg": 0.5,
        "knee": 1.0, "ankle": 1.8, "ears": 3.0, "ear": 3.0, "tail": 2.0, "tail_tip": 4.0, "hat": 3.0, "jaw": 0.0, "squash": 0.0}
#           stiff: natural frequency in Hz, damp: 1 = no swinging, air: how much it streams behind when he moves, hang: 1 = hangs straight down, <0 = flops over, limit: degrees
SPRINGS = {
    "tail": dict(stiff=3.0, damp=0.85, air=0.45, hang=0.04, limit=26),
    "ear.L": dict(stiff=4.2, damp=0.34, air=0.30, hang=0.0, limit=46),
    "ear.R": dict(stiff=4.0, damp=0.32, air=0.30, hang=0.0, limit=46),
    "hat": dict(stiff=3.4, damp=0.60, air=0.40, hang=-0.10, limit=34),
    "scarf_a": dict(stiff=1.7, damp=0.38, air=0.65, hang=0.92, limit=110),
    "scarf_b": dict(stiff=1.6, damp=0.36, air=0.70, hang=0.92, limit=110),
}


# ====================================================================================================== the actor
def _reach(yaw, pit):
    """How far the head follows a target seen under these angles from the chest. Continuous everywhere: up to 78 degrees it follows, a target further back than 110 lets it come forward again (straight behind
    him it is 0 from both sides), and a target straight overhead has no sideways part. A plain clip flipped the head from one stop to the other in one frame."""
    a = np.abs(yaw)
    y = np.sign(yaw) * np.minimum(a, 78.0) * np.clip((180.0 - a) / 70.0, 0, 1) * smooth((88.0 - np.abs(pit)) / 22.0)
    return y, np.clip(pit, -50, 66)


def _no_snap(v, limit=24.0):
    """Where an angle moves more than `limit` degrees in one frame, the move is spread over the frames around it. Everything else stays as it is."""
    v = np.array(v, float)
    for _ in range(3):
        fast = np.abs(np.diff(v)) > limit
        if not fast.any():
            break
        w = np.zeros(len(v))
        for i in np.nonzero(fast)[0]:
            w[max(0, i - 2):i + 4] = 1.0
        w = np.convolve(np.pad(w, 2, "edge"), np.array((1, 2, 3, 2, 1)) / 9.0, "valid")
        s = np.convolve(np.pad(v, 3, "edge"), np.array((1, 3, 6, 7, 6, 3, 1)) / 27.0, "valid")
        v = v * (1 - w) + s * w
    return v


class Actor:
    def __init__(self, rig, first, last, seed=0, pos=None, yaw=None, energy=1.0, detail=1, ground=world.ground_z, overlap=1.0):
        self.rig, self.first, self.last, self.seed, self.energy, self.detail, self.ground, self.overlap = rig, int(first), int(last), seed, energy, detail, ground, overlap
        self.f0, self.f1 = self.first - PRE, self.last + POST
        self.faces = dict(FACES)
        self.F = np.arange(self.f0, self.f1 + 1).astype(float)
        self.n = len(self.F)
        self.rnd = random.Random(seed * 104729 + 7)
        self.h = float(rig.get("film_height", 1.0))
        self.weight = float(np.clip((self.h - 0.45) / 1.75, 0, 1))              # 0 a mouse, 1 a bear
        self.info = rig_core.info(rig)
        self.B = {}
        for b in rig.data.bones:
            loc = np.array(b.matrix_local)
            par = np.array(b.parent.matrix_local) if b.parent else np.eye(4)
            self.B[b.name] = dict(rest=loc, L=np.linalg.inv(par) @ loc, parent=b.parent.name if b.parent else None, len=b.length)
        r = lambda n: self.B[n]["rest"][:3, 3]
        self.arm_len = self.B["upper_arm.L"]["len"] + self.B["forearm.L"]["len"]
        self.leg = {s: (self.B[f"thigh.{s}"]["len"], self.B[f"shin.{s}"]["len"]) for s in "LR"}
        self.ankle = {s: r(f"foot.{s}") - r(f"ik_foot.{s}") for s in "LR"}
        self.hip_x = abs(r("ik_foot.L")[0])
        self.hip_z = r("hips")[2]
        self.ball = {s: self.info["sole"][f"foot.{s}"]["ball"][1] for s in "LR"}
        self.heel = {s: self.info["sole"][f"foot.{s}"]["heel"][1] for s in "LR"}
        self.head_c = np.array(self.info["head_centre"])
        self.head_r = np.array(self.info["head_radii"])
        self.sdf, self.cleared, self.hold, self.yields, self.hanging = None, {}, {}, None, []
        self.eye_mid = 0.5 * (r("eye.L") + r("eye.R"))
        if pos is None:
            pos = tuple(rig.location)
        if yaw is None:
            yaw = math.degrees(rig.rotation_euler.z)
        self.base = np.tile(np.array((pos[0], pos[1], pos[2] if len(pos) > 2 else ground(pos[0], pos[1])), float), (self.n, 1))
        self.yaw = np.full(self.n, float(yaw))
        self.hop = np.zeros(self.n)
        self.tilt = np.zeros((self.n, 2))                                       # the whole figure: forward, to his left (sliding, falling)
        self.tracks, self.face_tracks, self.layers, self.paws, self.contacts = {}, {}, {}, {"L": [], "R": []}, {"L": [], "R": []}
        self.air_w = {"L": np.zeros(self.n), "R": np.zeros(self.n)}
        self.ride_w, self.ride_keys, self.foot_paths, self.lean_keys = {"L": np.zeros(self.n), "R": np.zeros(self.n)}, {"L": [], "R": []}, {"L": [], "R": []}, []
        self.looks, self.dart = [], np.zeros((self.n, 2))
        self.blinks, self.blink_l = [], {"L": np.zeros(self.n), "R": np.zeros(self.n)}
        self.spring = {k: dict(v) for k, v in SPRINGS.items()}
        self.wind_v = np.zeros((self.n, 3))
        self.carried, self.sticks, self.thumbs, self.palms, self.sways = [], [], [], [], {}
        self.exact_looks = []
        self.euler = None                                                       # your own (n, 3) rotation of the whole figure in degrees (X, Y, Z) instead of tilt and yaw: rolling on the ground, somersaults
        self.pulls = []
        self.stretches, self.bone_loc, self.firm = {}, {}, {}
        self.breath, self.breath_phase = None, self.rnd.random()
        self.has_ground = True
        self.keep_blinks = True
        self.done = False

    # ------------------------------------------------------------------ helpers
    def i(self, f):
        """Index of a frame."""
        return int(np.clip(round(f - self.f0), 0, self.n - 1))

    def window(self, f0, f1, fade=6):
        """0-1-0 over the frames, with soft ends inside f0 to f1."""
        up = smooth((self.F - f0) / max(fade, 1e-6)) if f0 is not None and f0 > self.f0 else np.ones(self.n)
        dn = smooth((f1 - self.F) / max(fade, 1e-6)) if f1 is not None and f1 < self.f1 else np.ones(self.n)
        return np.minimum(up, dn)

    # ------------------------------------------------------------------ poses
    def pose(self, frame, pose="stand", move=7, style="pop", overlap=None, keep=()):
        """The whole body reaches this pose ON `frame`, after `move` frames of moving. Joints you do not name go back to standing (except those in `keep`)."""
        p = dict(STAND)
        p.update(_both(POSES[pose] if isinstance(pose, str) else pose))
        for k in self.tracks:
            if k not in p and k not in keep:
                p[k] = 0.0
        for k in keep:
            p.pop(k, None)
        self.tweak(frame, p, move, style, overlap)
        return self

    def tweak(self, frame, pose, move=7, style="pop", overlap=None):
        """Only the named joints move."""
        o = self.overlap if overlap is None else overlap
        for k, v in _both(POSES[pose] if isinstance(pose, str) else pose).items():
            lag = _LAG.get(k.split(".")[0], 1.5) * o * (0.8 + 0.5 * self.weight)
            self.tracks.setdefault(k, []).append((float(frame) + lag, _v3(v), float(move), style))
        return self

    def add(self, name, value, f0=None, f1=None, fade=6):
        """Put something on top of the pose: an array (n, 3), a function of the frame, or a constant."""
        if callable(value):
            v = np.array([_v3(value(f)) for f in self.F])
        else:
            v = np.asarray(value, float)
            if v.ndim < 2:
                v = np.tile(_v3(v), (self.n, 1)) if v.ndim == 0 or len(v) <= 3 else np.stack([v, 0 * v, 0 * v], 1)
        v = v * self.window(f0, f1, fade)[:, None]
        for k, w in _both({name: 0}).items():
            self.layers[k] = self.layers.get(k, 0) + v
        return self

    def _value(self, name):
        out = np.tile(_v3(STAND.get(name, 0)), (self.n, 1))
        prev = _v3(STAND.get(name, 0))
        for f, v, move, style in sorted(self.tracks.get(name, []), key=lambda e: e[0]):
            if f <= self.f0 + 1:
                out[:] += v - prev
            else:
                out += (v - prev)[None] * step_curve(self.F - f, move, style)[:, None]
            prev = v
        if name in self.layers:
            out = out + self.layers[name]
        return out

    # ------------------------------------------------------------------ face, eyes, breath
    def mood(self, frame, name, move=5, style="snap", amount=1.0, **more):
        """The whole face. name: one of self.faces (a copy of FACES; change it for your own character) or a dict. Shapes you do not name go back to 0."""
        v = {k: q * amount for k, q in (self.faces[name] if isinstance(name, str) else name).items()}
        v.update(more)
        full = {k: 0.0 for k in self.face_tracks}
        full.update(self._sides(v))
        return self.face(frame, full, move, style)

    @staticmethod
    def _sides(v):
        out = {}
        for k, x in v.items():
            if k in ("blink", "wide", "squint", "brow_up", "brow_down", "brow_sad", "smile", "frown"):
                out[f"{k}.L"], out[f"{k}.R"] = x, x
        for k, x in v.items():
            if k not in ("blink", "wide", "squint", "brow_up", "brow_down", "brow_sad", "smile", "frown"):
                out[k] = x
        return out

    def face(self, frame, values=None, move=5, style="snap", **kw):
        """Only the named shapes: face(40, smile=1, brow_up=0.5) or face(40, {"brow_up.L": 1})."""
        v = dict(values or {})
        v.update(kw)
        for k, x in self._sides(v).items():
            if k not in rig_core.FACE_KEYS:
                raise KeyError(f"no face shape '{k}'. Known: {', '.join(rig_core.FACE_KEYS)}")
            self.face_tracks.setdefault(k, []).append((float(frame), float(x), float(move), style))
        return self

    def blink(self, frame, hold=0, sides="LR", down=3, up=4, depth=1.0):
        """Fully closed ON `frame`."""
        self.blinks.append((frame, hold))
        f = self.F
        c = np.where(f <= frame, smooth((f - frame + down) / down), np.where(f <= frame + hold, 1.0, 1 - smooth((f - frame - hold) / up)))
        for s in sides:
            self.blink_l[s] = np.maximum(self.blink_l[s], c * depth)
        return self

    def look(self, frame, target, head=0.55, move=7, lead=3, blink=None, style="soft", exact=None):
        """From `frame` on he looks at a point, a function of the frame, a Track, an object or another character. The eyes jump first (2-3 frames), the head
        starts `lead` frames later and arrives after `move`. head: how much of the turn the head takes (0 = eyes only). blink=None: on big turns.
        exact=ob: the eyes stay glued to this object even if another module moves it later (target is still used for the head)."""
        if exact is not None:
            self.exact_looks.append((frame, exact))
        self.looks.append(dict(f=float(frame), t=target, head=head, move=float(move), lead=float(lead), blink=blink, style=style, exact=exact))
        return self

    def darts(self, f0, f1, size=3.0, every=13):
        """Tiny jumps of the eyes while they rest on something: a thinking or reading face."""
        f = f0
        while f < f1:
            g = min(f1, f + every * self.rnd.uniform(0.6, 1.5))
            a, r = self.rnd.uniform(0, 6.28), self.rnd.uniform(0.4, 1.0) * size
            k = (self.F >= f) & (self.F < g)
            self.dart[k] += (r * math.cos(a), 0.6 * r * math.sin(a))
            f = g
        return self

    def breathe(self, points):
        """[(frame, breaths per minute, depth 0-3), ...] from calm (16, 1) to panting (90, 2). Depth 0 = he holds his breath."""
        self.breath = sorted(points)
        return self

    def alive(self, energy=None, breath=(17, 1.0), blinks=True, shift=1.0, first=None, last=None):
        """Breath, wandering weight, and blinks. Call it once. shift=0 keeps the hips still."""
        e = self.energy if energy is None else energy
        if self.breath is None:
            self.breath = [(self.f0, breath[0] * self.rnd.uniform(0.9, 1.1) * (1.15 - 0.4 * self.weight), breath[1])]
        w, s = wobble, self.seed
        F = self.F
        self.add("head", w(F, 71, s + 1) * (0.9, 1.3, 0.9) * e)
        self.add("torso", w(F, 97, s + 2) * (0.7, 0.8, 0.8) * e)
        for q, side in enumerate("LR"):
            self.add(f"arm.{side}", w(F, 83, s + 3 + q) * (1.3, 0.7, 0) * e)
            self.add(f"elbow.{side}", w(F, 69, s + 5 + q) * (1.8, 0, 0) * e)
        if shift:
            m = wobble(F, 150, s + 9, 1) * shift * e
            self.add("body", np.stack([0.010 * m, 0 * m, -0.002 * np.abs(m)], 1))
            self.add("hips", np.stack([0 * m, 0 * m, 1.6 * m], 1))
            self.add("torso", np.stack([0 * m, 0 * m, -2.0 * m], 1))
        self.add("tail", np.stack([2.5 * wobble(F, 61, s + 11, 1), 9 * wobble(F, 74, s + 12, 1), 1.2 * wobble(F, 53, s + 13, 1)], 1) * e)
        self.add("tail_tip", np.stack([3 * wobble(F, 41, s + 14, 1), 9 * wobble(F, 47, s + 15, 1), 0 * F], 1) * e)
        if blinks:
            self._auto_blinks = (first or self.first, last or self.last)
        return self

    # ------------------------------------------------------------------ paws
    def paw(self, side, frame, at=(0, 0, 0), space="chest", move=6, style="soft", swivel=0.0):
        """Bring a wrist to a place and keep it there (see the top of the file)."""
        for s in side:
            self.paws[s].append(dict(f=float(frame), at=at, space=space, move=float(move), style=style, swivel=swivel))
        return self

    def sway(self, side, values):
        """Something on top of the paw targets: (n, 3) for every frame of a.F or a function of the frame -> (outward, forward, up) in arm lengths, along the chest. A wave, a tremble, a beckoning."""
        v = np.array([values(f) for f in self.F], float) if callable(values) else np.asarray(values, float)
        self.sways[side] = self.sways.get(side, 0) + v
        return self

    def open_palm(self, side, f0, f1, to, up=(0, 0, 1), blend=4.0):
        """The palm looks at `to` (point or function of the frame) and the fingers point along `up` (vector, or (n, 3) for a hand that waves) from f0 to f1, whatever the arm does."""
        self.palms.append(dict(side=side, f0=f0, f1=f1, to=to, up=up, blend=blend))
        return self

    def carry(self, ob, side="R", first=None, last=None, length=0.20, swing=1.0, damp=0.12):
        """Hang something from a paw (or from any bone name): it swings like a pendulum when the paw moves. Keys the object's rotation."""
        self.carried.append(dict(ob=ob, bone=f"hand.{side}" if side in SIDE else side, first=first or self.first, last=last, length=length, swing=swing, damp=damp))
        return self

    def stick(self, ob, side, direction, slide=0.0, front=None, touch=(), tip=(0.0, -0.09, 0.955)):
        """Hold a stick (origin = the grip, long axis Z). direction: function of the frame -> vector along the stick in the world; the paw turns to grip it.
        slide: where on the stick the paw is, metres above its origin (number or function of the frame): it slides through the paw.
        front: function of the frame -> world direction for the stick's -Y (the hook of the pole); None = where the fingers point.
        touch: [(frame, (x, y, z), frames before, frames after)]: the `tip` (in the stick's own space) is exactly there on that frame, whatever the arm does; the stick turns and slides for it."""
        self.sticks.append(dict(ob=ob, side=side, dir=direction, slide=slide, front=front, touch=list(touch), tip=tip))
        return self

    def thumb_up(self, side, f0, f1, point=(0.75, -0.65, 0.0), up=(0, 0, 1), blend=2.0):
        """A fist with the thumb straight up in the world, whatever the arm does, from f0 to f1. point: where the knuckles point (world)."""
        self.thumbs.append(dict(side=side, f0=f0, f1=f1, point=point, up=up, blend=blend))
        return self

    # ------------------------------------------------------------------ where he is
    def pull(self, chain, f0, f1, fn, blend=8, firm=0.0):
        """Somebody holds the end of the scarf (or tail, hat, ear): every bone j of the chain points at fn(frame, j) in the world from f0 to f1 (soft at both ends inside the shot).
        firm 0..1: how much of its own swing it loses meanwhile (a scarf that must not whip over the mouth: 0.85)."""
        w = np.minimum(smooth((self.F - f0) / blend) if f0 > self.first else np.ones(self.n), smooth((f1 - self.F) / blend) if f1 < self.last else np.ones(self.n))
        self.pulls.append((chain, w, fn))
        if firm:
            self.firm[chain] = np.maximum(self.firm.get(chain, np.zeros(self.n)), firm * w)
        return self

    def stretch(self, chain, f0, f1, factor, blend=10):
        """A chain (scarf_a) grows longer by factor from f0 to f1: the joints move apart, the knit between them follows. For an end that has to reach round somebody.
        "arm.L" / "arm.R": sleeve and forearm grow (an arm that comes out of the snow like a periscope: only where nobody sees the shoulder)."""
        w = np.minimum(smooth((self.F - f0) / blend) if f0 > self.first else np.ones(self.n), smooth((f1 - self.F) / blend) if f1 < self.last else np.ones(self.n))
        self.stretches[chain] = 1 + (factor - 1) * w
        return self

    def travel(self, f0, f1, fn, face=None, ground=True):
        """Move him along fn(frame) -> (x, y) or (x, y, z). face: None keeps the yaw, "along" turns with the way, a number or a function sets it."""
        a, b = self.i(f0) if f0 > self.first else 0, self.i(f1) if f1 < self.last else self.n - 1
        P = np.array([np.asarray(fn(f), float) for f in self.F[a:b + 1]])
        if P.shape[1] == 2:
            P = np.column_stack([P, self.ground(P[:, 0], P[:, 1])])
        self.base[a:b + 1] = P
        self.base[b + 1:] = P[-1]
        if face is not None:
            if isinstance(face, str):
                d = np.gradient(gauss(P[:, :2], 2.0), axis=0) if len(P) > 2 else np.zeros((len(P), 2))
                sp = np.linalg.norm(d, axis=1)
                y = np.degrees(np.unwrap(np.arctan2(d[:, 0], -d[:, 1])))
                ok = sp > 1e-3
                if ok.any():
                    y = np.interp(np.arange(len(y)), np.flatnonzero(ok), y[ok])
                else:
                    y = self.yaw[a:b + 1].copy()
            elif callable(face):
                y = np.array([face(f) for f in self.F[a:b + 1]], float)
            else:
                y = np.full(b - a + 1, float(face))
            if a > 0:
                y = y + 360 * np.round((self.yaw[a - 1] - y[0]) / 360)
            self.yaw[a:b + 1] = y
            self.yaw[b + 1:] = y[-1]
        return self

    def turn(self, frame, yaw, move=10, style="soft"):
        """The body faces a new way, reached on `frame`. The feet do not follow by themselves: use step() or pivot()."""
        k = max(0, self.i(frame - move) - 1)
        old = self.yaw[k]
        yaw = yaw + 360 * round((old - yaw) / 360)
        self.yaw = self.yaw + (yaw - old) * step_curve(self.F - frame, move, style)
        return self

    def pivot(self, frame, yaw, move=12, steps=None, first="L", lift=0.03):
        """Turn on the spot with small steps."""
        self.turn(frame, yaw, move)
        d = abs(self.yaw[self.i(frame)] - self.yaw[self.i(frame - move)])
        k = steps or max(1, int(math.ceil(d / 55)))
        per = move / k
        for q in range(k):
            for w, s in enumerate((first, "R" if first == "L" else "L")):
                self.step(s, frame - move + per * (q + 0.5 + 0.5 * w), move=max(3, per * 0.5), lift=lift)
        return self

    def lean(self, frame, forward=0.0, left=0.0, move=8, style="soft"):
        """Tip the whole figure over, around his feet: sliding, falling, flying."""
        prev = self.tilt[-1].copy()
        self.tilt = self.tilt + (np.array((forward, left)) - prev)[None] * step_curve(self.F - frame, move, style)[:, None]
        return self

    # ------------------------------------------------------------------ feet
    def spot(self, side, frame, to=(0, 0)):
        """World place of a foot that stands `to` = (outward, forward) metres from its normal place under the body."""
        k = self.i(frame)
        a = math.radians(self.yaw[k])
        x, y = SIDE[side] * (self.hip_x + to[0]), -to[1]
        X, Y = self.base[k, 0] + x * math.cos(a) - y * math.sin(a), self.base[k, 1] + x * math.sin(a) + y * math.cos(a)
        return np.array((X, Y, self.ground(X, Y) if self.has_ground else self.base[k, 2]))

    def _land(self, side, on, pos, yaw, off=math.inf, move=8.0, lift=0.05, peel=22.0, strike=8.0, pivot=0.0, tiptoe=0.0):
        c = self.contacts[side]
        while c and c[-1]["on"] >= on - 0.5:
            c.pop()
        if c:
            c[-1]["off"] = min(c[-1]["off"], max(on - move, c[-1]["on"] + 1))
            c[-1].update(lift=lift, peel=peel)
        c.append(dict(on=float(on), off=float(off), pos=np.array(pos, float), yaw=float(yaw), lift=lift, peel=peel, strike=strike, pivot=pivot, tiptoe=tiptoe))

    def step(self, side, frame, to=(0, 0), yaw=None, at=None, move=8, lift=0.05, peel=22, strike=8, toe_out=8, tiptoe=0.0):
        """One foot lands on `frame`. to: (outward, forward) metres from its place under the body. at: a world place (x, y) or (x, y, z) instead."""
        self._rooted(side)
        if at is None:
            pos = self.spot(side, frame, to)
        else:
            pos = np.array(at, float)
            if len(pos) == 2:
                pos = np.array((pos[0], pos[1], self.ground(pos[0], pos[1])))
        y = self.yaw[self.i(frame)] + SIDE[side] * toe_out if yaw is None else yaw
        self._land(side, frame, pos, y, move=move, lift=lift, peel=peel, strike=strike, tiptoe=tiptoe)
        return self

    def _rooted(self, side):
        """He stands somewhere from the start."""
        if not self.contacts[side]:
            k = self.i(self.first)
            self.contacts[side].append(dict(on=-math.inf, off=math.inf, pos=self.spot(side, self.first), yaw=self.yaw[k] + SIDE[side] * 8, lift=0.05, peel=20.0, strike=8.0, pivot=0.0, tiptoe=0.0))

    def stand(self, frame, spread=0.0, move=7, first="L", gap=5, stagger=0.0):
        """Both feet come under the body: `first` on `frame`, the other `gap` frames later. stagger: one foot in front (metres)."""
        o = "R" if first == "L" else "L"
        self.step(first, frame, (spread, stagger), move=move)
        self.step(o, frame + gap, (spread, -stagger), move=move)
        return self

    def air(self, sides, f0, f1, blend=4):
        """Between f0 and f1 the legs belong to leg./knee./ankle. of the pose."""
        w = np.minimum(smooth((self.F - f0) / max(blend, 1e-6)) if f0 > self.first else np.ones(self.n), smooth((f1 - self.F) / max(blend, 1e-6)) if f1 < self.last else np.ones(self.n))
        for s in sides:
            self.air_w[s] = np.maximum(self.air_w[s], w)
        return self

    def ride(self, f0, f1, blend=4):
        """From f0 to f1 the feet travel with the body (skates, a sledge, running on the spot) instead of standing in the world. Place them with foot()."""
        w = np.minimum(smooth((self.F - f0 + blend) / max(blend, 1e-6)) if f0 > self.first else np.ones(self.n), smooth((f1 + blend - self.F) / max(blend, 1e-6)) if f1 < self.last else np.ones(self.n))
        for s in "LR":
            self.ride_w[s] = np.maximum(self.ride_w[s], w)
        return self

    def foot(self, side, frame, to=(0, 0, 0), toe=7.0, heel=0.0, move=6, style="soft"):
        """While riding: the foot is at `to` = (outward, forward, up) metres from its place under the body on `frame`. toe: turned out, heel: heel up (degrees)."""
        t = tuple(to) + (0.0,) * (3 - len(to))
        for s in side:
            self.ride_keys[s].append((float(frame), np.array((*t, toe, heel), float), float(move), style))
        return self

    def foot_track(self, side, f0, f1, fn, blend=4, firm=False):
        """Your own path for a foot from f0 to f1: fn(frame) -> (pos, yaw, pitch), pos = the point on the sole under the ankle in the world, degrees; yaw None = as the body.
        firm=True: he stands on it (heel and hips give way to reach it), else the leg just ends where it is long."""
        self.foot_paths[side].append((float(f0), float(f1), fn, float(blend), firm))
        return self

    def skate(self, f0, f1, strokes, wide=0.17, back=0.24, lift=0.07, lean=7.0, crouch=0.035, blend=6):
        """Skating: strokes = [(frame, "L"), ...], the foot that pushes off on that frame while he glides on the other one. The push goes out and back, the leg hangs behind, then comes home.
        Bends the hips over the gliding leg. The arms and the way (travel) are yours. h-relative sizes, so a penguin can use it too."""
        k = self.h / 1.2
        self.ride(f0, f1, blend)
        st = sorted(strokes)
        for i, (f, s) in enumerate(st):
            o = {"L": "R", "R": "L"}[s]
            nxt = st[i + 1][0] if i + 1 < len(st) else f1
            T = nxt - f
            self.foot(s, f - 0.10 * T, (0.03 * k, 0.05 * k, 0), 22, 0, move=0.25 * T)
            self.foot(s, f + 0.22 * T, (wide * k, -0.55 * back * k, 0), 48, 6, move=0.32 * T, style=dict(antic=0, dip=0, over=0, settle=0, bias=1.5, creep=0))
            self.foot(s, f + 0.45 * T, (0.55 * wide * k, -back * k, lift * k), 34, 42, move=0.23 * T, style="float")
            self.foot(s, f + 0.88 * T, (0.0, -0.02 * k, 0.012 * k), 8, 6, move=0.34 * T, style="float")
            self.foot(o, f + 0.10 * T, (-0.035 * k, 0.03 * k, 0), 4, 0, move=0.3 * T)
            x = SIDE[o]
            low = 1.0 if i % 2 == 0 else 0.85
            self.lean_keys.append((f + 0.30 * T, np.array((0.0, lean * x)), 0.45 * T))
            self.tweak(f - 0.05 * T, {"body": (0.010 * x, 0.0, -crouch * low), "hips": (16, -5 * x, 5 * x), "torso": (12, 9 * x, -4 * x)}, move=0.25 * T, style="soft", overlap=0)
            self.tweak(f + 0.50 * T, {"body": (0.016 * x, 0.0, -0.012), "hips": (9, 6 * x, 7 * x), "torso": (6, -8 * x, -8 * x)}, move=0.42 * T, style="soft", overlap=0)
        self.lean_keys.append((f1 + blend, np.zeros(2), 10.0))
        return self

    def _ride_foot(self, s, pos, yaw, pitch, down):
        """Mix the travelling feet and the given tracks into what the contacts say."""
        w = self.ride_w[s]
        if w.max() > 0:
            v = np.tile(np.array((0, 0, 0, 7.0, 0)), (self.n, 1))
            prev = v[0].copy()
            for f, x, move, style in sorted(self.ride_keys[s], key=lambda e: e[0]):
                v = v + (x - prev)[None] * (np.ones(self.n) if f <= self.f0 + 1 else step_curve(self.F - f, move, style))[:, None]
                prev = x
            a = np.radians(self.yaw)
            x, y = SIDE[s] * (self.hip_x + v[:, 0]), -v[:, 1]
            X, Y = self.base[:, 0] + x * np.cos(a) - y * np.sin(a), self.base[:, 1] + x * np.sin(a) + y * np.cos(a)
            P = np.stack([X, Y, (self.base[:, 2] if self.has_ground is None else np.maximum(self.ground(X, Y), self.base[:, 2] - 0.4 * self.h) if self.has_ground else self.base[:, 2]) + self.hop + np.maximum(v[:, 2], 0)], 1)
            W_ = w[:, None]
            pos = pos * (1 - W_) + P * W_
            yaw = yaw + ((self.yaw + SIDE[s] * v[:, 3] - yaw + 180) % 360 - 180) * w
            pitch = pitch * (1 - w) + v[:, 4] * w
            down = np.where(w > 0.5, v[:, 2] < 0.004, down)
        for f0, f1, fn, blend, firm in self.foot_paths[s]:
            q = np.minimum(smooth((self.F - f0 + blend) / max(blend, 1e-6)) if f0 > self.first else np.ones(self.n), smooth((f1 + blend - self.F) / max(blend, 1e-6)) if f1 < self.last else np.ones(self.n))
            for k in np.flatnonzero(q > 0):
                p, y, h = fn(self.F[k])
                y = self.yaw[k] + SIDE[s] * 7 if y is None else y
                pos[k] = pos[k] * (1 - q[k]) + np.asarray(p, float) * q[k]
                yaw[k] += ((y - yaw[k] + 180) % 360 - 180) * q[k]
                pitch[k] = pitch[k] * (1 - q[k]) + (h or 0.0) * q[k]
                if q[k] > 0.5:
                    down[k] = firm
        return pos, yaw, pitch, down

    def jump(self, f0, f1, height, to=None, legs=None, spread=0.0, turn=0.0, crouch=0.07, blend=4, land=True):
        """Both feet leave after f0 and land on f1. height: metres at the top. to: (x, y[, z]) where he lands. legs: pose names for the air.
        The crouch before and the give after the landing are included; the arms are yours."""
        for s in "LR":
            self._rooted(s)
        a, b = self.i(f0), self.i(f1)
        t = np.clip((self.F - f0) / (f1 - f0), 0, 1)
        self.hop += height * 4 * t * (1 - t)
        if to is not None:
            q = np.array(to, float)
            if len(q) == 2:
                q = np.array((q[0], q[1], self.ground(q[0], q[1])))
            self.base += (q - self.base[b])[None] * t[:, None]
        if turn:
            self.yaw = self.yaw + turn * smooth(t)
        if crouch:
            wind = np.exp(-0.5 * ((self.F - f0 + 4) / 2.4) ** 2) + 0.9 * np.where(self.F >= f1, smooth((self.F - f1) / 3) * np.exp(-np.maximum(self.F - f1 - 3, 0) / 4.0), 0)
            self.add("body", np.stack([0 * wind, 0 * wind, -crouch * wind], 1))
            self.add("hips", np.stack([130 * crouch * wind, 0 * wind, 0 * wind], 1))
            self.add("torso", np.stack([110 * crouch * wind, 0 * wind, 0 * wind], 1))
        for s in "LR":
            self._land(s, f1, self.spot(s, f1, (spread, 0)) if land else self.contacts[s][-1]["pos"], self.yaw[b] + SIDE[s] * 10, move=f1 - f0, lift=0.02, peel=35, strike=2)
        self.air("LR", f0, f1, blend)
        if legs:
            self.tweak((f0 + f1) / 2, legs, move=(f1 - f0) * 0.45, style="float", overlap=0)
            self.tweak(f1 + 2, {k: 0 for k in _both(legs)}, move=(f1 - f0) * 0.4, style="float", overlap=0)
        return self

    # ------------------------------------------------------------------ walking
    GAITS = {
        #          contacts per half cycle as (start, length); see gait()
        "walk": dict(duty=0.60, peel=32, strike=16, lift=0.055, bounce=0.016, sway=0.020, yaw=8, drop=4, lean=3, arms=26, elbow=20, bend=12, chest=11, head=3, cycle=24),
        "proud": dict(duty=0.60, peel=30, strike=20, lift=0.085, bounce=0.024, sway=0.022, yaw=10, drop=6, lean=-6, arms=34, elbow=26, bend=16, chest=14, head=4, cycle=24),
        "trudge": dict(duty=0.66, peel=16, strike=4, lift=0.030, bounce=0.010, sway=0.030, yaw=5, drop=5, lean=13, arms=9, elbow=8, bend=4, chest=6, head=6, cycle=34),
        "tiptoe": dict(duty=0.56, peel=30, strike=-24, lift=0.100, bounce=0.020, sway=0.010, yaw=5, drop=3, lean=8, arms=8, elbow=78, bend=6, chest=5, head=2, cycle=26, tiptoe=24),
        "march": dict(duty=0.56, peel=26, strike=10, lift=0.130, bounce=0.026, sway=0.012, yaw=6, drop=3, lean=-4, arms=46, elbow=30, bend=20, chest=10, head=2, cycle=24),
        "waddle": dict(duty=0.62, peel=8, strike=2, lift=0.050, bounce=0.012, sway=0.050, yaw=14, drop=-13, lean=-3, arms=6, elbow=10, bend=2, chest=5, head=7, cycle=18),
        "run": dict(duty=0.34, peel=52, strike=6, lift=0.120, bounce=0.030, sway=0.012, yaw=13, drop=5, lean=15, arms=52, elbow=72, bend=22, chest=18, head=4, cycle=14),
        "skip": dict(duty=0.0, peel=44, strike=-6, lift=0.120, bounce=0.060, sway=0.016, yaw=10, drop=5, lean=4, arms=44, elbow=34, bend=24, chest=13, head=5, cycle=32),
    }

    def cycle(self, gait="walk"):
        """A natural length of two steps for this size: a mouse hurries, a bear takes his time."""
        return self.GAITS[gait]["cycle"] * (self.h / 1.2) ** 0.55

    def walk(self, f0, f1, way, gait="walk", cycle=None, phase=0.0, face="along", start=None, end=None, arms=1.0, width=0.8, toe_out=7, fade=None, **style):
        """Walk along way(frame) -> (x, y) from f0 to f1 (None: he is moved already, only the steps are missing). The left foot lands on f0 + n x cycle, the right one half a cycle later (phase shifts that, in cycles).
        cycle: frames for two steps (skip: for two step-hops); 32 = one step a beat. arms: 0-1, or {"L": 1, "R": 0} to keep one arm for acting.
        start, end: "stand", "moving" or "join" (straight out of or into a jump); default: moving at the ends of the shot, standing inside it. style: any number of GAITS[gait], e.g. bounce=0.04, lean=8."""
        g = dict(self.GAITS[gait])
        unknown = set(style) - set(g) - {"tiptoe"}
        if unknown:
            raise ValueError(f"walk() does not know {sorted(unknown)}; the gait has {sorted(g)}")
        g.update(style)
        cyc = float(cycle or self.cycle(gait))
        # "join": no standing start or stop, the steps begin and end in the middle of the movement (before or after a jump)
        start = start or ("moving" if f0 <= self.first else "stand")
        end = end or ("moving" if f1 >= self.last else "stand")
        for s in "LR":
            self._rooted(s)
        if start == "moving":
            for s in "LR":
                self.contacts[s] = []
        if way is not None:
            self.travel(f0, f1, way, face=face)
        a, b = self.i(f0) if start != "moving" else 0, self.i(f1) if end != "moving" else self.n - 1
        k0, k1 = self.F[a], self.F[b]
        speed = np.linalg.norm(np.gradient(self.base[:, :2], axis=0), axis=1)
        v = max(float(np.median(speed[a:b + 1])), float(speed[a:b + 1].mean()), 1e-5)          # metres a frame
        # no leg is longer than it is: fast travel on short legs means time in the air
        legs = sum(self.leg["L"])
        spread = 1.05 * legs + 0.75 * abs(self.ball["L"])
        air_z = 0.0
        if gait == "skip":
            half = cyc / 2
            d1 = min(0.38 * half, spread / v)                                    # step
            d2 = min(0.34 * half, spread / v)                                    # landing of the hop, same foot
            t2 = 0.56 * half
            rows = {"L": [(0.0, d1), (t2, d2)], "R": [(half, d1), (half + t2, d2)]}
            T1, T2 = t2 - d1, half - t2 - d2                                      # time in the air: the hop, and the change of feet
            air = [(d1, T1), (t2 + d2, max(T2, 0.0))]
        else:
            half = cyc / 2
            d1 = min(g["duty"] * cyc, spread / v)
            rows = {"L": [(0.0, d1)], "R": [(half, d1)]}
            air = [(d1, half - d1)] if d1 < half else []
        lo, hi = int(math.floor((k0 - f0) / cyc)) - 2, int(math.ceil((k1 - f0) / cyc)) + 2
        for s in "LR":
            for c in range(lo, hi):
                for q, (t0, dur) in enumerate(rows[s]):
                    on = f0 + (c + phase) * cyc + t0
                    off = on + dur
                    if start == "stand" and on < k0 + 2 or end == "stand" and on > k1 or start == "join" and on < f0 or end == "join" and on > f1 - 2:
                        continue
                    mid = on + dur * 0.44                                     # the heel can peel behind him, so he reaches a little further back than forward
                    P, yw = self._base_at(mid)
                    r = math.radians(yw)
                    x = SIDE[s] * self.hip_x * width
                    X, Y = P[0] + x * math.cos(r), P[1] + x * math.sin(r)
                    if end == "stand" and off > k1:
                        off = math.inf
                    self._land(s, on, (X, Y, self.ground(X, Y)), yw + SIDE[s] * toe_out, off=off, move=min(max(3.0, cyc * 0.4), 0.9 * (on - (self.contacts[s][-1]["off"] if self.contacts[s] and self.contacts[s][-1]["off"] < on else on - cyc * 0.4)) + 1e-3),
                               lift=g["lift"] * self.h, peel=g["peel"], strike=g["strike"], tiptoe=g.get("tiptoe", 0))
                    if self.contacts[s][-1]["off"] == math.inf and off != math.inf:
                        self.contacts[s][-1]["off"] = off
        if end == "stand":                                                       # the trailing foot closes up
            last = {s: self.contacts[s][-1]["on"] for s in "LR"}
            s0, s1 = sorted("LR", key=lambda s: last[s])
            t = max(k1 + 1, last[s1] + 2)
            for q, s in enumerate((s0, s1)):
                want = self.spot(s, k1)
                if np.linalg.norm(want[:2] - self.contacts[s][-1]["pos"][:2]) > 0.02 * self.h:
                    self.step(s, t + q * cyc * 0.28 + cyc * 0.18, move=cyc * 0.30, lift=g["lift"] * self.h * 0.5, toe_out=toe_out)
        # ---- the body
        c = (self.F - f0) / cyc - phase
        tau = 2 * math.pi
        W = np.ones(self.n)
        fd = fade or cyc * 0.45
        if start != "moving":
            W = W * smooth((self.F - f0 + 2) / (fd if start == "stand" else min(fd, 6)))
        if end != "moving":
            W = W * (1 - smooth((self.F - f1 + (fd * 0.4 if end == "stand" else 4)) / (fd if end == "stand" else min(fd, 6))))
        w = self.weight
        z = np.zeros(self.n)
        u = (c * cyc) % half
        tot = sum(T for _, T in air)
        if tot > 0.6:                                                            # thrown up by the legs, caught again: a parabola in the air, a dip on the ground
            grav = 9.81 * (0.85 if gait == "skip" else 0.9)
            ground = [(t0 % half, d) for t0, d in rows["L"] if t0 < half]
            for t0, T in air:
                if T > 0.4:
                    H = min(grav * (T / 24) ** 2 / 8, 0.42 * self.h) * (1.0 + g["bounce"] * 2)
                    q = (u - t0) / T
                    k = (q >= 0) & (q <= 1)
                    z[k] = H * 4 * q[k] * (1 - q[k])
                    air_z = max(air_z, H)
            for t0, d in ground:
                nxt = max([T for t1, T in air if abs(t1 - t0 - d) < 0.6] or [T1 if gait == "skip" else half - d])
                H = min(grav * (nxt / 24) ** 2 / 8, 0.42 * self.h)
                dip = min(4 * H * d / (math.pi * max(nxt, 1.0)), 0.30 * legs)
                q = (u - t0) / d
                k = (q >= 0) & (q <= 1)
                z[k] = -dip * np.sin(math.pi * q[k])
            z = gauss(z, 0.6)
        else:
            z = self.h * g["bounce"] * (1.2 - 0.5 * w) * -np.cos(2 * tau * c - 0.9)
        S, C2 = np.sin(tau * c), np.cos(2 * tau * c)
        O = np.zeros(self.n)
        up = z / self.h
        amp = W[:, None]
        add = lambda name, *v: self.layers.__setitem__(name, self.layers.get(name, 0) + np.stack([x if hasattr(x, "__len__") else O + x for x in v], 1) * amp)
        low = -0.020 if tot > 0.6 else -0.028
        add("body", g["sway"] * (0.8 + 0.6 * w) * np.sin(tau * c + 0.35), 0, up + low)
        add("hips", g["lean"] * 0.3 + 1.5 * C2, -g["yaw"] * np.cos(tau * c), g["drop"] * np.sin(tau * c + 0.2))
        add("torso", g["lean"] * 0.7 + 2.0 * np.cos(2 * tau * c - 0.8), g["chest"] * np.cos(tau * c - 0.35), -g["drop"] * 0.9 * np.sin(tau * c - 0.1))
        add("head", -g["lean"] * 0.8 + g["head"] * np.cos(2 * tau * c - 1.7), -0.35 * g["chest"] * np.cos(tau * c - 0.6), g["drop"] * 0.35 * np.sin(tau * c - 0.4))
        on = arms if isinstance(arms, dict) else {"L": arms, "R": arms}
        for s in "LR":
            x = SIDE[s]
            sw = -x * np.cos(tau * c - 0.18 - 0.35 * w)                           # the arm goes with the opposite leg; the left foot is in front at c = 0
            k = float(on.get(s, 0))
            add(f"arm.{s}", k * (g["arms"] * sw + g["arms"] * 0.10), k * (3 + 0.10 * g["arms"] * np.abs(sw)), 0)
            add(f"elbow.{s}", k * (g["elbow"] - 20 + g["bend"] * (1 + np.roll(sw, 2))), 0, 0)
            add(f"wrist.{s}", k * 9 * np.roll(sw, 4), 0, 0)
            add(f"ear.{s}", 3 * np.cos(2 * tau * c - 2.4), 0, 0)
        add("tail", 5 + 5 * np.cos(2 * tau * c - 1.2), 16 * np.sin(tau * c - 0.8), 1.5 * np.cos(2 * tau * c - 2.0))
        if gait == "skip":                                                        # the free knee comes up on the hop
            add("torso", -5 * np.sin(tau * 2 * c - 0.4), 0, 0)
        self.steps = [(cc["on"], s, tuple(cc["pos"])) for s in "LR" for cc in self.contacts[s] if self.first <= cc["on"] <= self.last]
        return self

    def footfalls(self, first=None, last=None):
        """[(frame, side, position)] of every landing, for sound cues."""
        out = [(int(round(c["on"])), s, tuple(c["pos"])) for s in "LR" for c in self.contacts[s] if (first or self.first) <= c["on"] <= (last or self.last)]
        return sorted(out)

    def _base_at(self, f):
        k = np.clip(f - self.f0, 0, self.n - 1)
        i = min(int(k), self.n - 2)
        t = k - i
        P = self.base[i] * (1 - t) + self.base[i + 1] * t
        if f > self.f1:
            P = self.base[-1] + (self.base[-1] - self.base[-2]) * (f - self.f1)
        elif f < self.f0:
            P = self.base[0] + (self.base[1] - self.base[0]) * (f - self.f0)
        return P, self.yaw[i] * (1 - t) + self.yaw[i + 1] * t

    # ------------------------------------------------------------------ little performances
    def wave(self, side, f0, f1, every=10, height=1.0):
        """A greeting with one paw."""
        o = {"L": "R", "R": "L"}[side]
        self.tweak(f0 + 7, {f"arm.{side}": (22, 78 * height, 0), f"elbow.{side}": 78, f"grip.{side}": 0, "torso": (-4, 5 * SIDE[side], -5 * SIDE[side]), "head": (0, 0, 7 * SIDE[side])}, 7, "pop")
        osc = np.sin(2 * math.pi * (self.F - f0 - 7) / every)
        self.add(f"arm.{side}", np.stack([0 * osc, 9 * osc, 0 * osc], 1), f0 + 5, f1 - 4)
        self.add(f"elbow.{side}", 20 * np.roll(osc, 2), f0 + 5, f1 - 4)
        self.add(f"wrist.{side}", np.stack([0 * osc, 20 * np.roll(osc, 3), 0 * osc], 1), f0 + 5, f1 - 4)
        self.tweak(f1, {f"arm.{side}": STAND[f"arm.{side}"], f"elbow.{side}": STAND[f"elbow.{side}"], f"grip.{side}": 0.25, "torso": 0, "head": 0}, 9, "soft")
        return self

    def clap(self, f0, f1, every=8):
        """Applause in front of the chest."""
        gap = 0.5 + 0.5 * np.cos(2 * math.pi * (self.F - f0) / every)
        gap = gap ** 0.6
        for s in "LR":
            self.paws[s].append(dict(f=float(f0 + 5), at=("clap", gap), space="clap", move=6.0, style="soft", swivel=10 if s == "L" else 22))
            self.paws[s].append(dict(f=float(f1 + 5), at=(0, 0, 0), space="free", move=8.0, style="soft", swivel=0))
        self.add("head", np.stack([3 * gap, 0 * gap, 0 * gap], 1), f0, f1)
        return self

    def cheer(self, f0, f1, every=16, hop=0.06, phase=0.0):
        """Both arms up, bouncing. hop in heights; 0 keeps the feet on the ground."""
        self.tweak(f0 + 6, POSES["cheer"], 6, "pop")
        t = (self.F - f0 - 6) / every - phase
        b = np.abs(np.sin(math.pi * t))
        self.add("arm.L", np.stack([0 * b, 22 * b - 11, 0 * b], 1), f0 + 4, f1)
        self.add("arm.R", np.stack([14 * np.roll(b, 3) - 7, 22 * np.roll(b, 3) - 11, 0 * b], 1), f0 + 4, f1)
        if hop:
            f = f0 + 6 + phase * every
            while f + every * 0.55 < f1:
                self.jump(f, f + every * 0.55, hop * self.h * self.rnd.uniform(0.8, 1.2), crouch=0.045, legs={"knees": 30, "ankles": -30})
                f += every
        else:
            self.add("body", np.stack([0 * b, 0 * b, -0.03 * (1 - b)], 1), f0 + 4, f1)
        return self

    def hops(self, f0, count, every=12, height=0.08):
        for q in range(count):
            self.jump(f0 + q * every, f0 + q * every + every * 0.6, height * self.h, crouch=0.05, legs={"knees": 34, "ankles": -30})
        return self

    def nod(self, frame, count=2, size=11, every=9):
        t = (self.F - frame) / every
        v = np.where((t > 0) & (t < count), size * np.sin(math.pi * t) ** 2 * (1 - 0.35 * np.floor(np.clip(t, 0, 9))), 0)
        return self.add("head", v)

    def shake_head(self, f0, f1, size=16, every=10):
        v = size * np.sin(2 * math.pi * (self.F - f0) / every)
        return self.add("head", np.stack([0 * v, v, 0 * v], 1), f0, f1)

    def shiver(self, f0, f1, size=1.0, fade=5):
        """Cold, fear, or the last bit before a sneeze."""
        r = np.random.default_rng(self.seed + 99)
        for name, k in (("torso", (0.8, 1.2, 0.8)), ("head", (0.9, 1.3, 1.0)), ("ears", (3, 3, 0)), ("tail_tip", (4, 5, 0))):
            v = gauss(r.normal(size=(self.n, 3)), 0.7) * 1.8 * size
            self.add(name, v * np.array(k), f0, f1, fade)
        return self

    def laugh(self, f0, f1, every=7, size=1.0):
        t = np.abs(np.sin(math.pi * (self.F - f0) / every))
        self.add("torso", np.stack([5 * t * size, 0 * t, 0 * t], 1), f0, f1)
        self.add("shoulders", np.stack([0 * t, 7 * t * size, 0 * t], 1), f0, f1)
        self.add("head", np.stack([-7 * np.roll(t, 2) * size, 0 * t, 0 * t], 1), f0, f1)
        return self

    def wind(self, f0, f1, v, gust=0.4, fade=8):
        """Air that moves (metres a second): scarf, hat, tail and ears stream with it."""
        g = 1 + gust * wobble(self.F, 17, self.seed + 31, 1)
        self.wind_v += np.array(v, float)[None] * (g * self.window(f0, f1, fade))[:, None]
        return self

    # ================================================================== solving
    def _spread(self):
        """Named joints -> bones: self.rot[bone] = (n, 3) degrees in bone axes, self.body = hips offset in metres (left, forward, up)."""
        rot = {}

        def put(bone, v):
            if bone in self.B:
                rot[bone] = rot.get(bone, 0) + v
        names = set(self.tracks) | set(self.layers) | set(STAND)
        self.body = np.zeros((self.n, 3))
        self.squash = np.zeros(self.n)
        self.fade_in = {}
        for k in names:
            v = self._value(k)
            base, _, s = k.partition(".")
            x = SIDE.get(s, 1.0)
            a, b, c = v.T
            Z = np.zeros(self.n)
            if k == "body":
                self.body += v * self.h
            elif k == "squash":
                self.squash += a
            elif k in _SPREAD:
                for bone, share in _SPREAD[k]:
                    put(bone, np.stack([a, b, -c], 1) * share)
            elif base == "arm":
                put(f"upper_arm.{s}", np.stack([a, x * c, x * b], 1))
            elif base == "elbow":
                put(f"forearm.{s}", np.stack([a, x * b, Z], 1))
            elif base == "wrist":
                put(f"hand.{s}", np.stack([a, x * c, x * b], 1))
            elif base == "shoulder":
                put(f"shoulder.{s}", np.stack([a, Z, x * b], 1))
            elif base == "leg":
                put(f"thigh.{s}", np.stack([a, x * c, x * b], 1))
            elif base == "knee":
                put(f"shin.{s}", np.stack([-a, Z, Z], 1))
            elif base == "ankle":
                put(f"foot.{s}", np.stack([a, Z, Z], 1))
            elif base == "ear":
                put(f"ear_01.{s}", np.stack([a * 0.6, x * c, -x * b * 0.7], 1))
                put(f"ear_02.{s}", np.stack([a * 0.4, Z, -x * b * 0.3], 1))
            elif k == "tail":
                for i, (l, q) in enumerate(((0.45, 0.30), (0.30, 0.28), (0.15, 0.22), (0.10, 0.12), (0, 0.08), (0, 0)), 1):
                    put(f"tail_{i:02d}", np.stack([a * l + (c if i > 1 else 0), Z, -b * q], 1))
            elif k == "tail_tip":
                put("tail_05", np.stack([a * 0.5, Z, -b * 0.5], 1))
                put("tail_06", np.stack([a * 0.5, Z, -b * 0.5], 1))
            elif k == "hat":
                for i in (1, 2, 3):
                    put(f"hat_{i:02d}", np.stack([a / 3, Z, -b / 3], 1))
            elif k == "jaw":
                put("jaw", np.stack([a, Z, Z], 1))
            elif base == "grip":
                idx = self._value(f"index.{s}")[:, 0] if f"index.{s}" in names else Z
                th = self._value(f"thumb.{s}")[:, 0] if f"thumb.{s}" in names else Z
                for f in "abc":
                    q = a * (1 - idx) if f == "a" else a
                    put(f"finger_{f}_01.{s}", np.stack([q * 62, Z, Z], 1))
                    put(f"finger_{f}_02.{s}", np.stack([q * 70, Z, Z], 1))
                put(f"thumb_01.{s}", np.stack([a * (1 - th) * 34 - th * 24, Z, Z], 1))
                put(f"thumb_02.{s}", np.stack([a * (1 - th) * 40, Z, Z], 1))
            elif base in ("index", "thumb"):
                pass
            elif k in self.B:
                put(k, v)
            else:
                raise KeyError(f"no joint '{k}'. See the list at the top of lib/motion.py")
        self.rot = {k: v if hasattr(v, "__len__") else np.zeros((self.n, 3)) for k, v in rot.items()}

    def _breathe(self):
        if not self.breath:
            return
        f = np.array([p[0] for p in self.breath], float)
        rate = np.interp(self.F, f, [p[1] for p in self.breath])
        depth = np.interp(self.F, f, [p[2] for p in self.breath])
        ph = np.cumsum(rate / 60 / 24) + self.breath_phase
        u = ph % 1.0
        wave = np.where(u < 0.40, smooth(u / 0.40), 1 - smooth((u - 0.40) / 0.52)) - 0.5         # in quicker than out, and a rest
        self.lungs = wave * depth
        w = self.lungs[:, None]
        for bone, v in (("chest", (-2.2, 0, 0)), ("spine_02", (-0.9, 0, 0)), ("neck", (1.6, 0, 0)), ("head", (0.6, 0, 0)), ("shoulder.L", (0, 0, 2.4)), ("shoulder.R", (0, 0, -2.4))):
            self.rot[bone] = self.rot.get(bone, 0) + w * np.array(v)
        self.body[:, 2] += 0.0025 * self.h * self.lungs

    def _object(self):
        """World matrix of the armature object."""
        prev = np.zeros(2)
        for f, v, move in sorted(self.lean_keys, key=lambda e: e[0]):
            self.tilt = self.tilt + (v - prev)[None] * step_curve(self.F - f, move, "soft")[:, None]
            prev = v
        self.lean_keys = []
        p, l = self.tilt.T
        e = np.stack([p, l, self.yaw], 1) if self.euler is None else np.asarray(self.euler, float)
        self.obj_rot = e
        k = np.clip(self.squash, -0.6, 1.0)
        self.obj_scale = np.stack([1 / np.sqrt(1 + k), 1 / np.sqrt(1 + k), 1 + k], 1)
        P = self.base.copy()
        P[:, 2] += self.hop
        self.obj_loc = P
        R = rot_mats(e) * self.obj_scale[:, None, :]
        self.O = to4(R, P)

    def _local(self, bone):
        R = rot_mats(self.rot[bone]) if bone in self.rot else np.tile(np.eye(3), (self.n, 1, 1))
        M = to4(R, np.zeros(3))
        if bone == "hips":
            M[:, 0, 3], M[:, 1, 3], M[:, 2, 3] = self.body[:, 0], self.body[:, 2], self.body[:, 1]
        if bone in self.bone_loc:
            M[:, :3, 3] = self.bone_loc[bone]
        return M

    def _fk(self, bones):
        """World matrices of bones whose parents are already known."""
        for b in bones:
            if b not in self.B:
                continue
            par = self.B[b]["parent"]
            P = self.W[par] if par in self.W else self.O @ self.B[par]["rest"] if par else self.O
            self.W[b] = P @ self.B[b]["L"] @ self._local(b)

    def _tail_of(self, b):
        return self.W[b][:, :3, 3] + self.W[b][:, :3, 1] * self.B[b]["len"]

    # ---- feet
    def _no_dragging(self):
        """Nobody stands on a foot that the body has left behind: where a next step exists, the foot goes up in time."""
        far = 1.15 * sum(self.leg["L"]) + abs(self.ball["L"])
        for s in "LR":
            C = self.contacts[s]
            for c in C[:-1]:
                if not math.isfinite(c["on"]):
                    continue
                t = c["on"] + 2
                while t < c["off"]:
                    P, y = self._base_at(t)
                    r = math.radians(y)
                    if math.hypot(P[0] + SIDE[s] * self.hip_x * math.cos(r) - c["pos"][0], P[1] + SIDE[s] * self.hip_x * math.sin(r) - c["pos"][1]) > far:
                        c["off"] = t
                        break
                    t += 0.5

    def _turned(self, s, c, yaw):
        """Place of a foot that has turned to `yaw` on its ball."""
        a, b, y = math.radians(c["yaw"]), math.radians(yaw), self.ball[s]
        return np.array(c["pos"], float) + np.array((-y * (math.sin(a) - math.sin(b)), y * (math.cos(a) - math.cos(b)), 0))

    def _foot(self, s):
        """World position, yaw and pitch of the foot control over time, from the list of contacts."""
        C = self.contacts[s]
        pos, yaw, pitch, down = np.zeros((self.n, 3)), np.zeros(self.n), np.zeros(self.n), np.zeros(self.n, bool)
        j = 0
        for k, f in enumerate(self.F):
            while j + 1 < len(C) and f >= C[j + 1]["on"]:
                j += 1
            c = C[j]
            if f <= c["off"] or j + 1 >= len(C):
                pos[k], yaw[k], down[k] = c["pos"], c["yaw"], True
                n_in = min(4.0, 0.35 * (c["off"] - c["on"])) if c["off"] < math.inf else 4.0
                toe = c["strike"] * (1 - smooth((f - c["on"]) / max(n_in, 1e-3))) if c["on"] > -math.inf else 0.0
                n_out = min(6.0 + 0.1 * c["peel"], 0.55 * (c["off"] - c["on"])) if c["off"] < math.inf else 0
                up = c["peel"] * smooth((f - c["off"] + n_out) / n_out) if n_out and n_out > 0.01 else 0.0
                pitch[k] = max(up, c["tiptoe"] * float(smooth((f - c["on"]) / 3.0))) - toe if c["strike"] > 0 else max(up, c["tiptoe"], -toe)
                if c["pivot"] and c["off"] < math.inf:
                    yaw[k] = c["yaw"] + c["pivot"] * float(smooth((f - c["on"]) / max(c["off"] - c["on"], 1)))
                    pos[k] = self._turned(s, c, yaw[k])
            else:
                d = C[j + 1]
                q = (f - c["off"]) / max(d["on"] - c["off"], 1e-3)
                w = float(smooth(q))
                A = self._turned(s, c, c["yaw"] + c["pivot"])
                pos[k] = A * (1 - w) + d["pos"] * w
                y0 = c["yaw"] + c["pivot"]
                dy = (d["yaw"] - y0 + 180) % 360 - 180
                yaw[k] = y0 + dy * w
                p1 = -d["strike"] if d["strike"] > 0 else max(-d["strike"], d["tiptoe"])
                pitch[k] = max(c["peel"], c["tiptoe"]) * (1 - float(smooth(q / 0.5))) + p1 * float(smooth((q - 0.5) / 0.5)) + 0
                pos[k, 2] += c["lift"] * math.sin(math.pi * q) ** 0.9
        return pos, yaw, pitch, down

    def _foot_matrix(self, s, pos, yaw, pitch):
        """pitch > 0: the heel is up and the ball stays where it is; pitch < 0: the toes are up and the heel stays. Both meet at 0, so nothing slips."""
        Z = np.zeros(self.n)
        pivot_y = np.where(pitch >= 0, self.ball[s], self.heel[s])
        flat, R = rot_mats(np.stack([Z, Z, yaw], 1)), rot_mats(np.stack([Z, Z, yaw], 1)) @ rot_mats(np.stack([pitch, Z, Z], 1))
        v = np.stack([Z, pivot_y, Z], 1)
        p = pos + np.einsum("nij,nj->ni", flat, v) - np.einsum("nij,nj->ni", R, v)
        return R, p

    def _legs(self):
        """Feet stay where they stand. Too far for the leg: the heel comes up, then the hips come down. In the air the foot follows the leg."""
        self.foot = {}
        need = np.zeros(self.n)
        self._no_dragging()
        self.pulled, self.pulled_at = 0, 0
        for s in "LR":
            self._rooted(s)
            pos, yaw, pitch, down = self._foot(s)
            pos, yaw, pitch, down = self._ride_foot(s, pos, yaw, pitch, down)
            hj = self.W["hips"] @ self.B[f"thigh.{s}"]["L"]
            hj = hj[:, :3, 3]
            Lmax = sum(self.leg[s]) * 0.992 * self.obj_scale[:, 2]
            an = lambda extra: self._ankle(s, pos, yaw, pitch + extra)
            solid = down & (self.air_w[s] < 0.5)
            lo, hi = np.zeros(self.n), np.full(self.n, 46.0)
            far0 = np.linalg.norm(an(lo * 0) - hj, axis=1) > Lmax
            for _ in range(9):
                mid = 0.5 * (lo + hi)
                far = np.linalg.norm(an(mid) - hj, axis=1) > Lmax
                lo, hi = np.where(far, mid, lo), np.where(far, hi, mid)
            fw = pos - hj                                                       # in front of the hip a leg reaches by bending the other knee, behind it by raising the heel
            a_ = np.radians(self.yaw)
            behind = 1 - smooth((fw[:, 0] * np.sin(a_) - fw[:, 1] * np.cos(a_)) / (0.25 * Lmax) + 0.2)
            extra = np.where(far0 & solid, hi, 0.0) * behind
            extra = np.where(solid, np.minimum(envelope(extra, 1, 1.2), 50), extra)
            a = an(extra)
            r = np.linalg.norm(a[:, :2] - hj[:, :2], axis=1)
            v = hj[:, 2] - a[:, 2]
            over = np.where(solid & (np.linalg.norm(a - hj, axis=1) > Lmax), v - np.sqrt(np.maximum(Lmax ** 2 - np.minimum(r, 0.96 * Lmax) ** 2, 0)), 0.0)
            need = np.maximum(need, np.maximum(over, 0))
            self.foot[s] = [pos, yaw, pitch, down, extra]
        if need.max() > 1e-4:
            low = np.minimum(envelope(need, 2, 1.6), 0.45 * sum(self.leg["L"]) + 0.5 * need)
            self.body[:, 2] -= low / self.obj_scale[:, 2]
            self._torso()
        self.ikfoot, self.pole = {}, {}
        for s in "LR":
            pos, yaw, pitch, down, extra = self.foot[s]
            R, p = self._foot_matrix(s, pos, yaw, pitch + extra)
            w = self.air_w[s]
            hj = (self.W["hips"] @ self.B[f"thigh.{s}"]["L"])[:, :3, 3]
            self._fk([f"thigh.{s}", f"shin.{s}", f"foot.{s}"])
            if w.max() > 0:                                                      # blend to the foot of the posed leg
                FM = self.W[f"foot.{s}"] @ np.linalg.inv(self.B[f"foot.{s}"]["rest"]) @ self.B[f"ik_foot.{s}"]["rest"]
                p = p * (1 - w[:, None]) + FM[:, :3, 3] * w[:, None]
                Rf = FM[:, :3, :3] / np.maximum(np.linalg.norm(FM[:, :3, :3], axis=1, keepdims=True), 1e-9)
                R = _blend_rot(R, Rf, w)
            A = p + np.einsum("nij,j->ni", R, self.ankle[s])
            Lmax = sum(self.leg[s]) * 0.996 * self.obj_scale[:, 2]
            d = A - hj
            dist = np.linalg.norm(d, axis=1)
            pull = np.maximum(dist - Lmax, 0)
            hard = pull * (down & (w < 0.01) & (self.ride_w[s] < 0.01))
            inside = hard[PRE:self.n - POST]
            if inside.max() > self.pulled:
                self.pulled, self.pulled_at = float(inside.max()), self.first + int(inside.argmax())
            p = p - unit(d) * pull[:, None]
            A = p + np.einsum("nij,j->ni", R, self.ankle[s])
            if self.has_ground:                                                  # nothing goes through the snow
                gz = self.base[:, 2]
                low = np.minimum(p[:, 2] + np.minimum(0, np.einsum("nij,j->ni", R, np.array((0, self.ball[s], 0)))[:, 2]), p[:, 2] + np.einsum("nij,j->ni", R, np.array((0, self.heel[s], 0)))[:, 2])
                p[:, 2] += np.where(down, 0, np.maximum(gz - low, 0))
                A = p + np.einsum("nij,j->ni", R, self.ankle[s])
            # the knee points between the foot and the hips, always across the leg, so it can never flip
            axis = unit(A - hj)
            f1 = -R[:, :3, 1]
            f2 = self.W["hips"][:, :3, 2]
            fwd = unit(unit(f1) * 0.45 + unit(f2) * 0.55)
            if w.max() > 0:
                kn = self.W[f"shin.{s}"][:, :3, 3] - 0.5 * (hj + self.W[f"foot.{s}"][:, :3, 3])
                fwd = unit(fwd * (1 - w[:, None]) + (unit(kn) * 0.8 + unit(f2) * 0.2) * w[:, None])
            upv = np.array((0, 0, 1.0))
            q = fwd - axis * np.sum(fwd * axis, 1)[:, None]
            m = np.linalg.norm(q, axis=1)
            alt = upv - axis * axis[:, 2:3]
            q = unit(q + alt * np.clip(0.5 - m, 0, 1)[:, None])
            self.pole[s] = 0.5 * (hj + A) + gauss(q, 0.8) * 0.5 * self.h
            self.ikfoot[s] = (R, p)

    def _ankle(self, s, pos, yaw, pitch):
        R, p = self._foot_matrix(s, pos, yaw, pitch)
        return p + np.einsum("nij,j->ni", R, self.ankle[s])

    def _torso(self):
        for b in ("hips", "spine_01", "spine_02", "chest", "neck", "head"):
            self.W.pop(b, None)
        self._fk(("hips", "spine_01", "spine_02", "chest", "neck", "head", "shoulder.L", "shoulder.R"))

    # ---- looking
    def _target(self, t):
        """(n, 3) world positions of anything one can look at."""
        if isinstance(t, Track):
            return np.array([t(f) for f in self.F])
        if callable(t):
            return np.array([np.asarray(t(f), float) for f in self.F])
        if hasattr(t, "matrix_world"):
            if t.type == "ARMATURE" and "head" in t.data.bones:
                z = float(t.data.bones["eye.L"].head_local.z) if "eye.L" in t.data.bones else 0.9 * t.get("film_height", 1)
                return np.array([np.array(anim.object_matrix(t, f) @ Vector((0, 0, z))) for f in self.F])
            return np.tile(np.array(t.matrix_world.translation), (self.n, 1))
        return np.tile(np.array(t, float), (self.n, 1))

    def _look(self):
        eye0 = np.einsum("nij,j->ni", self.W["head"] @ np.linalg.inv(self.B["head"]["rest"]), np.append(self.eye_mid, 1))[:, :3]
        if not self.looks:
            self.looks = [dict(f=float(self.f0), t=None, head=0.0, move=1.0, lead=0.0, blink=False, style="float", exact=None)]
        L = sorted(self.looks, key=lambda q: q["f"])
        chest = self.W["chest"] @ np.linalg.inv(self.B["chest"]["rest"])
        C3 = chest[:, :3, :3] / np.linalg.norm(chest[:, :3, :3], axis=1, keepdims=True)
        ang = []
        for q in L:
            if q["t"] is None:
                v = np.einsum("nij,j->ni", C3, np.array((0, -1.0, 0)))
                P = eye0 + v * 3 * self.h
            else:
                P = self._target(q["t"])
            d = np.einsum("nji,nj->ni", C3, P - eye0)
            yaw = np.degrees(np.arctan2(d[:, 0], -d[:, 1]))
            pit = np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
            q["P"], q["yaw"], q["pit"] = P, yaw, pit
            q["hy"], q["hp"] = _reach(yaw, pit)
            ang.append((yaw, pit))
        yaw, pit = L[0]["hy"] * L[0]["head"], L[0]["hp"] * L[0]["head"]
        dirs, dist = unit(L[0]["P"] - eye0), np.log(np.maximum(np.linalg.norm(L[0]["P"] - eye0, axis=1), 0.02))
        for a, b in zip(L, L[1:]):
            e_h = step_curve(self.F - (b["f"] + b["lead"] + b["move"]), b["move"], b["style"])
            y1, p1 = b["hy"] * b["head"], b["hp"] * b["head"]
            y0, p0 = a["hy"] * a["head"], a["hp"] * a["head"]
            yaw, pit = yaw + (y1 - y0) * e_h, pit + (p1 - p0) * e_h
            e_e = smooth((self.F - b["f"]) / 2.6)[:, None]
            dirs = unit(dirs * (1 - e_e) + unit(b["P"] - eye0) * e_e)
            dist = dist * (1 - e_e[:, 0]) + np.log(np.maximum(np.linalg.norm(b["P"] - eye0, axis=1), 0.02)) * e_e[:, 0]
            k = self.i(b["f"])
            turn = abs(b["yaw"][k] - a["yaw"][k]) + abs(b["pit"][k] - a["pit"][k])
            if b["blink"] or b["blink"] is None and turn > 24 and self.keep_blinks and not any(abs(b["f"] + 3 - f) < 14 for f, _ in self.blinks):
                self.blink(b["f"] + 3)
        yaw, pit = _no_snap(yaw), _no_snap(pit)
        d3 = np.stack([-pit, yaw, 0 * yaw], 1)
        side = np.stack([0 * yaw, 0 * yaw, -0.10 * yaw], 1)                    # a turned head also tips a little
        self.rot["neck"] = self.rot.get("neck", 0) + 0.30 * d3
        self.rot["head"] = self.rot.get("head", 0) + 0.70 * d3 + side
        self._torso()
        eye = np.einsum("nij,j->ni", self.W["head"] @ np.linalg.inv(self.B["head"]["rest"]), np.append(self.eye_mid, 1))[:, :3]
        P = eye0 + dirs * np.exp(dist)[:, None]
        if np.abs(self.dart).max() > 0:                                          # darts turn the line of sight
            d = P - eye
            y, p = np.radians(self.dart).T
            lat = np.stack([-d[:, 1], d[:, 0], 0 * y], 1)
            P = P + lat * np.tan(y)[:, None] + np.stack([0 * y, 0 * y, np.linalg.norm(d, axis=1) * np.tan(p)], 1)
        # the pupils never roll out of sight: he looks as far round as an eye goes and no further (a thing right in front of the nose may cross them)
        H = unit_cols((self.W["head"] @ np.linalg.inv(self.B["head"]["rest"]))[:, :3, :3])
        d = np.einsum("nji,nj->ni", H, P - eye)
        far = np.linalg.norm(d, axis=1)
        y, p = np.degrees(np.arctan2(d[:, 0], -d[:, 1])), np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
        up = np.where(p < 0, EYE_DOWN, EYE_UP)
        r = np.hypot(y / EYE_SIDE, p / up)                                        # an ellipse: far aside AND far down together is less of each
        k = np.where(r > 0.55, 0.55 + 0.45 * np.tanh((r - 0.55) / 0.45), r) / np.maximum(r, 1e-6)
        y1, p1 = y * k, p * k
        near = 1 - smooth((far - 0.16 * self.h) / (0.10 * self.h))
        y1, p1 = np.radians(y1 * (1 - near) + y * near), np.radians(p1 * (1 - near) + p * near)
        v = np.stack([np.sin(y1) * np.cos(p1), -np.cos(y1) * np.cos(p1), np.sin(p1)], 1) * np.maximum(far, 0.05 * self.h)[:, None]
        self.gaze = eye + np.einsum("nij,nj->ni", H, v)

    # ---- arms
    def _arms(self):
        self.grips = {}
        for s in "LR":
            x = SIDE[s]
            ua, fa, hd = f"upper_arm.{s}", f"forearm.{s}", f"hand.{s}"
            self._fk((ua, fa, hd))
            events = sorted(self.paws[s], key=lambda e: e["f"])
            if events and any(e["space"] != "free" for e in events):
                fk = self.W[hd][:, :3, 3].copy()
                S = self.W[ua][:, :3, 3]
                elbow_fk = self.W[fa][:, :3, 3].copy()
                chest = self.W["chest"]
                CR = unit_cols(chest[:, :3, :3])
                T, Pl, sw, ik = fk.copy(), None, np.zeros(self.n), np.zeros(self.n)
                hold, prev_h = np.zeros(self.n), 0.0
                axis0 = unit(fk - S)
                pole_fk = elbow_fk - S - axis0 * np.sum((elbow_fk - S) * axis0, 1)[:, None]
                pole_fk = unit(pole_fk + 1e-6)
                prevX, prev_ik, prev_sw = fk, np.zeros(self.n), 0.0
                for e in events:
                    X, on = self._paw_target(e, s, fk, CR), 0.0 if e["space"] == "free" else 1.0
                    E = np.ones(self.n) if e["f"] <= self.f0 + 1 else step_curve(self.F - e["f"], e["move"], e["style"])
                    T = T + (X - prevX) * E[:, None]
                    ik = ik + (on - prev_ik) * np.clip(E, 0, 1)
                    h = 1.0 if e["space"] == "world" else 0.0
                    hold, prev_h = hold + (h - prev_h) * np.clip(E, 0, 1), h
                    sw = sw + (e["swivel"] - prev_sw) * E
                    prevX, prev_ik, prev_sw = X, on, e["swivel"]
                if s in self.sways:
                    T = T + np.einsum("nij,nj->ni", CR, self.sways[s] * np.array((x, -1.0, 1.0))) * self.arm_len * ik[:, None]
                out = np.einsum("nij,j->ni", CR, np.array((x * 0.50, -0.80, -0.42)))
                l1, l2 = self.B[ua]["len"], self.B[fa]["len"]
                sc = np.linalg.norm(chest[:, :3, 0], axis=1)
                l1, l2 = l1 * sc, l2 * sc
                d = T - S
                D = np.linalg.norm(d, axis=1)
                D2 = np.clip(D, np.abs(l1 - l2) + 0.12 * l1, (l1 + l2) * 0.998)
                a = unit(d)
                pole = unit(pole_fk * (1 - ik[:, None]) + out * ik[:, None])
                pole = pole - a * np.sum(pole * a, 1)[:, None]
                pole = unit(pole + 1e-6)
                ang = np.radians(-x * sw)
                pole = pole * np.cos(ang)[:, None] + np.cross(a, pole) * np.sin(ang)[:, None]
                ca = np.clip((l1 ** 2 + D2 ** 2 - l2 ** 2) / (2 * l1 * D2), -1, 1)
                El = S + a * (l1 * ca)[:, None] + pole * (l1 * np.sqrt(1 - ca ** 2))[:, None]
                Wr = S + a * D2[:, None]
                yu, yf = unit(El - S), unit(Wr - El)
                X_ = unit(np.cross(pole, a))
                Mu, Mf = np.stack([X_, yu, np.cross(X_, yu)], 2), np.stack([X_, yf, np.cross(X_, yf)], 2)
                k = np.clip(ik, 0, 1)
                Pu = unit_cols((self.W[f"shoulder.{s}"] @ self.B[ua]["L"])[:, :3, :3])
                Bu = _blend_rot(rot_mats(self.rot.get(ua, np.zeros((self.n, 3)))), np.einsum("nji,njk->nik", Pu, Mu), smooth(k * 4))
                self.rot[ua] = np.degrees(mats_to_euler(Bu))
                self._fk((ua,))
                Pf = unit_cols((self.W[ua] @ self.B[fa]["L"])[:, :3, :3])
                Bf = _blend_rot(rot_mats(self.rot.get(fa, np.zeros((self.n, 3)))), np.einsum("nji,njk->nik", Pf, Mf), smooth(k * 4))
                self.rot[fa] = np.degrees(mats_to_euler(Bf))
                self._fk((fa, hd))
                self.hold[s] = np.clip(hold, 0, 1)
            if self.sdf is not None:
                self._clear_head(s)
            for st in self.sticks:
                if st["side"] == s:
                    self._grip_stick(st, s)
            for t in self.thumbs:
                if t["side"] == s:
                    self._thumb_up(t, s)
            for t in self.palms:
                if t["side"] == s:
                    self._show_palm(t, s)
            if self.sdf is not None and not any(t["side"] == s for t in self.sticks + self.thumbs):
                self._thumb_out(s)
            self.grips[s] = self.W[hd][:, :3, 3] + self.W[hd][:, :3, 1] * self.B[hd]["len"] * 0.65
        if self.sdf is not None and self.yields is not None:
            self._head_yields()

    # ---- hanging from one paw
    def hang(self, side, f0, f1, point, way=(0.20, 0.05, 1.0), reach=0.97, fade=(3, 4)):
        """He hangs from a paw: whatever hips and torso do, the body is placed so that this shoulder lies a stretched arm below `point` (a place, or a function of the frame, in the world).
        way: direction from the shoulder to the paw in his own upright frame (outwards, forward, up), or a function of the frame that gives it in the world (a swing). The paw itself is set with a.paw(side, ..., "world"). The body path of the shot takes over again within fade[1] frames after f1."""
        self.hanging.append((side, float(f0), float(f1), point, way if callable(way) else np.array(way, float), reach, fade))
        return self

    def _hangs(self):
        for s, f0, f1, point, way, reach, fade in self.hanging:
            w = smooth((self.F - f0 + fade[0]) / fade[0]) * (1 - smooth((self.F - f1) / fade[1]))
            T = np.array([point(f) for f in self.F], float) if callable(point) else np.tile(np.asarray(point, float), (self.n, 1))
            y = np.radians(self.yaw)
            if callable(way):
                d = unit(np.array([way(f) for f in self.F], float)) * reach * self.arm_len
            else:
                v = unit(way[None])[0] * reach * self.arm_len
                l, q = SIDE[s] * v[0], -v[1]
                d = np.stack([np.cos(y) * l - np.sin(y) * q, np.sin(y) * l + np.cos(y) * q, 0 * y + v[2]], 1)
            S = self.W[f"shoulder.{s}"] @ self.B[f"upper_arm.{s}"]["L"]
            self.base = self.base + (T - d - S[:, :3, 3]) * w[:, None]
            self._object()
            self.W = {"root": self.O @ self.B["root"]["rest"]}
            self._torso()

    # ---- arms and head
    def head_yields(self, frames=None, limit=(24.0, 32.0, 28.0)):
        """Where a paw holds on to something the arm cannot get out of the way: there the head does, as a climber's does (nod, turn, tilt in degrees at most). frames: [(first, last), ...] or None = everywhere."""
        self.yields = (frames, np.array(limit, float))

    def _head_yields(self):
        B0, J = self.B["head"]["rest"], self.W["head"][:, :3, 3]
        pts, m = [], []
        for s in "LR":
            S, E, W_ = (self.W[f"{b}.{s}"][:, :3, 3] for b in ("upper_arm", "forearm", "hand"))
            h = self.W[f"hand.{s}"][:, :3, 1] * self.B[f"hand.{s}"]["len"]
            pts += [S + (E - S) * t for t in (0.5, 0.75, 1.0)] + [E + (W_ - E) * t for t in (0.25, 0.5, 0.75, 1.0)] + [W_ + h * t for t in (0.2, 0.7)]
            m += [0.80 * self.sdf[3], 0.90 * self.sdf[3]] + [self.sdf[3]] * 5 + [self.sdf[4]] * 2
        X = np.stack(pts, 1)
        m = np.array(m)
        M = self.W["head"]
        Y = np.einsum("nji,nkj->nki", unit_cols(M[:, :3, :3]), X - J[:, None])     # arm points in the frame of the head bone

        def pen(P, r):
            """P (frames r, states, 3) degrees -> how deep every arm point lies."""
            n, k = P.shape[:2]
            R = rot_mats(P.reshape(-1, 3)).reshape(n, k, 3, 3)
            Z = np.einsum("nkji,npj->nkpi", R, Y[r])
            return np.maximum(m - self._skin(Z @ B0[:3, :3].T + B0[:3, 3]), 0)
        every = np.arange(self.n)
        d0 = pen(np.zeros((self.n, 1, 3)), every)[:, 0].max(-1)
        on = d0 > 0.014
        if self.yields[0] is not None:
            on &= np.any([(self.F >= a) & (self.F <= b) for a, b in self.yields[0]], axis=0)
        near = np.convolve(on, np.ones(21), "same") > 0.5
        if not near.any():
            return
        lim = self.yields[1]
        size, pace = lim * 0.85, np.array((7.0, 9.0, 8.0))
        ax = [np.arange(-l, l + 1, 8.0) for l in lim]
        grid = np.array([(a, b, c) for a in ax[0] - ax[0][len(ax[0]) // 2] for b in ax[1] - ax[1][len(ax[1]) // 2] for c in ax[2] - ax[2][len(ax[2]) // 2]])
        ch = np.zeros((self.n, 3))
        edge = np.flatnonzero(np.diff(np.concatenate([[0], near.astype(int), [0]])))

        def path(P, r):
            c = np.sum((pen(P, r) / 0.007) ** 2, -1) + np.sum((P / size) ** 2, -1) * 1.5
            Q = P / pace
            best, frm = c[0] + (np.sum(Q[0] ** 2, -1) if r[0] > 0 else 0), []
            for i in range(1, len(r)):
                q0, q1 = Q[i - 1], Q[i]
                w = best[:, None] + np.sum(q0 ** 2, -1)[:, None] + np.sum(q1 ** 2, -1)[None] - 2 * q0 @ q1.T
                j = w.argmin(0)
                frm.append(j)
                best = w[j, np.arange(len(j))] + c[i]
            if r[-1] < self.n - 1:
                best = best + np.sum(Q[-1] ** 2, -1)
            j = [int(best.argmin())]
            for t in reversed(frm):
                j.append(int(t[j[-1]]))
            return np.array([P[i, q] for i, q in enumerate(reversed(j))])
        for lo, hi in zip(edge[::2], edge[1::2]):
            r = np.arange(lo, hi)
            g = path(np.tile(grid[None], (len(r), 1, 1)), r)
            for step in (4.0, 2.0, 1.0):
                fine = np.array(np.meshgrid(*[(-1, 0, 1)] * 3, indexing="ij")).reshape(3, -1).T * step
                g = path(np.clip(g[:, None] + fine[None], -lim, lim), r)
            ch[r] = g
        w = np.exp(-0.5 * (np.arange(-4, 5) / 1.5) ** 2)
        ch = np.stack([np.convolve(np.pad(ch[:, i], 4, mode="edge"), w / w.sum(), "valid") for i in range(3)], 1)
        R = np.einsum("nij,njk->nik", rot_mats(self.rot.get("head", np.zeros((self.n, 3))) + np.zeros((self.n, 3))), rot_mats(ch))
        self.rot["head"] = np.degrees(np.unwrap(mats_to_euler(R), axis=0))
        self.W.pop("head", None)
        self._fk(("head",))
        d1 = pen(ch[:, None], every)[:, 0].max(-1)
        self.cleared["head"] = dict(before=d0, after=d1, change=ch)
        k = int(np.abs(ch).max(1).argmax())
        print(f"[motion] {self.rig.name}: the head gives way to the arms, most on f{int(self.F[k])} by {tuple(int(v) for v in np.rint(ch[k]))} degrees; deepest {1000 * d0.max():.0f} -> {1000 * d1.max():.0f} mm")

    def keep_clear(self, path, sleeve=0.068, paw=0.052):
        """Sleeves and paws stay out of the cheeks: path = grid of distances to the skin of the head (assets/09/tools/head_sdf.py). The smallest change wins: the elbow swings out, then the paw goes outwards, forward, down."""
        z = np.load(path)
        self.sdf = (z["d"].astype(np.float32), z["lo"].astype(np.float32), float(z["step"]), sleeve, paw)

    def _skin(self, X):
        """Distance of points (.., 3), in the space he was built in, to the skin of the head."""
        d, lo, st = self.sdf[:3]
        q = (X - lo) / st
        n = np.array(d.shape) - 1
        out = np.linalg.norm(np.maximum(np.maximum(-q, q - n), 0), axis=-1) * st
        q = np.clip(q, 0, n - 1e-3)
        i = q.astype(int)
        t = (q - i).astype(np.float32)
        r = 0.0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    w = (t[..., 0] if a else 1 - t[..., 0]) * (t[..., 1] if b else 1 - t[..., 1]) * (t[..., 2] if c else 1 - t[..., 2])
                    r = r + w * d[i[..., 0] + a, i[..., 1] + b, i[..., 2] + c]
        return r + out

    def _clear_head(self, s):
        x, ua, fa, hd = SIDE[s], f"upper_arm.{s}", f"forearm.{s}", f"hand.{s}"
        W = {b: self.W[b].copy() for b in (ua, fa, hd)}
        S, E0, W0 = (W[b][:, :3, 3] for b in (ua, fa, hd))
        l1, l2 = np.linalg.norm(E0 - S, axis=1), np.linalg.norm(W0 - E0, axis=1)
        hand = W[hd][:, :3, 1] * self.B[hd]["len"]
        back = np.linalg.inv(self.W["head"] @ np.linalg.inv(self.B["head"]["rest"]))
        CR = unit_cols(self.W["chest"][:, :3, :3])
        a0 = unit(W0 - S)
        p0 = E0 - S - a0 * np.sum((E0 - S) * a0, 1)[:, None]
        k = smooth(np.linalg.norm(p0, axis=1) / (0.10 * l1))[:, None]             # a straight arm has no elbow side: down and back then
        out = np.einsum("nij,j->ni", CR, np.array((x * 0.50, -0.80, -0.42)))
        out = out - a0 * np.sum(out * a0, 1)[:, None]
        p0 = unit(unit(p0 + 1e-9) * k + unit(out) * (1 - k))

        def arm(P, r):
            """Joints for changes P (frames r, states, [swing in degrees, out, forward, down in metres])."""
            T = W0[r][:, None] + np.einsum("nij,nkj->nki", CR[r], np.stack([x * P[..., 1], -P[..., 3], P[..., 2]], -1))
            d = T - S[r][:, None]
            D = np.linalg.norm(d, axis=-1)
            L1, L2 = l1[r][:, None], l2[r][:, None]
            a = d / np.maximum(D, 1e-6)[..., None]
            D = np.clip(D, np.abs(L1 - L2) + 0.12 * L1, (L1 + L2) * 0.998)
            A = a0[r][:, None]
            q = p0[r][:, None]
            v, c = np.cross(A, a), np.sum(A * a, -1)[..., None]                   # the shortest turn from the old line to the new one
            q = q * c + np.cross(v, q) + v * np.sum(v * q, -1)[..., None] / np.maximum(1 + c, 0.05)
            t = np.radians(-x * P[..., 0])[..., None]
            q = q * np.cos(t) + np.cross(a, q) * np.sin(t)
            ca = np.clip((L1 ** 2 + D ** 2 - L2 ** 2) / (2 * L1 * D), -1, 1)
            return S[r][:, None] + a * (L1 * ca)[..., None] + q * (L1 * np.sqrt(1 - ca ** 2))[..., None], S[r][:, None] + a * D[..., None], a, q

        def depth(P, r):
            """Cost of what is inside the head, and the deepest point in metres."""
            E, Wr, _, _ = arm(P, r)
            S_, h = S[r][:, None], hand[r][:, None]
            pts = [S_ + (E - S_) * t for t in (0.5, 0.75, 1.0)] + [E + (Wr - E) * t for t in (0.33, 0.66, 1.0)] + [Wr + h * t for t in (0.2, 0.7)]
            X = np.stack(pts, 2)
            X = np.einsum("nij,nkpj->nkpi", back[r][:, :3, :3], X) + back[r][:, None, None, :3, 3]
            m = np.array([0.85 * self.sdf[3], 0.95 * self.sdf[3]] + [self.sdf[3]] * 4 + [self.sdf[4]] * 2)       # near the shoulder the cheek lies on the arm, fur covers that
            pen = np.maximum(m - self._skin(X), 0)
            return np.sum((pen / 0.006) ** 2 * np.array([1, 1, 1, 1, 1, 1, 1, 0.3]), -1), pen[..., :7].max(-1)

        held = self.hold.get(s, np.zeros(self.n))
        Z = np.zeros((self.n, 1, 4))
        pen = depth(Z, np.arange(self.n))[1][:, 0]
        if pen.max() < 0.006:
            self._paw_on_skin(s, back)
            return
        size = np.array((45.0, 0.07, 0.06, 0.07))                                  # what a change costs
        pace = np.array((28.0, 0.045, 0.045, 0.045))                               # and what a change from frame to frame costs
        near = np.convolve(pen > 0.004, np.ones(25), "same") > 0.5
        edge = np.flatnonzero(np.diff(np.concatenate([[0], near.astype(int), [0]])))
        ch = np.zeros((self.n, 4))
        grid = np.array([(a, b, c, d) for a in np.arange(-140, 141, 20.0) for b in (0, 0.06, 0.12, 0.18) for c in (0, 0.07, 0.14) for d in (0, 0.07, 0.14, 0.21)])

        def path(P, r):
            c = depth(P, r)[0] + (P[..., 0] / size[0]) ** 2 + np.sum((P[..., 1:] / size[1:]) ** 2, -1) * (1 + 35 * held[r] ** 6)[:, None]
            Q = P / pace
            best, frm = c[0] + (np.sum(Q[0] ** 2, -1) if r[0] > 0 else 0), []
            for i in range(1, len(r)):
                q0, q1 = Q[i - 1], Q[i]
                m = best[:, None] + np.sum(q0 ** 2, -1)[:, None] + np.sum(q1 ** 2, -1)[None] - 2 * q0 @ q1.T
                j = m.argmin(0)
                frm.append(j)
                best = m[j, np.arange(len(j))] + c[i]
            if r[-1] < self.n - 1:
                best = best + np.sum(Q[-1] ** 2, -1)
            j = [int(best.argmin())]
            for t in reversed(frm):
                j.append(int(t[j[-1]]))
            return np.array([P[i, q] for i, q in enumerate(reversed(j))])

        for lo, hi in zip(edge[::2], edge[1::2]):
            r = np.arange(lo, hi)
            g = path(np.tile(grid[None], (len(r), 1, 1)), r)
            for step in ((10.0, 0.03, 0.035, 0.035), (5.0, 0.015, 0.018, 0.018), (3.0, 0.008, 0.01, 0.01)):
                fine = np.array(np.meshgrid(*[(-1, 0, 1)] * 4, indexing="ij")).reshape(4, -1).T * np.array(step)
                P = g[:, None] + fine[None]
                P[..., 1:] = np.maximum(P[..., 1:], 0)
                g = path(P, r)
            ch[r] = g
        w = np.exp(-0.5 * (np.arange(-3, 4) / 1.1) ** 2)
        ch = np.stack([np.convolve(np.pad(ch[:, i], 3, mode="edge"), w / w.sum(), "valid") for i in range(4)], 1)
        ch[~near] = 0
        every = np.arange(self.n)
        E1, W1, a1, q1 = (v[:, 0] for v in arm(ch[:, None], every))
        n0, n1 = np.cross(p0, a0), np.cross(q1, a1)
        frame = lambda y, n: np.stack([n, y, np.cross(n, y)], 2)
        R = {}
        for b, y0, y1 in ((ua, unit(E0 - S), unit(E1 - S)), (fa, unit(W0 - E0), unit(W1 - E1))):
            m0, m1 = unit(n0 - y0 * np.sum(n0 * y0, 1)[:, None]), unit(n1 - y1 * np.sum(n1 * y1, 1)[:, None])
            R[b] = np.einsum("nij,nkj->nik", frame(y1, m1), frame(y0, m0)) @ unit_cols(W[b][:, :3, :3])
        R[hd] = unit_cols(W[hd][:, :3, :3])                                        # the gesture stays half where it was in the world
        for b, w_ in ((ua, 1.0), (fa, 1.0), (hd, 0.5)):
            par = self.B[b]["parent"]
            L = np.einsum("nji,njk->nik", unit_cols((self.W[par] @ self.B[b]["L"])[:, :3, :3]), R[b])
            was = rot_mats(self.rot.get(b, np.zeros((self.n, 3))))
            self.rot[b] = np.degrees(mats_to_euler(np.where(near[:, None, None], _blend_rot(was, L, np.full(self.n, w_)), was)))
            self._fk((b,))
        left = depth(ch[:, None], every)[1][:, 0]
        self.cleared[s] = dict(before=pen, after=left, change=ch)
        self._paw_on_skin(s, back)

    def _paw_on_skin(self, s, back):
        """The paw bends at the wrist until its fingers lie along the head instead of pointing into it."""
        hd = f"hand.{s}"
        tips = [self.B[b]["rest"][:3, 3] for b in self.B if b.startswith("finger_") and b.endswith(f"02.{s}")]
        Lp = 1.25 * max(np.linalg.norm(t - self.B[hd]["rest"][:3, 3]) for t in tips) if tips else 1.6 * self.B[hd]["len"]
        M0 = unit_cols(self.W[hd][:, :3, :3])
        Wr, y = self.W[hd][:, :3, 3], M0[:, :, 1].copy()
        put = lambda X: np.einsum("nij,nj->ni", back[:, :3, :3], X) + back[:, :3, 3]
        for turn in range(8):
            push = np.zeros((self.n, 3))
            for t, m in ((0.55, self.sdf[4]), (1.0, 0.9 * self.sdf[4])):
                X = put(Wr + y * Lp * t)
                d = self._skin(X)
                need = np.maximum(m - d, 0)
                g = np.stack([self._skin(X + v) - self._skin(X - v) for v in np.eye(3) * 0.02], 1)
                g = unit(np.einsum("nji,nj->ni", back[:, :3, :3], g) + 1e-9)
                push = np.where((need / t > np.linalg.norm(push, axis=1))[:, None], g * (need / t)[:, None], push)
            if np.abs(push).max() < 0.002:
                break
            y = unit(y * Lp + 0.8 * push)
        turned = np.degrees(np.arccos(np.clip(np.sum(y * M0[:, :, 1], 1), -1, 1)))
        if turned.max() < 1:
            return
        v, c = np.cross(M0[:, :, 1], y), np.sum(M0[:, :, 1] * y, 1)
        K = np.zeros((self.n, 3, 3))
        K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -v[:, 2], v[:, 1], v[:, 2], -v[:, 0], -v[:, 1], v[:, 0]
        R = np.eye(3)[None] + K + K @ K / np.maximum(1 + c, 0.05)[:, None, None]
        P = unit_cols((self.W[f"forearm.{s}"] @ self.B[hd]["L"])[:, :3, :3])
        L = np.einsum("nji,njk->nik", P, R @ M0)
        was = rot_mats(self.rot.get(hd, np.zeros((self.n, 3))))
        w = np.exp(-0.5 * (np.arange(-3, 4) / 1.1) ** 2)
        on = np.convolve(np.pad((turned > 1).astype(float), 3, mode="edge"), w / w.sum(), "valid")
        self.rot[hd] = np.degrees(mats_to_euler(_blend_rot(was, L, np.where(turned > 1, np.clip(on * 1.4, 0, 1), 0))))
        self._fk((hd,))

    def _thumb_out(self, s):
        """A thumb that would end in the cheek lies down along the fingers or across the palm."""
        hd, b1, b2 = f"hand.{s}", f"thumb_01.{s}", f"thumb_02.{s}"
        if b1 not in self.B or b2 not in self.B:
            return
        self._fk((hd, b1, b2))
        back = np.linalg.inv(self.W["head"] @ np.linalg.inv(self.B["head"]["rest"]))
        H, M1 = unit_cols(self.W[hd][:, :3, :3]), unit_cols(self.W[b1][:, :3, :3])
        J, K = self.W[b1][:, :3, 3], self.W[b2][:, :3, 3]
        E = K + unit(self.W[b2][:, :3, 1]) * self.B[b2]["len"]
        P = np.einsum("nji,nkj->nki", H, np.stack([(J + K) / 2, K, (K + E) / 2, E], 1) - J[:, None])       # in the space of the paw
        grid = np.array([(c, w) for c in np.arange(-20, 91, 10.0) for w in np.arange(-60, 61, 10.0)])       # curl over the palm, sideways
        C, D = np.radians(grid).T
        Rx = np.stack([np.stack([1 + 0 * C, 0 * C, 0 * C], 1), np.stack([0 * C, np.cos(C), -np.sin(C)], 1), np.stack([0 * C, np.sin(C), np.cos(C)], 1)], 1)
        Rz = np.stack([np.stack([np.cos(D), -np.sin(D), 0 * D], 1), np.stack([np.sin(D), np.cos(D), 0 * D], 1), np.stack([0 * D, 0 * D, 1 + 0 * D], 1)], 1)
        R = Rz @ Rx
        X = np.einsum("nij,gjk,npk->ngpi", H, R, P) + J[:, None, None]
        X = np.einsum("nij,ngpj->ngpi", back[:, :3, :3], X) + back[:, None, None, :3, 3]
        pen = np.maximum(np.array((0.014, 0.024, 0.026, 0.024)) - self._skin(X), 0)
        still = int(np.flatnonzero((grid == 0).all(1))[0])
        if pen[:, still].max() < 0.004:
            return
        cost = np.sum((pen / 0.006) ** 2, -1) + np.sum((grid / np.array((70.0, 45.0))) ** 2, 1)
        Q = grid / 14.0
        pace = np.sum((Q[:, None] - Q[None]) ** 2, -1)
        best, frm = cost[0], []
        for i in range(1, self.n):
            m = best[:, None] + pace
            j = m.argmin(0)
            frm.append(j)
            best = m[j, np.arange(len(j))] + cost[i]
        j = [int(best.argmin())]
        for t in reversed(frm):
            j.append(int(t[j[-1]]))
        ch = grid[j[::-1]]
        w = np.exp(-0.5 * (np.arange(-4, 5) / 1.6) ** 2)
        ch = np.stack([np.convolve(np.pad(ch[:, i], 4, mode="edge"), w / w.sum(), "valid") for i in range(2)], 1)
        C, D = np.radians(ch).T
        c, d, cs, ds = np.cos(C), np.cos(D), np.sin(C), np.sin(D)
        R = np.stack([np.stack([d, -ds * c, ds * cs], 1), np.stack([ds, d * c, -d * cs], 1), np.stack([0 * c, cs, c], 1)], 1)
        new = H @ R @ np.transpose(H, (0, 2, 1)) @ M1
        L = unit_cols((self.W[hd] @ self.B[b1]["L"])[:, :3, :3]) if self.B[b1]["parent"] == hd else unit_cols((self.W[self.B[b1]["parent"]] @ self.B[b1]["L"])[:, :3, :3])
        self.rot[b1] = np.degrees(mats_to_euler(np.einsum("nji,njk->nik", L, new)))
        self._fk((b1, b2))

    def _paw_target(self, e, s, fk, CR):
        x, at, sp = SIDE[s], e["at"], e["space"]
        n = self.n
        if sp == "free":
            return fk
        if sp == "clap":
            mid = 0.5 * (self.W["upper_arm.L"][:, :3, 3] + self.W["upper_arm.R"][:, :3, 3]) if "upper_arm.R" in self.W and "upper_arm.L" in self.W else self._mid_shoulder()
            v = np.stack([x * (0.10 + 0.26 * at[1]) * self.arm_len, np.full(n, -0.22 * self.arm_len), np.full(n, 0.62 * self.arm_len)], 1)
            return mid + np.einsum("nij,nj->ni", CR, v)
        if isinstance(at, Track) or callable(at):
            return np.array([np.asarray(at(f), float) for f in self.F])
        if hasattr(at, "matrix_world"):
            return self._target(at)
        a = np.asarray(at, float)
        if a.ndim == 2:
            return a
        if sp == "world":
            return np.tile(a, (n, 1))
        if sp == "head":
            M = self.W["head"] @ np.linalg.inv(self.B["head"]["rest"])
            p = self.head_c + np.array((x * a[0] * self.head_r[0], -a[1] * self.head_r[1], a[2] * self.head_r[2]))
            return np.einsum("nij,j->ni", M, np.append(p, 1))[:, :3]
        if sp == "chest":
            M = self.W["chest"] @ np.linalg.inv(self.B["chest"]["rest"])
            p = self.B[f"upper_arm.{s}"]["rest"][:3, 3] + np.array((x * a[0], -a[1], a[2])) * self.arm_len
            return np.einsum("nij,j->ni", M, np.append(p, 1))[:, :3]
        if sp == "hips":
            M = self.W["hips"] @ np.linalg.inv(self.B["hips"]["rest"])
            p = self.B["hips"]["rest"][:3, 3] + np.array((x * a[0], -a[1], a[2])) * self.arm_len
            return np.einsum("nij,j->ni", M, np.append(p, 1))[:, :3]
        raise ValueError(f"paw(): unknown space '{sp}', use chest, head, hips, world or free")

    def _mid_shoulder(self):
        M = self.W["chest"] @ np.linalg.inv(self.B["chest"]["rest"])
        p = 0.5 * (self.B["upper_arm.L"]["rest"][:3, 3] + self.B["upper_arm.R"]["rest"][:3, 3])
        return np.einsum("nij,j->ni", M, np.append(p, 1))[:, :3]

    def _grip_stick(self, st, s):
        """Turn the paw so that the stick lies across the palm."""
        d0 = unit(np.array([np.asarray(st["dir"](f), float) for f in self.F]))
        sl0 = np.array([float(st["slide"](f)) for f in self.F]) if callable(st["slide"]) else np.full(self.n, float(st["slide"]))
        fr = None if st["front"] is None else np.array([np.asarray(st["front"](f), float) for f in self.F])
        hd = f"hand.{s}"
        cur = self.W[hd][:, :3, :3].copy()
        d, sl = d0, sl0
        for turn in range(5 if st["touch"] else 1):
            self._palm(hd, s, cur, d)
            L = self.B[hd]["len"]
            p = self.W[hd][:, :3, 3] + self.W[hd][:, :3, 1] * L * 0.62 + self.W[hd][:, :3, 2] * L * 0.42
            ref = fr if fr is not None else self.W[hd][:, :3, 1]
            y = -unit(ref - d * np.sum(ref * d, 1)[:, None])
            if st["touch"] and turn < 4:
                d, sl = d0, sl0
                for f, G, before, after in st["touch"]:
                    w = np.where(self.F <= f, smooth((self.F - f + before) / before), 1 - smooth((self.F - f) / after))
                    v = np.asarray(G, float) - y * st["tip"][1] - p                # the tip stands off the axis by the hook
                    m = np.linalg.norm(v, axis=1)
                    d = unit(d * (1 - w[:, None]) + v / m[:, None] * w[:, None])
                    sl = sl * (1 - w) + (st["tip"][2] - m) * w
        for f in "abc":
            for q, v in (("01", 74), ("02", 82)):
                self.rot[f"finger_{f}_{q}.{s}"] = np.tile((v, 0, 0), (self.n, 1)).astype(float)
        st["d"], st["y"], st["p"] = d, y, p - d * sl[:, None]
        st["tip_track"] = Track(self.f0, st["p"] + d * st["tip"][2] + y * st["tip"][1])

    def _thumb_up(self, t, s):
        hd = f"hand.{s}"
        w = smooth((self.F - t["f0"] + t["blend"]) / t["blend"]) * (1 - smooth((self.F - t["f1"]) / t["blend"]))
        R = np.linalg.inv(self.B[hd]["rest"])[:3, :3]
        side = R @ (self.B[f"thumb_01.{s}"]["rest"][:3, 3] - self.B[hd]["rest"][:3, 3])                       # where the thumb sits, in the space of the paw
        sg = 1.0 if side[0] >= 0 else -1.0
        up, y = np.asarray(t["up"], float), np.asarray(t["point"], float)
        up = up / np.linalg.norm(up)
        y = y - up * (y @ up)
        y = y / np.linalg.norm(y)
        x = up * sg
        M = np.tile(np.stack([x, y, np.cross(x, y)], 1), (self.n, 1, 1))
        P = unit_cols((self.W[f"forearm.{s}"] @ self.B[hd]["L"])[:, :3, :3])
        B = _blend_rot(rot_mats(self.rot.get(hd, np.zeros((self.n, 3)))), np.einsum("nji,njk->nik", P, M), w)
        self.rot[hd] = np.degrees(mats_to_euler(B))
        self._fk((hd,))

    def _show_palm(self, t, s):
        hd = f"hand.{s}"
        w = smooth((self.F - t["f0"] + t["blend"]) / t["blend"]) * (1 - smooth((self.F - t["f1"]) / t["blend"]))
        to = np.array([np.asarray(t["to"](f) if callable(t["to"]) else t["to"], float) for f in self.F])
        z = unit(to - self.W[hd][:, :3, 3])                                        # fingers curl from Y towards Z: Z is the palm
        y = np.broadcast_to(np.asarray(t["up"], float), (self.n, 3))
        y = unit(y - z * np.sum(y * z, 1)[:, None])
        M = np.stack([np.cross(y, z), y, z], 2)
        P = unit_cols((self.W[f"forearm.{s}"] @ self.B[hd]["L"])[:, :3, :3])
        self.rot[hd] = np.degrees(mats_to_euler(_blend_rot(rot_mats(self.rot.get(hd, np.zeros((self.n, 3)))), np.einsum("nji,njk->nik", P, M), w)))
        self._fk((hd,))

    def _palm(self, hd, s, cur, d):
        fore = unit(self.W[f"forearm.{s}"][:, :3, 1])
        y = fore - d * np.sum(fore * d, 1)[:, None]
        m = np.linalg.norm(y, axis=1, keepdims=True)
        fall = unit(cur[:, :, 1] - d * np.sum(cur[:, :, 1] * d, 1)[:, None])
        k = smooth((m - 0.10) / 0.25)
        y = unit(y / np.maximum(m, 1e-6) * k + fall * (1 - k))
        sg = np.sign(np.sum(cur[:, :, 0] * d, 1))
        sg = np.where(np.mean(sg) >= 0, 1.0, -1.0)
        X_ = d * sg
        M = np.stack([X_, y, np.cross(X_, y)], 2)
        P = unit_cols((self.W[f"forearm.{s}"] @ self.B[hd]["L"])[:, :3, :3])
        self.rot[hd] = np.degrees(mats_to_euler(np.einsum("nji,njk->nik", P, M)))
        self._fk((hd,))

    # ---- springs
    CHAINS = (("tail", [f"tail_{i:02d}" for i in range(1, 7)], "hips"), ("ear.L", ["ear_01.L", "ear_02.L"], "head"), ("ear.R", ["ear_01.R", "ear_02.R"], "head"), ("hat", ["hat_01", "hat_02", "hat_03"], "head"),
              ("scarf_a", [f"scarf_a_{i:02d}" for i in range(1, 5)], "chest"), ("scarf_b", [f"scarf_b_{i:02d}" for i in range(1, 5)], "chest"))

    def _springs(self):
        n = self.n
        yawR = [Matrix.Rotation(math.radians(y), 3, "Z") for y in self.yaw]
        body0 = self.W["hips"][:, :3, 3]
        body1 = self.W["neck"][:, :3, 3]
        rad = self.info.get("torso_w", 0.15 * self.h) * 0.92
        gz = self.base[:, 2]
        for s in "LR":                                                          # a.stretch("arm.R", ...)
            st = self.stretches.get(f"arm.{s}")
            if st is not None:
                for a_, b_ in ((f"upper_arm.{s}", f"forearm.{s}"), (f"forearm.{s}", f"hand.{s}")):
                    self.bone_loc[b_] = (st - 1)[:, None] * (np.linalg.inv(self.B[b_]["L"][:3, :3]) @ np.array((0.0, self.B[a_]["len"], 0.0)))
        for name, bones, parent in self.CHAINS:
            if self.detail == 0 and name in ("hat", "scarf_a", "scarf_b"):
                continue
            sp = self.spring.get(name)
            if sp is None or bones[0] not in self.B:
                continue
            sub = 3 if self.detail else 2
            dt = 1 / 24 / sub
            om = 2 * math.pi * sp["stiff"] * (1.25 - 0.5 * self.weight)
            c_rel, c_air = 2 * sp["damp"] * om * (1 - sp["air"]), 2 * sp["damp"] * om * sp["air"]
            P = [Matrix(m) for m in self.W[parent]]
            Ls = [Matrix(self.B[b]["L"]) for b in bones]
            ln = [self.B[b]["len"] for b in bones]
            loc = [[Matrix(q) for q in self._local(b)] for b in bones]
            rest_dir = [Vector(self.B[b]["rest"][:3, 1]) for b in bones]
            st = self.stretches.get(name)
            if st is not None:                                                  # each joint moves out along the bone before it
                for j in range(1, len(bones)):
                    d = np.linalg.inv(self.B[bones[j]]["L"][:3, :3]) @ np.array((0.0, ln[j - 1], 0.0))
                    self.bone_loc[bones[j]] = (st - 1)[:, None] * d
                    loc[j] = [Matrix.Translation(Vector(v)) @ m for v, m in zip(self.bone_loc[bones[j]], loc[j])]
            hang, lim, fi = sp["hang"], math.radians(sp["limit"]), self.firm.get(name)
            X, V, prev = [None] * len(bones), [Vector((0, 0, 0)) for _ in bones], [None] * len(bones)
            out = [np.empty((n, 3, 3)) for _ in bones]
            floor = name == "tail" or name.startswith("scarf")
            cloth = name.startswith("scarf")
            last = P[0]
            pulls = [(w_, [np.array([np.asarray(fn(f, j), float) for f in self.F]) for j in range(len(bones))]) for nm, w_, fn in self.pulls if nm == name]
            for k in range(n):
                wind = Vector(self.wind_v[k])
                rounds = 40 * sub if k == 0 else sub
                a_, b_ = Vector(body0[k]), Vector(body1[k])
                ax = b_ - a_
                ax2 = max(ax.length_squared, 1e-9)
                for q in range(rounds):
                    M = P[k] if k == 0 else last.lerp(P[k], (q + 1) / sub) if q + 1 < sub else P[k]
                    for j in range(len(bones)):
                        T0 = M @ Ls[j] @ loc[j][k]
                        head = T0.to_translation()
                        R0 = T0.to_quaternion()
                        y = R0 @ Vector((0, 1, 0))
                        L_ = ln[j] if st is None else ln[j] * float(st[k])
                        d = y
                        if hang:
                            g = yawR[k] @ rest_dir[j]
                            d = (y + (g - y) * hang).normalized()
                        for w_, T_ in pulls:
                            if w_[k] > 0:
                                g = Vector(T_[j][k]) - head
                                if g.length > 1e-5:
                                    d = d.slerp(g.normalized(), float(w_[k]), g.normalized())
                        goal = head + d * L_
                        if X[j] is None:
                            X[j] = goal.copy()
                            prev[j] = goal.copy()
                        gv = (goal - prev[j]) / dt if not (k == 0) else Vector((0, 0, 0))
                        prev[j] = goal
                        acc = (goal - X[j]) * (om * om) - (V[j] - gv) * c_rel - (V[j] - wind) * c_air
                        v = V[j] + acc * dt
                        x = X[j] + v * dt
                        e = x - head
                        e = e.normalized() if e.length > 1e-6 else d.copy()
                        an = e.angle(d, 0.0)
                        lm = lim if fi is None else lim * (1 - float(fi[k]))
                        if an > lm:
                            e = d.slerp(e, lm / an, d)
                        x = head + e * L_
                        if cloth:                                               # the scarf lies on the coat, not in it
                            t = max(0.0, min(1.0, (x - a_).dot(ax) / ax2))
                            c = a_ + ax * t
                            o = x - c
                            if o.length < rad and o.length > 1e-6:
                                x = c + o * (rad / o.length)
                                e = (x - head).normalized()
                                x = head + e * L_
                        if floor and self.has_ground and x.z < gz[k] + 0.03 * self.h:
                            x.z = gz[k] + 0.03 * self.h
                            e = (x - head).normalized()
                            x = head + e * L_
                        V[j] = (x - X[j]) / dt
                        if V[j].length > 30:
                            V[j] *= 30 / V[j].length
                        X[j] = x
                        R1 = y.rotation_difference(e) @ R0
                        M1 = Matrix.LocRotScale(head, R1, T0.to_scale())
                        if q == rounds - 1:
                            out[j][k] = np.array(((M @ Ls[j]).to_quaternion().inverted() @ R1).to_matrix())
                        M = M1
                last = P[k]
            for j, b in enumerate(bones):
                self.rot[b] = np.degrees(mats_to_euler(out[j]))
        self._fk([b for _, bs, _ in self.CHAINS for b in bs])

    # ================================================================== writing
    def solve(self):
        """Everything except writing: afterwards where() works."""
        self._spread()
        self._breathe()
        self._object()
        self.W = {"root": self.O @ self.B["root"]["rest"]}
        self._torso()
        self._hangs()
        self._look()
        self._legs()
        self._arms()
        self._springs()
        return self

    def where(self, bone, part=0.0):
        """Track of a bone in the world; part 0 = its joint, 1 = its tip; "grip.R" = the inside of the paw; "eyes"."""
        if bone.startswith("grip."):
            return Track(self.f0, self.grips[bone[-1]])
        if bone == "eyes":
            M = self.W["head"] @ np.linalg.inv(self.B["head"]["rest"])
            return Track(self.f0, np.einsum("nij,j->ni", M, np.append(self.eye_mid, 1))[:, :3])
        if bone not in self.W:
            self._fk((bone,))
        return Track(self.f0, self.W[bone][:, :3, 3] + part * self.B[bone]["len"] * self.W[bone][:, :3, 1])

    def on_body(self, bone, offset):
        """Track of a point fixed to a bone: offset (his left, forward, up) in metres from the bone's joint, in the way he was built."""
        M = self.W[bone] @ np.linalg.inv(self.B[bone]["rest"])
        p = self.B[bone]["rest"][:3, 3] + np.array((offset[0], -offset[1], offset[2]))
        return Track(self.f0, np.einsum("nij,j->ni", M, np.append(p, 1))[:, :3])

    def finish(self):
        if self.done:
            raise RuntimeError("finish() was already called for this Actor")
        self.solve()
        rig, a = self.rig, PRE - 1                                                # one frame before the shot, for motion blur
        first = self.first - 1
        z = lambda v: np.asarray(v)[a:]
        for i in range(3):
            anim.bake(rig, "location", i, first, z(self.obj_loc[:, i]))
            anim.bake(rig, "rotation_euler", i, first, z(np.radians(self.obj_rot[:, i])))
        if np.abs(self.squash).max() > 1e-5:
            for i in range(3):
                anim.bake(rig, "scale", i, first, z(self.obj_scale[:, i]))
        path_ = lambda b, p: f'pose.bones["{b}"].{p}'
        skip = {f"{b}.{s}" for b in ("thigh", "shin", "foot") for s in "LR"}
        for b, v in self.bone_loc.items():
            for i in range(3):
                anim.bake(rig, path_(b, "location"), i, first, z(v[:, i]))
        for b, v in self.rot.items():
            if b in skip or b not in self.B:
                continue
            r = np.radians(v)
            for i in range(3):
                if np.abs(r[:, i]).max() > 1e-6:
                    anim.bake(rig, path_(b, "rotation_euler"), i, first, z(r[:, i]))
        for i, col in enumerate((0, 2, 1)):
            anim.bake(rig, path_("hips", "location"), i, first, z(self.body[:, col]))
        Oi = np.linalg.inv(self.O)
        for s in "LR":
            R, p = self.ikfoot[s]
            M = np.linalg.inv(self.B[f"ik_foot.{s}"]["rest"]) @ Oi @ to4(R, p)
            e = mats_to_euler(M[:, :3, :3])
            q = np.linalg.inv(self.B[f"pole_knee.{s}"]["rest"]) @ Oi @ to4(np.tile(np.eye(3), (self.n, 1, 1)), self.pole[s])
            for i in range(3):
                anim.bake(rig, path_(f"ik_foot.{s}", "location"), i, first, z(M[:, i, 3]))
                anim.bake(rig, path_(f"ik_foot.{s}", "rotation_euler"), i, first, z(e[:, i]))
                anim.bake(rig, path_(f"pole_knee.{s}", "location"), i, first, z(q[:, i, 3]))
        g = np.linalg.inv(self.B["look_target"]["rest"]) @ Oi @ to4(np.tile(np.eye(3), (self.n, 1, 1)), self.gaze)
        for i in range(3):
            anim.bake(rig, path_("look_target", "location"), i, first, z(g[:, i, 3]))
        for f, ob in sorted(self.exact_looks, key=lambda e: e[0]):
            anim.look(rig, f, ob, eyes=1.0)
        for q in self.looks:                                                     # back from a glued look to the baked gaze
            if self.exact_looks and q.get("exact") is None and q["f"] > self.exact_looks[0][0]:
                anim.look(rig, q["f"], None, eyes=1.0)
        self._write_face(first, a)
        self._write_props(first, a)
        big = 1e6
        rig["film_contacts"] = json.dumps([(s, max(-big, c["on"]), min(big, c["off"]), bool(np.maximum(self.air_w[s], self.ride_w[s])[self.i(max(c["on"], self.f0)):self.i(min(c["off"], self.f1)) + 1].max() > 0.01))
                                           for s in "LR" for c in self.contacts[s]])       # for measuring: assets/09/tools/act.py --measure
        self.done = True
        if self.pulled > 0.03 * self.h:
            print(f"[motion] {rig.name}: on f{self.pulled_at} a standing foot was {100 * self.pulled:.0f} cm out of reach of the leg; it slides there. Add steps or bring the body closer")
        return self

    def _write_face(self, first, a):
        self._life_blinks()
        have = {}
        for o in anim.face_meshes(self.rig):
            for k in o.data.shape_keys.key_blocks:
                have.setdefault(k.name, []).append(o.data.shape_keys)
        for name in set(self.face_tracks) | {"blink.L", "blink.R"}:
            v, prev = np.zeros(self.n), 0.0
            for f, x, move, style in sorted(self.face_tracks.get(name, []), key=lambda e: e[0]):
                v += (x - prev) * (np.ones(self.n) if f <= self.f0 + 1 else step_curve(self.F - f, move, style))
                prev = x
            if name.startswith("blink"):
                v = np.maximum(v, self.blink_l[name[-1]] * (1 - 0) + 0 * v)
            v = np.clip(v, 0, 1)
            if name.startswith("wide"):
                v = v * (1 - self.blink_l[name[-1]])                             # lids do both, so the blink wins
            if v.max() < 1e-4:
                continue
            for sk in have.get(name, []):
                anim.bake(sk, f'key_blocks["{name}"].value', 0, first, v[a:])

    def _life_blinks(self):
        r = getattr(self, "_auto_blinks", None)
        if not r:
            return
        closed = np.zeros(self.n)
        for k in "LR":
            v, prev = np.zeros(self.n), 0.0
            for f, x, move, style in sorted(self.face_tracks.get(f"blink.{k}", []), key=lambda e: e[0]):
                v += (x - prev) * step_curve(self.F - f, move, style)
                prev = x
            closed = np.maximum(closed, v)
        f = r[0] + self.rnd.randint(6, 50)
        while f < r[1] - 5:
            if not any(abs(f - b) < 22 + h for b, h in self.blinks) and closed[self.i(f)] < 0.6:
                self.blink(f)
                if self.rnd.random() < 0.14 and f + 9 < r[1] - 5:
                    self.blink(f + 9)
            f += self.rnd.randint(48, 96)

    def _write_props(self, first, a):
        for c in self.carried:
            ob, b = c["ob"], c["bone"]
            anim.hold(ob, self.rig, b, c["first"], c["last"], upright=True)
            if b not in self.W:
                self._fk((b,))
            ln = self.B[b]["len"]
            part = 0.65 if b.startswith("hand") else 1.0
            p = self.W[b][:, :3, 3] + self.W[b][:, :3, 1] * ln * part
            p = gauss(p, 0.7)
            L, g = c["length"], 9.81
            th, om = np.zeros(2), np.zeros(2)
            acc = np.gradient(np.gradient(p, 1 / 24, axis=0), 1 / 24, axis=0)
            out = np.zeros((self.n, 2))
            sub = 6
            dt = 1 / 24 / sub
            wn = math.sqrt(g / L)
            for k in range(self.n):
                for _ in range(sub):
                    drive = -acc[k, :2] * c["swing"] / L
                    om = om + (drive * np.cos(th) - g / L * np.sin(th) * (1 + np.clip(acc[k, 2] / g, -0.7, 3)) - 2 * c["damp"] * wn * om) * dt
                    th = np.clip(th + om * dt, -1.35, 1.35)
                out[k] = th
            # leaning by th.x towards +X is a turn about +Y by -th.x for something that hangs
            e = np.stack([out[:, 1], -out[:, 0], np.radians(self.yaw)], 1)
            for i in range(3):
                anim.bake(ob, "rotation_euler", i, first, e[a:, i])
            c["swing_track"] = Track(self.f0, p + np.stack([L * np.sin(out[:, 0]), L * np.sin(out[:, 1]), -L * np.cos(np.linalg.norm(out, axis=1))], 1))
        for st in self.sticks:
            ob = st["ob"]
            d, y = st["d"], st["y"]                                               # local -Y, the hook of the pole
            R = np.stack([np.cross(y, d), y, d], 2)
            e = mats_to_euler(R)
            for i in range(3):
                anim.bake(ob, "location", i, first, st["p"][a:, i])
                anim.bake(ob, "rotation_euler", i, first, e[a:, i])


def unit_cols(R):
    return R / np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-9)


def _blend_rot(A, B, w):
    """Shortest-way blend of rotation matrices (n, 3, 3)."""
    w = np.clip(np.asarray(w, float), 0, 1)
    if w.max() <= 0:
        return A
    if w.min() >= 1:
        return B
    out = np.array(A, float)
    for k in np.flatnonzero(w > 0):
        if w[k] >= 1:
            out[k] = B[k]
        else:
            out[k] = np.array(Matrix(A[k]).to_quaternion().slerp(Matrix(B[k]).to_quaternion(), float(w[k])).to_matrix())
    return out


# ====================================================================================================== one-liners
def idle(rig, first, last, pos=None, yaw=None, seed=0, mood="content", look=None, head=0.5, pose="relaxed", energy=1.0, detail=1, finish=True):
    """Stand there and be alive."""
    a = Actor(rig, first, last, seed=seed, pos=pos, yaw=yaw, energy=energy, detail=detail)
    p = POSES[pose] if isinstance(pose, str) else pose
    a.pose(a.f0, mirror(p) if seed % 2 else p)
    a.mood(a.f0, mood)
    if look is not None:
        a.look(a.f0, look, head=head)
    a.alive()
    return a.finish() if finish else a


def walk(rig, first, last, way, gait="walk", cycle=None, seed=0, mood="content", energy=1.0, detail=1, finish=True, **kw):
    """Walk through the whole shot."""
    a = Actor(rig, first, last, seed=seed, energy=energy, detail=detail)
    a.walk(first, last, way, gait, cycle, **kw)
    a.mood(a.f0, mood)
    a.alive(shift=0)
    return a.finish() if finish else a


def waltz(lead, follow, first, last, centre, turn=180.0, start=0.0, gap=None, seed=0, hold=None, rise=1.0, moods=("content", "delighted"), downbeat=None, solve_only=False, detail=1, stride=None, place=None, begin=None):
    """A couple, 3/4 at 90 BPM: 48 frames a bar. Down and long on beat 1, up on 2, up and close on 3. Where the legs are too short for the way, the steps become small leaps.
    place(who, frame) -> (x, y, yaw in degrees), who = 0 lead, 1 follow: your own way for the two instead of centre / turn / gap, e.g. from stage.waltz_partner.
    centre(frame) -> (x, y) of the couple. turn: degrees a bar (sign = direction). start: yaw of the lead on `downbeat` (default: the first bar line of the shot).
    hold: "closed" (one paw out, one on the back), "both" (both paws, for a tall and a small one), "open" (one paw). None picks by height. Returns the two Actors.
    With follow=None one dancer waltzes alone. begin: the dance starts on this frame (a bar line); before it he only stands on his place, and everything else is yours (use solve_only=True, add, finish)."""
    down = downbeat if downbeat is not None else 48 * ((first - 1) // 48) + 1
    stood = ([], [])
    A = [Actor(lead, first, last, seed=seed, detail=detail)] + ([Actor(follow, first, last, seed=seed + 1, detail=detail)] if follow else [])
    big, small = max(a.h for a in A), min(a.h for a in A)
    if hold is None:
        hold = "both" if small < 0.72 * big else "closed"
    if gap is None:
        gap = 0.5 * sum(a.info["torso_w"] for a in A) * 1.3 + 0.16 * small + (0.10 * big if hold == "both" else 0.14 * big) if follow else 0.0
    F = A[0].F
    beat = (F - down) / 16.0
    bar = beat / 3.0
    # the turn happens mostly on 1 and 2
    fr = bar - np.floor(bar)
    ang = start + turn * (np.floor(bar) + 0.35 * fr + 0.65 * (fr - np.sin(2 * math.pi * fr) / (2 * math.pi) * -0.55))
    ang = gauss(ang, 2.0)
    if place is None:
        C = np.array([np.asarray(centre(f), float)[:2] for f in F])
    else:
        own = [np.array([np.asarray(place(q, f), float)[:3] for f in F]) for q in range(len(A))]
        ang = np.degrees(np.unwrap(np.radians(own[0][:, 2])))
        turn = 48 * float(np.median(np.diff(ang)))
    for q, a in enumerate(A):
        sg = 1 if q == 0 else -1                                                 # they face each other
        yaw = ang + (0 if q == 0 else 180)
        r = np.radians(ang)
        fwd = np.stack([np.sin(r), -np.cos(r)], 1)
        off = gap if follow else 0.0
        share = 0.5 + 0.5 * (A[1 - q].weight - a.weight) * 0.6 if follow else 0.5        # the light one goes round the heavy one
        P = C - fwd * sg * off * (share if follow else 0) if place is None else own[q][:, :2]
        if place is not None:
            yaw = np.degrees(np.unwrap(np.radians(own[q][:, 2])))
        a.base[:, :2] = P
        a.base[:, 2] = a.ground(P[:, 0], P[:, 1])
        a.yaw = yaw.copy()
        a.contacts = {"L": [], "R": []}
        S = stride if stride is not None else 0.10 * a.h
        lo, hi = int(math.floor((a.f0 - down) / 48)) - 1, int(math.ceil((a.f1 - down) / 48)) + 1
        seq = []
        for b in range(lo, hi):
            for k in range(3):
                seq.append((down + 48 * b + 16 * k - (0.6 if k == 1 else 0), b, k))
        lead_foot = "L" if q == 0 else "R"
        other = {"L": "R", "R": "L"}
        for j, (f, b, k) in enumerate(seq):
            s = lead_foot if (3 * b + k) % 2 == 0 else other[lead_foot]
            nxt = seq[j + 2][0] if j + 2 < len(seq) else f + 32
            move = 9.0 if k == 0 else 7.5
            off_f = nxt - (9.0 if seq[min(j + 2, len(seq) - 1)][2] == 0 else 7.5)
            # no longer on this foot than the leg can follow
            reach = 0.72 * sum(a.leg["L"])
            hipway = lambda t: np.array(a._base_at(t)[0][:2]) + SIDE[s] * a.hip_x * np.array((math.cos(math.radians(a._base_at(t)[1])), math.sin(math.radians(a._base_at(t)[1]))))
            h0 = hipway(f)
            while off_f > f + 4 and np.linalg.norm(hipway(off_f) - h0) > 2 * reach:
                off_f -= 0.5
            stood[q].append((f, off_f))
            mid = f + 0.46 * (off_f - f)
            Pm, ym = a._base_at(mid)
            y0, y1 = a._base_at(f + 1)[1], a._base_at(off_f)[1]
            r = math.radians(ym)
            ahead = S * (1 if b % 2 == 0 else -1) * sg if k == 0 and off_f - f > 18 else 0.0
            wide = a.hip_x * (0.95 if k != 1 else 1.35)
            x, y = SIDE[s] * wide, -ahead
            X, Y = Pm[0] + x * math.cos(r) - y * math.sin(r), Pm[1] + x * math.sin(r) + y * math.cos(r)
            half = 0.5 * (y1 - y0)
            a._land(s, f, (X, Y, a.ground(X, Y)), y0 * 0.6 + ym * 0.4 + SIDE[s] * 5, off=off_f, move=move, lift=0.028 * a.h, peel=30, strike=6 if k == 0 else -8, pivot=1.2 * half, tiptoe=9.0 if k == 0 else 17.0)
        on = np.ones(a.n) if begin is None else smooth((a.F - begin + 5) / 7)
        if begin is not None:                                                   # stands until the first step
            for s in "LR":
                a.contacts[s] = [c for c in a.contacts[s] if c["on"] >= begin - 0.5]
                rest = dict(lift=0.03, peel=20.0, strike=8.0, pivot=0.0, tiptoe=0.0)
                a.contacts[s][:0] = [dict(on=-math.inf, off=begin - 4, pos=a.spot(s, a.first), yaw=a._base_at(a.first)[1] + SIDE[s] * 8, **{**rest, "peel": 0.0}),
                                     dict(on=begin - 3.0, off=max(begin - 1.5, a.contacts[s][0]["on"] - 5), pos=a.spot(s, begin - 3), yaw=a._base_at(begin - 3)[1] + SIDE[s] * 8, **rest)]
            stood[q][:] = [e for e in stood[q] if e[0] >= begin]
        for (f, _), (_, off_) in zip(stood[q][1:], stood[q][:-1]):                       # nobody on the ground: a small leap
            if f - off_ > 1:
                t = np.clip((a.F - off_) / (f - off_), 0, 1)
                a.hop += min(0.045 * a.h, 0.0055 * (f - off_)) * 4 * t * (1 - t)
        # down, up, up
        u = fr * 3
        zz = np.interp(u, [0, 0.28, 1.0, 1.7, 2.3, 3.0], [-0.055, -0.080, 0.010, 0.030, 0.012, -0.055]) * rise
        zz = gauss(zz, 1.6)
        sway = np.sin(2 * math.pi * bar / 2)
        O = np.zeros(a.n)
        w = a.weight
        L = lambda name, *v: a.layers.__setitem__(name, a.layers.get(name, 0) + np.stack([x if hasattr(x, "__len__") else O + x for x in v], 1) * on[:, None])
        L("body", 0.012 * sway * sg, 0.0, zz * (0.9 + 0.3 * w) - 0.006)
        L("hips", -30 * np.minimum(zz, 0) * 1.0, 0, 5 * sway)
        L("torso", -4 + 40 * np.minimum(zz, 0) * -0.4, 0, -11 * np.roll(sway, 3))
        L("head", -2 + 60 * np.roll(zz, 3), 10 if follow else 0, 8 * np.roll(sway, 5))
        L("tail", 10 + 60 * np.roll(zz, 5), -np.sign(turn) * 22, 3)
        L("ear.L", 60 * np.roll(zz, 4), 0, 0)
        L("ear.R", 60 * np.roll(zz, 4), 0, 0)
        a.mood(a.f0, moods[q % len(moods)])
        a.alive(shift=0, energy=0.8, breath=(28, 1.2))
    if follow:
        a, b = A
        for q in A:
            q._spread(); q._breathe(); q._object()
            q.W = {"root": q.O @ q.B["root"]["rest"]}
            q._torso(); q._legs(); q._fk(("upper_arm.L", "upper_arm.R"))
        sh = lambda q, s: q.W[f"upper_arm.{s}"][:, :3, 3]
        reach = min(a.arm_len, b.arm_len)
        r = np.radians(ang)
        fwd = np.stack([np.sin(r), -np.cos(r), 0 * r], 1)
        left = np.stack([np.cos(r), np.sin(r), 0 * r], 1)

        def meet(sa, sb, out, up):
            """A point both can reach, out to the side."""
            m = 0.5 * (sh(a, sa) + sh(b, sb))
            lo = np.minimum(sh(a, sa)[:, 2], sh(b, sb)[:, 2]) + 0.55 * reach
            m = m + left * (out * reach)[:, None] if hasattr(out, "__len__") else m + left * out * reach
            m[:, 2] = np.minimum(m[:, 2] + up * reach, lo)
            return m
        pulse = 0.10 * np.roll(np.interp(fr * 3, [0, 0.3, 1.6, 3], [-1, -1, 1, -1]), 3)
        if hold == "closed":
            p = meet("L", "R", 0.55, 0.05)
            p[:, 2] += pulse * reach
            back = sh(b, "L") * 0.55 + sh(b, "R") * 0.45 - fwd * -0.0 + fwd * (0.55 * b.info["torso_w"]) - left * 0.35 * b.info["torso_w"]
            back[:, 2] -= 0.15 * b.arm_len
            on = sh(a, "R") - left * 0.10 * a.arm_len + fwd * 0.10 * a.arm_len
            on[:, 2] += 0.10 * a.arm_len
            sets = (("L", p, a, 12), ("R", p, b, 12), ("R", back, a, 34), ("L", on, b, 40))
        elif hold == "both":
            p, q_ = meet("L", "R", 0.30, 0.0), meet("R", "L", -0.30, 0.0)
            p[:, 2] += pulse * reach
            q_[:, 2] -= 0.4 * pulse * reach
            sets = (("L", p, a, 15), ("R", p, b, 15), ("R", q_, a, 15), ("L", q_, b, 15))
        else:
            p = meet("L", "R", 0.6, 0.15)
            sets = (("L", p, a, 12), ("R", p, b, 12))
        for s, pt, who, sw in sets:
            who.paws[s] = [dict(f=float(who.f0), at=pt, space="world", move=1.0, style="float", swivel=sw)]
        faces = {id(q): Track(q.f0, np.einsum("nij,j->ni", q.W["head"] @ np.linalg.inv(q.B["head"]["rest"]), np.append(q.eye_mid, 1))[:, :3]) for q in A}
        for me, you in ((a, b), (b, a)):
            if not me.looks:
                me.look(me.f0, faces[id(you)], head=0.55)
            me.rot, me.W = {}, {}
    if not solve_only:
        for a in A:
            a.finish()
    return A


# ====================================================================================================== crowds
class Variation:
    pass


def crowd(i, seed=1):
    """Differences for member i: delay in frames, tempo factor, energy, phase 0-1, seed, mood, side (preferred paw)."""
    r = random.Random(i * 9176 + seed * 131 + 5)
    v = Variation()
    v.seed, v.delay, v.tempo, v.energy, v.phase = 100 + i * 7 + seed, r.uniform(0, 18), r.uniform(0.86, 1.16), r.uniform(0.7, 1.35), r.random()
    v.mood, v.side = r.choice(["content", "delighted", "content", "smirk", "delighted", "awe"]), r.choice("LR")
    v.pose = r.choice(["relaxed", "proud", "hands_on_hips", "relaxed", "listen", "shy"])
    return v


def stagger(frame, i, spread=10, seed=1):
    """The frame on which member i reacts to something that happens on `frame`: never before it, most of them soon, a few late."""
    r = random.Random(i * 5741 + seed * 77 + 3)
    return frame + 2 + spread * r.random() ** 1.6
