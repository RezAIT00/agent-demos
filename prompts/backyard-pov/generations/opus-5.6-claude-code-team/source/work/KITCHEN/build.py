"""KITCHEN: builds everything -> publish/KITCHEN.blend (or --out path).  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/KITCHEN/build.py"""
import bpy, os, sys, math, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "core"))
import kit; from kit import *; from parts import *; from mats import *; import layout as L
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0; sc = bpy.context.scene; top = bpy.data.collections.new("KITCHEN"); sc.collection.children.link(top); kit.COL["c"] = top
BK = T(L.KITCHEN["back_run_x"][0], L.ROOM["y1"], 0)                                         # back run: local x right, -y to the front
RT = Matrix(((0, 1, 0, L.ROOM["x1"]), (-1, 0, 0, L.ROOM["y1"]), (0, 0, 1, 0), (0, 0, 0, 1)))  # right run: local x -> world -Y, -y -> world -X
TH = .038; FD = -.60; UD = -.305; U0, U1 = 1.45, 2.21
# ---- materials
OAK = oak("oak", "oak_veneer_01", 1.83, 0, (1., .89, .70), .94, 1.0, tex2=("oak_veneer_05", 1.7, 90, (.93, .83, .58))); OAKH = OAK
OAKIN = plain("cab_inside", (.09, .06, .04), .8); KICK = plain("kick", (.045, .038, .033), .6, nsc=14, var=.4); LAM = laminate(); TILE = tile(); GROUT = grout()
KNOB = steel("knob", (.46, .38, .25), .18, .42, (1, 1, 1)); CHROME = steel("chrome", (.80, .80, .81), .05, .16, (1, 1, 1), True, lime=(3.05, -.275, .92)); SINK = steel("sink", (.60, .595, .575), .20, .40, (1, 40, 1), True, lime=(2.855, -.5, .73)); ALU = steel("alu", (.62, .62, .62), .3, .5)
WHITE = enamel("fridge_white", (.80, .79, .755), .10); RANGE = enamel("range_white", (.80, .785, .74), 0, True); HOODM = enamel("hood", (.74, .70, .60), 0, True, False); BLACK = plain("black_plastic", (.018, .018, .019), .42, var=.3); BLACKG = plain("oven_glass", (.012, .012, .013), .06, var=.3, spec=.6); GREYP = plain("grey_plastic", (.34, .35, .35), .45); WHITEP = plain("white_plastic", (.74, .73, .69), .38)
COIL = plain("coil", (.035, .032, .032), .55, .5, .4, 40); DRIP = steel("drip_pan", (.42, .36, .29), .22, .5, (1, 1, 1)); GASK = plain("gasket", (.10, .095, .09), .7)
STAINW = oak("walnut_stain", "oak_veneer_05", 1.0, 90, (.36, .20, .115), 1.1, .95, .26, .46, knob=False); TABLEM = oak("table_top", "oak_veneer_05", 1.0, 90, (.80, .56, .36), 1.1, 1., .22, .46, knob=False); PAPERM = plain("paper_white", (.80, .79, .76), .85, var=.03, nsc=30)
GL = thinglass(); GREEN = thinglass("green_glass", (.30, .52, .22), .1); AMBER = thinglass("oil_glass", (.62, .52, .12), .25); RG = realglass("glass"); WATER = realglass("water", 1.33, (.985, .995, 1.), .95)
sys.path.insert(0, os.path.join(ROOT, "work", "PROPS")); import grime      # shared scanned smudges, scratches and dust (PROPS)
grime.dress(TABLEM, dust=.12, smudge=.5, scratch=.45, breakup=.25, seed=1.); grime.dress(LAM, smudge=.45, scratch=.3, seed=2.); grime.dress(WHITE, smudge=.4, scratch=.1, seed=3.); grime.dress(RANGE, smudge=.35, seed=4.)
grime.dress(OAK, smudge=.3, breakup=.3, seed=5.); grime.dress(STAINW, dust=.15, smudge=.35, scratch=.25, seed=6.); grime.dress(BLACK, dust=.25, smudge=.4, seed=7.); grime.dress(BLACKG, dust=.1, smudge=.55, seed=8.)
def imgm(n, rough=.75, **k): return tex(n, A + n + ".jpg", rough, uv=True, dirt=.05, **k)
# ---- scans
LIB = {}
with bpy.data.libraries.load(ROOT + "/work/KITCHEN/lib.blend", link=False) as (s_, d_): d_.objects = s_.objects
for o in d_.objects: LIB[o.name] = o.data
CER = dict(rough=.16, spec=.5, coat=.0, dirt=.04)
GM = {k: tex("gso_" + k, A + f"gso_{k}.jpg", **CER) for k in "bowl_yel butter bowl_clay mug_green mug_red mug_white mug_yel plate_red plate_sq plate_turq bowl_bead bowl_turq bowl_big jug casserole bowl_akita pot_red teapot crock".split()}
GM["bowl_clay"] = tex("gso_bowl_clay", A + "gso_bowl_clay.jpg", .38, val=1.05); GM["toaster"] = tex("gso_toaster", A + "gso_toaster.jpg", .4, metalmask=(.22, .42, .24)); GM["coffee"] = tex("gso_coffee", A + "gso_coffee.jpg", .34, metalmask=(.30, .48, .26)); GM["knives"] = tex("gso_knives", A + "gso_knives.jpg", .45, metalmask=(.5, .7, .25)); GM["fpan"] = tex("gso_fpan", A + "gso_fpan.jpg", **CER); GM["pan8"] = tex("gso_pan8", A + "gso_pan8.jpg", .35, val=.9)
GM["bundt"] = tex("gso_bundt", A + "gso_bundt.jpg", .4); GM["sponge"] = tex("gso_sponge", A + "gso_sponge.jpg", .9, sat=.0, val=1.25, col=(1., .80, .22)); GM["bowl_plast"] = tex("gso_bowl_plast", A + "gso_bowl_plast.jpg", .35, sat=.8, val=.9); GM["bin"] = tex("gso_bin", A + "gso_bin.jpg", .5); GM["towel_blue"] = tex("gso_towel_blue", A + "gso_towel_blue.jpg", .95, .1, .2); GM["towel_green"] = tex("gso_towel_green", A + "gso_towel_green.jpg", .95, .1, .2)
def fiximg():
    for im in bpy.data.images:
        if im.source != "FILE" or im.name.startswith("KITCHEN_"): continue
        im.name = "KITCHEN_" + im.name
def put(name, M, mat=None, sc_=1, tag=""):
    me = LIB[name]
    if mat is None and name in GM: mat = GM[name]
    if mat: me.materials.clear(); me.materials.append(mat)
    o = bpy.data.objects.new(f"KITCHEN_{name}{tag}", me); o.matrix_world = M @ S(sc_); top.objects.link(o); return o
def onR(x, z, y=0, a=0): return T(x, y, z) @ RZ(a)
# ================= CABINETS =================
def rectloop(w, h, i, y): return [(i, y, i), (w - i, y, i), (w - i, y, h - i), (i, y, h - i)]
def door(mb, M, x0, z0, w, h, knob="R", kz="top", ajar=0., wood=None, knobs=True, sw=.056):
    wood = wood or OAK; g = R.uniform; hx = 0 if knob == "R" else w
    D = M @ T(x0 + g(-.0008, .0008), -.0012, z0 + g(-.0016, .0016)) @ T(hx, 0, 0) @ RZ((-1 if knob == "R" else 1) * (ajar + abs(g(0, .35)))) @ T(-hx, 0, 0) @ RY(g(-.16, .16)) @ RX(g(-.12, .12))
    kx = w - .030 if knob == "R" else .030; kzv = h - .055 if kz == "top" else .055; kp = (kx, 0, kzv); t = R.random()
    b = lambda lo, hi, gr: mb.box(lo, hi, wood, D, .0022, 2, gr, kp, min(1, max(0, t + g(-.2, .2))))
    b((0, -.019, 0), (sw, 0, h), "z"); b((w - sw, -.019, 0), (w, 0, h), "z"); b((sw, -.0187, 0), (w - sw, 0, sw), "x"); b((sw, -.0187, h - sw), (w - sw, 0, h), "x")
    rg = [rectloop(w, h, sw - .001, -.0172), rectloop(w, h, sw + .003, -.0160), rectloop(w, h, sw + .008, -.0095), rectloop(w, h, sw + .012, -.0085), rectloop(w, h, sw + .042, -.0150), rectloop(w, h, sw + .0425, -.0168)]
    v = [p for r in rg for p in r]; f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(len(rg) - 1) for j in range(4)] + [tuple(range(len(v) - 4, len(v)))]
    ou, ov = g(0, 3), g(0, 3); mb.add(v, f, [[(v[a][0] + ou, v[a][2] + ov) for a in q] for q in f], wood, D, False, kp, min(1, max(0, t + g(-.25, .25))))
    if knobs: mknob(mb, D @ T(kx, -.019, kzv))
    for hz in (.07, h - .07): mb.box((hx - .004, -.012, hz - .025), (hx + .004, .0005, hz + .025), KNOB, D, .001, 1)
def mknob(mb, M): mb.lathe([(.0085, 0), (.0085, .0025), (.0055, .005), (.0055, .013), (.0125, .017), (.0158, .0215), (.0155, .0255), (.011, .0285), (0, .0292)], KNOB, M @ RZ(R.uniform(0, 360)) @ RX(90 + R.uniform(-2, 2)), 18)
def drawer(mb, M, x0, z0, w, h, n=1, out=0., wood=None):
    g = R.uniform; D = M @ T(x0 + g(-.0012, .0012), -.0012 - out, z0 + g(-.0012, .0012)) @ RY(g(-.2, .2)) @ RZ(g(-.15, .15)); kp = (w / 2, 0, h / 2)
    mb.box((0, -.013, 0), (w, 0, h), wood or OAK, D, .002, 2, "x", kp); mb.box((.009, -.0195, .009), (w - .009, -.012, h - .009), wood or OAK, D, .005, 3, "x", kp)
    for q in ([w / 2] if n == 1 else [w * .24, w * .76]): mknob(mb, D @ T(q, -.0195, h / 2))
    if out > .003: mb.box((.02, .001, .01), (w - .02, out + .01, h - .02), OAKIN, D, 0)
def frame(mb, M, x0, x1, z0, z1, fy, mids=(), rails=()):
    """face frame + dark inside"""
    s_ = .038
    for a in [x0, x1 - s_] + [m - s_ / 2 for m in mids]: mb.box((a, fy, z0), (a + s_, fy + .019, z1), OAK, M, .001, 1, "z")
    for a, h in [(z0, .034), (z1 - .034, .034)] + [(r - .017, .034) for r in rails]: mb.box((x0 + s_, fy + .0004, a), (x1 - s_, fy + .019, a + h), OAK, M, .001, 1, "x")
    mb.box((x0 + .01, fy + .021, z0 + .01), (x1 - .01, fy + .03, z1 - .01), OAKIN, M, 0)
B0, B1 = .100, CT - TH; OV = .013
base = MB("base_cabinets")
def bdoor(M, a, b, z0, z1, **k): door(base, M @ T(0, FD, 0), a, z0, b - a, z1 - z0, **k)
def bdraw(M, a, b, z0, z1, **k): drawer(base, M @ T(0, FD, 0), a, z0, b - a, z1 - z0, **k)
DZ = .708   # rail between drawer and door
# back run
base.box((0, FD, B0), (.018, 0, B1), OAK, BK, .0015, 2, "z"); base.box((0, FD + .075, 0), (.018, 0, B0), OAK, BK, .001, 1, "z")
frame(base, BK, .018, .42, B0, B1, FD, (), (.695, .52, .33)); 
for z0, z1, o in ((.712, .853, .0), (.537, .679, .007), (.349, .503, 0), (.120, .314, 0)): bdraw(BK, .040, .400, z0, z1, out=o)
frame(base, BK, .42, .84, B0, B1, FD, (), (DZ,)); bdraw(BK, .445, .815, .724, .853); bdoor(BK, .445, .815, .120, .692, knob="L")
frame(base, BK, .84, 1.76, B0, B1, FD, (1.30,), (DZ,)); drawer(base, BK @ T(0, FD, 0), .865, .724, .43, .129, n=0 or 1); drawer(base, BK @ T(0, FD, 0), 1.306, .724, .43, .129)
bdoor(BK, .865, 1.296, .120, .692, knob="R", ajar=.5); bdoor(BK, 1.304, 1.735, .120, .692, knob="L", ajar=2.6)
frame(base, BK, 1.76, 2.05, B0, B1, FD, (), (DZ,)); bdraw(BK, 1.785, 2.02, .724, .853); bdoor(BK, 1.785, 2.02, .120, .692, knob="L")
# right run
frame(base, RT, .60, 1.16, B0, B1, FD, (.69,), (DZ,)); bdraw(RT, .715, 1.137, .724, .853); bdoor(RT, .715, 1.137, .120, .692, knob="R")
frame(base, RT, 1.92, 2.83, B0, B1, FD, (2.375,), (DZ,)); bdraw(RT, 1.945, 2.366, .724, .853, out=.011); bdraw(RT, 2.384, 2.805, .724, .853); bdoor(RT, 1.945, 2.371, .120, .692, knob="R"); bdoor(RT, 2.379, 2.805, .120, .692, knob="L", ajar=.9)
frame(base, RT, 2.83, 3.54, B0, B1, FD, (), (DZ,)); bdraw(RT, 2.855, 3.515, .724, .853, n=2); bdoor(RT, 2.855, 3.181, .120, .692, knob="R"); bdoor(RT, 3.189, 3.515, .120, .692, knob="L", ajar=.4)
for a, b in ((1.160, 1.148), (1.92, 1.932), (3.54, 3.522)): base.box((min(a, b), FD + .002, 0), (max(a, b), 0, B1), OAK, RT, .001, 1, "z")
for M, a, b in ((BK, .018, 2.13), (RT, .52, 1.15), (RT, 1.93, 3.525)): base.box((a, FD + .070, 0), (b, FD + .080, B0), KICK, M, 0)
base.obj()
# wall cabinets
wall = MB("wall_cabinets")
def wcab(M, x0, x1, z0, z1, n, dp=UD, side=(1, 1), kz="bottom", aj=(0, 0, 0), knobs=True):
    mids = [(x0 + x1) / 2] if n == 2 else []; frame(wall, M, x0, x1, z0, z1, dp, mids)
    for a in (x0, x1 - .016): wall.box((a, dp + .019, z0), (a + .016, 0, z1), OAK, M, .0008, 1, "z")
    wall.box((x0, dp + .019, z0 + .012), (x1, 0, z0 + .026), OAK, M, 0, 1, "x"); wall.box((x0, dp + .019, z1 - .016), (x1, 0, z1), OAKIN, M, 0)
    e = .024; W = Matrix(M) @ T(0, dp, 0)
    if n == 1: door(wall, W, x0 + e, z0 + .020, x1 - x0 - 2 * e, z1 - z0 - .040, knob="R" if side[0] else "L", kz=kz, ajar=aj[0], knobs=knobs)
    else:
        m = (x0 + x1) / 2; door(wall, W, x0 + e, z0 + .020, m - .003 - x0 - e, z1 - z0 - .040, knob="R", kz=kz, ajar=aj[0], sw=.052); door(wall, W, m + .003, z0 + .020, x1 - e - m - .003, z1 - z0 - .040, knob="L", kz=kz, ajar=aj[1], sw=.052)
wcab(BK, .02, .60, U0, U1, 2, aj=(.3, 1.4)); wcab(BK, 2.01, 2.345, U0, U1, 1, side=(0,)); wall.box((2.345, UD, U0), (2.65, 0, U1), OAK, BK, 0)
wcab(RT, .32, 1.155, U0, U1, 2, aj=(.2, .3)); wcab(RT, 1.16, 1.92, 1.862, U1, 2, aj=(.5, 0)); wcab(RT, 1.925, 2.825, U0, U1, 2, aj=(3.2, .2)); wcab(RT, 3.60, 4.44, 1.885, U1, 2, aj=(0, .8))
for M, a, b, d in ((BK, .005, .615, UD), (BK, 1.995, 2.36, UD), (RT, .29, 3.555, UD), (RT, 3.585, 4.455, UD)):   # cornice
    P = [(0, 0), (-.008, .003), (-.012, .012), (-.020, .022), (-.026, .034), (-.026, .042), (.03, .042), (.03, 0)]; wall.loft([[(x, d + p, U1 + z - .004) for p, z in P[::-1]] for x in (a, b)], OAK, M, True, True, True, smooth=False)
# open shelves at the end of the right run
sx0, sx1 = 2.83, 3.54
for a in (sx0, sx1 - .018): wall.box((a, UD, U0), (a + .018, 0, U1), OAK, RT, .0015, 2, "z")
for z in (U0, 1.815, U1 - .018): wall.box((sx0 + .018, UD + .002, z), (sx1 - .018, 0, z + .018), OAK, RT, .0015, 2, "x")
wall.box((sx0 + .01, -.006, U0), (sx1 - .01, 0, U1), OAK, RT, 0, 1, "z"); wall.obj()
# ================= WORKTOP =================
wt = MB("worktop"); a0, a1 = -.645, .0
def prof(back, front=True):
    z0, z1 = B1, CT
    if not front: return [(back, z0), (a0, z0), (a0, z1), (back, z1)]
    p = [(back, z0), (-.633, z0)] + [(-.636 - .009 * sin(t), z0 + .009 - .009 * cos(t)) for t in (.5, 1.0, pi / 2)] + [(-.634 - .011 * cos(t), z1 - .011 + .011 * sin(t)) for t in (0, .4, .8, 1.2, pi / 2)] + [(back, z1)]; return p
def strip(M, x0, x1, p, c0=True, c1=True): wt.loft([[(x, y, z) for y, z in p[::-1]] for x in (x0, x1)], LAM, M, True, c0, c1, tint=.5)
sk0, sk1 = .905, 1.695; strip(BK, -.015, sk0, prof(a1), True, False); strip(BK, sk0, sk1, prof(-.580), False, False); wt.box((sk0, -.080, B1), (sk1, a1, CT), LAM, BK, 0); strip(BK, sk1, 2.005, prof(a1), False, False); wt.box((2.005, a0, B1), (2.65, a1, CT), LAM, BK, 0)
strip(RT, .645, 1.158, prof(a1), False, True); strip(RT, 1.922, 3.555, prof(a1), True, True)
wt.box((.6436, -.638, CT - .0002), (.6452, -.004, CT + .00025), OAKIN, RT, 0)                       # butt seam, dark line
SIL = plain("silicone", (.55, .52, .46), .5, nsc=30, var=.35)
for M, a, b in ((BK, 0, 2.65), (RT, 0, 1.158), (RT, 1.922, 3.54)): wt.tube([(a + (b - a) * i / 30, -.0095 + R.uniform(-.0006, .0006), CT + .001) for i in range(31)], .0032, SIL, M, 6)
wt.obj()
# ================= TILES =================
tl = MB("tiles"); PIT, TW = .1115, .1080
def region(M, x0, x1, z0, z1, ox=0., oz=CT + .004):
    tl.box((x0, -.0058, z0), (x1, 0, z1), GROUT, M, 0); i0, i1 = int((x0 - ox) / PIT) - 1, int((x1 - ox) / PIT) + 1
    for i in range(i0, i1 + 1):
        for j in range(-1, int((z1 - oz) / PIT) + 1):
            jx, jz = R.gauss(0, .0004), R.gauss(0, .0004); a, b, c, d = max(x0, ox + i * PIT + jx), min(x1, ox + i * PIT + TW + jx), max(z0, oz + j * PIT + jz), min(z1, oz + j * PIT + TW + jz)
            if b - a < .012 or d - c < .012: continue
            tx, tz, dy = R.gauss(0, .0035), R.gauss(0, .0035), R.gauss(0, .00025); cx, cz = (a + b) / 2, (c + d) / 2
            rg = [[(x, -y + dy + (x - cx) * tx + (z - cz) * tz, z) for x, z in ((a + e, c + e), (b - e, c + e), (b - e, d - e), (a + e, d - e))] for e, y in ((0, .004), (.0002, .0070), (.0010, .0084), (.0026, .0092))]
            tl.loft(rg, TILE, M, True, False, True, tint=min(1, max(0, R.gauss(.55, .2))))
wx0, wx1 = 2.381 - 1.75, 3.719 - 1.75
region(BK, 0, wx0, CT, U0 + .02, .02); region(BK, wx0, wx1, CT, 1.040, .02); region(BK, wx1, 2.65, CT, U0 + .02, .02); region(RT, .0095, 1.16, CT, U0 + .02, .01); region(RT, 1.16, 1.92, CT, 1.73, .01); region(RT, 1.92, 3.54, CT, U0 + .02, .01)
for z0, z1 in ((CT, U0 + .02),): tl.box((-.006, -.0098, z0), (.0005, 0, z1), SIL, BK, .002)
tl.obj(angle=50)
# ================= SINK + TAP =================
sk = MB("sink"); cx, cy = 3.05, -.49; ZR = CT + .0036; loops = [rrect(.806, .516, .045, 6, cx, cy)] + [rrect(.355, .385, .055, 6, x, -.545)[::-1] for x in (2.855, 3.245)]
sk.poly(loops, ZR, SINK); sk.loft([rrect(.806 + 2 * e, .516 + 2 * e, .045 + e, 6, cx, cy, z) for e, z in ((.008, CT + .0004), (.0065, CT + .0022), (.003, CT + .0036), (0, ZR))], SINK)
for bx in (2.855, 3.245):
    dp = .178; rg = [rrect(.355 - 2 * e, .385 - 2 * e, max(.02, .055 - e * .4), 6, bx, -.545, z) for e, z in ((0, ZR), (.003, ZR - .0012), (.005, ZR - .006), (.013, CT - dp + .03), (.018, CT - dp + .012), (.032, CT - dp + .002), (.06, CT - dp), (.13, CT - dp - .002))]
    sk.loft([r[::-1] for r in rg], SINK, None, True, False, True); sk.lathe([(.0, .0005), (.018, .0005), (.03, .002), (.041, .0055), (.044, .0045), (.045, .0015)], CHROME, T(bx, -.545, CT - dp - .0018), 24)
tp = T(3.05, -.272, ZR) @ RZ(-13)
sk.loft([rrect(.25 - 2 * e, .056 - 2 * e, .027, 6, 0, 0, z) for e, z in ((0, 0), (0, .006), (.004, .011), (.010, .013))], CHROME, T(3.05, -.272, ZR), True, False, True)
sk.lathe([(.025, .012), (.024, .03), (.0215, .038), (.0215, .062), (.018, .068), (.0145, .074)], CHROME, T(3.05, -.272, ZR), 24)
sk.tube(smooth([(0, 0, .066), (0, 0, .13), (0, -.012, .19), (0, -.055, .238), (0, -.115, .246), (0, -.172, .222), (0, -.197, .178), (0, -.200, .158)], 7), .0118, CHROME, tp, 14); sk.lathe([(.0118, .018), (.0142, .016), (.0142, .001), (.0125, 0), (.010, .0), (.010, .004), (0, .004)], CHROME, tp @ T(0, -.2005, .142) @ RX(3), 18)
sk.lathe([(.015, 0), (.016, .012), (.0155, .028), (.012, .036), (0, .038)], CHROME, T(3.05, -.272, ZR + .01) @ T(.09, 0, 0), 18); sk.tube(smooth([(.09, 0, .040), (.092, -.020, .050), (.098, -.050, .060), (.104, -.078, .064)], 6), [.0065] * 6 + [.006] * 6 + [.0075] * 7, CHROME, T(3.05, -.272, ZR + .004), 10, flat=1.5)
sk.lathe([(.013, 0), (.014, .010), (.012, .016), (.011, .055), (.013, .062), (.012, .085), (0, .088)], CHROME, T(3.05 - .09, -.272, ZR + .01), 18)
DROP = realglass("drop", 1.33, (1, 1, 1), .97); wd = MB("water_drops"); wd.lathe([(0, -.0055), (.0022, -.0045), (.0032, -.0022), (.0026, .0005), (.0012, .0022)], DROP, tp @ T(0, -.2005, .1415), 10)
for i in range(170):
    q = R.random()
    if q < .45: x, y, z = R.uniform(2.65, 3.45), R.choice((R.uniform(-.335, -.24), R.uniform(-.745, -.74), R.uniform(-.34, -.29))), ZR
    elif q < .8: x, y, z = R.gauss(2.45, .16), R.gauss(-.72, .035), CT
    else: x, y, z = R.gauss(3.5, .06), R.uniform(-.7, -.3), CT
    if z == CT and (2.635 < x < 3.468 or y < -.79 or x < 2.12): continue
    if z == ZR and any(abs(x - b) < .19 and -.74 < y < -.345 for b in (2.855, 3.245)): continue
    r = R.choice((.0015, .002, .003, .0045)) * R.uniform(.7, 1.3); e = R.uniform(.75, 1.35); wd.lathe([(r, 0), (r * .92, r * .14), (r * .6, r * .28), (0, r * .34)], DROP, T(x, y, z + .0001) @ RZ(R.uniform(0, 360)) @ S(e, 1 / e, 1), 10, cap=False)
wd.obj(False); sk.obj()
# ================= RANGE + HOOD =================
rn = MB("range"); X0, X1 = 1.1655, 1.9145; W = X1 - X0; M = RT @ T(X0, 0, 0) @ RZ(.35)
rn.box((0, -.62, .045), (W, -.012, .893), RANGE, M, .003); rn.box((-.0005, -.648, .893), (W + .0005, -.012, .9155), RANGE, M, .007, 3); rn.box((.0, -.645, .845), (W, -.62, .892), RANGE, M, .004)
for i in range(14): rn.box((.25 + i * .018, -.6456, .856), (.262 + i * .018, -.64, .861), BLACK, M, 0)
kp = (W / 2, 0, .742)
rn.box((.006, -.662, .222), (W - .006, -.626, .838), RANGE, M, .008, 3, knob=kp); rn.box((.125, -.6645, .40), (W - .125, -.655, .655), BLACKG, M, .006, 3); rn.box((.006, -.660, .052), (W - .006, -.626, .208), RANGE, M, .008, 3); rn.box((.20, -.6625, .172), (W - .20, -.655, .19), BLACK, M, .003); rn.box((.03, -.55, 0), (W - .03, -.05, .045), BLACK, M, 0)
rn.tube([(.055, -.692, .742), (W - .055, -.692, .742)], .011, WHITEP, M, 14)
for x in (.075, W - .075): rn.tube(smooth([(x, -.66, .742), (x, -.68, .742), (x, -.692, .742)], 4), .0095, WHITEP, M, 10)
rn.loft([[(x, y, z) for y, z in ((-.012, .912), (-.105, .912), (-.100, .935), (-.080, 1.070), (-.068, 1.088), (-.045, 1.095), (-.012, 1.095))][::-1] for x in (0, W)], RANGE, M, True, True, True)
PM = M @ T(0, -.0935, .985) @ RX(-8.5)   # sloping control panel
rn.box((.27, -.003, -.032), (.48, .002, .036), BLACKG, PM, .002); rn.box((.012, -.0012, -.046), (W - .012, .002, .058), GREYP, PM, .0008)
for x in (.06, .145, .215, .535, .62, .695):
    a = R.choice((0, 0, 0, 20, -50)); rn.lathe([(.021, 0), (.021, .004), (.0175, .007), (.0165, .019), (.0145, .021), (0, .021)], BLACK, PM @ T(x, -.001, 0) @ RX(90), 20); rn.box((-.0035, -.030, -.017), (.0035, -.02, .017), BLACK, PM @ T(x, -.001, 0) @ RY(a), .0015)
for x, y, r in ((.19, -.475, .098), (.56, -.475, .078), (.19, -.215, .078), (.56, -.215, .098)):
    Q = M @ T(x, y, .9157); rn.lathe([(r + .012, 0), (r + .012, .0025), (r + .004, .004), (r - .004, -.002), (r * .6, -.012), (.02, -.014), (0, -.014)], DRIP, Q, 32)
    n = int(r / .0125); P = [(cos(t) * (.018 + (r - .022) * t / (n * 2 * pi)), sin(t) * (.018 + (r - .022) * t / (n * 2 * pi)), .008) for t in [n * 2 * pi * i / (n * 26) for i in range(n * 26 + 1)]]; rn.tube(P, .0041, COIL, Q @ RZ(R.uniform(0, 360)), 7)
    for a in (0, 120, 240): rn.box((-.002, -.003, -.004), (r - .002, .003, .004), ALU, Q @ RZ(a + 15), 0)
rn.obj()
hd = MB("hood"); M = RT @ T(1.163, 0, 0); W = .754
hd.loft([[(x, y, z) for y, z in ((0, 1.722), (-.470, 1.722), (-.478, 1.728), (-.478, 1.768), (-.470, 1.776), (-.33, 1.860), (0, 1.860))][::-1] for x in (0, W)], HOODM, M, True, True, True); hd.box((.03, -.45, 1.716), (W - .03, -.05, 1.724), GASK, M, 0); hd.box((.26, -.4795, 1.738), (.36, -.476, 1.758), BLACK, M, .001)
for i in range(3): hd.box((.275 + i * .027, -.483, 1.742), (.293 + i * .027, -.478, 1.754), GREYP, M, .001)
hd.obj()
# ================= FRIDGE =================
fr = MB("fridge"); X0, W, HF = 3.612, .80, 1.715; FM = RT @ T(X0, 0, 0) @ RZ(-.5); fr.box((0, -.680, .03), (W, -.045, HF), WHITE, FM, .006, 3); fr.box((.02, -.66, 0), (W - .02, -.08, .03), BLACK, FM, 0); fr.box((.01, -.70, .012), (W - .01, -.675, .062), GREYP, FM, .003)
SPL = 1.185; kp = (.045, 0, SPL)
for z0, z1, dz in ((.068, SPL - .005, 0), (SPL + .005, HF - .002, .15)):
    fr.box((.006, -.690, z0 + .006), (W - .006, -.680, z1 - .006), GASK, FM, 0); N = 10; rr = .028
    P = [(0, -.692), (0, -.742 + .0)] + [(rr - rr * cos(t), -.742 - rr * .55 * sin(t)) for t in [pi / 2 * i / 6 for i in range(1, 7)]] + [(W / 2, -.7605)] + [(W - rr + rr * sin(t), -.742 - rr * .55 * cos(t)) for t in [pi / 2 * i / 6 for i in range(0, 6)]] + [(W, -.742), (W, -.692)]
    e = lambda z, s_: [(W / 2 + (x - W / 2) * (1 - s_ / W * 2), -.692 + (y + .692) * (1 - s_ * 4), z) for x, y in P]
    v = []; f = []; rg = [e(z0, .010), e(z0 + .003, .003), e(z0 + .010, 0), e((z0 + z1) / 2, 0), e(z1 - .010, 0), e(z1 - .003, .003), e(z1, .010)]; n = len(P); v = [p for r in rg for p in r]
    f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(rg) - 1) for j in range(n - 1)] + [tuple(range(n))[::-1], tuple(range((len(rg) - 1) * n, len(rg) * n))]; fr.add(v, f, [[(v[a][0], v[a][2]) for a in q] for q in f], WHITE, FM, True, kp)
for z0, z1 in ((SPL - .47, SPL - .035), (SPL + .035, SPL + .33)):
    x = .050; fr.tube(smooth([(x, -.752, z0), (x, -.785, z0 + .012), (x, -.800, z0 + .045), (x, -.802, (z0 + z1) / 2), (x, -.800, z1 - .045), (x, -.785, z1 - .012), (x, -.752, z1)], 6), .0125, WHITEP, FM, 12, flat=.8)
fr.box((W - .09, -.735, HF - .002), (W - .02, -.66, HF + .012), WHITEP, FM, .003); fr.obj()
# papers and magnets: local x on the door, z height, tilt
pp = MB("fridge_papers"); FY = -.7612
def pin(name, x, z, w, h, a, curl=.010, mag=None, bend=.0015, rough=.8, lift=0):
    m = imgm(name, rough); Q = FM @ T(x, FY - .0006 - lift, z) @ RY(a); pp.quad(w, h, m, Q @ T(-w / 2, 0, -h), bend=bend, curl=curl, nx=8, ny=12)
    for mx, mz, c, kind in mag or (): magnet(Q @ T(mx * w - w / 2, -.0012 - lift, -mz * h), c, kind)
MC = {k: plain("mag_" + k, c, .4, nsc=30) for k, c in dict(red=(.55, .05, .04), blue=(.05, .16, .45), yellow=(.72, .50, .06), green=(.08, .32, .12), black=(.03, .03, .03), wood=(.42, .27, .14), white=(.7, .69, .66)).items()}
def magnet(M, c, kind="disc"):
    if kind == "disc": pp.lathe([(.0125, 0), (.0135, .002), (.0130, .006), (.010, .008), (0, .0085)], MC[c], M @ RX(90), 18)
    elif kind == "bar": pp.box((-.025, -.005, -.007), (.025, 0, .007), MC[c], M @ RY(R.uniform(-8, 8)), .002)
    else: pp.box((-.016, -.006, -.014), (.016, 0, .014), MC[c], M @ RY(R.uniform(-15, 15)), .003)
pin("drawing", .43, 1.665, .285, .209, -3.2, .012, [(.5, .05, "red", "disc"), (.04, .5, "yellow", "disc")]); pin("lunch_sep", .345, 1.150, .275, .206, 1.4, .010, [(.12, .06, "blue", "sq"), (.88, .06, "black", "disc")]); pin("menu", .640, 1.135, .108, .208, 2.6, .02, [(.5, .06, "green", "bar")], .004, .5)
pin("note_yellow", .665, 1.60, .076, .076, 4, .012); pin("note_pink", .565, .925, .076, .076, -6, .016); pin("note_list", .43, .905, .095, .140, -2.4, .016, [(.5, .07, "wood", "sq")]); pin("post1", .165, 1.42, .148, .104, 3.4, .004, [(.5, .08, "white", "disc")], rough=.35); pin("post2", .70, 1.40, .104, .073, -5, .003, [(.45, .1, "black", "disc")], rough=.35)
for x, z, c, k in ((.60, 1.66, "blue", "disc"), (.735, 1.51, "red", "sq"), (.225, .88, "green", "disc"), (.30, .87, "yellow", "sq"), (.735, 1.10, "wood", "disc")): magnet(FM @ T(x, FY, z), c, k)
pp.obj(False)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "things.py"), encoding="utf-8").read())
# ================= SAVE =================
fiximg(); used = set()
for o in top.all_objects:
    for s_ in o.material_slots:
        if s_.material and not s_.material.name.startswith("KITCHEN_"): s_.material.name = "KITCHEN_" + s_.material.name
    if o.data and not o.data.name.startswith("KITCHEN_"): o.data.name = "KITCHEN_" + o.data.name
for o in list(bpy.data.objects):
    if o.name not in top.all_objects: bpy.data.objects.remove(o)
bpy.ops.outliner.orphans_purge(do_recursive=True)
for d_ in list(bpy.data.node_groups) + list(bpy.data.images):
    if not d_.name.startswith("KITCHEN_"): d_.name = "KITCHEN_" + d_.name
out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(ROOT, "publish", "KITCHEN.blend"); out = out if os.path.isabs(out) else os.path.join(ROOT, out); tmp = os.path.join(os.path.dirname(out), "~KITCHEN_tmp.blend")
bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True)
for im in bpy.data.images:
    if im.source == "FILE" and im.filepath: im.filepath = bpy.path.relpath(bpy.path.abspath(im.filepath))
bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True); os.replace(tmp, out)
n = sum(len(o.data.polygons) for o in top.all_objects if o.type == "MESH"); print("SAVED", out, len(top.all_objects), "objects", n, "faces", len(bpy.data.images), "images", round(os.path.getsize(out) / 1e6, 1), "MB")
