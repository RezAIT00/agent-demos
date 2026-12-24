"""10. SH040, The Frozen Lake (f817-1008). The penguins are really good: figure of eight (one push a beat), then low and fast behind Marmalade, scoop on f949, conga with kicks on f961, 977, 993, C falls f981 and
catches his tail f984. Fergus: jump f873-881, spin, bow f913. The line is stage.conga(place, f): 0 A, 1 B, 2 Marmalade, 3 C."""
import math

import numpy as np

from core import allow, world as W
from lib import guests, ensemble as en, motion as mo, stage

A = en.A
ICE = W.ICE_Z
BEAT = 817                                                     # = 16 * 51 + 1


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    en.skates(C, *[k for k in ("CHR_fergus", "CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C") if k in C.o])
    penguins(C)
    fergus(C)
    audience(C)
    skaters(C)
    if guests.ready():                                          # the rest of the village (instances)
        guests.lake(C)
    C.finish()


def penguins(C):
    M = stage.conga
    him = lambda f: (*stage.conga(2, f).pos[:2], ICE + 0.8)
    F0 = np.arange(C.first - 60, C.last + 60)
    for n, k in enumerate("ABC"):
        aid = f"CHR_penguin_{k}"
        if aid not in C.o:
            continue
        # C falls back to the place behind Marmalade, comes close for the scoop, and is towed at the end
        def place(f, n=n):
            if n < 2:
                return float(n)
            return 2.0 + float(mo.smooth((f - 903) / 34)) - 0.52 * float(en.bump(f, 949, 9, 10)) + 0.95 * float(mo.smooth((f - 979) / 12))
        # A and B go past him on his left (north side), he stands on their line until f941
        side = lambda f, n=n: 0.75 * float(en.bump(f, 938 + 4 * n, 20, 16)) if n < 2 else 0.0

        def way(f, n=n, side=side, place=place):
            q = M(place(f), f)
            s = side(f)
            return q.pos[0] + s * math.cos(q.yaw), q.pos[1] + s * math.sin(q.yaw)
        a = C.actor(aid, way(C.first), energy=1.1)
        F = a.F
        late = (0, 2, 5)[n]
        full = 1 - 0.85 * mo.smooth((F - 940) / 10)
        low = 0.02 * mo.smooth((F - 911) / 6) * (1 - mo.smooth((F - 944) / 6))
        en.skate(a, a.f0, a.f1, way, push=32, phase=(BEAT + late - a.f0) / 32.0, stroke=full, arms="free", bend=10, crouch=0.045, sway=1.3)
        a.add("body", np.stack([0 * F, 0.6 * low, -low], 1))
        a.pose(a.f0, {"arm.L": (-4, 66, 0), "elbow.L": 6, "arm.R": (-4, 66, 0), "elbow.R": 6, "wrists": (-12, 0, 0), "torso": (6, 0, 0), "head": (-6, 0, 0)})
        sw = np.sin(2 * math.pi * (F - BEAT - late) / 32.0) * full
        a.add("arm.L", np.stack([0 * F, -14 * sw, 0 * F], 1))
        a.add("arm.R", np.stack([0 * F, 14 * sw, 0 * F], 1))
        # f865: all three change feet with a hop, C late
        h = 865 + (0, 1, 3)[n]
        a.hop += 0.075 * np.where((F > h - 4) & (F < h + 5), 4 * (F - h + 4) / 9 * (1 - (F - h + 4) / 9), 0)
        a.tweak(h, {"arms": (-10, 92, 0)}, 3, "pop", overlap=0)
        a.tweak(h + 9, {"arms": (-4, 62, 0)}, 7, "soft", overlap=0)
        a.look(a.f0, lambda f, n=n: (*M(n - 3.2, f).pos[:2], ICE + 0.4), head=0.5)
        a.mood(a.f0, ("content", "content", "grin")[n])
        if n == 0:
            a.look(890, C.lens, head=0.5)                       # so that we know that he knows
            a.mood(891, "smirk")
            a.look(904, him, head=0.8)
            a.mood(905, "cross")
            a.look(909, lambda f: (*M(1, f).pos[:2], ICE + 0.45), head=0.9, move=5)
        elif n == 1:
            a.look(908, lambda f: (*M(0, f).pos[:2], ICE + 0.45), head=0.7)
            a.nod(911, count=1, size=20, every=8)
            a.mood(911, "determined")
        else:
            a.look(906, him, head=0.8)
            a.mood(907, "delighted")
            a.wave("R", 908, 926, every=7, height=1.2)
        a.look(918 + n, him, head=0.6)
        a.tweak(916 + n, {"torso": (22, 0, 0), "head": (-18, 0, 0), "arm.L": (-46, 26, 0), "arm.R": (-46, 26, 0)}, 7, "pop")      # low and in step
        if n < 2:
            a.look(936 + 5 * n, him, head=0.9, move=5)
            a.mood(945, "content")
        conga(C, a, n)
    for f in range(BEAT, 945, 16):
        C.cue(f, "skate_push", (*M(1, f).pos[:2], ICE), 0.4)
    C.cue(949, "penguin_honk", (*stage.WOBBLE, ICE + 0.4), 0.6)
    C.cue(981, "body_flop", (*M(3.5, 981).pos[:2], ICE), 0.6)
    C.cue(984, "penguin_honk", (*M(3.5, 984).pos[:2], ICE + 0.3), 0.5)


def conga(C, a, n):
    M, F = stage.conga, a.F
    on = 953 + n
    if n == 2:
        a.tweak(947, {"torso": (-18, 0, 0), "head": (6, 0, 0), "body": (0, 0.05, 0.02), "arms": (70, 26, 0), "elbows": 10}, 4, "snap")        # belly first
        a.mood(947, dict(squint=0.8, brow_down=0.5, grin=0.6))
        a.mood(956, "delighted")
    a.tweak(on, {"torso": (4, 0, 0), "head": (-4, 0, 0), "body": 0, "arms": (62, 4, 0), "elbows": 10, "wrists": 0}, 7, "pop")
    ahead = {1: 0, 2: 2}.get(n)
    if n == 0:                                                  # leads with the stick he does not have
        a.tweak(on + 2, {"arm.R": (80, 40, 0), "elbow.R": 60, "arm.L": (-10, 60, 0)}, 6, "pop")
        a.add("arm.R", np.stack([18 * np.sin(math.pi * (F - 945) / 8), 0 * F, 0 * F], 1), on + 4, None)
        a.look(955, lambda f: (*M(-3, f).pos[:2], ICE + 0.6), head=0.4)
    else:
        front = lambda f: M(ahead, f)
        z = 0.30 if n == 1 else 0.50
        for s, x in (("L", 1), ("R", -1)):
            a.paw(s, on, at=lambda f, x=x: tuple(front(f).pos + en.turned(math.degrees(front(f).yaw), -0.13 if n == 1 else -0.16, 0.12 * x, z)), space="world", move=6)
        a.look(on, lambda f: (*M(ahead - 1.5, f).pos[:2], ICE + 0.9), head=0.4)
    beat = (F - 945) / 16.0
    w = mo.smooth((F - on) / 6) * (1 - mo.smooth((F - 979) / 3) if n == 2 else 1)
    a.add("body", np.stack([0 * F, 0 * F, -0.05 * np.abs(np.cos(math.pi * beat))], 1) * w[:, None])
    a.add("torso", np.stack([0 * F, 0 * F, 10 * np.sin(math.pi * beat)], 1) * w[:, None])
    a.mood(962 + n, "delighted")
    kick = {"L": [], "R": []}
    for f, s in ((961, "L"), (977, "R"), (993, "L")):            # kicks: the whole penguin, legs are short
        if n == 2 and f > 980:
            continue
        x = en.SIDE[s]
        g = f + (0, 1, 0)[n]
        kick[s] += [(g, (0.10, 0.05, 0.07), -30, 20, 5, "snap"), (g + 8, None, 0, 0, 6)]
        a.lean(g, 0, -13 * x, move=5, style="snap")
        a.hop += 0.30 * a.hip_x * en.bump(F, g + 1, 6, 12)
        a.lean(g + 9, 0, 0, move=6, style="soft")
        a.tweak(g, {"hips": (-8, 0, 0), "head": (-4, 0, 12 * x)}, 5, "snap")
        a.tweak(g + 9, {"hips": 0, "head": (-4, 0, 0)}, 6, "soft")
    for s in "LR":
        en.free_foot(a, s, kick[s])
    if n == 2:                                                  # trips over nothing, slides on, catches the tail
        en.belly(a, 981, C.last + 40, move=6)
        a.mood(979, "startled", move=2)
        hero = C.hero
        a.paw("LR", 977, space="free", move=3)
        if hero is not None:
            T = en.bones_in_world(hero, ["tail_06"], 975, C.last)["tail_06"]
            a.paw("R", 984, at=lambda f: T(max(975, f)), space="world", move=4, style="snap")
            a.look(983, lambda f: T(max(975, f)) + (0, 0, 0.1), head=0.5, move=3)
        a.mood(987, "delighted")
        a.tweak(992, {"arm.L": (30, 96, 0), "elbow.L": 30}, 5, "pop")
        a.add("arm.L", np.stack([0 * F, 22 * np.sin(2 * math.pi * F / 9), 0 * F], 1), 992, None)
        a.look(992, C.lens, head=0.6)
        allow.add("foot_float", 975, C.last, "lies on his belly and is towed", who=a.aid)
        allow.add("overlap", 975, C.last, "holds on to Marmalade's tail", who=a.aid)
    allow.add("overlap", 940, C.last, "they hold on to each other", who=a.aid)


def fergus(C):
    x, y = stage.FERGUS_SPIN
    way = stage.Timed([(760, 16.0, -108.5), (817, 10.8, -118.8), (845, 8.2, -124.6), (862, 5.6, -128.4), (873, 4.3, -130.3), (881, 3.65, -131.2), (890, x, y), (944, x, y), (955, 4.4, -131.8), (967, 6.8, -131.4), (979, 8.0, -130.6), (1003, 8.4, -129.4), (1040, 8.6, -128.6)], ease=False)
    a = C.actor("CHR_fergus", way.at(C.first)[0], energy=1.1)
    F = a.F
    stroke = np.interp(F, [845, 868, 960, 975], [1.0, 0.0, 0.0, 0.4])
    # yaw: along his way until the jump, then the turns, then towards Marmalade
    along = mo.gauss(np.unwrap([math.degrees(way.yaw(f)[0]) for f in F], period=360), 3.0)
    rate = np.interp(F, [872, 876, 882, 896, 903, 910], [0, 55, 52, 86, 60, 0])
    spin = np.cumsum(rate)
    to = math.degrees(math.atan2(stage.WOBBLE[0] - x, -(stage.WOBBLE[1] - y)))
    end = along[a.i(872)] + spin[-1]
    fix = ((to - end + 180) % 360) - 180
    yaw = np.where(F <= 872, along, along[a.i(872)]) + spin + fix * mo.smooth((F - 880) / 28)
    seen = np.array([math.degrees(W.yaw_to(way.at(f)[0], stage.conga(2, f).pos[:2])) for f in F])          # glides aside and keeps his face to them
    seen = mo.gauss(np.unwrap(seen, period=360), 3.0)
    seen += 360 * round((yaw[a.i(944)] - seen[a.i(944)]) / 360)
    yaw = yaw + (seen - yaw) * mo.smooth((F - 938) / 14)
    en.skate(a, a.f0, a.f1, lambda f: tuple(way.at(f)[0]), push=30, face=lambda f: float(yaw[a.i(f)]), stroke=stroke, arms="free", turn_lean=0.0, sway=1.2)
    a.pose(a.f0, {"arm.L": (6, 72, 0), "elbow.L": 12, "arm.R": (-10, 64, 0), "elbow.R": 18, "torso": (8, 0, 0), "head": (-8, 0, 0), "tail": (30, 0, 4)})
    a.look(a.f0, lambda f: (*way.at(f + 25)[0], ICE + 1.2), head=0.4)
    a.mood(a.f0, "smirk")
    # f873 up, f881 down, and round and round
    a.tweak(868, {"body": (0, 0, -0.06), "hips": (16, 0, 0), "torso": (16, 0, 0), "arms": (-30, 40, 0)}, 7, "soft")
    a.hop += 0.42 * np.where((F > 873) & (F < 881), 4 * (F - 873) / 8 * (1 - (F - 873) / 8), 0)
    en.free_foot(a, "R", [(876, (-0.02, 0.05, 0.10), 20, 0, 4), (884, (0.10, 0.30, 0.22), -10, 0, 4), (896, (-0.05, 0.10, 0.14), 10, 0, 9), (908, None, 0, 0, 6)])      # the arms close: faster
    en.free_foot(a, "L", [(994, (0.10, 0.24, 0.20), -30, 20, 5, "snap"), (1003, None, 0, 0, 7)])      # copies one kick
    a.tweak(876, {"body": (0, 0, 0.01), "hips": (-4, 0, 0), "torso": (-6, 0, 0), "arms": (44, -20, 0), "elbows": 96, "head": (-4, 0, 0)}, 4, "snap")
    a.tweak(883, {"arms": (10, 78, 0), "elbows": 10, "torso": (-6, 0, 0), "body": (0, 0, -0.02)}, 4, "pop")
    a.tweak(895, {"arms": (58, -24, 0), "elbows": 104, "head": (-12, 0, 0), "torso": (-10, 0, 0), "body": (0, 0, 0.012)}, 10, "soft")
    a.mood(884, dict(blink=1.0, smile=0.8, brow_up=0.6))
    a.tweak(905, {"arms": (6, 96, 0), "elbows": 6, "torso": (-14, 0, 0), "head": (-8, 0, 0)}, 4, "pop")
    a.pose(913, "bow", 6, "pop")
    a.tweak(913, {"tail": (60, 26, 6), "arm.L": (-40, 60, 0)}, 7, "pop")
    a.mood(912, dict(blink=1.0, smile=0.9))
    him = lambda f: (*stage.conga(2, f).pos[:2], ICE + 0.9) if f > 945 else (*stage.WOBBLE, ICE + 0.9)
    a.look(925, him, head=0.7, move=5)
    a.mood(926, {"brow_up.L": 1.0, "squint.R": 0.4, "wide.L": 0.5, "smile": 0.1})
    a.tweak(941, {"body": (0, 0, -0.01), "hips": 0, "torso": (-8, 0, 0), "neck": 0, "head": 0, "tail": (26, 10, 6)}, 10, "soft")
    a.pose(944, "hands_on_hips", 9, "soft")
    a.clap(952, 972, every=11)                                 # slowly
    a.mood(953, "smirk")
    a.pose(978, {"arm.L": (6, 70, 0), "elbow.L": 14, "arm.R": (0, 64, 0), "elbow.R": 20, "torso": (4, 0, 0)}, 8, "soft")
    a.mood(985, "grin")
    a.tweak(994, {"torso": (0, 0, 14), "hips": (-6, 0, -8)}, 5, "snap")
    a.tweak(1003, {"torso": (4, 0, 0), "hips": 0}, 7, "soft")
    p = (x, y, ICE)
    C.cue(873, "skate_push", (4.3, -130.3, ICE), 0.5)
    C.cue(881, "skate_spin", p, 0.5, until=905)
    C.cue(910, "skate_stop", p, 0.6)


def audience(C):
    """Four with a mug and rosy noses at the north-west side, not far from Marmalade."""
    for i, (k, x, y) in enumerate((("CRD_01", -9.4, -115.0), ("CRD_08", -10.2, -115.6), ("CRD_02", -8.3, -112.9), ("CRD_04", -12.0, -114.2))):
        if k not in C.o:
            continue
        a = C.actor(k, (x, y), math.degrees(W.yaw_to((x, y), (0, -131))) + (i * 13) % 17 - 8, energy=0.9)
        show = (lambda f: (*stage.FERGUS_SPIN, ICE + 1.0), lambda f: (*stage.conga(1, f).pos[:2], ICE + 0.4))
        a.look(a.f0, show[i % 2], head=0.6)
        a.mood(a.f0, a.v.mood)
        a.pose(a.f0, ("clasp", "hug_self", "relaxed", "hands_back")[i])
        en.act(a, "cold" if i == 1 else "sway", C.first, 870 + 9 * i)
        a.look(873 + 3 * i, show[0], head=0.6)
        a.mood(880 + 2 * i, "awe")
        en.act(a, "clap", 913 + 3 * i, 950 + 4 * i)
        a.look(944 + 3 * i, show[1], head=0.6)
        en.act(a, ("cheer", "laugh", "wave", "clap")[i], 958 + 5 * i, C.last + 2)
    if "CRD_01" in C.o and C.prop("PRP_mug") is not None:
        en.equip(C, "PRP_mug", "CRD_01")
    C.cue(915, "applause_small", (-9.5, -115, 0.2), 0.4)


def skaters(C):
    """Life far behind: a pair hand in hand, a bear who is taught by a kitten, a mouse who goes round and round."""
    def ring(cx, cy, r, v, a0):
        return lambda f: (cx + r * math.cos(a0 + v * (f - C.first) / r), cy + r * 0.8 * math.sin(a0 + v * (f - C.first) / r))
    pair = ring(-13.5, -124.0, 3.0, 0.12, 0.4)
    for i, (k, off) in enumerate((("CRD_07", -0.22), ("CRD_10", 0.22))):
        if k not in C.o:
            continue

        def way(f, off=off):
            p, q = pair(f), pair(f + 2)
            d = math.hypot(q[0] - p[0], q[1] - p[1]) or 1
            return p[0] - (q[1] - p[1]) / d * off, p[1] + (q[0] - p[0]) / d * off
        a = C.actor(k, way(C.first), energy=1.2)
        en.skate(a, a.f0, a.f1, way, push=26, phase=0.0, arms="free")
        hand = lambda f: (*pair(f), ICE + 0.34)
        a.paw("RL"[i], a.f0, at=hand, space="world", move=1)
        a.tweak(a.f0, {f"arm.{'LR'[i]}": (0, 60, 0)}, 1, "float")
        a.look(a.f0, lambda f, i=i: (*pair(f + (30 if i else 4)), ICE + 0.5), head=0.4)
        a.mood(a.f0, ("delighted", "grin")[i])
    base = lambda f: A(8.8 - 0.012 * (f - C.first), -114.5 - 0.008 * (f - C.first), ICE)
    if "CRD_05" in C.o and "CRD_06" in C.o:
        b = C.actor("CRD_05", base(C.first), energy=1.0)
        yb = math.degrees(math.atan2(-0.012, 0.008))
        en.skate(b, b.f0, b.f1, lambda f: tuple(base(f)[:2]), push=40, stroke=0.25, face=yb, arms="free", bend=26, crouch=0.06)
        c = C.actor("CRD_06", base(C.first), energy=1.0)
        fr = lambda f: base(f) + en.turned(yb, 0.95)
        en.skate(c, c.f0, c.f1, lambda f: tuple(fr(f)[:2]), push=30, stroke=0.6, face=yb + 180, arms="free")
        for s, o in (("L", "R"), ("R", "L")):
            hand = lambda f, x=en.SIDE[s]: base(f) + en.turned(yb, 0.62, 0.16 * x, 0.72 + 0.03 * math.sin(f / 3.0 + x))
            b.paw(s, b.f0, at=hand, space="world", move=1)
            c.paw(o, c.f0, at=hand, space="world", move=1)
        q = np.sin(2 * math.pi * b.F / 17)
        b.add("torso", np.stack([4 * q, 0 * q, 9 * np.sin(2 * math.pi * b.F / 29)], 1))
        b.add("hips", np.stack([0 * q, 0 * q, -7 * np.sin(2 * math.pi * b.F / 29)], 1))
        b.mood(b.f0, "worried")
        b.look(b.f0, lambda f: base(f) + en.turned(yb, 0.4), head=0.5)
        b.look(934, lambda f: fr(f) + (0, 0, 0.9), head=0.6)
        b.mood(938, "delighted")
        c.look(c.f0, lambda f: base(f) + (0, 0, 1.3), head=0.6)
        c.mood(c.f0, "delighted")
    solo = {"CRD_03": ring(-2.0, -111.5, 2.4, 0.10, 2.0), "CRD_09": ring(15.0, -121.0, 3.4, 0.09, 1.0)}
    for i, (k, w) in enumerate(solo.items()):
        if k not in C.o:
            continue
        a = C.actor(k, w(C.first), energy=1.2)
        en.skate(a, a.f0, a.f1, w, push=24 + 9 * i, phase=0.3 * i, arms=("out", "back")[i])
        a.mood(a.f0, ("grin", "content")[i])
