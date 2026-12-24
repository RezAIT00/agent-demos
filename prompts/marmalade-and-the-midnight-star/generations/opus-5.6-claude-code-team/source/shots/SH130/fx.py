"""07. SH130, The Sleigh: a wake of snow and stardust, the train below, three fireworks in the picture: a paw (f2545), a snowflake (f2593), a star (f2641)."""
import bmesh
import bpy
import numpy as np

from core import anim
from core import meshkit as mk
from core import world as W
from lib import fx_air as air
from lib import fx_make as M

A = M.A
GOLD, ROSE, MINT = ("#FFD770", "#FFB42C", "#FF7A1C"), ("#FF6FA6", "#FF2E7A", "#D8206C"), ("#A8FFE8", "#22E0B4", "#0C9E92")
ICE, VIOLET = ("#A6E2FF", "#46AEFF", "#2E66FF"), ("#A77BFF", "#7E48FF", "#6A34E0")
# The paw stays clear of the star of the Great Tree, the last star clear of the moon (00). At x 0.17 the pan slid a toe behind the star on f2559-2563; at 0.09 the gap is 19 % of the width at f2550 and 6 % at f2561 (build/07/paw_star.py).
# frame of the burst, picture, place in the frame, (colour of its two parts, of the glitter round it)
SHOW = ((2545, "paw", (0.09, 0.81), (ROSE, GOLD, MINT)), (2593, "snowflake", (0.76, 0.72), (ICE, VIOLET, MINT)), (2641, "star", (0.655, 0.84), (GOLD, ROSE, ICE)))

# What the bursts throw on snow and firs (08, 22 Dec 22:50; 00 and 06): in the full colour of the sparks the star painted the right half of f2651 yellow brown and the paw the whole forest pink. (colour of the lamp, share of its energy); the sparks keep theirs
LAMP = {"paw": ("#FF9CC4", 0.6), "snowflake": (None, 0.8), "star": ("#FFE6C0", 0.4)}


def paler(kind):
    colour, share = LAMP[kind]
    l = bpy.data.lights[f"LGT_FX_firework_{kind}"]
    if colour:
        l.color = mk.srgb(colour)[:3]
    k = anim.fcurve(l, "energy", 0, create=False).keyframe_points
    anim.bake(l, "energy", 0, int(round(k[0].co.x)), [q.co.y * share for q in k])


def wake(fx, objs):
    s = objs.get("PRP_sleigh")
    if s is None:
        return
    fr = np.arange(fx.a, fx.b + 1)
    ms = [anim.object_matrix(s, int(f)) for f in fr]
    P = np.array([m.translation for m in ms])
    if np.ptp(P, axis=0).max() < 1.0:
        return
    V = np.gradient(P, axis=0) * 24
    L = np.array([m.to_3x3().col[0] for m in ms])
    r = np.random.default_rng(130)
    for nm, n, mat, size, up in (("wake_gold", 4200, fx.dust("FX_dust_wake", strength=9), 0.006, 0.0), ("wake_snow", 5200, M.snowflake(), 0.010, -0.4)):
        b = fx.a - 1 + (fx.b - fx.a + 1) * r.random(n)
        side = np.where(r.random(n) < 0.5, 0.44, -0.44)
        g = lambda q: np.stack([np.interp(b, fr, q[:, i]) for i in range(3)], 1)
        v = g(V)
        fx.particles(nm, g(P) + g(L) * side[:, None] - v * (0.9 / 20) + r.normal(0, 0.05, (n, 3)), v * r.uniform(0.05, 0.30, (n, 1)) + g(L) * (side * r.uniform(0, 2.2, n))[:, None] + r.normal(0, 0.45, (n, 3)) + A((0, 0, up)), b, r.uniform(16, 52, n),
                     size * r.uniform(0.6, 1.7, n), mat, drag=2.2, accel=(0, 0, -1.0), turb=0.25, fade=(0.03, 0.35), min_px=0.42, twinkle=0.6 if nm == "wake_gold" else 0.0)


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f2527, f2571, f2572, f2599, f2641; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_near": {15: (0.64727, 1.02373, 0.35134)},
    "FX_snow_mid": {103: (4.01948, 8.72268, 8.38296), 672: (4.70506, 0.84542, 8.75367), 809: (6.40234, 0.93753, 8.41365)},
    "FX_snow_far": {6281: (12.39407, 33.34655, 1.89147)}}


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
    fx.states()
    for f, kind, (x, y), col in SHOW:
        dist = 85.0 if f == 2641 else 150.0                                                                # the picture stands where the lens looks half a second after the burst
        p = fx.cam.at(f + 14, x, y, dist)
        size = (0.150 if f == 2641 else 0.155) * dist * 36.0 / fx.cam.lens(f + 14)         # the third: nearer and larger, half of it over the trees (08, 10)
        p[2] = max(p[2], 32.0 if f != 2641 else 14.0)
        M.firework(fx, f, kind, p, tuple(fx.cam(f + 14).translation), size, col, dot=0.6 if f == 2641 else 1.0)
        paler(kind)
    wake(fx, objs)
    # what the wind takes over the roofs. Large pieces only with the first firework: when the lens has come round behind the sleigh, a single one stood in mid-air like a red diamond (00, f2618); then small and far, thinning out towards the quiet of SH140
    air.confetti(fx, layers=("near", "mid"), amount=0.8, clear=0.20, show=[(2497, 1.0), (2550, 1.0), (2572, 0.0)])
    air.confetti(fx, layers=("far",), amount=0.6, clear=0.20, size=0.55, show=[(2497, 1.0), (2545, 1.0), (2610, 0.5), (2660, 0.0)])
    no_bars(fx.snow(clear=0.08, amount={"near": 0.6, "mid": 0.9, "far": 1.0, "deep": 0.8}, candy=0.5))
    fx.chimneys(most=40)
    fx.train_steam(life=42, per=5)                                                 # the train runs below the picture: a long plume stood as a grey bank behind the sleigh
    # no breath in this shot: he moves on and the puff stays behind as a white ball. A breath stays only if the lens sees it free of face, body and prop all its life and near its mouth while it is dense (00, 23 Dec 10:01 and 10:24)
    fx.finish()
