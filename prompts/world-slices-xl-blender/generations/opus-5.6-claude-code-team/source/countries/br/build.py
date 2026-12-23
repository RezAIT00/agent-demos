"""Brazil wedge. python tools/ws.py cpu -- blender -b --python-exit-code 1 --python countries/br/build.py [-- fast]"""
import sys, os, time, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT_ = os.path.dirname(os.path.dirname(HERE))
sys.path[:0] = [HERE, os.path.join(ROOT_, "shared"), os.path.join(ROOT_, "lib")]
import numpy as np, bpy
import wscommon as ws, wedge
import a3lib as A
from a3geo import *
from wedge import _quads
import faces as FC, terrain as T, mats as MT, city as C, people as pp, surf as SF, path as PT, a3path as P3, a3kit as K, fill as FL
FAST = "fast" in sys.argv
CC = "br"
t0 = time.time()
cols = ws.fresh(CC)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "br_wip.blend"))
MAIN, NEAR, CUT = cols["MAIN"], cols["NEAR"], cols["CUT"]
FAR = bpy.data.collections.get("br_FAR") or bpy.data.collections.new("br_FAR")          # light twins of what stands in NEAR
if FAR.name not in bpy.data.collections["WEDGE_br"].children: bpy.data.collections["WEDGE_br"].children.link(FAR)
rng = np.random.default_rng(11)
sm = smooth


def lap(s):
    print(f"[br] {time.time() - t0:6.1f}s {s}", flush=True)


Q = PT.path()                                             # frame, pos, vel, dir, lens, roll
CAMP = [tuple(p) for p in Q[1][::3]]
cam_d = lambda x, y, z: np.min([np.sqrt((x - p[0])**2 + (y - p[1])**2 + (z - p[2])**2) for p in CAMP], 0)

# ---------------------------------------------------------------- slab
FL.prep(); FL.plan_city()
S0, S1 = 6.0, C.S_END - 4
A.night_rig(CC, MAIN)
MAST = [C.street(s, 18.75) + (C.heading(s),) for s in np.arange(S0 + 10, S1 - 4, 34)]; POST = [C.street(s, 5.9) + (C.heading(s),) for s in np.arange(S0 + 20, S1 - 4, 23)]          # avenue masts, promenade lamps
_lf1, _lf2 = A.lamp_field(MAST, 9.0, 1.0), A.lamp_field(POST + [q[:2] for q in FL.lamps()], 5.0, .85); lampf = lambda x, y: np.clip(_lf1(x, y) + _lf2(x, y), 0, 1.6)
city_m = lambda sd, y: sm(44.5, 45.5, sd) * sm(150, 135, sd) * sm(548, 556, y) * sm(905, 893, y)


def a_sand(x, y, z):
    sd = T.shore(x, y)[0]
    return np.where(sd < 0, 1.0, sm(47, 45.5, sd) * sm(540, 560, y + 8 * fbm(x / 12, y / 12, 3, 61)) * sm(930, 905, y + 8 * fbm(x / 12, y / 12, 3, 62)))


attrs = dict(
    sand=a_sand,
    wet=lambda x, y, z: sm(16, 7, T.shore(x, y)[0] + 3 * fbm(x / 9, y / 9, 4, 63)),
    reef=lambda x, y, z: sm(.12, .34, T.reef_mask(x, y) + .2 * fbm(x / 11, y / 11, 4, 64)) * (T.shore(x, y)[0] < -24),
    city=lambda x, y, z: np.maximum(city_m(T.shore(x, y)[0], y), FL.city_ground(x, y)) * sm(.80, .45, FL.SL(x, y)), lawn=lambda x, y, z: FL.lawn(x, y), dirt=lambda x, y, z: FL.dirt(x, y),
    lamp=lambda x, y, z: lampf(x, y) + .75 * sm(96, 40, np.hypot(x - T.FAVELA[0], y - T.FAVELA[1])) * sm(-.05, .30, fbm(x / 9, y / 9, 3, 66)),
    rocky=lambda x, y, z: np.maximum(sm(8, 1, T.shore(x, y)[0]) * np.maximum(sm(556, 520, y), sm(915, 950, y)), sm(9.5, 11, z) * 0))
r_ax = axis(60, 1200, 2.4, dense=None if FAST else [(640, 860, 1.15)])
u_ax = axis(-1, 1, 1 / 230, dense=None if FAST else [(-1, -.55, 1 / 480)])


wedge.build_wedge(CC, T.height, r=r_ax, u=u_ax, coll=MAIN, attrs=attrs, mats=dict(terrain=MT.terrain(), face_in=MT.gneiss_face("in"), face_out=MT.gneiss_face("out"), rim=MT.gneiss_face("rim")),
                  seed=60, face_rows=140, face_amp=1.1)
lap("slab")

# ---------------------------------------------------------------- sea
AL0 = float(T.shore(np.array([-213.]), np.array([685.]))[1][0])
SD0 = float(T.shore(np.array([-219.]), np.array([685.]))[0][0])
Tw = 9.0
ofs = lambda al: .05 * np.sin((al - AL0) / 60) + .10 * (1 - np.exp(-((al - AL0) / 90)**2))
crest_t = 640 / 30 + float(travel_time(np.array([SD0]))[0][0])
brk = lambda al: np.clip(SD0 - 3.0 + .46 * (al - AL0), SD0 - 14, SD0 + 15) + 2.5 * np.sin(al / 17)
tab = float_image("br_surf_table", surf_table(Hb=3.7, throw=3.1))
wm = water_material("br_sea", absorb=MT.ABSORB, glow=MT.GLOW, bump=.09, foamcol=(.86, .89, .90), foam_glow=.24, city=[(585, 880, 85), (1030, 1200, 70, -88)])
ra = axis(480, 1200, 4.0 if FAST else 3.2, dense=[(585, 655, 1.2 if FAST else .9), (655, 716, .36), (716, 766, .5 if FAST else .15), (766, 790, .5 if FAST else .36)])
ua = axis(-1, .0, 1 / 160 if FAST else 1 / 190, dense=[(-1, -.87, 1 / 760), (-.87, -.73, 1 / 560 if FAST else 1 / 1900), (-.73, -.52, 1 / 760)])          # finest where the wave breaks beside the camera, frames 632 to 648
env = lambda al: .80 + .20 * np.cos((al - AL0) / 31)
sea(CC, MAIN, wm, ra, ua, T.shore, T.height,
    calm_fn=lambda x, y, sd: sm(-3, -50, sd) * 1.0 * sm(960, 900, y) + .25 * sm(-2, -10, sd),
    amp_fn=lambda x, y, sd, al: env(al) * sm(-150, -75, sd) * sm(900, 845, y) * sm(500, 560, y) * sm(1, 14, T.edge_dist(x, y)),
    stage_fn=lambda x, y, sd, al: sd - brk(al), ofs_fn=ofs, T=Tw, t0=crest_t, table=tab, runup=(3.0, 9.0), chop=.75, margin=18, lump=.75, spray=(260000, (-330, -150), (590, 830), NEAR, (620000, (-238, -206), (678, 728), .24)), hero=AL0, coarse=6, lip=.78,
    fine=(lambda x, y, sd, al: sm(-7, -3, al - AL0) * sm(50, 42, al - AL0) * sm(-13, -10, sd - SD0) * sm(12, 9, sd - SD0), (626, 664)))          # the foam that rolls past the lens
lap(f"sea, crest at sd {SD0:.1f}")

# ---------------------------------------------------------------- street ribbons
M = {k: f() for k, f in dict(mosaic=MT.mosaic, asphalt=MT.asphalt, paving=MT.paving, wall=MT.wall, glass=MT.glass, awning=MT.awning).items()}
M["conc"] = MT.simple("br_concrete", (.30, .285, .262), .88, noise=.75)
M["frame"] = MT.simple("br_frame", (.5, .5, .5), .45, var=[(.62, .62, .60), (.10, .09, .08), (.30, .20, .12), (.55, .55, .55), (.72, .71, .68)])
M["railg"] = MT.simple("br_railglass", (.055, .085, .080), .06, coat=1.0)
M["ac"] = MT.simple("br_ac", (.62, .61, .57), .55, noise=.5)
M["metal"] = MT.simple("br_metal", (.24, .24, .245), .58, .25, noise=.6, var=[(.17, .165, .16), (.21, .15, .115), (.24, .24, .245), (.22, .22, .225), (.27, .26, .24)])
M["plant"] = MT.simple("br_plant", (.05, .10, .03), .7, noise=.7, var=[(.045, .10, .025), (.07, .13, .03), (.03, .07, .02), (.10, .14, .04)])
M["tank"] = MT.simple("br_tank", (.05, .16, .38), .5, noise=.3, var=[(.035, .13, .36), (.04, .16, .42), (.42, .41, .38), (.05, .20, .46)])
M["fabric"] = MT.simple("br_fabric", (.5, .5, .5), .9, var=[(.62, .60, .56), (.50, .05, .04), (.04, .15, .42), (.66, .50, .10), (.08, .30, .16), (.60, .28, .30), (.12, .34, .42), (.68, .40, .22), (.55, .53, .60), (.46, .20, .08)])
CITY_M = [M[k] for k in ("wall", "glass", "frame", "railg", "awning", "ac", "conc", "metal", "plant", "tank", "fabric")]


def strip(acc, n0, n1, z, mat, dn=1.0, ds=1.0, kerb=(0, 0)):
    s = np.arange(S0, S1, ds); n = np.linspace(n0, n1, max(2, int((n1 - n0) / dn) + 1))
    zz = np.full(len(n), z)
    if kerb[0]: n, zz = np.r_[n0 - .02, n], np.r_[z - kerb[0], zz]
    if kerb[1]: n, zz = np.r_[n, n1 + .02], np.r_[zz, z - kerb[1]]
    ss, nn = np.meshgrid(s, n, indexing="ij"); x, y = C.street(ss, nn)
    acc.add(np.stack([x, y, np.broadcast_to(zz, x.shape)], -1), _quads(len(s), len(n)), mat, smooth=False, s=ss.ravel(), w=nn.ravel(), lamp=lampf(x, y).ravel())


ZP, ZR = 3.62, 3.48
acc = A.Acc(["s", "w", "lamp"])
strip(acc, -6.5, 6.5, ZP, 0, kerb=(1.6, .2))
strip(acc, 6.5, 30.5, ZR, 1)
strip(acc, 16.6, 20.9, ZP, 2, kerb=(.2, .2))
strip(acc, 30.5, 41.5, ZP, 2, kerb=(.2, 0))
acc.build("br_street", [M["mosaic"], M["asphalt"], M["paving"]], MAIN)
lm_ = A.Acc(["rnd"])                                                                     # tall masts on the median, lower lamps along the mosaic
for (lx, ly, an), hgt, arms in [(p, 9.6, (-3.2, 3.2)) for p in MAST] + [(p, 5.2, (-1.3,)) for p in POST]:
    c_, s_ = math.cos(an), math.sin(an); q_ = lambda d, z: (lx + d * s_, ly - d * c_, ZP + z)
    v, f, *_ = A.tube([q_(0, -.2), q_(0, hgt * .5), q_(0, hgt)], [.11, .085, .06], 8); lm_.add(v, f, 0)
    for d in arms:
        v, f, *_ = A.tube([q_(0, hgt - .1), q_(d * .5, hgt + .28), q_(d, hgt + .22)], .04, 6); lm_.add(v, f, 0)
        v, f = A.box(q_(d, hgt + .20), (.30, .80, .12), an + math.pi / 2); lm_.add(v, f, 0, smooth=False); v, f = A.box(q_(d, hgt + .12), (.24, .70, .05), an + math.pi / 2); lm_.add(v, f, 1, smooth=False)
lm_.build("br_streetlamps", [M["metal"], A.glow_material("br_lampglass", CC, (1, .74, .42), 70.0, .15)], MAIN)

# ---------------------------------------------------------------- apartment blocks
bl = A.Acc(["tone", "rnd", "u"])
g = np.random.default_rng(5)
FOOT = []


def row(n_front, s_from, s_to, floors, D, side_gap=.35, keep=None, detail=1.0):
    s = s_from
    while s < s_to - 14:
        W = g.uniform(13.5, 27); d = g.uniform(*D)
        x, y = C.street(s, n_front); ang = C.heading(s + W / 2)
        cx, cy = x + math.cos(ang) * W / 2 + math.sin(ang) * d / 2, y + math.sin(ang) * W / 2 - math.cos(ang) * d / 2
        if keep is None or keep(cx, cy, W, d):
            fl = int(g.integers(*floors)); fl = min(fl, 9) if abs(cy - 716) < 26 else fl
            z0 = float(min(ZP, T.height(np.array([cx]), np.array([cy]))[0]))if n_front > 45 else ZP
            h = C.block(bl, g, (x, y, z0), ang, W, d, fl, detail=detail)
            FOOT.append((cx, cy, math.hypot(W, d) / 2, z0 + h, W, d, ang))
        s += W + (g.uniform(8, 11) if g.random() < .20 else g.uniform(0, side_gap))


def flat(x, y, W, d):
    h = float(T.height(np.array([x]), np.array([y]))[0]); ok = h < 9 and T.edge_dist(x, y) > 24
    if not ok: print(f"[br] no block at {x:.0f} {y:.0f} h {h:.1f} edge {T.edge_dist(x, y):.0f}")
    return ok
row(41.5, 8, S1, (9, 14), (15, 21), keep=flat)
row(70, 10, S1, (6, 13), (14, 19), side_gap=4, keep=flat, detail=.6)
bl.build("br_blocks", CITY_M, MAIN)
lap(f"blocks {len(FOOT)}: {bl.tris() / 1e6:.2f}M tris")

# ---------------------------------------------------------------- favela
FV = T.FAVELA
fa = A.Acc(["tone", "rnd", "u"]); g = np.random.default_rng(8)
FP = []
_hx, _hy, _x0, _y0, _st = raster_grid(-80, 190, 520, 790, 1.5); HR = Raster(T.height(_hx, _hy), _x0, _y0, _st); H1 = lambda x, y: float(HR(np.array([x]), np.array([y]))[0])
for gx in np.arange(-105, 105, 6.4):
    for gy in np.arange(-105, 105, 6.0):
        x, y = FV[0] + gx + g.normal(0, .8), FV[1] + gy + g.normal(0, .8)
        h = H1(x, y)
        if h < 10 or h > FV[2] - 2.0 or np.hypot(gx, gy) > 92 or T.edge_dist(x, y) < 26 or g.random() < .09: continue
        if any(np.hypot(x - f[0], y - f[1]) < f[2] + 3 for f in FOOT): continue
        if np.hypot(x - 2, y - 676) < 17 or np.hypot(x - 20, y - 645) < 13: continue        # the pitch, the cable car tower
        e = 1.5; dx, dy = H1(x + e, y) - H1(x - e, y), H1(x, y + e) - H1(x, y - e)          # front faces downhill
        a = math.atan2(-dy, -dx) + math.pi / 2
        a += g.normal(0, .12)
        fl = int(g.choice([1, 2, 2, 2, 3, 3, 4]))
        W, D = g.uniform(4.6, 7.0), g.uniform(4.4, 6.4)
        ox, oy = x - math.cos(a) * W / 2 - math.sin(a) * D / 2, y - math.sin(a) * W / 2 + math.cos(a) * D / 2
        C.shack(fa, g, (ox, oy), a, W, D, fl, h - .3); FP.append((x, y, h + fl * 2.65))
brick, n = A.material("br_favela_wall")
co = n("TexCoord").outputs["Object"]; tone, rnd = n.attr("tone").outputs[2], n.attr("rnd").outputs[2]
c = n.mix(1.0, tex2(n, "brick_wall_02", co, 2.2), (1.25, .82, .62), "MULTIPLY")
c = n.mix(n.rng(n.noise(co, .5, 6, .7), .5, .62, 0, .7), c, (.36, .33, .30))
p = n("BsdfPrincipled", Base_Color=c, Roughness=.92, Normal=n("Bump", Strength=.8, Distance=.05, Height=lum(n, tex2(n, "brick_wall_02", co, 2.2, "disp"))).outputs[0]); A.night_glow(n, CC, p, c, n.m("MULTIPLY", n.rng(n.noise(co, .20, 3, .5), .45, .64), .50)); A.out(n, p)
paint = MT.wall("br_favela_paint", [(.62, .60, .55), (.16, .36, .48), (.66, .47, .16), (.56, .22, .16), (.24, .44, .30), (.70, .66, .60), (.60, .36, .40), (.20, .26, .46), (.70, .56, .36), (.50, .50, .48)], 1.25)
fm = list(CITY_M); fm[0] = brick; fm[10] = paint
fa.build("br_favela", fm, MAIN)
gn = np.random.default_rng(77); A.dots("br_favela_bulbs", CC, MAIN, [(x + gn.uniform(-3, 3), y + gn.uniform(-3, 3), z - (0 if gn.random() < .4 else gn.uniform(1.5, 5)) + .4) for x, y, z in FP for _ in range(2)], .085, [(1, .66, .30), (1, .78, .50), (.80, .92, 1)], 75.0)
lap(f"favela {len(FP)} houses: {fa.tris() / 1e6:.2f}M tris")

# rooftop football pitch on a concrete frame
PX, PY = 2.0, 676.0
ph_ = float(T.height(np.array([PX + 9]), np.array([PY]))[0]) + 3.5
pa = A.Acc(["tone", "rnd", "u"]); B = C.Boxes(); W, D = 25.0, 15.0
B.add(0, W, 0, D, -1.0, 0, C.CONC); B.add(.4, W - .4, .4, D - .4, 0, .03, 11)
for a0, a1, d0, d1 in ((.9, 24.1, .9, 1.0), (.9, 24.1, 14.0, 14.1), (.9, 1.0, .9, 14.1), (24.0, 24.1, .9, 14.1), (12.45, 12.55, .9, 14.1), (3.9, 4.0, 4, 11), (21, 21.1, 4, 11), (.9, 4, 4, 4.1), (.9, 4, 10.9, 11), (21, 24.1, 4, 4.1), (21, 24.1, 10.9, 11)): B.add(a0, a1, d0, d1, .03, .04, 12)
for a in np.arange(0, W + .1, 5):
    for d in (.2, D - .25): B.add(a - .04, a + .04, d, d + .08, 0, 5, C.METAL)
    for d in (1.5, 7.5, 13.5): B.add(a - .2, a + .2, d - .2, d + .2, -16, -1, C.CONC)
for d in np.arange(0, D + .1, 5):
    for a in (.15, W - .23): B.add(a, a + .08, d - .04, d + .04, 0, 5, C.METAL)
for z in (2.5, 4.95):
    for d in (.2, D - .25): B.add(0, W, d, d + .05, z, z + .05, C.METAL)
    for a in (.15, W - .2): B.add(a, a + .05, 0, D, z, z + .05, C.METAL)
for a in (.95, W - 1.05):
    for d in (6.0, 9.0): B.add(a, a + .1, d - .05, d + .05, 0, 2, 12)
    B.add(a, a + .1, 5.95, 9.05, 2, 2.1, 12)
pang = math.radians(98)
B.flush(pa, (PX, PY - 12, ph_), pang)
net, n = A.material("br_net")
co = n("TexCoord").outputs["Object"]
q = n("SeparateXYZ", Vector=co); gr = None
for o_ in (n.m("ADD", q.outputs[0], q.outputs[1]), q.outputs[2]):
    l = n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", o_, .12)), .10); gr = l if gr is None else n.m("MAXIMUM", gr, l)
A.out(n, n("MixShader", i0=gr, i1=n("BsdfTransparent"), i2=n("BsdfPrincipled", Base_Color=(.05, .11, .07, 1), Roughness=.8)))
turf, n = A.material("br_turf"); co = n("TexCoord").outputs["Object"]
A.out(n, n("BsdfPrincipled", Base_Color=(tc_ := n.mix(n.rng(n.noise(co, .5, 6, .7), .35, .65), (.035, .13, .035), (.09, .17, .05))), Roughness=.9, Emission_Color=tc_, Emission_Strength=n.m("MULTIPLY", A.night_value(n, CC), .85)))
pa.build("br_pitch", CITY_M + [turf, MT.simple("br_white", (.75, .75, .72), .7, noise=.3)], MAIN)
fn_ = A.Acc()
ca, sa = math.cos(pang), math.sin(pang); w2 = lambda a, d, z: (PX + a * ca + d * sa, PY - 12 + a * sa - d * ca, ph_ + z)
for (a0, d0), (a1, d1) in (((0, .2), (W, .2)), ((0, D - .2), (W, D - .2)), ((.2, 0), (.2, D)), ((W - .2, 0), (W - .2, D))): fn_.add([w2(a0, d0, 0), w2(a1, d1, 0), w2(a1, d1, 5), w2(a0, d0, 5)], [[0, 1, 2, 3]])
fn_.build("br_pitch_net", [net], MAIN)
A.dots("br_pitch_lights", CC, MAIN, [w2(a_, d_, 5.5) for a_ in (.2, W * .33, W * .67, W - .2) for d_ in (.2, D - .2)], .17, (.92, .96, 1), 130.0)
pts = [w2(*p, .04) for p in ((4, 7), (7, 4), (8, 11), (11, 8), (13, 5.5), (15, 10), (17, 7), (20, 8), (18, 12), (22, 7.4))]
pp.crowd(pts, None, "br", 71, {"run": 7, "stand": 2, "cheer": 1}, 1, NEAR, name="br_ppl_pitch")

# ---------------------------------------------------------------- Corcovado: terrace, pedestal, Christ
CX, CY = T.CORC; CZ = T.CORC_Z
FACE = math.radians(122)                                                                # +Y -> toward the bay and the camera
chr_ = A.append_src("countries/br/src/christ.blend", ["BR_CHRIST"])["BR_CHRIST"].objects["br_christ"]
MAIN.objects.link(chr_); chr_.location = (CX, CY, CZ + 9.0); chr_.rotation_euler = (0, 0, FACE)
for f_, a_ in ((1, FACE), (780, math.radians(-6.4)), (1623, FACE)): chr_.rotation_euler[2] = a_; chr_.keyframe_insert("rotation_euler", index=2, frame=f_)          # nobody sees him between 750 and 1480; in the fold he faces the camera, arms spread before the core
for fc_ in chr_.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
    for kp_ in fc_.keyframe_points: kp_.interpolation = "CONSTANT"
chr_.rotation_euler[2] = FACE
stone = MT.simple("br_stone", (.46, .43, .38), .8, noise=.6); dark = MT.simple("br_blackgranite", (.045, .045, .048), .25, noise=.3)
te = A.Acc(["tone", "rnd", "u"])


def ring(acc, r0, r1, z0, z1, mat, seg=72, a0=0, a1=2 * math.pi, c=(CX, CY)):
    a = np.linspace(a0, a1, seg + 1); P = []
    for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1), (r0, z0)): P.append(np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a), 0 * a + z], 1))
    acc.add(np.stack(P, 0), _quads(5, seg + 1), mat, smooth=False)


ring(te, 0, 11.4, CZ - 9, CZ + .10, 0); ring(te, 11.0, 11.4, CZ + .1, CZ + 1.15, 0); ring(te, 10.9, 11.5, CZ + 1.15, CZ + 1.27, 0)
ring(te, 0, 5.6, CZ + .1, CZ + .55, 0); ring(te, 0, 5.0, CZ + .55, CZ + 1.0, 0)
ring(te, 0, 4.15, CZ + 1.0, CZ + 8.2, 1, 8, FACE + math.pi / 8, FACE + math.pi / 8 + 2 * math.pi); ring(te, 0, 4.4, CZ + 8.2, CZ + 9.05, 0, 8, FACE + math.pi / 8, FACE + math.pi / 8 + 2 * math.pi)
# lower terraces and the stairs that lead up on the city side
for i in range(46):
    a = FACE + math.pi / 2 + .22 * math.sin(i / 9); r = 11.2 + i * .36
    x, y = CX + math.cos(a) * r, CY + math.sin(a) * r; zs_ = min(zs_ - .10, float(T.height(np.array([x]), np.array([y]))[0]) + .35) if i else CZ; v, f = A.box((x, y, zs_ - 1.5), (3.2, .40, 3.0), a - math.pi / 2)
    te.add(v, f, 0, smooth=False)
te.build("br_terrace", [stone, dark], MAIN)
a = rng.uniform(0, 6.28, 85); r = rng.uniform(6.2, 10.5, 85)
pp.crowd(np.stack([CX + r * np.cos(a), CY + r * np.sin(a), 0 * a + CZ + .1], 1).tolist(), [(-math.cos(q), -math.sin(q)) if rng.random() < .6 else (math.cos(q), math.sin(q)) for q in a], "br", 72, {"photo": 4, "cheer": 2, "stand": 3, "talk": 2, "wave": 1}, 1, NEAR, name="br_ppl_christ")
for i, a_ in enumerate((-.75, .75, 2.3, -2.3)):                                         # the statue is floodlit at night: real lamps, there is only one of him
    q_ = FACE + math.pi / 2 + a_; fo_ = A.night_lamp(f"br_flood_{i}", CC, MAIN, (CX + math.cos(q_) * 25, CY + math.sin(q_) * 25, CZ + 3), (CX, CY, CZ + 25), 62000 if i < 2 else 26000, (1, .93, .80), 62, .6); fd_ = fo_.data.animation_data.drivers[0].driver; fd_.expression += " * min(1, max(0, (abs(frame - 1531.5) - 24) / 10))"          # off while the core stands behind him (1508-1555)
# the eclipse, numbers of agent 6 (flight/statue_light.py): he leans 16 degrees towards the camera about the front edge of his feet, three gold rim lamps from behind and one cool fill. Same object names, so his script finds them and lights nothing twice
from mathutils import Matrix, Vector
R_l = Matrix.Rotation(math.radians(3.3), 3, "Z") @ Matrix.Rotation(math.radians(-16), 3, "X"); P_l = Vector((0, 2.6, 0))
for f_, e_, l_ in ((1, (0, 0, 0), (0, 0, 0)), (1450, R_l.to_euler(), P_l - R_l @ P_l), (1623, (0, 0, 0), (0, 0, 0))):
    chr_.delta_rotation_euler, chr_.delta_location = e_, l_
    for ch_ in ("delta_rotation_euler", "delta_location"): chr_.keyframe_insert(ch_, frame=f_)
for fc_ in chr_.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
    if fc_.data_path.startswith("delta"):
        for kp_ in fc_.keyframe_points: kp_.interpolation = "CONSTANT"
chr_.delta_rotation_euler = chr_.delta_location = (0, 0, 0)
for nm_, p_, t_, col_, e_, cone_, rad_ in (("rim_l", (-34, -9, 14), (0, 1, 19), (1., .50, .12), 7.0e4, 60, 1.2), ("rim_r", (34, -9, 14), (0, 1, 19), (1., .50, .12), 7.0e4, 60, 1.2), ("rim_t", (0, -7, 58), (0, 2, 24), (1., .50, .12), 7.0e4, 70, 1.2), ("fill", (38, 34, -4), (0, 0, 21), (.55, .72, 1.), 5.5e3, 50, 2.0)):
    l_ = bpy.data.lights.new("STATUE_" + nm_, "SPOT"); l_.color = col_; l_.spot_size = math.radians(cone_); l_.spot_blend = .7; l_.shadow_soft_size = rad_; o_ = bpy.data.objects.new("STATUE_" + nm_, l_); MAIN.objects.link(o_); o_.location = Vector((85., 806., 147.)) + Vector(p_); o_.rotation_euler = (Vector(t_) - Vector(p_)).to_track_quat("-Z", "Y").to_euler()
    for f_, k_ in ((1500, 0), (1516, 1), (1548, 1), (1562, 0)): l_.energy = e_ * k_; l_.keyframe_insert("energy", frame=f_)
    l_.energy = 0
lap("Christ")

# ---------------------------------------------------------------- cable car
UZ = float(T.height(np.array([T.URCA[0]]), np.array([T.URCA[1]]))[0]); SZ = float(T.height(np.array([T.SUGAR[0] + 6]), np.array([T.SUGAR[1] - 4]))[0])
TW = (24.0, 648.0, 101.0)
ST = [np.array(TW), np.array([T.URCA[0], T.URCA[1], UZ + 8.0]), np.array([T.SUGAR[0] + 6, T.SUGAR[1] - 4, SZ + 8.0])]
steel = MT.simple("br_steel", (.16, .165, .17), .4, .7); white = MT.simple("br_cabin", (.70, .70, .68), .3, coat=.6)
cg, n = A.material("br_cabinglass")                                                       # see-through, so the passengers show
A.out(n, n("MixShader", i0=n.m("ADD", .10, n.m("MULTIPLY", n("LayerWeight", Blend=.35).outputs["Fresnel"], .8), clamp=True), i1=n("BsdfTransparent", Color=(.60, .70, .70, 1)), i2=n("BsdfGlossy", Color=(.9, .95, .95, 1), Roughness=.03)))


def rope(a, b, sag, off, k=60):
    t = np.linspace(0, 1, k); d = b - a; h = A.nrm(np.array([d[1], -d[0], 0.])); p = a + d * t[:, None] + h * off; p[:, 2] -= sag * 4 * t * (1 - t); return p


cb = A.Acc()
for a, b, sag in ((ST[0], ST[1], 6.0), (ST[1], ST[2], 7.0)):
    for o in (-3.4, -2.9, 2.9, 3.4): v, f, *_ = A.tube(rope(a, b, sag, o), .034, 5); cb.add(v, f, 0)
    for o in (-3.15, 3.15): v, f, *_ = A.tube(rope(a, b, sag * 1.04, o) - [0, 0, .5], .018, 5); cb.add(v, f, 0)
cb.build("br_cables", [steel], MAIN)


def superell(rx, ry, rz, e=.42, nu=40, nv=22):
    v, f = A.sphere(nu, nv); s = lambda a, p: np.sign(a) * np.abs(a)**p
    xy = np.hypot(v[:, 0], v[:, 1]) + 1e-9; k = s(xy, e); cx, cy = s(v[:, 0] / xy, .62), s(v[:, 1] / xy, .62)
    return np.stack([cx * k * rx, cy * k * ry, s(v[:, 2], .55) * rz], 1), f


gd = A.Acc(); v, f = superell(1.6, 3.0, 1.45)                                            # the bubble cabin: 6 m, 65 people
zc = v[f].mean(1)[:, 2]; ang_ = np.arctan2(v[f].mean(1)[:, 1], v[f].mean(1)[:, 0])
win = (zc > -.55) & (zc < .95)
gd.add(v + [0, 0, -4.4], f[~win], 0); gd.add(v * [.985, .985, 1] + [0, 0, -4.4], f[win], 1)
for a in np.linspace(0, 2 * np.pi, 13)[:-1] + .2:
    d = np.array([math.cos(a), math.sin(a)]); k = min(1.6 / abs(d[0] + 1e-6), 3.0 / abs(d[1] + 1e-6)); q = np.sign(d) * np.abs(d)**.62 * np.array([1.6, 3.0]); v2, f2 = A.box((q[0], q[1], -4.2), (.07, .07, 1.7), a); gd.add(v2, f2, 0, smooth=False)
for y in (-1.5, 1.5):
    v2, f2, *_ = A.tube([(0, y, -3.0), (0, y * .5, -1.4), (0, 0, -.35)], .09, 8); gd.add(v2, f2, 2)
v2, f2 = A.box((0, 0, 0), (.75, 3.4, .35)); gd.add(v2, f2, 2, smooth=False); v2, f2 = A.box((0, 0, -2.98), (1.5, 3.4, .16)); gd.add(v2, f2, 2, smooth=False)
gsrc = bpy.data.collections.new("br_src_gondola"); gsrc.use_fake_user = True
v2, f2 = A.box((0, 0, -5.62), (2.6, 5.0, .06)); gd.add(v2, f2, 2, smooth=False); v2, f2 = A.box((0, 0, -3.08), (.5, 3.6, .04)); gd.add(v2, f2, 3, smooth=False)
gd.build("br_gondola", [white, cg, steel, A.glow_material("br_cablight", CC, (1, .90, .72), 26.0, 1.0)], gsrc)
a_ = np.linspace(0, 6.28, 15)[:-1]; px_, py_ = 1.02 * np.sign(np.cos(a_)) * np.abs(np.cos(a_))**.6, 2.2 * np.sign(np.sin(a_)) * np.abs(np.sin(a_))**.6
pp.crowd(np.stack([px_, py_, 0 * a_ - 5.58], 1).tolist(), list(zip(np.cos(a_), np.sin(a_))), "br", 79, {"stand": 4, "talk": 2, "photo": 2, "wave": 2}, 1, gsrc, name="br_ppl_cabin")


def key_loc(o, fr, loc):
    o.location = loc; o.keyframe_insert("location", frame=fr)


def cabin(name, a, b, sag, off, f_ref, t_ref, spd):
    """cabin at share t_ref of the leg in frame f_ref; runs up and back between the stations"""
    e = bpy.data.objects.new(name, None); e.instance_type = "COLLECTION"; e.instance_collection = gsrc; MAIN.objects.link(e); e.empty_display_size = 2
    d = b - a; L = np.linalg.norm(d); e.rotation_euler = (0, 0, math.atan2(d[1], d[0]) - math.pi / 2); h = A.nrm(np.array([d[1], -d[0], 0.]))
    for fr in range(1, 1802, 15):
        t = t_ref + spd * (fr - f_ref) / 30 / L; t = abs((t + 1e3 * 2) % 2.0); t = 2 - t if t > 1 else t; t = .03 + .94 * t
        p = a + d * t + h * off; p[2] -= sag * 4 * t * (1 - t); key_loc(e, fr, p + [0, 0, .12])
    return e


cabin("br_cab1", ST[0], ST[1], 6.0, 3.15, 691, .315, 8.0); cabin("br_cab2", ST[0], ST[1], 6.0, -3.15, 691, .62, -8.0)
cabin("br_cab3", ST[1], ST[2], 7.0, 3.15, 700, .45, 7.0)
stn = A.Acc(["tone", "rnd", "u"]); B = C.Boxes()
for i, (p, q) in enumerate(((ST[0], ST[1]), (ST[1], ST[0]), (ST[1], ST[2]), (ST[2], ST[1]))):
    d = q - p; an = math.atan2(d[1], d[0]); z = p[2]
    o = (p[0] - 7 * math.sin(an) * -1 - 6 * math.cos(an), p[1] - 7 * math.cos(an) - 6 * math.sin(an), z)
    o = (p[0] - 6 * math.cos(an) - 7 * math.sin(an), p[1] - 6 * math.sin(an) + 7 * math.cos(an), z)
    B.add(-4, 9, 0, 14, -9.0, -6.0, C.CONC); B.add(-4, 8, .5, 13.5, -14, -9, C.CONC); B.add(-5, 9.5, -.6, 14.6, 1.6, 2.1, C.CONC)
    for d_ in (.3, 6.8, 13.3): B.add(-3.8, 7.5, d_, d_ + .4, -6, 1.6, C.CONC)
    B.add(-4, -3.8, .3, 13.6, -6, 1.6, C.GLASS, .97, .2); B.add(-1, 3, .6, 6.8, -6, -3, C.GLASS, .97, .1)
    if i == 0: FL._c["tower"] = (o, an)
    if i == 0:                                                                          # concrete legs down to the hill
        for a_ in (-3.4, 6.0):
            for d_ in (1.2, 11.6): B.add(a_, a_ + 1.3, d_, d_ + 1.3, -52, -13.5, C.CONC, .2)
        B.add(-.4, 3.0, 4.6, 8.4, -52, -9, C.CONC, .4)
        for z_ in (-22, -31, -40): B.add(-3.4, 7.3, 1.2, 12.9, z_, z_ + .7, C.CONC, .3)
        for z_ in np.arange(-48, -14, 4.5): B.add(-.46, -.38, 5.4, 7.6, z_, z_ + 2.0, C.GLASS, .3, .3)
    B.flush(stn, o, an)
stn.build("br_stations", CITY_M, MAIN)
lap("cable car")

# ---------------------------------------------------------------- forest
can = A.link_lib("shared/tropical_canopy.blend", ["WS_CANOPY", "WS_TROPTREE", "WS_JUNGLE_FLOOR"]); pal = A.link_lib("shared/coconut_palms.blend", ["WS_PALM_COCO", "WS_PALM_COCO_LOD", "WS_PALM_JUCARA"])
FT = np.array([(f[0], f[1], f[2]) for f in FOOT])
HX, HY, hx0, hy0, hst = raster_grid(); HZ = T.height(HX, HY); gy_, gx_ = np.gradient(HZ, hst); SL = Raster(np.hypot(gx_, gy_), hx0, hy0, hst)
st_n = Raster(poly_dist(HX, HY, C._p)[0], hx0, hy0, hst)


def forest_mask(x, y, pad):
    sd = T.shore(x, y)[0]; e = T.edge_dist(x, y); r = np.hypot(x, y); z = T.height(x, y)
    m = (e > pad) & (r > 78 + pad) & (r < 1200 - pad) & (sd > 9 + pad * .4) & (SL(x, y) < 1.35 + .35 * fbm(x / 18, y / 18, 4, 90))
    m &= ~((sd < 142 - pad * .5) & (y > 548 - pad * .6) & (y < 906 + pad * .4) & (x < 0))
    m &= ~((np.hypot(x - FV[0], y - FV[1]) < 92) & (z > 8.5)) & (np.hypot(x - CX, y - CY) > 15 + pad * .55) & ~((np.hypot(x - CX, y - CY) < 44) & ((x - CX) * -.85 + (y - CY) * -.53 > .10 * np.hypot(x - CX, y - CY)))
    for p, q in ((ST[1], 16), (ST[2], 15)): m &= np.hypot(x - p[0], y - p[1]) > q + pad * .4
    for fx, fy, fr in FT: m &= np.hypot(x - fx, y - fy) > fr * .85 + pad * .55
    m &= (np.hypot(x - PX, y - PY) > 14 + pad * .5) & ~FL.no_forest(x, y, pad) & ~FL.vista_zone(x, y, pad)
    return m


g = np.random.default_rng(17)
sp = 12.3
X, Y = np.meshgrid(np.arange(-500, 500, sp), np.arange(70, 1200, sp)); X = X + (np.arange(X.shape[0])[:, None] % 2) * sp / 2
X, Y = (X + g.normal(0, 1.6, X.shape)).ravel(), (Y + g.normal(0, 1.6, Y.shape)).ravel()
k = forest_mask(X, Y, 10) & (T.edge_dist(X, Y) > 10); x, y = X[k], Y[k]          # crowns are up to 14 m wide
big = .80 + .32 * np.clip(fbm(x / 60, y / 60, 4, 91) + .4, 0, 1)
yw_, sc_, ix_ = g.uniform(0, 6.28, len(x)), big * np.interp(np.hypot(x - CX, y - CY), [18, 60], [.55, 1]), g.integers(0, 6, len(x))
def reach(o): v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", v); return float(np.hypot(v[0::3], v[1::3]).max())
rad_ = np.array([reach(o) for o in sorted(can["WS_CANOPY"].objects, key=lambda o: o.name)]); k = T.edge_dist(x, y) > rad_[ix_ % len(rad_)] * sc_ - .3; x, y, yw_, sc_, ix_ = x[k], y[k], yw_[k], sc_[k], ix_[k]; print("[br] canopy: crowns reach", rad_.round(1), "m, taken away at the edge:", int((~k).sum()))
A.scatter("br_canopy", MAIN, can["WS_CANOPY"], np.stack([x, y, T.height(x, y) - .6 - SL(x, y) * 3.4], 1), yw_, sc_, ix_)
nc = len(x)
X, Y = g.uniform(-500, 500, 26000), g.uniform(70, 1200, 26000); k = forest_mask(X, Y, 2.5) & ~forest_mask(X, Y, 9); X, Y = X[k], Y[k]
order = []; cell = {}
for i in range(len(X)):
    c_ = (int(X[i] // 5.2), int(Y[i] // 5.2))
    if c_ not in cell: cell[c_] = 1; order.append(i)
x, y = X[order], Y[order]; e = T.edge_dist(x, y)
A.scatter("br_edge_trees", MAIN, can["WS_TROPTREE"], np.stack([x, y, T.height(x, y) - .3], 1), g.uniform(0, 6.28, len(x)), np.clip(g.normal(.62, .14, len(x)), .3, .95) * np.interp(e, [3, 14], [.55, 1]), g.integers(0, 7, len(x)))
X, Y = g.uniform(-420, 420, 5200), g.uniform(90, 1190, 5200); k = forest_mask(X, Y, 5) & (g.random(5200) < .5); X, Y = X[k], Y[k]
A.scatter("br_jucara", MAIN, pal["WS_PALM_JUCARA"], np.stack([X, Y, T.height(X, Y) + 1.5], 1), g.uniform(0, 6.28, len(X)), g.uniform(1.0, 1.45, len(X)), g.integers(0, 3, len(X)))
# bromeliads, scrub in the cracks of the granite domes
X, Y = g.uniform(-330, 220, 22000), g.uniform(680, 1130, 22000); s_ = SL(X, Y); sd = T.shore(X, Y)[0]
k = (sd > 5) & (T.height(X, Y) > 9) & (s_ > .9) & (s_ < 3.6) & (g.random(22000) < sm(.05, .30, fbm(X / 14, Y / 14, 5, 92))) & (np.hypot(X - CX, Y - CY) > 13)
A.scatter("br_ledges", MAIN, can["WS_JUNGLE_FLOOR"], np.stack([X[k], Y[k], T.height(X[k], Y[k]) - .4], 1), g.uniform(0, 6.28, k.sum()), g.uniform(.35, .8, k.sum()), g.integers(0, 4, k.sum()))
a = g.uniform(0, 6.28, 2600); r = 12.5 + 40 * g.random(2600)**.7; X, Y = CX + r * np.cos(a), CY + r * np.sin(a); kq = (SL(X, Y) < 1.6) & (np.abs(np.cos(a - FACE - math.pi / 2 - .1)) < 2)
kq &= (r > 16) | (g.random(2600) < .5); X, Y, r = X[kq], Y[kq], r[kq]
A.scatter("br_summit_scrub", MAIN, can["WS_JUNGLE_FLOOR"], np.stack([X, Y, T.height(X, Y) - .5], 1), g.uniform(0, 6.28, len(X)), g.uniform(.35, .8, len(X)), g.integers(0, 4, len(X)))
kq = (r > 20) & (g.random(len(X)) < .10) & ~FL.vista_zone(X, Y, 6); X, Y = X[kq], Y[kq]
A.scatter("br_summit_trees", MAIN, can["WS_TROPTREE"], np.stack([X, Y, T.height(X, Y) - .5], 1), g.uniform(0, 6.28, len(X)), g.uniform(.35, .55, len(X)), g.integers(0, 7, len(X)))
lap(f"forest {nc} clumps, {len(x)} edge trees, {len(X)} ledge tries -> {k.sum()}")

# ---------------------------------------------------------------- beach front life
P = []
for s in np.arange(12, S1 - 4, 8.6):
    for n_ in ((-9.5, 18.7) if g.random() < .85 else (18.7,)):
        a, b = C.street(s + g.normal(0, 1.5), n_ + g.normal(0, .5)); z = ZP if n_ > 0 else float(T.height(np.array([a]), np.array([b]))[0])
        if min(math.hypot(a - p[0], b - p[1]) for p in CAMP if p[2] < 24) > 6.5: P.append((a, b, z - .05))
P = np.array(P); near = cam_d(P[:, 0], P[:, 1], P[:, 2] + 6) < 80
for nm, k, src, nv in (("br_palms", near, pal["WS_PALM_COCO"], 6), ("br_palms_far", ~near, pal["WS_PALM_COCO_LOD"], 3)):
    A.scatter(nm, MAIN, src, P[k], g.uniform(0, 6.28, k.sum()), g.uniform(.75, 1.05, k.sum()), g.integers(0, nv, k.sum()))

um_cloth = MT.simple("br_parasol", (.6, .1, .05), .8, var=[(.62, .035, .03), (.68, .52, .06), (.70, .69, .64), (.03, .13, .42), (.05, .34, .17), (.72, .28, .04), (.66, .64, .60), (.60, .05, .20)])
nt = um_cloth.node_tree; n = A.N(nt); pr = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED"); ou = next(x for x in nt.nodes if x.type == "OUTPUT_MATERIAL")
src_c = pr.inputs["Base Color"].links[0].from_socket
oi = n("ObjectInfo").outputs["Random"]; nt.links.new(oi, src_c.node.inputs[0])
seg_ = n.m("GREATER_THAN", n.m("FRACT", n.m("MULTIPLY", n.attr("rnd").outputs[2], 4.0)), .5); two = n.m("GREATER_THAN", n.m("FRACT", n.m("MULTIPLY", oi, 13.7)), .45)
cc_ = n.mix(n.m("MULTIPLY", seg_, two), src_c, (.72, .71, .66)); nt.links.new(cc_, pr.inputs["Base Color"])
n.put(ou, "Surface", n("MixShader", i0=.35, i1=pr, i2=n("BsdfTranslucent", Color=cc_)))
pole = MT.simple("br_pole", (.62, .60, .55), .5)
usrc = bpy.data.collections.new("br_src_beach"); usrc.use_fake_user = True


def umbrella(name, R_=1.05, H_=2.1, tilt=.0, chairs=2, seed=0):
    ac = A.Acc(["rnd"]); q = np.random.default_rng(seed); k = 8
    a = np.linspace(0, 2 * np.pi, k * 6 + 1); t = np.linspace(0, 1, 7)
    aa, tt = np.meshgrid(a, t, indexing="ij"); rib = 1 - .045 * np.sin(aa * k / 2 * 1)**2 * tt * 0 - .06 * np.abs(np.sin(aa * k / 2)) * tt
    r = R_ * tt * rib; z = H_ - .42 * tt**1.7 - .05 * np.abs(np.sin(aa * k / 2)) * tt**2
    P_ = np.stack([r * np.cos(aa), r * np.sin(aa), z], -1)
    ac.add(P_, _quads(len(a), len(t)), 0, rnd=(np.floor(np.clip(aa / (2 * np.pi) * k, 0, k - .01)) / k + .01).ravel())
    v, f, *_ = A.tube([(0, 0, -.3), (0, 0, H_ + .06)], .017, 6); ac.add(v, f, 1)
    for i in range(chairs):                                                         # low beach chairs
        an = q.uniform(-.5, .5) + (i - .5) * 1.3; c, s = math.cos(an), math.sin(an); o = np.array([math.sin(an) * .9 + (i - .5) * .5, -.55 + q.uniform(-.2, .2), 0]); rr = q.random()
        def tf(p): p = np.asarray(p, float); return np.stack([o[0] + p[:, 0] * c - p[:, 1] * s, o[1] + p[:, 0] * s + p[:, 1] * c, p[:, 2]], 1)
        ac.add(tf([(-.26, .30, .30), (.26, .30, .30), (.26, -.15, .20), (-.26, -.15, .20), (.26, -.62, .74), (-.26, -.62, .74)]), [[0, 1, 2, 3], [3, 2, 4, 5]], 2, smooth=False, rnd=rr)
        for sx in (-.27, .27):
            for p in ([(sx, .32, .0), (sx, .30, .30), (sx, -.15, .20), (sx, -.62, .74)], [(sx, -.40, 0), (sx, .05, .40)]): v, f, *_ = A.tube(tf(p), .011, 4); ac.add(v, f, 1)
    for i in range(q.integers(0, 3)):                                               # towels
        an = q.uniform(0, 6.28); x_, y_ = 1.4 * math.cos(an), 1.4 * math.sin(an); v, f = A.box((x_, y_, .012), (.8, 1.7, .02), an + 1.5); ac.add(v, f, 2, smooth=False, rnd=q.random())
    o = ac.build(name, [um_cloth, pole, M["fabric"]], usrc); return o


for i in range(6): umbrella(f"br_umb_{i}", g.uniform(.95, 1.25), g.uniform(1.95, 2.3), chairs=[2, 1, 3, 2, 2, 1][i], seed=i)
k = 900; s = g.uniform(10, S1 - 6, k); n_ = -g.uniform(10, 38, k); X, Y = C.street(s, n_); sd = T.shore(X, Y)[0]
dens = sm(-.25, .25, fbm(s / 24, n_ / 14, 3, 93)); kp = (sd > 12) & (g.random(k) < .30 + .7 * dens); X, Y = X[kp], Y[kp]
VB = [C.street(s_, -23.0) + (C.heading(s_),) for s_ in (88, 118, 168, 214, 262)]
def clear(X, Y, d, pts): return np.array([all(math.hypot(a - q[0], b - q[1]) > d for q in pts) for a, b in zip(X, Y)], bool)
kp = clear(X, Y, 10.5, VB); X, Y = X[kp], Y[kp]
keep, got = [], []
for i in range(len(X)):
    if all((X[i] - a)**2 + (Y[i] - b)**2 > 7.5 for a, b in got): got.append((X[i], Y[i])); keep.append(i)
X, Y = X[keep], Y[keep]; UM = np.stack([X, Y], 1); Z = T.height(X, Y)
A.scatter("br_umbrellas", MAIN, usrc, np.stack([X, Y, Z], 1), g.uniform(0, 6.28, len(X)), np.ones(len(X)), g.integers(0, 6, len(X)), g.normal(0, .09, (len(X), 2)))
hands = "countries/br/handoff.json"
pts, hd, acts = [], [], []
for a, b in UM:                                                                         # people live round the umbrellas
    for _ in range(g.integers(0, 4)): an = g.uniform(0, 6.28); r = g.uniform(1.0, 2.6); pts.append((a + r * math.cos(an), b + r * math.sin(an)))
s = g.uniform(10, S1 - 6, 420); n_ = -g.uniform(8, 47, 420); X, Y = C.street(s, n_); kp = (T.shore(X, Y)[0] > 1.0) & clear(X, Y, 10, VB); pts += list(zip(X[kp], Y[kp]))
pts = np.array(pts); kp = clear(pts[:, 0], pts[:, 1], 9.5, VB); pts = pts[kp]
LANE = (3.3, 5.2); q_ = T.shore(pts[:, 0], pts[:, 1])[0]; pts = pts[np.min([np.abs(q_ - l_) for l_ in LANE], 0) > .8]                    # two lanes on the wet sand are free: people jog there
pts = np.c_[pts, T.height(pts[:, 0], pts[:, 1])]
pp.crowd(pts.tolist(), None, "br", 73, {"lie": 5, "stand": 4.3, "talk": 3.2, "wave": 1, "cheer": .6}, "auto", NEAR, CAMP, name="br_ppl_beach")
pw = []
for i in range(130):
    a = g.uniform(S0 + 4, S1 - 40); n1 = g.uniform(-5.6, 5.6) if i < 95 else g.uniform(32.5, 39); q = np.linspace(a, min(a + g.uniform(30, 70), S1 - 4), 8); x, y = C.street(q, n1 + .4 * np.sin(q / 6)); pw.append(np.c_[x, y, 0 * x + ZP].tolist())
pp.walkers(pw, "br", 74, "walk", "auto", NEAR, CAMP, at_frame=672, name="br_ppl_walk")
pp.walkers(pw[::9], "br", 75, "run", "auto", NEAR, CAMP, at_frame=672, name="br_ppl_jog")
rn = []                                                                                 # joggers along the water really get somewhere (crowd() runs on the spot)
for i in range(26):
    q = np.linspace(0, g.uniform(36, 80), 9); q = q + g.uniform(14, S1 - 12 - q[-1]); row = []
    for s_ in q: n_ = -np.linspace(4, 75, 143); x, y = C.street(np.full(143, s_), n_); d_ = T.shore(x, y)[0]; k_ = int(np.argmin(np.abs(d_ - LANE[i % 2]))); row.append((float(x[k_]), float(y[k_]), 0.0, abs(float(d_[k_]) - LANE[i % 2])))
    if max(r[3] for r in row) < .5: rn.append([r[:3] for r in row])
pp.walkers(rn, "br", 76, "run", "auto", NEAR, CAMP, at_frame=664, ground=lambda x, y: float(T.height(np.array([x]), np.array([y]))[0]), name="br_ppl_shorejog"); print("[br] joggers on the wet sand:", len(rn))

# volleyball
vb = A.Acc(["rnd"]); vp, vh = [], []
for x, y, an in VB:
    z = float(T.height(np.array([x]), np.array([y]))[0]); c, s = math.cos(an), math.sin(an); w_ = lambda a, d, h: (x + a * c + d * s, y + a * s - d * c, z + h)
    for d in (-4.6, 4.6): v, f, *_ = A.tube([w_(0, d, -.3), w_(0, d, 2.55)], .05, 8); vb.add(v, f, 1)
    vb.add([w_(0, -4.5, 1.45), w_(0, 4.5, 1.45), w_(0, 4.5, 2.4), w_(0, -4.5, 2.4)], [[0, 1, 2, 3]], 0)
    for h in (1.45, 2.4): vb.add([w_(.01, -4.5, h - .035), w_(.01, 4.5, h - .035), w_(.01, 4.5, h + .035), w_(.01, -4.5, h + .035)], [[0, 1, 2, 3]], 2, rnd=.35)
    for a0, d0, a1, d1 in ((-8, -4, 8, -4), (-8, 4, 8, 4), (-8, -4, -8, 4), (8, -4, 8, 4)):
        q = A.nrm(np.array([d1 - d0, -(a1 - a0)]) * 1.0) * .03; vb.add([w_(a0 - q[0], d0 - q[1], .07), w_(a1 - q[0], d1 - q[1], .07), w_(a1 + q[0], d1 + q[1], .07), w_(a0 + q[0], d0 + q[1], .07)], [[0, 1, 2, 3]], 2, rnd=.02)
    v, f = A.sphere(16, 10); vb.add(v * .105 + w_(1.2, .8, 3.3), f, 1)
    for a, d in ((-6, 2), (-5, -2), (-1.3, .5), (1.2, -.6), (5, 2.2), (6, -2)): vp.append(w_(a, d, 0)); vh.append((-c * np.sign(a), -s * np.sign(a)))
vb.build("br_volley", [net, pole, M["fabric"]], MAIN)
pp.crowd(vp, vh, "br", 76, {"run": 4, "cheer": 3, "wave": 1}, "auto", NEAR, CAMP, name="br_ppl_volley")

# kiosks on the promenade edge
ki = A.Acc(["tone", "rnd", "u"]); B = C.Boxes(); ks = []
for i, s in enumerate(np.arange(38, S1 - 20, 47)):
    x, y = C.street(s, -4.2); an = C.heading(s)
    if min(math.hypot(x - p[0], y - p[1]) for p in CAMP if p[2] < 12) < 11: continue
    B.add(-3.2, 3.2, -1.6, 1.6, 0, .9, C.CONC); B.add(-3.1, 3.1, -1.5, 1.5, .9, 2.5, C.GLASS, .97, .1 + .1 * (i % 3)); B.add(-3.25, 3.25, -1.65, 1.65, .86, .95, C.FRAME, 0, .3)
    B.add(-4.6, 4.6, -2.9, 2.9, 2.75, 2.92, C.FRAME, 0, .9); B.add(-4.6, 4.6, -2.92, -2.86, 2.55, 2.98, C.FABRIC, 0, (.15, .35, .55, .75)[i % 4]); B.add(-4.6, 4.6, 2.86, 2.92, 2.55, 2.98, C.FABRIC, 0, (.15, .35, .55, .75)[i % 4])
    for a in (-4.2, 4.2):
        for d in (-2.5, 2.5): B.add(a - .05, a + .05, d - .05, d + .05, 0, 2.75, C.METAL)
    B.flush(ki, (x, y, ZP), an); ks.append((x, y, an))
ki.build("br_kiosks", CITY_M, MAIN)
P = [];
for x, y, an in ks:
    for a in (-13, -10, -7.3, 7.3, 10, 13):
        for d in (-1.2, 1.6): P.append((x + a * math.cos(an) + d * math.sin(an), y + a * math.sin(an) - d * math.cos(an), ZP))
P = np.array(P); A.scatter("br_kiosk_umbrellas", MAIN, usrc, P, g.uniform(0, 6.28, len(P)), np.full(len(P), 1.15), g.integers(0, 6, len(P)))
sp_ = [(a + g.uniform(-.8, .8), b + g.uniform(-.8, .8), c) for a, b, c in P for _ in range(2)]
pp.crowd(sp_, None, "br", 77, {"talk": 3, "stand": 3, "phone": 0} if "phone" in pp.kinds()["br"] else {"talk": 3, "stand": 3, "wave": 1}, "auto", NEAR, CAMP, name="br_ppl_kiosk")

# traffic
veh = A.link_lib("shared/vehicles.blend", ["car_compact", "car_hatch", "car_oldsedan", "car_sedan", "car_van", "car_pickup"])
cars = bpy.data.collections.new("br_src_cars"); cars.use_fake_user = True
for i, (nm, c_) in enumerate(sorted(veh.items())):
    e = bpy.data.objects.new(f"br_car_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = c_; cars.objects.link(e)
for i, (c1_, c2_) in enumerate((((.70, .69, .66), (.03, .16, .42)), ((.72, .60, .05), (.62, .10, .03)), ((.68, .68, .65), (.05, .33, .15)))): C.bus(f"br_car_z{i}", cars, c1_, c2_, i)
for i, nm in enumerate(("car_sedan", "car_compact")):          # Rio taxis: yellow with a blue belt, same mesh as the plain car
    o0 = veh[nm].objects[0]; me_ = o0.data; ar = np.zeros(len(me_.materials)); q_ = np.empty(len(me_.polygons)); w_ = np.empty(len(me_.polygons), int); me_.polygons.foreach_get("area", q_); me_.polygons.foreach_get("material_index", w_); np.add.at(ar, w_, q_); sl = [j for j in np.argsort(-ar) if "glass" not in me_.materials[j].name][0]
    e = bpy.data.objects.new(f"br_car_zz{i}", me_); e.matrix_world = o0.matrix_world.copy(); cars.objects.link(e); e.material_slots[sl].link = "OBJECT"; m_, n_ = A.material(f"br_taxi_{i}"); zz_ = n_("SeparateXYZ", Vector=n_("TexCoord").outputs["Object"]).outputs[2]; belt = n_.m("MULTIPLY", n_.m("GREATER_THAN", zz_, .62), n_.m("LESS_THAN", zz_, .80)); p_ = n_("BsdfPrincipled", Base_Color=n_.mix(belt, (.80, .52, .02), (.02, .07, .34)), Roughness=.35); p_.inputs["Coat Weight"].default_value = 1.0; A.out(n_, p_); e.material_slots[sl].material = m_
    print("[br] taxi", nm, "paint slot", me_.materials[sl].name, "areas", ar.round(1))
s = np.linspace(S0, S1, 200); x, y = C.street(s, 0 * s); line = np.c_[x, y, 0 * x + ZR]
s0, lp, of, ty_ = [], [], [], []
for ln, dr in ((11.0, -2), (14.6, -3), (22.6, 2), (25.8, 3), (28.9, 0)):
    q = 0.0
    while q < S1 - S0 - 12:
        bus = dr != 0 and g.random() < (.30 if ln in (11.0, 25.8) else .04); q += g.uniform(5.2, 6.0) if dr == 0 else g.exponential(11) + 7.5 + 5 * bus
        s0.append(q); lp.append(dr if dr else 1e-7); of.append(ln); ty_.append(len(veh) + int(g.integers(3)) if bus else len(veh) + 3 + int(g.integers(2)) if g.random() < .28 else int(g.integers(len(veh)))); q += 5 * bus
ls_ = bpy.data.collections.new("br_src_carlights"); ls_.use_fake_user = True; A.car_lights("br_cl_0", CC, ls_); A.car_lights("br_cl_1", CC, ls_, 6.06, .92, .85)
kl = np.array([abs(v) > .5 for v in lp]); A.traffic("br_traffic_lights", MAIN, ls_, line, np.array(s0)[kl], np.array(lp)[kl], np.array(of)[kl], ((np.array(ty_)[kl] >= len(veh)) & (np.array(ty_)[kl] < len(veh) + 3)).astype(int))
A.traffic("br_traffic", MAIN, cars, line, s0, lp, of, ty_)
lap(f"beach front: {len(UM)} umbrellas, {len(pts)} beach people, {len(s0)} cars")

# ---------------------------------------------------------------- under water
cor = A.append_src("countries/br/src/corals.blend", None)
csrc = bpy.data.collections.new("br_src_corals"); csrc.use_fake_user = True
names = sorted(k for k in cor if k.startswith("cor_"))
for k in names:
    for o in cor[k].objects:
        csrc.objects.link(o)
        for m in o.data.materials: MT.underwater_copy(m, 1.0, 1.25)
g = np.random.default_rng(23)
RK = bpy.data.collections.new("br_src_reefrock"); RK.use_fake_user = True
nrk = A.scan_rocks(["coast_rocks_05", "boulder_01", "rock_moss_set_01"], RK, MT.reef_rock(), 9000, "br_reefrock")
fly = lambda x, y: poly_dist(x, y, T.FLY)[0]
kr = 2600; X, Y = g.uniform(-345, -195, kr), g.uniform(575, 860, kr); sd = T.shore(X, Y)[0]; fd = fly(X, Y); Z = T.height(X, Y)
kp = (sd < -30) & (T.edge_dist(X, Y) > 3.2) & (fd > 5.5) & (g.random(kr) < .10 + .9 * np.clip(T.reef_mask(X, Y) * 1.3, 0, 1) * np.interp(fd, [5, 9, 30, 60], [.4, 1, .7, .35])) & (Z < -6)
X, Y, Z, fd = X[kp], Y[kp], Z[kp], fd[kp]; S_ = np.clip(g.lognormal(.75, .55, len(X)), .8, 6.5) * np.interp(fd, [5, 14], [.55, 1])
A.scatter("br_reef_rocks", NEAR, RK, np.stack([X, Y, Z - S_ * .16], 1), g.uniform(0, 6.28, len(X)), np.stack([S_, S_, S_ * g.uniform(.7, 1.25, len(X))], 1), g.integers(0, nrk, len(X)), g.normal(0, .3, (len(X), 2)))
RP = np.stack([X, Y, Z, S_], 1)
k = 64000
X, Y = g.uniform(-345, -195, k), g.uniform(575, 860, k); sd = T.shore(X, Y)[0]; fd = fly(X, Y); rm = np.clip(T.reef_mask(X, Y), 0, 1) * np.interp(fd, [2, 8, 30, 55], [.5, 1.3, .8, .35]); Z = T.height(X, Y)
kp = (sd < -30) & (T.edge_dist(X, Y) > 2.6) & (g.random(k) < np.clip(rm * 1.5 - .12, 0, 1)) & (Z < -4.5); X, Y, Z = X[kp], Y[kp], Z[kp]
idx = g.choice(len(names), len(X), p=np.array([{"cor_blue": .10, "cor_brain": .16, "cor_branch": .20, "cor_dome": .18, "cor_fan": .16, "cor_finger": .12, "cor_tree": .08}[q] for q in names]))
A.scatter("br_corals", NEAR, csrc, np.stack([X, Y, Z - .08], 1), g.uniform(0, 6.28, len(X)), np.clip(g.lognormal(-.10, .50, len(X)), .3, 3.0), idx, g.normal(0, .18, (len(X), 2)))
lf = A.append_src("countries/br/src/life.blend", ["sardine", "fish", "turtle", "surfboard"])
fsrc = bpy.data.collections.new("br_src_fish"); fsrc.use_fake_user = True
sar, fsh = lf["sardine"].objects["sardine"], lf["fish"].objects["fish"]
fish2 = [sar]
MT.underwater_copy(sar.data.materials[0], 1.3, 1.6, hue=False); sar.data.materials[0].node_tree.nodes
fsrc.objects.link(sar)
BALL = np.array([-243., 681., -13.5])
nfish = 0
for i in range(9):                                                                     # nested shells turning at different speeds: the bait ball
    R_ = 2.0 + i * .60; k = int(60 * R_**1.35 * (1.0 if not FAST else .8)); u = g.uniform(-.96, .96, k); a = g.uniform(0, 6.28, k)
    rr = np.sqrt(1 - u**2) * R_ * g.normal(1, .05, k); p = np.stack([rr * np.cos(a), rr * np.sin(a), u * R_ * .78], 1)
    dr = 1 if i % 4 else 1
    o = A.scatter(f"br_ball_{i}", NEAR, fsrc, p, a + (0 if dr > 0 else math.pi) + g.normal(0, .12, k), g.uniform(.34, .50, k), None, np.stack([g.normal(0, .15, k), g.normal(0, .15, k)], 1))
    o.location = BALL; tl = g.normal(0, .16, 2); o.rotation_euler = (tl[0], tl[1], 0); o.keyframe_insert("rotation_euler", frame=1)
    o.rotation_euler = (tl[0], tl[1], 2 * math.pi * dr * [9, 8, 7, 6, 5, 5, 4, 4, 3][i]); o.keyframe_insert("rotation_euler", frame=1801)
    for fc in o.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for kp_ in fc.keyframe_points: kp_.interpolation = "LINEAR"
    nfish += k
# reef fish: small coloured shoals drifting over the coral
rfs = bpy.data.collections.new("br_src_reeffish"); rfs.use_fake_user = True
rfs.objects.link(fsh); MT.underwater_copy(fsh.data.materials[0], 1.3, 1.5, hue=True)
P, yw, sc = [], [], []
for _ in range(46):
    x, y = g.uniform(-325, -205), g.uniform(590, 800); sd = float(T.shore(np.array([x]), np.array([y]))[0][0])
    if sd > -38 or T.edge_dist(x, y) < 3: continue
    z = float(T.height(np.array([x]), np.array([y]))[0]) + g.uniform(1.5, 7); k = g.integers(8, 34); d = g.uniform(0, 6.28); s = g.uniform(.16, .42)
    if z > -4: continue
    q = g.normal(0, 1, (k, 3)) * [1.8, 1.8, .7] * (1 + s * 2); P.append(q + [x, y, z]); yw.append(d + g.normal(0, .25, k)); sc.append(np.full(k, s) * g.uniform(.8, 1.2, k))
P, yw, sc = np.concatenate(P), np.concatenate(yw), np.concatenate(sc); kp = T.edge_dist(P[:, 0], P[:, 1]) > 1.0
A.scatter("br_reef_fish", NEAR, rfs, P[kp], yw[kp], sc[kp])


def nla_loop(ob, repeat=30, scale=1.0):
    ad = ob.animation_data
    if not ad or not ad.action: return
    act, sl = ad.action, ad.action_slot
    ad.action = None
    st = ad.nla_tracks.new().strips.new("loop", 1, act)
    if hasattr(st, "action_slot"): st.action_slot = sl
    st.repeat, st.scale = repeat, scale


turt = bpy.data.collections.new("br_src_turtle"); turt.use_fake_user = True
for o in list(lf["turtle"].objects):
    if o.name.startswith("Icosphere"): continue
    turt.objects.link(o); nla_loop(o, 20)
    if o.type == "MESH":
        for m in o.data.materials: MT.underwater_copy(m, 1.25, 1.35, hue=False)
for i, (p, h, s) in enumerate((((-254.2, 659.8, -18.4), 40, 1.9), ((-262, 706, -11), 200, 1.7), ((-228, 690, -13), 20, 1.6))):
    e = bpy.data.objects.new(f"br_turtle_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = turt; NEAR.objects.link(e); e.scale = (s,) * 3
    d = np.array([-math.sin(math.radians(h)), math.cos(math.radians(h)), .06]); e.rotation_euler = (math.radians(6), math.radians(-14), math.radians(h))
    for f in (601, 676): key_loc(e, f, np.array(p) + d * .9 * (f - 622) / 30)
    for fc in e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        fc.extrapolation = "CONSTANT"
        for kp_ in fc.keyframe_points: kp_.interpolation = "LINEAR"

# light shafts: soft ribbons along the refracted sun, brightest near the surface
sh, n = A.material("br_shaft")
u_, l_, r_ = n.attr("u").outputs[2], n.attr("l").outputs[2], n.attr("rnd").outputs[2]
t = n.m("DIVIDE", frame_value(n), 30.0)
fl_ = n("TexNoise", {"noise_dimensions": "2D"}, Vector=n("CombineXYZ", X=n.m("ADD", n.m("MULTIPLY", u_, 1.3), n.m("MULTIPLY", r_, 91.0)), Y=n.m("MULTIPLY", t, .28), Z=0.0).outputs[0], Scale=1.6, Detail=3, Roughness=.6)
sf = n.m("MULTIPLY", n.m("POWER", n.m("SUBTRACT", 1.0, n.m("MULTIPLY", u_, u_)), 2.0), n.rng(fl_, .38, .72))
sf = n.m("MULTIPLY", sf, n.m("MULTIPLY", n.m("EXPONENT", n.m("MULTIPLY", l_, -.055)), n.rng(l_, 0, 2.0)))
fc_ = n.m("SUBTRACT", 1.0, n("LayerWeight", Blend=.5).outputs["Facing"])
sf = n.m("MULTIPLY", sf, n.rng(fc_, .08, .55))
A.out(n, n("AddShader", i0=n("BsdfTransparent"), i1=n("Emission", Color=(.42, .95, 1.0, 1), Strength=n.m("MULTIPLY", sf, n.m("MULTIPLY", A.day_value(n, CC, 0.0), .16)))))
sa_ = A.Acc(["u", "l", "rnd"]); h_ = math.cos(math.radians(MT.SUN[1])) / 1.333; sun_dn = np.array([-math.sin(math.radians(MT.SUN[0])) * h_, -math.cos(math.radians(MT.SUN[0])) * h_, -math.sqrt(1 - h_ * h_)])          # refracted sun
for i in range(150):
    x, y = g.uniform(-345, -200), g.uniform(585, 800); sd = float(T.shore(np.array([x]), np.array([y]))[0][0])
    if sd > -34 or T.edge_dist(x, y) < 2: continue
    L_ = g.uniform(16, 40); w = g.uniform(.5, 2.6); az = g.uniform(0, 6.28); sd_ = np.cross(sun_dn, [math.cos(az), math.sin(az), 0]); sd_ = A.nrm(sd_)
    l = np.linspace(0, L_, 14); uu = np.linspace(-1, 1, 7); ll, qq = np.meshgrid(l, uu, indexing="ij"); p = np.array([x, y, -.7]) + ll[..., None] * sun_dn + (qq * w * (1 + ll * .03))[..., None] * sd_
    m_ = T.edge_dist(p[..., 0], p[..., 1]) > .6; q = _quads(14, 7); q = q[m_.ravel()[q].all(1)]
    if len(q): sa_.add(p, q, 0, u=qq.ravel(), l=ll.ravel(), rnd=g.random())
so = sa_.build("br_shafts", [sh], NEAR); so.visible_shadow = False; so.visible_diffuse = False; so.visible_glossy = False
# marine snow
sn_, n = A.material("br_snow"); A.out(n, n("Emission", Color=(.45, .85, .9, 1), Strength=n.m("MULTIPLY", A.day_value(n, CC), .45)))
v, f = A.sphere(5, 3); dot = A.Acc().add(v * .5, f); dsrc = bpy.data.collections.new("br_src_dot"); dsrc.use_fake_user = True; dot.build("br_dot", [sn_], dsrc)
k = 5000; X, Y, Z = g.uniform(-330, -205, k), g.uniform(600, 740, k), -g.uniform(.8, 32, k); kp = (T.edge_dist(X, Y) > .5) & (Z > T.height(X, Y) + .3)
o = A.scatter("br_marine_snow", NEAR, dsrc, np.stack([X, Y, Z], 1)[kp], 0 * X[kp], g.uniform(.006, .022, kp.sum())); o.visible_shadow = False
lap(f"under water: {len(RP)} rocks, {len(idx)} corals, {nfish} ball fish, {len(P)} reef fish")

# ---------------------------------------------------------------- surfers, boats, birds
brd = lf["surfboard"].objects["surfboard"]; bsrc = bpy.data.collections.new("br_src_board"); bsrc.use_fake_user = True; bsrc.objects.link(brd)
nrm_w = np.array(T.shore(np.array([-213.]), np.array([690.]))[2:4]).ravel()
def surfer(name, p, travel, person, act, lean, f_ref=641, v=7.5):
    e = bpy.data.objects.new(name, None); NEAR.objects.link(e); h = math.atan2(-travel[0], travel[1]); e.rotation_euler = (0, lean, h)
    b = bpy.data.objects.new(name + "_board", None); b.instance_type = "COLLECTION"; b.instance_collection = bsrc; NEAR.objects.link(b); b.parent = e; b.rotation_euler = (-math.pi / 2, 0, 0); b.scale = (1.05,) * 3; b.location = (0, 0, .04)
    q = SF.rider(name + "_rider", person, act, NEAR, phase=31.0 * (act or 0), mirror=act == 2); q.parent = e; q.location = (0, 0, .085); q.rotation_euler = (0, 0, -math.pi / 2 if act == 2 else math.pi / 2)
    for f in (f_ref - 60, f_ref, f_ref + 60): key_loc(e, f, np.array(p) + np.array([travel[0], travel[1], 0]) * v * (f - f_ref) / 30)
    return e
tr = A.nrm(np.array([.34, .94, 0.]))
bpy.context.scene.frame_set(641); bpy.context.view_layer.update()
_ev = bpy.data.objects["br_sea"].evaluated_get(bpy.context.evaluated_depsgraph_get()); _me = _ev.data; _v = np.empty(len(_me.vertices) * 3, np.float32); _me.vertices.foreach_get("co", _v); _v = _v.reshape(-1, 3)
def on_face(y, share):
    """point on the front face of the wave at local y, `share` of the way up to the crest"""
    k = (np.abs(_v[:, 1] - y) < .5) & (_v[:, 0] > -232) & (_v[:, 0] < -196) & (_v[:, 2] > -2); q = _v[k]; q = q[np.argsort(q[:, 0])]
    c = q[np.argmax(q[:, 2])]; f = q[(q[:, 0] > c[0]) & (q[:, 2] < c[2] * share)]; p = f[np.argmin(f[:, 0])]; print(f"[br] wave at y {y}: crest {c.round(1)}, rider {p.round(1)}"); return p
def open_face(y0, share):
    """first place from y0 on where the lip does not hang over the rider"""
    for y in np.arange(y0, 716, .75):
        p = on_face(y, share); lid = (np.abs(_v[:, 1] - y) < .8) & (np.abs(_v[:, 0] - p[0]) < 1.0) & (_v[:, 2] > p[2] + .9) & (_v[:, 2] < p[2] + 3.4)
        if not lid.any(): break
    return y, p
y_, p = open_face(700., .50); surfer("br_surf1", (p[0] + .1, y_, p[2] - .06), tr, "br_trunks", 1, -.26)
y_ = max(717., y_ + 9); p = on_face(y_, .50); surfer("br_surf2", (p[0] + .1, y_, p[2] - .06), tr, "br_trunks", 2, -.22)
bo = A.link_lib("shared/boats.blend", ["boat_sloop", "boat_lugger", "boat_skiff", "boat_fisher_blue", "boat_cruiser", "boat_express"])
def inst(name, c_, loc, rz, coll=MAIN, s=1.0):
    e = bpy.data.objects.new(name, None); e.instance_type = "COLLECTION"; e.instance_collection = c_; coll.objects.link(e); e.location = loc; e.rotation_euler = (0, 0, rz); e.scale = (s,) * 3; return e
g = np.random.default_rng(31); k = 0; BL_ = []
for _ in range(600):
    x, y = g.uniform(-420, -20), g.uniform(820, 1185); sd = float(T.shore(np.array([x]), np.array([y]))[0][0])
    if sd > -16 or T.edge_dist(x, y) < 12 or math.hypot(x, y) > 1185 or k >= 30: continue
    nm = ["boat_sloop", "boat_sloop", "boat_fisher_blue", "boat_skiff", "boat_lugger", "boat_cruiser", "boat_express"][g.integers(7)]; inst(f"br_boat_{k}", bo[nm], (x, y, 0), .9 + g.normal(0, .35)); k += 1; BL_.append((x, y, 3.2)); BL_.append((x + .8, y - .5, 1.7))
A.dots("br_boat_lights", CC, MAIN, BL_, .13, [(1, .74, .42), (1, .86, .66), (.25, 1, .35), (1, .12, .05)], 90.0)
bi = A.link_lib("shared/birds.blend", ["FLOCK_MACAWS", "FLOCK_GULLS", "FLOCK_VULTURES"])
inst("br_macaws", bi["FLOCK_MACAWS"], (20, 764, 78), .4, NEAR); inst("br_macaws2", bi["FLOCK_MACAWS"], (206, 694, 78), 1.2, NEAR); inst("br_gulls", bi["FLOCK_GULLS"], (-190, 720, 6), 0, NEAR); inst("br_vultures", bi["FLOCK_VULTURES"], (60, 840, 60), 0, MAIN)
for i, s_ in enumerate(np.linspace(S0 + 24, S1 - 30, 7)):                                      # the beach is lit at night by floodlights on tall masts, as in the real Copacabana
    a_, b_ = C.street(s_, 3.0), C.street(s_, -46.0); A.night_lamp(f"br_beach_flood_{i}", CC, MAIN, (*a_, 24.0), (*b_, 0.0), 26000, (1, .80, .52), 125, .5)
    v_, f_, *_ = A.tube([(*a_, 3.0), (*a_, 24.2)], .13, 8); A.Acc().add(v_, f_).build(f"br_beach_mast_{i}", [M["metal"]], MAIN); A.dots(f"br_beach_mast_lamp_{i}", CC, MAIN, [(a_[0] + q_ * .5, a_[1], 24.3) for q_ in (-1, 0, 1)], .26, (1, .86, .62), 60.0)
lap("surf, boats, birds")

gl = C.glider("br_src_glider")
for i, (cx_, cy_, z_, R_, ph) in enumerate(((193, 738, 86, 44, 7.2), (150, 660, 74, 30, 30), (240, 800, 125, 60, 140))):       # each one flies a slow circle, two turns per film
    e = bpy.data.objects.new(f"br_glider_{i}", None); NEAR.objects.link(e); e.location = (cx_, cy_, z_); e.empty_display_size = 2
    for fr, k_ in ((1, 0), (1801, 2)): e.rotation_euler = (0, 0, math.radians(ph) + 2 * math.pi * k_); e.keyframe_insert("rotation_euler", frame=fr)
    for fc in e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for kp_ in fc.keyframe_points: kp_.interpolation = "LINEAR"
    o = bpy.data.objects.new(f"br_glider_{i}_g", None); o.instance_type = "COLLECTION"; o.instance_collection = gl; NEAR.objects.link(o); o.parent = e; o.location = (R_, 0, 0); o.rotation_euler = (0, math.radians(-17), 0)
bad_ = FL.everything(globals()) + FC.run(globals()); lap("finds in the faces")
cam = P3.blender_camera("br_cam", *([Q[0], Q[1]] + [Q[3], Q[4], Q[5]]))
print(P3.report(Q[0], Q[1], Q[2], T.height))
bpy.context.scene.camera = cam
for m_ in bpy.data.materials:                                                           # painted light must not be sampled as lamps: slower and noisier
    if m_.library is None: m_.cycles.emission_sampling = "NONE"
tri = sum(len(o.data.polygons) and sum(p.loop_total - 2 for p in ()) or len(o.data.polygons) * 2 for o in bpy.data.objects if o.type == "MESH" and o.library is None)
lap(f"local unique tris about {tri / 1e6:.2f}M, points {sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH' and o.modifiers and not len(o.data.polygons))}")
import a3_still; bpy.context.scene.frame_set(690); a3_still.finish(CC, keep=("br_tr", "br_sea", "br_ppl_lagoa", "br_flock", "br_vultures", "br_cab"), log=lap)          # no clock where nobody sees it move
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "br.blend"), compress=True)
lap("saved")
if True: pass; nom = sorted({o.name for o in bpy.data.objects if o.library is None and o.type == "MESH" and len(o.data.polygons) and (not o.material_slots or any(s.material is None for s in o.material_slots))}); print("[br] objects without a material:", len(nom), nom[:20], flush=True)
