"""Village of an earlier film: alpine chalets. build(ctx) -> collection XM_village.
Chalets are generated in local space: front (gable) = +Y, origin base centre, z=0 = snow surface.
Tuning: node group 'village_glow' (value 'glow') scales every window / bulb emission of this module."""
import bpy, os, json, math, random
import numpy as np
from math import sin, cos, tan, pi, radians, sqrt

HERE = os.path.dirname(os.path.abspath(__file__))
WOOD, STONE, PLASTER, PAINT, GLASS, IRON, ROOM, CLOTH, NEEDLE, RIBBON, BULB, SNOW, ICE, CUT, FLAME = range(15)
MATN = "wood stone plaster paint glass iron room cloth needle ribbon bulb snow ice cut flame".split()
Z = np.array([0., 0., 1.])
unit = lambda a: np.asarray(a, float) / np.linalg.norm(a)


def vnoise(x, y, seed=0):
    """Smooth value noise in -1..1 (numpy, lattice hash)."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); u, v = x - xi, y - yi
    u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10)
    def h(i, j):
        n = (i * 374761393 + j * 668265263 + seed * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 32767.5 - 1.
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v


class MB:
    """Mesh builder. Every face: material, random value, colour; every corner: uv, baked light."""
    def __init__(s, seed):
        s.r = random.Random(seed); s.g = np.random.default_rng(seed); s.V = []; s.nv = 0; s.F = []; s.chim = []; s.lamps = []; s.seed = seed
    def add(s, P, idx, uv, mat, rnd=None, col=(1, 1, 1), lit=1., smooth=False):
        P = np.asarray(P, float).reshape(-1, 3); idx = np.asarray(idx); n, k = idx.shape
        rnd = s.r.random() if rnd is None else rnd
        s.F.append((idx + s.nv, np.broadcast_to(uv, (n, k, 2)).astype(np.float32), mat, np.broadcast_to(rnd, n).astype(np.float32), np.broadcast_to(np.asarray(col, float), (n, 3)).astype(np.float32), np.broadcast_to(lit, (n, k)).astype(np.float32), smooth))
        s.V.append(P); s.nv += len(P)
    def quads(s, P, uv, mat, **k):
        P = np.asarray(P, float); s.add(P, np.arange(len(P) * 4).reshape(-1, 4), uv, mat, **k)
    def tris(s, P, uv, mat, **k):
        P = np.asarray(P, float); s.add(P, np.arange(len(P) * 3).reshape(-1, 3), uv, mat, **k)
    def grid(s, P, mat, uv=None, out=None, wrap=False, smooth=True, lit=1., col=(1, 1, 1), rnd=None):
        """P[r, c, 3] shared-vertex sheet. out: outward direction, flips the winding if needed."""
        P = np.asarray(P, float); R, C = P.shape[:2]; I = np.arange(R * C).reshape(R, C)
        if uv is None:
            du = np.cumsum(np.r_[0, np.linalg.norm(np.diff(P[R // 2], axis=0), axis=1)]); dv = np.cumsum(np.r_[0, np.linalg.norm(np.diff(P[:, C // 2], axis=0), axis=1)]); uv = np.stack(np.broadcast_arrays(du[None], dv[:, None]), -1)
        uv = np.asarray(uv, float); L = np.broadcast_to(lit, (R, C))
        J = np.r_[np.arange(C), 0] if wrap else np.arange(C); a, b = J[:-1], J[1:]
        q = lambda A: np.stack([A[:-1][:, a], A[:-1][:, b], A[1:][:, b], A[1:][:, a]], 2).reshape(-1, 4, *A.shape[2:])
        F, U, W = q(I), q(uv), q(L)
        if wrap: k = np.arange(R - 1) * C + C - 1; U = U.copy(); st = uv[0, 1, 0] - uv[0, 0, 0]; U[k, 1, 0] = U[k, 0, 0] + st; U[k, 2, 0] = U[k, 3, 0] + st
        if out is not None:
            X = P.reshape(-1, 3)[F]; N = np.cross(X[:, 2] - X[:, 0], X[:, 3] - X[:, 1])
            if (N * np.asarray(out)).sum() < 0: F, U, W = F[:, ::-1], U[:, ::-1], W[:, ::-1]
        if np.ndim(col) == 3: col = q(np.asarray(col, float)).mean(1)
        s.add(P, F, U, mat, rnd=rnd, col=col, lit=W, smooth=smooth)
    def hexa(s, P, mat, along=2, rnd=None, col=(1, 1, 1), lit=1.):
        """8 corners, index i + 2j + 4k (right-handed axes); along = grain axis."""
        P = np.asarray(P, float); L = [np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[2] - P[0]), np.linalg.norm(P[4] - P[0])]; off = np.array([s.r.random() * 7, s.r.random() * 7])
        F = [((0, 2, 3, 1), 1, 0), ((4, 5, 7, 6), 0, 1), ((0, 1, 5, 4), 0, 2), ((2, 6, 7, 3), 2, 0), ((0, 4, 6, 2), 2, 1), ((1, 3, 7, 5), 1, 2)]; pp, uu = [], []
        for idx, e1, e2 in F:
            uv = np.array([(0, 0), (L[e1], 0), (L[e1], L[e2]), (0, L[e2])])
            if e1 == along: uv = uv[:, ::-1]
            pp.append(P[list(idx)]); uu.append(uv + off)
        s.quads(pp, np.array(uu), mat, rnd=rnd, col=col, lit=lit)
    def box(s, x0, x1, y0, y1, z0, z1, mat, along=2, **k): s.hexa([(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)], mat, along, **k)
    def beam(s, A, B, w, h, mat=WOOD, up=Z, **k):
        """Beam A->B, w wide, h high (centred)."""
        A, B = np.asarray(A, float), np.asarray(B, float); t = unit(B - A); sd = unit(np.cross(t, up)); u = np.cross(sd, t)
        s.hexa([Q + u * (i - .5) * h + sd * (j - .5) * w for Q in (A, B) for j in (0, 1) for i in (0, 1)], mat, 2, **k)
    def tube(s, pts, rad, mat, n=6, **k):
        pts = np.asarray(pts, float); rad = np.broadcast_to(rad, len(pts)); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
        ref = np.where(np.abs(T[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); a = np.cross(T, ref); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(T, a); th = np.arange(n) * 2 * pi / n
        s.grid(pts[:, None] + (a[:, None] * np.cos(th)[None, :, None] + b[:, None] * np.sin(th)[None, :, None]) * rad[:, None, None], mat, wrap=True, **k)
    def ball(s, c, r, mat, n=8, m=5, sq=(1, 1, 1), **k):
        ph = np.linspace(.02, pi - .02, m)[:, None]; th = (np.arange(n) * 2 * pi / n)[None]; P = np.stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph) * np.ones_like(th)], -1); s.grid(np.asarray(c) + P * r * np.asarray(sq), mat, wrap=True, **k)


class Fr:
    """Wall frame: a = along the wall (left to right seen from outside), b = up, c = outward."""
    def __init__(s, o, n, w): s.o = np.array(o, float); s.n = unit(n); s.u = np.cross(Z, s.n); s.w = w; s.o = s.o - s.u * w / 2; s.holes = []
    def p(s, a, b, c=0.): return s.o + s.u * np.asarray(a, float)[..., None] + Z * np.asarray(b, float)[..., None] + s.n * np.asarray(c, float)[..., None]


def bar(m, f, a0, a1, b0, b1, c0, c1, mat=WOOD, along=None, **k):
    if along is None: along = 0 if a1 - a0 > b1 - b0 else 1
    m.hexa([f.p(a, b, c) for c in (c0, c1) for b in (b0, b1) for a in (a0, a1)], mat, along, **k)


# ------------------------------------------------------------------ snow
def slab(m, surf, s0, s1, v0, v1, T, O, step=.09, seed=0, lump=.25, big=False):
    """Rounded snow layer over a deck. surf(s, v) -> point; edges bulge out by O (bullnose), soft uneven top."""
    ph = np.radians([-80, -58, -36, -14, 10, 34, 56, 74, 90]); R = T / 2
    def axis(a, b):
        n = max(3, int((b - a) / step)); mid = np.linspace(a, b, n)[1:-1]; g = (1 + np.sin(ph)) / 2; o = np.cos(ph)
        pos = np.r_[a + .12, a + 0 * ph, mid, b + 0 * ph, b - .12]; hh = np.r_[0, g, 1 + 0 * mid, g[::-1], 0]; ov = np.r_[0, -(1 + o * 0), 0 * mid, 1 + o * 0, 0]; bu = np.r_[0, -o, 0 * mid, o[::-1], 0]; return pos, hh, ov, bu
    S, hs, os_, bs = axis(s0, s1); V, hv, ov, bv = axis(v0, v1); S, V = np.meshgrid(S, V); HS, HV = np.meshgrid(hs, hv); OS, OV = np.meshgrid(os_, ov); BS, BV = np.meshgrid(bs, bv)
    wob = lambda q, k: np.clip(.75 + .55 * vnoise(q * .9, k, seed) + .3 * vnoise(q * 2.7, k + 9, seed), .15, 1.6)
    es = OS * O * wob(V, 1 + np.sign(OS)) + BS * R * .8; ev = OV * O * wob(S, 5 + np.sign(OV)) + BV * R * .8
    if big:   # broken, lumpy lip instead of an icing edge
        k = lambda q, c: 1 + .55 * vnoise(q * 1.6, c, seed + 50) + .45 * vnoise(q * 4.3, c + 4, seed + 51) + .22 * vnoise(q * 10, c + 8, seed + 52)
        es = es + BS * R * .45 * (k(V, np.sign(OS) + HS * 1.5) - 1); ev = ev + BV * R * .45 * (k(S, 6 + np.sign(OV) + HV * 1.5) - 1)
    H = HS * HV; Q = surf(S + es, V + ev); x, y = Q[..., 0] + seed * 3.1, Q[..., 1]
    t = T * (1 + lump * vnoise(x * .45, y * .45, seed) + lump * .45 * vnoise(x * 1.3, y * 1.3, seed + 1)) + .035 * np.minimum(1, T / .3) * vnoise(x * 3.7, y * 3.7, seed + 2) + .012 * vnoise(x * 9, y * 9, seed + 3) * min(1, T / .2)
    if big:   # roof: wind drift toward one side, sag between rafters, crust ripples, lumps, slide cracks
        lee = 1 if seed % 2 else -1; t *= 1 + .16 * lee * np.tanh(S / 1.2); wx, wy = x + .7 * vnoise(x * .8, y * .8, seed + 20), y + .7 * vnoise(x * .8, y * .8, seed + 21)
        t += .075 * vnoise(wx * 1.1, wy * .7, seed + 22) + .045 * vnoise(wx * 2.3, wy * 1.7, seed + 23) + .022 * vnoise(wx * 5.5, wy * 3.8, seed + 24) + .010 * vnoise(x * 13, y * 11, seed + 25) - .028 * (.5 + .5 * np.cos(V * 2 * pi / 1.7)) * np.clip(np.abs(S) / s1, 0, 1)
        rp = 1 - np.abs(vnoise(wx * 3.2 + wy * .9, wy * .55, seed + 26)); t += .030 * rp ** 3 * np.clip(.5 + vnoise(x * .5, y * .5, seed + 27), 0, 1)
        g = np.random.default_rng(seed + 5)
        for q in (-1, 1):
            for _ in range(2):   # tension cracks across the slope, the lower part has crept down a little
                sc, vc, lv = q * s1 * g.uniform(.35, .8), g.uniform(v0 + 1.5, v1 - 1.5), g.uniform(1., 2.2); ds = q * (S - sc - .22 * vnoise(V * .7, 3, seed + 31) - .05 * vnoise(V * 4, 5, seed + 32)); ms = np.clip(1.15 - ((V - vc) / lv) ** 2, 0, 1); t -= ms * (.17 * np.exp(-(ds / .055) ** 2) + .05 * np.exp(-np.clip(ds, 0, 9) / .5) * (ds > 0))
        pk = np.clip(vnoise(x * 2.1, y * 2.1, seed + 40) - .62, 0, 1); t += .16 * pk   # clumps blown off the trees
        t = np.maximum(t, .12)
    ed = np.maximum(np.abs(OS), np.abs(OV)); Q[..., 2] += H * t - .05 * ed * (1 - H) * (1 + vnoise(x * 1.7, y * 1.7, seed + 4)) * min(1, T / .3); m.grid(Q, SNOW, out=Z)

def snow_bar(m, A, B, w, h, seed=None, over=.02, ends=True):
    """Lumpy half-round snow ridge lying on a rail / sill from A to B."""
    A, B = np.asarray(A, float), np.asarray(B, float); L = np.linalg.norm(B - A); t = (B - A) / L; sd = unit(np.cross(t, Z)); n = max(4, int(L / .05)); u = np.linspace(0, 1, n); sd_ = m.r.randint(0, 9999) if seed is None else seed
    th = np.radians([-35, -10, 15, 40, 65, 90, 115, 140, 165, 190, 215]); e = np.minimum(u, 1 - u) * L; tp = np.sqrt(np.clip(1 - (1 - np.clip(e / (h * .9), 0, 1)) ** 2, 0, 1)) if ends else np.ones(n)
    hh = h * tp * (1 + .35 * vnoise(u * L * 1.6, 0, sd_) + .22 * vnoise(u * L * 6, 3, sd_)); ww = (w / 2 + over * (1 + vnoise(u * L * 2.2, 7, sd_))) * (.6 + .4 * tp)
    P = A + (B - A) * u[:, None, None] + sd * (np.cos(th)[None, :, None] * ww[:, None, None]) + Z * ((np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .75)[None, :, None] * hh[:, None, None]); m.grid(P, SNOW, out=Z)

def icicles(m, A, B, dens=9., lmax=.75, seed=0):
    A, B = np.asarray(A, float), np.asarray(B, float); L = np.linalg.norm(B - A); g = np.random.default_rng(seed + 77); k = int(L * dens); u = np.sort(g.random(k)); cl = np.clip(.5 + .9 * vnoise(u * L * .55, 0, seed) + .3 * vnoise(u * L * 2, 4, seed), 0, 1.3)
    th = np.arange(6) * pi / 3; q = np.array([0, .06, .2, .4, .6, .8, .94, 1.])
    for ui, c in zip(u, cl):
        ln = lmax * c * g.beta(1.3, 3.2) * 1.7 + .03
        if c < .12 or ln < .05: continue
        r = np.clip(.008 + ln * .034, 0, .034) * g.uniform(.8, 1.25); prof = r * np.array([1.5, 1.05, .9, .7, .52, .34, .17, .03]) * (1 + .1 * np.sin(q * ln * 60 + g.random() * 6)); P0 = A + (B - A) * ui + g.normal(0, .012, 3) * [1, 1, 0]; bend = g.normal(0, .02, 2) * ln
        P = np.stack([P0[0] + prof[:, None] * np.cos(th) + bend[0] * q[:, None] ** 2, P0[1] + prof[:, None] * np.sin(th) + bend[1] * q[:, None] ** 2, np.broadcast_to(P0[2] - (q * ln)[:, None], (8, 6))], -1); m.grid(P, ICE, wrap=True)


# ------------------------------------------------------------------ decor
def needles(m, pts, rad, dens, size=.06, frost=.3, closed=False):
    """Fir garland / wreath along a polyline: twigs with needles."""
    g = m.g; pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; n = int(d[-1] * dens); q = g.random(n) * d[-1]; C = np.stack([np.interp(q, d, pts[:, i]) for i in range(3)], 1); T = np.stack([np.interp(np.clip(q + .03, 0, d[-1]), d, pts[:, i]) - np.interp(np.clip(q - .03, 0, d[-1]), d, pts[:, i]) for i in range(3)], 1); T /= np.linalg.norm(T, axis=1, keepdims=True)
    dr = g.normal(size=(n, 3)); dr -= T * (dr * T).sum(1, keepdims=True); dr /= np.linalg.norm(dr, axis=1, keepdims=True); rr = rad * np.sqrt(g.random((n, 1))) * g.uniform(.7, 1.15, (n, 1)); C = C + dr * rr * .75
    ax = dr * g.uniform(.5, 1.1, (n, 1)) + T * g.uniform(-.7, .9, (n, 1)) + g.normal(size=(n, 3)) * .35; ax /= np.linalg.norm(ax, axis=1, keepdims=True); sd = np.cross(ax, g.normal(size=(n, 3))); sd /= np.linalg.norm(sd, axis=1, keepdims=True); l = size * g.uniform(.6, 1.35, (n, 1)); w = size * .05
    P = np.stack([C - sd * w, C + sd * w, C + ax * l + sd * w * .4, C + ax * l - sd * w * .4], 1); sn = (g.random(n) < frost * np.clip(dr[:, 2] + .35, 0, 1.2)); b = g.random((n, 1)); col = np.where(sn[:, None], [[.75, .8, .86]], np.array([[.012, .035, .014]]) * (1 - b) + np.array([[.04, .085, .03]]) * b); m.quads(P, np.zeros((1, 4, 2)), NEEDLE, rnd=g.random(n), col=col)

def bow(m, c, n, s=.16, col=(.36, .008, .010)):
    """Red ribbon bow facing direction n."""
    n = unit(n); u = np.cross(Z, n); c = np.asarray(c, float) + n * .03; W = np.linspace(-.5, .5, 4)
    P = lambda a, b, o: c + (u * a[..., None] + Z * b[..., None] + n * o[..., None]) * s
    for q in (-1, 1):
        t = np.linspace(0, 2 * pi, 15)[:, None]; r = np.sin(t / 2); a = q * (r ** .8) * 1.0 + 0 * W; b = .28 * np.sin(t) * 1.1 + W * (.16 + .34 * r) + .18 * r; o = .28 * np.sin(t) * -1. + .22 * r + W * .1; m.grid(P(a, b, o), RIBBON, col=col)
        t = np.linspace(0, 1, 9)[:, None]; a = q * (.08 + .5 * t ** .8 + .05 * np.sin(t * 7)) + W * .30; b = -.05 - 1.35 * t + np.abs(W) * .22 * (t > .95) + 0 * W; o = .10 + .12 * np.sin(t * 6 + q) + 0 * W; m.grid(P(a, b, o), RIBBON, col=col)
    m.ball(c + n * s * .2, s * .17, RIBBON, col=col)

def bulbs(m, pts, spacing=.24, r=.024, wire=True, sag=0., hang=.035):
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; n = max(2, int(d[-1] / spacing)); at = lambda q: np.stack([np.interp(q, d, pts[:, i]) for i in range(3)], -1)
    if wire: q = np.linspace(0, d[-1], n * 3 + 1); W = at(q); W[:, 2] -= .016 * np.sin(q / spacing * pi) ** 2; m.tube(W, .0045, IRON, n=4, col=(.012, .016, .012))
    for i in range(n):
        p = at((i + .5) * d[-1] / n) + m.g.normal(0, .006, 3); (m.tube([p, p - Z * hang], .009, IRON, n=5, col=(.012, .02, .012)) if hang else None); m.ball(p - Z * (hang + r * 1.05), r, BULB, 7, 6, (1, 1, 1.25))

def wreath(m, f, a, b, c, r=.27, lights=True):
    t = np.linspace(0, 2 * pi, 40); P = f.p(a + r * np.sin(t), b + r * np.cos(t), c + .05 + 0 * t); needles(m, P, .075, 2600, .06, .4)
    if lights:
        for i in range(12): t = i * 2 * pi / 12 + .2; m.ball(f.p(a + (r + m.r.uniform(-.05, .05)) * sin(t), b + r * cos(t), c + .12), .012, BULB, 6, 4)
    for i in range(16): t = m.r.random() * 2 * pi; m.ball(f.p(a + (r + m.r.uniform(-.05, .05)) * sin(t), b + r * cos(t), c + .115), .014, RIBBON, 6, 4, col=(.4, .01, .01))
    bow(m, f.p(a, b - r * .95, c + .1), f.n, .17)

def garland(m, A, B, n, drop=.22, bow_every=1.5, lights=True, rad=.075):
    A, B = np.asarray(A, float), np.asarray(B, float); L = np.linalg.norm(B - A); k = max(1, round(L / bow_every)); pts = []
    for i in range(k):
        t = np.linspace(0, 1, 13)[(1 if i else 0):]; q = A + (B - A) * ((i + t) / k)[:, None]; q[:, 2] -= drop * 4 * t * (1 - t); pts.append(q)
    pts = np.concatenate(pts); needles(m, pts, rad, 2300, .065, .45)
    if lights: bulbs(m, pts + unit(n) * rad * .9, .14, .013, wire=False, hang=.0)
    for i in range(k + 1): bow(m, A + (B - A) * i / k + unit(n) * rad * .7, n, .17)


# ------------------------------------------------------------------ windows
CREAM = (.66, .54, .37)
def room(m, f, a, b, w, h, kind, dp, depth=1.7):
    """Small warm interior behind the glass, light baked per corner (cheap emission, no lamps)."""
    r = m.r; mg = .35; x0, x1, y0, y1, c0, c1 = a - w / 2 - mg, a + w / 2 + mg, b - .55, b + h + .3, -dp - .02, -dp - depth; lx, ly, lc = a + r.choice([-1, 1]) * w * r.uniform(.12, .3), b + h * r.uniform(.28, .5), -dp - depth * r.uniform(.45, .62); lp = f.p(lx, ly + .1, lc); id_ = m.r.random()
    def lit(P): return .10 + .62 / (((np.asarray(P) - lp) ** 2).sum(-1) + .22)
    def face(p, q, t_, col, n=7, stripes=0):
        u = np.linspace(0, 1, n + 1); G = p + (q - p) * u[None, :, None] + (t_ - p) * u[:, None, None]; c = np.asarray(col, float)
        if stripes: k = np.random.default_rng(int(id_ * 1e6)).uniform(.75, 1.2, n + 1); c = np.broadcast_to(c * k[None, :, None], (n + 1, n + 1, 3))
        m.grid(G, ROOM, lit=lit(G), col=c, rnd=id_, smooth=False)
    C = lambda x, y, c: f.p(x, y, c); pan = [(.42, .24, .12), (.50, .31, .16), (.33, .18, .09), (.52, .42, .30)][r.randrange(4)]
    face(C(x0, y0, c1), C(x1, y0, c1), C(x0, y1, c1), pan, 14, 1); face(C(x0, y0, c0), C(x0, y0, c1), C(x0, y1, c0), pan); face(C(x1, y0, c0), C(x1, y0, c1), C(x1, y1, c0), pan); face(C(x0, y0, c0), C(x1, y0, c0), C(x0, y0, c1), (.2, .11, .06)); face(C(x0, y1, c0), C(x1, y1, c0), C(x0, y1, c1), (.38, .22, .11))
    def box(xa, xb, ya, yb, ca, cb, col):   # ca < cb (towards the glass)
        P = np.array([C(x, y, c) for c in (ca, cb) for y in (ya, yb) for x in (xa, xb)]); m.hexa(P, ROOM, 0, rnd=id_, col=col, lit=lit(P.mean(0)))
    for i in range(int((x1 - x0) / .6) + 1): box(x0 + .1 + i * .6, x0 + .2 + i * .6, y1 - .14, y1, c1, c0, (.17, .09, .045))
    # shelf with books and plates, picture
    if r.random() < .6:
        for y in (b + h * .22, b + h * .55):
            box(x0, a + w * .15, y - .03, y, c1, c1 + .24, (.2, .11, .055)); x = x0 + .05
            while x < a + w * .1: t = r.uniform(.025, .05); box(x, x + t * .92, y, y + r.uniform(.16, .25), c1 + .03, c1 + .2, r.choice([(.30, .04, .03), (.06, .13, .10), (.42, .31, .14), (.08, .09, .2), (.45, .38, .28)])); x += t if r.random() > .1 else t + .12
    else: px = a + r.uniform(-.2, .2) * w; py = b + h * .55; box(px - .2, px + .2, py - .15, py + .15, c1, c1 + .03, (.10, .05, .02)); box(px - .16, px + .16, py - .11, py + .11, c1 + .03, c1 + .035, (.35, .36, .30))
    # table lamp with a glowing fabric shade
    pt = f.p(lx, b - .5, lc); m.tube([pt, f.p(lx, ly - .02, lc)], .018, ROOM, n=6, col=(.25, .15, .06), rnd=id_, lit=1.2)
    th = np.arange(12) * pi / 6; m.grid(np.stack([f.p(lx + R_ * np.cos(th), ly + q, lc + R_ * np.sin(th)) for q, R_ in ((0, .15), (.1, .12), (.2, .09))]), ROOM, wrap=True, col=(.95, .74, .45), rnd=id_, lit=np.array([[2.8], [4.6], [3.]]))
    box(lx - .45, lx + .45, b - .5, b - .45, lc - .3, lc + .3, (.22, .12, .06))
    if kind == 'tree':   # small lit Christmas tree
        tx, tc, tb, th_ = a - (lx - a) * .7, -dp - .62, b - .35, h + .25; g = m.g; n = 5200; q = g.random(n) ** 1.5; an = g.random(n) * 2 * pi; R_ = (.36 * (1 - q) * (.72 + .28 * np.cos((q * 9 % 1) * 2 * pi)) + .015) * g.uniform(.45, 1., n); P = f.p(tx + R_ * np.cos(an), tb + q * th_, tc + R_ * np.sin(an)); D = f.p(tx + R_ * 2 * np.cos(an), tb + q * th_ - .05, tc + R_ * 2 * np.sin(an)) - P + g.normal(0, .03, (n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); S = np.cross(D, g.normal(size=(n, 3))); S /= np.linalg.norm(S, axis=1, keepdims=True)
        m.quads(np.stack([P - S * .003, P + S * .003, P + D * .055 + S * .001, P + D * .055 - S * .001], 1), np.zeros((1, 4, 2)), ROOM, rnd=np.full(n, id_), col=np.array([.05, .12, .04]) * g.uniform(.6, 1.6, (n, 1)), lit=1.3)
        for i in range(46): q = (i + .5) / 46; an = i * 2.4; R_ = .34 * (1 - q) + .03; m.ball(f.p(tx + R_ * cos(an), tb + q * th_, tc + R_ * sin(an)), .010, BULB, 6, 4)
        for i in range(22): q = r.random() * .85; an = r.random() * 6.3; R_ = .35 * (1 - q) + .02; m.ball(f.p(tx + R_ * cos(an), tb + q * th_ - .03, tc + R_ * sin(an)), .024, ROOM, 8, 6, col=r.choice([(.55, .03, .02), (.7, .45, .12), (.6, .6, .6)]), rnd=id_, lit=1.8)
        m.ball(f.p(tx, tb + th_ + .04, tc), .035, BULB, 6, 4)
    if kind == 'arch':   # Schwibbogen, seven candles on the sill
        c = -dp - .1; t = np.linspace(0, pi, 21); R_ = min(w * .36, .34); m.tube(f.p(a - R_ * np.cos(t), b + .06 + R_ * .72 * np.sin(t), c + 0 * t), .014, ROOM, n=5, col=(.30, .16, .07), rnd=id_, lit=1.); box(a - R_ - .04, a + R_ + .04, b + .01, b + .06, c - .04, c + .04, (.30, .16, .07))
        for t in np.linspace(.12, pi - .12, 7): p = f.p(a - R_ * cos(t), b + .06 + R_ * .72 * sin(t), c); m.tube([p, p + Z * .075], .008, ROOM, n=6, col=(.85, .75, .55), rnd=id_, lit=2.2); m.ball(p + Z * .098, .011, BULB, 6, 5, (1, 1, 1.9))
    if kind == 'star':   # folded paper star
        p = f.p(a, b + h * .68, -dp - .16); m.tube([p, p + Z * h * .4], .003, IRON, n=4)
        for i in range(8):
            t0 = i * pi / 4; tip = R_ = .19 if i % 2 == 0 else .12; e = lambda t, R, c=0.: f.p(a + R * sin(t), b + h * .68 + R * cos(t), -dp - .16 + c); T_, L_, R2 = e(t0, tip), e(t0 - pi / 8, .062), e(t0 + pi / 8, .062); m.tris([[p + f.n * .05, T_, L_], [p + f.n * .05, R2, T_]], np.zeros((1, 3, 2)), ROOM, rnd=id_, col=(.95, .55, .26), lit=np.array([[8., 3., 5.], [7., 4., 2.5]]))
    # curtains: tied back at the sides, with folds, and a short lace valance
    cc = -dp - .055; col = r.choice([CREAM, (.78, .72, .62), (.50, .07, .045), CREAM]) if not hasattr(m, 'curt') else m.curt; K = np.linspace(0, 1, 34); B = np.linspace(0, 1, 15)
    for q in (-1, 1):
        wd = w * (.30 - .15 * np.exp(-((B - .36) / .22) ** 2) + .03 * (B < .1)); ph = r.random() * 6; X = a + q * (w / 2 + .01 - wd[:, None] * K[None]); fo = np.sin(K * 34 + ph + np.sin(B * 3)[:, None] * .6); P = f.p(X, b + .02 + (h - .02) * B[:, None] + 0 * K, cc + .02 * fo); m.grid(P, CLOTH, col=col, lit=(.46 + .30 * fo + .12 * np.sin(K * 77)[None]) * (.75 + .5 * B[:, None] * (1 - B[:, None]) * 2), rnd=id_, uv=np.stack(np.broadcast_arrays(K * wd[:, None] * 2, B[:, None] * h), -1))
        yb = b + h * .36; bar(m, f, a + q * (w / 2 - w * .15) - .0 if q < 0 else a + w / 2 - w * .15, a - w / 2 + w * .15 + .0 if q < 0 else a + w / 2, yb - .015, yb + .015, cc + .02, cc + .03, CLOTH, col=(.5, .2, .1), lit=.5, rnd=id_) if False else None
    K = np.linspace(0, 1, int(w * 60)); fo = np.sin(K * w * 55); e = .17 * h + .018 * np.abs(np.sin(K * w * 22)); B = np.linspace(0, 1, 5)[:, None]; m.grid(f.p(a - w / 2 + K * w + 0 * B, b + h - e * (1 - B), cc + .035 + .012 * fo + 0 * B), CLOTH, col=(.80, .74, .62), lit=.42 + .22 * fo + 0 * B, rnd=id_)

def window(m, f, a, b, w, h, st, kind='', shut=True, deep=.13, sill=True, door=False):
    """a = centre, b = bottom. Cuts the wall, builds reveal, sash, muntins, glass, room, casing, shutters, snowy sill."""
    a0, a1 = a - w / 2, a + w / 2; f.holes.append((a0, a1, b, b + h)); fr, sc = st['frame'], st['shutter']; dp = deep; rv = dict(col=fr)
    for A, B in (((a0, b), (a0, b + h)), ((a1, b + h), (a1, b)), ((a1, b), (a0, b)), ((a0, b + h), (a1, b + h))): m.quads([[f.p(*A, .03), f.p(*B, .03), f.p(*B, -dp - .05), f.p(*A, -dp - .05)]], [[(0, 0), (0, 1), (.2, 1), (.2, 0)]], PAINT, **rv)
    c = -dp; n = 2 if w > .62 else 1; rows = 3 if h > 1.05 else 2; g = m.r.random(); fw = .05; pw = (w - 2 * fw) / n; rail = .5 if door else 0
    for x0, x1, y0, y1 in ((a0, a0 + fw, b, b + h), (a1 - fw, a1, b, b + h), (a0, a1, b, b + fw + rail), (a0, a1, b + h - fw, b + h)): bar(m, f, x0, x1, y0, y1, c - .02, c + .035, PAINT, col=fr)
    if n == 2: bar(m, f, a - .035, a + .035, b, b + h, c - .015, c + .045, PAINT, col=fr)
    b_, h_ = b + rail, h - rail
    for i in range(1, rows): y = b_ + fw + (h_ - 2 * fw) * i / rows; bar(m, f, a0 + fw, a1 - fw, y - .014, y + .014, c - .01, c + .025, PAINT, col=fr)
    if w / n > .55:
        for i in range(n): x = a0 + fw + pw * (i + .5); bar(m, f, x - .012, x + .012, b, b + h, c - .01, c + .022, PAINT, col=fr)
    P, U = [], []; nc = n * (2 if w / n > .55 else 1)
    for i in range(nc):
        for j in range(rows): x0, x1 = a0 + fw + (w - 2 * fw) * i / nc, a0 + fw + (w - 2 * fw) * (i + 1) / nc; y0, y1 = b_ + fw + (h_ - 2 * fw) * j / rows, b_ + fw + (h_ - 2 * fw) * (j + 1) / rows; P.append(f.p([x0, x1, x1, x0], [y0, y0, y1, y1], [c] * 4)); U.append([(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)])
    m.quads(P, np.array(U, float), GLASS, rnd=g); room(m, f, a, b, w, h, kind, dp)
    cw = .11; cs = dict(col=st['trim'])   # casing
    bar(m, f, a0 - cw, a0, b - .02, b + h, 0, .06, PAINT, **cs); bar(m, f, a1, a1 + cw, b - .02, b + h, 0, .06, PAINT, **cs); bar(m, f, a0 - cw - .03, a1 + cw + .03, b + h, b + h + .14, 0, .075, PAINT, **cs); bar(m, f, a0 - cw - .06, a1 + cw + .06, b + h + .14, b + h + .175, 0, .12, PAINT, **cs)
    snow_bar(m, f.p(a0 - cw - .05, b + h + .175, .055), f.p(a1 + cw + .05, b + h + .175, .055), .12, .05)
    if sill:
        bar(m, f, a0 - cw - .05, a1 + cw + .05, b - .07, b, -dp, .15, PAINT, **cs); snow_bar(m, f.p(a0 - .02, b, .05), f.p(a1 + .02, b, .05), .2, m.r.uniform(.07, .11))
        if m.r.random() < .5: icicles(m, f.p(a0 - .1, b - .07, .13), f.p(a1 + .1, b - .07, .13), 12, .16, m.r.randint(0, 999))
    if shut:
        sw = min(w / 2, .5)
        for q in (-1, 1):
            x0, x1 = sorted((a + q * (w / 2 + cw + .01), a + q * (w / 2 + cw + .01 + sw))); k = max(3, round(sw / .13))
            for i in range(k): xa = x0 + sw * i / k; bar(m, f, xa + .002, xa + sw / k - .002, b - .02, b + h + .03, .05, .075 + m.r.uniform(0, .004), PAINT, 1, col=np.array(sc) * m.r.uniform(.85, 1.12))
            for y in (b + h * .16, b + h * .80): bar(m, f, x0 + .02, x1 - .02, y, y + .08, .075, .1, PAINT, 0, col=np.array(sc) * .9)
            for y in (b + h * .16 + .02, b + h * .8 + .02): bar(m, f, *((x0 - .02, x0 + sw * .7) if q > 0 else (x1 - sw * .7, x1 + .02)), y, y + .035, .1, .107, IRON, col=(.02, .02, .022))
            snow_bar(m, f.p(x0 + .01, b + h + .03, .065), f.p(x1 - .01, b + h + .03, .065), .05, .035)

def door(m, f, a, z, st, w=1.02, h=2.08):
    a0, a1 = a - w / 2, a + w / 2; f.holes.append((a0, a1, z, z + h)); col = np.array(st['door']); dp = .12
    for A, B in (((a0, z), (a0, z + h)), ((a1, z + h), (a1, z)), ((a0, z + h), (a1, z + h))): m.quads([[f.p(*A, .03), f.p(*B, .03), f.p(*B, -dp - .05), f.p(*A, -dp - .05)]], [[(0, 0), (0, 1), (.2, 1), (.2, 0)]], WOOD, col=st['beam'])
    for i in range(6): x = a0 + w * i / 6; bar(m, f, x + .002, x + w / 6 - .002, z, z + h, -dp - .04, -dp + m.r.uniform(0, .004), PAINT, 1, col=col * m.r.uniform(.85, 1.15))
    for y0, y1 in ((.0, .22), (.95, 1.1), (h - .16, h)): bar(m, f, a0, a1, z + y0, z + y1, -dp, -dp + .028, PAINT, 0, col=col * .92)
    for x in (a0, a1 - .12): bar(m, f, x, x + .12, z, z + h, -dp, -dp + .03, PAINT, 1, col=col * .95)
    bar(m, f, a1 - .1, a1 - .06, z + .92, z + 1.12, -dp + .03, -dp + .04, IRON, col=(.35, .25, .1)); m.tube(f.p([a1 - .08, a1 - .08, a1 - .19], [z + 1.02] * 3, [-dp + .03, -dp + .085, -dp + .085]), .009, IRON, col=(.35, .25, .1))
    for x0, x1 in ((a0 - .16, a0), (a1, a1 + .16)): bar(m, f, x0, x1, z - .1, z + h, -.02, .085, WOOD, col=st['beam'])
    bar(m, f, a0 - .24, a1 + .24, z + h, z + h + .2, -.02, .11, WOOD, col=st['beam']); wreath(m, f, a, z + 1.52, -dp + .03, .23)
    # little shingled canopy with snow
    zc = z + h + .55; pj = .95; wd = w / 2 + .5
    for x in (a - wd + .12, a + wd - .12): m.beam(f.p(x, zc - .07, 0), f.p(x, zc - .30, pj - .08), .09, .1, col=st['beam']); m.beam(f.p(x, zc - .75, .03), f.p(x, zc - .24, pj * .72), .08, .09, col=st['beam'])
    sf = lambda s, v, o=0.: f.p(a + s, zc - .26 * (v / pj) + o, v); m.hexa([sf(s, v, o) for o in (-.05, .0) for v in (.0, pj) for s in (-wd, wd)][::1], WOOD, 0, col=st['roof']); slab(m, sf, -wd, wd, .02, pj, .24, .05, .06, m.r.randint(0, 999)); icicles(m, sf(-wd, pj, -.03), sf(wd, pj, -.03), 10, .35, m.r.randint(0, 999))
    bulbs(m, [sf(-wd, pj + .03, -.05), sf(wd, pj + .03, -.05)], .2, .02)
    # wall lantern
    for q in ((1,) if m.r.random() < .5 else (-1, 1)):
        x = a + q * (w / 2 + .42); y = z + 1.75; bar(m, f, x - .04, x + .04, y + .1, y + .3, .03, .05, IRON, col=(.02, .02, .022)); m.tube(f.p([x, x, x], [y + .25, y + .3, y + .22], [.05, .13, .2]), .01, IRON, col=(.02, .02, .022))
        for dx in (-.055, .055):
            for dc in (-.055, .055): m.tube(f.p([x + dx, x + dx], [y - .05, y + .15], [.2 + dc, .2 + dc]), .006, IRON, n=4, col=(.02, .02, .022))
        bar(m, f, x - .07, x + .07, y - .07, y - .05, .13, .27, IRON, col=(.02, .02, .022)); t = np.arange(4) * pi / 2 + pi / 4; m.grid(np.stack([f.p(x + R_ * np.cos(t), y + o + 0 * t, .2 + R_ * np.sin(t)) for o, R_ in ((.15, .115), (.225, .02))]), IRON, wrap=True, smooth=False, col=(.02, .02, .022)); snow_bar(m, f.p(x - .06, y + .17, .2), f.p(x + .06, y + .17, .2), .13, .07); m.tube(f.p([x, x], [y - .05, y + .03], [.2, .2]), .02, CLOTH, col=(.8, .7, .5), lit=2.); m.ball(f.p(x, y + .055, .2), .013, FLAME, 6, 6, (1, 1, 2.3))
    # steps
    for i in range(3): bar(m, f, a - .75 - .12 * i, a + .75 + .12 * i, z - .17 * (i + 1) - .4, z - .17 * i, 0, .42 + .3 * i, STONE); [snow_bar(m, f.p(a + q * (.62 + .1 * i), z - .17 * i, .1), f.p(a + q * (.62 + .1 * i), z - .17 * i, .38 + .3 * i), .3, .10) for q in (-1, 1)]


def pot_tree(m, c, h=1.25):
    """Small potted fir with warm mini lights, dusted with snow."""
    c = np.asarray(c, float); g = m.g; m.tube([c, c + Z * .02, c + Z * .30, c + Z * .33], [.13, .15, .19, .19], WOOD, n=12, col=(.11, .062, .034)); m.tube([c + Z * .05, c + Z * .07], .156, IRON, n=12, col=(.03, .03, .03)); m.tube([c + Z * .25, c + Z * .27], .188, IRON, n=12, col=(.03, .03, .03)); m.ball(c + Z * .32, .17, SNOW, 12, 6, (1, 1, .28)); m.tube([c + Z * .3, c + Z * (.3 + h * .95)], [.02, .005], WOOD, n=6, col=(.06, .04, .03))
    n = 70; q = (np.arange(n) + .5) / n; q = q ** 1.25
    for i in range(n):
        an = i * 2.39996 + g.normal(0, .2); L = (.40 * h * (1 - q[i]) + .05) * g.uniform(.8, 1.12); z = .36 + q[i] * (h - .1); d = np.array([cos(an), sin(an), 0.]); t = np.linspace(0, 1, 5)[:, None]; pts = c + Z * z + d * L * t + Z * (.16 * L * t - .42 * L * t * t); needles(m, pts, .024 + .03 * L, 900, .042, .55)
        if i % 2 == 0: m.ball(pts[-1] + Z * .012, .0095, BULB, 6, 4)
        if i % 7 == 3: m.ball(pts[3] - Z * .045, .028, RIBBON, 9, 7, col=(.36, .012, .012))
    m.ball(c + Z * (.36 + h * .98), .022, BULB, 6, 5)


# ------------------------------------------------------------------ walls
def free(f, z0, z1, a0, a1):
    iv = [(a0, a1)]
    for h0, h1, b0, b1 in f.holes:
        if b1 <= z0 + 1e-3 or b0 >= z1 - 1e-3: continue
        iv = [q for x, y in iv for q in ((x, min(y, h0)), (max(x, h1), y)) if q[1] - q[0] > .01]
    return iv

def flat_wall(m, f, z0, z1, mat, col=(1, 1, 1), c=0.):
    A = sorted({0., f.w, *[x for h in f.holes for x in h[:2] if 0 < x < f.w]}); B = sorted({z0, z1, *[y for h in f.holes for y in h[2:] if z0 < y < z1]}); P, U = [], []
    for a0, a1 in zip(A, A[1:]):
        for b0, b1 in zip(B, B[1:]):
            x, y = (a0 + a1) / 2, (b0 + b1) / 2
            if not any(h[0] < x < h[1] and h[2] < y < h[3] for h in f.holes): P.append(f.p([a0, a1, a1, a0], [b0, b0, b1, b1], [c] * 4)); U.append([(a0, b0), (a1, b0), (a1, b1), (a0, b1)])
    m.quads(P, np.array(U) + m.r.random() * 5, mat, col=col)

def log_wall(m, f, z0, z1, rh, col, half=None, ext=.2, rnd_=1.):
    """Hewn logs, real geometry, cut around openings. half(z) -> half width available (gable)."""
    z = z0; pr = np.array([(.0, -.10), (.012, -.03), (.03, .012), (.065, .032), (.5, .042), (.935, .032), (.97, .012), (.988, -.03), (1., -.10)]); mid = f.w / 2
    while z < z1 - .02:
        top = min(z + rh, z1); h = top - z
        if half is None: lo = lambda t: -ext * m_; hi = lambda t: f.w + ext * m_; m_ = 1 + m.r.uniform(-.12, .12); L0, L1, H0, H1 = lo(0), lo(1), hi(0), hi(1)
        else:
            q0, q1 = half(z), half(top)
            if q1 < .05: break
            L0, L1, H0, H1 = mid - q0, mid - q1, mid + q0, mid + q1
        k = np.array(col) * m.r.uniform(.72, 1.28); rn = m.r.random()
        for x0, x1 in free(f, z, top, L0, H0):
            s0, s1 = (L1 - L0 if abs(x0 - L0) < 1e-6 else 0), (H1 - H0 if abs(x1 - H0) < 1e-6 else 0); n = max(2, int((x1 - x0) / .7) + 1); t = np.linspace(0, 1, n)[:, None]; bq = pr[None, :, 0]; X = (x0 + s0 * bq) * (1 - t) + (x1 + s1 * bq) * t; wz = .006 * vnoise(X * .9, z * 7, m.seed); wc = .008 * vnoise(X * .7, z * 9 + 50, m.seed)
            P = f.p(X, z + bq * h + wz, pr[None, :, 1] * rnd_ + wc); cu = np.cumsum(np.r_[0, np.linalg.norm(np.diff(pr * [h, 1], axis=0), axis=1)]); uo = m.r.random() * 5; vo = m.r.random() * 5; m.grid(P, WOOD, uv=np.stack(np.broadcast_arrays(cu[None] + uo, X + vo), -1), out=f.n, col=k, rnd=rn, smooth=False)
            if half is None:
                for e, xx in ((0, x0), (1, x1)):
                    if (e == 0 and x0 < 0) or (e == 1 and x1 > f.w):
                        for cb, cf in ((-.16, .035),): m.quads([f.p([xx] * 4, [z + .01, z + .01, top - .01, top - .01], [cb, cf, cf, cb])], [[(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]], CUT, col=k * 1.15, rnd=rn)
                        lo_, hi_ = (x0, 0) if e == 0 else (f.w, x1)
                        for y, nn in ((z + .008, 0), (top - .008, 1)): m.quads([f.p([lo_, hi_, hi_, lo_], [y] * 4, [-.16, -.16, .03, .03])], [[(0, 0), (0, .2), (.2, .2), (.2, 0)]], WOOD, col=k * .6)
                        m.quads([f.p([lo_, hi_, hi_, lo_], [z, z, top, top], [-.16] * 4)], [[(0, 0), (0, .2), (.2, .2), (.2, 0)]], WOOD, col=k)
        z = top

def board_wall(m, f, z0, half, col, bw=.17, z1=None):
    """Vertical cladding under the gable, lower ends cut to points."""
    a = 0.
    while a < f.w - .02:
        a1 = min(a + bw * m.r.uniform(.85, 1.15), f.w); mid = f.w / 2; tp = lambda x: half(abs(x - mid)); k = np.array(col) * m.r.uniform(.7, 1.3); c0 = m.r.uniform(.0, .008); hs = sorted([h for h in f.holes if h[0] < a1 - .001 and h[1] > a + .001], key=lambda h: h[2]); cur = z0; seg = []
        for h in hs:
            if h[2] > cur: seg.append((cur, h[2]))
            cur = max(cur, h[3])
        seg.append((cur, None))
        for lo, hi in seg:
            t0, t1 = (tp(a), tp(a1)) if hi is None else (hi, hi)
            if min(t0, t1) - lo < .02: continue
            m.hexa([f.p(x, y, c) for c in (-.02, .035 + c0) for y0, y1 in ((lo, t0), (lo, t1)) for x, y in ()] or [f.p(a + .003, lo, -.02), f.p(a1 - .003, lo, -.02), f.p(a + .003, t0, -.02), f.p(a1 - .003, t1, -.02), f.p(a + .003, lo, .035 + c0), f.p(a1 - .003, lo, .035 + c0), f.p(a + .003, t0, .035 + c0), f.p(a1 - .003, t1, .035 + c0)], WOOD, 1, col=k)
            if lo == z0: am = (a + a1) / 2; m.tris([f.p([a + .003, am, a1 - .003], [z0, z0 - .09, z0], [.035 + c0] * 3)], [[(0, 0), (.1, .1), (.2, 0)]], WOOD, col=k)
        a = a1

def balcony(m, f, a0, a1, z, st, dp=1.15, roofz=None, dec=True):
    bc = np.array(st['beam']); n = max(2, round((a1 - a0) / 1.5)); xs = np.linspace(a0 + .1, a1 - .1, n + 1)
    for x in xs: m.beam(f.p(x, z - .16, -.1), f.p(x, z - .16, dp + .06), .14, .18, col=bc); (m.beam(f.p(x, z - .75, .04), f.p(x, z - .22, dp * .62), .11, .12, col=bc) if not any(h[0] - .16 < x < h[1] + .16 and h[3] > z - .85 and h[2] < z - .2 for h in f.holes) else None)
    k = int(dp / .15)
    for i in range(k): bar(m, f, a0, a1, z - .07, z - .03, dp * i / k + .004, dp * (i + 1) / k - .004, WOOD, 0, col=bc * m.r.uniform(.8, 1.2))
    bar(m, f, a0 - .03, a1 + .03, z - .2, z + .02, dp, dp + .06, WOOD, 0, col=bc * 1.05)
    for x in (a0 + .06, a1 - .06): m.beam(f.p(x, z - .05, dp - .02), f.p(x, (roofz(x) if roofz else z + 1.05), dp - .02), .12, .12, up=f.n, col=bc)
    pat = m.r.choice([0, 1, 2]); tt = np.linspace(0, 1, 15)
    prof = [.058 - .030 * np.exp(-((tt - .5) / .10) ** 2) - .016 * np.exp(-((tt - .22) / .05) ** 2) - .016 * np.exp(-((tt - .78) / .05) ** 2), .058 - .026 * np.sin(tt * pi * 3) ** 2, .058 - .034 * np.exp(-((tt - .7) / .08) ** 2) - .024 * np.exp(-((tt - .34) / .16) ** 2)][pat]; h = .84
    def rail(P0, P1, nn):
        P0, P1 = np.asarray(P0), np.asarray(P1); L = np.linalg.norm(P1 - P0); t = (P1 - P0) / L; k = max(1, round(L / .125))
        for y, hh, ww in ((.98, .07, .12), (.13, .07, .06)): m.beam(P0 + Z * y, P1 + Z * y, ww, hh, col=bc)
        for i in range(k):
            c = P0 + t * L * (i + .5) / k + Z * .12; col = np.array(st['balu']) * m.r.uniform(.75, 1.25); E = [np.stack([c + t * q * prof_ + Z * h * y for q, prof_ in ((-1, p), (1, p))]) for y, p in zip(tt, prof)]; E = np.array(E); fr, bk = E + nn * .014, E - nn * .014; uv = np.stack([np.stack([-prof, prof], 1), np.stack([tt * h] * 2, 1)], -1) + m.r.random() * 5
            m.grid(fr, WOOD, uv=uv, out=nn, smooth=False, col=col); m.grid(bk, WOOD, uv=uv, out=-nn, smooth=False, col=col)
            for q in (0, 1): m.grid(np.stack([fr[:, q], bk[:, q]], 1), WOOD, smooth=False, col=col * .9)
        snow_bar(m, P0 + Z * 1.015, P1 + Z * 1.015, .13, m.r.uniform(.09, .13), over=.025)
    rail(f.p(a0, z, dp), f.p(a1, z, dp), f.n); rail(f.p(a0, z, .02), f.p(a0, z, dp), -f.u); rail(f.p(a1, z, .02), f.p(a1, z, dp), f.u)
    snow_bar(m, f.p(a0, z + .02, dp + .02), f.p(a1, z + .02, dp + .02), .1, .05); slab(m, lambda s, v: f.p(s, z - .03 + 0 * v, v), a0 + .1, a1 - .1, dp * .45, dp - .05, .10, .02, .08, m.r.randint(0, 99))
    icicles(m, f.p(a0, z - .2, dp + .05), f.p(a1, z - .2, dp + .05), 8, .3, m.r.randint(0, 999))
    if dec: garland(m, f.p(a0, z + .93, dp + .1), f.p(a1, z + .93, dp + .1), f.n)


def roof(m, W, D, ze, pit, ox, of, ob, st, T, axis_lights=True):
    tp = tan(pit); hx = W / 2 + ox; y0, y1 = -D / 2 - ob, D / 2 + of; zr = ze + W / 2 * tp; und = lambda x: zr - np.abs(x) * tp; th = .13; cp = cos(pit); bc = np.array(st['beam']); rc = np.array(st['roof'])
    for q in (-1, 1):   # soffit boards (run along the ridge) + deck
        n = int(hx / cp / .19)
        for i in range(n): xa, xb = hx * i / n, hx * (i + 1) / n - .005; m.hexa([(q * x, y, und(x) + o) for o in (0, .035) for y in ((y0, y1) if q > 0 else (y1, y0)) for x in (xa, xb)], WOOD, 1, col=np.array(st['soffit']) * m.r.uniform(.75, 1.25))
        ha = hx + .04; m.hexa([(q * x, y, und(x) + o) for o in (.036, .036 + th) for y in ((y0 - .02, y1 + .02) if q > 0 else (y1 + .02, y0 - .02)) for x in (0, ha)], WOOD, 0, col=rc)
        n = int((y1 - y0) / .85)     # rafters
        for i in range(n + 1): y = y0 + .12 + (y1 - y0 - .24) * i / n; m.beam((q * W / 2 * .9, y, und(W / 2 * .9) - .08), (q * (hx - .08), y, und(hx - .08) - .08), .10, .15, col=bc)
        for yy, s in ((y1, 1), (y0, -1)):   # barge boards, two layers
            for hh, o, k in ((.30, .03, 1.), (.15, .065, 1.25)): z0 = .036 + th + .01; m.beam((0, yy + s * o, und(0) + z0 - hh / 2 / cp), (q * (hx + .06), yy + s * o, und(hx + .06) + z0 - hh / 2 / cp), .04, hh, col=np.array(st['barge']) * k)
        m.beam((q * (hx + .05), y0, und(hx) + .07), (q * (hx + .05), y1, und(hx) + .07), .035, .22, col=np.array(st['barge']))
        e = (q * (hx + .06), y0, und(hx) - .035); e2 = (q * (hx + .06), y1, und(hx) - .035); icicles(m, e, e2, 9, .85, m.seed * 7 + q)
        bulbs(m, [np.array(e) + (q * .03, 0, .07), np.array(e2) + (q * .03, 0, .07)], .26); bulbs(m, [(0, y1 + .10, und(0) - .08), (q * (hx + .06), y1 + .10, und(hx + .06) - .08)], .24)
        icicles(m, (q * .3, y1 + .05, und(.3) - .15), (q * hx, y1 + .05, und(hx) - .15), 5, .3, m.seed * 5 + q)
    for x in (-W / 2, -W / 4, 0, W / 4, W / 2):   # purlins with stepped ends
        zz = und(abs(x)) - .13
        for yy, s in ((y1, 1), (y0, -1)): m.beam((x, s * (D / 2 - .2), zz), (x, yy - s * .12, zz), .18, .22, col=bc); m.beam((x, s * (D / 2 - .2), zz - .18), (x, yy - s * (abs(yy) - D / 2) * .45, zz - .18), .16, .16, col=bc)
    surf = lambda s, v: np.stack([s, v, zr + .036 + th - (np.sqrt(s * s + .16) - .03) * tp], -1)
    slab(m, surf, -hx - .05, hx + .05, y0 - .04, y1 + .06, T, .13, .05, m.seed, big=True); return und

def chimney(m, x, y, z0, z1, st, w=.72, d=.6):
    m.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z0, z1, st['chm'], col=st['chc']); m.box(x - w / 2 - .07, x + w / 2 + .07, y - d / 2 - .07, y + d / 2 + .07, z1, z1 + .09, STONE, col=(.8, .8, .8))
    for sx in (-1, 1):
        for sy in (-1, 1): m.box(x + sx * (w / 2 - .09) - .07, x + sx * (w / 2 - .09) + .07, y + sy * (d / 2 - .09) - .07, y + sy * (d / 2 - .09) + .07, z1 + .09, z1 + .33, st['chm'], col=st['chc'])
    m.box(x - w / 2 - .1, x + w / 2 + .1, y - d / 2 - .1, y + d / 2 + .1, z1 + .33, z1 + .40, STONE, col=(.8, .8, .8)); slab(m, lambda s, v: np.stack([x + s, y + v, z1 + .40 + 0 * s], -1), -w / 2 - .08, w / 2 + .08, -d / 2 - .08, d / 2 + .08, .27, .03, .06, m.seed + 5); m.chim.append((x, y, z1 + .22))

def firewood(m, f, a0, a1, z, h, dp=.42, free_=False):
    """Stacked split logs, ends facing out, with a snow top."""
    r = m.r
    if free_:
        for x in (a0 - .05, a1 + .05): [pole(m, f.p(x, z - .4, c), f.p(x + r.uniform(-.02, .02), z + h + r.uniform(.08, .16), c), .034) for c in (.1, dp - .06)]
        for c in (.13, dp - .1): pole(m, f.p(a0 - .1, z + .0, c), f.p(a1 + .1, z + .0, c), .035)
    else:
      for x in (a0 - .06, a1 + .06): bar(m, f, x - .04, x + .04, z - .4, z + h + .1, .06, dp, WOOD, col=(.12, .075, .045))
    y = z; row = 0
    while y < z + h - .05:
        x = a0 + (.06 if row % 2 else 0) + .06
        while x < a1 - .04:
            R = r.uniform(.055, .082); k = r.choice([3, 3, 4, 11]); t0 = r.random() * 6; t = t0 + np.arange(k) * 2 * pi / k + np.array([r.uniform(-.25, .25) for _ in range(k)]); R_ = R * (1.12 if k < 5 else .92); A, B = x + R_ * np.cos(t), y + .06 + R_ * np.sin(t); c1 = dp + r.uniform(-.05, .04); F_ = f.p(A, B, c1 + 0 * A); col = np.array([.50, .33, .18]) * r.uniform(.55, 1.15); ce = f.p(x, y + .06, c1)
            m.tris(np.stack([np.broadcast_to(ce, (k, 3)), F_, np.roll(F_, -1, 0)], 1), np.stack([np.zeros((k, 2)), np.stack([np.cos(t), np.sin(t)], 1) * R * 6, np.roll(np.stack([np.cos(t), np.sin(t)], 1), -1, 0) * R * 6], 1), CUT, col=col)
            Bk = f.p(A, B, .05 + 0 * A); m.quads(np.stack([F_, Bk, np.roll(Bk, -1, 0), np.roll(F_, -1, 0)], 1), [[(0, 0), (0, .4), (.1, .4), (.1, 0)]], WOOD, col=(.10, .065, .045) if k > 4 else col * .7); x += R * 1.85
        y += .118; row += 1
    snow_bar(m, f.p(a0 - .08, y + .03, dp / 2 + .03), f.p(a1 + .08, y + .03, dp / 2 + .03), dp, .2, over=.04)

def bench(m, f, a, z, L=1.5, c=.5):
    col = np.array([.15, .09, .05])
    for q in (-1, 1): x = a + q * (L / 2 - .15); bar(m, f, x - .04, x + .04, z - .3, z + .42, c - .22, c + .2, WOOD, 1, col=col); bar(m, f, x - .035, x + .035, z + .4, z + .92, c - .24, c - .18, WOOD, 1, col=col)
    for i in range(3): bar(m, f, a - L / 2, a + L / 2, z + .42, z + .46, c - .2 + i * .145, c - .07 + i * .145, WOOD, 0, col=col * m.r.uniform(.8, 1.3))
    for y in (.60, .78): bar(m, f, a - L / 2, a + L / 2, z + y, z + y + .11, c - .185, c - .155, WOOD, 0, col=col * m.r.uniform(.8, 1.3))
    snow_bar(m, f.p(a - L / 2, z + .46, c), f.p(a + L / 2, z + .46, c), .40, .15, over=.03); snow_bar(m, f.p(a - L / 2, z + .89, c - .17), f.p(a + L / 2, z + .89, c - .17), .04, .05)

def skis(m, f, a, z):
    for q, col in ((0, (.30, .05, .03)), (.13, (.30, .05, .03))): t = np.linspace(0, 1, 12)[:, None]; W_ = np.array([-.04, .04])[None]; m.grid(f.p(a + q + W_ * (1 - .5 * (t > .97)) + .10 * t, z + 1.85 * t, .32 - .24 * t + .10 * np.clip(t - .88, 0, 1) * 8 * t + 0 * W_), PAINT, col=col)
    m.tube(f.p([a - .13, a - .05], [z, z + 1.25], [.34, .07]), .009, IRON, col=(.3, .2, .1))


def sled(m, f, a, z, P=None, n=None):
    """Old wooden sled. Leans on the wall of frame f, or lies where P(x, t, o) puts it (o = 0 slats .. .2 runners)."""
    P = P or (lambda x, t, o=0.: f.p(a + x, z + 1.02 * t + .25 * o, .42 - .36 * t + .93 * o)); n = f.n if n is None else n; col = (.30, .17, .08)
    for q in (-1, 1): t = np.linspace(-.04, 1.06, 22); m.tube(np.stack([P(q * .17, ti, .20 - .24 * max(0, ti - .74) ** 1.3 * 6) for ti in t]), .015, WOOD, n=8, col=col); m.tube(np.stack([P(q * .17, ti, .217) for ti in t[:17]]), .008, IRON, n=6, col=(.10, .09, .085)); cbeam(m, P(q * .15, .02), P(q * .15, .98), .03, .035, col=col); [cbeam(m, P(q * .155, k), P(q * .17, k, .19), .028, .028, col=col) for k in (.2, .5, .78)]
    for k in (.2, .5, .78): cbeam(m, P(-.16, k, .10), P(.16, k, .10), .022, .03, col=col)
    for i in range(5): cbeam(m, P(-.15 + .075 * i, .04, -.012), P(-.15 + .075 * i, .96, -.012), .052, .014, up=n, col=np.array(col) * m.r.uniform(.8, 1.3))
    m.tube([P(-.17, .99, .06), P(-.16, 1.05, -.02), P(-.05, .90, -.035), P(.06, .74, -.035), P(.13, .88, -.03), P(.17, .99, .06)], .006, RIBBON, n=6, col=(.35, .03, .02))


# ------------------------------------------------------------------ lane props (seen from 5 m: chamfered, hewn, snow capped)
def cbeam(m, A, B, w, h, mat=WOOD, up=Z, ch=None, wob=.0, col=(1, 1, 1), cut=False):
    """Beam with worn, chamfered edges and slight hand-hewn wobble."""
    A, B = np.asarray(A, float), np.asarray(B, float); L = np.linalg.norm(B - A); t = (B - A) / L; sd = np.cross(t, up); sd = unit(sd if np.linalg.norm(sd) > .05 else np.cross(t, [1., .1, 0])); u = np.cross(sd, t); c = ch or min(w, h) * .16; w2, h2 = w / 2, h / 2; n = max(2, int(L / .12) if wob else 2); g = m.g
    pr = np.array([(-w2 + c, -h2), (w2 - c, -h2), (w2, -h2 + c), (w2, h2 - c), (w2 - c, h2), (-w2 + c, h2), (-w2, h2 - c), (-w2, -h2 + c)]); q = np.linspace(0, 1, n)[:, None, None]; k = 1 + wob * g.normal(size=(n, 8, 1)); P = A + (B - A) * q + (sd * pr[:, :1] + u * pr[:, 1:])[None] * k; rn = m.r.random(); cu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; uv = np.stack(np.broadcast_arrays(cu[None] + rn * 5, q[..., 0] * L + rn * 3), -1); m.grid(P, mat, uv=uv, wrap=True, smooth=False, col=col, rnd=rn)
    for e, s_ in ((0, 1), (-1, -1)): E = P[e]; ce = E.mean(0); uvc = np.stack([np.zeros((8, 2)), pr * 5, np.roll(pr, -1, 0) * 5], 1); T = np.stack([np.broadcast_to(ce, (8, 3)), E, np.roll(E, -1, 0)], 1); m.tris(T, uvc, CUT if cut else mat, col=np.array(col) * (1.5 if cut else 1), rnd=rn)

def pole(m, A, B, r, col=(.13, .085, .055), n=12):
    """Peeled round timber, knobbly, with ring-cut ends."""
    A, B = np.asarray(A, float), np.asarray(B, float); L = np.linalg.norm(B - A); k = max(3, int(L / .07)); q = np.linspace(0, 1, k)[:, None]; bow = np.cross(unit(B - A), [.3, .5, .8]) * np.sin(q * pi) * L * .012; pts = A + (B - A) * q + bow; sd = m.r.randint(0, 999); T = unit(B - A); a = unit(np.cross(T, [0, 0, 1.] if abs(T[2]) < .9 else [1., 0, 0])); b = np.cross(T, a); th = np.arange(n) * 2 * pi / n
    rr = r * (1 + .07 * vnoise(q * L * 2.2, th[None] * .8, sd) + .05 * vnoise(q * L * 9, th[None] * 1.9, sd + 1)) * (1.04 - .1 * q); P = pts[:, None] + (a * np.cos(th)[:, None] + b * np.sin(th)[:, None])[None] * rr[..., None]; m.grid(P, WOOD, wrap=True, col=col)
    for e in (0, -1): E = P[e]; ce = E.mean(0); c2 = np.stack([np.cos(th), np.sin(th)], 1) * r * 6; m.tris(np.stack([np.broadcast_to(ce, (n, 3)), E, np.roll(E, -1, 0)], 1), np.stack([np.zeros((n, 2)), c2, np.roll(c2, -1, 0)], 1), CUT, col=(.34, .22, .12))

def fence_run(m, pts, H):
    """Rustic pole fence along ground points; H(x, y) -> z."""
    r = m.r; top = []
    for x, y in pts: z = H(x, y); lx, ly = r.uniform(-.035, .035), r.uniform(-.035, .035); h = r.uniform(.78, .92); pole(m, (x, y, z - .4), (x + lx, y + ly, z + h), .055); c = np.array([x + lx, y + ly, z + h]); slab(m, lambda s_, v, c=c: np.stack([c[0] + s_, c[1] + v, c[2] + 0 * s_], -1), -.036, .036, -.036, .036, r.uniform(.07, .12), .006, .02, r.randint(0, 999), .5); top.append((np.array([x, y, z]), np.array([lx, ly, h])))
    for (a, la), (b, lb) in zip(top, top[1:]):
        t = unit([b[0] - a[0], b[1] - a[1], 0]); s_ = np.cross(t, Z) * .075
        for k in (.42, .80): A = a + la * k / 1. + s_ - t * r.uniform(.12, .22) + Z * r.uniform(-.03, .03); B = b + lb * k + s_ + t * r.uniform(.12, .22) + Z * r.uniform(-.03, .03); pole(m, A, B, r.uniform(.034, .042)); snow_bar(m, A + Z * .034, B + Z * .034, .062, .055, over=.006)

def mailbox(m, x, y, z, yaw):
    """Red alpine letter box on a post, facing +x' = yaw."""
    n = np.array([cos(yaw), sin(yaw), 0]); f = Fr((x, y, z), n, 0.); wd = (.16, .10, .06); red = (.30, .022, .018); cbeam(m, f.p(0, -.4, -.05), f.p(0, 1.32, -.05), .10, .10, col=wd, wob=.01, up=n); cbeam(m, f.p(0, .98, -.05), f.p(0, .80, .08), .05, .05, col=wd)
    b0, b1, d0, d1, hw = 1.0, 1.24, .0, .20, .17
    P = lambda a, b, c: f.p(a, b, c); m.hexa([P(a, b, c) for c in (d0, d1) for b in (b0, b1) for a in (-hw, hw)], PAINT, 0, col=red)
    m.tris([[P(-hw, b1, d1), P(hw, b1, d1), P(0, b1 + .10, d1)], [P(hw, b1, d0), P(-hw, b1, d0), P(0, b1 + .10, d0)]], [[(0, 0), (.3, 0), (.15, .1)]] * 2, PAINT, col=red)
    for q in (-1, 1): m.hexa([P(q * a, b1 + .115 - .6 * a + o, c) for o in (0, .014) for c in ((d0 - .03, d1 + .045) if q > 0 else (d1 + .045, d0 - .03)) for a in (0, hw + .04)], IRON, 1, col=(.05, .045, .042))
    for a0, a1, b, h in ((-.11, .11, 1.175, .016),): m.hexa([P(a, y_, c) for c in (d1, d1 + .004) for y_ in (b, b + h) for a in (a0, a1)], IRON, 0, col=(.004, .004, .004)); m.hexa([P(a, y_, c) for c in (d1, d1 + .022) for y_ in (b + h, b + h + .012) for a in (a0 - .01, a1 + .01)], IRON, 0, col=(.42, .30, .12))
    m.hexa([P(a, y_, c) for c in (d1, d1 + .006) for y_ in (1.05, 1.115) for a in (-.06, .06)], IRON, 0, col=(.42, .30, .12)); surf = lambda s, v: P(s, b1 + .128 - .6 * np.abs(s), v); slab(m, surf, -hw - .03, hw + .03, d0 - .02, d1 + .035, .10, .012, .03, 5, .2)
    needles(m, [P(-.13, .97, d1 + .02), P(0, .93, d1 + .05), P(.13, .97, d1 + .02)], .05, 5200, .055, .3); bow(m, P(0, .94, d1 + .07), n, .10)

def lane_bench(m, x, y, z, yaw, L=1.45):
    """Weathered slatted bench facing yaw, thick snow on seat and back rail."""
    n = np.array([cos(yaw), sin(yaw), 0]); f = Fr((x, y, z), n, 0.); wd = np.array([.23, .135, .070])
    for q in (-1, 1):
        a = q * (L / 2 - .16); cbeam(m, f.p(a, -.2, .20), f.p(a, .43, .17), .065, .075, col=wd * .8, wob=.01, up=n); cbeam(m, f.p(a, -.2, -.24), f.p(a, .45, -.17), .065, .075, col=wd * .8, wob=.01, up=n); cbeam(m, f.p(a, .40, -.24), f.p(a, .40, .24), .06, .075, col=wd * .8); cbeam(m, f.p(a, .38, -.19), f.p(a, .93, -.31), .06, .055, col=wd * .8, up=n); cbeam(m, f.p(a, .62, -.22), f.p(a, .60, .22), .055, .05, col=wd * .85); cbeam(m, f.p(a, .42, .19), f.p(a, .60, .19), .05, .05, col=wd * .85, up=n)
    for i in range(4): cbeam(m, f.p(-L / 2, .455, -.17 + i * .118), f.p(L / 2, .455, -.17 + i * .118), .104, .034, col=wd * m.r.uniform(.8, 1.3), wob=.012)
    for i in range(3): b = .585 + i * .125; c = -.21 - .218 * (b - .38) + .02; cbeam(m, f.p(-L / 2, b, c), f.p(L / 2, b, c), .028, .098, col=wd * m.r.uniform(.8, 1.3), wob=.012, up=unit(Z - .218 * n))
    surf = lambda s_, v: f.p(s_, .470 + 0 * s_, v); slab(m, surf, -L / 2 + .02, L / 2 - .02, -.20, .235, .15, .02, .03, 21, .35); snow_bar(m, f.p(-L / 2, .885, -.30), f.p(L / 2, .885, -.30), .045, .07, over=.012)
    for q in (-1, 1): snow_bar(m, f.p(q * (L / 2 - .16), .645, -.18), f.p(q * (L / 2 - .16), .628, .23), .05, .05, over=.006)

def churn(m, x, y, z, h=.62):
    q = np.array([(.0, .150), (.02, .160), (.05, .160), (.055, .168), (.075, .168), (.08, .160), (.30, .160), (.305, .1655), (.325, .1655), (.33, .160), (.56, .160), (.565, .166), (.585, .166), (.59, .160), (.66, .150), (.74, .112), (.80, .100), (.86, .100), (.87, .118), (.90, .122), (.92, .118), (.93, .05), (.98, .03), (1., .0)]); th = np.arange(40) * 2 * pi / 40; P = np.stack([x + q[:, 1:] * np.cos(th), y + q[:, 1:] * np.sin(th), z - .05 + q[:, :1] * h / 1. * 1. + 0 * th], -1); m.grid(P, IRON, wrap=True, col=(.33, .335, .34))
    for s_ in (-1, 1): m.tube([(x + s_ * .105, y, z + .46), (x + s_ * .175, y, z + .47), (x + s_ * .185, y, z + .40), (x + s_ * .150, y, z + .34)], .010, IRON, n=8, col=(.33, .335, .34))
    m.ball((x, y, z + .53), .115, SNOW, 16, 8, (1, 1, .55))

def scan(ctx, col_, aid, res, M, keep=None):
    """Poly Haven scan at matrix M. Returns the placed objects."""
    from mathutils import Matrix
    key = f'village_ph_{aid}'; src = [me for me in bpy.data.meshes if me.get('village_ph') == aid]
    if not src:
        p = os.path.join(ctx['project'], 'downloads', 'polyhaven', aid, res, f'{aid}_{res}.blend')
        with bpy.data.libraries.load(p) as (a, b): b.objects = [n for n in a.objects if keep is None or n in keep]
        for o in b.objects:
            if o.type != 'MESH': bpy.data.objects.remove(o); continue
            me = o.data; me['village_ph'] = aid; me['loc'] = list(o.location); me.name = key + '_' + o.name; src.append(me)
            for mt in me.materials:
                if mt and not mt.name.startswith('village'): mt.name = 'village_ph_' + mt.name
            bpy.data.objects.remove(o)
    out = []
    for i, me in enumerate(src): o = bpy.data.objects.new(f'{key}_{i}', me); o.matrix_world = M @ Matrix.Translation(me['loc'] if keep is None else (0, 0, 0)); col_.objects.link(o); out.append(o)
    return out

def lane_props(ctx, top, mats, height):
    """8-12 snowed-in things along the lane edge, y 7-32, |x - lane| 2-2.9, clear of lanterns, arches, firs and door paths."""
    from mathutils import Matrix, Euler
    SL = (ctx.get('libs') or {}).get('snow'); gl = getattr(SL, 'ground', None); C = ctx['layout'].get('lane', {}).get('centreline', [[0, 0], [0, 40]]); lx = (lambda y: float(gl.lane_x(y))) if gl else (lambda y: float(np.interp(y, [c[1] for c in C], [c[0] for c in C])))
    H = lambda x, y: float(height(np.array([x]), np.array([y]))[0]); col = bpy.data.collections.new('XM_village_props'); top.children.link(col)
    def cap(obs, T, ov=None, **k):
        if SL: 
            try: SL.snow_cap(obs, thickness=T, overhang=ov, collection=col, **k)
            except Exception as e: print('village: snow_cap', type(e).__name__, e)
    def mnd(x, y, r=.4, h=.10):
        if SL: SL.mound(x, y, r, h, collection=col, seed=int(abs(x * 91 + y * 37)))
    def T(x, y, dz=0., rz=0., tilt=(0, 0), s=1.): return Matrix.Translation((x, y, H(x, y) + dz)) @ Euler((tilt[0], tilt[1], rz)).to_matrix().to_4x4() @ (Matrix.Diagonal((*s, 1)) if hasattr(s, '__len__') else Matrix.Scale(s, 4))
    m = MB(4242); spots = []; at = lambda side, d, y: (lx(y) + side * d, y)
    def mark(n, x, y): spots.append(dict(name=n, x=round(x, 2), y=round(y, 2)))
    # chopping block, axe, split logs, bucket
    x, y = at(1, 2.42, 8.25); z = H(x, y); st = scan(ctx, col, 'tree_stump_02', '2k', T(x, y, .10, .7, s=(.36, .36, .80))); cap(st, .035, .01); scan(ctx, col, 'wooden_axe_02', '2k', Matrix.Translation((x + .02, y - .03, z + .10 + .23 + .30)) @ Euler((radians(152), radians(8), radians(35))).to_matrix().to_4x4()); mnd(x + .1, y + .1, .5, .07); mark('chopping block', x, y)
    r = m.r
    for i in range(7): a = r.random() * 6.3; d = r.uniform(.34, .62); px, py = x + d * cos(a) * .6 + .05, y + d * sin(a); pz = H(px, py) + .035; b = r.random() * 3.1; L = .17; w_ = np.array([cos(b), sin(b), r.uniform(-.12, .12)]); split_log(m, (px, py, pz) - w_ * L, (px, py, pz) + w_ * L, .065)
    # sled lying on the bank
    x, y = at(-1, 2.20, 10.05); A = np.array([x, y, H(x, y) - .25]); t_ = unit([-.20, .10, 1.]); n_ = np.array([.62, -.78, 0]); n_ = unit(n_ - t_ * (n_ @ t_)); u_ = np.cross(t_, n_); sled(m, None, 0, 0, lambda a, t, o=0.: A + u_ * a + t_ * 1.02 * t - n_ * .95 * o, n_); snow_bar(m, A + t_ * 1.0 - u_ * .17 - n_ * .005, A + t_ * 1.0 + u_ * .17 - n_ * .005, .04, .05, over=.006); [snow_bar(m, A + t_ * q + t_ * .012 - u_ * .15 - n_ * .10, A + t_ * q + t_ * .012 + u_ * .15 - n_ * .10, .03, .025, over=.004) for q in (.51, .80)]; mnd(x + .03, y - .03, .36, .13); bow(m, A + t_ * .80 + n_ * .03, n_, .10); mark('sled', x, y)
    # letter box
    x, y = at(1, 2.32, 12.45); mailbox(m, x, y, H(x, y), radians(218)); mnd(x, y, .30, .10); mark('letter box', x, y)
    # spade left in the bank where the path was dug
    x, y = at(1, 2.45, 17.25); scan(ctx, col, 'rusted_spade_01', '2k', T(x, y, .38, .5, (radians(9), radians(-11)))); mnd(x, y, .22, .06); mark('spade', x, y)
    x, y = at(-1, 2.4, 12.85); scan(ctx, col, 'rusted_spade_01', '2k', T(x, y, .36, 2.2, (radians(-8), radians(10)))); mnd(x, y, .22, .06)
    # barrel and bucket
    x, y = at(-1, 2.62, 18.35); ob = scan(ctx, col, 'wine_barrel_01', '2k', T(x, y, -.10, 1.1, (radians(2), radians(-2)))); cap(ob, .10, .03); mnd(x, y, .62, .13); mark('barrel', x, y)
    x, y = at(-1, 2.12, 18.75); ob = scan(ctx, col, 'wooden_bucket_02', '2k', T(x, y, -.03, .5, (.05, .08), .62)); cap(ob, .04, .012); mark('bucket', x, y)
    # fences
    for side, d, ys in ((-1, 2.72, (19.35, 20.35)), (1, 2.66, (23.2, 24.3, 25.35)), (-1, 2.70, (31.35, 32.4, 33.4))): pts = [at(side, d + r.uniform(-.05, .05), q) for q in ys]; fence_run(m, pts, H); mark('fence', *pts[0])
    # firewood stack
    x, y = at(1, 2.98, 19.75); f = Fr((x, y, 0), (-1, -.12, 0), 1.); z = min(H(x, y - .5), H(x, y + .5), H(x - .3, y)) - .04; firewood(m, f, 0., 1.02, z + .04, .72, .40, True); mark('firewood', x, y)
    # bench
    x, y = at(-1, 2.62, 22.55); lane_bench(m, x, y, min(H(x, y), H(x + .2, y - .6), H(x + .2, y + .6)) - .05, radians(-14)); mnd(x - .25, y, .7, .10); mark('bench', x, y)
    # crate with a basket
    x, y = at(-1, 2.50, 24.35); ob = scan(ctx, col, 'wooden_crate_01', '2k', T(x, y, -.04, 1.25, (0, .03))); b = scan(ctx, col, 'wicker_basket_01', '2k', Matrix.Translation((x + .02, y - .05, H(x, y) + .30)) @ Euler((0, .03, .8)).to_matrix().to_4x4()); cap(ob + b, .045, .012); mnd(x, y, .5, .07); mark('crate', x, y)
    # milk churns
    for d, q, h in ((2.42, 27.05, .62), (2.78, 27.3, .54)): x, y = at(1, d, q); churn(m, x, y, H(x, y), h); mnd(x, y, .32, .07)
    mark('milk churns', x, y); 
    for lb in list(bpy.data.libraries):   # appended copies are local: drop the empty file references
        if 'polyhaven' in lb.filepath and not lb.users_id: bpy.data.libraries.remove(lb)
    me, nt = to_mesh(m, 'village_props', mats); col.objects.link(bpy.data.objects.new('village_props', me)); print('VILLAGE props', len(spots), nt, 'tris'); return spots

def split_log(m, A, B, R):
    A, B = np.asarray(A, float), np.asarray(B, float); T = unit(B - A); a = unit(np.cross(T, Z)); b = np.cross(T, a); t0 = m.r.random() * 6; t = t0 + np.r_[0, np.linspace(-.8, .8, 6)]; rr = R * np.r_[-.75, np.ones(6)]; rr = np.abs(rr); t[0] = t0 + pi; E = lambda C: C + (a * np.cos(t)[:, None] + b * np.sin(t)[:, None]) * rr[:, None]; P = np.stack([E(A), E(B)]); lc = (.42, .27, .145); n = 7; W = lambda q: (q + 1) % n
    for i in range(n): m.quads([[P[0, i], P[0, W(i)], P[1, W(i)], P[1, i]]], [[(0, 0), (R, 0), (R, .34), (0, .34)]], WOOD, col=(.11, .075, .05) if 0 < i < 6 else lc)
    for e in (0, 1): c2 = np.stack([np.cos(t), np.sin(t)], 1) * R * 6; m.tris(np.stack([np.broadcast_to(P[e].mean(0), (n, 3)), P[e], np.roll(P[e], -1, 0)], 1), np.stack([np.zeros((n, 2)), c2, np.roll(c2, -1, 0)], 1), CUT, col=lc)


# ------------------------------------------------------------------ chalets
LARCH, HONEY, DARK, GREY, RED = (.205, .108, .052), (.36, .200, .092), (.098, .054, .031), (.235, .182, .138), (.185, .078, .044)
WHITE, GREEN, WINE, BLUE, NAT = (.62, .60, .56), (.030, .075, .045), (.20, .022, .018), (.055, .085, .12), (.20, .11, .055)
def style(log, sh, base='stone', frame=WHITE, up='log', door_=None):
    k = np.array(log); return dict(log=log, frame=frame, trim=tuple(k * .9 + .02) if frame is not WHITE else WHITE, shutter=sh, beam=tuple(k * .72), soffit=tuple(k * 1.1), barge=tuple(k * .8), roof=(.05, .04, .034), balu=tuple(k * 1.15), base=base, up=up, door=door_ or sh, chm=STONE if base == 'stone' else PLASTER, chc=(1, 1, 1))

#            name     W    D   ground  upper  pitch  style kwargs, options
SPECS = dict(
    alma=dict(W=8.6, D=9.0, g=2.75, u=2.6, pit=27, st=style(LARCH, GREEN), T=.44, bal=1, seed=11),
    berta=dict(W=7.4, D=8.2, g=2.6, u=1.5, pit=31, st=style(HONEY, WINE), T=.40, bal=1, seed=22),
    clara=dict(W=9.6, D=9.6, g=2.8, u=2.7, pit=25, st=style(DARK, WINE, 'plaster'), T=.48, bal=2, seed=33),
    dora=dict(W=7.0, D=7.6, g=2.55, u=.9, pit=34, st=style(GREY, BLUE, 'log'), T=.42, bal=0, seed=44),
    emma=dict(W=9.0, D=8.6, g=2.7, u=2.6, pit=28, st=style(HONEY, GREEN, 'plaster', up='board'), T=.45, bal=1, seed=55),
    frieda=dict(W=8.0, D=8.8, g=2.65, u=2.0, pit=30, st=style(RED, WHITE, 'stone'), T=.42, bal=1, seed=66),
    greta=dict(W=8.4, D=8.4, g=2.7, u=2.5, pit=26, st=style(LARCH, WINE, 'plaster', up='board'), T=.5, bal=1, seed=77),
    hanna=dict(W=7.6, D=8.4, g=2.6, u=1.6, pit=32, st=style(DARK, GREEN, 'log'), T=.43, bal=1, seed=88),
)

def chalet(name, W, D, g, u, pit, st, T, bal, seed):
    m = MB(seed); r = m.r; pit = radians(pit); hf = .35; zf = hf + g; ze = zf + u; ox, of, ob = r.uniform(.95, 1.15), 1.75 if bal else 1.3, .8; tp = tan(pit); rh = .2; m.curt = r.choice([CREAM, (.74, .66, .52), (.62, .43, .20), (.50, .27, .11)])
    F = dict(F=Fr((0, D / 2, 0), (0, 1, 0), W), B=Fr((0, -D / 2, 0), (0, -1, 0), W), R=Fr((W / 2, 0, 0), (1, 0, 0), D), L=Fr((-W / 2, 0, 0), (-1, 0, 0), D)); f = F['F']; zg = ze; apex = ze + W / 2 * tp
    snap = lambda z, o: o + round((z - o) / rh) * rh
    kinds = ['tree', 'arch', '', 'star', 'arch', '', 'star', 'lamp']; r.shuffle(kinds); kinds = ['tree'] + [k for k in kinds if k != 'tree']; nk = iter(kinds * 6)
    base = st['base']; o = hf if base == 'log' else zf
    # ground floor front: door + windows
    da = W * r.choice([.5, .27, .73]) if W > 8 else W * r.choice([.26, .74]); door(m, f, da, hf, st)
    wz = snap(hf + .95, o) if base == 'log' else hf + .95; wh = 1.2
    for x in np.linspace(1.15, W - 1.15, 4 if W > 9 else 3):
        if abs(x - da) > 1.75: window(m, f, x, wz, 1.05, wh, st, next(nk), deep=.17 if base != 'log' else .12)
    # upper floor front
    up = snap(zf + .85, zf) if u > 1.8 else None
    if bal:
        n = 3 if W < 8.2 else 4; xs = np.linspace(1.25, W - 1.25, n); di = r.randrange(n)
        for i, x in enumerate(xs):
            hh = ze + (W / 2 - abs(x - W / 2)) * tp - zf
            if i == di and hh > 2.35: window(m, f, x, zf + .0, .95, 2.0, st, next(nk), shut=False, sill=False, door=True)
            elif hh > 2.25: window(m, f, x, zf + .8, .95, 1.2, st, next(nk), shut=hh > 2.3)
            elif hh > 1.75: window(m, f, x, zf + .6, .7, .8, st, next(nk), shut=False)
    else:
        for x in (W / 2 - 1., W / 2 + 1.): window(m, f, x, zf + .6, .85, 1.0, st, next(nk), shut=True)
    z2 = zf + 2.6
    if apex - z2 > 1.5: window(m, f, W / 2, z2 + .2 if bal != 2 else z2, .75, .8 if bal != 2 else 1.0, st, next(nk), shut=apex - z2 > 2.2)
    # sides and back
    for q in 'RL':
        for x in (D * .24, D * .56, D * .84):
            if r.random() < .85: window(m, F[q], x, wz, .95, 1.15, st, next(nk), deep=.17 if base != 'log' else .12)
            if u > 1.9: window(m, F[q], x, snap(zf + .8, zf), .9, 1.2, st, next(nk))
    for x in (W * .3, W * .7): window(m, F['B'], x, wz, .95, 1.15, st, 'lamp')
    half = lambda z: np.clip((apex - z) / tp, 0, W / 2)
    for q, w in F.items():
        gab = q in 'FB'
        if base == 'log': flat_wall(m, w, -1.5, hf, STONE, c=.06); log_wall(m, w, hf, zf, rh, st['log']); [bar(m, w, a0, a1, hf - .05, hf + .012, -.14, .075, WOOD, col=st['beam']) for a0, a1 in free(w, hf - .04, hf + .01, -.06, w.w + .06)]
        else: flat_wall(m, w, -1.5, zf, STONE if base == 'stone' else PLASTER); (flat_wall(m, w, -1.5, hf + .25, STONE, c=.05) if base == 'plaster' else None); bar(m, w, -.12, w.w + .12, zf - .11, zf + .11, -.02, .10, WOOD, col=st['beam'])
        flat_wall(m, w, zf if base != 'log' else hf, ze, WOOD, col=(.02, .013, .009), c=-.085)   # dark backing: no light leaks between logs
        if gab:
            z_ = ze
            while z_ < apex - .1: h1 = min(z_ + .1, apex); hw = float(half(h1)); [m.quads([w.p([a0, a1, a1, a0], [z_, z_, h1, h1], [-.085] * 4)], [[(0, 0), (1, 0), (1, 1), (0, 1)]], WOOD, col=(.02, .013, .009)) for a0, a1 in free(w, z_, h1, W / 2 - hw, W / 2 + hw)] if hw > .05 else None; z_ = h1
        if st['up'] == 'log':
            log_wall(m, w, zf + (.0 if base == 'log' else .1), ze, rh if base == 'log' else (ze - zf - .1) / round((ze - zf - .1) / rh), st['log'])
            if gab: (board_wall(m, w, ze, lambda d: apex - d * tp, np.array(st['log']) * 1.1) if r.random() < .6 else log_wall(m, w, ze, apex, rh, st['log'], half))
        else: board_wall(m, w, zf + .1, (lambda d: apex - d * tp) if gab else (lambda d: ze + .05), st['log'])
    if base == 'plaster':   # corner posts hide the plaster edge at the top floor
        pass
    if st['up'] == 'board':
        for sx in (-1, 1):
            for sy in (-1, 1): m.box(sx * W / 2 - .1, sx * W / 2 + .1, sy * D / 2 - .1, sy * D / 2 + .1, zf, ze + .02, WOOD, col=st['beam'])
    und = roof(m, W, D, ze, pit, ox, of, ob, st, T); rz = lambda a: und(abs(a - W / 2)) - .02
    if bal: e = min(.35, ox - .4); balcony(m, f, -e, W + e, zf, st, 1.15, rz)
    if bal == 2: s_ = min(2.0, half(z2 + 1.) - .3); balcony(m, f, W / 2 - s_, W / 2 + s_, z2, st, .95, rz)
    x = r.choice([-1, 1]) * W * r.uniform(.12, .2); y = -D * r.uniform(.05, .25); chimney(m, x, y, und(abs(x)) - .3, und(0) + r.uniform(.75, 1.05), st)
    # things people leave by the wall
    zs = .12; q = 'R' if r.random() < .5 else 'L'; F2 = F[q]; firewood(m, F2, D * .30, D * .30 + 2.4, zs, 1.0) if False else None
    fs = [(F['R'], 1), (F['L'], 1)]; r.shuffle(fs)
    for ff, _ in fs: firewood(m, ff, D * .36, D * .36 + 1.5, zs, .75) if r.random() < .9 else None
    bx = W * .5 if abs(da - W * .5) > 2.2 else (W * .83 if da < W * .5 else W * .17)
    if abs(bx - da) > 1.7: bench(m, f, bx, zs, 1.4)
    trees = {'alma': (1.2, 1.05), 'berta': (0, 1.45), 'clara': (1.35, 1.3), 'dora': (.95, 0), 'emma': (1.5, .8), 'frieda': (.85, 1.3), 'greta': (0, 1.6), 'hanna': (1.1, 1.2)}[name]
    for q, hh in zip((-1, 1), trees):
        if hh: pot_tree(m, f.p(da + q * (1.02 + .1 * hh), .12, .55 + .15 * hh), hh)
        else: sled(m, f, da + q * 1.22, .12)
    m.porch = (W / 2 - da, D / 2 + .75, hf + 2.0)
    if name in ('alma', 'dora', 'frieda'): skis(m, f, da + (1.5 if da < W / 2 else -1.7), zs + .1)
    m.meta = dict(W=W, D=D, ze=ze, apex=apex, of=of, ox=ox, door_a=da, hf=hf, half_w=W / 2 + ox, front=D / 2 + of, back=D / 2 + ob); return m


# ------------------------------------------------------------------ placement
def yaw_to(x, y, tx, ty): return math.atan2(-(tx - x), ty - y)   # local +Y -> target
PLACE = [  # name, x, y, aim point of the front. Spots chosen with shared/camera.py: a lane front is seen from 12-20 m ahead
    ('alma', -12., 17., -4., 14.2), ('frieda', -12., 28.7, -4., 26.), ('berta', 11.8, 22., 4., 19.2), ('emma', 12.4, 33.6, 4.4, 30.6),
    ('clara', -17.8, 42.6, 0., 33.), ('greta', 18.4, 45., 0., 34.),
    ('dora', -13.5, 73., -3., 52.), ('hanna', 14.2, 75., 4., 52.), ('greta', -20.5, 85.5, -5., 52.), ('alma', 20.3, 87., 5., 52.), ('emma', -25.5, 62., 0., 56.), ('clara', 26.5, 61., 0., 56.)]


class NT:
    def __init__(s, t): s.t = t; t.nodes.clear()
    def n(s, typ, **kw):
        nd = s.t.nodes.new(typ); ins = kw.pop('i', {})
        for k, v in kw.items(): setattr(nd, k, v)
        for k, v in ins.items(): s.set(nd.inputs[k], v)
        return nd
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        else: sock.default_value = v
    def math(s, op, a, b=0., c=0., clamp=False): return s.n('ShaderNodeMath', operation=op, use_clamp=clamp, i={0: a, 1: b, 2: c}).outputs[0]
    def mix(s, f, a, b, blend='MIX'):
        nd = s.n('ShaderNodeMix', data_type='RGBA', blend_type=blend, clamp_factor=True); s.set(nd.inputs[0], f); s.set(nd.inputs[6], a); s.set(nd.inputs[7], b); return nd.outputs[2]
    def ramp(s, f, a, b, lo=0., hi=1.): return s.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', i={0: f, 1: a, 2: b, 3: lo, 4: hi}).outputs[0]
    def noise(s, vec, scale, detail=3., rough=.55): return s.n('ShaderNodeTexNoise', i={'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]
    def hsv(s, c, h=.5, sa=1., v=1.): return s.n('ShaderNodeHueSaturation', i={'Hue': h, 'Saturation': sa, 'Value': v, 'Color': c}).outputs[0]
    def grey(s, v): return s.n('ShaderNodeCombineColor', i={0: v, 1: v, 2: v}).outputs[0]
    def link(s, a, b): s.t.links.new(a, b)

def make_materials(project, snow_mat=None):
    def img(a, k):
        p = os.path.join(project, 'downloads', 'polyhaven', a, '2k', f'{a}_{k}_2k.jpg'); nm = f'village_{a}_{k}'; im = bpy.data.images.get(nm)
        if im is None: im = bpy.data.images.load(p); im.name = nm
        if k != 'diff': im.colorspace_settings.name = 'Non-Color'
        return im
    gl = bpy.data.node_groups.get('village_glow') or bpy.data.node_groups.new('village_glow', 'ShaderNodeTree')
    if not gl.nodes: gl.interface.new_socket('Value', in_out='OUTPUT', socket_type='NodeSocketFloat'); v = gl.nodes.new('ShaderNodeValue'); v.name = 'glow'; v.outputs[0].default_value = 1.9; gl.links.new(v.outputs[0], gl.nodes.new('NodeGroupOutput').inputs[0])
    out_ = []
    for nm in MATN:
        full = f'village_{nm}_mat'; mt = bpy.data.materials.get(full) or bpy.data.materials.new(full); mt.use_nodes = True
        if nm == 'snow' and snow_mat is not None: out_.append(snow_mat); continue
        out_.append(mt); t = NT(mt.node_tree); out = t.n('ShaderNodeOutputMaterial'); bs = t.n('ShaderNodeBsdfPrincipled'); t.link(bs.outputs[0], out.inputs[0]); I = bs.inputs
        uv = t.n('ShaderNodeUVMap', uv_map='UVMap').outputs[0]; r = t.n('ShaderNodeAttribute', attribute_name='vrnd').outputs['Fac']; col = t.n('ShaderNodeAttribute', attribute_name='vcol').outputs['Color']; lit = t.n('ShaderNodeAttribute', attribute_name='vlit').outputs['Fac']; oc = t.n('ShaderNodeTexCoord').outputs['Object']; oi = t.n('ShaderNodeObjectInfo').outputs['Random']
        def tex(a, k, size): return t.n('ShaderNodeTexImage', image=img(a, k), i={'Vector': t.n('ShaderNodeMapping', i={'Vector': uv, 'Scale': (1 / size,) * 3}).outputs[0]}).outputs[0]
        def nmap(a, size, s=1.): return t.n('ShaderNodeNormalMap', uv_map='UVMap', i={'Color': tex(a, 'nor_gl', size), 'Strength': s}).outputs[0]
        def bump(h, d, s=1., nrm=None):
            b = t.n('ShaderNodeBump', i={'Height': h, 'Distance': d, 'Strength': s})
            if nrm is not None: t.set(b.inputs['Normal'], nrm)
            return b.outputs[0]
        glow = lambda: t.n('ShaderNodeGroup', node_tree=gl).outputs[0]
        if nm in ('wood', 'paint'):
            g = t.n('ShaderNodeRGBToBW', i={0: tex('rough_wood', 'diff', 1.6)}).outputs[0]; med = t.noise(oc, 1.4, 4.); fro = t.math('MULTIPLY', t.ramp(t.noise(oc, 5., 5.), .52, .72), .28)
            if nm == 'wood': c = t.mix(1., col, t.grey(t.ramp(g, .02, .42, .35, 1.75)), 'MULTIPLY'); c = t.mix(t.ramp(med, .5, .72, 0, .45), c, t.mix(1., c, (.62, .66, .72, 1), 'MULTIPLY'))
            else: c = t.mix(1., col, t.grey(t.ramp(g, .02, .35, .72, 1.12)), 'MULTIPLY'); c = t.mix(t.math('MULTIPLY', t.ramp(g, .10, .03), .5), c, (.09, .06, .04, 1))
            t.set(I['Base Color'], c); t.set(I['Roughness'], t.ramp(tex('rough_wood', 'rough', 1.6), .2, 1., .45, .85)); t.set(I['Normal'], nmap('rough_wood', 1.6, 1.2 if nm == 'wood' else .5))
        elif nm == 'cut':
            sx = t.n('ShaderNodeVectorMath', operation='LENGTH', i={0: uv}).outputs['Value']; ring = t.math('SINE', t.math('MULTIPLY', t.math('ADD', sx, t.math('MULTIPLY', t.noise(uv, 3., 2.), .12)), 85.)); c = t.mix(t.math('ADD', .35, t.math('MULTIPLY', ring, .22)), col, t.mix(1., col, (.5, .42, .36, 1), 'MULTIPLY')); c = t.mix(t.ramp(t.noise(uv, 9., 4.), .55, .7, 0, .5), c, (.10, .06, .035, 1)); t.set(I['Base Color'], c); t.set(I['Roughness'], .8)
        elif nm == 'stone':
            c = t.mix(1., t.hsv(tex('rock_wall_10', 'diff', 2.2), .5, .55, 1.25), col, 'MULTIPLY'); up = t.n('ShaderNodeSeparateXYZ', i={0: nmap('rock_wall_10', 2.2, 1.5)}).outputs[2]; dust = t.math('MULTIPLY', t.ramp(up, .30, .62), t.ramp(t.noise(oc, 2.6, 4.), .35, .6)); c = t.mix(t.math('MULTIPLY', dust, .85), c, (.74, .79, .86, 1)); t.set(I['Base Color'], c); t.set(I['Roughness'], tex('rock_wall_10', 'rough', 2.2)); t.set(I['Normal'], nmap('rock_wall_10', 2.2, 1.6))
        elif nm == 'plaster':
            g = t.n('ShaderNodeRGBToBW', i={0: tex('white_rough_plaster', 'diff', 2.4)}).outputs[0]; zc = t.n('ShaderNodeSeparateXYZ', i={0: oc}).outputs[2]; c = t.mix(1., (.58, .54, .47, 1), t.grey(t.ramp(g, .05, .6, .7, 1.12)), 'MULTIPLY'); c = t.mix(t.math('MULTIPLY', t.ramp(zc, 1.5, .2, 0, .5), t.ramp(t.noise(oc, 1.9, 5.), .35, .65)), c, (.24, .21, .17, 1)); t.set(I['Base Color'], c); t.set(I['Roughness'], .9); t.set(I['Normal'], bump(t.noise(oc, 3., 4.), .03, .6, nmap('white_rough_plaster', 2.4, 1.)))
        elif nm == 'glass':
            fu = t.n('ShaderNodeVectorMath', operation='FRACTION', i={0: uv}).outputs[0]; s = t.n('ShaderNodeSeparateXYZ', i={0: fu}); dx, dy = t.math('PINGPONG', s.outputs[0], .5), t.math('PINGPONG', s.outputs[1], .5); d = t.math('MINIMUM', dx, dy); corner = t.math('ADD', t.math('MULTIPLY', d, 1.6), t.math('MULTIPLY', t.math('ADD', dx, s.outputs[1]), .42)); n1 = t.noise(oc, 9., 5., .65); vo = t.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE', i={'Vector': oc, 'Scale': 38.}).outputs[0]
            fr = t.ramp(t.math('ADD', corner, t.math('MULTIPLY', t.math('SUBTRACT', n1, .5), .75)), .36, .12); fr = t.math('MULTIPLY', fr, t.ramp(vo, .0, .12, 1., .72)); nb = bump(t.noise(oc, 2.2, 1.), .02, .35)
            tp = t.n('ShaderNodeBsdfTransparent', i={0: (.96, .97, .95, 1)}); gs = t.n('ShaderNodeBsdfGlossy', i={'Roughness': .03, 'Normal': nb}); fn = t.n('ShaderNodeFresnel', i={'IOR': 1.5, 'Normal': nb}); m1 = t.n('ShaderNodeMixShader', i={0: t.math('MULTIPLY', fn.outputs[0], 1.6, clamp=True)}); t.link(tp.outputs[0], m1.inputs[1]); t.link(gs.outputs[0], m1.inputs[2])
            fe = t.n('ShaderNodeEmission', i={0: (1., .50, .12, 1), 1: t.math('MULTIPLY', glow(), .36)}); df = t.n('ShaderNodeBsdfDiffuse', i={0: (.8, .85, .92, 1)}); ad = t.n('ShaderNodeAddShader'); t.link(fe.outputs[0], ad.inputs[0]); t.link(df.outputs[0], ad.inputs[1]); m2 = t.n('ShaderNodeMixShader', i={0: t.math('MULTIPLY', fr, .92)}); t.link(m1.outputs[0], m2.inputs[1]); t.link(ad.outputs[0], m2.inputs[2]); t.link(m2.outputs[0], out.inputs[0])
        elif nm == 'iron': nz = t.noise(oc, 7., 5., .65); fr = t.math('MULTIPLY', t.ramp(t.noise(oc, 15., 5., .7), .52, .70), .38); t.set(I['Base Color'], t.mix(fr, t.mix(1., col, t.grey(t.ramp(nz, .25, .75, .62, 1.2)), 'MULTIPLY'), (.62, .67, .74, 1))); t.set(I['Metallic'], t.math('MULTIPLY', .75, t.math('SUBTRACT', 1., fr))); t.set(I['Roughness'], t.ramp(nz, .25, .75, .28, .62)); t.set(I['Normal'], bump(t.noise(oc, 5., 2.), .012, .35))
        elif nm == 'room':
            k = t.math('ADD', .5, t.math('MULTIPLY', t.math('FRACT', t.math('MULTIPLY', r, 17.3)), .75)); c = t.mix(1., col, t.grey(t.ramp(t.noise(t.n('ShaderNodeVectorMath', operation='MULTIPLY', i={0: oc, 1: (9., 9., 1.2)}).outputs[0], 2., 3.), .3, .7, .72, 1.2)), 'MULTIPLY')
            t.set(I['Base Color'], c); t.set(I['Roughness'], .7); t.set(I['Emission Color'], t.mix(1., c, (1., .60, .115, 1), 'MULTIPLY')); t.set(I['Emission Strength'], t.math('MULTIPLY', t.math('MULTIPLY', lit, k), t.math('MULTIPLY', glow(), 1.55)))
        elif nm == 'cloth':
            wv = t.math('ADD', .9, t.math('MULTIPLY', t.math('SINE', t.math('MULTIPLY', t.n('ShaderNodeSeparateXYZ', i={0: uv}).outputs[1], 160.)), .06)); t.set(I['Base Color'], col); t.set(I['Roughness'], .9); t.set(I['Emission Color'], t.mix(1., col, (1., .475, .115, 1), 'MULTIPLY')); t.set(I['Emission Strength'], t.math('MULTIPLY', t.math('MULTIPLY', t.math('MULTIPLY', lit, wv), t.math('ADD', .5, t.math('MULTIPLY', t.math('FRACT', t.math('MULTIPLY', r, 17.3)), .75))), t.math('MULTIPLY', glow(), .85)))
        elif nm == 'needle': t.set(I['Base Color'], col); t.set(I['Roughness'], .55)
        elif nm == 'ribbon': t.set(I['Base Color'], t.mix(t.ramp(t.noise(oc, 7., 4.), .5, .68, 0, .5), col, (.7, .74, .8, 1))); t.set(I['Roughness'], .38); t.set(I['Sheen Weight'], .4)
        elif nm in ('bulb', 'flame'):
            c = t.mix(r, (1., .47, .07, 1), (1., .57, .13, 1)); lw = t.n('ShaderNodeLayerWeight', i={0: .35}).outputs['Facing']; t.set(I['Base Color'], (.8, .7, .5, 1)); t.set(I['Roughness'], .15); t.set(I['Emission Color'], c); t.set(I['Emission Strength'], t.math('MULTIPLY', t.math('MULTIPLY', t.math('ADD', .7, t.math('MULTIPLY', r, .6)), t.ramp(lw, 0., 1., 1.25, .45)), t.math('MULTIPLY', glow(), 6.8 if nm == 'bulb' else 9.)))
        elif nm == 'snow':
            n2 = t.noise(oc, 26., 5., .6); vs = t.n('ShaderNodeTexVoronoi', i={'Vector': oc, 'Scale': 420.}); nr = t.n('ShaderNodeVectorMath', operation='SUBTRACT', i={0: vs.outputs['Color'], 1: (.5, .5, .5)}).outputs[0]; nrm = bump(t.math('ADD', t.math('MULTIPLY', n2, .6), t.math('MULTIPLY', t.noise(oc, 110., 3.), .3)), .012, .55); t.set(I['Base Color'], (.86, .895, .94, 1)); t.set(I['Roughness'], .55); t.set(I['Subsurface Weight'], .35); t.set(I['Subsurface Radius'], (1., .85, .7)); t.set(I['Subsurface Scale'], .035); t.set(I['Normal'], nrm)
            gn = t.n('ShaderNodeVectorMath', operation='NORMALIZE', i={0: t.n('ShaderNodeVectorMath', operation='ADD', i={0: nrm, 1: t.n('ShaderNodeVectorMath', operation='SCALE', i={0: nr, 'Scale': 1.5}).outputs[0]}).outputs[0]}).outputs[0]; t.set(I['Coat Weight'], t.math('MULTIPLY', t.math('GREATER_THAN', t.n('ShaderNodeSeparateColor', i={0: vs.outputs['Color']}).outputs[0], .93), .9)); t.set(I['Coat Roughness'], .12); t.set(I['Coat Normal'], gn)
        elif nm == 'ice':
            gz = t.n('ShaderNodeBsdfGlass', i={'Color': (.93, .97, 1., 1), 'Roughness': .06, 'IOR': 1.31, 'Normal': bump(t.noise(oc, 28., 3.), .006, .6)}); df = t.n('ShaderNodeBsdfDiffuse', i={0: (.72, .82, .92, 1)}); tl = t.n('ShaderNodeBsdfTranslucent', i={0: (.72, .82, .92, 1)}); a = t.n('ShaderNodeMixShader', i={0: .5}); t.link(df.outputs[0], a.inputs[1]); t.link(tl.outputs[0], a.inputs[2]); b = t.n('ShaderNodeMixShader', i={0: .24}); t.link(gz.outputs[0], b.inputs[1]); t.link(a.outputs[0], b.inputs[2]); t.link(b.outputs[0], out.inputs[0])
        mt.cycles.emission_sampling = 'NONE'
    return out_

def to_mesh(m, name, mats):
    P = np.concatenate(m.V); loops, tot, uv, mi, rn, co, li, sm = [], [], [], [], [], [], [], []
    for F, U, mt, r, c, l, s in m.F: n, k = F.shape; loops.append(F.ravel()); tot.append(np.full(n, k)); uv.append(U.reshape(-1, 2)); mi.append(np.full(n, mt)); rn.append(r); co.append(c); li.append(l.ravel()); sm.append(np.full(n, s))
    loops, tot, uv, mi, rn, co, li, sm = map(np.concatenate, (loops, tot, uv, mi, rn, co, li, sm)); old = bpy.data.meshes.get(name)
    if old: bpy.data.meshes.remove(old)
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops.astype(np.int32)); me.polygons.add(len(tot)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(tot)[:-1]].astype(np.int32)); me.polygons.foreach_set('material_index', mi.astype(np.int32)); me.polygons.foreach_set('use_smooth', sm)
    for q in mats: me.materials.append(q)
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel()); me.attributes.new('vrnd', 'FLOAT', 'FACE').data.foreach_set('value', rn); me.attributes.new('vlit', 'FLOAT', 'CORNER').data.foreach_set('value', li); me.attributes.new('vcol', 'FLOAT_COLOR', 'FACE') if False else None
    c4 = np.ones((len(loops), 4), np.float32); c4[:, :3] = np.repeat(co, tot, 0); me.attributes.new('vcol', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', c4.ravel()); me.update(calc_edges=True); return me, int((tot - 2).sum())

def skirt(meta, X, Y, rot, height, z0, seed):
    """Snow drifted against the walls, in world space, melting into the ground."""
    hw, hd = meta['W'] / 2, meta['D'] / 2; d = np.r_[-.12, .02, np.arange(.1, 2.35, .09)]; per = []; n = 60
    for (ax, ay), (bx, by), (nx, ny) in (((hw, -hd), (hw, hd), (1, 0)), ((hw, hd), (-hw, hd), (0, 1)), ((-hw, hd), (-hw, -hd), (-1, 0)), ((-hw, -hd), (hw, -hd), (0, -1))):
        for t in np.linspace(0, 1, n * 2)[:-0 or None]: per.append((ax + (bx - ax) * t, ay + (by - ay) * t, nx, ny))
        for a in (.25, .5, .75): c, s = cos(a * pi / 2), sin(a * pi / 2); per.append((bx, by, nx * c - ny * s, ny * c + nx * s))
    per = np.array(per); lx = per[:, None, 0] + per[:, None, 2] * d[None]; ly = per[:, None, 1] + per[:, None, 3] * d[None]; c, s = cos(rot), sin(rot); wx, wy = X + lx * c - ly * s, Y + lx * s + ly * c; dd = np.maximum(d, 0)[None]
    h = (.30 + .18 * vnoise(wx * .6, wy * .6, seed) + .07 * vnoise(wx * 1.7, wy * 1.7, seed + 1)) * np.exp(-(dd / .62) ** 1.4); door = hw - meta['door_a']; path = np.exp(-((lx - door) / .85) ** 4) * (ly > hd - .2); h = h * (1 - path) - .10 * path * np.exp(-(dd / 1.6) ** 4) * (dd < 2.); h += .02 * vnoise(wx * 4, wy * 4, seed + 2) * np.exp(-dd); rr_ = .85 + .55 * vnoise(wx * .55, wy * .55, seed + 7) + .4 * vnoise(wx * 2.1, wy * 2.1, seed + 8) + .16 * vnoise(wx * 7, wy * 7, seed + 9); h -= .02 + .05 * np.clip((dd - rr_) / .5, 0, 1) - .02 * np.clip((rr_ - dd) / .5, 0, 1)
    g = np.asarray(height(wx, wy), float); fl = np.minimum(g, z0 + .28); g = g + (fl - g) * np.exp(-(dd / 1.) ** 2); z = g + np.where(dd > 2.2, -.10, h); return np.stack([wx, wy, z], -1)

def purge(col):
    for c in list(col.children): purge(c)
    for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(col)

def build(ctx):
    import time; t0 = time.time(); scene = ctx['scene']; old = bpy.data.collections.get('XM_village')
    if old: purge(old)
    top = bpy.data.collections.new('XM_village'); scene.collection.children.link(top); hfun = ctx.get('height') or (lambda x, y: np.zeros(np.shape(x)))
    def height(x, y):
        try: return np.asarray(hfun(x, y), float)
        except Exception: return np.vectorize(lambda a, b: float(hfun(float(a), float(b))))(x, y)
    snow = None
    try: snow = ctx['libs']['snow'].snow_material('object')
    except Exception as e: print('village: own snow material,', type(e).__name__, e)
    mats = make_materials(ctx['project'], snow); lib, tris, chim, place = {}, 0, [], []; only = ctx.get('village_only'); LP = ctx.get('village_place') or PLACE
    for i, (nm, x, y, tx, ty) in enumerate(LP):
        if only and nm not in only: continue
        if nm not in lib: m = chalet(nm, **SPECS[nm]); me, nt = to_mesh(m, f'village_{nm}', mats); lib[nm] = (me, m); tris += nt
        me, m = lib[nm]; rot = yaw_to(x, y, tx, ty); c, s = cos(rot), sin(rot); M = m.meta; W2 = lambda a, b: (x + a * c - b * s, y + a * s + b * c)
        cx, cy = zip(*[W2(a, b) for a in (-M['W'] / 2, 0, M['W'] / 2) for b in (-M['D'] / 2, 0, M['D'] / 2)]); z = float(np.median(height(np.array(cx), np.array(cy)))) - .08
        ob = bpy.data.objects.new(f'village_{i:02d}_{nm}', me); ob.location = (x, y, z); ob.rotation_euler[2] = rot; top.objects.link(ob); k = MB(900 + i); k.grid(skirt(M, x, y, rot, height, z, i * 13 + 5), SNOW, out=Z, wrap=False); sm, _ = to_mesh(k, f'village_skirt_{i:02d}', mats); so = bpy.data.objects.new(f'village_skirt_{i:02d}', sm); top.objects.link(so)
        for a, b, h in m.chim: q = W2(a, b); chim.append(dict(pos=[round(q[0], 3), round(q[1], 3), round(h + z, 3)], radius=.22, chalet=ob.name))
        # one soft warm area light per lit front: the glow of windows, garland and eave bulbs on the snow and facade
        L = bpy.data.lights.new(f'village_front_{i:02d}', 'AREA'); L.shape = 'RECTANGLE'; L.size, L.size_y = M['W'] * .8, .5; L.color = (1., .56, .24); L.energy = (150. if y > 50 else 75.) * M['W'] / 8.5; q = W2(0, M['front'] - .15); lo = bpy.data.objects.new(L.name, L); lo.location = (*q, z + M['ze'] - .15); lo.rotation_euler = (radians(16 if y > 50 else 6), 0, rot); top.objects.link(lo); lo.visible_camera = False; lo.visible_glossy = False
        if i < 8: a, b, h = m.porch; q = W2(a, b); pl = bpy.data.lights.new(f'village_porch_{i:02d}', 'POINT'); pl.energy = 20. if i == 2 else 10.; pl.color = (1., .54, .20); pl.shadow_soft_size = .1; po = bpy.data.objects.new(pl.name, pl); po.location = (*q, z + h); top.objects.link(po); po.visible_camera = False; po.visible_glossy = False
        place.append(dict(name=ob.name, x=x, y=y, z=round(z, 3), rot=round(rot, 4), half_width=round(M['half_w'], 2), front=M['front'], back=M['back'], door=[round(float(v), 3) for v in W2(M['W'] / 2 - M['door_a'], M['D'] / 2)], door_out=[round(-s, 4), round(c, 4)], height=round(M['apex'] + .6, 2), clear_radius=round(math.hypot(M['half_w'], M['front']) * .92, 1)))
    if not only and not ctx.get('village_place'):
        try: json.dump(lane_props(ctx, top, mats, height), open(os.path.join(HERE, 'props.json'), 'w'), indent=1)
        except Exception: import traceback; print('village: Error in props'); traceback.print_exc()
    try: ctx['libs']['lights'].COUNT['village'] = len(place) + min(8, len(place))
    except Exception: pass
    if not only and not ctx.get('village_place'): json.dump(dict(units='m', note='pos = smoke start inside the chimney cap', chimneys=chim), open(os.path.join(HERE, 'chimneys.json'), 'w'), indent=1); json.dump(place, open(os.path.join(HERE, 'placement.json'), 'w'), indent=1)
    print(f'VILLAGE {len(place)} chalets, {len(lib)} designs, {tris} unique tris, snow={snow.name if snow else "own"}, {time.time() - t0:.1f}s'); return top
