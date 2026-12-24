"""07. SH120, The Great Waltz: golden motes hang in the air between the dancers, a little snow under every step, breath."""
import bmesh
import numpy as np

from core import world as W
from lib import fx_air as air
from lib import fx_make as M

A = M.A


def motes(fx, n=2600):
    """What is left of the wave: dust that turns slowly round the tree, at the height of the dance."""
    r = np.random.default_rng(120)
    rr, a = r.uniform(7.5, 24, n), r.uniform(0, 2 * np.pi, n)
    P = np.stack([rr * np.sin(a), -rr * np.cos(a), r.uniform(0.2, 9, n)], 1)
    V = np.stack([np.cos(a), np.sin(a), np.zeros(n)], 1) * r.uniform(0.1, 0.5, (n, 1))
    b = fx.a - 120 + r.random(n) * (fx.b - fx.a + 120)
    fx.particles("motes", P, V, b, r.uniform(90, 220, n), 0.003 + 0.006 * r.random(n) ** 2, fx.dust("FX_dust_motes", strength=12), drag=0.05, turb=0.7, freq=0.12, fade=(0.25, 0.7), min_px=0.42, twinkle=0.85, warm=0.01)


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f2262, f2290, f2304, f2328, f2350, f2384, f2410, f2411, f2423, f2438; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_near": {22: (1.12428, 2.42404, 0.48410), 32: (0.03742, 2.09719, 0.63853), 33: (1.82219, 2.25350, 0.90464), 38: (1.18163, 0.54501, 1.04805),
                     39: (1.71786, 1.03371, 1.86259)},
    "FX_snow_mid": {358: (5.07293, 2.54045, 8.19947), 368: (1.36956, 2.35767, 6.23044), 644: (7.88120, 6.00740, 7.72515)}}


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
    motes(fx)
    air.litter(fx)
    air.confetti(fx, clear=0.17, show=[(2209, 0.0), (2236, 0.0), (2257, 1.0), (2430, 1.0), (2462, 0.35), (2496, 0.35)])
    air.stalls(fx)
    air.beat_poppers(fx, [W.beat(b) for b in range(48, 52)], clear=range(2222, 2480, 4))          # open on the "one" of bars 48 to 51 (f2257 to f2401); before and after belongs to the two of them
    air.steam(fx)
    no_bars(fx.snow(clear=0.10, amount={"near": 0.35, "mid": 0.6, "far": 1, "deep": 1}, candy=0.7))
    fx.breaths({"CHR_bramble": [(2230 + 36 * i, 0.9) for i in range(7)]})
    fx.chimneys(most=12)
    fx.steps(most=260)
    fx.finish()
