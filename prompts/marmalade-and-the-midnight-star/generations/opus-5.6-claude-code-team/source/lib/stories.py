"""10. Small stories for one to three villagers, to fill a street or a square with life (the colour round, 22 Dec). Each is one function: people do something that can be read as an outline from 20 m, and on frame b
(about 14 frames before a passing lens is beside them) the faces turn to us. Everybody is a copy in other clothes (C.clone, dye), so the same villager may be in the picture elsewhere.

    from lib import stories as st
    st.star(C, "s6", ("CRD_05", "teal"), ("CRD_07", "raspberry"), ("CRD_13", "blue"), x=-3.3, y=-57.0, b=315, gone=338)
x, y: where. The side of the street follows from x (west < 0). b: the best frame. gone: last frame on which they are needed. first: they stand still before it.
Without a passing lens (a square, a waltz) leave gone away and give `yaw`, the direction of the lens as they see it in degrees (0 = south)."""
import math

import numpy as np

from core import allow, registry, world as W
from lib import ensemble as en, motion as mo, stage

A = en.A


def someone(C, who, tag, xy, yaw, first=None, gone=None, fur=True, **kw):
    aid, colour = who
    n = C.clone(aid, tag, dye=colour, fur=fur)
    a = C.actor(n, xy, yaw, first=first, last=min(C.last, int(gone)) if gone else None, **kw)
    a.rigname = C.o[n].name
    if gone and gone < C.last:
        C.show(n, None, int(gone))
    return a


def excuse(C, a, why, *what):
    for w in what:
        allow.add(w, C.first, C.last, why, who=a.rigname)


def eyes(a, z=0.78):
    return lambda f: a.base[a.i(f)] + (0, 0, z * a.h)


def side_of(x):
    return 1 if x > 0 else -1


def stamp(a, f0, f1, every=11.0, lift=0.05):
    """Small steps on the spot."""
    s, f = a.v.side, f0 + a.rnd.uniform(0, every)
    while f < f1:
        a.step(s, f, (a.rnd.uniform(0, 0.03) * a.h, a.rnd.uniform(-0.02, 0.03) * a.h), move=5, lift=lift * a.h)
        s, f = ("R" if s == "L" else "L"), f + every * a.rnd.uniform(0.7, 1.4)


def hop(a, f, n, every=11.0, height=0.12):
    """n small jumps for joy."""
    en.bounces(a, f, f + n * every, every=every, height=height * a.h)


# ================================================================== in front of a shop
def window(C, tag, kids, x, y, b, first=None, gone=None):
    """Children at a shop window, paws on the glass, on tiptoe. One of them turns round: come and look!"""
    k = side_of(x)
    out = []
    for i, w in enumerate(kids):
        a = someone(C, w, f"{tag}{i}", (x - 0.10 * k * (i % 2), y + 0.62 * (i - 0.5 * (len(kids) - 1))), 90 * k + (9, -12, 6)[i % 3], first, gone, energy=1.3)
        a.pose(a.f0, {"torso": (12, 0, 0), "head": (-14, 0, (4, -5, 0)[i % 3]), "arms": (98, 14, 0), "elbows": 50, "hips": (6, 0, 0)})
        a.hand("LR", a.f0, "open", 1)
        a.mood(a.f0, "awe")
        a.look(a.f0, (x + 1.6 * k, y, 1.0), head=0.4)
        a.add("body", lambda f, i=i: (0.02 * math.sin(f / (7 + i)), 0, 0))
        a.add("tail", lambda f, i=i: (0, 26 * math.sin(f / (3.4 + 0.5 * i)), 0))
        if i == 0:                                             # the one who shows us
            turn = b - 5
            stamp(a, a.f0 + 4, turn - 14, 13)
            a.pivot(turn, 16 * k, move=11, first="R" if k > 0 else "L")
            a.look(turn - 9, C.lens, head=0.8)
            s = "L" if k > 0 else "R"
            a.tweak(turn - 2, {"torso": (-6, 0, -6 * k), f"arm.{s}": (12, 98, 0), f"elbow.{s}": 6, f"arm.{'R' if s == 'L' else 'L'}": (40, 20, 0), f"elbow.{'R' if s == 'L' else 'L'}": 96, "head": (-4, 0, 6), "hips": 0,
                                 f"index.{s}": 1.0, f"grip.{s}": 1.0}, 6, "pop")
            a.mood(turn - 4, "delighted", 4)
            hop(a, turn + 5, 3, 9, 0.10)
        else:
            f = a.f0 + 10 + 7 * i
            while f < b - 14:
                n = a.rnd.choice((2, 3, 4))
                hop(a, f, n, 10, 0.12)
                f += n * 10 + a.rnd.uniform(9, 20)
            if i == 1:
                a.look(b + 1, C.lens, head=0.85)
                a.mood(b + 2, "grin", 4)
                a.tweak(b + 2, {"torso": (4, -12 * k, 0)}, 7, "pop")
        out.append(a)
    return out


def customers(C, tag, adult, kid, at_adult, at_kid, seller, b, first=None, gone=None):
    """Hungry. The child stretches both arms up and hops, the grown-up holds out a coin. seller: the point they look at."""
    yaw = lambda p: math.degrees(W.yaw_to(p, seller[:2]))
    a = someone(C, adult, f"{tag}a", at_adult, yaw(at_adult), first, gone)
    a.pose(a.f0, {"torso": (8, 0, 4), "head": (2, 0, 6), "arm.R": (62, 6, 0), "elbow.R": 34, "arm.L": (20, -28, 0), "elbow.L": 92, "hips": (0, 0, 4), "body": (0.02, 0, -0.01)})
    a.hand("R", a.f0, "open", 1)
    a.palm("R", a.f0, a.f1, face=(0, 0.2, 1.0), fingers=(0.2, 1.0, 0), blend=1)
    a.mood(a.f0, "content")
    a.look(a.f0, seller, head=0.6)
    k = someone(C, kid, f"{tag}k", at_kid, yaw(at_kid), first, gone, energy=1.4)
    k.pose(k.f0, {"torso": (-10, 0, 0), "head": (-14, 0, 0), "arms": (112, 26, 0), "elbows": 8})
    k.hand("LR", k.f0, "splay", 1)
    k.mood(k.f0, "delighted")
    k.look(k.f0, seller, head=0.6)
    f = k.f0 + 6
    while f < b - 6:
        hop(k, f, 3, 11, 0.12)
        f += 33 + k.rnd.uniform(8, 18)
    a.look(b - 26, eyes(k), head=0.8)
    a.mood(b - 24, dict(smile=0.9, brow_up=0.7))
    a.look(b - 4, C.lens, head=0.7)
    a.mood(b, "delighted", 5)
    k.look(b - 2, C.lens, head=0.8)
    k.tweak(b, {"arms": (30, 104, 0)}, 6, "pop")
    return a, k


# ================================================================== looking at the star
def star(C, tag, big, rider, kid, x, y, b, first=None, gone=None, yaw=None, point=True):
    """A child on the shoulder of somebody large; all of them point at the star in the north and look back at us: do you see it?"""
    k = side_of(x)
    s, o = ("L", "R") if k < 0 else ("R", "L")                  # the arm on the north side
    q = en.SIDE[s]
    face = -58 * k if yaw is None else yaw
    a = someone(C, big, f"{tag}a", (x, y), face, first, gone, detail=1)
    up = {f"arm.{s}": (6, 112, 0), f"elbow.{s}": 5, f"index.{s}": 1.0, f"grip.{s}": 1.0} if point else {f"arm.{s}": (24, -26, 0), f"elbow.{s}": 40}
    ho = {f"arm.{o}": (30, 66, 0), f"elbow.{o}": 112}           # the other one holds the child's foot
    a.pose(a.f0, {"torso": (-9, 0, 5 * q), "head": (-10, 26 * q, 0), "hips": (0, 0, -4 * q), **up, **ho})
    a.hand(o, a.f0, "hold", 1)
    a.look(a.f0, (0, 0, 20), head=0.55)
    a.mood(a.f0, "awe")
    a.add(f"arm.{s}", lambda f: (4 * math.sin(f / 6.0), 5 * math.sin(f / 9.0), 0))
    a.look(b - 9, C.lens, head=0.75)
    a.mood(b - 7, "delighted", 5)
    a.tweak(b - 6, {"torso": (-4, 0, 9 * q)}, 8, "pop")
    en.sway(a, None, None, every=70, size=0.8)
    C.bake(a)
    j = a.B[f"upper_arm.{o}"]["rest"][:3, 3]
    m = C.rider(C.clone(rider[0], f"{tag}m", dye=rider[1]), en.Platform.of_bone(a, "chest"), seat=(float(j[0]) * 0.98, float(j[1]) + 0.01, float(j[2]) + 0.050 * a.h), yaw=6 * q, energy=1.4, detail=1, first=first, last=min(C.last, int(gone)) if gone else None)
    m.rigname = C.o[m.aid].name
    if gone and gone < C.last:
        C.show(m.aid, None, int(gone))
    m.pose(m.f0, {**{kk: v for kk, v in (("torso", (-8, 0, 4 * q)), ("head", (-12, 20 * q, 0)))}, f"arm.{s}": (10, 116, 0), f"elbow.{s}": 4, f"index.{s}": 1.0, f"grip.{s}": 1.0, f"arm.{o}": (20, 70, 0), f"elbow.{o}": 20})
    en.sit(m)
    en.swing_legs(m, every=22)
    m.mood(m.f0, "delighted")
    P = m.on
    m.look(m.f0, P.local((0, 0, 20)), head=0.5)
    m.add(f"arm.{s}", lambda f: (0, 9 * math.sin(f / 3.6), 0))
    m.look(b - 5, P.local(C.lens), head=0.85)
    m.tweak(b - 2, {"arms": (12, 118, 0), "elbows": 8, "torso": (-10, 0, 0)}, 5, "pop")
    m.hand("LR", b - 3, "splay", 4, "pop")
    m.face(b - 2, mouth_open=0.9, move=4)
    excuse(C, m, "sits on a shoulder", "overlap", "foot_float", "foot_slide", "foot_below")
    out = [a, m]
    if kid:
        c = someone(C, kid, f"{tag}k", (x + (-0.92 * k if yaw is None else 0.95), y - 0.42), (-40 * k if yaw is None else yaw - 14), first, gone, energy=1.4)
        c.pose(c.f0, {"torso": (-12, 0, 7 * q), "head": (-14, 24 * q, 0), f"arm.{s}": (14, 118, 0), f"elbow.{s}": 4, f"index.{s}": 1.0, f"grip.{s}": 1.0, f"arm.{o}": (12, -24, 0), f"elbow.{o}": 50})
        c.mood(c.f0, "awe")
        c.look(c.f0, (0, 0, 20), head=0.6)
        f = c.f0 + 12
        while f < b - 10:
            hop(c, f, 2, 11, 0.13)
            f += 22 + c.rnd.uniform(12, 26)
        c.look(b - 7, C.lens, head=0.9)
        c.mood(b - 5, "delighted", 4)
        hop(c, b - 1, 3, 10, 0.12)
        out.append(c)
    return out


# ================================================================== carrying, rolling
def walkway(marks):
    t = stage.Timed(marks)
    return lambda f: tuple(t.at(f)[0])


def box(C, a, name, tag, scale=1.0, high=-0.42, far=0.62, wide=-0.30, lift=None, until=None):
    """A present carried in front with both paws."""
    a.paw("LR", a.f0, at=(wide, far, high), space="chest", move=1)
    a.hand("LR", a.f0, "hold", 1)
    if C.prop(name) is None:
        return None
    p = C.copy_prop(name, tag)
    size = scale * max((o.dimensions.z for o in [p] + list(p.children_recursive) if o.type == "MESH"), default=0.3)
    p.scale = (scale,) * 3
    C.between(p, a, lift=-0.45 * size if lift is None else lift, fwd=0.03)
    if until and until < C.last:
        C.show(p, None, int(until))
    return p


def parcels(C, tag, adult, kid, x, y0, y1, b, first=None, gone=None, names=("PRP_present_03", "PRP_present_02")):
    """Home from the shops: a grown-up with a parcel, a small one behind with one that is as big as itself. They come towards us; at the end the small one peeps past the paper."""
    k = side_of(x)
    f1 = b - 6
    f0 = f1 - abs(y1 - y0) / 0.028
    way = walkway([(f0, x, y0), (f1, x, y1)])
    a = someone(C, adult, f"{tag}a", way(f0), 0, first, gone, detail=1)
    en.go(a, f0, f1, way, gait="walk", cycle=26, start="stand", end="stand", arms=0, lean=-4)
    box(C, a, names[0], tag + "a", 0.85, until=gone)
    a.mood(a.f0, "content")
    a.look(a.f0, (0.3 * x, y1 - 14, 1.0), head=0.4)
    a.look(b - 30, eyes(a, 0.5), head=0.1)
    a.look(b - 12, C.lens, head=0.7)
    a.mood(b - 8, dict(smile=0.9, brow_up=1.0, wide=0.7, mouth_open=0.35, pupil_big=0.6), 5)
    a.tweak(b - 3, {"torso": (-6, 6 * k, 6 * k), "head": (0, 0, 8 * k)}, 7, "pop")
    lag = lambda f: (way(f - 9)[0] - 0.62 * k * -1, way(f - 9)[1] + 0.95)
    c = someone(C, kid, f"{tag}k", lag(f0), 0, first, gone, energy=1.4, detail=1)
    en.go(c, f0 + 9, f1 + 9, lag, gait="walk", cycle=17, start="stand", end="stand", arms=0, lean=-9)
    box(C, c, names[1], tag + "k", 0.72 * c.h / 0.62, high=-0.30, until=gone)
    c.mood(c.f0, "determined")
    c.face(c.f0, tongue_out=0.6)
    c.look(b - 6, C.lens, head=0.8)
    c.tweak(b + 1, {"torso": (0, -16 * k, -18 * k), "head": (0, 0, -16 * k)}, 6, "pop")
    c.mood(b + 1, "delighted", 4)
    return a, c


def snowball(C, tag, pusher, helper, x, y0, y1, b, r=0.30, first=None, gone=None):
    """Rolling the belly of the next snowman. It is heavier than the two of them."""
    f1 = b - 8
    f0 = f1 - abs(y1 - y0) / 0.022
    way = walkway([(f0, x, y0), (f1, x, y1)])
    ob = C.copy_prop("PRP_snowball", tag) if C.prop("PRP_snowball") is not None else None
    if ob is not None:
        d = max((max(o.dimensions) for o in [ob] + list(ob.children_recursive) if o.type == "MESH"), default=0.1)
        ob.scale = (2 * r / d,) * 3
        F = np.arange(C.first, C.last + 1)
        Y = np.array([way(f) for f in F])
        C.level(ob, C.first, np.c_[Y, np.full(len(F), r - 0.02)], 0, np.degrees((Y[:, 1] - y0) / r), 0, unwrap=False)
        C.show(ob, None, int(gone or C.last))
    ball = lambda f: A(*way(f), r)
    a = someone(C, pusher, f"{tag}a", (x + 0.02, y0 + r + 0.24), 0, first, gone, energy=1.2, detail=1)
    go = lambda f: (way(f)[0] + 0.02, way(f)[1] + r + 0.24)
    en.go(a, f0, f1, go, gait="trudge", cycle=22, start="stand", end="stand", arms=0, lean=22)
    a.paw("LR", a.f0, at=lambda f: ball(f) + (0, 0.17, 0.24), space="world", move=1)
    for s in "LR":
        a.paw(s, a.f0 + 1, at=lambda f, q=en.SIDE[s]: ball(f) + (0.12 * q, 0.16, 0.24), space="world", move=1)
    a.hand("LR", a.f0, "open", 1)
    a.mood(a.f0, "straining")
    a.look(a.f0, lambda f: ball(f) + (0, -0.6, 0.0), head=0.4)
    a.look(b - 9, C.lens, head=0.8)
    a.mood(b - 6, "delighted", 4)
    a.paw("R", b - 6, at=(0.30, 0.80, 0.90), space="head", move=6)       # wipes the forehead
    a.step("R", f1 + 13, (0.02, 0.0), move=8, lift=0.05)         # stands up straight: one foot comes along
    a.paw("R", b + 5, space="free", move=6)
    k = side_of(x)
    h = someone(C, helper, f"{tag}h", (x - 0.62 * k, y0 + 0.1), 0, first, gone, energy=1.4)
    en.go(h, f0, f1, lambda f: (way(f)[0] - 0.62 * k, way(f)[1] + 0.10), gait="walk", cycle=15, start="stand", end="stand", arms=0, face=20 * k)
    s = "R" if k > 0 else "L"
    h.paw(s, h.f0, at=lambda f: ball(f) + (-0.24 * k, 0.05, 0.16), space="world", move=1)
    h.mood(h.f0, "determined")
    h.paw(s, b - 7, space="free", move=4)
    h.look(b - 10, C.lens, head=0.8)
    h.mood(b - 6, "delighted", 4)
    en.act(h, "cheer", b - 6, b + 24)
    excuse(C, a, "leans on the snowball", "overlap")
    return a, h


# ================================================================== two people
def greet(C, tag, one, two, x, y, b, gap=0.95, first=None, gone=None, yaw=0.0):
    """Old friends meet: one bows deeply, the other throws up the arms; then paw in paw, and both laugh to us. yaw: the direction of the lens as they see it."""
    ax = en.turned(yaw, 0, 1.0)[:2]                              # they stand side by side for the lens
    out = []
    for i, w in enumerate((one, two)):
        q = 1 - 2 * i                                           # one to the right of the picture's left ...
        near = lambda f, q=q: tuple(A(x, y)[:2] - ax * q * (0.5 * gap + 0.45 * (1 - float(en.smooth((f - (b - 62)) / 30)))))
        a = someone(C, w, f"{tag}{i}", near(C.first), yaw + 78 * q, first, gone, energy=1.0 + 0.2 * i, detail=1)
        en.go(a, b - 62, b - 32, near, gait="walk", cycle=20, start="stand", end="stand", face=yaw + 78 * q, arms=0.8)
        out.append(a)
    a, c = out
    a.mood(a.f0, "awe")
    c.mood(c.f0, "delighted")
    a.look(a.f0, eyes(c), head=0.7)
    c.look(c.f0, eyes(a), head=0.7)
    a.wave("R", b - 60, b - 38, every=9, height=1.2)
    a.tweak(b - 27, "bow", 8, "pop")
    a.tweak(b - 13, {"hips": 0, "torso": (-3, 0, 0), "body": 0, "head": 0, "arms": (10, -20, 0), "elbows": 30}, 8, "pop")
    c.tweak(b - 30, {"arms": (30, 92, 0), "elbows": 24, "torso": (-12, 0, 0), "head": (-8, 0, 0)}, 7, "pop")
    c.hand("LR", b - 31, "splay", 5)
    m = lambda f: 0.5 * (a.base[a.i(f)] + c.base[c.i(f)]) + (0, 0, 0.29 * (a.h + c.h) + 0.03 * math.sin(f / 2.2))
    a.paw("L", b - 9, at=m, space="world", move=7)
    c.paw("R", b - 9, at=m, space="world", move=7)
    for p, q in ((a, 1), (c, -1)):
        p.turn(b - 2, yaw + 44 * q, 9)
        p.step("R" if q > 0 else "L", b - 4, (0.02, 0.04), move=6, lift=0.04)
        p.step("L" if q > 0 else "R", b + 1, (0.02, 0.0), move=6, lift=0.04)
        p.look(b - 3, C.lens, head=0.75)
        p.mood(b - 1, "delighted", 5)
        p.laugh(b, b + 40)
    return a, c


# Second pass (00, 22 Dec 19:56): every face that comes near the lens is happy or full of wonder. What each shape may be while we see the face; the story keeps everything else
BEAM = dict(wide=lambda x: max(x, 0.5), squint=lambda x: min(x, 0.08), brow_up=lambda x: max(x, 0.8), brow_down=lambda x: 0.0, brow_sad=lambda x: min(max(x, 0.28), 0.45), frown=lambda x: 0.0,
            smile=lambda x: min(max(x, 0.7), 0.9), blink=lambda x: x if x >= 0.8 else 0.0)


def beam(C, since=0, near=8.0, ahead=lambda f, p: True, skip=()):
    """Lids up, brows up, a smile, from the frame somebody is nearer than `near` metres until the lens has passed. Eyes that a story closes (a kiss, a song) stay closed, a mouth that says "oh" stays round."""
    for a in C.actors:
        if a.done or a.aid in skip or getattr(a, "on", None) is not None:          # carried ones live in the space of what carries them
            continue
        d = np.array([np.linalg.norm(a.base[a.i(f)] + (0, 0, 0.75 * a.h) - C.lens(f)) for f in range(C.first, C.last + 1)])
        seen = np.where((d < near) & np.array([bool(ahead(f, a.base[a.i(f)])) for f in range(C.first, C.last + 1)]))[0] + C.first
        seen = seen[seen >= since]
        if not len(seen):
            continue
        f0, f1 = float(seen[0]), float(seen[-1]) + 2
        T = {k: sorted(v, key=lambda e: e[0]) for k, v in a.face_tracks.items()}
        at = lambda k, f: ([0.0] + [e[1] for e in T.get(k, []) if e[0] <= f + 0.01])[-1]
        for name, rule in BEAM.items():
            for s in "LR":
                k = f"{name}.{s}"

                def new(x, f, name=name, rule=rule, s=s):
                    if name in ("wide", "squint") and at(f"blink.{s}", f) >= 0.8 or name == "smile" and at("mouth_o", f) >= 0.45:
                        return x
                    return float(rule(x))
                times = sorted({f0} | {e[0] for q in (k, f"blink.{s}", "mouth_o") for e in T.get(q, []) if f0 < e[0] <= f1})      # the rule depends on the lids and on the mouth too
                how = {e[0]: e[2:] for q in ("mouth_o", f"blink.{s}", k) for e in T.get(q, [])}
                a.face_tracks[k] = [e for e in T.get(k, []) if not f0 <= e[0] <= f1] + [(f, new(at(k, f), f), *(how.get(f) or (6.0, "soft"))) for f in times]


def shy(C, tag, one, two, x, y, b, gap=0.60, first=None, gone=None, yaw=0.0, glad=False):
    """Side by side, both look at their feet. Then one of them is brave: a kiss on the cheek. The other one's ears go up. glad: afterwards the kissed one beams at the other with wide open eyes, not at us with narrow ones (from a distance those look smug)."""
    ax = en.turned(yaw, 0, 1.0)[:2]
    a = someone(C, one, f"{tag}a", tuple(A(x, y)[:2] - ax * 0.5 * gap), yaw + 24, first, gone, energy=0.8, detail=1)
    c = someone(C, two, f"{tag}b", tuple(A(x, y)[:2] + ax * 0.5 * gap), yaw - 24, first, gone, energy=0.8, detail=1)
    for p, q in ((a, 1), (c, -1)):
        p.pose(p.f0, "shy" if q > 0 else mo.mirror(mo.POSES["shy"]))
        p.mood(p.f0, dict(smile=0.35, brow_sad=0.35, brow_up=0.5, pupil_big=0.6))
        p.look(p.f0, lambda f, p=p, q=q: p.base[p.i(f)] + en.turned(yaw - 30 * q, 0.7, 0, 0.0), head=0.5)
        p.look(b - 46 - 9 * q, eyes(c if q > 0 else a), head=0.35)               # a quick look at the other, away again
        p.look(b - 30 - 9 * q, lambda f, p=p, q=q: p.base[p.i(f)] + en.turned(yaw - 34 * q, 0.7, 0, 0.0), head=0.5)
    a.look(b - 16, eyes(c), head=0.8)
    a.tweak(b - 10, {"torso": (6, 0, 17), "head": (4, 0, 16), "body": (0.03, 0.02, 0.0), "shoulders": 0, "arm.L": (40, 24, 0), "elbow.L": 60}, 6, "soft")
    a.mood(b - 12, dict(blink=1.0, mouth_o=0.8, brow_up=0.6), 5)
    a.step("L", b - 12, (0.05, 0.02), move=6, lift=0.03, tiptoe=16)
    c.mood(b - 7, "startled", 3)
    c.tweak(b - 6, {"shoulders": (4, 20, 0), "ears": (-12, 20, 0), "arms": (18, 60, 0), "elbows": 40, "torso": (-6, 0, 0), "head": (-6, 0, 0), "body": 0, "hips": 0}, 4, "snap")
    c.hand("LR", b - 7, "splay", 3, "snap")
    if not glad:
        c.look(b - 3, C.lens, head=0.8)
        c.mood(b + 5, dict(smile=1.0, wide=0.3, brow_up=1.0, brow_sad=0.2, cheek_puff=0.3, pupil_big=0.5), 6)
    c.tweak(b + 8, {"arms": (74, -14, 0), "elbows": 118, "shoulders": (4, 12, 0)}, 8, "soft")       # both paws on the cheeks
    if glad:
        c.eyes_open(b - 14, b + 30)
        c.look(b - 13, eyes(a), head=0.0, move=5)               # only the eyes: the face stays open to the lens
        c.tweak(b - 13, {"head": (-2, 16, 4)}, 5, "soft")
        c.mood(b - 13, dict(smile=0.9, wide=0.4, brow_up=0.9, mouth_open=0.25, pupil_big=0.5), 5)
        c.mood(b - 6, dict(wide=0.9, brow_up=1.0, smile=0.8, mouth_open=0.55, pupil_big=0.5), 3)
        c.tweak(b - 5, {"head": (-4, 16, 6)}, 4, "pop")
        c.mood(b + 5, dict(smile=1.0, wide=0.5, brow_up=1.0, mouth_open=0.45, cheek_puff=0.2, pupil_big=0.6), 5)
    if glad:                                                    # the one who kissed beams too: wide eyes, a laugh, the whole face to the other (C1: with "grin" the black cat looked annoyed)
        a.eyes_open(b - 1, b + 30)
        a.look(b + 3, eyes(c), head=0.85, move=5)               # the whole head to the rabbit: with the eyes in their corners the black cat looked cross
        a.mood(b + 2, dict(smile=0.8, wide=1.0, brow_up=1.0, brow_sad=0.45, mouth_open=0.75, pupil_big=0.75), 4)
        a.tweak(b + 4, {"torso": (-8, 0, 5), "head": (-6, 0, 9), "body": 0, "shoulders": (0, 10, 0), "arms": (34, -10, 0), "elbows": 96}, 6, "pop")
    else:
        a.look(b + 4, C.lens, head=0.6)
        a.mood(b + 5, "grin", 5)
        a.tweak(b + 6, {"torso": 0, "head": 0, "body": 0}, 9, "soft")
    excuse(C, a, "a kiss", "overlap")
    excuse(C, c, "a kiss", "overlap")
    return a, c


def showoff(C, tag, spinner, friend, x, y, b, first=None, gone=None, yaw=0.0, spins=2):
    """Look at my new coat! Turns on the spot, arms out, ends towards us; the friend claps."""
    k = side_of(x)
    a = someone(C, spinner, f"{tag}a", (x, y), yaw, first, gone, energy=1.2, detail=1)
    T = 42.0
    yw = en.moves([(0, yaw - 360.0 * spins)] + [(b - 4 - T * (spins - 1 - i), yaw - 360.0 * (spins - 1 - i), T * 0.86, "soft") for i in range(spins)])
    a.yaw[:] = [float(yw(f)) for f in a.F]
    f, s = b - 4 - T * spins + 4, "L"
    while f < b:
        a.step(s, f, (0.02 * a.h, 0), move=4.6, lift=0.05 * a.h)
        s, f = ("R" if s == "L" else "L"), f + 5.0
    a.pose(a.f0, {"torso": (-8, 0, 0), "head": (-6, 0, 6), "arms": (6, 64, 0), "elbows": 14})
    a.hand("LR", a.f0, "open", 1)
    a.mood(a.f0, "delighted")
    a.look(b - 9, C.lens, head=0.8)
    a.tweak(b - 1, {"arms": (12, 88, 0), "elbows": 8, "torso": (-12, 0, 6 * k), "head": (-4, 0, 9 * k), "hips": (0, 0, 5 * k)}, 6, "pop")
    a.hand("LR", b - 2, "splay", 4, "pop")
    c = someone(C, friend, f"{tag}b", (x - 1.02 * k * -1, y + 0.18), yaw - 52 * k, first, gone, detail=1)
    c.look(c.f0, eyes(a), head=0.7)
    c.mood(c.f0, "awe")
    en.act(c, "clap", b - 60, (gone or C.last) + 2)
    c.mood(b - 30, "delighted", 6)
    c.look(b - 2, C.lens, head=0.6)
    return a, c


def tug(C, tag, kid, adult, x, y, b, first=None, gone=None):
    """Come ON! The child hangs on the grown-up's paw with its whole weight, towards the shop."""
    k = side_of(x)
    c = someone(C, kid, f"{tag}k", (x + 0.44 * k, y - 0.05), -78 * k, first, gone, energy=1.4, detail=1)
    a = someone(C, adult, f"{tag}a", (x - 0.44 * k, y), 62 * k, first, gone, detail=1)
    m = lambda f: 0.5 * (c.base[c.i(f)] + a.base[a.i(f)]) + (0, -0.03, 0.62 * c.h + 0.10 + 0.03 * math.sin(f / 4.0))
    for s in "LR":
        c.paw(s, c.f0, at=lambda f, q=en.SIDE[s]: m(f) + (0, 0.05 * q, 0.02), space="world", move=1)
    s = "R" if k > 0 else "L"                                   # the arm on the lens side
    a.paw(s, a.f0, at=m, space="world", move=1)
    c.hand("LR", c.f0, "hold", 1)
    a.hand(s, a.f0, "hold", 1)
    c.lean(c.f0, forward=-17, move=1)
    w = lambda f: math.sin(2 * math.pi * f / 19.0)
    c.add("torso", lambda f: (-6 * max(0, w(f)), 0, 0))
    c.add("body", lambda f: (0, -0.03 * max(0, w(f)), -0.02 * max(0, w(f))))
    c.mood(c.f0, "straining")
    c.look(c.f0, eyes(a), head=0.6)
    stamp(c, c.f0 + 4, b - 6, 9.5, 0.06)
    a.pose(a.f0, {"torso": (12, 0, -6), "head": (6, 0, 0), "hips": (6, 0, 0)})
    a.mood(a.f0, dict(smile=0.7, brow_up=0.6, brow_sad=0.3))
    a.look(a.f0, eyes(c), head=0.7)
    a.add("torso", lambda f: (4 * max(0, w(f - 2)), 0, 0))
    a.laugh(b - 46, b - 8)
    c.look(b - 6, C.lens, head=0.9)
    c.mood(b - 4, "delighted", 4)
    a.look(b - 2, C.lens, head=0.7)
    a.mood(b, "delighted", 5)
    excuse(C, c, "hangs on a paw", "overlap", "foot_slide")
    return c, a


def hug(C, tag, one, two, x, y, b, first=None, gone=None, yaw=0.0, run=0.62):
    """There you are! They run the last steps with open arms and hold each other."""
    ax = en.turned(yaw, 0, 1.0)[:2]
    out = []
    for i, w in enumerate((one, two)):
        q = 1 - 2 * i
        way = lambda f, q=q: tuple(A(x, y)[:2] - ax * q * (0.21 + run * (1 - float(en.smooth((f - (b - 26)) / 16)))))
        a = someone(C, w, f"{tag}{i}", way(C.first), yaw + 86 * q, first, gone, energy=1.3, detail=1)
        stamp(a, a.f0 + 4, b - 31, 10)                          # before the steps below: contacts are kept in the order in which they are given
        a.travel(b - 26, b - 10, way, face=yaw + 86 * q)
        for j, f in enumerate((b - 22, b - 18.5, b - 15, b - 11.5, b - 8)):
            a.step("LR"[(j + i) % 2], f, (0.0, 0.04 * a.h if j < 4 else 0.0), move=5, lift=0.07 * a.h)
        a.pose(a.f0, {"arms": (44, 74, 0), "elbows": 18, "torso": (-6, 0, 0), "head": (-4, 0, 0)})
        a.hand("LR", a.f0, "splay", 1)
        a.mood(a.f0, "delighted")
        excuse(C, a, "they hold each other", "overlap")
        out.append(a)
    a, c = out
    for p, o, q in ((a, c, 1), (c, a, -1)):
        p.look(p.f0, eyes(o), head=0.6)
        for s in "LR":
            p.paw(s, b - 11, at=lambda f, o=o, s=s: o.base[o.i(f)] + en.turned(o.yaw[o.i(f)], -0.55 * o.info["torso_w"], -0.12 * o.h * en.SIDE[s], (0.50 if s == "L" else 0.42) * o.h), space="world", move=6)
        p.tweak(b - 8, {"torso": (8, 0, 9 * q), "head": (4, 0, 15 * q), "elbows": 60}, 6, "pop")
        p.mood(b - 8, dict(blink=1.0, smile=1.0, brow_up=0.7), 5)
        p.add("torso", lambda f, q=q: (0, 0, 5 * q * math.sin((f - b) / 6.0) * float(en.smooth((f - b + 6) / 8))))
    a.mood(b + 4, dict(smile=1.0, brow_up=0.8, wide=0.1), 5)
    a.look(b + 2, C.lens, head=0.5)
    return a, c


def twirl(C, tag, lead, follow, x, y, b, first=None, gone=None, start=0.0, turn=200.0, downbeat=1):
    """A pair dances on the spot, to a tune from a door."""
    who = [C.clone(w[0], f"{tag}{i}", dye=w[1]) for i, w in enumerate((lead, follow))]
    a, c = C.couple(*who, lambda f: (x, y), turn, start, 40 + len(tag) * 7, downbeat, open=38.0)
    for q in (a, c):
        q.rigname = C.o[q.aid].name
        if gone and gone < C.last:
            C.show(q.aid, None, int(gone))
    a.mood(a.f0, "content")
    c.mood(c.f0, "delighted")
    a.look(b - 6, C.lens, head=0.5)
    a.mood(b - 4, "delighted", 5)
    c.laugh(b - 40, b + 20)
    return a, c


# ================================================================== alone
def angel(C, tag, kid, x, y, b, first=None, gone=None, yaw=112.0):
    """On the back in the snow, arms and legs sweep: an angel. Lifts the head when we come."""
    n = C.clone(kid[0], tag, dye=kid[1])
    h = registry.ASSETS[kid[0]].height
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(A(x, y, 0.085 * h), en.rad(yaw), en.rad(86.0), 0.0))
    a = C.rider(n, P, energy=1.2, detail=1, first=first, last=min(C.last, int(gone)) if gone else None)
    a.rigname = C.o[n].name
    if gone and gone < C.last:
        C.show(n, None, int(gone))
    a.air("LR", a.f0, a.f1 + 9)
    a.pose(a.f0, {"arms": (0, 62, 0), "elbows": 4, "legs": (4, 18, 0), "knees": 6, "head": (12, 0, 0)})
    q = np.sin(2 * math.pi * a.F / 26.0)
    a.add("arms", np.stack([0 * q, 44 * q, 0 * q], 1))
    a.add("legs", np.stack([0 * q, 13 * q, 0 * q], 1))
    a.hand("LR", a.f0, "splay", 1)
    a.mood(a.f0, dict(blink=0.9, smile=1.0, mouth_open=0.4, brow_up=0.6))
    a.mood(b - 10, "delighted", 5)
    a.look(b - 12, P.local(C.lens), head=0.7)
    a.tweak(b - 6, {"head": (34, 0, 0), "torso": (10, 0, 0)}, 8, "soft")
    excuse(C, a, "lies in the snow", "foot_float", "foot_slide", "foot_below", "overlap")
    return a


# ================================================================== across the middle of the street
def race(C, tag, runners, y, b, x_at, to, speed=0.10, first=None, gone=None):
    """Children run across the street, one behind the other, laughing back at us. x_at: where the first one is on frame b; to: where he stops (the others 0.55 m apart behind him)."""
    k = 1 if to > x_at else -1
    out = []
    for i, w in enumerate(runners):
        x1, yy = to - 0.62 * k * i, y + (0.0, 0.34, -0.22, 0.2)[i % 4]
        x0 = x_at - 0.72 * k * i
        f1 = b + abs(x1 - x0) / speed
        f0 = max(C.first, b - (x0 * k + 2.6 + 0.62 * i) / speed)  # from the other pavement, one behind the other
        way = walkway([(f0, x0 - k * speed * (b - f0), yy), (f1, x1, yy)])
        a = someone(C, w, f"{tag}{i}", way(f0), 90 * k, first, gone, energy=1.4, detail=1)
        en.go(a, f0, f1, way, gait="run", cycle=(11.5, 10.5, 12, 11)[i % 4] * (a.h / 0.7) ** 0.5, start="stand", end="stand", arms=0.6)
        a.mood(a.f0, "delighted")
        a.look(a.f0, (to + 3 * k, y, 0.7), head=0.4)
        a.look(b - 6 + 3 * i, C.lens, head=0.8)
        if i == 0:                                             # the first one shows the way
            s = "R" if k < 0 else "L"
            a.tweak(b - 8, {f"arm.{s}": (30, 96, 0), f"elbow.{s}": 12}, 6, "pop")
            a.hand(s, b - 9, "splay", 4)
        elif i == len(runners) - 1:                            # the last one: wait for me!
            a.tweak(b - 6, {"arms": (118, 26, 0), "elbows": 14}, 6, "pop")
            a.hand("LR", b - 7, "splay", 4)
        a.turn(f1 + 5, 38 * k, 9)
        a.step("L", f1 + 3, (0.02, 0.02), move=6, lift=0.05)
        a.step("R", f1 + 8, (0.02, 0.0), move=6, lift=0.05)
        out.append(a)
    return out


def haul(C, tag, mice, x, y, b, name="PRP_present_04", scale=1.1, first=None, gone=None, k=1, speed=0.0125):
    """Four mice and a present as big as themselves, in the middle of the street: two push, one pulls, one runs beside it and gives orders. Everything stays under half a metre: the lens flies over them. They look up and duck.
    x: where the present is on frame b."""
    F0 = C.first
    X = lambda f: x + k * speed * (min(max(f, first or F0), b + 6) - b)
    ob = C.copy_prop(name, tag) if C.prop(name) is not None else None
    d = 0.2
    if ob is not None:
        d = 0.5 * scale * max((o.dimensions.x for o in [ob] + list(ob.children_recursive) if o.type == "MESH"), default=0.4)
        ob.scale = (scale,) * 3
        F = np.arange(C.first, C.last + 1)
        C.level(ob, C.first, np.array([(X(f), y, 0.0) for f in F]), 0, 0, 0, unwrap=False)
        C.show(ob, None, int(gone or C.last))
    #      behind / in front, to the side, yaw, lean
    for i, (w, (dx, dy, yaw, lean)) in enumerate(zip(mice, ((-d - 0.21, -0.12, 90, 20), (-d - 0.23, 0.14, 90, 17), (d + 0.24, 0.02, -90, -15), (0.10, -d - 0.32, 74, 0)))):
        way = lambda f, dx=dx, dy=dy: (X(f) + dx * k, y + dy)
        a = someone(C, w, f"{tag}{i}", way(F0), yaw * k, first, gone, energy=1.4, detail=1)
        en.go(a, a.f0, b + 6, way, gait="walk", cycle=13 + i, face=yaw * k, start="stand", end="stand", arms=0 if i < 3 else 0.5)
        a.lean(a.f0, forward=lean, move=1)
        a.mood(a.f0, "straining" if i < 3 else "determined")
        if i < 3:
            q = -1 if i == 2 else 1
            for s in "LR":
                a.paw(s, a.f0, at=lambda f, q=q, dy=dy, s=s: A(X(f) - k * q * (d + 0.01), y + dy + 0.07 * en.SIDE[s] * k * q, 0.24), space="world", move=1)
            a.look(a.f0, lambda f: (X(f), y, 0.3), head=0.3)
        else:
            a.pose(a.f0, {"arm.L" if k > 0 else "arm.R": (100, 30, 0), "elbows": 14, "torso": (-6, 0, 0)})
            a.look(a.f0, lambda f: (X(f) + 3 * k, y, 0.4), head=0.4)
        if first and first > C.first:                           # before that they stand in the middle of a step; the lens is still more than 100 m away
            C.show(a.aid, first, int(gone) if gone else None)
        g = b - 8 + 2.5 * i
        a.look(g, C.lens, head=0.9, move=5)                      # what is THAT?
        a.mood(g + 2, "awe" if i % 2 else "startled", 4)
        t = C.passes(y) - 5 + i                                  # duck!
        a.tweak(t, {"body": (0, 0, -0.055), "torso": (26, 0, 0), "head": (-10, 0, 0), "shoulders": (8, 22, 0), "ears": (-30, 10, 0)}, 4, "snap")
        excuse(C, a, "pushes the present", "overlap")
    return ob


# ================================================================== slips and falls
def rest(a, t0, t1):
    """The feet that stand on t0 stay where they are until t1: for a dancer who stops in the middle of the dance."""
    for s in "LR":
        old = [c for c in a.contacts[s] if c["on"] <= t0]
        new = [c for c in a.contacts[s] if c["on"] >= t1]
        if old and new:
            t = t0 + (1.0 if s == "L" else 4.0)                  # one last small step, so that both feet stand under the body
            old[-1].update(off=min(old[-1]["off"], t - 4))
            old = [c for c in old if c["off"] > c["on"]] or old[:1]
            old.append(dict(on=t, off=max(t + 4, new[0]["on"] - 5), pos=a.spot(s, t + 2), yaw=float(a.yaw[a.i(t + 2)]) + en.SIDE[s] * 8, lift=0.04 * a.h, peel=16, strike=-8, pivot=0.0, tiptoe=0.0))
            a.contacts[s][:] = old + new
    k = np.clip((a.F - t0 + 4) / 6.0, 0, 1) * np.clip((t1 + 2 - a.F) / 6.0, 0, 1)
    a.hop = a.hop * (1 - k)


def stumble(C, a, c, f, up=30):
    """Two who dance. c slips on frame f and lands on the seat, legs in the air; a gets a fright and bends down; both laugh, faces to us; from f + up on a pulls c up again. Give the couple a clock that stands
    still from f - 2 to f + up + 4 (stage.HOLD), or the floor turns under them."""
    rest(a, f - 2, f + up + 6)
    rest(c, f - 2, f + up + 6)
    down = -(c.hip_z / c.h - 0.080)                             # body heights are shares of the height
    c.air("LR", f - 2, f + up + 7, blend=3)
    away = (math.degrees(W.yaw_to(c.base[c.i(f + 14)][:2], C.lens(f + 14)[:2])) - float(c.yaw[c.i(f + 14)]) + 180) % 360 - 180
    c.yaw = c.yaw + 0.85 * away * np.array([float(en.smooth((q - f) / 9.0)) - float(en.smooth((q - f - up) / 9.0)) for q in c.F])      # she spins on her heel and lands with her face to us
    u, v = c.base[c.i(f)][:2] - a.base[a.i(f)][:2], C.lens(f + 14)[:2] - c.base[c.i(f)][:2]
    go = 0.50 * u / np.hypot(*u) + 0.18 * v / np.hypot(*v)        # and slides away from him, or nobody sees that she sits
    c.base[:, :2] += np.array([float(en.smooth((q - f) / 8.0)) - float(en.smooth((q - f - up + 1) / 9.0)) for q in c.F])[:, None] * go
    for p in (a, c):                                            # the paws lose each other, and find each other again when he pulls her up
        for s in "LR":
            pt = p.paws[s][0]["at"] if p.paws.get(s) else None
            if pt is not None:
                p.paw(s, f + 3, space="free", move=3)
                p.paw(s, f + up + 5, at=(lambda q, p=p, pt=pt: pt[p.i(q)]) if not callable(pt) else pt, space="world", move=7)
    c.mood(f - 1, "startled", 2)
    c.tweak(f, {"torso": (-26, 0, 0), "head": (16, 0, 0), "body": (0, -0.10, 0.02), "leg.L": (58, 10, 0), "leg.R": (34, 12, 0), "knees": 6}, 4, "snap")      # both feet fly forward
    c.tweak(f + 6, {"body": (0, -0.04, down), "leg.L": (112, 24, 0), "leg.R": (96, 26, 0), "knees": 8, "torso": (-22, 0, 0), "head": (6, 0, 0), "ears": (30, 10, 0), "arms": (-34, 34, 0), "elbows": 10}, 5, "slam")
    c.tweak(f + 14, {"leg.L": (84, 22, 0), "leg.R": (80, 24, 0), "knees": 14, "torso": (-18, 0, 0), "head": (4, 0, 0), "ears": 0}, 7, "pop")
    c.look(f + 9, C.lens, head=0.9, move=5)
    c.mood(f + 10, "delighted", 5)
    c.laugh(f + 14, f + up + 4)
    q = f + 14
    while q < f + up - 4:                                       # drums with the heels, for joy
        c.tweak(q, {"leg.L": (96, 22, 0), "leg.R": (76, 24, 0)}, 4, "soft")
        c.tweak(q + 4, {"leg.L": (76, 22, 0), "leg.R": (96, 24, 0)}, 4, "soft")
        q += 8
    a.mood(f + 1, "startled", 3)
    a.look(f + 1, eyes(c, 0.5), head=0.9, move=4)
    a.tweak(f + 4, {"torso": (24, 0, 0), "head": (-6, 0, 0), "ears": (-14, 12, 0), "hips": (14, 0, 0), "body": (0, -0.02, -0.035), "arms": (40, 74, 0), "elbows": 40}, 6, "pop")
    a.look(f + 15, C.lens, head=0.8, move=6)
    a.mood(f + 15, "delighted", 5)
    a.laugh(f + 17, f + up)
    a.tweak(f + 17, {"torso": (6, 0, 6), "head": (-10, 0, 8), "arms": (52, -12, 0), "elbows": 92}, 8, "soft")      # holds his belly
    a.look(f + up - 5, eyes(c), head=0.8)
    a.tweak(f + up - 3, {"torso": (22, 0, 0), "head": 0, "arms": (66, 10, 0), "elbows": 14}, 6, "soft")
    a.tweak(f + up + 5, {"torso": (-8, 0, 0), "hips": 0, "ears": 0, "body": 0, "arms": 0, "elbows": 0}, 6, "pop")
    c.tweak(f + up + 1, {"torso": (22, 0, 0), "arms": (80, 10, 0), "legs": (60, 8, 0), "knees": 70, "body": (0, -0.06, 0.6 * down)}, 5, "soft")
    c.tweak(f + up + 8, {"torso": 0, "head": 0, "legs": 0, "knees": 0, "body": 0, "arms": 0, "elbows": 0}, 7, "pop")
    c.look(f + up + 6, eyes(a), head=0.6)
    a.tweak(f + up + 14, {"torso": 0}, 8, "soft")
    for p in (a, c):
        for w in ("foot_float", "foot_slide", "foot_below", "overlap"):
            if p is c or w in ("overlap",):
                allow.add(w, f - 6, f + up + 16, "slips and sits down", who=C.o[p.aid].name)
    return a, c
