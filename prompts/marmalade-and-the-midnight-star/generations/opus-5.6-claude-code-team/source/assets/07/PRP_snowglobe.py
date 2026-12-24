"""PRP_snowglobe: glass sphere, radius 0.155 m, on a turned wooden base, painted by hand (hearts, sprigs, dots), with a brass plate "Whiskerwick". The village stands inside at 1:1000 (05's and 01's business).
The glass is one surface that behaves like a wall of WALL metres: it mirrors the room, is a little blue-green where the eye looks along the wall, and shows its inner edge as a second bright line.
It never bends what is behind it: the grade must know whose fur a pixel is (02). Object PRP_snowglobe_glass."""
import math
from types import SimpleNamespace

import bpy
import numpy as np

from core import meshkit as mk
from core import world as W
from lib import mat_lib
from lib.fx_script import strokes
from lib.mat_nodes import PI2, G as Nodes
from p7 import A, Prop, star2d
import mini_village

ASSET_ID = "PRP_snowglobe"
WALL = 0.0085


def thick_glass():
    m = bpy.data.materials.new(f"{ASSET_ID}_thick")
    m.node_tree.nodes.clear()
    g = Nodes(m.node_tree)
    g.m = m
    R, r = W.GLOBE_RADIUS, W.GLOBE_RADIUS - WALL
    mu = 1.0 - g.facing(None, 0.5)                                                       # cosine between the eye and the surface
    s2 = 1.0 - mu * mu
    inner = r * r - s2 * (R * R)
    long = mu * (2 * R)                                                                  # past the hollow: the whole chord is glass
    short = mu * R - g.sqrt(inner)
    k = g.step(inner, -0.00002, 0.00002)
    t = g.lerp(k, long * 0.5, short)                                                     # half of it on the way in, half on the way out
    ex = lambda a: g.math("POWER", 2.718, t * -a)
    tint = g.rgb(ex(15.0), ex(5.2), ex(3.6))
    r0, c = 0.037, 1.0 - mu
    f = c * c * c * c * c * (1.0 - r0) + r0
    sn = g.sqrt(s2) * R
    seam = g.step(abs(sn - r), 0.0016, 0.0004)                                            # the inner edge of the wall catches the room
    n = g.bump(g.noise(g.coords("object"), 9.0, 1.0) * 0.0006, 0.5)                       # blown, not turned: the second mirror is a little uneven, so every window is there twice
    gl = g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=0.0)
    gl2 = g.shader("ShaderNodeBsdfGlossy", Color="#E6F6FF", Roughness=0.015, Normal=n)
    body = g.mixsh(g.clamp(f * 0.75 + seam * 0.30), g.transparent(tint), gl2)
    g.output(g.mixsh(g.clamp(f * 1.6), body, gl))
    m.diffuse_color = (0.9, 0.97, 1.0, 0.2)
    return m


def painted_wood(name, ground, deep, frieze):
    """Turned wood with a coat of colour and a painted frieze. frieze(g, a, z) -> [(mask, colour), ...]; a: angle in turns, z: metres."""
    m = bpy.data.materials.new(f"{ASSET_ID}_{name}")
    m.node_tree.nodes.clear()
    g = Nodes(m.node_tree)
    g.m = m
    v = g.coords("object")
    x, y, z = g.xyz(v)
    a = g.atan2(y, x) / PI2
    grain = g.noise(g.vmul(v, (9.0, 9.0, 130.0)), 9.0, 4.0, 0.62)                          # rings of the lathe
    brush = g.noise(g.vec(a * 46.0, z * 420.0, 0.0), 1.0, 3.0, 0.6)
    c = g.mix(g.step(brush, 0.28, 0.74), deep, ground)
    c = g.mix(g.step(grain, 0.60, 0.72) * 0.35, c, deep)
    paint = 0.0
    for k, col in frieze(g, a, z):
        c = g.mix(k, c, g.mix(g.step(brush, 0.2, 0.8) * 0.25, col, "#FFFFFF"))
        paint = g.max(paint, k)
    worn = g.step(g.noise(v, 55.0, 4.0, 0.7), 0.70, 0.73) * 0.65                          # rubbed by many paws, here and there
    c = g.mix(worn, c, "#B98552")
    q = SimpleNamespace(vary=0, snow=0)
    mat_lib.surface(g, q, c, 0.42, grain * 0.00022 + brush * 0.00010 + paint * 0.00018 - worn * 0.00016, coat=0.55, coat_rough=0.12, spec=0.4)
    m.diffuse_color = mk.srgb(ground)
    return m


def _dot(g, u, w, r):
    return g.step(g.sqrt(u * u + w * w), r * 1.12, r * 0.88)


def _heart(g, u, w, s):
    """A painted heart of half width s round (0, 0)."""
    b = abs(u)
    lobes = g.step(g.sqrt((b - s * 0.46) * (b - s * 0.46) + (w - s * 0.26) * (w - s * 0.26)), s * 0.60, s * 0.52)
    tip = g.step(b * 0.80 + abs(w + s * 0.02) * 0.62 - s * 0.62, s * 0.05, -s * 0.03) * g.step(w, s * 0.34, s * 0.26)
    return g.max(lobes, tip)


def frieze_top(g, a, z):
    """Midnight blue: hearts between sprigs, a wave of dots above, all round."""
    n, rad = 14, 0.143
    u = (g.fract(a * n) - 0.5) * (PI2 * rad / n)
    u2 = (g.fract(a * n + 0.5) - 0.5) * (PI2 * rad / n)
    w = z - 0.0405
    leaf = 0.0
    for sg in (-1, 1):
        for x0, z0 in ((0.0055, 0.0030), (0.0095, 0.0000), (0.0055, -0.0045)):
            p, q = u2 - sg * x0, w - z0
            p, q = p * 0.80 + q * (0.60 * sg), q * 0.80 - p * (0.60 * sg)
            leaf = g.max(leaf, g.step(g.sqrt(p * p * 0.30 + q * q * 2.4), 0.0025, 0.0021))
    berry = g.max(_dot(g, u2, w, 0.0022), _dot(g, u2, w - 0.0062, 0.0013))
    u4 = (g.fract(a * n * 4) - 0.5) * (PI2 * rad / n / 4)
    return [(leaf, "#2CC08C"), (_heart(g, u, w, 0.0078), "#F0284A"), (_dot(g, u, w - 0.0015, 0.0016), "#FFE9B0"), (berry, "#FFC63C"), (_dot(g, u4, z - 0.0520, 0.0011), "#F6FBFF"), (_dot(g, u4, z - 0.0285, 0.0011), "#F6FBFF")]


def frieze_foot(g, a, z):
    """Cherry red: a white zigzag and gold dots."""
    n, rad = 44, 0.165
    u = g.fract(a * n)
    zig = g.step(abs(z - 0.0085 - (abs(u - 0.5) - 0.25) * 0.0110), 0.0012, 0.0008)
    d = (u - 0.5) * (PI2 * rad / n)
    return [(zig, "#FFF4E4"), (_dot(g, d, z - 0.0118, 0.0013), "#FFC63C")]


def build(quality):
    P = Prop(ASSET_ID, quality)
    G = mat_lib.get
    k = P.kit()
    wood, brass, dark, blue = (k.mats.append(m) or len(k.mats) - 1 for m in (painted_wood("foot", "#D01C3C", "#8E0F2A", frieze_foot), G("metal_brass", tarnish=0.25, size=0.2), G("metal_painted", color="#141B40", wear=0.0, gloss=0.8), painted_wood("frieze", "#2350B4", "#152C74", frieze_top)))
    s = P.seg(40)
    b = W.GLOBE_BASE
    prof = [(0, 0), (0.158, 0.0), (0.165, 0.004), (0.166, 0.012), (0.160, 0.017), (0.153, 0.020), (0.146, 0.026), (0.142, 0.036), (0.143, 0.046), (0.137, 0.052), (0.128, 0.055), (0.124, 0.060), (0.118, b), (0.0, b)]
    i = prof.index((0.153, 0.020))                               # painted wood, cherry below and midnight blue above; bare wood was brown and looked like crumpled paper
    k.lathe("base", prof[:i + 1], wood, seg=s)
    k.lathe("base", prof[i:], blue, seg=s)
    k.ring("collar", (0, 0, b - 0.001), 0.117, 0.0055, brass, seg=s, sub=8)
    k.ring("bead", (0, 0, 0.0185), 0.156, 0.0028, brass, seg=s, sub=6)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        k.ball("foot", (0.135 * math.cos(a), 0.135 * math.sin(a), 0.002), (0.017, 0.017, 0.007), brass, seg=14, rings=8)
    # the plate, bent round the base, with raised letters
    ro, half = 0.1505, 0.42
    ang = np.linspace(-half, half, 21)
    V = [(r * math.sin(t), -r * math.cos(t), z) for r in (ro - 0.012, ro) for z in (0.0225, 0.0475) for t in ang]
    n, F = len(ang), []
    for i in range(n - 1):
        F += [(2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i), (i, i + 1, 2 * n + i + 1, 2 * n + i)]
    F += [(0, n, 3 * n, 2 * n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)]
    k.add("plate", V, F, brass)
    st, w = strokes("Whiskerwick", n=5)
    u = 2 * half * ro * 0.86 / (w + 0.3)
    lay = lambda x, z, r=ro: ((r + 0.0004) * math.sin((x - w * u / 2) / ro), -(r + 0.0004) * math.cos((x - w * u / 2) / ro), 0.0305 + z)
    for q in st:
        k.rod("letter", [lay(x * u, y * u) for x, y in q], 0.00095, dark, seg=5)
    for e in (-1, 1):
        a = e * (half - 0.03)
        k.ball("screw", (ro * math.sin(a), -ro * math.cos(a), 0.035), 0.0022, dark, seg=8, rings=5)
    P.put(k, "base")
    g = P.kit()
    g.mats.append(thick_glass())
    g.ellipsoid("glass", W.GLOBE_CENTRE, (W.GLOBE_RADIUS,) * 3, 0, seg=(64, 96, 160)[P.level], rings=(40, 60, 100)[P.level])
    ob = P.put(g, "glass")
    ob.visible_shadow = False                                    # the light of the room falls on the village inside
    ob["film_soft"] = True
    P.att("centre", W.GLOBE_CENTRE)
    snow = mat_lib.fork(G("snow_cap", size=0.02, sss=0.0, glint=0.0), "PRP_snowglobe_mini_snow")
    mini_village.build(P, snow)
    for o in P.col.objects:                                      # shots/SH150B/fx.py shows it
        if "_mini_" in o.name:
            o.hide_render = o.hide_viewport = True
    return P.col
