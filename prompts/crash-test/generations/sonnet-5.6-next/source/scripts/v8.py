"""The sedan's V8 and its whole engine bay. Every part is a separate object."""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix

import lib as L
import engparts as EP
from mats import M

PI = math.pi
E = np.array((1.545, 0.0, 0.43))          # crank centre
S45 = math.sin(PI / 4)
DIR = {1: np.array((0.0, S45, S45)), -1: np.array((0.0, -S45, S45))}     # bank axis
OUT = {1: np.array((0.0, S45, -S45)), -1: np.array((0.0, -S45, -S45))}   # bank outward normal
BORES = {1: [1.385, 1.500, 1.615, 1.730], -1: [1.405, 1.520, 1.635, 1.750]}
THROW, ROD, BORE = 0.044, 0.145, 0.046
PHI = [0.0, PI / 2, 3 * PI / 2, PI]       # cross-plane crank


def bp(side, x, r, u=0.0):
    """Point in a bank frame: r along the bore axis from the crank, u outward."""
    p = DIR[side] * r + OUT[side] * u
    return np.array((x, E[1] + p[1], E[2] + p[2]))


def bank_prism(name, side, outline_ur, x0, x1, mat, bev=0.0, holes=()):
    """Extrude a (u, r) cross-section along the crank axis."""
    o = L.prism(name, outline_ur, x0, x1, M(mat), bev, holes=holes, sharp=35)
    D, O = DIR[side], OUT[side]
    Mx = Matrix(((0, 0, 1, 0), (O[1], D[1], 0, E[1]), (O[2], D[2], 0, E[2]), (0, 0, 0, 1)))
    L.xform(o, Mx)
    L.fix_normals(o)
    return o


class V8Builder:
    def __init__(self):
        self.V = "sedan"
        self.parts = []

    def add(self, o, group, mass, **kw):
        L.part(o, self.V, group, "engine", mass, deform="shift", **kw)
        self.parts.append(o)
        return o

    def bolt(self, pos, axis, host, r=0.0092, long=0.032):
        b = EP.bolt_at("v8_bolt_%03d" % self.nb, pos, axis, r, "zinc" if self.nb % 3 else "steel_dark", long)
        self.nb += 1
        return self.add(b, "bolt", 0.035, host=host)

    # ------------------------------------------------------------ rotating assembly
    def rotating(self):
        pins = []
        for k in range(4):
            x = (BORES[1][k] + BORES[-1][k]) / 2
            pins.append((x, PHI[k], THROW))
        mains = [1.350, 1.4525, 1.5675, 1.6825, 1.790]
        crank = EP.crankshaft("v8_crank", [m - E[0] for m in mains], [(x - E[0], p, t) for x, p, t in pins], 0.030, 0.0225, 0.083, 0.017, 0.085, 0.045)
        L.move(crank, tuple(E))
        self.add(crank, "crank", 24.0)
        for k, m in enumerate(mains):
            cap = L.prism("cap", [(-0.062, 0.006), (-0.034, 0.006), (-0.034, -0.016), (-0.018, -0.032), (0.018, -0.032), (0.034, -0.016), (0.034, 0.006), (0.062, 0.006), (0.058, -0.040), (0.026, -0.052), (-0.026, -0.052), (-0.058, -0.040)],
                          -0.013, 0.013, M("cast_iron"), 0.003)
            L.xform(cap, Matrix(((0, 0, 1, m), (1, 0, 0, 0), (0, 1, 0, E[2]), (0, 0, 0, 1))))
            self.add(cap, "maincap", 1.4)
            for dy in (-0.047, 0.047):
                self.bolt((m, dy, E[2] - 0.047), (0, 0, -1), "maincap", 0.010, 0.05)
        fw = L.prism("v8_flywheel", L.gear_outline(0.158, 0.149, 92), -0.011, 0.011, M("steel_dark"), 0.0015,
                     holes=[L.circle_pts(0.016, 14, 0.092 * math.cos(a), 0.092 * math.sin(a)) for a in np.linspace(0, 2 * PI, 7)[:-1]])
        disc = L.ring("fwface", 0.040, 0.120, 0.034, 48, M("steel"))
        fw = L.join("v8_flywheel", [fw, disc])
        L.xform(fw, Matrix(((0, 0, 1, 1.272), (1, 0, 0, 0), (0, 1, 0, E[2]), (0, 0, 0, 1))))
        self.add(fw, "flywheel", 11.0)
        n = 0
        for side in (1, -1):
            bank_ang = side * PI / 4
            for k in range(4):
                pinx = (BORES[1][k] + BORES[-1][k]) / 2
                phi = PHI[k]
                pin = np.array((BORES[side][k] * 0.5 + pinx * 0.5, THROW * math.sin(phi), E[2] + THROW * math.cos(phi)))
                th = phi - bank_ang
                s = THROW * math.cos(th) + math.sqrt(ROD ** 2 - (THROW * math.sin(th)) ** 2)
                wr = bp(side, BORES[side][k], s)
                d = wr - np.array((wr[0], pin[1], pin[2]))
                ln = float(np.linalg.norm(d))
                rod = EP.conrod("v8_rod_%d" % n, ln, 0.0245, 0.0125, 0.017)
                a = math.atan2(-d[1], d[2])
                L.rot(rod, "X", a)
                L.move(rod, (pin[0] * 0.35 + wr[0] * 0.65, pin[1], pin[2]))
                self.add(rod, "rod", 0.75)
                pis = EP.piston("v8_piston_%d" % n, BORE - 0.001, 0.036, 0.040)
                EP.align(pis, wr, DIR[side], (1, 0, 0))
                self.add(pis, "piston", 0.55)
                wp = EP.wrist_pin("v8_pin_%d" % n, 0.0115, 0.074)
                L.move(wp, tuple(wr))
                self.add(wp, "wristpin", 0.16)
                n += 1

    # ------------------------------------------------------------ block
    def block(self):
        cc = [(-0.150, -0.062), (-0.112, -0.082), (0.112, -0.082), (0.150, -0.062), (0.162, 0.030), (0.140, 0.105), (0.060, 0.128), (-0.060, 0.128), (-0.140, 0.105), (-0.162, 0.030)]
        base = L.prism("v8_block", cc, 1.322, 1.815, M("block_paint"), 0.0)
        L.xform(base, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, E[2]), (0, 0, 0, 1))))
        L.fix_normals(base)
        for side in (1, -1):
            bank = bank_prism("bank", side, [(-0.070, 0.062), (0.076, 0.066), (0.086, 0.120), (0.081, 0.195), (0.090, 0.200), (0.090, 0.2245), (-0.088, 0.2245), (-0.088, 0.200), (-0.076, 0.150)], 1.318 + (0.02 if side < 0 else 0), 1.800 + (0.015 if side < 0 else 0), "block_paint")
            L.boolean(base, bank, "UNION")
            for k in range(7):
                rx = 1.34 + k * 0.074
                rib = bank_prism("rib", side, [(0.070, 0.075), (0.098, 0.100), (0.096, 0.196), (0.078, 0.198)], rx, rx + 0.014, "block_paint")
                L.boolean(base, rib, "UNION")
        crankcav = L.cyl("cav", 0.104, 0.452, 48, M("alu_dark"), "X", 0.0)
        L.move(crankcav, (1.571, 0, E[2]))
        L.boolean(base, crankcav, "DIFFERENCE")
        for side in (1, -1):
            for x in BORES[side]:
                bore = L.cyl("bore", BORE + 0.0015, 0.20, 40, M("steel_oily"), "Z", 0.0)
                EP.align(bore, bp(side, x, 0.175), DIR[side])
                L.boolean(base, bore, "DIFFERENCE")
        for side in (1, -1):
            for x in BORES[side]:
                for dx, du in ((-0.05, -0.068), (0.05, -0.068), (-0.05, 0.070), (0.05, 0.070)):
                    h = L.cyl("hh", 0.0058, 0.05, 12, M("mesh_black"))
                    EP.align(h, bp(side, x + dx * 0.9, 0.224, du), DIR[side])
                    L.boolean(base, h, "DIFFERENCE")
        seeds = [(1.37, 0.13, 0.54), (1.50, 0.17, 0.56), (1.65, 0.12, 0.55), (1.77, 0.16, 0.55), (1.38, -0.15, 0.55), (1.53, -0.12, 0.57),
                 (1.67, -0.17, 0.55), (1.78, -0.11, 0.53), (1.40, 0.05, 0.38), (1.56, -0.12, 0.40), (1.72, 0.09, 0.39), (1.60, 0.14, 0.43), (1.44, -0.06, 0.43), (1.76, -0.08, 0.40)]
        pcs = EP.fracture_solid(base, "v8_blockpc", seeds, (1.29, -0.34, 0.31), (1.85, 0.34, 0.70), "alu_dark", 0.0065, 24.0, 3)
        for p in pcs:
            self.add(p, "block", 6.0)
        # freeze plugs and engine mounts ride on separate pieces
        n = 0
        for side in (1, -1):
            for x in (1.43, 1.56, 1.69):
                plug = L.cyl("v8_freeze_%d" % n, 0.022, 0.008, 28, M("brass"), bev=0.002)
                EP.align(plug, bp(side, x, 0.135, 0.0915), OUT[side])
                self.add(plug, "freezeplug", 0.06)
                n += 1
            mnt = bank_prism("v8_mount_%d" % (side + 1), side, [(0.086, 0.075), (0.150, 0.080), (0.150, 0.105), (0.100, 0.150), (0.086, 0.150)], 1.50, 1.62, "cast_iron", 0.006)
            self.add(mnt, "mount", 2.2)

    # ------------------------------------------------------------ heads and valvetrain
    def heads(self):
        nv = 0
        for side, tag in ((1, "l"), (-1, "r")):
            off = 0.0 if side > 0 else 0.018
            sec = [(-0.090, 0.2295), (0.090, 0.2295), (0.096, 0.262), (0.087, 0.300), (0.070, 0.322), (-0.070, 0.322), (-0.094, 0.296), (-0.096, 0.250)]
            head = bank_prism("v8_head_" + tag, side, sec, 1.322 + off, 1.800 + off, "alu_cast")
            for x in BORES[side]:
                ch = L.sphere("chamber", 0.044, 32, 16, M("steel_dark"), (1, 1, 0.42))
                EP.align(ch, bp(side, x, 0.229), DIR[side])
                L.boolean(head, ch, "DIFFERENCE")
                for u, r_, rad_, m in ((0.095, 0.264, 0.0215, "iron_rust"), (-0.095, 0.268, 0.0225, "mesh_black")):
                    port = L.cyl("port", rad_, 0.07, 22, M(m))
                    EP.align(port, bp(side, x, r_, u), OUT[side])
                    L.boolean(head, port, "DIFFERENCE")
                well = L.cyl("plugwell", 0.017, 0.07, 20, M("alu_dark"))
                EP.align(well, bp(side, x, 0.322, 0.0), DIR[side])
                L.boolean(head, well, "DIFFERENCE")
            mid = 1.566 + off
            pcs = EP.fracture_solid(head, "v8_head_%s" % tag, [(mid - 0.12, side * 0.18, 0.62), (mid + 0.12, side * 0.18, 0.62)],
                                    (1.28, side * 0.185 - 0.16, 0.46), (1.86, side * 0.185 + 0.16, 0.76), "alu_dark", 0.007, 26.0, 7 + side)
            for p in pcs:
                self.add(p, "head", 7.5, side=side)
            for x in (1.335 + off, 1.45 + off, 1.565 + off, 1.68 + off, 1.785 + off):
                for u in (-0.074, 0.074):
                    self.bolt(bp(side, x, 0.324, u), DIR[side], "head", 0.0095, 0.07)
            # twin cams with caps
            for j, u in enumerate((-0.036, 0.036)):
                lobes = [x + dx for x in BORES[side] for dx in (-0.022, 0.022)]
                cam = EP.camshaft("v8_cam_%s%d" % (tag, j), 1.332 + off - E[0], 1.806 + off - E[0], [x - E[0] for x in lobes], [(i * 1.7 + j * 2.1) % (2 * PI) for i in range(8)], 0.0105, 0.0145, 0.0082, 0.031)
                c = bp(side, E[0], 0.343, u)
                L.move(cam, tuple(c))
                self.add(cam, "cam", 2.1, side=side)
            for x, u in ((BORES[side][k] + dx, uu) for k in range(4) for dx in (-0.021, 0.021) for uu in (-0.027, 0.027)):
                v = EP.valve("v8_valve_%02d" % nv, 0.0175 if u < 0 else 0.0155, 0.100)
                EP.align(v, bp(side, x, 0.231, u), DIR[side])
                self.add(v, "valve", 0.07, side=side)
                s = EP.valve_spring("v8_vspring_%02d" % nv, 0.0108, 0.0022, 0.034)
                EP.align(s, bp(side, x, 0.307, u), DIR[side])
                self.add(s, "vspring", 0.05, side=side)
                nv += 1
            # cam cover with polished ribs
            cs = [(-0.083, 0.326), (0.083, 0.326), (0.085, 0.352), (0.074, 0.374), (0.048, 0.386), (-0.048, 0.386), (-0.074, 0.374), (-0.085, 0.352)]
            cover = bank_prism("v8_cover_" + tag, side, cs, 1.326 + off, 1.806 + off, "cover_red", 0.011)
            inner = bank_prism("inner", side, [(-0.071, 0.300), (0.071, 0.300), (0.071, 0.348), (0.055, 0.370), (-0.055, 0.370), (-0.071, 0.348)], 1.338 + off, 1.794 + off, "alu_dark")
            L.boolean(cover, inner, "DIFFERENCE")
            bits = [cover]
            for u in (-0.052, 0.052):
                rib = bank_prism("crib", side, [(u - 0.0065, 0.383), (u + 0.0065, 0.383), (u + 0.005, 0.3915), (u - 0.005, 0.3915)], 1.35 + off, 1.782 + off, "alu_machined", 0.0018)
                bits.append(rib)
            self.add(L.join("v8_cover_" + tag, bits), "cover", 2.6, side=side)
            for i, x in enumerate(np.linspace(1.337 + off, 1.795 + off, 6)):
                for u in (-0.079, 0.079):
                    self.bolt(bp(side, x, 0.360, u * 1.02), DIR[side], "cover", 0.0078, 0.03)
            if side > 0:
                cap = L.prism("v8_oilcap", L.gear_outline(0.031, 0.028, 18), 0.0, 0.022, M("plastic_black"), 0.003)
                EP.align(cap, bp(side, 1.73, 0.388, 0.012), DIR[side])
                self.add(cap, "oilcap", 0.1, side=side)
            for k, x in enumerate(BORES[side]):
                body = L.box("cb", (0.052, 0.046, 0.032), (0, 0, 0.022), M("plastic_gloss"), 0.009)
                tab = L.box("ct", (0.03, 0.022, 0.018), (0.0, 0.030 * (1), 0.025), M("plastic_grey"), 0.004)
                lab = L.box("cl", (0.03, 0.018, 0.003), (0, -0.006, 0.039), M("plastic_yellow"), 0.001)
                boot = L.cyl("boot", 0.0125, 0.07, 20, M("rubber"), bev=0.003)
                L.move(boot, (0, 0, -0.028))
                coil = L.join("v8_coil_%s%d" % (tag, k), [body, tab, lab, boot])
                EP.align(coil, bp(side, x, 0.390, 0.0), DIR[side])
                self.add(coil, "coil", 0.35, side=side)
                plug = EP.spark_plug("v8_plug_%s%d" % (tag, k))
                EP.align(plug, bp(side, x, 0.283, 0.0), DIR[side])
                self.add(plug, "plug", 0.08, side=side)
            # coil harness along the cover
            pts = [bp(side, x, 0.425, 0.030) for x in (1.34 + off, 1.43 + off, 1.55 + off, 1.66 + off, 1.77 + off)]
            wires, _ = EP.hose("v8_harness_" + tag, pts, 0.0085, 3, "plastic_gloss", clamp=False)
            for w in wires:
                self.add(w, "wire", 0.08)

    # ------------------------------------------------------------ intake and fuel
    def intake(self):
        pl = [(-0.060, 0.772), (-0.074, 0.795), (-0.064, 0.822), (-0.030, 0.838), (0.030, 0.838), (0.064, 0.822), (0.074, 0.795), (0.060, 0.772), (0.030, 0.760), (-0.030, 0.760)]
        plenum = L.prism("v8_plenum", pl, 1.372, 1.748, M("alu_cast"), 0.014, seg=3)
        L.xform(plenum, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        bits = [plenum]
        for y in (-0.036, -0.012, 0.012, 0.036):
            bits.append(L.box("prib", (0.33, 0.008, 0.009), (1.558, y, 0.840), M("alu_machined"), 0.003))
        for x in (1.40, 1.72):
            for y in (-0.05, 0.05):
                self.bolt((x, y, 0.838), (0, 0, 1), "intake", 0.0085, 0.045)
        self.add(L.join("v8_plenum", bits), "intake", 5.5)
        n = 0
        for side in (1, -1):
            for x in BORES[side]:
                port = bp(side, x, 0.268, -0.096)
                end = port - OUT[side] * 0.012
                pts = [(x, -side * 0.052, 0.790), (x, -side * 0.034, 0.842), (x, side * 0.028, 0.862), (x, side * 0.088, 0.828), (x, side * 0.118, 0.760), tuple(end)]
                path = L.catmull(pts, 10)
                run = L.sweep("run", path, 0.0235, 20, M("alu_cast"))
                fl = L.box("flange", (0.07, 0.07, 0.014), (0, 0, 0), M("alu_cast"), 0.006)
                EP.align(fl, port - OUT[side] * 0.008, OUT[side])
                o = L.join("v8_runner_%d" % n, [run, fl])
                self.add(o, "runner", 0.85, side=side)
                for dx in (-0.030, 0.030):
                    self.bolt(port - OUT[side] * 0.018 + np.array((dx, 0, 0)) + DIR[side] * 0.022, -OUT[side], "runner", 0.0075, 0.028)
                inj = L.lathe("v8_injector_%d" % n, [(0, 0), (0.0045, 0.001), (0.0065, 0.012), (0.0095, 0.014), (0.0095, 0.038), (0.0072, 0.040), (0.0072, 0.052), (0, 0.052)], 18, M("steel"))
                clip = L.box("conn", (0.012, 0.022, 0.016), (0, 0.014, 0.03), M("plastic_blue"), 0.003)
                inj = L.join("v8_injector_%d" % n, [inj, clip])
                base = bp(side, x, 0.300, -0.116)
                EP.align(inj, base, bp(side, x, 0.352, -0.125) - base)
                self.add(inj, "injector", 0.11, side=side)
                n += 1
            rail = L.sweep("v8_fuelrail_%d" % (side + 1), [bp(side, x, 0.355, -0.126) for x in np.linspace(1.355, 1.775, 12)], 0.0135, 16, M("satin_chrome"))
            nuts = []
            for x in (1.353, 1.777):
                nt = L.prism("nut", L.circle_pts(0.017, 6), -0.012, 0.012, M("gold_zinc"), 0.002)
                EP.align(nt, bp(side, x, 0.355, -0.126), (1, 0, 0), (0, 0, 1))
                nuts.append(nt)
            self.add(L.join("v8_fuelrail_%d" % (side + 1), [rail] + nuts), "fuelrail", 0.9, side=side)
        # throttle body
        tb = L.ring("v8_throttle", 0.040, 0.056, 0.060, 40, M("alu_machined"), "X", 0.004)
        plate = L.cyl("butterfly", 0.040, 0.003, 36, M("brass"), "X")
        L.rot(plate, "Y", 0.5)
        motor = L.box("tbm", (0.05, 0.05, 0.065), (0.0, -0.072, 0.0), M("plastic_black"), 0.012)
        fl = L.ring("tbf", 0.04, 0.068, 0.012, 40, M("alu_cast"), "X", 0.003)
        L.move(fl, (-0.034, 0, 0))
        tbj = L.join("v8_throttle", [tb, plate, motor, fl])
        L.move(tbj, (1.783, 0, 0.798))
        self.add(tbj, "throttle", 1.1)
        for a in (0.78, 2.36, 3.93, 5.5):
            self.bolt((1.756, 0.060 * math.cos(a), 0.798 + 0.060 * math.sin(a)), (1, 0, 0), "throttle", 0.0072, 0.03)
        valley = L.box("v8_valleycover", (0.45, 0.13, 0.018), (1.56, 0, 0.607), M("alu_dark"), 0.006)
        self.add(valley, "valley", 1.2)

    # ------------------------------------------------------------ exhaust
    def headers(self):
        for side, tag in ((1, "l"), (-1, "r")):
            coll_pt = np.array((1.335, side * 0.325, 0.315))
            for k, x in enumerate(BORES[side]):
                port = bp(side, x, 0.264, 0.095)
                outp = port + OUT[side] * 0.052
                mid = np.array((x - 0.015 - 0.012 * k, side * (0.352 + 0.008 * (k % 2)), 0.455))
                low = np.array((x * 0.55 + 1.37 * 0.45, side * (0.345 + 0.006 * k), 0.355))
                end = coll_pt + np.array((0.055, side * 0.014 * (k % 2), 0.014 * (k // 2)))
                path = L.catmull([port + OUT[side] * 0.002, outp, mid, low, end], 12)
                pipe = L.sweep("pipe", path, 0.0215, 20, M("header"))
                fl = L.box("fl", (0.068, 0.062, 0.012), (0, 0, 0), M("steel_dark"), 0.005)
                EP.align(fl, port + OUT[side] * 0.008, OUT[side])
                weld = L.torus("weld", 0.0225, 0.0035, 28, 8, M("header"))
                EP.align(weld, port + OUT[side] * 0.017, OUT[side])
                o = L.join("v8_header_%s%d" % (tag, k), [pipe, fl, weld])
                self.add(o, "header", 1.0, side=side)
                for dx in (-0.027, 0.027):
                    self.bolt(port + OUT[side] * 0.016 + np.array((dx, 0, 0)) - DIR[side] * 0.020, OUT[side], "header", 0.0078, 0.03)
            path = L.catmull([coll_pt + np.array((0.065, 0, 0.012)), coll_pt + np.array((-0.01, 0, -0.012)), (1.20, side * 0.30, 0.27), (1.09, side * 0.25, 0.255)], 12)
            col = L.sweep("v8_collector_%s" % tag, path, np.linspace(0.043, 0.030, len(path)), 22, M("header"))
            flg = L.ring("cflg", 0.028, 0.052, 0.016, 28, M("steel_dark"), "X", 0.003)
            L.move(flg, (1.10, side * 0.252, 0.256))
            self.add(L.join("v8_collector_%s" % tag, [col, flg]), "collector", 1.8, side=side)
            o2 = EP.spark_plug("v8_o2sensor_%s" % tag)
            EP.align(o2, (1.215, side * 0.335, 0.285), (0, side, 0.3))
            self.add(o2, "wire", 0.1, side=side)

    # ------------------------------------------------------------ bottom end covers
    def lower(self):
        pan = L.prism("v8_oilpan", [(1.325, 0.352), (1.815, 0.352), (1.805, 0.305), (1.62, 0.298), (1.58, 0.236), (1.35, 0.236), (1.33, 0.262)], -0.135, 0.135, M("alu_cast"), 0.022, seg=3)
        L.xform(pan, Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        L.fix_normals(pan)
        bits = [pan, L.box("panrail", (0.50, 0.30, 0.012), (1.57, 0, 0.349), M("alu_cast"), 0.003)]
        for k in range(8):
            bits.append(L.box("panfin", (0.20, 0.006, 0.012), (1.465, -0.10 + k * 0.0285, 0.233), M("alu_cast"), 0.002, 1))
        drain = L.prism("drain", L.circle_pts(0.016, 6), -0.009, 0.009, M("zinc"), 0.002)
        EP.align(drain, (1.324, 0.0, 0.262), (1, 0, 0), (0, 1, 0))
        bits.append(drain)
        self.add(L.join("v8_oilpan", bits), "oilpan", 6.5)
        for x in np.linspace(1.34, 1.80, 6):
            for y in (-0.142, 0.142):
                self.bolt((x, y, 0.346), (0, 0, -1), "oilpan", 0.0075, 0.028)
        filt = L.lathe("v8_oilfilter", [(0, 0), (0.040, 0.0), (0.045, 0.006), (0.045, 0.095), (0.042, 0.105), (0.030, 0.108), (0, 0.108)], 36, M("plastic_blue"))
        band = L.ring("band", 0.044, 0.0462, 0.03, 36, M("plastic_white"))
        L.move(band, (0, 0, 0.055))
        nutf = L.prism("fnut", L.circle_pts(0.018, 6), 0.108, 0.122, M("steel"), 0.002)
        filt = L.join("v8_oilfilter", [filt, band, nutf])
        EP.align(filt, (1.745, 0.165, 0.350), (0, 0.85, -0.52))
        self.add(filt, "oilfilter", 0.5)
        tc = [(-0.150, 0.355), (0.150, 0.355), (0.168, 0.47), (0.225, 0.62), (0.185, 0.665), (0.085, 0.635), (0.04, 0.60), (-0.04, 0.60), (-0.085, 0.635), (-0.185, 0.665), (-0.225, 0.62), (-0.168, 0.47)]
        cover = L.prism("v8_timingcover", tc, 1.818, 1.842, M("alu_cast"), 0.006)
        L.xform(cover, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        bits = [cover]
        for y, z, r in ((0.0, E[2], 0.075), (0.0, 0.57, 0.052)):
            boss = L.ring("boss", r * 0.55, r, 0.012, 40, M("alu_cast"), "X", 0.003)
            L.move(boss, (1.845, y, z))
            bits.append(boss)
        self.add(L.join("v8_timingcover", bits), "timing", 3.4)
        for y, z in ((-0.138, 0.372), (0.138, 0.372), (-0.157, 0.47), (0.157, 0.47), (-0.205, 0.615), (0.205, 0.615), (-0.10, 0.62), (0.10, 0.62), (0.0, 0.363), (-0.17, 0.545), (0.17, 0.545)):
            self.bolt((1.845, y, z), (1, 0, 0), "timing", 0.0078, 0.03)
        # timing chain and sprockets hide behind the cover and spill when it lets go
        cr = EP.camshaft("v8_cranksprocket", -0.006, 0.006, [], [], 0.018, 0.0, 0.0, 0.048)
        L.move(cr, (1.806, 0, E[2]))
        self.add(cr, "sprocket", 0.6)
        chain_circles = [(0.0, E[2], 0.050, 1), (-0.152, 0.612, 0.040, 1), (0.152, 0.612, 0.040, 1)]
        path2 = EP.belt_path([(0.0, E[2], 0.050, 1), (0.150, 0.612, 0.040, 1), (-0.150, 0.612, 0.040, 1)])
        P = np.stack([np.full(len(path2), 1.808), path2[:, 0], path2[:, 1]], 1)
        P = L.resample(np.vstack([P, P[:1]]), 96)
        links = []
        for i in range(len(P) - 1):
            d = P[i + 1] - P[i]
            lk = L.box("link", (0.012, 0.0058, 0.018), (0, 0, 0), M("steel_oily"), 0.0022, 1)
            EP.align(lk, (P[i] + P[i + 1]) / 2, d, (1, 0, 0))
            links.append(lk)
        for g in range(4):
            self.add(L.join("v8_chain_%d" % g, links[g * len(links) // 4:(g + 1) * len(links) // 4]), "chain", 0.25)

    # ------------------------------------------------------------ front accessories
    def accessories(self):
        XB = 1.884
        circles = [  # (y, z, r, wrap)
            (0.0, E[2], 0.086, 1), (-0.218, 0.392, 0.060, 1), (-0.118, 0.490, 0.031, -1), (-0.222, 0.612, 0.056, 1),
            (0.0, 0.585, 0.060, -1), (0.205, 0.668, 0.034, 1), (0.130, 0.520, 0.034, -1)]
        names = [("v8_pulley_crank", "crank", 2.8), ("v8_pulley_ac", "ac", 0.8), ("v8_pulley_tensioner", "tensioner", 0.45), ("v8_pulley_ps", "ps", 0.8),
                 ("v8_pulley_waterpump", "wp", 0.9), ("v8_pulley_alt", "alt", 0.45), ("v8_pulley_idler", "idler", 0.4)]
        for (y, z, r, s), (nm, key, mass) in zip(circles, names):
            p = EP.pulley(nm, r - 0.004, 0.036, 6 if r > 0.05 else 5, 6 if r > 0.045 else 0, "zinc" if r < 0.05 else "steel_dark", damper=(key == "crank"))
            L.move(p, (XB, y, z))
            self.add(p, "pulley", mass)
            self.bolt((XB + 0.036, y, z), (1, 0, 0), "pulley", 0.0105, 0.04)
        for b in EP.serpentine("v8", XB, circles, 0.030, 6):
            self.add(b, "belt", 0.12)
        alt = EP.alternator("v8_alternator", 0.063, 0.115)
        L.move(alt, (1.790, 0.236, 0.690))
        self.add(alt, "accessory", 6.0)
        ac = EP.finned_housing("v8_accompressor", 0.066, 0.145, 9, 0.071)
        L.move(ac, (1.774, -0.232, 0.390))
        hub = L.cyl("achub", 0.03, 0.035, 24, M("steel"), "X", 0.005)
        L.move(hub, (1.855, -0.218, 0.392))
        ports = L.box("acports", (0.07, 0.04, 0.03), (1.76, -0.232, 0.462), M("alu_machined"), 0.008)
        self.add(L.join("v8_accompressor", [ac, hub, ports]), "accessory", 5.5)
        ps = L.cyl("psbody", 0.052, 0.09, 32, M("cast_iron"), "X", 0.014)
        L.move(ps, (1.802, -0.222, 0.612))
        res = L.lathe("psres", [(0, 0), (0.036, 0.0), (0.040, 0.012), (0.040, 0.062), (0.022, 0.080), (0.022, 0.092), (0, 0.092)], 28, M("plastic_black"))
        L.move(res, (1.79, -0.245, 0.645))
        self.add(L.join("v8_pspump", [ps, res]), "accessory", 3.0)
        wpb = L.lathe("v8_waterpump", [(0, 0), (0.090, 0), (0.092, 0.012), (0.072, 0.020), (0.056, 0.030), (0.030, 0.036), (0.026, 0.050), (0, 0.050)], 40, M("alu_cast"))
        L.xform(wpb, Matrix.Rotation(PI / 2, 4, "Y"))
        L.move(wpb, (1.815, 0, 0.585))
        neck = L.sweep("wpneck", [(1.828, 0.03, 0.57), (1.85, 0.075, 0.55), (1.872, 0.105, 0.53)], 0.027, 18, M("alu_cast"))
        self.add(L.join("v8_waterpump", [wpb, neck]), "accessory", 3.2)
        therm = L.cyl("v8_thermostat", 0.036, 0.055, 28, M("alu_cast"), "X", 0.012)
        L.move(therm, (1.838, -0.055, 0.688))
        self.add(therm, "accessory", 0.6)
        for nm, y, z, r in (("v8_idlerarm", -0.14, 0.50, 0.018), ("v8_altbracket", 0.205, 0.615, 0.02), ("v8_acbracket", -0.175, 0.37, 0.02)):
            br = L.sweep(nm, [(1.838, y * 0.55, z - 0.02), (1.852, y * 0.9, z), (1.852, y, z + 0.015)], r, 12, M("alu_cast"))
            self.add(br, "bracket", 0.8)
        for y, z in ((0.10, 0.58), (-0.105, 0.60), (0.185, 0.635), (-0.19, 0.66), (0.252, 0.73), (-0.17, 0.34), (-0.285, 0.43), (0.05, 0.66), (-0.05, 0.515)):
            self.bolt((1.856, y, z), (1, 0, 0), "accessory", 0.0085, 0.04)

    # ------------------------------------------------------------ cooling pack
    def cooling(self):
        X = 2.105
        for sgn, tag in ((1, "l"), (-1, "r")):
            y0, y1 = (0.001, 0.335) if sgn > 0 else (-0.335, -0.001)
            core = EP.radiator_half("v8_rad_core_" + tag, X, y0, y1, 0.300, 0.668, 0.036, 22, "fins", "alu_machined", jag_side=-sgn, seed=3 + sgn)
            self.add(core, "radiator", 3.6, side=sgn)
            tank = L.box("tk", (0.064, 0.056, 0.43), (X, sgn * 0.366, 0.484), M("plastic_black"), 0.016, 3)
            bits = [tank]
            for k in range(7):
                bits.append(L.box("trib", (0.070, 0.062, 0.008), (X, sgn * 0.366, 0.30 + k * 0.062), M("plastic_black"), 0.003, 1))
            neck = L.cyl("neck", 0.027, 0.06, 24, M("plastic_black"), "X", 0.004)
            L.move(neck, (X - 0.05, sgn * 0.362, 0.66 if sgn < 0 else 0.335))
            bits.append(neck)
            self.add(L.join("v8_rad_tank_" + tag, bits), "rad_tank", 1.3, side=sgn)
            for z, nm in ((0.296, "bot"), (0.676, "top")):
                fr = L.box("v8_rad_frame_%s%s" % (tag, nm), (0.048, 0.335, 0.016), (X, sgn * 0.17, z), M("alu_cast"), 0.005)
                self.add(fr, "rad_frame", 0.5, side=sgn)
                self.bolt((X + 0.026, sgn * 0.30, z), (1, 0, 0), "rad_frame", 0.0085, 0.03)
            cond = EP.radiator_half("v8_condenser_" + tag, 2.158, y0 * 0.94, y1 * 0.94, 0.325, 0.610, 0.017, 20, "fins_black", "satin_chrome", jag_side=-sgn, pitch=0.0075, seed=9 + sgn)
            self.add(cond, "condenser", 1.4, side=sgn)
            endt = L.sweep("v8_condtube_" + tag, [(2.158, sgn * 0.322, 0.31), (2.158, sgn * 0.322, 0.625)], 0.014, 14, M("alu_machined"))
            self.add(endt, "condenser", 0.4, side=sgn)
            # fan with separate blades, ring pieces and motor
            cy, cz, cx = sgn * 0.170, 0.484, 2.047
            hubf = L.lathe("hb", [(0, -0.026), (0.040, -0.026), (0.047, -0.012), (0.047, 0.014), (0.036, 0.024), (0.012, 0.028), (0, 0.028)], 36, M("plastic_black"))
            L.xform(hubf, Matrix.Rotation(PI / 2, 4, "Y"))
            motor = L.cyl("mot", 0.036, 0.05, 28, M("steel_dark"), "X", 0.008)
            L.move(motor, (-0.047, 0, 0))
            cap = L.cyl("capm", 0.012, 0.008, 18, M("satin_chrome"), "X", 0.002)
            L.move(cap, (0.031, 0, 0))
            h = L.join("v8_fanhub_" + tag, [hubf, motor, cap])
            L.move(h, (cx, cy, cz))
            self.add(h, "fanhub", 1.4, side=sgn)
            for k in range(7):
                bl = EP.fan_blade("v8_fanblade_%s%d" % (tag, k), 0.044, 0.146, 0.55, 0.040, 0.076, 0.42 * sgn)
                L.rot(bl, "X", 2 * PI * k / 7 + (0.2 if sgn > 0 else 0))
                L.move(bl, (cx, cy, cz))
                self.add(bl, "fanblade", 0.07, side=sgn)
            for g in range(3):
                a0 = 2 * PI * g / 3 + 0.3
                arc = L.torus("v8_fanring_%s%d" % (tag, g), 0.155, 0.0085, 36, 10, M("plastic_black"), "Z", arc=2 * PI / 3 - 0.03)
                L.rot(arc, "Z", a0)
                L.xform(arc, Matrix.Rotation(PI / 2, 4, "Y"))
                L.move(arc, (cx, cy, cz))
                self.add(arc, "fanring", 0.18, side=sgn)
            # shroud quarters
            for qz, qn in ((1, "u"), (-1, "d")):
                outline = [(0.0, 0.0), (0.335 * sgn, 0.0), (0.335 * sgn, 0.192 * qz), (0.0, 0.192 * qz)]
                n = 20
                arc_pts = [(sgn * 0.170 + 0.166 * math.cos(PI * i / n), qz * 0.166 * math.sin(PI * i / n)) for i in range(n + 1)]
                if sgn < 0:
                    arc_pts = arc_pts[::-1]
                poly = [(0.0, 0.0)]
                pts = sorted(arc_pts, key=lambda p: abs(p[0]))
                poly = [(sgn * 0.002, 0.0), (sgn * 0.004, 0.0)] + [(p[0], p[1] if abs(p[1]) > 1e-4 else 0.0) for p in pts] + [(sgn * 0.335, 0.0), (sgn * 0.335, qz * 0.192), (sgn * 0.002, qz * 0.192)]
                try:
                    sh = L.prism("v8_shroud_%s%s" % (tag, qn), poly, -0.011, 0.011, M("plastic_black"), 0.004)
                except Exception:
                    sh = L.box("v8_shroud_%s%s" % (tag, qn), (0.335, 0.05, 0.022), (sgn * 0.17, qz * 0.17, 0), M("plastic_black"), 0.004)
                L.xform(sh, Matrix(((0, 0, 1, 2.068), (1, 0, 0, 0), (0, 1, 0, cz), (0, 0, 0, 1))))
                L.fix_normals(sh)
                self.add(sh, "fanshroud", 0.45, side=sgn)
        cap = L.cyl("v8_radcap", 0.030, 0.026, 24, M("satin_chrome"), bev=0.007)
        L.move(cap, (X, -0.366, 0.718))
        self.add(cap, "radcap", 0.15)
        sup = [L.box("sup", (0.05, 0.92, 0.04), (X + 0.004, 0, 0.262), M("frame_black"), 0.008)]
        self.add(L.join("v8_radsupport_low", sup), "radsupport", 3.0)
        for sgn, tag in ((1, "l"), (-1, "r")):
            up = L.box("v8_radsupport_up_" + tag, (0.055, 0.44, 0.038), (2.095, sgn * 0.23, 0.722), M("frame_black"), 0.009)
            self.add(up, "radsupport", 2.0, side=sgn)
            post = L.box("v8_radsupport_post_" + tag, (0.05, 0.04, 0.47), (2.100, sgn * 0.425, 0.50), M("frame_black"), 0.009)
            self.add(post, "radsupport", 1.4, side=sgn)
            self.bolt((2.095, sgn * 0.38, 0.743), (0, 0, 1), "radsupport", 0.0095, 0.035)
        bumperbar = L.sweep("v8_crashbar", L.catmull([(2.17, -0.72, 0.50), (2.235, -0.40, 0.50), (2.25, 0, 0.50), (2.235, 0.40, 0.50), (2.17, 0.72, 0.50)], 10), 0.035, 4, M("alu_machined"), up=(0, 0, 1))
        self.add(bumperbar, "crashbar", 6.0)
        # hoses
        upper = [(2.055, -0.362, 0.662), (1.975, -0.34, 0.712), (1.94, -0.20, 0.745), (1.905, -0.09, 0.710), (1.866, -0.056, 0.689)]
        lower = [(2.055, 0.362, 0.336), (1.975, 0.33, 0.325), (1.955, 0.22, 0.345), (1.93, 0.13, 0.47), (1.872, 0.105, 0.53)]
        for nm, path, r in (("v8_hose_up", upper, 0.0265), ("v8_hose_low", lower, 0.0265)):
            pcs, clamps = EP.hose(nm, path, r, 3, "hose")
            for p in pcs:
                self.add(p, "hose", 0.3)
            for c in clamps:
                self.add(c, "clamp", 0.05)
        for k, path in enumerate(([(1.33, 0.07, 0.70), (1.22, 0.14, 0.74), (1.12, 0.20, 0.66), (1.056, 0.22, 0.60)],
                                  [(1.33, -0.04, 0.68), (1.20, -0.10, 0.75), (1.10, -0.18, 0.70), (1.056, -0.22, 0.60)])):
            pcs, clamps = EP.hose("v8_hose_heat%d" % k, path, 0.016, 2, "hose")
            for p in pcs:
                self.add(p, "hose", 0.15)
            for c in clamps:
                self.add(c, "clamp", 0.03)

    # ------------------------------------------------------------ bay ancillaries
    def bay(self):
        # air box, pleated filter and corrugated intake duct
        low = L.box("v8_airbox_low", (0.255, 0.215, 0.105), (1.915, 0.505, 0.592), M("plastic_black"), 0.028, 3)
        self.add(low, "airbox", 1.2)
        filt = []
        n = 34
        pts_a = [(1.80 + 0.23 * i / n, 0.652 + (0.020 if i % 2 else 0.0)) for i in range(n + 1)]
        verts = [(x, 0.415, z) for x, z in pts_a] + [(x, 0.595, z) for x, z in pts_a]
        faces = [(i, i + 1, i + 2 + n, i + 1 + n) for i in range(n)]
        filt.append(L.obj("pleat", verts, faces, M("paper_filter"), False))
        for y in (0.41, 0.60):
            filt.append(L.box("fframe", (0.245, 0.012, 0.028), (1.915, y, 0.662), M("rubber"), 0.004))
        for x in (1.795, 2.035):
            filt.append(L.box("fframe2", (0.012, 0.19, 0.028), (x, 0.505, 0.662), M("rubber"), 0.004))
        self.add(L.join("v8_airfilter", filt), "airfilter", 0.35)
        lid = L.box("lid", (0.262, 0.222, 0.062), (1.915, 0.505, 0.705), M("plastic_black"), 0.026, 3)
        bits = [lid]
        for k in range(5):
            bits.append(L.box("lrib", (0.20, 0.012, 0.010), (1.915, 0.44 + k * 0.032, 0.738), M("plastic_black"), 0.004))
        nk = L.cyl("lidneck", 0.052, 0.05, 28, M("plastic_black"), "Y", 0.006)
        L.move(nk, (1.905, 0.38, 0.705))
        bits.append(nk)
        self.add(L.join("v8_airbox_lid", bits), "airbox", 0.9)
        pcs, clamps = EP.hose("v8_duct", [(1.905, 0.352, 0.705), (1.915, 0.25, 0.752), (1.915, 0.12, 0.790), (1.875, 0.02, 0.800), (1.818, 0.0, 0.798)], 0.048, 3, "plenum_black", True, 7)
        for p in pcs:
            self.add(p, "duct", 0.3)
        for c in clamps:
            self.add(c, "clamp", 0.05)
        snork, _ = EP.hose("v8_snorkel", [(2.04, 0.50, 0.70), (2.11, 0.47, 0.70), (2.17, 0.36, 0.69)], 0.038, 1, "plastic_black", False)
        self.add(snork[0], "duct", 0.25)
        for x, y in ((1.80, 0.40), (2.03, 0.40), (1.80, 0.61), (2.03, 0.61)):
            self.bolt((x, y, 0.738), (0, 0, 1), "airbox", 0.0072, 0.03)
        # battery
        bx, by, bz = 1.185, -0.515, 0.665
        body = [L.box("bat", (0.19, 0.255, 0.165), (bx, by, bz), M("battery"), 0.012)]
        body.append(L.box("battop", (0.18, 0.245, 0.018), (bx, by, bz + 0.09), M("plastic_black"), 0.006))
        for k in range(6):
            body.append(L.cyl("cellcap", 0.015, 0.008, 18, M("plastic_grey"), bev=0.002))
            L.move(body[-1], (bx, by - 0.09 + k * 0.036, bz + 0.101))
        body.append(L.box("lbl", (0.002, 0.20, 0.09), (bx + 0.0962, by, bz - 0.005), M("label"), 0.001, 1))
        body.append(L.box("lbl2", (0.002, 0.09, 0.025), (bx + 0.0972, by - 0.04, bz + 0.01), M("plastic_yellow"), 0.001, 1))
        for dy, m in ((-0.085, "wire_red"), (0.085, "plastic_black")):
            body.append(L.cyl("term", 0.011, 0.03, 16, M("zinc"), bev=0.002))
            L.move(body[-1], (bx + 0.05, by + dy, bz + 0.11))
            body.append(L.box("tcap", (0.055, 0.045, 0.028), (bx + 0.052, by + dy, bz + 0.122), M(m), 0.01))
        self.add(L.join("v8_battery", body), "battery", 17.0)
        self.add(L.box("v8_batterytray", (0.21, 0.28, 0.018), (bx, by, 0.572), M("frame_black"), 0.006), "tray", 0.8)
        for nm, path, m in (("v8_cable_pos", [(1.235, -0.60, 0.79), (1.33, -0.52, 0.81), (1.56, -0.43, 0.74), (1.76, -0.30, 0.76), (1.80, -0.08, 0.745), (1.79, 0.19, 0.745)], "wire_red"),
                            ("v8_cable_neg", [(1.235, -0.43, 0.79), (1.26, -0.37, 0.73), (1.24, -0.34, 0.58), (1.34, -0.24, 0.48)], "plastic_black"),
                            ("v8_cable_hv", [(1.10, -0.40, 0.84), (1.14, -0.10, 0.88), (1.20, 0.16, 0.86), (1.30, 0.30, 0.76), (1.42, 0.34, 0.68)], "wire_orange")):
            pcs, _ = EP.hose(nm, path, 0.011, 3, m, False)
            for p in pcs:
                self.add(p, "wire", 0.2)
        # fuse box and engine computer
        fb = [L.box("fb", (0.17, 0.12, 0.085), (1.44, -0.56, 0.665), M("plastic_black"), 0.018, 3), L.box("fbl", (0.15, 0.10, 0.012), (1.44, -0.56, 0.713), M("plastic_grey"), 0.006)]
        self.add(L.join("v8_fusebox", fb), "fusebox", 1.0)
        ecu = [L.box("ecu", (0.15, 0.17, 0.045), (1.64, -0.555, 0.645), M("alu_cast"), 0.008)]
        for k in range(9):
            ecu.append(L.box("efin", (0.14, 0.006, 0.014), (1.64, -0.62 + k * 0.0165, 0.672), M("alu_cast"), 0.002, 1))
        ecu.append(L.box("econ", (0.03, 0.11, 0.03), (1.555, -0.555, 0.645), M("plastic_blue"), 0.006))
        self.add(L.join("v8_ecu", ecu), "fusebox", 0.9)
        # coolant reservoir with fluid, washer bottle
        def bottle(name, pos, r, h, fluid, capm, mass):
            shell = L.lathe("sh", [(0, 0), (r * 0.85, 0), (r, 0.02), (r, h * 0.72), (r * 0.75, h * 0.92), (r * 0.32, h), (r * 0.32, h + 0.018), (0, h + 0.018)], 32, M("reservoir"))
            liq = L.lathe("lq", [(0, 0.005), (r * 0.84, 0.006), (r * 0.94, 0.022), (r * 0.94, h * 0.52), (0, h * 0.52)], 32, M("coolant_res"))
            cap_ = L.prism("bc", L.gear_outline(r * 0.40, r * 0.36, 16), h + 0.018, h + 0.042, M(capm), 0.003)
            o = L.join(name, [shell, liq, cap_])
            L.move(o, pos)
            return self.add(o, "reservoir", mass)

        bottle("v8_coolantres", (1.935, -0.515, 0.545), 0.066, 0.165, "coolant", "plastic_black", 1.3)
        bottle("v8_washer", (1.78, -0.405, 0.700), 0.042, 0.075, "coolant", "plastic_blue", 0.6)
        booster = L.lathe("boost", [(0, 0), (0.075, 0), (0.118, 0.022), (0.118, 0.07), (0.10, 0.082), (0.05, 0.088), (0, 0.088)], 44, M("frame_black"))
        L.xform(booster, Matrix.Rotation(PI / 2, 4, "Y"))
        L.move(booster, (1.047, 0.465, 0.745))
        mc = L.cyl("mc", 0.032, 0.11, 24, M("alu_cast"), "X", 0.006)
        L.move(mc, (1.19, 0.465, 0.745))
        mres = L.box("mres", (0.085, 0.07, 0.048), (1.195, 0.465, 0.805), M("reservoir"), 0.014)
        mcap = L.cyl("mcap", 0.021, 0.018, 20, M("plastic_yellow"), bev=0.004)
        L.move(mcap, (1.195, 0.465, 0.835))
        self.add(L.join("v8_brakebooster", [booster, mc, mres, mcap]), "booster", 5.0)
        for k, off in enumerate((0.018, -0.018)):
            ln = L.sweep("v8_brakeline_%d" % k, L.catmull([(1.22, 0.465 + off, 0.73), (1.28, 0.54, 0.69), (1.34, 0.56 + off, 0.60), (1.42, 0.52, 0.52)], 10), 0.0055, 8, M("steel"))
            self.add(ln, "wire", 0.08)
        brace_path = L.catmull([(1.45, 0.552, 0.842), (1.30, 0.40, 0.866), (1.235, 0.18, 0.878), (1.232, -0.18, 0.878), (1.30, -0.40, 0.866), (1.45, -0.552, 0.842)], 12)
        brace = [L.sweep("brace", brace_path, 0.0215, 20, M("alu_machined"))]
        for sgn in (1, -1):
            brace.append(L.box("bfoot", (0.10, 0.07, 0.016), (1.452, sgn * 0.56, 0.826), M("alu_machined"), 0.006))
        self.add(L.join("v8_strutbrace", brace), "strutbrace", 3.2)
        for sgn in (1, -1):
            for dx in (-0.032, 0.032):
                self.bolt((1.452 + dx, sgn * 0.575, 0.836), (0, 0, 1), "strutbrace", 0.011, 0.04)
        dip = L.sweep("v8_dipstick", L.catmull([(1.70, 0.19, 0.38), (1.72, 0.31, 0.55), (1.76, 0.335, 0.70), (1.775, 0.335, 0.745)], 10), 0.0065, 10, M("steel"))
        loop = L.torus("diploop", 0.016, 0.0055, 20, 8, M("plastic_yellow"), "X")
        L.move(loop, (1.775, 0.335, 0.762))
        self.add(L.join("v8_dipstick", [dip, loop]), "dipstick", 0.2)

    def build(self):
        self.nb = 0
        self.rotating()
        self.block()
        self.heads()
        self.intake()
        self.headers()
        self.lower()
        self.accessories()
        self.cooling()
        self.bay()
        print("V8 parts:", len(self.parts))
