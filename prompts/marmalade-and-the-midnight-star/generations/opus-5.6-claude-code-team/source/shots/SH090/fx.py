"""07. SH090, The Top. He opens the little door (f1716-1736), the flame leaves the lantern on f1761, floats across in one breath and enters the star on f1777. Nothing.
One slow pulse on f1801, a stronger one on f1817 (lib.fx_lib.star_state)."""
import math

import numpy as np
from mathutils import Vector

from core import world as W
from lib import fx_make as M

A = M.A
F0, F1 = 1761, 1777


def flight(fx, objs):
    e = objs.get("ATT_PRP_handlantern_flame")
    a = A((0.55, -1.15, 25.05)) if e is None else A(fx.sample([F0], lambda: e.matrix_world.translation.copy())[0])
    z = A(W.STAR) + A((0, -0.05, -0.02))
    if np.linalg.norm(a - z) > 4.0:                                                 # the lantern is not at the top (no hero animation yet): start where his paw will be
        print(f"[film] SH090: the lantern is {np.linalg.norm(a - z):.1f} m from the star on f{F0}, flame starts at the stand-in place")
        a = A((0.55, -1.15, 25.05))
    f = np.arange(F0 - 1, 1783)
    u = np.clip((f - F0) / (F1 - F0), 0, 1)
    s = u * u * (3 - 2 * u)
    mid = (a + z) / 2 + A((0.10, -0.16, 0.26))                                      # it rises first, hesitates, then goes home
    P = ((1 - s) ** 2)[:, None] * a + (2 * s * (1 - s))[:, None] * mid + (s ** 2)[:, None] * z
    P[:, 0] += 0.035 * np.sin(u * 9.0) * np.sin(u * math.pi)
    P[:, 2] += 0.030 * np.sin(u * 13.0) * np.sin(u * math.pi)
    on = np.interp(f, [F0 - 1, F0, F0 + 2, F1 - 1, F1 + 1, 1782], [0, 0.8, 1, 1, 0.7, 0])
    for nm, r, mat in (("flame", 0.085, M.glowball("FX_flame", "#FFD48A", 26.0, fall=14.0)), ("flame_glow", 0.40, M.glowball("FX_flame_glow", "#FF9A3C", 0.9, fall=11.0))):
        o = fx.ball(nm, 1.0, mat, seg=32)
        o["level"] = 1.0
        fx.bake(o, "location", P, first=int(f[0]))
        k = np.maximum(1e-4, r * on)
        t = 1.25 + 0.12 * np.sin(f * 1.7) if nm == "flame" else np.ones(len(f))
        fx.bake(o, "scale", np.stack([k * 0.85, k * 0.85, k * np.maximum(0.85, t if nm == "flame" else 0.85 * t)], 1), first=int(f[0]))
    l = fx.light("flame", "#FF9A3C", 0.03)
    fx.bake(l, "location", P, first=int(f[0]))
    fx.bake(l.data, "energy", 11.0 * on, first=int(f[0]))
    # the soft tail: the way it has come still glows for half a second, thinner and redder the older it is
    m = 16
    for i in range(1, m):
        o = fx.ball(f"tail{i:02d}", 1.0, M.glowball("FX_flame_tail", "#FF9A3C", 4.0, fall=5.0), seg=20)
        g = f - i * 0.62
        q = np.stack([np.interp(g, f, P[:, c]) for c in range(3)], 1) + A((0, 0, 0.004 * i))
        k = np.interp(g, f, on) * (g >= F0) * (1 - i / m) ** 0.8
        o["level"] = 0.0
        fx.bake(o, "location", q, first=int(f[0]))
        fx.bake(o, "scale", np.stack([np.maximum(1e-4, 0.070 * (1 - 0.72 * i / m) * np.sqrt(k))] * 3, 1), first=int(f[0]))
        fx.bake(o, '["level"]', k, first=int(f[0]))
    r = np.random.default_rng(90)
    for nm, n, lo, hi, e, life, st, tw in (("dust", 620, 0.0007, 0.0030, 3.0, (8, 30), 26, 0.6), ("glints", 26, 0.0036, 0.0075, 1.5, (12, 34), 60, 0.95)):          # fine dust, and a few large grains that flash
        t = F0 + (F1 - F0) * r.random(n) ** 0.85
        q = np.stack([np.interp(t, f, P[:, i]) for i in range(3)], 1)
        v = np.stack([np.interp(t, f, np.gradient(P[:, i]) * 24) for i in range(3)], 1)
        fx.particles(f"flame_{nm}", q + r.normal(0, 0.016, (n, 3)), v * r.uniform(0.05, 0.45, (n, 1)) + r.normal(0, 0.07, (n, 3)) + A((0, 0, 0.03)), t, r.uniform(*life, n), lo + (hi - lo) * r.random(n) ** e, fx.dust(f"FX_dust_flame_{nm}", strength=st), drag=2.4,
                     accel=(0, 0, -0.10), turb=0.05, fade=(0.02, 0.25), min_px=0.35, twinkle=tw)


def breaths(fx):
    """Only the first one, f1700. Out: f1744 (face, coat), f1782 (muzzle, then across the eye until f1797) and all of 09's cues (scarf and coat; f1758 was the lilac patch of f1777). A breath stays only if the lens sees it free beside the mouth all its life (00, 23 Dec 10:01); measured with build/07/puffs.py."""
    M.puff("FX_puff_breath_cold", "#86AEFF", 0.22, 0.34, lumps=1.0, torn=0.20, crease=0.10, soft=True, shade="#4F78E0")              # made here, before finish() asks for it by name: round, it thins out instead of breaking into crumbs
    fx.breaths({"CHR_marmalade": [(1700, 0.8)]}, skip=(1700, 1705, 1710, 1747, 1758, 1804))


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    flight(fx, objs)
    fx.snow(clear=0.12, layers=("near", "mid", "far", "deep"), amount={"near": 0.4, "mid": 0.8, "far": 1, "deep": 1})
    breaths(fx)
    fx.finish()
    fx.cue(1761, "flame_whoosh", fx.hero_pos(1761), 0.4, until=1777)
    fx.cue(1777, "star_receives_flame", W.STAR, 0.5)
    fx.cue(1801, "star_pulse", W.STAR, 0.4)
    fx.cue(1817, "star_pulse", W.STAR, 0.8)
