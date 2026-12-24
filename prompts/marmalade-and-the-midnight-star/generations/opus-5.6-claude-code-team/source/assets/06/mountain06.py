"""06 LANDSCAPE: the rock of the peaks, and their material. The shape is land06.peaks(); here is only where rock shows and how it looks.
Rock runs down every face in long narrow ribs, broken by ledges of snow. It never fills a hollow as a round patch: until 22 Dec "steep = rock" drew two eyes and a mouth on the peak
at bearing 52 (SH100 f1826, SH090, SH140). ENV_mountains writes fields() on its points, material() makes ribs of them; peaks06.py draws the same with numpy (ribs())."""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import math

import numpy as np

import land06 as L
import shape06 as S

NAMES = ("u", "down", "steep", "under")


def fields(x, y, z, wrap=False):
    """x, y, z = points of the sheet as (i, j) arrays. dict of the same shape: `u` metres along the hillside, `down` metres down the fall line (both of the face the point lies on),
    `steep` 0..1, `under` 0..1 = just below a main crest. All of rock's reasons are 0 where two faces meet, because u and down jump there."""
    wx = x + 15.0 * L.N1.fbm(x / 95.0, y / 95.0, 2) + 3.5 * L.N2.fbm(x / 21.0, y / 21.0, 2)
    wy = y + 15.0 * L.N1.fbm(x / 95.0 + 40, y / 95.0 - 17, 2) + 3.5 * L.N2.fbm(x / 21.0 + 9, y / 21.0 + 31, 2)
    best, face = np.full(x.shape, -400.0), np.full(x.shape, -1)
    u, down, gap, rel = (np.zeros(x.shape) for _ in range(4))
    for n, (b, d, h, w, seed) in enumerate(L.PEAKS):                                 # the same pyramids as in land06.mountains()
        rng = np.random.default_rng(seed)
        c = L.peak_xy(b, d)
        dx, dy = wx - c[0], wy - c[1]
        near = np.hypot(dx, dy) < 420
        if not near.any():
            continue
        k = int(rng.integers(5, 8))
        ang = (np.arange(k) + rng.uniform(-0.28, 0.28, k)) * L.TAU / k + rng.uniform(0, L.TAU)
        slope = rng.uniform(0.72, 1.18, k) / w
        q = np.stack([s * (dx * math.cos(a) + dy * math.sin(a)) for a, s in zip(ang, slope)])
        o = np.argsort(q, 0)
        i, q1, q2 = o[-1], np.take_along_axis(q, o[-1:], 0)[0], np.take_along_axis(q, o[-2:-1], 0)[0]
        t = h - q1 * (1.0 + 0.45 * np.exp(-np.maximum(q1, 0) / (0.35 * h)))
        mine = near & (t > best)
        A = ang[i]
        best = np.where(mine, t, best)
        face = np.where(mine, 10 * n + i, face)
        u = np.where(mine, -dx * np.sin(A) + dy * np.cos(A) + 137.0 * (10 * n + i), u)      # every face looks at its own part of the pattern
        down = np.where(mine, dx * np.cos(A) + dy * np.sin(A), down)
        gap = np.where(mine, (q1 - q2) / 1.2, gap)
        rel = np.where(mine, t / h, rel)
    P = np.stack([x, y, z], -1)
    a, b = np.gradient(P, axis=0), (np.roll(P, -1, 1) - np.roll(P, 1, 1)) if wrap else np.gradient(P, axis=1)
    n = np.cross(a, b)
    nz = np.abs(n[..., 2]) / np.maximum(np.linalg.norm(n, axis=-1), 1e-9)
    seam = np.zeros(x.shape, bool)
    for ax in (0, 1):
        for s in (-1, 1):
            seam |= np.roll(face, s, ax) != face
    ok = np.where(seam, 0.0, 1.0) * S.smooth(1.0, 8.0, z - L.far_ground(x, y)) * S.smooth(4.0, 13.0, L.wood_gap(x, y))
    return dict(u=u, down=down, steep=ok * S.smooth(0.70, 0.42, nz), under=ok * S.smooth(1.0, 4.0, gap) * S.smooth(30.0, 10.0, gap) * S.smooth(0.25, 0.55, rel))


# the pattern: rock lies where a long drawn-out noise passes through its middle, so a rib is a line and never a patch. Scales of u and down, of the neighbourhood, of the ledges;
# then half the width of a rib (in units of the noise) from its reason, neighbourhood and ledges, and the edge between snow and rock. ribs() and material() both read it
RIB, WIDE, LEDGE, PIECE = (0.066, 0.0095), 0.013, 0.16, 3.9          # PIECE: which piece of the pattern (tried by eye in all shots)
W_NONE, W_WHY, W_WIDE, W_LEDGE, MOST, EDGE = -0.115, 0.170, 0.24, 0.12, 0.042, (-0.006, 0.012)          # MOST: no rib is wider, or they run together to a wall


def ribs(noise, V, f):
    """(rock 0..1, ledge 0..1) at points V (n, 3) with the fields f; noise(v, scale, detail, rough) as in the shader. For peaks06.py."""
    rib = noise(np.stack([f["u"] * RIB[0], f["down"] * RIB[1], np.full(len(V), PIECE)], -1), 1.0, 3.0, 0.42)
    wide, ledge = noise(V, WIDE, 2.0, 0.5), noise(V * (0.25, 0.25, 1.0), LEDGE, 3.0, 0.6)
    why = np.maximum(f["steep"], f["under"])
    k = np.minimum(W_NONE + why * W_WHY + (wide - 0.5) * W_WIDE + (ledge - 0.5) * W_LEDGE, MOST) - np.abs(rib - 0.5)
    return S.smooth(EDGE[0], EDGE[1], k), ledge


def material():
    """Strong simple planes: one side in the light of moon and aurora, the other in blue shade; rock in ribs, close to the snow in value. The further away, the more blue air."""
    import kit06 as K
    from core.meshkit import srgb
    m, g = K.new_material("LAND_peaks", "1")
    if g is None:
        return m
    v = g.coords("world")
    x, y, z = g.xyz(v)
    N = g.geo("Normal")
    big = g.noise(v, 0.010, 3.0, 0.5)
    streak = g.noise(g.vmul(v, (1.0, 1.0, 0.16)), 0.045, 4.0, 0.58)
    rib = g.noise(g.vec(g.attr("u") * RIB[0], g.attr("down") * RIB[1], PIECE), 1.0, 3.0, 0.42)
    wide = g.noise(v, WIDE, 2.0, 0.5)
    ledge = g.noise(g.vmul(v, (0.25, 0.25, 1.0)), LEDGE, 3.0, 0.6)
    why = g.max(g.attr("steep"), g.attr("under"))
    k = g.step(g.min(why * W_WHY + (wide - 0.5) * W_WIDE + (ledge - 0.5) * W_LEDGE + W_NONE, MOST) - abs(rib - 0.5), *EDGE)
    c = g.mix(k, g.mix(g.step(big, 0.3, 0.7), "#D8E5FB", "#F5F9FF"), g.mix(g.step(ledge, 0.35, 0.65), "#5B6BAC", "#94A5D8"))
    air = 1.0 - g.math("EXPONENT", g.camera() * (-1.0 / 1300.0))
    air = g.clamp(air * 0.50 + g.step(z, 105.0, 15.0) * air * 0.60)                               # mist lies in the valleys between them
    # the moon stands behind them; aurora and snow light give the faces that look at us a bright side (west) and a shaded one, or they would be one grey cut-out
    side = g.math("POWER", g.clamp(g.map(g.dot(N, (-0.80, -0.30, 0.52)), 0.02, 0.96)), 1.6)         # not a step: every rib and gully has its own light
    crest = g.step(g.dot(N, K.MOON_FROM), 0.45, 0.95)
    paint = g.vadd(g.vscale(g.mix(side, "#2C3F92", "#9BE0E6"), g.lerp(side, 0.022, 0.34)), g.vscale(srgb("#B9D2FF")[:3], crest * 0.10))
    glow = g.vadd(g.vscale(g.vmul(paint, c), 1.0 - air * 0.6), g.vscale(srgb("#4468B4")[:3], air * 0.15))
    p = g.principled(Base_Color=g.mix(air * 0.55, c, "#33477E"), Roughness=0.92, Specular_IOR_Level=0.15, Normal=g.bump(streak, 0.25, 2.0), Emission_Color=glow, Emission_Strength=1.0)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#8FA3CC")
    return m
