"""10. SH010, the opening flight: a passenger, seven skaters, twelve little scenes in Main Street, a gingerbread star. The story of each scene is in ENSEMBLE.md.

Everything is timed from the real camera path: p = C.passes(y) is the frame on which the lens flies past a scene, `best` (8 to 14 frames earlier) the frame on which its picture tells the story."""
import math
import re

import numpy as np

from core import allow, anim, world as W
from lib import flight010, guests, ensemble as en, motion as mo, stage, stories as st

A = en.A
AHEAD = 14                                                     # frames between the best pose and the lens


def told(C, y):
    """The time a scene at this y counts from. 08's glide is slower since 22 Dec, 19:15 (lib/flight010.py): the lens is beside a scene on C.passes(y), but the best pose belongs to the place from which it is seen best,
    so it moves with the old clock. Who is still in the picture on f318 (proof picture C1, approved) keeps the old frame exactly."""
    g = flight010.clock()
    q = np.arange(1, len(g) + 1, dtype=float)
    old = float(np.interp(C.passes(y), q, g))
    u = old - AHEAD
    return (u if old > 318.5 and u <= 322 else float(np.interp(u, g, q))) + AHEAD


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    train(C)
    lake(C)
    for scene_fn in (snowman, sweeper, sledge, garland, old_couple, singers, sleeper, snowballs, chestnuts, gingerbread, child, presents, tree_crew, life):
        scene_fn(C)
    for k, y in (("CRD_12", -91), ("CRD_07", -91), ("CRD_02", -85.3), ("CRD_13", -81), ("CRD_14", -80), ("CRD_06", -76), ("CRD_10", -76), ("CRD_01", -69.4), ("CRD_08", -69.4), ("CRD_15", -63), ("CRD_18", -63), ("CRD_22", -63.5),
                 ("CRD_11", -55), ("CRD_23", -54), ("CRD_17", -47.7), ("CHR_hazel", -42.4), ("CRD_19", -37.4), ("CRD_03", -37.4), ("CRD_05", -32.4)):
        for a in C.actors:
            if a.aid == k:
                a.eyes_open(min(told(C, y), C.passes(y)) - 19, C.passes(y) + 2)      # the few frames in which we see the face
    guests.first_look(C)                                       # tiny life in the valley, f85 to 283 (00, 22 Dec 20:39)
    if guests.ready():
        guests.evening(C)
    st.beam(C, since=291, ahead=lambda f, p: C.lens(f)[1] < p[1])
    C.finish()


def walkway(marks):
    """stage.Timed as a function of the frame: starts and stops softly."""
    t = stage.Timed(marks)
    return lambda f: tuple(t.at(f)[0])


def leave(C, *aids, after):
    """Out of the picture for good once the lens is past them (saves render time)."""
    for k in aids:
        C.show(k, None, int(after))


# ================================================================== the train
def train(C):
    en.train(C, whistle=[168])
    P = en.carriage(C, "car1").moved((-0.80, -3.57, 1.01))      # the open platform at the front end, on our side: the only place of the first carriage that 08's lens sees up close
    a = C.rider("CRD_16", P, seat=(0, 0, 0), yaw=-62, wind=0.6, energy=1.3, detail=1)
    lens = P.local(C.lens)
    a.look(a.f0, (-20, -30, -2), head=0.5)
    a.mood(a.f0, "content")
    a.pose(a.f0, "relaxed")
    a.paw("R", a.f0, at=(0.05, 0.36, 0.52), space="world", move=1)      # holds on to the railing
    a.look(174, lens, head=0.7)                                # sees us
    a.mood(176, "startled")
    a.mood(181, "delighted")
    a.step("L", 181, (0.03, 0.10), move=6, lift=0.05)
    a.lean(182, forward=16, left=24, move=6, style="pop")      # out over the edge, as far as the flipper is long
    a.tweak(182, {"torso": (-8, 0, 10), "head": (-6, 0, 6)}, 6, "pop")
    a.wave("L", 178, 262, every=8, height=1.25, to=lens)
    a.lean(197, forward=34, left=40, move=5, style="slam")     # nearly falls off ...
    a.air("L", 193, 206)
    a.tweak(197, {"leg.L": (-30, 40, 0), "knee.L": 20}, 5, "snap")
    a.mood(197, "startled")
    a.lean(207, forward=14, left=20, move=7, style="pop")      # ... and does not
    a.mood(207, "delighted")
    allow.add("foot_float", C.first, C.last, "stands on the platform of the carriage", who="CRD_16")
    allow.add("foot_slide", C.first, C.last, "stands on a moving carriage", who="CRD_16")
    C.cue(182, "giggle", P.at(182)[:3, 3], 0.4)


# ================================================================== the lake
def lake(C):
    ice = W.ICE_Z
    en.skates(C, "CHR_fergus")

    def way(p, side, off, v, reach=70.0, start=0.0, out=0.10):
        """Glides north in front of us on our own line and goes out of the way to `side` (+1 east). Beside the lens on frame p, `off` metres from it."""
        x0, _, _ = C.lens(p)
        y0 = C.lens(p)[1]

        def at(f):
            d = f - p
            y = y0 + v * reach * math.tanh(d / reach)
            q = float(en.smooth((d + 24) / 24))
            x = x0 + start * (1 - q) * math.tanh(-d / 60 if d < 0 else 0) + side * (0.12 + (off - 0.12) * q) + side * out * max(0.0, d) * 0.6
            return x, y
        return at

    # A: an old champion. Chest out, hands on the back; swings round backwards on one foot when we come, and nods
    a = C.actor("CHR_penguin_A", way(248, -1, 1.35, 0.17)(C.first), energy=1.0)
    en.skate(a, a.f0, a.f1, way(248, -1, 1.35, 0.17), push=30, face=lambda f: 180 - 168 * float(en.smooth((f - 224) / 11)) + 5 * math.sin(f / 9.0), arms="back", bend=6)
    a.mood(a.f0, "content")
    a.look(228, C.lens, head=0.8)
    a.mood(230, "smirk")
    a.nod(236, count=1, size=20, every=9)
    # B: glides backwards and dreams, wakes up late, dodges
    b = C.actor("CHR_penguin_B", way(253, 1, 1.30, 0.13)(C.first), energy=1.0)
    w = way(253, 1, 1.30, 0.13)
    en.skate(b, b.f0, b.f1, lambda f: w(f), push=40, face=lambda f: 9 * math.sin(f / 10.0) - 14, arms="out", stroke=0.6)
    b.mood(b.f0, dict(blink=0.95, smile=0.7))
    b.mood(237, "startled", move=2)
    b.look(236, C.lens, head=0.9)
    b.tweak(238, "startled", 3, "snap")
    b.mood(246, "delighted")
    # the fox pulls the kitten: the fox backwards, so that we see both faces in turn
    w1 = way(258, -1, 1.55, 0.16, start=-0.3)
    fox = C.actor("CRD_04", w1(C.first), energy=1.0)
    en.skate(fox, fox.f0, fox.f1, lambda f: (w1(f)[0], w1(f)[1] + 0.40), push=32, face=lambda f: 8 * math.sin(f / 9), arms="free", lean=0.5)
    kit = C.actor("CRD_21", w1(C.first), energy=1.2)
    en.skate(kit, kit.f0, kit.f1, lambda f: (w1(f)[0] + 0.05 * math.sin(f / 9), w1(f)[1] - 0.36), push=60, stroke=0.0, face=lambda f: 180 + 10 * math.sin(f / 9 + 0.6) - 62 * float(en.smooth((f - 238) / 9.0)), arms="free", crouch=0.03, bend=-14)      # she turns to us: from behind her pink hood was a balloon
    for s, o in (("L", "R"), ("R", "L")):
        k = en.SIDE[s]
        hand = lambda f, k=k: A(w1(f)[0] - 0.0 + k * 0.14, w1(f)[1] + 0.02, ice + 0.50 + 0.02 * math.sin(f / 5 + k))
        fox.paw(s, fox.f0, at=hand, space="world", move=1)
        kit.paw(o, kit.f0, at=hand, space="world", move=1)
    fox.mood(fox.f0, "content")
    fox.look(fox.f0, en.eyes_of(C.o["CRD_21"]) if False else (lambda f: A(*w1(f), ice + 0.45) - A(0, 0.36, 0)), head=0.6)
    fox.look(242, C.lens, head=0.6)
    fox.mood(244, "delighted")
    kit.mood(kit.f0, "awe")
    kit.look(240, C.lens, head=0.85)
    kit.mood(244, "delighted")
    # the rabbit cannot stop: towards us, arms like a windmill
    xr, yr, _ = C.lens(263)
    r = C.actor("CRD_24", (xr, yr), energy=1.2)

    def stray(f):
        d = f - 263
        q = float(en.smooth((d + 17) / 17))
        return xr - 0.10 - 1.45 * q - max(0, d) * 0.05 + 0.25 * math.sin(f / 6.0) * (1 - q), yr - 0.20 * 45 * math.tanh(d / 45)
    en.skate(r, r.f0, r.f1, stray, push=60, stroke=0.0, face=lambda f: -8 + 16 * math.sin(f / 6.0 + 0.8), arms="free", bend=-10, crouch=0.05)
    t = 2 * math.pi * (r.F - 200) / 11.0
    for s, ph in (("L", 0.0), ("R", math.pi * 0.8)):
        r.tweak(r.f0, {f"arm.{s}": (0, 40, 0), f"elbow.{s}": 10}, 1, "float")
        r.add(f"arm.{s}", np.stack([75 * np.sin(t + ph), 45 * np.cos(t + ph), 0 * t], 1))
    r.add("torso", np.stack([10 * np.sin(t * 0.5), 0 * t, 12 * np.sin(t * 0.5 + 1)], 1))
    r.mood(r.f0, "startled")
    r.look(r.f0, C.lens, head=0.6)
    # Fergus shows off: backwards, looks straight at us, tips a hat he does not wear, spins away
    x0, y0, _ = C.lens(269)
    fx = lambda f: (x0 + 0.75 + 0.75 * float(en.smooth((f - 245) / 22)) + 0.30 * math.sin((f - 244) / 7.0) * (1 - float(en.smooth((f - 250) / 12))) + 0.10 * max(0, f - 269), y0 + 0.40 * 60 * math.tanh((f - 269) / 60))
    g = C.actor("CHR_fergus", fx(C.first), energy=1.15)
    en.skate(g, g.f0, g.f1, fx, push=24, face=lambda f: 6 * math.sin(f / 7.0) + 540 * float(en.smooth((f - 266) / 16)), arms="swing", sway=1.2)
    g.look(g.f0, C.lens, head=0.6)
    g.mood(g.f0, "smirk")
    g.paw("R", 253, at=(0.25, 0.75, 0.75), space="head", move=6, style="pop")
    g.paw("R", 259, at=(0.85, 1.25, 0.95), space="head", move=5, style="pop")
    g.paw("R", 267, space="free", move=6)
    g.tweak(259, {"torso": (22, 0, -6), "head": (8, 0, 8), "arm.L": (-20, 70, 0), "elbow.L": 10}, 6, "pop")
    g.tweak(268, {"torso": 0, "head": 0, "arms": (30, -20, 0), "elbows": 100}, 5, "snap")
    # C crosses on the belly, spinning
    xc, yc, _ = C.lens(276)
    c = C.actor("CHR_penguin_C", (xc, yc), energy=1.3)
    cw = lambda f: (xc - 1.75 - 0.115 * 40 * math.tanh((f - 276) / 40), yc + 0.03 * (f - 276))
    c.travel(c.f0, c.f1, cw, face=lambda f: 90 + 360 * (f - 240) / 26.0)
    en.belly(c, c.f0 + 1, c.f1 + 40)
    tt = 2 * math.pi * c.F / 9
    c.add("arm.L", np.stack([0 * tt, 26 * np.sin(tt), 0 * tt], 1))
    c.add("arm.R", np.stack([0 * tt, 26 * np.sin(tt + 0.7), 0 * tt], 1))
    c.mood(c.f0, "delighted")
    allow.add("foot_float", C.first, C.last, "slides on the belly", who="CHR_penguin_C")
    leave(C, "CHR_penguin_A", "CHR_penguin_B", "CRD_04", "CRD_21", after=275)
    leave(C, "CRD_24", "CHR_fergus", "CHR_penguin_C", after=296)      # the owl CRD_09 far behind them was only a dark shape (00): out
    for q, f0, f1 in ((a, 224, 250), (b, 236, 256), (fox, 236, 260), (kit, 236, 260), (r, 240, 264), (g, 244, 268), (c, 254, 276)):
        q.eyes_open(f0, f1)
    for q in (a, b, fox, r, g, o):
        for i, f in enumerate(getattr(q, "push_frames", [])):
            if 205 < f < 290:
                C.cue(int(f), "skate", (*q.base[q.i(f)][:2], ice), 0.25 + 0.15 * q.h)
    C.cue(234, "giggle", (*cw(234), ice), 0.4)


# ================================================================== Main Street, south to north. W: x < 0, E: x > 0
def snowman(C):
    """The cub holds the mouse like a tool; two misses, then the carrot is in, and both turn round to show us."""
    S, face = A(-3.45, -91.0, 0), 38.0
    p, gone = told(C, -91), C.passes(-91)
    b = p - 25                                                 # the carrot is in; from p - 20 on they turn to us
    side = en.turned(108, 1.0)                                 # the cub stands beside him, on the side of the street, so that nobody hides anybody
    N = S + en.turned(face, 0.15, 0, 0.825)                    # root of the nose
    cubpos, back = S + en.turned(face, 0.12) + 0.92 * side, 288.0
    reach = float(np.linalg.norm((N - cubpos)[:2]))
    yaw = en.moves([(0, back), (p - 9, 360 + 14.0, 12, "soft")])
    man, nose = C.prop("PRP_snowman"), C.part("PRP_snowman", "nose")
    if man is not None:
        C.level(man, C.first, np.tile(S, (3, 1)), face)
    hold = en.moves([(0, (reach - 0.36, 0, 0.72)), (b - 40, (reach - 0.17, 0.03, 0.84), 6, "snap"), (b - 30, (reach - 0.36, 0, 0.77), 8), (b - 18, (reach - 0.17, 0, 0.58), 6, "snap"),
                     (b - 8, (reach - 0.38, 0, 0.72), 7), (b, (reach - 0.16, 0, 0.755), 5, "slam"), (p - 11, (0.27, 0.27, 1.12), 12, "pop")])
    tip = en.moves([(0, 30), (b - 8, 24, 8), (b, 40, 5, "slam"), (p - 12, -8, 9, "pop")])
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(cubpos + en.turned(float(yaw(f)), *hold(f)), en.rad(float(yaw(f))), -en.rad(float(tip(f))), 0.0))
    m = C.rider("CRD_07", P, seat=(0, 0, -0.17), yaw=0, energy=1.2, detail=1)
    m.air("LR", m.f0, m.f1)
    m.pose(m.f0, {"legs": (-10, 8, 0), "knees": 24, "ankles": -30, "torso": (-6, 0, 0), "head": (-16, 0, 0)})
    m.paw("LR", m.f0, at=(-0.45, 0.92, 0.0), space="chest", move=1)
    m.hand("LR", m.f0, "hold", 1)
    m.paw("LR", b + 5, space="free", move=5)
    m.tweak(b + 8, {"arm.L": (16, 94, 0), "arm.R": (12, 84, 0), "elbows": 8, "knees": 60, "leg.L": (30, 14, 0), "leg.R": (6, 10, 0)}, 6, "pop")
    m.hand("LR", b + 8, "splay", 4, "pop")
    m.palm("LR", b + 6, m.f1, to=P.local(C.lens))
    q = 2 * math.pi * m.F / 9.0
    m.add("arms", np.stack([0 * q, 9 * np.sin(q), 0 * q], 1), b + 8, None)
    m.mood(m.f0, "determined")
    m.mood(b + 3, "awe", 3)
    m.mood(p - 12, "delighted", 4)
    m.look(m.f0, P.local(tuple(N)), head=0.3)
    m.look(b + 8, P.local(C.lens), head=0.6)
    cub = C.actor("CRD_12", cubpos, back, energy=1.0, detail=1)
    cub.yaw[:] = [float(yaw(f)) for f in cub.F]
    for i, f in enumerate(np.arange(p - 19, p - 7, 3.6)):
        cub.step("LR"[i % 2], f, (0.02, 0.0), move=3.5, lift=0.06)
    for s in "LR":
        k = en.SIDE[s]
        cub.paw(s, cub.f0, at=lambda f, k=k: cubpos + en.turned(float(yaw(f)), *hold(f)) + en.turned(float(yaw(f)), -0.05, 0.10 * k, -0.02), space="world", move=1, swivel=20)
        cub.palm(s, cub.f0, cub.f1, face=(-1, 0.1, 0.1), fingers=(-0.1, 0.8, 0.6), blend=1)
    cub.hand("LR", cub.f0, "hold", 1)
    cub.pose(cub.f0, {"body": (0, 0, -0.03), "hips": (8, 0, 0), "torso": (10, 0, 4), "head": (-4, 0, -8)})
    for q, x in ((b - 40, 16), (b - 18, 22), (b, 20)):
        cub.tweak(q, {"torso": (x, 0, 4), "body": (0.0, 0.03, -0.04)}, 6, "snap")
        cub.tweak(q + 9, {"torso": (6, 0, -4), "body": (0, 0, -0.02)}, 8, "soft")
    cub.tweak(p - 9, {"torso": (-9, 0, -7), "hips": (0, 0, 0), "head": (-2, 0, -14), "body": (0, 0, 0)}, 8, "pop")          # proud: chest out, head to the mouse
    cub.look(cub.f0, lambda f: N, head=0.5)
    cub.mood(cub.f0, dict(tongue_out=0.9, squint=0.35, brow_down=0.35, mouth_open=0.15))
    cub.mood(b + 4, "awe", 4)
    cub.mood(p - 13, "delighted", 4)
    cub.look(p - 17, C.lens, head=0.6)
    if nose is not None:
        def go():
            g = [P.out(m.where(f"grip.{s}")) for s in "LR"]
            nose.parent = None
            F = np.arange(C.first, C.last + 1)
            k = en.smooth((F - (b - 4)) / 4)[:, None]
            hand = np.array([0.5 * (g[0](f) + g[1](f)) for f in F]) - side * 0.05
            C.level(nose, C.first, hand * (1 - k) + N * k, face + (1 - k[:, 0]) * 40, (1 - k[:, 0]) * 10)
        C.later(go)
    allow.add("overlap", C.first, C.last, "the cub holds the mouse in both paws", who="CRD_07")
    allow.add("foot_float", C.first, C.last, "is held up", who="CRD_07")
    C.cue(int(b), "carrot_pop", N, 0.4)
    C.cue(int(b) + 8, "giggle", cubpos, 0.4)
    leave(C, "CRD_07", "CRD_12", after=gone + 8)


def sweeper(C):
    """Sweeps the snow from her step, leans on the broom and waves with the whole arm."""
    pos, yaw = A(2.95, -85.3, 0), -38.0
    p, gone = told(C, pos[1]), C.passes(pos[1])
    b = p - AHEAD
    a = C.actor("CRD_02", pos, yaw, energy=1.1)
    stop = en.moves([(0, 0.0), (b - 7, 1.0, 9)])
    sw = lambda f: math.sin(2 * math.pi * (f - 200) / 26.0) * (1 - float(stop(f)))
    top = lambda f: pos + en.turned(yaw, 0.27 + 0.05 * float(stop(f)), 0.10 * sw(f) - 0.10 * float(stop(f)), 0.80 + 0.02 * float(stop(f)))
    foot = lambda f: pos + en.turned(yaw, 0.56 - 0.18 * float(stop(f)), -0.42 * sw(f) - 0.12 * float(stop(f)), 0.03 + 0.05 * max(0, math.cos(2 * math.pi * (f - 200) / 13.0)) * (1 - float(stop(f))))
    ax = lambda f: (top(f) - foot(f)) / np.linalg.norm(top(f) - foot(f))
    grip = lambda f: foot(f) + ax(f) * 0.80
    a.paw("R", a.f0, at=grip, space="world", move=1)
    a.paw("L", a.f0, at=lambda f: grip(f) - ax(f) * 0.24, space="world", move=1)
    br = C.prop("PRP_broom")
    if br is not None:
        a.stick(br, "R", ax)
    a.pose(a.f0, {"hips": (6, 0, 0), "torso": (14, 0, 0), "head": (-2, 0, 0)})
    a.add("torso", lambda f: (0, -16 * sw(f), 5 * sw(f)))
    a.add("body", lambda f: (-0.02 * sw(f), 0, -0.01 * abs(sw(f))))
    a.look(a.f0, lambda f: foot(f), head=0.6)
    a.mood(a.f0, "content")
    a.paw("L", b - 5, space="free", move=5)
    a.wave("L", b - 9, gone + 8, every=9, height=1.25, to=C.lens)
    a.tweak(b - 3, {"torso": (-4, 0, 9), "hips": (0, 0, 7), "body": (0.03, 0, -0.012)}, 7, "pop")
    a.look(b - 12, C.lens, head=0.8)
    a.mood(b - 11, "awe", 4)
    a.mood(p - 11, "delighted", 5)
    a.hand("LR", a.f0, "wrap", 1)
    for i in range(12):
        f = 206 + 13 * i
        if f < b - 8:
            C.cue(f, "sweep", foot(f), 0.3)
    leave(C, "CRD_02", after=gone + 8)


def sledge(C):
    """Down the street towards us: the rabbit pulls, the mouse is a hero."""
    p, gone = told(C, -81), C.passes(-81)
    b = p - AHEAD
    v = 0.062
    wy = lambda f: -81.0 - v * (f - p)
    wx = lambda f: -2.25 + 0.10 * math.sin(f / 23.0) + 1.35 * float(en.bump(wy(f), -70.8, 4.5, 4.5))       # round the old couple; long before the lens comes
    way = lambda f: (wx(f), wy(f))
    r = C.actor("CRD_13", way(C.first), 0, energy=1.3)
    r.walk(r.f0, r.f1, way, gait="run", cycle=15, start="moving", end="moving", arms={"L": 1, "R": 0}, lean=20)
    r.paw("R", r.f0, at=(0.15, -0.72, -0.30), space="chest", move=1)
    r.look(r.f0, (-1.0, -120, 0.6), head=0.5)
    r.look(b - 8, C.lens, head=0.6)
    r.mood(r.f0, "determined")
    r.mood(b + 1, "delighted", 5)
    r.hand("R", r.f0, "wrap", 1)
    out = lambda f: 0.52 * float(en.bump(f, p - 9, 20, 16))        # the sledge swings out to the middle of the street: the hero is seen beside the rabbit
    sp = lambda f: A(wx(f - 18) + out(f), way(f)[1] + 1.12, 0.012 * abs(math.sin(f * 0.9)))
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(sp(f), 0.10 * math.cos((f - 14) / 23.0) * 0.7 - 0.9 * (out(f + 1) - out(f - 1)) / 0.124 * 0.4 - 0.35 * out(f), 0.02 * math.sin(f * 0.7), 0.03 * math.sin(f * 0.53)))
    ob = C.prop("PRP_sledge")
    if ob is not None:
        C.matrices(ob, C.first, P.span(C.first, C.last - C.first + 2))
        ro = C.part("PRP_sledge", "rope")
        if ro is not None:
            C.rope(ro, r, "R")
    m = C.rider("CRD_14", P, seat=(0, 0.02, 0.21), yaw=0, energy=1.3)
    en.sit(m)
    m.look(m.f0, P.local((-1.0, -120, 1.5)), head=0.4)
    m.look(b - 12, P.local(C.lens), head=0.6)
    m.mood(m.f0, "delighted")
    m.tweak(m.f0, {"arms": (44, -14, 0), "elbows": 42}, 1, "float")
    m.hand("LR", m.f0, "wrap", 1)
    m.hand("LR", b - 26, "splay", 4, "pop")
    m.palm("LR", b - 27, m.f1, to=P.local(C.lens))
    m.mood(b - 2, "awe", 3)
    m.mood(b + 4, "delighted", 4)
    m.face(b + 5, mouth_open=1.0)
    m.tweak(b - 26, {"arm.L": (14, 116, 0), "arm.R": (24, 98, 0), "elbows": 10, "torso": (-14, 0, 0), "head": (-8, 0, 0)}, 5, "pop")
    q = np.sin(2 * math.pi * m.F / 10)
    m.add("arms", np.stack([0 * q, 10 * q, 0 * q], 1), b - 24, None)
    m.face(b - 24, mouth_open=0.9)
    m.add("body", lambda f: (0, 0, 0.012 * abs(math.sin(f * 0.45))))
    allow.add("foot_float", C.first, C.last, "sits on the sledge", who="CRD_14")
    C.steps(r, first=250, last=p)
    C.cue(int(b) - 22, "cheer_small", sp(b), 0.45)
    leave(C, "CRD_13", "CRD_14", after=gone + 8)


def garland(C):
    """Hangs the garland on the lamp post, on tiptoe. Nobody takes the lollipop, so the kitten hops. Then both see us."""
    L = A(3.2, -76.0, 0)
    p, gone = told(C, -76), C.passes(-76)
    b = p - 11
    yaw = 12.0                                                 # behind the post as we come, beside it when we are near: the face is free all the time
    a = C.actor("CRD_06", (3.04, -75.42), yaw, energy=0.9, detail=1)
    a.pose(a.f0, "stretch_up")
    r = a.rnd
    # on tiptoe all the time, up and down; the paw on our side is the lower one
    top = lambda f, k: L + (0.05 * k, 0.07, (1.30 if k > 0 else 0.98) + 0.06 * math.sin(2 * math.pi * f / 23.0 + 1.4 * k) + 0.03 * math.sin(f / 5.0))
    for s in "LR":
        a.paw(s, a.f0, at=lambda f, k=en.SIDE[s]: top(f, k), space="world", move=1, swivel=15)
        for f in range(int(a.f0) + 4, int(p) + 20, 46):
            a.step(s, f + (0 if s == "L" else 23) + r.uniform(-3, 3), (0.02 * r.uniform(-1, 1), 0.02 * r.uniform(-1, 1)), move=7, lift=0.05, tiptoe=22)
    a.hand("L", a.f0, "pinch", 1)
    a.hand("R", a.f0, "wrap", 1)
    a.look(a.f0, lambda f: top(f, 1) + (0, 0, 0.15), head=0.6)
    a.mood(a.f0, "determined")
    a.face(b - 24, tongue_out=0.7, move=6)
    kid = A(2.12, -75.35, 0)
    a.look(b - 4, lambda f: kid + (0, 0, 0.62), head=0.75)      # hears it at last
    a.mood(b - 3, "startled", 3, amount=0.7)
    a.mood(b + 3, "delighted", 4)
    a.tweak(b - 1, {"torso": (4, -10, -10), "head": (8, -6, -10)}, 5, "pop")
    ban = C.prop("PRP_banner")
    if ban is not None:
        ban.scale = (0.6, 0.6, 0.6)
        C.level(ban, C.first, lambda f: L + (0.35, 0.03, 1.78 + 0.03 * math.sin(2 * math.pi * f / 23.0)), 0, 0, lambda f: 5 * math.sin(f / 19.0))
    k = C.actor("CRD_10", kid, 74, energy=1.35, detail=1)
    k.tweak(k.f0, {"arm.L": (30, 112, 0), "elbow.L": 6, "torso": (-12, 0, -6), "head": (-12, 0, 0), "arm.R": (10, 60, 0)}, 1, "float")
    k.hand("L", k.f0, "wrap", 1)
    k.hand("R", k.f0, "splay", 1)
    k.look(k.f0, lambda f: A(3.0, -75.5, 1.0), head=0.8)
    f, i = 205.0, 0
    while f < b - 24:                                          # hops in little series, then waits, shifts the stick
        n = (3, 2, 4, 3)[i % 4]
        k.hops(f, n, every=10.5, height=0.13)
        f += n * 10.5 + (14, 20, 11, 17)[i % 4]
        i += 1
    k.turn(b, 0, 9)                                            # forgets the grown-up: look what I have got
    for i, f in enumerate((b - 6, b - 2, b + 2)):
        k.step("RLR"[i], f, (0.02, 0), move=4, lift=0.04)
    k.look(b - 7, C.lens, head=0.8)
    k.mood(k.f0, "worried")
    k.mood(b - 4, "awe", 3)
    k.mood(b + 1, "delighted", 4)
    k.tweak(b, {"arm.L": (52, 96, 0), "elbow.L": 16, "arm.R": (6, -20, 0), "torso": (-8, 0, 6), "head": (-4, 0, 9)}, 6, "pop")
    k.hand("R", b, "rest", 5)
    lo = C.prop("PRP_lollipop")
    if lo is not None:
        C.held(lo, k, "L", rot=(0, 90, 0))
    leave(C, "CRD_06", "CRD_10", after=gone + 8)


def old_couple(C):
    """They walk to the tree, arm in arm. They stop, she straightens his scarf, temple to temple; then both turn to us, a hand's breadth apart, two faces that can be read before they leave the picture (00, 22 Dec)."""
    y = -69.4
    p, gone = told(C, y), C.passes(y)
    b = p - AHEAD - 8
    stop = b - 26
    x1, x2 = -2.20, -2.74
    cat = C.actor("CRD_01", (x1 + 0.14, y - 3.4), 180, energy=0.75, detail=1)
    rab = C.actor("CRD_08", (x2 + 0.14, y - 3.4), 180, energy=0.75, detail=1)
    for a, x, cyc, yw in ((cat, x1, 30, -14), (rab, x2, 33, 42)):      # half turned to each other, half to the street
        way = walkway([(stop - 130, x + 0.14, y - 3.4), (stop - 60, x + 0.14, y - 1.75), (stop, x, y)])
        en.go(a, stop - 130, stop, way, gait="walk", cycle=cyc, phase=0.0 if a is cat else 0.23, end="stand", start="stand", arms={"L": 0.7 if a is rab else 0.1, "R": 0.7 if a is cat else 0.1}, lean=6)
        a.pivot(stop + (13 if a is cat else 16), yw, move=11, first="L" if a is cat else "R")
        a.mood(a.f0, "content")
    cat.look(cat.f0, mo.Track(0, np.array([(-2.4, -40, 6.0)])), head=0.4)
    eye = lambda q, z: (lambda f: q.base[q.i(f)] + (0, 0, z))
    rab.look(rab.f0, eye(cat, 0.8), head=0.45)
    cat.look(stop + 6, A(x1 - 0.5, y - 1.0, 0.75), head=0.5)
    rab.look(stop + 8, A(x1 - 0.1, y - 0.1, 0.62), head=0.5)
    # she (the rabbit) takes both ends of the scarf
    for s in "LR":
        k = en.SIDE[s]
        rab.paw(s, b - 5, at=lambda f, k=k: A(x1 - 0.13 + 0.03 * k, y - 0.13 + 0.03 * k, 0.62 + 0.03 * math.sin(f / 2.6 + k)), space="world", move=7, style="soft")
    rab.hand("LR", b - 6, "pinch", 5)
    cat.paw("R", b - 1, at=A(x2 + 0.16, y - 0.10, 0.60), space="world", move=8, style="soft")      # his paw on her arm
    cat.hand("R", b, "hold", 6)
    rab.tweak(b - 4, {"torso": (8, 0, 3), "head": (6, 0, 6)}, 8, "soft")
    cat.tweak(b - 2, {"torso": (7, 0, -3), "head": (8, 0, -8), "arm.L": (6, -22, 0)}, 9, "soft")
    cat.mood(b - 8, dict(blink=1.0, smile=1.0, brow_up=0.5), 5)      # it tickles, and it is lovely
    rab.mood(b - 6, dict(smile=0.7, brow_up=0.45, wide=0.1))
    rab.mood(b - 1, dict(blink=1.0, smile=1.0, brow_up=0.6), 4)      # there: head to head, eyes quite shut
    rab.tweak(b + 4, {"head": (2, 0, 13), "torso": (3, 0, 7)}, 6, "soft")
    cat.look(b + 1, C.lens, head=0.6)
    cat.mood(b + 4, dict(smile=1.0, brow_up=0.8, wide=0.15, pupil_big=0.7), 4)
    rab.look(b + 4, C.lens, head=0.85, move=5)
    rab.mood(b + 4, dict(smile=0.9, wide=0.5, brow_up=0.9, mouth_open=0.4, pupil_big=0.6), 3)      # and wide open before the best frame (b + 8): f309 fell into the opening (00)
    rab.eyes_open(b + 6, gone + 6)
    rab.tweak(b + 11, {"torso": (0, 0, -9), "head": (-3, 0, -9)}, 6, "soft")
    cat.mood(b + 9, dict(smile=0.9, wide=0.5, brow_up=0.9, mouth_open=0.45, pupil_big=0.7), 4)
    cat.tweak(b + 11, {"torso": (0, 0, 9), "head": (-3, 0, 9)}, 6, "soft")
    C.steps(cat, first=240, last=p)
    leave(C, "CRD_01", "CRD_08", after=gone + 8)


def with_book(C, a, src, size=1.0, high=-0.42, far=0.60):
    """Both hands round an open book of carols: the fingers outside on the cover, the thumbs inside."""
    sh, arm = float(a.B["upper_arm.L"]["rest"][0, 3]), a.arm_len
    for s in "LR":
        a.paw(s, a.f0, at=((0.140 * size - sh) / arm, far, high), space="chest", move=1, swivel=14)
        a.palm(s, a.f0, a.f1, face=(0, -1, 0.15), fingers=(-0.62, 0.1, 0.75), blend=1)
    a.hand("LR", a.f0, "hold", 1)
    if src is not None:
        src.scale = (size,) * 3
        C.between(src, a, lift=-0.055 * size, fwd=-0.045 * size, pitch=-24)


def singers(C):
    """Cat low, fox high with closed eyes, the mouse one bar ahead and very sure of it. Close together, all three turned to us and in the picture as a whole until the lens is past (f319)."""
    y = -63.1
    p, gone = told(C, y), C.passes(y)
    b = p - AHEAD
    who = (("CRD_15", 2.12, y, -16), ("CRD_18", 2.74, y + 0.12, -27), ("CRD_22", 1.72, y - 0.62, -10))
    src = C.prop("PRP_songbook")
    for i, (k, x, yy, yaw) in enumerate(who):
        a = C.actor(k, (x, yy), yaw, energy=(0.8, 1.2, 1.4)[i], detail=1)
        a.pose(a.f0, {"torso": ((2, 0, 0), (-8, 0, 0), (-10, 0, 0))[i], "head": ((0, 0, -3), (-10, 0, 5), (-8, 0, 0))[i]})
        bk = src if i == 0 or src is None else C.copy_prop("PRP_songbook", k)
        with_book(C, a, bk, size=(1.0, 1.0, 0.66)[i], high=(-0.50, -0.55, -0.42)[i], far=(0.62, 0.60, 0.66)[i])
        en.sway(a, None, None, every=(96, 92, 48)[i], size=(1.0, 1.3, 0.9)[i], phase=(0, 0.17, 0.4)[i])
        a.mood(a.f0, (dict(brow_up=0.45, smile=0.75, pupil_big=0.3), dict(blink=0.95, brow_up=0.9, smile=0.7), dict(brow_up=0.7, smile=0.8, wide=0.2))[i])
        en.singing(a, 190, int(gone) + 8, amount=(0.85, 1.0, 1.25)[i])
        if i == 0:                                             # from the book to the mouse, then to us
            a.look(a.f0, lambda f: A(2.0, y - 0.42, 0.72), head=0.35)
            a.look(b - 24, lambda f: A(1.72, y - 0.62, 0.40), head=0.6)
            a.face(b - 22, {"brow_up.L": 1.0, "smile": 0.9})
            a.look(b - 8, C.lens, head=0.8)
            a.face(b - 6, {"brow_up": 0.9, "smile": 1.0, "wide": 0.2})
        if i == 1:                                             # opens the eyes at the end of the long note
            a.look(a.f0, lambda f: A(1.6, y - 6.0, 2.6), head=0.5)
            a.look(b + 1, C.lens, head=0.6)
            a.face(b + 3, {"blink": 0.0, "wide": 0.2, "smile": 1.0}, move=4)
        if i == 2:                                             # the high note: on the toes, one paw off the book
            a.look(a.f0, C.lens, head=0.5)
            a.tweak(b, {"body": (0, 0.01, 0.02), "torso": (-16, 0, 0), "head": (-14, 0, 0)}, 5, "pop")
            for s in "LR":
                a.step(s, b, (0, 0), move=5, lift=0.02, tiptoe=24)
            a.face(b - 3, mouth_open=1.0, mouth_o=0.4, move=4)
            a.face(b - 3, blink=1.0, move=3)
    for i, f in enumerate((214, 262, 296, int(b))):
        C.cue(f, "carol_voice", (2.3, y, 0.9), 0.35 + 0.08 * i)
    leave(C, "CRD_15", "CRD_18", "CRD_22", after=gone + 6)


def sleeper(C):
    """Asleep on the bench. Our wind wakes one eye, not two."""
    y = -59.0
    p, gone = told(C, y), C.passes(y)
    a = C.actor("CRD_20", (-4.20, y, 0.45), 74, energy=0.8, detail=1)
    en.sit(a)
    a.pose(a.f0, {"body": (0, 0, -(a.hip_z / a.h - 0.075)), "legs": (80, 6, 0), "knees": 66, "torso": (16, 0, 10), "head": (24, 0, 16), "arm.L": (26, -34, 0), "elbow.L": 96, "arm.R": (22, -36, 0), "elbow.R": 90})
    a.breathe([(a.f0, 11, 2.6)])
    a.alive(shift=0, blinks=False, energy=0.3)
    a.face(a.f0, blink=1.0, smile=0.3, mouth_o=0.2)
    t = p - 17
    a.look(t - 3, C.lens, head=0.25)
    a.face(t, {"blink.L": 0.15, "brow_up.L": 1.0, "wide.L": 0.4}, move=4)
    a.tweak(t + 1, {"head": (8, 6, 12), "torso": (10, 0, 7)}, 5, "pop")
    a.wind(p - 12, p + 10, (0, 7, 0.5), gust=0.4, fade=4)
    a.face(p + 3, {"blink.L": 1.0, "brow_up.L": 0.0}, move=6)
    C.cue(int(t) - 30, "snore", (-4.2, y, 1.0), 0.3)
    leave(C, "CRD_20", after=gone + 10)


def snowballs(C):
    """Across the street, right in front of the lens: one hit, one miss."""
    y1, y2 = -55.4, -53.6                                      # fox (east), cub (west)
    p, gone = told(C, -54.5), C.passes(-54.5)
    f2 = p - 27                                                # the second ball leaves the fox
    f1 = f2 - 38                                               # the first one leaves the cub
    F0, B0 = A(2.55, y1, 0), A(-2.55, y2, 0)
    fox, cub = C.actor("CRD_11", F0, -60, energy=1.3), C.actor("CRD_23", B0, 62, energy=1.2)
    f_hand, b_hand = F0 + (-0.35, 0.10, 0.85), B0 + (0.40, -0.05, 0.98)
    f_hit, b_miss = F0 + (-0.12, 0.05, 0.50), A(-4.88, y2 - 0.25, 1.05)
    T1, T2 = 13, 13

    def throw(a, f, arm="R"):
        a.tweak(f - 6, {"torso": (-16, -26, 0), "hips": (-4, -12, 0), f"arm.{arm}": (-20, 86, 0), f"elbow.{arm}": 100, "arm.L": (64, 10, 0), "elbow.L": 12, "body": (0, -0.05, -0.02), "head": (4, 16, 0)}, 7, "pop")
        a.step("L", f - 1, (0.02, (0.13 if a is fox else 0.10) * a.h), move=7, lift=0.10 * a.h)
        a.tweak(f, {"torso": (16, 24, 0), "hips": (8, 14, 0), f"arm.{arm}": (112, 24, 0), f"elbow.{arm}": 14, "arm.L": (-36, 20, 0), "elbow.L": 40, "body": (0, 0.06, -0.03), "head": (-8, -12, 0)}, 4, "snap")
        a.step("L", f + 9, (0.02, 0.01), move=6, lift=0.07 * a.h)     # and back under the body
        a.tweak(f + 14, {"torso": 0, "hips": 0, f"arm.{arm}": (4, -24, 0), f"elbow.{arm}": 30, "arm.L": (4, -24, 0), "elbow.L": 24, "body": (0, 0, -0.015), "head": 0}, 9, "soft")

    def ready(a, f0, f1, every):
        for q, f in enumerate(np.arange(f0, f1, every)):       # dancing from foot to foot
            a.step("LR"[q % 2], f, (0.03 * a.h * (1 + (q % 2)), 0.02), move=6, lift=0.09 * a.h)
    fox.hand("L", fox.f0, "open", 1)
    cub.hand("L", cub.f0, "open", 1)
    for a in (fox, cub):
        a.hand("R", a.f0, "hold", 1)                            # round the ball
    for a, o in ((fox, B0 + (0, 0, 0.75)), (cub, F0 + (0, 0, 0.6))):
        a.look(a.f0, lambda f, o=o: o, head=0.7)
        a.pose(a.f0, "crouch")
        a.tweak(a.f0 + 1, {"arms": (30, 20, 0), "elbows": 70, "torso": (14, 0, 0)}, 1, "float")
        a.mood(a.f0, "grin")
    ready(fox, 190, f1 - 2, 11)
    ready(cub, 196, f1 - 12, 13)
    throw(cub, f1)
    # the fox is hit, shakes himself, takes revenge
    fox.tweak(f1 + T1 + 2, "blown", 3, "snap")
    fox.mood(f1 + T1 + 1, dict(blink=1.0, nose_scrunch=0.8), move=2)
    fox.step("R", f1 + T1 + 5, (0.05, -0.07), move=5, lift=0.06)
    fox.shake_head(f1 + T1 + 7, f1 + T1 + 16, size=22, every=6)
    fox.mood(f2 - 8, "grin")
    fox.pose(f2 - 13, "crouch", 6, "pop")
    throw(fox, f2)
    en.act(cub, "laugh", f1 + T1 + 2, f2 - 2)
    cub.mood(f2 + 3, "startled", move=2)
    cub.tweak(f2 + 7, {"body": (0, -0.02, -0.05), "hips": (30, 0, 0), "torso": (38, 0, 0), "head": (10, 0, 0), "arms": (60, 60, 0), "elbows": 128}, 5, "snap")          # down!
    cub.pose(f2 + 17, "cheer", 5, "pop")                       # up again: missed!
    cub.hand("LR", f2 + 16, "splay", 4, "pop")
    cub.palm("LR", f2 + 14, cub.f1, to=C.lens)
    cub.mood(f2 + 16, "delighted", 4)
    cub.look(f2 + 18, C.lens, head=0.4)
    fox.look(f2 + 4, C.lens, head=0.9)                          # does not even watch it fly: did you see that?
    fox.mood(f2 + 4, dict(smile=0.8, brow_up=0.9, wide=0.7, mouth_open=0.4, pupil_big=0.5), 4)      # wide eyes: with a full smile they are two lines from this distance
    fox.turn(f2 + 9, -34, 8)
    fox.step("R", f2 + 12, (0.0, 0.0), move=5, lift=0.04)
    fox.look(f2 + T2 + 1, lambda f: B0 + (0, 0, 0.85), head=0.7, move=4)
    fox.mood(f2 + T2 + 2, "startled", 3)
    fox.tweak(f2 + T2 + 2, {"arms": (30, 34, 0), "elbows": 80, "torso": (-6, 0, 0), "head": (-4, 0, 0)}, 4, "pop")
    fox.hand("LR", f2 + T2 + 2, "splay", 4, "pop")
    fox.look(f2 + T2 + 9, C.lens, head=0.8, move=4)             # you did not see that
    fox.mood(f2 + T2 + 10, dict(grin=1.0, brow_sad=0.6, brow_up=0.7, wide=0.2), 4)
    ball = C.prop("PRP_snowball")
    t1, t2 = en.toss(b_hand, f1, f_hit, f1 + T1), en.toss(f_hand, f2, b_miss, f2 + T2)
    if ball is not None:

        def go():
            hc, hf = cub.where("grip.R"), fox.where("grip.R")
            F = np.arange(C.first, C.last + 1)
            X = np.array([hc(f) if f < f1 - 1 else t1(f) if f <= f1 + T1 else hf(f) if f < f2 - 1 else t2(f) for f in F])
            C.level(ball, C.first, X, 0, 0, 0)
            en.anim.show(ball, C.first, True)
            en.anim.show(ball, int(f1 + T1) + 1, False)
            en.anim.show(ball, int(f2) - 9, True)
            en.anim.show(ball, int(f2 + T2) + 1, False)
        C.later(go)
    C.cue(int(f1), "snowball_throw", b_hand, 0.4)
    C.cue(int(f1 + T1), "snowball_hit", f_hit, 0.5)
    C.cue(int(f2), "snowball_throw", f_hand, 0.6)
    C.cue(int(f2 + T2), "snowball_hit", b_miss, 0.6)
    leave(C, "CRD_11", "CRD_23", after=gone + 9)


def chestnuts(C):
    """The bear and the pan: a toss every bar, the big one for us."""
    y = -47.7
    p, gone = told(C, y), C.passes(y)
    b = p - AHEAD
    pos, yaw = A(-3.05, y, 0), 28.0
    a = C.actor("CRD_17", pos, yaw, energy=0.8, detail=1)
    tosses = [b - 48 * k for k in range(4, 0, -1)] + [b, b + 30]
    size = {b: 1.6}
    z = lambda f: sum(size.get(t, 0.9) * (0.13 * float(en.bump(f, t, 4, 7)) - 0.05 * float(en.bump(f, t - 6, 5, 4))) for t in tosses)
    tip = lambda f: sum(size.get(t, 0.9) * (9 * float(en.bump(f, t, 3, 8)) - 6 * float(en.bump(f, t - 6, 5, 4))) for t in tosses)
    grip = lambda f: pos + en.turned(yaw, 0.60, -0.22, 0.98 + z(f)) + en.turned(yaw, 0.025 * math.cos(f / 7.0), 0.03 * math.sin(f / 7.0))
    a.paw("R", a.f0, at=grip, space="world", move=1)
    a.pose(a.f0, {"hips": (0, 0, 4), "torso": (6, -4, -5), "head": (6, 0, 3), "arm.L": (-24, 10, 20), "elbow.L": 98})
    a.hand("R", a.f0, "wrap", 1)
    a.hand("L", a.f0, "fist", 1)
    a.add("torso", lambda f: (-40 * z(f), 0, 0))
    a.add("body", lambda f: (0, 0, 0.10 * z(f)))
    a.look(a.f0, lambda f: grip(f) + en.turned(yaw, 0.42, 0, 0.05 + 2.2 * max(0, z(f - 4))), head=0.2)
    a.mood(a.f0, dict(smile=0.8, brow_up=0.8, brow_sad=0.25, wide=0.35, pupil_big=0.4))
    a.mood(b - 5, dict(smile=0.4, brow_up=1.0, wide=0.6, mouth_o=0.5), 4)      # now the big one ...
    a.look(b + 6, C.lens, head=0.6)
    a.mood(b + 3, "delighted", 4)
    a.face(b + 4, mouth_open=0.75, wide=0.35)
    pan = C.prop("PRP_pan")
    if pan is not None:
        nuts = [C.part("PRP_pan", f"nut_{i}") for i in range(1, 8)]

        def go():
            g = a.where("grip.R")
            F = np.arange(C.first, C.last + 1)
            C.level(pan, C.first, np.array([g(f) for f in F]), yaw, np.array([tip(f) for f in F]))
            for i, n in enumerate(nuts):
                if n is None:
                    continue
                home, r = np.array(n.location), en.random.Random(i * 7 + 3)
                hop = np.zeros((len(F), 3))
                for t in tosses:
                    s, T = size.get(t, 0.9), r.uniform(12, 17)
                    q = np.clip((F - t - 1 - r.uniform(0, 2)) / T, 0, 1)
                    hop[:, 2] += s * r.uniform(0.24, 0.42) * 4 * q * (1 - q)
                    hop[:, 0] += s * r.uniform(-0.05, 0.05) * np.sin(np.pi * q)
                C.level(n, C.first, home + hop, 40 * i + 200 * hop[:, 2], 300 * hop[:, 2], 0)
        C.later(go)
    for t in tosses:
        C.cue(int(t), "chestnut_pan", grip(t), 0.35 if t != b else 0.55)
    leave(C, "CRD_17", after=gone + 9)


def gingerbread(C):
    """Hazel runs towards us with her tray and throws a star of gingerbread. It turns its iced face to us, hangs in the air above her and slips past the lens at the upper right (00, 22 Dec: before, a brown blur in the middle)."""
    near = A(0.40 + 0.92, -44.6, 1.92)                         # where the lens passes it: to the right and above
    tf = float(C.passes(near[1]))                              # f371 with 08's glide of 19:56
    go_ = int(round(tf)) - 13                                  # leaves her paw
    end = A(2.05, -42.4, 0)
    a = C.actor("CHR_hazel", (2.35, -34.8), 0, energy=1.2, detail=1)
    f0, f1 = go_ - 44, go_ - 11
    way = walkway([(f0, 2.35, -34.8), (f0 + 12, 2.4, -36.3), (f1 - 8, 2.15, -41.2), (f1, *end[:2])])
    a.pose(a.f0, "relaxed")
    a.look(a.f0, (0, 0, 14), head=0.5)
    a.turn(f0, 0, 8)
    a.walk(f0, f1, way, gait="run", cycle=15, start="stand", end="stand", arms={"L": 0, "R": 0.8}, lean=10)
    en.brace(a, f0, f1, way)
    a.paw("L", a.f0, at=(0.48, 0.70, -0.20), space="chest", move=1)               # the tray in front of the shoulder, level: the palm carries it
    a.palm("L", a.f0, a.f1, face=(0, 0, 1), fingers=(0.35, 1.0, 0), blend=1)
    a.hand("L", a.f0, "open", 1)
    a.mood(a.f0, "content")
    a.mood(f0 + 6, "delighted")
    a.look(f0 + 2, C.lens, head=0.6)
    a.tweak(go_ - 5, {"torso": (-10, -26, 0), "hips": (0, -10, 0), "arm.R": (-10, 70, 0), "elbow.R": 96, "head": (0, 18, 0)}, 7, "pop")
    a.tweak(go_, {"torso": (12, 18, 0), "hips": (4, 8, 0), "arm.R": (104, 20, 0), "elbow.R": 10, "head": (-4, -10, 0)}, 4, "snap")
    a.tweak(go_ + 12, {"torso": (-4, 0, 4), "hips": 0, "head": 0}, 8, "soft")
    a.hand("R", go_ - 6, "pinch", 5)
    a.hand("R", go_ + 1, "splay", 3, "snap")
    a.wave("R", go_ + 5, int(C.passes(end[1])) + 10, every=9, height=1.2, to=C.lens)
    a.mood(go_ - 7, "determined", 5, amount=0.35)                # takes aim
    a.face(go_ - 6, smile=0.6)
    a.mood(go_ + 2, "delighted", 4)
    a.blink(go_ + 10, hold=4, sides="R")                       # a wink
    en.equip(C, "PRP_tray", "CHR_hazel", C.first)
    star = C.prop("PRP_gingerstar")
    if star is not None:
        def go():
            g = a.where("grip.R")
            F = np.arange(C.first, C.last + 1)
            u = np.clip((F - go_) / (tf - go_), 0, 1.4)
            p0 = g(go_)
            q = np.minimum(u, 1.0)
            q = np.stack([1 - (1 - q) ** 1.5, q, q], 1)                                  # first aside, so that it is never in front of her face
            X = np.where((F <= go_)[:, None], np.array([g(f) for f in F]), p0 + (near - p0) * q)
            X[:, 2] += 0.60 * np.where(u < 1, 4 * u * (1 - u), 0)                          # a lob, 0.6 m above the straight line
            to = np.array([C.lens(f) for f in F]) - X
            z = np.maximum(np.abs(to[:, 1]), 0.6)
            t = en.smooth((F - go_) / 6.0)                                               # 6 frames from its edge to its face, then it only sways a little
            yaw = (1 - t) * 105 + t * (0.7 * np.degrees(np.arctan2(to[:, 0], z)) + 14 * np.sin((F - go_) / 3.4))
            pitch = t * 0.7 * np.degrees(np.arctan2(to[:, 2], z))
            C.level(star, C.first, X, yaw, pitch, np.where(F > go_, 2.6 * (F - go_), 0), unwrap=False)
            size = 1 + 0.3 * en.smooth((F - go_ + 3) / 4.0) + 1.5 * en.smooth((F - go_) / 9.0)      # 0.12 m would be a crumb at 8 m
            for i in range(3):
                anim.bake(star, "scale", i, C.first, size * star.scale[i])
            C.show(star, None, int(math.ceil(tf)) + 1)
        C.later(go)
    C.steps(a, first=f0, last=f1 + 6)
    C.cue(go_, "throw_light", end + (0, 0, 1), 0.3)
    C.cue(int(round(tf)) - 1, "cookie_whoosh", C.lens(tf), 0.6)
    leave(C, "CHR_hazel", after=C.passes(end[1]) + 9)


def child(C):
    """The rabbit lifts the mouse to see the lights and turns once with it."""
    pos = A(-2.35, -37.4, 0)
    p, gone = told(C, pos[1]), C.passes(pos[1])
    b = p - AHEAD
    a = C.actor("CRD_19", pos, 176, energy=1.0)
    yaw = en.moves([(0, 176.0), (b - 2, 20.0, 26, "soft")])
    a.yaw[:] = [float(yaw(f)) for f in a.F]
    for i, f in enumerate(np.arange(b - 27, b + 2, 4.5)):
        a.step("RL"[i % 2], f, (0.02, 0), move=4.4, lift=0.05)
    up = en.moves([(0, 0.66), (b - 34, 0.94, 9, "pop"), (b, 1.02, 8, "pop")])
    ahead = en.moves([(0, 0.27), (b - 34, 0.25, 9), (b, 0.22, 8)])
    beside = en.moves([(0, 0.0), (b - 14, -0.27, 14)])           # over the right shoulder, so that both faces are seen
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(pos + en.turned(float(yaw(f)), float(ahead(f)), float(beside(f)), float(up(f)) + 0.012 * math.sin(f / 5.0)), en.rad(float(yaw(f))), 0.12, 0.10 * math.sin(f / 9.0)))
    m = C.rider("CRD_03", P, seat=(0, 0, -0.17), yaw=0, energy=1.4)
    m.air("LR", m.f0, m.f1)
    kick = np.sin(2 * math.pi * m.F / 13)
    m.pose(m.f0, {"legs": (22, 8, 0), "knees": 40, "arm.L": (20, 60, 0), "arm.R": (30, 44, 0), "elbows": 20, "torso": (-4, 0, 0)})
    m.add("leg.L", np.stack([18 * kick, 0 * kick, 0 * kick], 1))
    m.add("leg.R", np.stack([-18 * kick, 0 * kick, 0 * kick], 1))
    m.tweak(b - 32, {"arm.L": (14, 112, 0), "arm.R": (20, 96, 0), "elbows": 8, "head": (-12, 0, 0)}, 6, "pop")
    m.mood(m.f0, "awe")
    m.look(m.f0, P.local((0, 0, 16)), head=0.5)
    m.look(b - 8, P.local(C.lens), head=0.6)
    for s in "LR":
        a.paw(s, a.f0, at=lambda f, k=en.SIDE[s]: P.at(f)[:3, 3] + en.turned(float(yaw(f)), -0.05, 0.095 * k, -0.02), space="world", move=1, swivel=12)
        a.palm(s, a.f0, a.f1, face=(-1, 0.1, 0.1), fingers=(-0.1, 0.8, 0.6), blend=1)
    a.pose(a.f0, {"torso": (-6, 0, 0), "head": (-10, 0, 0)})
    a.hand("LR", a.f0, "hold", 1)
    a.look(a.f0, lambda f: P.at(f)[:3, 3] + (0, 0, 0.12), head=0.6)
    a.mood(a.f0, "content")
    a.tweak(b - 2, {"torso": (-5, 0, 5), "head": (-2, 0, 10)}, 10, "soft")
    a.look(b + 1, C.lens, head=0.6)
    a.mood(b + 2, "delighted", 5)
    m.hand("LR", m.f0, "splay", 1)
    m.palm("LR", b - 16, m.f1, to=P.local(C.lens))
    m.mood(b + 1, "delighted", 4)
    m.face(b + 2, mouth_open=0.8)
    allow.add("overlap", C.first, C.last, "the rabbit holds the mouse in both paws", who="CRD_03")
    allow.add("foot_float", C.first, C.last, "is held up", who="CRD_03")
    C.cue(int(b) - 6, "giggle", pos + (0, 0, 1.2), 0.45)
    leave(C, "CRD_19", "CRD_03", after=gone + 9)


def presents(C):
    """The bear cannot see over his presents. He looks past them just in time."""
    p, gone = told(C, -32.4), C.passes(-32.4)
    b = p - AHEAD
    way = walkway([(b - 170, 2.75, -23.6), (b - 60, 2.45, -28.6), (b - 6, 2.25, -32.2)])
    a = C.actor("CRD_05", way(b - 170), 0, energy=0.9, detail=1)
    a.walk(b - 170, b - 6, way, gait="trudge", cycle=30, start="stand", end="stand", arms=0, lean=-7)
    en.brace(a, b - 170, b - 6, way)
    for s in "LR":
        a.paw(s, a.f0, at=(-0.30, 0.66, -0.62), space="chest", move=1)
    a.pose(a.f0, {"torso": (-10, 0, 0)})
    a.hand("LR", a.f0, "hold", 1)
    a.mood(a.f0, "worried")
    a.look(a.f0, (2.4, -60, 1.6), head=0.4)
    a.tweak(b - 1, {"torso": (-6, 14, -16), "head": (0, 0, -20), "hips": (0, 0, -5)}, 7, "pop")        # past the tower, on the side of the street
    a.look(b - 4, C.lens, head=0.7)
    a.mood(b + 1, "startled")
    a.mood(b + 7, "delighted")
    ids = [f"PRP_present_{i:02d}" for i in range(1, 5)]
    ids = [i for i in ids if C.prop(i) is not None]
    if ids:
        tower = en.fx_lib.stack(ids, 4) if en.fx_lib else [(k, (0, 0, 0.3 * n), 9 * n) for n, k in enumerate(ids)]

        def go():
            l, r = a.where("grip.L"), a.where("grip.R")
            F = np.arange(C.first, C.last + 1)
            mid = np.array([0.5 * (l(f) + r(f)) for f in F])
            yw = np.array([a.yaw[a.i(f)] for f in F])
            lag = np.array([a.where("chest")(f)[:2] for f in F])
            sw = mo.gauss(np.gradient(np.gradient(mo.gauss(lag, 2.0), axis=0), axis=0), 2.0) * 40 + 0.05 * np.stack([np.sin(F / 8.0), np.cos(F / 11.0)], 1)
            for k, (x, y, z), t in tower:
                c = np.array([en.turned(q, 0.10 - y, x, z + 0.05) for q in yw])
                X = mid + c
                X[:, :2] -= sw * z                              # the higher, the later
                C.level(C.prop(k), C.first, X, yw + t, np.degrees(sw[:, 1]) * 0.8, np.degrees(sw[:, 0]) * -0.8)
        C.later(go)
    C.steps(a, first=280, last=p)
    leave(C, "CRD_05", *ids, after=gone + 9)


# ================================================================== at the tree: small and out of focus; they go on in SH020
def tree_crew(C):
    """Two hang things on the lowest boughs. Copies, because the same people have already flown past in the street."""
    for i, (k, (x, y), yaw) in enumerate(stage.TREE_CREW_010):
        n = C.clone(k, "t")
        a = C.actor(n, (x, y), yaw, energy=0.8)
        r = a.rnd
        f = 150 + r.uniform(0, 40)
        while f < 480:
            if i == 0 and f > 330:                              # from here on fixed times. He stands in profile, turned away from Marmalade, so that the reach is seen; the arm goes up on f428 and stays up until the cut, nothing touches his cheek (09's wish)
                up = dict(mo.mirror(mo.POSES["reach_up.R"]), tail=(-30, 24, -4), tail_tip=(-6, 6))      # the arm on our side; the tail hangs low and towards us, or its tip would run along Marmalade's cheek
                down = {"torso": (22, 10, 0), "hips": (12, 0, 0), "body": (0, 0, -0.03), "arms": (40, -16, 0), "elbows": 60, "head": (8, 0, 0)}
                a.pose(372, up, move=11, style="soft")
                a.pose(402, down, move=10, style="soft")
                a.pose(428, up, move=12, style="soft")
                hook = lambda f, x=x, y=y, yaw=yaw: A(x, y, 0) + en.turned(yaw, 0.42 + 0.012 * math.sin(f / 6.0), 0.10, 1.00 + 0.018 * math.sin(f / 9.0))      # the lowest twig, in front of his nose
                a.paw("L", 429, at=hook, space="world", move=11, style="soft", swivel=15)
                a.hand("L", 429, "hold", 4)
                a.step("R", 431, (0.02, -0.03), move=8, lift=0.03, tiptoe=18)
                for n, t in enumerate(range(446, 486, 13)):
                    a.tweak(t, {"torso": (-5, 0, 4 + 3 * (n % 2)), "head": (-16, 6 * (-1) ** n, 5)}, 9, "soft")
                break
            s = r.choice("LR")
            q = mo.POSES["reach_up.R"] if s == "R" else mo.mirror(mo.POSES["reach_up.R"])
            a.pose(f, q, move=r.uniform(8, 12), style="soft")
            g = f + r.uniform(26, 44)
            a.pose(g, {"torso": (22, 10, 0), "hips": (12, 0, 0), "body": (0, 0, -0.03), "arms": (40, -16, 0), "elbows": 60, "head": (8, 0, 0)}, move=10, style="soft")
            a.step(r.choice("LR"), g + 6, (r.uniform(-0.03, 0.06), r.uniform(-0.05, 0.05)), move=8, lift=0.03)
            f = g + r.uniform(18, 40)
        a.mood(a.f0, "content")


# ================================================================== the street between the scenes (the colour round, 22 Dec: more life). 20 groups, 46 people, all copies in other clothes
def life(C):
    """Small stories on both pavements (lib/stories.py), y from south to north. |x| never under 1.75: 08's corridor stays free. They stand where they do not hide the twelve scenes above
    (checked with build/10/plan010.py). Each turns to us 14 frames before the lens is beside it and is gone 9 frames after."""
    def at(y, early=14):
        return dict(b=told(C, y) - early, first=200, gone=C.passes(y) + 9)
    push, _ = st.snowball(C, "s1", ("CRD_21", "mint"), ("CRD_22", "coral"), -2.75, -82.7, -84.3, **at(-84.0))
    allow.add("foot_slide", 272, 280, "straightens up 16 to 27 m from the lens: the heel turns 1.4 cm, about one pixel", who=push.rigname)
    C.furry = False                                            # close to the walls or beyond the end of the flight: no hairs (memory)
    st.window(C, "s2", (("CRD_24", "raspberry"), ("CRD_03", "blue")), 3.85, -80.2, **at(-80.2))
    C.furry = True
    st.greet(C, "s3", ("CRD_09", "teal"), ("CRD_04", "mustard"), -3.45, -76.3, **at(-76.3))
    st.showoff(C, "s4", ("CRD_19", "plum"), ("CRD_23", "pistachio"), 1.98, -71.6, **at(-71.6))
    C.furry = False
    st.window(C, "s5", (("CRD_10", "coral"), ("CRD_14", "mint")), -3.85, -63.1, **at(-63.1))
    C.furry = True
    st.star(C, "s6", ("CRD_05", "teal"), ("CRD_07", "raspberry"), ("CRD_13", "blue"), -2.95, -56.2, **at(-56.2))
    st.parcels(C, "s7", ("CRD_02", "mint"), ("CRD_16", None), 2.05, -56.6, -59.6, **at(-59.6))
    st.shy(C, "s8", ("CRD_24", "blue"), ("CRD_01", "coral"), 3.62, -50.4, **at(-50.4))
    st.customers(C, "s9", ("CRD_08", "raspberry"), ("CRD_22", "mustard"), (-2.02, -45.7), (-2.62, -45.95), (-3.05, -47.4, 1.0), **at(-45.8))
    C.furry = False
    st.window(C, "s10", (("CRD_10", "blue"), ("CRD_14", "coral"), ("CRD_11", "mint")), -3.95, -42.3, **at(-42.3))
    C.furry = True
    st.twirl(C, "s11", ("CRD_18", "royal"), ("CRD_15", "teal"), 2.55, -47.1, **at(-47.1), start=40, turn=190)
    st.angel(C, "s12", ("CRD_23", "raspberry"), -2.45, -40.3, **at(-40.3))
    C.furry = False
    st.tug(C, "s13", ("CRD_21", "mustard"), ("CRD_12", "teal"), 3.4, -36.9, **at(-36.9))
    C.furry = True
    st.hug(C, "s14", ("CRD_06", "mint"), ("CRD_08", "plum"), -2.9, -29.0, **at(-29.0))
    C.furry = False
    st.star(C, "s15", ("CRD_17", "plum"), ("CRD_03", "coral"), ("CRD_13", "mustard"), -3.7, -24.4, **at(-24.4))
    C.furry = True
    C.furry = False
    st.showoff(C, "s16", ("CRD_22", "teal"), ("CRD_04", "raspberry"), 2.55, -26.4, **at(-26.4), spins=1)
    C.furry = True
    # the middle of the road (proof picture f318). Whoever is taller than half a metre has left |x| < 1.6 at least 9 frames before the lens comes; the mice stay, it flies over them
    st.haul(C, "s17", (("CRD_07", "raspberry"), ("CRD_22", "blue"), ("CRD_14", "mustard"), ("CRD_03", "teal")), 0.05, -60.6, 318, first=200, gone=C.passes(-60.6) + 6)
    st.race(C, "s18", (("CRD_21", "raspberry"), ("CRD_13", "teal"), ("CRD_10", "mustard")), -51.9, 318, 0.95, 2.95, speed=0.115, first=200, gone=C.passes(-51.9) + 9)
    st.race(C, "s19", (("CRD_11", "blue"), ("CRD_14", "rose"), ("CRD_23", "teal")), -43.8, 320, -0.35, -3.15, speed=0.095, first=200, gone=C.passes(-43.8) + 9)
    st.shy(C, "s20", ("CRD_06", "royal"), ("CRD_08", "coral"), -2.52, -63.5, **at(-63.5), glad=True)
    for a in C.actors:                                          # no chance blink while we see the face: we look at each house for a second and a half now
        if re.fullmatch(r"\w+s\d+[a-z0-9]+", a.aid):
            y = float(a.base[a.i(300)][1])
            a.eyes_open(min(told(C, y), C.passes(y)) - 22, C.passes(y) + 2)
    for y, n in ((-50.4, "s8"), (-36.9, "s13"), (-26.4, "s16")):
        C.cue(int(told(C, y)) - 14, "giggle", (3.0, y, 0.8), 0.3)
