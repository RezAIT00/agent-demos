"""Iceland wedge. python tools/ws.py cpu -- blender -b --python-exit-code 1 --python countries/is/build.py [-- fast]"""
import sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT_ = os.path.dirname(os.path.dirname(HERE))
sys.path[:0] = [HERE, os.path.join(ROOT_, "shared"), os.path.join(ROOT_, "lib")]
import numpy as np, bpy
import wscommon as ws, wedge
import a3lib as A
from a3geo import *
from wedge import _quads
import faces as FC, terrain as T, mats as MT, life as LF, water as WT, path as PT, a3path as P3, a3kit as K, fill as FL, a3finds as FD
FAST = "fast" in sys.argv
CC = "is"
t0 = time.time()
cols = ws.fresh(CC)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "is_wip.blend"))          # so library paths become relative
MAIN, NEAR, CUT = cols["MAIN"], cols["NEAR"], cols["CUT"]
FAR = bpy.data.collections.get("is_FAR") or bpy.data.collections.new("is_FAR")          # light twins of what stands in NEAR
if FAR.name not in bpy.data.collections["WEDGE_is"].children: bpy.data.collections["WEDGE_is"].children.link(FAR)
rng = np.random.default_rng(7)


def lap(s):
    print(f"[is] {time.time() - t0:6.1f}s {s}", flush=True)


def subcol(name, parent=None, hide=True):
    """source collection for instancing: lives in the file, never rendered itself"""
    c = bpy.data.collections.new(name)
    c.use_fake_user = True
    return c


# ---------------------------------------------------------------- faces
AL_IN, IN_IN = np.array([-math.sin(HALF), math.cos(HALF)]), np.array([math.cos(HALF), math.sin(HALF)])
AL_OUT, IN_OUT = np.array([math.sin(HALF), math.cos(HALF)]), np.array([-math.cos(HALF), math.sin(HALF)])


def face(r, z, d, side="in"):
    """point on a cut face: r along, z up, d metres into the wedge"""
    al, inn = (AL_IN, IN_IN) if side == "in" else (AL_OUT, IN_OUT)
    r, z, d = np.broadcast_arrays(np.asarray(r, float), np.asarray(z, float), np.asarray(d, float))
    return np.stack([al[0] * r + inn[0] * d, al[1] * r + inn[1] * d, z], -1)


CAVE = (703.0, -25.5, 39.0, 13.5)            # r, z, half width, half height
ICE = (604.0, -13.0, 34.0, 12.0)


def cave_f(r, z):
    q = ((r - CAVE[0]) / CAVE[2])**2 + ((z - CAVE[1]) / CAVE[3])**2
    return q + .34 * fbm(r / 11, z / 7, 4, 201) + .10 * fbm(r / 2.4, z / 2.0, 4, 202)


def ice_f(r, z):
    e = np.clip(1 - np.abs((r - ICE[0]) / (ICE[2] * 1.16))**2.2, 0, 1)                      # a dead piece of glacier: swells, pinches out in tongues, sags in the middle
    h_ = ICE[3] * (e**.62 * (.72 + .75 * fbm(r / 12, r * 0 + 3, 4, 203)) + .10 * fbm(r / 2.6, r * 0, 4, 204) * e); zc = ICE[1] + 2.6 * fbm(r / 21, r * 0 + 1, 4, 206) - 1.5 * e
    return (np.abs(z - zc) / np.maximum(h_, .15))**1.7 + .30 * fbm(r / 6, z / 3.4, 5, 207) + .10 * fbm(r / 1.3, z / 1.0, 4, 208) + np.where(e <= 0, 9, 0)


def dike_r(z):
    return 757 + (z + 20) * -.18 + 5.0 * fbm(z / 17, z * 0 + 2.2, 4, 205)


def face_material(side):
    """Tephra-striped soil, scoria, columnar basalt, palagonite, dark basement; the entry face carries the magma dike."""
    bands = [(1.1, (.085, .060, .040), "excavated_soil_wall" if os.path.exists(os.path.join(ROOT_, "shared/tex/excavated_soil_wall")) else "gravelly_sand", 3.0, 1.2),
             (2.2, (.035, .032, .030), "gravelly_sand", 2.0, .35), (5.5, (.088, .056, .042), "dark_rock_02", 5.0, 2.8), (31, (.070, .066, .064), "dark_rock", 6.0, 1.7),
             (44, (.150, .108, .066), "rock_face_03", 7.0, .62), (72, (.082, .076, .072), "dark_rock_02", 9.0, 1.9), (120, (.105, .072, .056), "dark_rock", 11, 2.4), (460, (.050, .046, .046), "dark_rock_02", 14, 1.2)]
    def extra(n, k):
        co, dp = k["co"], k["dp"]
        # white and black tephra lines in the soil, as in every Icelandic cutting
        w = n.m("ADD", dp, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .5, 4).outputs[0], .5), .5))
        for d, wd, c in ((.42, .035, (.15, .13, .105)), (.80, .03, (.012, .012, .013)), (1.55, .05, (.16, .125, .08)), (1.9, .03, (.012, .012, .012))):
            k["col"] = n.mix(n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", w, d)), wd, wd * .5), k["col"], c)
        MT.lava_pile(n, k, gain=1.0 if side == "in" else 1.75)
        uv = n("SeparateXYZ", Vector=n("UVMap").outputs[0])
        r, z = uv.outputs[0], uv.outputs[1]
        glow = n.rng(n.m("ADD", dp, n.m("MULTIPLY", n.rng(r, 60, 420, 1, 0), 330)), 300, 520)                      # mantle warmth near the core
        if side == "in":
            wob = n.noise(n("CombineXYZ", X=n.m("MULTIPLY", z, .06), Y=0, Z=3.3).outputs[0], 1.0, 4, .6)
            fine = n.noise(co, .45, 5, .65)
            rc = n.m("ADD", n.m("ADD", 757 - 3.6, n.m("MULTIPLY", z, -.18)), n.m("MULTIPLY", n.m("SUBTRACT", wob.outputs[0], .5), 26))
            wd = n.m("ADD", n.rng(z, -140, -10, 5.2, 1.0), n.m("MULTIPLY", n.m("SUBTRACT", fine.outputs[0], .5), 1.5))
            a = n.m("DIVIDE", n.m("ABSOLUTE", n.m("SUBTRACT", r, rc)), n.m("MAXIMUM", wd, .05))
            # sill feeding sideways under the cave
            sz = n.m("ADD", -47.0, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(n("CombineXYZ", X=n.m("MULTIPLY", r, .045), Y=0, Z=9.1).outputs[0], 1.0, 4, .6).outputs[0], .5), 17))
            sw = n.m("MULTIPLY", n.rng(r, 655, 762, .05, 1.5), n.rng(fine, .3, .7, .35, 1.5))
            b = n.m("DIVIDE", n.m("ABSOLUTE", n.m("SUBTRACT", z, sz)), n.m("MAXIMUM", sw, .04))
            b = n.mixf(n.m("GREATER_THAN", r, 760.0), b, 9.0); b = n.mixf(n.rng(r, 672, 640), b, 9.0)
            q = n.m("MINIMUM", a, b)
            q = n.mixf(n.rng(z, -7.5, -3.5), q, 9.0)
            crust = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.2, co, n.noise(co, .9, 3).outputs[1]), Scale=.85)
            cr = n.rng(crust.outputs[0], .015, .10)
            hot = n.rng(q, 1.0, .25, 0, 1, "SMOOTHSTEP")
            em = n.ramp(n.m("SUBTRACT", hot, n.m("MULTIPLY", cr, n.rng(q, .15, .8, .10, .60))), [(0, (0, 0, 0)), (.22, (.10, .004, .0)), (.45, (.55, .040, .001)), (.75, (1, .20, .010)), (1, (1, .46, .070))])
            halo = n.m("POWER", n.rng(q, 4.5, 1.0), 2.5)
            k["col"] = n.mix(n.rng(q, 1.8, 1.05), k["col"], (.012, .010, .010))
            k["emit"] = (n.mix(1.0, em, n.mix(1.0, (.030, .0028, .0004), n("CombineColor", Red=halo, Green=halo, Blue=halo).outputs[0], "MULTIPLY"), "ADD"), 3.4)
        else:
            if side == "out":          # heat of the core: red cracks that get denser towards it, no glowing wall
                cw = lambda k, f_: n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("VectorMath", {"operation": "SCALE"}, i0=n("VectorMath", {"operation": "SUBTRACT"}, i0=n.noise(co, f_, 6, .66).outputs[1], i1=(.5, .5, .5)).outputs[0], Scale=k).outputs[0]).outputs[0]; ck = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n("Mapping", Vector=cw(34.0, .035), Scale=(1, 1, .62)).outputs[0], Scale=.040).outputs[0]; c2 = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.25, co, n.noise(co, .5, 4).outputs[1]), Scale=.23).outputs[0]; pt = n.rng(n.noise(co, .022, 4, .6).outputs[0], .40, .60)
                gw = n.m("MULTIPLY", glow, n.m("ADD", n.m("ADD", n.m("MULTIPLY", n.rng(ck, n.mixf(n.noise(co, .05, 5, .7).outputs[0], .0, .055), .0), pt), n.m("MULTIPLY", n.m("MULTIPLY", n.rng(c2, .035, .0), pt), .45)), .018)); k["emit"] = (n.mix(1.0, (1, .13, .010), n("CombineColor", Red=gw, Green=gw, Blue=gw).outputs[0], "MULTIPLY"), 2.0)          # the rim has no hot core behind it
    # below 5 m the lava pile covers everything: the deeper bands would never be seen, and with them the material is too big for Cycles together with its texture cache (black faces, found by agent 6)
    return strata_material(f"is_face_{side}", bands[:3], "dark_rock", wob=1.3, cracks=.0, extra=extra)


# ---------------------------------------------------------------- slab
sm = smooth; FL.prep()
A.night_rig(CC, MAIN)
qx, qy = 268.0, 1022.0; cx_, cy_ = T.CHURCH                                              # lamps: quay, church, farms
QUAY = [(qx + d * math.cos(math.radians(82)), qy + d * math.sin(math.radians(82)), 1.35 + 5.0) for d in range(-32, 33, 9)]
LAMP = QUAY + [(cx_ - 11, cy_ - 7), (cx_ + 4, cy_ - 13), (cx_ + 12, cy_ + 8), (cx_ + 34, cy_ + 6), (cx_ + 44, cy_ + 4), (150, 738), (166, 746), (140, 756), (158, 760)]
lampf = A.lamp_field(LAMP + [q[:2] for q in FL.street_lamps()], 5.0, 1.0)
terr = MT.terrain()
r_ax = axis(60, 1200, 2.0, dense=None if FAST else [(640, 800, .95)])
u_ax = axis(-1, 1, 1 / 270, dense=None if FAST else [(-.97, -.25, 1 / 610)])


def cached(name, f):
    memo = {}
    def g(x, y, z):
        if "v" not in memo:
            memo["v"] = f(x, y, z)
        return memo["v"]
    return g


def a_sand(x, y, z):
    sd = T.shore(x, y)[0]
    n1 = fbm(x / 26, y / 26, 5, 91)
    b = sm(66, 34, sd + 26 * n1) * sm(600, 640, y + 30 * n1)
    b = np.maximum(b, (T._fj(x, y) < 9) * 1.0)
    b = np.maximum(b, sm(9, 4, T._lv(x, y)) * (T.cliff(x, y) < 0))
    return np.where(sd < 0, 1, b * sm(1.5, -1.5, T.cliff(x, y) + 6))


ROAD = T.L.line(T.ROADS[0]); _road = lambda x, y: T.L.road(x, y) + 3.6
lava = lambda x, y, z: T.lavamask(x, y)
attrs = dict(
    sand=a_sand,
    wet=lambda x, y, z: np.where(T.shore(x, y)[0] < 40, sm(25, 15, T.shore(x, y)[0] + 5 * fbm(x / 13, y / 13, 4, 92)), 0) + sm(7, 3, T._lv(x, y)) * (T.cliff(x, y) < 0),
    moss=lambda x, y, z: np.clip(sm(.15, .5, lava(x, y, z) + .5 * fbm(x / 20, y / 20, 5, 93)) + sm(24, 60, z) * (T._gl(x, y) < 210) * .8 + sm(-24, -8, T.cliff(x, y)) * (T.cliff(x, y) < 3), 0, 1),
    grass=lambda x, y, z: 0 * x + 1,
    lamp=lambda x, y, z: lampf(x, y),
    snow=lambda x, y, z: sm(96, 136, z + 16 * fbm(x / 30, y / 30, 4, 94)),
    gravel=lambda x, y, z: np.maximum.reduce([sm(2.8, .8, T.L.road(x, y)), sm(1.7, .4, FL.tracks(x, y) + .8 * fbm(x / 4, y / 4, 3, 99)), sm(7.5, 4.5, T._rv(x, y) + 1.5 * fbm(x / 5, y / 5, 3, 95)) * (T.cliff(x, y) > 0), sm(4.5, 1.0, T.L.river(x, y) + 1.5 * fbm(x / 5, y / 5, 3, 95))]) + 0 * x,
    bog=lambda x, y, z: np.clip(FL.wetness(x, y), 0, 1) * (T.shore(x, y)[0] > 20), scree=lambda x, y, z: FL.rockiness(x, y) * (T.shore(x, y)[0] > 12), stream=lambda x, y, z: np.clip(T.L.stream(x, y), 0, 1.5),
    ochre=lambda x, y, z: sm(17, 8, np.hypot(x - 112, y - 398) + 5 * fbm(x / 7, y / 7, 4, 97)), scoria=lambda x, y, z: sm(66, 40, np.hypot(x - T.CRATER[0], y - T.CRATER[1]) + 9 * fbm(x / 12, y / 12, 4, 98)), field=lambda x, y, z: FL.fields(x, y),
    fresh=lambda x, y, z: T.fresh(x, y), lime=lambda x, y, z: FL.lime(x, y), rhyo=lambda x, y, z: T.rhyo(x, y), purp=lambda x, y, z: FL.purple(x, y), hot=lambda x, y, z: T.fresh(x, y) * sm(62, 14, np.minimum.reduce([q(x, y) for q, w in T._chan])) * sm(120, 20, np.hypot(x - T.VENT[0], y - T.VENT[1])),
    sinter=lambda x, y, z: sm(15, 7, np.hypot(x - T.GEYSER[0], (y - T.GEYSER[1]) * 1.15) + 4 * fbm(x / 6, y / 6, 4, 96)))


def height(x, y):
    z = T.height(x, y)
    q = np.hypot(x - T.GEYSER[0], y - T.GEYSER[1])                                          # sinter mound with a pool in the middle
    z = z + 1.3 * sm(13, 2.4, q) - 1.6 * sm(2.2, 1.2, q)
    return z


def sm_blur(a, k):
    for _ in range(k):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


holes = lambda r, z: ((cave_f(r, z) < 1) & (z > -34.8)) | (ice_f(r, z) < 1)
parts = wedge.build_wedge(CC, height, r=r_ax, u=u_ax, coll=MAIN, attrs=attrs, mats=dict(terrain=terr, face_in=face_material("in"), face_out=face_material("out"), rim=face_material("rim")),
                          seed=30, hole_in=holes, face_rows=150, face_amp=1.1)
lap("slab")

# ---------------------------------------------------------------- basalt columns
rk = MT.rock("is_basalt", .45, wet=True)
rk_dry = MT.rock("is_basalt_face", -.4)


def column(name, seed, L=30.0, R0=.60, mat=None, sides=6):
    g = np.random.default_rng(seed)
    a = np.arange(sides) / sides * 2 * np.pi + g.normal(0, .13, sides)
    prof = np.stack([np.cos(a), np.sin(a)], 1) * R0 * g.normal(1, .07, (sides, 1))
    z, rings = 0.0, []
    off = np.zeros(2)
    while z > -L:
        h = g.uniform(.55, 1.7)
        off = off * .5 + g.normal(0, .025, 2)
        s = g.normal(1, .02)
        rings += [(z, prof * s * .90 + off), (z - .035, prof * s + off), (z - h + .035, prof * s * g.normal(1, .008) + off), (z - h, prof * s * .90 + off)]
        z -= h
    v = np.concatenate([np.c_[p, np.full(sides, zz)] for zz, p in rings])
    i = np.arange((len(rings) - 1) * sides).reshape(-1, sides); j = np.roll(i, -1, 1)
    q = np.stack([i, i + sides, j + sides, j], -1).reshape(-1, 4)
    acc = A.Acc(["wet", "nomoss"])
    acc.add(v, q, 0, smooth=False, nomoss=1.0)
    acc.add(np.r_[v[:sides], [[0, 0, .05]]], np.array([[k, (k + 1) % sides, sides] for k in range(sides)]), 0, smooth=False)
    return acc.build(name, [mat])


def bundles(s0, s1, seed):
    """positions along a wall, width and bundle number of columns that stand in bundles: thick ones, thin ones, 4 to 16 together"""
    g = np.random.default_rng(seed); s, S, W, G = s0, [], [], []; n = 0
    while s < s1:
        w = float(np.clip(math.exp(g.normal(0, .30)), .52, 1.75))
        for _ in range(int(g.integers(4, 17))): q = w * float(np.clip(g.normal(1, .13), .7, 1.4)); s += q * 1.02; S.append(s - q * .51); W.append(q); G.append(n)
        n += 1
    return np.array(S), np.array(W), np.array(G)


c_col, c_face = subcol("is_src_columns"), subcol("is_src_facecols")
for i in range(8):
    c_col.objects.link(column(f"is_col_{i}", 50 + i, mat=rk, sides=[6, 6, 5, 6, 7, 6, 5, 6][i]))
    c_face.objects.link(column(f"is_fcol_{i}", 70 + i, mat=rk_dry, sides=[6, 6, 5, 6, 7, 6, 5, 6][i]))

# escarpment: a rough wall mesh with columns standing in front of it
CL = T.CLIFF
seg = np.linalg.norm(np.diff(CL, axis=0), axis=1); arc = np.r_[0, np.cumsum(seg)]
st = .55 if not FAST else 1.0
S = np.arange(100, arc[-1] - 40, st)
fx, fy = np.interp(S, arc, CL[:, 0]), np.interp(S, arc, CL[:, 1])
tx, ty = np.gradient(sm_1d := np.convolve(np.pad(fx, 6, "edge"), np.ones(13) / 13, "valid"), st), np.gradient(np.convolve(np.pad(fy, 6, "edge"), np.ones(13) / 13, "valid"), st)
L_ = np.hypot(tx, ty); nx, ny = -ty / L_, tx / L_                                    # points to the lowland (-X side)
ztop = T.height(fx - nx * 7.0, fy - ny * 7.0)
zbase = T.height(fx + nx * 5.0, fy + ny * 5.0) - 2.5
near_fall = np.exp(-(np.hypot(fx - T.FALL[0], fy - T.FALL[1]) / 16)**2)
wetf = np.exp(-(np.hypot(fx - T.FALL[0], fy - T.FALL[1]) / 17)**4)
rows = 120 if not FAST else 60
tt = np.linspace(0, 1, rows)
SS, TT = np.meshgrid(S, tt, indexing="ij")
Z = zbase[:, None] + (ztop - zbase)[:, None] * TT
offs = 2.4 - 4.6 * TT                                                                 # + = out over the lowland
offs = offs + 3.4 * fbm(SS / 19, Z / 34, 5, 301) + 1.1 * fbm(SS / 4.5, Z / 8, 5, 302, ridged=True) + .35 * fbm(SS / 1.3, Z / 1.6, 4, 303)
offs = offs + 1.6 * sm(.80, .86, TT) * (.6 + fbm(SS / 7, Z / 5, 4, 304))              # entablature overhangs the columns a little
offs = offs - 4.6 * near_fall[:, None] * sm(.97, .72, TT) * sm(0, .25, TT)            # hollow behind the fall
O_ = np.arange(-9, 7.01, .25); H_ = np.maximum.accumulate(T.height(fx[:, None] + nx[:, None] * O_, fy[:, None] + ny[:, None] * O_)[:, ::-1], 1)[:, ::-1]          # the terrain slab has its own steep step here: how far out must the rock stand to stay in front of it?
need = np.minimum(np.stack([np.interp(-(np.minimum(Z[i], ztop[i] - .9) - .8), -H_[i], O_) for i in range(len(S))]), 2.4)
for ax_, w_ in ((0, 7), (1, 3)): need = np.apply_along_axis(lambda v: np.lib.stride_tricks.sliding_window_view(np.pad(v, w_ // 2, "edge"), w_).max(1), ax_, need)          # neighbours too, then smooth: a bulge, not a block
for ax_, w_ in ((0, 9), (1, 5)): need = np.apply_along_axis(lambda v: np.convolve(np.pad(v, w_ // 2, "edge"), np.ones(w_) / w_, "valid"), ax_, need)
need = need + .55 + .45 * np.abs(fbm(SS / 3.1, Z / 4.4, 5, 305)); offs = need + .5 * np.logaddexp(0, (offs - need) / .5)
hid = (T.height(fx[:, None] + nx[:, None] * offs, fy[:, None] + ny[:, None] * offs) > np.minimum(Z, ztop[:, None] - .9) - .1) & (Z > T.height(fx + nx * 3.0, fy + ny * 3.0)[:, None] + 1.0)
print("[is] cliff wall still behind the terrain at", int(hid.sum()), "of", hid.size, "points")
X = fx[:, None] + nx[:, None] * offs; Y = fy[:, None] + ny[:, None] * offs
cap = np.array([.03, .10, .24, .42, .62, .82, 1.0])[None]; oc = offs[:, -1:] + (np.minimum(-9.0, offs[:, -1:] - 3) - offs[:, -1:]) * cap                      # the rock shelf from the rim back to where the land has its full height
capx, capy = fx[:, None] + nx[:, None] * oc, fy[:, None] + ny[:, None] * oc; hl = T.height(capx, capy); capz = lerp(ztop[:, None], hl[:, -1:] - .7, cap) + .38 * fbm(SS[:, :1] / 3.3, oc / 2.2, 4, 306) * (1 - near_fall[:, None]) * np.sin(math.pi * np.minimum(cap * 1.25, 1)); capz = np.maximum(capz, hl - .30); capz[:, -1] = hl[:, -1] - .7
X, Y, Z = np.c_[X, capx], np.c_[Y, capy], np.c_[Z, capz]
wt = np.repeat(wetf[:, None], X.shape[1], 1)
wall = wedge._mesh("is_cliff", np.stack([X, Y, Z], -1).reshape(-1, 3), _quads(len(S), X.shape[1], False), MAIN, rk, attrs={"wet": wt})
pos, yaw, scl, idx, tilt = [], [], [], [], []
colm = fbm(S / 34, S * 0 + 1.7, 4, 310)
for row in range(4):
    s, wd, gi = bundles(102 + (row % 2) * .5, arc[-1] - 45, 40 + row); gz = np.random.default_rng(71 + row); st_g = np.abs(gz.normal(0, 1.6, gi.max() + 1)) + gz.uniform(3, 10, gi.max() + 1) * (gz.random(gi.max() + 1) < .16); ln_g = np.where(gz.random(gi.max() + 1) < .17, gz.uniform(.05, .13, gi.max() + 1), 0) * gz.choice([-1, 1], gi.max() + 1)
    k = np.interp(s, S, colm) + rng.normal(0, .04, len(s))
    keep = (k > -.42) | (np.interp(s, S, near_fall) > .10)
    s, wd, gi = s[keep], wd[keep], gi[keep]
    px, py, nxx, nyy = (np.interp(s, S, v) for v in (fx, fy, nx, ny))
    zt, zb = np.interp(s, S, ztop), np.interp(s, S, zbase)
    ent = 6.5 + 8 * np.clip(fbm(s / 23, s * 0 + 5, 4, 311) + .35, 0, 1)
    nf = np.interp(s, S, near_fall)
    ent = lerp(ent, 5.5, nf)
    o = 2.0 - row * .88 + 1.7 * fbm(s / 19, s * 0, 4, 301) - 4.2 * nf
    clump = fbm(s / 5.5, s * 0 + row * 3, 4, 312)
    drop = np.where(clump > .12 + .10 * row, rng.uniform(.10, .8, len(s))**1.3, 0) * np.where(row < 3, 1, .3)                         # broken pillars, like organ pipes
    ln = zt - ent - zb
    top = zt - ent - ln * drop * .75 - np.minimum(st_g[gi], ln * .4) * (1 - nf)
    m = (top - zb) > 3
    lean = .055 * fbm(s / 30, s * 0 + 8, 3, 313)
    pos.append(np.stack([px + nxx * o, py + nyy * o, top], 1)[m]); yw = rng.uniform(0, 6.28, len(s)); yaw.append(yw[m])
    scl.append(np.stack([wd[m]] * 2 + [np.clip((top - zb)[m] / 30, .1, 3)], 1)); idx.append(rng.integers(0, 8, m.sum()))
    ph = np.arctan2(nyy, nxx) - yw; Ln = (ln_g[gi] * (1 - nf) + lean); tilt.append(np.stack([Ln * np.cos(ph) + rng.normal(0, .008, len(s)), Ln * np.sin(ph) + rng.normal(0, .008, len(s))], 1)[m])
A.scatter("is_columns", MAIN, c_col, np.concatenate(pos), np.concatenate(yaw), np.concatenate(scl), np.concatenate(idx), np.concatenate(tilt))
g_ = np.random.default_rng(78); s = g_.uniform(104, arc[-1] - 48, 620); s = s[(fbm(s / 14, s * 0 + 3, 4, 314) > -.12) & (np.interp(s, S, near_fall) < .3)]; o_ = 3.2 + np.abs(g_.normal(0, 4.4, len(s))); q_ = [np.interp(s, S, v) for v in (fx, fy, nx, ny)]; x_, y_ = q_[0] + q_[2] * o_, q_[1] + q_[3] * o_; ok = T.shore(x_, y_)[0] > 1; x_, y_ = x_[ok], y_[ok]; w_ = g_.uniform(.7, 1.5, len(x_)); lie = np.where(g_.random(len(x_)) < .8, math.pi / 2 + g_.normal(0, .16, len(x_)), g_.normal(0, .5, len(x_)))
A.scatter("is_fallen_columns", MAIN, c_col, np.c_[x_, y_, T.height(x_, y_) + .45 * w_], g_.uniform(0, 6.28, len(x_)), np.stack([w_, w_, g_.uniform(.035, .16, len(x_))], 1), g_.integers(0, 8, len(x_)), np.stack([lie, 0 * lie], 1))          # pillars that fell, lying at the foot
lap(f"cliff {len(np.concatenate(pos))} columns, {len(x_)} fallen")

# columns, flush with the cut faces
fp, fyaw, fs, fi, ftl = [], [], [], [], []
for side, ang in (("in", math.atan2(AL_IN[1], AL_IN[0])), ("out", math.atan2(AL_OUT[1], AL_OUT[0]))):
    for row in range(2):
        r, wd, gi = bundles(250 + row * .5, 1120, 90 + row + (7 if side == "in" else 0)); gz = np.random.default_rng(61 + row); st_g = gz.normal(0, 1.7, gi.max() + 1) + 3.2 * (gz.random(gi.max() + 1) < .14); ln_g = gz.normal(0, .035, gi.max() + 1) + np.where(gz.random(gi.max() + 1) < .16, gz.choice([-1, 1], gi.max() + 1) * gz.uniform(.08, .17, gi.max() + 1), 0)
        srf = T.height(*face(r, 0, .5, side)[..., :2].T)
        srf = np.where(T.shore(*face(r, 0, .5, side)[..., :2].T)[0] < 0, srf, srf)
        z1 = srf - 5.6 - 3.0 * fbm(r / 24, r * 0, 4, 320) - np.abs(rng.normal(0, .75, len(r))) - np.abs(st_g[gi])
        z0 = z1 - 21 - 9 * fbm(r / 40, r * 0 + 4, 4, 321) + rng.normal(0, 1.2, len(r)); snap = (rng.random(len(r)) < .13)
        cuts = []; Hz = [(u_, float(T.height(*face(u_, 0, .5, side)[:2])) - dp_, hw_, hh_) for u_, dp_, hw_, hh_ in FC.HOLES[side]]
        for k in range(len(r)):
            a_, b_ = z1[k], z0[k]; near_ = [q for q in Hz if abs(r[k] - q[0]) < q[2] * 1.06]
            if side == "in" or near_:                                                       # split around the cave, the ice and the finds
                zz = np.linspace(a_, b_, 60)
                f = np.ones(60, bool) if side != "in" else (cave_f(np.full(60, r[k]), zz) > 1.02) & (ice_f(np.full(60, r[k]), zz) > 1.0)
                if side == "in": f &= np.abs(r[k] - dike_r(zz)) > 3.4
                for q in near_: f &= ((r[k] - q[0]) / (q[2] * 1.06))**2 + ((zz - q[1] - q[3] * .5) / (q[3] * .68))**2 > 1
                e = np.flatnonzero(np.diff(np.r_[False, f, False].astype(int)))
                cuts += [(k, zz[i], zz[min(j, 59)]) for i, j in zip(e[::2], e[1::2]) if zz[i] - zz[min(j, 59)] > 1.2]
            elif snap[k]: q = a_ - (a_ - b_) * rng.uniform(.15, .6); w_ = rng.uniform(1.0, 4.5); cuts += [(k, a_, q), (k, q - w_, b_)] if row == 0 else [(k, a_, b_)]          # a piece has dropped out
            else:
                cuts.append((k, a_, b_))
        for k, a_, b_ in cuts:
            fp.append(face(r[k], a_, .55 * wd[k] + .06 + row * .95 + rng.uniform(0, .22), side)); yw = ang + (k % 6) * math.pi / 3 + rng.normal(0, .12); fyaw.append(yw)
            fs.append((wd[k], wd[k], (a_ - b_) / 30)); fi.append(rng.integers(8)); L_n = ln_g[gi[k]] + rng.normal(0, .006); ph = ang + math.pi / 2 - yw; ftl.append((L_n * math.cos(ph) + rng.normal(0, .003), L_n * math.sin(ph)))
A.scatter("is_face_columns", CUT, c_face, np.array(fp), fyaw, np.array(fs), fi, np.array(ftl))
lap(f"face columns {len(fp)}")


# ---------------------------------------------------------------- lava cave with the ship, old ice
def pocket(name, f, box, D, mat, step=.5, floor=None, amp=1.0, seed=0, attrs=None, coll=CUT):
    r = np.arange(box[0], box[1], step); z = np.arange(box[2], box[3], step)
    rr, zz = np.meshgrid(r, z, indexing="ij")
    q = f(rr, zz)
    d = D * np.sqrt(np.clip(1.0 - q, 0, 1)) + amp * (1.6 * fbm(rr / 5, zz / 4, 5, seed + 1) + .5 * fbm(rr / 1.4, zz / 1.2, 4, seed + 2)) * np.clip((1.0 - q) * 4, 0, 1)
    lip = .05 + .35 * np.clip(.5 + fbm(rr / 2.2, zz / 2.2, 4, seed + 6), 0, 1)                    # rock lip that laps over the sawn edge of the face
    fi, fj = np.gradient(q, step); g2 = np.maximum(fi**2 + fj**2, .004); mv = (1.0 - q) / g2; sx, sz = mv * fi, mv * fj; ok = np.hypot(sx, sz) < step * .62; ok[[0, -1]] = False; ok[:, [0, -1]] = False; rr, zz = rr + np.where(ok, sx, 0), zz + np.where(ok, sz, 0); q = np.where(ok, 1.0, q)          # the outline is a clean curve, no staircase
    d = np.where(q > 1.0, lip + np.clip(q - 1.05, 0, .8) * 7.0, np.maximum(d, lip))
    zz2 = zz.copy()
    if floor is not None:                                                                   # sediment floor: a sloping bed inside the pocket
        zz2 = np.where(zz < floor, floor + (zz - floor) * .12 + .25 * fbm(rr / 3, d / 3, 4, seed + 3), zz)
    if step < 1: pocket(name + "_far", f, box, D, mat, 2.4, floor, amp, seed, attrs, MAIN)          # a coarse copy half a metre deeper, always there, so the opening is never a black hole
    P = face(rr, zz2, d + (.55 if step > 1 else 0))
    qd = _quads(len(r), len(z), False)
    qd = qd[(q.ravel()[qd] < 1.7).any(1)]
    return wedge._mesh(name, P.reshape(-1, 3), qd, coll, mat, uv=np.stack([rr, zz], -1).reshape(-1, 2), attrs=attrs(rr, zz, d) if attrs else None)


cv, n = A.material("is_cave")
co = n("TexCoord").outputs["Object"]
c, h, ro, _ = MT.rock_layers(n, co, -.6, None, .8, 1.5)
dr = n.noise(n("Mapping", Vector=co, Scale=(1.2, 1.2, .16)).outputs[0], 1.0, 5, .6)                       # lava drips
c = n.mix(n.rng(dr, .5, .7, 0, .7), c, (.16, .075, .045))
fl = n.rng(n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2], .55, .8)
c = n.mix(fl, c, n.mix(1.0, tex2(n, "gravelly_sand", co, 2.0), (.42, .38, .34), "MULTIPLY"))
A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(n.rng(dr, .5, .7), .8, .35), Normal=n("Bump", Strength=1.0, Distance=.5, Height=n.m("ADD", h, n.m("MULTIPLY", dr, .7))).outputs[0]))
pocket("is_cave", cave_f, (655, 752, -43, -8), 17, cv, .45, floor=-34.5, seed=210)

im, n = A.material("is_oldice")
co = n("TexCoord").outputs["Object"]
lay = n.noise(n("Mapping", Vector=n.mix(.10, co, n.noise(co, .12, 4).outputs[1]), Scale=(.03, .03, .75)).outputs[0], 1.0, 7, .62)
c = n.ramp(n.noise(co, .16, 6, .6), [(.3, (.030, .19, .36)), (.5, (.07, .36, .55)), (.68, (.34, .62, .74)), (.8, (.72, .84, .88))])
c = n.mix(n.rng(lay, .56, .60), c, (.030, .034, .040))
fr_ = n.noise(n("Mapping", Vector=co, Rotation=(.5, .3, .2), Scale=(.10, .10, .34)).outputs[0], 1.0, 6, .60)                    # healed fractures: long thin white seams
c = n.mix(n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", fr_.outputs[0], .5)), .006, .0, 0, .65), c, (.74, .86, .90))
bb_ = n.m("MULTIPLY", n.rng(n("TexVoronoi", Vector=co, Scale=7.0).outputs[0], .20, .08), n.rng(n.noise(co, .30, 5, .7), .50, .66))
c = n.mix(n.m("MULTIPLY", bb_, .7), c, (.82, .90, .93))                              # bubble clouds
hh = n.m("ADD", n.m("MULTIPLY", n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=co, Scale=1.1, Smoothness=.5).outputs[0], .7), n.m("MULTIPLY", lay, .4))
bp = n("Bump", Strength=.8, Distance=.35, Height=hh)
p = n("BsdfPrincipled", Base_Color=c, Roughness=.16, Normal=bp.outputs[0]); p.inputs["Coat Weight"].default_value = .4
tr = n("BsdfTranslucent", Color=n.mix(.5, c, (.05, .42, .66)), Normal=bp.outputs[0])
n.put(p, "Emission Color", c); n.put(p, "Emission Strength", n.m("MULTIPLY", A.day_value(n, CC, .25), .10))                       # light carried through the ice
A.out(n, n("MixShader", i0=.35, i1=p, i2=tr))
pocket("is_buried_ice", ice_f, (560, 650, -34, 6), 5.2, im, .32, amp=1.15, seed=220)
# a slow lava stream along the back of the cave: it lights the ship from behind
r_ = np.linspace(668, 745, 160); w_ = np.linspace(-1, 1, 15); rr_, ww_ = np.meshgrid(r_, w_, indexing="ij")
dm = 12.6 + 1.6 * np.sin(rr_ / 9) + 1.0 * fbm(rr_ / 6, rr_ * 0, 4, 231); wd_ = np.interp(rr_, [668, 680, 715, 745], [.9, 1.7, 1.2, 2.0]) * (1 + .35 * fbm(rr_ / 3, ww_ * .6, 4, 232))
lm, n = A.material("is_lava"); co = n("TexCoord").outputs["Object"]
cs_ = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.3, co, n.noise(co, 1.1, 4).outputs[1]), Scale=1.3); ck = n.rng(cs_.outputs[0], .30, .02)
ht = n.m("ADD", n.m("MULTIPLY", ck, .75), n.m("MULTIPLY", n.rng(n.noise(co, .7, 5, .65), .42, .62), .55), clamp=True)
A.out(n, n("BsdfPrincipled", Base_Color=(.012, .010, .010, 1), Roughness=.7, Emission_Color=n.ramp(ht, [(.05, (.02, .0006, 0)), (.4, (.55, .028, .001)), (.75, (1, .20, .010)), (1, (1, .46, .070))]), Emission_Strength=20.0))
wedge._mesh("is_lava_stream", face(rr_, -34.15 + .25 * (1 - ww_**2), dm + ww_ * wd_).reshape(-1, 3), _quads(160, 15), CUT, lm)
lap("cave, ice")


# ---------------------------------------------------------------- glacier
gst = .75 if not FAST else 1.5
gx, gy = np.meshgrid(np.arange(-215, 260, gst), np.arange(890, 1206, gst), indexing="ij")
z, m, g, ga = T.glacier_top(gx, gy)
wx = gx + 7 * fbm(gx / 24, gy / 24, 4, 401); wy = gy + 7 * fbm(gx / 24, gy / 24, 4, 402)
fd = np.array([.66, .75])                                                             # mean flow axis, up-glacier
al_, ac_ = wx * fd[0] + wy * fd[1], -wx * fd[1] + wy * fd[0]
bow = ac_ - 640
c1 = 1 - np.abs(noise((al_ + .0045 * (g**2)) / 9.5, ac_ / 42, 411)) * 3.1                # transverse, bowed downstream
c2 = 1 - np.abs(noise(ac_ / 8.0, al_ / 60, 412)) * 3.3                                     # splaying at the snout
sn = sm(95, 15, ga)
cre = np.clip(np.maximum(c1 * (.55 + .45 * sm(-.2, .3, fbm(gx / 55, gy / 55, 3, 413))), c2 * (sn * 1.0 + .25)), 0, 1)
cre = sm(.35, .95, cre)
dem = T._dem(gx, gy); demd = dem - sm_blur(dem.copy(), 24)                              # real surface relief of Svinafellsjokull
zi = z + np.clip(demd, -14, 14) * .42 + 2.2 * fbm(gx / 13, gy / 13, 5, 414) + .8 * fbm(gx / 3.2, gy / 3.2, 4, 415, ridged=True) - cre * (3.2 + 6.5 * sn + 2.5 * sm(60, 0, m))
zi = np.where(m < 7, zi - (7 - m) * .9, zi)
ter_ = T.height(gx, gy); wm_ = lerp(4.5, 17.0, sm(20, 70, ga)); zi = np.where(zi > ter_, ter_ - 1.2 + (zi - ter_ + 1.2) * np.sqrt(np.clip((m + 2.4) / wm_, 0, 1)), zi)          # the flanks bulge down to the ground, nothing hangs in the air
qd = _quads(gx.shape[0], gx.shape[1], True)
keep = (m.ravel()[qd] > -2.5).all(1) & ((gx**2 + gy**2).ravel()[qd] < 1199.5**2).all(1)
uq, iv = np.unique(qd[keep].ravel(), return_inverse=True); gl = wedge._mesh("is_glacier", np.stack([gx, gy, zi], -1).reshape(-1, 3)[uq], iv.reshape(-1, 4), MAIN, MT.glacier(), attrs=dict(crev=cre.ravel()[uq], along=ga.ravel()[uq], margin=m.ravel()[uq]))
# at the rim the glacier is cut like everything else: a wall of layered blue ice down to its bed
def _bil(xa, ya, q, x, y):
    i = np.clip((x - xa[0]) / (xa[1] - xa[0]), 0, len(xa) - 1.001); j = np.clip((y - ya[0]) / (ya[1] - ya[0]), 0, len(ya) - 1.001); a, b = i.astype(int), j.astype(int); u, v = i - a, j - b
    return q[a, b] * (1 - u) * (1 - v) + q[a + 1, b] * u * (1 - v) + q[a, b + 1] * (1 - u) * v + q[a + 1, b + 1] * u * v
aa = np.arange(-120 / 1200, 262 / 1200, .5 / 1200); rx, ry = np.sin(aa) * 1199.45, np.cos(aa) * 1199.45; top_ = _bil(gx[:, 0], gy[0], zi, rx * .9994, ry * .9994); mm_ = _bil(gx[:, 0], gy[0], m, rx * .9994, ry * .9994); bed_ = T.height(rx * .9995, ry * .9995); on = (mm_ > -2.5) & (top_ > bed_ + .1); tv = np.linspace(0, 1, 70); AA, TV = np.meshgrid(aa, tv, indexing="ij"); ZZ = top_[:, None] + (bed_ - 2.0 - top_)[:, None] * TV; sd_ = AA * 1200; ins = .10 + .9 * np.clip(.5 + fbm(sd_ / 7, ZZ / 5, 5, 421), 0, 1) + .45 * np.clip(.4 + fbm(sd_ / 1.6, ZZ / 1.1, 4, 422), 0, 1) + 1.4 * sm(.62, .9, 1 - np.abs(noise(sd_ / 8.5, ZZ / 60, 423)) * 2.0) * (1 - TV); ins[:, 0] = np.minimum(ins[:, 0], .3); RR = 1199.5 - ins
qw = _quads(len(aa), 70, True); qw = qw[np.repeat(on[:, None], 70, 1).ravel()[qw].all(1)]; GLRIM = (np.stack([np.sin(AA) * RR, np.cos(AA) * RR, ZZ], -1).reshape(-1, 3), qw)
ov = np.stack([np.stack([np.sin(aa) * q, np.cos(aa) * q, (_bil(gx[:, 0], gy[0], zi, np.sin(aa) * q, np.cos(aa) * q) if i else top_) + .02], -1) for i, q in enumerate((1199.2, 1198.4, 1197.4))], 1); qo = _quads(len(aa), 3, True); qo = qo[np.repeat(on[:, None], 3, 1).ravel()[qo].all(1)]; wedge._mesh("is_glacier_lip", ov.reshape(-1, 3), qo[:, ::-1], MAIN, MT.glacier(), attrs=dict(crev=np.zeros(ov.shape[:2]), along=np.full(ov.shape[:2], 330.0), margin=np.full(ov.shape[:2], 40.0)))
H_t = np.maximum(top_ - bed_, .5)[:, None]; wedge._mesh("is_glacier_rim", GLRIM[0], qw, MAIN, MT.ice_wall(), attrs=dict(under=(H_t * TV).astype(np.float32), over=(H_t * (1 - TV)).astype(np.float32)))
# snout cliff: a skirt of broken ice down to the lagoon
u = np.linspace(0, 1, 420); 
lap("glacier")


# ---------------------------------------------------------------- ice blocks
def iceblock(name, seed, sub=4, mat=None, squash=(1, 1, .8)):
    g = np.random.default_rng(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    ob = bpy.context.active_object; me = ob.data
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); v = A.nrm(v)
    pl = A.nrm(g.normal(0, 1, (13, 3))); d = g.uniform(.52, 1.0, 13)
    q = np.clip(v @ pl.T, 1e-3, None)
    r = -np.log(np.exp(-9 * np.minimum(d[None] / q, 3)).sum(1)) / 9
    r = r * (1 + .10 * fbm(v[:, 0] * 2.5 + seed, v[:, 1] * 2.5 + v[:, 2] * 2.1, 4, seed)) + .035 * fbm(v[:, 0] * 8 + seed, v[:, 1] * 8 + v[:, 2] * 7, 3, seed)
    v = v * r[:, None] * squash
    me.vertices.foreach_set("co", v.astype(np.float32).ravel()); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); me.update()
    ob.name = me.name = name
    me.materials.clear(); me.materials.append(mat)
    for c in list(ob.users_collection): c.objects.unlink(ob)
    return ob


ice = MT.clear_ice()
c_ice = subcol("is_src_ice")
for i in range(7):
    c_ice.objects.link(iceblock(f"is_iceb_{i}", 500 + i, 4, ice, (1, rng.uniform(.6, 1), rng.uniform(.5, .9))))
k = 520
x, y = rng.uniform(-262, -150, k), rng.uniform(676, 760, k)
sd = T.shore(x, y)[0]
w = np.exp(-((sd - 9) / 9)**2)
keep = (rng.random(k) < w) & (T._lv(x, y) > 5) & (sd > 1)
path_d = np.hypot(x + 205, (y - 684) * 1.0)
x, y, sd = x[keep], y[keep], sd[keep]
s = np.clip(rng.lognormal(-1.05, .75, len(x)), .10, 2.0)
s = np.where(poly_dist(x, y, [(-250, 657), (-228, 669), (-206, 684), (-179, 696), (-150, 706)])[0] < 4.5, np.minimum(s, .5), s)
A.scatter("is_beach_ice", MAIN, c_ice, np.stack([x, y, T.height(x, y) + s * .28], 1), rng.uniform(0, 6.28, len(x)), s, rng.integers(0, 7, len(x)), rng.normal(0, .25, (len(x), 2)))
k = 90                                                                                    # bergs off the snout
x, y = rng.uniform(-215, -118, k), rng.uniform(880, 985, k)
sd = T.shore(x, y)[0]; kp = (sd < -4) & (sd > -50)
x, y = x[kp], y[kp]; s = np.clip(rng.lognormal(.6, .6, len(x)), .5, 5)
A.scatter("is_bergs", MAIN, c_ice, np.stack([x, y, s * .10], 1), rng.uniform(0, 6.28, len(x)), s, rng.integers(0, 7, len(x)), rng.normal(0, .2, (len(x), 2)))
lap("ice blocks")


# ---------------------------------------------------------------- sea stacks
def stack(name, cx, cy, H, R0, seed, lean=(0, 0), waist=.0, coll=MAIN):
    nz, na = int(H / .38) + 8, 220
    zz = np.linspace(-9, H, nz); a = np.linspace(0, 2 * np.pi, na, endpoint=False)
    zg, ag = np.meshgrid(zz, a, indexing="ij")
    t = np.clip(zg / H, 0, 1)
    ca, sa = np.cos(ag), np.sin(ag)
    crest = np.clip(.80 + .55 * fbm(ca * 1.1 + seed, sa * 1.1 + 3, 4, seed + 9), .45, 1.0)                    # every side ends at its own height: spires and shoulders
    tt = np.clip(zg / (H * crest), 0, 1)
    prof = np.interp(tt, [0, .05, .25, .55, .80, .93, 1], [1.32, 1.06, .90, .74, .58, .36, .0])
    joint = np.abs(((ag * R0 / 2.1 + .8 * fbm(zg / 11, ca * 2 + seed, 3, seed + 4)) % 1) - .5) * 2             # vertical columns, 2 m apart
    led = ((zg / 5.2 + 1.2 * fbm(ca * 1.6 + seed, sa * 1.6, 3, seed + 5)) % 1)                                 # ledges
    R_ = R0 * prof * (1 + .42 * fbm(ca * 1.2 + seed, sa * 1.2 + zg / 30, 4, seed)) + prof**.5 * (1.7 * fbm(ca * 3.4 + seed, sa * 3.4 + zg / 34, 4, seed + 1, ridged=True) + .55 * joint - .75 * led**3
         + .9 * fbm(ca * R0 * .5, sa * R0 * .5 + zg / 3.5, 6, seed + 2, ridged=True) + .3 * fbm(ca * R0 * 1.6, sa * R0 * 1.6 + zg / 1.1, 4, seed + 3))
    R_ = np.maximum(R_, 0.02); zg = np.minimum(zg, H * crest)
    P = np.stack([cx + R_ * ca + lean[0] * t**1.5 * H, cy + R_ * sa * .72 + lean[1] * t**1.5 * H, zg + 1.6 * fbm(ca * 3, sa * 3 + zg / 9, 3, seed + 3) * (t > .5)], -1)
    i = np.arange((nz - 1) * na).reshape(-1, na); j = np.roll(i, -1, 1)
    return wedge._mesh(name, P.reshape(-1, 3), np.stack([i, j, j + na, i + na], -1).reshape(-1, 4), coll, rk, attrs={"wet": np.clip(1.1 - np.maximum(zg, 0) / 5, 0, 1)})


STACKS = [(-238, 846, 46, 11.5, 1, (.05, .02)), (-216, 862, 33, 8.0, 2, (-.06, .03)), (-262, 884, 22, 8.5, 3, (.10, 0)), (-205, 812, 12, 5.0, 4, (.12, .05)), (-300, 905, 9, 9.0, 5, (0, 0)), (-190, 838, 5, 4.0, 6, (0, 0))]
for i, (x, y, H_, R_, sd_, ln_) in enumerate(STACKS):
    stack(f"is_stack_{i}", x, y, H_, R_, 600 + sd_ * 7, ln_)
lap("stacks")


# ---------------------------------------------------------------- waterfall
nf = np.array([np.interp(T.FALL[1], fy[np.argsort(fy)], nx[np.argsort(fy)]), 0]); 
i0 = int(np.argmin(np.hypot(fx - T.FALL[0], fy - T.FALL[1])))
N0 = np.array([nx[i0 - 8:i0 + 9].mean(), ny[i0 - 8:i0 + 9].mean()]); N0 /= np.linalg.norm(N0); T0 = np.array([-N0[1], N0[0]])
lipz = float(T.height(np.array([T.FALL[0] - N0[0] * 9]), np.array([T.FALL[1] - N0[1] * 9]))[0]) + .75
acc = A.Acc(["across", "tau", "layer", "edge"])
W = 6.2
tm = math.sqrt(2 * (lipz + .2) / 9.81)
for ly in range(7):
    nu, nt = 60, 110
    a = np.linspace(-1, 1, nu); tau = np.linspace(-.42, tm, nt)
    aa, ta = np.meshgrid(a, tau, indexing="ij")
    tp = np.maximum(ta, 0)
    v0 = 2.1 + .36 * ly
    out_ = 2.2 * ta * (ta < 0) * 3.4 + v0 * tp + .35 * fbm(aa * 3 + ly * 5, ta * 1.4, 4, 700 + ly) * (1 + tp)
    zz = lipz + .14 * ly - .5 * 9.81 * tp**2 + np.where(ta < 0, -ta * .25, 0)
    wdt = W * (1 + .05 * tp**1.5 + .04 * ly)
    x = T.FALL[0] + N0[0] * (out_ - .5) + T0[0] * aa * wdt; y = T.FALL[1] + N0[1] * (out_ - .5) + T0[1] * aa * wdt
    acc.add(np.stack([x, y, zz], -1).reshape(-1, 3), _quads(nu, nt), 0, across=(aa * wdt).ravel(), tau=ta.ravel() + 5, layer=ly * 1.37 + 1, edge=aa.ravel())
acc.a["tau"] = [t - 5 for t in acc.a["tau"]]
acc.build("is_fall", [MT.falling_water()], MAIN)
B0 = np.array([T.FALL[0] + N0[0] * (2.6 * tm - .5), T.FALL[1] + N0[1] * (2.6 * tm - .5)])           # where the water lands
print("[is] fall lip", lipz, "lands", B0, "normal", N0)

# spray: one small volume with the rainbow in it (colour depends on the angle to the anti-solar point)
def spray_volume(name, c, r, dens, bow, seed=0, rise=1.6):
    v, f = A.sphere(20, 12)
    acc = A.Acc()
    acc.add(v * np.array(r) + np.array(c), f)
    m, n = A.material(name)
    co = n("TexCoord").outputs["Object"]
    d = n("VectorMath", {"operation": "SUBTRACT"}, i0=co, i1=tuple(c)).outputs[0]
    d = n("VectorMath", {"operation": "DIVIDE"}, i0=d, i1=tuple(r)).outputs[0]
    rad = n("VectorMath", {"operation": "LENGTH"}, i0=d).outputs[1]
    t = n.m("DIVIDE", frame_value(n), 30.0)
    p = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", t, 1.3), Y=0.0, Z=n.m("MULTIPLY", t, -rise)).outputs[0]).outputs[0]
    ns = n.noise(p, .11, 4, .62, .4)
    z = n("SeparateXYZ", Vector=co).outputs[2]
    fall = n.rng(rad, 1.0, .15, 0, 1, "SMOOTHSTEP")
    dn = n.m("MULTIPLY", n.m("MULTIPLY", n.rng(ns, .36, .70), fall), n.m("ADD", .22, n.m("MULTIPLY", n.rng(z, 26, 0), 1.0)))
    dn = n.m("MULTIPLY", dn, dens)
    sc = n("VolumeScatter", Color=(.96, .98, 1, 1), Density=dn, Anisotropy=.35)
    o = n("OutputMaterial")
    if bow:
        e = n("Emission", Color=MT.rainbow_colour(n), Strength=n.m("MULTIPLY", A.day_value(n, CC, 0.0), n.m("MULTIPLY", n.m("ADD", n.m("MULTIPLY", dn, .55), n.m("MULTIPLY", fall, .0035)), bow)))                 # no sun, no rainbow
        n.put(o, "Volume", n("AddShader", i0=sc, i1=e))
    else:
        n.put(o, "Volume", sc)
    ob = acc.build(name, [m], MAIN)
    ob.visible_shadow = False
    return ob


spray_volume("is_spray", (B0[0] - 9, B0[1] + 2, 9), (36, 52, 31), .048, 2.1)
lap("fall")


# ---------------------------------------------------------------- boulders from scans, basalt shaded
c_rock = subcol("is_src_rocks")
rk_i = MT.rock("is_basalt_loose", .10, scale=.35)
NR = A.scan_rocks(["rock_moss_set_01", "rock_moss_set_02", "boulder_01"], c_rock, rk_i, 5000, "is_rock")
P, Sz = [], []
k = 5200                                                                                  # talus under the escarpment
s = rng.uniform(100, arc[-1] - 42, k); o = np.abs(rng.normal(3, 6, k)) + 1.0
x, y = np.interp(s, S, fx) + np.interp(s, S, nx) * o, np.interp(s, S, fy) + np.interp(s, S, ny) * o
z = np.clip(rng.lognormal(-.1, .7, k), .25, 4.2) * np.interp(o, [0, 6, 20], [1.1, .8, .45])
kp = np.hypot(x - B0[0], y - B0[1]) > 5
P.append(np.stack([x, y], 1)[kp]); Sz.append(z[kp])
k = 900                                                                                   # round the pool and along the river
a = rng.uniform(0, 6.28, k); q = rng.uniform(11, 24, k)
x, y = -110 + np.cos(a) * q * 1.15, 714 + np.sin(a) * q
kp = T.cliff(x, y) < -1
P.append(np.stack([x, y], 1)[kp]); Sz.append(np.clip(rng.lognormal(-.45, .7, k), .2, 2.6)[kp])
x, y = rng.uniform(-300, -140, 700), rng.uniform(560, 760, 700); sd = T.shore(x, y)[0]
kp = (sd > 14) & (rng.random(700) < .25)
P.append(np.stack([x, y], 1)[kp]); Sz.append(np.clip(rng.lognormal(-1.6, .5, 700), .08, .6)[kp])
P, Sz = np.concatenate(P), np.concatenate(Sz)
kp = np.minimum(T.edge_in(P[:, 0], P[:, 1]), T.edge_out(P[:, 0], P[:, 1])) > .8 + Sz * .8; P, Sz = P[kp], Sz[kp]          # nothing may hang out of the cut faces
A.scatter("is_boulders", MAIN, c_rock, np.c_[P, T.height(P[:, 0], P[:, 1]) - Sz * .12], rng.uniform(0, 6.28, len(P)), Sz, rng.integers(0, NR, len(P)), rng.normal(0, .35, (len(P), 2)))
lap(f"boulders {len(P)}")


# ---------------------------------------------------------------- sea
tab = float_image("is_surf_table", surf_table(Hb=3.0, throw=2.2))
wm = water_material("is_sea", absorb=(.34, .115, .085), glow=(.022, .105, .118), bump=.09, foamcol=(.82, .85, .86), foam_glow=.45)
ra = axis(700, 1200, 2.2, dense=None if FAST else [(700, 880, .62)])
ua = axis(-1, .1, 1 / 260, dense=None if FAST else [(-1, -.42, 1 / 780)])
env = lambda al: .72 + .28 * np.sin(al / 23 + 1.0)
brk = lambda al: -31 + 8 * np.sin(al / 37) + 4 * np.sin(al / 13 + 2)
sea_ob = sea(CC, MAIN, wm, ra, ua, T.shore, T.height,
             calm_fn=lambda x, y, sd: sm(-3, -45, sd) * sm(890, 850, y) * .9 + .12 * sm(-2, -10, sd),
             amp_fn=lambda x, y, sd, al: env(al) * sm(-140, -70, sd) * sm(862, 818, y) * sm(1200, 1120, np.hypot(x, y)),
             stage_fn=lambda x, y, sd, al: sd - brk(al), ofs_fn=lambda al: .13 * np.sin(al / 52 + .6) + .05 * np.sin(al / 19),
             T=10.0, t0=10.6, table=tab, runup=(4.0, 15.0), chop=.8, margin=24, zmax=2.4, lump=.6, spray=(200000, (-330, -60), (690, 850), NEAR), coarse=6, lip=.7)
fjm = WT.sea("is_fjord", chop=.5, foam=.4)
r_, u_ = axis(940, 1200, 3), axis(.45, 1, 1 / 120)
rr, uu = np.meshgrid(r_, u_, indexing="ij"); x, y = rr * np.sin(uu * HALF), rr * np.cos(uu * HALF)
f = T._fj(x, y); q = _quads(len(r_), len(u_), False); q = q[(f.ravel()[q] < 6).any(1)]
wedge._mesh("is_fjord", np.stack([x, y, 0 * x + .02], -1).reshape(-1, 3), q, MAIN, fjm, attrs={"depth": np.clip(-f, .05, 30)})
# the harbour cut through at the rim: the face of the water, and what lives behind it
a_ = np.linspace(.60, .88, 420) * HALF; zb_ = T.height(1199.4 * np.sin(a_), 1199.4 * np.cos(a_)); zt_ = np.linspace(0, 1, 16)[None] * (.02 - np.minimum(zb_, .02))[:, None] + np.minimum(zb_, .02)[:, None]; q = _quads(420, 16, False); q = q[(zb_[q // 16] < 0).any(1)]
wedge._mesh("is_fjord_cut", np.stack([1199.4 * np.sin(a_)[:, None] + 0 * zt_, 1199.4 * np.cos(a_)[:, None] + 0 * zt_, zt_], -1).reshape(-1, 3), q, MAIN, MT.fjord_cut(), attrs={"depth": -zt_})
g_ = np.random.default_rng(551); fk_ = K.Kit(); xs_ = np.arange(len(a_))[zb_ < -1.5]
for i in g_.choice(xs_, 46): d_ = -zb_[i]; h_ = min(d_ - .4, g_.uniform(1.2, 7.0)); fk_.at((1199.4 * math.sin(a_[i]), 1199.4 * math.cos(a_[i]), zb_[i] - .1), math.pi - a_[i]); [fk_.tube([(e_ + .28 * math.sin(t_ * 1.1 + i), -.30, t_) for t_ in np.linspace(0, h_ * f_, 9)], .095, 0, 5, rnd=g_.random()) for e_, f_ in ((0, 1), (.25, .7), (-.2, .85))]
for sc_ in range(5):
    i = int(g_.choice(xs_[(zb_[xs_] < -6)])); zc_ = g_.uniform(zb_[i] + 1.5, -1.8); fk_.at((1199.4 * math.sin(a_[i]), 1199.4 * math.cos(a_[i]), zc_), math.pi - a_[i])
    for _ in range(26): p_ = (g_.normal(0, 2.6), -.28 + g_.uniform(-.08, .08), g_.normal(0, .55)); FD.ell(fk_, p_, (.30, .05, .085), 1, g_.random(), 8, 5, g_.normal(0, .15)); FD.ell(fk_, (p_[0] - .31, p_[1], p_[2]), (.09, .02, .10), 1, g_.random(), 6, 4)
for i in xs_[[len(xs_) // 4, len(xs_) // 2, len(xs_) * 3 // 4]]: d_ = -zb_[i]; fk_.at((1199.4 * math.sin(a_[i]), 1199.4 * math.cos(a_[i]), 0), math.pi - a_[i]); fk_.tube([(.10 * math.sin(t_ * 9) + 2.6 * (1 - t_)**2, -.3, -d_ * (1 - t_)) for t_ in np.linspace(0, 1, 26)], .07, 2, 6); fk_.lathe([(.05, -.55), (.46, -.35), (.52, .1), (.38, .5), (.05, .72)], 3, (0, -.0), 14, smooth=True); fk_.box(1.7, 3.5, -.45, .3, -d_ - .1, -d_ + .55, 4)
fk_.build("is_fjord_life", [LF.simple("is_kelp", (.045, .050, .012), .6), LF.simple("is_herring", (.42, .50, .54), .25, .5), LF.simple("is_chain", (.10, .075, .055), .7, .5), LF.simple("is_buoy", (.62, .10, .03), .4), LF.simple("is_sinker", (.20, .20, .19), .9)], MAIN)
lap("sea")

# river on the plateau, pool and outflow (thin surfaces that follow the bed)
def ribbon(name, line, w, dz, mat, bed=False, s0=0.0, lip=0.0):
    L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; s = np.arange(s0, L_[-1], .8)
    p = np.stack([np.interp(s, L_, line[:, 0]), np.interp(s, L_, line[:, 1])], 1); t = A.nrm(np.gradient(p, axis=0)); nn = np.stack([-t[:, 1], t[:, 0]], 1)
    a = np.linspace(-1, 1, 21)
    w_ = w * (1 - .42 * sm(lip, 0, L_[-1] - s)) if lip else 0 * s + w; q = p[:, None] + nn[:, None] * (a[None, :, None] * w_[:, None, None])
    zc = (T.river_bed(s) if bed else np.minimum.accumulate(sm_1(T.height(p[:, 0], p[:, 1]), 9))) + dz
    foam = .10 + .55 * np.clip(fbm(q[..., 0] / 1.7, q[..., 1] / 1.7, 5, 801) * 2 - .15, 0, 1) + .25 * np.abs(a[None]) ** 6
    return wedge._mesh(name, np.dstack([q, np.repeat(zc[:, None], 21, 1)]).reshape(-1, 3), _quads(len(s), 21, True), MAIN, mat, attrs={"foam": foam, "depth": 0 * foam + .8}, uv=np.stack([np.repeat(s[:, None], 21, 1), np.repeat(a[None] * w, len(s), 0)], -1).reshape(-1, 2))


def sm_1(a, k):
    return np.convolve(np.pad(a, k, "edge"), np.ones(2 * k + 1) / (2 * k + 1), "valid")


rm = WT.river("is_river", color=(.045, .085, .090), shallow=(.12, .18, .18), speed=2.6, clear=.5, chop=1.0, foam=1.1)
rl_ = T.river_line()[:-3]; rs_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rl_, axis=0), axis=1))]; rt_ = np.arange(0, rs_[-1], .8); rx_, ry_ = np.interp(rt_, rs_, rl_[:, 0]), np.interp(rt_, rs_, rl_[:, 1]); rin = np.flatnonzero(T.glacier_top(rx_, ry_)[1] > 3.0); S0 = float(rt_[rin[-1]]) if len(rin) else 0.0; print("[is] river leaves the ice after", round(S0), "m at", rx_[int(S0 / .8)].round(), ry_[int(S0 / .8)].round())          # the melt water comes out from under the ice, it does not run over it
ribbon("is_river", rl_, 9.0, .95, rm, True, S0, 10.0)
sx_, sy_ = T.river_line()[0]; sz_ = float(T.river_bed(0.0)) + .97; aa, qq = np.meshgrid(np.linspace(0, 2 * np.pi, 65), np.linspace(0, 1, 16), indexing="ij"); R_s = 9.6 * (1 + .16 * np.sin(aa * 2 + .6) + .09 * np.sin(aa * 5))          # the springs: a round pool, cold water that wells out of the edge of the lava
wedge._mesh("is_springpool", np.stack([sx_ + 3 + np.cos(aa) * qq * R_s, sy_ + 1 + np.sin(aa) * qq * R_s, 0 * aa + sz_], -1).reshape(-1, 3), _quads(65, 16), MAIN, rm, attrs={"foam": np.clip(.10 + .9 * sm(.62, 1.0, qq) * np.clip(np.sin(aa), 0, 1), 0, 1), "depth": 0 * aa + 1.8}, uv=np.stack([qq * 9, aa * 4], -1).reshape(-1, 2))
for i_, a_ in enumerate(np.radians([12, 34, 52, 71, 88, 108, 127, 149, 168])):
    r1_ = 8.2 + 1.3 * math.sin(i_ * 2.1); L_s = 4.4 + 1.6 * math.sin(i_ * 1.7 + 1); w_s = .55 + .4 * abs(math.sin(i_ * 2.7)); tt, ss = np.meshgrid(np.linspace(0, 1, 14), np.linspace(-1, 1, 5), indexing="ij"); rr_ = r1_ + L_s * (1 - tt); X_, Y_ = sx_ + 3 + np.cos(a_) * rr_ - np.sin(a_) * ss * w_s * (.7 + .5 * tt), sy_ + 1 + np.sin(a_) * rr_ + np.cos(a_) * ss * w_s * (.7 + .5 * tt); Z_ = np.maximum(T.height(X_, Y_) + .10, sz_ - .05); Z_[:, 1:4] += .07
    wedge._mesh(f"is_spring_{i_}", np.stack([X_, Y_, Z_], -1).reshape(-1, 3), _quads(14, 5, True), MAIN, rm, attrs={"foam": .55 + .45 * tt, "depth": 0 * tt + .3}, uv=np.stack([tt * L_s, ss * w_s], -1).reshape(-1, 2))
lo_ = T._low[6:]; so_ = T.shore(lo_[:, 0], lo_[:, 1])[0]; ko_ = int(np.argmax(so_ < 5.0)) if (so_ < 5.0).any() else len(lo_); ribbon("is_outflow", lo_[:max(ko_ + 1, 3)], 8.0, .42, rm, lip=9.0)          # ends on the beach, no sheet of water over the sea
aa, qq = np.meshgrid(np.linspace(0, 2 * np.pi, 73), np.linspace(0, 1, 26), indexing="ij")
px, py = -110 + np.cos(aa) * qq * 17.5, 714 + np.sin(aa) * qq * 15.5
wedge._mesh("is_pool", np.stack([px, py, 0 * px + .62], -1).reshape(-1, 3), _quads(73, 26), MAIN, rm,
            attrs={"foam": np.clip(1.25 - np.hypot(px - B0[0], py - B0[1]) / 11, 0.05, 1), "depth": 0 * px + 1.5}, uv=np.stack([qq * 16, aa * 6], -1).reshape(-1, 2))
lap("rivers")


# ---------------------------------------------------------------- plants (first pass)
L = A.link_lib("shared/meadow_grass.blend", ["WS_MEADOW_SHORT", "WS_MEADOW_TALL", "WS_COTTONGRASS", "WS_LUPIN"])
def field(name, src, box, dens, mask, sc, coll=NEAR, nvar=4, per=12):
    """meadow of joined patches: one object holds `per` tufts, so the count stays low"""
    J = K.joined(f"is_j_{name}", src, 5, per, 2.5, (.75, 1.25), len(name) + int(box[0]) % 97); k = int(dens / per * 1.15 * (box[1] - box[0]) * (box[3] - box[2]))
    x, y = rng.uniform(box[0], box[1], k), rng.uniform(box[2], box[3], k); kp = rng.random(k) < mask(x, y); x, y = x[kp], y[kp]; e = 1.2
    if len(x): A.scatter(name, coll, J, np.stack([x, y, T.height(x, y) - .03], 1), 0 * x, rng.uniform(sc[0], sc[1], len(x)), rng.integers(0, 5, len(x)), np.stack([np.arctan((T.height(x, y + e) - T.height(x, y - e)) / 2 / e), -np.arctan((T.height(x + e, y) - T.height(x - e, y)) / 2 / e)], 1))
    return len(x)
land = lambda x, y: (T.fresh(x, y) < .15) * (np.abs(x) < y * TAN - 2) * (T._rv(x, y) > 7) * (_road(x, y) > 5)
turf = lambda x, y: land(x, y) * (1 - a_sand(x, y, 0)) * sm(1.2, .7, np.hypot(*np.gradient(np.zeros(2))) if False else 0 * x + 0) 
k1 = field("is_turf", L["WS_MEADOW_SHORT"], (-150, 170, 670, 870), 1.5, lambda x, y: land(x, y) * (T.cliff(x, y) > 5) * (T.lavamask(x, y) < .4), (.8, 1.5))
k5 = field("is_tussocks", L["WS_MEADOW_SHORT"], (-150, 190, 665, 870), .75, lambda x, y: land(x, y) * (T.cliff(x, y) > 4) * sm(-.25, .25, fbm(x / 9, y / 9, 4, 905)), (1.7, 2.8))
k6 = field("is_plateau_tall", L["WS_MEADOW_TALL"], (-150, 190, 665, 870), .36, lambda x, y: land(x, y) * (T.cliff(x, y) > 4) * sm(.0, .3, fbm(x / 21, y / 21, 4, 906)), (.8, 1.4))
q_ = 1500; x, y = rng.uniform(-150, 230, q_), rng.uniform(640, 900, q_); kp = (land(x, y) > 0) & (T.cliff(x, y) > 5) & (np.hypot(x - T.GEYSER[0], y - T.GEYSER[1]) > 14) & (rng.random(q_) < .2 + .8 * sm(.0, .3, fbm(x / 30, y / 30, 4, 907))); x, y = x[kp], y[kp]
S_ = np.clip(rng.lognormal(-.9, .6, len(x)), .15, 1.9); A.scatter("is_plateau_stones", MAIN, c_rock, np.c_[x, y, T.height(x, y) - S_ * .15], rng.uniform(0, 6.28, len(x)), S_, rng.integers(0, NR, len(x)), rng.normal(0, .3, (len(x), 2)))
k2 = field("is_lupins", L["WS_LUPIN"], (-6, 215, 640, 880), .85, lambda x, y: land(x, y) * sm(.02, .16, fbm(x / 26, y / 26, 4, 901)), (.8, 1.3), nvar=3)
k3 = field("is_apron", L["WS_MEADOW_TALL"], (-262, -95, 540, 800), 1.1, lambda x, y: (T.edge_in(x, y) > 1.6) * (T.cliff(x, y) < -3) * (1 - a_sand(x, y, 0)) * sm(-.35, .1, fbm(x / 15, y / 15, 4, 902)), (.6, 1.1))
k4 = field("is_apron_short", L["WS_MEADOW_SHORT"], (-262, -95, 560, 800), 1.0, lambda x, y: (T.edge_in(x, y) > 2.6) * (T.cliff(x, y) < -3) * (1 - a_sand(x, y, 0)) * .9, (.8, 1.5))
lap(f"plants {k1} {k2} {k3}")

# ---------------------------------------------------------------- ship in the cave, geyser, people and animals
ship = A.append_src("countries/is/src/life.blend", ["longship"])["longship"].objects["longship"]; CUT.objects.link(ship)
sp = face(CAVE[0] + 1, -34.9, 6.2); ship.location = sp; ship.rotation_euler = (math.radians(9), math.radians(-2.5), math.atan2(AL_IN[1], AL_IN[0]) + .10)
k = 170; r_ = rng.uniform(674, 734, k); d_ = np.abs(rng.normal(0, 5, k)) + .8; q = cave_f(r_, 0 * r_ - 33.5) < .85; r_, d_ = r_[q], d_[q]
s = np.clip(rng.lognormal(-.9, .6, len(r_)), .15, 1.6) * np.where((np.abs(r_ - 704) < 12) & (d_ > 3) & (d_ < 9), .45, 1)
A.scatter("is_cave_rocks", CUT, c_rock, face(r_, -34.75, d_), rng.uniform(0, 6.28, len(r_)), s, rng.integers(0, NR, len(r_)))
gx, gy = T.GEYSER; gz = float(height(np.array([gx]), np.array([gy + 3.0]))[0]) - .1
LF.geyser(MAIN, NEAR, (gx, gy, gz - .5), 523)
aa, qq = np.meshgrid(np.linspace(0, 2 * np.pi, 33), np.linspace(0, 2.0, 6), indexing="ij")
wedge._mesh("is_geyser_pool", np.stack([gx + np.cos(aa) * qq, gy + np.sin(aa) * qq, 0 * aa + gz - .15], -1).reshape(-1, 3), _quads(33, 6), MAIN, WT.pool("is_hotpool", (.03, .16, .20), (.08, .30, .34), 1.5, .8), attrs={"depth": 2.2 - qq})
a_ = rng.uniform(0, 6.28, 16); P_ = np.stack([gx + np.cos(a_) * 17, gy + np.sin(a_) * 17], 1); a_ = a_[T._rv(P_[:, 0], P_[:, 1]) > 6]; P_ = np.stack([gx + np.cos(a_) * 17, gy + np.sin(a_) * 17], 1)
LF.pp.crowd(np.c_[P_, T.height(P_[:, 0], P_[:, 1])].tolist(), [(-math.cos(v), -math.sin(v)) for v in a_], "is", 82, {"photo": 4, "stand": 2, "wave": 1}, 1, NEAR, name="is_ppl_geyser")
lap("ship, geyser")
LF.village(MAIN, NEAR, L, rng, None); LF.night_lights(CC, MAIN, QUAY, LAMP); LF.platform(MAIN, NEAR, rng); n1 = LF.animals(MAIN, NEAR, rng, _road); LF.harbour(MAIN)
bi = A.link_lib("shared/birds.blend", ["FLOCK_GULLS", "FLOCK_CROWS"])
for nm, c_, loc in (("is_gulls_a", "FLOCK_GULLS", (-226, 800, 18)), ("is_gulls_b", "FLOCK_GULLS", (-120, 726, 40)), ("is_ravens", "FLOCK_CROWS", (20, 860, 62))):
    e = bpy.data.objects.new(nm, None); e.instance_type = "COLLECTION"; e.instance_collection = bi[c_]; NEAR.objects.link(e); e.location = loc
cp, cs, cy = [], [], []                                                                  # cairns along the old track over the plateau
for x, y in ((-64, 748), (-38, 757), (-4, 762), (26, 752), (62, 738), (96, 742), (-20, 836)):
    z = float(height(np.array([x]), np.array([y]))[0]) - .1; rad = .95
    for lv in range(7):
        for j in range(max(1, 5 - lv)): a = rng.uniform(0, 6.28); q_ = rad * .55 * (lv < 4); cp.append((x + q_ * math.cos(a + j * 1.5), y + q_ * math.sin(a + j * 1.5), z)); cs.append((rad * rng.uniform(.8, 1.1), rad * rng.uniform(.6, .9), .40)); cy.append(rng.uniform(0, 6.28))
        z += .30; rad *= .84
A.scatter("is_cairns", NEAR, c_rock, np.array(cp), np.array(cy), np.array(cs), rng.integers(0, NR, len(cp)))
lap("village, animals"); bad_ = FL.everything(globals()); cars = FL._veh(); bad_ = (bad_ or []) + FC.run(globals()); lap("finds in the faces")
q, pos, vel, d, le, ro = PT.path()
P3.blender_camera("is_cam", q, pos, d, le, ro); print(P3.report(q, pos, vel, T.height))
bpy.context.scene.frame_set(500)
for m_ in bpy.data.materials:                                                           # painted light must not be sampled as lamps: slower and noisier
    if m_.library is None and m_.name != "is_lava": m_.cycles.emission_sampling = "NONE"
import a3_still; bpy.context.scene.frame_set(523); a3_still.finish(CC, keep=("is_tr_", "is_trl_", "is_sea", "is_lavafountain"), log=lap); bpy.context.scene.frame_set(500)          # no clock where nobody sees it move
ws.save("countries/is/is.blend")
tri = sum(len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons[:0]) for o in bpy.data.objects if o.type == "MESH")
print("[is] unique tris approx", sum(int(np.sum(np.diff(np.r_[[0], [0]])) * 0) + 2 * len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH" and o.library is None))
lap("saved")
if True: pass; nom = sorted({o.name for o in bpy.data.objects if o.library is None and o.type == "MESH" and len(o.data.polygons) and (not o.material_slots or any(s.material is None for s in o.material_slots))}); print("[is] objects without a material:", len(nom), nom[:20], flush=True)
