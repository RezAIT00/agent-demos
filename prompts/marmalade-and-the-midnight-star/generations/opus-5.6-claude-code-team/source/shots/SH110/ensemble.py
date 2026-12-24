"""10. SH110, The Slide (f2017-2208). Heads follow him round the tree; f2095 CRD_17 opens the lane; Bramble backs down it, jumps, f2151 the arms close on air; silence; an ear, a thumb, laughter; Pip f2186, penguins f2190/93/97, Hazel f2196, Bramble f2199, arms round all f2204."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import drift, ensemble as en, guests, hero_path as hp, motion as mo, stage

A = stage.A                                                       # takes a vector
THUMB = 2177
D = A(W.snowdrift())
DX = {"CHR_penguin_A": (-0.54, 0.05), "CHR_penguin_B": (0.50, -0.46), "CHR_penguin_C": (-0.62, -0.62), "CHR_hazel": (0.66, 0.22)}      # places in the pile, metres from the middle of the drift
RUN_IN = {"CRD_01": (5.55, -17.00), "CRD_08": (5.20, -16.35), "CRD_05": (6.30, -15.40), "CRD_19": (6.80, -14.80), "CHR_fergus": (5.95, -16.38), "CRD_17": (8.95, -15.35), "CRD_03": (9.45, -16.35), "CRD_18": (9.55, -14.75)}


def heap(dx, dy):
    """Height of the snow in the pile, metres from the middle of the drift: 06's own shape, after the landing."""
    return float(drift.height(dx, dy, hit=1.0))


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    who = [k for k in stage.SQUARE_SPOTS if k in C.o]
    ph = en.apart([{k: stage.SLIDE_START.get(k) or stage.slide_spot(k) for k in who}])      # no two neighbours on the same beat
    a = {k: everybody(C, k, i, ph[k]) for i, k in enumerate(who)}
    lane(C, a)
    if "CHR_bramble" in a:
        bramble(C, a["CHR_bramble"])
    if "CHR_hoot" in a:
        hoot(C, a["CHR_hoot"])
    pile(C, a)
    run_in(C, a)
    C.cue(2024, "crowd_ooh", (0, -13, 0.8), 0.4)
    C.cue(2064, "crowd_ooh", (2, -13, 0.8), 0.5)
    C.cue(2129, "crowd_gasp", (6, -13, 0.8), 0.7)
    C.cue(2151, "whoosh_arms", (7.8, -13.4, 2.6), 0.6)
    C.cue(2179, "crowd_laugh", (6, -14, 0.8), 0.9, until=2208)
    C.cue(2186, "pile_on", (*D[:2], 1.4), 0.6, until=2204)
    if guests.ready():                                          # the rest of the village (instances)
        guests.watch(C)
    C.finish()


def everybody(C, k, i, ph):
    x, y = stage.SLIDE_START.get(k) or stage.slide_spot(k)
    late = 2 + 6 * ph
    him = lambda f: hp.head(max(C.first, min(C.last, f - late)), "SH110")
    a = C.actor(k, (x, y), math.degrees(W.yaw_to((x, y), W.TREE)), energy=1.1)
    v = a.v
    a.yaw[:] += 14 * (v.phase - 0.5)
    if x < 6.5 and k not in ("CHR_bramble",):                   # turned a little to where he comes down
        a.yaw[:] -= 18
    a.look(a.f0, him, head=0.72)
    a.pose(a.f0, ("awe", "relaxed", "clasp", "hands_back", "awe")[(i * 3) % 5])
    a.tweak(a.f0, {"torso": (-10, 0, 0), "neck": (-6, 0, 0)}, 1, "float")
    a.mood(a.f0, ("awe", "delighted", "grin")[i % 3])
    f = 2026 + 34 * ph
    en.act(a, ("clap", "hops", "point", "laugh", "cheer")[i % 5], f, f + 24 + 10 * v.phase)
    g = 2064 + 18 * ph                           # and where does this garland END?
    if i % 2:
        a.look(g, W.garland_point(1.0), head=0.6)
        a.mood(g + 3, "worried")
        a.look(g + 22, him, head=0.7)
    a.pose(g + 6, ("clasp", "hug_self", "relaxed")[i % 3], 9, "soft")
    s = 2131 + 9 * ph                            # he flies: everybody ducks a little and turns after him
    a.tweak(s, {"arms": (60, 40, 0), "elbows": 60, "grips": 0.0, "torso": (-14, 0, 0), "shoulders": (4, 12, 0)}, 4, "snap")
    a.mood(s, "startled", move=3)
    q = 2162 + 5 * ph                            # silence, everybody leans forward
    a.look(q, (*D[:2], 0.8), head=0.7, move=5)
    a.tweak(q + 1, {"arms": (22, -16, 0), "elbows": 60, "grips": 0.5, "torso": (16, 0, 0), "neck": (6, 0, 0), "shoulders": (8, -4, 0)}, 7, "soft")
    a.mood(q, dict(wide=0.4, brow_up=1.0, brow_sad=0.3, mouth_o=0.06, cheek_puff=0.3), move=5)      # they hold their breath: brows up, mouths nearly shut (00)
    if k == "CHR_hazel":                                        # both paws under the chin
        a.step("L", q + 7, (0.0, 0.06), move=6, lift=0.03)
        a.tweak(q + 2, "clasp", 6, "soft")
        a.tweak(q + 3, {"torso": (14, 0, 0), "head": (-4, 0, 0), "shoulders": (4, 10, 0)}, 6, "soft")
        a.mood(q + 1, dict(wide=0.15, brow_up=1.0, brow_sad=0.45, smile=0.15, cheek_puff=0.4), move=5)
    e = 2172 + 2 * v.phase                                      # an ear?
    a.face(e, brow_up=1.0, wide=0.35 if k == "CHR_hazel" else 0.7, move=2)
    t = THUMB + 3 + 5 * ph                       # a thumb!
    a.mood(t, "delighted", move=3)
    a.look(t, lambda f: (*D[:2], 1.3), head=0.6)
    if k.startswith("CRD") and k not in RUN_IN:
        en.act(a, ("cheer", "laugh", "hops", "clap", "cheer", "wave")[i % 6], t + 2, a.last + 2, **({"hop": 0.13} if i % 6 in (0, 4) else {}))
    return a


# ================================================================== the lane
def lane(C, a):
    """CRD_17 sees where the garland points, spreads the arms and herds them back, two sides. Two owls notice nothing until they are pulled away."""
    for n, k in enumerate(("CRD_15", "CRD_10", "CRD_24", "CRD_05")):
        if k not in a:
            continue
        q = a[k]
        p, to = q.base[0][:2].copy(), A(stage.LANE_BACK[k])
        f0, f1 = 2099 + 4 * n, 2099 + 4 * n + int(8 + np.linalg.norm(to - p) / 0.085)
        q.look(f0 - 6, lambda f: a["CRD_17"].base[a["CRD_17"].i(f)] + (0, 0, 1.5) if "CRD_17" in a else (9, -12, 1.5), head=0.8, move=4)
        q.mood(f0 - 4, "startled")
        en.go(q, f0, f1, lambda f, p=p, to=to, f0=f0, f1=f1: tuple(p + (to - p) * float(mo.smooth((f - f0) / (f1 - f0)))), gait="run" if q.h < 1 else "walk", cycle=11 if q.h < 1 else 18, face=float(q.yaw[0]), end="stand")
        q.look(f1 + 2, lambda f: hp.head(min(f, C.last), "SH110"), head=0.7)
        q.look(2163, (*D[:2], 0.8), head=0.7, move=5)
    if "CRD_17" not in a:
        return
    b = a["CRD_17"]
    p, m1, m2, m3 = b.base[0][:2].copy(), A((9.35, -10.9)), A((9.75, -12.75)), A((10.35, -13.6))
    T = stage.Timed([(2086, *p), (2108, *m1), (2116, *m1), (2130, *m2), (2134, *m2), (2143, *m3)])
    y0 = float(b.yaw[0])
    turn = en.moves([(0, y0), (2096, 178.0, 8), (2108, 262.0 if y0 > 0 else -98.0, 8), (2134, 262.0 if y0 > 0 else -98.0, 6)])
    b.look(2080, W.garland_point(1.0), head=0.8)
    b.mood(2083, "startled")
    en.go(b, 2087, 2145, lambda f: tuple(T.at(f)[0]), gait="run", cycle=14, face=lambda f: float(turn(f)), end="stand", arms=0)
    b.pose(2100, {"arms": (30, 92, 0), "elbows": 10, "grips": 0.0, "wrists": (-20, 0, 0), "torso": (12, 0, 0)}, 6, "pop")
    b.look(2098, (7.6, -10.2, 0.8), head=0.6)
    b.mood(2100, "determined")
    for q in (2106, 2114):
        b.tweak(q, {"arms": (50, 80, 0), "torso": (18, 0, 0)}, 4, "pop")
        b.tweak(q + 5, {"arms": (26, 96, 0), "torso": (8, 0, 0)}, 4, "soft")
    owls = [k for k in ("CRD_09", "CRD_20") if k in a]
    b.look(2126, (8.1, -12.7, 0.6), head=0.9, move=4)
    b.mood(2127, "startled")
    for n, k in enumerate(owls):
        q = a[k]
        o, to = q.base[0][:2].copy(), A(stage.LANE_BACK[k])
        s = "LR"[n] if to[1] > m3[1] else "RL"[n]
        f0, f1 = 2135 + n, 2145 + n
        way = lambda f, o=o, to=to, f0=f0, f1=f1: tuple(o + (to - o) * float(mo.smooth((f - f0) / (f1 - f0))))
        b.paw(s, f0, at=lambda f, way=way, h=q.h: A((*way(f), 0.62 * h)) + (0.12, 0, 0.05), space="world", move=5, style="snap")
        b.paw(s, f1 + 6, space="free", move=6)
        q.mood(2090, "content")                                 # chatting, backs to it all
        q.look(2070, lambda f, n=n: a[owls[1 - n]].base[a[owls[1 - n]].i(f)] + (0, 0, 0.6) if len(owls) == 2 else (8, -12, 0.6), head=0.8)
        en.act(q, "chat", 2072 + 9 * n, 2130, target=(8.1 + 0.4 * (1 - 2 * n), -12.7, 0.6))
        en.hop_along(q, f0, f1, way, every=5.0, face=float(q.yaw[0]), end="stand", height=1.6)
        q.mood(f0, "startled", move=2)
        q.tweak(f0, {"arms": (-20, 96, 0), "elbows": 6, "torso": (18, 0, 0), "head": (10, 0, 0)}, 3, "snap")
        q.tweak(f1 + 3, {"arms": (0, 30, 0), "torso": (4, 0, 0), "head": 0}, 7, "soft")
        q.look(f0 + 2, lambda f: hp.head(min(f, C.last), "SH110"), head=0.9, move=4)
    allow.add("overlap", 2128, 2152, "CRD_17 pulls the two owls out of the lane", who="CRD_17")


def hoot(C, a):
    """Bramble brushes past: a top."""
    f0 = 2126
    turn = 1080 * mo.smooth(np.clip((a.F - f0) / 30.0, 0, 1) ** 0.6)
    a.look(2090, W.garland_point(1.0), head=0.6)
    a.look(f0, (8.6, -20, 0.6), head=0.1)
    a.look(2160, (*D[:2], 0.8), head=0.7)
    x, y = a.base[0][:2]
    en.hop_along(a, f0, f0 + 32, lambda f: (x + 0.38 * float(mo.smooth((f - f0) / 26)), y + 0.25 * float(mo.smooth((f - f0) / 26))), every=5.0, face=lambda f, y0=float(a.yaw[0]): y0 + float(turn[a.i(f)]), end="stand", height=1.4)
    a.tweak(f0 + 1, {"arms": (0, 92, 0), "elbows": 4, "torso": (-6, 0, 0)}, 3, "snap")
    a.mood(f0, "startled")
    a.tweak(2157, {"arms": (0, 40, 0), "torso": (6, 0, 14)}, 5, "pop")      # dizzy
    a.tweak(2164, {"torso": (6, 0, -10)}, 6, "soft")
    a.tweak(2172, {"torso": (10, 0, 0), "arms": (0, 20, 0)}, 6, "soft")
    en.act(a, "laugh", 2184, a.last + 2)


# ================================================================== Bramble
def bramble(C, a):
    him = lambda f: hp.head(max(C.first, min(C.last, f)), "SH110")
    x, y = stage.at_drift(-4.6, 0.0)
    p = a.base[0][:2].copy()
    T = stage.Timed([(2099, *p), (2110, 6.0, -8.0), (2119, 7.75, -8.55), (2132, 7.72, -10.9), (2145, x, y)])
    way = lambda f: tuple(T.at(f)[0])
    a.look(2078, W.garland_point(1.0), head=0.7)                # f2096 understands
    a.mood(2084, "startled")
    a.look(2089, (x, y - 4, 0.5), head=0.8)
    a.mood(2095, "determined")
    a.paw("LR", 2092, at=(0.10, 0.75, 0.42), space="chest", move=5, style="pop")      # spits in the paws
    a.tweak(2094, {"torso": (12, 0, 0), "head": (16, 0, 0)}, 4, "pop")
    a.paw("LR", 2099, space="free", move=6)
    y0 = float(a.yaw[0])
    b = 90.0 if y0 >= 0 else -270.0                             # east first, then backwards down the lane with his face to the kicker
    turn = en.moves([(0, y0), (2101, b, 7), (2116, b + 90.0, 11)])
    en.go(a, 2099, 2147, way, gait="run", cycle=13, face=lambda f: float(turn(f)), end="stand", arms=0.4)
    a.tweak(2112, {"arms": (74, 52, 0), "elbows": 30, "grips": 0.0, "torso": (-12, 0, 0)}, 9, "pop")
    a.look(2104, him, head=0.7)
    a.mood(2130, dict(wide=1.0, brow_up=0.8, tongue_out=0.6, grin=0.3))
    a.tweak(2139, {"arms": (116, 44, 0), "elbows": 24, "torso": (-16, 0, 0)}, 6, "pop")
    a.jump(2146, 2157, 0.34, crouch=0.10)                       # and up ...
    a.tweak(2146, {"arms": (150, 46, 0), "elbows": 10}, 4, "snap")
    a.tweak(2151, {"arms": (96, -22, 0), "elbows": 96, "grips": 0.6, "torso": (6, 0, 0), "head": (6, 0, 0)}, 3, "snap")      # ... f2151: closed on air
    a.mood(2151, dict(blink=1.0, grin=0.9), move=2)
    chest = lambda f: a.base[a.i(f)] + en.turned(a.yaw[a.i(f)], 0.35, 0.0, 1.0)
    a.look(2154, chest, head=0.9, move=4)                       # looks into his arms: nobody
    a.mood(2159, dict(wide=0.7, brow_up=0.9, mouth_o=0.3), move=3)
    # f2161 the thud behind his back: he turns round and out of the way, 1.3 m to the left in the picture. The hole stands alone before the blue house (stage.in_gap, 00's order), and we have his face
    y1 = b + 90.0
    q0, q1 = A((6.28, -13.30)), D[:2] + (0.0, 1.02)
    y2 = y1 + 180.0 + math.degrees(W.yaw_to(q0, D[:2]))
    a.look(2163, (*D[:2], 0.7), head=0.9, move=4)
    en.go(a, 2160, 2169, lambda f: tuple(A((x, y)) + (q0 - A((x, y))) * float(mo.smooth((f - 2160) / 9.0))), gait="run", cycle=9, face=lambda f: y1 + (y2 - y1) * float(mo.smooth((f - 2160) / 8.0)), end="stand", arms=0)
    a.mood(2164, "startled", move=3)
    a.tweak(2171, {"body": (0, 0.02, -0.075), "hips": (20, 0, 0), "torso": (24, 0, 0), "neck": (-10, 0, 0), "head": (-14, 0, 0), "arms": (36, -16, 0), "elbows": 46, "grips": 0.4, "shoulders": (6, 6, 0)}, 7, "soft")      # paws on his knees
    a.mood(2171, dict(wide=0.45, brow_up=1.0, brow_sad=0.7, mouth_o=0.06, cheek_puff=0.4), move=5)
    f0, f1 = 2181, 2198
    a.mood(2179, "delighted")
    a.tweak(2180, {"body": 0, "hips": 0, "torso": (-6, 0, 0), "neck": 0, "head": 0, "arms": (34, -14, 0), "elbows": 96, "shoulders": 0}, 4, "pop")          # paws on his chest: nothing of him behind the thumb (09)
    en.go(a, f0, f1, lambda f: tuple(q0 + (q1 - q0) * float(np.clip((f - f0 - 1) / (f1 - f0 - 2), 0, 1))), gait="run", cycle=11, face=lambda f: y2 + (y1 + 180.0 - y2) * float(mo.smooth((f - 2181) / 10)), end="stand", arms=0)
    a.tweak(2184, {"arms": (70, 70, 0), "elbows": 14, "torso": (4, 0, 0)}, 5, "pop")
    a.tweak(2199, {"body": (0, -0.10, -0.14), "hips": (-4, 0, 0), "torso": (26, 0, 0), "head": (-16, 0, 0)}, 4, "slam")      # falls on his knees
    for s, x_ in (("L", 1), ("R", -1)):
        a.paw(s, 2204, at=(D[0] + 0.80 * x_, D[1] - 0.05, 1.05), space="world", move=6, style="pop", swivel=30)
    a.mood(2202, dict(blink=1.0, grin=1.0, brow_up=0.6, cheek_puff=0.2))
    for f in np.arange(2103, 2146, 6.5):
        C.cue(float(f), "heavy_step", (*way(f), 0), 0.6)
    C.cue(2100, "heavy_run", (x, y, 0), 0.7, until=2146)
    C.cue(2157, "land", (x, y, 0), 0.7)
    for f in (2186, 2191.5, 2197):
        C.cue(f, "heavy_step", (7.5, -15.5, 0), 0.6)
    C.cue(2199, "body_flop", (*q1, 0.3), 0.7)
    allow.add("foot_below", 2196, C.last, "on his knees in the snow of the drift", who="CHR_bramble")
    allow.add("foot_float", 2196, C.last, "on his knees in the snow of the drift", who="CHR_bramble")
    allow.add("foot_slide", 2198, C.last, "on his knees behind the drift, his feet are hidden by it", who="CHR_bramble")
    allow.add("overlap", 2184, C.last, "the pile", who="CHR_bramble")


# ================================================================== the pile
def fly(C, a, f0, f1, p1, up):
    """From where he is at f0 to a place in the pile."""
    p0 = a.base[a.i(f0)].copy()
    k = np.clip((a.F - f0) / (f1 - f0), 0, 1)
    top = max(p0[2], p1[2]) + up
    # parabola through both ends with its top at `top`
    h0, h1 = math.sqrt(top - p0[2]), math.sqrt(top - p1[2])
    km = h0 / (h0 + h1)
    z = top - (top - p0[2]) * ((k - km) / km) ** 2
    m = a.F >= f0
    a.base[m, :2] = (p0[:2] + (A(p1)[:2] - p0[:2]) * k[:, None])[m]
    a.base[m, 2] = z[m]
    a.air("LR", f0, a.last + 1)
    for w in ("foot_float", "foot_below", "foot_slide", "overlap"):
        allow.add(w, f0 - 2, C.last, "jumps into the pile", who=a.aid)


HAZEL = dict(brow_up=1.0, squint=0.0, wide=0.5)      # her eyes at the end of the pile: his cheek hides her mouth, the joy must be read from the eyes alone (00, 23 Dec)


def eyes_to(q, f0, move, target):
    """From f0 on, within `move` frames, only the EYES go to another place: a Track, or (yaw, pitch) in the head, degrees, + = its left, up. Head, neck and body stay with the last look.
    The lids follow by themselves (lib/lids.py)."""
    solve, u = q._look, mo.smooth((q.F - f0) / move)[:, None]

    def look():
        solve()
        M = q.W["head"] @ np.linalg.inv(q.B["head"]["rest"])
        eye = np.einsum("nij,j->ni", M, np.append(q.eye_mid, 1))[:, :3]
        a = q.gaze - eye
        if callable(target):
            b = np.array([target(f) for f in q.F]) - eye
        else:
            y, p = np.radians(target)
            b = np.einsum("nij,j->ni", M[:, :3, :3] / np.linalg.norm(M[:, :3, :3], axis=1, keepdims=True), (math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p))) * np.linalg.norm(a, axis=1)[:, None]
        la, lb = (np.linalg.norm(x, axis=1)[:, None] for x in (a, b))
        d = a / la * (1 - u) + b / lb * u
        q.gaze = np.where(u > 0, eye + d / np.linalg.norm(d, axis=1)[:, None] * (la * (1 - u) + lb * u), q.gaze)
    q._look = look


def late_face(q, f0, move, to):
    """From f0 on, within `move` frames, these shapes (both sides) go to these values, over the lid rule. Everything before f0 stays as it is."""
    write, u = q._write_face, mo.smooth((q.F - f0) / move)

    def after(first, a):
        write(first, a)
        for o in anim.face_meshes(q.rig):
            sk = o.data.shape_keys
            for b in sk.key_blocks:
                n = b.name.rsplit(".", 1)[0]
                if n in to:
                    path = f'key_blocks["{b.name}"].value'
                    old = np.array([anim.evaluate(sk, path, first + i, default=b.value) for i in range(len(u) - a)])
                    anim.bake(sk, path, 0, first, old + (to[n] - old) * u[a:])
    q._write_face = after


def pile(C, a):
    H = en.bones_in_world(C.hero, ["head"], 2160, C.last)["head"] if C.hero is not None else (lambda f: D + (0, 0, 1.0))
    if "CHR_pip" in a:
        p = a["CHR_pip"]
        s, e = p.base[0][:2].copy(), A((6.55, -17.1))
        p.look(2174, (*D[:2], 1.0), head=0.8)
        en.go(p, 2170, 2178, lambda f: tuple(s + (e - s) * float(mo.smooth((f - 2170) / 8.0))), gait="run", cycle=7, face=float(p.yaw[0]) + (-(float(p.yaw[0]) % 360) + 40), end="stand")
        top = H(2186) + (0, 0, 0.42)
        fly(C, p, 2179, 2186, tuple(top), 0.38)
        n = p.F >= 2186
        p.base[n] = np.array([H(f) + (0, 0, 0.42) for f in p.F[n]])
        p.yaw[:] = p.yaw + (-p.yaw[p.i(2180)]) * mo.smooth((p.F - 2179) / 6)      # turns in the air: faces us
        p.tweak(2179, {"arms": (10, 120, 0), "elbows": 6, "legs": (-20, 20, 0), "knees": 40, "torso": (-14, 0, 0)}, 3, "snap")
        p.tweak(2186, {"legs": (76, 28, 0), "knees": 66, "torso": (16, 0, 0), "body": (0, 0, -0.10)}, 2, "slam")
        for q, x in (("L", 1), ("R", -1)):                      # an ear in each arm
            p.paw(q, 2187, at=lambda f, x=x: H(f) + (0.20 * x, -0.04, 0.40), space="world", move=3)
        p.look(2189, C.lens, head=0.7)
        p.mood(2186, "delighted", move=2)
        en.act(p, "laugh", 2192, C.last + 2)
    for k, f in (("CHR_penguin_A", 2190), ("CHR_penguin_B", 2193), ("CHR_penguin_C", 2197), ("CHR_hazel", 2196)):
        if k not in a:
            continue
        q = a[k]
        dx, dy = DX[k]
        s = q.base[0][:2].copy()
        side = 1 if dx > 0 else -1
        e = D[:2] + A({"CHR_penguin_A": (-1.62, 0.83), "CHR_penguin_B": (-1.82, 0.20), "CHR_penguin_C": (-2.05, 0.92), "CHR_hazel": (1.60, 0.45)}[k])      # they jump from the foot of the drift: under 12 cm of snow
        t1 = f - 8
        t0 = t1 - int(6 + np.linalg.norm(e - s) / (0.16 if k == "CHR_hazel" else 0.11))
        t0 = max(t0, 2179 if k == "CHR_hazel" else 2172)       # Hazel holds her breath until the thumb is up
        to = math.degrees(W.yaw_to(e, D[:2]))
        y0 = float(q.yaw[0])
        to = y0 + ((to - y0 + 180) % 360 - 180)
        way = lambda x, s=s, e=e, t0=t0, t1=t1: tuple(s + (e - s) * float(mo.smooth((x - t0) / (t1 - t0))))
        face = lambda x, y0=y0, to=to, t0=t0: y0 + (to - y0) * float(mo.smooth((x - t0) / 7))
        if k == "CHR_hazel":
            en.go(q, t0, t1, way, gait="run", cycle=9, face=face, end="stand")
        else:
            en.hop_along(q, t0, t1, way, every=5.0, face=face, end="stand", height=1.5)
        fly(C, q, f - 7, f, (*(D[:2] + (dx, dy)), heap(dx, dy) - 0.10), 0.34)
        q.tweak(f - 7, {"arms": (30, 104, 0), "elbows": 8, "torso": (-10, 0, 0)}, 3, "snap")
        yaw_in = math.degrees(W.yaw_to(D[:2] + (dx, dy), D[:2]))
        end = to + (((-side * 28 if k != "CHR_penguin_C" else 20) - to + 180) % 360 - 180)
        q.yaw[:] = q.yaw + (end - to) * mo.smooth((q.F - f + 7) / 8)
        q.tweak(f, {"arms": (74, 30, 0), "elbows": 50, "torso": (12, 0, 0), "legs": (20, 10, 0), "knees": 30, "body": (0, 0, -0.04)}, 3, "slam")
        q.lean(f + 1, forward=6, left=(10 if dx < 0 else -10) * (1 if abs(end) < 90 else -1), move=4)
        if k == "CHR_hazel":                                    # shut on the landing, not after it: the last six frames belong to her open eyes
            q.blink(f)
            q.eyes_open(f + 5, C.last)
        q.look(f + 2, lambda x: H(x) + (0, 0, 0.1), head=0.7)
        q.mood(f - 5, "delighted")
        C.cue(f, "snow_flop", (*(D[:2] + (dx, dy)), 0.7), 0.4)
    for k, to in (("CHR_penguin_B", (-12, 21)), ("CHR_penguin_C", (-10, 21))):      # his face is 55 to 95 degrees beside their beaks, an eye goes 34: only white was seen. Now up on his side, with the pupils open to us (00, 23 Dec)
        if k in a:
            eyes_to(a[k], 2198, 4, to)
            late_face(a[k], 2198, 4, dict(brow_up=1.0, squint=0.0, wide=0.9))
    if "CHR_hazel" in a:
        h = a["CHR_hazel"]
        eyes_to(h, 2198, 4, en.bones_in_world(C.hero, ["eye.L"], 2160, C.last)["eye.L"] if C.hero is not None else H)      # into his near eye: the middle of his head lies behind his cheek, and that look down past him was sly
        late_face(h, 2199, 5, HAZEL)
        late_face(h, 2204, 4, dict(wide=0.9))                   # his head comes up, her eyes go up with it: the lid stays at the edge of the iris
        for s in "LR":
            h.paw(s, 2199, at=lambda f, s=s: H(f) + (0.12, 0.02 if s == "L" else -0.14, -0.28), space="world", move=4)


def run_in(C, a):
    """The others come from both sides and stop round the drift, never between us and him."""
    for n, (k, to) in enumerate(RUN_IN.items()):
        if k not in a:
            continue
        q = a[k]
        i0 = q.i(2176)
        s, e = q.base[i0][:2].copy(), A(to)
        L = float(np.linalg.norm(e - s))
        f0 = 2182 + 2.2 * n % 11
        f1 = min(C.last + 2, f0 + 5 + L / (0.15 * max(q.h, 0.7) ** 0.4))
        y0 = float(q.yaw[i0])
        y1 = y0 + ((math.degrees(W.yaw_to(e, D[:2])) - y0 + 180) % 360 - 180)
        en.go(q, f0, f1, lambda f, s=s, e=e, f0=f0, f1=f1: tuple(s + (e - s) * float(mo.smooth((f - f0) / (f1 - f0)))), gait="run", cycle=(11, 13, 12)[n % 3] * max(0.7, q.h ** 0.4), face=lambda f, y0=y0, y1=y1, f0=f0: y0 + (y1 - y0) * float(mo.smooth((f - f0) / 9)), end="stand" if f1 < C.last else "moving", arms=0.3)
        q.tweak(f0 + 3, {"arm.L": (20, 100, 0), "elbow.L": 20, "arm.R": (30, 70, 0), "elbow.R": 50, "grips": 0.6}, 5, "pop")
        if f1 < C.last - 8:
            en.act(q, ("laugh", "clap", "cheer")[n % 3], f1 + 1, C.last + 2)
