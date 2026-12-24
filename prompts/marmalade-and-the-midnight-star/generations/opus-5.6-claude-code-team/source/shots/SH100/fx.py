"""07. SH100, Ignition. One front (lib.fx_front.WAVE) moves everything: star and flash f1825, a ring thrown out of the star, the comet that winds five times round the tree and
wakes each bulb, its trail and ribbon of light, the golden wave that runs over the ground from f1889 to the rim of the valley at f1985, and the snow that jumps up as it passes.

Layers, back to front: ribbon + ground sheet (light lying on air and snow), trail and spray (glitter), comet, ring, flash. LGT_FX_comet and LGT_FX_wave_## light the world."""
import math

import bpy
import numpy as np

from core import anim
from core import meshkit as mk
from core import world as W
from lib import fx_air as air
from lib import fx_far
from lib import fx_make as M
from lib.fx_lib import WAVE, star_level
from lib.fx_nodes import Graph, attach

A = M.A


def heads(f):
    """Places of the comet for an array of frames (clamped to the spiral)."""
    return np.array([WAVE.head(float(np.clip(q, 1825, 1889))) for q in np.atleast_1d(f)])


def not_him(lamp):
    """02's numbers (07-from-02-ignition-levels.md): his own light carries him through the flash, these two lamps leave him and the nest alone. light.py makes the collection."""
    c = bpy.data.collections.get("L8_LINK_not_him_nest")
    if c is not None:
        lamp.light_linking.receiver_collection = c


def flash(fx):
    """Two frames of white (f1826, f1827), then at once a shape: a small hot core, long rays that turn slowly, the ring, and the dark sky behind them."""
    F = fx.F
    I = lambda *p: np.interp(F, [q[0] for q in p], [q[1] for q in p])
    core = fx.ball("flash", 1.0, M.glowball("FX_flash", "#FFC878", 7.0, fall=8.0), W.STAR)
    halo = fx.ball("halo", 1.0, M.glowball("FX_halo", "#FFB04A", 0.55, fall=4.0), W.STAR)
    fx.bake(core, "scale", np.stack([I((1824, 0.8), (1825, 1.4), (1826, 2.0), (1828, 1.7), (1832, 1.5), (1845, 1.5), (2016, 1.5))] * 3, 1))
    core["level"] = halo["level"] = 1.0
    fx.bake(core, '["level"]', I((1824, 0.02), (1825, 0.035), (1826, 0.025), (1828, 0.03), (2016, 0.03)))
    fx.bake(halo, "scale", np.stack([I((1824, 1), (1825, 3), (1830, 5), (1845, 9), (1900, 9), (2016, 8))] * 3, 1))          # it stays outside the lens, 6 m away
    fx.bake(halo, '["level"]', I((1824, 0), (1825, 0.015), (1827, 0.02), (1829, 0.03), (1845, 0.08), (1880, 0.25), (1900, 0.30), (2016, 0.26)))
    l = fx.light("flash", "#FFD28A", 0.9)
    l.location = (0, -2.2, 26.2)
    fx.bake(l.data, "energy", I((1824, 0), (1825, 300), (1826, 1400), (1827, 500), (1828, 300), (1832, 270), (1850, 700), (1900, 1200), (2016, 900)))
    not_him(l)
    heart = fx.ball("heart", 0.56, M.glowball("FX_heart", "#FFFAF0", 5.0, fall=5.0), W.STAR)                      # white-hot in front of the glass, so that the star has a middle (00)
    heart["level"] = 0.0
    fx.bake(heart, '["level"]', I((1824, 0), (1825, 1.2), (1826, 1.4), (1830, 1.0), (1836, 0.70), (1850, 0.40), (2016, 0.30)))
    rays(fx, I)
    glints(fx)


def glints(fx):
    """Facets that throw the light into the lens: small stars that flash up on the glass for a few frames, one after the other, white, rose, teal, violet, gold."""
    mats = [M.glint(f"FX_glint_{n}", t, h) for n, t, h in (("white", "#DCE8FF", "#FFFDF6"), ("rose", "#FF5FA2", "#FFC2DC"), ("teal", "#22E0D0", "#C0FFF4"), ("violet", "#9A6CFF", "#DCCBFF"), ("gold", "#FFB040", "#FFE7B0"))]
    r = np.random.default_rng(108)
    F = fx.F
    qs = [fx.cam(int(f)).to_quaternion() for f in F]
    for i in range(1, len(qs)):
        if qs[i].dot(qs[i - 1]) < 0:
            qs[i].negate()
    Q, eye = np.array(qs), np.array([fx.cam(int(f)).translation for f in F])
    n = 11
    for i in range(n):
        a, rr = 2 * math.pi * (i * 0.381966) + r.uniform(-0.2, 0.2), (0.66, 0.40, 0.52, 0.30)[i % 4]
        a = round(a / (2 * math.pi / 5)) * 2 * math.pi / 5 + r.uniform(-0.10, 0.10) if rr > 0.45 else a                # the outer ones sit on the five points
        p = A(W.STAR) + A((rr * math.sin(a), 0, rr * math.cos(a)))
        to = eye - p
        me = bpy.data.meshes.new(f"FX_glintcard_{i}")
        me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
        me.materials.append(mats[i % 5])
        ob = fx.add(bpy.data.objects.new(f"FX_glintcard_{i}", me))
        for q in ("shadow", "diffuse", "glossy", "transmission", "volume_scatter"):
            setattr(ob, f"visible_{q}", False)
        ob.rotation_mode = "QUATERNION"
        fx.bake(ob, "location", p + to / np.linalg.norm(to, axis=1)[:, None] * 0.42)
        fx.bake(ob, "rotation_quaternion", Q)
        ob.scale = (r.uniform(0.34, 0.62),) * 3
        lv = np.zeros(len(F))
        for k, t0 in enumerate(np.arange(1825.5 + (i * 7) % n * 0.9, 1905, 15 + (i * 5) % 7)):                       # up in two frames, out in five
            lv = np.maximum(lv, np.interp(F, [t0, t0 + 2, t0 + 7], [0, 1, 0]) * (1.0 if k == 0 else 0.6))
        ob["level"], ob["halo"] = 0.0, 0.55
        fx.bake(ob, '["level"]', lv * 0.8)
        anim.show(ob, fx.a, True)
        anim.show(ob, 1906, False)


def rays(fx, I):
    """Twenty blades of light on a card behind the star, long and short, broken into colours like light behind a prism (00): white-gold, rose, violet, blue, teal."""
    r = np.random.default_rng(104)
    V, Fc, side, lit = [], [], [], []
    n = 20
    for i in range(n):
        a = 2 * math.pi * (i + r.uniform(-0.3, 0.3)) / n
        ln, w = (r.uniform(9, 15) if i % 4 == 0 else r.uniform(3.5, 8.5)), r.uniform(0.026, 0.066)
        for t in np.linspace(0, 1, 13) ** 1.3:
            for q in (-1, -0.5, 0, 0.5, 1):
                an = a + q * w * (1 + 0.4 * t)
                V.append((math.sin(an) * (0.5 + ln * t), math.cos(an) * (0.5 + ln * t), 0.0))
                side.append(abs(q))
                lit.append(t + 0.45 * q * t * (1 - t) * (-1) ** i)                 # one edge is always further along the spectrum than the other, as behind a prism
        k = len(V) - 65
        Fc += [(k + 5 * j + m, k + 5 * j + m + 1, k + 5 * j + m + 6, k + 5 * j + m + 5) for j in range(12) for m in range(4)]
    m, s = M._new("FX_rays")
    if s:
        t = s.math("MINIMUM", s.math("MAXIMUM", s.attr("lit_at"), 0.0), 1.0)
        fade = s.math("POWER", s.math("SUBTRACT", 1.0, t, clamp=True), 1.7)
        edge = s.math("POWER", s.math("SUBTRACT", 1.0, s.attr("side"), clamp=True), s.attr("thin", "OBJECT"))
        c = s.new("ValToRGB")                                                       # white-gold at the star, then rose, violet, teal
        e = c.color_ramp.elements
        stops = ((0.0, "#FFF2D6"), (0.09, "#FFCB6A"), (0.20, "#FF6FA6"), (0.36, "#A45CFF"), (0.58, "#2F9BFF"), (0.85, "#16E0C4"))
        e[0].position, e[0].color, e[1].position, e[1].color = stops[0][0], mk.srgb(stops[0][1]), stops[-1][0], mk.srgb(stops[-1][1])
        for q, col in stops[1:-1]:
            e.new(q).color = mk.srgb(col)
        s.K.new(t, c.inputs[0])
        ad = s.new("AddShader")
        s.K.new(s.node("BsdfTransparent"), ad.inputs[0])
        s.K.new(s.node("Emission", Color=s.mixc(s.attr("white", "OBJECT"), c.outputs[0], "#E4EEFF"), Strength=s.math("MULTIPLY", s.math("MULTIPLY", fade, edge), s.math("MULTIPLY", s.attr("level", "OBJECT"), 2.4))), ad.inputs[1])
        s.out(ad.outputs[0])
        m.cycles.emission_sampling = "NONE"
    ob = fx.sheet("rays", V, Fc, lit, side, m, W.STAR)
    for q in ("diffuse", "glossy", "transmission"):
        setattr(ob, f"visible_{q}", False)
    F = fx.F
    ob.rotation_mode = "QUATERNION"
    qs = [fx.cam(int(f)).to_quaternion() for f in F]
    from mathutils import Quaternion
    qs = [q @ Quaternion((0, 0, 1), 0.010 * (f - 1825)) for q, f in zip(qs, F)]
    for i in range(1, len(qs)):
        if qs[i].dot(qs[i - 1]) < 0:
            qs[i].negate()
    fx.bake(ob, "rotation_quaternion", np.array(qs))
    eye = np.array([fx.cam(int(f)).translation for f in F])
    d = A(W.STAR) - eye
    fx.bake(ob, "location", A(W.STAR) + d / np.linalg.norm(d, axis=1)[:, None] * 0.6)                 # behind the star, so that its points stand dark against the light
    fx.bake(ob, "scale", np.stack([I((1825, 0.05), (1827, 0.45), (1830, 0.85), (1836, 1.05), (1850, 1.15), (2016, 1.0))] * 3, 1))
    ob["level"], ob["thin"], ob["white"] = 0.0, 1.4, 0.0
    fx.bake(ob, '["thin"]', I((1825, 9.0), (1826, 6.0), (1828, 2.6), (1831, 1.4)))                        # needles of white light first; they open and break into colours in six frames
    fx.bake(ob, '["white"]', I((1825, 1.0), (1826, 0.8), (1828, 0.15), (1830, 0.0)))
    fx.bake(ob, '["level"]', I((1824, 0), (1825, 1.4), (1826, 1.5), (1827, 1.2), (1829, 0.95), (1834, 0.55), (1842, 0.30), (1870, 0.13), (2016, 0.10)))


def off_lens(fx, P, V, born, drag, g, last, least=2.6, step=2):
    """Grains that would come nearer to the lens than `least` metres up to frame `last` are left out: there they are plain discs."""
    keep = np.ones(len(P), bool)
    for f in np.arange(1826, last + 1, step):
        t = np.maximum(0, (f - born) / 24.0)[:, None]
        k = (1 - np.exp(-drag * t)) / drag
        q = P + V * k + A((0, 0, g)) * (t - k) / drag
        keep &= ~((np.linalg.norm(q - A(fx.cam(int(f)).translation), axis=1) < least) & (t[:, 0] > 0))
    return keep


def ring(fx):
    """A hoop of light thrown out of the star, tilted towards the street, gone after two seconds."""
    n, m = 160, 14
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    r = np.linspace(0.9, 62, 90)
    V = np.array([(q * math.sin(t), -q * math.cos(t), -0.24 * q * math.cos(t) + 0.004 * q * math.sin(5 * t)) for q in r for t in a])
    Fc = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(r) - 1) for j in range(n)]
    c = fx.empty("ring", front=0.0, level=1.0)
    ob = fx.sheet("ring", V, Fc, np.repeat(r / 62, n), np.repeat(np.clip((r - 30) / 32, 0, 1), n), M.front_sheet("FX_ring", c, "front", 0.10, strength=2.6, lead=0.012, level="level"), W.STAR)
    t = (fx.F - 1825) / 24.0
    fx.bake(c, '["front"]', np.where(t > 0, 1.25 * (1 - np.exp(-np.maximum(t, 0) / 0.75)), 0.0))
    fx.bake(c, '["level"]', np.interp(fx.F, [1826, 1827, 1829, 1833], [0.0, 0.2133, 0.4, 1.0]))                    # 02: at first it is a drawing on the sky, not a plate of light
    return ob


def comet(fx):
    F = fx.F
    P = heads(F)
    on = np.interp(F, [1825, 1828, 1886, 1889, 1893], [0, 1, 1, 1.6, 0])
    big = on * np.interp(F, [1826, 1832, 1846], [0.22, 0.40, 1.0])                  # it leaves the star as a spark: here the lens is 6 m away
    b = fx.ball("comet", 1.0, M.glowball("FX_comet", "#FFF0C8", 14.0, fall=14.0), P[0])
    fx.bake(b, "location", P)
    fx.bake(b, "scale", np.stack([np.maximum(0.001, 0.95 * big)] * 3, 1))
    b["level"] = 1.0
    g = fx.ball("comet_glow", 1.0, M.glowball("FX_comet_glow", "#FFB04A", 0.9, fall=4.0), P[0])
    fx.bake(g, "location", P)
    fx.bake(g, "scale", np.stack([np.maximum(0.001, 2.6 * big)] * 3, 1))
    g["level"] = 1.0
    l = fx.light("comet", "#FFC66A", 0.35)
    fx.bake(l, "location", heads(F) + A((0, 0, 0.1)))
    fx.bake(l.data, "energy", 2600 * on * np.interp(F, [1826, 1834, 1850], [0.2, 0.25, 1.0]))
    not_him(l)


def ribbon(fx):
    """Two bands of light that stay in the air along the comet's way and fade from behind."""
    c = fx.empty("ribbon", front=0.0)
    fx.bake(c, '["front"]', (fx.F - 1825) / 64.0)                                  # lit_at runs in time, 0 at f1825, 1 at f1889
    q = np.linspace(1826, 1889, 760)
    P = heads(q)
    out = P * (1, 1, 0) / np.maximum(np.linalg.norm(P[:, :2], axis=1), 0.05)[:, None]
    lit = (q - 1825) / 64.0
    for k, (w, off, tail, st) in enumerate(((0.95, 0.10, 0.36, 2.6), (0.30, 0.45, 0.20, 5.0))):
        m = 9
        s = np.linspace(-1, 1, m)
        wob = 0.10 * np.sin(q * 0.55 + k)[:, None] + 0.05 * np.sin(q * 1.35 + 2 * k)[:, None]
        wid = w * np.minimum(1, np.maximum(0, (q - 1826) / 14))[:, None]
        V = P[:, None, :] + out[:, None, :] * (off + 0.10 * (s * s))[None, :, None]
        V = np.repeat(V, 1, 0)
        V[:, :, 2] += wid * s[None, :] + wob * wid * 2
        Fc = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(q) - 1) for j in range(m - 1)]
        fx.sheet(f"ribbon{k}", V.reshape(-1, 3), Fc, np.repeat(lit, m), np.tile(np.abs(s), len(q)), M.front_sheet(f"FX_ribbon{k}", c, "front", tail, strength=st, lead=0.006))


def trail(fx):
    """Stardust shed by the comet: it is flung outwards, brakes, and sinks past the boughs."""
    r = np.random.default_rng(100)
    n = 26000
    b = 1825.5 + 63.5 * r.random(n) ** 0.86
    P, Q = heads(b), heads(b + 0.5)
    T = (Q - P) * 48
    o = P * (1, 1, 0)
    o /= np.maximum(np.linalg.norm(o, axis=1), 0.05)[:, None]
    rad = np.minimum(1, (b - 1825) / 10)[:, None]
    P = P + r.normal(0, 0.16, (n, 3)) * rad
    V = T * r.uniform(0.02, 0.30, (n, 1)) + o * r.uniform(-0.2, 2.2, (n, 1)) * rad + r.normal(0, 0.75, (n, 3)) + A((0, 0, 0.4))
    k = off_lens(fx, P, V, b, 1.7, -0.75, 1862)
    fx.particles("trail", P[k], V[k], b[k], r.uniform(22, 88, n)[k], ((0.007 + 0.022 * r.random(n) ** 3) * np.interp(b, [1826, 1836, 1862], [0.22, 0.35, 1.0]))[k], fx.dust("FX_dust_trail", strength=30), drag=1.7, accel=(0, 0, -0.75), turb=0.35, freq=0.5, fade=(0.01, 0.45), min_px=0.42, twinkle=0.75)
    k = 260                                                                        # a few big soft ones near the head
    b = 1826 + 62 * r.random(k)
    fx.particles("trail_big", heads(b) + r.normal(0, 0.12, (k, 3)), r.normal(0, 0.6, (k, 3)), b, r.uniform(9, 22, k), r.uniform(0.03, 0.07, k) * np.interp(b, [1826, 1836, 1862], [0.15, 0.35, 1.0]), fx.dust("FX_dust_big", strength=16), drag=2, accel=(0, 0, -0.5), fade=(0.02, 0.2))


def burst(fx):
    """Sparks in all directions as the star catches."""
    r = np.random.default_rng(101)
    n = 4200
    d = M.sphere_dirs(n, r)
    big = np.searchsorted([0.84, 0.985], r.random(n))                               # three sizes: many tiny ones, some, and a few very long streaks (00)
    pick = lambda *v: np.choose(big, v)
    sp = pick(r.uniform(2, 17, n), r.uniform(7, 24, n), r.uniform(34, 58, n))
    b = 1825 + pick(r.uniform(0, 3.5, n), r.uniform(0, 2.5, n), r.uniform(0.6, 2.2, n))
    P, V = A(W.STAR) + d * 0.5, d * sp[:, None]
    k = off_lens(fx, P, V, b, 2.2, -1.6, 1836, step=0.5) & off_lens(fx, P, V, b, 2.2, -1.6, 1862)
    for f in np.arange(1826, 1840, 0.5):                                            # none crosses his face
        t = np.maximum(0, (f - b) / 24.0)[:, None]
        u = (1 - np.exp(-2.2 * t)) / 2.2
        k &= ~((t[:, 0] > 0) & fx.before_face(P + V * u + A((0, 0, -1.6)) * (t - u) / 2.2, int(f), more=0.05))
    kind = np.where(r.random(n) < 1 / 6, r.integers(1, 4, n), 0)                    # about one in six is rose, teal or white, the rest gold; the comet and the wave stay gold, so that the story is clear
    size, life = pick(r.uniform(0.0012, 0.0030, n), 0.0040 + 0.0090 * r.random(n) ** 3, r.uniform(0.0050, 0.0085, n)), pick(r.uniform(14, 60, n), r.uniform(26, 78, n), r.uniform(9, 16, n))
    size = np.where(kind > 0, np.maximum(size, 0.0036), size)
    for i, (nm, kw) in enumerate((("burst", {}), ("burst_rose", dict(hot="#FF9CC4", color="#FF4F92", cool="#D8267A")), ("burst_teal", dict(hot="#A6FFF0", color="#1FDCC8", cool="#1490D8")), ("burst_white", dict(hot="#FFFFFF", color="#E6EEFF", cool="#A9BCFF")))):
        q = k & (kind == i)
        fx.particles(nm, P[q], V[q], b[q], life[q], size[q], fx.dust(f"FX_dust_{nm}", strength=24 if i == 0 else 16, **kw), drag=2.2, accel=(0, 0, -1.6), turb=0.5,
                     fade=(0.01, 0.4), min_px=0.42, twinkle=0.85, warm=0.45)        # white-gold at first, orange only when they die; many fine ones and a few large


RAD = np.linspace(0, 320, 1600)
WHEN = np.array([WAVE.passes((q, 0.0, 0.0)) for q in RAD])


def ground(fx):
    """Light lying on the snow, running outwards, and the spray that jumps up where it passes."""
    c = fx.empty("ground", front=-1.0)
    fx.bake(c, '["front"]', np.array([WAVE.radius(f) / 320.0 if f >= 1889 else -0.1 for f in fx.F]) + np.maximum(0, fx.F - 1985) * 0.012)
    n = 192
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    r = np.concatenate([np.linspace(5.5, 40, 50), np.linspace(41, 140, 66), np.linspace(143, 320, 60)])
    X, Y = np.outer(r, np.sin(a)), -np.outer(r, np.cos(a))
    Zz = W.ground_z(X, Y) + 0.05 + 0.0016 * r[:, None]
    V = np.stack([X, Y, Zz], -1).reshape(-1, 3)
    Fc = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(r) - 1) for j in range(n)]
    fx.sheet("ground", V, Fc, np.repeat(r / 320.0, n), np.repeat(np.clip((r - 260) / 60, 0, 1), n), M.front_sheet("FX_ground", c, "front", 0.085, color="#FF9E2C", strength=1.9, lead=0.006))
    q = np.random.default_rng(102)
    m = 42000
    rr = 6 + 300 * q.random(m) ** 1.15
    t = q.uniform(0, 2 * math.pi, m)
    t = np.where(q.random(m) < 0.55, q.normal(0, 0.55, m), t)                      # more of it on the camera's side, towards Main Street
    P = np.stack([rr * np.sin(t), -rr * np.cos(t), np.zeros(m)], 1)
    P[:, 2] = W.ground_z(P[:, 0], P[:, 1]) + 0.05
    o = np.stack([np.sin(t), -np.cos(t), np.zeros(m)], 1)
    k = np.clip(rr / 60, 0.5, 2.6)
    V = o * (q.uniform(1.0, 7.0, m) * k)[:, None] + q.normal(0, 0.5, (m, 3)) * k[:, None] + A((0, 0, 1))[None] * (q.uniform(0.6, 4.6, m) * q.random(m) * k)[:, None]
    b = np.interp(rr, RAD, WHEN) + q.uniform(-1.0, 3.0, m)
    fx.particles("spray", P, V, b, q.uniform(20, 70, m) * np.sqrt(k), (0.008 + 0.020 * q.random(m) ** 2.5) * k, fx.dust("FX_dust_spray", strength=40), drag=1.5, accel=(0, 0, -1.7), turb=0.4, fade=(0.02, 0.45), min_px=0.42,
                 twinkle=0.6, floor=P[:, 2])
    lights = 18
    for i in range(lights):
        an = 2 * math.pi * (i + 0.5) / lights
        l = fx.light(f"wave_{i:02d}", "#FFA840", 0.8)
        R = np.array([max(6.5, WAVE.radius(f)) for f in fx.F])
        p = np.stack([R * math.sin(an), -R * math.cos(an), np.zeros(len(R))], 1)
        p[:, 2] = W.ground_z(p[:, 0], p[:, 1]) + 1.2 + R * 0.02
        fx.bake(l, "location", p)
        fx.bake(l.data, "energy", np.interp(fx.F, [1887, 1889, 1893, 1940, 1975, 1990], [0, 900, 1500, 3900, 3900, 0]))


def far_tree(fx, objs):
    """From f1905 on the Great Tree must be the most colourful thing in the picture (00), but there it is 60 to 100 pixels wide and its 3,000 bulbs are smaller than a pixel: red, green and blue
    mix to pale grey. So 96 large ones light up on its outline, each 2.7 pixels in radius whatever the distance, and the garland becomes a band of gold. The same colours lie on the snow
    of the roofs round it. They grow out of nothing on f1896 to 1910, behind the wave, and nobody but the lens sees them."""
    F = fx.F
    fx_far.tree(fx, objs, (1896, 1910), glow=((1889, 1.2), (1905, 2.0)))            # 02: the tree alone, houses and forest stay at 1.2
    foot = next((o for o in bpy.data.objects if o.type == "LIGHT" and o.name.endswith("foot_gold")), None)
    for (name, colour, _), turn, level in zip([fx_far.BULBS[i][:3] for i in (0, 3, 2, 4)], (-62, -22, 22, 62), (0.75, 1.0, 0.55, 0.7)):          # high enough to colour the snow on the roofs round the square: on the ground nobody saw them behind the houses (07n)
        t = math.radians(turn)
        l = fx.light(f"far_{name}", colour, 1.2, shadow=False)
        l.location = (10.0 * math.sin(t), -10.0 * math.cos(t), 7.5)
        fx.bake(l.data, "energy", level * 4 * math.pi ** 2 * 81.0 * np.interp(F, [1896, 1912], [0, 1]))
        if foot is not None:                                                        # 02's lamps at its foot leave the tree itself alone, so do these
            l.light_linking.receiver_collection = foot.light_linking.receiver_collection


def picture_gap(fx, q, p, f, r):
    """How far pieces of radius r at q (n, 3) stand from the world point p in the picture of frame f, edge to point, as a share of the picture's width; 9 for what is behind the lens."""
    m, k = np.array(fx.cam(f).inverted()), fx.cam.lens(f) / 36.0
    a, b = q @ m[:3, :3].T + m[:3, 3], m[:3, :3] @ A(p) + m[:3, 3]
    z = np.maximum(-a[:, 2], 0.05)
    return np.where(a[:, 2] < -0.05, np.hypot(a[:, 0] / z + b[0] / b[2], a[:, 1] / z + b[1] / b[2]) * k - r * k / z, 9.0)


def star_free(fx, first=1930, share=0.115):
    """No paper near the star while the wide picture stands (00: a red piece stood exactly over its point at f1985). A piece whose path comes nearer to it than `share` of the picture's width
    on any frame from `first` on is left out and another one takes its place elsewhere, so nothing pops. The path is the one of Fx._off_faces."""
    faces = fx._off_faces
    size = {d["box"]: d["r"] for d in air.LAYERS.values()}

    def off(P0, r1, r2, r3, box, speed, when):
        ok, am = faces(P0, r1, r2, r3, box, speed, when), 0.035 * box ** 0.45
        r = size[box] * 1.8 * (0.55 + r2 * r2 * 0.95)                                # the longest piece is the paper snake, 1.8 radii from its middle
        for f in range(first, fx.b + 1):
            t, m = f / M.FPS, fx.cam(f)
            carry = A([M.weather("x", f), M.weather("y", f), -M.weather("fall", f) * speed]) * (0.72 + r1 * 0.56)[:, None]
            wob = np.stack([np.sin(t * (1.1 + r2 * 1.3) + r3 * 44.0), np.cos(t * (0.9 + r3 * 1.2) + r2 * 57.0), np.sin(t * (1.7 + r1) + r2 * 31.0) * 0.4], 1) * (M.weather("turb", f) * am)
            centre = A(m.translation) + A(m.to_3x3().col[2]) * (-0.40 * box)
            q = (P0 + carry + wob - centre) / box
            ok &= picture_gap(fx, centre + (q - np.floor(q + 0.5)) * box, W.STAR, f, r) > share
        return ok
    fx._off_faces = off


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    I = lambda *p: np.interp(fx.F, [q[0] for q in p], [q[1] for q in p])
    fx.glint_gain = I((1825, 0.25), (1828, 0.5), (1832, 0.9), (1836, 1.0)), I((1825, 0.0), (1827, 0.0), (1832, 0.5), (1850, 0.8), (1870, 1.0))          # 02: this card stands in front of him, sky and firs; it was the milky veil of f1825 to 1827
    fx.states()
    flash(fx)
    ring(fx)
    burst(fx)
    comet(fx)
    ribbon(fx)
    trail(fx)
    ground(fx)
    far_tree(fx, objs)
    # snow near the star stays white and thin at first: gold flakes in the wind of the camera were flat orange confetti between the real sparks
    fx.snow(amount={"near": 0.7, "mid": 0.8, "far": 0.7, "deep": 0.6}, gold=np.interp(fx.F, [1825, 1850, 1900], [0.10, 0.25, 1.0]), show=[(1825, 0.30), (1845, 0.40), (1880, 1.0)], candy=np.interp(fx.F, [1890, 1960], [0.0, 0.6]))
    air.roofs(fx, 1905, 2030)
    star_free(fx)
    air.confetti(fx, amount={"near": 1.0, "mid": 1.0, "far": 0.6}, clear=0.05, show=[(1900, 0.0), (1950, 0.8), (2016, 1.0)])
    fx.steps()
    fx.finish()
    c = fx.cue
    c(1825, "star_ignites", W.STAR, 1.0)
    c(1826, "comet_spiral", WAVE.head(1840), 0.8, until=1889)
    c(1889, "wave_hits_ground", (0, -7.5, 0), 1.0)
    c(1890, "wave_rush", (0, -20, 0), 0.9, until=1985)
    c(1893, "aurora_erupts", (0, 120, 160), 0.8, until=1960)
    for i, u in enumerate(np.linspace(0.06, 0.97, 24)):                             # bulbs waking, a run of small bells down the tree
        f = 1825 + 64 * u ** (1 / WAVE.ease)
        c(f, "bulbs_wake", WAVE.head(f), 0.35, step=i)
    for lm in W.lamp_positions():
        c(WAVE.passes((lm.x, lm.y, 2.6)), "lamp_lit", (lm.x, lm.y, lm.z + 2.6), 0.4, wave=True)
