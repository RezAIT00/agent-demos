"""07. SH140, The Rooftop: large quiet flakes, smoke of the other chimneys, two small breaths in time with each other. Nothing here may ask for attention."""
import bmesh
import numpy as np

from core import world as W
from lib import fx_air as air
from lib import fx_make as M


def breaths(fx):
    """One breath each on the same beat. 09's cues breath_out (f2716, 2780, 2852, 2958) stay in the cue list but make no mist here: with mine he breathed twice on every beat, the second time
    across the scarf, and once before the last look. The puff is made here, before finish() asks for it by name: the usual one is torn from its edge as it dies and stood before the lilac house as
    crumbs (08, f2800). This one stays round and thins out."""
    M.puff("FX_puff_breath", "#EEF3FF", 0.16, 0.03, lumps=1.0, torn=0.20, crease=0.10, soft=True)
    # out: Pip f2778 (before Marmalade's coat), Marmalade f2848 (his own muzzle) and Pip f2850 (coat, his own face): a breath stays only if the lens sees it free beside the mouth all its life (00, 23 Dec 10:01); measured with build/07/puffs.py
    fx.breaths({"CHR_marmalade": [(2704, 0.5), (2776, 0.5)], "CHR_pip": [(2706, 0.35)]}, skip=(2716, 2780, 2852, 2958))


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f2732, f2746, f2864, f2899; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_near": {45: (2.35869, 1.65399, 1.21407)},
    "FX_snow_mid": {11: (7.97169, 1.30801, 6.31998), 252: (5.41207, 0.36844, 5.83792), 718: (5.15921, 1.95223, 2.87477)}}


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
    no_bars(fx.snow(clear=0.16, amount={"near": 0.35, "mid": 0.7, "far": 1.0, "deep": 1.0}, speed=0.62, gold=0.0, sparkle=0.6, size=1.15))                   # white to blue-white, slow, and it glitters; no colour in the sky, that is the aurora's (00)
    air.bulb_glitter(fx, near=14.0, per=4.0, level=5.0)
    fx.chimneys(most=60, only=lambda c: (c[0] + 12) ** 2 + (c[1] + 27) ** 2 > 1.44)          # the bakery's own chimney only if it is not beside the seat
    breaths(fx)
    # none after f2890: their two faces stay clean for the last look
    fx.steps()
    fx.finish()
    fx.cue(2689, "snow_hush", (-12, -27, 8.5), 0.2, until=2976)
