"""10. SH100, Ignition (f1825-2016), seen from the star and from far away: gold runs down the tree and over their faces, pushes them back (WAVE.passes, about f1896), and then nobody stands still any more."""
import math

import numpy as np

from core import allow, world as W
from lib import ensemble as en, guests, motion as mo, stage
from lib.fx_front import WAVE

A = en.A
CHASE = ("CRD_07", "CRD_10", "CRD_11", "CRD_13", "CRD_21")     # children who run after the wave
RINGS = (((2.35, -16.9), 1.05, ("CRD_01", "CRD_08", "CRD_19", "CRD_05"), 1), ((-5.9, -13.75), 0.72, ("CRD_14", "CRD_22", "CRD_23", "CRD_16"), -1))      # they join hands: (middle, radius, who, direction)
HUG = 1912


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    who = [k for k in stage.SQUARE_SPOTS if k in C.o]
    ph = en.apart([{k: stage.slide_spot(k) for k in who}])      # the wave takes neighbours together, but nobody recovers in step with a neighbour
    a = {k: everybody(C, k, i, ph[k]) for i, k in enumerate(who)}
    named(C, a)
    chase(C, {k: a[k] for k in CHASE if k in a}, [x.base[0][:2] for k, x in a.items() if k not in CHASE])
    for ring in RINGS:
        circle(C, a, *ring)
    rest = [k for k in who if k.startswith("CRD") and k not in CHASE and k != "CRD_06" and not any(k in r[2] for r in RINGS)]
    for i, k in enumerate(rest):
        party(a[k], i)
    C.cue(1897, "crowd_cheer", (0, -14, 1), 1.0, until=2016)
    C.cue(1910, "laugh_child", (0.6, -14.4, 0.5), 0.6)
    C.cue(1938, "laugh_child", (4, -20, 0.5), 0.5)
    if guests.ready():                                          # the rest of the village (instances)
        guests.come(C)
    C.finish()


def comet(late):
    """What they look at: the comet that winds down, late by a few frames; after that the star."""
    def at(f):
        p = WAVE.head(min(f - late, 1888)) if f - late < 1889 else None
        return tuple(p) if p is not None else tuple(W.STAR)
    return at


def everybody(C, k, i, ph):
    x, y = stage.slide_spot(k)
    a = C.actor(k, (x, y), math.degrees(W.yaw_to((x, y), W.TREE)), energy=1.2)
    v = a.v
    a.yaw[:] += 16 * (v.phase - 0.5)
    if k == "CHR_hoot":
        en.on_crate(C, a)
    a.look(a.f0, comet(2 + 5 * v.phase), head=0.7)
    a.pose(a.f0, ("awe", "clasp", "hands_back", "awe", "relaxed")[(i * 3) % 5])
    a.tweak(a.f0, {"torso": (-12, 0, 0), "neck": (-8, 0, 0)}, 1, "float")
    a.mood(a.f0, "awe")
    f = 1838 + 40 * ph                           # too bright: hands go up, one after the other
    a.pose(f, mo.POSES["shade"] if i % 2 else mo.mirror(mo.POSES["shade"]), 7, "pop")
    a.tweak(f + 1, {"torso": (-10, 0, 6 if i % 2 else -6)}, 7, "soft")
    g = float(WAVE.passes((x, y, 0.6 * a.h)))                   # the front
    a.pose(g + 1, "blown", 2.5, "snap")
    a.mood(g + 1, dict(blink=0.7, grin=0.5, brow_up=0.8, mouth_open=0.4), move=2)
    a.tweak(g + 1, {"ears": (-46, 0, 0), "tail": (-40, 0, 0)}, 3, "snap", overlap=0)
    if sum(a.leg["L"]) > 0.14 and k != "CHR_hoot":              # one foot goes back
        s = v.side
        a.step(s, g + 5, (0.02, -0.20 * a.h), move=5, lift=0.03)
        a.tweak(g + 1, {"body": (0, -0.06, -0.02)}, 4, "pop")
        a.tweak(g + 14, {"body": (0, 0, 0)}, 7, "soft")
        a.step(s, g + 18, (0.02, 0.0), move=6, lift=0.03)
    up = g + (8 + 8 * ph if k.startswith("CRD") else 11)
    a.tweak(up, {"torso": (4, 0, 0), "arms": (20, 20, 0), "elbows": 60, "ears": 0, "tail": (20, 0, 0)}, 6, "soft")
    a.mood(up, ("delighted", "awe", "startled")[i % 3], move=4)
    a.mood(up + 9 + 10 * v.phase, "delighted")
    a.front, a.late = g, ph
    return a


def party(a, i):
    """The rest: cheer, hop, clap, wave, laugh, in another order for each, and never at the same time."""
    f = a.front + 14 + 20 * a.late
    menu = ("cheer", "hops", "clap", "cheer", "wave", "laugh")
    n = i
    while f < a.last:
        d = a.rnd.uniform(38, 66)
        en.act(a, menu[n % len(menu)], f, min(f + d, a.last + 2), **({"height": 0.14} if menu[n % len(menu)] == "hops" else {"hop": 0.12} if menu[n % len(menu)] == "cheer" else {}))
        a.look(f + 4, tuple(W.STAR) if n % 2 else (a.rnd.uniform(-3, 5), -14 - 3 * a.rnd.random(), 0.8), head=0.6)
        f += d + 6
        n += a.rnd.choice((1, 2))


def named(C, a):
    has = lambda *k: all(x in a for x in k)
    if has("CHR_pip"):                                          # eight times, as high as Pip can
        p = a["CHR_pip"]
        en.bounces(p, p.front + 14, p.front + 14 + 8 * 13, every=13, height=0.30)
        p.tweak(p.front + 13, {"arms": (12, 116, 0), "elbows": 10, "torso": (-12, 0, 0)}, 4, "pop")
        en.act(p, "cheer", p.front + 124, p.last + 2, hop=0.2, every=14)
        p.look(p.front + 14, tuple(W.STAR), head=0.7)
    if has("CHR_hazel"):
        h = a["CHR_hazel"]
        en.bounces(h, h.front + 17, h.last + 2, every=15, height=0.16)
        h.tweak(h.front + 17, {"arms": (20, 100, 0), "elbows": 40}, 4, "pop")
        h.pose(1948, "clasp", 7, "pop")
        h.tweak(1980, {"arms": (12, 112, 0), "elbows": 16}, 5, "pop")
    if has("CHR_fergus"):                                       # on his knees, arms wide
        q = a["CHR_fergus"]
        g = q.front + 16
        q.tweak(g, {"body": (0, -0.06, -0.17), "hips": (-6, 0, 0), "torso": (-22, 0, 0), "head": (-14, 0, 0), "arms": (24, 84, 0), "elbows": 14, "grips": 0.0, "tail": (56, 20, 0)}, 6, "slam")
        q.mood(g + 2, dict(blink=1.0, grin=1.0, brow_sad=0.7, brow_up=0.6))
        q.tweak(1950, {"body": (0, 0, 0), "hips": 0, "torso": (-4, 0, 0), "head": 0, "arms": (10, 20, 0), "elbows": 60}, 9, "soft")
        en.act(q, "clap", 1958, 1990)
        en.act(q, "wave", 1994, q.last + 2)
    if has("CHR_hoot"):
        h = a["CHR_hoot"]
        h.tweak(h.front + 15, {"arms": (30, 118, 0), "elbows": 10, "torso": (-16, 0, 0)}, 4, "snap")
        en.act(h, "cheer", h.front + 30, 1960, hop=0.08, every=16)
        en.act(h, "laugh", 1964, h.last + 2)
    if has("CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C"):
        A_, B_, C_ = (a[f"CHR_penguin_{k}"] for k in "ABC")
        A_.paw("R", A_.front + 18, at=(0.55, 0.62, 0.95), space="head", move=5, style="snap")      # salutes, and does not move
        A_.tweak(A_.front + 18, {"torso": (-8, 0, 0), "arm.L": (0, 8, 0), "head": (-4, 0, 0)}, 4, "snap")
        A_.mood(A_.front + 18, "determined")
        A_.paw("R", 1972, space="free", move=6)
        en.act(A_, "hops", 1976, A_.last + 2)
        B_.pose(B_.front + 20, "hands_to_mouth", 7, "soft")       # cries for joy
        B_.mood(B_.front + 20, dict(brow_sad=1.0, blink=0.7, grin=0.7, mouth_open=0.4))
        w = np.sin(2 * math.pi * (B_.F - B_.front) / 6.5)
        B_.add("torso", np.stack([4 * w, 0 * w, 0 * w], 1), B_.front + 22, 1990)
        en.act(B_, "hops", 1992, B_.last + 2)
        m = 0.5 * (A_.base[0] + B_.base[0])[:2] + (0.0, 0.05)     # C runs in circles round the two
        p0 = C_.base[0][:2] - m
        r0, a0 = float(np.linalg.norm(p0)), math.atan2(p0[1], p0[0])
        g = C_.front + 16
        R = 0.92
        way = lambda f: tuple(m + (r0 + (R - r0) * float(mo.smooth((f - g) / 12))) * np.array((math.cos(a0 + 0.085 * max(0, f - g)), math.sin(a0 + 0.085 * max(0, f - g)))))
        en.hop_along(C_, g, C_.last + 1, way, every=7.0, end="moving", height=1.3)
        C_.tweak(g + 2, {"arms": (0, 88, 0), "elbows": 6}, 5, "pop")
    if has("CHR_bramble", "CRD_06"):                            # lifts whoever is nearest off the ground and turns with them
        b, d = a["CHR_bramble"], a["CRD_06"]
        p, q = b.base[0].copy(), d.base[0].copy()
        y0 = math.degrees(W.yaw_to(p, q))
        to = b.yaw[0] + ((y0 - b.yaw[0] + 180) % 360 - 180)
        spin = lambda f: to + 200 * float(mo.smoother((f - HUG - 10) / 62)) + 70 * float(mo.smooth((f - 1990) / 26))
        start = float(b.yaw[0])
        turn = lambda f, s=start: s + (to - s) * float(mo.smooth((f - HUG + 14) / 10)) + spin(f) - to
        b.walk(int(HUG - 14), b.last + 1, lambda f: tuple(p[:2]), gait="walk", cycle=20, face=turn, end="moving", arms=0)
        far = float(np.linalg.norm((q - p)[:2]))
        arm = lambda f: far + (0.62 - far) * float(mo.smooth((f - HUG + 4) / 8))
        up = lambda f: 0.42 * float(mo.smooth((f - HUG) / 9)) * (1 - float(mo.smooth((f - 1984) / 9)))
        i = d.F >= HUG - 4
        for n in np.nonzero(i)[0]:
            f = d.F[n]
            d.base[n] = p + en.turned(turn(f), arm(f), 0.0, up(f))
            d.yaw[n] = turn(f) + 180
        for s, x in (("L", 1), ("R", -1)):
            b.paw(s, HUG - 1, at=lambda f, x=x: p + en.turned(turn(f), max(0.42, arm(f) - 0.10), 0.20 * x, 0.62 + up(f)), space="world", move=8, style="pop")
        b.mood(HUG, dict(blink=1.0, grin=1.0, brow_up=0.6))
        d.mood(HUG, "startled", move=3)
        d.tweak(HUG + 3, {"arms": (20, 90, 0), "elbows": 20, "legs": (20, 12, 0), "knees": 40, "tail": (70, 0, 0)}, 4, "snap")
        d.mood(HUG + 26, "delighted")
        d.tweak(HUG + 28, {"arms": (60, 10, 0), "elbows": 50, "torso": (10, 0, 0)}, 8, "soft")
        d.air("LR", HUG - 3, 1993)
        allow.add("foot_float", HUG - 6, C.last, "is lifted by Bramble", who="CRD_06")
        allow.add("foot_slide", HUG - 6, C.last, "is lifted by Bramble", who="CRD_06")
        allow.add("overlap", HUG - 8, C.last, "a hug", who="CRD_06")


def chase(C, kids, still):
    """Children run after the wave and come back. Each finds the free way: the direction with the most room to everybody who stands and to the paths already taken."""
    still = [np.array(p) for p in still] + [np.array(r[0]) + r[1] * np.array((math.cos(t), math.sin(t))) for r in RINGS for t in np.arange(0, 6.3, 0.6)]
    taken = []
    for n, (k, a) in enumerate(kids.items()):
        p = a.base[0][:2].copy()
        g = a.front + 12 + 4 * n
        out = p / np.linalg.norm(p)
        speed = 0.085 * a.h ** 0.4
        best = None
        for deg in range(-88, 89, 8):
            r = math.radians(deg)
            d = np.array((out[0] * math.cos(r) - out[1] * math.sin(r), out[0] * math.sin(r) + out[1] * math.cos(r)))
            e = np.array((-d[1], d[0]))
            far = 5.0 + 0.8 * n
            t = np.linspace(0, 1, 60)
            loop = p + np.outer(far * np.sin(math.pi * t) ** 0.9, d) + np.outer(0.9 * np.sin(2 * math.pi * t), e)        # out and back in a narrow loop
            room = min(np.min(np.linalg.norm(loop - q, axis=1) + (0.0 if np.linalg.norm(q - p) > 1.0 else 0.4)) for q in still)
            room = min([room] + [np.min(np.linalg.norm(loop[:, None] - q[None], axis=2)) + 0.25 for q in taken])
            score = min(room, 0.9) - 0.0015 * abs(deg)
            if best is None or score > best[0]:
                best = (score, loop)
        loop = best[1]
        taken.append(loop)
        T = stage.Track(loop)
        s1 = T.length
        end = g + s1 / speed

        def dist(f, g=g, end=end, s1=s1):
            t = min(max((f - g) / (end - g), 0.0), 1.0)
            return s1 * (0.06 * float(mo.smooth(t)) + 0.94 * float(np.clip(t * 1.03 - 0.015, 0, 1)))
        way = lambda f, T=T, dist=dist: tuple(T.at(dist(f))[0])
        stop = min(end, a.last + 1)
        en.hop_along(a, g, stop, way, every=6.0 + n % 2, end="moving" if end > a.last else "stand", height=1.6)      # leaps: from 100 m away that reads better than small steps
        a.look(g, lambda f, way=way: (*way(f + 14), 0.8), head=0.5)
        a.tweak(g + 4, {"arms": (10, 92, 0), "elbows": 16}, 5, "pop")
        if end < a.last - 12:
            a.look(end, tuple(W.STAR), head=0.7)
            en.act(a, "cheer", end + 6, a.last + 2, hop=0.2)
    if kids:
        print("   chase:", ", ".join(f"{k}" for k in kids))


def circle(C, a, mid, R, who, sense):
    """They run together, take hands and go round."""
    who = [k for k in who if k in a]
    if len(who) < 3:
        return
    m = np.array(mid)
    ang = {k: math.atan2(a[k].base[0][1] - m[1], a[k].base[0][0] - m[0]) for k in who}
    order = sorted(who, key=lambda k: ang[k])
    n = len(order)
    base = math.atan2(np.mean([math.sin(ang[k] - 2 * math.pi * i / n) for i, k in enumerate(order)]), np.mean([math.cos(ang[k] - 2 * math.pi * i / n) for i, k in enumerate(order)]))
    join = 1950
    w = sense * 0.030 / R
    place = lambda i, f: m + R * np.array((math.cos(base + 2 * math.pi * i / n + w * max(0.0, f - join)), math.sin(base + 2 * math.pi * i / n + w * max(0.0, f - join))))
    low = min(a[k].h for k in order)
    for i, k in enumerate(order):
        q = a[k]
        p = q.base[0][:2].copy()
        en.act(q, ("cheer", "hops", "clap", "laugh")[i % 4], q.front + 16 + 5 * i, 1922 + 3 * i)
        t0 = 1926 + 3 * i
        way = lambda f, p=p, i=i, t0=t0: tuple(p + (place(i, f) - p) * float(mo.smooth((f - t0) / (join - 2 - t0))))
        y0 = float(q.yaw[0])
        inward = lambda f, i=i: math.degrees(W.yaw_to(place(i, f), m))
        y1 = y0 + ((inward(join) - y0 + 180) % 360 - 180)
        face = lambda f, y0=y0, y1=y1, inward=inward, t0=t0: y0 + (y1 - y0) * float(mo.smooth((f - t0 - 6) / 16)) + math.degrees(w) * max(0.0, f - join)
        en.hop_along(q, t0, q.last + 1, way, every=(9.0, 10.0, 9.0, 10.0)[i % 4], face=face, end="moving", height=1.0)
        q.look(join - 6, lambda f, i=i: (*place((i + 1) % n, f), 0.8 * low), head=0.6)
        for s in "LR":                                          # hands: the middle between two neighbours
            j = (i + (1 if (s == "R") else -1)) % n
            q.paw(s, join + 4, at=lambda f, i=i, j=j: np.array((*(0.5 * (place(i, f) + place(j, f)) ), 0.62 * low + 0.06 * math.sin(f / 5.0))), space="world", move=9, style="soft")
        q.tweak(join, {"torso": (-10, 0, 0)}, 8, "soft")
