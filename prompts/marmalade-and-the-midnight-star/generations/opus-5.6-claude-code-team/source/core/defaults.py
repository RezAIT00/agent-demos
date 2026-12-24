"""What a shot does while one of its modules does not exist yet (or is broken): a plain but correct version of camera, light, hero, ensemble and fx,
so that every shot plays from day one. shots/SH###/<module>.py replaces the matching function here completely.

These are placeholders for staging. Nothing here is meant to survive to the final film.
"""
import math
import random

import bpy
import numpy as np
from mathutils import Vector

from . import allow, anim, basic_motion as bm, world as W
from .defaults_info import ORDER, OWNER          # noqa: F401
from .meshkit import drive_value, srgb
from .shots import light_state

V = Vector


# ================================================================== camera
def _seat_dir():
    d = V((0, 0, 0)) - V(W.BAKERY_SEAT)
    d.z = 0
    return d.normalized()


def _climb_u(frame):
    """Perch number (float, 0 = ground) of the climber in SH080."""
    fr = [1441, 1461, 1476, 1491, 1506, 1520, 1534, 1548, 1562, 1575, 1585, 1601, 1622, 1636, 1650, 1664, 1678]
    pn = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9.3, 10, 11, 12, 13, 14]
    return float(np.interp(frame, fr, pn))


def climb_pos(frame):
    pts = [V((W.perches()[0].pos[0] * 1.35, W.perches()[0].pos[1] * 1.35, 0.0))] + [V(p.pos) for p in W.perches()]
    if 1585 < frame < 1622:                                 # hanging on the candy cane
        k = min(1.0, (frame - 1585) / 14) if frame < 1606 else max(0.0, 1 - (frame - 1606) / 14)
        return pts[10] + V((0, 0, -2.2 * k))
    u = _climb_u(frame)
    i = min(13, int(u))
    t = bm._smooth(min(1.0, (u - i) * 1.5))
    p = pts[i].lerp(pts[i + 1], t)
    p.z += 0.35 * math.sin(math.pi * t)
    return p


def slide_u(frame):
    return min(1.0, max(0.0, (frame - 2024) / (2129 - 2024))) ** 1.25


def slide_pos(frame):
    if frame <= 2129:
        return V(W.garland_point(slide_u(frame)))
    a, b = V(W.garland_point(1.0)), V(W.snowdrift())
    t = min(1.0, (frame - 2129) / 32)
    p = a.lerp(b, t)
    p.z += 3.2 * 4 * t * (1 - t) - (0.5 * t if t >= 1 else 0)
    return p


def sleigh_path(frame):
    t = (frame - 2497) / 191
    a = math.radians(-120 + 175 * t)
    r = 46 - 10 * math.sin(math.pi * t)
    return V((r * math.sin(a), -38 - r * math.cos(a) * 0.9, 15 + 3.5 * math.sin(2 * math.pi * t * 1.2)))


def _camera_keys(shot):
    """[(frame, position, aim, lens, f-stop, focus distance or None)]"""
    s = shot.id
    m = V(W.MARMALADE_MARK)
    face = m + V((0, 0, 0.92))
    seat, sd = V(W.BAKERY_SEAT), _seat_dir()
    side = V((-sd.y, sd.x, 0))
    globe = V(W.GLOBE_VILLAGE_POINT)
    if s == "SH010":
        return [(1, (0.015, -331.075, 180), (0.03, -330, 179.985), 100, 2.0, 1.07), (48, (0.0, -331.05, 180), (0.015, -330, 179.99), 100, 2.0, 1.07),
                (72, (0, -331.0, 172), (0, -300, 150), 70, 4, 60), (97, (0, -332, 147), (0, -100, 14), 26, 8, 200), (144, (0, -312, 133), (0, -82, 13), 24, 8, 200),
                (192, (0, -286, 116), (0, -60, 12), 24, 8, 200), (216, (4, -214, 34), (0, -120, 8), 24, 8, 60), (234, (5.5, -181, 9.6), (0, -120, 3), 24, 8, 30),
                (258, (1.0, -146, 0.25), (0, -100, 2.0), 24, 5.6, 20), (289, (0, -97, 1.7), (0, -60, 3.0), 26, 5.6, 14), (336, (0.3, -60, 1.9), (-0.2, -24, 2.6), 28, 5.6, 10),
                (384, (0.2, -27, 1.8), (0, -10, 2.2), 38, 4, 8), (408, (0.25, -20.5, 1.25), (0, -14.5, 1.1), 50, 2.8, 5.0), (433, (0.30, -17.5, 1.02), face, 62, 2.8, 2.8),
                (480, (0.32, -17.15, 1.0), face, 65, 2.8, 2.5)]
    if s == "SH020":
        return [(481, (0.36, -17.25, 1.00), face, 75, 2.8, 2.6), (555, (0.32, -17.05, 1.00), face, 75, 2.8, 2.4), (562, (0.33, -17.12, 1.00), face, 75, 2.8, 2.5), (580, (0.32, -17.05, 1.00), face, 75, 2.8, 2.4),
                (624, (0.30, -17.0, 1.00), face, 75, 2.8, 2.35)]
    if s == "SH030":
        return [(625, (2.6, -55.6, 1.15), (-1.6, -53.0, 1.05), 32, 5.6, 4.6), (816, (2.6, -32.2, 1.15), (-1.6, -29.6, 1.05), 32, 5.6, 4.6)]
    if s == "SH040":
        return [(817, (-9, -122, 0.05), (0, -136, 0.3), 28, 5.6, 14), (896, (-8.5, -126, 0.0), (-0.4, -121, 0.3), 28, 5.6, 9), (941, (-7.0, -127.5, 0.0), (0.2, -129, 0.3), 28, 5.6, 8),
                (972, (-3, -126.5, 0.1), (0.8, -134, 0.3), 28, 5.6, 8), (1008, (3, -125.5, 0.2), (0.5, -134.5, 0.3), 28, 5.6, 9)]
    if s == "SH050":
        return [(1009, (0.55, -17.4, 1.35), (0, 0, 5.5), 24, 5.6, 12), (1040, (0.55, -17.6, 1.6), (0, 0, 7.5), 24, 5.6, 14), (1115, (0.4, -20.5, 13.5), (0, 0, 21.5), 24, 5.6, 22),
                (1152, (0.3, -20.2, 15.0), (0, 0, 23.2), 24, 5.6, 22)]
    if s == "SH060":
        return [(1153, (2.2, -8.2, 24.6), (0, 0, 25.3), 50, 4, 8.6), (1201, (2.2, -8.8, 24.4), (0, 0, 25.1), 50, 4, 9), (1264, (5, -33, 15), (0, -4, 11), 28, 5.6, 32), (1296, (5.4, -36, 14), (0, -6, 9.5), 28, 5.6, 32)]
    if s == "SH070":
        pip = m + V((0.62, 0.10, 0.34))
        return [(1297, (-0.35, -11.75, 0.98), face, 85, 2.8, 2.8), (1335, (-0.32, -11.8, 0.98), face, 85, 2.8, 2.8), (1356, (0.1, -11.9, 0.70), pip, 85, 2.8, 2.6), (1384, (0.12, -11.95, 0.68), pip, 85, 2.8, 2.6),
                (1402, (-0.22, -11.9, 0.95), face, 85, 2.8, 2.7), (1440, (-0.2, -12.2, 0.97), face + V((0, 0, 0.03)), 85, 2.8, 2.4)]
    if s == "SH080":
        out = []
        for f in (*range(1441, 1577, 9), 1583, 1601, 1622, *range(1631, 1672, 9), 1680):
            p = sum((climb_pos(min(f + i, 1583) if f <= 1601 else max(1622, f + i)) for i in range(-12, 13, 2)), V((0, 0, 0))) / 13          # hops smoothed out
            r = V((p.x, p.y, 0)).normalized()
            t = V((-r.y, r.x, 0))
            drop = -0.5 if f == 1601 else 0
            out.append((f, p + r * 3.6 + t * 1.2 + V((0, 0, 0.9 + drop)), p + V((0, 0, 0.6 + 2.2 * drop)), 28, 5.6, 3.6))
        return out
    if s == "SH090":
        from .standin_world import MOON
        n = V(W.nest()) + V((0, 0, 0.7))
        d = (V(MOON) - n).normalized()
        out, near = [(1681, n - d * 46, n + V((0, 0, 0.8)), 135, 8, 46)], V((0.5, -5.0, 0.1))
        for f in range(1722, 1771, 4):                               # closer by the same factor per frame, so that nothing jumps at the end
            t = bm._smooth((f - 1722) / 48)
            r = 42 * (near.length / 42) ** t
            out.append((f, n + (-d).slerp(near.normalized(), t) * r, n + V((-0.55 * t, 0, 0.7 - 0.45 * t)), 135 - 70 * t, 8 - 4 * t, r))
        return out + [(1824, n + near * 0.93, n + V((-0.55, 0, 0.28)), 65, 4, 4.5)]
    if s == "SH100":
        return [(1825, (-3.4, -4.6, 25.0), (0, -0.4, 25.2), 35, 5.6, 5.4), (1832, (-4.2, -6.4, 25.4), (0, -0.3, 25.0), 33, 5.6, 7), (1875, (-14, -70, 40), (0, 0, 16), 24, 8, 70), (1930, (-10, -190, 88), (0, -30, 10), 19, 8, 150),
                (1985, (-4, -255, 112), (0, -50, 9), 18, 8, 200), (2016, (-3, -262, 114), (0, -52, 9), 18, 8, 200)]
    if s == "SH110":                                                 # rides beside him outside the tree, overtakes, waits at the snowdrift
        b, end = V(W.snowdrift()), V(W.garland_point(1.0))
        e = b - end
        e = V((e.x, e.y, 0)).normalized()
        c1 = b + e * 4.4 + V((0, 0, 1.0))
        cyl = lambda q: (math.atan2(q.x, -q.y), math.hypot(q.x, q.y), q.z)
        pol = [cyl(slide_pos(f)) for f in range(2017, 2130)]
        ang = list(np.unwrap([q[0] for q in pol]))
        goal = cyl(c1)
        turn = math.remainder(goal[0] - ang[-1], 2 * math.pi)
        w = [(i, 1 + math.cos(math.pi * i / 13)) for i in range(-12, 13)]
        out = []
        for f in range(2017, 2209):
            k = min(f, 2129) - 2017
            t = bm._smooth((f - 2088) / 74)
            a = ang[k] + (ang[-1] - ang[-2]) * 5 * (1 - math.exp(-max(0, f - 2129) / 5))
            a, r, z = a + (ang[-1] + turn - a) * t, (pol[k][1] + 4.6) * (1 - t) + goal[1] * t, (pol[k][2] + 1.2) * (1 - t) + goal[2] * t
            c = V((r * math.sin(a), -r * math.cos(a), z))
            at = sum((slide_pos(f + i) * k for i, k in w), V((0, 0, 0))) / sum(k for _, k in w)
            at = slide_pos(f).lerp(at, bm._smooth((f - 2122) / 20)) + V((0, 0, 0.6 + 0.4 * bm._smooth((f - 2150) / 40)))
            out.append((f, c, at, 24 + 4 * t, 5.6, (at - c).length))
        return out
    if s == "SH120":
        out = []
        for i in range(13):
            a = math.radians(-35 - 125 * i / 12)
            b = a - 0.30
            out.append((2209 + 24 * i - (1 if i == 12 else 0), (18.6 * math.sin(a), -18.6 * math.cos(a), 1.35), (7 * math.sin(b), -7 * math.cos(b), 1.9), 35, 5.6, 8))
        return out
    if s == "SH130":
        out = []
        for f in range(2497, 2689, 24):
            p, q = sleigh_path(f), sleigh_path(f + 6)
            h = (q - p).normalized()
            rt = V((h.y, -h.x, 0))
            out.append((f, p + h * 5.0 + rt * 5.5 + V((0, 0, 0.9)), p + h * 0.8 + V((0, 0, 0.9)), 28, 5.6, 7))
        p, q = sleigh_path(2688), sleigh_path(2694)
        h = (q - p).normalized()
        out.append((2688, p + h * 5.0 + V((h.y, -h.x, 0)) * 5.5 + V((0, 0, 0.9)), p + h * 0.8 + V((0, 0, 0.9)), 28, 5.6, 7))
        return out
    if s == "SH140":
        c = seat + V((0, 0, 0.55))
        return [(2689, seat - sd * 6.6 + side * 0.8 + V((0, 0, 1.5)), c + V((0, 0, 0.55)), 65, 4, 6.6), (2800, seat - sd * 5.2 + side * 3.2 + V((0, 0, 1.25)), c + V((0, 0, 0.25)), 65, 4, 6),
                (2900, seat + sd * 2.2 + side * 4.4 + V((0, 0, 0.9)), c + V((0, 0, 0.1)), 65, 3.2, 4.9), (2976, seat + sd * 2.9 + side * 3.9 + V((0, 0, 0.85)), c + V((0, 0, 0.08)), 65, 3.2, 4.8)]
    if s == "SH150":
        d = V((0, -0.94, 0.34)).normalized()
        return [(2977, seat + V((9, -9, 5)), (0, 0, 10), 35, 8, 30), (3025, (4, -120, 46), (0, -20, 12), 35, 8, 100), (3072, globe + d * 150, (0, -60, 24), 35, 8, 150)]
    if s == "SH150B":
        g, d = V(W.GLOBE_CENTRE), V((0, -0.94, 0.34)).normalized()
        return [(3073, g + d * 0.150, g + V((0, 0, -0.006)), 35, 8, 0.15), (3100, g + d * 0.30, g + V((0, 0, 0.0)), 35, 5.6, 0.3), (3150, g + V((0.05, -0.62, 0.12)), g + V((0, 0, 0.01)), 48, 4, 0.55),
                (3216, g + V((0.03, -0.60, 0.07)), g + V((0, 0, 0.03)), 60, 4, 0.55)]
    if s == "SH160":
        return [(3217, (0, -62, 7), (0, 0, 13), 50, 0.6, 2.5), (3360, (0.6, -60, 7), (0, 0, 13), 50, 0.6, 2.5)]
    return [(1, (0.5, -19.6, 1.25), m + V((-0.55, 0, 0.72)), 40, 5.6, 5.3), (48, (1.5, -19.2, 1.10), m + V((0.35, 0, 0.72)), 40, 5.6, 4.9)]


def camera(shot, scene, objs):
    cam, aim = anim.camera(shot, scene)
    k = _camera_keys(shot)
    how = "LINEAR" if shot.id == "SH030" else "BEZIER"             # he walks at one speed, so the camera does too
    anim.keys(cam, "location", [(q[0], q[1]) for q in k], how)
    anim.keys(aim, "location", [(q[0], q[2]) for q in k], how)
    anim.keys(cam.data, "lens", [(q[0], q[3]) for q in k])
    d = cam.data.dof
    d.use_dof = shot.id not in ("SH100", "SH150")
    anim.keys(d, "aperture_fstop", [(q[0], q[4]) for q in k])
    anim.keys(d, "focus_distance", [(q[0], q[5]) for q in k])
    if shot.id == "SH150B":
        allow.add("camera_near", 3073, 3096, "the camera starts inside the globe and passes through its glass")
    if "PRP_snowflake" in objs:
        fl = objs["PRP_snowflake"]
        fl.location = (0, -330, 180) if shot.id == "SH010" else (0, 0, -50)


# ================================================================== light
def light(shot, scene, objs):
    col = bpy.data.collections.new(f"LIGHT_{shot.id}")
    scene.collection.children.link(col)

    def lamp(name, kind, hexc, energy, loc=(0, 0, 0), size=0.5, shadow=True, parent=None):
        l = bpy.data.lights.new(f"{shot.id}_{name}", kind)
        l.color, l.energy, l.use_shadow = srgb(hexc)[:3], energy, shadow
        if kind == "SUN":
            l.angle = 0.06
        elif kind == "AREA":
            l.size = size
        else:
            l.shadow_soft_size = size
        o = bpy.data.objects.new(l.name, l)
        col.objects.link(o)
        o.location = loc
        if parent:
            o.parent = parent
        return o
    aim = lambda o, to: setattr(o, "rotation_euler", (V(to) - V(o.location)).to_track_quat("-Z", "Y").to_euler())
    sky = objs.get("CTRL_ENV_sky")
    if sky:
        pts = [(f, light_state(f)["aurora"]) for f in sorted({shot.first, *range(shot.first, shot.last, 24), shot.last})]
        anim.ctrl("ENV_sky", "aurora", pts, "LINEAR")
    act = shot.act
    if shot.set == "windowsill":
        aim(lamp("window", "AREA", "#9DB6FF", 14, (-0.5, -1.3, 0.9), 0.8), W.GLOBE_CENTRE)
        aim(lamp("key", "AREA", "#FFC48A", 10, (0.9, -0.3, 0.7), 0.4), (0, 0.5, 0.2))
        aim(lamp("room", "AREA", "#FFB070", 40, (-1.2, 3.2, 0.6), 0.9), (0, 0.8, 0.2))
        return
    moon = lamp("moon", "SUN", "#8FB4FF", {"wonder": 0.9, "trouble": 1.5, "climb": 1.7, "joy": 0.9, "peace": 0.9}[act], (0, 0, 60))
    moon.rotation_euler = (math.radians(52), 0, math.radians(200 if act in ("trouble", "climb") else 155))
    if "CTRL_PRP_star" in objs:
        st = lamp("star", "POINT", "#FFE2A8", 0, tuple(V(W.STAR) + V((0, -1.4, 0))), 0.8, False)
        drive_value(st.data, "energy", objs["CTRL_PRP_star"], "glow", scale=420)
    if "CTRL_ENV_village" in objs:
        for i, (x, y, z, e) in enumerate(((0, -36, 9, 2600), (0, -62, 9, 2600), (0, -84, 9, 2200), (-16, -4, 9, 3000), (16, -4, 9, 3000), (0, 20, 11, 2600), (0, -18, 10, 2400))):
            a = lamp(f"windows{i}", "AREA", "#FFB45A", 0, (x, y, z), 9, False)
            anim.drive_product(a.data, "energy", objs["CTRL_ENV_village"], {"wave": False, "dark": True}, e)
    if "CTRL_PRP_greattree" in objs:                                # the tree's own bulbs light the boughs around them
        for i in range(8):
            u, an = (i + 0.5) / 8, i * 2.4
            z = 2.0 + 19 * u
            r = W.tree_radius(z) + 1.6
            g = lamp(f"bulbs{i}", "POINT", "#FFC476", 0, (r * math.sin(an), -r * math.cos(an), z), 0.6, False)
            anim.drive_product(g.data, "energy", objs["CTRL_PRP_greattree"], {"wave": False, "dark": True}, 260 * (1.25 - u))
    for lm in W.lamp_positions():
        c = objs.get(f"CTRL_{lm.id}")
        if c:
            l = lamp(f"lamp{lm.n:02d}", "POINT", "#FFA94D", 0, (lm.x, lm.y, lm.z + 2.5), 0.16, False)
            drive_value(l.data, "energy", c, "on", scale=140)
    # a soft key that travels with the camera, so faces are always readable, scaled to the distance of the subject
    cam = scene.camera
    if cam is not None and shot.id not in ("SH100", "SH150", "SH160"):
        k = lamp("key", "AREA", "#FFE0B8" if act in ("wonder", "joy", "peace") else "#A9C0FF", 0, (0, 0, 0), 1.6, True, cam)
        k.location, k.rotation_euler = (-1.7, 1.5, -0.6), (math.radians(-22), math.radians(-28), 0)
        dist = _camera_keys(shot)
        gain = {"trouble": 5.0, "climb": 10.0}.get(act, 9.0)
        anim.keys(k.data, "energy", [(q[0], gain * min(q[5], 9.0) ** 1.5) for q in dist])


# ================================================================== characters
def _stand(objs, aid, pos, look_at=None, yaw=None):
    rig = objs.get(aid)
    if rig is None:
        return None
    if yaw is None and look_at is not None:
        yaw = math.degrees(W.yaw_to(pos, look_at))
    anim.place(rig, pos if len(pos) == 3 else (pos[0], pos[1], W.ground_z(*pos)), yaw or 0.0)
    return rig


def _path(rig, shot, fn, yaw_fn, step=1):
    F = range(shot.first, shot.last + 1, step)
    P = [fn(f) for f in F]
    for i in range(3):
        anim.bake(rig, "location", i, shot.first, [p[i] for p in P])
    anim.bake(rig, "rotation_euler", 2, shot.first, np.unwrap([yaw_fn(f) for f in F]))


def seat(rig, first):
    """Legs forward, as on a bench or a roof ridge. The origin of the rig is where he sits."""
    h, hip = rig["film_height"], rig.data.bones["hips"].head_local.z
    anim.pose(rig, first, {"hips": {"loc": (0, -hip + 0.07 * h, 0)}})
    for s, x in (("L", 1), ("R", -1)):
        rest = rig.data.bones[f"ik_foot.{s}"].head_local
        anim.keys(rig.pose.bones[f"ik_foot.{s}"], "location", [(first, (0.02 * x, -0.17 * h, -0.02 * h))])
        anim.keys(rig.pose.bones[f"ik_foot.{s}"], "rotation_euler", [(first, (math.radians(-40), 0, 0))])


def hero(shot, scene, objs):
    m = objs.get("CHR_marmalade")
    if m is None:
        return
    s, a, b = shot.id, shot.first, shot.last
    lantern, pole = objs.get("PRP_handlantern"), objs.get("PRP_pole")
    walking = False
    if s == "SH030":
        bm.walk(m, a, b, bm.line((-2.1, -54.2), (-2.1, -30.2)), cycle=16, lift=0.16, bounce=0.05)
        walking = True
    elif s == "TST001":
        bm.walk(m, a, b, bm.line((-1.15, -14.0), (0.95, -14.9)), cycle=20, lift=0.13, bounce=0.03)
        walking = True
    elif s == "SH080":
        _path(m, shot, climb_pos, lambda f: W.yaw_to(climb_pos(f), (0, 0)))
    elif s in ("SH090", "SH100"):
        n = W.nest()
        _stand(objs, "CHR_marmalade", n, W.STAR)
    elif s == "SH110":
        _path(m, shot, slide_pos, lambda f: W.yaw_to(slide_pos(f), slide_pos(f + 2)) if f < 2140 else W.yaw_to(slide_pos(2130), slide_pos(2140)))
        allow.add("foot_below", 2161, 2208, "he sits in the snowdrift", who="CHR_marmalade")
    elif s == "SH120":
        p = bm.circle((0, 0), 13.0, -75, 60)
        _path(m, shot, lambda f: (*p((f - a) / (b - a)), 0.05 * abs(math.sin(math.pi * (f - a) / 24))), lambda f: math.radians((f - a) * 3.75))
        allow.add("foot_float", a, b, "stand-in dance without steps", who="CHR_marmalade")
    elif s == "SH130":
        _path(m, shot, lambda f: sleigh_path(f) + V((0, 0, 0.55)), _sleigh_yaw)
        seat(m, a)
    elif s == "SH140":
        _stand(objs, "CHR_marmalade", W.BAKERY_SEAT, (0, 0))
        seat(m, a)
    elif s == "SH150B":
        _stand(objs, "CHR_marmalade", (0.02, 0.62, W.SILL_FLOOR_Z), yaw=0)
    elif s == "SH040":
        p = bm.line((-1.5, -106), (1.0, -133))
        _path(m, shot, lambda f: (*p(min(1, max(0, (f - 850) / 110))), W.ICE_Z), lambda f: 0.0)
    elif s in ("SH050", "SH060"):
        _stand(objs, "CHR_marmalade", W.MARMALADE_MARK, W.TREE)
    elif s == "SH070":
        _stand(objs, "CHR_marmalade", W.MARMALADE_MARK, W.TREE)
        anim.look(m, a, (0, 0, 14), head=0.35)
        anim.look(m, 1340, (0.6, -14.0, 0.4), head=0.35)
        anim.look(m, 1392, (0.2, -13.9, 0.45), head=0.35)
        anim.look(m, 1409, (0, 0, 25), head=0.45)
    else:
        _stand(objs, "CHR_marmalade", W.MARMALADE_MARK, yaw=0)
    if not walking:
        bm.idle(m, a, b, seed=1)
    if s == "SH010":
        anim.face(m, 425, smile=0.7)
        anim.look(m, 425, (0, -17, 1.2))
        anim.look(m, 449, (0.0, -14.98, 0.72))
    if s == "SH020":                                                # the sneeze, very roughly
        nose = (0.0, -14.98, 0.72)
        anim.look(m, a, nose)
        for f, v in ((a, 0.7), (530, 0.4), (556, 0.0), (600, 0.8)):
            anim.face(m, f, smile=v)
        for f, v in ((520, 0), (555, 1), (561, 0.2), (572, 0)):
            anim.face(m, f, nose_scrunch=v, squint=v)
        for f, v in ((548, 0), (556, 0.8), (561, 1), (570, 0)):
            anim.face(m, f, mouth_open=v)
        anim.keys(m.pose.bones["spine_02"], "rotation_euler", [(530, 0), (555, math.radians(-16)), (561, math.radians(34)), (580, 0)], index=0)
        anim.look(m, 590, (0.3, -17, 1.0))
    if s in ("SH050", "SH060"):
        anim.look(m, a, (0, 0, 18 if s == "SH050" else 25), head=0.7)
    if s in ("SH100", "SH110", "SH120", "SH130"):
        anim.face(m, a, grin=0.9, brow_up=0.6)
    if s == "SH140":
        anim.face(m, a, smile=0.5)
        anim.look(m, a, W.STAR, head=0.4)
    if s == "SH150B":
        anim.look(m, a, W.GLOBE_CENTRE, head=0.5)
        anim.look(m, 3150, W.GLOBE_CENTRE, head=0.5)
        anim.look(m, 3160, (0.03, -0.6, 0.3), head=0.3)
        anim.face(m, a, smile=0.6, brow_up=0.7)
        anim.blink(m, 3169, hold=5, sides="L")
    if s == "SH080":
        for sd in "LR":
            anim.pose(m, a, {f"upper_arm.{sd}": (95, 0, 0)})
        for b_, x in (("tail_04", -20), ("tail_05", -45), ("tail_06", -55)):      # a hook at the end of the tail, so the lantern hangs clear of it
            anim.keys(m.pose.bones[b_], "rotation_euler", [(a, math.radians(x))], index=0)
    if lantern:
        bone = "tail_06" if s == "SH080" else "hand.R"
        anim.hold(lantern, m, bone, a, upright=True)
        if bone == "hand.R":
            n = np.arange(b - a + 1)                                # the lantern arm stays bent, so the lantern clears the ground
            anim.bake(m, 'pose.bones["forearm.R"].rotation_euler', 0, a, np.radians(84 + 4 * np.sin(n * 0.5)))
            anim.bake(m, 'pose.bones["upper_arm.R"].rotation_euler', 0, a, np.radians(6 + 5 * np.sin(n * 0.31)))
    if pole:
        if s == "SH030":
            anim.hold(pole, m, "hand.L", a, rot=(90, 0, 0))
        else:
            anim.show(pole, a, False)


def _sleigh_yaw(f):
    return W.yaw_to(sleigh_path(f), sleigh_path(f + 2))


FRIENDS = ("CHR_pip", "CHR_bramble", "CHR_hazel", "CHR_fergus", "CHR_hoot", "CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C", "CHR_juniper")


def ensemble(shot, scene, objs):
    s, a, b = shot.id, shot.first, shot.last
    crowd = [k for k in objs if k.startswith("CRD_") and objs[k].type == "ARMATURE"]
    here = [k for k in FRIENDS if k in objs]
    rnd = random.Random(shot.first)
    placed = set()

    def put(aid, pos, look_at=None, yaw=None, energy=1.0, still=True):
        r = _stand(objs, aid, pos, look_at, yaw)
        if r is not None:
            placed.add(aid)
            if still:
                bm.idle(r, a, b, seed=sum(map(ord, aid)), energy=energy)
        return r
    if s in ("SH010", "SH030"):
        for i, c in enumerate(crowd):                               # both pavements of Main Street
            y = -90 + 62 * (i + 0.5) / max(1, len(crowd))
            x = (-1) ** i * rnd.uniform(3.6, 4.2)
            put(c, (x, y), (0, y - 3))
        if s == "SH010":
            put("CHR_hazel", (2.3, -46), (0, -50))
            put("CHR_fergus", (-7, -132), (0, -150))
            for i, k in enumerate("ABC"):
                put(f"CHR_penguin_{k}", (4 + 2 * i, -138 - 3 * i), (0, -160))
        else:
            for aid, x, dy in (("CHR_hazel", 0.4, 5.0), ("CHR_bramble", -0.6, 9.0)):
                r = objs.get(aid)
                if r:
                    bm.walk(r, a, b, bm.line((x, -54 + dy), (x, -33 + dy)), cycle=22 if aid == "CHR_hazel" else 34)
                    placed.add(aid)
            pip, br = objs.get("CHR_pip"), objs.get("CHR_bramble")
            if pip and br:
                put("CHR_pip", (0, 0, 0), yaw=0)
                anim.hold(pip, br, "head", a, at=(0, 0.5, 0.05), rot=(90, 0, 180))
    elif s == "SH040":
        for i, k in enumerate(("CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C", "CHR_fergus")):
            r = put(k, (0, -136), yaw=0)
            if r:
                p = bm.circle((0.5, -138), 4.5 if i < 3 else 8, 30 * i, 30 * i + 300)
                _path(r, shot, lambda f, p=p: (*p((f - a) / (b - a)), W.ICE_Z), lambda f, i=i: math.radians(30 * i + 300 * (f - a) / (b - a) + 90))
        for i, c in enumerate(crowd):
            put(c, (-6 + 4 * i, -108), (0, -135))
    elif s == "SH070":
        put("CHR_pip", (0.62, -14.40), (0, 0))
        if "CHR_pip" in objs:
            anim.look(objs["CHR_pip"], a, (0, 0, 20), head=0.4)
            anim.face(objs["CHR_pip"], a, brow_sad=1, frown=0.8)
        put("CHR_bramble", (-2.4, -17.5), (0, 0))
        for i, c in enumerate(crowd):
            put(c, (-5 + 2.1 * i, -19 - (i % 3)), (0, 0))
    elif s == "SH120":
        ring = [k for k in here + crowd if k not in ("CHR_bramble", "CHR_fergus", "CHR_hoot", "CHR_juniper")]
        put("CHR_hoot", (-14.5, 9.5, 0.52), (0, 0))
        put("CHR_bramble", (-13.4, 11.2, 0.52), (0, 0))
        put("CHR_fergus", (-15.8, 8.0, 0.52), (0, 0))
        put("CHR_juniper", (13, 14), (0, 0))
        for i, k in enumerate(ring):
            r = put(k, (0, 0, 0), yaw=0)
            pair = i // 2
            rad, a0 = 10.4 + 2.5 * (pair % 3), 360 * pair / math.ceil(len(ring) / 2) + 14
            sg, ph = 1 if i % 2 else -1, 40 * pair

            def fn(f, rad=rad, a0=a0, sg=sg, ph=ph, i=i):
                t, spin = (f - a) / (b - a), math.radians((f - a) * 3.75 + ph)
                q = bm.circle((0, 0), rad, a0, a0 + 130)(t)
                return (q[0] + sg * 0.42 * math.sin(spin), q[1] - sg * 0.42 * math.cos(spin), 0.05 * abs(math.sin(math.pi * (f - a + 3 * i) / 24)))
            _path(r, shot, fn, lambda f, sg=sg, ph=ph: math.radians((f - a) * 3.75 + ph + (180 if sg > 0 else 0)))
            if r:
                allow.add("foot_float", a, b, "stand-in dance without steps", who=k)
    elif s == "SH130":
        jun, sl = objs.get("CHR_juniper"), objs.get("PRP_sleigh")
        if sl:
            _path(sl, shot, sleigh_path, _sleigh_yaw)
        if jun:
            _path(jun, shot, lambda f: sleigh_path(f + 4) + V((0, 0, 0.12 * math.sin(f * 0.5))), _sleigh_yaw)
            bm.idle(jun, a, b, 3)
            placed.add("CHR_juniper")
            for i, h in enumerate(("ik_hoof_f.L", "ik_hoof_f.R", "ik_hoof_b.L", "ik_hoof_b.R")):
                t = np.arange(a, b + 1) * 2 * math.pi / 18 + (0.4 * i if i < 2 else 2.4 + 0.4 * i)
                anim.bake(jun, f'pose.bones["{h}"].location', 1, a, 0.30 * np.cos(t))
                anim.bake(jun, f'pose.bones["{h}"].location', 2, a, 0.22 + 0.20 * np.sin(t))
        pip = objs.get("CHR_pip")
        if pip:
            _path(pip, shot, lambda f: sleigh_path(f) + V((0, 0, 0.55)) + V((math.cos(_sleigh_yaw(f)), math.sin(_sleigh_yaw(f)), 0)) * 0.42, _sleigh_yaw)
            seat(pip, a)
            bm.idle(pip, a, b, 5)
            placed.add("CHR_pip")
        for i, c in enumerate(crowd):
            put(c, (-6 + 2.4 * i, -17), (0, -40))
    elif s == "SH140":
        d = _seat_dir()
        side = V((-d.y, d.x, 0))
        p = V(W.BAKERY_SEAT) - side * 0.42
        r = put("CHR_pip", tuple(p), (0, 0))
        if r:
            seat(r, a)
            anim.look(r, a, W.STAR, head=0.4)
            for f, v in ((a, 0), (2800, 0.1), (2850, 0.6), (2870, 0.3), (2890, 1.0)):
                anim.face(r, f, blink=v)
    else:                                                           # gathered in the square, looking at the tree
        spots = {"CHR_pip": (1.0, -14.2), "CHR_bramble": (-2.9, -16.2), "CHR_hazel": (2.6, -15.4), "CHR_fergus": (4.4, -14.0), "CHR_hoot": (-5.2, -12.6),
                 "CHR_penguin_A": (-4.2, -13.4), "CHR_penguin_B": (-6.3, -14.6), "CHR_penguin_C": (-7.0, -12.9), "CHR_juniper": (8.0, -15.0)}
        for k in here:
            put(k, spots[k], (0, 0))
        for i, c in enumerate(crowd):
            an = math.radians(-78 + 156 * i / max(1, len(crowd) - 1))
            an += math.copysign(0.30, an)
            r = 14.6 + 2.0 * (i % 3) + rnd.uniform(-0.3, 0.3)
            put(c, (r * math.sin(an), -r * math.cos(an)), (0, 0))
        for k in here + crowd:
            r = objs[k]
            if r.get("film_rig") == "biped":
                anim.look(r, a, (0, 0, 20), head=0.6)
                if s in ("SH060", "SH070"):
                    anim.face(r, a, brow_sad=0.8)
                elif s in ("SH100", "SH110"):
                    anim.face(r, a, smile=1, brow_up=0.7)
    for k in here + crowd:
        if k not in placed:
            anim.show(objs[k], a, False)
    if "PRP_train" in objs:
        L = {"SH010": [(1, -190), (480, 330)], "SH130": [(a, -260), (b, 60)]}.get(s, [(a, -120), (b, 40)])
        anim.ctrl("PRP_train", "dist", L, "LINEAR")


# ================================================================== effects: the light states of contract section 6
def fx(shot, scene, objs):
    a, b = shot.first, shot.last
    F = sorted({a, b, *range(a, b, 8)})
    st = {f: light_state(f) for f in F}
    for aid, props in (("PRP_greattree", ("wave", "dark", "glow")), ("ENV_village", ("wave", "dark", "glow")), ("ENV_forest", ("wave", "dark"))):
        if f"CTRL_{aid}" not in objs:
            continue
        for p in props:
            if p == "glow":
                anim.ctrl(aid, p, [(f, st[f]["glow"]) for f in F], "LINEAR")
            else:
                anim.ctrl(aid, p, [(f, _front(aid, f, p)) for f in F], "LINEAR")
    if "CTRL_PRP_star" in objs:
        anim.ctrl("PRP_star", "glow", [(f, st[f]["star"]) for f in F], "LINEAR")
        if a <= 1137 <= b:
            anim.ctrl("PRP_star", "flicker", [(1136, 0), (1137, 0.9), (1141, 0.2), (1143, 0.7), (1148, 0)], "LINEAR")
        if a == 1153:
            r = random.Random(4)
            anim.ctrl("PRP_star", "flicker", [(f, r.uniform(0.0, 0.85)) for f in range(1153, 1201, 3)], "LINEAR")
        if 1201 <= b and a <= 1824:
            anim.ctrl("PRP_star", "crack", [(max(a, 1201), 1.0)], "CONSTANT")
        if a <= 1801 <= b:
            anim.ctrl("PRP_star", "glow", [(1800, 0), (1804, 0.5), (1814, 0), (1817, 0), (1820, 1.4), (1824, 0.4)], "LINEAR")
    tapped = {i: f for f, i in W.TAPPED_LAMPS}
    for lm in W.lamp_positions():
        c = objs.get(f"CTRL_{lm.id}")
        if c is None:
            continue
        if b <= 624:
            pts = [(a, 0.0)]
        elif shot.id == "SH030":
            f0 = tapped.get(lm.id)
            if f0:
                pts = [(a, 0.0), (f0 - 1, 0.0), (f0, 0.5), (f0 + 3, 1.35), (f0 + 10, 1.0)]
            else:
                on = 0.0 if lm.y >= -52 else 1.0
                pts = [(a, on)] if lm.side == "west" or lm.y < -52 else [(a, 0.0), (641 + int((lm.y + 52) * 8) + 24, 0.0), (641 + int((lm.y + 52) * 8) + 30, 1.0)]
        elif shot.set == "windowsill":
            pts = [(a, 1.0)]
        else:
            d = math.hypot(lm.x, lm.y)
            if 1153 <= a <= 1296:
                f0 = 1210 + int(d * 0.45)
                pts = [(a, 1.0), (f0, 1.0), (f0 + 3, 0.0)]
            elif 1297 <= a <= 1824:
                pts = [(a, 0.0)]
            elif a == 1825:
                f0 = 1889 + int(d * 0.6)
                pts = [(a, 0.0), (f0, 0.0), (f0 + 2, 1.35), (f0 + 9, 1.0)]
            else:
                pts = [(a, 1.0)]
        anim.keys(c, '["on"]', pts, "LINEAR")
    if "CTRL_PRP_handlantern" in objs:
        anim.ctrl("PRP_handlantern", "flame", [(a, 1.0)] if b < 1761 or a > 1824 else [(a, 1.0), (1758, 1.0), (1761, 0.0)], "LINEAR")
        if a <= 1740 <= b:
            anim.ctrl("PRP_handlantern", "door", [(a, 0.0), (1716, 0.0), (1736, 1.0)])


def _front(aid, f, prop):
    """One shared front for tree, village and forest: first down the tree, then out over the ground.
    Darkness (`dark`) f1201-1264, light (`wave`) f1825-1985. While everything is dark, wave is 0 and dark goes back to 0."""
    if prop == "dark":
        if not 1201 <= f <= 1272:
            return 0.0
        t = (f - 1201) / 63
        return {"PRP_greattree": min(1, t * 3.5), "ENV_village": min(1, max(0, t * 1.4 - 0.3)), "ENV_forest": min(1, max(0, t * 1.5 - 0.5))}[aid]
    if f <= 1272 or f > 2016:
        return 1.0
    if f < 1825:
        return 0.0
    if aid == "PRP_greattree":
        return min(1.0, (f - 1825) / 64)
    return min(1.0, max(0.0, (f - 1889) / (60 if aid == "ENV_village" else 96)))


MODULES = {"camera": camera, "light": light, "hero": hero, "ensemble": ensemble, "fx": fx}
