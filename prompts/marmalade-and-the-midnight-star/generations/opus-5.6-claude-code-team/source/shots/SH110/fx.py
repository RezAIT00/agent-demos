"""07. SH110, The Slide: a tail of stardust behind him on the garland, a golden spark shower at the take-off (f2129), an explosion of snow at the landing (f2161)."""
import bmesh
import bpy
import numpy as np
from mathutils import Vector

from core import anim, cues
from core import world as W
from lib import drift as D
from lib import fx_air as air
from lib import fx_make as M
from lib import fx_snow as S

A = M.A


def drift_top(x, y):
    d = bpy.data.objects.get("ENV_terrain_drift")
    if d is None or d.type != "MESH":
        return float(W.ground_z(x, y))
    bpy.context.view_layer.update()
    m = d.matrix_world.inverted()
    ok, p, _, _ = d.ray_cast(m @ Vector((x, y, 30)), (m.to_3x3() @ Vector((0, 0, -1))).normalized())
    return (d.matrix_world @ p).z if ok else float(W.ground_z(x, y))


# the jets of the landing: angle in the picture from straight up (degrees, right is +), length in metres. Low and wide at the sides, higher in the middle, no two alike
JETS = ((-81, 1.75), (-66, 2.45), (-52, 1.55), (-39, 2.05), (-25, 1.45), (-12, 2.10), (3, 1.60), (15, 2.25), (29, 1.50), (43, 2.20), (57, 1.60), (69, 2.55), (83, 1.85))


def landing(fx, land, z):
    """Snow that is thrown (00): pointed jets out of one place, clumps of three sizes in front of a thin veil. Largest on f2164, torn by f2167, then only falling clumps and glitter.
    From f2169 the middle is clear: one ear (f2170), a thumb (f2177) and his face (f2181) come out of the top of the drift."""
    r = np.random.default_rng(2161)
    m = np.array(fx.cam(2164))[:3, :3]
    side, back = m[:, 0], -m[:, 2] * A((1, 1, 0))
    side, back = side / np.linalg.norm(side), back / np.linalg.norm(back)
    at = A((land[0], land[1], z - 0.06))
    drag = 9.0
    reach = (1 - np.exp(-drag * 0.14)) / drag                                         # a grain with speed v has flown v * reach on f2164
    jets = []
    for a, ln in JETS:
        q = np.radians(a)
        away = r.uniform(0.25, 0.75) * np.cos(q) + r.uniform(-0.45, 0.45) * abs(np.sin(q))      # those in the middle lean away from the lens and come down behind the drift
        d = side * np.sin(q) + A((0, 0, 1)) * (np.cos(q) + 0.10) + back * away
        jets.append((d / np.linalg.norm(d[:]), ln, r.uniform(-0.5, 0.5)))

    def throw(name, n, size, mat, wide, tip, life, pieces=None, **kw):
        k = r.integers(0, len(jets), n)
        D, ln, late = A([jets[i][0] for i in k]), A([jets[i][1] for i in k]), A([jets[i][2] for i in k])
        u = r.beta(1.15, tip, n)                                                      # how far along its jet: they all fly at once, so the jet keeps its shape, broad at the root and pointed
        V = (D * (ln * u)[:, None] + r.normal(0, 1, (n, 3)) * (wide * ln * (1.02 - u) ** 1.2 * (0.25 + u))[:, None]) / reach
        P = at + r.normal(0, 1, (n, 3)) * A((0.20, 0.20, 0.04))
        L = r.uniform(*life, n)
        mid = np.abs((P - at + V / drag) @ side) < 0.55                                # what would fall back past ear, thumb and face is gone before
        L[mid] = np.minimum(L[mid], r.uniform(6.0, 7.6, int(mid.sum())))
        return fx.particles(name, P, V, 2160.7 + late + r.uniform(0, 0.6, n), L, size(r.random(n)), mat, drag=drag, floor=float(W.ground_z(land[0], land[1])) + 0.01, pieces=pieces, **kw)

    mat, lumps = S.clump_mat(), S.clumps()
    throw("burst_fists", 120, lambda q: 0.030 + 0.034 * q ** 2, mat, 0.10, 1.0, (18, 30), lumps, accel=(0, 0, -21.0), fade=(0.0, 0.8))
    throw("burst_walnuts", 1500, lambda q: 0.010 + 0.015 * q ** 2, mat, 0.13, 1.35, (14, 26), lumps, accel=(0, 0, -19.0), fade=(0.0, 0.7))
    throw("burst_grains", 16000, lambda q: 0.0028 + 0.0050 * q ** 3, M.snowflake("FX_snow_grain", glow=0.07), 0.15, 1.7, (6, 15), accel=(0, 0, -14.0), turb=0.05, fade=(0.0, 0.35), min_px=0.35)
    throw("burst_veil", 60, lambda q: 0.09 + 0.10 * q, M.puff("FX_puff_landing", "#F0F5FF", 0.20, 0.02, lumps=1.6, torn=3.0, crease=0.35, shade="#7F9AE0"), 0.10, 2.6, (5.5, 7.5), accel=(0, 0, -3.0), grow=(0.7, 1.9), fade=(0.02, 0.25))
    # glitter that stays in the air on both sides
    n = 420
    x = np.where(r.random(n) < 0.5, -1, 1) * r.uniform(0.75, 2.6, n)
    P = at + side * x[:, None] + back * r.uniform(-0.3, 1.4, n)[:, None] + A((0, 0, 1)) * r.uniform(0.0, 1.5, n)[:, None]
    fx.particles("burst_glitter", P, r.normal(0, 0.15, (n, 3)) + A((0, 0, -0.35)), 2164 + r.uniform(0, 5, n), r.uniform(16, 38, n), r.uniform(0.0025, 0.0055, n), fx.dust("FX_dust_ice", hot="#EAF2FF", color="#FFE0AE", cool="#FFC46A", strength=5.0),
                 drag=0.6, turb=0.20, freq=0.4, fade=(0.15, 0.5), min_px=0.42, twinkle=0.95, warm=0.4)
    # light for the flying snow alone: gold on the edges towards the windows, blue where they do not reach
    only = bpy.data.collections.new("FX_only_burst")
    for o in fx.col.objects:
        if o.name.startswith("FX_burst_") and "glitter" not in o.name:
            only.objects.link(o)
    for nm, col, p, watt in (("gold", "#FFAE42", at + side * 2.6 + back * 1.2 + A((0, 0, 0.9)), 260), ("gold2", "#FFB85A", at - side * 2.4 + back * 1.8 + A((0, 0, 1.4)), 140), ("blue", "#4F7DFF", at - side * 1.6 - back * 2.2 + A((0, 0, 0.3)), 120)):
        l = fx.light(f"burst_{nm}", col, 0.5, shadow=False)
        l.location = p
        l.light_linking.receiver_collection = only
        fx.bake(l.data, "energy", np.interp(fx.F, [2159, 2160, 2176, 2186], [0, watt, watt, 0]))


# Flakes that drew a hard white bar for one to three frames, lay on a face or passed as a veil right before the lens (f2026, f2042, f2054, f2063, f2065, f2076, f2077, f2080, f2104, f2135, f2141, f2155, f2158, f2199; 00, 23 Dec 11:14). Number of the flake: its place in the mesh of the layer.
BARS = {
    "FX_snow_near": {8: (0.59651, 1.86877, 0.86345), 17: (0.08143, 1.76845, 1.50354), 22: (1.44320, 1.21527, 2.26196)},
    "FX_snow_mid": {37: (7.63671, 4.86490, 6.51225), 108: (2.74683, 2.27670, 7.14067), 332: (7.08011, 2.05139, 7.82171), 501: (5.09688, 5.23210, 2.69338),
                    608: (2.75849, 7.04938, 7.67506), 722: (0.68323, 6.20205, 8.02782), 775: (5.99297, 8.98453, 1.18305), 1035: (5.48380, 5.24629, 1.70098),
                    1039: (5.40415, 3.99221, 4.34069), 1099: (6.66908, 5.22526, 2.21920)}}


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


def no_dead_clouds():
    """01, 23 Dec: a moving cloud of points in which every grain has size zero (not born yet, or all gone, while the system is still switched on) spoils the card's search tree, and the whole picture
    takes 5 to 10 times as long (f2208: 531 s instead of 57 s). So no grain gets smaller than a thousandth of a millimetre. Nobody sees that. Last line of apply()."""
    k = 0
    for t in bpy.data.node_groups:
        for n in [n for n in t.nodes if n.bl_idname == "GeometryNodeMeshToPoints" and n.inputs["Radius"].links]:
            i = n.inputs["Radius"]
            m = t.nodes.new("ShaderNodeMath")
            m.operation, m.inputs[1].default_value = "MAXIMUM", 1e-6
            t.links.new(i.links[0].from_socket, m.inputs[0])
            t.links.new(m.outputs[0], i)
            k += 1
    print(f"[fx] smallest grain a thousandth of a millimetre in {k} clouds")


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    rig = objs.get("CHR_marmalade")
    r = np.random.default_rng(110)
    land = A(W.snowdrift())
    if rig is not None:
        fr = np.arange(shot.first, 2162)
        P = np.array([anim.root_matrix(rig, int(f)).translation for f in fr])
        V = np.gradient(P, axis=0) * 24
        n = 7000
        b = shot.first + (2161 - shot.first) * r.random(n)
        q = np.stack([np.interp(b, fr, P[:, i]) for i in range(3)], 1) + r.normal(0, 0.10, (n, 3)) + A((0, 0, 0.12))
        v = np.stack([np.interp(b, fr, V[:, i]) for i in range(3)], 1)
        moving = np.linalg.norm(v, axis=1) > 2.0
        fx.particles("slide_dust", q[moving], v[moving] * r.uniform(0.02, 0.30, (moving.sum(), 1)) + r.normal(0, 0.45, (moving.sum(), 3)) + A((0, 0, 0.5)), b[moving], r.uniform(14, 52, moving.sum()), 0.004 + 0.012 * r.random(moving.sum()) ** 3,
                     fx.dust("FX_dust_slide", strength=13), drag=2.0, accel=(0, 0, -0.9), turb=0.2, fade=(0.02, 0.35), min_px=0.42, twinkle=0.7)
        take = np.array(anim.root_matrix(rig, 2129).translation)
        fx.sparks("takeoff", 2129, take, n=200, power=4.0, life=34, size=0.007, spread=0.6, color=fx.dust("FX_dust_slide", strength=13))
        fx.cue(2017, "stardust_tail", tuple(P[0]), 0.6, until=2129)
    z = drift_top(land[0], land[1])                                                 # the snow flies from the top of the drift, not from the ground under it
    D.strike(scene, 2161)                                                          # 06: the lip breaks off under the burst, three small slides run down after it
    landing(fx, land, z)
    fx.snow_burst("crumbs", 2181, (land[0], land[1] - 0.15, z + 0.15), n=90, power=1.3, radius=0.16, cone=1.2, life=16, size=0.011, frames=3, puffs=False)
    if rig is not None:                                                            # 03: he comes up out of the drift with snow on hat, brows, cheeks, scarf and coat; eyes and mouth are free, a little falls off with the pop
        h, f, c = S.Skin(rig, 2184, parts=("hat",)), S.Skin(rig, 2184), S.Skin(rig, 2184, parts=("coat", "scarf"), bone="chest")
        fx.lies_on(rig, "hat", h, S.dusting(h, (-0.18, 0.18, -0.17, 0.18), 130, (0.006, 0.021), bare=0.24, low=1.08, seed=11), 2176, None, seed=11)
        fx.lies_on(rig, "hat_loose", h, S.dusting(h, (-0.18, 0.18, -0.17, 0.05), 50, (0.006, 0.016), bare=0.30, low=1.08, seed=12), 2176, 2185, seed=12)
        fx.lies_on(rig, "brows", f, S.crumbs(f, ((-0.115, 1.055, 0.035, 0.010, 16), (0.125, 1.060, 0.030, 0.010, 13), (0.02, 1.075, 0.030, 0.014, 9)), 13), 2176, None, seed=13)
        fx.lies_on(rig, "cheeks", f, S.crumbs(f, ((-0.175, 0.80, 0.030, 0.025, 12), (0.185, 0.81, 0.028, 0.025, 10), (0.0, 0.905, 0.018, 0.006, 5)), 14), 2176, None, seed=14)
        fx.lies_on(rig, "cheeks_loose", f, S.crumbs(f, ((-0.15, 0.78, 0.03, 0.02, 9), (0.15, 0.78, 0.03, 0.02, 9)), 15), 2176, 2186, seed=15)
        fx.lies_on(rig, "neck", c, S.dusting(c, (-0.18, 0.18, -0.19, 0.17), 110, (0.005, 0.017), bare=0.28, low=0.52, seed=16), 2176, None, "chest", seed=16)
    beside = lambda P: np.hypot(P[:, 0] - land[0], P[:, 1] - land[1]) > 3.4                        # not on the snowdrift he dives into
    air.litter(fx, n=20000, keep=beside)
    air.confetti(fx, amount={"near": 0.3, "mid": 0.8, "far": 1.0}, clear=0.16)
    air.stalls(fx)
    air.beat_poppers(fx, [W.beat(43, 1), W.beat(44, 1), W.beat(46, 2), W.beat(47, 1) - 8], n=330, clear=range(2020, 2209, 4))          # twice on the way down, twice when his ear and his thumb come out of the snow
    no_bars(fx.snow(clear=0.10, amount={"near": 0.6, "mid": 0.8, "far": 1, "deep": 1}, candy=0.6))
    fx.breaths({}, skip=range(2160, 2209))                                          # his own hung as pink mist before Pip on his head (f2201)
    fx.chimneys(most=16)
    fx.steps(skip=range(2160, 2209))                                                # the landing above is all there is; then friends flop down beside him: crumbs, no powder, it hung before his face (f2201)
    for c in [c for c in cues._list if c["name"] in ("body_flop", "snow_flop") and c["frame"] >= 2160]:
        fx.snow_burst(f"flop{int(c['frame'])}", c["frame"], (*c["pos"][:2], c["pos"][2] + 0.02), n=60, power=1.5, radius=0.22, cone=1.3, life=14, size=0.011, frames=2, puffs=False)
    fx.finish()
    no_dead_clouds()
    fx.cue(2161, "snow_burst", tuple(land), 1.0)
