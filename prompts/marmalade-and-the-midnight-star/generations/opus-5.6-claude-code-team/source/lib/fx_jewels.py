"""07. Large ornaments for close-ups (SH080, The Climb): each a small piece of jewellery with its own shape, painted pattern, glitter, a gold cap and a hook over a bough. They never glow by themselves.

    from lib import fx_jewels as J
    hang, ob = J.hang("reflector", collection, at=(x, y, z), r=0.5, rope=0.73)      # at = middle of the ornament; hang = the empty at the bough, turn it and the ornament swings
    J.KINDS                                                                          # all names

Sizes are in units of r (half the width). The shaders use the object's own space, whose origin is the middle of the ornament, so nothing slides when it swings."""
import importlib
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import bpy
import numpy as np

from core import meshkit as mk
from lib import mat_lib as ML
from lib.mat_nodes import PI2, G

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [p for p in (str(ROOT / "assets" / "07"),) if p not in sys.path]
p7 = importlib.import_module("p7")
A = lambda *v: np.array(v[0] if len(v) == 1 else v, float)
GOLD, PLAIN = "#FFC24E", SimpleNamespace(vary=0, snow=0)


# ====================================================================================================== paint
def lacquer(name, paint, r, rough=0.16, metal=0.0, coat=1.0, soft=0.0):
    """paint(g, v, x, y, z, a) -> dict(color, glitter=0..1, metal=0..1, rough=..). v: place in units of r; a: angle round the hook in turns, -0.5 .. 0.5."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m["film_key"] = f"07:{name}"
    m.node_tree.nodes.clear()
    g = G(m.node_tree)
    g.m = m
    o = g.coords("object")
    v = g.vscale(o, 1.0 / r)
    x, y, z = g.xyz(v)
    q = paint(g, v, x, y, z, g.atan2(y, x) / PI2)
    c, k = q["color"], q.get("glitter", 0.0)
    me, ro = q.get("metal", metal), q.get("rough", rough)
    n = q.get("normal")
    if not isinstance(k, (int, float)) or k:                                         # glitter: flakes that lie a little askew, plus sparkles that keep their size on the screen
        _, col = g.voronoi(o, 150.0, out=("Distance", "Color"))
        n = g.norm(g.vadd(g.geo("Normal"), g.vscale(g.vsub(col, (0.5, 0.5, 0.5)), k * 1.5)))
        tone = g.xyz(col)[1]
        c = g.mix(k, c, g.mix(g.step(tone, 0.2, 0.9), g.tint(q.get("dust", GOLD), 0.45), g.tint(q.get("dust", GOLD), 1.0)))
        me, ro = g.lerp(k, me, 0.75), g.lerp(k, ro, 0.34)
    more = dict(Coat_IOR=1.6)
    if q.get("film"):
        more.update(Thin_Film_Thickness=q["film"], Thin_Film_IOR=1.4)
    s = ML.surface(g, PLAIN, c, ro, normal=n, metal=me, coat=coat, coat_rough=0.03, output=False, **more)
    if soft:                                                                         # a second, soft mirror gathers the lantern to a broad glow on the side that faces it
        s = g.mixsh(soft, s, g.shader("ShaderNodeBsdfAnisotropic", Color=c, Roughness=0.5))
    if not isinstance(k, (int, float)) or k:
        w, wn = ML.glints(g, o, 0.007, 0.55, 0.9)
        s = g.addsh(s, g.shader("ShaderNodeBsdfAnisotropic", Color=g.tint("#FFFFFF", w * k * 0.55), Roughness=0.2, Normal=wn))
    g.output(s)
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = mk.srgb(q.get("view", "#C03050"))
    return m


def line(g, d, w):
    """1 within w of zero, with a soft edge of one fifth."""
    return g.step(abs(d), w * 1.15, w * 0.85)


def dots(g, a, z, n, z0, size, squash=1.0):
    """A ring of n dots at height z0."""
    u = (g.fract(a * n) - 0.5) * (PI2 / n) * squash
    return g.step(g.math("SQRT", u * u + (z - z0) * (z - z0)), size * 1.12, size * 0.88)


def flake(g, u, w, size):
    """A painted snow crystal round (0, 0): six arms, two pairs of twigs on each, a ring in the middle."""
    rr = g.math("SQRT", u * u + w * w)
    th = abs(g.pingpong(g.atan2(w, u) + PI2, PI2 / 12))                                # folded: 0 on an arm, 30 degrees between two
    px, py = rr * g.cos(th), rr * g.sin(th)
    k = line(g, py, size * 0.045) * g.step(rr, size * 1.02, size * 0.98)
    for t0, ln in ((0.38, 0.30), (0.64, 0.24)):
        k = g.max(k, line(g, (px - size * t0) * 0.866 - py * 0.5, size * 0.038) * g.step(py, size * ln * 1.05, size * ln * 0.95))
    return g.max(k, line(g, rr - size * 0.20, size * 0.035))


def candy(g, v, x, y, z, a):
    s = g.fract(a * 7 + z * 0.55)
    red = g.step(abs(s - 0.25), 0.215, 0.205)
    gold = line(g, abs(s - 0.25) - 0.225, 0.020)
    green = line(g, s - 0.75, 0.028)
    pearl = line(g, g.fract(z * 9) - 0.5, 0.22) * green
    c = g.mix(red, "#FFF6EE", g.mix(g.step(z, -0.9, 0.9), "#B8082E", "#F01C3E"))
    c = g.mix(green, c, "#0FA36B")
    return dict(color=c, glitter=g.max(gold, pearl), view="#D8143A")


def flakes(g, v, x, y, z, a):
    c = g.mix(g.step(z, -0.85, 0.55), "#1A2FA8", "#12B7B4")
    n = 6
    u = (g.fract(a * n) - 0.5) * (PI2 / n) * g.math("SQRT", g.max(1.0 - z * z, 0.05))
    k = flake(g, u, z, 0.40)
    u2 = (g.fract(a * n + 0.5) - 0.5) * (PI2 / n) * g.math("SQRT", g.max(1.0 - z * z, 0.05))
    k = g.max(k, g.max(flake(g, u2, z - 0.40, 0.15), flake(g, u2, z + 0.40, 0.15)))
    band = g.max(line(g, z - 0.60, 0.014), line(g, z + 0.60, 0.014))
    lace = g.step(z - 0.70 - 0.07 * abs(g.sin(a * PI2 * 8)), -0.006, 0.006)
    lace = g.max(lace, g.step(-z - 0.72 - 0.06 * abs(g.sin(a * PI2 * 8)), -0.006, 0.006))
    drop = g.max(dots(g, a, z, 32, 0.655, 0.022, 0.76), dots(g, a, z, 32, -0.655, 0.022, 0.76))
    c = g.mix(g.max(k, drop), c, "#F4FBFF")
    return dict(color=c, glitter=g.max(band, g.max(lace, k * 0.35)), dust=g.mix(g.max(lace, k), GOLD, "#EAF6FF"), metal=(1.0 - g.max(k, drop)) * 0.55, view="#1467B8")


def drop(g, v, x, y, z, a):
    c = g.mix(g.step(z, -1.2, 0.8), "#0B7FB8", "#25E0C6")
    lace = 0.0
    for z0, n, amp in ((0.28, 9, 0.16), (0.02, 9, 0.16), (-0.24, 9, 0.16)):
        lace = g.max(lace, line(g, z - z0 + amp * abs(g.sin(a * PI2 * n / 2)), 0.017))
        lace = g.max(lace, dots(g, a + 0.5 / n, z, n, z0 - amp - 0.045, 0.030, 0.85))
    top = g.step(z + (g.noise(v, 5.0, 3.0) - 0.5) * 0.25, 0.50, 0.60)
    tip = g.step(z, -0.88, -0.92)
    return dict(color=g.mix(lace, c, "#FFFFFF"), glitter=g.max(top, g.max(tip, lace * 0.25)), dust=g.mix(tip, "#F2FBFF", GOLD), metal=(1.0 - lace) * 0.60, film=330.0, view="#18B0BE")


def bell(g, v, x, y, z, a):
    c = g.mix(g.step(z, -0.8, 0.8), "#C2127A", "#FF5FAE")
    n = 8
    u, w = (g.fract(a * n) - 0.5) * (PI2 / n) * 0.62, z + 0.12
    rr, th = g.math("SQRT", u * u + w * w), g.atan2(u, w)
    five = abs(g.pingpong(th + PI2, PI2 / 10))
    star = g.step(rr * g.cos(five) - 0.047 * (1.0 + 1.35 * (1.0 - g.step(five, 0.0, PI2 / 10))), 0.004, -0.004)
    band = g.max(line(g, z - 0.17, 0.018), g.max(line(g, z + 0.42, 0.018), g.step(z, -0.64, -0.66)))
    pearl = g.max(dots(g, a, z, 34, 0.225, 0.020, 0.50), dots(g, a, z, 26, -0.53, 0.032, 0.86))
    frost = g.step(z + (g.noise(v, 6.0, 3.0) - 0.5) * 0.24, 0.52, 0.62)
    return dict(color=g.mix(pearl, c, "#FFFFFF"), glitter=g.max(g.max(star, band), frost), dust=g.mix(frost, GOLD, "#FFE9F4"), metal=(1.0 - pearl) * 0.35, view="#E0368E")


def shell(g, v, x, y, z, a):
    """Outside of the reflector: violet with rows of painted dots that grow towards the rim of the dish."""
    t = g.math("ARCCOSINE", g.min(g.max(x / g.length(v), -1.0), 1.0))                   # angle from the axis of the dish
    p = g.atan2(z, y) / PI2
    c = g.mix(g.step(t, 0.8, 2.6), "#8A46F0", "#3A1FA0")
    k = 0.0
    for n, t0, s in ((24, 1.12, 0.050), (24, 1.36, 0.038), (24, 1.56, 0.028), (24, 1.72, 0.020)):
        k = g.max(k, dots(g, p + (0.5 / n if t0 in (1.36, 1.72) else 0.0), t, n, t0, s, 0.95))
    rim = g.step(abs(t - 0.90), 0.075, 0.065)
    star = g.max(line(g, t - 1.95, 0.016), line(g, t - 2.25, 0.012))
    return dict(color=g.mix(k, c, "#FFF3D8"), glitter=g.max(rim, star), metal=(1.0 - k) * 0.5, view="#6A35D0")


def dish(g, v, x, y, z, a):
    """Inside of the reflector: a flower of mirrors, rose at the rim, gold, silver-mint in the heart."""
    rr = g.math("SQRT", y * y + z * z)
    c = g.mix(g.step(rr, 0.20, 0.34), "#D9FFF4", "#FFC23C")
    c = g.mix(g.step(rr, 0.44, 0.60), c, "#FF3F8E")
    ring = g.max(line(g, rr - 0.27, 0.012), line(g, rr - 0.52, 0.012))
    return dict(color=c, glitter=ring, metal=0.95, rough=0.10, view="#FF9A50")


def facet(g, v, x, y, z, a):
    """Faces of the star: sapphire and silver by turns, a glitter seam along every edge."""
    k = g.attr("jewel_a")
    seam = g.attr("jewel_edge")
    c = g.mix(k, "#2350E0", "#DDEBFF")
    return dict(color=c, glitter=g.step(seam, 0.86, 0.90), dust="#EAF3FF", metal=0.72, rough=0.12, view="#4A78E8")


def quilt(g, v, x, y, z, a):
    p, q = (x + z) * 3.4, (x - z) * 3.4
    net = g.max(line(g, g.fract(p) - 0.5, 0.035), line(g, g.fract(q) - 0.5, 0.035))
    kn = g.step(g.math("SQRT", g.math("POWER", g.fract(p) - 0.5, 2.0) + g.math("POWER", g.fract(q) - 0.5, 2.0)), 0.125, 0.105)
    rim = g.step(abs(y), 0.045, 0.035)
    c = g.mix(g.step(z, -0.9, 0.7), "#B40830", "#FF2D55")
    return dict(color=g.mix(kn, c, "#FFFFFF"), glitter=g.max(net * (1.0 - kn), rim), metal=(1.0 - kn) * 0.45, view="#E01C48")


def scale_(g, v, x, y, z, a):
    t = g.attr("jewel_a")                                                             # 0 at the root of a scale, 1 at its tip
    c = g.mix(g.step(t, 0.0, 0.8), "#3A138A", "#9C46B8")                              # violet to orchid with silver-rose tips: gilded ones turned green in the teal edge light and hid its own colour (00)
    return dict(color=c, glitter=g.step(t, 0.76, 0.88), dust="#B98CC8", metal=0.12, view="#7A34C0")


def flat(color, glitter=0.0, dust=GOLD, metal=0.0, rough=0.2):
    return lambda g, v, x, y, z, a: dict(color=g.tint(color, 1.0), glitter=glitter, dust=dust, metal=metal, rough=rough, view=color)


def ice(name="FX_jewel_ice"):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = p7.real_glass(name, tint="#CFF2FF", ior=1.42, rough=0.03, bump=0.004, scale=16.0)
    return m


# ====================================================================================================== shape
def use(k, m):
    if m not in k.mats:
        k.mats.append(m)
    return k.mats.index(m)


def ball(k, r, mat, seg=112, rings=72, sz=1.0):
    k.ellipsoid("ball", (0, 0, 0), (r, r, r * sz), mat, seg=seg, rings=rings)


def cap(k, r, z, w, gold):
    """The gold cap: ribs, a crown of teeth that grips the glass, a dome, the loop. Returns the height of the loop's hole."""
    n = 20
    rib = lambda p, _: 1 + 0.05 * math.cos(n * p)
    k.lathe("cap", [(w * 1.12, z - 0.10 * r), (w * 1.05, z - 0.02 * r), (w, z), (w, z + 0.13 * r), (w * 0.90, z + 0.155 * r), (w * 0.35, z + 0.20 * r), (0, z + 0.205 * r)], gold, seg=n * 6, wobble=rib)
    k.ring("cap_rim", (0, 0, z + 0.005 * r), w * 1.03, 0.016 * r, gold, seg=60, sub=10)
    k.ring("loop", (0, 0, z + 0.27 * r), 0.075 * r, 0.018 * r, gold, rot=p7.rx(90), seg=36, sub=10)
    return z + 0.33 * r


def snowcap(k, r, mat, z0=0.0, wide=0.62, thick=0.07, seed=0, sz=1.0, hole=0.0):
    """Snow that lies on the shoulder of a round ornament, with an uneven lip."""
    rng = np.random.default_rng(seed)
    w = [(int(q), rng.uniform(0, 6.3), rng.uniform(0.04, 0.12)) for q in (2, 3, 5, 8)]
    nu, nv = 72, 14
    ph = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    edge = wide * (1 + sum(am * np.sin(q * ph + o) for q, o, am in w))
    V, F = [], []
    for j in range(nv):
        t = j / (nv - 1)
        th = hole + (edge - hole) * t
        up = thick * r * (1 - t ** 3.5) ** 0.6 * (1 + 0.22 * np.sin(3 * ph + 9 * t + rng.uniform(0, 6)))
        V += list(np.stack([(r + up) * np.sin(th) * np.cos(ph), (r + up) * np.sin(th) * np.sin(ph), (r * sz + up) * np.cos(th) + z0], 1))
    for j in range(nv - 1):
        F += [(j * nu + i, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu, j * nu + (i + 1) % nu) for i in range(nu)]
    k.add("snow", V, F, mat)


def attr(ob, name, val):
    a = ob.data.attributes.new(name, "FLOAT", "POINT")
    a.data.foreach_set("value", np.asarray(val, np.float32))


def _candy(k, r, M, gold, snow):
    ball(k, r, M(candy))
    snowcap(k, r, snow, seed=3, wide=0.55, hole=0.18)
    return 0.97 * r, 0.20 * r


def _flakes(k, r, M, gold, snow):
    ball(k, r, M(flakes))
    return 0.97 * r, 0.20 * r


def _drop(k, r, M, gold, snow):
    z = np.linspace(0, 1, 90)
    prof = [(0.0, -1.30)] + [(0.70 * math.sin(math.pi * t ** 1.55) ** 0.85 * (1 - 0.10 * t) + 0.012, -1.28 + 2.05 * t) for t in z[1:-1]]
    prof = [(q * r, h * r) for q, h in prof if h < 0.735] + [(0.135 * r, 0.76 * r)]
    k.lathe("drop", prof, M(drop), seg=112)
    for i, (h, q) in enumerate(((-1.33, 0.050), (-1.415, 0.032))):
        k.ball(f"pearl{i}", (0, 0, h * r), q * r, gold, seg=24, rings=14)
    return 0.76 * r, 0.15 * r


def _bell(k, r, M, gold, snow):
    out = [(0.17, 0.82), (0.30, 0.80), (0.42, 0.70), (0.49, 0.52), (0.53, 0.28), (0.57, 0.02), (0.64, -0.24), (0.76, -0.48), (0.92, -0.66), (0.98, -0.74), (0.97, -0.79), (0.90, -0.80)]
    p, _ = p7.catmull([(a, 0, b) for a, b in out], 8)
    inn = [(0.86, -0.76), (0.70, -0.52), (0.58, -0.24), (0.50, 0.20), (0.40, 0.60), (0.0, 0.70)]
    k.lathe("bell", [(q[0] * r, q[2] * r) for q in p] + [(a * r, b * r) for a, b in inn], M(bell), seg=128)
    k.rod("tongue", [(0, 0, 0.6 * r), (0, 0, -0.78 * r)], 0.022 * r, gold)
    k.ball("clapper", (0, 0, -0.86 * r), 0.17 * r, gold, seg=36, rings=22)
    k.ring("lip", (0, 0, -0.765 * r), 0.965 * r, 0.030 * r, gold, seg=112, sub=12)
    return 0.81 * r, 0.17 * r


def _reflector(k, r, M, gold, snow):
    """A ball with a flower of mirrors pressed into it; the dish looks along +X."""
    nu, nv = 192, 96
    out, inn = M(shell), M(dish)
    ph = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    V, F, mt = [], [], []
    rim = 0.86
    for j in range(nv + 1):
        t = math.pi * j / nv
        if t < rim:
            q = t / rim                                                              # 0 in the heart, 1 at the rim
            rad = math.sin(rim) * q
            petal = 0.5 + 0.5 * np.cos(12 * ph)
            sink = math.cos(rim) - 0.52 * (1 - q) ** 0.8 - 0.10 * petal * np.sin(math.pi * q) ** 1.2 + 0.05 * abs(math.sin(math.pi * 2 * q)) - 0.02
            x = np.maximum(sink, -0.2)
        else:
            x, rad = np.full(nu, math.cos(t)), math.sin(t)
        V += list(np.stack([x * r * np.ones(nu), np.cos(ph) * rad * r, np.sin(ph) * rad * r], 1))
        if j < nv:
            F += [(j * nu + i, (j + 1) * nu + i, (j + 1) * nu + (i + 1) % nu, j * nu + (i + 1) % nu) for i in range(nu)]
            mt += [inn if math.pi * (j + 1) / nv < rim else out] * nu
    k.add("ball", V, F, lambda c, n: mt)
    k.ball("heart", (0.17 * r, 0, 0), 0.085 * r, gold, seg=24, rings=14)
    snowcap(k, r, snow, seed=8, wide=0.40, hole=0.18, thick=0.06)
    return 0.97 * r, 0.20 * r


def _star(k, r, M, gold, snow):
    """Five long points, front and back raised to a ridge: every face a plane."""
    m = M(facet)
    V, F, a, e = [], [], [], []
    for s in (-1, 1):
        for i in range(10):
            R = [1.12, 0.47]
            p0, p1 = [(R[(i + j) % 2] * math.sin(math.pi * (i + j) / 5), 0.0, R[(i + j) % 2] * math.cos(math.pi * (i + j) / 5)) for j in (0, 1)]
            mid = (0.0, s * 0.34, 0.0)
            n = 14                                                                   # fine enough for the seam along the edges
            b = len(V)
            idx = {}
            for u in range(n + 1):
                for w in range(n + 1 - u):
                    l0, l1 = u / n, w / n
                    l2 = 1 - l0 - l1
                    idx[u, w] = b + len(idx)
                    V.append(A(p0) * l0 * r + A(p1) * l1 * r + A(mid) * l2 * r)
                    a.append(float((i + (s > 0)) % 2))
                    e.append(1 - min(l0, l1, l2) * 5.5)
            for u in range(n):
                for w in range(n - u):
                    t = [(idx[u, w], idx[u + 1, w], idx[u, w + 1])]
                    if u + w < n - 1:
                        t.append((idx[u + 1, w], idx[u + 1, w + 1], idx[u, w + 1]))
                    F += t if s < 0 else [q[::-1] for q in t]
    k.add("star", V, F, m)
    k.extra = dict(jewel_a=a, jewel_edge=np.clip(e, 0, 1))
    k.ball("stone", (0, -0.36 * r, 0), (0.12 * r, 0.06 * r, 0.12 * r), M(flat("#FF2D6A", rough=0.08), "stone"), seg=24, rings=14)
    for i in range(5):
        an = 2 * math.pi * i / 5
        k.ball(f"tip{i}", (1.13 * r * math.sin(an), 0, 1.13 * r * math.cos(an)), 0.045 * r, gold, seg=18, rings=10)
    return 1.12 * r, 0.09 * r


def _icicle(k, r, M, gold, snow):
    """Three strands of glass, twisted to a point, in a fluted cap."""
    g = use(k, ice())
    n = 120
    t = np.linspace(0, 1, n)
    for i in range(3):
        w = 0.17 * (1 - t) ** 0.75
        an = 2 * math.pi * (i / 3 + 2.6 * t)
        P = np.stack([w * np.cos(an), w * np.sin(an), 1.0 - 2.75 * t], 1) * r
        k.rod(f"strand{i}", P, (0.150 * (1 - t) ** 0.85 + 0.006) * r, g, seg=20, caps=2)
    P = np.stack([0 * t, 0 * t, 1.0 - 2.45 * t], 1) * r
    k.rod("heart", P, (0.050 * (1 - t) + 0.004) * r, M(flat("#7FE8FF", 1.0, "#CFF6FF", 0.6), "thread"), seg=12)
    return 0.98 * r, 0.32 * r


def _house(k, r, M, gold, snow):
    """A glass house with a sugar roof: door and windows on the front (-Y) and a round window under the ridge."""
    wall, roof, trim, pane, red = M(flat("#1FC49A", metal=0.35), "wall"), M(flat("#E8203F", metal=0.35), "roof"), M(flat("#FFF8EF"), "trim"), M(flat("#FFC63C", metal=0.6), "pane"), M(flat("#7A2BD0", metal=0.3), "door")
    q = r
    k.rbox("body", (0, 0, -0.38 * q), (1.10 * q, 0.86 * q, 0.86 * q), 0.05 * q, wall, n=3)
    for y in (-0.40, 0.40):
        k.slab("gable", [(-0.55 * q, 0), (0.55 * q, 0), (0, 0.62 * q)], 0.07 * q, wall, at=(0, y * q, 0.04 * q))
    an = math.atan2(0.62, 0.55)
    ln = math.hypot(0.62, 0.55) + 0.20
    for s in (-1, 1):
        c, d = A((s * 0.31, 0, 0.36)) * q, p7.ry(math.degrees(an) * s)
        k.rbox("roof", c, (ln * q, 1.16 * q, 0.07 * q), 0.03 * q, roof, rot=d, n=2)
        k.rbox("snow", c + d @ A((-s * 0.05 * q, 0, 0.065 * q)), ((ln - 0.10) * q, 1.10 * q, 0.10 * q), 0.05 * q, snow, rot=d, n=4,
               shape=lambda V: V * (1, 1, 1) + np.stack([0 * V[:, 0], 0.02 * q * np.sin(9 * V[:, 0] / q), 0.015 * q * np.sin(7 * V[:, 0] / q + 5 * V[:, 1] / q)], 1))
        for i in range(9):
            k.ball("bead", (s * (0.02 + 0.088 * i) * q, -0.60 * q, (0.72 - 0.098 * i) * q), 0.038 * q, (gold, red, pane)[i % 3], seg=16, rings=10)
    k.rbox("chimney", (0.30 * q, 0.10 * q, 0.66 * q), (0.17 * q, 0.17 * q, 0.40 * q), 0.015 * q, trim, n=1)
    k.blob("chimney_snow", (0.30 * q, 0.10 * q, 0.85 * q), 0.13 * q, snow, seed=5)
    k.rbox("base", (0, 0, -0.84 * q), (1.32 * q, 1.06 * q, 0.10 * q), 0.05 * q, snow, n=3)
    k.slab("door", [(0.15 * q * math.sin(t), 0.17 * q + 0.15 * q * math.cos(t)) for t in np.linspace(-math.pi / 2, math.pi / 2, 15)] + [(0.15 * q, -0.25 * q), (-0.15 * q, -0.25 * q)], 0.06 * q, red, bevel=0.01 * q, at=(0, -0.44 * q, -0.53 * q))
    k.ball("knob", (0.09 * q, -0.485 * q, -0.55 * q), 0.022 * q, gold, seg=12, rings=8)
    for x in (-0.36, 0.36):
        for y, f in ((-0.44, 1), (0.44, 1)):
            k.rbox("pane", (x * q, y * q, -0.33 * q), (0.24 * q, 0.03 * q, 0.28 * q), 0.01 * q, pane, n=1)
            for a, b in (((0.30, 0.05, 0.035), (0, 0.155)), ((0.30, 0.05, 0.035), (0, -0.155)), ((0.035, 0.05, 0.31), (0.135, 0)), ((0.035, 0.05, 0.31), (-0.135, 0)), ((0.24, 0.045, 0.022), (0, 0)), ((0.022, 0.045, 0.28), (0, 0))):
                k.rbox("frame", ((x + b[0]) * q, (y + 0.012 * np.sign(y)) * q, (-0.33 + b[1]) * q), A(a) * q, 0.008 * q, trim, n=1)
    k.ring("round", (0, -0.445 * q, 0.24 * q), 0.12 * q, 0.026 * q, trim, rot=p7.rx(90), seg=36, sub=10)
    k.ball("round_pane", (0, -0.435 * q, 0.24 * q), (0.115 * q, 0.03 * q, 0.115 * q), pane, seg=28, rings=12)
    return 0.74 * r, 0.11 * r


def _heart(k, r, M, gold, snow):
    def shape(v):
        th, el = np.arctan2(v[:, 0], v[:, 2]), v[:, 1]
        flat_ = np.sqrt(np.maximum(1 - el ** 2, 0))
        s, c = np.sin(th), np.cos(th)
        hx = 16 * s ** 3 / 16.5
        hz = (13 * c - 5 * np.cos(2 * th) - 2 * np.cos(3 * th) - np.cos(4 * th)) / 16.5
        return np.stack([hx * flat_ ** 0.8, el * 0.46, (hz + 0.10) * flat_ ** 0.8 - 0.02], 1) * r
    V, F = mk.Kit.sphere(120, 72)
    V = np.asarray(V, float)
    V = np.stack([V[:, 0], V[:, 2], V[:, 1]], 1)                                      # poles on the front and the back, so that the outline is clean
    k.add("heart", shape(V), [f[::-1] for f in F], M(quilt))
    return 0.42 * r, 0.13 * r


def _cone(k, r, M, gold, snow):
    """A fir cone of glass: overlapping scales in rows, their tips dipped in gold."""
    m = M(scale_)
    k.ellipsoid("core", (0, 0, -0.10 * r), (0.46 * r, 0.46 * r, 1.0 * r), m, seg=40, rings=30)
    t_all = [0.9] * sum(len(v) for v in k.V)
    rows = 15
    for j in range(rows):
        h = 0.80 - 1.86 * j / (rows - 1)
        rad = 0.60 * math.sin(math.pi * min(1, max(0, (j + 1.2) / (rows + 1.2))) ** 0.80) ** 0.8
        n = max(5, int(round(12 * rad / 0.5)))
        for i in range(n):
            an = 2 * math.pi * (i + 0.5 * (j % 2)) / n
            nu, nv = 9, 9
            V, F, tt = [], [], []
            wd = 1.35 * math.pi * rad / n + 0.05
            for a in range(nu):
                for b in range(nv):
                    u, w = a / (nu - 1), 2 * b / (nv - 1) - 1
                    half = wd * math.sqrt(max(0.0, 1 - (u * 1.0) ** 3.2)) + 0.004
                    out = rad * 0.74 + 0.26 * u ** 1.3 * (0.5 + rad) - 0.10 * w * w * half / wd
                    p = A((out, w * half, h - 0.26 * u - 0.02 * w * w)) * r
                    V.append((p[0] * math.cos(an) - p[1] * math.sin(an), p[0] * math.sin(an) + p[1] * math.cos(an), p[2]))
                    tt.append(u)
            for a in range(nu - 1):
                for b in range(nv - 1):
                    c = a * nv + b
                    F.append((c, c + nv, c + nv + 1, c + 1))
            k.add("scale", V, F, m)
            t_all += tt
    k.extra = dict(jewel_a=t_all)
    snowcap(k, 0.50 * r, snow, z0=0.38 * r, seed=4, wide=1.05, hole=0.12, thick=0.12)
    return 0.92 * r, 0.16 * r


KINDS = dict(candy=_candy, bell=_bell, drop=_drop, reflector=_reflector, star=_star, icicle=_icicle, house=_house, heart=_heart, flakes=_flakes, cone=_cone)
RIBBON = dict(candy="#0FA36B", bell="#FFC83A", drop="#FF4F9A", reflector="#18C7B4", star="#E8203C", icicle="#4F7DFF", house="#FFC83A", heart="#F4F8FF", flakes="#E8203C", cone="#E8203C")


def hang(kind, col, at, r, rope, turn=0.0, bowed=True):
    """One ornament with its middle at `at`, on a ribbon that a gold hook holds to a bough `rope` metres above. turn: degrees round the hook. Returns (the empty at the bough, the ornament)."""
    name = f"FX_jewel_{kind}"
    k = p7.Shapes(name)
    M = lambda paint, tag=None: use(k, lacquer(f"{name}_{tag or paint.__name__}", paint, r, soft=0.22))
    gold = use(k, lacquer("FX_jewel_gold", flat("#FFB93A", metal=0.95, rough=0.2), r))
    snow = use(k, ML.get("snow_cap"))
    top, wide = KINDS[kind](k, r, M, gold, snow)
    hole = cap(k, r, top, wide, gold)
    n0 = sum(len(v) for v in k.V)
    rib = use(k, ML.get("ribbon_satin", color=RIBBON[kind]))
    end = max(rope - 0.10, hole + 0.05)
    w = 0.030
    sway = 0.012
    pts = [(sway * math.sin(5 * t), sway * math.cos(4 * t) - sway, hole + (end - hole) * t) for t in np.linspace(0, 1, 14)]
    k.rod("cord", pts, w * 0.34, rib, seg=10)
    tip = A(pts[-1])                                                                 # the hook: it takes the ribbon's end, goes up, over the bough and back down, its end is a small curl
    cr = 0.060
    hook = [tip + (0, 0, -0.03), tip + (0.022, 0, -0.015), tip + (0.018, 0, 0.03), tip + (0, 0, 0.06)] + [tip + A((cr - cr * math.cos(q), 0, 0.10 + cr * math.sin(q) * 1.25)) for q in np.linspace(0, math.pi, 9)] + [tip + (2 * cr + 0.012, 0, 0.055), tip + (2 * cr + 0.040, 0, 0.050)]
    k.rod("hook", hook, 0.0085, gold, seg=12, smooth_n=5)
    if bowed:
        sys.modules.setdefault("PRP_present", importlib.import_module("PRP_present")).bow(k, A((0, -0.02, hole + 0.03)), 0.30 * r, 0.10 * r, rib, np.random.default_rng(len(kind)), 0.3, True)
    ob = k.object(name, col)
    ob.data.set_sharp_from_angle(angle=math.radians(38))
    for nm, val in getattr(k, "extra", {}).items():
        attr(ob, nm, np.concatenate([np.asarray(val, float), np.zeros(len(ob.data.vertices) - len(val))]))
    e = bpy.data.objects.new(f"{name}_hang", None)
    e.empty_display_size = 0.1
    col.objects.link(e)
    e.location = A(at) + (0, 0, rope)
    ob.parent, ob.location = e, (0, 0, -rope)
    ob.rotation_euler[2] = math.radians(turn)
    return e, ob

