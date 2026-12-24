"""PRP_greattree: the Great Tree, 24 m, built in place round (0, 0, 0). Where everything grows is decided in tree06.py; this file makes the geometry.

proxy, mid and hero stand on exactly the same twigs, perches and bulbs; only the sprays differ (30, about 300 and about 3,000 triangles; some 46,000 instances of 8 shapes).

CTRL_PRP_greattree   wave, dark, glow   the lights (lib/fx_front.py times them; keyed by 07)
                     jewel    0..1      the look for blurred pictures: deep teal green, bulbs in all colours, no gold wash (comes by itself beyond 60 m)
                     feast    0..1      SH100 from f1905 only: small bulbs step back, hardly any white, deep teal ground for 07's large bulbs (kit06.feast)
                     perch10  0..1      the snowy bough bends 38 degrees, its snow is gone from 0.5 on
                     sway03, sway12, cane  -1..1   the two hanging ornaments he stands on and the candy cane swing 9, 9 and 14 degrees outwards (+) or inwards
"""
import math

import bpy
import numpy as np
from mathutils.kdtree import KDTree

import kicker06 as KI
import kit06 as K
import limb06 as LB
import nest06 as NE
import shape06 as S
import skirt06 as SK
import snow06 as W
import toys06 as TOY
import tree06 as T
from core import meshkit as mk
from lib import mat_lib
from lib.fx_front import tree_lit_at

ASSET_ID = "PRP_greattree"
HERO, MID = ("SH010", "SH020", "SH070", "SH080", "SH090", "SH110"), ("SH030", "SH040", "SH050", "SH060", "SH100", "SH120", "SH130", "SH140", "SH150", "SH160")      # who uses which (core/shots.py)
A = np.array
TAU = 2 * math.pi
BEND = math.radians(38)
LAMP = 1.9                                                              # strength of the baked bulb light
WARM, COOL = np.array([0.055, 0.045, 0.018]), np.array([0.020, 0.046, 0.058])


def ambient(X):
    """What comes from everywhere: golden between the bulbs, cool and blue-green in the lowest five metres, where the tree is the background behind his head. Cool light all over made the tree pale and
    grey from afar (blue on golden snow)."""
    k = S.smooth(3.4, 5.6, np.asarray(X, float)[:, 2])[:, None]
    return COOL * (1 - k) + WARM * k


# ================================================================== one spray of needles
def spray_shape(quality, seed, snowy):
    """A fan of needles lying in the plane Z = 0, growing from the origin along +X, 0.55 m long. Attributes snow, wood."""
    rng = np.random.default_rng(100 + seed)
    bag = K.Bag()
    L = 0.55
    n = {"proxy": 6, "mid": 8, "hero": 11}[quality]
    spine = lambda q: np.stack([q, 0.012 * np.sin(9 * q + seed), -0.16 * q * q], -1)
    q = np.linspace(0, L * 0.97, 5 if quality == "proxy" else 9)
    if quality != "proxy":
        bag.add(*K.tube(spine(q), np.linspace(0.010, 0.004, len(q)), 4 if quality == "mid" else 6), wood=1.0)
    twigs = []                                                            # (base, direction, length)
    for i in range(n):
        for sg in (-1, 1):
            x = L * (0.10 + 0.80 * (i + (0.25 if sg > 0 else 0.0)) / n) * rng.uniform(0.97, 1.03)
            th = sg * math.radians(rng.uniform(34, 50) * (1.05 - 0.35 * x / L))
            ln = (0.27 * math.sin(math.pi * min(1.0, (x / L) * 0.72 + 0.28)) ** 0.8 + 0.05) * rng.uniform(0.82, 1.15)
            twigs.append((spine(x), A([math.cos(th), math.sin(th), rng.uniform(-0.20, 0.10)]), ln))
    twigs.append((spine(L * 0.86), A([1.0, 0.0, -0.10]), 0.15))
    if quality == "proxy":                                                # a twig is one kite, folded a little so that it catches light on one side
        for b, d, ln in twigs:
            d = d / np.linalg.norm(d)
            s = np.cross([0, 0, 1.0], d)
            w = 0.030 + 0.035 * ln
            V = [b, b + d * ln * 0.45 + s * w + (0, 0, -0.014), b + d * ln + (0, 0, -0.10 * ln), b + d * ln * 0.45 - s * w + (0, 0, -0.014), b + d * ln * 0.45 + (0, 0, 0.012)]
            bag.add(V, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], smooth=False, tip=A([0.0, 0.45, 1.0, 0.45, 0.35]))
    else:
        per, wid, flat = {"mid": (13, 0.0105, 0.75), "hero": (58, 0.0036, 0.95)}[quality]
        for b, d, ln in twigs:
            d = d / np.linalg.norm(d)
            s = np.cross([0, 0, 1.0], d)
            s /= np.linalg.norm(s)
            up = np.cross(d, s)
            if quality == "hero":
                t = np.linspace(0, ln, 4)[:, None]
                bag.add(*K.tube(b + d * t - A([0, 0, 1.0]) * 0.10 * t * t / ln, np.linspace(0.0045, 0.002, 4), 4), wood=1.0)
            f = (np.arange(per) + rng.uniform(-0.3, 0.3, per)) / per * 0.98 + 0.01
            ph = np.arange(per) * 2.399 + rng.uniform(0, 6)                # round the twig like a bottle brush, flatter on the under side
            c, z = np.cos(ph), np.sin(ph) * flat
            out = s * c[:, None] + up * z[:, None]
            nl = rng.uniform(0.050, 0.070, per) * (1.0 - 0.35 * f)
            root = b + d * (f * ln)[:, None] - A([0, 0, 1.0]) * (0.10 * f * f * ln)[:, None]
            fwd = d * 0.80 + out * 0.62
            fwd /= np.linalg.norm(fwd, axis=1, keepdims=True)
            side = np.cross(fwd, out)
            side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
            if quality == "mid":
                V = np.stack([root - side * wid, root + side * wid, root + fwd * nl[:, None]], 1)
                bag.add(V.reshape(-1, 3), np.arange(per * 3).reshape(-1, 3), smooth=False, tip=np.stack([0.62 * f, 0.62 * f, 0.38 + 0.62 * f], 1).ravel())
            else:                                                         # a slim bent blade with a ridge: three faces
                mid = root + fwd * nl[:, None] * 0.55
                V = np.stack([root - side * wid * 0.5, root + side * wid * 0.5, mid + side * wid, mid - side * wid, root + fwd * nl[:, None] - out * 0.004], 1)
                k = np.arange(per)[:, None] * 5
                bag.add(V.reshape(-1, 3), np.concatenate([k + A([[0, 1, 2, 3]]), k + A([[3, 2, 4, 4]])]), smooth=True, tip=np.stack([0.62 * f, 0.62 * f, 0.2 + 0.62 * f, 0.2 + 0.62 * f, 0.38 + 0.62 * f], 1).ravel())
    if snowy:                                                             # crumbs of snow that lie on the twigs: small round lumps, each with a body
        r = np.random.default_rng(500 + seed)
        B = []

        x, end = r.uniform(0.06, 0.20), r.uniform(0.55, 0.88)                     # a thin uneven line along the main twig, broken once or twice, as snow really lies on a branch
        while x < end:
            w = r.uniform(0.013, 0.027) * (1.15 - 0.6 * x)
            if r.random() < 0.86:
                p = A(spine(x * L)) + (0, r.uniform(-0.55, 0.55) * w, 0.013)
                B.append((*p, w, w * r.uniform(0.45, 0.75), 0.012))
                if r.random() < 0.30:
                    B.append((*(p + (r.uniform(-0.01, 0.01), r.choice([-1, 1]) * w * 1.1, -0.004)), w * 0.6, w * 0.32, 0.010))
            else:
                x += 0.05
            x += w * 0.72 / L
        for i in r.choice(len(twigs) - 1, 3, replace=False):                       # and a pinch in the forks
            b, d, ln = twigs[i]
            for q in np.arange(0.10, r.uniform(0.25, 0.5), 0.07):
                w = r.uniform(0.007, 0.013)
                B.append((*(b + d * ln * q + (0, 0, 0.010)), w, w * 0.6, 0.009))
        V, F = W.lumps(A(B), {"proxy": 0.022, "mid": 0.012, "hero": 0.0075}[quality], melt=0.007, rough=((0.05, 0.007), (0.024, 0.004)), seed=seed)
        bag.add(V, F, mat=1)
    return bag


def spray_shapes(quality, mat, name="spray", snow=None):
    c = bpy.data.collections.new(f"{ASSET_ID}_shapes_{name}_{quality}")
    for i in range(8):
        me = spray_shape(quality, i, i >= 4 and snow is not None).mesh(f"{ASSET_ID}_{name}_{quality}_{i}", [mat, snow or mat])
        c.objects.link(bpy.data.objects.new(f"{ASSET_ID}_{name}_{quality}_{i}", me))
    return c


def tips(q):
    c = np.cos(q["pitch"])
    return q["base"] + np.stack([c * np.cos(q["yaw"]), c * np.sin(q["yaw"]), np.sin(q["pitch"])], 1) * (0.55 * q["size"])[:, None]


def put_sprays(name, col, parent, shapes, q, mat, lamps, world=None):
    """lamps: (places, sizes, colours) of the bulbs that shine into the twigs. world: places of the twigs in the world, when `q` is given in the space of a hinge."""
    rng = np.random.default_rng(3)
    n = len(q["base"])
    at = (q["base"] * 0.45 + tips(q) * 0.55) if world is None else world
    glow = W.lamplight(at, None, *lamps) * LAMP + ambient(at)
    kind = rng.integers(0, 4, n) + 4 * np.asarray(q["snow"], int)
    return K.scatter(name, col, parent, shapes, q["base"], kind, np.stack([q["roll"], -q["pitch"], q["yaw"]], 1), q["size"], [mat], lamp=glow)


# ================================================================== perches
def perch_snow(pos, o, seed, back=0.9):
    """(balls, flat): trodden snow, its top exactly at the height of his feet, and lumps that were pushed aside by them, a little lower, on the bough and on the twigs beside it."""
    rng = np.random.default_rng(seed + 60)
    side = A([-o[1], o[0], 0])
    B, top = [(*(pos + o * dx + side * dy - (0, 0, 0.045)), rr, 0.075, 0.055) for dx, dy, rr in ((0.0, 0.0, 0.235), (0.13, 0.08, 0.16), (-0.12, -0.09, 0.17), (0.02, -0.16, 0.14), (-0.03, 0.17, 0.14))], []
    top = [pos[2] - 0.002] * len(B)
    for i in range(15):
        a, d = rng.uniform(0, TAU), rng.uniform(0.27, 0.40)
        w = rng.uniform(0.055, 0.115)
        B.append((*(pos + o * d * math.cos(a) * 1.12 + side * d * math.sin(a) - (0, 0, 0.052 + 0.10 * (d - 0.27))), w, w * 0.62, 0.035))
        top.append(pos[2] - 0.004)
    for i in range(34):                                                         # broken small ones round the rim: no fingers of dough
        a, d = rng.uniform(0, TAU), rng.uniform(0.25, 0.47)
        w = rng.uniform(0.018, 0.042)
        B.append((*(pos + o * d * math.cos(a) * 1.10 + side * d * math.sin(a) - (0, 0, 0.040 + 0.16 * max(0.0, d - 0.27) + rng.uniform(0, 0.02))), w, w * 0.9, w))
        top.append(pos[2] - 0.004)
    for x in np.arange(0.42, back, 0.10):                                       # inwards, along the bough
        w = rng.uniform(0.085, 0.13) * (1.1 - 0.5 * x)
        B.append((*(pos - o * x + side * rng.uniform(-0.03, 0.03) + (0, 0, 0.0)), w, w * 0.55, 0.05))
        top.append(1e9)
        for _ in range(4):
            q = w * rng.uniform(0.22, 0.48)
            B.append((*(pos - o * (x + rng.uniform(-0.06, 0.06)) + side * w * rng.uniform(-1.05, 1.05) + (0, 0, w * rng.uniform(-0.1, 0.45))), q, q * 0.9, q))
            top.append(1e9)
    return A(B), A(top)


def perch_branch(bag, pos, z_root, end=0.42, thick=0.115, r0=0.22, seg=10):
    """A strong bough whose top is level at `pos` (0.35 m either way) and runs back to the trunk. seg 14 and more: with bark (limb06)."""
    def add(P, r, n, seed):
        if seg < 14:
            bag.add(*K.tube(P, r, n), wood=1.0)
        else:
            V, F, crack = LB.limb(P, r, n, seed, 0.035, 0.24 if n == seg else 0.12)
            bag.add(V, F, wood=1.0, crack=crack)
    r = math.hypot(pos[0], pos[1])
    o = A([pos[0], pos[1], 0]) / r
    q = [r0, r0 + 0.45 * max(0.0, r - r0 - 0.4), max(r0 + 0.05, r - 0.34), r, r + 0.24, r + end]
    z = pos[2] - thick
    zz = [z_root, z + (z_root - z) * 0.38, z, z, z - 0.015, z - 0.10]
    P = A([o * a + (0, 0, b) for a, b in zip(q, zz)])
    t, k = np.linspace(0, 1, 22), np.linspace(0, 1, len(P))
    from numpy import interp
    P2 = np.stack([interp(t, k, P[:, i]) for i in range(3)], 1)
    rad = interp(t, k, [thick * 1.45, thick * 1.2, thick * 1.03, thick, thick * 0.85, thick * 0.55])
    P2[:, 2] = np.minimum(P2[:, 2], 1e9)
    add(P2, rad, seg, int(abs(pos[2]) * 100))
    side = A([-o[1], o[0], 0])
    for sg in (-1, 1):                                                          # two side twigs carry the pad of needles
        add(A([pos - o * 0.16 - (0, 0, thick), pos - o * 0.02 + side * sg * 0.17 - (0, 0, 0.075), pos + o * 0.16 + side * sg * 0.34 - (0, 0, 0.10)]), [0.045, 0.034, 0.012], max(6, seg // 2), 7 + sg)
    return o


def perch_pad(pos, o, seed, n=17):
    """The pad he stands on: sprays lying flat in a star, 45 cm long, their needles just under his feet."""
    rng = np.random.default_rng(seed + 900)
    a = math.atan2(o[1], o[0])
    yaw = a + np.linspace(-2.75, 2.75, n) + rng.uniform(-0.08, 0.08, n)
    base = pos + np.stack([np.cos(yaw), np.sin(yaw), 0 * yaw], 1) * rng.uniform(0.0, 0.10, n)[:, None] - np.stack([0 * yaw, 0 * yaw, rng.uniform(0.030, 0.055, n)], 1)
    return dict(base=base, yaw=yaw, pitch=rng.uniform(-0.03, 0.06, n), roll=rng.uniform(-0.12, 0.12, n), size=rng.uniform(0.74, 0.92, n), snow=np.zeros(n, bool))


def perch_sprays(pos, o, seed, n=11):
    """Sprays round the mat, all below the level of the feet."""
    rng = np.random.default_rng(seed)
    ang = np.linspace(-2.2, 2.2, n) + rng.uniform(-0.1, 0.1, n)
    yaw = math.atan2(o[1], o[0]) + ang
    base = pos + np.stack([np.cos(yaw), np.sin(yaw), np.zeros(n)], 1) * 0.20 - (0, 0, 0.085)
    return dict(base=base, yaw=yaw + rng.uniform(-0.2, 0.2, n), pitch=rng.uniform(-0.42, -0.16, n), roll=rng.uniform(-0.2, 0.2, n), size=rng.uniform(0.8, 1.0, n), snow=rng.random(n) < 0.35)


def join(*qs):
    return {k: np.concatenate([q[k] for q in qs]) for k in ("base", "yaw", "pitch", "roll", "size", "snow")}


def local(P, origin, yaw):
    """World points into the space of an object at `origin` turned by `yaw`."""
    c, s = math.cos(yaw), math.sin(yaw)
    D = np.asarray(P, float) - origin
    return np.stack([D[..., 0] * c + D[..., 1] * s, -D[..., 0] * s + D[..., 1] * c, D[..., 2]], -1)


def hinge(name, col, root, origin, yaw, data=None):
    o = K.link(name, data, col, root)
    o.location, o.rotation_euler = origin, (0, 0, yaw)
    return o


# ================================================================== under the tree
def under_the_tree(quality, col, root, snowy, lamps, boxed):
    """Velvet and tinsel on the swags, the blanket of snow, parcels and some 470 small ornaments (skirt06, toys06)."""
    ribbon, bow_cool, bow_rich = TOY.velvet("TREE_velvet_ice", "#6F9FE0"), TOY.velvet("TREE_velvet_plum", "#6E2C8C"), TOY.velvet("TREE_velvet_rose", "#C22458")
    rb = K.Bag()
    for X in SK.swag_ribbon():
        rb.add(X.reshape(-1, 3), K.grid_faces(3, len(X)))
    rb.object(f"{ASSET_ID}_swag_ribbon", col, root, [ribbon])
    V, F = TOY.bow(0.62, {"proxy": 14, "mid": 22, "hero": 36}[quality])
    me = K.mesh(f"{ASSET_ID}_bow", V, F, [bow_cool])
    for i, (p, a) in enumerate(SK.knots()):
        ob = K.link(f"{ASSET_ID}_bow_{i:02d}", me, col, root)
        ob.location, ob.rotation_euler = p + A([math.sin(a), -math.cos(a), 0]) * 0.24, (0, 0, a - math.pi / 2)
        ob.material_slots[0].link = "OBJECT"
        ob.material_slots[0].material = bow_cool if SK.behind_him(p[None], 560.0)[0] or i % 2 else bow_rich
    V, F = SK.tinsel()
    if quality == "proxy":
        F = F[::3]
    K.link(f"{ASSET_ID}_tinsel", K.mesh(f"{ASSET_ID}_tinsel", V, F, [mk.simple_material(f"{ASSET_ID}_tinselfoil", "#CFE2FF", rough=0.24, metal=1.0)], 0, False), col, root)

    # the blanket of snow: a round grid, fine at its edge, with crumbs that rolled off
    na, nr = {"proxy": (120, 24), "mid": (300, 60), "hero": (560, 110)}[quality]
    a = np.arange(na) / na * TAU
    f = np.linspace(0, 1, nr) ** 0.75
    r = 0.7 + (SK.edge(a)[None] + 0.10 - 0.7) * f[:, None]
    x, y = r * np.sin(a), -r * np.cos(a)
    V = np.stack([x, y, SK.blanket(x, y)], -1).reshape(-1, 3)
    F = K.grid_faces(na, nr, True)
    n = W.normals(V, F)
    if n[:, 2].mean() < 0:
        F = F[:, ::-1]
        n = -n
    K.link(f"{ASSET_ID}_blanket", K.mesh(f"{ASSET_ID}_blanket", V, F, [snowy], 0, True, {"lamp": W.lamplight(V, n, *lamps, reach=2.0) * LAMP + ambient(V)}), col, root)
    rng = np.random.default_rng(72)
    m = {"proxy": 150, "mid": 500, "hero": 500}[quality]
    aa = rng.uniform(0, TAU, m)
    aa = aa + 0.10 * np.sin(aa * 9)                                               # in groups
    q = rng.gamma(1.3, 0.16, m) - 0.10
    w = rng.uniform(0.012, 0.055, m) * np.exp(-0.7 * np.maximum(q, 0))
    rr = SK.edge(aa) + q
    V, F = K.ball((0, 0, 0), (1.0, 0.86, 0.72), 9, 6)
    V = V * (1 + 0.16 * np.sin(V[:, :1] * 5 + V[:, 1:2] * 7 + V[:, 2:] * 3))
    P = np.column_stack([rr * np.sin(aa), -rr * np.cos(aa), np.maximum(SK.blanket(rr * np.sin(aa), -rr * np.cos(aa)), 0.0) + 0.4 * w])
    V, F, _ = K.many(V, F, P, w, rng.uniform(0, TAU, m))
    K.link(f"{ASSET_ID}_blanket_crumbs", K.mesh(f"{ASSET_ID}_blanket_crumbs", V, F, [snowy], 0, True, {"lamp": np.repeat(COOL[None] * 1.5, len(V), 0)}), col, root)

    for q in boxed:
        ob = TOY.parcel(q["size"], quality).object(f"{ASSET_ID}_parcel_{q['n']:02d}", col, root, list(TOY.paper(q["n"], q["cool"])))
        ob.location, ob.rotation_euler = q["c"], (0, 0, q["yaw"])

    brass, eye = mk.simple_material(f"{ASSET_ID}_cap", "#C9973F", rough=0.28, metal=1.0), mk.simple_material(f"{ASSET_ID}_eye", "#0A0B12", rough=0.12, coat=1.0)
    pale = mat_lib.get("ornament_glass", color="#E9EEFA", pattern="plain", rough=0.10)
    shapes, toys = TOY.shapes({"proxy": "proxy", "mid": "hero", "hero": "mid"}[quality]), SK.trinkets()          # mid is what the shots on the tree see from near by
    pairs = sorted({(q["shape"], q["look"]) for q in toys})
    every = K.shapes_collection(f"{ASSET_ID}_toys_{quality}", [shapes[k].mesh(f"{ASSET_ID}_toy_{k}_{c}", [TOY.glass(c), brass, pale, eye]) for k, c in pairs])
    K.scatter(f"{ASSET_ID}_toys", col, root, every, A([q["c"] for q in toys]), [pairs.index((q["shape"], q["look"])) for q in toys],
              A([(0.06 * math.sin(i * 2.3), 0.06 * math.cos(i * 1.3), q["yaw"]) for i, q in enumerate(toys)]), A([q["r"] for q in toys]))
    thread = K.Bag()
    top = dict(ball=1.2, bell=1.2, drop=1.2, onion=1.2, star=1.24, sweet=0.9, bird=0.98, bunny=1.46, bear=1.08, fish=1.08, cane=0.81)
    for i, q in enumerate(toys):
        z = q["c"] + (0, 0, top[q["shape"]] * q["r"])
        thread.add(*K.tube(A([z, z + (0.004, 0, 0.5 * q["thread"]), z + (0, 0, q["thread"] + 0.12)]), 0.0035, 4))
    thread.object(f"{ASSET_ID}_threads", col, root, [brass])
    print(f"[film] {ASSET_ID}: {len(boxed)} parcels, {i + 1} small ornaments, {len(SK.swags())} swags")


# ================================================================== the asset
def build(quality):
    col, root = K.start(ASSET_ID)
    ctrl = K.control(ASSET_ID, col, root, perch10=0.0, sway03=0.0, sway12=0.0, cane=0.0, jewel=0.0, feast=0.0)
    for k in ("sway03", "sway12", "cane"):
        ctrl.id_properties_ui(k).update(min=-1.0, max=1.0, soft_min=-1.0, soft_max=1.0)
    b, (X2, Z2) = T.bulbs(), T.garland_bulbs()                                  # the lights come first: their glow is baked into everything near them
    X3, Z3, H3 = SK.bulbs()                                                     # those of the low boughs and swags
    low = (b["pos"][:, 2] < 3.4) & SK.behind_him(b["pos"])                      # right behind his head: more teal and ice than gold
    b["hue"] = np.where(low, SK.hues(b["pos"], np.random.default_rng(70)), b["hue"])
    LX = np.concatenate([X3, b["pos"], X2])
    LZ = np.r_[Z3, b["size"], Z2]
    LH = np.r_[H3, b["hue"], np.where(Z2 > 0.055, np.array([0, 1, 0, 2])[np.arange(len(X2)) % 4], np.where(np.arange(len(X2)) % 6 == 0, 1, 0))]
    LC = A([mk.srgb(h) for h in T.COLOURS.values()])[:, :3]
    glow = A([(1.0, 0.62, 0.24), (1.0, 0.20, 0.10), (0.16, 0.85, 0.62), (0.42, 0.28, 1.0), (0.30, 0.62, 1.0), (1.0, 0.24, 0.50)])[LH]
    lamps = (LX, LZ, glow)
    needle = K.tree_material("TREE_needles", "#18684A", "#86D39A", "#E9F1FF", lights=ctrl, lights_level=0.62)
    dark = K.tree_material("TREE_depth", "#0C3A44", "#17565A", "#B9CBEA", lights=ctrl, lights_level=0.75)
    snowy, barky = K.tree_snow_material(ctrl), K.bark_material(ctrl)
    red, gold = K.garland_cloth(), K.garland_cord()
    bulb = K.bulb_material("TREE_bulbs", ctrl, instances=True)
    seg = {"proxy": 6, "mid": 9, "hero": 14}[quality]
    shapes = spray_shapes(quality, needle, snow=snowy)
    P, ang = S.perches()

    # ---- trunk, boughs, dark inside
    wood, ropes, near_ = K.Bag(), K.Bag(), quality != "proxy"
    limbs = K.limb_material(ctrl)
    V, F, crack = T.trunk({"proxy": 40, "mid": 110, "hero": 220}[quality])
    K.link(f"{ASSET_ID}_trunk", K.mesh(f"{ASSET_ID}_trunk", V, F, [barky], 0, True, {"crack": crack, "lamp": W.lamplight(V, W.normals(V, F), *lamps, reach=2.6) * LAMP * 2.2 + ambient(V)}), col, root)
    cut, thick_seg = T.cut_boughs(), {"proxy": 8, "mid": 16, "hero": 28}[quality]
    for b in cut:
        t = np.linspace(0, b.part, len(b.P))
        r = (0.022 + 0.016 * b.R) * (1 - 0.86 * t) + 0.006
        if near_ and T.pixels(b.P, 0.1, HERO if quality == "hero" else MID).max() > 640:             # where a lens comes near: bark, and a tip instead of a sawn end
            V, F, crack = LB.limb(b.P, r, {"mid": 8, "hero": 12}[quality], int(b.P[-1][2] * 100) % 997, 0.09)
            wood.add(V, F, wood=1.0, crack=crack)
        else:
            wood.add(*K.tube(b.P, r, max(4, seg - 3)), wood=1.0)
    for i, (p, a) in enumerate(zip(P, ang)):
        if S.P_KIND[i] == "branch":
            perch_branch(wood, p, p[2] + 0.30 if i < 12 else p[2] - 0.45, end=0.42 if i < 12 else 0.24, thick=0.115 if i < 11 else 0.085, r0=0.30 if i < 11 else 0.12, seg=thick_seg)
    rec = S.recover()
    perch_branch(wood, rec, rec[2] + 0.30, seg=thick_seg)
    c = S.cane()                                                                # the bough that carries the candy cane runs across under its crook
    ca, cr = math.atan2(c["grip"][0], -c["grip"][1]), math.hypot(*c["grip"][:2]) - 0.17
    k = A([S.polar(ca - 1.0, 0.35, c["top"][2] + 0.35), S.polar(ca - 0.75, cr * 0.62, c["top"][2] + 0.12), S.polar(ca - 0.40, cr * 0.98, c["top"][2] + 0.02),
           S.polar(ca, cr, c["top"][2] + 0.09), S.polar(ca + 0.12, cr * 1.01, c["top"][2] + 0.10), S.polar(ca + 0.30, cr * 1.03, c["top"][2] + 0.03)])
    t = np.linspace(0, 5, 26)
    line = np.stack([np.interp(t, range(6), k[:, i]) for i in range(3)], 1)
    line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    rad, tc = np.interp(t, range(6), [0.115, 0.085, 0.066, 0.052, 0.036, 0.008]), t
    V, F, crack = LB.limb(line, rad, max(9, thick_seg - 6), 5, 0.05)
    wood.add(V, F, wood=1.0, crack=crack)
    for q, row in SK.low():                                                     # the low boughs that hide the trunk, and the ropes of the swags
        wood.add(*K.tube(q, np.linspace(0.052, 0.012, len(q)), max(4, seg - 3)), wood=1.0)
    for q in SK.swags():
        ropes.add(*K.tube(q, 0.060, max(5, seg - 3)))
    carry = dict(base=[], yaw=[], pitch=[], roll=[], size=[], snow=[])
    r3 = np.random.default_rng(77)
    for q in np.r_[np.arange(0.9, 2.65, 0.16), np.arange(3.45, 5.0, 0.13), 5.0]:                 # none where the crook hangs
        p0 = A([np.interp(q, t, line[:, i]) for i in range(3)])
        d = A([np.interp(min(q + 0.2, 5), t, line[:, i]) - np.interp(min(q + 0.2, 5) - 0.3, t, line[:, i]) for i in range(3)])
        for sg in (-1, 1):
            carry["base"].append(p0 - (0, 0, 0.02))
            carry["yaw"].append(math.atan2(d[1], d[0]) + sg * r3.uniform(0.55, 1.0) * (0.35 if q >= 4.9 else 1))
            carry["pitch"].append(r3.uniform(-0.35, 0.05))
            carry["roll"].append(r3.uniform(-0.3, 0.3))
            carry["size"].append(r3.uniform(0.62, 0.85))
            carry["snow"].append(r3.random() < 0.45)
    carry = {i: A(v) for i, v in carry.items()}
    carry["snow"] = carry["snow"].astype(bool)
    far = T.capsule_gap(carry["base"] + np.stack([np.cos(carry["yaw"]), np.sin(carry["yaw"]), 0 * carry["yaw"]], 1) * (0.5 * carry["size"])[:, None], T.climbers()) > 0.02
    carry = {i: v[far] for i, v in carry.items()}
    # the nest: a floor of 0.45 m radius, exactly level at Z = 24.55, a woven rim, two carrying branches from the leader
    N = S.NEST
    nest = K.Bag()
    nest.add(*K.ball(N - (0, 0, 0.05), (0.46, 0.46, 0.05), 24, 6))
    for q, r in NE.boughs():
        nest.add(*K.tube(q, r, max(6, seg)))
    for q, r in NE.twigs({"proxy": 50, "mid": 210, "hero": 240}[quality]):
        out = np.hypot(q[:, 0] - N[0], q[:, 1] - N[1]) > 0.545
        if out.any() and min(T.capsule_gap(q[out], C).min() for C in (T.bodies(), T.lanes())) < 0.01:      # no loose end where he climbs in, none before his face
            continue
        nest.add(*K.tube(q, r, {"proxy": 4, "mid": 6, "hero": 7}[quality]))
    nv = nest.verts()
    nest.object(f"{ASSET_ID}_nest", col, root, [K.nest_material(ctrl)], lamp=W.lamplight(nv, None, *lamps) * LAMP * 0.8 + ambient(nv))
    wv = wood.verts()
    wood.object(f"{ASSET_ID}_wood", col, root, [limbs], lamp=W.lamplight(wv, None, *lamps) * LAMP * 0.8 + ambient(wv))
    wv = ropes.verts()
    ropes.object(f"{ASSET_ID}_ropes", col, root, [needle], lamp=W.lamplight(wv, None, *lamps) * LAMP * 0.8 + ambient(wv))
    inner = K.Bag()
    zz = np.linspace(2.9, 21.0, 28)
    R = T.core_radius(zz)
    an = np.linspace(0, TAU, 36, endpoint=False)
    rr = R[:, None] * (1 + 0.13 * np.sin(an[None] * 9 + zz[:, None] * 2.1) + 0.10 * np.sin(zz[:, None] * 5.2 + an[None] * 2))
    inner.add(np.stack([rr * np.cos(an), rr * np.sin(an), np.repeat(zz[:, None], 36, 1)], -1).reshape(-1, 3), K.grid_faces(36, 28, True))
    iv = inner.verts()
    inner.object(f"{ASSET_ID}_depth", col, root, [dark], lamp=ambient(iv) * 1.6)

    # ---- needles
    heaps, dust, sink = T.snow()
    first = {**T.sprays(), "snow": dust}
    first["base"] = first["base"] - sink[:, None] * (0, 0, 1.0)
    first = {k: first[k][T.twig_free()] for k in ("base", "yaw", "pitch", "roll", "size", "snow")}
    Q = [first]
    for i, (p, a) in enumerate(zip(P, ang)):
        if S.P_KIND[i] == "branch":
            o = A([math.sin(a), -math.cos(a), 0])
            Q += [perch_sprays(p, o, 300 + i, 11 if i < 12 else 7), perch_pad(p, o, i)]
    o = rec * (1, 1, 0) / math.hypot(*rec[:2])
    Q += [perch_sprays(rec, o, 330), perch_pad(rec, o, 30)]
    Q += [SK.low_sprays(), SK.swag_sprays()]
    Q += [T.crown_sprays()]
    Q += [T.garland_pelt()]
    Q += [T.garland_sprays(), join(carry, KI.sprays())]
    n0, n1 = sum(len(q["base"]) for q in Q[:-2]), sum(len(q["base"]) for q in Q[:-1])
    Q0, Q = Q, join(*Q)
    ends = tips(Q)
    see = np.min([T.capsule_gap(Q["base"] * (1 - f) + ends * f, T.lanes()) for f in (0.0, 0.5, 1.0)], 0) > 0.0        # nothing hangs before his face
    coat = np.arange(len(see)) - n0
    coat = (coat >= 0) & (coat < n1 - n0)
    clear = np.min([T.capsule_gap(Q["base"] * (1 - f) + ends * f, T.bodies()) for f in (0.0, 0.5, 1.0)], 0) > 0.0         # and nothing at all grows through him
    over = T.poking(Q["base"], ends, heaps)
    over[:len(first["base"])] = False                                              # these have been lowered already
    clear &= ~over
    Q["size"] = np.where(coat & ~see, Q["size"] * 0.55, Q["size"])                 # the coat of the garland only gets shorter there, or its hull would be bald
    bald = np.repeat(np.flatnonzero(coat & ~see), 3)                                 # ... and gets four times as many twigs instead
    see |= coat
    pelt = slice(n0 - len(Q0[-3]["base"]), n0)                                      # the flat pelt under the garland's lip lies in the lane on purpose and has looked after his room itself (T.garland_pelt)
    see[pelt], clear[pelt] = True, ~over[pelt]
    see &= clear
    r8 = np.random.default_rng(88)
    more = {k: v[bald].copy() for k, v in Q.items()}
    more["base"] = more["base"] + r8.normal(0, 0.055, more["base"].shape) * (1, 1, 0.8)
    more["yaw"], more["roll"], more["size"] = more["yaw"] + r8.normal(0, 0.5, len(bald)), more["roll"] + r8.normal(0, 0.5, len(bald)), more["size"] * r8.uniform(0.7, 1.05, len(bald))
    more["snow"] = r8.random(len(bald)) < 0.10
    room = lambda q, C: np.min([T.capsule_gap(p, C) for p in (q["base"], tips(q))], 0)
    ok8 = (room(more, T.bodies()) > 0.0) & (room(more, T.climbers()) > 0.03)
    skin = np.repeat(np.flatnonzero(coat & ~clear & ~over), 5)                    # right behind him only a fur of tiny twigs, or the bare hull would show
    tiny = {k: v[skin].copy() for k, v in Q.items()}
    tiny["base"] = tiny["base"] + r8.normal(0, 0.06, tiny["base"].shape)
    tiny["yaw"], tiny["roll"], tiny["size"], tiny["snow"] = tiny["yaw"] + r8.normal(0, 0.9, len(skin)), r8.uniform(-1.5, 1.5, len(skin)), r8.uniform(0.15, 0.24, len(skin)), np.zeros(len(skin), bool)
    ok9 = (room(tiny, T.bodies()) > -0.09) & (room(tiny, T.climbers()) > 0.03)
    Q = join({k: v[see] for k, v in Q.items()}, {k: v[ok8] for k, v in more.items()}, {k: v[ok9] for k, v in tiny.items()}, NE.sprays())            # the nest has looked after its own clearances
    put_sprays(f"{ASSET_ID}_sprays", col, root, shapes, Q, needle, lamps)

    # ---- snow: heaps on the boughs, trodden snow on the perches
    vox = {"proxy": 0.085, "mid": 0.062, "hero": 0.055}[quality]
    # fine only where a lens really shows it large: cells of about 15 to 25 pixels at the most. hero: the shots in which the tree fills the picture; mid: all the others (core/shots.py)
    shots = HERO if quality == "hero" else MID
    px = T.pixels(heaps[:, :3], heaps[:, 3], shots)
    grade = np.searchsorted((130, 210, 330, 570), px)
    if quality != "proxy":                                                       # near a lens a heap has a broken outline: small ones on and beside the large ones, or it looks like fingers of dough
        r6 = np.random.default_rng(66)
        big = np.repeat(np.flatnonzero(grade >= 3), 4)
        n6, h6 = len(big), heaps[big]
        a6, d6, q6 = r6.uniform(0, TAU, n6), h6[:, 3] * r6.uniform(0.45, 1.12, n6), h6[:, 3] * r6.uniform(0.16, 0.42, n6)
        sat = np.column_stack([h6[:, 0] + d6 * np.cos(a6), h6[:, 1] + d6 * np.sin(a6), h6[:, 2] + h6[:, 4] * r6.uniform(-0.15, 0.75, n6) * (1 - 0.6 * (d6 / h6[:, 3]) ** 2), q6, q6 * r6.uniform(0.7, 1.0, n6), q6 * 0.7])
        ok6 = (T.capsule_gap(sat[:, :3], T.climbers()) > q6 + 0.05) & (T.garland_gap(sat[:, :3]) > q6 + 0.02) & (T.capsule_gap(sat[:, :3], T.lanes()) > q6) & (T.capsule_gap(sat[:, :3], T.bodies()) > q6)
        heaps, grade = np.concatenate([heaps, sat[ok6]]), np.r_[grade, grade[big][ok6]]
    tree_ = KDTree(len(LX))                                                       # the bulbs have melted themselves free: no ball of snow with a bulb in its middle (only the socket would stick out)
    for i, q in enumerate(LX):
        tree_.insert(q, i)
    tree_.balance()
    keep = np.ones(len(heaps), bool)
    for i, h in enumerate(heaps):
        for q, _, d in tree_.find_range(h[:3], float(max(h[3:6]))):
            z = q[2] - h[2]
            if ((q[0] - h[0]) ** 2 + (q[1] - h[1]) ** 2) / h[3] ** 2 + (z / (h[4] if z > 0 else h[5])) ** 2 < 0.92:
                keep[i] = False
                break
    print(f"[film] {ASSET_ID}: {int((~keep).sum())} balls of snow melted round the bulbs")
    heaps, grade = heaps[keep], grade[keep]
    on = K.Bag()
    for i, cell in enumerate({"proxy": (0.10, 0.10, 0.10, 0.085, 0.085), "mid": (0.088, 0.075, 0.060, 0.050, 0.040), "hero": (0.088, 0.072, 0.056, 0.042, 0.028)}[quality]):
        if (grade == i).any():
            on.add(*W.lumps(heaps[grade == i], cell, rough=((0.24, 0.022), (0.10, 0.013), (0.055, 0.006)) if i > 1 else ((0.24, 0.016), (0.085, 0.008))))
    r7 = np.random.default_rng(12)                                               # a bank of snow round the foot of the trunk, between the roots
    an = np.arange(46) * TAU / 46 + r7.uniform(-0.1, 0.1, 46)
    rr = r7.uniform(1.55, 2.25, 46)
    w = r7.uniform(0.28, 0.52, 46)
    on.add(*W.lumps(np.column_stack([rr * np.sin(an), -rr * np.cos(an), r7.uniform(-0.06, 0.02, 46), w, w * r7.uniform(0.35, 0.6, 46), np.full(46, 0.12)]), max(vox, 0.03), melt=0.05, rough=((0.35, 0.03), (0.12, 0.010))))
    on.add(*W.lumps(SK.low_snow(), max(vox, 0.045), rough=((0.24, 0.016), (0.10, 0.010))))
    boxed = SK.parcels()
    r9, caps = np.random.default_rng(71), []
    for q in boxed:                                                             # snow lies on some of the parcels, blown towards one corner
        if q["snow"] and not any(abs(o["c"][0] - q["c"][0]) + abs(o["c"][1] - q["c"][1]) < 0.35 and o["c"][2] > q["c"][2] for o in boxed):
            u, v = A([math.cos(q["yaw"]), math.sin(q["yaw"]), 0]), A([-math.sin(q["yaw"]), math.cos(q["yaw"]), 0])
            for k in range(9):
                w = r9.uniform(0.10, 0.19) * min(q["size"][:2])
                caps.append((*(q["c"] + u * q["size"][0] * r9.uniform(-0.42, 0.10) + v * q["size"][1] * r9.uniform(-0.40, 0.34) + (0, 0, 0.5 * q["size"][2] + 0.004)), w * 1.25, w * 0.45, 0.02))
    if caps:
        on.add(*W.lumps(A(caps), max(0.018, vox * 0.45), melt=0.02, rough=((0.10, 0.007),)))
    fine = {"proxy": 0.05, "mid": 0.04, "hero": 0.022}[quality]                       # the perches: only the shots with the hero tree come near
    line2 = line[(tc > 1.2) & ((tc < 2.6) | (tc > 3.6))]                            # the bough of the cane carries some too
    r5 = np.random.default_rng(9)
    on.add(*W.lumps(np.column_stack([line2 + (0, 0, 0.055), r5.uniform(0.05, 0.105, len(line2)), r5.uniform(0.04, 0.065, len(line2)), np.full(len(line2), 0.03)]), max(fine, 0.03), rough=((0.10, 0.006),)))
    for i, (p, a) in enumerate(zip(P, ang)):
        if S.P_KIND[i] == "branch":
            B0, top = perch_snow(p, A([math.sin(a), -math.cos(a), 0]), i, 0.9 if i < 11 else 0.55)
            if i == 10:                                                             # perch 11: from below its rim stood before his mouth in SH080 f1637-1641 (08). The first five balls carry his feet and stay
                stay = (np.arange(len(B0)) < 5) | (np.linalg.norm(B0[:, :3] - (-1.54, 1.38, 18.42), axis=1) > 0.31)
                B0, top = B0[stay], top[stay]
            on.add(*W.lumps(B0, fine, melt=0.012, rough=((0.09, 0.004),), flat=top, seed=i))
    on.add(*W.lumps(NE.snow(), max(fine, 0.022), rough=((0.10, 0.008), (0.035, 0.004))))
    B0, top = perch_snow(rec, rec * (1, 1, 0) / math.hypot(*rec[:2]), 30)
    on.add(*W.lumps(B0, fine, melt=0.012, rough=((0.09, 0.004),), flat=top, seed=30))
    sv, sf = on.verts(), np.concatenate(on.Q)
    hol = W.hollows(sv, sf)
    if quality != "proxy":                                                       # small clods and crumbs where a lens is near enough to see them, never under somebody's feet
        mid = sv[sf].mean(1)
        k = T.pixels(mid[::7], 0.05, shots)
        near = np.repeat(np.clip((k - 260) / 500, 0, 1.5), 7)[:len(sf)]
        flat = np.min([np.where(np.abs(mid[:, 2] - p[2]) < 0.10, np.hypot(mid[:, 0] - p[0], mid[:, 1] - p[1]), 9.0) for p in (*P, rec, A(S.NEST) - (0, 0, 0.03))], 0)
        cv, cf, at = W.crumbs(sv, sf, near * (flat > 0.30), {"mid": 5000, "hero": 13000}[quality], 7, (0.004, 0.015), lambda X: (T.capsule_gap(X, T.bodies()) > 0.02) & (T.capsule_gap(X, T.climbers()) > 0.04))
        on.add(cv, cf, loose=1.0)
        hol = np.r_[hol, hol[at] * 0.4]
        sv, sf = on.verts(), np.concatenate(on.Q)
    on.object(f"{ASSET_ID}_snow", col, root, [snowy], hollow=hol, lamp=W.lamplight(sv, W.normals(sv, sf), *lamps) * LAMP + ambient(sv), inner=1.0 - S.smooth(0.86, 1.02, np.hypot(sv[:, 0], sv[:, 1]) / np.maximum(S.tree_radius(sv[:, 2]), 0.3)))
    print(f"[film] {ASSET_ID}: snow {len(heaps)} balls, {int((grade > 1).sum())} of them large in a picture, {int((grade > 2).sum())} very large, {len(sf)} faces; twigs taken out of the lanes {int((~see).sum())}")
    inside = T.inner_sprays()
    deep = ~T.poking(inside["base"], tips(inside), heaps) & (T.capsule_gap(inside["base"], T.bodies()) > 0) & (T.capsule_gap(tips(inside), T.bodies()) > 0)
    shade = K.tree_material("TREE_inner", "#114A48", "#3C9478", "#B9CBEA", lights=ctrl, lights_level=0.75)
    put_sprays(f"{ASSET_ID}_inner", col, root, spray_shapes("proxy" if quality == "proxy" else "mid", shade, "inner"), {k: v[deep] for k, v in inside.items()}, shade, lamps)

    # ---- perch 10: it bends at the trunk; its snow is an object of its own that goes away
    p, a = P[9], ang[9]
    yaw = a - math.pi / 2                                                       # local +X points out of the tree
    origin = S.polar(a, 0.30, p[2] + 0.22)
    bag = K.Bag()
    o = perch_branch(bag, p, p[2] + 0.22, end=0.60, thick=0.095, seg=thick_seg)
    bag.V = [local(v, origin, yaw).astype("f") for v in bag.V]
    b10 = hinge(f"{ASSET_ID}_perch10", col, root, origin, yaw, bag.mesh(f"{ASSET_ID}_perch10", [limbs], lamp=np.repeat(WARM[None] * 3, bag.n, 0)))
    mk.drive_value(b10, "rotation_euler", ctrl, "perch10", index=1, scale=BEND)
    q = join(perch_sprays(p, o, 310, 13), perch_pad(p, o, 10))
    where = q["base"].copy()
    q["base"], q["yaw"] = local(q["base"], origin, yaw), q["yaw"] - yaw
    put_sprays(f"{ASSET_ID}_perch10_sprays", col, b10, shapes, q, needle, lamps, where)
    r10, B0 = np.random.default_rng(110), []
    for x in np.linspace(-0.92, 0.46, 30):                                      # a thick loose roll along the bough, wider where he lands, with lumps that hang over its sides
        w = 0.17 + 0.10 * math.exp(-((x + 0.02) / 0.30) ** 2) - 0.07 * S.smooth(0.25, 0.46, x)
        B0.append((x, r10.uniform(-0.05, 0.05), 0.0, w * r10.uniform(0.75, 1.1), r10.uniform(0.050, 0.092), 0.06))
        B0.append((x + r10.uniform(-0.05, 0.05), r10.choice([-1, 1]) * w * r10.uniform(0.55, 0.95), -0.02, r10.uniform(0.055, 0.105), r10.uniform(0.045, 0.07), 0.05))
    B0 = A(B0)
    B0[:, 2] += p[2] - origin[2] - 0.030 - 0.02 * B0[:, 0] + 0.10 * S.smooth(-0.4, -0.95, B0[:, 0])
    B0[:, 0] += math.hypot(*p[:2]) - 0.30
    V, F = W.lumps(B0, {"proxy": 0.04, "mid": 0.02, "hero": 0.013}[quality], melt=0.014, rough=((0.10, 0.008),), flat=np.full(len(B0), p[2] - origin[2] - 0.012))
    cap = K.link(f"{ASSET_ID}_perch10_snow", K.mesh(f"{ASSET_ID}_perch10_snow", V, F, [snowy], 0, True, {"lamp": np.repeat(WARM[None] * 3, len(V), 0)}), col, b10)
    d = cap.driver_add("hide_render").driver
    v = d.variables.new()
    v.name, v.targets[0].id, v.targets[0].data_path = "v", ctrl, '["perch10"]'
    d.type, d.expression = "SCRIPTED", "v > 0.5"

    # ---- the two ornaments he stands on: they hang from a point behind him, by two ribbons on their shoulder, so that their top is free
    for i, prop, rad, hexc, pat in ((2, "sway03", 0.65, "#B51F2E", "band"), (11, "sway12", 0.35, "#1F8E98", "stripes")):
        p, a = P[i], ang[i]
        o, yaw = A([math.sin(a), -math.cos(a), 0]), a - math.pi / 2
        back = min(0.95, math.hypot(*p[:2]) - 0.30)
        origin = p - o * back + (0, 0, 1.75)
        k = K.Bag()
        ns = {"proxy": 32, "mid": 48, "hero": 96}[quality]
        ball = p - (0, 0, rad)
        k.add(*K.ball(local(ball, origin, yaw), rad, ns, ns // 2))
        h = hinge(f"{ASSET_ID}_ornament{i + 1:02d}", col, root, origin, yaw, None)
        glass = mk.simple_material(f"{ASSET_ID}_glass{i}", hexc, rough=0.06, metal=0.85, coat=1.0)
        k.object(f"{ASSET_ID}_ornament{i + 1:02d}_ball", col, h, [glass])
        r = K.Bag()
        for sg in (-1, 1):
            g0 = local(ball, origin, yaw) + rad * 0.985 * A([-0.86, 0.34 * sg, 0.38]) / np.linalg.norm([0.86, 0.34, 0.38])
            r.add(*K.tube(A([(0, 0.02 * sg, 0), g0 * 0.5 + (0, 0.03 * sg, 0), g0]), 0.020, 6))
            r.add(*K.ball(g0, 0.06, 10, 6))
        r.object(f"{ASSET_ID}_ornament{i + 1:02d}_ribbon", col, h, [gold])
        mk.drive_value(h, "rotation_euler", ctrl, prop, index=1, scale=math.radians(-9))
        # the twig above it that carries it
        w2 = K.Bag()
        w2.add(*K.tube(A([origin * (0.15, 0.15, 1) + (0, 0, 0.30), origin + (0, 0, 0.03), origin + o * 0.12 + (0, 0, 0.0)]), [0.075, 0.055, 0.03], 7), wood=1.0)
        w2.object(f"{ASSET_ID}_ornament{i + 1:02d}_twig", col, root, [needle])

    # ---- the candy cane: hangs over its bough by the crook, vertical shaft, radius 0.05
    yaw = ca - math.pi / 2
    top = c["top"]
    origin = S.polar(ca, cr, top[2] + 0.17 + 0.05)
    zs = np.linspace(c["bottom"][2], top[2], 26)
    t = np.linspace(0, math.pi * 1.12, 15)[1:]
    line = np.concatenate([np.stack([np.full(26, 0.17), np.zeros(26), zs - origin[2]], 1), np.stack([0.17 * np.cos(t), 0 * t, top[2] - origin[2] + 0.17 * np.sin(t)], 1)])
    V, F = K.tube(line, c["radius"], {"proxy": 12, "mid": 20, "hero": 40}[quality])
    ns = {"proxy": 12, "mid": 20, "hero": 40}[quality]
    me = K.mesh(f"{ASSET_ID}_cane", V, F, [mat_lib.get("candy_stripe", coords="uv", pitch=0.22)], 0, True)
    ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    uv = np.concatenate([np.stack([np.tile(np.arange(ns) / ns, len(line)), np.repeat(ln, ns)], 1), [[0, 0], [0, ln[-1]]]])
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", vi)
    luv = uv[vi]
    size = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get("loop_total", size)
    st = np.r_[0, np.cumsum(size)[:-1]]
    for a0, m0 in zip(st, size):                                                # the seam: u runs on past 1 there
        u0 = luv[a0:a0 + m0, 0]
        if u0.max() - u0.min() > 0.5:
            luv[a0:a0 + m0, 0] = np.where(u0 < 0.5, u0 + 1, u0)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", luv.astype("f").ravel())
    h = hinge(f"{ASSET_ID}_candycane", col, root, origin, yaw, me)
    mk.drive_value(h, "rotation_euler", ctrl, "cane", index=1, scale=math.radians(-14))

    # ---- the garland: a clear half-pipe, 0.9 m wide and 0.16 m deep, on a fat body
    G, u = T.garland()
    k = {"proxy": 6, "mid": 3, "hero": 2}[quality]
    pick = np.unique(np.r_[np.arange(0, len(G), k), len(G) - 1])
    x = np.linspace(-0.45, 0.45, {"proxy": 9, "mid": 15, "hero": 25}[quality])
    prof = [(q, 0.16 * (q / 0.45) ** 2) for q in x] + [(0.53, 0.185), (0.60, 0.13), (0.62, 0.0), (0.56, -0.18), (0.40, -0.34), (0.16, -0.42), (-0.16, -0.42), (-0.40, -0.34),
                                                      (-0.56, -0.18), (-0.62, 0.0), (-0.60, 0.13), (-0.53, 0.185)]
    V, F = K.sweep(G[pick], A(prof), True, T.garland_width(u[pick]))
    m = len(prof)
    end = (u[pick] - 1.0) * float(np.linalg.norm(np.diff(G, axis=0), axis=1).sum())                          # metres to the end: there the stuffing gets thin and goes over into a bough (kicker06)
    V = (G[pick][:, None] + (V.reshape(-1, m, 3) - G[pick][:, None]) * np.where(np.arange(m) < len(x), 1.0, T.shrink(end[:, None], A(prof)[None, :, 1]))[..., None]).reshape(-1, 3)
    V.reshape(-1, m, 3)[:, :len(x), 2] -= (0.035 * S.smooth(-0.95, -0.66, end))[:, None]                      # under the packed snow the velvet lies deeper, or it shows red in the worn track (SH080 f1450)
    s = u[pick] * float(np.linalg.norm(np.diff(G, axis=0), axis=1).sum())
    part = np.full(m, 2)                                                          # outside: fir green; the channel: red cloth with narrow gold bands; the lip: a gold cord
    part[:len(x) - 1], part[[len(x) - 1, len(x), m - 2, m - 1]] = 0, 1
    gb = K.Bag()
    gb.add(V, F[:, ::-1], np.where((part[None] < 0) | (0 * s[:-1, None] > 0), 1, part[None]).ravel())
    e = [len(V) - m, 0]
    gb.add(np.concatenate([V[-m:], G[pick][-1:] - (0, 0, 0.09), V[:m], G[pick][:1] - (0, 0, 0.20 * T.garland_width(0.0))]),
           np.concatenate([[(i, (i + 1) % m, m) for i in range(m)], [((i + 1) % m + m + 1, i + m + 1, 2 * m + 1) for i in range(m)]]), 2)
    pr = A(prof)
    ac = np.r_[pr[:len(x), 0], 0.45 + np.cumsum(np.linalg.norm(np.diff(pr[len(x) - 1:], axis=0), axis=1))]                  # across the channel, then on round the outside
    tail = [np.full(m, s[-1]), [s[-1]], np.full(m, s[0]), [s[0]]]
    gb.object(f"{ASSET_ID}_garland", col, root, [red, gold, K.garland_hull()], along=np.concatenate([np.repeat(s, m), *tail]), across=np.concatenate([np.tile(ac, len(s)), ac, [0.0], ac, [0.0]]))
    rb = K.Bag()                                                                # the ribbon: two faces across, lifted in the middle, so that light runs along it
    for X in T.garland_ribbon():
        mid = X.mean(1)
        n0 = np.cross(np.gradient(mid, axis=0), X[:, 1] - X[:, 0])
        n0 *= (np.sign((n0 * (mid - mid.mean(0))).sum()) / np.maximum(np.linalg.norm(n0, axis=1), 1e-9))[:, None]
        V = np.stack([X[:, 0], X[:, 0] * 0.75 + X[:, 1] * 0.25 + n0 * 0.014, mid + n0 * 0.020, X[:, 0] * 0.25 + X[:, 1] * 0.75 + n0 * 0.014, X[:, 1]], 1)
        rb.add(V.reshape(-1, 3), K.grid_faces(5, len(X)))
    rb.object(f"{ASSET_ID}_garland_ribbon", col, root, [mk.simple_material(f"{ASSET_ID}_ribbon", "#E0A63A", rough=0.28, metal=0.35, sheen=0.5)])
    kb = K.Bag()                                                                # ... and at its end the bough, packed with snow like a ski jump
    for q, r in KI.wood():
        kb.add(*K.tube(q, r, {"proxy": 6, "mid": 8, "hero": 14}[quality]), wood=1.0)
    kv = kb.verts()
    kb.object(f"{ASSET_ID}_kicker_wood", col, root, [limbs], lamp=W.lamplight(kv, None, *lamps) * LAMP + WARM)
    B0, top = KI.snow()
    free = A([not tree_.find_range(q, float(max(h[3:6])) * 0.95) for q, h in zip(KI.bend(B0[:, :3]), B0)])       # the bulbs have melted themselves free here too
    print(f"[film] {ASSET_ID}: {int((~free).sum())} of {len(B0)} balls of snow melted round the bulbs of the ski jump")
    B0, top = B0[free], top[free]
    kc = 0
    kv, kf = W.lumps(B0, {"proxy": 0.06, "mid": 0.030, "hero": 0.014}[quality], melt=0.011, rough=((0.20, 0.012), (0.075, 0.008), (0.036, 0.0045)), flat=top, seed=21)
    worn = np.exp(-(kv[:, 1] / 0.25) ** 2) * S.smooth(-1.2, -0.7, kv[:, 0]) * S.smooth(-0.06, -0.01, kv[:, 2]) * (kv[:, 2] < 0.05)
    kv[:, 2] -= worn * (0.006 + 0.005 * np.sin(kv[:, 1] * 61 + 1.5 * np.sin(kv[:, 0] * 4)))                # long grooves of those who slid here before him
    kv = KI.bend(kv)
    kn, hol = W.normals(kv, kf), W.hollows(kv, kf)
    lit = W.lamplight(kv, kn, *lamps) * LAMP + ambient(kv)
    if quality != "proxy":
        cv, cf, at = W.crumbs(kv, kf, np.ones(len(kf)), {"mid": 600, "hero": 1800}[quality], 6, (0.004, 0.015))
        kc = len(cv)
        kv, kf, lit, hol = np.concatenate([kv, cv]), np.concatenate([kf, cf + len(kv)]), np.concatenate([lit, lit[at]]), np.r_[hol, hol[at] * 0.4]
    K.link(f"{ASSET_ID}_kicker_snow", K.mesh(f"{ASSET_ID}_kicker_snow", kv, kf, [snowy], 0, True, {"lamp": lit, "hollow": hol, "loose": np.r_[np.zeros(len(kv) - kc), np.ones(kc)]}), col, root)
    posts = K.Bag()                                                             # where it leaves the boughs it stands on striped posts
    low = G[(G[:, 2] < 3.3)]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(low, axis=0), axis=1))]
    for q in np.arange(0.4, d[-1] - 0.3, 2.3):
        g0 = A([np.interp(q, d, low[:, i]) for i in range(3)])
        posts.add(*K.tube(A([(g0[0], g0[1], -0.2), (g0[0], g0[1], g0[2] - 0.36)]), 0.075, 10))
    posts.object(f"{ASSET_ID}_posts", col, root, [mat_lib.get("candy_stripe", pitch=0.5, coords="object")])

    # ---- the lights
    rng = np.random.default_rng(17)
    at = np.clip(tree_lit_at(LX[:, 0], LX[:, 1], LX[:, 2]) + rng.uniform(-0.006, 0.006, len(LX)), 0.0, 1.0)
    LC = LC * A([1.0, 0.55, 0.65, 0.80, 0.70, 0.60])[:, None]                             # equally bright, they would all wash out to pastel
    k = LH == list(T.COLOURS).index("gold")                                         # for wide pictures (kit06.wide) two of three amber bulbs take another colour: gold from everywhere adds up to brown
    LW = np.where(k & (np.random.default_rng(18).random(len(LH)) < 0.70), np.random.default_rng(19).choice([i for i in range(len(LC)) if i != list(T.COLOURS).index("gold")], len(LH)), LH)
    ns = {"proxy": 5, "mid": 14, "hero": 14}[quality]                             # each sits in a green socket with a brass collar and hangs by a bit of cable
    one, cap2 = K.Bag(), K.Bag()
    one.add(*K.ball((0, 0, 0), (1, 1, 1.12), *{"proxy": (7, 5), "mid": (24, 15), "hero": (24, 15)}[quality]))
    cap2.add(*K.tube(A([(0, 0, 0.86), (0, 0, 1.02), (0, 0, 1.55), (0, 0, 1.62)]), [0.46, 0.50, 0.40, 0.16], ns), wood=0.0)
    cap2.add(*K.tube(A([(0, 0, 1.55), (0.02, 0.02, 1.75), (0.0, 0.0, 1.95)]), 0.10, max(4, ns // 2)))
    cap2.add(*K.tube(A([(0, 0, 0.90), (0, 0, 0.94), (0, 0, 1.03), (0, 0, 1.08)]), [0.57, 0.62, 0.62, 0.52], ns), mat=1)
    socket, collar = mk.simple_material(f"{ASSET_ID}_socket", "#2F7A66", rough=0.40), mk.simple_material(f"{ASSET_ID}_collar", "#D9B36A", rough=0.30, metal=1.0)
    none = np.zeros((len(LX), 3))
    for name, bag, mat, more in (("bulbs", one, bulb, {"lit_at": at, "tint": LC[LH], "tint_wide": LC[LW]}), ("sockets", cap2, socket, {})):      # one bulb and one socket, instanced: 3,200 of each cost no memory
        K.scatter(f"{ASSET_ID}_{name}", col, root, K.shapes_collection(f"{ASSET_ID}_one_{name}_{quality}", [bag.mesh(f"{ASSET_ID}_one_{name}", [mat] if name == "bulbs" else [mat, collar])]), LX, none[:, 0], none, LZ, [mat] if name == "bulbs" else [mat, collar], far=0.00042 if name == "bulbs" else 0.0, **more)
    # ---- cones in twos and threes under the twigs (limb06): plum-brown scales with frosted rims
    cn = LB.cones()
    V, F, tp = LB.cone(quality)
    scaly = K.cone_material(ctrl)
    K.scatter(f"{ASSET_ID}_cones", col, root, K.shapes_collection(f"{ASSET_ID}_one_cone_{quality}", [K.mesh(f"{ASSET_ID}_one_cone", V, F, [scaly], 0, True, {"tip": tp})]), cn["pos"], np.zeros(len(cn["pos"])), cn["turn"], cn["size"], [scaly],
              lamp=W.lamplight(cn["pos"] - (0, 0, 0.12), None, *lamps) * LAMP + ambient(cn["pos"]))
    under_the_tree(quality, col, root, snowy, lamps, boxed)

    # ---- baubles of mirrored glass; every one an object of its own, because the patterns of 02's glass need the middle of each ball
    looks = (dict(color="#B3131F", pattern="plain", rough=0.03), dict(color="#D49A2E", pattern="band", color2="#FFF3D2", rough=0.05), dict(color="#0F6F78", pattern="plain", rough=0.03),
             dict(color="#5B3596", pattern="stripes", color2="#E9C46A", rough=0.05), dict(color="#C2202C", pattern="snow", color2="#F2F6FF", rough=0.05), dict(color="#0F5E8C", pattern="glitter", color2="#F4DDA0", rough=0.05), dict(color="#FFB02E", pattern="band", color2="#FFF1CF", rough=0.05, glow=0.40))
    ns = {"proxy": 24, "mid": 64, "hero": 128}[quality]
    V, F = K.ball((0, 0, 0), 1.0, ns, ns // 2)
    glass = [K.mesh(f"{ASSET_ID}_bauble{i}", V, F, [mat_lib.get("ornament_glass", **q)], 0, True) for i, q in enumerate(looks)]
    brass = mk.simple_material(f"{ASSET_ID}_cap", "#C9973F", rough=0.28, metal=1.0)
    hang, tops = K.Bag(), []
    for j, (c0, r0, i) in enumerate(T.ornaments() + T.garland_baubles()):
        pick = (i, i, i + 2 if i > 1 else i + 4)[j % 3]
        if SK.behind_him(c0[None], 760.0)[0]:                                     # near his head no ball competes with his red hat
            pick = 6 if np.linalg.norm(c0 - A([3.62, -6.3, 1.03])) < 0.5 else (2, 5, 3)[int(abs(c0[0]) * 10) % 3]      # that one hangs large at the right edge of SH020: clean gold, far enough from the hat. By place, not by number: the list changes with the cameras
        ob = K.link(f"{ASSET_ID}_bauble_{j:02d}", glass[pick], col, root)
        ob.location, ob.scale, ob.rotation_euler = c0, (r0, r0, r0), (0.05 * math.sin(j * 3.1), 0.05 * math.cos(j * 1.7), j * 1.9)
        h = 0.10 * r0 + 0.018
        nn = 12 if quality == "proxy" else 28
        a = np.arange(nn) / nn * TAU
        V1, F1 = K.tube(A([c0 + (0, 0, r0 * 0.955), c0 + (0, 0, r0 + h * 0.8), c0 + (0, 0, r0 + h), c0 + (0, 0, r0 + h * 1.05)]), [0.27 * r0, 0.24 * r0, 0.19 * r0, 0.02 * r0], nn)      # the crimped cap
        V1[:nn, 2] -= 0.02 * r0 * (np.arange(nn) % 2)
        hang.add(V1, F1)
        k = np.linspace(-0.4, TAU - 0.9, 14)
        hang.add(*K.tube(c0 + (0, 0, r0 + h + 0.075 * r0) + np.stack([0.09 * r0 * np.sin(k), 0 * k, -0.09 * r0 * np.cos(k)], 1), 0.018 * r0 + 0.002, 6))
        hang.add(*K.tube(A([c0 + (0, 0, r0 + h + 0.15 * r0), c0 + (0.01, 0.0, r0 + 0.26 + 0.3 * r0)]), 0.006, 5))
        if j % 2 == 0 and r0 > 0.24:                                              # snow on every second big one
            r6 = np.random.default_rng(j)
            tops += [(*(c0 + r0 * A([math.sin(q) * math.cos(b2), math.sin(q) * math.sin(b2), math.cos(q)])), r0 * w, r0 * w * 0.45, r0 * 0.10)
                     for q, b2, w in zip(r6.uniform(0.12, 0.62, 12), np.arange(12) * 2.4, r6.uniform(0.13, 0.24, 12))]
    hang.object(f"{ASSET_ID}_hooks", col, root, [brass])
    V, F = W.lumps(A(tops), max(0.012, vox * 0.5), melt=0.012, rough=((0.09, 0.006),))
    K.link(f"{ASSET_ID}_bauble_snow", K.mesh(f"{ASSET_ID}_bauble_snow", V, F, [snowy], 0, True, {"lamp": W.lamplight(V, W.normals(V, F), *lamps) * LAMP + ambient(V)}), col, root)
    print(f"[film] {ASSET_ID}: {len(Q['base'])} sprays, {len(LX)} bulbs, {len(cut)} boughs")
    return col
