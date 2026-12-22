"""Builds publish/DOOR.blend.   python tools/q.py cpu -- blender -b -Y --factory-startup --python work/DOOR/build.py [-- --test]   (--test writes work/DOOR/test.blend)"""
import bpy, bmesh, sys, os, math, json, random
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
import dims as D, geo as g, mats as M
TEST = "--test" in sys.argv; OUTP = os.path.join(HERE, "test.blend") if TEST else os.path.join(ROOT, "publish", "DOOR.blend"); TMP = OUTP[:-6] + "_tmp.blend"
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = bpy.data.collections.new("DOOR"); sc.collection.children.link(col); R = random.Random(4)
A = os.path.join(ROOT, "assets", "DOOR") + os.sep
LS, HS = D.LW, D.LZ1 - D.LZ0; lf = D.GX + D.FR
CREAM, OLDGREEN, BLUEGREEN, RED, TRIM = (221, 213, 196), (136, 152, 124), (99, 114, 108), (124, 58, 44), (216, 210, 196)
rails = (lf, D.GZ0 - D.FR - D.LZ0, D.GZ1 + D.FR - D.LZ0)
m_in = M.paint("paint_in", A, "leaf_in.png", (LS, HS), CREAM, OLDGREEN, rails=rails, rough=.38)
m_out = M.paint("paint_out", A, "leaf_out.png", (LS, HS), BLUEGREEN, RED, rails=rails, rough=.52, chalk=.14, grime=(.42, .36, .28, 1), yellow=.12)
m_edge = M.paint("paint_edge", A, "edge.png", (.088, HS), (206, 198, 180), BLUEGREEN, rough=.42)
m_jamb = M.paint("paint_jamb", A, "jamb.png", (.16, 2.05), (218, 211, 195), OLDGREEN, rough=.40)
m_trim = M.paint("paint_trim", A, "jamb.png", (.06, 2.05), TRIM, (150, 150, 140), rough=.62, chalk=.25, grime=(.40, .35, .29, 1), gk=1.4)
m_nick, m_nicko = M.plated("nickel", A), M.plated("nickel_out", A, dull=.5); m_brass = M.brass("brass", A); m_hinge = M.hinge("hinge", A, CREAM)
m_alu = M.alu("aluminium", A); m_rub = M.plain("rubber", A, (.030, .026, .022, 1), (.065, .055, .045, 1), .62, 90, 6e-5, dust=.35); m_vin = M.plain("sweep", A, (.022, .020, .018, 1), (.06, .052, .045, 1), .55, 70, 5e-5, dust=.5)
m_grime = M.plain("grime", A, (.012, .009, .006, 1), (.05, .036, .024, 1), .9, 300, 1e-4); m_void = M.plain("void", A, (.03, .02, .012, 1), (.10, .065, .035, 1), .9, 200, 2e-4)
m_spacer = M.plain("spacer", A, (.45, .45, .44, 1), (.60, .60, .58, 1), .38, 30, 2e-5, .9); m_seal = M.plain("glaze_seal", A, (.36, .34, .30, 1), (.16, .14, .11, 1), .6, 110, 3e-4, dust=.4); m_caulk = M.plain("caulk", A, (.56, .53, .47, 1), (.22, .20, .16, 1), .7, 45, 6e-4)
m_screw = M.plain("screw", A, (.50, .46, .38, 1), (.24, .20, .15, 1), .34, 240, 6e-5, .95); m_crumb = M.plain("crumbs", A, (.10, .070, .045, 1), (.26, .20, .13, 1), .95, 500, 1e-4); m_straw = M.plain("straw", A, (.42, .33, .15, 1), (.22, .20, .07, 1), .7, 200, 1e-5)
m_gi, m_go = M.glass("glass_in", A, "glass_in.png", .30), M.glass("glass_out", A, "glass_out.png", .26)

def empty(n, loc, parent=None):
    o = bpy.data.objects.new("DOOR_PIVOT_" + n, None); o.empty_display_size = .05; col.objects.link(o); o.location = loc; o.parent = parent; return o
PV = (D.PIN[0], D.PIN[1], 0.0); leaf = empty("leaf", PV)
def L(name, geom, mat, uv=None, smooth=35, **k): return g.obj(name, geom, mat, col, PV, smooth, uv, leaf, **k)          # rides on the leaf
def S(name, geom, mat, uv=None, smooth=35, **k): return g.obj(name, geom, mat, col, (0, 0, 0), smooth, uv, None, **k)   # stays with the frame
uv_leaf = lambda v, n: ((v[0] - D.LX0) / LS, (v[2] - D.LZ0) / HS)
uv_edge = lambda v, n: (((v[1] - D.LY0) / D.LT * .46 + .02) + (0 if n.x < 0 else .5), (v[2] - D.LZ0) / HS)
uv_jamb = lambda v, n: ((v[1] + .16) / .16 if abs(n.x) > .5 else (abs(v[0]) - .44) / .16, (v[2] if v[0] < 0 else 2.05 - v[2]) / 2.05)

# ---------- leaf slab: a frame round the lite ----------
hx, hz0, hz1 = D.GX + .010, D.GZ0 - .010, D.GZ1 + .010; r = .0016; sec = [(0, D.LY0), (0, D.LY1)]
arc = [(1 - math.sin(a), 1 - math.cos(a)) for a in (0, .52, 1.05, 1.571)]
outer = [(-r * p, D.LY1 - r * q) for q, p in [(1 - math.cos(a), 1 - math.sin(a)) for a in (0, .52, 1.05, 1.571)]] + [(-r * p, D.LY0 + r * q) for q, p in [(1 - math.cos(a), 1 - math.sin(a)) for a in (1.571, 1.05, .52, 0)]]
rings = []
for cx, cz in ((-1, -1), (-1, 1), (1, 1), (1, -1), (-1, -1)):
    ring = [(cx * hx, D.LY0, hz0 if cz < 0 else hz1), (cx * hx, D.LY1, hz0 if cz < 0 else hz1)] + [(cx * (D.LX1 + d), y, (D.LZ0 - d) if cz < 0 else (D.LZ1 + d)) for d, y in outer]; rings.append(ring)
slab = g.fixn(g.grid(rings, True))
def uv_slab(v, n): return uv_leaf(v, n) if abs(n.y) > .7 else uv_edge(v, n)
o = L("leaf", slab, [m_in, m_out, m_edge], uv_slab, 50)
for p in o.data.polygons: p.material_index = 0 if p.normal.y < -.7 else 1 if p.normal.y > .7 else 2

# ---------- lite frames, seals, glass ----------
PR = [(0, -.0095), (.0004, .0002), (.0016, .0030), (.0040, .0050), (.0072, .0060), (.0100, .0061), (.0114, .0068), (.0128, .0087), (.0152, .0102), (.0180, .0107), (.0238, .0107), (.0262, .0101), (.0282, .0083), (.0294, .0055), (.0299, .0024), (.0300, -.0004), (.012, -.0095)]
L("lite_frame_in", g.sweep_rect(PR, -D.GX, D.GX, D.GZ0, D.GZ1, D.LY0, -1), m_in, uv_leaf, 50); L("lite_frame_out", g.sweep_rect(PR, -D.GX, D.GX, D.GZ0, D.GZ1, D.LY1, 1), m_out, uv_leaf, 50)
yi, yo = D.LY0 + .0112, D.LY1 - .0112
for n, y, s in (("in", yi, -1), ("out", yo, 1)): L("glaze_seal_" + n, g.sweep_rect([(-.0016, 0), (-.0011, .0007), (0, .0019), (.0006, .0024), (.0006, 0)], -D.GX, D.GX, D.GZ0, D.GZ1, y, s), m_seal)
L("spacer", g.sweep_rect([(-.0035, -.0095), (-.0042, -.0088), (-.0042, .0088), (-.0035, .0095), (.004, .0095), (.004, -.0095)], -D.GX, D.GX, D.GZ0, D.GZ1, (yi + yo) / 2, 1), m_spacer)
e = .006; uvg = lambda v, n: ((v[0] + D.GX) / (2 * D.GX), (v[2] - D.GZ0) / (D.GZ1 - D.GZ0))
for n, y, mt, tw in (("glass_in", yi, m_gi, .0002), ("glass_out", yo, m_go, -.0005)):
    L(n, ([(-D.GX - e, y, D.GZ0 - e), (D.GX + e, y + tw, D.GZ0 - e), (D.GX + e, y - tw * .3, D.GZ1 + e), (-D.GX - e, y - tw, D.GZ1 + e)], [[0, 1, 2, 3]]), mt, uvg, 0)
# screw plugs in the room-side frame: most painted over, one gone, one new and too white
pl, plw, hole, scr, scrd = [], [], [], [], []; d = .0209; pts = [(sx * (D.GX + d), z) for sx in (-1, 1) for z in np.linspace(D.GZ0 + .05, D.GZ1 - .05, 7)] + [(x, z) for z in (D.GZ0 - d, D.GZ1 + d) for x in (-.20, 0, .20)]
for i, (x, z) in enumerate(pts):
    x += R.gauss(0, .0008); z += R.gauss(0, .003); y = D.LY0 - .0107; ax = Vector((R.gauss(0, .03), -1, R.gauss(0, .03))); h = R.uniform(-.0002, .0007)
    if i in (4, 16): hole.append(g.lathe([(.0047, -.001), (.0047, .00005), (0, .00005)], (0, -1, 0), (x, y, z), 24)); a, b = g.screw((x, y - .0000, z), (0, -1, 0), .0036, .0011, "phillips", R.uniform(0, 90)); scr.append(a); scrd.append(b); continue
    (plw if i == 9 else pl).append(g.lathe([(.0049, -.001), (.0049, h), (.0046, h + .0004), (.0036, h + .0005), (.0028, h + .0001), (0, h)], ax, (x, y, z), 24))
L("plugs", g.merge(pl), m_in, uv_leaf); L("plug_new", g.merge(plw), M.plain("newplug", A, (.72, .70, .66, 1), (.66, .64, .60, 1), .35, 40, 1e-5)); L("plug_holes", g.merge(hole), m_grime); L("plug_screws", g.merge(scr), m_screw); L("plug_screw_slots", g.merge(scrd), m_grime)
# room-side sweep: aluminium strip, slotted screws, two rubber fins
L("sweep_strip", g.extrude([(D.LY0 + .0002, .0335), (D.LY0 - .0028, .0335), (D.LY0 - .0030, .0345), (D.LY0 - .0022, .046), (D.LY0 - .0020, .066), (D.LY0 - .0012, .0675), (D.LY0 + .0002, .0675)], "x", -.450, .447), m_alu, attr={"groove": lambda v: .25 if v[2] < .04 or v[2] > .066 else 0})
fin = lambda y, z, dy: [(y - .0009, .0365), (y - .0007 + dy, z), (y + .0007 + dy, z), (y + .0009, .0365)]
L("sweep_fins", g.merge([g.extrude(fin(D.LY0 - .0012, D.SWEEP_Z, -.0012), "x", -.4515, .449), g.extrude(fin(D.LY0 + .020, D.SWEEP_Z, .001), "x", -.4515, .449), g.extrude(fin(D.LY0 + .034, D.SWEEP_Z + .0008, .001), "x", -.4515, .449)]), m_vin)
hs = [g.screw((x + R.gauss(0, .002), D.LY0 - .0020, .0575 + R.gauss(0, .0008)), (0, -1, 0), .0036, .0014, "slot", R.uniform(0, 180)) for x in (-.41, -.205, .003, .204, .405)]
L("sweep_screws", g.merge([a for a, b in hs]), m_screw); L("sweep_slots", g.merge([b for a, b in hs]), m_grime)

# ---------- lever sets ----------
def lever_path():
    P, Z = [], []
    for h in np.linspace(.006, .040, 6): P.append((0, h, 0)); Z.append((.0095, .0095))
    for a in np.linspace(0, math.pi / 2, 10)[1:]: P.append((.016 * (1 - math.cos(a)), .040 + .016 * math.sin(a), 0)); k = a / (math.pi / 2); Z.append((.0095 - .0030 * k, .0095 + .0007 * k))
    for x in np.linspace(.024, .112, 26):
        t = (x - .024) / .088; c = max(0, (x - .087) / .025); bow = .0015 * math.sin(math.pi * min(1, t * 1.15)); P.append((x, .056 - .005 * c * c, bow - .004 * c * c)); hd, hh = .0065 - .001 * c, .0102 - .0017 * c
        e = max(0, (x - .1055) / .0065); q = math.sqrt(max(0, 1 - e * e * .985)); Z.append((hd * q, hh * q))
    return P, Z
P0, Z0 = lever_path(); Zc = D.HZ
def lever_geo(side):   # side -1 room, +1 garden; returned at world position
    y0 = D.LY0 if side < 0 else D.LY1; v, f = g.loft([(D.HX + x, y0 + side * h, Zc + z) for x, h, z in P0], Z0, 2.35, 36); return g.fixn((v, f))
wear = lambda side: (lambda v: max(0, min(1, (v[0] - D.HX - .015) / .07)) * (.38 + .50 * max(0, min(1, (v[2] - Zc) / .008)) + .35 * max(0, min(1, (v[0] - D.HX - .095) / .012))))
def rose_prof(r, h): return [(r, -.0006), (r, .0014), (r * .985, .0030), (r * .95, .0050), (r * .88, .0068), (r * .76, .0082), (r * .60, h * .92), (r * .42, h), (r * .40, h + .0002), (.0121, h + .0010), (.0116, h + .0018), (.0098, h + .0019), (0, h + .0019)]
pin_l = {}
for side, tag, mt in ((-1, "in", m_nick), (1, "out", m_nicko)):
    y0 = D.LY0 if side < 0 else D.LY1; ax = (0, side, 0); pv = empty("lever_" + tag, (D.HX - PV[0], y0 - PV[1], Zc), leaf); pin_l[tag] = pv
    dl = lambda v, y0=y0: max(0, 1 - (abs(v[1] - y0) - .010) / .005) if abs(v[1] - y0) < .02 else 0
    o = g.obj("lever_" + tag, lever_geo(side), mt, col, (D.HX, y0, Zc), 60, None, pv, {"wear": wear(side) if side < 0 else (lambda v: .6 * wear(1)(v)), "dirt": dl})
    crev = lambda v, y0=y0, cz=Zc, rr=.033: max(max(0, 1 - abs(v[1] - y0) / .0016) * .8, max(0, 1 - abs(math.hypot(v[0] - D.HX, v[2] - cz) - .0125) / .002) * .9)
    L("rose_" + tag, g.lathe(rose_prof(.033, .0105), ax, (D.HX, y0, Zc), 72), mt, None, 40, attr={"wear": lambda v: .15, "dirt": crev})
    if side < 0:
        ss = [g.screw((D.HX + dx, y0 - .0079, Zc + dz), (0, -1, 0), .0034, .0015, "slot", an) for dx, dz, an in ((.0225, .0012, 12), (-.0225, -.0010, 71))]
        L("rose_screws", g.merge([a for a, b in ss]), m_screw); L("rose_slots", g.merge([b for a, b in ss]), m_grime)
# deadbolt, room side: rose, two screws, turn piece
z = D.DBZ; y0 = D.LY0; cr = lambda v: max(max(0, 1 - abs(v[1] - y0) / .0016) * .8, max(0, 1 - abs(math.hypot(v[0] - D.HX, v[2] - z) - .0095) / .002) * .9)
L("bolt_rose_in", g.lathe([(.0305, -.0006), (.0305, .0016), (.0300, .0034), (.0286, .0054), (.0255, .0072), (.021, .0083), (.012, .0088), (.0102, .0098), (.0098, .0100), (0, .0100)], (0, -1, 0), (D.HX, y0, z), 72), m_nick, None, 40, attr={"wear": lambda v: .1, "dirt": cr})
ss = [g.screw((D.HX + dx, y0 - .0076, z + dz), (0, -1, 0), .0032, .0014, "slot", an) for dx, dz, an in ((.0005, .0208, 34), (-.0006, -.0208, 118))]
L("bolt_screws", g.merge([a for a, b in ss]), m_screw); L("bolt_slots", g.merge([b for a, b in ss]), m_grime)
tp = g.merge([g.lathe([(.0078, .0095), (.0078, .0125), (.0070, .0145), (0, .0150)], (0, -1, 0), (0, 0, 0), 32), g.loft([(0, -.0140, zz) for zz in np.linspace(-.0175, .0175, 19)], [(.0014 + .0020 * math.sqrt(max(0, 1 - (q / 1.02) ** 2)), .0064 * math.sqrt(max(.02, 1 - (q / 1.01) ** 4)) + .0004) for q in np.linspace(-1, 1, 19)], 2.6, 24, up=(0, 1, 0))])
T = Matrix.Translation((D.HX, y0, z)) @ Matrix.Rotation(math.radians(5), 4, "Y"); L("bolt_turn", g.xf(tp, T), m_nick, None, 50, attr={"wear": lambda v: .75 if v[1] < y0 - .016 else .2, "dirt": lambda v: max(0, 1 - (y0 - .0098 - v[1]) / .002) * .8 if v[1] > y0 - .0125 else 0})
# garden side: keyed cylinder
y0 = D.LY1; L("bolt_rose_out", g.lathe([(.0295, -.0006), (.0295, .0020), (.0285, .0040), (.0262, .0150), (.0250, .0168), (.0232, .0176), (.0112, .0176), (.0106, .0168), (0, .0168)], (0, 1, 0), (D.HX, y0, z), 72), m_nicko, None, 40, attr={"wear": lambda v: .35, "dirt": lambda v: max(0, 1 - abs(v[1] - y0) / .002) * .9})
L("cylinder", g.lathe([(.0104, .0150), (.0104, .0171), (.0098, .0175), (0, .0175)], (0, 1, 0), (D.HX, y0, z), 48), m_brass); L("keyway", g.merge([g.rbox(D.HX - .0007, D.HX + .0007, y0 + .017, y0 + .01758, z - .0044, z + .0040, 0), g.rbox(D.HX - .0002, D.HX + .0015, y0 + .017, y0 + .01758, z + .0008, z + .0022, 0)]), m_grime)

# ---------- latch edge ----------
def rrect(w, h, r, n=32):
    p = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n // 4): a = math.radians(a0 + 90 * k / (n // 4 - 1)); p.append((cx * (w / 2 - r) + r * math.cos(a), cy * (h / 2 - r) + r * math.sin(a)))
    return p
def plate(face_x, sgn, yc, zc, w, h, r, hole=None, t=.0016, proud=.0002, hoff=0):
    """plate on an X face. sgn = direction it faces. hole=(w,h,r) optional"""
    o = rrect(w, h, r); P3 = lambda q, d: [(face_x + sgn * d, yc + a, zc + b) for a, b in q]; small = [(a * (1 - .0006 / w), b * (1 - .0006 / h)) for a, b in o]
    if hole: i = [(a + hoff, b) for a, b in rrect(*hole)]; return g.fixn(g.grid([P3(o, -t), P3(o, proud * .3), P3(small, proud), P3(i, proud), P3(i, -t)], True))
    return g.fixn(g.grid([P3(o, -t), P3(o, proud * .3), P3(small, proud)], True, True, True))
YC = (D.LY0 + D.LY1) / 2; X0 = D.LX0
L("latch_plate", g.merge([plate(X0, -1, YC, D.HZ, .0254, .0572, .004, (.0165, .0170, .004)), plate(X0, -1, YC, D.DBZ, .0254, .0572, .004)]), m_brass, None, 30)
L("latch_hole", g.rbox(X0 + .0003, X0 + .004, YC - .0085, YC + .0085, D.HZ - .009, D.HZ + .009, 0), m_grime)
bolt = empty("latch", (0, 0, 0), leaf); poly = [(X0 + .008, YC - .0070), (X0 - .0098, YC - .0070), (X0 - .0112, YC - .0062), (X0 - .0116, YC - .0046), (X0 - .0108, YC - .0030), (X0 + .0006, YC + .0068), (X0 + .008, YC + .0068)]
g.obj("latch_bolt", g.extrude(poly, "z", D.HZ - .0075, D.HZ + .0075), m_brass, col, PV, 40, None, bolt); L("dead_bolt", g.lathe([(.0088, -.004), (.0088, .0004), (.0080, .0012), (0, .0013)], (-1, 0, 0), (X0, YC, D.DBZ), 32), m_brass)
ss = [g.screw((X0 - .0001, YC + R.gauss(0, .0003), zc + s * .0215), (-1, 0, 0), .0036, .0007, "phillips", R.uniform(0, 90)) for zc in (D.HZ, D.DBZ) for s in (-1, 1)]; L("latch_screws", g.merge([a for a, b in ss]), m_screw); L("latch_slots", g.merge([b for a, b in ss]), m_grime)

# ---------- jambs, stops, seal ----------
JX, SX, OX = D.JX, D.JX - D.STOP_P, D.JX + D.JT; q = .0012
prof = lambda s: [(s * OX, -.160), (s * (JX + q), -.160), (s * (JX + q * .3), -.160 + q * .3), (s * JX, -.160 + q), (s * JX, D.STOP_Y), (s * (SX + q), D.STOP_Y), (s * (SX + q * .3), D.STOP_Y + q * .3), (s * SX, D.STOP_Y + q), (s * SX, -q), (s * (SX + q * .3), -q * .3), (s * (SX + q), 0), (s * OX, 0)]
jl = S("jamb_latch", g.extrude(prof(-1), "z", .0, D.JZ + .0005), [m_jamb, m_void], uv_jamb, 40); S("jamb_hinge", g.extrude(prof(1), "z", .0, D.JZ + .0005), m_jamb, uv_jamb, 40)
hp = [(y, D.JZ + (abs(x) - JX)) for x, y in prof(1)]; S("jamb_head", g.extrude(hp, "x", -OX, OX), m_jamb, lambda v, n: ((v[1] + .16) / .16, .5 + v[0] / 2.05), 40)
cut = []
for zc, hh in ((D.HZ, .0135), (D.DBZ, .0145)):
    c = g.obj("cut", g.rbox(-JX - .024, -JX + .004, YC - .0125, YC + .0115, zc - hh, zc + hh, .001), m_void, col, (0, 0, 0), 0); cut.append(c); b = jl.modifiers.new("b", "BOOLEAN"); b.object = c; b.operation = "DIFFERENCE"; b.solver = "EXACT"
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(jl.evaluated_get(dg)); jl.modifiers.clear(); jl.data = me; me.name = "DOOR_jamb_latch"
[bpy.data.objects.remove(c) for c in cut]
S("strikes", g.merge([plate(-JX, 1, YC - .002, D.HZ, .034, .070, .004, (.0195, .0270, .003), hoff=.002), plate(-JX, 1, YC, D.DBZ, .0285, .070, .004, (.0215, .0290, .003))]), m_brass, None, 30)
S("strike_lip", g.fixn(g.grid([[(-JX + dx + t, y, zz) for t in (0, .0014)] + [(-JX + dx + t, y, zz2) for t, zz2 in ((.0014, zz + .036), (0, zz + .036))] for y, dx, zz in ((-.1565, -.0012, D.HZ - .018), (-.160, -.0011, D.HZ - .018), (-.1635, -.0018, D.HZ - .018), (-.1662, -.0036, D.HZ - .018))], True, True, True)), m_brass, None, 50)
ss = [g.screw((-JX + .0001, YC + R.gauss(0, .0004), zc + s * .0265), (1, 0, 0), .0038, .0008, "phillips", R.uniform(0, 90)) for zc in (D.HZ, D.DBZ) for s in (-1, 1)]; S("strike_screws", g.merge([a for a, b in ss]), m_screw); S("strike_slots", g.merge([b for a, b in ss]), m_grime)
bulb = [(0, .0004), (.0100, .0004), (.0104, -.0030), (.0096, -.0070), (.0074, -.0098), (.0050, -.0106), (.0026, -.0098), (.0008, -.0066), (0, -.003)]      # (across from the jamb corner, toward the room)
S("seal", g.merge([g.extrude([(s * (JX - .0008 - a), D.STOP_Y + b) for a, b in bulb], "z", .058 if s < 0 else .031, D.JZ - .001, 1) for s in (-1, 1)]   # torn off at the foot: daylight leaks in there
     + [g.extrude([(D.STOP_Y + b, D.JZ - .0008 - a) for a, b in bulb], "x", -JX + .011, JX - .011)]), m_rub, None, 50)
# brick mould + caulk
uv_bm = lambda v, n: (max(0, min(1, (max(abs(v[0]) - D.BM_IN, v[2] - 2.028)) / .06)), (v[2] if v[0] < 0 else 2.05 - v[2]) / 2.05)
BM = [(0, 0), (0, .0255), (.0006, .0285), (.0025, .0308), (.0060, .0320), (.0180, .0316), (.0250, .0296), (.0300, .0262), (.0335, .0215), (.0370, .0182), (.0410, .0172), (.0440, .0180), (.0465, .0194), (.0500, .0196), (.0540, .0185), (.0580, .0165), (.0600, .0140), (.0600, 0)]
S("brick_mould", g.path_mitre(BM, ((-D.BM_IN, -.015), (D.BM_IN, 2.028))), m_trim, uv_bm, 40)
def bead(a, b, ax, fixed, s):
    rg = []; k = int(abs(b - a) / .02)
    for i in range(k + 1):
        t = a + (b - a) * i / k; w, h = .0045 * R.uniform(.7, 1.25), .0040 * R.uniform(.5, 1.3); ring = [(fixed - s * .0005, 0), (fixed - s * .0005, h), (fixed + s * w * .5, h * .72), (fixed + s * w, .0002), (fixed + s * w, 0)]; rg.append([(p, y, t) if ax == "z" else (t, y, p) for p, y in ring])
    return g.fixn(g.grid(rg, True, True, True))
bx = D.BM_IN + D.BM_W; S("caulk", g.merge([bead(-.012, 2.09, "z", -bx, -1), bead(-.012, 2.09, "z", bx, 1), bead(-bx, bx, "x", 2.0880, 1)]), m_caulk, None, 60)

# ---------- threshold ----------
def th_profile():
    P = [(D.TH_Y0, .0004), (D.TH_Y0 + .0004, .0105), (D.TH_Y0 + .0016, .0165), (D.TH_Y0 + .0040, .0208), (D.TH_Y0 + .0075, D.TH_Z)]; y = -.1605
    env = lambda y: D.TH_Z if y < -.098 else D.TH_Z - (y + .098) * .135
    while y < .018:
        P += [(y, env(y)), (y + .0052, env(y + .0052)), (y + .0058, env(y + .0058) - .0011), (y + .0079, env(y + .0079) - .0011)]; y += .0085
    return P + [(.022, env(.022)), (.0290, env(.029) - .0008), (.0328, .0010), (.0340, -.0030), (.0340, -.0285), (.0325, -.029), (D.TH_Y0 + .03, -.029), (D.TH_Y0 + .03, .0004)], env
TP, env = th_profile(); GV = lambda v: 1.0 if (-.156 < v[1] < .02 and v[2] < env(v[1]) - .0006 and v[2] > -.01) else (.75 if v[1] < D.TH_Y0 + .002 and v[2] < .006 else .22) + (.35 if abs(v[0]) > .43 else 0)
S("threshold", g.extrude(TP, "x", -JX + .0003, JX - .0003, 24), m_alu, None, 30, attr={"groove": GV})
ss = [g.screw((x, -.1125, D.TH_Z - .0002), (0, 0, 1), .0040, .0009, "slot", R.uniform(0, 180), (1, 0, 0)) for x in (-.36, .012, .371)]; S("threshold_screws", g.merge([a for a, b in ss]), m_screw); S("threshold_slots", g.merge([b for a, b in ss]), m_grime)
cr, st = [], []; ico = bmesh.new(); bmesh.ops.create_icosphere(ico, subdivisions=1, radius=1); IV, IF = [v.co.copy() for v in ico.verts], [[v.index for v in f.verts] for f in ico.faces]; ico.free()
for i in range(520):
    e = R.random(); x = R.choice((-1, 1)) * (JX - abs(R.gauss(0, .03)) - .002) if e < .45 else R.uniform(-.44, .44); k = R.randrange(21); y = -.1605 + .0085 * k + .0068 if R.random() < .72 else R.uniform(-.158, .02); s = min(.0024, .00045 * math.exp(R.gauss(.1, .55)))
    zz = env(y) - (.0011 if abs((y + .1605) % .0085 - .0068) < .0013 else 0) + s * .35; M3 = Matrix.Translation((x, y, zz)) @ Matrix.Rotation(R.uniform(0, 6), 4, Vector((R.gauss(0, 1), R.gauss(0, 1), 1)).normalized()) @ Matrix.Diagonal((s * R.uniform(.7, 1.6), s * R.uniform(.6, 1.2), s * R.uniform(.4, .8), 1)); cr.append(([tuple(M3 @ (v * R.uniform(.8, 1.2))) for v in IV], IF))
for i in range(9):   # dead grass and a bit of stalk tracked in
    x, y, a, l = R.uniform(-.42, .42), R.uniform(-.15, .01), R.uniform(0, 3.1), R.uniform(.012, .045); pt = [Vector((x + math.cos(a) * l * t, y + math.sin(a) * l * t * .5, env(max(-.16, min(.02, y + math.sin(a) * l * t * .5))) + .0006 + .003 * t * (1 - t))) for t in (0, .33, .66, 1)]; w = R.uniform(.0005, .0011); n = Vector((-math.sin(a), math.cos(a), 0)) * w
    st.append(([tuple(p + k * n * (1 - .8 * i / 3)) for i, p in enumerate(pt) for k in (-1, 1)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(3)]))
S("crumbs", g.merge(cr), m_crumb, None, 60); S("straws", g.merge(st), m_straw, None, 0)

# ---------- hinges ----------
px, py = D.PIN; kr = .0053
for i, z in enumerate(D.HINGE_Z):
    h = D.HINGE_H / 2; rub = {"rub": lambda v, z=z: 1.0 if math.hypot(v[0] - px, v[1] - py) < .0062 and abs(((v[2] - z + .05) % .02) - .0) < .0022 or abs(((v[2] - z + .05) % .02) - .02) < .0022 else (.5 if abs(v[2] - z) > .05 else 0.0)}
    kn = [(0, 0)]; barrel = []
    for k in range(5): a, b = z - h + .02 * k + .0002, z - h + .02 * (k + 1) - .0002; barrel.append((k, g.lathe([(kr - .0004, a), (kr, a + .0005), (kr, a + .002), (kr, (a + b) / 2), (kr, b - .002), (kr, b - .0005), (kr - .0004, b)], (0, 0, 1), (px, py, 0), 28)))
    tip = lambda s: g.lathe([(.0028, 0), (.0030, .0012), (.0050, .0016), (.0056, .0030), (.0052, .0046), (.0034, .0060), (0, .0065)], (0, 0, s), (px, py, z + s * h), 28)
    dp = lambda x0, x1, yb: g.merge([g.rbox(x0, x1, py + .0002, yb, z - h, z + h, .0004)])
    S(f"hinge{i}_frame", g.merge([b for k, b in barrel if k % 2 == 0] + [dp(JX - .0010, JX + .0010, -.1265)] + ([tip(1), tip(-1)])), m_hinge, None, 35, attr=rub); L(f"hinge{i}_leaf", g.merge([b for k, b in barrel if k % 2] + [dp(D.LX1 - .0012, D.LX1 + .0008, -.1245)]), m_hinge, None, 35, attr=rub)
    sj, sl = [], []
    for k, dz in enumerate((-.038, -.013, .013, .038)):
        yy = -.1375 if k % 2 else -.1455; sj.append(g.screw((JX - .0010, yy, z + dz), (-1, 0, 0), .0042, .0008, "slot", R.uniform(0, 180))); sl.append(g.screw((D.LX1 + .0008, yy, z + dz), (1, 0, 0), .0042, .0008, "slot", R.uniform(0, 180)))
    S(f"hinge{i}_screws", g.merge([a for a, b in sj]), m_hinge, attr={"rub": lambda v: .4}); S(f"hinge{i}_slots", g.merge([b for a, b in sj]), m_grime); L(f"hinge{i}_lscrews", g.merge([a for a, b in sl]), m_hinge, attr={"rub": lambda v: .4}); L(f"hinge{i}_lslots", g.merge([b for a, b in sl]), m_grime)
# hinge-pin stop on the middle hinge: rubber pad on the door face, rubber pad that meets the casing at the open angle
zt = D.HINGE_Z[1] + D.HINGE_H / 2 + .0085; a = math.radians(-97.6); c_, s_ = math.cos(a), math.sin(a); rot = lambda x, y: (px + c_ * x - s_ * y, py + s_ * x + c_ * y)
e1 = (px - .034, py - .0075); e2w = (.033, -.0185); e2 = rot(*e2w); n2 = Vector((*rot(e2w[0], e2w[1] + 1), 0)) - Vector((*rot(*e2w), 0)); p1 = Vector((*e1, zt)); p2 = Vector((*e2, zt)); O = Vector((px, py, zt)); dirv = lambda p: (p - O).normalized()
L("pinstop", g.merge([g.lathe([(.0046, -.0055), (.0051, -.0055), (.0054, -.0050), (.0054, .0025), (.0050, .0032), (.0046, .0032)], (0, 0, 1), O, 32), g.lathe([(.0034, .004), (.0034, (p1 - O).length - .001), (.0050, (p1 - O).length + .001), (.0050, (p1 - O).length + .003), (0, (p1 - O).length + .004)], dirv(p1), O, 20), g.lathe([(.0029, .004), (.0029, (p2 - O).length + .002), (0, (p2 - O).length + .003)], dirv(p2), O, 20)]), m_brass)
gap1 = (D.LY0 - p1.y); L("pinstop_pads", g.merge([g.lathe([(.0062, -.002), (.0066, .002), (.0066, gap1 - .001), (.0058, gap1 + .0001), (0, gap1 + .0001)], (0, 1, 0), p1, 24), g.lathe([(.0062, -.002), (.0066, .002), (.0066, .0080), (.0058, .0089), (0, .0090)], n2, p2, 24)]), M.plain("pad", A, (.30, .27, .22, 1), (.14, .12, .10, 1), .7, 80, 4e-5))

# ---------- keyframes from core/door.json ----------
J = json.load(open(os.path.join(ROOT, "core", "door.json"))); DT = np.array(J["data"]); sc.frame_start, sc.frame_end, sc.render.fps = 1, J["frames"], J["fps"]
def bake(ob, path, idx, vals):
    vals = np.asarray(vals, float); keep = np.ones(len(vals), bool); keep[1:-1] = (np.abs(vals[1:-1] - vals[:-2]) > 1e-7) | (np.abs(vals[1:-1] - vals[2:]) > 1e-7); fr = np.arange(1, len(vals) + 1)[keep]; v = vals[keep]
    ad = ob.animation_data_create(); 
    if not ad.action: ad.action = bpy.data.actions.new("DOOR_" + ob.name.replace("DOOR_", ""))
    fc = ad.action.fcurve_ensure_for_datablock(ob, path, index=idx); fc.keyframe_points.add(len(fr)); fc.keyframe_points.foreach_set("co", np.stack([fr, v], 1).astype(np.float32).ravel()); fc.keyframe_points.foreach_set("interpolation", np.full(len(fr), 1, np.int32)); fc.update(); print("keys", ob.name, path, len(fr))
bake(leaf, "rotation_euler", 2, np.radians(DT[:, 0])); [bake(p, "rotation_euler", 1, np.radians(DT[:, 1])) for p in pin_l.values()]; bake(bolt, "location", 0, .0118 * np.clip(DT[:, 1] / 30, 0, 1))
sc.frame_set(1)
tri = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in col.objects if o.type == "MESH"); print("objects", len(col.objects), "triangles", tri, "motion", J["version"])
rel = "//../../assets/DOOR/" if TEST else "//../assets/DOOR/"
for im in bpy.data.images: im.filepath = rel + im.name.replace("DOOR_", "")
bpy.ops.wm.save_as_mainfile(filepath=TMP, compress=True, relative_remap=False); os.replace(TMP, OUTP); print("SAVED", OUTP)
