"""10. SH120, the Great Waltz: 28 couples, the band, Juniper, a crowd that cannot stand still. 48 frames a bar, down on 48 n + 1. Paths: lib/stage.py (COUPLES).
Seven couples dance in the inner lane; the others stand where the lens looks and drift out of its way before it comes (lib/waltz_floor.py, worked out from 08's camera.py on every assembly).

While Marmalade is out of the picture (f2246-2360) the lens glides past three small stories, one after the other: the bear and the mouse on his arm (f2258-2294), penguin B who counts the steps until Hazel
makes him look up (f2292-2328), the old couple, cheek to cheek (f2332-2366). The phases in stage.COUPLES and OPEN turn their faces to the lens on these frames."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import ensemble as en, hero_path as hp, motion as mo, stage, stories as st

A = en.A
DOWN = stage.WALTZ_FIRST                                       # f2209 = bar 47, beat 1


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    couples(C)
    bear_and_mouse(C)
    swing_child(C)
    toss_child(C)
    ring_a_roses(C)
    pip(C)
    bramble(C)
    fergus(C)
    hoot(C)
    juniper(C)
    crowd(C)
    life(C)
    third_ring(C)
    st.beam(C, near=9.0, skip=("CHR_hazel", "CHR_penguin_B", "CRD_01", "CRD_08", "CRD_17", "CRD_03"))      # their own three stories have their own faces
    for b in range(6):
        for k in range(3):
            f = DOWN + 48 * b + 16 * k
            C.cue(f, "dance_steps", (*stage.waltz("cat_rabbit", f).pos[:2], 0), 0.45 if k == 0 else 0.25)
        C.cue(DOWN + 48 * b + 2, "skirt_swish", stage.waltz("foxes", DOWN + 48 * b).pos, 0.25)
    C.finish()


FAR_OFF = {"n13", "n14"}                                       # never nearer than 11 m: no hairs
LIFTS = {"bear_cat": 0, "n02": 1}                     # he lifts her on every second downbeat, beginning with this bar
def to_lens(C, name):
    """Two who turn never show both faces. So everybody on the floor opens a little towards the lens while the joined paws point to it, and closes again."""
    c = stage.COUPLES[name]

    def go(f):
        q = stage.waltz(name, f)
        v = C.lens(f)[:2] - np.asarray(q.pos)[:2]
        y = float(q.yaw)
        k = (math.cos(y) * v[0] + math.sin(y) * v[1]) / max(1e-6, math.hypot(*v))
        return 40.0 * k if k > 0 else 10.0 * k
    return go


OPEN = {"hazel_B": 50.0, "cat_rabbit": 55.0}                   # the two stories in front of the lens: both turned towards it, or one face is always hidden


def eyes_in(C, a, off=(0, 0, 0)):
    return lambda f: a.base[a.i(f)] + (0, 0, 0.72 * a.h) + A(*off)


# ================================================================== the lanes
def couples(C):
    for n, (name, c) in enumerate(stage.COUPLES.items()):
        if name in ("hero", "kids", "bear_mouse", "n09", "n16"):
            continue
        new = name[0] == "n" and name[1:].isdigit()            # one of the fourteen who fill the floor: copies
        who = tuple(C.clone(k, name, dye=d, fur=name not in FAR_OFF) for k, d in zip(c.who, stage.DYES[name])) if new else tuple(c.who)
        if name == "fox_A":
            who = who[::-1]                                    # penguin A leads, although he is half as tall
        a, b = C.couple(*who, lambda f, name=name: stage.waltz(name, f).pos[:2], 360.0 * 48 / c.turn, c.phase, 20 + 2 * n, DOWN + (0 if name in LIFTS else (0, 1, -1, 2, 0, 1, -2)[n % 7]), open=OPEN.get(name) or (to_lens(C, name) if new or name == "fox_A" else 0.0), shift=0.09 if name == "cat_rabbit" else 0.0,
                        **(dict(hold="open") if name in ("n10", "n15") else {}), clock=(lambda f, name=name: float(stage.clock(name, f))) if name in stage.HOLD else None)      # a frame early, a frame late: people, not a machine
        v = mo.crowd(60 + n)
        for q in (a, b):
            q.darts(C.first, C.last, size=2.0, every=23)
        # nobody dances alike: size of the swing, posture, faces, one little event for each couple
        g = (1.15 if new else 0.7) + 0.6 * v.phase             # far away one only sees the swing
        w = 2 * math.pi * (a.F - DOWN) / 96 + v.phase * 0.5
        for q, sg in ((a, 1), (b, -1)):
            q.add("torso", np.stack([0 * w - 3 * v.energy, 0 * w, 6 * g * sg * np.sin(w)], 1))
        if name == "cat_rabbit":                               # the old couple: cheek to cheek
            for q, sg in ((a, 1), (b, -1)):
                q.mood(q.f0, dict(blink=1.0, smile=0.8, brow_up=0.3))
                q.keep_blinks = False
                q.add("head", (2, 0, -15 * sg))                 # opened towards the lens, they lean to each other: temple to temple
                q.add("torso", (1, 0, -9 * sg))
            a.paw("R", a.f0, at=lambda f: b.base[b.i(f)] + en.turned(b.yaw[b.i(f)], -0.62 * b.info["torso_w"], 0.10 * b.h, 0.50 * b.h), space="world", move=1, swivel=20)      # the paw on her back, now that she is turned
            b.add("head", (0, -18, 0))
            a.mood(2338, dict(blink=0.0, smile=0.9, brow_up=0.5, pupil_big=0.6), 9)       # the cat looks at her, as if to make sure, and shuts the eyes again
            a.look(2334, eyes_in(C, b), head=0.15)
            a.mood(2351, dict(blink=1.0, smile=1.0, brow_up=0.5), 8)
            b.mood(2354, dict(blink=1.0, smile=1.0, brow_up=0.75), 9)                     # and she nestles closer
            b.tweak(2358, {"head": (3, 0, 6), "shoulders": (4, 9, 0)}, 12, "soft")
            b.tweak(2376, {"head": 0, "shoulders": 0}, 14, "soft")
        elif name == "hazel_B":
            a.mood(a.f0, "content")
            b.mood(b.f0, "awe")
            b.look(2268, lambda f: b.base[b.i(f)] + en.turned(b.yaw[b.i(f)] - 48, 0.62, 0, 0.0), head=0.45)     # one, two, three: he watches his feet
            b.mood(2270, dict(brow_sad=0.8, brow_up=0.45, wide=0.2))
            b.tweak(2272, {"torso": (10, 0, 0), "shoulders": (4, 10, 0)}, 8, "soft")
            for k in range(8):
                f = DOWN + 16 * (k + 1) + 1
                if 2270 < f < 2308:
                    b.face(f, mouth_open=0.75 if k % 3 == 2 else 0.45, move=3)
                    b.face(f + 7, mouth_open=0.05, move=4)
                    b.nod(f - 3, count=1, size=8, every=9)
            a.look(2290, eyes_in(C, b), head=0.65)
            a.mood(2298, dict(smile=0.9, brow_up=0.8, brow_sad=0.2, pupil_big=0.5, wide=0.35))
            a.tweak(2307, {"torso": (13, 0, -8), "head": (2, 0, -10)}, 9, "soft")                          # she bends down to him: look at me
            a.face(2305, mouth_open=0.4, move=4)
            a.face(2314, mouth_open=0.1, move=5)
            b.look(2309, eyes_in(C, a), head=0.4, move=6)
            b.look(2315, C.lens, head=0.85, move=6)                                                      # look, it goes by itself! To us
            b.tweak(2312, {"torso": (-12, 0, 0), "shoulders": 0, "head": (-8, 0, -8)}, 8, "pop")
            b.mood(2312, "startled", 4, amount=0.5)
            b.mood(2316, "delighted", 5)                                                                 # it goes by itself!
            a.mood(2316, "delighted", 5)
            a.tweak(2328, {"torso": 0, "head": 0}, 12, "soft")
            a.laugh(2322, 2344)
            b.eyes_open(2290, 2330)
            a.eyes_open(2296, 2318)
            a.mood(2321, dict(blink=1.0, smile=1.0, brow_up=0.8, mouth_open=0.5), 5)                       # she laughs with closed eyes
        elif name == "fox_A":
            a.mood(a.f0, dict(smile=0.75, brow_up=0.7, pupil_big=0.3))
            a.add("torso", (-12, 0, 0))
            b.mood(b.f0, "smirk")
            b.add("torso", (12, 0, 0))
        elif name == "rabbit_fox":                             # embarrassed for two bars, then not
            b.mood(b.f0, "worried")
            b.look(b.f0, lambda f: b.base[b.i(f)] + (1.5, 0, 0.1), head=0.6)
            b.look(2309, eyes_in(C, a), head=0.6)
            b.mood(2311, "grin")
        elif name == "bear_owl":                               # grandpa counts aloud
            for k in range(18):
                f = DOWN + 16 * k
                b.face(f, mouth_open=0.7 if k % 3 == 0 else 0.35, move=3)
                b.face(f + 8, mouth_open=0.05, move=4)
        elif name == "small":
            a.mood(a.f0, "grin")
            b.mood(b.f0, "delighted")
            b.add("head", lambda f: (-10 + 8 * math.sin(f / 7.0), 0, 14 * math.sin(f / 5.0)))
        elif name in LIFTS:
            b.mood(b.f0, "delighted")
            for k in range(LIFTS[name], 6, 2):
                lifted(b, DOWN + 48 * k)
                allow.add("foot_float", DOWN + 48 * k + 3, DOWN + 48 * k + 22, "he lifts her", who=C.o[b.aid].name if new else b.aid)
        elif name == "penguins":
            f = 2401                                           # C sits down with a bump and makes a figure out of it
            for q in (b,):
                q.tweak(f, {"torso": (-26, 0, 0), "head": (16, 0, 0), "legs": (60, 14, 0)}, 5, "slam")
                q.tweak(f + 20, {"torso": 0, "head": 0, "legs": 0}, 9, "pop")
                q.hop = q.hop - 0.035 * en.bump(q.F, f + 4, 5, 12)
                q.mood(f, "startled")
                q.mood(f + 16, "grin")
            C.cue(f, "body_flop", stage.waltz(name, f).pos, 0.4)
        elif name == "n07":                                    # they pass 3.5 m from the lens f2386 to 2400: laughing, not dreaming
            for q in (a, b):
                q.mood(q.f0, "content")
                q.mood(2366, "delighted", 6)
                q.look(2380, C.lens, head=0.45, move=7)
                q.eyes_open(2376, 2404)
                q.laugh(2374, 2412)
        elif name == "n10":                                    # these two spin at arm's length, the free arms out
            for q, s, sg in ((a, "R", 1), (b, "L", -1)):
                q.tweak(q.f0, {f"arm.{s}": (6, 98, 0), f"elbow.{s}": 8, "torso": (-14, 0, 6 * sg), "head": (6, 0, 0)}, 1, "float")
                q.hand(s, q.f0, "splay", 1)
                q.mood(q.f0, "delighted")
            a.laugh(2330, 2376)
            b.laugh(2344, 2390)
            b.look(2348, C.lens, head=0.5)
        elif name == "n15":                                    # two children at arm's length, faster than the music
            for q in (a, b):
                q.mood(q.f0, "delighted")
                q.add("torso", (-9, 0, 0))
                q.laugh(2322, 2392)
                scamper(q, *stage.DASH[name][:2])
        elif name in stage.HOLD:                               # she slips; it is the first thing the eye finds on f2346 to 2372
            a.mood(a.f0, HAPPY_BEAR)                             # the first face one looks at (00): lids open, brows up, laughing, from the first frame to the last
            b.mood(b.f0, "delighted")
            f = stage.HOLD[name][0] + 3
            leap(C, a, b, f)
            C.cue(f + 21, "land", (0.0, 0.0, 0.0), 0.3)            # no place: no cloud of snow before her legs and his (proof picture C3); 11 still hears it
            C.cue(stage.HOLD[name][0] + 18, "laugh", stage.waltz(name, stage.HOLD[name][0]).pos, 0.4)
        elif new:                                              # look at each other, one of them laughs, one dances with closed eyes: another order for each
            t = C.first + 24 + 150 * v.phase
            a.mood(a.f0, ("content", "grin", "delighted")[n % 3])
            b.mood(b.f0, ("delighted", "content", "grin")[(n // 2) % 3])
            (a if n % 2 else b).laugh(t, t + 44)
            (b if n % 2 else a).mood(t + 30, dict(blink=1.0, smile=0.9, brow_up=0.5), 8)
            (b if n % 2 else a).mood(t + 96, "delighted", 7)
    C.cue(2310, "laugh", stage.waltz("hazel_B", 2310).pos, 0.4)


def lifted(b, t, up=0.16):
    """Both feet leave the ground with her and come down with her; the steps of the waltz that fall into the lift are left out."""
    b.hop = b.hop + up * en.bump(b.F, t + 12, 7, 7)
    for n, s in enumerate("LR"):
        old = [c for c in b.contacts[s] if c["on"] <= t + 3]
        new = [c for c in b.contacts[s] if c["on"] > t + 23]
        if not old or not new:
            continue
        old[-1].update(off=max(old[-1]["on"] + 1, t + 5 + 0.6 * n), lift=1.05 * up, peel=48)
        t1 = t + 19 + 0.7 * n
        b.contacts[s][:] = old + [dict(on=t1, off=min(t1 + 8, new[0]["on"] - 4), pos=b.spot(s, t1 + 4), yaw=float(b.yaw[b.i(t1 + 4)]) + en.SIDE[s] * 8, lift=0.05 * b.h, peel=22, strike=-20, pivot=0.0, tiptoe=0.0)] + new


def scamper(a, f0, f1):
    """Quick small steps from f0 to f1 instead of the steps of the waltz: for children who run while they turn."""
    f0, f1 = f0 - 4, f1 + 4
    for n, s in enumerate("LR"):
        old = [c for c in a.contacts[s] if c["on"] <= f0 - 2]
        new = [c for c in a.contacts[s] if c["on"] > f1 + 5]
        old[-1]["off"] = min(old[-1]["off"], f0 + 2.0 * n) if old[-1]["on"] < f0 + 2.0 * n - 1 else old[-1]["on"] + 1
        run = [dict(on=t, off=t + 2.2, pos=a.spot(s, t + 1.1), yaw=float(a.yaw[a.i(t + 1.1)]), lift=0.09 * a.h, peel=30, strike=-8, pivot=0.0, tiptoe=0.0) for t in np.arange(f0 + 2.0 * n + 2, f1 + 0.1, 4.0)]
        run[-1]["off"] = max(run[-1]["off"], new[0]["on"] - 5) if new else run[-1]["off"]
        a.contacts[s][:] = old + run + new
    a.hop = a.hop + 0.035 * a.h * np.abs(np.sin(math.pi * (a.F - f0) / 4.0)) * np.clip((a.F - f0) / 4.0, 0, 1) * np.clip((f1 - a.F) / 4.0, 0, 1)


def swing_child(C):
    """n09: a fox swings a child round by both paws, the legs fly out. The third ring of stories in the proof picture f2353 (00: "one lifting a child")."""
    c = stage.COUPLES["n09"]
    big, small = (C.clone(k, "n09", dye=d) for k, d in zip(c.who, stage.DYES["n09"]))
    a, = C.couple(big, None, lambda f: stage.waltz("n09", f).pos[:2], 360.0 * 48 / c.turn, c.phase, 77, DOWN)
    beat = lambda f: math.sin(2 * math.pi * (f - DOWN) / 48.0)
    at = lambda f, out, fwd, up: a.base[a.i(f)] + en.turned(a.yaw[a.i(f)], fwd, out, up + 0.09 * beat(f))
    tilt = -52.0                                               # degrees: the head towards the fox, the feet away from it
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(at(f, 0, 0.90, 0.60), en.rad(a.yaw[a.i(f)] + 180), en.rad(tilt), 0.0))
    m = C.rider(small, P, energy=1.4)
    m.air("LR", m.f0, m.f1 + 9)
    m.pose(m.f0, {"arms": (118, 12, 0), "elbows": 6, "legs": (-22, 12, 0), "knees": 24, "head": (-18, 0, 0), "torso": (-10, 0, 0), "ears": (-30, 14, 0)})
    m.add("legs", lambda f: (9 * math.sin(f / 4.0), 0, 0))
    m.mood(m.f0, "delighted")
    m.face(m.f0, mouth_open=0.9, move=1)
    m.look(2340, P.local(C.lens), head=0.7)
    for s in "LR":
        a.paw(s, a.f0, at=lambda f, q=en.SIDE[s]: at(f, 0.12 * q, 0.52, 0.84), space="world", move=1, swivel=22)
        a.hand(s, a.f0, "hold", 1)
    a.add("torso", lambda f: (-13, 0, 0))
    a.mood(a.f0, "delighted")
    a.look(a.f0, lambda f: at(f, 0, 0.55, 0.95), head=0.6)
    a.laugh(2332, 2384)
    for w in ("foot_float", "overlap", "foot_slide", "foot_below"):
        allow.add(w, C.first, C.last, "flies round the fox", who=C.o[small].name)
    allow.add("overlap", C.first, C.last, "flies round the fox", who=C.o[big].name)
    C.cue(2346, "giggle", stage.waltz("n09", 2346).pos, 0.4)


AIR, TOSS = 8.5, 0.46                                          # frames from the paws to the highest point, metres


def tossed(f):
    """(height above the raised paws, 1 while in the air) of the child on frame f: highest on every downbeat, caught softly, a small dip before the next throw."""
    d = (f - DOWN + 24) % 48 - 24
    if abs(d) <= AIR:
        return TOSS * (1 - (d / AIR) ** 2), 1.0
    v = 2 * TOSS / AIR
    K = ((AIR, 0.0, -v), (AIR + 5, -0.26, 0.0), (24, -0.19, 0.0), (32.5, -0.25, 0.0), (48 - AIR, 0.0, v))
    d %= 48
    for (t0, y0, v0), (t1, y1, v1) in zip(K, K[1:]):
        if d <= t1:
            h = t1 - t0
            u = (d - t0) / h
            return (2 * u ** 3 - 3 * u ** 2 + 1) * y0 + (u ** 3 - 2 * u ** 2 + u) * h * v0 + (3 * u ** 2 - 2 * u ** 3) * y1 + (u ** 3 - u ** 2) * h * v1, 0.0
    return 0.0, 1.0


HAPPY_BEAR = dict(smile=1.0, mouth_open=0.55, brow_up=0.95, wide=0.30, cheek_puff=0.25, pupil_big=0.3)


def leap(C, a, c, f):
    """n08, the middle of C3. The couple stops, he keeps one of her paws, and she leaps beside him for joy, face to us: a small hop aside f to f + 7, the great leap f + 8 to f + 21 (highest at f2353.5, both feet half a metre
    off the ground), a small one back into his arms. Before 21:06 she slipped and sat in the snow: in the still one saw only two violet feet (00)."""
    end = f + 31
    st.rest(a, f - 2, end + 5)
    st.rest(c, f - 2, end + 5)
    m = c.i(f + 14)
    lens = C.lens(f + 14)
    s = np.array([float(en.smooth((q - f) / 7.0)) - float(en.smooth((q - end + 9) / 9.0)) for q in c.F])      # 0, 1 while she is beside him, 0
    away = (math.degrees(W.yaw_to(c.base[m][:2], lens[:2])) - float(c.yaw[m]) + 180) % 360 - 180
    c.yaw = c.yaw + 0.80 * away * s
    u, v = c.base[m][:2] - a.base[a.i(f + 14)][:2], lens[:2] - c.base[m][:2]
    c.base[:, :2] += s[:, None] * (0.46 * u / np.hypot(*u) + 0.16 * v / np.hypot(*v))
    c.air("LR", f - 1, end + 2, blend=3)
    for t0, t1, h in ((f, f + 7, 0.09), (f + 8, f + 21, 0.52), (f + 22, end, 0.15)):
        t = np.clip((c.F - t0) / (t1 - t0), 0, 1)
        c.hop = c.hop + h * 4 * t * (1 - t)
    side = lambda p, q: "L" if np.dot(en.turned(float(p.yaw[p.i(f + 14)]), 0, 1), q.base[q.i(f + 14)] - p.base[p.i(f + 14)]) > 0 else "R"
    his, hers = side(a, c), side(c, a)
    other = {"L": "R", "R": "L"}

    def joined(q):                                              # the two paws: nearer to her, and they go up with her
        w = c.base[c.i(q)] - a.base[a.i(q)]
        return a.base[a.i(q)] + 0.62 * w * (1, 1, 0) + (0, 0, 0.72 + 0.62 * float(c.hop[c.i(q)]))
    for p, keep in ((a, his), (c, hers)):
        for k in "LR":
            pt = p.paws[k][0]["at"] if p.paws.get(k) else None
            if k == keep:
                p.paw(k, f + 4, at=joined, space="world", move=5)
            elif pt is not None:
                p.paw(k, f + 3, space="free", move=4)
            if pt is not None:
                p.paw(k, end + 4, at=(lambda q, p=p, pt=pt: pt[p.i(q)]) if not callable(pt) else pt, space="world", move=7)
    # she
    c.tweak(f + 6, {"legs": (44, 10, 0), "knees": 80, "body": (0, 0, -0.075), "torso": (16, 0, 0), f"arm.{other[hers]}": (-40, 30, 0), f"elbow.{other[hers]}": 20}, 5, "soft")
    c.tweak(f + 11, {"leg.L": (22, 40, 0), "leg.R": (22, 40, 0), "knees": 42, "body": 0, "torso": (-12, 0, 0), "head": (-4, 0, 0), "ears": (24, 14, 0), f"arm.{other[hers]}": (120, 62, 0), f"elbow.{other[hers]}": 8}, 5, "snap")
    c.tweak(f + 21, {"leg.L": (40, 10, 0), "leg.R": (40, 10, 0), "knees": 74, "body": (0, 0, -0.065), "torso": (12, 0, 0), "head": 0, "ears": (-14, 6, 0), f"arm.{other[hers]}": (50, 40, 0), f"elbow.{other[hers]}": 40}, 4, "soft")
    c.tweak(f + 26, {"leg.L": (16, 8, 0), "leg.R": (28, 8, 0), "knees": 34, "body": 0, "torso": 0, "ears": 0}, 4, "soft")
    c.tweak(end + 3, {"legs": 0, "knees": 0, "body": 0, "torso": 0, "head": 0, "arms": 0, "elbows": 0}, 5, "soft")
    c.look(f + 5, C.lens, head=0.85, move=6)
    c.laugh(f + 8, end + 6)
    c.look(end, lambda q: a.base[a.i(q)] + (0, 0, 0.8 * a.h), head=0.6)
    # he: a little on his knees with her crouch, then he lifts her by the paw and laughs up at her
    a.look(f, lambda q: c.base[c.i(q)] + (0, 0, max(1.30, 0.80 * c.h + float(c.hop[c.i(q)]))), head=0.6, move=6)
    a.tweak(f + 7, {"torso": (10, 0, 0), "hips": (6, 0, 0), "body": (0, 0, -0.03)}, 6, "soft")
    a.tweak(f + 12, {"torso": (-9, 0, 0), "hips": 0, "body": 0, "head": (-6, 0, 5 if his == "L" else -5), "shoulders": (0, 8, 0), "ears": (10, 6, 0), f"arm.{other[his]}": (34, 66, 0), f"elbow.{other[his]}": 46}, 5, "pop")
    a.laugh(f + 9, end + 4)
    a.tweak(end + 4, {"torso": 0, "head": 0, "shoulders": 0, "ears": 0, "arms": 0, "elbows": 0}, 8, "soft")
    a.look(end + 6, C.lens, head=0.45, move=9)
    for p in (a, c):
        for w in ("foot_float", "foot_slide", "foot_below", "overlap"):
            if p is c or w == "overlap":
                allow.add(w, f - 6, end + 12, "leaps for joy at his paw", who=C.o[p.aid].name)


def toss_child(C):
    """n16: a cat throws a kitten into the air on every downbeat and catches it (00, 22 Dec: "different heights, a child lifted up"). In C3 (f2353) the kitten is at the highest point."""
    c = stage.COUPLES["n16"]
    big, small = (C.clone(k, "n16", dye=d) for k, d in zip(c.who, stage.DYES["n16"]))
    a, = C.couple(big, None, lambda f: stage.waltz("n16", f).pos[:2], 360.0 * 48 / c.turn, c.phase, 78, DOWN)
    S, L = a.B["upper_arm.L"]["rest"][:3, 3], a.arm_len
    ahead = 0.62 * L - float(S[1])                             # metres in front of the feet, the arms almost straight up
    top = float(S[2]) + L * math.sqrt(max(0.0, 0.95 ** 2 - 0.62 ** 2))
    at = lambda f, out, fwd, up: a.base[a.i(f)] + en.turned(a.yaw[a.i(f)], fwd, out, up)
    far = lambda f: ahead + 0.30 * L * min(1.0, max(0.0, -tossed(f)[0]) / 0.25)      # nearer to the chest is lower and further from the face

    def facing(f):
        """Towards the cat; on the way down after f2353 it turns in the air and lands with its face to us, three quarters, cheek beside the cat's cheek (00, 22 Dec: from behind nobody can read the hood)."""
        y0 = a.yaw[a.i(f)] + 180 - 24
        q = float(en.smooth((f - 2356) / 9.0))
        if q <= 0:
            return y0
        y1 = math.degrees(W.yaw_to(at(f, 0, far(f), 0)[:2], C.lens(f)[:2]))
        back = (y0 - y1 + 180) % 360 - 180                      # how far the cat is from the lens, seen from the kitten
        y1 += max(-26.0, min(26.0, 0.35 * back))
        return y0 + q * ((y1 - y0 + 180) % 360 - 180)
    aside = lambda f: 0.05 * float(en.smooth((f - 2356) / 9.0))    # a little further out, so that two heads fit
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(at(f, 0, far(f) + aside(f), top + tossed(f)[0]), en.rad(facing(f)), en.rad(-10.0 * tossed(f)[1]), 0.0))
    m = C.rider(small, P, seat=(0, 0, -0.30), energy=1.4)
    m.air("LR", m.f0, m.f1 + 9)
    m.pose(m.f0, {"arms": (70, 40, 0), "elbows": 40, "legs": (30, 14, 0), "knees": 40})
    m.mood(m.f0, "delighted")
    m.look(m.f0, P.local(lambda f: at(f, 0, 0, a.h * 0.8)), head=0.5)
    for k in range(-1, 7):
        f = DOWN + 48 * k
        m.tweak(f - 3, {"arms": (30, 112, 0), "elbows": 6, "legs": (-14, 34, 0), "knees": 22, "torso": (-12, 0, 0), "head": (-10, 0, 0)}, 6, "pop")
        m.hand("LR", f - 3, "splay", 4, "pop")
        m.face(f - 2, mouth_open=0.95, move=4)
        shown = 2345 < f < 2360                                 # the one we see from near: arms open for us, mouth open
        m.tweak(f + 12, {"arms": (26, 76, 0) if shown else (70, 40, 0), "elbows": 44 if shown else 40, "legs": (30, 14, 0), "knees": 40, "torso": (4, 0, 0), "head": 0}, 7, "soft")
        m.face(f + 14, mouth_open=0.7 if shown else 0.35, move=6)
    m.look(2345, P.local(C.lens), head=0.7)
    m.look(2358, P.local(C.lens), head=0.85, move=5)
    m.mood(2360, dict(smile=0.9, brow_up=0.9, wide=0.6, mouth_open=0.7, pupil_big=0.4), 5)
    m.eyes_open(2342, 2356).eyes_open(2374, 2410)               # a chance blink stood half shut on f2388, the picture one remembers (still 10ce)
    for s in "LR":
        a.paw(s, a.f0, at=lambda f, q=en.SIDE[s]: at(f, (0.11 + 0.10 * tossed(f)[1]) * q, far(f) - 0.03, top + min(0.0, tossed(f)[0])), space="world", move=1, swivel=16)
        a.hand(s, a.f0, "splay", 1)
    dip = lambda f: max(0.0, -tossed(f)[0]) / 0.26
    a.add("torso", lambda f: (-9 + 9 * dip(f), 0, 0))
    a.hop = a.hop - 0.045 * a.h * np.array([dip(f) for f in a.F])
    a.mood(a.f0, "delighted")
    a.look(a.f0, lambda f: at(f, 0, far(f), top + tossed(f)[0] + 0.15), head=0.6)
    a.laugh(2338, 2390)
    # 08, 23 Dec: caught, the kitten's head is right before the cat's nose, and both eyes crossed on it (29 degrees inwards): near the lens, in profile, only the white was left. While they pass near us the cat looks past the kitten, a third of the way to the lens
    def past(f):
        y0 = a.yaw[a.i(f)]
        off = (math.degrees(W.yaw_to(a.base[a.i(f)][:2], C.lens(f)[:2])) - y0 + 180) % 360 - 180
        return a.base[a.i(f)] + en.turned(y0 + 0.36 * off, 2.5, 0, 0.80 * a.h)
    a.look(2365, past, head=0.0, move=6, blink=False)
    a.look(2391, lambda f: at(f, 0, far(f), top + tossed(f)[0] + 0.15), head=0.6, move=4, lead=0, blink=False)                # up it goes again, and the cat's eyes with it
    for w in ("foot_float", "overlap", "foot_slide", "foot_below"):
        allow.add(w, C.first, C.last, "is thrown into the air and caught", who=C.o[small].name)
    allow.add("overlap", C.first, C.last, "throws and catches a child", who=C.o[big].name)
    C.cue(2349, "giggle", stage.waltz("n16", 2349).pos, 0.5)


def bear_and_mouse(C):
    """She dances on his forearm; he watches his feet."""
    c = stage.COUPLES["bear_mouse"]
    a, = C.couple("CRD_17", None, lambda f: stage.waltz("bear_mouse", f).pos[:2], 360.0 * 48 / c.turn, c.phase, 71, DOWN)
    at = lambda f, out, fwd, up: a.base[a.i(f)] + en.turned(a.yaw[a.i(f)], fwd, out, up + 0.05 * math.sin(2 * math.pi * ((f - DOWN) / 48 - 0.35)))
    a.paw("L", a.f0, at=lambda f: at(f, 0.36, 0.50, 0.98), space="world", move=1, swivel=25)
    a.palm("L", a.f0, a.f1, face=(0, 0, 1), fingers=(0.2, 1.0, 0), blend=1)
    a.hand("L", a.f0, "open", 1)
    a.paw("R", a.f0, at=lambda f: at(f, -0.62, 0.34, 1.16), space="world", move=1, swivel=30)      # the other arm out, as if there were somebody of his size
    a.palm("R", a.f0, a.f1, face=(0.1, 0.6, 0.8), fingers=(1.0, 0.5, 0.1), blend=1)
    a.hand("R", a.f0, "open", 1)
    a.mood(a.f0, "worried")
    a.eyes_open(2250, 2296)
    spin = en.moves([(0, 32), (2287, -40, 11), (2330, 150, 16)])
    P = en.Platform.of_frames(C.first, C.last, lambda f: stage.Frame(at(f, 0.37, 0.58, 1.05), en.rad(a.yaw[a.i(f)] + float(spin(f))), 0, 0))      # on his flat paw, beside his face, not in front of it; both look our way while the lens comes past
    m = C.rider("CRD_03", P, energy=1.4)
    m.eyes_open(2250, 2296)
    eyes = P.local(lambda f: at(f, 0, 0.25, 1.62))
    m.look(m.f0, P.local(lambda f: at(f, 0.6, 3.0, 1.5)), head=0.6)
    m.look(2262, eyes, head=0.45)
    m.mood(m.f0, "delighted")
    m.tweak(m.f0, {"arm.L": (10, 78, 0), "elbow.L": 20, "torso": (-6, 0, 0)}, 1, "float")
    m.hand("L", m.f0, "open", 1)
    m.hand("R", m.f0, "open", 1)                                # a pirouette, lands: ta-daa, to us
    m.tweak(2274, {"arms": (10, 116, 0), "elbows": 30}, 5, "pop")
    m.tweak(2290, {"arms": (8, 84, 0), "elbows": 8, "torso": (-10, 0, 0), "leg.R": 0}, 5, "pop")
    m.hand("LR", 2289, "splay", 4, "pop")
    m.look(2284, P.local(C.lens), head=0.7)
    m.mood(2286, "delighted", 4)
    m.face(2287, mouth_open=0.8)
    m.look(2304, eyes, head=0.7)
    m.hand("L", 2306, "open", 6)
    m.tweak(2308, {"arm.L": (10, 78, 0), "elbow.L": 20, "arm.R": (10, 60, 0), "elbow.R": 20, "torso": (-6, 0, 0)}, 8, "soft")
    m.hand("R", 2306, "open", 6)
    en.triple(m, None, None, down=DOWN, size=1.6)
    for k in range(6):                                         # a pirouette in every second bar, small steps in the others
        f = DOWN + 48 * k
        if k % 2:
            m.jump(f + 18, f + 30, 0.05, turn=360)
        for j, s in enumerate("LRL" if k % 2 == 0 else ""):
            m.step(s, f + 16 * j, (0.01, 0.015), move=6, lift=0.03)
    a.look(a.f0, lambda f: at(f, 0, 0.75, 0.0), head=0.45)       # his big feet
    a.look(2264, lambda f: at(f, 0.35, 0.58, 1.45), head=0.45)  # then only her
    a.mood(2268, dict(smile=0.8, brow_up=0.8, brow_sad=0.35, wide=0.3, pupil_big=0.8), 7)
    a.mood(2284, "delighted", 5)
    a.look(2312, lambda f: at(f, 0, 0.75, 0.0), head=0.45)
    a.mood(2314, "content")
    a.look(2338, lambda f: at(f, 0.35, 0.58, 1.45), head=0.6)
    a.mood(2340, "delighted")
    allow.add("foot_float", C.first, C.last, "dances on his forearm", who="CRD_03")
    allow.add("overlap", C.first, C.last, "dances on his forearm", who="CRD_03")


def ring_a_roses(C):
    """Four children hold hands and run in a circle."""
    c = stage.COUPLES["kids"]
    n = len(c.who)
    pos = lambda i, f: stage.waltz_partner("kids", i, f)
    kids = []
    for i, k in enumerate(c.who):
        a = C.actor(k, pos(i, C.first).pos, 0, energy=1.4)
        way = lambda f, i=i: pos(i, f).pos[:2]
        a.travel(a.f0, a.f1, way, face=lambda f, i=i: math.degrees(pos(i, f).yaw) + 24)
        en.waltz_feet(a, DOWN + 2 * i)
        a.lean(a.f0, forward=-4)
        a.mood(a.f0, ("delighted", "grin", "delighted", "awe")[i])
        kids.append(a)
    for i, a in enumerate(kids):
        o, p = kids[(i + 1) % n], kids[(i - 1) % n]
        lift = lambda f: 0.05 * math.sin(2 * math.pi * f / 24.0)
        mid = lambda f, x, y: 0.5 * (x.base[x.i(f)] + y.base[y.i(f)]) + (0, 0, 0.27 * (x.h + y.h) + lift(f))
        # facing the middle: the next one stands on the right-hand side of the circle
        a.paw("R", a.f0, at=lambda f, x=a, y=o: mid(f, x, y), space="world", move=1)
        a.paw("L", a.f0, at=lambda f, x=a, y=p: mid(f, x, y), space="world", move=1)
        a.look(a.f0, lambda f, q=kids[(i + 2) % n]: q.base[q.i(f)] + (0, 0, 0.7 * q.h), head=0.5)
        a.laugh(2230 + 37 * i, 2280 + 41 * i)
    C.cue(2262, "giggle", stage.waltz("kids", 2262).pos, 0.4)


# ================================================================== Pip
def pip(C):
    """f2209-2250 Marmalade bows: who, me? From f2257 on Pip stands on his boots."""
    hero = C.hero
    if hero is None:
        return
    T = en.bones_in_world(hero, ["foot.L", "foot.R", "hand.L", "hand.R", "head"], C.first, C.last)
    yaw = lambda f: math.degrees(anim.evaluate(hero, "rotation_euler", f, 3, hero.rotation_euler)[2])
    cut = hp.WALTZ_FROM - 3                                    # 09 changes places on this frame, outside the picture
    hx, hy = stage.HERO_BOW
    here = A(2.30, -13.03, 0)
    a = C.actor("CHR_pip", here, 215, energy=1.1)

    def place(f):
        l, r = T["foot.L"](f), T["foot.R"](f)
        m = 0.5 * (l + r)
        return m + en.turned(yaw(f), 0.20, 0, 0)               # on the toes: in front of the coat

    def foot(s):
        def fn(f):
            m, t = place(f), T["foot.R" if s == "L" else "foot.L"](f)
            q = m + (t - 0.5 * (T["foot.L"](f) + T["foot.R"](f))) * 0.62 - en.turned(yaw(f), 0.06, 0, 0)
            q[2] = t[2] + 0.030
            k = float(en.smooth((f - TURN[0]) / (TURN[1] - TURN[0])))      # he turns round on the boots: small steps, then the feet stand under him
            if k > 0:
                n = m + en.turned(yaw(f) + 180 + ROUND * k, 0.0, 0.052 * en.SIDE[s], 0)
                n[2] = q[2] + 0.030 * abs(math.sin(2 * math.pi * k + (0 if s == "L" else math.pi / 2)))
                q = q * (1 - k) + n * k
            return q, None, 0.0
        return fn
    TURN, ROUND = (2436, 2455), 150.0                          # last bars: he turns to the left until his back and cheek lean on the coat. The lens stands 172 (f2464) to 126 degrees (f2496) to his left, so now we see his face and no longer his back
    a.travel(cut, a.f1, lambda f: tuple(place(f) + (0, 0, 0.035)), face=lambda f: yaw(f) + 180 + ROUND * float(en.smooth((f - TURN[0]) / (TURN[1] - TURN[0]))), ground=False)
    a.has_ground = False
    for s in "LR":
        a.foot_track(s, cut, a.f1, foot(s), blend=0.5)
        a.paw(s, cut, at=lambda f, h="hand.R" if s == "L" else "hand.L": T[h](f) + (0, 0, -0.015), space="world", move=2)
    # f2396 to 2436 Marmalade throws his right paw up and wide (09): Pip lets go and does the same, like a small aeroplane
    a.paw("L", 2400, space="free", move=6)
    a.tweak(2404, {"arm.L": (8, 106, 0), "elbow.L": 8}, 8, "pop")
    a.hand("L", 2401, "splay", 5)
    a.tweak(2422, {"arm.L": (8, 84, 0)}, 12, "soft")
    a.paw("L", 2438, at=lambda f: T["hand.R"](f) + (0, 0, -0.015), space="world", move=10)
    a.hand("L", 2436, "hold", 6)
    face = lambda f: T["head"](f) + (0, 0, 0.16)
    a.look(a.f0, face, head=0.8)
    # the invitation
    a.pose(a.f0, "clasp")
    a.mood(a.f0, "awe")
    a.look(2220, (hx - 3.0, hy + 1.0, 0.8), head=0.8)          # is he talking to somebody behind me?
    a.look(2229, face, head=0.8)
    a.pose(2231, {"arm.R": (40, -34, 0), "elbow.R": 108, "torso": (-6, 0, 0), "head": (-6, 0, 5), "index.R": 1.0, "grip.R": 1.0}, 5, "pop")          # me?
    a.face(2230, brow_up=1.0, mouth_o=0.3)
    a.pose(2243, "bow", 7, "pop")                              # a very serious little bow
    a.mood(2243, "content")
    a.pose(2251, {"arms": (70, 26, 0), "elbows": 24, "torso": (-10, 0, 0), "head": (-14, 0, 0)}, 6, "pop")
    a.mood(2249, "delighted")
    # the dance: head right back, one long look at him, once at the lights
    a.pose(cut + 1, {"torso": (-10, 0, 0), "head": (-16, 0, 0)}, 1, "float")
    a.look(2342, (0, 0, 24), head=0.6)
    a.mood(2344, "awe")
    a.look(2381, face, head=0.8)
    a.mood(2383, "delighted")
    a.face(2430, blink=0.9, move=6)
    # last bars: shoulder and cheek against the coat, one paw holds Marmalade's mitten, the other lies on his own chest. A look to us, then the eyes close
    a.paw("R", 2442, space="free", move=6)
    a.tweak(2398, {"tail": (-34, 30, 0)}, 12, "soft")           # low and to the side: it stood up across his back
    a.look(2454, C.lens, head=0.9, move=12, blink=True)
    a.pose(2454, {"torso": (-7, 0, -7), "head": (-5, 0, -13), "arm.R": (52, -26, 0), "elbow.R": 104, "tail": (-34, 24, 0)}, 12, "soft")
    a.mood(2456, dict(smile=0.9, brow_up=0.55, brow_sad=0.15, pupil_big=0.6), move=10)
    a.face(2483, blink=1.0, move=9)                                # in one go: half a lid over a smile looks smug (00)
    w = 2 * math.pi * (a.F - DOWN) / 96
    a.add("head", np.stack([0 * w, 0 * w, 7 * np.sin(w)], 1), cut + 4, 2446)
    allow.add("overlap", C.first, C.last, "Pip dances on his boots", who="CHR_pip")
    allow.add("foot_float", cut - 4, C.last, "Pip stands on Marmalade's boots", who="CHR_pip")
    allow.add("foot_slide", cut - 4, C.last, "Pip stands on Marmalade's boots", who="CHR_pip")


# ================================================================== the band
def spot(name):
    x, y = stage.BAND[name]
    return A(x, y, stage.BANDSTAND_Z), math.degrees(W.yaw_to((x, y), (0, 0)))


def on_stage(C, a):
    a.ground = lambda x, y: np.full(np.shape(x), stage.BANDSTAND_Z) if np.ndim(x) else stage.BANDSTAND_Z
    allow.add("foot_float", C.first, C.last, "stands on the bandstand", who=a.aid)
    return a


def bramble(C):
    pos, yaw = spot("CHR_bramble")
    a = on_stage(C, C.actor("CHR_bramble", pos, yaw, energy=1.0))
    en.equip(C, "PRP_tuba", "CHR_bramble")
    a.paw("L", a.f0, at=(-0.35, 0.62, 0.02), space="chest", move=1)
    a.paw("R", a.f0, at=(-0.40, 0.66, -0.24), space="chest", move=1)
    a.pose(a.f0, {"torso": (-8, 0, 0), "grips": 0.5})
    a.mood(a.f0, dict(blink=0.95, smile=0.2, brow_up=0.4))
    a.keep_blinks = False
    for b in range(-1, 6):                                     # one fat note on beat 1, two small ones
        f = DOWN + 48 * b
        for k, (z, ch) in enumerate(((1.0, 1.0), (0.35, 0.45), (0.45, 0.55))):
            g = f + 16 * k
            a.tweak(g - 5, {"body": (0, 0, 0.004), "torso": (-8 - 6 * z, 0, 0)}, 5, "soft", overlap=0)
            a.tweak(g + 2, {"body": (0.02 * (-1) ** b * z, 0, -0.045 * z), "torso": (-8 + 12 * z, 0, 5 * (-1) ** b * z), "hips": (8 * z, 0, 0)}, 3, "snap", overlap=0.2)
            a.tweak(g + 11, {"body": (0, 0, -0.012), "torso": (-8, 0, 0), "hips": 0}, 7, "soft", overlap=0.2)
            a.face(g + 1, cheek_puff=ch, mouth_o=0.5, brow_up=0.3 + 0.6 * z, move=3)
            a.face(g + 10, cheek_puff=0.15, brow_up=0.35, move=5)
        a.step("L" if b % 2 else "R", f + 2, (0.05, 0.03), move=8, lift=0.06)


def fergus(C):
    pos, yaw = spot("CHR_fergus")
    a = on_stage(C, C.actor("CHR_fergus", pos, yaw, energy=1.2))
    en.equip(C, "PRP_violin", "CHR_fergus")
    en.equip(C, "PRP_bow", "CHR_fergus")
    a.pose(a.f0, {"head": (6, 16, 16), "torso": (-4, -10, 4), "grip.L": 0.6, "grip.R": 0.8, "tail": (24, 10, 4)})
    a.paw("L", a.f0, at=(0.10, 0.80, 0.16), space="chest", move=1)
    # the bow: long on 1, short on 2 and 3, the other way round in the next bar
    out = en.moves([(0, 0.9)] + [e for b in range(-1, 6) for e in ((DOWN + 48 * b + 13, -0.05 if b % 2 else 0.95, 15, "float"), (DOWN + 48 * b + 28, 0.62 if b % 2 else 0.30, 10, "float"),
                                                                    (DOWN + 48 * b + 44, 0.95 if b % 2 else -0.05, 12, "float"))])
    sh = lambda f, o, fw, up: a.base[a.i(f)] + en.turned(a.yaw[a.i(f)], fw, o, up)
    a.paw("R", a.f0, at=lambda f: sh(f, -0.10 - 0.24 * float(out(f)), 0.27 + 0.02 * float(out(f)), 0.80 - 0.12 * float(out(f))), space="world", move=1, swivel=26)
    en.triple(a, None, None, down=DOWN, size=1.3)
    w = 2 * math.pi * (a.F - DOWN) / 96
    a.add("tail", np.stack([6 * np.cos(2 * w), 26 * np.sin(w), 0 * w], 1))
    for b in range(-1, 6):
        s = "L" if b % 2 else "R"
        a.step(s, DOWN + 48 * b + 1, (0.05, 0.10), move=8, lift=0.07)
        a.step(s, DOWN + 48 * b + 33, (0.0, 0.0), move=7, lift=0.05)
    a.mood(a.f0, dict(blink=0.85, smile=0.6, brow_up=0.5))
    a.mood(2300, "smirk")
    a.look(2384, C.lens, head=0.5)                             # winks at the lens
    a.mood(2388, "smirk")
    a.blink(2396, hold=5, sides="R")
    a.mood(2412, dict(blink=0.8, smile=0.8, brow_up=0.5))


def hoot(C):
    pos, yaw = spot("CHR_hoot")
    a = on_stage(C, C.actor("CHR_hoot", pos, yaw, energy=0.9))
    end, throw = 2374, 2385
    ba = C.prop("PRP_baton")
    # 3/4: down, out, up; seen from himself. The beat is the lowest point, reached exactly
    P1, P2, P3 = A(0.02, 0.32, 0.38), A(0.30, 0.30, 0.46), A(0.08, 0.28, 0.72)

    def beatpath(f, k):
        t = ((f - DOWN) / 16.0) % 3.0
        i, u = int(t), t - int(t)
        p, q = ((P1, P2), (P2, P3), (P3, P1))[i]
        e = u * u * (3 - 2 * u) if i < 2 else u ** 1.7
        x = p + (q - p) * e
        x = x + A(0, 0, 0.07) * math.sin(math.pi * u) * (1 if i < 2 else 0.2)
        return pos + en.turned(yaw, x[1], k * (0.10 + x[0]), x[2])
    a.paw("R", a.f0, at=lambda f: beatpath(f, -1), space="world", move=1)
    a.paw("L", a.f0, at=lambda f: beatpath(f, 1), space="world", move=1)
    a.pose(a.f0, {"torso": (-10, 0, 0), "head": (4, 0, 0), "grip.R": 1.0})
    a.mood(a.f0, dict(brow_down=0.35, blink=0.3, smile=0.1))
    a.look(a.f0, lambda f: A(-6, 4, 0.8), head=0.5)
    # his foot starts to tap. He looks at it with disapproval
    for i, f in enumerate(range(2321, 2384, 16)):
        a.step("L", f, (0.0, 0.02), move=6, lift=0.035, peel=0, strike=26)
    a.look(2342, lambda f: pos + en.turned(yaw, 0.12, 0.06, 0.0), head=0.8)
    a.mood(2344, dict(brow_down=0.9, squint=0.4, frown=0.3))
    a.look(2358, lambda f: pos + en.turned(yaw, 1.0, 2.5, 0.6), head=0.9)          # did anybody see that?
    a.look(2368, lambda f: pos + en.turned(yaw, 1.0, -2.5, 0.6), head=0.9)
    a.mood(2366, "worried")
    a.paw("LR", end + 2, space="free", move=6)
    a.look(2378, (0, 0, 14), head=0.3)
    a.mood(2380, "grin")
    a.tweak(throw - 5, {"arm.R": (74, 10, 0), "elbow.R": 40, "torso": (8, 0, 0)}, 5, "pop")
    a.tweak(throw, {"arm.R": (150, 40, 0), "elbow.R": 90, "torso": (-16, 0, 0), "grip.R": 0.0}, 4, "snap")
    # and now he dances alone, eyes shut, wings out
    a.tweak(throw + 10, {"arm.L": (6, 84, 0), "arm.R": (16, 66, 0), "elbows": 24, "torso": (-12, 0, 0), "head": (-10, 0, 0)}, 7, "pop")
    a.face(throw + 8, blink=1.0, smile=1.0, brow_up=0.7, move=4)
    f = throw + 8
    t = np.clip((a.F - f) / 96.0, 0, None)
    a.yaw = a.yaw + 360 * t
    w = 2 * math.pi * (a.F - DOWN) / 96
    a.add("torso", np.stack([0 * w, 0 * w, 14 * np.sin(w)], 1), f, None, 10)
    a.add("arm.L", np.stack([0 * w, 16 * np.sin(w), 0 * w], 1), f, None, 10)
    a.add("arm.R", np.stack([0 * w, -16 * np.sin(w), 0 * w], 1), f, None, 10)
    for i, g in enumerate(range(2401, 2504, 8)):
        a.step("LR"[i % 2], g, (0.01, 0), move=6.5, lift=0.04)
    if ba is not None:
        en.equip(C, "PRP_baton", "CHR_hoot", last=throw)
        C.cue(throw + 5, "baton_clatter", pos, 0.4)
        C.later(lambda: fly(C, a, ba, throw, pos, yaw))


def fly(C, a, ba, f0, pos, yaw):
    """The baton leaves over his shoulder and is gone."""
    for c in list(ba.constraints):
        ba.constraints.remove(c)
    for i in range(3):
        for p in ("location", "rotation_euler"):
            fc = anim.fcurve(ba, p, i, create=False)
            if fc:
                fc.keyframe_points.clear()
    g = a.where("grip.R")
    F = np.arange(C.first, C.last + 1)
    t = en.toss(g(f0), f0, pos + en.turned(yaw, -2.4, -0.7, 0.0), f0 + 20, up=0.7)
    d = lambda f: (a.where("hand.R", 1.0)(f) - a.where("hand.R")(f))
    X = np.array([g(f) if f <= f0 else t(f) for f in F])
    k = np.clip(F - f0, 0, 20)
    pitch = np.array([55 + 25 * math.sin(2 * math.pi * (f - DOWN) / 16.0) for f in F]) + 47 * k
    C.level(ba, C.first, X, yaw, pitch, 0, unwrap=False)


# ================================================================== Juniper
JUNIPER = (158.0, 18.9)                                        # degrees round the tree, radius


def juniper(C):
    rig = C.prop("CHR_juniper")
    if rig is None:
        return
    x, y = stage.ring(JUNIPER[1], JUNIPER[0])
    yaw = W.yaw_to((x, y), (0, 0))
    j = en.Juniper(rig, C.first, C.last)
    j.M[:] = en.frame_matrix(stage.Frame(A(x, y, W.ground_z(x, y)), yaw, 0, 0))
    w = 2 * math.pi * (j.F - DOWN) / 48
    for n, (h, ph) in enumerate((("f.L", 0.0), ("b.R", 0.0), ("f.R", 0.5), ("b.L", 0.5))):      # trots on the spot, diagonal pairs, one step a beat and a half
        u = ((j.F - DOWN) / 48.0 * 1.0 + ph) % 1.0
        up = np.where(u < 0.42, np.sin(np.pi * u / 0.42) ** 1.2, 0)
        j.hoof(h, fwd=0.05 * up, up=(0.20 if h[0] == "f" else 0.12) * up, pitch=28 * up)
    j.body(up=-0.03 + 0.045 * np.cos(3 * w), x=0.05 * np.sin(w))
    j.add("neck_01", 11 * np.cos(w) + 8 * np.cos(3 * w) - 4)     # nods on every beat, deeper on the first (00: she stood frozen between the dancers)
    j.add("head", 9 * np.cos(w - 0.6) + 11 * np.cos(3 * w - 0.7))
    j.add("hips", 1.5 * np.sin(2 * w), 0, 2.0 * np.sin(w))
    j.alive(5)
    j.bake()
    C.used.add("CHR_juniper")


# ================================================================== the crowd
#   degrees on the ring, radius, who, what: pairs and threes, then a gap
CROWD = [(-248, 18.3, "CRD_12", "clap"), (-245, 18.6, "CRD_13", "hops"), (-229, 18.2, "CRD_05", "sway"), (-226.5, 18.4, "CRD_14", "cheer"), (-224, 18.5, "CRD_02", "clap"),
         (-203, 18.2, "CRD_15", "wave"), (-200.5, 18.5, "CRD_22", "hops"), (-184, 18.3, "CRD_17", "clap"), (-180.5, 18.4, "CRD_19", "sway"), (-162, 18.2, "CRD_18", "clap"),
         (-159, 18.6, "CRD_11", "laugh"), (-143, 18.4, "CRD_08", "sway"), (-105, 18.3, "CRD_06", "cheer"), (-102, 18.5, "CRD_10", "hops"), (-86, 18.2, "CRD_23", "clap"),
         (-83.5, 18.5, "CRD_21", "wave"), (-66, 18.3, "CRD_01", "clap"), (-63, 18.4, "CRD_24", "sway"), (-41, 18.3, "CRD_04", "clap"), (-38.5, 18.5, "CRD_07", "cheer")]


def life(C):
    """The colour round (22 Dec): at any frame the eye finds a small story. They stand on the edge of the floor (stage.STORIES), each has its best moment while it is 9 to 14 m in front of the lens."""
    def at(name):
        deg, r, b, _ = stage.STORIES[name]
        x, y = stage.ring(r, deg)
        p = C.lens(b)
        return dict(x=x, y=y, b=b, yaw=math.degrees(W.yaw_to((x, y), p[:2])))
    C.furry = False                                            # these four stay more than 9 m away
    st.showoff(C, "l1", ("CRD_10", "raspberry"), ("CRD_01", "teal"), **at("show"))
    st.star(C, "l3", ("CRD_17", "teal"), ("CRD_07", "mustard"), ("CRD_13", "raspberry"), **at("star"))
    st.star(C, "l6", ("CRD_05", "blue"), ("CRD_14", "raspberry"), None, **at("star2"))
    q = at("twirl")
    st.twirl(C, "l7", ("CRD_10", "teal"), ("CRD_13", "blue"), q["x"], q["y"], q["b"], start=q["yaw"] - 90, turn=120.0, downbeat=DOWN)
    C.furry = True
    st.shy(C, "l2", ("CRD_24", "mint"), ("CRD_06", "raspberry"), **at("shy"))
    st.hug(C, "l4", ("CRD_18", "royal"), ("CRD_04", "rose"), **at("hug"))
    st.greet(C, "l5", ("CRD_12", "plum"), ("CRD_08", "mustard"), **at("greet"))


def third_ring(C):
    """The rest of the village, behind the floor: eight pairs who turn on the spot, each seen up to three times (instances). Never nearer than 8 m to the lens, so they have no loose hairs."""
    where = {}
    for name, x, y, who in stage.far_ring():
        where.setdefault(name, (who, []))[1].append((x, y))
    for n, (name, (who, places)) in enumerate(sorted(where.items())):
        pair = [C.clone(k, name, dye=d, fur=False) for k, d in who]
        a, b = C.couple(*pair, lambda f: (0.0, 0.0), (180.0, 144.0, 200.0, 180.0)[n % 4], 47.0 * n, 120 + n, DOWN + n % 3, open=24.0)
        a.mood(a.f0, ("content", "delighted", "grin")[n % 3])
        b.mood(b.f0, ("delighted", "grin", "content")[n % 3])
        (a if n % 2 else b).laugh(C.first + 20 + 26 * n, C.first + 90 + 26 * n)
        w = 2 * math.pi * (a.F - DOWN) / 96 + n
        for q, sg in ((a, 1), (b, -1)):
            q.add("torso", np.stack([0 * w - 4, 0 * w, 9 * sg * np.sin(w)], 1))
        C.far(pair, [(x, y, 77.0 * i + 31.0 * n) for i, (x, y) in enumerate(places)], tag=name)


CROWD_DYES = ("teal", "raspberry", "blue", "mustard", "plum", "coral", "mint", "royal", "rose", "pistachio")


def crowd(C):
    hero = lambda f: stage.waltz("hero", f).pos + (0, 0, 0.9)
    names = [n for n in stage.COUPLES if n != "hero"]
    for i, (deg, r, who, what) in enumerate(CROWD):
        x, y = stage.ring(r, deg)
        cool = -284 < deg < -222                                 # behind Marmalade's head in the last bars
        n = C.clone(who, "w", dye=("teal", "blue", "plum", "mint", "royal")[i % 5] if cool else CROWD_DYES[(i * 3) % 10], fur=False)      # never nearer than 12 m to the lens
        a = C.actor(n, (x, y), math.degrees(W.yaw_to((x, y), (0, 0))) + a_little(i))
        a.look(a.f0, lambda f, q=names[i % len(names)]: stage.waltz(q, f).pos + (0, 0, 0.8), head=0.6)
        a.look(C.first + 40 + 9.7 * i, hero, head=0.6)
        a.look(C.first + 150 + 5.3 * i, lambda f, q=names[(i + 5) % len(names)]: stage.waltz(q, f).pos + (0, 0, 0.8), head=0.6)
        a.mood(a.f0, a.v.mood)
        a.pose(a.f0, ("relaxed", "clasp", "proud", "stand")[i % 4])
        en.triple(a, None, None, down=DOWN + int(3 * a.v.phase), size=0.7 + 0.8 * a.v.phase)
        t0 = C.first + (i * 23) % 60
        first, second = what, ("sway", "clap", "laugh", "wave", "cheer")[(i * 3) % 5]
        en.act(a, first, t0, t0 + 90 + (i * 17) % 50, **({"every": 16} if first == "clap" else {}))
        g = t0 + 118 + (i * 17) % 60
        if g < C.last - 30:
            en.act(a, second, g, min(C.last + 2, g + 80), **({"every": 16} if second == "clap" else {}))


def a_little(i):
    return ((i * 37) % 41) - 20
