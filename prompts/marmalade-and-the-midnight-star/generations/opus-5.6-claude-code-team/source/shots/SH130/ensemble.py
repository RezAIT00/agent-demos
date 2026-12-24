"""10. SH130, The Sleigh (f2497-2688). Juniper gallops on air and it carries. Pip: holds on, looks over the edge, up on the backrest with arms wide, in the dip nothing under the feet, at the very front. f2640 neck and neck with the train. Paths: stage.sleigh, stage.juniper."""
import math

import numpy as np

from core import allow, anim, cues, world as W
from lib import guests, ensemble as en, motion as mo, stage

A = stage.A                                                       # takes a vector
STRIDE = 18.0
GLIDES = (2561, 2657)                                             # here Juniper stops running for four frames and enjoys it
BURSTS = (2545, 2593, 2641)


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    en.train(C, whistle=[2612])
    juniper(C)
    sleigh(C)
    P = en.Platform.of_frames(C.first, C.last, stage.sleigh)
    if "CHR_pip" in C.o:
        pip(C, P)
    village(C)
    if guests.ready():                                          # the rest of the village (instances)
        guests.roofs(C)
    C.finish()


def stride(f):
    """Phase of the gallop, 0 = the left hind hoof strikes."""
    f = np.asarray(f, float)
    lost = sum(5.0 * mo.smooth((f - g + 1) / 7.0) for g in GLIDES)
    return (f - 2500.0 - lost) / STRIDE


def juniper(C):
    rig = C.prop("CHR_juniper")
    if rig is None:
        return
    j = en.Juniper(rig, C.first, C.last)
    c = stride(j.F)
    w = 2 * math.pi * c
    j.M[:] = [en.frame_matrix(stage.juniper(f)) for f in j.F]
    up = 0.13 * np.cos(w - 2 * math.pi * 0.80)                    # highest while all four are off, lowest when the front pair strikes
    pitch = 5.5 * np.cos(w - 2 * math.pi * 0.95)                  # nose up when she pushes off from behind
    j.M[:, 2, 3] += up
    j.add("hips", pitch)
    for h, ph, fwd, back, lift in (("b.L", 0.00, 0.34, 0.40, 0.26), ("b.R", 0.10, 0.34, 0.40, 0.26), ("f.L", 0.34, 0.36, 0.34, 0.36), ("f.R", 0.47, 0.36, 0.34, 0.36)):
        u = (c - ph) % 1.0
        on = u < 0.30                                             # on the ground that is not there: from in front to behind, straight
        t = np.where(on, u / 0.30, (u - 0.30) / 0.70)
        x = np.where(on, fwd - (fwd + back) * t, -back + (fwd + back) * mo.smooth(t))
        z = np.where(on, 0.0, lift * np.sin(np.pi * t) ** 0.8)
        roll = np.where(on, 34 * np.clip((t - 0.6) / 0.4, 0, 1), 34 + 34 * np.sin(np.pi * np.clip(t * 1.25, 0, 1)) - 44 * t)
        j.hoof(h, fwd=x, up=z, pitch=roll)
        if h[0] == "f":
            j.add(f"shoulder.{h[2]}", -9 * np.cos(2 * math.pi * u))
    s = np.cos(w - 2 * math.pi * 0.15)                            # the neck reaches on the push
    j.add("neck_01", 11 + 13 * s)
    j.add("neck_02", -3 + 5 * np.roll(s, 2))
    j.add("head", 3 - 12 * np.roll(s, 2))
    j.add("spine_01", 7 * np.cos(w - 2 * math.pi * 0.05))
    j.add("spine_02", -7 * np.cos(w - 2 * math.pi * 0.12))
    j.add("tail_01", 26 + 16 * np.cos(w - 1.1))
    ears = -30 + 26 * np.clip(sum(en.bump(j.F, g + 3, 6, 14) for g in GLIDES), 0, 1)
    for e in "LR":
        j.add(f"ear_01.{e}", ears)
    turn = np.degrees(np.gradient(mo.gauss(np.unwrap([stage.juniper(f).yaw for f in j.F]), 4.0)))
    j.add("neck_01", 0, 0, 5.0 * turn)                            # looks into the curve
    j.bake()
    C.used.add("CHR_juniper")
    for n in range(int(math.floor(stride(C.first))), int(math.ceil(stride(C.last))) + 1):
        f = float(np.interp(n + 0.34, stride(np.arange(C.first - 20, C.last + 21)), np.arange(C.first - 20, C.last + 21)))
        if C.first <= f <= C.last:
            p = stage.juniper(f).pos
            C.cue(f, "sleigh_bells", tuple(p), 0.6)
            C.cue(f, "hoof_air", tuple(p), 0.5)


def sleigh(C):
    ob = C.prop("PRP_sleigh")
    if ob is None:
        return
    F = np.arange(C.first - 1, C.last + 2)
    C.matrices(ob, C.first - 1, np.array([en.frame_matrix(stage.sleigh(f)) for f in F]))
    if en.fx_lib is not None and hasattr(en.fx_lib, "harness"):
        en.fx_lib.harness(C.o, C.first)
    C.used.add("PRP_sleigh")


BACK = A((-0.17, 0.985, 1.275))                                   # on top of the backrest, above Marmalade in the picture until f2567
BESIDE = A((-0.47, 0.985, 1.275))                                 # from f2577 on: beside his face. The lens swings past behind them f2568-2575; Pip hops over the face in that time (00)


def pip(C, P):
    """Sits and holds on; f2526 stands and looks over the edge; f2545 only the ears are left of him; f2560 up on the backrest, f2572 arms wide; f2609 to 2627 the dip:
    nothing under the feet, he floats over Marmalade's head to the very front (in the seat Marmalade would hide him from the lens, which is beside them then) and stands there like a figurehead."""
    X, Y, Z = -0.25, 0.38, 0.60
    a = C.rider("CHR_pip", P, seat=(X, Y, Z), yaw=0, wind=0.35, energy=1.2, detail=1)
    him = P.local(C.hero) if C.hero is not None else (lambda f: A((0.22, 0.40, 1.45)))
    ahead = lambda l, u, d=20.0: (l, -d, u)
    # ---- where he is, in the sleigh
    edge, bow = A((-0.30, 0.34, Z)), A((-0.10, -0.62, 0.40))      # at the right-hand side; in front of the seat behind the dashboard (1.02 high)
    way = [(A((X, Y, Z)), 2497, 2521), (edge, 2527, 2553), (BACK, 2561, 2567), (BESIDE, 2577, 2609), (bow, 2627, 2760)]
    for (p0, _, t0), (p1, t1, _), up in zip(way[:-1], way[1:], (0.03, 0.14, 0.32, 1.00)):
        k = np.clip((a.F - t0) / (t1 - t0), 0, 1)
        m = a.F > t0
        a.base[m] = (p0 + (p1 - p0) * k[:, None])[m]
        if t0 == 2609:
            a.base[m, 0] -= (0.16 * np.sin(math.pi * k))[m]       # past his ear, not through it
        a.hop += up * 4 * k * (1 - k)
        if t1 != 2527:
            a.air("LR", t0, t1, blend=3)
        else:
            a.air("LR", a.f0, t1 - 1, blend=5)
    a.ground = lambda u, w: (np.interp(w, [-0.70, -0.40, 0.15, 0.20, 0.70, 0.85, 0.99], [0.44, 0.34, 0.33, 0.60, 0.62, 1.05, 1.275]) if np.ndim(w) else float(np.interp(w, [-0.70, -0.40, 0.15, 0.20, 0.70, 0.85, 0.99], [0.44, 0.34, 0.33, 0.60, 0.62, 1.05, 1.275])))
    for s in "LR":                                                # both feet are put down again on each of these places
        a.contacts[s] = []
        for (p, t1, _) in way:
            q = p + (en.SIDE[s] * a.hip_x, 0, 0)
            a._land(s, max(a.f0, t1), tuple(q), en.SIDE[s] * 8, move=3)
    # ---- f2497: sits, both mittens in Marmalade's sleeve
    en.sit(a, None, 2519, move=6)
    hold = lambda l, u: (X + 0.23, Y - 0.10 + l, Z + u)
    a.pose(a.f0, {"torso": (4, 0, -8), "head": (4, 0, -6), "ears": (-40, 20, 0), "shoulders": (6, 10, 0)})
    a.paw("L", a.f0, at=hold(0.0, 0.30), space="world", move=1)
    a.paw("R", a.f0, at=hold(-0.08, 0.24), space="world", move=1)
    a.mood(a.f0, {"blink.R": 1.0, "squint.L": 0.4, "brow_up": 0.6, "brow_sad": 0.6, "grin": 0.5})
    a.look(a.f0, ahead(0, -1), head=0.4)
    q = np.sin(2 * math.pi * a.F / 5.0) * (a.F < 2520)
    a.add("torso", np.stack([1.6 * q, 0 * q, 1.2 * q], 1))
    a.look(2508, him, head=0.7)
    a.mood(2512, {"blink": 0.0, "wide": 0.4, "brow_up": 0.7, "grin": 0.6})
    # ---- f2527: over the edge, both mittens on the rim: the village!
    a.look(2519, (-6.0, -6.0, -6.0), head=0.6)
    for s, y in (("L", 0.18), ("R", 0.52)):
        a.paw(s, 2526, at=(-0.46, y, 1.00), space="world", move=5, style="pop")
    a.tweak(2528, {"torso": (10, -34, -8), "head": (10, -26, 0), "ears": (-14, 6, 0), "shoulders": 0, "body": (0, 0, 0)}, 6, "pop")
    a.look(2531, lambda f: (-6.0, -4.0, -9.0), head=0.8)
    a.mood(2531, "awe")
    a.look(2539, lambda f: (-5.0, 1.0, -9.0), head=0.7)
    # ---- f2545 the first burst: ducks (two ears over the rim), then up
    a.tweak(2547, {"body": (0, 0, -0.06), "torso": (34, 0, 0), "head": (20, 0, 0), "ears": (10, 6, 0), "shoulders": (8, 16, 0)}, 3, "snap")
    a.mood(2547, "startled", move=2)
    a.look(2550, ahead(8, 9, 14), head=0.8)
    a.tweak(2553, {"body": (0, 0, 0), "torso": (-6, 0, 0), "head": (-6, 0, 0), "ears": (-6, 6, 0), "shoulders": 0}, 5, "pop")
    a.mood(2553, "awe")
    a.paw("LR", 2556, space="free", move=5)
    # ---- f2561 on the backrest, f2572 arms wide
    a.tweak(2556, {"arms": (30, 80, 0), "elbows": 20, "legs": (40, 10, 0), "knees": 60}, 4, "pop")
    a.tweak(2563, {"torso": (12, 0, 0), "legs": 0, "knees": 0, "arm.R": (20, 70, 0), "elbow.R": 20, "arm.L": (20, 60, 0), "elbow.L": 24}, 5, "pop")
    a.look(2563, him, head=0.6)                                 # down to him, who looks up at that moment (09)
    a.look(2575, ahead(0, 3), head=0.6)
    a.mood(2565, dict(wide=0.7, brow_up=0.8, mouth_o=0.5))
    a.tweak(2572, {"arm.L": (-4, 88, 0), "elbow.L": 6, "arm.R": (-4, 92, 0), "elbow.R": 6, "torso": (-10, 0, 0), "head": (-10, 0, 0), "grips": 0.0, "hat": (-60, 0, 0), "legs": (34, 20, 0), "knees": 56}, 5, "pop")      # the top of the hop
    a.mood(2572, dict(mouth_o=0.9, wide=0.6, brow_up=1.0))
    a.tweak(2578, {"legs": (20, 8, 0), "knees": 40, "body": (0, 0, -0.05)}, 2, "slam")
    a.tweak(2583, {"legs": 0, "knees": 0, "body": 0}, 5, "pop")
    a.mood(2580, "delighted")
    sw = np.sin(2 * math.pi * (a.F - 2572) / 21.0)
    a.add("arm.L", np.stack([0 * sw, 12 * sw, 0 * sw], 1), 2574, 2590)
    a.add("arm.R", np.stack([0 * sw, -12 * sw, 0 * sw], 1), 2574, 2590)
    a.add("torso", np.stack([0 * sw, 0 * sw, 5 * sw], 1), 2566, 2606)
    # ---- f2593 the second burst: shouts, points
    a.look(2595, ahead(5, 12, 14), head=0.8, move=4)
    a.tweak(2596, {"arm.R": (150, 14, 0), "elbow.R": 4, "index.R": 1.0, "grip.R": 1.0, "arm.L": (10, 74, 0), "elbow.L": 20, "torso": (-14, 10, 0)}, 4, "snap")
    a.mood(2596, dict(mouth_open=1.0, smile=0.8, wide=0.5, brow_up=1.0), move=3)
    a.look(2602, him, head=0.8, move=4)
    a.mood(2603, "delighted")
    # ---- f2609 to 2625 the dip
    a.tweak(2612, {"arms": (30, 112, 0), "elbows": 10, "index.R": 0, "grips": 0.0, "legs": (40, 24, 0), "knees": 40, "torso": (-10, 0, 0), "ears": (30, 10, 0), "hat": (20, 0, 0)}, 4, "snap")
    a.mood(2612, dict(wide=1.0, brow_up=1.0, mouth_open=1.0, smile=0.6), move=3)
    a.look(2611, ahead(0, -4), head=0.5)
    a.tweak(2628, {"torso": (24, 0, 0), "body": (0, 0, -0.05), "arms": (40, 20, 0), "elbows": 60, "legs": 0, "knees": 0, "ears": (-24, 16, 0), "hat": (24, 0, 0)}, 3, "slam")
    a.look(2615, him, head=0.8, move=5)                          # looks down at him from above
    a.look(2624, ahead(0, -1), head=0.5, move=5)
    a.tweak(2633, {"body": (0, 0, 0), "torso": (4, 0, 0)}, 5, "pop")
    en.act(a, "laugh", 2631, 2640)
    # ---- f2641 at the very front, chin over the dashboard. The third burst: he does not look at it, he looks back at Marmalade
    for s, x in (("L", 0.12), ("R", -0.30)):
        a.paw(s, 2643, at=(x, -0.86, 1.03), space="world", move=5, style="pop")
    a.tweak(2642, {"torso": (14, 0, 0), "head": (-14, 0, 0), "hat": (-16, 0, 0), "arms": (60, 10, 0)}, 5, "pop")
    a.look(2636, ahead(-3, 1), head=0.6)
    a.look(2646, him, head=1.0, move=5)
    a.tweak(2647, {"torso": (4, 48, 0), "head": (-6, 30, 0)}, 7, "pop")
    a.mood(2648, dict(wide=0.5, brow_up=0.8, smile=0.7, mouth_o=0.15, brow_sad=0.25), move=7)
    a.look(2668, ahead(4, 5), head=0.6)
    a.tweak(2669, {"torso": (10, 0, 0), "head": (-12, 0, 0)}, 9, "soft")
    a.mood(2670, "delighted")
    C.cue(2572, "whoop_small", tuple(stage.in_sleigh(tuple(BACK + (-0.15, 0, 0.8)), 2572)), 0.7)
    C.cue(2612, "whoop_small", tuple(stage.in_sleigh((X, Y, 1.4), 2612)), 0.5)
    for what in ("foot_float", "foot_slide", "foot_below", "overlap"):
        allow.add(what, C.first, C.last, "rides in the sleigh", who="CHR_pip")


def village(C):
    """Six who see it: on roofs, on the snow by the railway, one on the train."""
    P = en.carriage(C, "car1").moved((-0.80, -3.57, 1.01))
    look = lambda f: stage.sleigh(f).pos + (0, 0, 0.8)
    if "CRD_02" in C.o:                                           # races along on the first carriage
        a = C.rider("CRD_02", P, seat=(0, 0, 0), yaw=60, wind=0.6, energy=1.4)
        a.look(a.f0, P.local(look), head=0.8)
        a.mood(a.f0, "delighted")
        a.paw("R", a.f0, at=(0.05, 0.36, 0.62), space="world", move=1)
        a.wave("L", C.first, C.last, every=9, height=1.3)
        allow.add("foot_float", C.first, C.last, "stands on the platform of the carriage", who="CRD_02")
        allow.add("foot_slide", C.first, C.last, "stands on a moving carriage", who="CRD_02")
    # (who, frame, place in the picture, search the ridge within so many metres): where the lens really sees roofs and snow
    taken = []
    for i, (k, f, u, v, reach) in enumerate((("CRD_03", 2505, 0.36, 0.20, 2.0), ("CRD_05", 2519, 0.20, 0.16, 2.5), ("CRD_04", 2533, 0.90, 0.22, 2.5), ("CRD_01", 2545, 0.42, 0.14, 2.5), ("CRD_06", 2557, 0.56, 0.10, 2.0))):
        if k not in C.o:
            continue
        hit = en.seen_place(C, f, u, v)
        if hit is None:
            q = stage.sleigh(f)
            hit = q.pos + en.turned(math.degrees(q.yaw), 0.0, 12.0)
        x, y, z = en.rooftop(hit[0], hit[1], reach)
        if any(math.hypot(x - a, y - b) < 2.0 for a, b in taken):
            x, y, z = hit[0], hit[1], max(hit[2], float(W.ground_z(hit[0], hit[1])))
        taken.append((x, y))
        print(f"   {k} stands at {x:.1f}, {y:.1f}, {z:.1f}")
        a = C.actor(k, (x, y, z), math.degrees(W.yaw_to((x, y), stage.sleigh(f).pos)), energy=1.4)
        if z > W.ground_z(x, y) + 0.3:
            a.has_ground = False
            a.ground = lambda u, v, z=z: np.full(np.shape(u), z) if np.ndim(u) else z
            allow.add("foot_float", C.first, C.last, "stands on a roof", who=k)
        a.look(a.f0, look, head=0.8)
        a.mood(a.f0, "delighted")
        en.act(a, "cheer" if i % 2 else "hops", f - 24, f + 40, **({"hop": 0.16} if i % 2 else {"height": 0.16}))
        a.wave("LR"[i % 2], f - 20 + 3 * i, f + 50, every=8 + i % 3, height=1.35)
