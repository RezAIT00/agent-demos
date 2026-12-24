"""07. SH060, The Star Goes Out. It sputters (f1153-1200), flares once and dies on f1201; a crack of light runs through the glass, sparks fall, one last ember sinks slowly past the
boughs, and the darkness (lib.fx_front.DARK) follows it down the tree and out through the village until f1264. The snow slows down: the world holds its breath."""
import math

import bmesh
import bpy
import numpy as np

from core import world as W
from lib import fx_make as M
from lib.fx_lib import DARK, star_level

A = M.A


def ember(f):
    """The last spark: a heavy little drop of light that swings down in front of the tree and goes out at the height of the crowd's eyes."""
    t = np.maximum(0, (np.asarray(f, float) - 1204) / 24.0)
    z = 25.0 - 23.4 * (1 - np.exp(-(t / 1.9) ** 1.7))
    r = np.interp(z, (0.5, 24.0), (8.4, 0.9)) + 0.35
    a = 0.25 * np.sin(t * 2.3) + 0.06 * np.sin(t * 7.1)
    return np.stack([r * np.sin(a), -r * np.cos(a), z], -1)


def slope_banks(bpy):
    """05, on the word of 00 (23 Dec): the bank of shovelled snow (ENV_mainstreet_banks) stood open at its back and its end where no house is behind it, beside the bakery and the inn, and looked like a
    plate on the snow (f1235 to f1255). Moves points that are there already; no new geometry, no other object, nothing beside the shops. Only in this shot; the asset itself follows after the film."""
    ob = bpy.data.objects["ENV_mainstreet_banks"]
    me, sm = ob.data, lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    P = np.empty(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", P)
    P = P.reshape(-1, 3)
    x, y, z = P.T.copy()
    a = np.abs(x)
    free = sm(0.0, 0.8, y - np.where(x < 0, -34.35, -25.9))              # 0 beside the shops, 1 where nothing stands behind
    c = sm(4.86, 5.12, a) * free                                           # the last rows: they slope down behind, half a metre wide
    far = -23.30 - 1.1 * sm(4.45, 4.95, a)                                 # and the northern end runs out into the snow of the square; at the street side only at the very last, there it covers the edge of 06's ground
    end = 1 - (1 - np.clip((y + 22.93) / (far + 22.93), 0, 1) ** 1.5) * (free > 0)
    P[:, 0] = np.sign(x) * (a + 0.42 * c)
    P[:, 2] = (z * (1 - c) - 0.045 * c) * end - 0.045 * (1 - end)
    me.vertices.foreach_set("co", P.ravel())
    me.update()
    n = int((np.abs(P - np.stack([x, y, z], 1)).max(1) > 1e-4).sum())
    print(f"[film] snow banks: {n} of {len(P)} points moved, users of the mesh {me.users}, library {me.library}, highest before {z[free > 0].max():.3f}, after {P[free > 0, 2].max():.3f}")
    return n


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f1240, f1254; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_mid": {600: (2.69803, 3.50536, 1.22334), 1480: (1.42273, 1.45613, 5.29983)}}


def no_bars(layers):
    """Takes exactly these flakes out. Every flake carries its own numbers, so all others fall as before; if a place does not fit, the random numbers have changed and the list has to be measured again (build/07/bars.py)."""
    for ob in layers:
        cut, me = BARS.get(ob.name, {}), ob.data
        if cut:
            for i, p in cut.items():
                assert np.abs(M.A(me.vertices[i].co) - M.A(p)).max() < 1e-4, f"{ob.name} {i} is another flake now, measure again"
            b = bmesh.new()
            b.from_mesh(me)
            b.verts.ensure_lookup_table()
            bmesh.ops.delete(b, geom=[b.verts[i] for i in cut], context="VERTS")
            b.to_mesh(me)
            b.free()
            print(f"[fx] {ob.name}: {len(cut)} flakes out that drew a bar, {len(me.vertices)} left")


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    F = fx.F
    fx.states()
    r = np.random.default_rng(60)
    # every deep drop-out of the star spits a few sparks
    lv = np.array([star_level(f) for f in range(1153, 1201)])
    k = [1153 + i for i in range(2, 46) if lv[i] < 1.4 and lv[i] < lv[i - 1] and lv[i] <= lv[i + 1]]
    P, V, b, l, s = [], [], [], [], []
    for f in k:
        for _ in range(16):
            d = M.sphere_dirs(1, r)[0]
            P.append(A(W.STAR) + d * 0.6), V.append(d * r.uniform(0.6, 2.4)), b.append(f + r.uniform(0, 2)), l.append(r.uniform(10, 26)), s.append(r.uniform(0.006, 0.016))
        fx.cue(f, "star_sputter", W.STAR, 0.4)
    # f1201: the crack, a burst that has no strength left and falls
    n = 900
    d = M.sphere_dirs(n, r)
    sp = 1.0 + 6.5 * r.random(n) ** 2
    P += list(A(W.STAR) + d * 0.55)
    V += list(d * sp[:, None])
    b += list(1201 + r.uniform(0, 3, n) + 5 * (r.random(n) < 0.25) * r.random(n))
    l += list(r.uniform(16, 62, n))
    s += list(0.0035 + 0.013 * r.random(n) ** 4)                                      # many fine ones, a few large
    fx.particles("death_sparks", P, V, b, l, s, fx.dust("FX_dust_death", hot="#FFF0D8", strength=30), drag=1.6, accel=(0, 0, -4.2), turb=0.2, fade=(0.01, 0.4), min_px=0.45, twinkle=0.6)
    fl = fx.ball("crack_flash", 1.0, M.glowball("FX_crack", "#FFE2B0", 4.0, fall=10.0), W.STAR)
    lev = np.interp(F, [1199, 1200, 1201, 1203, 1206, 1212], [0, 0.35, 1.0, 0.45, 0.12, 0.0])
    fx.bake(fl, "scale", np.stack([np.maximum(0.001, 0.9 + 1.3 * lev)] * 3, 1))
    fl["level"] = 0.0
    fx.bake(fl, '["level"]', lev)
    # the ember, its thread of dust and its own small light on the boughs
    E = ember(F)
    on = np.interp(F, [1203, 1206, 1240, 1252, 1262], [0, 1, 0.8, 0.45, 0.0]) * (1 - 0.25 * np.abs(np.sin(F * 0.9)))
    e = fx.ball("ember", 1.0, M.glowball("FX_ember", "#FFB868", 14.0, fall=30.0), E[0])
    fx.bake(e, "location", E)
    fx.bake(e, "scale", np.stack([np.maximum(0.001, 0.30 * on)] * 3, 1))
    e["level"] = 1.0
    lt = fx.light("ember", "#FF9A40", 0.08)
    fx.bake(lt, "location", E + A((0, -0.25, 0)))
    fx.bake(lt.data, "energy", 130 * on)
    n = 520
    bb = 1205 + 52 * r.random(n)
    fx.particles("ember_dust", ember(bb) + r.normal(0, 0.03, (n, 3)), r.normal(0, 0.14, (n, 3)) + A((0, 0, 0.1)), bb, r.uniform(10, 34, n), r.uniform(0.004, 0.010, n), fx.dust("FX_dust_ember", strength=24), drag=2, accel=(0, 0, -0.25), turb=0.12,
                 fade=(0.02, 0.3), min_px=0.42, twinkle=0.7)
    no_bars(fx.snow(clear=0.0, gold=0.0))
    fx.chimneys(most=16)
    fx.steps()
    # no breath in this shot: every one lay on a face or was hidden: a breath stays only if the lens sees it free beside the mouth all its life (00, 23 Dec 10:01); measured with build/07/puffs.py
    fx.finish()
    fx.cue(1192, "star_flare", W.STAR, 0.6, until=1200)
    fx.cue(1201, "star_dies", W.STAR, 1.0)
    fx.cue(1203, "glass_crack", W.STAR, 0.8)
    fx.cue(1205, "ember_falls", tuple(float(v) for v in ember(1215)), 0.3, until=1258)
    fx.cue(1206, "darkness_sweep", (0, 0, 12), 0.8, until=1264)
    for lm in W.lamp_positions():
        fx.cue(DARK.passes((lm.x, lm.y, 2.6)), "lamp_out", (lm.x, lm.y, lm.z + 2.6), 0.4)
    slope_banks(bpy)
