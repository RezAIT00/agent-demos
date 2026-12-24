"""07. SH070, The Last Flame: hardly anything moves. Slow straight snow, the flame of the lantern (its lean is 09's)."""
import bmesh
import numpy as np

from core import world as W
from lib import fx_make as M


# One flake that glints before the lamp post at the upper right, a hard white spot of 26 pixels in f1313 and f1314 (00, 23 Dec 11:08). Number of the flake: its place in the mesh of the layer.
BARS = {"FX_snow_far": {5656: (15.30122, 10.14064, 1.30398)}}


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
    no_bars(fx.snow(layers=("near", "mid", "far"), amount={"near": 0.35, "mid": 0.8, "far": 1.0}, clear=0.25))
    # no breath in this shot: every one lay on Pip, on Marmalade's coat or on his face: a breath stays only if the lens sees it free beside the mouth all its life (00, 23 Dec 10:01); measured with build/07/puffs.py
    fx.steps()
    fx.finish()
    fx.cue(1409, "flame_flare", fx.hero_pos(1409), 0.3)
