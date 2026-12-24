"""10. SH030, Lamplighter (f625-816). Hazel runs a metre ahead of him with the tray and hands a star back on f665 like a relay baton, without looking; f675 looks back: the hat! Bramble comes south in his lane with seven presents and Pip on his head: f753 brake, the tower bends over Marmalade like a reed,
f769 it snaps back. Behind them three children race from lamp to lamp. Paths: stage.HAZEL_030, stage.BRAMBLE_030."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import guests, ensemble as en, hero_path as hp, motion as mo, stage, stories as st

A = en.A
TAPS = (641, 689, 737, 785)
LAMP_Y = (-52.0, -46.0, -40.0, -34.0)
SELLER = (-4.98, -49.0)


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    hazel(C)
    bramble_and_pip(C)
    children(C)
    for scene_fn in (sweeper, window, old_couple, noses, shovel):
        scene_fn(C)
    if guests.ready():                                          # a child pulls a grown-up to the bakery; in the gap beside SWEETS, 0.65 m clear of the lane of the three children (they ran through the pair at y -34.35, f770), seen f748 to 816
        pull(C, (-4.75, -33.4), 776)
        guests.pavement(C)
    C.finish()


def pull(C, at, b):
    """st.tug, turned by 90 degrees: the child north (towards the bakery), the grown-up south of it, so that the lens, which looks from the east, sees both side by side and not one behind the other."""
    plain, x0 = st.someone, 1.0

    def put(C, who, tag, xy, yaw, *q, **kw):
        return plain(C, who, tag, (at[0] - (xy[1] - at[1]), at[1] + (xy[0] - x0)), yaw + 90, *q, **kw)
    st.someone = put
    try:
        return st.tug(C, "p1", ("CRD_14", "teal"), ("CRD_12", "plum"), x0, at[1], b)
    finally:
        st.someone = plain


def at1(t):
    return lambda f: tuple(t.at(f)[0])


def hazel(C):
    way = at1(stage.HAZEL_030)
    a = C.actor("CHR_hazel", way(C.first), 180, energy=1.2, detail=1)
    turn = en.moves([(0, 0.0), (669, 0.0, 1), (676, 24.0, 6), (690, 0.0, 10)])                                  # looks back over the shoulder
    along = mo.gauss(np.unwrap([math.degrees(stage.HAZEL_030.yaw(f)[0]) for f in a.F], period=360), 3.0)
    along += 360 * round((180 - np.median(along)) / 360)
    a.walk(a.f0, a.f1, way, gait="run", cycle=11.5, phase=0.0, start="moving", end="moving", face=lambda f: float(along[a.i(f)]) + float(turn(f)), arms={"L": 0.7, "R": 0}, lean=9, bounce=0.02)
    a.paw("R", a.f0, at=(0.55, 0.62, 0.34), space="chest", move=1)                # the tray, high, always level
    a.mood(a.f0, "delighted")
    a.look(a.f0, lambda f: way(f + 26) + (0.9,), head=0.5)
    b = np.sin(2 * math.pi * (a.F - 625) / 11.5 * 2 - 1.2)
    for s in "LR":
        a.add(f"ear.{s}", np.stack([-14 + 9 * b, 0 * b, 0 * b], 1))
    # f665: one for you, without looking
    hero = C.hero
    T = en.bones_in_world(hero, ["hand.R", "finger_b_01.R"], 655, 716) if hero is not None else None
    if T:
        a.paw("L", 664, at=lambda f: T["finger_b_01.R"](min(max(f, 655), 667)) + (0.05, 0.02, 0.03), space="world", move=8)
    a.tweak(660, {"grip.L": 0.8}, 5)
    a.tweak(661, {"torso": (12, 22, 4), "head": (-4, -14, 0)}, 7, "pop")
    a.tweak(667, {"grip.L": 0.0}, 2, "snap")
    a.paw("L", 673, space="free", move=6)
    a.look(670, lambda f: hp.head(f, "SH030"), head=0.95, move=5)
    a.tweak(675, {"torso": (4, 24, 0), "ear.L": (16, -10, 0), "ear.R": (18, -10, 0)}, 5, "snap")             # the hat! ears up
    a.mood(674, "awe", move=3)
    a.mood(682, "grin")
    a.look(689, lambda f: way(f + 22) + (0.9,), head=0.5)
    a.tweak(688, {"torso": (8, 0, 0), "ear.L": 0, "ear.R": 0}, 8, "soft")
    a.look(728, lambda f: A(*stage.BRAMBLE_030.at(f)[0], 2.2), head=0.7, move=5)              # Pip up there waves at her
    a.wave("L", 728, 748, every=8, height=1.3)
    tray, star = C.prop("PRP_tray"), C.prop("PRP_gingerstar")

    def go():
        F = np.arange(C.first - 1, C.last + 2)
        g = a.where("grip.R")
        C.level(tray, F[0], np.array([g(f) + (0, 0, 0.05) for f in F]), np.array([a.yaw[a.i(f)] for f in F]))
    if tray is not None:
        C.later(go)

    def give():
        F = np.arange(C.first - 1, 717)
        g = a.where("grip.L")
        k = mo.smooth((F - 664.0) / 2)
        X = np.array([g(f) * (1 - q) + (T["finger_b_01.R"](max(f, 655)) + A(0, 0, 0.02)) * q for f, q in zip(F, k)])
        C.level(star, F[0], X, 200, 60, 0)
        C.show(star, None, 709)                                # f708 he bites
    if star is not None and T:
        C.later(give)
    C.steps(a, every=2)


def bramble_and_pip(C):
    B = stage.BRAMBLE_030
    way = at1(B)
    a = C.actor("CHR_bramble", way(C.first), 0, energy=0.9, detail=1)
    a.walk(a.f0, 750, way, gait="trudge", cycle=34, phase=(753 - a.f0) / 34.0 % 1.0, face=0.0, start="moving", end="stand", arms=0, lean=-6)
    a.travel(750, 778, way, face=0.0)
    a.step("L", 754, (-0.10, 0.26), move=6, lift=0.06, strike=14)                 # far in front: he travels 0.6 m over this foot until f776
    a.step("R", 769, (0.10, 0.10), move=13, lift=0.26, peel=10, strike=2)          # on one leg, then under the tower again
    a.walk(780, a.f1, way, gait="tiptoe", cycle=30, face=0.0, start="stand", end="moving", arms=0)
    for s in "LR":
        a.paw(s, a.f0, at=(-0.34, 0.66, -0.52), space="chest", move=1)
    a.pose(a.f0, {"torso": (-9, 0, 0), "head": (-4, 0, 10), "grips": 0.1})
    a.look(a.f0, lambda f: A(*way(f + 40), 1.2), head=0.4)
    a.mood(a.f0, dict(brow_up=0.4, squint=0.3, tongue_out=0.7, smile=0.3))
    him = lambda f: hp.head(f, "SH030")
    a.tweak(753, {"torso": (-20, 0, 0), "hips": (-6, 0, 0), "body": (0, -0.03, -0.04), "head": (10, 0, 0), "ear.L": (-30, 0, 0), "ear.R": (-30, 0, 0)}, 4, "snap")
    a.mood(752, "startled", move=3)
    a.look(755, him, head=0.6, move=5)
    a.tweak(759, {"torso": (4, 0, 7), "hips": (-10, 0, 5), "body": (0.02, 0.05, -0.045), "head": (-6, 0, -4)}, 6, "soft")      # leans after it, belly first
    a.mood(760, dict(brow_sad=0.9, wide=0.9, grin=0.6, brow_up=0.6))
    a.tweak(769, {"torso": (-10, 0, -5), "hips": (0, 0, -3), "body": (0, 0, -0.045), "head": 0, "ear.L": 0, "ear.R": 0}, 5, "snap")
    a.tweak(776, {"torso": (-8, 0, 0), "hips": 0, "body": (0, 0, -0.01)}, 7, "soft")
    a.mood(770, dict(blink=1.0, cheek_puff=0.6))
    a.mood(778, dict(mouth_o=0.6, blink=0.7, brow_up=0.5))
    a.mood(788, "delighted")
    a.look(784, lambda f: him(min(f, 816)), head=0.5)
    a.breathe([(a.f0, 22, 1.0), (752, 20, 0.0), (770, 24, 0.2), (775, 26, 2.2), (790, 18, 1.0)])
    C.bake(a)
    C.steps(a)
    tower(C, a)
    pip(C, a, him)
    C.cue(753, "boxes_wobble", (*way(753), 2.4), 0.6)
    C.cue(769, "boxes_settle", (*way(769), 2.0), 0.6)
    C.cue(774, "phew", (*way(774), 2.2), 0.4)
    allow.add("overlap", C.first, C.last, "Pip rides on Bramble's head", who="CHR_pip")
    allow.add("overlap", 748, 776, "he slips past under the tower", who="CHR_bramble")


def tower(C, a):
    ids = [f"PRP_present_{i:02d}" for i in (4, 1, 6, 3, 8, 5, 2) if C.prop(f"PRP_present_{i:02d}") is not None]
    if not ids:
        return
    st = en.fx_lib.stack(ids, 7) if en.fx_lib else [(k, (0, 0, 0.3 * n), 9 * n) for n, k in enumerate(ids)]
    l, r = a.where("grip.L"), a.where("grip.R")
    F = np.arange(C.first - 1, C.last + 2)
    mid = np.array([0.5 * (l(f) + r(f)) for f in F])
    H = st[-1][1][2] + 0.25
    f = F.astype(float)
    # Bramble brakes on f753, the tower does not: it bends on southwards, over Marmalade (to the left in the picture), holds, f769 snaps back, rings
    lean = 1.05 * mo.smooth((f - 751) / 9) + 0.05 * np.sin((f - 755) / 2.2) * (f > 757)
    back = np.where(f > 765, np.minimum(1, (f - 765) / 4.0) ** 1.5, 0)
    ring = np.where(f > 769, -0.22 * np.exp(-(f - 769) / 7.0) * np.cos((f - 769) / 2.6), 0)
    fore = -(lean * (1 - back) + ring) + 0.03 * np.sin(2 * math.pi * (f - 744) / 17) * (f < 750)
    lean = 0.25 * lean * (1 - back) + 0.05 * np.sin(2 * math.pi * (f - 753) / 34) * (f < 750)
    yw = np.array([a.yaw[a.i(q)] for q in F])
    for n, (k, (x, y, z), t) in enumerate(st):
        q = ((z + 0.1) / H) ** 1.7
        X = mid + np.array([en.turned(w, 0.12 - y, x, z + 0.05) for w in yw])
        late = lambda v, d=0.35 * n: np.interp(f - d, f, v)
        X[:, 0] += late(lean) * q
        X[:, 1] += late(fore) * q
        X[:, 2] -= 0.30 * (late(fore) * q) ** 2
        slope = np.degrees(np.arctan(late(fore) * 1.7 / H * ((z + 0.1) / H) ** 0.7))      # southwards = nose down, he faces south
        if n == len(st) - 1:                                   # the top one hops and lands
            u = np.clip((f - 769) / 8, 0, 1)
            X[:, 2] += 0.16 * 4 * u * (1 - u)
        tilt(C, C.prop(k), F[0], X, yw + t, slope)


def tilt(C, ob, first, X, yaw, slope):
    """A box that leans in the world: slope degrees about the X axis (negative = towards -Y), whatever way its own front points."""
    M = np.tile(np.eye(4), (len(X), 1, 1))
    y, k = np.radians(np.broadcast_to(yaw, (len(X),))), np.radians(-slope)
    c, s, ck, sk = np.cos(y), np.sin(y), np.cos(k), np.sin(k)
    o = np.zeros(len(X))
    Rz = np.stack([c, -s, o, s, c, o, o, o, o + 1], 1).reshape(-1, 3, 3)
    Rx = np.stack([o + 1, o, o, o, ck, -sk, o, sk, ck], 1).reshape(-1, 3, 3)
    M[:, :3, :3] = Rx @ Rz
    M[:, :3, 3] = X
    C.matrices(ob, first, M)


def pip(C, bear, him):
    P = en.Platform.of_bone(bear, "head")
    top = bear.h - 0.035
    ears = {s: A(en.SIDE[s] * 0.088 * bear.h, 0.0, bear.h + 0.02) for s in "LR"}
    a = C.rider("CHR_pip", P, seat=(0, 0.03, top), yaw=0, energy=1.3, detail=1)
    en.sit(a, legs={"leg.L": (70, 26, 0), "leg.R": (66, 28, 0), "knee.L": 70, "knee.R": 74, "ankles": 4})
    for s in "LR":
        a.paw(s, a.f0, at=tuple(ears[s] + (0, -0.02, 0.0)), space="world", move=1)
    a.mood(a.f0, "delighted")
    q = np.sin(2 * math.pi * a.F / 17)
    a.add("torso", np.stack([5 * q, 0 * q, 4 * np.sin(2 * math.pi * a.F / 34)], 1))
    hz = P.local(lambda f: (*stage.HAZEL_030.at(f)[0], 1.0))
    a.look(a.f0, hz, head=0.8)
    a.paw("L", 728, space="free", move=5)
    a.wave("L", 728, 748, every=7, height=1.4)
    a.look(747, P.local(him), head=0.9, move=3)                 # oh
    a.mood(748, "startled", move=2)
    a.paw("R", 748, space="free", move=2)
    a.tweak(749, {"arm.L": (10, 116, 0), "arm.R": (14, 108, 0), "elbows": 10, "torso": (-14, 0, 0)}, 3, "snap")
    for s in "LR":                                              # brakes: both ears back
        a.paw(s, 753, at=tuple(ears[s] + (0, 0.10, -0.01)), space="world", move=3, style="snap")
    a.tweak(753, {"torso": (-26, 0, 0), "head": (14, 0, 0)}, 3, "snap")
    a.look(757, P.local(lambda f: bear.where("head")(f) + (0.9, 0, 0.9)), head=0.6)
    a.tweak(760, {"torso": (-6, 0, -14), "head": 0}, 6, "soft")
    a.mood(760, dict(wide=1.0, brow_sad=0.8, brow_up=0.8, grin=0.5))
    a.look(768, P.local(him), head=0.7)
    a.tweak(770, {"torso": (2, 0, 0)}, 4, "snap")
    a.paw("R", 776, at=(0.30, 0.72, 0.95), space="head", move=5)         # wipes the forehead
    a.mood(774, dict(blink=1.0, mouth_o=0.5, brow_up=0.4))
    a.tweak(784, {"hat": (34, 0, 0), "torso": (10, 0, 0), "head": (8, 0, 0)}, 5, "soft")       # the hat is over his eyes
    a.paw("R", 791, at=(0.20, 0.80, 0.80), space="head", move=5)
    a.tweak(796, {"hat": (0, 0, 0), "torso": (-4, 0, 0), "head": (-6, 0, 0)}, 4, "pop")
    a.paw("R", 796, at=(0.25, 0.70, 1.25), space="head", move=4, style="pop")
    a.mood(794, "delighted")
    a.paw("R", 806, at=tuple(ears["R"] + (0, -0.02, 0.0)), space="world", move=7)
    C.cue(749, "gasp_small", (-2.2, -37, 2.3), 0.5)
    allow.add("foot_float", C.first, C.last, "sits on Bramble's head", who="CHR_pip")
    allow.add("foot_slide", C.first, C.last, "sits on Bramble's head", who="CHR_pip")


def children(C):
    """Every lamp that comes on makes them jump; then they race to the next one. The smallest is always last, and once first."""
    kids = (("CRD_07", (-3.36, 0.60), 0), ("CRD_10", (-3.74, 1.20), 4), ("CRD_03", (-3.98, 1.80), 8))
    for i, (k, (x, dy), late) in enumerate(kids):
        if k not in C.o:
            continue
        marks = [(C.first - 40, x, LAMP_Y[0] + dy)]
        for n, t in enumerate(TAPS):
            y = LAMP_Y[n] + dy
            marks.append((t + 13 + late, x + 0.12 * math.sin(n * 2.1 + i), y))
            if n + 1 < 4:
                marks.append((TAPS[n + 1] - 5 + (0, 2, -2)[i], x + 0.12 * math.sin((n + 1) * 2.1 + i), LAMP_Y[n + 1] + dy))
        T = stage.Timed(marks)
        way = at1(T)
        a = C.actor(k, way(C.first), 0, energy=1.4)
        lamp = lambda n, x=x, dy=dy: math.degrees(math.atan2(-3.2 - x, dy))
        a.yaw[:] = lamp(0)
        a.mood(a.f0, "awe")
        for n, t in enumerate(TAPS):
            a.look(max(a.f0, t - 14), (-3.2, LAMP_Y[n], 2.7), head=0.75)
            f = t + 3 + (0, 2, 4)[i]                             # f643, 691, 739, 787
            a.mood(f, "delighted", move=2)
            en.bounces(a, f, f + 11, every=10, height=0.13 * a.h)
            a.tweak(f + 1, {"arm.L": (12, 116, 0), "arm.R": (18, 100, 0), "elbows": 14, "torso": (-14, 0, 0)}, 4, "snap")
            a.tweak(f + 13, {"arms": (4, -20, 0), "elbows": 40, "torso": 0}, 6, "soft")
            if n + 1 < 4:
                r0, r1 = t + 14 + late, TAPS[n + 1] - 6 + (0, 2, -2)[i]
                a.look(r0, (-3.2, LAMP_Y[n + 1], 2.0), head=0.4)
                en.hop_along(a, r0, r1, way, every=(5.0, 6.0, 5.5)[i], height=1.5, face=lambda f, y0=lamp(n), y1=lamp(n + 1), r0=r0, r1=r1: 180 + (y0 - 180) * (1 - float(mo.smooth((f - r0) / 6))) + (y1 - 180) * float(mo.smooth((f - r1 + 7) / 7)), end="stand")
                a.mood(r1, "awe")
        C.steps(a, every=4)
    for t in TAPS:
        C.cue(t + 3, "children_cheer", (-3.9, LAMP_Y[TAPS.index(t)] + 1, 0.6), 0.4)


def sweeper(C):
    him = lambda f: hp.head(max(C.first, min(C.last, f)), "SH030")
    if "CRD_02" in C.o:                                        # sweeps her step, forgets it, looks after him
        pos, yaw = A(-4.35, -54.2, 0), 74.0
        a = C.actor("CRD_02", pos, yaw, energy=1.0)
        k = en.moves([(0, 1.0), (637, 0.0, 10), (668, 1.0, 12)])
        sw = lambda f: math.sin(2 * math.pi * (f - 600) / 27.0) * float(k(f))
        top = lambda f: pos + en.turned(yaw, 0.27, 0.10 * sw(f) - 0.05, 0.80)
        foot = lambda f: pos + en.turned(yaw, 0.52, -0.40 * sw(f) - 0.05, 0.03 + 0.05 * max(0, math.cos(2 * math.pi * (f - 600) / 13.5)) * float(k(f)))
        ax = lambda f: (top(f) - foot(f)) / np.linalg.norm(top(f) - foot(f))
        a.paw("R", a.f0, at=lambda f: foot(f) + ax(f) * 0.80, space="world", move=1)
        a.paw("L", a.f0, at=lambda f: foot(f) + ax(f) * 0.56, space="world", move=1)
        if C.prop("PRP_broom") is not None:
            a.stick(C.prop("PRP_broom"), "R", ax)
        a.pose(a.f0, {"hips": (6, 0, 0), "torso": (14, 0, 0)})
        a.add("torso", lambda f: (0, -15 * sw(f), 5 * sw(f)))
        a.look(a.f0, foot, head=0.6)
        a.look(634, him, head=0.7)
        a.mood(636, "delighted")
        a.tweak(638, {"torso": (0, 0, 6)}, 8, "pop")
        a.look(668, foot, head=0.6)


def window(C):
    """HOT NUTS under the arcade of the clockmaker: the seller stirs the pan, looks up when the lamp comes on (f689) and holds a paper cone out to him. Behind the counter, so the picture beside Marmalade stays blue and quiet."""
    him = lambda f: hp.head(max(C.first, min(C.last, f)), "SH030")
    x, y = SELLER                                              # the counter of 05 stands at x -4.2, 0.42 deep, 0.90 high; the pan lies to the right of the seller
    k = C.clone("CRD_05", "n", dye="mint")                     # the same bear as in SH010 has a post of his own at f785: another coat, no copy in the same picture
    a = C.actor(k, (x, y), 90.0, energy=1.1, detail=0)
    pan = A(-4.20, y - 0.28, 1.02)
    stir = lambda f: pan + A(0.07 * math.cos(f / 3.6) - 0.05, 0.07 * math.sin(f / 3.6), 0.06)
    a.paw("R", a.f0, at=stir, space="world", move=1)
    a.paw("L", a.f0, at=A(-4.46, y + 0.24, 0.93), space="world", move=1)
    a.pose(a.f0, {"torso": (8, 0, 0)})
    a.look(a.f0, pan, head=0.6)
    a.mood(a.f0, "content")
    a.look(672, him, head=0.8)
    a.mood(674, "awe")
    a.mood(690, "delighted", move=3)
    a.tweak(690, {"torso": (-6, 0, 0)}, 5, "pop")
    a.paw("L", 692, space="free", move=5)
    a.wave("L", 696, 736, every=9, height=1.25)


def old_couple(C):
    him = lambda f: hp.head(max(C.first, min(C.last, f)), "SH030")
    if "CRD_01" in C.o and "CRD_08" in C.o:                     # arm in arm, slowly, southwards
        for i, (k, x) in enumerate((("CRD_01", -4.215), ("CRD_08", -4.685))):
            way = lambda f, x=x: (x + 0.03 * math.sin(f / 31.0), -39.4 - 0.030 * (f - C.first))
            a = C.actor(k, way(C.first), 0, energy=0.8)
            a.walk(a.f0, a.f1, way, gait="walk", cycle=(27, 29)[i], phase=0.31 * i, face=0.0, start="moving", end="moving", arms={"L": i * 0.7, "R": 0.7 - 0.7 * i})
            mid = lambda f, i=i: A(-4.45, way(f)[1] - 0.12, 0.62)
            a.paw("RL"[i], a.f0, at=mid, space="world", move=1)
            a.look(a.f0, lambda f, i=i: (((-4.685, -4.215)[i]), way(f)[1] - 0.25, 0.9), head=0.5)
            a.look(676 + 6 * i, him, head=0.7)
            a.look(708 + 9 * i, lambda f, i=i: (((-4.685, -4.215)[i]), way(f)[1] - 0.25, 0.9), head=0.5)
            a.mood(a.f0, "content")


def noses(C):
    him = lambda f: hp.head(max(C.first, min(C.last, f)), "SH030")
    if "CRD_06" in C.o and "CRD_09" in C.o:                     # noses at the toy shop, then the lamp in the glass
        for i, (k, y) in enumerate((("CRD_06", -37.4), ("CRD_09", -36.6))):
            a = C.actor(k, (-4.52, y), -90 + (8, -10)[i], energy=0.9)
            a.pose(a.f0, ("hands_back", "clasp")[i])
            a.tweak(a.f0, {"torso": (14, 0, 0), "head": (-10, 0, 0)}, 1, "float")
            a.look(a.f0, (-5.6, y + 0.3, 0.9), head=0.6)
            a.look(690 + 8 * i, (-5.6, y - 0.5, 1.2), head=0.6)
            a.look(738 + 5 * i, him, head=0.95)
            a.tweak(742 + 5 * i, {"torso": (-4, (30, -30)[i], 0), "head": 0}, 8, "pop")
            a.mood(740 + 5 * i, "startled")
            a.look(752 + 2 * i, lambda f: A(*stage.BRAMBLE_030.at(f)[0], 2.4), head=0.9, move=4)
            a.tweak(757 + 2 * i, {"arm.L": (58, -30, 0), "elbow.L": 124, "arm.R": (54, -32, 0), "elbow.R": 120}, 5, "snap")
            en.act(a, "laugh", 777 + 4 * i, C.last + 2)


def shovel(C):
    him = lambda f: hp.head(max(C.first, min(C.last, f)), "SH030")
    if "CRD_05" in C.o:                                        # shovels the pavement free
        pos, yaw = A(-4.35, -30.7, 0), 60.0
        a = C.actor("CRD_05", pos, yaw, energy=1.0)
        cyc = 46.0
        u = lambda f: ((f - 600) / cyc) % 1.0
        low = lambda f: float(np.interp(u(f), [0, 0.30, 0.42, 0.58, 0.72, 1.0], [0.05, 0.05, 0.35, 0.75, 0.30, 0.05]))
        out = lambda f: float(np.interp(u(f), [0, 0.30, 0.42, 0.58, 0.72, 1.0], [0.45, 0.85, 0.75, 0.62, 0.45, 0.45]))
        sd = lambda f: float(np.interp(u(f), [0, 0.42, 0.58, 0.80, 1.0], [0.0, 0.0, 0.55, 0.1, 0.0]))
        foot = lambda f: pos + en.turned(yaw, out(f), sd(f), low(f))
        top = lambda f: pos + en.turned(yaw, 0.18, -0.12, 0.98)
        ax = lambda f: (top(f) - foot(f)) / np.linalg.norm(top(f) - foot(f))
        a.paw("R", a.f0, at=lambda f: foot(f) + ax(f) * 0.92, space="world", move=1)
        a.paw("L", a.f0, at=lambda f: foot(f) + ax(f) * 0.52, space="world", move=1)
        if C.prop("PRP_shovel") is not None:
            a.stick(C.prop("PRP_shovel"), "R", ax)
        a.pose(a.f0, {"hips": (8, 0, 0), "torso": (16, 0, 0)})
        a.add("torso", lambda f: (-22 * (low(f) - 0.05), 30 * sd(f), 0))
        a.look(a.f0, foot, head=0.6)
        a.look(770, him, head=0.7)
        a.mood(772, "delighted")
