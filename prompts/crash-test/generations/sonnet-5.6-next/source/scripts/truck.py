"""Unbranded heavy-duty dual-rear-wheel pickup."""
import math
import numpy as np
import bpy
from mathutils import Vector, Matrix

import lib as L
import bodysurf as BS
from bodysurf import spline, poly_sdf, line_x, Patch
from sedan import _clip_mesh, voronoi_split, ws_seeds, settle_cell, crack_web
from mats import M

PI = math.pi
AXF, AXR = 2.05, -2.20
WZ = 0.432
ARCH = 0.545
GAP = 0.0032
X_COWL = 1.50
X_CABB = -0.66


def gauss(x, c, s):
    return np.exp(-((x - c) / s) ** 2)


def window(x, a, b, s=0.1):
    return 0.5 * (np.tanh((x - a) / s) - np.tanh((x - b) / s))


# ---- cab and front clip
zb = spline([(-0.70, 0.60), (1.35, 0.60), (1.6, 0.66), (2.6, 0.74), (3.1, 0.76)])
zt = spline([(-0.70, 1.432), (0.5, 1.428), (1.50, 1.425), (2.0, 1.418), (2.6, 1.392), (2.86, 1.360), (3.05, 1.330)])
nose = spline([(0.74, 2.955), (0.82, 2.992), (1.0, 3.000), (1.22, 2.992), (1.30, 2.972), (1.345, 2.935)])
tail = spline([(0.5, -0.662), (1.50, -0.662)])
Wp = spline([(-0.70, 1.005), (0.2, 1.012), (1.3, 1.008), (2.05, 1.030), (2.65, 1.008), (3.05, 0.985)])
Ph = spline([(0, 0.962), (0.06, 0.985), (0.2, 0.996), (0.45, 1.0), (0.60, 0.992), (0.625, 0.972), (0.75, 0.968), (0.90, 0.962), (0.96, 0.950), (1.0, 0.932)])


def sq_r(dx, dz, n=3.0):
    return (np.abs(dx) ** n + np.abs(dz) ** n) ** (1.0 / n)


def features(x, z, h):
    h = np.asarray(h) * np.ones_like(x)
    r = sq_r(x - AXF, z - WZ)
    w = 0.050 * gauss(r, 0.615, 0.055) * np.clip((z - 0.55) / 0.15, 0, 1)
    w = w - 0.022 * gauss(h, 0.30, 0.09) * window(x, -0.55, 1.38)
    return w


PARAMS = dict(zb=zb, zt=zt, nose=nose, tail=tail, W=Wp, P=Ph, features=features,
              x_front_ref=2.92, x_rear_ref=-0.66, x_corner_f=2.80, x_corner_r=-0.60, n_f=3.6, n_r=7.0)

# ---- pickup bed
bzb = spline([(-3.55, 0.70), (-3.2, 0.68), (-1.2, 0.68), (-0.70, 0.68)])
bzt = spline([(-3.55, 1.430), (-0.70, 1.430)])
bnose = spline([(0.5, -0.725), (1.5, -0.725)])
btail = spline([(0.6, -3.485), (0.75, -3.515), (1.40, -3.515), (1.45, -3.495)])
bW = spline([(-3.55, 0.998), (-2.2, 1.010), (-0.70, 1.005)])
bPh = spline([(0, 0.965), (0.07, 0.990), (0.3, 1.0), (0.55, 0.992), (0.575, 0.975), (0.86, 0.978), (0.955, 0.985), (1.0, 0.962)])


def bfeatures(x, z, h):
    return np.zeros_like(x)


BPARAMS = dict(zb=bzb, zt=bzt, nose=bnose, tail=btail, W=bW, P=bPh, features=bfeatures,
               x_front_ref=-0.74, x_rear_ref=-3.48, x_corner_f=-0.80, x_corner_r=-3.43, n_f=6.0, n_r=5.0)

crown_hood = spline([(1.50, 0.052), (2.0, 0.058), (2.6, 0.048), (2.95, 0.020), (3.05, 0.004)])
cz_green = spline([(-0.662, 1.47), (-0.650, 1.74), (-0.628, 1.955), (-0.545, 2.040), (-0.2, 2.072), (0.4, 2.072), (0.76, 2.035), (0.92, 1.955), (1.18, 1.742), (1.50, 1.482)])
ry_green = spline([(-0.662, 0.915), (-0.55, 0.868), (0.2, 0.862), (0.85, 0.842), (1.50, 0.945)])

HEADLIGHT = [(0.760, 0.985), (0.948, 0.975), (1.02, 1.005), (1.02, 1.255), (0.935, 1.286), (0.785, 1.276), (0.748, 1.21)]
GRILLE = [(-0.1, 0.815), (0.575, 0.815), (0.665, 0.905), (0.712, 1.215), (0.690, 1.295), (-0.1, 1.295)]

xt_fd = line_x([(0.55, 1.400), (1.0, 1.425), (1.46, 1.455)])      # fender / front door
xt_dd = line_x([(0.55, 0.440), (1.46, 0.455)])
xt_rd = line_x([(0.55, -0.400), (1.46, -0.405)])
Z_ROCK = 0.690


def arch_front(p):
    return sq_r(p[:, 0] - AXF, p[:, 2] - WZ) - ARCH


def arch_rear(p):
    return sq_r(p[:, 0] - AXR, (p[:, 2] - WZ) * 1.02, 2.6) - 0.555


class TruckBody:
    def __init__(self):
        self.side = BS.SideLoft(PARAMS)
        self.bed = BS.SideLoft(BPARAMS)
        E = self.side.top_edge()

        def fade(x):
            sel = E[E[:, 0] > 1.2]
            o = np.argsort(sel[:, 0])
            ye = np.interp(x, sel[o, 0], sel[o, 1])
            return np.clip(ye / 0.62, 0, 1) ** 1.1

        def bulge(x, y, edge):
            k = np.clip(edge / 0.62, 0, 1)
            dome = 0.080 * (1 / (1 + np.exp((np.abs(y) - 0.43) / 0.022))) * window(x, 1.62, 2.90, 0.16)
            crease = 0.014 * gauss(np.abs(y), 0.74, 0.030) * window(x, 1.60, 2.86, 0.1)
            return (dome + crease) * k

        self.hood = BS.DeckLoft(self.side, X_COWL, True, lambda x: crown_hood(x) * fade(x), bulge)
        side = self.side

        def by(x):
            return side.y_at(x, zt(x)) - 0.028

        def bz(x):
            return zt(x) + 0.008

        def rz(x):
            return np.maximum(bz(x) + 0.004, cz_green(x) - np.minimum(0.082, np.maximum(cz_green(x) - bz(x), 0) * 0.5))

        def ry(x):
            return np.minimum(ry_green(x), by(x) - 0.010)

        def cz(x):
            return np.maximum(cz_green(x), bz(x) + 0.014)

        self.by, self.bz, self.ry, self.rz, self.cz = by, bz, ry, rz, cz
        self.green = BS.GreenLoft(X_CABB, 1.512, by, bz, ry, rz, cz, corner=0.085)


class TruckBuilder:
    def __init__(self):
        self.B = TruckBody()
        self.V = "truck"

    def tag(self, o, group, kind, mass=1.0, deform="crush", **kw):
        L.part(o, self.V, group, kind, mass, deform=deform, **kw)
        return o

    def panel(self, name, patch, group, mass, mat="paint_truck", inner="primer", thick=0.005, flange=0.018, kind="panel", **kw):
        o = patch.to_object(name, M(mat), M(inner), thick, flange)
        return self.tag(o, group, kind, mass, **kw)

    def pair(self, name, patch, group, mass, **kw):
        self.panel(name + "_l", patch, group + "_l", mass, **kw)
        self.panel(name + "_r", patch.mirrored(), group + "_r", mass, **kw)

    def _front_point(self, y, z, inset=0.0):
        x = self.B.side.front_x(np.atleast_1d(y), np.atleast_1d(z))
        return np.array((float(x[0]) - inset, y, z))

    # ------------------------------------------------------------ body
    def front_and_cab(self):
        s = self.B.side.s
        us = np.linspace(0, 1, 760)
        vs = np.linspace(0, 1, 118)
        cut = lambda c: Patch.cut(s, us, vs, c)
        open_h = lambda p: np.where(p[:, 0] > 2.55, -poly_sdf(HEADLIGHT, np.stack([np.abs(p[:, 1]), p[:, 2]], 1)), 1.0)
        open_g = lambda p: np.where(p[:, 0] > 2.75, -poly_sdf(GRILLE, np.stack([np.abs(p[:, 1]), p[:, 2]], 1)), 1.0)
        ahead = lambda ln: (lambda p: p[:, 0] - ln(p[:, 2]) - GAP)
        behind = lambda ln: (lambda p: ln(p[:, 2]) - p[:, 0] - GAP)
        fender = cut([ahead(xt_fd), lambda p: 2.82 - p[:, 0], arch_front, open_h])
        self.pair("t_fender_f", fender, "fender_f", 11.0)
        # nose: split so it can crumple and break apart
        nose_cons = [lambda p: p[:, 0] - 2.822, arch_front, open_h, open_g]
        seeds = [(3.0, 0.0, 1.32), (3.0, 0.0, 0.78), (2.98, 0.55, 1.32), (2.98, -0.55, 1.32), (2.97, 0.73, 0.84), (2.97, -0.73, 0.84),
                 (2.93, 0.93, 0.90), (2.93, -0.93, 0.90), (2.92, 0.88, 1.33), (2.92, -0.88, 1.33), (2.99, 0.33, 0.79), (2.99, -0.33, 0.79)]
        for i, p in enumerate(voronoi_split(s, us, vs, nose_cons, seeds)):
            self.panel("t_nosepc_%02d" % i, p, "nose", 1.6, kind="piece")
        self.pair("t_door_f", cut([ahead(xt_dd), behind(xt_fd), lambda p: p[:, 2] - Z_ROCK - GAP]), "door_f", 28.0)
        self.pair("t_door_r", cut([ahead(xt_rd), behind(xt_dd), lambda p: p[:, 2] - Z_ROCK - GAP]), "door_r", 24.0)
        self.pair("t_cabcorner", cut([behind(xt_rd), lambda p: p[:, 2] - Z_ROCK - GAP, lambda p: p[:, 0] + 0.60]), "cabcorner", 7.0)
        self.panel("t_cabback", cut([lambda p: -0.601 - p[:, 0], lambda p: p[:, 2] - Z_ROCK]).both(), "cabback", 18.0)
        self.pair("t_rocker", cut([lambda p: 1.47 - p[:, 0], lambda p: Z_ROCK - p[:, 2] - GAP]), "rocker", 9.0, mat="plastic_black")
        # black wheel flares on the front arches
        for sgn, suf in ((1, "l"), (-1, "r")):
            angs = np.linspace(-0.02, PI + 0.02, 120)
            path = []
            for a in angs:
                c, sn = math.cos(a), math.sin(a)
                r = (ARCH + 0.028) / (abs(c) ** 3 + abs(sn) ** 3) ** (1 / 3)
                x, z = AXF + r * c, WZ + r * sn
                if z < 0.70 or x > 2.86:
                    continue
                path.append(np.array((x, sgn * (float(self.B.side.y_at(x, z)[0]) + 0.002), z)))
            segs = 3
            for g in range(segs):
                seg = path[g * (len(path) - 1) // segs: (g + 1) * (len(path) - 1) // segs + 1]
                fl = L.sweep("t_flare_%s%d" % (suf, g), seg, 0.047, 12, M("plastic_black"), profile=[(-0.9, -0.55), (0.35, -0.62), (0.75, -0.1), (0.6, 0.6), (-0.9, 0.7)])
                self.tag(fl, "fender_f_" + suf, "trim", 0.9)
        # hood
        hs = self.B.hood.s
        E = self.B.side.top_edge()
        sel = E[E[:, 0] > 1.2]
        o_ = np.argsort(sel[:, 0])
        inset = lambda d: (lambda p: np.interp(p[:, 0], sel[o_, 0], sel[o_, 1]) - d - np.abs(p[:, 1]))
        hood = Patch.cut(hs, np.linspace(0, 1, 340), np.linspace(0, 1, 130), [lambda p: p[:, 0] - (X_COWL + 0.015), inset(0.005), lambda p: 2.905 - p[:, 0]])
        self.panel("t_hood", hood.both(), "hood", 34.0, flange=0.02)
        lip = Patch.cut(hs, np.linspace(0, 1, 340), np.linspace(0, 1, 130), [lambda p: p[:, 0] - 2.909, inset(0.001)])
        self.panel("t_noselip", lip.both(), "nose", 2.0, kind="piece")
        # belt ledge
        o = np.argsort(E[:, 0])
        xs = np.linspace(X_CABB - 0.003, 1.52, 360)
        ye = np.interp(xs, E[o, 0], E[o, 1])
        T = np.zeros((len(xs), 5, 3))
        for j in range(5):
            f = j / 4
            T[:, j, 0] = xs
            T[:, j, 1] = ye + (self.B.by(xs) - 0.004 - ye) * f
            T[:, j, 2] = zt(xs) + (self.B.bz(xs) - zt(xs)) * f + 0.004 * math.sin(PI * f)
        ls = BS.Surface(T, flip_probe=(0.5, 0.5, (0, 0, 1)))
        for nm, grp, lo, hi in (("t_ledge_fe", "fender_f", 1.456, 9.0), ("t_ledge_df", "door_f", 0.458, 1.452), ("t_ledge_dr", "door_r", -0.402, 0.452), ("t_ledge_c", "cabcorner", -9.0, -0.408)):
            pt = Patch.cut(ls, np.linspace(0, 1, 360), np.linspace(0, 1, 5), [lambda p, a=lo: p[:, 0] - a - 0.002, lambda p, b=hi: b - p[:, 0]])
            if len(pt.tris):
                self.pair(nm, pt, grp, 1.0, flange=0.006)
        self.glasshouse()

    def glasshouse(self):
        G = self.B.green
        s = G.s
        us = np.linspace(0, 1, 460)
        ry, bz, rz = self.B.ry, self.B.bz, self.B.rz

        def ws(p, m=0.0):
            return np.minimum.reduce([p[:, 0] - (0.925 + m), (1.470 - m) - p[:, 0], (ry(p[:, 0]) - 0.040 - m) - np.abs(p[:, 1])])

        def rw(p, m=0.0):
            return np.minimum.reduce([-0.55 - m - p[:, 0], p[:, 2] - (1.585 + m), (1.935 - m) - p[:, 2], 0.745 - m - np.abs(p[:, 1])])

        top_vs = np.linspace(G.v_side, 1.0, 82)
        roof = Patch.cut(s, us, top_vs, [lambda p: -ws(p), lambda p: -rw(p)])
        self.panel("t_roof", roof.both(), "roof", 40.0, inner="dash", flange=0.012)
        wsp = Patch.cut(s, us, top_vs, [lambda p: ws(p, 0.004)]).both().offset(-0.006)
        self.tag(wsp.to_object("t_windscreen", M("glass_win"), M("glass_win"), 0.0, 0.0), "windscreen", "glass_intact", 16.0)
        self.shards(wsp)
        rwp = Patch.cut(s, us, top_vs, [lambda p: rw(p, 0.004)]).both().offset(-0.006)
        self.tag(rwp.to_object("t_rearscreen", M("glass_side"), M("glass_side"), 0.0, 0.0), "rearscreen", "glass_intact", 7.0)
        for nm, pt in (("ws", wsp), ("rw", rwp)):
            for i, lp in enumerate(pt.loops()):
                t = BS.sweep_loop("t_seal_%s%d" % (nm, i), lp, 0.014, M("plastic_black"), 6, True)
                if t:
                    self.tag(t, "roof", "trim", 0.3)
        side_vs = np.linspace(0.0, G.v_side + 0.001, 90)

        def band(p, m=0.0):
            return np.minimum(p[:, 2] - (bz(p[:, 0]) + 0.026 + m), (rz(p[:, 0]) - 0.086 - m) - p[:, 2])

        front_edge = line_x([(1.43, 1.335), (1.55, 1.25), (1.75, 1.06), (1.95, 0.86)])

        def win_f(p, m=0.0):
            return np.minimum.reduce([band(p, m), p[:, 0] - (0.505 + m), front_edge(p[:, 2]) - m - p[:, 0]])

        def win_r(p, m=0.0):
            return np.minimum.reduce([band(p, m), (0.405 - m) - p[:, 0], p[:, 0] - (-0.465 + m)])

        def bpil(p):
            return np.minimum.reduce([band(p, -0.004), p[:, 0] - 0.405, 0.505 - p[:, 0]])

        pill = Patch.cut(s, us, side_vs, [lambda p: -win_f(p), lambda p: -win_r(p), lambda p: -bpil(p)])
        self.pair("t_pillars", pill, "pillar", 14.0, inner="dash", flange=0.012)
        self.pair("t_bpillar", Patch.cut(s, us, side_vs, [bpil]), "pillar", 2.0, mat="plastic_gloss", inner="dash", flange=0.01)
        for nm, fn in (("f", win_f), ("r", win_r)):
            pt = Patch.cut(s, us, side_vs, [lambda p, fn=fn: fn(p, 0.004)]).offset(-0.007)
            for suf, q in (("l", pt), ("r", pt.mirrored())):
                self.tag(q.to_object("t_sidewin_%s_%s" % (nm, suf), M("glass_side"), M("glass_side"), 0.0, 0.0), "sidewin_%s_%s" % (nm, suf), "glass_intact", 5.0)
                for i, lp in enumerate(q.loops()):
                    t = BS.sweep_loop("t_dlo_%s%s%d" % (nm, suf, i), lp, 0.012, M("plastic_gloss"), 6, True)
                    if t:
                        self.tag(t, "door_%s_%s" % (nm, suf), "trim", 0.2)
        # five amber roof clearance lamps
        for k, y in enumerate((-0.62, -0.13, 0.0, 0.13, 0.62)):
            z = float(self.B.cz(0.70)) - (0.0 if abs(y) < 0.3 else 0.028)
            b = L.box("b", (0.095, 0.075, 0.022), (0, 0, 0), M("plastic_black"), 0.009)
            lens = L.sphere("l", 0.036, 20, 12, M("lamp_amber"), (1.15, 0.82, 0.52))
            L.move(lens, (0.0, 0, 0.016))
            o = L.join("t_rooflamp_%d" % k, [b, lens])
            L.move(o, (0.70, y, z + 0.012))
            self.tag(o, "roof", "trim", 0.1)

    def shards(self, base):
        rng = np.random.default_rng(15)
        P = base.P
        hit = np.array((1.36, 0.1, 1.58))
        seeds = ws_seeds(rng, P, hit, 300, 0.030, 0.088)
        crack_web(self, "t_wscrack", base, hit, 0.34)
        k = 0
        for sd in seeds:
            d = np.linalg.norm(seeds - sd, axis=1)
            near = np.linalg.norm(P - sd, axis=1) < 0.5
            tris = base.tris[near[base.tris].any(1)]
            used = np.unique(tris)
            remap = -np.ones(len(P), int)
            remap[used] = np.arange(len(used))
            Pp, Nn, tris = base.P[used], base.N[used], remap[tris]
            for j in np.argsort(d)[1:13]:
                n = sd - seeds[j]
                n /= np.linalg.norm(n)
                Pp, Nn, tris = _clip_mesh(Pp, Nn, tris, (Pp - (sd + seeds[j]) / 2) @ n)
                if len(tris) == 0:
                    break
            if len(tris) < 1:
                continue
            held = np.linalg.norm(sd - hit) > 0.42
            o = Patch(Pp, Nn, tris).to_object("t_wsshard_%03d" % k, M("glass_held" if held else "glass_shard"), M("glass_held" if held else "glass_shard"), 0.006, 0.006)
            if held:
                settle_cell(rng, o)
            self.tag(o, "windscreen", "shard", 0.08, deform="none")
            k += 1

    # ------------------------------------------------------------ bed
    def bed(self):
        bs = self.B.bed.s
        us = np.linspace(0, 1, 620)
        vs = np.linspace(0, 1, 100)
        cut = lambda c: Patch.cut(bs, us, vs, c)
        self.pair("t_bedside", cut([lambda p: p[:, 0] + 3.435, lambda p: -0.80 - p[:, 0], arch_rear]), "bed", 22.0)
        self.panel("t_bedfront", cut([lambda p: p[:, 0] + 0.801]).both(), "bed", 14.0)
        self.panel("t_tailgate", cut([lambda p: -3.437 - p[:, 0], lambda p: 0.915 - np.abs(p[:, 1]), lambda p: p[:, 2] - 0.76]).both(), "tailgate", 20.0)
        corners = cut([lambda p: -3.437 - p[:, 0], lambda p: np.maximum(np.abs(p[:, 1]) - 0.918, 0.757 - p[:, 2])]).both()
        self.panel("t_bedcorners", corners, "bed", 6.0)
        T = lambda o, g="bed", m=8.0: self.tag(o, g, "struct", m)
        T(L.box("t_bedfloor", (2.62, 1.86, 0.03), (-2.12, 0, 0.855), M("plastic_black"), 0.008), "bed", 30)
        for k in range(15):
            T(L.box("t_bedrib_%d" % k, (2.58, 0.045, 0.022), (-2.12, -0.84 + k * 0.12, 0.878), M("plastic_black"), 0.008), "bed", 0.5)
        for sgn, suf in ((1, "l"), (-1, "r")):
            T(L.box("t_bedinner_" + suf, (2.62, 0.03, 0.53), (-2.12, sgn * 0.935, 1.13), M("plastic_black"), 0.01), "bed", 8)
            rail = L.sweep("t_bedrail_" + suf, [(x, sgn * 0.972, 1.435) for x in np.linspace(-0.79, -3.46, 40)], 0.034, 12, M("plastic_black"), profile=[(-0.65, -1.45), (0.2, -1.45), (0.55, -0.9), (0.55, 0.9), (0.2, 1.45), (-0.65, 1.45)])
            T(rail, "bed", 2)
        T(L.box("t_bedinnerfront", (0.03, 1.87, 0.53), (-0.815, 0, 1.13), M("plastic_black"), 0.01), "bed", 6)
        T(L.box("t_bedinnerrear", (0.03, 1.80, 0.52), (-3.445, 0, 1.13), M("plastic_black"), 0.01), "tailgate", 6)
        T(L.sweep("t_frontrail", [(-0.775, y, 1.432) for y in np.linspace(-0.97, 0.97, 24)], 0.030, 10, M("plastic_black")), "bed", 1)
        T(L.sweep("t_tgrail", [(-3.475, y, 1.432) for y in np.linspace(-0.9, 0.9, 24)], 0.028, 10, M("plastic_black")), "tailgate", 1)
        h = L.box("t_tghandle", (0.035, 0.24, 0.075), (-3.522, 0, 1.27), M("satin_chrome"), 0.014)
        T(h, "tailgate", 0.5)
        # dual-wheel fenders: swelling shells over the rear pair
        for sgn, suf in ((1, "l"), (-1, "r")):
            na, npf = 90, 9
            prof = [(0.185, 0.985), (0.180, 1.07), (0.160, 1.155), (0.128, 1.205), (0.092, 1.232), (0.050, 1.243), (0.020, 1.238), (0.004, 1.222), (0.0, 1.19)]
            verts = []
            for i in range(na + 1):
                a = -0.10 + (PI + 0.20) * i / na
                c, sn = math.cos(a), math.sin(a)
                n = 2.9
                k = 1.0 / (abs(c) ** n + abs(sn) ** n) ** (1 / n)
                taper = min(1.0, 0.35 + min(a + 0.10, PI + 0.10 - a) * 2.2)
                for dr, y in prof:
                    r = (0.560 + dr * taper) * k
                    verts.append((AXR + r * c * 1.10, sgn * (0.985 + (y - 0.985) * (0.45 + 0.55 * taper)), WZ + r * sn * 0.98))
            faces = []
            for i in range(na):
                for j in range(npf - 1):
                    q = i * npf + j
                    faces.append((q, q + npf, q + npf + 1, q + 1) if sgn > 0 else (q, q + 1, q + npf + 1, q + npf))
            faces.append(tuple(range(npf)) if sgn < 0 else tuple(range(npf))[::-1])
            faces.append(tuple(na * npf + j for j in range(npf)) if sgn > 0 else tuple(na * npf + j for j in range(npf))[::-1])
            o = L.obj("t_dually_" + suf, verts, faces, M("paint_truck"), True, 50)
            self.tag(o, "dually_" + suf, "panel", 14.0)
            # inner liner so the arch is not see-through
            lv, lf = [], []
            for i in range(41):
                a = -0.12 + (PI + 0.24) * i / 40
                c, sn = math.cos(a), math.sin(a)
                k = 1.0 / (abs(c) ** 2.9 + abs(sn) ** 2.9) ** (1 / 2.9)
                for y in (0.62, 1.19):
                    lv.append((AXR + 0.553 * k * c * 1.10, sgn * y, WZ + 0.553 * k * sn * 0.98))
            for i in range(40):
                lf.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
            lf.append(tuple(2 * i for i in range(41)))
            T(L.obj("t_rliner_" + suf, lv, lf, M("carpet"), True), "bed", 3)
            for xx in (-3.05, -1.35):
                m = L.sphere("t_dlamp_%s%d" % (suf, int(-xx)), 0.034, 18, 10, M("lamp_amber"), (1.5, 0.55, 0.75))
                L.move(m, (xx, sgn * 1.212, 0.88 if xx < -2 else 0.88))
                self.tag(m, "dually_" + suf, "trim", 0.1)
            # tail lamps
            tl = L.box("hs", (0.045, 0.088, 0.46), (0, 0, 0), M("plastic_gloss"), 0.018)
            lens = L.box("ln", (0.020, 0.070, 0.40), (-0.022, 0, 0), M("lens_red"), 0.012)
            glow = L.box("gl", (0.006, 0.016, 0.34), (-0.012, 0.012, 0), M("lamp_red"), 0.003)
            o = L.join("t_taillamp_" + suf, [tl, lens, glow])
            L.move(o, (-3.508, sgn * 0.935, 1.165))
            self.tag(o, "bed", "trim", 1.0)
        bumper = L.sweep("t_rearbumper", L.catmull([(-3.40, -1.03, 0.66), (-3.56, -0.92, 0.66), (-3.585, 0, 0.66), (-3.56, 0.92, 0.66), (-3.40, 1.03, 0.66)], 12), 0.072, 4, M("chrome"), profile=[(-0.9, -1.25), (0.9, -1.25), (1.15, -0.7), (1.15, 0.7), (0.9, 1.25), (-0.9, 1.25)])
        L.bevel(bumper, 0.012, 2)
        T(bumper, "rear_bumper", 22)

    # ------------------------------------------------------------ nose furniture
    def grille_lamps_bumper(self):
        # chrome grille surround, split into breakable segments
        def dense(ol, step=0.025):
            out = []
            for i in range(len(ol)):
                a, b = np.array(ol[i]), np.array(ol[(i + 1) % len(ol)])
                n = max(2, int(np.linalg.norm(b - a) / step))
                out += [a + (b - a) * j / n for j in range(n)]
            return out

        right = [(y, z) for y, z in GRILLE if y > 0]
        outline = [(0.0, 0.815)] + right + [(0.0, 1.295)]
        outline = outline + [(-y, z) for y, z in outline[::-1][1:-1]]
        pts = np.array([self._front_point(y, z, -0.006) for y, z in dense(outline)])
        m = len(pts)
        for g in range(8):
            idx = [i % m for i in range(g * m // 8, (g + 1) * m // 8 + 1)]
            o = L.sweep("t_grillesur_%d" % g, pts[idx], 0.043, 14, M("chrome"), profile=[(-0.7, -0.75), (0.45, -0.85), (0.85, -0.35), (0.85, 0.35), (0.45, 0.85), (-0.7, 0.75)])
            self.tag(o, "grille", "plastic", 0.9)
        for bi, z in enumerate((0.945, 1.060, 1.175)):
            ys = np.linspace(-1, 1, 60)
            wid = float(np.interp(z, [0.815, 0.905, 1.215, 1.295], [0.575, 0.665, 0.712, 0.69])) - 0.03
            path = np.array([self._front_point(y * wid, z, 0.012) for y in ys])
            for g in range(3):
                seg = path[g * 59 // 3: (g + 1) * 59 // 3 + 1]
                o = L.sweep("t_grillebar_%d_%d" % (bi, g), seg, 0.024, 10, M("chrome"), profile=[(-0.8, -1.15), (0.35, -1.25), (0.9, -0.5), (0.9, 0.5), (0.35, 1.25), (-0.8, 1.15)])
                self.tag(o, "grille", "plastic", 0.8)
        upright = np.array([self._front_point(0.0, z, -0.002) for z in np.linspace(0.83, 1.285, 20)])
        self.tag(L.sweep("t_grillemid", upright, 0.020, 12, M("chrome")), "grille", "plastic", 0.5)
        # diamond mesh behind the bars, in tiles
        for ti, y0 in enumerate(np.linspace(-0.66, 0.44, 6)):
            bars = []
            for k in range(-9, 10):
                for slope in (1, -1):
                    pts2 = []
                    for f in np.linspace(0, 1, 24):
                        z = 0.835 + 0.44 * f
                        y = y0 + 0.11 + k * 0.045 + slope * (z - 1.055) * 0.75
                        if y0 <= y <= y0 + 0.22 and abs(y) < float(np.interp(z, [0.815, 0.905, 1.215, 1.295], [0.55, 0.64, 0.69, 0.665])):
                            pts2.append(self._front_point(y, z, 0.050))
                    if len(pts2) > 3:
                        bars.append(L.sweep("mb", pts2, 0.0046, 5, M("mesh_black")))
            if bars:
                self.tag(L.join("t_grillemesh_%d" % ti, bars), "grille", "plastic", 0.4)
        # stacked projector headlamps
        s = self.B.side.s
        lens = Patch.cut(s, np.linspace(0, 0.42, 360), np.linspace(0.28, 1.0, 110), [lambda p: poly_sdf(HEADLIGHT, p[:, 1:3]) - 0.006, lambda p: p[:, 0] - 2.55])
        for sgn, suf, ptc in ((1, "l", lens), (-1, "r", lens.mirrored())):
            self.tag(ptc.offset(-0.002).to_object("t_headlens_" + suf, M("glass_clear"), M("glass_clear"), 0.0, 0.0), "headlight_" + suf, "glass_intact", 1.0)
            rng = np.random.default_rng(31 + sgn)
            seeds = ptc.P[rng.choice(len(ptc.P), 15, replace=False)]
            for i, sd in enumerate(seeds):
                Pp, Nn, tris = ptc.P, ptc.N, ptc.tris
                d = np.linalg.norm(seeds - sd, axis=1)
                for j in np.argsort(d)[1:9]:
                    n = sd - seeds[j]
                    n /= np.linalg.norm(n)
                    Pp, Nn, tris = _clip_mesh(Pp, Nn, tris, (Pp - (sd + seeds[j]) / 2) @ n)
                    if len(tris) == 0:
                        break
                if len(tris):
                    o = Patch(Pp, Nn, tris).to_object("t_headshard_%s%02d" % (suf, i), M("glass_lamp"), M("glass_lamp"), 0.005, 0.005)
                    self.tag(o, "headlight_" + suf, "shard", 0.06, deform="none")
            bowl = ptc.offset(-0.12).to_object("t_headbowl_" + suf, M("mag_black"), M("mag_black"), 0.003, 0.0)
            walls = []
            for lp in ptc.loops():
                n = len(lp)
                a = lp - np.array((0.006, 0, 0))
                b = lp - np.array((0.12, 0, 0))
                verts = np.concatenate([a, b])
                faces = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
                walls.append(L.obj("hw", verts, faces, M("plastic_gloss"), False))
            self.tag(L.join("t_headhousing_" + suf, [bowl] + walls), "headlight_" + suf, "plastic", 1.6)
            lamp = []
            for yy, zz in ((0.870, 1.195), (0.870, 1.075)):
                c = self._front_point(yy, zz, 0.065)
                ring = L.ring("r", 0.044, 0.060, 0.030, 32, M("chrome"), "X")
                L.move(ring, (c[0], sgn * c[1], c[2]))
                ball = L.sphere("b", 0.045, 26, 14, M("glass_lamp"), (0.65, 1, 1))
                L.move(ball, (c[0] - 0.008, sgn * c[1], c[2]))
                core = L.cyl("c", 0.022, 0.004, 22, M("lamp_proj"), "X")
                L.move(core, (c[0] - 0.035, sgn * c[1], c[2]))
                lamp += [ring, ball, core]
            self.tag(L.join("t_projectors_" + suf, lamp), "headlight_" + suf, "plastic", 0.9)
            path = [self._front_point(y, z, 0.022) for y, z in ((0.962, 1.262), (0.79, 1.262), (0.772, 1.22), (0.776, 1.05), (0.79, 1.008), (0.962, 1.000))]
            for p in path:
                p[1] *= sgn
            drl = L.sweep("t_drl_" + suf, L.catmull(path, 10), 0.0085, 8, M("lamp_white"))
            self.tag(drl, "headlight_" + suf, "plastic", 0.2)
            amb = [self._front_point(y, 1.135, 0.025) for y in np.linspace(0.925, 0.985, 6)]
            for p in amb:
                p[1] *= sgn
            self.tag(L.sweep("t_amber_" + suf, amb, 0.013, 8, M("lamp_amber")), "headlight_" + suf, "plastic", 0.1)
        # heavy front bumper in three sections, black valance below
        def bpath(y0, y1, z, dx=0.0):
            keys = [(-1.06, 2.80), (-0.99, 2.995), (-0.82, 3.075), (-0.5, 3.095), (0.0, 3.10), (0.5, 3.095), (0.82, 3.075), (0.99, 2.995), (1.06, 2.80)]
            dense_ = L.catmull([(x, y, z) for y, x in keys], 14)
            sel = dense_[(dense_[:, 1] >= y0 - 1e-6) & (dense_[:, 1] <= y1 + 1e-6)]
            return sel + np.array((dx, 0, 0))

        prof = [(-0.75, -1.35), (0.35, -1.38), (0.62, -1.15), (0.70, -0.75), (0.48, -0.62), (0.48, -0.30), (0.72, -0.15), (0.74, 0.9), (0.55, 1.25), (-0.1, 1.38), (-0.75, 1.35)]
        # profile is (up-ish, outward) pairs relative to the sweep frame
        pr = [(a, b) for a, b in prof]
        for nm, y0, y1 in (("end_r", -1.07, -0.46), ("mid", -0.456, 0.456), ("end_l", 0.46, 1.07)):
            sec = L.sweep("t_bumper_" + nm, bpath(y0, y1, 0.668), 0.088, len(pr), M("chrome"), True, profile=[(b, a) for a, b in pr][::-1], up=(0, 0, 1), sharp=30)
            sec = self._bumper_section("t_bumper_" + nm, sec, bpath(y0, y1, 0.668))
            self.tag(sec, "bumper_f", "plastic", 9.0)
            val = L.sweep("t_valance_" + nm, bpath(y0, y1, 0.515, -0.02), 0.05, 4, M("plastic_black"), profile=[(-0.9, -1.1), (0.9, -0.9), (0.9, 0.9), (-0.9, 1.1)])
            self.tag(val, "bumper_f", "plastic", 3.0)
        for sgn in (1, -1):
            fog = L.box("t_fogh_%d" % sgn, (0.04, 0.17, 0.075), (3.085, sgn * 0.76, 0.665), M("plastic_gloss"), 0.014)
            l = L.box("fogl", (0.012, 0.13, 0.048), (3.108, sgn * 0.76, 0.665), M("lamp_white"), 0.008)
            self.tag(L.join("t_fog_%d" % sgn, [fog, l]), "bumper_f", "plastic", 0.5)
            hook = L.torus("t_hook_%d" % sgn, 0.052, 0.017, 28, 10, M("plastic_red"), "Y", arc=2 * PI * 0.8)
            L.move(hook, (3.115, sgn * 0.45, 0.565))
            self.tag(hook, "bumper_f", "plastic", 1.4)
        step = L.box("t_bumperstep", (0.02, 0.62, 0.065), (3.14, 0, 0.665), M("mesh_black"), 0.008)
        self.tag(step, "bumper_f", "plastic", 0.5)

    def _bumper_section(self, name, sec, path):
        bpy.data.objects.remove(sec)
        # C-section bumper built explicitly so the profile stays upright around the corners
        prof = [(-0.09, -0.108), (0.020, -0.112), (0.045, -0.095), (0.052, -0.052), (0.030, -0.040), (0.030, -0.006), (0.058, 0.008), (0.060, 0.078), (0.042, 0.104), (-0.01, 0.114), (-0.09, 0.108)]
        P = np.asarray(path)
        n = len(P)
        m = len(prof)
        verts = []
        for i in range(n):
            t = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
            t[2] = 0
            t /= np.linalg.norm(t)
            out = np.array((t[1], -t[0], 0.0))
            if out[0] < -0.2 or (abs(out[0]) <= 0.2 and out[1] * P[i, 1] < 0):
                out = -out
            for d, z in prof:
                verts.append(P[i] + out * d + np.array((0, 0, z)))
        faces = []
        for i in range(n - 1):
            for k in range(m):
                k2 = (k + 1) % m
                faces.append((i * m + k, i * m + k2, (i + 1) * m + k2, (i + 1) * m + k))
        faces.append(tuple(range(m))[::-1])
        faces.append(tuple((n - 1) * m + k for k in range(m)))
        o = L.obj(name, verts, faces, M("chrome"), True, 34)
        L.fix_normals(o)
        L.bevel(o, 0.006, 2, 28)
        L.apply_mods(o)
        return o

    # ------------------------------------------------------------ details
    def details(self):
        side = self.B.side
        for sgn, suf in ((1, "l"), (-1, "r")):
            for hx, grp in ((0.62, "door_f"), (-0.22, "door_r")):
                path = []
                for x in np.linspace(hx - 0.095, hx + 0.095, 12):
                    y = float(side.y_at(x, 1.255)[0])
                    path.append(np.array((x, sgn * (y + 0.022 * math.sin(PI * (x - hx + 0.095) / 0.19) ** 0.4), 1.255)))
                self.tag(L.sweep("t_handle_%s%d" % (suf, int(hx * 100)), path, 0.019, 10, M("chrome")), grp + "_" + suf, "trim", 0.4)
            # tow mirrors
            base = np.array((1.285, sgn * float(self.B.by(1.285)), 1.50))
            arm1 = L.sweep("a1", L.catmull([base, base + np.array((0.0, sgn * 0.16, 0.0)), base + np.array((-0.01, sgn * 0.29, 0.03))], 8), 0.020, 10, M("plastic_black"))
            arm2 = L.sweep("a2", L.catmull([base + np.array((-0.02, 0, 0.12)), base + np.array((-0.02, sgn * 0.17, 0.17)), base + np.array((-0.02, sgn * 0.29, 0.20))], 8), 0.020, 10, M("plastic_black"))
            self.tag(L.join("t_mirrorarm_" + suf, [arm1, arm2]), "mirror_" + suf, "plastic", 1.2)
            c = base + np.array((-0.015, sgn * 0.345, 0.115))
            hous = L.box("mh", (0.14, 0.165, 0.43), tuple(c), M("plastic_black"), 0.048, 4)
            cap = L.box("mc", (0.13, 0.172, 0.15), tuple(c + np.array((0.012, 0, 0.12))), M("chrome"), 0.045, 4)
            g1 = L.box("g1", (0.008, 0.135, 0.235), tuple(c + np.array((-0.074, 0, 0.065))), M("mirror"), 0.003)
            g2 = L.box("g2", (0.008, 0.135, 0.10), tuple(c + np.array((-0.074, 0, -0.135))), M("mirror"), 0.003)
            self.tag(L.join("t_mirror_" + suf, [hous, cap, g1, g2]), "mirror_" + suf, "plastic", 3.0)
            # running boards
            tube = L.sweep("t_board_" + suf, L.catmull([(1.40, sgn * 0.93, 0.56), (1.31, sgn * 1.075, 0.50), (0.4, sgn * 1.08, 0.50), (-0.52, sgn * 1.075, 0.50), (-0.62, sgn * 0.93, 0.56)], 12), 0.055, 16, M("frame_black"))
            self.tag(tube, "rocker_" + suf, "struct", 7.0)
            for xx in (0.95, -0.02):
                pad = L.box("t_pad_%s%d" % (suf, int(xx * 10)), (0.55, 0.085, 0.014), (xx, sgn * 1.08, 0.556), M("mesh_black"), 0.005)
                self.tag(pad, "rocker_" + suf, "trim", 0.4)
                for k in range(9):
                    tr = L.box("tread", (0.016, 0.072, 0.006), (xx - 0.22 + k * 0.055, sgn * 1.08, 0.566), M("satin_chrome"), 0.002, 1)
                    self.tag(tr, "rocker_" + suf, "trim", 0.01)
            wp = L.catmull([(1.52, sgn * 0.55 if sgn > 0 else -0.28, 1.47), (1.38, sgn * 0.25 if sgn > 0 else 0.0, 1.56), (1.27, sgn * 0.02 if sgn > 0 else 0.3, 1.66)], 8)
            self.tag(L.join("t_wiper_" + suf, [L.sweep("w", wp, 0.009, 8, M("plastic_black")), L.sweep("wb", wp[4:] + np.array((0.008, 0, -0.010)), 0.011, 6, M("rubber"))]), "wiper", "plastic", 0.5)
        cw = L.prism("t_cowl", [(-0.90, 0), (0.90, 0), (0.88, 0.12), (-0.88, 0.12)], -0.014, 0.014, M("plastic_black"), 0.007)
        L.xform(cw, Matrix.Translation((1.585, 0, 1.452)) @ Matrix.Rotation(PI / 2, 4, "Z"))
        self.tag(cw, "cowl", "plastic", 2.4)
        # hood vents
        for sgn in (1, -1):
            for k in range(5):
                v = L.box("t_hoodvent_%d_%d" % (sgn, k), (0.035, 0.20, 0.016), (1.98 + k * 0.065, sgn * 0.57, float(zt(2.1)) + 0.062), M("plastic_black"), 0.006)
                self.tag(v, "hood", "trim", 0.1)

    # ------------------------------------------------------------ frame and running gear
    def chassis(self):
        S = lambda o, g="frame", m=10.0: self.tag(o, g, "struct", m)
        cprof = [(-1.0, -0.42), (-1.0, 0.42), (-0.80, 0.42), (-0.80, -0.22), (0.80, -0.22), (0.80, 0.42), (1.0, 0.42), (1.0, -0.42)]
        for sgn, suf in ((1, "l"), (-1, "r")):
            keys = [(-3.50, 0.70), (-2.75, 0.715), (-2.45, 0.80), (-1.90, 0.80), (-1.55, 0.66), (-0.6, 0.615), (1.2, 0.615), (1.55, 0.585), (2.35, 0.585), (2.93, 0.62)]
            path = L.catmull([(x, sgn * (0.46 if x < 2.0 else 0.50), z) for x, z in keys], 10)
            prof = [(a * 1.0, b * sgn) for a, b in cprof]
            rail = L.sweep("t_framerail_" + suf, path, 0.090, 8, M("frame_black"), profile=prof if sgn > 0 else prof[::-1], up=(0, 0, 1))
            S(rail, "frame", 60)
            for x in (-3.2, -2.55, -1.45, -0.9, 0.1, 0.9, 1.35, 2.4):
                z = float(np.interp(x, [k[0] for k in keys], [k[1] for k in keys]))
                S(L.hexbolt("t_framebolt_%s%d" % (suf, int(x * 10)), 0.022, 0.016, 0.012, 0.02, M("zinc")), "frame", 0.1).matrix_basis = Matrix.Translation((x, sgn * 0.50, z)) @ Matrix.Rotation(-sgn * PI / 2, 4, "X")
            # leaf spring packs at the rear
            for i in range(5):
                ln = 0.72 - i * 0.105
                pts = [(AXR + t * ln, sgn * 0.52, 0.55 - 0.014 * i + 0.17 * (t * ln / 0.75) ** 2) for t in np.linspace(-1, 1, 24)]
                S(L.sweep("t_leaf_%s%d" % (suf, i), pts, 0.05, 4, M("steel_dark"), profile=[(-0.13, -0.8), (0.13, -0.8), (0.13, 0.8), (-0.13, 0.8)], up=(0, 0, 1)), "frame", 8)
            for dx in (-0.74, 0.74):
                S(L.box("t_shackle_%s%d" % (suf, int(dx * 10)), (0.05, 0.08, 0.16), (AXR + dx, sgn * 0.50, 0.74), M("frame_black"), 0.012), "frame", 3)
            for dx in (-0.07, 0.07):
                S(L.sweep("t_ubolt_%s%d" % (suf, int(dx * 100)), [(AXR + dx, sgn * 0.52, 0.40), (AXR + dx, sgn * 0.52, 0.575)], 0.012, 8, M("zinc")), "frame", 0.5)
            S(L.sweep("t_shock_r_" + suf, [(AXR - 0.18, sgn * 0.38, 0.42), (AXR - 0.30, sgn * 0.42, 0.82)], 0.032, 12, M("steel")), "frame", 3)
            # front suspension
            spr = L.spring("t_fspring_" + suf, 0.085, 0.017, 6.5, 0.34, M("steel_dark"))
            L.move(spr, (AXF, sgn * 0.62, 0.70))
            S(spr, "susp_" + suf, 6)
            S(L.sweep("t_fshock_" + suf, [(AXF + 0.13, sgn * 0.66, 0.45), (AXF + 0.12, sgn * 0.60, 0.97)], 0.035, 12, M("steel")), "susp_" + suf, 4)
            S(L.sweep("t_radius_" + suf, [(AXF, sgn * 0.55, 0.43), (1.15, sgn * 0.47, 0.55)], 0.040, 10, M("frame_black")), "susp_" + suf, 9)
            S(L.box("t_knuckle_" + suf, (0.16, 0.10, 0.28), (AXF, sgn * 0.775, WZ), M("cast_iron"), 0.035), "susp_" + suf, 18)
        for i, x in enumerate((-3.38, -2.82, -1.45, -0.55, 0.45, 1.42, 2.90)):
            z = float(np.interp(x, [-3.5, -2.45, -1.9, -1.55, -0.6, 1.55, 2.93], [0.70, 0.80, 0.80, 0.66, 0.615, 0.59, 0.62]))
            S(L.box("t_cross_%d" % i, (0.10, 0.92, 0.09), (x, 0, z), M("frame_black"), 0.016), "frame", 14)
        S(L.sweep("t_raxle", [(AXR, -0.80, WZ), (AXR, 0.80, WZ)], 0.075, 20, M("frame_black")), "frame", 60)
        diff = L.sphere("t_rdiff", 0.215, 36, 22, M("frame_black"), (0.85, 1.05, 1.0))
        L.move(diff, (AXR, 0, WZ))
        S(diff, "frame", 80)
        cov = L.cyl("t_diffcover", 0.165, 0.07, 36, M("alu_dark"), "X", 0.022)
        L.move(cov, (AXR - 0.19, 0, WZ))
        S(cov, "frame", 6)
        for k in range(10):
            a = 2 * PI * k / 10
            b = L.hexbolt("t_diffbolt_%d" % k, 0.014, 0.012, 0.008, 0.01, M("zinc"))
            L.place(b, (AXR - 0.228, 0.13 * math.cos(a), WZ + 0.13 * math.sin(a)), (-1, 0, 0), (0, 1, 0))
            S(b, "frame", 0.05)
        S(L.sweep("t_faxle", L.catmull([(AXF, -0.76, WZ), (AXF, -0.45, WZ - 0.04), (AXF, 0.45, WZ - 0.04), (AXF, 0.76, WZ)], 10), 0.058, 16, M("cast_iron")), "frame", 45)
        S(L.sweep("t_tierod", [(AXF - 0.18, -0.74, 0.40), (AXF - 0.18, 0.74, 0.40)], 0.024, 10, M("steel_dark")), "frame", 8)
        S(L.sweep("t_swaybar", L.catmull([(AXF + 0.05, -0.58, 0.52), (AXF + 0.38, -0.45, 0.50), (AXF + 0.38, 0.45, 0.50), (AXF + 0.05, 0.58, 0.52)], 10), 0.024, 10, M("steel_dark")), "frame", 8)
        S(L.sweep("t_driveshaft", [(0.62, 0, 0.62), (AXR + 0.2, 0, WZ + 0.02)], 0.062, 18, M("steel_dark")), "frame", 25)
        trans = L.lathe("t_transmission", [(0, 0), (0.12, 0.0), (0.15, 0.12), (0.155, 0.55), (0.20, 0.66), (0.205, 0.78), (0.23, 0.86), (0.235, 0.93), (0, 0.93)], 32, M("alu_cast"), "X")
        L.move(trans, (0.62, 0, 0.74))
        S(trans, "gearbox", 120)
        tank = L.box("t_fueltank", (1.15, 0.40, 0.34), (-0.60, 0.72, 0.52), M("frame_black"), 0.07, 4)
        S(tank, "frame", 50)
        for x in (-0.95, -0.25):
            S(L.box("t_strap_%d" % int(x * 100), (0.05, 0.42, 0.36), (x, 0.72, 0.52), M("steel_dark"), 0.07, 4), "frame", 1)
        deft = L.box("t_deftank", (0.55, 0.30, 0.30), (-0.25, -0.70, 0.53), M("plastic_blue"), 0.06, 4)
        S(deft, "frame", 20)
        S(L.sweep("t_exhaust", L.catmull([(1.22, -0.30, 0.54), (0.7, -0.30, 0.46), (-0.9, -0.28, 0.46), (-1.65, -0.24, 0.56), (-1.9, -0.20, 0.90), (-2.55, -0.24, 0.84), (-2.95, -0.38, 0.55), (-3.64, -0.62, 0.50)], 12), 0.066, 18, M("steel")), "frame", 25)
        dpf = L.cyl("t_dpf", 0.125, 0.75, 32, M("satin_chrome"), "X", 0.03)
        L.move(dpf, (-0.15, -0.30, 0.46))
        S(dpf, "frame", 22)
        tip = L.ring("t_exhtip", 0.068, 0.086, 0.24, 32, M("chrome"), "X", 0.005)
        L.move(tip, (-3.62, -0.62, 0.50))
        S(tip, "frame", 3)
        import wheels as WH
        spare = WH.tire("t_spare", 0.40, 0.262, 0.24, 200, True)
        L.xform(spare, Matrix.Rotation(PI / 2, 4, "X"))
        L.move(spare, (-3.02, 0, 0.56))
        S(spare, "frame", 30)

    # ------------------------------------------------------------ cab interior + bay walls
    def interior_and_bay(self):
        T = lambda o, g="interior", m=4.0: self.tag(o, g, "interior", m)
        T(L.box("t_floor", (2.14, 1.82, 0.05), (0.42, 0, 0.655), M("carpet"), 0.016))
        prof = [(1.52, 1.395), (1.24, 1.452), (1.06, 1.430), (0.985, 1.37), (1.0, 1.26), (1.09, 1.19), (1.13, 1.04), (1.26, 0.97), (1.52, 1.0)]
        d = L.prism("t_dash", prof, -0.90, 0.90, M("dash"), 0.025, seg=3)
        L.xform(d, Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        L.fix_normals(d)
        T(d, "interior", 24)
        scr = L.join("t_screen", [L.box("f", (0.025, 0.37, 0.235), (0, 0, 0), M("plastic_gloss"), 0.008), L.box("g", (0.004, 0.345, 0.21), (-0.015, 0, 0), M("screen"), 0.001)])
        L.move(scr, (0.985, -0.05, 1.37))
        T(scr)
        T(L.box("t_dashchrome", (0.012, 1.74, 0.03), (0.982, 0, 1.283), M("satin_chrome"), 0.005))
        wheel = [L.torus("rim", 0.205, 0.023, 64, 14, M("leather"), "Z"), L.cyl("hub", 0.075, 0.06, 32, M("dash"), bev=0.02)]
        for a in (0.2, PI - 0.2, -PI / 2):
            wheel.append(L.sweep("sp", [(0.05 * math.cos(a), 0.05 * math.sin(a), 0), (0.20 * math.cos(a), 0.20 * math.sin(a), 0)], 0.021, 10, M("satin_chrome")))
        wheel.append(L.cyl("col", 0.040, 0.30, 20, M("plastic_black"), bev=0.008))
        L.move(wheel[-1], (0, 0, -0.17))
        sw = L.join("t_steeringwheel", wheel)
        L.xform(sw, Matrix.Translation((0.86, 0.47, 1.33)) @ Matrix.Rotation(-PI / 2 + 0.42, 4, "Y"))
        T(sw, "steering")
        con = L.box("t_console", (0.75, 0.30, 0.36), (0.62, 0, 0.86), M("dash"), 0.045, 3)
        T(con, "interior", 12)
        for suf, y in (("l", 0.50), ("r", -0.50)):
            self._seat("t_seat_" + suf, 0.52, y, 0.28)
        self._seat("t_rseat_l", -0.17, 0.45, 0.24, True)
        self._seat("t_rseat_r", -0.17, -0.45, 0.24, True)
        for sgn, suf in ((1, "l"), (-1, "r")):
            card = L.box("t_doorcard_" + suf, (2.0, 0.05, 0.70), (0.44, sgn * 0.905, 1.04), M("leather"), 0.022)
            T(card, "interior", 6)
        # firewall and engine bay walls
        S = lambda o, g="struct", m=8.0: self.tag(o, g, "struct", m)
        fw = L.prism("t_firewall", [(-0.93, 0.68), (0.93, 0.68), (0.93, 1.34), (0.82, 1.435), (-0.82, 1.435), (-0.93, 1.34)], -0.025, 0.025, M("frame_black"), 0.01)
        L.xform(fw, Matrix(((0, 0, 1, 1.505), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        L.fix_normals(fw)
        S(fw, "struct", 40)
        for k in range(5):
            S(L.box("t_fwrib_%d" % k, (0.02, 1.55, 0.032), (1.538, 0, 0.76 + k * 0.135), M("frame_black"), 0.007), "struct", 1)
        for k, (y, z, r) in enumerate([(-0.62, 1.30, 0.06), (-0.3, 0.98, 0.04), (0.35, 1.33, 0.035), (0.62, 0.95, 0.05)]):
            g = L.ring("t_grommet_%d" % k, r * 0.55, r, 0.018, 24, M("rubber"), "X")
            L.move(g, (1.545, y, z))
            S(g, "struct", 0.1)
        for sgn, suf in ((1, "l"), (-1, "r")):
            apron = L.prism("t_apron_" + suf, [(1.52, 1.04), (1.62, 1.14), (1.80, 1.19), (2.35, 1.19), (2.55, 1.10), (2.90, 1.05), (2.90, 0.80), (2.62, 0.80), (2.50, 0.98), (2.34, 1.08), (1.78, 1.08), (1.62, 0.96), (1.52, 0.68)], -0.018, 0.018, M("frame_black"), 0.008)
            L.xform(apron, Matrix(((1, 0, 0, 0), (0, 0, 1, sgn * 0.800), (0, 1, 0, 0), (0, 0, 0, 1))))
            L.fix_normals(apron)
            S(apron, "struct", 9)
            verts, faces = [], []
            for i in range(41):
                a = -0.1 + (PI + 0.2) * i / 40
                c, sn = math.cos(a), math.sin(a)
                k = 1.0 / (abs(c) ** 3 + abs(sn) ** 3) ** (1 / 3)
                for y in (0.70, 0.985):
                    verts.append((AXF + 0.543 * k * c, sgn * y, WZ + 0.543 * k * sn))
            for i in range(40):
                faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
            faces.append(tuple(2 * i for i in range(41)))
            S(L.obj("t_fliner_" + suf, verts, faces, M("carpet"), True), "struct", 3)

    def _seat(self, name, x, y, w, rear=False):
        parts = []
        mat, dk = M("leather_tan"), M("leather")
        base = L.box("b", (0.52, w * 2.0, 0.15), (x + 0.0, y, 0.93), mat, 0.055, 3)
        parts.append(base)
        back = L.box("k", (0.14, w * 2.0, 0.66), (0, 0, 0), mat, 0.06, 4)
        L.rot(back, "Y", -0.20)
        L.move(back, (x - 0.30, y, 1.30))
        parts.append(back)
        ins = L.box("i", (0.03, w * 1.15, 0.50), (0, 0, 0), dk, 0.012, 2)
        L.rot(ins, "Y", -0.20)
        L.move(ins, (x - 0.222, y, 1.30))
        parts.append(ins)
        for s in (-1, 1):
            bol = L.sweep("bo", [(x - 0.19, y + s * (w - 0.03), 1.03), (x - 0.25, y + s * (w - 0.02), 1.32), (x - 0.31, y + s * (w - 0.06), 1.56)], 0.048, 12, mat)
            parts.append(bol)
            parts.append(L.sweep("cb", [(x - 0.22, y + s * (w - 0.04), 1.0), (x + 0.22, y + s * (w - 0.05), 1.0)], 0.045, 12, mat))
        head = L.box("h", (0.12, 0.28, 0.18), (x - 0.40, y, 1.74), mat, 0.05, 4)
        parts.append(head)
        for dy in (-0.07, 0.07):
            parts.append(L.sweep("p", [(x - 0.37, y + dy, 1.58), (x - 0.40, y + dy, 1.70)], 0.010, 8, M("chrome")))
        self.tag(L.join(name, parts), "interior", "interior", 24.0)

    def build(self):
        self.front_and_cab()
        self.bed()
        self.grille_lamps_bumper()
        self.details()
        self.chassis()
        self.interior_and_bay()
