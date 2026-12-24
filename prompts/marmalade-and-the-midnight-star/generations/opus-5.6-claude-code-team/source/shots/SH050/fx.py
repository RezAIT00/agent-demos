"""07. SH050, The Great Tree: soft snow round the crane move, the breath of the choir, and the one bad flicker of the star on f1137."""
import bmesh
import numpy as np

from core import world as W
from lib import fx_make as M

A = M.A


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f1019, f1038, f1041, f1048, f1053, f1056, f1082, f1083, f1097, f1099, f1111, f1116, f1133, f1139, f1146; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_near": {82: (2.52456, 0.91533, 0.88472), 85: (2.23417, 2.18511, 1.48525)},
    "FX_snow_mid": {25: (7.40129, 3.31858, 1.82183), 49: (8.33831, 5.83198, 4.11474), 116: (8.98101, 6.60399, 3.62445), 370: (1.65414, 0.98755, 5.54068),
                    477: (8.54665, 8.45117, 3.74910), 592: (6.60034, 0.29228, 1.98756), 604: (4.06800, 3.35743, 0.32966), 713: (3.61936, 3.40139, 0.47563),
                    1001: (7.91832, 3.85967, 7.10553), 1036: (8.91503, 0.64649, 4.33635), 1096: (7.98143, 6.89271, 0.71198), 1183: (5.80671, 1.10454, 6.09247),
                    1277: (6.69185, 4.29413, 7.07638)}}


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
    r = np.random.default_rng(50)
    d = M.sphere_dirs(26, r)                                                        # a few sparks at the flicker, easy to miss, easy to remember
    fx.particles("flicker_sparks", A(W.STAR) + d * 0.6, d * r.uniform(0.5, 1.8, (26, 1)), 1137 + r.uniform(0, 6, 26), r.uniform(12, 30, 26), r.uniform(0.006, 0.013, 26), fx.dust("FX_dust_flicker", strength=30), drag=1.6, accel=(0, 0, -3), fade=(0.02, 0.3),
                 min_px=0.45)
    no_bars(fx.snow(clear=0.08))
    sing = [w for w in objs if w.startswith("CRD_") and len(w) == 6]
    plan = {w: [(1045 + (i * 5) % 11, 0.5), (1069 + (i * 7) % 17, 0.7), (1101 + (i * 3) % 19, 0.6)] for i, w in enumerate(sorted(sing)[:14])}
    # no breath of Hoot (f1040 lay on his own chest) and none of 09's cue f1021 (a white ball before Marmalade's coat): a breath stays only if the lens sees it free beside the mouth all its life (00, 23 Dec 10:01); measured with build/07/puffs.py
    M.puff("FX_puff_breath", "#EEF3FF", 0.16, 0.03, lumps=1.0, torn=0.20, crease=0.10, soft=True)              # made here, before finish() asks for it by name: round, it thins out instead of breaking into crumbs
    fx.breaths(plan, skip=(1021,))
    fx.chimneys(most=16)
    fx.steps()
    fx.finish()
    fx.cue(1137, "star_flicker", W.STAR, 0.7, until=1149)
