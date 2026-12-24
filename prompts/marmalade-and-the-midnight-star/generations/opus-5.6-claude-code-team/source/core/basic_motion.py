"""The plainest possible motion for stand-ins and tests: an idle that breathes and blinks, and a walk whose feet do not slide.
The real library is lib/motion.py (09). Use that one for the film."""
import math
import random

import numpy as np
from mathutils import Euler, Matrix, Vector

from . import anim, rig_core, world


def _smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def arms_down(rig, first, amount=26, swing=None):
    """Bring the arms from the A-pose to the sides."""
    for s, x in rig_core.SIDES:
        anim.pose(rig, first, {f"upper_arm.{s}": (6, 0, x * -amount), f"forearm.{s}": (22, 0, 0)})


def idle(rig, first, last, seed=0, energy=1.0, feet=True):
    """Breathing, a slow weight shift, tail and ears alive, blinks every two to four seconds."""
    rnd = random.Random(seed * 7919 + 13)
    F = np.arange(first, last + 1)
    ph, per = rnd.uniform(0, 6.28), rnd.uniform(58, 74)
    br = np.sin(2 * math.pi * F / per + ph)
    d = math.radians
    h = rig.get("film_height", 1.0)
    P = lambda b, p: f'pose.bones["{b}"].{p}'
    has = rig.data.bones.keys()
    if "spine_01" in has and "upper_arm.L" in has and rig.get("film_rig") == "biped":
        arms_down(rig, first)
        anim.bake(rig, P("chest", "rotation_euler"), 0, first, d(1.6 * energy) * br)
        anim.bake(rig, P("spine_01", "rotation_euler"), 2, first, d(2.2 * energy) * np.sin(2 * math.pi * F / (per * 2.7) + ph))
        anim.bake(rig, P("hips", "location"), 0, first, 0.012 * h * energy * np.sin(2 * math.pi * F / (per * 2.7) + ph + 0.4))
        anim.bake(rig, P("hips", "location"), 1, first, 0.004 * h * br - 0.012 * h)
        anim.bake(rig, P("head", "rotation_euler"), 2, first, d(3.0 * energy) * np.sin(2 * math.pi * F / (per * 1.9) + ph * 2))
        for i in range(1, 7):
            anim.bake(rig, P(f"tail_{i:02d}", "rotation_euler"), 2, first, d(5.0 + 1.5 * i) * energy * np.sin(2 * math.pi * F / 66 + ph - 0.55 * i))
    elif "neck_01" in has:
        anim.bake(rig, P("neck_01", "rotation_euler"), 0, first, d(2.5) * br)
        anim.bake(rig, P("head", "rotation_euler"), 2, first, d(4.0) * np.sin(2 * math.pi * F / (per * 2.2) + ph))
    f = first + rnd.randint(8, 50)
    while f < last - 6:
        anim.blink(rig, f)
        f += rnd.randint(48, 96)


def walk(rig, first, last, path, cycle=24, lift=0.10, bounce=0.022, sway=0.02, lean=4.0, ground=world.ground_z):
    """Walk along path(t) -> (x, y), t from 0 to 1 over the frames. cycle: frames for two steps. The root travels, the feet are locked to the ground.

    Every frame is keyed. A foot keeps one world position and one heading while it is down, rolls over the ball, and swings in an arc."""
    n = last - first + 1
    h = rig["film_height"]
    info = rig_core.info(rig)
    T = np.linspace(0, 1, n)
    P = np.array([path(t) for t in T], float)
    D = np.gradient(P, axis=0)
    yaw = np.unwrap(np.arctan2(D[:, 0], -D[:, 1]))
    root = rig.data.bones["root"].matrix_local
    zs = np.array([ground(x, y) for x, y in P])
    anim.place(rig, (0, 0, 0), 0)
    for i, v in enumerate((P[:, 0], P[:, 1], zs)):
        anim.bake(rig, 'pose.bones["root"].location', i, first, v)
    anim.bake(rig, 'pose.bones["root"].rotation_euler', 2, first, yaw)

    def at(f):
        """Body position and heading at a (fractional, possibly outside) frame."""
        k = f - first
        if k < 0:
            return P[0] + D[0] * k, yaw[0]
        if k > n - 1:
            return P[-1] + D[-1] * (k - n + 1), yaw[-1]
        j = np.arange(n)
        return np.array([np.interp(k, j, P[:, 0]), np.interp(k, j, P[:, 1])]), float(np.interp(k, j, yaw))
    stance = 0.60                                             # share of the cycle a foot is on the ground
    for s, x in rig_core.SIDES:
        off = Vector(rig.data.bones[f"ik_foot.{s}"].head_local)
        ball = info["sole"][f"foot.{s}"]["ball"][1]
        phase = 0.0 if s == "L" else 0.5

        def spot(c):
            """Where this foot stands during step number c: under the body at mid stance."""
            mid = first + (c - phase + stance / 2) * cycle
            p, a = at(mid)
            q = Euler((0, 0, a)).to_matrix() @ Vector((off.x * 0.8, 0, 0))
            X, Y = p[0] + q.x, p[1] + q.y
            return Vector((X, Y, ground(X, Y))), a
        locs, rots = [], []
        for k in range(n):
            c = k / cycle + phase
            i, u = math.floor(c), c - math.floor(c)
            A, a0 = spot(i)
            if u < stance:
                q = u / stance
                heel = 34 * _smooth((q - 0.62) / 0.38)
                toe = 14 * (1 - _smooth(q / 0.16))
                pos, a = A, a0
                pitch = heel if heel > 0 else -toe
                pivot = ball if pitch > 0 else info["sole"][f"foot.{s}"]["heel"][1]
                up = 0.0
            else:
                q = (u - stance) / (1 - stance)
                B, a1 = spot(i + 1)
                w = _smooth(q)
                pos = A.lerp(B, w)
                da = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
                a = a0 + da * w
                pitch = 34 * (1 - _smooth(q / 0.45)) - 14 * _smooth((q - 0.55) / 0.45)
                pivot = ball * (1 - w) + info["sole"][f"foot.{s}"]["heel"][1] * w
                up = lift * h * math.sin(math.pi * q)
            flat = Euler((0, 0, a)).to_matrix()
            R = flat @ Euler((math.radians(pitch), 0, 0)).to_matrix()
            v = Vector((0, pivot, 0))
            world_pos = pos + flat @ v - R @ v + Vector((0, 0, up))
            # into the space of the root bone at this frame
            M = Matrix.LocRotScale(Vector((P[k, 0], P[k, 1], zs[k])), Euler((0, 0, yaw[k])), None)
            rest = root.inverted() @ rig.data.bones[f"ik_foot.{s}"].matrix_local
            b = rest.inverted() @ (root @ M).inverted() @ (Matrix.Translation(world_pos) @ R.to_4x4())
            locs.append(b.to_translation())
            rots.append(b.to_euler("XYZ", rots[-1]) if rots else b.to_euler("XYZ"))
        for i in range(3):
            anim.bake(rig, f'pose.bones["ik_foot.{s}"].location', i, first, [v[i] for v in locs])
            anim.bake(rig, f'pose.bones["ik_foot.{s}"].rotation_euler', i, first, [v[i] for v in rots])
    c = 2 * math.pi * np.arange(n) / cycle
    d = math.radians
    B = lambda b, i, v, p="rotation_euler": anim.bake(rig, f'pose.bones["{b}"].{p}', i, first, v)
    B("hips", 1, h * (-0.035 - bounce * np.cos(2 * c - 0.9)), "location")
    B("hips", 0, h * sway * np.sin(c), "location")
    B("hips", 1, d(7) * np.sin(c - 0.3))
    B("hips", 2, d(3.5) * np.sin(c))
    B("spine_01", 0, np.full(n, d(lean)))
    B("chest", 1, d(-11) * np.sin(c - 0.5))
    B("neck", 1, d(4) * np.sin(c - 0.6))
    B("head", 0, d(-lean) + d(2.5) * np.cos(2 * c - 1.6))
    for s, x in rig_core.SIDES:
        sw = -x * np.sin(c - 0.25)
        B(f"upper_arm.{s}", 0, d(24) * sw)
        B(f"upper_arm.{s}", 2, np.full(n, d(-x * 30)))
        B(f"forearm.{s}", 0, d(30) + d(14) * np.maximum(-0.4, np.roll(sw, 2)))
        B(f"ear_01.{s}", 0, d(6) * np.cos(2 * c - 2.4))
        B(f"ear_02.{s}", 0, d(9) * np.cos(2 * c - 3.0))
    for i in range(1, 7):
        B(f"tail_{i:02d}", 2, d(6 + 2 * i) * np.sin(c - 0.5 * i))
        B(f"tail_{i:02d}", 0, d(3) * np.cos(2 * c - 0.6 * i))
    for i in range(1, 5):
        B(f"scarf_a_{i:02d}", 0, d(-6 - 3 * i) + d(6) * np.cos(2 * c - 0.7 * i))
        B(f"scarf_b_{i:02d}", 0, d(-8 - 3 * i) + d(6) * np.cos(2 * c - 0.7 * i))
    for i in range(1, 4):
        B(f"hat_{i:02d}", 0, d(-3) + d(5) * np.cos(2 * c - 0.8 * i))
    f = first + 9
    while f < last - 6:
        anim.blink(rig, f)
        f += 57


def line(a, b):
    return lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def circle(centre, radius, a0, a1):
    """Angles in degrees, 0 = south (-Y), counted towards east."""
    def p(t):
        a = math.radians(a0 + (a1 - a0) * t)
        return centre[0] + radius * math.sin(a), centre[1] - radius * math.cos(a)
    return p
