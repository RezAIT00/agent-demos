"""10. SH050, The Great Tree (f1009-1152): the whole village arrives on the marks of stage.SQUARE_SPOTS, Hoot raises the baton (f1041), half of them sing from f1049, f1137 a flinch runs through everybody."""
import math

import numpy as np

from core import anim, world as W
from lib import guests, ensemble as en, hero_path, motion as mo, stage

A = en.A
STAR = tuple(W.STAR)
# who comes together: (names, frame on which they stand, gait). The rest of a family arrives a few frames later than its first one
FAMILIES = [(("CRD_01", "CRD_08"), 1004, "walk"), (("CRD_12", "CRD_07"), 1030, "walk"), (("CRD_13", "CRD_02"), 1021, "run"), (("CRD_17", "CRD_03"), 1034, "walk"), (("CRD_18", "CRD_11"), 1026, "walk"),
            (("CRD_10", "CRD_15"), 1036, "run"), (("CRD_19",), 1005, "proud"), (("CRD_23", "CRD_05"), 1034, "walk"), (("CRD_21", "CRD_04"), 1012, "run"), (("CRD_06", "CRD_24"), 1044, "walk"),
            (("CRD_09", "CRD_20"), 1018, "walk"), (("CRD_14", "CRD_16", "CRD_22"), 1027, "run")]
# they come from outside, past the others: direction from which each of them comes, degrees (0 = from the south, 90 = from the east)
FROM = {"CRD_12": 62, "CRD_07": 70, "CRD_13": 48, "CRD_02": 56, "CRD_10": 78, "CRD_15": 86, "CRD_19": 50, "CRD_21": -62, "CRD_04": -70, "CRD_23": -58, "CRD_05": -64, "CRD_06": -84, "CRD_24": -84, "CRD_14": -72, "CRD_16": -80, "CRD_22": -76,
        "CRD_17": 57, "CRD_03": 90, "CRD_18": -86, "CRD_11": -80, "CRD_09": -78, "CRD_20": -74}
# these nine stood behind the lens and were never in the picture (22 Dec): now they stand in the front row, just outside the boughs (r 8.5 to 9.4), left and right of Hoot, and 10 to 14 m from the lens
MOVED = {"CRD_01": (3.11, -8.13), "CRD_08": (3.64, -8.12), "CRD_17": (4.71, -7.08), "CRD_03": (5.32, -6.85), "CRD_18": (-7.20, -5.90), "CRD_11": (-6.36, -6.65), "CRD_09": (-3.34, -7.82), "CRD_20": (-2.55, -8.32), "CRD_19": (1.08, -8.53)}
SPOT = lambda who: MOVED.get(who, stage.SQUARE_SPOTS[who])
PACE = {"walk": 0.040, "run": 0.058, "proud": 0.042}           # metres a frame for somebody one metre tall


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    crowd(C)
    pip(C)
    hoot(C)
    hazel(C)
    fergus(C)
    bramble(C)
    penguins(C)
    C.cue(1012, "footsteps_crowd", (0, -15, 0), 0.5, until=1085)
    C.cue(1045, "choir_breath", (6, -13, 0.8), 0.4)
    C.cue(1139, "crowd_gasp", (0, -14, 0.8), 0.25)
    if guests.ready():                                          # the rest of the village (instances)
        guests.gather(C)
    C.finish()


def upwards(a, f, i=0):
    """Stops, and then the head goes up the tree: eyes, head, and only then the mouth."""
    a.look(f, (0, -5, 5 + 2 * a.v.phase), head=0.5)
    a.look(f + 9 + 5 * a.v.phase, STAR, head=0.62, move=12)
    a.tweak(f + 11, {"torso": (-9 - 5 * a.v.phase, 0, 0), "neck": (-7, 0, 0), "head": (-7, 0, 0)}, 13, "soft")
    a.mood(f + 15 + 5 * a.v.phase, "awe" if i % 3 else "delighted", move=9)


def flinch(a, i):
    f = 1138 + 10 * ((i * 0.618) % 1.0)
    a.tweak(f + 3, {"shoulders": (4, 14, 0), "ears": (-14, 14, 0), "torso": (2, 0, 0)}, 3, "snap", overlap=0)
    a.face(f + 3, wide=0.7, brow_up=0.8, mouth_open=0.15, move=3)
    a.tweak(f + 13, {"shoulders": 0, "torso": (-5, 0, 0)}, 9, "soft")


def crowd(C):
    n = 0
    for who, at, gait in FAMILIES:
        for j, k in enumerate(who):
            x, y = SPOT(k)
            a = en.on_the_square(C, k, energy=1.0, at=SPOT(k))
            v, yaw = a.v, math.degrees(W.yaw_to((x, y), W.TREE))
            stop = at + 7 * j
            speed = PACE[gait] * a.h ** 0.5 * (0.92 + 0.16 * v.phase)
            walk = stop > C.first + 8
            if walk:
                go = 180.0 + FROM[k] if k in FROM else yaw         # the way he walks
                way = en.arrive((x, y), go, 0, speed, stop)
                en.go(a, a.first, stop + 9, way, gait=gait, phase=v.phase, start="moving", end="stand", face=lambda f, y0=a.yaw[0] + (go - a.yaw[0] + 180) % 360 - 180, y1=a.yaw[0]: y0 + (y1 - y0) * float(mo.smooth((f - stop + 8) / 16)))
                a.look(a.f0, (0, 0, 9 + 5 * v.phase), head=0.5)
                a.mood(a.f0, v.mood)
                C.steps(a, every=3, last=stop + 9)
            upwards(a, stop + 2, n)
            a.pose(stop + 8, ("relaxed", "clasp", "awe", "stand", "hands_back", "awe")[(n * 5) % 6] if v.side == "L" else mo.mirror(mo.POSES[("relaxed", "clasp", "awe", "stand", "hands_back", "awe")[(n * 5) % 6]]), 12, "soft")
            if j and v.phase > 0.4:                             # look what I see: a glance at the one beside
                b = SPOT(who[0])
                a.look(stop + 38, (b[0], b[1], 0.6), head=0.6)
                a.look(stop + 60, STAR, head=0.6)
            if n % 2 == 0:
                en.singing(a, max(1049, stop + 24), 1137, amount=0.9)
                en.sway(a, max(1049, stop + 20), None, every=96, size=0.7, phase=v.phase * 0.15)
            else:
                en.triple(a, max(1052, stop + 20), None, down=1057 + int(4 * v.phase), size=0.6)
            flinch(a, n)
            n += 1


def pip(C):
    """On tiptoe beside Marmalade, who still comes: hurry up! Look!"""
    x, y = stage.SQUARE_SPOTS["CHR_pip"]
    seen = hero_path.track("eyes", C.first, C.last, sigma=1.5, shot=C.shot.id)      # Marmalade's real eyes (09, 22 Dec): he turns his face to Pip, so the two really meet
    him = lambda f: tuple(np.array([np.interp(f, np.arange(C.first, C.last + 1), seen[:, i]) for i in range(3)]))
    a = C.actor("CHR_pip", (x, y), 180, energy=1.3)
    a.pose(a.f0, {"torso": (-6, 0, -4), "arm.L": (-10, 74, 0), "elbow.L": 30, "arm.R": (30, 20, 0), "elbow.R": 60})
    a.mood(a.f0, "delighted")
    a.look(a.f0, him, head=0.8)
    a.wave("L", 1009, 1018, every=7)
    a.jump(1012, 1019, 0.05, crouch=0.04)
    a.paw("L", 1023, at=lambda f: (0.16, -14.42 - 0.02 * math.sin(f * 1.2), 0.42), space="world", move=5)       # tugs at the coat
    a.look(1027, STAR, head=0.85)
    a.pose(1031, mo.POSES["point.R"], 6, "pop", keep=("arm.L", "elbow.L"))
    a.tweak(1031, {"arm.R": (150, 8, 0), "torso": (-14, 8, 4), "head": (-12, 0, 0)}, 6, "pop")
    a.paw("L", 1036, space="free", move=8)
    a.look(1044, him, head=0.7)                                 # do you see it?
    a.look(1054, STAR, head=0.8)
    for s, f in (("L", 1052), ("R", 1055)):
        a.step(s, f, (0.0, 0.0), move=6, lift=0.02, tiptoe=20)
    a.pose(1056, {"torso": (-15, 0, 0), "head": (-14, 0, 0), "neck": (-8, 0, 0), "arms": (30, -26, 0), "elbows": 96, "grips": 0.8, "ears": (8, 0, 0)}, 10, "soft")
    a.mood(1056, "awe")
    en.singing(a, 1066, 1137, amount=0.7)
    flinch(a, 4)
    a.look(1146, him, head=0.7)


def hoot(C):
    x, y = stage.SQUARE_SPOTS["CHR_hoot"]
    pos = A(x, y, stage.PODIUM)
    a = C.actor("CHR_hoot", pos, 4, energy=0.8)
    a.ground = lambda u, v, z=stage.PODIUM: np.full(np.shape(u), z) if np.ndim(u) else z
    from core import allow
    allow.add("foot_float", C.first, C.last, "stands on his crate", who="CHR_hoot")
    pod = C.prop("PRP_podium")
    if pod is not None:
        anim.keys(pod, "location", [(C.first, (x, y, 0))], "CONSTANT")
        anim.keys(pod, "rotation_euler", [(C.first, (0, 0, math.radians(4)))], "CONSTANT")
        C.used.add("PRP_podium")
    en.equip(C, "PRP_baton", "CHR_hoot")
    w = lambda o, fw, up: tuple(pos + en.turned(4, fw, o, up))
    a.mood(a.f0, dict(brow_down=0.4, blink=0.25))
    a.pose(a.f0, {"torso": (-8, 0, 0), "head": (2, 0, 0), "grip.R": 1.0})
    # tails of the coat, three taps, a look left, a look right, up
    a.paw("L", 1013, at=(0.8, -0.3, -0.55), space="chest", move=5)
    a.tweak(1015, {"torso": (-15, 0, 3), "head": (-6, 0, 0)}, 4, "pop")
    a.paw("L", 1021, space="free", move=6)
    for f in (1021, 1025, 1029):
        a.paw("R", f - 3, at=w(-0.10, 0.30, 0.52), space="world", move=2.5, style="soft")
        a.paw("R", f, at=w(-0.10, 0.32, 0.40), space="world", move=2.5, style="snap")
        C.cue(f, "baton_tap", w(0, 0.3, 0.4), 0.5)
    a.look(1010, (4, -17, 0.8), head=0.6)
    a.look(1020, w(0, 0.4, 0.3), head=0.4)
    a.look(1032, (-6, -16.5, 0.8), head=0.95, move=4)
    a.mood(1033, "cross")
    a.look(1037, (9, -14, 0.9), head=0.95, move=4)
    a.look(1042, (1.5, -17.0, 0.9), head=0.5, move=4)
    a.paw("R", 1041, at=w(-0.22, 0.20, 0.92), space="world", move=5, style="pop")
    a.paw("L", 1042, at=w(0.24, 0.22, 0.86), space="world", move=5, style="pop")
    a.tweak(1041, {"torso": (-14, 0, 0), "head": (-4, 0, 0), "body": (0, 0, 0.004)}, 5, "pop")
    a.mood(1041, dict(brow_up=0.9, wide=0.4, mouth_o=0.2))

    def beat(f, k):                                             # small and exact: down on 48 n + 1
        t = ((f - 1057) / 16.0) % 3.0
        i, u = int(t), t - int(t)
        P = (A(0.10, 0.34, 0.50), A(0.26, 0.30, 0.56), A(0.14, 0.26, 0.74))
        e = u * u * (3 - 2 * u)
        q = P[i] + (P[(i + 1) % 3] - P[i]) * e
        return pos + en.turned(4, q[1], k * (0.06 + q[0]), q[2])
    a.paw("R", 1051, at=lambda f: beat(f, -1), space="world", move=8)
    a.paw("L", 1052, at=lambda f: beat(f, 1), space="world", move=8)
    a.mood(1050, dict(brow_up=0.4, blink=0.5, smile=0.3))
    for f, tx in ((1058, (-5, -15, 0.8)), (1080, (8, -14, 0.8)), (1104, (3, -17, 0.8)), (1122, (-8, -13, 0.8))):
        a.look(f, tx, head=0.8)
    # f1137: what was that? The head goes right round, the baton hangs in the air
    a.look(1139, STAR, head=1.0, move=5)
    a.paw("R", 1139, at=w(-0.24, 0.24, 0.80), space="world", move=3)
    a.paw("L", 1139, at=w(0.26, 0.26, 0.70), space="world", move=3)
    a.mood(1140, "startled")


def hazel(C):
    a = en.on_the_square(C, "CHR_hazel", energy=1.0)
    a.pose(a.f0, {"arm.L": (34, -34, 0), "elbow.L": 74, "arm.R": (28, -38, 0), "elbow.R": 80, "torso": (4, 0, 4)})        # wipes her hands on the apron
    q = np.sin(2 * math.pi * a.F / 9)
    for s, x in (("L", 1), ("R", -1)):
        a.add(f"arm.{s}", np.stack([0 * q, 6 * x * q, 0 * q], 1), None, 1026)
        a.add(f"elbow.{s}", 9 * x * q, None, 1026)
    kids = [stage.SQUARE_SPOTS[k] for k in ("CRD_13", "CRD_07", "CRD_21", "CRD_10")]
    a.mood(a.f0, "content")
    for i, (x, y) in enumerate(kids):                            # counts the children
        f = 1012 + 7 * i
        a.look(f, (x, y, 0.5), head=0.75, move=4)
        a.nod(f + 3, count=1, size=8)
    upwards(a, 1044)
    a.pose(1050, "clasp", 10, "soft")
    en.singing(a, 1062, 1137)
    en.sway(a, 1055, None, every=96, size=0.8)
    flinch(a, 7)


def fergus(C):
    a = en.on_the_square(C, "CHR_fergus", energy=0.9)
    a.pose(a.f0, {"arm.L": (30, 10, 0), "elbow.L": 118, "arm.R": (24, -20, 0), "elbow.R": 96, "torso": (-8, 0, 5), "head": (6, 12, 6), "tail": (20, 20, 6)})      # scarf first, then the tail, then the tree
    a.mood(a.f0, "smirk")
    a.look(a.f0, lambda f: a.base[0] + en.turned(a.yaw[0], 0.5, 0.3, 0.9), head=0.5)
    a.tweak(1022, {"arm.L": (-20, 30, 0), "elbow.L": 50, "torso": (-6, -10, 3), "head": (4, 24, 0), "tail": (40, -24, 8)}, 7, "pop")
    a.look(1021, lambda f: a.base[0] + en.turned(a.yaw[0], -0.6, 0.5, 0.5), head=0.7)
    a.tweak(1034, {"arm.L": (4, -26, 0), "elbow.L": 30, "torso": (-10, 0, 3), "head": 0, "tail": (22, 8, 6)}, 8, "soft")
    upwards(a, 1038, 1)
    a.pose(1050, {"arm.R": (50, -30, 0), "elbow.R": 100, "grip.R": 0.0, "torso": (-14, 0, -4), "tail": (6, 12, 6)}, 9, "soft")
    en.singing(a, 1064, 1137, amount=1.1)
    flinch(a, 2)


def bramble(C):
    a = en.on_the_square(C, "CHR_bramble", energy=0.9)
    a.pose(a.f0, "hat_in_hands")
    a.mood(a.f0, "content")
    a.look(a.f0, (0, -4, 8), head=0.6)
    upwards(a, 1024)
    en.sway(a, 1030, None, every=96, size=1.4)
    en.singing(a, 1052, 1137, amount=0.8)
    flinch(a, 11)


def penguins(C):
    """In step, all three. A and B stop. C does not."""
    for k, (aid, stop) in enumerate((("CHR_penguin_A", 1041), ("CHR_penguin_B", 1041), ("CHR_penguin_C", 1044))):
        x, y = stage.SQUARE_SPOTS[aid]
        a = C.actor(aid, (x, y), 0, energy=1.0)
        yaw = math.degrees(W.yaw_to((x, y), W.TREE))
        en.hop_along(a, a.first, stop + 8, en.arrive((x, y), yaw, 0, 0.036, stop, curve=-0.75, brake=3.0), every=8.0, phase=0.0 if k < 2 else 0.12, end="stand", face=lambda f, y0=yaw: y0)
        a.pose(a.f0, {"arms": (0, 40 + 8 * k, 0), "elbows": 8, "torso": (-6, 0, 0)})
        a.mood(a.f0, "content" if k < 2 else "delighted")
        a.look(a.f0, (0, 0, 8), head=0.4)
        if k == 1:                                              # bumped from behind
            a.tweak(1051, {"body": (0, 0.05, -0.01), "torso": (14, 0, 0), "head": (-14, 0, 0), "arms": (10, 74, 0)}, 3, "snap")
            a.tweak(1060, {"body": (0, 0, 0), "torso": (-4, 0, 0), "head": 0, "arms": (0, 26, 0)}, 9, "soft")
            a.look(1056, lambda f: C.actors[-1].base[0], head=0.8)
            a.mood(1053, "startled")
        elif k == 2:
            a.tweak(1050, {"body": (0, 0.05, -0.02), "torso": (16, 0, 0), "arms": (24, 84, 0)}, 3, "snap")
            a.tweak(1060, {"body": 0, "torso": (-6, 0, 0), "arms": (0, 24, 0)}, 9, "soft")
            a.mood(1051, "startled")
            a.mood(1061, "grin")
        upwards(a, 1066 + 4 * k, 1)
        a.tweak(1072 + 3 * k, {"arms": (0, 22, 0)}, 9, "soft")
        en.singing(a, 1084, 1137, amount=0.8)
        flinch(a, 5 + 3 * k)
    C.cue(1050, "body_bump", (-4.4, -13.0, 0.3), 0.3)
