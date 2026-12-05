"""What people built in the valley, each piece placed by hand: thatched
farmhouses, the stairway, torii and shrine, straw stacks, a bridge, and the
waterfall with its rainbow."""
import math

import numpy as np

from .. import brush as br
from ..cel import Cel
from ..core import catmull, fnoise1, hexc, mix, new_layer
from . import terrain as T
from .trees import tree

SUN = np.array([0.56, 0.60, -0.57])
SUN = SUN / np.linalg.norm(SUN)
HAZE = hexc("#a9c4ec")
INK = hexc("#33202a")

# x, z, width, depth, yaw(deg), wall, kind
HOUSES = (
    (-133, 613, 15, 9.5, 14, 3.4, "thatch"), (-104, 633, 12, 8.5, -22, 3.0, "thatch"),
    (-80, 603, 17, 10.5, 7, 3.8, "thatch"), (-55, 632, 11, 8.0, 38, 3.0, "moss"),
    (-146, 566, 13, 9.0, -35, 3.2, "moss"), (-111, 575, 10, 7.0, 62, 2.8, "kura"),
    (-72, 565, 14, 9.0, -9, 3.4, "old"), (-43, 590, 12, 8.5, -48, 3.2, "thatch"),
    (-126, 529, 16, 10.0, 24, 3.6, "old"), (-94, 541, 9, 6.5, -4, 2.6, "thatch"),
    (-55, 533, 15, 9.5, 17, 3.5, "thatch"), (-152, 503, 11, 8.0, 48, 3.0, "thatch"),
    (-83, 498, 13, 8.5, -29, 3.2, "moss"), (-38, 494, 9, 6.0, 71, 2.6, "kura"),
    (-116, 478, 10, 7.5, -13, 2.8, "old"),
)
ROOFS = {"thatch": ("#46323a", "#8a6a48", "#d4ac72"), "moss": ("#34343c", "#6c6a42", "#b2a45c"),
         "old": ("#3c3446", "#706256", "#b6a088"), "kura": ("#2a2c40", "#4c5068", "#8c8e9c")}


def fog_of(z):
    return float(np.clip((z - 330.0) / 4800.0, 0.0, 1.0) ** 0.78 * 0.90)


def aer(col, z, extra=0.0):
    c = hexc(col) if isinstance(col, str) else np.asarray(col, np.float32)
    f = min(1.0, fog_of(z) + extra)
    return c * (1 - f) + HAZE * f


def stamp(layer, zbuf, cel, zlim, alpha=1.0):
    """Lay a small cel onto the plate, hidden wherever nearer ground stands."""
    rgba = cel.rgba()
    h, w = rgba.shape[:2]
    H, W = layer.shape[:2]
    x0, y0 = cel.x0, cel.y0
    ax, ay = max(0, x0), max(0, y0)
    bx, by = min(W, x0 + w), min(H, y0 + h)
    if bx <= ax or by <= ay:
        return
    src = rgba[ay - y0:by - y0, ax - x0:bx - x0] * alpha
    if zbuf is not None:
        src = src * (zbuf[ay:by, ax:bx] >= zlim)[..., None]
    dst = layer[ay:by, ax:bx]
    layer[ay:by, ax:bx] = src + dst * (1 - src[..., 3:4])


def cel_for(pts, pad=14, ss=3):
    P = np.asarray(pts, np.float64)
    lo = P.min(0) - pad
    hi = P.max(0) + pad
    return Cel(lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1], ss=ss)


def lerp(a, b, t):
    return a + (b - a) * t


def hull(pts):
    P = sorted(map(tuple, np.asarray(pts, np.float64)))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lo, up = [], []
    for p in P:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return np.array(lo[:-1] + up[:-1])


class Solid:
    """A little building frame in metres with its own turn."""

    def __init__(self, view, land, x, z, yaw, y=None):
        self.view = view
        self.x, self.z = x, z
        self.y = float(land.sample(x, z)) if y is None else y
        self.c, self.s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))

    def w(self, a, b, h):
        return np.array([self.x + a * self.c - b * self.s, self.y + h, self.z + a * self.s + b * self.c])

    def p(self, P):
        u, v = self.view.project(P[0], P[1], P[2])
        return np.array([float(u), float(v)])

    def pw(self, a, b, h):
        return self.p(self.w(a, b, h))

    def px(self, m):
        return float(self.view.px(m, self.z))

    def shadow(self, world_pts):
        out = []
        for P in world_pts:
            h = max(0.0, P[1] - self.y)
            q = np.array([P[0] - SUN[0] / SUN[1] * h * 0.9, self.y, P[2] - SUN[2] / SUN[1] * h * 0.9])
            out.append(self.p(q))
        return hull(out)

    def facing(self, quad, centre):
        a, b, c = quad[0], quad[1], quad[2]
        n = np.cross(b - a, c - a)
        n = n / (np.linalg.norm(n) + 1e-9)
        mid = np.mean(quad, 0)
        if np.dot(n, mid - centre) < 0:
            n = -n
        cam = np.array([self.view.x, self.view.y, 0.0])
        return np.dot(n, cam - mid) > 0, float(np.clip(np.dot(n, SUN), -1, 1)), float(np.linalg.norm(cam - mid))


# ----------------------------------------------------------------- farmhouses
def house_shadow(layer, zbuf, view, land, spec):
    x, z, wd, dp, yaw, wall, kind = spec
    wd, dp, wall = wd * 1.12, dp * 1.12, wall * 1.1
    S = Solid(view, land, x, z, yaw)
    o, hr = 1.5, (dp / 2 + 1.5) * 1.12
    pts = [S.w(a, b, 0) for a, b in ((-wd / 2, -dp / 2), (wd / 2, -dp / 2), (wd / 2, dp / 2), (-wd / 2, dp / 2))]
    pts += [S.w(-wd * 0.34, 0, wall + hr), S.w(wd * 0.34, 0, wall + hr), S.w(wd / 2 + o, 0, wall), S.w(-wd / 2 - o, 0, wall)]
    H = S.shadow(pts)
    cel = cel_for(H, 20)
    cel.fill(H, hexc("#202458"), 0.46)
    stamp(layer, zbuf, cel, z - 40)


def house(layer, zbuf, view, land, spec, seed, info):
    x, z, wd, dp, yaw, wall, kind = spec
    wd, dp, wall = wd * 1.12, dp * 1.12, wall * 1.1
    g = np.random.default_rng(seed)
    S = Solid(view, land, x, z, yaw)
    kura = kind == "kura"
    o = 0.7 if kura else 1.6
    hr = (dp / 2 + o) * (0.72 if kura else g.uniform(1.04, 1.22))
    rl = wd * (1.05 if kura else g.uniform(0.60, 0.74))
    he = wall - 0.25
    B = [S.w(a, b, 0) for a, b in ((-wd / 2, -dp / 2), (wd / 2, -dp / 2), (wd / 2, dp / 2), (-wd / 2, dp / 2))]
    Tp = [S.w(a, b, wall) for a, b in ((-wd / 2, -dp / 2), (wd / 2, -dp / 2), (wd / 2, dp / 2), (-wd / 2, dp / 2))]
    E = [S.w(a, b, he) for a, b in ((-wd / 2 - o, -dp / 2 - o), (wd / 2 + o, -dp / 2 - o), (wd / 2 + o, dp / 2 + o),
                                     (-wd / 2 - o, dp / 2 + o))]
    R0, R1 = S.w(-rl / 2, 0, wall + hr), S.w(rl / 2, 0, wall + hr)
    centre = S.w(0, 0, wall * 0.8)
    every = [S.p(P) for P in B + Tp + E + [R0, R1, R0 + (0, 3.0, 0), R1 + (0, 3.0, 0)]]
    cel = cel_for(every, 16)
    lw = max(0.7, S.px(0.28))
    wall_col = "#e6dcc4" if kura else "#5a4032"
    wall_dark = "#8a86a4" if kura else "#2e2030"
    walls = []
    for i in range(4):
        q = [B[i], B[(i + 1) % 4], Tp[(i + 1) % 4], Tp[i]]
        vis, lam, dist = S.facing(q, centre)
        if vis:
            walls.append((dist, i, q, lam))
    for dist, i, q, lam in sorted(walls, key=lambda t: -t[0]):
        P = np.array([S.p(v) for v in q])
        col = aer(mix(hexc(wall_dark), hexc(wall_col), np.clip(lam * 1.6, 0, 1)), z)
        cel.fill(P, col)

        def uv(s, t):
            return lerp(lerp(P[0], P[1], s), lerp(P[3], P[2], s), t)

        long_side = i % 2 == 0
        n = int(g.integers(3, 6)) if long_side else 2
        for k in range(n):
            s0 = (k + 0.18) / n
            s1 = s0 + g.uniform(0.36, 0.66) / n
            if kura:
                cel.fill([uv(s0, 0.42), uv(s0 + 0.35 * (s1 - s0), 0.42), uv(s0 + 0.35 * (s1 - s0), 0.68), uv(s0, 0.68)],
                         aer("#3a3450", z))
            else:
                tall = g.random() < 0.3
                paper = g.random() < 0.45
                q2 = [uv(s0, 0.0 if tall else 0.28), uv(s1, 0.0 if tall else 0.28), uv(s1, 0.76), uv(s0, 0.76)]
                cel.fill(q2, aer("#e4d2a4" if paper and not tall else "#1c1220", z))
                if paper and not tall:
                    for f in (0.33, 0.66):
                        cel.stroke_var([uv(lerp(s0, s1, f), 0.28), uv(lerp(s0, s1, f), 0.76)], lw * 0.55, aer("#6a4a3a", z))
        if not kura:
            for s in np.linspace(0, 1, 5 if long_side else 3):
                cel.stroke_var([uv(s, 0), uv(s, 1)], lw * 0.8, aer("#2a1a22", z), 0.85)
        # the eaves throw their shadow down the wall
        cel.fill([uv(0, 0.70), uv(1, 0.70), uv(1, 1), uv(0, 1)], aer("#1e1638", z), 0.55)
        cel.stroke_var([uv(0, 0), uv(1, 0)], lw * 1.2, aer("#a89c8c", z), 0.9)
        cel.ink(P, lw * 0.9, aer(INK, z), closed=True, alpha=0.7, seed=seed + i)
    # gable fill under hipped ends
    faces = []
    for k, q in enumerate(([E[0], E[1], R1, R0], [E[1], E[2], R1], [E[2], E[3], R0, R1], [E[3], E[0], R0])):
        vis, lam, dist = S.facing(q, centre)
        if vis:
            faces.append((dist, k, q, lam))
    dark, mid, lit = (hexc(c) for c in ROOFS[kind])
    for dist, k, q, lam in sorted(faces, key=lambda t: -t[0]):
        P = np.array([S.p(v) for v in q])
        t = np.clip(lam * 1.25, 0, 1)
        col = mix(dark, mid, min(1.0, t * 2)) if t < 0.5 else mix(mid, lit, (t - 0.5) * 2)
        col = col * (1 + g.normal(0, 0.05))
        if len(q) == 4:
            bot0, bot1, top1, top0 = P
        else:
            bot0, bot1, top0 = P
            top1 = top0
        # eaves are never ruler straight
        edge = np.array([lerp(bot0, bot1, s) + (0, fnoise1(s * 4, seed + k * 7, 1.0) * S.px(0.35) + math.sin(s * math.pi) * S.px(0.25))
                         for s in np.linspace(0, 1, 9)])
        rt = np.array([lerp(top0, top1, s) + (0, math.sin(s * math.pi) * S.px(0.45)) for s in np.linspace(0, 1, 7)])
        poly = np.concatenate([edge, rt[::-1]])
        thick = np.array((0.0, S.px(0.75)))
        cel.fill(np.concatenate([edge, (edge + thick)[::-1]]), aer(dark * 0.62, z))
        cel.fill(poly, aer(col, z))
        with cel.clip(poly):
            nn = int(26 if len(q) == 4 else 14)
            for i in range(nn * 3):
                s = g.random()
                t0 = g.uniform(0.0, 0.85)
                t1 = min(1.0, t0 + g.uniform(0.12, 0.42))
                a = lerp(lerp(top0, top1, s), lerp(bot0, bot1, s), t0)
                b = lerp(lerp(top0, top1, s), lerp(bot0, bot1, s), t1)
                r = g.random()
                sc = col * 0.72 if r < 0.5 else (mix(col, lit, 0.65) if r < 0.85 else mix(col, hexc("#7c8a3a"), 0.55))
                cel.stroke_var([a, (a + b) / 2 + (g.normal(0, 0.6), 0), b], [lw * 0.4, lw * 0.95, lw * 0.35], aer(sc, z), 0.8)
            # darker toward the eave, light along the ridge
            cel.fill_grad(poly, tuple((top0 + top1) / 2), tuple((bot0 + bot1) / 2),
                          ((0.0, aer(mix(col, lit, 0.7), z), 0.55), (0.28, aer(col, z), 0.0),
                           (0.72, aer(dark, z), 0.0), (1.0, aer(dark, z), 0.55)))
        cel.stroke_var(edge, lw * 1.25, aer(dark * 0.5, z), 0.95)
        cel.stroke_var(edge - thick * 0.45, lw * 0.7, aer(mix(col, lit, 0.5), z), 0.7)
        cel.ink(poly, lw * 0.85, aer(INK, z), closed=True, alpha=0.65, seed=seed + 11 + k)
    # ridge: a bound cap of darker straw and its cross-pegs
    a, b = S.p(R0), S.p(R1)
    ridge = np.array([lerp(a, b, s) + (0, math.sin(s * math.pi) * S.px(0.4)) for s in np.linspace(-0.06, 1.06, 9)])
    cel.stroke_var(ridge, S.px(1.25), aer(dark * 0.75 if not kura else hexc("#2c2c44"), z))
    cel.stroke_var(ridge - (0, S.px(0.4)), S.px(0.45), aer(lit, z), 0.9)
    if not kura:
        for s in np.linspace(0.04, 0.96, int(g.integers(4, 7))):
            c = lerp(a, b, s) + (0, math.sin(s * math.pi) * S.px(0.4))
            cel.stroke_var([c + (-S.px(0.7), S.px(0.7)), c + (S.px(0.7), -S.px(1.1))], lw * 0.9, aer("#2c1e20", z))
            cel.stroke_var([c + (S.px(0.7), S.px(0.7)), c + (-S.px(0.7), -S.px(1.1))], lw * 0.9, aer("#2c1e20", z))
        if g.random() < 0.75:
            top = lerp(a, b, g.uniform(0.25, 0.75))
            info["smoke"].append((float(top[0]), float(top[1] - S.px(0.8)), float(z), float(g.random())))
    stamp(layer, zbuf, cel, z - 30)
    # firewood, jars, drying cloth by the door
    d = br.Dabs()
    for i in range(int(g.integers(8, 20))):
        a_ = g.uniform(-wd / 2 - 1, wd / 2 + 1)
        q = S.pw(a_, -dp / 2 - g.uniform(0.5, 4.0), 0.3)
        c = str(g.choice(["#c8a060", "#8a5a3c", "#e8dcc0", "#3c2830", "#d8782c", "#44603c"]))
        d.add([q[0]], [q[1]], S.px(g.uniform(0.35, 0.9)), S.px(g.uniform(0.25, 0.6)), aer(c, z), shape=br.RAGGED,
              hard=0.8, seed=g.random(), depth=z - 30)
    d.paint(layer, zbuf=zbuf)


# ----------------------------------------------------------------- torii etc.
def torii(layer, zbuf, view, land, x, z, y, H, yaw, seed):
    S = Solid(view, land, x, z, yaw, y=y)
    lw = max(0.8, S.px(0.22))
    red, shade, light = aer("#d83a24", z), aer("#7c1c34", z), aer("#ff7a48", z)
    black, stone = aer("#2a1a2a", z), aer("#a49a9c", z)
    pts = [S.pw(-0.72 * H, 0, 0), S.pw(0.72 * H, 0, 0), S.pw(-0.72 * H, 0, 1.12 * H), S.pw(0.72 * H, 0, 1.12 * H)]
    sh = S.shadow([S.w(a, 0, h) for a, h in ((-0.4 * H, 0), (0.4 * H, 0), (-0.6 * H, 0.9 * H), (0.6 * H, 0.9 * H))])
    cs = cel_for(sh, 12)
    cs.fill(sh, hexc("#1e2250"), 0.24)
    stamp(layer, zbuf, cs, z - 40)
    cel = cel_for(pts, 20)

    def beam(h0, h1, half, curve, col, ink=True):
        s = np.linspace(-1, 1, 15)
        top = np.array([S.pw(a * half, 0, h1 + curve * a ** 4 + curve * 0.35 * a * a) for a in s])
        bot = np.array([S.pw(a * half * 0.97, 0, h0 + curve * a ** 4 + curve * 0.35 * a * a) for a in s])
        poly = np.concatenate([top, bot[::-1]])
        cel.fill(poly, col)
        if ink:
            cel.ink(poly, lw * 0.8, black, closed=True, alpha=0.75, seed=seed)
        return top, bot

    for side in (-1, 1):
        base, top = S.pw(side * 0.40 * H, 0, 0), S.pw(side * 0.368 * H, 0, 0.88 * H)
        r0, r1 = S.px(0.062 * H), S.px(0.05 * H)
        poly = [base + (-r0, 0), top + (-r1, 0), top + (r1, 0), base + (r0, 0)]
        cel.fill(poly, red)
        cel.fill([base + (-r0, 0), top + (-r1, 0), top + (-r1 * 0.05, 0), base + (-r0 * 0.05, 0)], shade)
        cel.stroke_var([base + (r0 * 0.55, 0), top + (r1 * 0.55, 0)], r0 * 0.38, light)
        cel.ink(poly, lw * 0.8, black, closed=True, alpha=0.75, seed=seed + side)
        cel.fill([base + (-r0 * 1.35, S.px(0.01 * H)), base + (-r0 * 1.2, -S.px(0.085 * H)),
                  base + (r0 * 1.2, -S.px(0.085 * H)), base + (r0 * 1.35, S.px(0.01 * H))], black)
        cel.dot(base[0], base[1] + S.px(0.012 * H), r0 * 1.8, stone, ry=r0 * 0.55)
    beam(0.625 * H, 0.70 * H, 0.50 * H, 0.0, red)
    q = [S.pw(-0.05 * H, 0, 0.70 * H), S.pw(0.05 * H, 0, 0.70 * H), S.pw(0.05 * H, 0, 0.87 * H), S.pw(-0.05 * H, 0, 0.87 * H)]
    cel.fill(q, black)
    cel.fill([lerp(q[0], q[2], 0.2), lerp(q[1], q[3], 0.2), lerp(q[0], q[2], 0.8), lerp(q[1], q[3], 0.8)], aer("#f2c45c", z))
    beam(0.845 * H, 0.915 * H, 0.60 * H, 0.045 * H, red)
    top, _ = beam(0.915 * H, 0.985 * H, 0.665 * H, 0.062 * H, black)
    cel.stroke_var(top[2:-2], lw * 1.1, aer("#8a6a8c", z), 0.9)
    stamp(layer, zbuf, cel, z - 24)


def lantern(layer, zbuf, view, land, x, z, y, H, seed):
    S = Solid(view, land, x, z, 0, y=y)
    g = np.random.default_rng(seed)
    lit, mid, dark = aer("#d8d0bc", z), aer("#a09aa0", z), aer("#54486a", z)
    pts = [S.pw(-H * 0.45, 0, 0), S.pw(H * 0.45, 0, H * 1.1)]
    cel = cel_for(pts, 10, ss=4)

    def box(h0, h1, w0, w1, col, shade=True):
        q = [S.pw(-w0 * H, 0, h0 * H), S.pw(w0 * H, 0, h0 * H), S.pw(w1 * H, 0, h1 * H), S.pw(-w1 * H, 0, h1 * H)]
        cel.fill(q, col)
        if shade:
            cel.fill([q[0], lerp(q[0], q[1], 0.45), lerp(q[3], q[2], 0.45), q[3]], dark, 0.75)
        cel.ink(q, max(0.6, S.px(0.05 * H)), aer(INK, z), closed=True, alpha=0.6, seed=seed)

    box(0.0, 0.10, 0.28, 0.24, mid)
    box(0.10, 0.48, 0.11, 0.09, lit)
    box(0.48, 0.55, 0.24, 0.26, mid)
    box(0.55, 0.76, 0.19, 0.19, lit)
    cel.dot(*S.pw(0.04 * H, 0, 0.655 * H), S.px(0.065 * H), aer("#ffd47c", z))
    box(0.76, 0.95, 0.40, 0.09, mid)
    cel.dot(*S.pw(0, 0, 0.99 * H), S.px(0.075 * H), lit)
    stamp(layer, zbuf, cel, z - 18)


def stair_points(t, lateral, rise_off=0.0):
    ax, az = T.STAIR_FOOT
    bx, bz = T.SHRINE[0] - 18.0, T.SHRINE[1] - 8.0
    dx, dz = bx - ax, bz - az
    L = math.hypot(dx, dz)
    nx, nz = dz / L, -dx / L
    y = 3.0 + (T.SHRINE_Y - 3.0) * t ** 1.05
    return np.array([ax + dx * t + nx * lateral, y + rise_off, az + dz * t + nz * lateral])


def stair_step(layer, zbuf, view, i, n, seed):
    g = np.random.default_rng(seed + i)
    t0, t1 = i / n, (i + 1) / n
    half = 5.6 + g.normal(0, 0.22)
    y0 = stair_points(t0, 0)[1]
    y1 = stair_points(t1, 0)[1]

    def P(t, lat, y):
        q = stair_points(t, lat)
        u, v = view.project(q[0], y, q[2])
        return np.array([float(u), float(v)])

    z = float(stair_points(t0, 0)[2])
    riser = [P(t0, -half, y0), P(t0, half, y0), P(t0, half, y1 + 0.25), P(t0, -half, y1 + 0.25)]
    tread = [riser[3], riser[2], P(t1, half, y1 + 0.25), P(t1, -half, y1 + 0.25)]
    cel = cel_for(riser + tread, 8)
    cel.fill(tread, aer(mix(hexc("#e4d6b8"), hexc("#fff6da"), g.random()), z))
    cel.fill(riser, aer(mix(hexc("#665470"), hexc("#8c7c88"), g.random()), z))
    cel.stroke_var([riser[3], riser[2]], max(0.7, view.px(0.28, z)), aer("#fff4d8", z), 0.95)
    cel.stroke_var([riser[0], riser[1]], max(0.5, view.px(0.16, z)), aer("#3a2c4a", z), 0.8)
    for k in (-1, 1):
        edge = [P(t0, k * (half + 0.5), y0), P(t1, k * (half + 0.5), y1 + 0.5)]
        cel.stroke_var(edge, view.px(1.0, z), aer("#5a5468" if k < 0 else "#9c908c", z))
    stamp(layer, zbuf, cel, z - 24)
    d = br.Dabs()
    for k in (-1, 1):
        for j in range(3):
            q = P(t0 + g.random() / n, k * (half + g.uniform(0.3, 2.2)), y1 + g.uniform(0.0, 0.8))
            c = str(g.choice(["#42602c", "#6c8434", "#a8a444", "#c23a28", "#e8a030"]))
            d.add([q[0]], [q[1]], view.px(g.uniform(0.6, 1.3), z), view.px(g.uniform(0.4, 0.8), z), aer(c, z),
                  shape=br.RAGGED, hard=0.75, seed=g.random(), depth=z - 24)
    d.paint(layer, zbuf=zbuf)


def shrine(layer, zbuf, view, land, seed):
    sx, sz = T.SHRINE
    x, z = sx + 3.0, sz + 2.0
    S = Solid(view, land, x, z, -18, y=T.SHRINE_Y)
    metres, scale_px = S.w, S.px
    S.w = lambda a, b, h: metres(a * SHRINE_SCALE, b * SHRINE_SCALE, h * SHRINE_SCALE)
    S.px = lambda m: scale_px(m * SHRINE_SCALE)
    g = np.random.default_rng(seed)
    lw = max(0.8, S.px(0.24))
    every = [S.pw(a, b, h) for a in (-14, 14) for b in (-9, 9) for h in (0, 17)]
    cel = cel_for(every, 16)
    ink = aer(INK, z)

    def slab(a0, a1, b0, b1, h0, h1, front, side, top):
        f = [S.pw(a0, b0, h0), S.pw(a1, b0, h0), S.pw(a1, b0, h1), S.pw(a0, b0, h1)]
        tp = [S.pw(a0, b0, h1), S.pw(a1, b0, h1), S.pw(a1, b1, h1), S.pw(a0, b1, h1)]
        lf = [S.pw(a0, b1, h0), S.pw(a0, b0, h0), S.pw(a0, b0, h1), S.pw(a0, b1, h1)]
        cel.fill(lf, aer(side, z))
        cel.fill(tp, aer(top, z))
        cel.fill(f, aer(front, z))
        for q in (lf, tp, f):
            cel.ink(q, lw * 0.7, ink, closed=True, alpha=0.6, seed=seed)

    slab(-9.5, 9.5, -7, 7, 0, 2.0, "#b4a498", "#6a5c78", "#dccbb0")
    for i in range(26):
        a = g.uniform(-9.3, 9.0)
        h = g.uniform(0.2, 1.6)
        cel.stroke_var([S.pw(a, -7.01, h), S.pw(a + g.uniform(0.6, 1.8), -7.01, h)], lw * 0.5, aer("#6c5c6c", z), 0.8)
    for i in range(5):
        slab(-2.6, 2.6, -9.6 + i * 0.55, -9.0 + i * 0.55, 0, 0.4 * (i + 1), "#a89890", "#6a5c78", "#e8d8bc")
    # white walls between vermilion posts
    slab(-6.4, 6.4, -4.2, 4.6, 2.0, 7.2, "#f2e8d4", "#9894b4", "#c8bcb0")
    for a in (-6.4, -2.9, 0.0, 2.9, 6.4):
        cel.stroke_var([S.pw(a, -4.35, 2.0), S.pw(a, -4.35, 7.2)], S.px(0.55), aer("#cc3424", z))
        cel.stroke_var([S.pw(a + 0.15, -4.4, 2.0), S.pw(a + 0.15, -4.4, 7.2)], S.px(0.14), aer("#ff8050", z))
    cel.fill([S.pw(-2.5, -4.3, 2.0), S.pw(2.5, -4.3, 2.0), S.pw(2.5, -4.3, 5.4), S.pw(-2.5, -4.3, 5.4)], aer("#38202c", z))
    for a in np.linspace(-2.1, 2.1, 7):
        cel.stroke_var([S.pw(a, -4.32, 2.2), S.pw(a, -4.32, 5.2)], lw * 0.5, aer("#a8302a", z))
    cel.stroke_var([S.pw(-7.4, -4.6, 3.1), S.pw(7.4, -4.6, 3.1)], S.px(0.35), aer("#c02c24", z))
    cel.fill([S.pw(-6.4, -4.4, 5.8), S.pw(6.4, -4.4, 5.8), S.pw(6.4, -4.4, 7.2), S.pw(-6.4, -4.4, 7.2)], aer("#2a1c48", z), 0.45)
    # the great curving roof
    s = np.linspace(-1, 1, 17)
    eave = np.array([S.pw(a * 10.4, -7.2, 6.7 + 1.35 * abs(a) ** 3.2) for a in s])
    ridge = np.array([S.pw(a * 6.4, 0.4, 13.2 + 0.75 * abs(a) ** 2.5) for a in s])
    slope = []
    for a in s:
        slope.append(lerp(S.pw(a * 8.6, -3.6, 9.0 + 1.0 * abs(a) ** 3), S.pw(a * 8.2, -3.4, 9.2), 0.5))
    slope = np.array(slope)
    for k, sd in ((0, -1), (-1, 1)):
        gable = [eave[k], S.pw(sd * 10.0, 7.0, 7.9), ridge[k]]
        cel.fill(gable, aer("#2c2236" if sd < 0 else "#6c5256", z))
        cel.ink(gable, lw * 0.8, ink, closed=True, alpha=0.7, seed=seed + 3)
    thick = np.array((0.0, S.px(0.75)))
    cel.fill(np.concatenate([eave, (eave + thick)[::-1]]), aer("#d8b870", z))
    for t in np.linspace(0.04, 0.96, 24):
        k = int(t * 16)
        q = lerp(eave[k], eave[min(16, k + 1)], t * 16 - k)
        cel.stroke_var([q, q + thick * 0.95], lw * 0.55, aer("#5a2c2c", z))
    roof = np.concatenate([eave, ridge[::-1]])
    cel.fill(roof, aer("#6a4a4c", z))
    with cel.clip(roof):
        for i in range(150):
            a = g.random()
            k = min(15, int(a * 16))
            f = a * 16 - k
            e = lerp(eave[k], eave[k + 1], f)
            r = lerp(ridge[k], ridge[k + 1], f)
            m = lerp(slope[k], slope[k + 1], f)
            line = catmull(np.array([r, m, e]), False, 5)
            t0 = g.uniform(0, 0.7)
            seg = line[int(t0 * (len(line) - 1)):int(min(1, t0 + g.uniform(0.2, 0.5)) * (len(line) - 1)) + 1]
            if len(seg) > 1:
                cel.stroke_var(seg, lw * 0.6, aer(str(g.choice(["#3c2838", "#a07460", "#523844"])), z), 0.8)
        cel.fill_grad(roof, tuple(ridge[8]), tuple(eave[8]),
                      ((0.0, aer("#d89c78", z), 0.6), (0.35, aer("#8a6058", z), 0.0), (1.0, aer("#2a1830", z), 0.5)))
    cel.stroke_var(eave, lw * 1.4, aer("#2a1a24", z))
    cel.ink(roof, lw, ink, closed=True, alpha=0.75, seed=seed + 5)
    cel.stroke_var(ridge, S.px(1.1), aer("#3a2a3c", z))
    cel.stroke_var(ridge - (0, S.px(0.4)), S.px(0.3), aer("#f0c468", z))
    for a in np.linspace(-0.62, 0.62, 5):
        k = int((a + 1) * 8)
        c = ridge[k]
        cel.stroke_var([c + (0, S.px(0.2)), c - (0, S.px(1.2))], S.px(0.85), aer("#4c3238", z))
        cel.dot(c[0] + S.px(0.05), c[1] - S.px(1.2), S.px(0.45), aer("#eac060", z))
    for k, sd in ((1, -1), (-2, 1)):
        c = ridge[k]
        for sg in (-1, 1):
            tip = c + (sg * S.px(2.0), -S.px(3.4))
            cel.stroke_var([c + (-sg * S.px(0.7), S.px(0.9)), tip], [S.px(0.7), S.px(0.45)], aer("#43303a", z))
            cel.dot(tip[0], tip[1], S.px(0.4), aer("#eac060", z))
    # sacred rope and its paper streamers
    rope = np.array([S.pw(a * 6.2, -4.7, 6.1 - 0.7 * (1 - a * a)) for a in s])
    cel.stroke_var(rope, S.px(0.55), aer("#e8d098", z))
    cel.stroke_var(rope + (0, S.px(0.2)), S.px(0.15), aer("#8a6a40", z))
    for k in (3, 6, 10, 13):
        c = rope[k]
        zig = [c, c + (S.px(0.35), S.px(0.6)), c + (-S.px(0.15), S.px(1.05)), c + (S.px(0.25), S.px(1.7))]
        cel.stroke_var(zig, S.px(0.42), aer("#fffcf0", z))
    stamp(layer, zbuf, cel, z - 30)


SHRINE_SCALE = 1.7


def stone_wall(layer, zbuf, view, land, seed):
    """The dressed stone facing under the shrine's level ground."""
    sx, sz = T.SHRINE
    g = np.random.default_rng(seed)
    z = sz - 21.0
    pts = [view.project(sx + a, T.SHRINE_Y + h, z) for a in (-30, 30) for h in (-10, 1)]
    cel = cel_for([(float(u), float(v)) for u, v in pts], 12)

    def P(a, h, dz=0.0):
        u, v = view.project(sx + a, T.SHRINE_Y + h, z + dz)
        return np.array([float(u), float(v)])

    row = 0
    h = -6.8
    while h < -0.3:
        a = -26.0 + g.uniform(0, 2) + row % 2
        rh = g.uniform(1.2, 1.9)
        while a < 27:
            wd = g.uniform(1.8, 3.8)
            if not (-27 < a < -13):
                edge = max(0.0, abs(a) - 21) * 0.9
                if h > -6.8 + edge:
                    q = [P(a, h), P(a + wd * 0.95, h + g.normal(0, 0.12)), P(a + wd * 0.92, min(0.0, h + rh * 0.92)),
                         P(a + 0.1, min(0.0, h + rh * 0.9))]
                    col = mix(hexc("#7a6c84"), hexc("#cab8a0"), g.random() ** 1.2)
                    cel.fill(q, aer(col, z))
                    cel.stroke_var([q[3], q[2]], view.px(0.3, z), aer("#ecdcc0", z), 0.8)
                    cel.ink(q, max(0.6, view.px(0.22, z)), aer("#33253c", z), closed=True, alpha=0.75, seed=seed + row)
            a += wd
        h += rh * 0.95
        row += 1
    stamp(layer, zbuf, cel, z - 24)
    for i, a in enumerate(np.linspace(-24, 25, 17)):
        if -27 < a < -13:
            continue
        q = P(a, 0.2)
        q2 = P(a, 2.1)
        cc = cel_for([q, q2], 6, ss=4)
        cc.stroke_var([q, q2], view.px(0.55, z), aer("#c8341f", z))
        cc.stroke_var([q2, P(min(a + 3.1, 26), 2.1)], view.px(0.4, z), aer("#e0482c", z))
        stamp(layer, zbuf, cc, z - 24)


# ----------------------------------------------------------------- fields
def straw_stack(layer, zbuf, view, land, x, z, seed):
    g = np.random.default_rng(seed)
    S = Solid(view, land, x, z, 0)
    h = g.uniform(2.6, 3.8)
    w = g.uniform(1.1, 1.6)
    pts = [S.pw(-w - h, 0, 0), S.pw(w + 1, 0, h + 1)]
    cel = cel_for(pts, 8, ss=4)
    sh = [S.pw(-w * 0.6, 0, 0), S.pw(w * 0.6, 0, 0), S.pw(-w - h * 0.75, 3.0, 0)]
    cel.fill(sh, hexc("#4a2c4c"), 0.40)
    body = catmull(np.array([S.pw(-w, 0, 0), S.pw(-w * 0.8, 0, h * 0.55), S.pw(0, 0, h), S.pw(w * 0.8, 0, h * 0.55),
                             S.pw(w, 0, 0), S.pw(0, 0, -0.3)]), True, 6)
    cel.fill(body, aer("#e8b844", z))
    cel.crescent(body, S.px(0.75), -S.px(0.3), aer("#9c6430", z))
    cel.stroke_var([S.pw(0, 0, h * 0.75), S.pw(0, 0, h * 1.18)], S.px(0.45), aer("#b88838", z))
    cel.stroke_var([S.pw(-w * 0.55, 0, h * 0.68), S.pw(w * 0.55, 0, h * 0.68)], S.px(0.22), aer("#7c4c2c", z))
    cel.ink(body, max(0.6, S.px(0.14)), aer("#5a3420", z), closed=True, alpha=0.7, seed=seed)
    stamp(layer, zbuf, cel, z - 16)


def rack(layer, zbuf, view, land, x, z, length, yaw, seed):
    g = np.random.default_rng(seed)
    S = Solid(view, land, x, z, yaw)
    pts = [S.pw(a, 0, h) for a in (-length / 2 - 2, length / 2 + 2) for h in (-1, 4)]
    cel = cel_for(pts, 8, ss=4)
    cel.fill([S.pw(-length / 2, 0, 0), S.pw(length / 2, 0, 0), S.pw(length / 2 - 2.2, 2.4, 0), S.pw(-length / 2 - 2.2, 2.4, 0)],
             hexc("#43284c"), 0.4)
    for a in np.arange(-length / 2, length / 2 - 0.4, 1.15):
        top = g.uniform(2.2, 2.55)
        wd = g.uniform(0.5, 0.75)
        q = [S.pw(a, 0, top), S.pw(a + 0.95, 0, top), S.pw(a + 0.95 + wd * 0.2, 0, g.uniform(0.4, 0.8)),
             S.pw(a + 0.45, 0, g.uniform(0.2, 0.5)), S.pw(a - wd * 0.2, 0, g.uniform(0.4, 0.8))]
        cel.fill(q, aer(str(g.choice(["#f0c850", "#dca83c", "#fbdc74", "#c89034"])), z))
        cel.stroke_var([lerp(q[0], q[1], 0.5), q[3]], S.px(0.16), aer("#8a5a28", z), 0.8)
    cel.stroke_var([S.pw(-length / 2 - 1, 0, 2.5), S.pw(length / 2 + 1, 0, 2.5)], S.px(0.34), aer("#5c3a30", z))
    for a in np.linspace(-length / 2 - 0.6, length / 2 + 0.6, 4):
        cel.stroke_var([S.pw(a, 0, 0), S.pw(a, 0, 3.1)], S.px(0.34), aer("#4a2c2c", z))
    stamp(layer, zbuf, cel, z - 20)


def footbridge(layer, zbuf, view, land, z, seed):
    cx = float(T.river_x(z))
    S = Solid(view, land, cx, z, 6, y=1.2)
    half = 17.0
    pts = [S.pw(a, b, h) for a in (-half - 1, half + 1) for b in (-2, 2) for h in (-3, 8)]
    cel = cel_for(pts, 10)
    s = np.linspace(-1, 1, 19)
    arc = lambda a: 3.4 * (1 - a * a)
    near = np.array([S.pw(a * half, -1.8, arc(a)) for a in s])
    far = np.array([S.pw(a * half, 1.8, arc(a)) for a in s])
    cel.fill(np.concatenate([near - (0, 0), far[::-1]]), aer("#a8805c", z))
    for a in (-0.55, -0.02, 0.5):
        cel.stroke_var([S.pw(a * half, -1.5, arc(a)), S.pw(a * half, -1.5, -2.4)], S.px(0.8), aer("#42282c", z))
        cel.stroke_var([S.pw(a * half, -1.5, -2.4), S.pw(a * half, -1.5, -3.6)], S.px(0.8), aer("#2a3c60", z), 0.6)
    cel.stroke_var(near, S.px(0.9), aer("#5a342c", z))
    cel.stroke_var(near - (0, S.px(0.45)), S.px(0.25), aer("#e8b880", z))
    for a in np.linspace(-0.96, 0.96, 10):
        for b, col in ((-1.8, "#4a2a28"), (1.8, "#6a4034")):
            cel.stroke_var([S.pw(a * half, b, arc(a)), S.pw(a * half, b, arc(a) + 1.9)], S.px(0.35), aer(col, z))
    for b, col in ((1.8, "#7c4c38"), (-1.8, "#8a4a34")):
        rail = np.array([S.pw(a * half, b, arc(a) + 1.9) for a in s])
        cel.stroke_var(rail, S.px(0.45), aer(col, z))
        cel.stroke_var(rail - (0, S.px(0.2)), S.px(0.14), aer("#f4c890", z), 0.9)
    stamp(layer, zbuf, cel, z - 26)


# ----------------------------------------------------------------- waterfall
def fall_geometry(view):
    z = T.CLIFF_Z - 10.0
    ys = np.linspace(T.FALL_TOP - 3.0, T.FALL_FOOT + 1.0, 40)
    t = np.linspace(0, 1, 40)
    xs = T.FALL_X + 7.0 * t ** 1.6 + np.sin(t * 7.0) * 0.9
    zs = z - 20.0 * t ** 0.5
    u, v = view.project(xs, ys, zs)
    width = view.px(6.5 + 13.0 * t ** 1.4, z)
    return np.stack([u, v], 1), width, float(z)


def waterfall(layer, zbuf, view, seed, info):
    pts, width, z = fall_geometry(view)
    g = np.random.default_rng(seed)
    n = len(pts)
    t = np.linspace(0, 1, n)
    cel = cel_for(pts, 60, ss=2)
    left = pts - np.stack([width / 2 * (1 + 0.14 * fnoise1(t * 9, seed, 1.0)), np.zeros(n)], 1)
    right = pts + np.stack([width / 2 * (1 + 0.14 * fnoise1(t * 9, seed + 1, 1.0)), np.zeros(n)], 1)
    body = np.concatenate([left, right[::-1]])
    cel.fill(body, aer("#a9cdf0", z), 0.96)
    cel.fill(np.concatenate([left, (left * 0.62 + right * 0.38)[::-1]]), aer("#6e92c8", z), 0.9)
    for i in range(46):
        s = g.uniform(0.04, 0.96)
        a = int(g.integers(0, n - 8))
        b = min(n, a + int(g.integers(6, 20)))
        line = left[a:b] * (1 - s) + right[a:b] * s
        col = "#ffffff" if s > 0.35 or g.random() < 0.4 else "#c8e0fa"
        w = np.sin(np.linspace(0.15, math.pi - 0.15, len(line))) * g.uniform(1.0, 3.2)
        cel.stroke_var(line, w, aer(col, z), g.uniform(0.6, 0.98))
    # the lip, where the water turns over
    lip = catmull(np.array([left[0] + (-5, 3), left[0] + (2, 0), pts[0] + (0, -1), right[0] + (-2, 0), right[0] + (6, 4)]), False, 8)
    cel.stroke_var(lip, np.sin(np.linspace(0.1, math.pi - 0.1, len(lip))) * 3.6, aer("#ffffff", z))
    for side in (left, right):
        cel.ink(side[:30], 1.5, aer("#41406c", z), alpha=0.55, seed=seed + 2)
    stamp(layer, zbuf, cel, z - 90)
    # a thinner thread beside it
    side = pts[3:30] + np.stack([width[3:30] * 0.0 + view.px(15.0, z) + 3 * fnoise1(t[3:30] * 12, seed + 8, 1.0), np.zeros(27)], 1)
    c2 = cel_for(side, 14, ss=2)
    c2.stroke_var(side, np.linspace(2.0, 6.0, len(side)), aer("#e4f2ff", z), 0.8)
    stamp(layer, zbuf, c2, z - 90)
    # spray boiling up off the pool
    base = pts[-1]
    d = br.Dabs()
    for i in range(170):
        r = g.random() ** 0.6
        ang = g.uniform(-math.pi, 0.25)
        q = base + (math.cos(ang) * r * view.px(40, z) + g.normal(0, 4), math.sin(ang) * r * view.px(27, z) + view.px(4, z))
        rad = view.px(g.uniform(3.0, 11.0), z) * (1.15 - r * 0.6)
        col = mix(hexc("#c4dcf8"), hexc("#ffffff"), np.clip(-math.sin(ang) * 0.6 + math.cos(ang) * 0.4 + g.normal(0, 0.2), 0, 1))
        d.add([q[0]], [q[1]], rad, rad * g.uniform(0.55, 0.9), aer(col, z), opacity=g.uniform(0.16, 0.5),
              shape=br.BLOB, hard=g.uniform(0.15, 0.55), seed=g.random(), depth=z - 90, extra=g.uniform(0, 5))
    for i in range(260):
        r = g.random() ** 0.5
        ang = g.uniform(-math.pi, 0.0)
        q = base + (math.cos(ang) * r * view.px(52, z), math.sin(ang) * r * view.px(40, z) + view.px(2, z))
        d.add([q[0]], [q[1]], g.uniform(0.8, 1.9), g.uniform(0.8, 1.6), hexc("#ffffff"), opacity=g.uniform(0.25, 0.9),
              shape=br.RAGGED, hard=0.8, seed=g.random(), depth=z - 90)
    d.paint(layer, zbuf=zbuf)
    info["fall"] = dict(pts=pts, width=width, z=z, base=base)


def rainbow(layer, view, seed, info):
    pts, width, z = fall_geometry(view)
    base = pts[-1]
    centre = base + (view.px(22, z), view.px(30, z))
    R = view.px(66, z)
    H, W = layer.shape[:2]
    x0, y0 = int(centre[0] - R * 1.3), int(centre[1] - R * 1.3)
    x1, y1 = int(centre[0] + R * 1.3), int(centre[1] + R * 0.3)
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    r = np.hypot(xx - centre[0], yy - centre[1])
    ang = np.arctan2(yy - centre[1], xx - centre[0])
    band = R * 0.15
    s = (r - (R - band)) / band
    colours = np.array([hexc(c) for c in ("#7a52d8", "#3c8cf0", "#38d4b0", "#a8e858", "#ffe050", "#ff9838", "#f4483c")])
    idx = np.clip(s, 0, 1) * 6
    col = np.stack([np.interp(idx, np.arange(7), colours[:, k]) for k in range(3)], -1).astype(np.float32)
    a = np.clip(np.sin(np.clip(s, 0, 1) * math.pi), 0, 1) ** 0.55
    a *= np.clip((ang + math.pi * 0.98) / 0.25, 0, 1) * np.clip((-math.pi * 0.08 - ang) / 0.5, 0, 1)
    a = (a * 0.62).astype(np.float32)[..., None]
    reg = layer[y0:y1, x0:x1]
    rgb = reg[..., :3]
    out = 1 - (1 - rgb) * (1 - col * a * reg[..., 3:4])
    reg[..., :3] = out * (1 - a * 0.28 * reg[..., 3:4]) + col * (a * 0.28 * reg[..., 3:4])
    info["rainbow"] = (float(centre[0]), float(centre[1]), float(R))


# ----------------------------------------------------------------- the lot
def paths(layer, zbuf, view, land, z0, z1, seed):
    """Foot-worn earth tying the village, the bridge and the stair together."""
    g = np.random.default_rng(seed)
    routes = (
        ((-150, 540), (-112, 556), (-82, 552), (-52, 556), (-20, 548), (8, 546)),
        ((36, 548), (50, 572), (48, 602), (62, 626)),
        ((-82, 552), (-92, 588), (-70, 618), (-78, 650), (-60, 690), (-96, 740)),
        ((-52, 556), (-62, 515), (-48, 470), (-60, 420), (-30, 360), (-44, 300)),
        ((36, 548), (62, 520), (70, 480), (96, 440), (92, 400)),
    )
    d = br.Dabs()
    for k, route in enumerate(routes):
        line = catmull(np.array(route, np.float64), False, 24)
        keep = (line[:, 1] >= z0) & (line[:, 1] < z1)
        for x, z in line[keep]:
            y = float(land.sample(x, z))
            u, v = view.project(x + g.normal(0, 0.5), y + 0.2, z)
            c = mix(hexc("#c09c70"), hexc("#ecd4a0"), g.random())
            d.add([float(u)], [float(v)], view.px(g.uniform(1.6, 2.8), z), view.px(g.uniform(0.7, 1.2), z), aer(c, z),
                  opacity=0.9, shape=br.RAGGED, hard=0.75, seed=g.random(), depth=z - 20)
    if len(d):
        d.paint(layer, zbuf=zbuf)


def accent_tree(layer, zbuf, view, land, grade, x, z, hm, kind, seed, y=None):
    g = np.random.default_rng(seed)
    y = float(land.sample(x, z)) if y is None else y
    u, v = view.project(x, y, z)
    h = float(view.px(hm, z))
    cel = Cel(float(u) - h, float(v) - h * 0.2, h * 1.6, h * 0.4, ss=2)
    cel.dot(float(u) - h * 0.28, float(v), h * 0.46, hexc("#1c2050"), ry=h * 0.09, alpha=0.36)
    stamp(layer, zbuf, cel, z - 20)
    d = br.Dabs()
    tree(d, kind, float(u), float(v) + h * 0.05, h, grade, g, lx=1.0, haze=HAZE, fog=fog_of(z), light=1.0,
         depth=z - 22)
    d.paint(layer, zbuf=zbuf)
    if kind == "persimmon_fruit":
        return


def persimmon(layer, zbuf, view, land, grade, x, z, hm, seed):
    accent_tree(layer, zbuf, view, land, grade, x, z, hm, "olive", seed)
    g = np.random.default_rng(seed + 1)
    y = float(land.sample(x, z))
    d = br.Dabs()
    for i in range(34):
        q = view.project(x + g.normal(0, hm * 0.2), y + hm * g.uniform(0.38, 0.9), z)
        d.add([float(q[0])], [float(q[1])], view.px(0.42, z), view.px(0.42, z), aer("#ff7a1c", z), shape=br.ELLIPSE,
              hard=0.85, seed=g.random(), depth=z - 24)
    d.paint(layer, zbuf=zbuf)


ACCENTS = (
    # big trees that the painter placed on purpose
    (188, 604, 34, "ginkgo"), (112, 616, 19, "crimson"), (192, 580, 11, "scarlet"),
    (36, 566, 14, "crimson"), (88, 530, 9, "amber"), (-160, 598, 21, "ginkgo"), (-96, 618, 13, "scarlet"),
    (-30, 552, 16, "crimson"), (-166, 540, 14, "orange"), (-120, 652, 17, "cedar"), (-132, 657, 21, "cedar"),
    (-110, 660, 15, "cedar"), (-62, 580, 8, "amber"), (-100, 512, 11, "crimson"), (-24, 478, 14, "ginkgo"),
    (-44, 650, 12, "orange"), (-170, 470, 17, "scarlet"), (42, 470, 10, "amber"),
)


def decor(painter, layer, depth, z0, z1, seed):
    """Everything that lies flat, before the trees go on."""
    view, land = painter.view, painter.land
    zbuf = np.where(np.isfinite(depth), depth, np.inf).astype(np.float32)
    paths(layer, zbuf, view, land, z0, z1, seed)
    for spec in HOUSES:
        if z0 <= spec[1] < z1:
            house_shadow(layer, zbuf, view, land, spec)


def features(painter, z0, z1, seed):
    """(distance, draw(layer, zbuf)) for every standing thing in this band."""
    view, land, info = painter.view, painter.land, painter.info
    out = []

    def add(z, fn):
        if z0 <= z < z1:
            out.append((float(z), fn))

    for i, spec in enumerate(HOUSES):
        add(spec[1], lambda L, Z, spec=spec, i=i: house(L, Z, view, land, spec, seed + 10 + i, info))
    n = 56
    for i in range(n):
        z = float(stair_points(i / n, 0)[2])
        add(z, lambda L, Z, i=i: stair_step(L, Z, view, i, n, seed + 300))
    ax, az = T.STAIR_FOOT
    add(az - 5.0, lambda L, Z: torii(L, Z, view, land, ax - 4.0, az - 5.0, 3.0, 21.0, 30, seed + 1))
    tx, ty, tz = stair_points(1.0, 0)
    add(tz - 3.0, lambda L, Z: torii(L, Z, view, land, tx + 1.0, tz - 3.0, ty, 18.0, 33, seed + 2))
    for i, t in enumerate((0.13, 0.31, 0.5, 0.69, 0.86)):
        for k, lat in enumerate((-9.0, 9.0)):
            q = stair_points(t, lat)
            add(q[2], lambda L, Z, q=q, i=i, k=k: lantern(L, Z, view, land, q[0], q[2], q[1], 4.6, seed + 40 + i * 2 + k))
    sx, sz = T.SHRINE
    add(sz - 21.0, lambda L, Z: stone_wall(L, Z, view, land, seed + 3))
    add(sz - 0.5, lambda L, Z: shrine(L, Z, view, land, seed + 4))
    for i, (a, b) in enumerate(((-12, -13), (6, -15), (19, -10))):
        add(sz + b, lambda L, Z, a=a, b=b, i=i: lantern(L, Z, view, land, sx + a, sz + b, T.SHRINE_Y, 5.0, seed + 60 + i))
    for i, (x, z, hm, kind) in enumerate(ACCENTS):
        y = T.SHRINE_Y if (abs(x - sx) < 30 and abs(z - sz) < 22) else None
        add(z, lambda L, Z, x=x, z=z, hm=hm, kind=kind, i=i, y=y: accent_tree(L, Z, view, land, painter.grade, x, z, hm,
                                                                             kind, seed + 100 + i, y=y))
    for i, (x, z, hm) in enumerate(((-98, 596, 9), (-58, 552, 8), (-139, 541, 8), (-66, 483, 9))):
        add(z, lambda L, Z, x=x, z=z, hm=hm, i=i: persimmon(L, Z, view, land, painter.grade, x, z, hm, seed + 140 + i))
    g = np.random.default_rng(seed + 5)
    k = 0
    for i in range(900):
        x = g.uniform(30, 190)
        z = g.uniform(400, 960)
        if k >= 90:
            break
        if int(land.material(x, z)) != T.FIELD:
            continue
        # stacks stand in ragged lines, one field at a time
        for j in range(int(g.integers(2, 6))):
            xx, zz = x + g.normal(0, 0.8), z + j * g.uniform(6.0, 8.0)
            if int(land.material(xx, zz)) == T.FIELD:
                add(zz, lambda L, Z, xx=xx, zz=zz, k=k: straw_stack(L, Z, view, land, xx, zz, seed + 500 + k))
                k += 1
    for i, (x, z, ln, yaw) in enumerate(((70, 470, 22, 8), (104, 548, 18, -6), (66, 676, 20, 12), (122, 836, 24, 3),
                                          (84, 770, 16, -10), (58, 428, 14, 4), (-150, 700, 18, 14), (-160, 640, 15, -8))):
        add(z, lambda L, Z, x=x, z=z, ln=ln, yaw=yaw, i=i: rack(L, Z, view, land, x, z, ln, yaw, seed + 700 + i))
    add(546.0, lambda L, Z: footbridge(L, Z, view, land, 546.0, seed + 6))
    out.sort(key=lambda q: -q[0])
    return out
