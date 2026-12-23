"""Builds shared/crowds.blend + shared/crowds.json: joined groups of 10-40 people doing something together.
python tools/ws.py cpu -- blender -b --factory-startup --python flight/people/build_crowds.py [-- only=market,queue out=path]
Every module is ONE object: loose points carry the people (kind, action, place, heading or a walk), faces are the props, the node group CRD_Module joins them."""
import bpy, os, sys, json, math, time, zlib, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [H, os.path.join(ROOT, "lib")]
import wscommon as ws
from cast import h
from props import *
arg = dict(a.split("=", 1) for a in sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else {}
only = arg["only"].split(",") if arg.get("only") else None; out = arg.get("out", "shared/crowds.blend"); T0 = time.time()
ws.fresh(); bpy.context.preferences.filepaths.save_version = 0
META = json.load(open(os.path.join(ROOT, "shared", "people.json"))); K, PP = META["kinds"], META["people"]; LIB = os.path.join(ROOT, "shared", "people.blend"); SLOTS = 12
ACTS = sorted({a for k in K.values() for a in k}); pid = lambda n: n[4:].rsplit("_", 3)[0]
FALL = dict(cheer=("wave", "talk"), wave=("talk", "stand"), phone=("stand",), photo=("wave", "stand"), talk=("stand",), work=("talk", "stand"), squat=("sit", "stoop", "stand"), stoop=("stand",), sit=("squat", "stand"), dance=("cheer", "jump", "talk"), lie=("sit", "stand"), run=("walk",), carry=("walk",), brollywalk=("walk",), brolly=("stand",), jump=("dance", "cheer"))

class People:
    def __init__(s, kind, rng): s.kind, s.rng, s.rows, s.keys, s.slots, s.last = kind, rng, [], [], [], None
    def add(s, act, x, y, deg=0., z=0., keys=None, kind=None, only=None, jit=8.):
        R = s.rng; kind = kind or s.kind
        while act not in K[kind]: act = next((a for a in FALL.get(act, ("stand",)) if a in K[kind]), "stand")
        names = K[kind][act]["1"]; pool = [i for i, n in enumerate(names) if not only or pid(n) in only] or list(range(len(names)))
        if kind == "br" and not only: pool = [i for i in pool if pid(names[i]) not in ("br_bikini", "br_trunks")] or pool      # swimwear stays on the beach
        for _ in range(6):
            j = int(R.choice(pool))
            if pid(names[j]) != s.last: break
        s.last = pid(names[j]); size = float(np.clip(R.normal(1, .025), .93, 1.06)); k = None
        if keys is not None: v = PP[pid(names[j])]["actions"][act]["speed"] * size; k = np.asarray(keys(v) if callable(keys) else keys, np.float32); x, y, z = map(float, k[0])
        sl = (kind, act, keys is not None)
        if sl not in s.slots: s.slots.append(sl)
        s.rows.append((x, y, z, -math.radians(deg + R.uniform(-jit, jit)), size, j, s.slots.index(sl))); s.keys.append(k)
    def lane(s, a, b, act="walk", **kw):
        """There and back between a and b, whole trips in 60 s."""
        a, b = np.array(a, float), np.array(b, float); T = np.linalg.norm(b - a); ph = s.rng.uniform(0, 2)
        def keys(v):
            n = max(1, round(60 * v / (2 * T))); L = 60 * v / (2 * n); c = (a + b) / 2; d = (b - a) / T; u = (np.arange(63) / 60 * 2 * n + ph) % 2; u = np.where(u > 1, 2 - u, u); return [(*(c + d * (q - .5) * L), 0.) for q in u]
        s.add(act, 0, 0, keys=keys, **kw)
    def roam(s, x, y, rx, ry, act="run", **kw):
        """Closed curve round a home spot: runners who never stand still."""
        R = s.rng; n, m = R.integers(3, 6), R.integers(3, 6); p, q = R.uniform(0, 6.28, 2)
        s.add(act, 0, 0, keys=[(x + rx * math.sin(n * t + p) + rx * .2 * math.sin((n + m) * t), y + ry * math.sin(m * t + q), 0.) for t in np.arange(63) / 60 * 2 * np.pi], **kw)

CANOPY = dict(jp=[("9c2b27", "d8d4cb"), ("26304a", "d8d4cb"), ("c9a14a", "c9a14a")], eg=[("a8803f", "8a6a3a"), ("3b5f80", "3b5f80"), ("8a3a2a", "cdb98d"), ("b9ab8c", "b9ab8c")], is_=[("c9ccd0", "c9ccd0"), ("2c5c78", "c9ccd0"), ("a52a24", "c9ccd0")],
    br=[("2d7a4a", "e3c04a"), ("256b8a", "d8d4cb"), ("c2552e", "d8d4cb"), ("e3c04a", "d8d4cb")], us=[("d8d4cb", "d8d4cb"), ("37573f", "d8d4cb"), ("2a3e60", "d8d4cb"), ("9c2b27", "d8d4cb")], au=[("d8d4cb", "d8d4cb"), ("2f6f70", "d8d4cb"), ("c08a2a", "d8d4cb")],
    **{"in": [("d8791c", "b0245a"), ("1f5f9a", "1f5f9a"), ("c9a637", "8c2f1c"), ("2d7a5a", "d8c27a")]}, ke=[("9a2016", "26272a"), ("1f5f9a", "1f5f9a"), ("7a6a4a", "7a6a4a"), ("a34a1c", "d0a23a")])
FRUIT = [("c8641c", .45), ("a8241c", .4), ("5f8a2a", .55), ("d0a82a", .5), ("4a2238", .4), ("7a9a4a", .6), ("b9925a", .8), ("8a3a1c", .6), ("d8cba8", .7), ("3f6a2a", .7), ("c9482a", .45)]
pal = lambda k: [tuple(h(c) for c in p) for p in CANOPY.get("is_" if k == "is" else "jp" if k == "jp_farm" else "us" if k == "ke_safari" else k, CANOPY["us"])]
CLOTHS = [h(c) for c in ("b0245a", "d2691e", "1f7f86", "c9a637", "6a2c84", "9a2016", "2c5c78", "d8d4cb", "3f6a3a")]

def stall(P, x, y, deg, kind, lod, seed):
    R = np.random.default_rng(seed); end = R.random(2); c = pal(kind)[R.integers(len(pal(kind)))]; P.at(x, y, 0, deg); w, d, t = 2.5, .95, .82; wood = P.tint(WOOD); hf, hb = R.uniform(2.05, 2.25), R.uniform(2.35, 2.6)
    P.box((0, 0, t), (w, d, .04), wood); P.sheet(lambda u, v: ((u - .5) * w, -d / 2 - .01 + .025 * math.sin(u * 19) * v, t - v * (t - .06)), 10 if lod == 1 else 2, 2 if lod == 1 else 1, [P.tint(c[1])])
    for u in (-1, 1):
        for v, q in ((-.62, hf), (.72, hb)): P.tube((u * (w / 2 + .06), v, 0), (u * (w / 2 + .06), v, q), .022, METAL if kind in ("us", "au", "is") else WOOD2)
    sg = R.uniform(.04, .14); nstr = 10 if c[0] != c[1] else 1; F = lambda u, v: ((u - .5) * (w + .5), -1.15 + v * 2.1, hf - .16 + (hb - hf + .1) * v - sg * 4 * u * (1 - u) * 4 * v * (1 - v) + .015 * math.sin(u * 23))
    P.sheet(F, 10 if lod == 1 else (10 if nstr > 1 else 2), 5 if lod == 1 else 1, [P.tint(c[i % 2], .05) for i in range(nstr)]); P.sheet(lambda u, v: (F(u, 0)[0], -1.15 - .03 * v, F(u, 0)[2] - v * (.2 + .05 * abs(math.sin(u * w * 6)))), 20 if lod == 1 else nstr, 1, [P.tint(c[i % 2], .05) for i in range(nstr)])
    typ = R.choice(["fruit", "fruit", "cloth", "pots", "spice"] if kind in ("in", "eg", "ke") else ["fruit", "fruit", "bread", "fish"] if kind in ("jp", "is") else ["fruit", "fruit", "bread", "cloth"])
    if typ == "cloth":
        for i in range(6):
            for j in range(R.integers(2, 6)): P.box((-1.02 + i * .4, .05 + R.uniform(-.05, .05), t + .05 + j * .055), (.34, .5, .05), P.tint(CLOTHS[R.integers(len(CLOTHS))]), R.uniform(-.08, .08), rough=.9)
        for i in range(4 if lod == 1 else 2): u = -.95 + i * .6 * (1 if lod == 1 else 2); P.sheet(lambda a, b: (u + (a - .5) * .5, .7 + .03 * math.sin(a * 14), hb - .25 - b * 1.1), 6 if lod == 1 else 1, 1, [P.tint(CLOTHS[R.integers(len(CLOTHS))])])
    elif typ == "pots":
        for i in range(9 if lod == 1 else 5): P.ball((-1.05 + i * (.26 if lod == 1 else .5), R.uniform(-.2, .25), t + .14), R.uniform(.1, .16), P.tint(CLAY, .3), (9, 5) if lod == 1 else (5, 3), 1.1, .7)
        for i in range(4): P.ball((-.9 + i * .6, -.85, .2), .22, P.tint(CLAY, .3), (9, 5) if lod == 1 else (5, 3), 1.05, .7)
    elif typ == "spice":
        for i in range(6): P.tube((-1.03 + i * .41, 0, t + .02), (-1.03 + i * .41, 0, t + .2), .17, P.tint(SACK), .19, n=8 if lod == 1 else 5); P.tube((-1.03 + i * .41, 0, t + .19), (-1.03 + i * .41, 0, t + .36), .17, P.tint(h(["b5651d", "8c1c10", "c9a01c", "5a3a1c", "6a7a2a", "d8b890"][i])), .02, n=8 if lod == 1 else 5, rough=.95)
    else:
        g = dict(bread=[("a8703a", .8), ("8a5228", .8)], fish=[("8f9aa0", .25), ("a87a6a", .3), ("d0d4d8", .3)]).get(typ, FRUIT)
        for i in range(4):
            for j in range(2): q = g[R.integers(len(g))]; lod == 2 and j or P.crate((-.93 + i * .62, (-.24 + j * .46) if lod == 1 else 0, t + .03 + j * .06), .56, .42 if lod == 1 else .85, .11, wood, (h(q[0]), q[1]))
    for i in range(3): q = FRUIT[R.integers(len(FRUIT))]; P.crate((-1. + i * .75, 1.75, 0), .6, .42, .28, P.tint(WOOD), (h(q[0]), q[1])); 
    if lod == 1 and end[0] < .6: P.box((.5, .15, t + .16), (.18, .2, .26), METAL, rough=.35); P.tube((.5, .15, t + .3), (.5, .15, t + .32), .13, STEEL, n=9, rough=.25)
    if end[1] < .6: P.umbrella(1.9, 1.6, 1.0, 2.2, [c[0], c[1]]) if kind in ("in", "ke", "br") else P.sack(1.7, 1.5)

def goods_cloth(P, x, y, deg, lod, seed):
    R = np.random.default_rng(seed); P.at(x, y, 0, deg); c = CLOTHS[R.integers(len(CLOTHS))]; P.sheet(lambda u, v: ((u - .5) * 2.2, (v - .5) * 1.5, .02 + .012 * math.sin(u * 17 + v * 9)), 6 if lod == 1 else 1, 4 if lod == 1 else 1, [P.tint(c)])
    for i in range(5):
        for j in range(2): q = FRUIT[R.integers(len(FRUIT))]; P.basket(-.85 + i * .42, -.38 + j * .55, .19, .13, P.tint(h(q[0]), .2)) if R.random() < .55 else P.heap((-.85 + i * .42, -.38 + j * .55, .03), .34, .34, .15, h(q[0]), 10, .045, q[1])

# ---------- the groups. +Y is "forward"; the origin is the middle on the ground unless the note says otherwise ----------
def market(P, G, kind, v, lod):
    R = G.rng; ground = kind in ("ke", "in", "eg")
    for s in (-1, 1):
        for i in range(4):
            y = -4.65 + i * 3.1; low = ground and (i + v + (s > 0)) % 3 == 0; dg = 90 if s < 0 else -90; dg = -dg              # stall front looks at the aisle
            if low: goods_cloth(P, s * 2.7, y, dg, lod, int(R.integers(1 << 30))); G.add("squat", s * 3.75, y + R.uniform(-.4, .4), -90 * s)
            else: stall(P, s * 3.0, y, dg, kind, lod, int(R.integers(1 << 30))); G.add(R.choice(["work", "talk", "stand"]), s * 3.95, y + R.uniform(-.5, .5), -90 * s)
            for _ in range(R.integers(1, 4)): G.add(R.choice(["stand", "talk", "stand", "stoop" if low else "phone"]), s * R.uniform(1.55, 1.95), y + R.uniform(-1.15, 1.15), 90 * s, jit=25)
    for i in range(7): x = R.uniform(-.95, .95); G.lane((x, -6.6), (x + R.uniform(-.3, .3), 6.6), "carry" if i % 3 == 1 else "walk")

def queue(P, G, kind, v, lod):
    R = G.rng; n = 16 + 2 * v; P.at(.9, 1.2); P.tube((0, 0, 0), (0, 0, 2.6), .035, METAL); P.box((0, 0, 2.45), (.5, .03, .5), h(["2a5fa8", "9c2b27", "c08a2a", "37573f"][v % 4]), rough=.4); P.at(-1.1, 1.); P.tube((0, 0, 0), (0, 0, .85), .22, P.tint(h("4a5a4a")), n=9)
    y = 0.; pal2 = [h(c) for c in ("26272a", "7a2f22", "2d4a5e", "a8956f", "5b5f3d")]
    if v % 2 == 0:
        for i in range(n):
            x = .28 * math.sin(i * .7 + v) + R.uniform(-.12, .12); G.add(R.choice(["stand", "phone", "stand", "talk"]), x, -y, R.choice([0, 0, 0, 150]) if i % 5 == 4 else 0, jit=22)
            if R.random() < .3: P.at(x + .42, -y - .1); P.bag(0, 0, pal2[R.integers(5)], R.random() < .4)
            if R.random() < .22: G.add("talk", x + .75, -y - .1, -80)
            y += R.uniform(.62, .95)
    else:                                                   # folded queue between ropes
        for r in range(3):
            for i in range(n // 3): G.add(R.choice(["stand", "phone", "stand", "talk"]), (-2.2 + i * .78) * (1 if r % 2 == 0 else -1) + R.uniform(-.1, .1), -r * 1.15, 90 if r % 2 else -90, jit=25)
        for r in range(4):
            for i in range(4):
                P.at(-2.9 + i * 1.95, .55 - r * 1.15); P.tube((0, 0, 0), (0, 0, .95), .025, STEEL, rough=.25); P.tube((0, 0, 0), (0, 0, .03), .16, METAL, n=9)
                if i < 3: a, b = (0, 0, .9), (.975, 0, .74); P.tube(a, b, .014, h("7a1a1a"), caps=False); P.tube(b, (1.95, 0, .9), .014, h("7a1a1a"), caps=False)
    for i in range(3): G.lane((R.uniform(1.6, 2.6), -9), (R.uniform(1.6, 2.6), 3))

def ball_keys(R, L, W, spots):
    """The ball rolls ahead of one player for a while, then goes over to another."""
    k = []; c = R.integers(len(spots)); f = 0
    while len(k) < 63:
        hold = R.integers(1, 4)
        for _ in range(hold): p = spots[c][len(k) % 63]; q = spots[c][(len(k) + 1) % 63]; d = np.array(q) - np.array(p); k.append((p[0] + d[0] * .45, p[1] + d[1] * .45, .11))
        o = [i for i in range(len(spots)) if i != c]; w = np.array([1 / (4 + math.dist(spots[i][len(k) % 63][:2], k[-1][:2])) for i in o]); c = o[R.choice(len(o), p=w / w.sum())]
        if math.dist(spots[c][len(k) % 63][:2], k[-1][:2]) > 14: k.append(tuple((np.array(k[-1]) + np.array(spots[c][(len(k) + 1) % 63])) / 2)[:2] + (R.uniform(.5, 3.),))
    k = k[:60]; return k + k[:3]

def lines(P, L, W, full):
    c = h("d8d6cc"); w = .12 if P.lod == 1 else .2; P.at(0, 0); hw, hl = W / 2, L / 2
    for a, b in (((-hw, -hl), (hw, -hl)), ((-hw, hl), (hw, hl)), ((-hw, -hl), (-hw, hl)), ((hw, -hl), (hw, hl)), ((-hw, 0), (hw, 0))): P.line(a, b, w, c)
    P.circle(0, 0, 9.15 if full else 4, w, c)
    for s in (-1, 1):
        for bw, bd in (((20.16, 16.5), (9.16, 5.5)) if full else ((11, 5.5),)):
            for a, b in (((-bw, hl), (-bw, hl - bd)), ((bw, hl), (bw, hl - bd)), ((-bw, hl - bd), (bw, hl - bd))): P.line((a[0], a[1] * s), (b[0], b[1] * s), w, c)

def match(P, G, kind, v, lod, full=False):
    R = G.rng; L, W = (105., 68.) if full else (44., 28.); teams = [("team_yel", "team_blue"), ("team_red", "team_white"), ("team_yel", "team_red"), ("team_white", "team_blue")][v % 4]; lines(P, L, W, full)
    for s in (-1, 1): P.goal(0, s * L / 2, 0 if s < 0 else 180, *((7.32, 2.44, 1.9) if full else (5., 2., 1.2)))
    form = [(-.36, .36), (-.13, .38), (.13, .38), (.36, .36), (-.3, .16), (0, .2), (.3, .16), (-.2, -.06), (.2, -.06), (0, -.1)] if full else [(-.25, .3), (.25, .3), (0, .12), (-.28, -.08), (.28, -.06)]; keep = len(G.rows)
    for s, t in zip((-1, 1), teams):
        G.add("stand", R.uniform(-1, 1), s * (L / 2 - 1.5), 0 if s < 0 else 180, kind="team", only=[t], jit=20)
        for x, y in form: G.roam(x * W * s, y * L * s, W * (.12 if full else .16), L * (.09 if full else .11), kind="team", only=[t])
    sp = [G.keys[i] for i in range(keep, len(G.rows)) if G.keys[i] is not None]; G.ball = ball_keys(R, L, W, [[tuple(map(float, q)) for q in k] for k in sp]); G.roam(3, 0, 6, L * .12, kind="team", only=["team_blue"])
    n = 12 if full else 14
    for i in range(n): s = R.choice([-1, 1]); G.add(R.choice(["cheer", "stand", "talk", "wave", "sit" if full else "stand"]), s * (W / 2 + R.uniform(1.2, 3)), R.uniform(-.42, .42) * L, -90 * s, jit=25)
    if not full:
        for i in range(4): P.at(W / 2 + 3.4, -8 + i * 3); P.box((0, 0, .43), (.4, 2.4, .05), P.tint(WOOD)); P.box((0, -.9, .2), (.3, .06, .4), WOOD2); P.box((0, .9, .2), (.3, .06, .4), WOOD2); P.at(-W / 2 - 1.8, -9 + i * 5.); P.bag(0, 0, P.tint(CLOTHS[R.integers(9)]))

def stadium(P, G, kind, v, lod): match(P, G, kind, v, lod, True)

def cricket(P, G, kind, v, lod):
    R = G.rng; P.at(0, 0); P.add([(-1.5, -11, .015), (1.5, -11, .015), (1.5, 11, .015), (-1.5, 11, .015)], [(0, 1, 2, 3)], h("b39a6a"), rough=.95); c = h("d8d6cc")
    for s in (-1, 1):
        P.at(0, s * 10.06)
        for u in (-.11, 0, .11): P.tube((u, 0, 0), (u, 0, .72), .019, h("c9a468"))
        P.line((-1.3, -s * 1.2), (1.3, -s * 1.2), .05, c, .02); P.line((-1.3, 0), (1.3, 0), .05, c, .02)
    P.at(0, 0); P.circle(0, 0, 30, .3, c, 48); T = [["team_white"], ["team_blue"], ["team_yel"]][v % 3]; B = [["team_white"], ["team_red"], ["team_red"]][v % 3]
    for s, x in ((1, -.5), (-1, 1.3)): G.add("stand", x, s * 8.9, 90, kind="team", only=B); P.at(x + .35, s * 8.9 - .15); P.box((0, 0, .45), (.05, .11, .85), h("c9a468"), .3, .25)
    G.lane((.7, -26), (.7, -10.8), "run", kind="team", only=T); G.add("stoop", 0, 14, 180, kind=kind); G.add("stand", -1.8, -12.3, 0, kind=kind); G.add("stand", 13, 9, -90, kind=kind)
    for x, y in ((4, 15), (-11, 12), (13, 2), (-14, -6), (12, -13), (-22, 14), (24, -4), (-5, -24), (17, 21)): G.add("stand", x + R.uniform(-2, 2), y + R.uniform(-2, 2), math.degrees(math.atan2(-x, 9 - y)), kind="team", only=T, jit=15)
    for i in range(14): a = R.uniform(-1., 1.) + (0 if i % 2 else 3.14); r = R.uniform(31.5, 33.5); G.add(R.choice(["cheer", "squat", "stand", "talk", "wave"]), r * math.cos(a), r * math.sin(a), math.degrees(math.atan2(-math.cos(a), -math.sin(a))), jit=20)

def baseball(P, G, kind, v, lod):
    """Home plate at (0, -24), centre field towards +Y."""
    R = G.rng; o = np.array((0, -24.)); q = 27.43 / math.sqrt(2); bases = [o, o + (q, q), o + (0, 2 * q), o + (-q, q)]; dirt = h("7a5236"); P.at(0, 0)
    t = np.radians(np.linspace(45, 135, 22)); arc = [(29 * math.cos(a), -24 + 18.4 + 29 * math.sin(a) - 0, .012) for a in t]; inner = [(b[0] * .8, (b[1] + 24 - q) * .8 - 24 + q, .012) for b in (bases[1], bases[2], bases[3])]
    ring = [(o[0], o[1] - 3, .012)] + [(q + 4.5, q - 24 - 3.2, .012)] + arc + [(-q - 4.5, q - 24 - 3.2, .012)]; P.add(ring + [(0, q - 24, .012)], [(i, (i + 1) % len(ring), len(ring)) for i in range(len(ring))], dirt, rough=.95)
    g = h("3f5a26"); I = [(0, -24 + 4, .02), (q - 4, q - 24, .02), (0, 2 * q - 24 - 4, .02), (-q + 4, q - 24, .02)]; P.add(I, [(0, 1, 2, 3)], g, rough=.95); P.ball((0, -24 + 18.44, -.6), 2.6, dirt, (14, 6), .33, .95)
    for b in bases: P.box((b[0], b[1], .05), (.42, .42, .09), h("dedbd2"), .785)
    for s in (-1, 1): P.line((0, -24), (s * 66, 42), .12, h("d8d6cc"), .025)
    T, B = [(["team_white"], ["team_blue"]), (["team_white"], ["team_red"])][v % 2]
    G.add("stand", 0, -5.6, 180, .22, kind="team", only=T); G.add("squat", 0, -25.6, 0, kind="in" if "squat" not in K[kind] else kind, only=["in_shirt"] if "squat" not in K[kind] else None); G.add("stand", -.95, -24, 90, kind="team", only=B); G.add("stand", .2, -27, 0)
    P.at(-.6, -23.8); P.tube((0, 0, 1.2), (-.35, -.35, 2.), .03, h("b98f56"), .018)
    for x, y in ((18, -1), (9, 11), (-9, 11), (-18, -1), (-26, 34), (0, 44), (27, 33)): G.add("stand", x, y, math.degrees(math.atan2(-x, -24 - y)), kind="team", only=T, jit=15)
    G.lane((3, -22), (18, -6), "run", kind="team", only=B)
    for s in (-1, 1):
        P.at(s * 17, -21, 0, s * 45); P.box((0, 0, .43), (7, .4, .06), P.tint(WOOD)); P.box((0, .9, 1.3), (8, .1, 2.6), h("4a5a4a")); P.box((0, .1, 2.6), (8, 2., .08), h("37573f"))
        for i in range(6): a = math.radians(-s * 45); u = -2.8 + i * 1.1; G.add("sit" if i % 3 else "cheer", s * 17 + u * math.cos(a), -21 + u * math.sin(a), 180 + s * 45, kind=kind)
    P.at(0, -31)
    for i in range(-5, 6): P.tube((i * 1.6, -abs(i) * -.25, 0), (i * 1.6, abs(i) * .25, 5), .04, METAL)
    for k in range(4 if lod == 2 else 12): z = 5 / (4 if lod == 2 else 12) * (k + 1); [P.tube((i * 1.6, abs(i) * .25, z), ((i + 1) * 1.6, abs(i + 1) * .25, z), .008, METAL, n=3, caps=False) for i in range(-5, 5)]

def beach(P, G, kind, v, lod):
    """Sea towards -Y. 26 x 16 m."""
    R = G.rng; C = [("9c2b27", "d8d4cb"), ("256b8a", "d8d4cb"), ("e3c04a", "2d7a4a"), ("c2552e", "e3c04a"), ("2f6f70", "d8d4cb"), ("c27d8c", "d8d4cb"), ("e3c04a", "e3c04a")]; bw = dict(kind="br", only=["br_bikini", "br_trunks", "br_tank"])
    for i in range(7):
        x, y = -11 + i * 3.6 + R.uniform(-.6, .6), 2.8 + 2.6 * (i % 2) + R.uniform(-.7, .7); c = C[R.integers(len(C))]; P.at(x, y); P.umbrella(0, 0, R.uniform(.95, 1.25), 2.15, [h(c[0]), h(c[1])], .16)
        for k in range(R.integers(1, 4)):
            dx, dy, a = (k - 1) * 1.15 + .4, -1.1 + R.uniform(-.3, .3), R.uniform(-15, 15); P.at(x + dx, y + dy, 0, a); t = CLOTHS[R.integers(len(CLOTHS))]
            if R.random() < .6: P.sheet(lambda u, w: ((u - .5) * .95, (w - .5) * 1.95, .025 + .012 * math.sin(w * 15 + u * 7)), 5, 4 if lod == 1 else 1, [t, P.tint(h("d8d4cb")), t, P.tint(h("d8d4cb")), t]); G.add("lie", x + dx, y + dy, 180 + a, .03, jit=4, **bw)
            else:
                P.sheet(lambda u, w: ((u - .5) * .55, .22 - .5 * w if w < .55 else -.055 - (w - .55) * .55, .42 if w < .55 else .42 + (w - .55) * 1.1), 3, 6 if lod == 1 else 2, [t]); [P.tube((q * .28, .24, 0), (q * .28, -.3, .5), .014, STEEL) for q in (-1, 1)]; [P.tube((q * .28, -.3, 0), (q * .28, .24, .43), .014, STEEL) for q in (-1, 1)]
                G.add("sit", x + dx, y + dy, 180 + a, 0, jit=2, kind="br", only=["br_bikini", "br_trunks", "br_tank"])
        P.at(x - .6, y + .3); P.box((0, 0, .2), (.5, .32, .36), h(["b03028", "2a5fa8", "d8d4cb"][i % 3]), .3, rough=.35); P.box((0, 0, .4), (.52, .34, .05), h("d8d4cb"), .3, rough=.35)
        if R.random() < .7: P.at(x + 1.2, y + .5); P.bag(0, 0, P.tint(CLOTHS[R.integers(9)]))
    if v % 2 == 0:                                          # volleyball
        P.at(6.5, -3.2)
        for s in (-1, 1): P.tube((0, s * 3.4, 0), (0, s * 3.4, 2.45), .04, WOOD)
        for k in range(5 if lod == 1 else 2): z = 1.45 + k * (.24 if lod == 1 else .95); P.tube((0, -3.4, z), (0, 3.4, z), .012, h("26272a"), n=3, caps=False)
        for s in (-1, 1): [G.roam(6.5 + s * 3.2, -3.2 + q * 1.8, 1., 1.1, "run", kind="br", only=["br_trunks", "br_tank"]) for q in (-1, 1)]
        G.ball = [(6.5 + 3.4 * math.sin(t * math.pi / 2), -3.2 + 1.6 * math.sin(t * .5236 * 5), 1.6 + 2.2 * abs(math.cos(t * math.pi / 2))) for t in range(63)]
    else:
        for i in range(5 if kind == "au" else 0): P.at(4 + i * 1., 5.5, 0, 8 * i); P.sheet(lambda u, w: (.27 * (2 * u - 1) * math.sin(math.pi * min(1, .12 + w * .95)) ** .6, .1 * w, 2.3 * w - .1), 4, 8 if lod == 1 else 4, [P.tint(h(["d8d4cb", "e3c04a", "2f6f70", "b03028", "a7c4d0"][i]))], 0, .25)
        for i in range(5): G.roam(6 + R.uniform(-3, 3), -3 + R.uniform(-2, 2), 2.4, 1.8, "run", kind="br", only=["br_boy", "br_trunks"])
        G.ball = [(6 + 3 * math.sin(t * 2 * math.pi / 12), -3 + 2.2 * math.sin(t * 2 * math.pi / 7.5), .11) for t in range(63)]
    for i in range(5): y = -6.6 + R.uniform(-.8, .8); G.lane((-13, y), (13, y + R.uniform(-.5, .5)), R.choice(["walk", "walk", "run"]), **(bw if i % 3 else dict(only=None)))
    for i in range(4): x = R.uniform(-11, 2); y = R.uniform(-5, -1); G.add(R.choice(["talk", "stand", "wave"]), x, y, 180 * R.random(), jit=40, **bw); G.add("talk", x + .8, y + .2, 270 * R.random(), jit=40)

def field(P, G, kind, v, lod):
    """A line of workers moving along +Y through rows 1.2 m apart, baskets and heaps behind them. 22 x 12 m."""
    R = G.rng; crop = [h("6a7a2a"), h("a8893a"), h("b03a22"), h("8a6a3a")][v % 4]
    for i in range(12):
        x = -9.9 + i * 1.8 + R.uniform(-.2, .2); y = R.uniform(-1.6, 1.6); G.add(R.choice(["stoop", "stoop", "stoop", "squat", "stand"]), x, y, 0 if R.random() < .8 else 180, jit=25); P.at(x + .5, y - .3 + R.uniform(-.2, .2)); P.basket(0, 0, .24, .26, P.tint(crop, .25))
    for i in range(5): P.at(-9 + i * 4.4 + R.uniform(-1, 1), -4.2 + R.uniform(-.8, .8)); [P.sack(q * .5, R.uniform(-.2, .2)) for q in range(R.integers(1, 4))] if i % 2 else P.heap((0, 0, 0), 2.1, 1.5, .8, crop, 70, .075, .9)
    P.at(9, -4.6); P.box((0, 0, .55), (1.4, 2.2, .08), P.tint(WOOD)); [P.box((q * .7, 0, .75), (.05, 2.2, .35), P.tint(WOOD)) for q in (-1, 1)]; P.heap((0, 0, .6), 1.3, 2.1, .5, crop, 50, .075, .9)
    for q in (-1, 1): P.tube((q * .78 - .04, -.2, .45), (q * .78 + .04, -.2, .45), .45, WOOD2, n=14 if lod == 1 else 8)
    P.tube((-.4, 1.1, .5), (-.4, 2.7, .3), .035, WOOD2); P.tube((.4, 1.1, .5), (.4, 2.7, .3), .035, WOOD2)
    for i in range(4): x = R.uniform(-8, 8); G.lane((x, -4), (x + R.uniform(-1, 1), 1.5), "carry" if i % 2 else "walk")
    G.add("talk", 7.6, -4.2, 90); G.add("stand", 7.2, -5.2, 40)
    for i in range(2 if lod == 1 else 1): P.at(-10.6 + i * .3, -3); P.tube((0, 0, 0), (.25, .1, 1.5), .018, WOOD); P.box((.02, 0, .04), (.18, .05, .14), METAL)

def audience(P, G, kind, v, lod):
    """40 people in four loose curved rows, all looking at the point (0, 14)."""
    R = G.rng; P.at(0, 0); P.tube((0, 0, -.05), (0, 0, -.04), .02, DIRT, n=3)
    for r in range(4):
        for i in range(10): a = (i - 4.5 + .5 * (r % 2)) * .062 + R.uniform(-.012, .012); q = 13 + r * .95 + R.uniform(-.15, .15); G.add(R.choice(["cheer", "cheer", "wave", "photo", "stand", "talk"]), q * math.sin(a), 14 - q * math.cos(a), -math.degrees(a), jit=10)

def tribune(P, G, kind, v, lod):
    """Stand block for stadiums: 10 seats x 4 rows, 5.5 m wide, 3.4 m deep, rises 1.8 m towards -Y. Repeat every 5.5 m, next block at (0, -3.4, 1.8). Looks along +Y."""
    R = G.rng; c = h(["d0a82a", "2a5fa8", "b03028", "d8d4cb"][v % 4]); con = h("8f8b82")
    for r in range(4):
        y, z = -r * .85, r * .45 + .03; P.at(0, 0); P.box((0, y, z - .2), (5.5, .85, .4), P.tint(con, .04), rough=.9)
        for i in range(10):
            x = -2.475 + i * .55; P.box((x, y - .22, z + .41), (.44, .38, .04), P.tint(c, .06), rough=.45)
            if lod == 1: P.box((x, y - .4, z + .62), (.44, .04, .4), P.tint(c, .06), rough=.45); P.tube((x, y - .3, z), (x, y - .3, z + .4), .02, METAL)
            if R.random() < .93: a = R.choice(["sit", "sit", "sit", "cheer", "cheer", "wave", "stand"]); G.add(a, x, y - .2 if a == "sit" else y + .16, 0, z, jit=9)

def street(P, G, kind, v, lod):
    """Passers-by on a pavement or lane: 40 m along Y, 3.4 m wide."""
    R = G.rng; P.at(0, 0); P.tube((0, 0, -.05), (0, 0, -.04), .02, DIRT, n=3)
    for i in range(17): x = R.uniform(-1.5, 1.5); G.lane((x, -20), (np.clip(x + R.uniform(-.4, .4), -1.6, 1.6), 20), "carry" if i in (3, 11) else "brollywalk" if kind == "jp" and i % 4 == 0 else "walk")
    G.lane((1.2, -18), (1.2, 18), "run")
    for y in R.uniform(-17, 17, 3): s = R.choice([-1, 1]); G.add("talk", s * 1.35, y, -90 * s, jit=20); G.add("talk", s * .75, y + .5, 120 * s, jit=20); G.add(R.choice(["phone", "photo"]), -s * 1.5, y + 3, 90 * s, jit=30)

def plaza(P, G, kind, v, lod):
    """Talking groups, people crossing, children running, somebody taking a picture. 16 m round."""
    R = G.rng; P.at(0, 0); P.tube((0, 0, -.05), (0, 0, -.04), .02, DIRT, n=3); a0 = R.uniform(0, 6.28)
    for g in range(4):
        cx, cy = 5.2 * math.cos(a0 + g * 1.6), 5.2 * math.sin(a0 + g * 1.6); n = R.integers(3, 6); r = .55 + .1 * n; b0 = R.uniform(0, 6.28)
        for i in range(n): b = b0 + i / n * 6.283 + R.uniform(-.2, .2); G.add(R.choice(["talk", "talk", "stand", "wave"]), cx + r * math.cos(b), cy + r * math.sin(b), math.degrees(math.atan2(-math.cos(b), -math.sin(b))), jit=14)
        if R.random() < .5: P.at(cx + 1.6, cy); P.bag(0, 0, P.tint(CLOTHS[R.integers(9)]))
    G.add("photo", 1.2, -1.4, 200); G.add("wave", .6, -3.8, 20); G.add("stand", 1.3, -3.9, 15)
    for i in range(6): a = R.uniform(0, 3.14); d = R.uniform(-2.5, 2.5); c, s = math.cos(a), math.sin(a); G.lane((-8 * c - d * s, -8 * s + d * c), (8 * c - d * s, 8 * s + d * c))
    for i in range(3): G.roam(R.uniform(-2, 2), R.uniform(-2, 2), 2.6, 2.2, "run")

def cafe(P, G, kind, v, lod):
    """Tables in front of a cafe or tea house, 11 x 7 m, house on the +Y side."""
    R = G.rng; c = pal(kind)[v % len(pal(kind))]; top = P.tint(h(["8a6a48", "d8d4cb", "37573f"][v % 3]))
    for i in range(3):
        for j in range(2):
            x, y = -3.7 + i * 3.7 + R.uniform(-.2, .2), -1.8 + j * 3.1 + R.uniform(-.2, .2); P.at(x, y); P.table(0, 0, .42, .74, top); (P.umbrella(0, 0, 1.35, 2.45, [c[0], c[1]], .03) if (i + j + v) % 2 == 0 else None); n = R.integers(2, 5); b0 = R.uniform(0, 6.28)
            for q in range(4 if lod == 1 else n):
                b = b0 + q / max(n, 4) * 6.283; dg = math.degrees(math.atan2(-math.cos(b), -math.sin(b))); px, py = .82 * math.cos(b), .82 * math.sin(b); P.chair(px, py, dg, P.tint(WOOD2))
                if q < n: G.add("sit", x + px, y + py, dg, jit=3)
            if lod == 1:
                for q in range(n): b = b0 + q / max(n, 4) * 6.283; P.tube((.25 * math.cos(b), .25 * math.sin(b), .74), (.25 * math.cos(b), .25 * math.sin(b), .83), .035, h("dedbd2"), n=7, rough=.25)
    G.lane((-4.5, .05), (4.5, .05)); G.add("work", 4.6, 3., 180); G.add("talk", -5, -2.4, 60); G.add("talk", -4.6, -3.2, -20); G.lane((-6.5, -4.4), (6.5, -4.4)); G.lane((-6.5, -5), (6.5, -5))

def dance(P, G, kind, v, lod):
    """ke: Maasai jumping line with a singing half circle. Others: dancers in the middle of a clapping ring. 11 m round."""
    R = G.rng; P.at(0, 0); P.tube((0, 0, -.05), (0, 0, -.04), .02, DIRT, n=3)
    if kind == "ke":
        for i in range(9): G.add("jump", -3.4 + i * .85, 2 + .35 * math.sin(i), 180, jit=6)
        for i in range(18): a = math.radians(200 + i * 8.2 + R.uniform(-2, 2)); r = 4.4 + .9 * (i % 2); G.add(R.choice(["talk", "stand", "talk", "wave"]), r * math.cos(a), r * math.sin(a) + 1, math.degrees(math.atan2(-math.cos(a), -math.sin(a))), jit=10)
    else:
        for i in range(10): r, a = 2.3 * math.sqrt(R.random()), R.uniform(0, 6.28); G.add("dance", 1.1 * (i % 4 - 1.5) + R.uniform(-.25, .25), 1.2 * (i // 4 - 1) + R.uniform(-.2, .2), 360 * R.random())
        for i in range(24): a = i / 24 * 6.283 + R.uniform(-.06, .06); r = 4.3 + .7 * (i % 2); G.add(R.choice(["cheer", "wave", "talk", "photo", "stand"]), r * math.cos(a), r * math.sin(a), math.degrees(math.atan2(-math.cos(a), -math.sin(a))), jit=10)

ALL = ("jp", "eg", "is", "br", "us", "in", "au", "ke")
MODS = dict(market=(market, ALL, 3, (8.5, 14)), queue=(queue, ALL, 2, (6, 18)), match=(match, ALL, 2, (36, 46)), stadium=(stadium, ("br",), 1, (76, 109)), cricket=(cricket, ("in", "au"), 2, (68, 68)), baseball=(baseball, ("jp", "us"), 1, (70, 90)),
    beach=(beach, ("br", "au"), 4, (27, 16)), field=(field, ("jp_farm", "eg", "in", "ke", "br", "au", "us"), 3, (22, 12)), audience=(audience, ALL, 3, (9, 4)), tribune=(tribune, ("br", "in", "au", "us", "jp"), 4, (5.5, 3.4)), street=(street, ALL, 4, (3.4, 40)),
    plaza=(plaza, ALL + ("ke_safari",), 3, (16, 16)), cafe=(cafe, ("jp", "eg", "is", "br", "us", "in", "au", "ke_safari"), 2, (11, 10)), dance=(dance, ("ke", "br", "in"), 2, (11, 11)))

# ---------- node group ----------
def module_group(crowd):
    g = bpy.data.node_groups.new("CRD_Module", "GeometryNodeTree"); I = g.interface; N, L = g.nodes, g.links
    I.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); I.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for i in range(SLOTS): I.new_socket(f"C{i}", in_out="INPUT", socket_type="NodeSocketCollection"); I.new_socket(f"W{i}", in_out="INPUT", socket_type="NodeSocketBool")
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); at = N.new("GeometryNodeInputNamedAttribute"); at.data_type = "INT"; at.inputs[0].default_value = "grp"; J = N.new("GeometryNodeJoinGeometry")
    def sel(i):
        c = N.new("FunctionNodeCompare"); c.data_type = "INT"; c.operation = "EQUAL"; a = [s for s in c.inputs if s.type == "INT"]; L.new(at.outputs[0], a[0]); a[1].default_value = i; s = N.new("GeometryNodeSeparateGeometry"); s.domain = "POINT"; L.new(gi.outputs[0], s.inputs[0]); L.new(c.outputs[0], s.inputs[1]); return s.outputs[0]
    for i in range(SLOTS):
        n = N.new("GeometryNodeGroup"); n.node_tree = crowd; L.new(sel(i), n.inputs["Geometry"]); L.new(gi.outputs[f"C{i}"], n.inputs["People"]); L.new(gi.outputs[f"W{i}"], n.inputs["Walk"]); L.new(n.outputs[0], J.inputs[0])
    L.new(sel(-1), J.inputs[0]); geo = J.outputs[0]
    for pat in ["k_*", "rot", "size", "pick", "grp", "anc"] + [a + "_*" for a in ACTS]:       # the baked poses must not be copied into the joined mesh
        r = N.new("GeometryNodeRemoveAttribute"); next(q for q in r.inputs if q.type == "MENU").default_value = "Wildcard" if "*" in pat else "Exact"; r.inputs["Name"].default_value = pat; L.new(geo, r.inputs["Geometry"]); geo = r.outputs[0]
    rz = N.new("GeometryNodeRealizeInstances"); L.new(geo, rz.inputs[0]); L.new(rz.outputs[0], go.inputs[0]); return g

def materials():
    R = []
    for nm, cloth in (("crd_prop", False), ("crd_cloth", True)):
        m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; L = nt.links; b = nt.nodes["Principled BSDF"]; a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "crd_col"; o = nt.nodes["Material Output"]
        g = nt.nodes.new("ShaderNodeNewGeometry"); tc = nt.nodes.new("ShaderNodeTexCoord"); n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 9.; n.inputs["Detail"].default_value = 6.; n.inputs["Roughness"].default_value = .65; L.new(tc.outputs["Object"], n.inputs["Vector"])
        r = nt.nodes.new("ShaderNodeMapRange"); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = .3, .7, .68, 1.1; L.new(n.outputs[0], r.inputs[0])
        x = nt.nodes.new("ShaderNodeMix"); x.data_type, x.blend_type = "RGBA", "MULTIPLY"; x.inputs[0].default_value = 1.; L.new(a.outputs["Color"], x.inputs[6]); L.new(r.outputs[0], x.inputs[7]); L.new(x.outputs[2], b.inputs["Base Color"]); L.new(a.outputs["Alpha"], b.inputs["Roughness"])
        if cloth:
            t = nt.nodes.new("ShaderNodeBsdfTranslucent"); L.new(x.outputs[2], t.inputs[0]); s = nt.nodes.new("ShaderNodeMixShader"); s.inputs[0].default_value = .35; L.new(b.outputs[0], s.inputs[1]); L.new(t.outputs[0], s.inputs[2]); L.new(s.outputs[0], o.inputs[0]); b.inputs["Sheen Weight"].default_value = .2
        R.append(m)
    return R

need = sorted({f"PPLC_{k}_{a}_L{l}" for k in K for a in K[k] for l in (1, 2)})
with bpy.data.libraries.load(LIB, link=True) as (src, dst): dst.collections = [n for n in need if n in src.collections]; dst.node_groups = ["PPL_Crowd"]
COLL = {c.name: c for c in bpy.data.collections if c.library}; group = module_group(next(g for g in bpy.data.node_groups if g.name == "PPL_Crowd")); SID = {s.name: s.identifier for s in group.interface.items_tree if s.in_out == "INPUT"}; MAT = materials()
bm = bpy.data.meshes.new("crd_ball"); pr = Props(1, np.random.default_rng(1)); pr.at(0, 0); pr.ball((0, 0, 0), .115, h("dedbd2"), (12, 7), rough=.4); bm = pr.mesh(bpy, "crd_ball", [], []); [bm.attributes.remove(bm.attributes[n]) for n in ("rot", "size", "pick", "grp", "anc")]; bm.materials.append(MAT[0])
BALL = bpy.data.collections.new("CRD_ball"); BALL.use_fake_user = True; BALL.objects.link(bpy.data.objects.new("crd_ball", bm)); INFO = {}
for name, (fn, kinds, nv, size) in MODS.items():
    if only and name not in only: continue
    INFO[name] = dict(size=size, what=" ".join((fn.__doc__ or "").split()), kinds={})
    for kind in kinds:
        for v in range(nv):
            for lod in (1, 2):
                sd = zlib.crc32(f"{name}{kind}{v}".encode()); G = People(kind, np.random.default_rng(sd)); P = Props(lod, np.random.default_rng(sd + 1)); 
                G.ball = None
                fn(P, G, kind, v, lod); rows, keys = G.rows, G.keys
                if G.ball: G.slots.append(("ball", "", True)); rows.append((*G.ball[0], 0., 1., 0, len(G.slots) - 1)); keys.append(np.array(G.ball, np.float32))
                assert len(G.slots) <= SLOTS, (name, kind, G.slots)
                me = P.mesh(bpy, f"crd_{name}_{kind}_{v}_L{lod}", rows, keys); [me.materials.append(m) for m in MAT]; o = bpy.data.objects.new(me.name, me); md = o.modifiers.new("crowd", "NODES"); md.node_group = group
                for i, (k, a, w) in enumerate(G.slots): getattr(md.properties.inputs, SID[f"C{i}"]).value = BALL if k == "ball" else COLL[f"PPLC_{k}_{a}_L{lod}"]; getattr(md.properties.inputs, SID[f"W{i}"]).value = w
                c = bpy.data.collections.get(f"CRDC_{name}_{kind}_L{lod}") or bpy.data.collections.new(f"CRDC_{name}_{kind}_L{lod}"); c.use_fake_user = True; c.objects.link(o)
                e = INFO[name]["kinds"].setdefault(kind, dict(variants=nv, people=[], tris_L1=0, tris_L2=0))
                if lod == 1: e["people"].append(len(rows) - bool(G.ball)); ref = [r[:7] for r in rows]
                else: assert len(ref) == len(rows) and max(math.dist(a[:3], b[:3]) for a, b in zip(ref, rows)) < 1e-6, f"L1 and L2 differ in {me.name}"
                people = sum(PP[pid(K[G.slots[r[6]][0]][G.slots[r[6]][1]][str(lod)][r[5]])][f"tris_L{lod}"] for r in rows if G.slots[r[6]][0] != "ball"); me.calc_loop_triangles(); e[f"tris_L{lod}"] = max(e[f"tris_L{lod}"], people + len(me.loop_triangles))
    print(name, {k: (e["people"], e["tris_L1"], e["tris_L2"]) for k, e in INFO[name]["kinds"].items()}, round(time.time() - T0, 1), flush=True)
json.dump(INFO, open(os.path.join(ROOT, out.replace(".blend", ".json")), "w"), indent=1)
os.makedirs(os.path.dirname(os.path.join(ROOT, out)), exist_ok=True); p = os.path.join(ROOT, out.replace(".blend", "_tmp.blend"))
bpy.ops.wm.save_as_mainfile(filepath=p, compress=True, relative_remap=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_as_mainfile(filepath=p, compress=True); os.replace(p, os.path.join(ROOT, out))
print("SAVED", out, [l.filepath for l in bpy.data.libraries], os.path.getsize(os.path.join(ROOT, out)) // 1000, "kB", round(time.time() - T0, 1), "s", len(bpy.data.objects), "objects")
