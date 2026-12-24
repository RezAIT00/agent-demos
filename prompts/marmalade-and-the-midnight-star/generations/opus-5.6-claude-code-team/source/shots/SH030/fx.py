"""07. SH030, Lamplighter. Each lamp catches with a spark, a small overshoot and a settle on f641, f689, f737, f785; the light jumps across the street nine frames later."""
import bmesh
import numpy as np

from core import world as W
from lib import fx_make as M
from lib import fx_lib as L

A = M.A
NOTES = {641: "D", 689: "F#", 737: "A", 785: "D"}


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f625, f632, f656, f674, f719, f725, f754, f813; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_near": {43: (2.22298, 0.21056, 1.47044), 44: (0.81949, 1.94234, 2.13622), 56: (1.18854, 2.25040, 0.09919), 69: (0.56909, 2.59863, 1.23521),
                     89: (1.76996, 2.00666, 1.59660), 100: (2.09432, 0.28544, 1.23587), 148: (0.98226, 1.12435, 1.28279)},
    "FX_snow_mid": {581: (5.91536, 7.07359, 5.76224)}}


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
    for lm in W.lamp_positions():
        f = L.lamp_lit_frame(lm)
        if not shot.first <= f <= shot.last:
            continue
        p = (lm.x, lm.y, lm.z + 2.62)
        fx.sparks(f"spark_{lm.n:02d}", f, p, n=34, power=1.9, life=22, size=0.0045, spread=0.5)
        l = fx.light(f"lamp_{lm.n:02d}", "#FFC878", 0.12)                               # the pop of the gas: ten frames, then the glass does the work
        l.location = p
        fx.bake(l.data, "energy", np.interp(fx.F - f, [-1, 0, 1, 3, 7, 12], [0, 60, 20, 190, 60, 0]))
        note = NOTES.get(f, NOTES.get(f - 9, "D"))
        fx.cue(f, "lamp_lit", p, 0.8 if lm.side == "west" and f in NOTES else 0.45, note=note, echo=f not in NOTES)
    no_bars(fx.snow(clear=0.12))
    # no breath in this shot: everybody walks on and the puff stays behind as a white ball (Bramble f755, Marmalade f670). A breath stays only if the lens sees it free of face, body and prop all its life
    # and near its mouth while it is dense (00, 23 Dec 10:01 and 10:24)
    fx.chimneys(most=22)
    fx.steps()
    fx.finish()
