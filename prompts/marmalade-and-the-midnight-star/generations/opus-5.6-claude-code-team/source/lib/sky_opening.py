"""02 LOOKDEV: the aurora behind the flake at the opening, SH010 f1-96. Folded curtains of light as real ribbons, far away in the north; only the camera sees them, so the light on the flake stays as 08 set it.
A ribbon seen edge-on is bright by itself, that draws the folds. Rays and folds are made wide enough to be read through the blur of the lens (a point is 1 degree wide at f1, 2 at f57).
lib/grade.py calls build() when SH010 is assembled; the sky itself (lib/sky.py) and every other shot stay as they are."""
import math

import bpy
import numpy as np

from core import anim
from lib.mat_nodes import G, S

NAME = "ENV_opening_aurora"
FAR = 1500.0                              # metres to a ribbon at distance 1
EYE = np.array([0.0, -352.7, 112.8])      # where the lens is f1-40
OUT = (58, 70)                            # they go out while the lens dives through the flake; from here on the sky is the usual one

# azimuth in degrees (0 north, + right), distance, drift until f70 (degrees, distance). A ribbon that comes nearer climbs in the picture.
# foot: height of the lower edge / FAR; amount; reach: how high the rays go
RIBBONS = dict(
    hero=dict(path=[(19, .74, -1, 0), (13, .80, -1.2, .01), (9.0, .88, -1.6, .02), (5.6, 1.00, -1.8, .02), (3.0, 1.10, -1.2, .03), (2.9, 1.17, -.4, .02), (5.6, 1.20, .6, .0), (7.0, 1.26, .9, .0), (3.5, 1.33, .2, .0),
                    (-2.0, 1.36, -.8, -.02), (-7.0, 1.26, -1.2, -.02), (-11.0, 1.08, -1.4, .0), (-15.5, .95, -1.4, .0), (-23, .84, -1, 0)], foot=0.575, amount=1.0, reach=0.17, seed=0.0, wide=1.0, dim=(-9.0, -0.5, 0.45), start=0.62),
    back=dict(path=[(20, 1.30, 0, 0), (13, 1.42, .8, .0), (9, 1.62, 1.0, .02), (10, 1.76, .6, .03), (5, 1.80, .2, .0), (-1, 1.66, -.4, .0), (-5.5, 1.60, -1.0, .0), (-6.5, 1.72, -1.2, .02), (-10, 1.80, -1.0, .0),
                    (-15, 1.62, -.5, .0), (-22, 1.5, 0, 0)], foot=0.50, amount=0.30, reach=0.30, seed=7.0, wide=1.0, dim=None),
    low=dict(path=[(26, .98, -1, .0), (17, 1.02, -1.4, .02), (11.0, 1.10, -1.8, .03), (7.4, 1.26, -1.8, .04), (5.4, 1.42, -1.2, .05), (6.6, 1.54, -.4, .0), (9.0, 1.62, -.2, .0), (5.0, 1.76, -.2, .0), (-2, 1.74, -.8, .0),
                   (-7.5, 1.50, -1.4, -.03), (-11, 1.26, -1.2, -.02), (-16, 1.10, -.6, .0), (-25, 1.0, 0, 0)], foot=0.262, amount=0.50, reach=0.17, seed=13.0, wide=0.36, dim=(-7.0, 1.0, 0.55)))


def curve(P, n):
    """n points on a smooth curve through P (Catmull-Rom, centripetal), evenly spaced."""
    P = np.asarray(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]):
        t = np.linspace(0, 1, 60, endpoint=False)[:, None]
        k0, k1, k2 = (max(np.linalg.norm(v), 1e-6) ** 0.5 for v in (b - a, c - b, d - c))
        m1 = (c - b) + k1 * ((b - a) / k0 - (c - a) / (k0 + k1))
        m2 = (c - b) + k1 * ((d - c) / k2 - (d - b) / (k1 + k2))
        out.append((2 * t ** 3 - 3 * t ** 2 + 1) * b + (t ** 3 - 2 * t ** 2 + t) * m1 + (-2 * t ** 3 + 3 * t ** 2) * c + (t ** 3 - t ** 2) * m2)
    X = np.vstack(out + [P[-1:]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
    u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, X[:, i]) for i in range(X.shape[1])], 1)


def plan(path, moved):
    p = np.asarray(path, float)
    a, r = np.radians(p[:, 0] + moved * p[:, 2]), p[:, 1] + moved * p[:, 3]
    return np.stack([r * np.sin(a), r * np.cos(a)], 1)


def material():
    m = bpy.data.materials.new(NAME)
    m["film_key"] = NAME
    m.use_nodes = True
    g = G(m.node_tree)
    s, h = g.attr("along"), g.attr("up")
    seed, amount, reach = (g.attr(k, "Fac", "OBJECT") for k in ("seed", "amount", "reach"))
    on = g.attr("on", "Fac", "OBJECT")
    t = g.time(1.0)
    wide = g.attr("wide", "Fac", "OBJECT")
    n = lambda f, k, sp: g.noise(g.vec(s * wide * f + t * sp, seed + k, t * 0.10), 1.0, 1.0, 0.5)
    broad = g.map(n(13.0, 0.0, 0.10), 0.32, 0.64, 0.04, 1.0, smooth=True)                 # bundles of rays, 3 to 4 degrees wide
    ray = g.map(n(36.0, 3.0, 0.22), 0.36, 0.62, 0.06, 1.0, smooth=True)                   # the rays, 1 to 1.5 degrees
    fine = g.map(n(95.0, 5.0, 0.35), 0.3, 0.7, 0.75, 1.15)
    tall = reach * (0.25 + broad * 0.65 + ray * 0.55)
    rays = (0.10 + ray * 0.90) * (0.18 + broad * 0.82) * fine
    foot = g.step(h, 0.0, 0.012)
    edge = g.math("EXPONENT", h * -40.0 * g.math("POWER", wide, 0.4)) * (0.12 + broad * 0.50 + ray * 0.45)
    body = g.math("EXPONENT", h / tall * -1.35) * rays
    q = h / tall
    col = g.ramp(q, [(0.0, "#2CF5B6"), (0.16, "#18DCC0"), (0.40, "#269CEE"), (0.72, "#6A62FF"), (1.0, "#B050FF")])
    N, I = g.geo("Normal"), g.geo("Incoming")
    thick = 1.0 / g.max(abs(g.dot(N, I)), 0.16)                                          # the way through the sheet: longer where it is seen from the side
    e = g.emission(col, foot * (edge * 1.0 + body * 3.0) * thick * amount * on * g.attr("level") * 0.235)
    g.output(g.addsh(g.transparent(), e))
    m.cycles.emission_sampling = "NONE"
    return m


def quiet_sky(scene, ob, k=0.20):
    """The usual aurora, two flat bands so near the lens, goes down to k while the ribbons are lit. Only on the way to the camera: mirrors, ice and snow keep it as it is."""
    w = scene.world
    if w is None or not w.node_tree or w.get("opening"):
        return False
    t = w.node_tree
    bgs = [n for n in t.nodes if n.type == "BACKGROUND"]
    cam = next((l.from_node for n in t.nodes if n.type == "LIGHT_PATH" for l0 in n.outputs["Is Camera Ray"].links for l in l0.to_node.inputs[2].links), None)       # the shader camera rays get
    if cam not in bgs:
        return False
    stars = cam.inputs["Color"].links[0].from_node                                        # (base + aurora) + stars, see lib/sky.py world()
    both = stars.inputs[6].links[0].from_node
    link = both.inputs[7].links[0]
    if any(l.to_node != both for l in link.from_socket.links):
        return False
    g = G(t, clear=False)
    src = S(g, link.from_socket)
    t.links.remove(link)
    g.put(both.inputs[7], g.tint(src, 1.0 - g.driven(ob, "on") * (1.0 - k)))
    w["opening"] = True
    return True


def build(scene, first=1, ribbons=None):
    for o in [o for o in bpy.data.objects if o.name.startswith(NAME)]:
        bpy.data.objects.remove(o)
    col = bpy.data.collections.get(NAME) or bpy.data.collections.new(NAME)
    if col.name not in scene.collection.children:
        scene.collection.children.link(col)
    m = material()
    nh = 26
    H = np.linspace(0, 1, nh) ** 1.6
    for name, r in (ribbons or RIBBONS).items():
        n = 420
        A, B = (curve(plan(r["path"], k), n) for k in (0.0, 1.0))
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
        up = H * r["reach"] * 3.2
        solid = lambda X: np.stack([np.repeat(X[:, 0], nh), np.repeat(X[:, 1], nh), np.tile(r["foot"] + up, n)], 1) * FAR
        i, j = np.meshgrid(np.arange(n - 1), np.arange(nh - 1), indexing="ij")
        q = (i * nh + j).ravel()
        me = bpy.data.meshes.new(f"{NAME}_{name}")
        me.from_pydata(solid(A).tolist(), [], np.stack([q, q + nh, q + nh + 1, q + 1], 1).tolist())
        me.shade_smooth()
        me.materials.append(m)
        level = np.ones(n)                                                               # quieter behind the flake: white ice needs a dark ground
        if r["dim"]:
            az, (lo, hi, k) = np.degrees(np.arctan2(A[:, 0], A[:, 1])), r["dim"]
            z = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
            level = 1 - (1 - k) * z((az - lo + 2.5) / 3.5) * z((hi + 2.5 - az) / 3.5) * (np.arange(n) > n * 0.45)
        level *= r.get("start", 1.0) + (1 - r.get("start", 1.0)) * np.clip((np.arange(n) / n - 0.42) / 0.12, 0, 1)      # the sweep that leads to the flake is the brightest part
        for k, v in (("along", np.repeat(s, nh)), ("up", np.tile(up, n)), ("level", np.repeat(level, nh))):
            me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v.astype("f"))
        o = bpy.data.objects.new(f"{NAME}_{name}", me)
        col.objects.link(o)
        o.location = EYE
        o.shape_key_add(name="now")
        k = o.shape_key_add(name="later")
        k.data.foreach_set("co", solid(B).astype("f").ravel())
        anim.keys(k, "value", [(first, 0.0), (70, 1.0)], "LINEAR")
        for p in ("seed", "amount", "reach", "wide"):
            o[p] = float(r[p])
        o["on"] = 1.0
        anim.keys(o, '["on"]', [(OUT[0], 1.0), (OUT[1], 0.0)])
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_volume_scatter = False
        anim.show(o, first, True)
        anim.show(o, OUT[1] + 1, False)
    if not quiet_sky(scene, bpy.data.objects[f"{NAME}_hero"]):
        print("[film] WARNING opening aurora: the usual sky was not found or is done already, it stays as bright as it is")
    return col
