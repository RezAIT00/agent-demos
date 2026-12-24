"""07. SH040, The Frozen Lake: ice spray behind the skates (from the cues of 09 and 10), breath, snow that skims the ice."""
import bmesh
import numpy as np

from core import world as W
from lib import fx_make as M

A = M.A


def skim(fx):
    """Loose powder that the wind drives in low threads over the ice."""
    r = np.random.default_rng(40)
    n = 2600
    P = np.stack([r.uniform(-20, 20, n), -135 + r.uniform(-20, 22, n), np.full(n, -0.59)], 1)
    P[:, 0] += 1.2 * np.sin(P[:, 1] * 0.7)
    b = fx.a - 60 + r.random(n) * (fx.b - fx.a + 60)
    V = np.stack([r.uniform(1.0, 2.6, n), r.uniform(-0.5, 0.5, n), r.uniform(0.02, 0.16, n)], 1)
    fx.particles("ice_skim", P, V, b, r.uniform(26, 60, n), r.uniform(0.004, 0.010, n), M.snowflake(), drag=0.7, turb=0.12, fade=(0.2, 0.6), floor=-0.595, min_px=0.3)


# Flakes close to the lens that glint while the camera moves: each drew a hard white bar of 40 to 170 pixels in one or two frames (f834, 844, 861, 869, 953, 958, 967; 00, 23 Dec 10:44). Number of the flake: its place in the mesh of the layer.
BARS = {"FX_snow_near": {34: (1.01374, 1.00639, 0.35185), 62: (0.40191, 1.74882, 1.13569), 73: (1.64923, 0.44962, 1.24821),
                         83: (0.90003, 0.15883, 0.93788), 98: (1.43429, 2.36366, 0.84089), 104: (2.29162, 0.82914, 2.13994)},
        "FX_snow_mid": {960: (4.85963, 7.14893, 6.32757), 1095: (6.14999, 6.32817, 5.17620)}}


def no_bars(layers):
    """Takes exactly these flakes out. Every flake carries its own numbers, so all others fall as before; if a place does not fit, the random numbers have changed and the list has to be measured again (build/07/bars.py)."""
    for ob in layers:
        cut, me = BARS.get(ob.name, {}), ob.data
        if cut:
            for i, p in cut.items():
                assert np.abs(A(me.vertices[i].co) - A(p)).max() < 1e-4, f"{ob.name} {i} is another flake now, measure again"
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
    skim(fx)
    no_bars(fx.snow(clear=0.08))
    # no breath in this shot: he moves on and the puff stays behind as a white ball. A breath stays only if the lens sees it free of face, body and prop all its life and near its mouth while it is dense (00, 23 Dec 10:01 and 10:24)
    fx.chimneys(most=20)
    fx.steps(most=300)
    fx.finish()
