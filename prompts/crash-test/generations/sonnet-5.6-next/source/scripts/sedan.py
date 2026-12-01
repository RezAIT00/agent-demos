"""Unbranded sports sedan: bodywork, glazing, lamps, cabin, structure. Vehicle frame: +X forward, +Y left, Z up."""
import math, random
import numpy as np
import bpy
from mathutils import Vector, Matrix

import lib as L
import bodysurf as BS
from bodysurf import spline, poly_sdf, line_x, Patch
from mats import M

PI = math.pi
AXF, AXR = 1.47, -1.43
WZ = 0.345
ARCH_R = 0.405
GAP = 0.0028
X_COWL = 0.98
X_RW = -1.76


def gauss(x, c, s):
    return np.exp(-((x - c) / s) ** 2)


def window(x, a, b, s=0.12):
    return 0.5 * (np.tanh((x - a) / s) - np.tanh((x - b) / s))


zb = spline([(-2.45, 0.335), (-2.15, 0.305), (-1.95, 0.225), (-1.55, 0.185), (1.55, 0.185), (2.0, 0.180), (2.45, 0.180)])
zt = spline([(-2.45, 1.000), (-2.2, 1.045), (-1.75, 1.052), (-1.0, 1.008), (-0.2, 0.978), (0.5, 0.964), (0.98, 0.950), (1.5, 0.884), (1.9, 0.818), (2.15, 0.756), (2.26, 0.725), (2.45, 0.722)])
nose = spline([(0.17, 2.300), (0.22, 2.372), (0.30, 2.388), (0.40, 2.400), (0.52, 2.396), (0.62, 2.372), (0.69, 2.322), (0.73, 2.258)])
tail = spline([(0.30, -2.300), (0.38, -2.392), (0.55, -2.426), (0.80, -2.428), (0.95, -2.408), (1.02, -2.382), (1.06, -2.350)])
Wp = spline([(-2.45, 0.885), (-2.0, 0.918), (-1.43, 0.945), (-0.7, 0.928), (0.1, 0.930), (0.8, 0.932), (1.47, 0.945), (1.9, 0.918), (2.45, 0.885)])
Ph = spline([(0, 0.915), (0.07, 0.958), (0.2, 0.978), (0.42, 0.997), (0.56, 1.0), (0.70, 0.992), (0.752, 0.987), (0.785, 0.961), (0.86, 0.955), (0.94, 0.937), (1.0, 0.905)])


def features(x, z, h):
    h = np.asarray(h) * np.ones_like(x)
    w = np.zeros_like(x)
    for xa in (AXF, AXR):
        r = np.sqrt((x - xa) ** 2 + (z - WZ) ** 2)
        w = w + 0.021 * gauss(r, 0.448, 0.052) * np.clip((z - 0.27) / 0.12, 0, 1)
    w = w - 0.036 * gauss(h, 0.235, 0.085) * window(x, -0.86, 0.86)
    w = w + 0.012 * gauss(h, 0.10, 0.03) * window(x, -0.9, 0.9)
    w = w + 0.030 * gauss(x, -1.50, 0.44) * gauss(h, 0.82, 0.14)
    w = w + 0.012 * gauss(x, 1.45, 0.45) * gauss(h, 0.87, 0.10)
    return w


PARAMS = dict(zb=zb, zt=zt, nose=nose, tail=tail, W=Wp, P=Ph, features=features,
              x_front_ref=2.26, x_rear_ref=-2.30, x_corner_f=1.76, x_corner_r=-1.95, n_f=2.7, n_r=3.4)

crown_hood = spline([(0.98, 0.046), (1.5, 0.062), (2.0, 0.050), (2.2, 0.030), (2.45, 0.006)])
crown_trunk = spline([(-2.45, 0.004), (-2.2, 0.030), (-1.9, 0.040), (-1.76, 0.036)])
cz_green = spline([(-1.76, 1.062), (-1.55, 1.178), (-1.25, 1.318), (-0.95, 1.398), (-0.55, 1.433), (-0.15, 1.428), (0.12, 1.394), (0.30, 1.322), (0.60, 1.172), (0.99, 0.990)])
ry_green = spline([(-1.76, 0.760), (-1.45, 0.690), (-1.0, 0.622), (-0.4, 0.630), (0.12, 0.612), (0.4, 0.660), (0.99, 0.790)])

# lamp and intake outlines in the front view (y, z), left half
HEADLIGHT = [(0.420, 0.590), (0.540, 0.580), (0.800, 0.622), (0.862, 0.668), (0.800, 0.692), (0.540, 0.668), (0.425, 0.640)]
GRILLE = [(-0.08, 0.428), (0.285, 0.428), (0.345, 0.468), (0.372, 0.560), (0.330, 0.622), (-0.08, 0.622)]
INTAKE = [(-0.08, 0.232), (0.490, 0.232), (0.575, 0.278), (0.530, 0.362), (-0.08, 0.362)]
VENT = [(0.640, 0.255), (0.800, 0.282), (0.855, 0.398), (0.808, 0.432), (0.660, 0.372)]
TAILLIGHT = [(0.340, 0.832), (0.800, 0.842), (0.900, 0.875), (0.885, 0.938), (0.520, 0.926), (0.355, 0.900)]

x_fb = line_x([(0.15, 1.925), (0.45, 1.945), (0.62, 2.015), (0.76, 2.065)])
x_fd = line_x([(0.18, 0.900), (0.50, 0.932), (0.96, 0.985)])
x_dd = line_x([(0.18, -0.165), (1.02, -0.128)])
x_rd = line_x([(0.18, -0.925), (0.55, -0.985), (0.78, -1.115), (0.95, -1.275), (1.02, -1.335)])
x_rb = line_x([(0.2, -1.945), (0.55, -2.015), (0.80, -2.082), (1.06, -2.125)])
Z_ROCKER = 0.302


class SedanBody:
    def __init__(self):
        self.side = BS.SideLoft(PARAMS)

        def bump(x, y, edge):
            k = np.clip(edge / 0.55, 0, 1)
            ridge = 0.019 * gauss(y, 0.47 - 0.07 * np.clip((x - 1.0) / 1.2, 0, 1), 0.045) * window(x, 1.02, 2.06, 0.1)
            return ridge * k + 0.010 * gauss(y, 0.0, 0.26) * window(x, 1.0, 2.0, 0.2) * k

        E = self.side.top_edge()

        def fade(x, front):
            sel = E[E[:, 0] > 0] if front else E[E[:, 0] < 0]
            o = np.argsort(sel[:, 0])
            ye = np.interp(x, sel[o, 0], sel[o, 1])
            return np.clip(ye / 0.6, 0, 1) ** 1.2

        self.hood = BS.DeckLoft(self.side, X_COWL, True, lambda x: crown_hood(x) * fade(x, True), bump)
        self.trunk = BS.DeckLoft(self.side, X_RW, False, lambda x: crown_trunk(x) * fade(x, False))
        side = self.side

        def by(x):
            return side.y_at(x, zt(x)) - 0.030

        def bz(x):
            return zt(x) + 0.008

        def drop(x):
            return np.minimum(0.074, np.maximum(cz_green(x) - bz(x), 0) * 0.5)

        def rz(x):
            return np.maximum(bz(x) + 0.004, cz_green(x) - drop(x))

        def ry(x):
            return np.minimum(ry_green(x), by(x) - 0.010)

        def cz(x):
            return np.maximum(cz_green(x), bz(x) + 0.012)

        self.by, self.bz, self.ry, self.rz, self.cz = by, bz, ry, rz, cz
        self.green = BS.GreenLoft(X_RW, 0.99, by, bz, ry, rz, cz)


def arches(p):
    x, z = p[:, 0], p[:, 2]
    a = np.sqrt((x - AXF) ** 2 + ((z - WZ) / 1.015) ** 2) - ARCH_R
    b = np.sqrt((x - AXR) ** 2 + ((z - WZ) / 1.015) ** 2) - ARCH_R
    return np.minimum(a, b)


def ahead(line, gap=GAP):
    return lambda p: p[:, 0] - line(p[:, 2]) - gap


def behind(line, gap=GAP):
    return lambda p: line(p[:, 2]) - p[:, 0] - gap


def zabove(z, gap=GAP):
    return lambda p: p[:, 2] - z - gap


def zbelow(z, gap=GAP):
    return lambda p: z - p[:, 2] - gap


def outside_poly(poly, xmin=None, xmax=None, grow=0.0):
    def f(p):
        d = -poly_sdf(poly, p[:, 1:3]) - grow
        if xmin is not None:
            d = np.where(p[:, 0] < xmin, 1.0, d)
        if xmax is not None:
            d = np.where(p[:, 0] > xmax, 1.0, d)
        return d
    return f


def inside_poly(poly, shrink=0.0):
    return lambda p: poly_sdf(poly, p[:, 1:3]) - shrink


def ws_seeds(rng, P, hit, count, near_gap, far_gap):
    """Voronoi seeds for a struck laminated screen: tiny cells at the strike point, larger ones further out."""
    seeds, tries = [], 0
    while len(seeds) < count and tries < 90000:
        tries += 1
        p = P[rng.integers(len(P))]
        d = float(np.linalg.norm(p - hit))
        if rng.random() < 0.12 + 0.88 * math.exp(-(d / 0.30) ** 2):
            gap = near_gap + (far_gap - near_gap) * min(1.0, d / 0.50)
            if all(np.linalg.norm(p - q) > gap for q in seeds):
                seeds.append(p.copy())
    return np.array(seeds)


def settle_cell(rng, o):
    """A cell that stays in the frame sits a hair crooked, so neighbouring cells catch the light differently."""
    n = len(o.data.vertices)
    v = np.empty(n * 3, np.float32)
    o.data.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3).astype(float)
    c = v.mean(0)
    axis = rng.normal(0, 1, 3)
    axis /= np.linalg.norm(axis)
    a = math.radians(rng.uniform(-1.7, 1.7))
    r = v - c
    r = r * math.cos(a) + np.cross(axis, r) * math.sin(a) + np.outer(r @ axis, axis) * (1 - math.cos(a))
    o.data.vertices.foreach_set("co", np.asarray(c + r * 0.99, np.float32).ravel())
    o.data.update()


def crack_web(builder, prefix, surf, hit, inner):
    """Spider-web of crack lines on the part of a struck screen that stays put (shown from the impact on)."""
    rng = np.random.default_rng(31)
    P, N = surf.P, surf.N
    c = P[np.argmin(np.linalg.norm(P - hit, axis=1))]
    nrm = N[np.argmin(np.linalg.norm(P - hit, axis=1))]
    nrm = nrm / np.linalg.norm(nrm)
    U_ = np.array((0.0, 1.0, 0.0)) - nrm * nrm[1]
    U_ /= np.linalg.norm(U_)
    W_ = np.cross(nrm, U_)
    mat = M("glass_crack")
    made = [0]

    def onto(q):
        i = int(np.argmin(np.sum((P - q) ** 2, axis=1)))
        if np.linalg.norm(P[i] - q) > 0.07:
            return None
        n = N[i] / np.linalg.norm(N[i])
        if n @ nrm < 0:
            n = -n
        return q + n * float((P[i] - q) @ n) + n * 0.0042

    def line(pts, radius):
        run = []
        for q in pts + [None]:
            s_ = None if q is None else onto(q)
            if s_ is not None:
                run.append(s_)
                continue
            if len(run) >= 3:
                o = L.sweep("%s_%03d" % (prefix, made[0]), run, radius, 4, mat, caps=False)
                builder.tag(o, "windscreen", "crackline", 0.01, deform="none")
                made[0] += 1
            run = []

    spokes = 19
    angs = np.sort(rng.uniform(0, 2 * math.pi, spokes) * 0.35 + np.linspace(0, 2 * math.pi, spokes, endpoint=False) * 0.65)
    for a in angs:
        far = rng.uniform(inner + 0.16, inner + 0.62)
        a_ = a
        pts = []
        for r in np.arange(inner * 0.96, far, 0.026):
            a_ += rng.normal(0, 0.022)
            pts.append(c + (U_ * math.cos(a_) + W_ * math.sin(a_)) * r + (U_ * rng.normal(0, 0.003) + W_ * rng.normal(0, 0.003)))
        line(pts, rng.uniform(0.0007, 0.0013))
    for ring in (inner * 1.06, inner * 1.32, inner * 1.68):
        for k in range(spokes):
            a0, a1 = angs[k], angs[(k + 1) % spokes] + (2 * math.pi if k == spokes - 1 else 0)
            if rng.random() < (0.12 if ring < inner * 1.2 else 0.42):
                continue
            rr = ring + rng.normal(0, 0.016)
            pts = [c + (U_ * math.cos(a) + W_ * math.sin(a)) * (rr + rng.normal(0, 0.004)) for a in np.linspace(a0, a1, max(4, int((a1 - a0) * rr / 0.022)))]
            line(pts, 0.0008)


def voronoi_split(patch_surf, us, vs, constraints, seeds, mirror=True):
    """Cut a (mirrored) panel into Voronoi pieces. Returns list of Patch in vehicle space."""
    base = Patch.cut(patch_surf, us, vs, constraints)
    full = base.both() if mirror else base
    seeds = np.asarray(seeds, float)
    out = []
    for i, s in enumerate(seeds):
        d = np.linalg.norm(seeds - s, axis=1)
        nb = np.argsort(d)[1:12]
        tris = full.tris
        P, N = full.P, full.N
        for j in nb:
            mid = (s + seeds[j]) / 2
            n = s - seeds[j]
            n /= np.linalg.norm(n)
            f = (P - mid) @ n
            # jagged, repeatable edges: the same wobble for both sides of a cut
            P, N, tris = _clip_mesh(P, N, tris, f)
            if len(tris) == 0:
                break
        if len(tris) > 6:
            out.append(Patch(P, N, tris))
    return out


def _clip_mesh(P, N, tris, f):
    f = np.where(np.abs(f) < 1e-9, 1e-9, f)
    ins = f > 0
    cnt = ins[tris].sum(1)
    keep = tris[cnt == 3]
    partial = tris[(cnt > 0) & (cnt < 3)]
    if len(partial):
        newP, newN, lut = [], [], {}
        base = len(P)
        extra = []
        for t in partial.tolist():
            poly = []
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]
                if ins[a]:
                    poly.append(a)
                if ins[a] != ins[b]:
                    key = (min(a, b), max(a, b))
                    if key not in lut:
                        lam = f[a] / (f[a] - f[b])
                        lut[key] = base + len(newP)
                        newP.append(P[a] + (P[b] - P[a]) * lam)
                        nn = N[a] + (N[b] - N[a]) * lam
                        newN.append(nn / np.linalg.norm(nn))
                    poly.append(lut[key])
            for k in range(1, len(poly) - 1):
                extra.append((poly[0], poly[k], poly[k + 1]))
        if newP:
            P = np.concatenate([P, np.array(newP)])
            N = np.concatenate([N, np.array(newN)])
        if extra:
            keep = np.concatenate([keep, np.array(extra)])
    used = np.unique(keep) if len(keep) else np.zeros(0, int)
    remap = -np.ones(len(P), int)
    remap[used] = np.arange(len(used))
    return P[used], N[used], remap[keep] if len(keep) else keep


# ================================================================= builder
class SedanBuilder:
    def __init__(self):
        self.B = SedanBody()
        self.V = "sedan"

    def tag(self, o, group, kind, mass=1.0, deform="crush", **kw):
        L.part(o, self.V, group, kind, mass, deform=deform, **kw)
        return o

    def panel(self, name, patch, group, mass, mat="paint_sedan", inner="primer", thick=0.004, flange=0.016, kind="panel", **kw):
        o = patch.to_object(name, M(mat), M(inner), thick, flange)
        return self.tag(o, group, kind, mass, **kw)

    def pair(self, name, patch, group, mass, **kw):
        self.panel(name + "_l", patch, group + "_l", mass, **kw)
        self.panel(name + "_r", patch.mirrored(), group + "_r", mass, **kw)

    # ------------------------------------------------------------ lower body
    def lower_body(self):
        s = self.B.side.s
        us = np.linspace(0, 1, 760)
        vs = np.linspace(0, 1, 104)
        cut = lambda cons: Patch.cut(s, us, vs, cons)
        openings = [outside_poly(HEADLIGHT, xmin=1.86), outside_poly(GRILLE, xmin=2.1), outside_poly(INTAKE, xmin=2.05), outside_poly(VENT, xmin=1.9)]
        # front fenders
        self.pair("s_fender_f", cut([ahead(x_fd), behind(x_fb), arches, zabove(Z_ROCKER), outside_poly(HEADLIGHT, xmin=1.86)]), "fender_f", 4.0)
        self.pair("s_door_f", cut([ahead(x_dd), behind(x_fd), zabove(Z_ROCKER)]), "door_f", 22.0)
        self.pair("s_door_r", cut([ahead(x_rd), behind(x_dd), zabove(Z_ROCKER), arches]), "door_r", 20.0)
        self.pair("s_quarter", cut([ahead(x_rb), behind(x_rd), zabove(Z_ROCKER), arches]), "quarter", 14.0)
        self.pair("s_rocker", cut([ahead(x_rb), behind(x_fb), zbelow(Z_ROCKER), arches]), "rocker", 6.0, mat="plastic_gloss")
        # rear bumper cover: painted upper, black diffuser lower
        rear_open = [outside_poly(TAILLIGHT, xmax=-1.9)]
        self.panel("s_bumper_r", cut([behind(x_rb), zabove(0.455), arches] + rear_open).both(), "bumper_r", 8.0)
        self.panel("s_diffuser", cut([behind(x_rb), zbelow(0.455, 0.0), arches]).both(), "bumper_r", 3.0, mat="plastic_gloss")
        # front bumper cover is pre-fractured; the seams are invisible until it breaks up
        seeds = [(2.38, 0.0, 0.40), (2.37, 0.0, 0.67), (2.36, 0.30, 0.32), (2.36, -0.30, 0.32), (2.30, 0.38, 0.56), (2.30, -0.38, 0.56),
                 (2.22, 0.68, 0.42), (2.22, -0.68, 0.42), (2.14, 0.76, 0.62), (2.14, -0.76, 0.62), (2.06, 0.86, 0.34), (2.06, -0.86, 0.34),
                 (2.30, 0.16, 0.22), (2.30, -0.2, 0.22), (2.36, 0.12, 0.52), (2.2, 0.7, 0.2), (2.2, -0.7, 0.2)]
        pcs = voronoi_split(s, us, vs, [ahead(x_fb), arches, zabove(0.214, 0.0)] + openings, seeds)
        for i, p in enumerate(pcs):
            self.panel("s_bumperpc_%02d" % i, p, "bumper_f", 0.9, kind="piece")
        for i, p in enumerate(voronoi_split(s, us, vs, [ahead(x_fb), zbelow(0.214, 0.0), arches],
                                            [(2.33, 0.0, 0.19), (2.25, 0.55, 0.19), (2.25, -0.55, 0.19), (2.0, 0.84, 0.19), (2.0, -0.84, 0.19)])):
            self.panel("s_splitter_%02d" % i, p, "splitter", 0.8, mat="plastic_gloss", kind="piece")

    # ------------------------------------------------------------ decks and cabin
    def decks(self):
        hs = self.B.hood.s
        nu = hs.T.shape[0]
        us = np.linspace(0, 1, 300)
        vs = np.linspace(0, 1, 96)
        hood_cons = [lambda p: p[:, 0] - (X_COWL + 0.012), self._inset_edge(True, 0.0045), lambda p: x_fb(p[:, 2]) + 0.20 - p[:, 0]]
        hood = Patch.cut(hs, us, vs, hood_cons)
        o = self.panel("s_hood", hood.both(), "hood", 17.0, flange=0.018)
        # nose strip between bonnet edge and bumper cover
        lip = Patch.cut(hs, us, vs, [lambda p: p[:, 0] - (x_fb(p[:, 2]) + 0.205), self._inset_edge(True, 0.001)])
        self.panel("s_noselip", lip.both(), "bumper_f", 0.7, kind="piece")
        trunk = Patch.cut(self.B.trunk.s, np.linspace(0, 1, 240), vs, [lambda p: (X_RW - 0.01) - p[:, 0], self._inset_edge(False, 0.0045)])
        self.panel("s_trunk", trunk.both(), "trunk", 14.0, flange=0.018)
        edge = Patch.cut(self.B.trunk.s, np.linspace(0, 1, 240), vs, [self._outer_edge(False, 0.0045)])
        if len(edge.tris):
            self.panel("s_trunk_surround", edge.both(), "bumper_r", 1.0)
        # ducktail spoiler
        E = self.B.side.top_edge()
        pts = E[E[:, 0] < -2.2][::24]
        left = [np.array((p[0] + 0.035, p[1] * 0.97, p[2] + 0.012)) for p in pts if p[1] > 0.05]
        path = left[::-1]
        path = sorted(path, key=lambda q: -q[1])
        full = path + [np.array((q[0], -q[1], q[2])) for q in path[::-1]]
        sp = L.sweep("s_spoiler", L.catmull(full, 6), 0.022, 10, M("plastic_gloss"), profile=[(-0.5, -1.7), (0.35, -1.5), (0.55, 0), (0.1, 1.5), (-0.45, 1.4)])
        self.tag(sp, "trunk", "panel", 1.5)

    def _inset_edge(self, front, d):
        E = self.B.side.top_edge()
        sel = E[E[:, 0] > 0.4] if front else E[E[:, 0] < -1.2]
        o = np.argsort(sel[:, 0])
        xs, ys = sel[o, 0], sel[o, 1]

        def f(p):
            return np.interp(p[:, 0], xs, ys) - d - np.abs(p[:, 1])
        return f

    def _outer_edge(self, front, d):
        f = self._inset_edge(front, d + 0.004)
        return lambda p: np.maximum(-f(p), (p[:, 0] - (X_RW - 0.01)) if not front else (X_COWL - p[:, 0]))

    def ledge(self):
        """Belt-line shoulder between the lower body's top edge and the glasshouse."""
        side = self.B.side
        E = side.top_edge()
        o = np.argsort(E[:, 0])
        xs = np.linspace(X_RW - 0.02, X_COWL + 0.02, 420)
        ye = np.interp(xs, E[o, 0], E[o, 1])
        nr = 6
        T = np.zeros((len(xs), nr, 3))
        for j in range(nr):
            f = j / (nr - 1)
            y = ye + (self.B.by(xs) - 0.004 - ye) * f
            z = zt(xs) + (self.B.bz(xs) - zt(xs)) * f + 0.0045 * math.sin(PI * f)
            T[:, j, 0] = xs
            T[:, j, 1] = y
            T[:, j, 2] = z
        s = BS.Surface(T, flip_probe=(0.5, 0.5, (0, 0, 1)))
        us = np.linspace(0, 1, 420)
        vs = np.linspace(0, 1, nr)
        for name, group, lo, hi, mass in (("s_ledge_fender", "fender_f", x_fd(0.96), 9.0, 0.5), ("s_ledge_df", "door_f", x_dd(0.97), x_fd(0.96), 1.0),
                                          ("s_ledge_dr", "door_r", x_rd(0.99), x_dd(0.97), 1.0), ("s_ledge_q", "quarter", -9.0, x_rd(0.99), 1.0)):
            lo_, hi_ = float(lo), float(hi)
            cons = [lambda p, a=lo_: p[:, 0] - a - GAP, lambda p, b=hi_: b - p[:, 0] - GAP]
            pt = Patch.cut(s, us, vs, cons)
            if len(pt.tris):
                self.pair(name, pt, group, mass, flange=0.006)

    def cabin(self):
        G = self.B.green
        s = G.s
        nu = 420
        us = np.linspace(0, 1, nu)
        v_side, v_roof = G.v_side, G.v_roof
        ry, bz, rz = self.B.ry, self.B.bz, self.B.rz

        def ws(p, m=0.0):
            return np.minimum.reduce([p[:, 0] - (0.165 + m), (0.955 - m) - p[:, 0], (ry(p[:, 0]) - 0.040 - m) - np.abs(p[:, 1])])

        def rw(p, m=0.0):
            return np.minimum.reduce([p[:, 0] - (-1.700 + m), (-1.075 - m) - p[:, 0], (ry(p[:, 0]) - 0.060 - m) - np.abs(p[:, 1])])

        top_vs = np.linspace(v_side, 1.0, 74)
        roof = Patch.cut(s, us, top_vs, [lambda p: -ws(p), lambda p: -rw(p)])
        self.panel("s_roof", roof.both(), "roof", 24.0, inner="dash", flange=0.012)
        # windscreen: intact version plus the shard set that replaces it at impact
        wsp = Patch.cut(s, us, top_vs, [lambda p: ws(p, 0.0035)]).both().offset(-0.0055)
        o = wsp.to_object("s_windscreen", M("glass_win"), M("glass_win"), 0.0, 0.0)
        self.tag(o, "windscreen", "glass_intact", 12.0)
        self.windscreen_shards(s, us, top_vs, ws)
        rwp = Patch.cut(s, us, top_vs, [lambda p: rw(p, 0.0035)]).both().offset(-0.0055)
        self.tag(rwp.to_object("s_rearscreen", M("glass_side"), M("glass_side"), 0.0, 0.0), "rearscreen", "glass_intact", 8.0)
        # frit bands and seals
        for nm, pt in (("ws", wsp), ("rw", rwp)):
            for i, lp in enumerate(pt.loops()):
                t = BS.sweep_loop("s_seal_%s%d" % (nm, i), lp, 0.011, M("plastic_black"), 6, True, every=1)
                if t:
                    self.tag(t, "roof", "trim", 0.3)
        # side glazing
        side_vs = np.linspace(0.0, v_side + 0.001, 80)
        xc = line_x([(0.97, -1.335), (1.05, -1.285), (1.18, -1.165), (1.34, -0.985)])

        def band(p, m=0.0):
            return np.minimum(p[:, 2] - (bz(p[:, 0]) + 0.020 + m), (rz(p[:, 0]) - 0.082 - m) - p[:, 2])

        def win_f(p, m=0.0):
            return np.minimum.reduce([band(p, m), p[:, 0] - (-0.083 + m), (0.800 - m) - p[:, 0]])

        def win_r(p, m=0.0):
            return np.minimum.reduce([band(p, m), (-0.178 - m) - p[:, 0], p[:, 0] - xc(p[:, 2]) - m])

        def bpillar(p):
            return np.minimum.reduce([band(p, -0.004), p[:, 0] - (-0.178), (-0.083) - p[:, 0]])

        pill = Patch.cut(s, us, side_vs, [lambda p: -win_f(p), lambda p: -win_r(p), lambda p: -bpillar(p)])
        self.pair("s_pillars", pill, "pillar", 9.0, inner="dash", flange=0.012)
        bp = Patch.cut(s, us, side_vs, [bpillar])
        self.pair("s_bpillar", bp, "pillar", 1.5, mat="plastic_gloss", inner="dash", flange=0.01)
        for nm, fn in (("f", win_f), ("r", win_r)):
            pt = Patch.cut(s, us, side_vs, [lambda p, fn=fn: fn(p, 0.003)]).offset(-0.006)
            for suf, q in (("l", pt), ("r", pt.mirrored())):
                self.tag(q.to_object("s_sidewin_%s_%s" % (nm, suf), M("glass_side"), M("glass_side"), 0.0, 0.0), "sidewin_%s_%s" % (nm, suf), "glass_intact", 4.0)
                for i, lp in enumerate(q.loops()):
                    t = BS.sweep_loop("s_dlo_%s%s%d" % (nm, suf, i), lp, 0.0085, M("plastic_gloss"), 6, True)
                    if t:
                        self.tag(t, "door_%s_%s" % (nm, suf), "trim", 0.2)
        # satin strip along the base of the side windows
        xs = np.linspace(-1.31, 0.80, 70)
        for sgn, suf in ((1, "l"), (-1, "r")):
            path = [np.array((x, sgn * (float(self.B.by(x)) + 0.004), float(bz(x)) + 0.013)) for x in xs]
            self.tag(L.sweep("s_beltstrip_" + suf, path, 0.0062, 8, M("satin_chrome")), "door_f_" + suf, "trim", 0.3)

    def windscreen_shards(self, s, us, vs, ws):
        rng = np.random.default_rng(5)
        base = Patch.cut(s, us, vs, [lambda p: ws(p, 0.0035)]).both().offset(-0.0055)
        P = base.P
        hit = np.array([0.88, 0.1, 1.02])
        seeds = ws_seeds(rng, P, hit, 330, 0.026, 0.072)
        crack_web(self, "s_wscrack", base, hit, 0.30)
        k = 0
        for i, sd in enumerate(seeds):
            d = np.linalg.norm(seeds - sd, axis=1)
            near = np.linalg.norm(P - sd, axis=1) < 0.42
            tri_sel = base.tris[near[base.tris].any(1)]
            Pp, Nn, tris = base.P, base.N, tri_sel
            used = np.unique(tris)
            remap = -np.ones(len(Pp), int)
            remap[used] = np.arange(len(used))
            Pp, Nn, tris = Pp[used], Nn[used], remap[tris]
            for j in np.argsort(d)[1:13]:
                mid = (sd + seeds[j]) / 2
                n = sd - seeds[j]
                n /= np.linalg.norm(n)
                Pp, Nn, tris = _clip_mesh(Pp, Nn, tris, (Pp - mid) @ n)
                if len(tris) == 0:
                    break
            if len(tris) < 1:
                continue
            held = np.linalg.norm(sd - hit) > 0.37
            o = Patch(Pp, Nn, tris).to_object("s_wsshard_%03d" % k, M("glass_held" if held else "glass_shard"), M("glass_held" if held else "glass_shard"), 0.005, 0.005)
            if held:
                settle_cell(rng, o)
            self.tag(o, "windscreen", "shard", 0.06, deform="none")
            k += 1
        return k

    # ------------------------------------------------------------ lamps / grille
    def _front_point(self, y, z, inset=0.0):
        x = self.B.side.front_x(np.atleast_1d(y), np.atleast_1d(z))
        return np.array((float(x[0]) - inset, y, z))

    def lamps(self):
        s = self.B.side.s
        us = np.linspace(0, 0.30, 300)
        vs = np.linspace(0.62, 1.0, 100)
        lens = Patch.cut(s, us, vs, [inside_poly(HEADLIGHT, 0.004), lambda p: p[:, 0] - 1.86])
        for sgn, suf, ptc in ((1, "l", lens), (-1, "r", lens.mirrored())):
            # clear cover, broken into pieces
            P = ptc.P
            rng = np.random.default_rng(21 if sgn > 0 else 22)
            seeds = P[rng.choice(len(P), 14, replace=False)]
            whole = ptc.offset(-0.002).to_object("s_headlens_" + suf, M("glass_clear"), M("glass_clear"), 0.0, 0.0)
            self.tag(whole, "headlight_" + suf, "glass_intact", 0.6)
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
                    o = Patch(Pp, Nn, tris).to_object("s_headshard_%s%02d" % (suf, i), M("glass_lamp"), M("glass_lamp"), 0.004, 0.004)
                    self.tag(o, "headlight_" + suf, "shard", 0.05, deform="none")
            back = ptc.offset(-0.115)
            h = back.to_object("s_headbowl_" + suf, M("mag_black"), M("mag_black"), 0.003, 0.0)
            parts = [h]
            for lp in ptc.loops():
                n = len(lp)
                ni = []
                for p in lp:
                    k = int(np.argmin(((ptc.P - p) ** 2).sum(1)))
                    ni.append(ptc.N[k])
                ni = np.array(ni)
                a = lp - ni * 0.006
                b = lp - ni * 0.115
                verts = np.concatenate([a, b])
                faces = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
                parts.append(L.obj("s_headwall", verts, faces, M("plastic_gloss"), False))
            self.tag(L.join("s_headhousing_" + suf, parts), "headlight_" + suf, "plastic", 0.9)
            # projectors and the light signature
            lamp = []
            for yy, zz in ((0.575, 0.627), (0.695, 0.645)):
                c = self._front_point(yy, zz, 0.062)
                ring = L.ring("ring", 0.030, 0.043, 0.026, 28, M("chrome"), "X")
                L.move(ring, (c[0], sgn * c[1], c[2]))
                ball = L.sphere("proj", 0.031, 24, 12, M("glass_lamp"), (0.7, 1, 1))
                L.move(ball, (c[0] - 0.006, sgn * c[1], c[2]))
                core = L.cyl("core", 0.014, 0.004, 20, M("lamp_proj"), "X")
                L.move(core, (c[0] - 0.026, sgn * c[1], c[2]))
                lamp += [ring, ball, core]
            self.tag(L.join("s_projectors_" + suf, lamp), "headlight_" + suf, "plastic", 0.6)
            drl = []
            for dz, r in ((0.0, 0.0055), (0.012, 0.0028)):
                path = [self._front_point(y, z + dz, 0.022) for y, z in ((0.435, 0.600), (0.50, 0.592), (0.58, 0.592), (0.68, 0.606), (0.79, 0.628), (0.835, 0.662))]
                for p in path:
                    p[1] *= sgn
                drl.append(L.sweep("drl", L.catmull(path, 8), r, 8, M("lamp_white")))
            self.tag(L.join("s_drl_" + suf, drl), "headlight_" + suf, "plastic", 0.2)
        # grille: surround, slats, mesh
        for nm, poly, mat_r in (("grille", GRILLE, 0.0135), ("intake", INTAKE, 0.010), ("vent", VENT, 0.009)):
            full = [(y, z) for y, z in poly if y >= 0.0]
            if nm != "vent":
                outline = [(0.0, full[0][1])] + full + [(0.0, full[-1][1])]
                outline = outline + [(-y, z) for y, z in outline[::-1][1:-1]]
                outs = [outline]
            else:
                outs = [poly, [(-y, z) for y, z in poly]]
            for k, ol in enumerate(outs):
                dense = []
                for i in range(len(ol)):
                    a, b = np.array(ol[i]), np.array(ol[(i + 1) % len(ol)])
                    n = max(2, int(np.linalg.norm(b - a) / 0.02))
                    dense += [a + (b - a) * j / n for j in range(n)]
                pts = np.array([self._front_point(y, z, 0.012) for y, z in dense])
                # split each surround into segments so it can break apart
                segs = 5 if nm == "grille" else (4 if nm == "intake" else 2)
                m = len(pts)
                for g in range(segs):
                    idx = [(i % m) for i in range(g * m // segs, (g + 1) * m // segs + 1)]
                    t = L.sweep("s_%s_frame%d_%d" % (nm, k, g), pts[idx], mat_r, 10, M("satin_chrome" if nm == "grille" else "plastic_gloss"))
                    self.tag(t, nm, "plastic", 0.25)
                zs = [z for _, z in ol]
                ys = [y for y, _ in ol]
                z0, z1 = min(zs), max(zs)
                nsl = max(3, int((z1 - z0) / (0.030 if nm == "grille" else 0.034)))
                for i in range(1, nsl):
                    z = z0 + (z1 - z0) * i / nsl
                    ylist = np.linspace(min(ys), max(ys), 80)
                    inside = poly_sdf(ol, np.stack([ylist, np.full_like(ylist, z)], 1)) > 0.006
                    if inside.sum() < 4:
                        continue
                    yy = ylist[inside]
                    path = np.array([self._front_point(y, z, 0.034) for y in yy])
                    halves = [path[: len(path) // 2 + 1], path[len(path) // 2:]]
                    for hh, pth in enumerate(halves):
                        if len(pth) < 3:
                            continue
                        bar = L.sweep("s_%s_slat%d_%d%d" % (nm, k, i, hh), pth, 0.0052, 8, M("plastic_gloss"),
                                      profile=[(-0.55, -1.9), (0.55, -1.6), (0.85, 0), (0.55, 1.6), (-0.55, 1.9)] if nm == "grille" else None)
                        self.tag(bar, nm, "plastic", 0.12)
                        if nm == "grille" and i % 2 == 0:
                            lip = L.sweep("s_%s_slatlip%d_%d%d" % (nm, k, i, hh), pth + np.array((0.0105, 0, 0)), 0.0023, 6, M("satin_chrome"))
                            self.tag(lip, nm, "plastic", 0.05)
                # vertical webs
                for j, y in enumerate(np.linspace(min(ys), max(ys), 13 if nm != "vent" else 5)[1:-1]):
                    zl = np.linspace(z0, z1, 24)
                    inside = poly_sdf(ol, np.stack([np.full_like(zl, y), zl], 1)) > 0.006
                    if inside.sum() < 3:
                        continue
                    path = np.array([self._front_point(y, z, 0.052) for z in zl[inside]])
                    self.tag(L.sweep("s_%s_web%d_%d" % (nm, k, j), path, 0.0035, 6, M("mesh_black")), nm, "plastic", 0.08)
        # tail lamps
        us = np.linspace(0.70, 1.0, 320)
        vs = np.linspace(0.62, 1.0, 90)
        tl = Patch.cut(s, us, vs, [inside_poly(TAILLIGHT, 0.004), lambda p: -1.9 - p[:, 0]])
        for sgn, suf, ptc in ((1, "l", tl), (-1, "r", tl.mirrored())):
            o = ptc.offset(-0.003).to_object("s_taillens_" + suf, M("lens_red"), M("lens_red"), 0.004, 0.006)
            self.tag(o, "taillight_" + suf, "plastic", 0.7)
            h = ptc.offset(-0.075).to_object("s_tailbowl_" + suf, M("mag_black"), M("mag_black"), 0.003, 0.0)
            self.tag(h, "taillight_" + suf, "plastic", 0.4)
            strips = []
            for z in (0.874, 0.906):
                ys = np.linspace(0.40, 0.86, 40)
                path = [np.array((float(self.B.side.rear_x(np.array([y]), np.array([z]))[0]) + 0.034, sgn * y, z)) for y in ys]
                strips.append(L.sweep("led", path, 0.0065, 8, M("lamp_red")))
            self.tag(L.join("s_tailled_" + suf, strips), "taillight_" + suf, "plastic", 0.2)
        # exhaust tips and rear details
        for sgn in (1, -1):
            for dy in (0.50, 0.64):
                tip = L.ring("s_tip_%d_%d" % (sgn, int(dy * 100)), 0.043, 0.055, 0.16, 32, M("chrome"), "X", 0.004)
                L.move(tip, (-2.355, sgn * dy, 0.345))
                core = L.cyl("tipcore", 0.043, 0.10, 24, M("mesh_black"), "X")
                L.move(core, (-2.30, sgn * dy, 0.345))
                self.tag(L.join("s_exhausttip_%d_%d" % (sgn, int(dy * 100)), [tip, core]), "exhaust", "trim", 1.0)

    # ------------------------------------------------------------ exterior details
    def details(self):
        side = self.B.side
        for sgn, suf in ((1, "l"), (-1, "r")):
            # door handles
            for hx, grp in ((0.03, "door_f"), (-0.90, "door_r")):
                zz = 0.835
                path = []
                for x in np.linspace(hx - 0.085, hx + 0.085, 14):
                    y = float(side.y_at(x, zz)[0])
                    path.append(np.array((x, sgn * (y + 0.012 * math.sin(PI * (x - hx + 0.085) / 0.17) ** 0.5 + 0.001), zz)))
                h = L.sweep("s_handle_%s%d" % (suf, int(hx * 100)), path, 0.0125, 10, M("satin_chrome"))
                self.tag(h, grp + "_" + suf, "trim", 0.3)
            # mirrors
            base = np.array((0.735, sgn * float(self.B.by(0.735)), 1.025))
            c = base + np.array((-0.005, sgn * 0.145, 0.035))
            prof = [(0, -0.085), (0.052, -0.070), (0.072, -0.02), (0.070, 0.028), (0.052, 0.040), (0.0, 0.044)]
            shell = L.lathe("shell", [(r, h) for r, h in prof], 40, M("paint_sedan"), "X")
            L.xform(shell, Matrix.Diagonal((1.0, 1.52, 0.86, 1)))
            L.xform(shell, Matrix.Scale(-1, 4, (1, 0, 0)))
            L.fix_normals(shell)
            glassm = L.cyl("mglass", 0.058, 0.004, 40, M("mirror"), "X")
            L.xform(glassm, Matrix.Diagonal((1, 1.55, 0.82, 1)))
            L.move(glassm, (-0.047, 0, 0))
            mm = L.join("s_mirror_" + suf, [shell, glassm])
            L.move(mm, tuple(c))
            self.tag(mm, "mirror_" + suf, "plastic", 1.2)
            stalk = L.sweep("s_mirrorstalk_" + suf, L.catmull([base, base + np.array((0.0, sgn * 0.055, 0.008)), c + np.array((0.01, -sgn * 0.055, -0.028))], 8), 0.021, 10, M("plastic_gloss"))
            self.tag(stalk, "mirror_" + suf, "plastic", 0.3)
            # wheel-arch lips and inner liners
            for xa, tg in ((AXF, "fender_f"), (AXR, "quarter")):
                angs = np.linspace(-0.12, PI + 0.12, 80)
                path = []
                for a in angs:
                    x = xa + (ARCH_R + 0.006) * math.cos(a)
                    z = WZ + (ARCH_R + 0.006) * 1.015 * math.sin(a)
                    if z < 0.19:
                        continue
                    path.append(np.array((x, sgn * (float(side.y_at(x, z)[0]) - 0.006), z)))
                lipo = L.sweep("s_archlip_%s%d" % (suf, int(xa * 10)), path, 0.0105, 8, M("plastic_gloss"))
                self.tag(lipo, tg + "_" + suf, "trim", 0.4)
                verts, faces = [], []
                n = 40
                for i in range(n + 1):
                    a = -0.15 + (PI + 0.3) * i / n
                    for y in (0.56, 0.885):
                        verts.append((xa + 0.404 * math.cos(a), sgn * y, WZ + 0.404 * math.sin(a)))
                for i in range(n):
                    faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
                cap = [2 * i for i in range(n + 1)]
                faces.append(tuple(cap))
                lin = L.obj("s_liner_%s%d" % (suf, int(xa * 10)), verts, faces, M("carpet"), True, 40)
                self.tag(lin, "struct", "struct", 1.5)
            # wiper
            pts = [np.array((0.985, sgn * 0.52, 0.995)), np.array((0.90, sgn * 0.36, 1.035)), np.array((0.83, sgn * 0.12, 1.068)), np.array((0.80, sgn * 0.0 + (0.02 if sgn > 0 else 0.25), 1.08))]
            if sgn < 0:
                pts = [np.array((0.99, -0.20, 0.995)), np.array((0.93, -0.05, 1.025)), np.array((0.885, 0.20, 1.045)), np.array((0.875, 0.34, 1.052))]
            wp = L.catmull(pts, 8)
            wip = [L.sweep("arm", wp, 0.0065, 8, M("plastic_black")), L.sweep("blade", wp[6:] + np.array((0.006, 0, -0.008)), 0.0085, 6, M("rubber"))]
            self.tag(L.join("s_wiper_" + suf, wip), "wiper", "plastic", 0.4)
        # cowl panel below the screen
        cw = L.prism("s_cowl", [(-0.79, 0), (0.79, 0), (0.77, 0.095), (-0.77, 0.095)], -0.012, 0.012, M("plastic_black"), 0.006)
        L.xform(cw, Matrix.Translation((1.055, 0, 0.955)) @ Matrix.Rotation(PI / 2, 4, "Z"))
        self.tag(cw, "cowl", "plastic", 1.6)
        for k in range(26):
            v = L.box("s_cowlvent_%02d" % k, (0.05, 0.016, 0.006), (1.015, -0.62 + k * 0.05, 0.972), M("mesh_black"), 0.002)
            self.tag(v, "cowl", "trim", 0.02)
        fin = L.prism("s_fin", [(0.14, 0), (-0.12, 0), (-0.10, 0.065), (-0.06, 0.068)], -0.018, 0.018, M("plastic_gloss"), 0.012, seg=3)
        L.xform(fin, Matrix.Translation((-0.93, 0, float(self.B.cz(-0.93)) - 0.004)) @ Matrix.Rotation(PI / 2, 4, "X"))
        self.tag(fin, "roof", "trim", 0.2)

    # ------------------------------------------------------------ cabin interior
    def interior(self):
        T = lambda o, g="interior", m=3.0: self.tag(o, g, "interior", m)
        T(L.box("s_floorpan", (2.75, 1.56, 0.045), (-0.38, 0, 0.245), M("carpet"), 0.015))
        for sgn in (1, -1):
            T(L.box("s_sill_%d" % sgn, (2.15, 0.14, 0.12), (-0.05, sgn * 0.75, 0.30), M("frame_black"), 0.02))
        prof = [(1.00, 0.925), (0.78, 0.958), (0.60, 0.948), (0.525, 0.905), (0.535, 0.835), (0.605, 0.790), (0.640, 0.665), (0.760, 0.615), (1.00, 0.640)]
        d = L.prism("s_dash", prof, -0.755, 0.755, M("dash"), 0.022, seg=3)
        L.xform(d, Matrix.Rotation(PI / 2, 4, "X"))
        T(d, "interior", 12)
        T(L.box("s_dashtrim", (0.012, 1.44, 0.022), (0.527, 0, 0.870), M("satin_chrome"), 0.004))
        bin_ = L.prism("s_binnacle", [(0.54, 0.955), (0.58, 1.012), (0.67, 1.028), (0.76, 0.995), (0.78, 0.952)], -0.19, 0.19, M("dash"), 0.015, seg=3)
        L.xform(bin_, Matrix.Rotation(PI / 2, 4, "X"))
        L.move(bin_, (0, 0.385, 0))
        T(bin_)
        for nm, y, w, h, z in (("s_cluster", 0.385, 0.30, 0.092, 0.956), ("s_screen", -0.02, 0.33, 0.135, 0.985)):
            frame = L.box("f", (0.022, w + 0.018, h + 0.018), (0, 0, 0), M("plastic_gloss"), 0.006)
            scr = L.box("g", (0.004, w, h), (-0.013, 0, 0), M("screen"), 0.001)
            both = L.join(nm, [frame, scr])
            L.xform(both, Matrix.Translation((0.538 if nm == "s_screen" else 0.545, y, z)) @ Matrix.Rotation(0.12, 4, "Y"))
            T(both, "interior", 1.0)
        for y in (-0.60, -0.17, 0.17, 0.62):
            v = L.ring("s_vent_%d" % int(y * 100), 0.028, 0.043, 0.02, 24, M("satin_chrome"), "X")
            L.move(v, (0.522, y, 0.88))
            T(v, "interior", 0.1)
        # steering wheel
        wheel = [L.torus("rim", 0.178, 0.019, 64, 14, M("leather"), "Z")]
        wheel.append(L.cyl("hub", 0.058, 0.045, 32, M("dash"), bev=0.016))
        for a in (0.0, PI, -PI / 2):
            wheel.append(L.sweep("spoke", [(0.04 * math.cos(a), 0.04 * math.sin(a), 0), (0.172 * math.cos(a), 0.172 * math.sin(a), 0)], 0.016, 10, M("satin_chrome")))
        wheel.append(L.cyl("column", 0.032, 0.26, 20, M("plastic_black"), bev=0.006))
        L.move(wheel[-1], (0, 0, -0.15))
        sw = L.join("s_steeringwheel", wheel)
        L.xform(sw, Matrix.Translation((0.375, 0.385, 0.865)) @ Matrix.Rotation(-PI / 2 + 0.36, 4, "Y"))
        T(sw, "steering", 3.0)
        # centre console
        con = L.prism("s_console", [(0.62, 0.27), (0.62, 0.63), (0.46, 0.66), (0.14, 0.50), (-0.05, 0.49), (-0.75, 0.47), (-0.78, 0.27)], -0.13, 0.13, M("dash"), 0.02, seg=3)
        L.xform(con, Matrix.Rotation(PI / 2, 4, "X"))
        T(con, "interior", 8)
        knob = L.sphere("s_gearknob", 0.032, 20, 12, M("satin_chrome"), (1.1, 0.85, 1))
        L.move(knob, (0.24, 0, 0.60))
        T(knob, "interior", 0.2)
        T(L.sweep("s_gearstem", [(0.26, 0, 0.52), (0.24, 0, 0.585)], 0.012, 10, M("plastic_gloss")))
        for sgn, suf in ((1, "l"), (-1, "r")):
            self.seat("s_seat_" + suf, -0.17, sgn * 0.39)
            card = L.prism("s_doorcard_" + suf, [(0.88, 0.30), (0.93, 0.90), (0.35, 0.945), (-0.95, 0.955), (-1.0, 0.30)], -0.025, 0.025, M("leather"), 0.014)
            L.xform(card, Matrix.Translation((0, sgn * 0.795, 0)) @ Matrix.Rotation(PI / 2, 4, "X"))
            T(card, "interior", 4)
            rest = L.sweep("s_armrest_" + suf, [(0.45, sgn * 0.745, 0.66), (-0.1, sgn * 0.735, 0.655), (-0.7, sgn * 0.745, 0.67)], 0.032, 10, M("leather_tan"))
            T(rest)
        # rear bench and parcel shelf
        for y in (0.37, -0.37):
            self.seat("s_rearseat_%d" % (1 if y > 0 else 0), -1.10, y, rear=True)
        T(L.box("s_parcelshelf", (0.34, 1.42, 0.04), (-1.58, 0, 0.99), M("carpet"), 0.012))
        T(L.box("s_rearbulk", (0.06, 1.55, 0.72), (-1.47, 0, 0.62), M("carpet"), 0.012))
        T(L.sweep("s_rollbar_dash", [(0.93, -0.74, 0.83), (0.93, 0.74, 0.83)], 0.028, 10, M("steel_dark")), "struct", 4)

    def seat(self, name, x, y, rear=False):
        mat = M("leather_tan")
        dk = M("leather")

        def pad(w_keys, t, zrange, x_of_z, thick, bol, nm, m):
            n = 26
            nw = 22
            verts = []
            zs = np.linspace(zrange[0], zrange[1], n)
            for i, zz in enumerate(zs):
                f = i / (n - 1)
                w = np.interp(f, [k for k, _ in w_keys], [v for _, v in w_keys])
                edge = min(1.0, min(f, 1 - f) * 9 + 0.15)
                for j in range(nw):
                    a = 2 * PI * j / nw
                    cy = math.copysign(abs(math.cos(a)) ** 0.55, math.cos(a))
                    cx = math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a))
                    bolster = bol * (abs(cy) ** 3) if cx > 0 else 0.0
                    verts.append((x_of_z(f) + (cx * thick / 2 + bolster) * edge, y + cy * w / 2 * (0.9 + 0.1 * edge), zz))
            faces = [(i * nw + j, i * nw + (j + 1) % nw, (i + 1) * nw + (j + 1) % nw, (i + 1) * nw + j) for i in range(n - 1) for j in range(nw)]
            faces.append(tuple(range(nw))[::-1])
            faces.append(tuple((n - 1) * nw + j for j in range(nw)))
            o = L.obj(nm, verts, faces, m, True, 60)
            L.fix_normals(o)
            return o

        parts = []
        back = pad([(0, 0.50), (0.35, 0.47), (0.72, 0.52), (0.92, 0.42), (1.0, 0.30)], 0.1, (0.47, 1.10), lambda f: x - 0.17 - 0.20 * f, 0.13, 0.075, "back", mat)
        parts.append(back)
        centre = pad([(0, 0.26), (0.7, 0.24), (1.0, 0.18)], 0.1, (0.50, 1.04), lambda f: x - 0.112 - 0.20 * f, 0.05, 0.0, "insert", dk)
        parts.append(centre)
        # cushion: same loft laid along X
        cush = pad([(0, 0.50), (0.5, 0.49), (1.0, 0.46)], 0.1, (0.0, 0.50), lambda f: 0.0, 0.12, 0.05, "cush", mat)
        v = L.get_verts(cush)
        nv_ = np.stack([x - 0.19 + v[:, 2], v[:, 1], 0.425 + v[:, 0]], 1)
        L.set_verts(cush, nv_)
        L.fix_normals(cush)
        parts.append(cush)
        if not rear:
            head = L.box("head", (0.11, 0.26, 0.17), (x - 0.39, y, 1.19), mat, 0.045, 4)
            parts.append(head)
            for dy in (-0.07, 0.07):
                parts.append(L.sweep("post", [(x - 0.36, y + dy, 1.05), (x - 0.39, y + dy, 1.14)], 0.009, 8, M("chrome")))
            parts.append(L.box("rail", (0.40, 0.42, 0.06), (x + 0.04, y, 0.31), M("steel_dark"), 0.012))
        o = L.join(name, parts)
        self.tag(o, "interior", "interior", 18.0)

    # ------------------------------------------------------------ structure
    def structure(self):
        S = lambda o, m=6.0, g="struct": self.tag(o, g, "struct", m)
        # firewall with stampings and grommets
        fw = L.prism("s_firewall", [(-0.80, 0.25), (0.80, 0.25), (0.80, 0.80), (0.74, 0.935), (-0.74, 0.935), (-0.80, 0.80)], -0.022, 0.022, M("frame_black"), 0.008)
        L.xform(fw, Matrix.Translation((1.025, 0, 0)) @ Matrix.Rotation(PI / 2, 4, "Z") @ Matrix.Rotation(PI / 2, 4, "X"))
        S(fw, 14)
        for k, (y, z, r) in enumerate([(-0.55, 0.78, 0.05), (-0.22, 0.60, 0.035), (0.28, 0.86, 0.03), (0.45, 0.55, 0.045), (0.0, 0.88, 0.025)]):
            g = L.ring("s_grommet_%d" % k, r * 0.55, r, 0.016, 24, M("rubber"), "X")
            L.move(g, (1.055, y, z))
            S(g, 0.1)
        for k in range(5):
            S(L.box("s_fwrib_%d" % k, (0.018, 1.3, 0.025), (1.052, 0, 0.36 + k * 0.095), M("frame_black"), 0.006), 0.5)
        for sgn, suf in ((1, "l"), (-1, "r")):
            S(L.box("s_rail_" + suf, (1.12, 0.085, 0.12), (1.57, sgn * 0.47, 0.36), M("frame_black"), 0.016), 12)
            for k in range(5):
                hole = L.cyl("s_railhole_%s%d" % (suf, k), 0.021, 0.004, 16, M("mesh_black"), "Y")
                L.move(hole, (1.18 + k * 0.2, sgn * 0.5135, 0.36))
                S(hole, 0.02)
            # fender apron
            apron = L.prism("s_apron_" + suf, [(1.03, 0.58), (1.12, 0.76), (1.30, 0.79), (1.66, 0.78), (1.86, 0.70), (2.10, 0.64), (2.10, 0.42), (1.92, 0.42),
                                                (1.80, 0.60), (1.62, 0.70), (1.32, 0.70), (1.14, 0.58), (1.03, 0.40)], -0.016, 0.016, M("frame_black"), 0.007)
            L.xform(apron, Matrix.Translation((0, sgn * 0.665, 0)) @ Matrix.Rotation(PI / 2, 4, "X"))
            S(apron, 5)
            # strut tower with top mount
            tw = L.lathe("tower", [(0.13, 0.46), (0.122, 0.62), (0.112, 0.75), (0.096, 0.785), (0.066, 0.795), (0.06, 0.78), (0.0, 0.78)], 40, M("frame_black"))
            L.move(tw, (AXF - 0.02, sgn * 0.61, 0))
            mount = [L.ring("mount", 0.028, 0.072, 0.016, 32, M("steel_dark"))]
            L.move(mount[0], (AXF - 0.02, sgn * 0.61, 0.795))
            for k in range(3):
                a = 2 * PI * k / 3 + 0.5
                b = L.hexbolt("tn", 0.0125, 0.013, 0.006, 0.01, M("zinc"))
                L.move(b, (AXF - 0.02 + 0.051 * math.cos(a), sgn * 0.61 + 0.051 * math.sin(a), 0.802))
                mount.append(b)
            S(L.join("s_tower_" + suf, [tw] + mount), 6)
            # suspension: spring, damper, arms
            spr = L.spring("s_spring_" + suf, 0.072, 0.0125, 6.5, 0.30, M("steel_dark"))
            L.move(spr, (AXF - 0.02, sgn * 0.62, 0.58))
            S(spr, 3, "susp_" + suf)
            S(L.sweep("s_damper_" + suf, [(AXF - 0.02, sgn * 0.66, 0.34), (AXF - 0.02, sgn * 0.61, 0.77)], 0.028, 14, M("steel_dark")), 3, "susp_" + suf)
            for k, (a, b) in enumerate((((AXF + 0.02, sgn * 0.70, 0.24), (AXF + 0.24, sgn * 0.42, 0.28)), ((AXF - 0.02, sgn * 0.70, 0.24), (AXF - 0.30, sgn * 0.42, 0.28)),
                                        ((AXF, sgn * 0.70, 0.46), (AXF - 0.12, sgn * 0.55, 0.50)))):
                arm = L.sweep("s_arm_%s%d" % (suf, k), [a, b], 0.026, 10, M("alu_dark"))
                S(arm, 2.5, "susp_" + suf)
            knuckle = L.box("s_knuckle_" + suf, (0.12, 0.06, 0.24), (AXF, sgn * 0.69, 0.35), M("cast_iron"), 0.025)
            S(knuckle, 6, "susp_" + suf)
            # rear structure
            S(L.box("s_rrail_" + suf, (0.95, 0.09, 0.11), (-1.88, sgn * 0.52, 0.42), M("frame_black"), 0.015), 8)
            S(L.sweep("s_rspring_" + suf, [(AXR, sgn * 0.58, 0.38), (AXR, sgn * 0.57, 0.80)], 0.07, 16, M("steel_dark")), 4)
        S(L.box("s_underbody_f", (0.92, 0.62, 0.014), (1.55, 0, 0.215), M("plastic_black"), 0.004), 3, "splitter")
        S(L.box("s_subframe", (0.16, 1.02, 0.07), (1.22, 0, 0.265), M("steel_dark"), 0.02), 15)
        S(L.box("s_underbody_r", (1.1, 1.34, 0.03), (-1.85, 0, 0.40), M("frame_black"), 0.008), 8)
        S(L.box("s_trunkfloor", (0.70, 1.15, 0.03), (-1.95, 0, 0.58), M("carpet"), 0.008), 4)
        S(L.sweep("s_exhaustpipe", L.catmull([(1.15, -0.2, 0.27), (0.6, -0.12, 0.215), (-1.0, -0.1, 0.215), (-1.75, -0.35, 0.27), (-2.1, -0.55, 0.34), (-2.3, -0.57, 0.345)], 10), 0.042, 14, M("steel")), 12)
        muf = L.cyl("s_muffler", 0.112, 0.78, 28, M("steel"), "Y", 0.035)
        L.move(muf, (-2.02, 0, 0.37))
        S(muf, 14)
        diff = L.sphere("s_diffcase", 0.14, 28, 16, M("alu_dark"), (0.9, 1.2, 0.85))
        L.move(diff, (AXR, 0, 0.345))
        S(diff, 30)
        for sgn in (1, -1):
            S(L.sweep("s_halfshaft_%d" % sgn, [(AXR, sgn * 0.12, 0.345), (AXR, sgn * 0.68, 0.345)], 0.028, 12, M("steel_dark")), 6)
        S(L.sweep("s_driveshaft", [(1.0, 0, 0.30), (AXR + 0.14, 0, 0.34)], 0.045, 16, M("steel_dark")), 10)
        # gearbox behind the engine
        gb = L.lathe("s_gearbox", [(0, 0), (0.10, 0.0), (0.12, 0.10), (0.13, 0.42), (0.17, 0.50), (0.175, 0.56), (0, 0.56)], 28, M("alu_cast"), "X")
        L.move(gb, (0.66, 0, 0.40))
        S(gb, 45, "gearbox")

    def build(self):
        self.lower_body()
        self.decks()
        self.ledge()
        self.cabin()
        self.lamps()
        self.details()
        self.interior()
        self.structure()
