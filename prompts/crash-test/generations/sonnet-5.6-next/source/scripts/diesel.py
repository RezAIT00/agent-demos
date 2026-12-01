"""Heavy-duty turbo-diesel straight six and the truck's engine bay. Every part is a separate object."""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix

import lib as L
import engparts as EP
from mats import M

PI = math.pi
CZ = 0.765                                   # crank height
CYL = [1.722 + k * 0.1345 for k in range(6)]
BORE, THROW, ROD = 0.0575, 0.060, 0.192
PHI = [0, 4 * PI / 3, 2 * PI / 3, 2 * PI / 3, 4 * PI / 3, 0]
TC = np.array((1.975, -0.385, 1.130))        # turbo centre


def yz_prism(name, outline_yz, x0, x1, mat, bev=0.0, holes=(), seg=2):
    o = L.prism(name, outline_yz, x0, x1, M(mat), bev, holes=holes, seg=seg, sharp=35)
    L.xform(o, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    L.fix_normals(o)
    return o


def impeller(name, x0, ln, r_hub, r_tip, blades, mat, wrap=0.95, splitters=True):
    """Centrifugal wheel on the X axis: inducer at x0+ln (front), exducer at x0."""
    prof = [(0, 0), (r_tip * 0.97, 0), (r_tip * 0.99, 0.006), (r_tip * 0.80, 0.011), (r_hub * 1.35, ln * 0.45), (r_hub, ln * 0.78), (r_hub * 0.82, ln * 0.98), (0, ln)]
    parts = [L.lathe(name, prof, 40, M(mat), "X")]
    nm = L.hexbolt("wnut", r_hub * 0.55, 0.016, r_hub * 0.3, 0.01, M("steel"), washer=False)
    L.xform(nm, Matrix.Rotation(PI / 2, 4, "Y"))
    L.move(nm, (ln, 0, 0))
    parts.append(nm)
    total = blades * (2 if splitters else 1)
    for b in range(total):
        short = splitters and (b % 2 == 1)
        n, m = 14, 6
        start = 0.0
        end = 0.62 if short else 0.97
        verts = []
        for side in (0, 1):
            for i in range(n + 1):
                f = start + (end - start) * i / n        # 0 = back face (large radius) -> inducer
                x = ln * f
                hubr = float(np.interp(f, [0, 0.07, 0.45, 0.78, 1.0], [r_tip * 0.9, r_tip * 0.66, r_hub * 1.3, r_hub * 0.98, r_hub * 0.82]))
                tipr = float(np.interp(f, [0, 0.12, 0.35, 0.6, 1.0], [r_tip, r_tip * 0.99, r_tip * 0.83, r_tip * 0.74, r_tip * 0.73]))
                for k in range(m + 1):
                    g = k / m
                    r = hubr + (max(tipr, hubr + 0.002) - hubr) * g
                    th = 2 * PI * b / total + wrap * (f ** 1.6) + 0.18 * g * f
                    th += (0.0011 / max(r, 0.01)) * (1 if side else -1)
                    verts.append((x + (0.004 if f < 0.1 else 0.0) * g, r * math.cos(th), r * math.sin(th)))
        w = m + 1
        base2 = (n + 1) * w
        faces = []
        for i in range(n):
            for k in range(m):
                a = i * w + k
                faces.append((a, a + 1, a + w + 1, a + w))
                faces.append((base2 + a, base2 + a + w, base2 + a + w + 1, base2 + a + 1))
            for k in (0, m):
                a = i * w + k
                faces.append((a, a + w, base2 + a + w, base2 + a))
        for k in range(m):
            for i in (0, n):
                a = i * w + k
                faces.append((a, base2 + a, base2 + a + 1, a + 1))
        o = L.obj("blade", verts, faces, M(mat), True, 45)
        L.fix_normals(o)
        parts.append(o)
    j = L.join(name, parts)
    L.move(j, (x0, 0, 0))
    return j


def volute(prefix, center, R0, R1, r0, r1, a0, a1, pieces, mat, flange_x=0.0):
    """Snail housing: a tube of growing bore wrapped around the X axis, split into breakable sectors."""
    out = []
    N = 120
    for g in range(pieces):
        f0, f1 = g / pieces, (g + 1) / pieces
        n = N // pieces + 2
        pts, radii = [], []
        for i in range(n):
            f = f0 + (f1 - f0) * i / (n - 1)
            a = a0 + (a1 - a0) * f
            R = R0 + (R1 - R0) * f
            pts.append((center[0], center[1] + R * math.cos(a), center[2] + R * math.sin(a)))
            radii.append(r0 + (r1 - r0) * f)
        outer = L.sweep("%s_%d" % (prefix, g), pts, np.array(radii), 26, M(mat), True, up=(1, 0, 0))
        bits = [outer]
        # cast parting ridge and bolt ears
        ridge_pts = []
        for i in range(n):
            f = f0 + (f1 - f0) * i / (n - 1)
            a = a0 + (a1 - a0) * f
            R = R0 + (R1 - R0) * f + (r0 + (r1 - r0) * f) * 0.99
            ridge_pts.append((center[0], center[1] + R * math.cos(a), center[2] + R * math.sin(a)))
        bits.append(L.sweep("ridge", ridge_pts, 0.0065, 8, M(mat), True))
        out.append(L.join("%s_%d" % (prefix, g), bits))
    return out


class DieselBuilder:
    def __init__(self):
        self.V = "truck"
        self.parts = []
        self.nb = 0

    def add(self, o, group, mass, **kw):
        L.part(o, self.V, group, "engine", mass, deform="shift", **kw)
        self.parts.append(o)
        return o

    def bolt(self, pos, axis, host, r=0.0125, long=0.045):
        b = EP.bolt_at("dz_bolt_%03d" % self.nb, pos, axis, r, "zinc" if self.nb % 3 else "steel_dark", long)
        self.nb += 1
        return self.add(b, "bolt", 0.08, host=host)

    # ------------------------------------------------------------ bottom end
    def rotating(self):
        mains = [CYL[0] - 0.067] + [(CYL[i] + CYL[i + 1]) / 2 for i in range(5)] + [CYL[5] + 0.067]
        pins = [(x - 2.06, PHI[i], THROW) for i, x in enumerate(CYL)]
        crank = EP.crankshaft("dz_crank", [m - 2.06 for m in mains], pins, 0.047, 0.034, 0.113, 0.024, 0.10, 0.05)
        L.move(crank, (2.06, 0, CZ))
        self.add(crank, "crank", 62.0)
        for m in mains:
            cap = yz_prism("dz_maincap", [(-0.090, 0.008), (-0.050, 0.008), (-0.050, -0.022), (-0.026, -0.046), (0.026, -0.046), (0.050, -0.022), (0.050, 0.008), (0.090, 0.008), (0.084, -0.055), (0.036, -0.072), (-0.036, -0.072), (-0.084, -0.055)], -0.018, 0.018, "cast_iron", 0.004)
            L.move(cap, (m, 0, CZ))
            self.add(cap, "maincap", 3.6)
            for dy in (-0.068, 0.068):
                self.bolt((m, dy, CZ - 0.066), (0, 0, -1), "maincap", 0.015, 0.07)
        fw = L.join("dz_flywheel", [L.prism("g", L.gear_outline(0.222, 0.212, 118), -0.016, 0.016, M("steel_dark"), 0.002,
                                            holes=[L.circle_pts(0.022, 16, 0.14 * math.cos(a), 0.14 * math.sin(a)) for a in np.linspace(0, 2 * PI, 9)[:-1]]),
                                    L.ring("h", 0.05, 0.175, 0.05, 56, M("steel"))])
        L.xform(fw, Matrix(((0, 0, 1, 1.575), (1, 0, 0, 0), (0, 1, 0, CZ), (0, 0, 0, 1))))
        self.add(fw, "flywheel", 38.0)
        for i, x in enumerate(CYL):
            phi = PHI[i]
            s = THROW * math.cos(phi) + math.sqrt(ROD ** 2 - (THROW * math.sin(phi)) ** 2)
            pin = np.array((x, THROW * math.sin(phi), CZ + THROW * math.cos(phi)))
            wr = np.array((x, 0.0, CZ + s))
            d = wr - pin
            rod = EP.conrod("dz_rod_%d" % i, float(np.linalg.norm(d)), 0.036, 0.020, 0.030)
            L.rot(rod, "X", math.atan2(-d[1], d[2]))
            L.move(rod, tuple(pin))
            self.add(rod, "rod", 2.6)
            pis = EP.piston("dz_piston_%d" % i, BORE - 0.001, 0.050, 0.058, bowl=True, mat="alu_machined", dark="steel_dark")
            L.move(pis, tuple(wr))
            self.add(pis, "piston", 2.2)
            wp = EP.wrist_pin("dz_pin_%d" % i, 0.019, 0.098)
            L.move(wp, tuple(wr))
            self.add(wp, "wristpin", 0.8)
        # camshaft, tappets and pushrods up the left side of the block
        lobes = [x + dx for x in CYL for dx in (-0.036, 0.036)]
        cam = EP.camshaft("dz_cam", 1.67 - 2.06, 2.45 - 2.06, [x - 2.06 for x in lobes], [(i * 2.2) % (2 * PI) for i in range(12)], 0.019, 0.022, 0.011, 0.0)
        L.move(cam, (2.06, 0.128, 0.880))
        self.add(cam, "cam", 9.0)
        for i, x in enumerate(lobes):
            tap = L.cyl("dz_tappet_%02d" % i, 0.017, 0.05, 20, M("steel"), "Z", 0.004)
            L.move(tap, (x, 0.128, 0.935))
            self.add(tap, "tappet", 0.18)
            rodp = L.sweep("dz_pushrod_%02d" % i, [(x, 0.128, 0.962), (x, 0.088, 1.222)], 0.0062, 10, M("steel"))
            self.add(rodp, "pushrod", 0.22)
        for nm, y, z, r, teeth in (("dz_gear_crank", 0.0, CZ, 0.062, 36), ("dz_gear_cam", 0.128, 0.880, 0.094, 54), ("dz_gear_idler", -0.09, 0.865, 0.058, 34), ("dz_gear_pump", 0.205, 0.995, 0.062, 36)):
            g = L.prism(nm, L.gear_outline(r, r * 0.9, teeth), -0.009, 0.009, M("steel_oily"), 0.0012,
                        holes=[L.circle_pts(r * 0.16, 14, r * 0.52 * math.cos(a), r * 0.52 * math.sin(a)) for a in np.linspace(0, 2 * PI, 6)[:-1]])
            boss = L.ring("gboss", r * 0.12, r * 0.30, 0.030, 28, M("steel_dark"))
            g = L.join(nm, [g, boss])
            L.xform(g, Matrix(((0, 0, 1, 2.482), (1, 0, 0, y), (0, 1, 0, z), (0, 0, 0, 1))))
            self.add(g, "gear", 2.2)

    def block(self):
        sec = [(-0.150, 0.650), (0.150, 0.650), (0.200, 0.715), (0.196, 0.800), (0.168, 0.880), (0.150, 0.905), (0.150, 1.052), (0.158, 1.056), (0.158, 1.074),
               (-0.158, 1.074), (-0.158, 1.056), (-0.138, 1.050), (-0.138, 0.905), (-0.160, 0.880), (-0.196, 0.800), (-0.200, 0.715)]
        base = yz_prism("dz_block", sec, 1.645, 2.470, "diesel_red")
        cav = L.cyl("cav", 0.130, 0.755, 56, M("cast_iron"), "X", 0.0)
        L.move(cav, (2.0575, 0, CZ))
        L.boolean(base, cav, "DIFFERENCE")
        for k in range(7):
            x = 1.668 + k * 0.1325
            for sgn in (1, -1):
                rib = yz_prism("rib", [(sgn * 0.125, 0.72), (sgn * 0.213, 0.735), (sgn * 0.208, 0.80), (sgn * 0.170, 0.905), (sgn * 0.170, 1.045), (sgn * 0.125, 1.045)][::(1 if sgn > 0 else -1)], x, x + 0.02, "diesel_red")
                L.boolean(base, rib, "UNION")
        for x in CYL:
            bore = L.cyl("bore", BORE + 0.0015, 0.25, 48, M("steel_oily"))
            L.move(bore, (x, 0, 1.00))
            L.boolean(base, bore, "DIFFERENCE")
            for dx, dy in ((-0.062, -0.095), (0.062, -0.095), (-0.062, 0.095), (0.062, 0.095), (0.0, 0.085), (0.0, -0.085)):
                h = L.cyl("wj", 0.010 if dx else 0.014, 0.08, 12, M("mesh_black"))
                L.move(h, (x + dx * 0.93, dy, 1.065))
                L.boolean(base, h, "DIFFERENCE")
        seeds = []
        rng = np.random.default_rng(8)
        for k in range(6):
            x = 1.70 + k * 0.145
            seeds.append((x + rng.uniform(-0.03, 0.03), 0.13 + rng.uniform(-0.03, 0.03), 0.99 + rng.uniform(-0.04, 0.05)))
            seeds.append((x + rng.uniform(-0.04, 0.04), -0.14 + rng.uniform(-0.03, 0.03), 0.96 + rng.uniform(-0.05, 0.06)))
        for k in range(4):
            seeds.append((1.72 + k * 0.22, rng.uniform(-0.1, 0.1), 0.69))
            seeds.append((1.78 + k * 0.2, (-1) ** k * 0.17, 0.78))
        pcs = EP.fracture_solid(base, "dz_blockpc", seeds, (1.60, -0.28, 0.60), (2.52, 0.28, 1.10), "cast_iron", 0.009, 18.0, 11)
        for p in pcs:
            self.add(p, "block", 16.0)
        for k, x in enumerate((1.78, 1.99, 2.20, 2.38)):
            plug = L.cyl("dz_freeze_%d" % k, 0.030, 0.010, 32, M("brass"), "Y", 0.003)
            L.move(plug, (x, 0.152, 0.995))
            self.add(plug, "freezeplug", 0.15)
        for sgn, tag in ((1, "l"), (-1, "r")):
            mnt = yz_prism("dz_mount_" + tag, [(sgn * 0.19, 0.72), (sgn * 0.34, 0.70), (sgn * 0.34, 0.75), (sgn * 0.20, 0.84)][::sgn], 1.92, 2.08, "frame_black", 0.01)
            self.add(mnt, "mount", 7.0)

    # ------------------------------------------------------------ head and valvegear
    def head(self):
        for g, (x0, x1) in enumerate(((1.648, 1.925), (1.925, 2.195), (2.195, 2.468))):
            gk = L.box("dz_gasket_%d" % g, (x1 - x0 - 0.002, 0.30, 0.0035), ((x0 + x1) / 2, 0, 1.0765), M("gasket"), 0.001, 1)
            for x in CYL:
                if x0 - 0.06 < x < x1 + 0.06:
                    hole = L.cyl("gh", BORE + 0.003, 0.03, 40, M("gasket"))
                    L.move(hole, (x, 0, 1.0765))
                    L.boolean(gk, hole, "DIFFERENCE")
            self.add(gk, "gasket", 0.4)
        sec = [(-0.150, 1.079), (0.150, 1.079), (0.156, 1.120), (0.146, 1.188), (0.118, 1.208), (-0.126, 1.208), (-0.154, 1.176), (-0.158, 1.110)]
        base = yz_prism("dz_head", sec, 1.648, 2.468, "diesel_red")
        for x in CYL:
            ch = L.cyl("chm", 0.050, 0.016, 32, M("steel_dark"))
            L.move(ch, (x, 0, 1.081))
            L.boolean(base, ch, "DIFFERENCE")
            for side, rad_, mat, zz in ((1, 0.030, "mesh_black", 1.140), (-1, 0.029, "iron_rust", 1.135)):
                port = L.cyl("port", rad_, 0.09, 24, M(mat), "Y")
                L.move(port, (x, side * 0.15, zz))
                L.boolean(base, port, "DIFFERENCE")
            inj = L.cyl("injwell", 0.018, 0.12, 20, M("alu_dark"))
            L.move(inj, (x, -0.022, 1.18))
            L.boolean(base, inj, "DIFFERENCE")
        pcs = EP.fracture_solid(base, "dz_headpc", [(1.78, 0.0, 1.14), (2.06, 0.03, 1.15), (2.34, -0.02, 1.13)], (1.60, -0.22, 1.05), (2.52, 0.22, 1.23), "cast_iron", 0.010, 20.0, 5)
        for p in pcs:
            self.add(p, "head", 34.0)
        nv = 0
        for i, x in enumerate(CYL):
            for dx, dy in ((-0.030, -0.030), (0.030, -0.030), (-0.030, 0.026), (0.030, 0.026)):
                v = EP.valve("dz_valve_%02d" % nv, 0.0215, 0.150)
                L.move(v, (x + dx, dy, 1.081))
                self.add(v, "valve", 0.22)
                sp = EP.valve_spring("dz_vspring_%02d" % nv, 0.0165, 0.0035, 0.040)
                L.move(sp, (x + dx, dy, 1.214))
                self.add(sp, "vspring", 0.12)
                nv += 1
            for j, dx in enumerate((-0.036, 0.036)):
                rk = L.prism("rk", [(0.092, -0.014), (0.040, -0.022), (-0.030, -0.012), (-0.036, 0.0), (-0.030, 0.008), (0.02, 0.012), (0.055, 0.022), (0.092, 0.012)], -0.011, 0.011, M("steel_oily"), 0.003)
                L.xform(rk, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
                eye = L.ring("eye", 0.008, 0.020, 0.032, 24, M("steel_dark"), "X", 0.002)
                L.move(eye, (0, 0.02, 0.004))
                rk = L.join("dz_rocker_%d_%d" % (i, j), [rk, eye])
                L.move(rk, (x + dx, 0.0, 1.250))
                self.add(rk, "rockerarm", 0.45)
            shaft = L.cyl("dz_rockershaft_%d" % i, 0.0085, 0.12, 14, M("steel"), "X", 0.002)
            L.move(shaft, (x, 0.020, 1.254))
            self.add(shaft, "rockerarm", 0.3)
            ped = L.box("dz_pedestal_%d" % i, (0.024, 0.045, 0.032), (x, 0.020, 1.230), M("steel_dark"), 0.006)
            self.add(ped, "rockerarm", 0.35)
        for x in (1.668, 1.79, 1.925, 2.06, 2.195, 2.33, 2.448):
            for y in (-0.122, 0.112):
                self.bolt((x, y, 1.212), (0, 0, 1), "head", 0.0145, 0.09)
        # ribbed rocker cover, cast aluminium
        sec = [(-0.103, 1.212), (0.093, 1.212), (0.096, 1.248), (0.072, 1.292), (0.030, 1.306), (-0.058, 1.306), (-0.096, 1.284), (-0.106, 1.246)]
        cover = yz_prism("dz_rockercover", sec, 1.672, 2.444, "alu_cast", 0.016, seg=3)
        inner = yz_prism("inner", [(-0.090, 1.180), (0.080, 1.180), (0.080, 1.246), (0.060, 1.278), (-0.070, 1.278), (-0.092, 1.250)], 1.688, 2.428, "alu_dark")
        L.boolean(cover, inner, "DIFFERENCE")
        bits = [cover]
        for y in (-0.052, -0.014, 0.024):
            bits.append(L.box("crib", (0.70, 0.014, 0.012), (2.058, y, 1.309), M("alu_machined"), 0.004))
        for x in CYL:
            bits.append(L.ring("injboss", 0.019, 0.030, 0.014, 28, M("alu_cast")))
            L.move(bits[-1], (x, -0.078, 1.300))
        self.add(L.join("dz_rockercover", bits), "cover", 9.0)
        cap = L.prism("dz_oilcap", L.gear_outline(0.042, 0.038, 18), 0, 0.030, M("plastic_black"), 0.004)
        L.move(cap, (2.40, 0.045, 1.300))
        self.add(cap, "oilcap", 0.15)
        for x in (1.70, 1.89, 2.06, 2.23, 2.42):
            for y in (-0.092, 0.084):
                self.bolt((x, y, 1.281), (0, 0, 1), "cover", 0.0105, 0.05)

    # ------------------------------------------------------------ fuel system
    def fuel(self):
        rail = [L.cyl("railbody", 0.0225, 0.66, 28, M("steel"), "X", 0.006)]
        L.move(rail[0], (2.055, 0.222, 1.225))
        for k, x in enumerate(CYL):
            n = L.prism("rn", L.circle_pts(0.015, 6), 0.0, 0.028, M("gold_zinc"), 0.0022)
            L.move(n, (x, 0.222, 1.243))
            rail.append(n)
        for x in (1.71, 2.40):
            sn = L.prism("sen", L.circle_pts(0.024, 6), -0.02, 0.02, M("brass"), 0.003)
            EP.align(sn, (x, 0.222, 1.225), (1, 0, 0), (0, 0, 1))
            rail.append(sn)
        sens = L.box("sensplug", (0.05, 0.03, 0.03), (2.44, 0.222, 1.225), M("plastic_grey"), 0.008)
        rail.append(sens)
        self.add(L.join("dz_fuelrail", rail), "fuelrail", 3.2)
        for i, x in enumerate(CYL):
            inj = [L.lathe("ib", [(0, 0), (0.008, 0.002), (0.008, 0.03), (0.0145, 0.036), (0.0145, 0.235), (0.019, 0.24), (0.019, 0.27), (0.011, 0.275), (0.011, 0.298), (0, 0.298)], 20, M("steel"))]
            sol = L.cyl("sol", 0.021, 0.035, 24, M("plastic_black"), bev=0.005)
            L.move(sol, (0, 0, 0.256))
            hx = L.prism("ihx", L.circle_pts(0.017, 6), 0.205, 0.225, M("zinc"), 0.002)
            conn = L.box("iconn", (0.024, 0.036, 0.022), (0, -0.026, 0.262), M("plastic_blue"), 0.005)
            o = L.join("dz_injector_%d" % i, inj + [sol, hx, conn])
            L.move(o, (x, -0.078, 1.045))
            self.add(o, "injector", 0.7)
            clampb = L.box("dz_injclamp_%d" % i, (0.04, 0.062, 0.014), (x, -0.058, 1.316), M("steel_dark"), 0.005)
            self.add(clampb, "injclamp", 0.2)
            path = L.catmull([(x, 0.222, 1.268), (x + 0.008, 0.214, 1.318), (x + 0.030 + 0.006 * (i % 2), 0.150, 1.346), (x + 0.032, 0.040, 1.350), (x + 0.012, -0.040, 1.346), (x, -0.078, 1.345)], 14)
            ln = [L.sweep("pipe", path, 0.0062, 12, M("satin_chrome"))]
            for end, d in ((path[0], path[1] - path[0]), (path[-1], path[-2] - path[-1])):
                nut = L.prism("ln", L.circle_pts(0.0118, 6), -0.004, 0.018, M("zinc"), 0.0018)
                EP.align(nut, end, d, (1, 0, 0))
                ln.append(nut)
            self.add(L.join("dz_injline_%d" % i, ln), "injline", 0.3)
        pump = [yz_prism("pb", [(0.162, 0.935), (0.268, 0.935), (0.285, 0.985), (0.272, 1.055), (0.19, 1.068), (0.160, 1.02)], 2.325, 2.462, "alu_cast", 0.014, seg=3)]
        for a, zz in ((0.0, 1.0), ):
            for k in range(3):
                pl = L.cyl("plg", 0.028, 0.065, 24, M("steel_dark"), "Y", 0.007)
                L.move(pl, (2.345 + k * 0.045, 0.30, 0.985 + (k % 2) * 0.045))
                pump.append(pl)
        self.add(L.join("dz_hppump", pump), "accessory", 8.0)
        for nm, pts in (("dz_fuelpipe_0", [(2.35, 0.265, 1.06), (2.30, 0.27, 1.15), (2.36, 0.245, 1.22), (2.41, 0.222, 1.225)]),
                        ("dz_fuelpipe_1", [(2.38, 0.31, 0.99), (2.24, 0.36, 1.05), (2.02, 0.38, 1.10), (1.80, 0.44, 1.16)])):
            self.add(L.sweep(nm, L.catmull(pts, 12), 0.0095, 10, M("steel")), "fuelpipe", 0.3)
        for k, (x, y, z) in enumerate(((1.74, 0.46, 1.08), (1.90, 0.60, 1.10))):
            can = L.lathe("fc", [(0, 0), (0.052, 0.002), (0.058, 0.012), (0.058, 0.15), (0.048, 0.162), (0, 0.162)], 36, M("steel_dark" if k else "plastic_white"))
            headc = L.cyl("fh", 0.062, 0.048, 36, M("alu_cast"), bev=0.012)
            L.move(headc, (0, 0, 0.185))
            band = L.ring("fb", 0.057, 0.0592, 0.035, 36, M("plastic_blue"))
            L.move(band, (0, 0, 0.08))
            o = L.join("dz_fuelfilter_%d" % k, [can, headc, band])
            L.move(o, (x, y, z - 0.08))
            self.add(o, "fuelfilter", 2.4)

    # ------------------------------------------------------------ air path: turbo, intake, exhaust, charge pipes
    def turbo(self):
        cx, cy, cz = TC
        comp_x = cx + 0.105
        for k, o in enumerate(volute("dz_compvolute", (comp_x, cy, cz), 0.100, 0.122, 0.020, 0.062, 0.55, 0.55 - 1.93 * PI, 3, "alu_cast")):
            self.add(o, "turbo_comp", 3.2)
        bell = L.lathe("dz_inletbell", [(0.081, -0.004), (0.116, -0.004), (0.120, 0.012), (0.100, 0.030), (0.090, 0.075), (0.103, 0.088), (0.101, 0.100), (0.083, 0.100), (0.077, 0.080), (0.076, 0.030), (0.081, -0.004)], 64, M("alu_cast"), "X", closed=True)
        L.move(bell, (comp_x + 0.012, cy, cz))
        self.add(bell, "turbo_bell", 1.6)
        for a in range(6):
            ang = 2 * PI * a / 6
            self.bolt((comp_x + 0.020, cy + 0.110 * math.cos(ang), cz + 0.110 * math.sin(ang)), (1, 0, 0), "turbo_bell", 0.0095, 0.035)
        wheel = impeller("dz_compwheel", 0.0, 0.086, 0.020, 0.072, 7, "alu_machined", 0.95)
        L.move(wheel, (comp_x - 0.012, cy, cz))
        self.add(wheel, "turbo_wheel", 0.9)
        back = L.join("dz_backplate", [L.cyl("bp", 0.118, 0.016, 64, M("alu_cast"), "X", 0.004), L.ring("bp2", 0.04, 0.085, 0.03, 48, M("steel_dark"), "X", 0.004)])
        L.move(back, (comp_x - 0.030, cy, cz))
        self.add(back, "turbo_core", 1.4)
        chra = [L.cyl("chra", 0.060, 0.085, 40, M("cast_iron"), "X", 0.012)]
        for dx in (-0.028, 0.0, 0.028):
            chra.append(L.ring("cr", 0.055, 0.072, 0.012, 40, M("cast_iron"), "X", 0.003))
            L.move(chra[-1], (dx, 0, 0))
        oil = L.prism("oilfit", L.circle_pts(0.018, 6), 0.062, 0.092, M("gold_zinc"), 0.002)
        chra.append(oil)
        core = L.join("dz_chra", chra)
        L.move(core, (cx + 0.025, cy, cz))
        self.add(core, "turbo_core", 4.5)
        shaft = L.cyl("dz_turboshaft", 0.0085, 0.22, 16, M("chrome"), "X", 0.002)
        L.move(shaft, (cx + 0.002, cy, cz))
        self.add(shaft, "turbo_wheel", 0.3)
        turb = impeller("dz_turbwheel", 0.0, 0.062, 0.017, 0.062, 11, "iron_rust", -0.75, False)
        L.rot(turb, "Z", PI)
        L.move(turb, (cx - 0.045, cy, cz))
        self.add(turb, "turbo_wheel", 1.1)
        turb_x = cx - 0.078
        for o in volute("dz_turbvolute", (turb_x, cy, cz), 0.092, 0.112, 0.020, 0.056, 2.75, 2.75 + 1.9 * PI, 2, "iron_rust"):
            self.add(o, "turbo_turb", 7.0)
        outlet = L.lathe("dz_turbooutlet", [(0.052, 0.0), (0.096, 0.0), (0.096, 0.012), (0.070, 0.022), (0.064, 0.072), (0.080, 0.080), (0.080, 0.092), (0.054, 0.092), (0.052, 0.0)], 48, M("iron_rust"), "X", closed=True)
        L.xform(outlet, Matrix.Scale(-1, 4, (1, 0, 0)))
        L.fix_normals(outlet)
        L.move(outlet, (turb_x - 0.012, cy, cz))
        self.add(outlet, "turbo_turb", 2.6)
        clampv = L.ring("dz_vband", 0.094, 0.112, 0.022, 56, M("satin_chrome"), "X", 0.004)
        L.move(clampv, (turb_x + 0.030, cy, cz))
        self.add(clampv, "turbo_core", 0.4)
        act = [L.cyl("can", 0.042, 0.065, 32, M("gold_zinc"), "X", 0.014)]
        L.move(act[0], (cx + 0.13, cy - 0.03, cz - 0.185))
        act.append(L.sweep("rodw", [(cx + 0.095, cy - 0.03, cz - 0.185), (cx - 0.06, cy - 0.03, cz - 0.165)], 0.007, 10, M("steel")))
        act.append(L.box("brk", (0.05, 0.012, 0.085), (cx + 0.10, cy - 0.03, cz - 0.14), M("steel_dark"), 0.004))
        self.add(L.join("dz_wastegate", act), "turbo_core", 1.1)
        for k, pts in enumerate(([(cx + 0.02, cy + 0.01, cz + 0.085), (cx + 0.02, cy + 0.06, cz + 0.12), (cx + 0.0, cy + 0.15, cz + 0.09), (cx - 0.03, -0.17, 1.17)],
                                 [(cx + 0.02, cy, cz - 0.065), (cx + 0.02, cy + 0.07, cz - 0.17), (cx + 0.0, cy + 0.17, cz - 0.23), (cx, -0.185, 0.87)])):
            self.add(L.sweep("dz_turbooil_%d" % k, L.catmull(pts, 12), 0.0095, 12, M("satin_chrome")), "wire", 0.2)
        down = L.catmull([(turb_x - 0.104, cy, cz), (1.74, -0.385, 1.115), (1.65, -0.37, 1.00), (1.60, -0.35, 0.82), (1.555, -0.33, 0.66)], 14)
        for g in range(2):
            seg = down[g * (len(down) - 1) // 2: (g + 1) * (len(down) - 1) // 2 + 1]
            self.add(L.sweep("dz_downpipe_%d" % g, seg, 0.064, 24, M("header")), "downpipe", 3.6)
        # exhaust manifold in three castings
        for g, xs in enumerate(((CYL[0], CYL[1]), (CYL[2], CYL[3]), (CYL[4], CYL[5]))):
            bits = []
            logy, logz = -0.232, 1.105
            x0 = xs[0] - 0.05 if g == 0 else xs[0] - 0.067
            x1 = xs[1] + 0.05 if g == 2 else xs[1] + 0.067
            bits.append(L.sweep("log", [(x, logy - 0.006 * math.sin(PI * (x - x0) / (x1 - x0)), logz - 0.004) for x in np.linspace(x0 + 0.002, x1 - 0.002, 14)], 0.043, 22, M("iron_rust")))
            for x in xs:
                stub = L.sweep("stub", L.catmull([(x, -0.158, 1.135), (x, -0.192, 1.133), (x, -0.225, 1.112)], 8), 0.033, 20, M("iron_rust"))
                fl = L.box("efl", (0.092, 0.016, 0.082), (x, -0.164, 1.135), M("iron_rust"), 0.007)
                bits += [stub, fl]
                for dx in (-0.034, 0.034):
                    self.bolt((x + dx, -0.175, 1.164), (0, -1, 0), "exmanifold", 0.011, 0.04)
                    self.bolt((x + dx, -0.175, 1.106), (0, -1, 0), "exmanifold", 0.011, 0.04)
            for xx in (x0 + 0.006, x1 - 0.006):
                col = L.ring("joint", 0.030, 0.052, 0.012, 32, M("steel_dark"), "X", 0.003)
                L.move(col, (xx, logy, logz - 0.004))
                bits.append(col)
            if g == 1:
                up = L.sweep("riser", L.catmull([(2.02, -0.232, 1.105), (1.975, -0.262, 1.100), (cx - 0.06, -0.300, 1.050), (turb_x + 0.005, cy + 0.045, cz - 0.095)], 10), 0.048, 22, M("iron_rust"))
                flg = L.box("tflange", (0.09, 0.09, 0.018), (turb_x + 0.005, cy + 0.045, cz - 0.098), M("iron_rust"), 0.008)
                bits += [up, flg]
            self.add(L.join("dz_exmanifold_%d" % g, bits), "exmanifold", 8.5)

    def intake(self):
        sec = [(0.158, 1.105), (0.226, 1.100), (0.250, 1.122), (0.250, 1.170), (0.232, 1.190), (0.172, 1.192), (0.158, 1.172)]
        man = yz_prism("dz_intakemanifold", sec, 1.668, 2.40, "alu_cast", 0.016, seg=3)
        bits = [man]
        for k in range(14):
            bits.append(L.box("imrib", (0.012, 0.012, 0.060), (1.70 + k * 0.052, 0.253, 1.145), M("alu_cast"), 0.004, 1))
        elbow = L.sweep("elbow", L.catmull([(2.385, 0.21, 1.150), (2.455, 0.215, 1.158), (2.500, 0.235, 1.205), (2.51, 0.265, 1.250)], 10), 0.056, 24, M("alu_cast"))
        heater = L.box("gridheater", (0.07, 0.125, 0.125), (2.41, 0.212, 1.150), M("alu_dark"), 0.016)
        self.add(L.join("dz_intakemanifold", bits), "intake", 8.0)
        self.add(L.join("dz_intakeelbow", [elbow, heater]), "intake_elbow", 3.4)
        for x in np.linspace(1.70, 2.36, 6):
            for z in (1.113, 1.185):
                self.bolt((x, 0.252, z), (0, 1, 0), "intake", 0.0105, 0.04)

        def charge(prefix, pts, r, pieces_mats):
            P = L.resample(L.catmull(pts, 16), 110)
            n = len(P)
            cuts = [0.0, 0.17, 0.5, 0.83, 1.0]
            for g in range(4):
                seg = P[int(cuts[g] * (n - 1)): int(cuts[g + 1] * (n - 1)) + 1]
                boot = g in (0, 3)
                o = L.sweep("%s_%d" % (prefix, g), seg, r * (1.10 if boot else 1.0), 28, M("silicone_blue" if boot else pieces_mats), True)
                self.add(o, "chargepipe", 1.2 if boot else 2.8)
            for k, f in enumerate((0.015, 0.155, 0.845, 0.985)):
                i = int(f * (n - 1))
                d = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
                c = L.ring("%s_clamp%d" % (prefix, k), r * 1.09, r * 1.19, 0.020, 40, M("satin_chrome"))
                EP.align(c, P[i], d)
                s = Vector(d.tolist()).orthogonal().normalized()
                scr = L.cyl("tb", 0.008, 0.055, 12, M("zinc"), bev=0.002)
                EP.align(scr, Vector(P[i].tolist()) + s * r * 1.23, Vector(d.tolist()).cross(s).normalized(), tuple(s))
                self.add(L.join("%s_clamp%d" % (prefix, k), [c, scr]), "clamp", 0.15)

        outx = TC[0] + 0.105
        charge("dz_hotpipe", [(outx, -0.508, 1.118), (outx + 0.01, -0.565, 1.05), (outx + 0.09, -0.58, 0.915), (2.33, -0.56, 0.83), (2.62, -0.555, 0.80), (2.79, -0.535, 0.815), (2.885, -0.505, 0.835)], 0.052, "alu_machined")
        charge("dz_coldpipe", [(2.885, 0.505, 0.835), (2.78, 0.545, 0.86), (2.66, 0.53, 0.99), (2.60, 0.42, 1.19), (2.545, 0.31, 1.275), (2.51, 0.268, 1.252)], 0.056, "mag_black")
        # air cleaner and its duct to the compressor inlet
        body = L.lathe("acb", [(0, -0.17), (0.095, -0.17), (0.128, -0.150), (0.135, -0.12), (0.135, 0.12), (0.128, 0.15), (0.095, 0.17), (0, 0.17)], 48, M("plastic_black"), "X")
        bits = [body]
        for dx in (-0.10, 0.10):
            bits.append(L.ring("acr", 0.132, 0.145, 0.016, 48, M("plastic_black"), "X", 0.004))
            L.move(bits[-1], (dx, 0, 0))
        for k in range(4):
            a = 0.5 + k * 1.5
            bits.append(L.box("aclip", (0.05, 0.022, 0.016), (0.105, 0.142 * math.cos(a), 0.142 * math.sin(a)), M("satin_chrome"), 0.005))
        port = L.cyl("acport", 0.085, 0.07, 40, M("plastic_black"), "X", 0.008)
        L.move(port, (0.195, 0, 0))
        bits.append(port)
        o = L.join("dz_aircleaner", bits)
        L.move(o, (2.31, -0.655, 1.215))
        self.add(o, "airbox", 4.2)
        element = []
        for k in range(44):
            a = 2 * PI * k / 44
            pl = L.box("pl", (0.24, 0.004, 0.032), (0, 0, 0.098), M("paper_filter"), 0.0)
            L.rot(pl, "X", a)
            element.append(pl)
        for dx in (-0.128, 0.128):
            element.append(L.ring("ec", 0.07, 0.116, 0.016, 48, M("rubber"), "X", 0.004))
            L.move(element[-1], (dx, 0, 0))
        o = L.join("dz_airfilter", element)
        L.move(o, (2.31, -0.655, 1.215))
        self.add(o, "airfilter", 1.0)
        pcs, clamps = EP.hose("dz_inletduct", [(2.525, -0.655, 1.215), (2.575, -0.60, 1.21), (2.545, -0.46, 1.17), (2.42, -0.395, 1.135), (TC[0] + 0.21, TC[1], TC[2])], 0.079, 3, "hose", True, 5)
        for p in pcs:
            self.add(p, "duct", 0.9)
        for c in clamps:
            self.add(c, "clamp", 0.2)

    # ------------------------------------------------------------ front drive
    def front(self):
        cover_o = [(-0.18, 0.70), (0.19, 0.70), (0.24, 0.80), (0.255, 0.93), (0.285, 1.0), (0.24, 1.068), (0.13, 1.055), (-0.06, 0.945), (-0.17, 0.93), (-0.20, 0.82)]
        cov = yz_prism("dz_timingcover", cover_o, 2.497, 2.522, "alu_cast", 0.008)
        bits = [cov]
        for y, z, r in ((0.0, CZ, 0.095), (0.128, 0.88, 0.11), (0.205, 0.995, 0.072)):
            bs = L.ring("tcb", r * 0.55, r, 0.012, 48, M("alu_cast"), "X", 0.003)
            L.move(bs, (2.526, y, z))
            bits.append(bs)
        self.add(L.join("dz_timingcover", bits), "timing", 9.0)
        for y, z in ((-0.165, 0.72), (0.0, 0.715), (0.175, 0.72), (0.232, 0.81), (0.24, 0.925), (0.265, 1.0), (0.225, 1.05), (0.13, 1.04), (-0.05, 0.93), (-0.165, 0.915), (-0.185, 0.82)):
            self.bolt((2.523, y, z), (1, 0, 0), "timing", 0.011, 0.04)
        XB = 2.566
        circles = [(0.0, CZ, 0.112, 1), (-0.250, 0.860, 0.072, 1), (-0.125, 0.955, 0.045, -1), (-0.185, 1.115, 0.064, 1), (0.0, 1.015, 0.085, -1),
                   (0.215, 1.170, 0.046, 1), (0.150, 0.945, 0.048, -1)]
        for (y, z, r, s), (nm, key, mass) in zip(circles, (("dz_damper", "damper", 14.0), ("dz_pulley_ac", "ac", 2.0), ("dz_pulley_tens", "tens", 1.2), ("dz_pulley_wp", "wp", 2.0),
                                                           ("dz_pulley_fan", "fan", 2.6), ("dz_pulley_alt", "alt", 1.2), ("dz_pulley_idler", "idler", 1.0))):
            p = EP.pulley(nm, r - 0.004, 0.050 if key != "damper" else 0.062, 7, 6, "steel_dark" if r > 0.06 else "zinc", damper=(key == "damper"))
            L.move(p, (XB, y, z))
            self.add(p, "pulley", mass)
            self.bolt((XB + 0.047, y, z), (1, 0, 0), "pulley", 0.0145, 0.055)
        for b in EP.serpentine("dz", XB, circles, 0.038, 6, 0.008):
            self.add(b, "belt", 0.3)
        alt = EP.alternator("dz_alternator", 0.092, 0.135)
        L.move(alt, (2.462, 0.225, 1.18))
        self.add(alt, "accessory", 12.0)
        ac = EP.finned_housing("dz_accompressor", 0.075, 0.17, 10, 0.082)
        L.move(ac, (2.43, -0.272, 0.86))
        self.add(ac, "accessory", 9.0)
        wp = L.lathe("dz_waterpump", [(0, 0), (0.095, 0), (0.098, 0.016), (0.074, 0.028), (0.060, 0.040), (0.034, 0.046), (0.030, 0.062), (0, 0.062)], 44, M("alu_cast"), "X")
        L.move(wp, (2.475, -0.185, 1.095))
        self.add(wp, "accessory", 7.0)
        therm = [L.cyl("th", 0.050, 0.07, 32, M("alu_cast"), "X", 0.014)]
        L.move(therm[0], (2.50, -0.045, 1.175))
        therm.append(L.sweep("thn", [(2.49, -0.05, 1.17), (2.54, -0.06, 1.205), (2.565, -0.07, 1.245)], 0.040, 20, M("alu_cast")))
        self.add(L.join("dz_thermostat", therm), "accessory", 1.8)
        fandrv = L.sweep("dz_fandrive", [(2.52, 0.0, 1.015), (2.63, 0.0, 1.015)], 0.045, 24, M("steel_dark"))
        self.add(fandrv, "fanhub", 3.0)
        clutch = [L.cyl("cl", 0.115, 0.045, 56, M("alu_cast"), "X", 0.012)]
        for k in range(32):
            a = 2 * PI * k / 32
            f = L.box("clfin", (0.014, 0.0055, 0.055), (0.027, 0, 0.083), M("alu_cast"), 0.002, 1)
            L.rot(f, "X", a)
            clutch.append(f)
        spr = L.spring("bimetal", 0.024, 0.004, 2.5, 0.006, M("copper"), 6, 24)
        L.xform(spr, Matrix.Rotation(PI / 2, 4, "Y"))
        L.move(spr, (0.043, 0, 0))
        clutch.append(spr)
        o = L.join("dz_fanclutch", clutch)
        L.move(o, (2.645, 0.0, 1.015))
        self.add(o, "fanhub", 6.0)
        spider = L.cyl("dz_fanhub", 0.128, 0.020, 48, M("plastic_black"), "X", 0.007)
        L.move(spider, (2.625, 0.0, 1.015))
        self.add(spider, "fanhub", 1.6)
        for k in range(9):
            bl = EP.fan_blade("dz_fanblade_%d" % k, 0.115, 0.312, 0.60, 0.070, 0.135, 0.34)
            L.rot(bl, "X", 2 * PI * k / 9 + 0.1)
            L.move(bl, (2.628, 0.0, 1.015))
            self.add(bl, "fanblade", 0.32)
        for g in range(5):
            a0 = 2 * PI * g / 5 + 0.45
            arc = L.torus("dz_shroudring_%d" % g, 0.340, 0.020, 60, 12, M("plastic_black"), "Z", arc=2 * PI / 5 - 0.03)
            L.rot(arc, "Z", a0)
            L.xform(arc, Matrix.Rotation(PI / 2, 4, "Y"))
            L.move(arc, (2.655, 0.0, 1.015))
            self.add(arc, "fanshroud", 0.8)
        for sy in (-1, 1):
            for sz in (-1, 1):
                pts = [(sy * 0.46, sz * 0.31)]
                n = 14
                for i in range(n + 1):
                    a = (PI / 2) * i / n
                    pts.append((sy * 0.345 * math.cos(a), sz * 0.345 * math.sin(a)))
                pts = [(sy * 0.46, 0.012 * sz)] + [(sy * 0.345 * math.cos(PI / 2 * i / n), sz * max(0.012, 0.345 * math.sin(PI / 2 * i / n))) for i in range(n)] + [(sy * 0.012, sz * 0.345), (sy * 0.012, sz * 0.352), (sy * 0.46, sz * 0.352)]
                try:
                    pn = yz_prism("dz_shroud_%d%d" % (sy, sz), pts, 2.668, 2.692, "plastic_black", 0.006)
                    L.move(pn, (0, 0, 1.0))
                    self.add(pn, "fanshroud", 1.0)
                except Exception as ex:
                    print("shroud", ex)

    def lower(self):
        pan = L.prism("dz_oilpan", [(1.655, 0.655), (2.455, 0.655), (2.44, 0.595), (2.12, 0.585), (2.06, 0.495), (1.70, 0.495), (1.662, 0.55)], -0.145, 0.145, M("frame_black"), 0.026, seg=3)
        L.xform(pan, Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        L.fix_normals(pan)
        bits = [pan, L.box("rail", (0.815, 0.325, 0.016), (2.055, 0, 0.652), M("steel_dark"), 0.004)]
        for k in range(6):
            bits.append(L.box("fin", (0.26, 0.008, 0.016), (1.875, -0.10 + k * 0.04, 0.492), M("frame_black"), 0.003, 1))
        self.add(L.join("dz_oilpan", bits), "oilpan", 18.0)
        for x in np.linspace(1.68, 2.43, 8):
            for y in (-0.153, 0.153):
                self.bolt((x, y, 0.645), (0, 0, -1), "oilpan", 0.0105, 0.035)
        filt = L.lathe("of", [(0, 0), (0.054, 0.0), (0.062, 0.010), (0.062, 0.168), (0.056, 0.182), (0.040, 0.186), (0, 0.186)], 40, M("plastic_white"))
        band = L.ring("ofb", 0.061, 0.0632, 0.055, 40, M("plastic_blue"))
        L.move(band, (0, 0, 0.09))
        nutf = L.prism("ofn", L.circle_pts(0.024, 6), 0.186, 0.206, M("steel"), 0.003)
        o = L.join("dz_oilfilter", [filt, band, nutf])
        EP.align(o, (2.23, -0.252, 0.835), (0.0, -0.30, -0.95))
        self.add(o, "oilfilter", 2.0)
        cooler = [L.box("oc", (0.34, 0.045, 0.14), (1.86, -0.222, 0.93), M("alu_cast"), 0.014)]
        for k in range(9):
            cooler.append(L.box("ocf", (0.30, 0.058, 0.007), (1.86, -0.226, 0.875 + k * 0.014), M("alu_machined"), 0.002, 1))
        self.add(L.join("dz_oilcooler", cooler), "accessory", 5.0)
        for x in (1.70, 2.02):
            for z in (0.875, 0.995):
                self.bolt((x, -0.252, z), (0, -1, 0), "accessory", 0.011, 0.04)
        starter = [L.cyl("st", 0.062, 0.22, 32, M("steel_dark"), "X", 0.016), L.cyl("sol", 0.033, 0.15, 24, M("zinc"), "X", 0.008)]
        L.move(starter[0], (1.77, 0.245, 0.70))
        L.move(starter[1], (1.80, 0.265, 0.785))
        self.add(L.join("dz_starter", starter), "accessory", 11.0)
        dip = L.sweep("dz_dipstick", L.catmull([(2.10, 0.20, 0.70), (2.14, 0.31, 0.95), (2.17, 0.33, 1.20), (2.18, 0.33, 1.31)], 10), 0.0085, 10, M("steel"))
        loop = L.torus("diploop", 0.022, 0.007, 22, 8, M("plastic_yellow"), "X")
        L.move(loop, (2.18, 0.33, 1.335))
        self.add(L.join("dz_dipstick", [dip, loop]), "dipstick", 0.4)

    # ------------------------------------------------------------ cooling stack
    def cooling(self):
        stacks = [("dz_intercooler", 2.878, 0.072, 0.425, 0.752, 1.205, 20, "fins", "alu_machined", 5.0),
                  ("dz_radiator", 2.748, 0.058, 0.462, 0.662, 1.312, 30, "fins_black", "alu_machined", 9.0),
                  ("dz_condenser", 2.943, 0.018, 0.430, 0.790, 1.190, 20, "fins", "satin_chrome", 2.0)]
        for nm, x, depth, half, z0, z1, rows, fm, tm, mass in stacks:
            for sgn, tag in ((1, "l"), (-1, "r")):
                y0, y1 = (0.002, half) if sgn > 0 else (-half, -0.002)
                core = EP.radiator_half("%s_core_%s" % (nm, tag), x, y0, y1, z0, z1, depth, rows, fm, tm, jag_side=-sgn, pitch=0.0095, seed=13 + sgn + rows)
                self.add(core, "intercooler" if "inter" in nm else ("radiator" if "rad" in nm else "condenser"), mass, side=sgn)
        for sgn, tag in ((1, "l"), (-1, "r")):
            tank = L.lathe("ict", [(0, -0.235), (0.045, -0.232), (0.058, -0.21), (0.058, 0.21), (0.045, 0.232), (0, 0.235)], 36, M("alu_cast"))
            L.xform(tank, Matrix.Diagonal((0.85, 1.0, 1.0, 1)))
            L.move(tank, (2.878, sgn * 0.470, 0.978))
            neck = L.cyl("icn", 0.050, 0.075, 30, M("alu_cast"), "Y", 0.006)
            L.move(neck, (2.882, sgn * 0.500, 0.835))
            self.add(L.join("dz_ictank_" + tag, [tank, neck]), "intercooler_tank", 3.0, side=sgn)
            stank = [L.box("rt", (0.085, 0.055, 0.70), (2.748, sgn * 0.495, 0.987), M("plastic_black"), 0.020, 3)]
            for k in range(9):
                stank.append(L.box("rtr", (0.092, 0.062, 0.011), (2.748, sgn * 0.495, 0.69 + k * 0.074), M("plastic_black"), 0.004, 1))
            self.add(L.join("dz_radtank_" + tag, stank), "rad_tank", 2.8, side=sgn)
            for z, nm in ((0.655, "bot"), (1.325, "top")):
                fr = L.box("dz_radframe_%s%s" % (tag, nm), (0.075, 0.462, 0.026), (2.748, sgn * 0.232, z), M("alu_cast"), 0.007)
                self.add(fr, "rad_frame", 1.6, side=sgn)
                self.bolt((2.788, sgn * 0.40, z), (1, 0, 0), "rad_frame", 0.012, 0.04)
                self.bolt((2.788, sgn * 0.12, z), (1, 0, 0), "rad_frame", 0.012, 0.04)
            post = L.box("dz_support_post_" + tag, (0.07, 0.05, 0.76), (2.84, sgn * 0.565, 1.01), M("frame_black"), 0.012)
            self.add(post, "radsupport", 5.0, side=sgn)
            up = L.box("dz_support_up_" + tag, (0.085, 0.57, 0.045), (2.80, sgn * 0.295, 1.375), M("frame_black"), 0.012)
            self.add(up, "radsupport", 6.0, side=sgn)
        self.add(L.box("dz_support_low", (0.09, 1.16, 0.055), (2.81, 0, 0.605), M("frame_black"), 0.012), "radsupport", 9.0)
        rcap = L.cyl("dz_radcap", 0.040, 0.034, 28, M("satin_chrome"), bev=0.009)
        L.move(rcap, (2.748, -0.30, 1.358))
        self.add(rcap, "radcap", 0.2)
        for nm, pts, r in (("dz_hose_up", [(2.565, -0.07, 1.245), (2.605, -0.10, 1.30), (2.66, -0.19, 1.355), (2.715, -0.30, 1.345)], 0.039),
                           ("dz_hose_low", [(2.72, 0.36, 0.67), (2.64, 0.33, 0.65), (2.56, 0.18, 0.67), (2.52, -0.08, 0.73), (2.49, -0.20, 0.98)], 0.042)):
            pcs, clamps = EP.hose(nm, pts, r, 3, "hose")
            for p in pcs:
                self.add(p, "hose", 0.7)
            for c in clamps:
                self.add(c, "clamp", 0.12)
        brace = L.sweep("dz_crashbar", [(3.00, y, 0.80) for y in np.linspace(-0.75, 0.75, 20)], 0.045, 4, M("frame_black"))
        self.add(brace, "crashbar", 14.0)

    # ------------------------------------------------------------ bay ancillaries
    def bay(self):
        for sgn, tag in ((1, "l"),):
            bx, by, bz = 2.40, sgn * 0.665, 1.075
            body = [L.box("bat", (0.30, 0.185, 0.19), (bx, by, bz), M("battery"), 0.014), L.box("top", (0.29, 0.175, 0.020), (bx, by, bz + 0.102), M("plastic_black"), 0.007)]
            for k in range(6):
                c = L.cyl("cc", 0.017, 0.010, 20, M("plastic_grey"), bev=0.002)
                L.move(c, (bx - 0.10 + k * 0.040, by, bz + 0.116))
                body.append(c)
            body.append(L.box("lbl", (0.22, 0.002, 0.10), (bx, by + sgn * 0.0935, bz - 0.006), M("label"), 0.001, 1))
            body.append(L.box("lbl2", (0.10, 0.002, 0.028), (bx - 0.05, by + sgn * 0.0945, bz + 0.012), M("plastic_red"), 0.001, 1))
            for dx, m in ((-0.095, "wire_red"), (0.095, "plastic_black")):
                t_ = L.box("tc", (0.050, 0.055, 0.032), (bx + dx, by - sgn * 0.052, bz + 0.130), M(m), 0.012)
                body.append(t_)
            self.add(L.join("dz_battery_" + tag, body), "battery", 24.0, side=sgn)
            self.add(L.box("dz_battray_" + tag, (0.32, 0.205, 0.020), (bx, by, 0.968), M("frame_black"), 0.007), "tray", 1.8, side=sgn)
        for nm, pts, m, r in (("dz_cable_pos", [(2.31, 0.612, 1.21), (2.24, 0.50, 1.29), (2.00, 0.42, 1.30), (1.82, 0.30, 1.20), (1.78, 0.27, 0.90), (1.80, 0.265, 0.80)], "wire_red", 0.0165),
                              ("dz_harness_0", [(1.55, 0.30, 1.30), (1.68, 0.12, 1.365), (1.95, 0.095, 1.37), (2.25, 0.095, 1.37), (2.43, 0.12, 1.33)], "plastic_gloss", 0.019),
                              ("dz_harness_1", [(1.55, -0.55, 1.36), (1.62, -0.30, 1.36), (1.66, -0.13, 1.34), (1.90, -0.125, 1.345), (2.30, -0.125, 1.345)], "plastic_gloss", 0.015)):
            pcs, _ = EP.hose(nm, pts, r, 3, m, False)
            for p in pcs:
                self.add(p, "wire", 0.35)

        def bottle(name, pos, r, h, fluid, capm, mass):
            shell = L.lathe("sh", [(0, 0), (r * 0.86, 0), (r, 0.025), (r, h * 0.74), (r * 0.72, h * 0.93), (r * 0.30, h), (r * 0.30, h + 0.022), (0, h + 0.022)], 32, M("reservoir"))
            liq = L.lathe("lq", [(0, 0.006), (r * 0.84, 0.007), (r * 0.94, 0.028), (r * 0.94, h * 0.45), (0, h * 0.45)], 32, M("coolant_res"))
            cap_ = L.prism("bc", L.gear_outline(r * 0.40, r * 0.36, 16), h + 0.022, h + 0.050, M(capm), 0.0035)
            o = L.join(name, [shell, liq, cap_])
            L.move(o, pos)
            return self.add(o, "reservoir", mass)

        bottle("dz_coolantres", (2.63, -0.675, 0.955), 0.062, 0.15, "coolant", "plastic_black", 2.2)
        bottle("dz_washer", (1.74, 0.66, 1.20), 0.058, 0.10, "coolant", "plastic_blue", 0.9)
        booster = L.lathe("bst", [(0, 0), (0.095, 0), (0.138, 0.028), (0.138, 0.088), (0.118, 0.10), (0.06, 0.108), (0, 0.108)], 48, M("frame_black"), "X")
        L.move(booster, (1.532, 0.52, 1.265))
        mc = L.cyl("mc", 0.040, 0.13, 28, M("alu_cast"), "X", 0.008)
        L.move(mc, (1.70, 0.52, 1.265))
        mres = L.box("mres", (0.10, 0.085, 0.052), (1.705, 0.52, 1.335), M("reservoir"), 0.016)
        mcap = L.cyl("mcap", 0.025, 0.020, 22, M("plastic_yellow"), bev=0.005)
        L.move(mcap, (1.705, 0.52, 1.368))
        self.add(L.join("dz_brakebooster", [booster, mc, mres, mcap]), "booster", 9.0)
        fb = [L.box("fb", (0.22, 0.14, 0.095), (2.06, 0.665, 1.165), M("plastic_black"), 0.022, 3), L.box("fbl", (0.20, 0.12, 0.015), (2.06, 0.665, 1.218), M("plastic_grey"), 0.007)]
        self.add(L.join("dz_fusebox", fb), "fusebox", 2.0)
        ecu = [L.box("ecu", (0.22, 0.045, 0.17), (2.02, 0.215, 0.935), M("alu_cast"), 0.010)]
        for k in range(10):
            ecu.append(L.box("efin", (0.006, 0.060, 0.15), (1.93 + k * 0.02, 0.222, 0.935), M("alu_cast"), 0.002, 1))
        self.add(L.join("dz_ecu", ecu), "fusebox", 2.0)
        lift = L.torus("dz_lifteye", 0.034, 0.011, 24, 10, M("gold_zinc"), "Y")
        L.move(lift, (1.69, -0.10, 1.31))
        self.add(lift, "bracket", 0.5)
        vent = L.sweep("dz_ccvhose", L.catmull([(2.30, -0.04, 1.31), (2.30, -0.06, 1.39), (2.16, -0.22, 1.40), (2.14, -0.34, 1.32)], 12), 0.021, 16, M("hose"))
        self.add(vent, "hose", 0.4)
        for y, z in ((0.30, 1.08), (-0.30, 0.98), (0.29, 0.88), (-0.31, 1.10), (0.12, 1.21), (-0.13, 0.76), (0.20, 0.73), (-0.24, 1.20)):
            self.bolt((2.50, y, z), (1, 0, 0), "accessory", 0.012, 0.05)

    def build(self):
        self.rotating()
        self.block()
        self.head()
        self.fuel()
        self.turbo()
        self.intake()
        self.front()
        self.lower()
        self.cooling()
        self.bay()
        print("diesel parts:", len(self.parts))
