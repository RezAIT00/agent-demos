"""07. Life in the air and on the ground (the colour round of 22 Dec: more colour, more detail): confetti in three depths, paper on the ground, ice glitter round lamps, sparks and steam at the stalls.
Everything is instances and a function of the frame: no caches. First argument `fx`: the Fx of the shot (lib/fx_make.py).

    air.confetti(fx, show=[(1900, 0), (1960, 1)])      falls round the lens, wherever it goes
    air.litter(fx)                                     what already lies on the square
    air.poppers(fx, [(1912, (x, y, z), 1.0)])          a burst out of a party popper
    air.lamp_glitter(fx)   air.fountains(fx, places)   air.steam(fx)
"""
import math

import bpy
import numpy as np

from core import world as W
from lib import fx_make as M
from lib import snowtop
from lib.fx_nodes import Graph, attach

A = M.A
FOIL = ("#FFC23A", "#FFC23A", "#FFD56A", "#FF5E92", "#FFC23A", "#38E0C8")            # mostly gold


def paper(name="FX_confetti"):
    """Tissue paper in clean candy colours with a little light of its own (it shines through), and foil that flashes when it turns into the light. Numbers on the point: hue, foil."""
    m, s = M._new(name)
    if s:
        hue, foil = M.own(s, "hue"), M.own(s, "foil")
        isfoil = s.math("LESS_THAN", foil, 0.36)
        col, met = M.pick(s, hue, M.CANDY), M.pick(s, hue, FOIL)
        tissue = s.mixs(0.35, s.node("BsdfDiffuse", Color=col), s.node("BsdfTranslucent", Color=col))
        geo = s.new("NewGeometry")
        flash = None
        for d in ((0.25, -0.35, 0.90), (-0.70, 0.30, 0.65), (0.10, 0.92, 0.38)):      # star, sky, a lamp: when the paper stands as a mirror between one of them and the lens
            h = s.vec("NORMALIZE", s.vec("ADD", geo.outputs["Incoming"], d))
            q = s.ramp(s.math("ABSOLUTE", s.vec("DOT_PRODUCT", geo.outputs["Normal"], h, out=1)), 0.965, 0.998)
            flash = q if flash is None else s.math("MAXIMUM", flash, q)
        glad = s.mixs(0.45, s.node("BsdfDiffuse", Color=met), s.node("BsdfGlossy", Color=met, Roughness=0.32))
        body = s.mixs(isfoil, tissue, glad)
        own = s.node("Emission", Color=s.mixc(isfoil, col, met), Strength=s.math("ADD", s.math("MULTIPLY", s.math("SUBTRACT", 1.0, isfoil), 0.20), s.math("MULTIPLY", isfoil, 0.10)))
        fire = s.node("Emission", Color=s.mixc(0.45, met, "#FFF6E0"), Strength=s.math("MULTIPLY", s.math("MULTIPLY", flash, isfoil), 11.0))
        for e in (own, fire):
            ad = s.new("AddShader")
            s.K.new(body, ad.inputs[0])
            s.K.new(e, ad.inputs[1])
            body = ad.outputs[0]
        s.out(body)
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = M.mk.srgb("#FF6B9A")
    return m


def pieces():
    """Nine cut-outs of radius 1: bent strips and squares, dots, stars, a paper snake."""
    c = bpy.data.collections.get("FX_confetti_pieces")
    if c:
        return c
    c = bpy.data.collections.new("FX_confetti_pieces")                               # not linked to the scene: only its instances are seen

    def strip(w, h, bend, n=4):
        x = np.linspace(-1, 1, n + 1)
        V = [(w * u, h * t, bend * (u * u - 0.4) + 0.12 * bend * u * t) for u in x for t in (-1, 1)]
        return V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]

    def disk(P, dish=0.12):
        return [(0, 0, -dish)] + [(q[0], q[1], dish) for q in P], [(0, 1 + i, 1 + (i + 1) % len(P)) for i in range(len(P))]

    def snake(turns=2.2, n=30, r=0.42, w=0.17, ln=3.6):
        t = np.linspace(0, 1, n)
        a = t * turns * 2 * math.pi
        k = r * (0.75 + 0.35 * np.sin(t * 5.0))
        V = [(k[i] * math.cos(a[i]), k[i] * math.sin(a[i]), ln * (t[i] - 0.5) + z) for i in range(n) for z in (-w, w)]
        return V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)]
    round_ = [(0.72 * math.sin(a), 0.72 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 10, endpoint=False)]
    for i, (V, F) in enumerate((strip(1.0, 0.42, 0.22), strip(0.72, 0.66, 0.16), disk(round_), strip(1.05, 0.30, 0.36), strip(0.70, 0.70, -0.14), disk(M.star_path(5, 0.98, 0.42).tolist(), 0.06),
                                strip(0.92, 0.46, -0.26), disk(round_, 0.05), snake())):
        me = bpy.data.meshes.new(f"FX_paper{i}")
        me.from_pydata([tuple(float(q) for q in v) for v in V], [], F)
        if i not in (5,):
            me.shade_smooth()
        me.materials.append(paper())
        c.objects.link(bpy.data.objects.new(f"FX_paper{i}", me))
    return c


# n pieces in a box of `box` metres that is wrapped round the lens; r: half length of a piece; near: metres from the lens between which it comes in
LAYERS = {"near": dict(n=40, box=3.2, r=0.0210, mesh=True, near=(0.45, 0.85)), "mid": dict(n=420, box=6.5, r=0.0230, mesh=True, near=(1.1, 1.9)),
          "far": dict(n=2600, box=22.0, r=0.0330, mesh=True, near=(3.0, 5.0))}


def confetti(fx, layers=("near", "mid", "far"), amount=1.0, clear=0.12, show=None, speed=0.85, top=None, size=1.0, floor=0.03):
    """The thin rest that always sinks through the picture, at three depths; the show itself are the bursts (beat_poppers). clear: a cone round the line of sight that stays free up to the focus, for faces."""
    return fx.snow(layers=layers, amount=amount, clear=clear, show=show, speed=speed, top=top, size=size, floor=floor, gold=0.0, sparkle=0.0, kind="confetti", table=LAYERS, pieces=pieces(), spin=3.2, mat=paper())


def beat_poppers(fx, frames, n=620, depth=(1.7, 6.0), up=1.0, name="burst", low=0.35, rise=16, clear=(), soft=16):
    """Bursts that open on the beat. `frames`: the beats on which the paper stands highest; the popper goes off `rise` frames earlier (one beat of the waltz), just outside the left and the right edge of the
    picture of that moment, so that paper flies in from both sides and nobody asks who fired. soft: so many more on each side pass close to the lens, large and out of focus. clear: frames on which nothing may be between the lens and what it is focused on."""
    r = np.random.default_rng(3 + int(frames[0]))
    P, V, b, l, s = [], [], [], [], []
    for i, f in enumerate(frames):
        for side in (0, 1):
            m = int(n * r.uniform(0.75, 1.1) * (1.0 if (i + side) % 2 else 0.7))
            d = depth[0] + (depth[1] - depth[0]) * r.random(m) ** 0.8
            d[:soft] = r.uniform(0.60, 1.35, min(soft, m))
            goal = np.array([fx.cam.at(int(np.clip(f, fx.a, fx.b)), x, y, q) for x, y, q in zip(np.abs(side - r.beta(1.2, 2.2, m) * np.where(d < 1.4, 0.34, 0.62)), 0.42 + 0.62 * r.beta(2.0, 1.6, m) * up, d)])          # where each is on the beat
            q = r.uniform(4.0, 5.2)
            at = A(fx.cam.at(int(np.clip(f, fx.a, fx.b)), -0.10 if side == 0 else 1.10, 0.05, q))
            at[2] = max(at[2], float(W.ground_z(at[0], at[1])) + low)
            t, g, dr = rise / 24.0, A((0, 0, -1.5)), 1.9
            k = (1 - math.exp(-dr * t)) / dr
            p = at + r.normal(0, 0.05, (m, 3))
            P.append(p)
            V.append((goal - p - g * (t - k) / dr) / k)
            b.append(f - rise + r.uniform(-0.8, 0.8, m))
            l.append(r.uniform(56, 118, m))
            s.append(r.uniform(0.0190, 0.0360, m) * np.where(d < 1.4, 0.8, 1.0))
    P, V, b, l, s = np.concatenate(P), np.concatenate(V), np.concatenate(b), np.concatenate(l), np.concatenate(s)
    keep = np.ones(len(P), bool)
    for f in clear:                                                                  # the same closed form as Fx.particles
        t = np.maximum(0, (f - b) / 24.0)[:, None]
        k = (1 - np.exp(-1.9 * t)) / 1.9
        M4 = np.array(fx.cam(int(f)).inverted())
        q = (P + V * k + A((0, 0, -1.5)) * (t - k) / 1.9) @ M4[:3, :3].T + M4[:3, 3]
        z = np.maximum(-q[:, 2], 0.05)
        keep &= ~((t[:, 0] > 0) & (-q[:, 2] < fx.cam.focus(int(f)) + 0.4) & (np.hypot(q[:, 0], q[:, 1]) / z < 0.17))
    for f in range(max(fx.a, int(b.min())), min(fx.b, int((b + l).max())) + 1, 2):     # and nothing crosses a face near the lens
        t = np.maximum(0, (f - b) / 24.0)[:, None]
        k = (1 - np.exp(-1.9 * t)) / 1.9
        q = P + V * k + A((0, 0, -1.5)) * (t - k) / 1.9
        keep &= ~((t[:, 0] > 0) & (f < b + l) & fx.before_face(q, f, more=0.20))
    P, V, b, l, s = (q[keep] for q in (P, V, b, l, s))
    return fx.particles(name, P, V, b, l, s, paper(), drag=1.9, accel=(0, 0, -1.5), turb=0.30, freq=0.8, fade=(0.004, 0.92), min_px=0.5, pieces=pieces())


FLUFF = {"soft": dict(n=150, box=3.6, r=0.0100, mesh=True, near=(0.55, 1.10)), "fluff": dict(n=4200, box=15.0, r=0.0230, mesh=True, near=(1.6, 3.0))}


def clumps():
    """Four loose clumps of snow of radius 1, solid enough to be seen at the speed of the street."""
    c = bpy.data.collections.get("FX_fluff_pieces")
    if c:
        return c
    c = bpy.data.collections.new("FX_fluff_pieces")
    r, t = np.random.default_rng(8), (1 + 5 ** 0.5) / 2
    ico = A([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]) / math.hypot(1, t)
    tri = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for i in range(4):
        V, F = [], []
        for j in range(7):
            at, k = M.sphere_dirs(1, r)[0] * (0.0 if j == 0 else r.uniform(0.35, 0.68)), 0.50 if j == 0 else r.uniform(0.22, 0.42)
            F += [tuple(q + len(V) for q in f) for f in tri]
            V += [tuple(float(q) for q in at + v * k * r.uniform(0.8, 1.2)) for v in ico]
        me = bpy.data.meshes.new(f"FX_fluff{i}")
        me.from_pydata(V, [], F)
        me.shade_smooth()
        me.materials.append(M.snowflake("FX_snow_fluff", glow=0.32))
        c.objects.link(bpy.data.objects.new(f"FX_fluff{i}", me))
    return c


def fluff(fx, show, amount=1.0, clear=0.10, **kw):
    """Thick flakes for a street: large enough to be seen before coloured houses, a few soft ones near the lens, none before a near face."""
    return fx.snow(layers=("soft", "fluff"), table=FLUFF, kind="fluff", show=show, amount=amount, clear=clear, gold=0.25, pieces=clumps(), **kw)


def poppers(fx, shots, n=170, name="poppers"):
    """[(frame, place, strength)]: paper that is shot up, brakes, and tumbles down."""
    r = np.random.default_rng(1912)
    P, V, b, l, s = [], [], [], [], []
    for f, at, k in shots:
        d = M.sphere_dirs(n, r, up=0.62)
        P.append(np.broadcast_to(A(at), (n, 3)) + r.normal(0, 0.05, (n, 3)))
        V.append(d * (r.uniform(4.5, 13.0, n) * k)[:, None])
        b.append(f + r.uniform(0, 2, n))
        l.append(r.uniform(90, 170, n))
        s.append(r.uniform(0.014, 0.026, n))
    P, V, b, l, s = np.concatenate(P), np.concatenate(V), np.concatenate(b), np.concatenate(l), np.concatenate(s)
    return fx.particles(name, P, V, b, l, s, paper(), drag=1.7, accel=(0, 0, -1.9), turb=0.45, freq=0.7, fade=(0.005, 0.9), wind=0.6, min_px=0.5, pieces=pieces())


def litter(fx, n=14000, inner=7.6, outer=27.0, name="litter", seed=5, keep=None):
    """Paper that already lies on the snow of the square: denser in drifts, thin where people dance, so that the ground is alive and still reads as snow."""
    r = np.random.default_rng(seed)
    q = np.sqrt(r.uniform(inner ** 2, outer ** 2, n * 3))
    a = r.uniform(0, 2 * math.pi, n * 3)
    x, y = q * np.sin(a), -q * np.cos(a)
    wave = lambda k, u, v: np.sin(x * k + u + 1.3 * np.sin(y * k * 0.7 + v)) * np.cos(y * k * 1.1 + v + 1.1 * np.sin(x * k * 0.8 + u))
    dense = np.clip(0.42 + 0.40 * wave(0.55, 1.0, 2.0) + 0.28 * wave(1.7, 4.0, 0.5), 0.04, 1.0) * np.interp(q, [inner, 11.0, 18.5, 20.5, outer], [0.6, 0.55, 0.8, 1.0, 0.5])
    k = np.nonzero(r.random(n * 3) < dense)[0][:n]
    P = np.stack([x[k], y[k], W.ground_z(x[k], y[k]) + snowtop.at(x[k], y[k]) + 0.006], 1)       # 06: on the snow of the square, not under it
    if keep is not None:
        P = P[keep(P)]
    m = len(P)
    me = M.cloud_mesh(f"FX_{name}", P, r1=r.random(m), r2=r.random(m), r3=r.random(m))
    ob = fx.add(bpy.data.objects.new(f"FX_{name}", me))
    g = Graph(f"FX_{name}")
    r1, r2, r3 = (g.attr(k) for k in ("r1", "r2", "r3"))
    pts = g.points(g.geo, g.pos(), 0.01)
    pts = g.store(g.store(pts, "hue", g.fract(r2 * 191.7)), "foil", g.fract(r1 * 83.9))
    col = g.new("GeometryNodeCollectionInfo", transform_space="ORIGINAL")
    col.inputs["Collection"].default_value = pieces()
    col.inputs["Separate Children"].default_value = col.inputs["Reset Children"].default_value = True
    rot = g.xyz((r1 - 0.5) * 0.7, (g.fract(r3 * 17.0) - 0.5) * 0.7, r2 * 6.28)                          # nearly flat
    g.out(g.instance(pts, col.outputs[0], 0.019 + r1 * r3 * 0.024, rot, True, g.floor(r3 * 7.999)))
    attach(ob, g.t)
    me.materials.append(paper())
    ob.cycles.use_motion_blur = False
    return fx.airy(ob)


def bulb_glitter(fx, reach=0.55, per=7.0, level=7.0, near=None, name="bulb_glitter"):
    """Ice in the air that flashes in the colour of the bulbs beside it, nowhere else: along every line of bulbs of assets/05/bulbs.json. near: only lines within so many metres of the lens."""
    p = M.ROOT / "assets" / "05" / "bulbs.json"
    if not p.exists():
        return
    r = np.random.default_rng(77)
    eyes = np.array([fx.cam(int(f)).translation for f in fx.F[::12]])
    by = {}
    for q in M.json.loads(p.read_text("utf-8"))["lines"]:
        a, m, b = (A(q[k]) for k in ("first", "middle", "last"))
        if near is None or np.linalg.norm(eyes - m, axis=1).min() < near:
            by.setdefault(q["hex"], []).append((a, 2 * m - (a + b) / 2, b, q["length"]))
    for c, (hx, lines) in enumerate(sorted(by.items())):
        P = []
        for a, m, b, ln in lines:
            u = r.random((int(per * ln), 1))
            P.append(a * (1 - u) ** 2 + 2 * m * u * (1 - u) + b * u * u + M.sphere_dirs(len(u), r) * (reach * r.random((len(u), 1)) ** 0.7))
        P = np.concatenate(P)
        n = len(P)
        fx.particles(f"{name}{c}", P, r.normal(0, 0.04, (n, 3)) + A((0, 0, -0.08)), fx.a - 120 + r.random(n) * (fx.b - fx.a + 120), r.uniform(50, 120, n), r.uniform(0.0022, 0.0055, n),
                     fx.dust(f"FX_dust_bulb_{hx[1:]}", hot="#FFFFFF", color=hx, cool=hx, strength=level), drag=0.05, turb=0.30, freq=0.3, fade=(0.2, 0.7), min_px=0.42, twinkle=0.97, warm=0.1)


def lamp_glitter(fx, places=None, n=46, reach=1.5, level=5.0, name="lamp_glitter", color="#FFC46A"):
    """Fine ice in the air that flashes where a lamp or a window lights it: warm next to the glass, blue-white further out."""
    if places is None:
        places = [(q.x, q.y, q.z + 2.65) for q in W.lamp_positions()]
    r = np.random.default_rng(31)
    P = np.concatenate([np.broadcast_to(A(p), (n, 3)) + M.sphere_dirs(n, r) * (reach * r.random(n) ** 0.6)[:, None] * A((1, 1, 0.8)) for p in places])
    m = len(P)
    life = r.uniform(60, 130, m)
    return fx.particles(name, P, r.normal(0, 0.05, (m, 3)) + A((0, 0, -0.10)), fx.a - 130 + r.random(m) * (fx.b - fx.a + 130), life, r.uniform(0.0022, 0.0050, m),
                        fx.dust("FX_dust_ice", hot="#EAF2FF", color="#FFE0AE", cool=color, strength=level), drag=0.05, turb=0.35, freq=0.3, fade=(0.2, 0.7), min_px=0.40, twinkle=0.97, warm=0.4)


def fountains(fx, places, per=5.0, up=2.4, size=0.0048, life=20, name="fountains"):
    """Table fireworks on the counters: [(place, (hot, colour, cool))]. A little sheaf of sparks that never stops."""
    r = np.random.default_rng(44)
    for i, (at, col) in enumerate(places):
        n = int(per * (fx.b - fx.a + life))
        b = fx.a - life + (fx.b - fx.a + life) * r.random(n)
        d = M.sphere_dirs(n, r, up=0.80)
        fx.particles(f"{name}{i}", np.broadcast_to(A(at), (n, 3)) + r.normal(0, 0.01, (n, 3)), d * (up * r.uniform(0.55, 1.15, n))[:, None], b, life * r.uniform(0.6, 1.3, n), size * r.uniform(0.6, 1.5, n),
                     fx.dust(f"FX_dust_{name}{i % 4}", hot=col[0], color=col[1], cool=col[2], strength=11), drag=1.2, accel=(0, 0, -4.2), fade=(0.01, 0.5), min_px=0.45, twinkle=0.6, warm=0.3)


SPARKS = (("#FFE9B0", "#FFB930", "#FF7A1C"), ("#FFC8E0", "#FF4E8E", "#D81E62"), ("#C9FFF2", "#25E0BE", "#0C9E92"), ("#D9E6FF", "#5C9CFF", "#3A55E8"))


def stalls(fx):
    """Sheaves of sparks on the counters of the square, each stall in its own colour. 05's empties ATT_stall_<name>, a little over the counter."""
    out = []
    for i, o in enumerate(sorted((o for o in bpy.data.objects if o.name.startswith("ATT_stall_") and o.type == "EMPTY"), key=lambda o: o.name)):
        q = o.matrix_world.translation
        d = A((q.x, q.y, 0)) / max(math.hypot(q.x, q.y), 1e-3)
        out.append((A((q.x, q.y, q.z + 1.06)) - d * 1.20 + A((-d[1], d[0], 0)) * 0.95, SPARKS[i % 4]))              # the empty is the seller's place, the counter 1.2 m nearer to the tree
    if out:
        fountains(fx, out)
    return [q for q, _ in out]


def roofs(fx, first, last, n=26, name="roof_fire", scale=1.0):
    """Fountains of coloured sparks from the gardens of the village, seen from far away: each begins a little after the wave has passed it and burns two seconds."""
    r = np.random.default_rng(2016)
    for c in range(4):
        P, V, b, l, s = [], [], [], [], []
        for i in range(c, n, 4):
            a, q = 2 * math.pi * (i * 0.381966) + r.uniform(-0.2, 0.2), r.uniform(24.0, 62.0)
            at = A((q * math.sin(a), -q * math.cos(a), 0.0))
            at[2] = W.ground_z(at[0], at[1]) + 1.0
            t0, m = r.uniform(first, last - 40), 900
            d = M.sphere_dirs(m, r, up=0.86)
            P.append(np.broadcast_to(at, (m, 3)))
            V.append(d * (r.uniform(8.0, 17.0, m) * scale)[:, None])
            b.append(t0 + 50 * r.random(m))
            l.append(r.uniform(26, 52, m))
            s.append(r.uniform(0.02, 0.05, m) * scale)
        fx.particles(f"{name}{c}", *(np.concatenate(q) for q in (P, V, b, l, s)), fx.dust(f"FX_dust_{name}{c}", hot=SPARKS[c][0], color=SPARKS[c][1], cool=SPARKS[c][2], strength=9), drag=1.1, accel=(0, 0, -6.0),
                     fade=(0.01, 0.45), min_px=0.5, twinkle=0.6, warm=0.25)


def steam(fx, every=5, life=62):
    """Steam over cocoa, chestnuts, mulled apple juice: from every empty ATT_steam_* (05: x to the right, z up; property `size` in metres, default 0.10)."""
    src = [o for o in bpy.data.objects if o.type == "EMPTY" and (o.name.startswith("ATT_steam_") or o.name == "ATT_street_stall_pan")]
    if not src:
        return None
    r = np.random.default_rng(63)
    P, V, b, s = [], [], [], []
    for i, o in enumerate(src):
        q, k = A(o.matrix_world.translation), float(o.get("size", 0.10))
        for f in np.arange(fx.a - life - i * 1.7, fx.b + 1, every):
            P.append(q + r.normal(0, k * 0.35, 3) * A((1, 1, 0.1)))
            V.append((r.normal(0, 0.05), r.normal(0, 0.05), r.uniform(0.40, 0.62)))
            b.append(f)
            s.append(k * r.uniform(0.45, 0.8))
    return fx.particles("cocoa_steam", P, V, b, life, s, M.puff("FX_puff_cocoa", "#F4F6FF", 0.40, 0.03, shade="#8E9BE0", under=("#FFB45A", 0.6)), drag=0.6, accel=(0, 0, 0.10), turb=0.12, freq=0.4, grow=(0.7, 3.6), fade=(0.10, 0.15), wind=0.4)
