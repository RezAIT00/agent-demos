"""House kit of an earlier film -> EM_lib_houses (one child collection per variant, one mesh object each).
Front door faces local +Y, origin base centre, z=0 ground, foundations go below z=0.
Tune in STYLE. Window glow strength: node group 'houses_glow' (value node 'glow')."""
import bpy, os, math, json, random
import numpy as np
from math import sin, cos, tan, radians, pi, sqrt

SLATE, DECK, TIMBER, PLASTER, STONE, BRICK, GLASS, PAINT, PLANK, IRON, ROOM, GLASSH, LEAF, BLOCK = range(14)
MATN = ["slate", "deck", "timber", "plaster", "stone", "brick", "glass", "paint", "plank", "iron", "room", "glassh", "leaf", "block"]
Z = np.array([0., 0., 1.])
def v3(*a): return np.array(a, float)
def unit(a): return a / np.linalg.norm(a)


class MB:
    """Mesh builder: quads and tris, unshared verts, metric UVs, one random value per element."""
    def __init__(s, seed, lod=1):
        s.lod = lod; s.shed = False; s.d = random.Random(seed + 999); s.walls = []; s.blocks = []; s.signs = []; s.hooks = []; s.counters = []; s.lean = None; s.dims = None; s.over = 0.
        s.q = []; s.t = []; s.r = random.Random(seed); s.np = np.random.default_rng(seed)
        s.chim = []
    def quads(s, P, UV, mat, rnd, lip=None):
        P = np.asarray(P, float); s.q.append((P, np.asarray(UV, float), mat, np.asarray(rnd, float), np.ones(P.shape[:2]) if lip is None else np.broadcast_to(lip, P.shape[:2])))
    def quad(s, a, b, c, d, mat, uv=None, rnd=None):
        if uv is None:
            w = np.linalg.norm(b - a); h = np.linalg.norm(d - a); uv = [(0, 0), (w, 0), (w, h), (0, h)]
        s.quads([[a, b, c, d]], [uv], mat, [s.d.random() if rnd is None else rnd])
    def tri(s, a, b, c, mat, uv, rnd=None):
        s.t.append((np.array([[a, b, c]], float), np.array([uv], float), mat, np.array([s.d.random() if rnd is None else rnd]), np.ones((1, 3))))
    def hexa(s, P, mat, along=2, rnd=None, uvs=1.0, front=False):
        """P: 8 corners, index = i + 2j + 4k. `along`: axis of the wood grain."""
        rnd = s.d.random() if rnd is None else rnd
        P = np.asarray(P, float); off = np.array([s.d.random() * 7, s.d.random() * 7])
        L = [np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[2] - P[0]), np.linalg.norm(P[4] - P[0])]
        if front and s.lod == 0 and max(L[0], L[1]) < .4: return
        if front and s.lod == 2 and mat in (TIMBER, STONE, BLOCK) and min(L) > .05: return s.chamfer(P, mat, along, rnd, L, off)
        F = [((0, 2, 3, 1), 1, 0), ((4, 5, 7, 6), 0, 1), ((0, 1, 5, 4), 0, 2), ((2, 6, 7, 3), 2, 0), ((0, 4, 6, 2), 2, 1), ((1, 3, 7, 5), 1, 2)]
        if front: F = F[1:2] if s.lod == 0 else F[1:]
        pp, uu = [], []
        for idx, e1, e2 in F:
            a, b = L[e1], L[e2]
            uv = np.array([(0, 0), (a, 0), (a, b), (0, b)])
            if e1 == along: uv = uv[:, ::-1]
            pp.append(P[list(idx)]); uu.append(uv * uvs + off)
        s.quads(pp, uu, mat, [rnd] * len(pp))
    def chamfer(s, P, mat, along, rnd, L, off):
        """Front-facing block with worn, chamfered edges (front = +k side)."""
        ch = min(.016 if mat == TIMBER else .022, .22 * min(L)); w = lambda: ch * s.d.uniform(.6, 1.6)
        B = P[:4]; T = P[4:]; e1 = (T[1] - T[0]) / L[0]; e2 = (T[2] - T[0]) / L[1]; e3 = (T[0] - B[0]) / L[2]
        q = [T[0] + e1 * w() + e2 * w(), T[1] - e1 * w() + e2 * w(), T[2] + e1 * w() - e2 * w(), T[3] - e1 * w() - e2 * w()]; t = [T[i] - e3 * ch for i in range(4)]
        fs = [(q[0], q[1], q[3], q[2]), (t[0], t[1], q[1], q[0]), (t[1], t[3], q[3], q[1]), (t[3], t[2], q[2], q[3]), (t[2], t[0], q[0], q[2]),
              (B[0], B[1], t[1], t[0]), (B[1], B[3], t[3], t[1]), (B[3], B[2], t[2], t[3]), (B[2], B[0], t[0], t[2])]
        uv = []
        for f_ in fs:
            f_ = np.array(f_) - T[0]; a = f_ @ e1; b = f_ @ e2 + f_ @ e3; uv.append(np.stack([b, a] if along == 0 else [a, b], 1) + off)
        s.quads(np.array(fs), uv, mat, [rnd] * 9)
    def box(s, x0, x1, y0, y1, z0, z1, mat, along=2, rnd=None):
        s.hexa([(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)], mat, along, rnd)


class Fr:
    """Wall frame: a = along wall (left to right seen from outside), b = up, c = outward."""
    def __init__(s, o, u, n): s.o = np.array(o, float); s.u = unit(np.array(u, float)); s.n = unit(np.array(n, float)); s.holes = []; s.keep = []; s.posts = []
    def p(s, a, b, c=0.): return s.o + s.u * a + Z * b + s.n * c


def bar(m, f, a0, a1, b0, b1, c0, c1, mat, along=None, rnd=None):
    if along is None: along = 0 if (a1 - a0) > (b1 - b0) else 1
    m.hexa([f.p(a, b, c) for c in (c0, c1) for b in (b0, b1) for a in (a0, a1)], mat, along, rnd, front=True)

def beam(m, f, p, q, w, c1=.045, mat=TIMBER):
    """Hand-hewn beam between 2D points on a wall."""
    p = np.array(p, float); q = np.array(q, float); d = unit(q - p); n = np.array([-d[1], d[0]])
    j = lambda: m.r.uniform(-.018, .018)
    w0, w1 = w * m.r.uniform(.88, 1.12) / 2, w * m.r.uniform(.88, 1.12) / 2
    c = c1 * m.r.uniform(.75, 1.3)
    k = [p - n * w0 + j(), q - n * w1 + j(), p + n * w0 + j(), q + n * w1 + j()]
    if m.lod < 2: return m.hexa([f.p(x[0], x[1], cc) for cc in (-.05, c) for x in k], mat, 0, front=True)
    # hero: hewn, slightly wavy beam with worn edges and pegs
    L = float(np.linalg.norm(q - p)); ns = max(1, int(L / .4)); g = m.np; t = np.linspace(0, 1, ns + 1)[:, None]; ch = .018
    lo = np.array(k[0]) * (1 - t) + np.array(k[1]) * t + n * g.normal(0, .005, (ns + 1, 1)); hi = np.array(k[2]) * (1 - t) + np.array(k[3]) * t + n * g.normal(0, .005, (ns + 1, 1)); cv = c + g.normal(0, .004, ns + 1)
    prof = [(lo, np.full(ns + 1, -.05)), (lo, cv - ch), (lo + n * ch, cv), (hi - n * ch, cv), (hi, cv - ch), (hi, np.full(ns + 1, -.05))]
    X = [f.o + f.u * a[:, :1] + Z * a[:, 1:] + f.n * cc[:, None] for a, cc in prof]; ua = np.cumsum([0, c, ch, w, ch, c]); off = g.random(2) * 7; lv = t[:, 0] * L
    qs, us = [], []
    for i in range(5):
        qs.append(np.stack([X[i][:-1], X[i][1:], X[i + 1][1:], X[i + 1][:-1]], 1)); us.append(np.stack([np.stack([np.full(ns, ua[i]), lv[:-1]], 1), np.stack([np.full(ns, ua[i]), lv[1:]], 1), np.stack([np.full(ns, ua[i + 1]), lv[1:]], 1), np.stack([np.full(ns, ua[i + 1]), lv[:-1]], 1)], 1) + off)
    rd = m.d.random(); qs = np.concatenate(qs); m.quads(qs, np.concatenate(us), mat, np.full(len(qs), rd))
    for e in (0, -1):
        E = [x[e] for x in X]; m.quads([[E[1], E[2], E[3], E[4]], [E[0], E[1], E[4], E[5]]], np.array([[(0, 0), (.1, 0), (.1, .1), (0, .1)]] * 2) + off, mat, [rd * .6] * 2)
    if L > 1. and mat == TIMBER:
        for tt in (.14 / L, 1 - .14 / L):
            for o in (-.05, .05):
                x = p + (q - p) * tt + n * o; m.hexa([f.p(x[0] + a, x[1] + b, cc) for cc in (c - .01, c + .014) for b in (-.014, .014) for a in (-.014, .014)], TIMBER, 0, .15)


def window(m, f, a, b, w, h, style, lead=TIMBER, shutters=False, arch=False, deep=False, flat=False, rd=1.35):
    """a = centre, b = sill height."""
    r = m.r; g = r.random(); t = .075
    c = .03
    a0, a1 = a - w / 2, a + w / 2
    if arch:
        n = 8; cb = b + h - w * .75; pts = [(a0, b), (a1, b)]
        arcR = [(a0 + w * cos(t_), cb + w * sin(t_)) for t_ in np.linspace(0, pi / 3, n)]
        arcL = [(a1 - w * cos(t_), cb + w * sin(t_)) for t_ in np.linspace(pi / 3, 0, n)][1:]
        pts += arcR + arcL
        ctr = (a, b + h * .4); f.keep.append((a0 - .12, a1 + .12, b - .12, cb)); nb = 6; ht = w * .866
        for i in range(nb): y0 = ht * i / nb; q = max(.08, math.sqrt(w * w - y0 * y0) - w / 2 + .12); f.keep.append((a - q, a + q, cb + y0, cb + ht * (i + 1) / nb + .03))
        for i in range(len(pts)):
            p, q = pts[i], pts[(i + 1) % len(pts)]
            m.tri(f.p(*ctr, c), f.p(*p, c), f.p(*q, c), GLASS, [ctr, p, q], g)
            beam(m, f, p, q, .19, .16, STONE)
        bar(m, f, a - .05, a + .05, b, b + h - .1, c, .06, STONE)
        return
    flat = flat or m.lod == 0; shop = style == 'shop'; g2 = g + 10 if shop else g
    dp = 0. if flat else (.19 if deep else .12)
    if not flat:
        f.holes.append((a0, a1, b, b + h)); c = -dp + .015; rm = STONE if deep else TIMBER
        for A_, B_ in (((a0, b), (a0, b + h)), ((a1, b + h), (a1, b)), ((a1, b), (a0, b)), ((a0, b + h), (a1, b + h))): m.quad(f.p(*A_, 0), f.p(*B_, 0), f.p(*B_, -dp - .02), f.p(*A_, -dp - .02), rm, rnd=.45)
        if m.lod == 2: room(m, f, a, b, w, h, g2, dp, rd, shop)
    m.quad(f.p(a0, b, c), f.p(a1, b, c), f.p(a1, b + h, c), f.p(a0, b + h, c), GLASSH if m.lod == 2 and not flat else GLASS, [(a0, b), (a1, b), (a1, b + h), (a0, b + h)], g2)
    f.keep.append((a0 - .15, a1 + .15, b - .15, b + h + .15))
    if m.lod == 2 and not flat:   # casement frame in the recess
        for x0, x1, y0, y1 in ((a0, a0 + .05, b, b + h), (a1 - .05, a1, b, b + h), (a0, a1, b, b + .05), (a0, a1, b + h - .05, b + h)): bar(m, f, x0, x1, y0, y1, c - .01, c + .045, TIMBER, rnd=.3)
    fm = STONE if deep else TIMBER
    fw = .15 if deep else .085; cc = .09 if deep else .085
    bar(m, f, a0 - fw, a0, b - .02, b + h + .02, 0, cc, fm); bar(m, f, a1, a1 + fw, b - .02, b + h + .02, 0, cc, fm)
    bar(m, f, a0 - fw - .04, a1 + fw + .04, b + h, b + h + fw, 0, cc + .02, fm)
    bar(m, f, a0 - fw - .06, a1 + fw + .06, b - fw, b, 0, cc + .08, fm)
    nm = max(1, round(w / .5))
    for i in range(1, nm): x = a0 + w * i / nm; bar(m, f, x - .03, x + .03, b, b + h, c, c + .06, TIMBER)
    if h > .95: bar(m, f, a0, a1, b + h * .62, b + h * .62 + .05, c, c + .055, TIMBER)
    if shutters:
        sw = min(w * .52, .62); rr = r.random()
        for sd in (-1, 1):
            if r.random() < .08: continue
            ang = r.uniform(.03, .35); x0 = a + sd * (w / 2 + fw); x1 = x0 + sd * sw * cos(ang); cz = .05 + sw * sin(ang)
            P = [f.p(x, y, cq + o) for o in (0, .04) for y in (b - .03, b + h + .03) for x, cq in ((x0, .05), (x1, cz))]
            if m.lod < 2: m.hexa(P, PAINT, 1, rr)
            else:
                P = np.array(P); q3 = [P[0] + (P[1] - P[0]) * t for t in (0, .32, .34, .66, .68, 1)]; up_ = P[2] - P[0]; dn_ = P[4] - P[0]
                for i in (0, 2, 4): m.hexa([o + e for e in (0 * up_, dn_ * 1.) for o in (q3[i], q3[i + 1], q3[i] + up_, q3[i + 1] + up_)], PAINT, 1, rr)
                for t_ in (.16, .78): m.hexa([o + up_ * (t_ + e) + dn_ * k for k in (1., 1.35) for e in (0, .05) for o in (P[0], P[0] + (P[1] - P[0]) * .92)], IRON, 0, .3)
    if r.random() < (.30 if m.dims else .13) and style == 'w':   # flower box
        bar(m, f, a0, a1, b - .3, b - .08, .08, .3, TIMBER)
        if m.lod == 2: [bar(m, f, x - .03, x + .03, b - .42, b - .28, 0, .26, IRON) for x in (a0 + .1, a1 - .1)]
        g_ = m.np; k = int(w * (430 if m.lod == 2 else 90 if m.lod else 14)); P = np.stack([g_.uniform(a0 - .05, a1 + .05, k), b - .1 + g_.gamma(2., .055, k), g_.uniform(.06, .36, k)], 1); leaves(m, f, P, .033 if m.lod == 2 else .05, 1.)


def leaves(m, f, P, size, flowers=0.):
    """Small leaf cards at wall coordinates P (a,b,c)."""
    g = m.np; n = len(P); C = f.o + f.u * P[:, :1] + Z * P[:, 1:2] + f.n * P[:, 2:]
    d1 = g.normal(size=(n, 3)) * .55 + f.u * g.choice([-1, 1], (n, 1)); d2 = g.normal(size=(n, 3)) * .5 + Z - f.n * .3
    sz = size * g.uniform(.6, 1.4, (n, 1)); d1 = d1 / np.linalg.norm(d1, axis=1, keepdims=True) * sz; d2 = d2 / np.linalg.norm(d2, axis=1, keepdims=True) * sz
    rn = 2. + g.random(n) * (1. if flowers else .6)
    if m.lod == 2 and flowers:   # real five-petal blossoms, turned to the light
        bl = rn > 2.79; k = int(bl.sum()); c0 = C[bl] + f.n * .03 + Z * .02; N = f.n * .8 + Z * .7 + g.normal(size=(k, 3)) * .35; N /= np.linalg.norm(N, axis=1, keepdims=True); A = np.cross(N, f.u + Z * .13); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(N, A); R_ = g.uniform(.019, .032, (k, 1)); t0 = g.random((k, 1)) * 6.28; bl_r = rn[bl]
        for i in range(5):
            D = lambda q, e: (A * np.cos(t0 + (i + q) * 1.2566) + B * np.sin(t0 + (i + q) * 1.2566)) * R_ * e
            m.quads(np.stack([c0, c0 + D(-.42, .8) + N * R_ * .2, c0 + D(0, 1.12) + N * R_ * .3, c0 + D(.42, .8) + N * R_ * .2], 1), np.tile([(0, 0), (.1, 0), (.1, .1), (0, .1)], (k, 1, 1)), LEAF, bl_r)
        C, d1, d2, sz, rn = C[~bl], d1[~bl], d2[~bl], sz[~bl], rn[~bl]; n = len(C)
    if m.lod == 2:   # folded, lobed leaf: two quads
        nr = np.cross(d1, d2); nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9; T = C + d2; B_ = C - d2 * .8; M_ = C - nr * sz * .22; uv = np.tile([(0, 0), (.1, 0), (.1, .1), (0, .1)], (n, 1, 1))
        for q in (1, -1): m.quads(np.stack([B_, C + d1 * q * .95 - d2 * .35, C + d1 * q * .55 + d2 * .35, T], 1), uv, LEAF, rn); m.quads(np.stack([B_, C + d1 * q * .5 - d2 * .1, M_ + d2 * .3, T], 1), uv, LEAF, rn)
        return
    m.quads(np.stack([C - d2, C + d1 * .8 - d2 * .2, C + d2, C - d1 * .8 - d2 * .2], 1), np.tile([(0, 0), (.1, 0), (.1, .1), (0, .1)], (n, 1, 1)), LEAF, rn)


def ivy(m, f, a, w, h, z=0., dens=300, maxa=None):
    """Climbing ivy: random-walk stems with leaves, wide at the foot, fingers at the top."""
    g = np.random.default_rng(int(a * 100 + h * 10)); pts = []; dens = dens * (1.5 if m.lod == 2 else 1. if m.lod else .12)
    for _ in range(int(w * 7)):
        x = a + g.uniform(-.5, .5) * w; y = z - .1; top = z + h * g.beta(2.2, 1.6); dr = g.normal(0, .25)
        while y < top:
            dr = dr * .85 + g.normal(0, .2); x += dr * .12; y += .12
            if maxa and not (.1 < x < maxa - .1): break
            k = g.poisson(dens / 28); pts.append(np.stack([g.normal(x, .16, k), g.normal(y, .13, k), .05 + g.gamma(1.6, .045, k)], 1))
    if pts:
        P = np.concatenate(pts); ok = np.ones(len(P), bool)
        for f2 in {id(q[0]): q[0] for q in m.walls}.values():   # openings of the wall it climbs on (another frame object, same plane)
            if f2.n @ f.n < .99 or abs((f2.o - f.o) @ f.n) > .6: continue
            s_ = (f2.o - f.o) @ f.u
            for h_ in f2.holes: e_ = .02 if h_[3] - h_[2] > 1.7 else -.08; ok &= ~((P[:, 0] > s_ + h_[0] - e_) & (P[:, 0] < s_ + h_[1] + e_) & (P[:, 1] > h_[2] - e_) & (P[:, 1] < h_[3] + e_))
        pts = [P[ok]] if ok.any() else []
    if pts: leaves(m, f, np.concatenate(pts), .062 if m.lod == 2 else .075 if m.lod else .2)


def door(m, f, a, w=1.1, h=2.1, z=0., stone=False, dbl=False):
    fm = STONE if stone else TIMBER; rr = m.r.random(); hero = m.lod == 2; rc = -.09 if m.lod else .0
    if m.lod: f.holes.append((a - w / 2, a + w / 2, z, z + h))
    f.keep.append((a - w / 2 - .2, a + w / 2 + .2, z - .6, z + h + .24))
    if hero:
        n = max(4, round(w / .21))
        for i in range(n):
            x0 = a - w / 2 + w * i / n; bar(m, f, x0 + .004, x0 + w / n - .004, z + .015, z + h, rc - .05, rc + m.d.uniform(0, .01), PAINT, 1, rr)
        for sd in ((-1, 1) if dbl else (m.r.choice([-1, 1]),)):   # strap hinges with studs, ring handle
            xh = a + sd * w / 2; ln = w * (.44 if dbl else .8)
            for k in (.38, h - .5):
                for i in range(5):
                    t0, t1 = i / 5, (i + 1) / 5; w0, w1 = .042 * (1 - .55 * t0), .042 * (1 - .55 * t1); x0, x1 = xh - sd * ln * t0, xh - sd * ln * t1
                    m.hexa([f.p(x, z + k + y, cc) for cc in (rc + .005, rc + .022) for x, y in ((x0, -w0), (x1, -w1), (x0, w0), (x1, w1))], IRON, 0, .3)
                    bar(m, f, (x0 + x1) / 2 - .011, (x0 + x1) / 2 + .011, z + k - .011, z + k + .011, rc + .02, rc + .036, IRON, rnd=.7)
                for q in (-1, 1): m.hexa([f.p(xh - sd * (ln * .98 + e * .07), z + k + q * (e * .06 + y), cc) for cc in (rc + .005, rc + .02) for y in (-.012, .012) for e in (0, 1)], IRON, 0, .3)
            xr = a + (sd * .1 if dbl else -sd * (w / 2 - .14)); zr = z + 1.02; bar(m, f, xr - .035, xr + .035, zr - .01, zr + .09, rc, rc + .02, IRON, rnd=.3)
            for i in range(10):
                t0, t1 = 2 * pi * i / 10, 2 * pi * (i + 1) / 10
                m.hexa([f.p(xr + R_ * sin(t), zr - .035 + R_ * cos(t), cc) for cc in (rc + .02, rc + .035) for R_ in (.05, .066) for t in (t0, t1)], IRON, 0, .5)
    else:
        m.r.choice([-1, 1]) if not dbl else None
        bar(m, f, a - w / 2, a + w / 2, z, z + h, rc - .03, rc + .01, PAINT, 1, rr)
        if m.lod:
            for k in (.35, 1.5): bar(m, f, a - w / 2 + .03, a + w / 2 - .03, z + k, z + k + .07, rc + .01, rc + .03, IRON)
    if dbl: bar(m, f, a - .03, a + .03, z, z + h, rc, rc + .04, TIMBER)
    bar(m, f, a - w / 2 - .2, a - w / 2 + .01, z - .3, z + h, rc - .03, .12, fm); bar(m, f, a + w / 2 - .01, a + w / 2 + .2, z - .3, z + h, rc - .03, .12, fm)
    bar(m, f, a - w / 2 - .28, a + w / 2 + .28, z + h - .01, z + h + .24, rc - .03, .16, fm)
    m.quad(f.p(a - w / 2, z, 0), f.p(a + w / 2, z, 0), f.p(a + w / 2, z, rc - .05), f.p(a - w / 2, z, rc - .05), STONE)
    bar(m, f, a - w / 2 - .3, a + w / 2 + .3, z - .9, z + .02, 0, .42, STONE); bar(m, f, a - w / 2 - .42, a + w / 2 + .42, z - 1.1, z - .15, 0, .78, STONE)


def disc(m, c, r0, r1, h, mat, n=8, rnd=None, uv0=None, lip=None):
    """Tapered round piece (bottle, candle, pot) at point c."""
    rnd = m.d.random() if rnd is None else rnd; t = np.linspace(0, 2 * pi, n + 1); d = np.stack([np.cos(t), np.sin(t), t * 0], 1); A = c + d * r0; B = c + d * r1 + Z * h
    P = np.stack([A[:-1], A[1:], B[1:], B[:-1]], 1); T = np.stack([B[:-1], B[1:], np.tile(c + Z * h, (n, 1)), np.tile(c + Z * h, (n, 1))], 1); P = np.concatenate([P, T])
    uv = np.zeros((len(P), 4, 2)) if uv0 is not None else np.tile([(0, 0), (.1, 0), (.1, .1), (0, .1)], (len(P), 1, 1)).astype(float)
    if uv0 is not None: uv[..., 0] = uv0
    m.quads(P, uv, mat, np.full(len(P), rnd), None if lip is None else np.full(P.shape[:2], lip))

def room(m, f, a, b, w, h, g, dp, depth, shop):
    """A small lit room behind the glass: boards, beams, shelves with bottles, books and pots, a candle. hlip carries the candle light."""
    r = m.d; mg = .12; x0, x1, y0, y1, c0, c1 = a - w / 2 - mg, a + w / 2 + mg, b - (.12 if not shop else .5), b + h + .25, -dp - .03, -dp - depth
    cx, cy, cc = a + r.uniform(-.25, .25) * w, b + r.uniform(.12, .3), -dp - r.uniform(.3, .55) * min(depth, 1.2); lp = f.p(cx, cy + .12, cc)
    def lit(P): d2 = ((np.asarray(P) - lp) ** 2).sum(-1); return .42 / (d2 + .16)
    def face(p, q, s_, t_, col, n=4):
        u = np.linspace(0, 1, n + 1); G = np.array([[p + (q - p) * i + (t_ - p) * j for i in u] for j in u]); P = np.stack([G[:-1, :-1], G[:-1, 1:], G[1:, 1:], G[1:, :-1]], 2).reshape(-1, 4, 3); uv = np.zeros((len(P), 4, 2)); uv[..., 0] = col
        m.quads(P, uv, ROOM, np.full(len(P), g), lit(P))
    C = lambda x, y, c: f.p(x, y, c)
    face(C(x0, y0, c1), C(x1, y0, c1), 0, C(x0, y1, c1), .05); face(C(x0, y0, c0), C(x0, y0, c1), 0, C(x0, y1, c0), .15); face(C(x1, y0, c0), C(x1, y0, c1), 0, C(x1, y1, c0), .15)
    face(C(x0, y0, c0), C(x1, y0, c0), 0, C(x0, y0, c1), .05); face(C(x0, y1, c0), C(x1, y1, c0), 0, C(x0, y1, c1), .05)
    def box(xa, xb, ya, yb, ca, cb, col):
        P = np.array([[C(x, y, c) for x, y, c in q] for q in (((xa, ya, cb), (xb, ya, cb), (xb, yb, cb), (xa, yb, cb)), ((xa, yb, ca), (xb, yb, ca), (xb, yb, cb), (xa, yb, cb)), ((xa, ya, ca), (xa, ya, cb), (xa, yb, cb), (xa, yb, ca)), ((xb, ya, ca), (xb, ya, cb), (xb, yb, cb), (xb, yb, ca)), ((xa, ya, ca), (xb, ya, ca), (xb, ya, cb), (xa, ya, cb)))])
        uv = np.zeros((5, 4, 2)); uv[..., 0] = col; m.quads(P, uv, ROOM, np.full(5, g), lit(P))
    for i in range(int((x1 - x0) / .55) + 1): x = x0 + .15 + i * .55; box(x - .06, x + .06, y1 - .14, y1, c1, c0 - .02, .12)
    def items(y, ca, cb, xa, xb, dn=1.):
        x = xa + .05
        while x < xb - .08:
            k = r.random(); col = .22 + r.random() * .74; cm = (ca + cb) / 2
            if k < .5:
                R_ = r.uniform(.025, .055); hh = r.uniform(.1, .2); p = C(x, y, cm + r.uniform(-.04, .04)); l = float(lit(p + Z * .1)); disc(m, p, R_, R_ * .95, hh * .65, ROOM, 7, g, col, l); disc(m, p + Z * hh * .65, R_ * .95, R_ * .35, hh * .2, ROOM, 7, g, col, l); disc(m, p + Z * hh * .85, R_ * .35, R_ * .4, hh * .25, ROOM, 6, g, col, l); x += R_ * 2 + r.uniform(.01, .05)
            elif k < .85:
                for _ in range(r.randint(2, 5)):
                    t = r.uniform(.022, .045)
                    if x + t > xb: break
                    box(x, x + t - .003, y, y + r.uniform(.15, .23), ca + .02, cb, .22 + r.random() * .74); x += t
            else: x += r.uniform(.05, .2)
    if depth > .8:
        for y in (b + h * .12, b + h * .45, b + h * .76): box(x0, x1, y - .03, y, c1, c1 + .24, .12); items(y, c1 + .02, c1 + .22, x0, x1)
        if r.random() < .8: box(a - w * .3, a + w * .3, b - .02, b + .02, -dp - .75, -dp - .3, .12)
    if shop: box(x0, x1, b - .05, b, c0 - .5, c0, .12); items(b, c0 - .38, c0 - .16, x0 + .12, x1 - .12)
    p = f.p(cx, b + .02, cc); disc(m, p, .03, .028, cy - b, ROOM, 7, g, .97, 2.); disc(m, p + Z * (cy - b), .012, .003, .055, ROOM, 5, g, .99, 26.)


def ibeam(m, A, B, w, mat=IRON):   # thin square rod between 3D points
    A, B = np.asarray(A, float), np.asarray(B, float); d = unit(B - A); s_ = unit(np.cross(d, Z if abs(d[2]) < .9 else v3(1, 0, 0))); t = np.cross(s_, d)
    m.hexa([P + s_ * i * w / 2 + t * j * w / 2 for P in (A, B) for j in (-1, 1) for i in (-1, 1)], mat, 2, .4)

def sign_arm(m, f, a, z):
    """Wrought-iron sign arm with a scroll brace; signs hang under it."""
    if m.lod:
        ibeam(m, f.p(a, z, 0), f.p(a, z, 1.02), .035); bar(m, f, a - .05, a + .05, z - .5, z + .08, 0, .02, IRON)
        P = [f.p(a, z - .45 + .43 * (1 - cos(t)), .02 + .72 * sin(t)) for t in np.linspace(0, pi / 2, 3 + 5 * (m.lod == 2))]
        for p, q in zip(P, P[1:]): ibeam(m, p, q, .022)
        if m.lod == 2:
            Q = [f.p(a, z + .1 + (.09 - .011 * i) * sin(i * .8), .95 + (.09 - .011 * i) * cos(i * .8)) for i in range(8)]
            for p, q in zip(Q, Q[1:]): ibeam(m, p, q, .018)
            for c in (.32, .88): ibeam(m, f.p(a, z, c), f.p(a, z - .06, c), .012)
    m.signs.append(f.p(a, z - .06, .60).tolist())

def hook(m, f, a, z, c):
    if m.lod: ibeam(m, f.p(a, z, c), f.p(a, z - .16, c), .018)
    if m.lod == 2:
        Q = [f.p(a, z - .19 - .03 * cos(t), c + .03 * sin(t)) for t in np.linspace(pi, -pi * .35, 7)]
        for p, q in zip(Q, Q[1:]): ibeam(m, p, q, .014)
    m.hooks.append(f.p(a, z - .22, c).tolist())

def bracket(m, f, a, b, j, h=.95, w=.14):
    """Carved S-curve console under a jetty (its foot on the wall below at c=-j)."""
    if m.lod == 0: return
    n = 9 if m.lod == 2 else 3; T = np.linspace(0, 1, n + 1); y = b - .2 - h * (1 - T); c = -j + .07 + (j + .0) * T ** 1.9 + .03 * np.sin(T * pi * 3.) * (1 - T * .6)
    for i in range(n): m.hexa([f.p(a + s_ * w / 2, y[i + k], cc) for cc in (0, 1) for k in (0, 1) for s_ in (-1, 1) for cc in ((-j - .03) if cc == 0 else c[i + k],)], TIMBER, 1, .35 + .1 * (i % 2 if m.lod == 2 else 0))
    if m.lod == 2:
        bar(m, f, a - w / 2 - .02, a + w / 2 + .02, y[0] - .07, y[0] + .01, -j - .03, -j + .1, TIMBER); p = f.p(a, y[0] - .1, -j + .04); disc(m, p - Z * .04, .015, .045, .07, TIMBER, 8, .3)
        for s_ in (-1, 1): m.hexa([f.p(a + s_ * (w / 2 + (.008 if k else -.01)), y[5] + yy, -j + .1 + (j * .45) * x) for k in (0, 1) for yy in (-.03, .03) for x in (0, 1)], TIMBER, 0, .1)

def slate_quad(m, Q0, Q1, P0, P1, expo=.25, sw=.27):
    """Slates on a flat trapezoid: top edge Q0-Q1, eave P0-P1."""
    Q0, Q1, P0, P1 = (np.asarray(x, float) for x in (Q0, Q1, P0, P1)); W = unit(P1 - P0); S = (P0 + P1) / 2 - (Q0 + Q1) / 2; S = unit(S - W * (S @ W)); N = np.cross(W, S); N = N if N[2] > 0 else -N; L = float((P0 - Q0) @ S)
    a0, a1, b0, b1 = 0., float((P0 - Q0) @ W), float((Q1 - Q0) @ W), float((P1 - Q0) @ W); ur = lambda v: (a0 + (a1 - a0) * min(v / L, 1), b0 + (b1 - b0) * min(v / L, 1))
    pos = lambda u, v: Q0 + W * np.asarray(u, float)[..., None] + S * np.asarray(v, float)[..., None] + N * .03
    lay_slates(m, pos, N, ur, L, expo, sw); m.quad(Q0, Q1, P1, P0, DECK, rnd=.4); m.quad(Q0 - Z * .06, Q1 - Z * .06, P1 - Z * .06, P0 - Z * .06, TIMBER, rnd=.4); m.quad(P0, P1, P1 - Z * .07, P0 - Z * .07, TIMBER, rnd=.4)

def shop_wall(m, f, w, b, h, kind, st, da):
    """Medieval shopfront: door on one side, wide leaded window, fold-down stall counter, raised shutter."""
    r = m.r; stone = kind == 's'; rect_wall(m, f, w, b, b + h, STONE if stone else PLASTER)
    if stone: m.blocks.append((f, w, b - .3, b + h - .5, 1.))
    else: m.blocks.append((f, w, b - .3, b + .62, 1.))
    dw = min(1.12, w * .23); left = da < .5; dc = .42 + dw / 2 if left else w - .42 - dw / 2
    if not stone:
        for x0, x1 in ((-.02, dc - dw / 2 - .1), (dc + dw / 2 + .1, w + .02)): x1 - x0 > .06 and bar(m, f, x0, x1, b + .6, b + .74, 0, .1, TIMBER)
    door(m, f, dc, dw, 2.12, b, stone)
    lo, hi = (dc + dw / 2 + .5, w - .42) if left else (.42, dc - dw / 2 - .5); ww = min(hi - lo, 2.7); c = (lo + hi) / 2; sill = b + .86; hh = min(1.42, h - 1.55)
    window(m, f, c, sill, ww, hh, 'shop', deep=False, rd=1.7)
    for s_ in (-1, 1):   # carved pilasters
        x = c + s_ * (ww / 2 + .17); bar(m, f, x - .1, x + .1, b, b + h - .4, -.02, .13, TIMBER); f.keep.append((x - .1, x + .1, b, b + h))
        for y0, y1, e in ((b, b + .3, .03), (sill - .12, sill, .025), (b + h - .62, b + h - .5, .03), (b + h - .5, b + h - .4, .06)): bar(m, f, x - .1 - e, x + .1 + e, y0, y1, 0, .13 + e, TIMBER)
    bar(m, f, -.06, w + .06, b + h - .4, b + h - .06, -.02, .16, TIMBER, 0); f.keep.append((0, w, b + h - .42, b + h))
    if m.lod == 2:
        n = int(w / .2); [bar(m, f, (i + .5) * w / n - .045, (i + .5) * w / n + .045, b + h - .34, b + h - .25, .15, .185, TIMBER) for i in range(n)]
    bar(m, f, c - ww / 2, c + ww / 2, b + .12, sill - .12, -.02, .03, TIMBER, 0); n = max(2, round(ww / .6))
    for i in range(n): x0 = c - ww / 2 + ww * i / n; bar(m, f, x0 + .03, x0 + ww / n - .03, b + .2, sill - .16, 0, .05, PAINT, 1, .5)   # panels under the window
    m.r.random(); cd = .56; bar(m, f, c - ww / 2 - .05, c + ww / 2 + .05, sill - .1, sill - .035, .04, .08 + cd, TIMBER, 0)
    for s_ in (-1, 1): x = c + s_ * (ww / 2 - .15); m.hexa([f.p(x + i * .04, y, cc) for y, c0, c1 in ((sill - .6, .04, .12), (sill - .1, .04, .5)) for cc in (c0, c1) for i in (-1, 1)], TIMBER, 2)
    m.counters.append((f.p(c, sill - .035, .36), ww, cd))
    top = sill + hh + .14; k = r.random()
    if k < .62:   # raised shutter on iron stays
        P = [f.p(x, top + yy + e, cc) for e in (0, .045) for yy, cc in ((0, .1), (.3, .8)) for x in (c - ww / 2, c + ww / 2)]
        if m.lod < 2: m.hexa(P, PAINT, 0, .5)
        else:   # single boards, ledges and strap hinges
            q0 = c - ww / 2; nb = max(5, round(ww / .2)); L_ = lambda t, e: (top + .3 * t + e, .1 + .7 * t)
            for i in range(nb):
                xa, xb = q0 + ww * i / nb + .004, q0 + ww * (i + 1) / nb - .004; t1 = 1. + m.d.uniform(-.03, .035); dz = m.d.uniform(-.004, .006)
                m.hexa([f.p(x, L_(t, e + dz)[0], L_(t, e)[1]) for e in (0, .032) for t in (0, t1) for x in (xa, xb)], PAINT, 1, .5 + m.d.uniform(-.16, .16))
            for t in (.16, .8): m.hexa([f.p(x, L_(tt, e)[0], L_(tt, e)[1]) for e in (-.035, .0) for tt in (t - .06, t + .06) for x in (q0 + .04, q0 + ww - .04)], TIMBER, 0)
            for x in (q0 + ww * .18, q0 + ww * .82): m.hexa([f.p(x + i * .022, L_(tt, e)[0], L_(tt, e)[1]) for e in (.036, .046) for tt in (-.05, .7) for i in (-1, 1)], IRON, 1)
        for s_ in (-1, 1): x = c + s_ * (ww / 2 - .06); m.lod and ibeam(m, f.p(x, top - .5, .1), f.p(x, top + .27, .74), .02)
    elif k < .85:   # little slated pentice
        x0, x1 = c - ww / 2 - .3, c + ww / 2 + .3; slate_quad(m, f.p(x0 + .1, top + .62, .03), f.p(x1 - .1, top + .62, .03), f.p(x0, top + .06, .85), f.p(x1, top + .06, .85))
        for x in (x0 + .15, x1 - .15): m.hexa([f.p(x + i * .04, y, cc) for y, c0, c1 in ((top - .5, 0, .08), (top + .05, 0, .75)) for cc in (c0, c1) for i in (-1, 1)], TIMBER, 2)
    return c

def gutter(m, A, B, rr=.075):
    if m.lod == 0: return
    A, B = np.asarray(A, float), np.asarray(B, float); d = unit(B - A); s_ = unit(np.cross(d, Z)); n = 6 if m.lod == 2 else 3; T = np.linspace(0, pi, n + 1); k = max(1, int(np.linalg.norm(B - A) / 1.)); X = np.linspace(0, 1, k + 1)[:, None]; C = A + (B - A) * X - Z * .02 * np.sin(X * pi * 2.3)
    for t0, t1 in zip(T, T[1:]):
        for R_ in ((rr, rr * .85) if m.lod == 2 else (rr,)): a, b = (s_ * cos(t) * R_ - Z * sin(t) * R_ for t in (t0, t1)); m.quads(np.stack([C[:-1] + a, C[1:] + a, C[1:] + b, C[:-1] + b], 1), np.tile([(0, 0), (1, 0), (1, .1), (0, .1)], (k, 1, 1)).astype(float), IRON, np.full(k, .4))
    if m.lod == 2:
        for c in C[::1]: ibeam(m, c - Z * rr, c + s_ * rr * 1.3 + Z * .03, .016); ibeam(m, c - Z * rr, c - s_ * rr * 1.3 + Z * .03, .016)

def pipe(m, pts, rr=.045):
    if m.lod == 0: return
    n = 8 if m.lod == 2 else 4; T = np.linspace(0, 2 * pi, n + 1)
    for A, B in zip(pts, pts[1:]):
        A, B = np.asarray(A, float), np.asarray(B, float); d = unit(B - A); s_ = unit(np.cross(d, v3(1, 0, 0) if abs(d[0]) < .9 else Z)); t_ = np.cross(d, s_); D = np.cos(T)[:, None] * s_ + np.sin(T)[:, None] * t_; L = np.linalg.norm(B - A)
        m.quads(np.stack([A + D[:-1] * rr, A + D[1:] * rr, B + D[1:] * rr, B + D[:-1] * rr], 1), np.tile([(0, 0), (.05, 0), (.05, L), (0, L)], (n, 1, 1)), IRON, np.full(n, .4))
        if m.lod == 2 and L > .8:
            for q in np.arange(.3, L, 1.1): c = A + d * q; m.quads(np.stack([c + D[:-1] * rr * 1.35, c + D[1:] * rr * 1.35, c + d * .07 + D[1:] * rr * 1.35, c + d * .07 + D[:-1] * rr * 1.35], 1), np.zeros((n, 4, 2)), IRON, np.full(n, .7))

def oriel(m, f, a, b, ww, h, pj=.7, cant=.38, st=PLASTER):
    """Canted bay window on a carved foot, with its own steep slated cap."""
    q = [(a - ww / 2 - cant, 0.), (a - ww / 2, pj), (a + ww / 2, pj), (a + ww / 2 + cant, 0.)]; foot = f.p(a, b - 1.15, .03); sill = b + h * .32; hh = h * .5
    for i, ((a0, c0), (a1, c1)) in enumerate(zip(q, q[1:])):
        A, B = f.p(a0, 0, c0), f.p(a1, 0, c1); A[2] = B[2] = 0; u = unit(B - A); g = Fr(A, u, np.cross(u, Z)); w = float(np.linalg.norm(B - A))
        rect_wall(m, g, w, b, b + h, st)
        for y, t in ((b + .1, .24), (sill - .1, .16), (b + h - .1, .24)): beam(m, g, (0, y), (w, y), t, .07)
        for x in (.06, w - .06): beam(m, g, (x, b), (x, b + h), .15, .06)
        window(m, g, w / 2, sill, w - .28, hh, 'o', rd=.5)
        if i == 1:
            for x0, x1 in ((.14, w / 2), (w - .14, w / 2)): beam(m, g, (x0, b + .22), (x1, sill - .2), .11, .035)
        T = [(1., 0.), (.93, .1), (.93, .16), (.62, .5), (.60, .56), (.3, .86), (.12, 1.)]
        for (s0, t0), (s1, t1) in zip(T, T[1:]):
            y0, y1 = b - 1.1 * t0, b - 1.1 * t1; P = [foot * 0 + (X - foot) * k + foot for X, k in ()]; A2 = f.p(a, 0, 0); A2[2] = 0
            pt = lambda X, k, y: v3(*(A2 + (X - A2) * k)[:2], y); m.quad(pt(A, s0, y0), pt(B, s0, y0), pt(B, s1, y1), pt(A, s1, y1), TIMBER, rnd=.35)
    E = .2; e = [(a - ww / 2 - cant - E, -.02), (a - ww / 2 - E * .5, pj + E), (a + ww / 2 + E * .5, pj + E), (a + ww / 2 + cant + E, -.02)]; t = [(a - ww * .16, 0.), (a - ww * .16, .05), (a + ww * .16, .05), (a + ww * .16, 0.)]; ht = 1.25
    for i in range(3): slate_quad(m, f.p(t[i][0], b + h + ht, t[i][1]), f.p(t[i + 1][0], b + h + ht, t[i + 1][1]), f.p(e[i][0], b + h - .02, e[i][1]), f.p(e[i + 1][0], b + h - .02, e[i + 1][1]), .2, .22)

def turret(m, cx, cy, Rr, z0, z1, hr, mat=PLASTER, n=12, tiers=(), corbel=True, front=pi / 2, spread=2.):
    """Corner turret on a corbelled foot (or stair tower from the ground) with a tall conical roof."""
    if corbel:
        T = [(1.06, 0.), (1.06, .16), (.8, .55), (.78, .65), (.45, 1.15), (.1, 1.6)]
        for (s0, t0), (s1, t1) in zip(T, T[1:]):
            for i in range(n):
                a, b = 2 * pi * i / n, 2 * pi * (i + 1) / n; P = [v3(cx + Rr * k * cos(t), cy + Rr * k * sin(t), z0 - y) for k, y, t in ((s1, t1, a), (s1, t1, b), (s0, t0, b), (s0, t0, a))]; m.quad(*P, STONE, rnd=.4)
    sd = 2 * Rr * sin(pi / n)
    for i in range(n):
        t = 2 * pi * (i + .5) / n; d = v3(cos(t), sin(t), 0); u = v3(-sin(t), cos(t), 0); f = Fr(v3(cx, cy, 0) + d * Rr * cos(pi / n) - u * sd / 2, u, d); rect_wall(m, f, sd, z0, z1, mat)
        if mat == STONE: m.blocks.append((f, sd, z0, z1, 1.))
        for k, (y, hh, ph) in enumerate(tiers):
            dt = (t - (front + ph) + pi) % (2 * pi) - pi
            if abs(dt) < spread and (mat != STONE or abs(dt) < pi / n * 1.01) and (mat == STONE or i % 2 == k % 2 or m.r.random() < .3): window(m, f, sd / 2, y, min(sd - .3, .5) if mat != STONE else min(.3, sd - .3), hh, 'plain', deep=mat == STONE, rd=.5)
        if mat == PLASTER:
            for y, tt in [(z0 + .12, .26), (z1 - .12, .26)] + [(q[0] - .15, .16) for q in tiers]: beam(m, f, (0, y), (sd, y), tt, .06)
            beam(m, f, (0, z0), (0, z1), .15, .05)
        else: bar(m, f, -.03, sd + .03, z1 - .25, z1, -.02, .1, STONE)
    cone_roof(m, cx, cy, z1 - .05, Rr + .38, hr, n=n, expo=.26, sw=.26)


def street(m, w, d, n, gable_front=True, pitch=64, jet=.32, base='s', da=.2, ori=None, tur=None, stair=None, brace='x', hip=0., dor=(), ch=(), lean=(0., .02), sides=.18, ivy_=None, h0=3.25, crown=None):
    """Tall jettied street house with a shopfront. ori=(storey, side a 0..1, width); tur=(side, radius, storeys up); stair=side."""
    m.dims = (w, d); hs = [h0, 2.85, 2.7, 2.6, 2.5][:n]; m.lean = (lean[0], lean[1]); Y = d / 2
    js = jet; stl = [(hs[0], base)] + [(h, 't') for h in hs[1:]]
    rz, top, ez = body(m, -w / 2, w / 2, -Y, Y, stl, 'y' if gable_front else 'x', radians(pitch), (js, 0, 0, 0), door_at=da, brace=brace, hip=((hip * .6, hip) if gable_front else (hip, hip)), wins=dict(F=.86, B=.4, L=sides, R=sides),
                       st=dict(shop=True, bay=1.2), shutters=.4, eave=.42, verge=.42, dormers=dor, flare=.28, sag=.2)
    fy = lambda i: Y + js * i; zb = [sum(hs[:i]) for i in range(n + 1)]; fr = lambda i: Fr((w / 2, fy(i), 0), (-1, 0, 0), (0, 1, 0)); m.over = js * (n - 1)
    f1 = fr(1); sa = .42 if da < .5 else w - .42; sign_arm(m, f1, sa, zb[1] + 1.0)
    for a in ((w * .3, w * .72) if w > 5.5 else (w * .5,)): hook(m, f1, a, zb[1] - .2, -.12)
    if ori: i, a, ow = ori; oriel(m, fr(i), w * a, zb[i] + .25, ow, hs[i] - .35)
    if tur:
        sd, Rr, up = tur; i = max(1, n - up); turret(m, sd * (w / 2 - .25), fy(n - 1) - .15, Rr, zb[i] + .1, ez + 1.1, Rr * 3.6, tiers=[(zb[k] + .95, 1.25, 0.) for k in range(i, n)] + [(ez - .05 + .1, .75, 0.)] * 0)
    if stair:
        sd = stair; tz = ez + 1.8; turret(m, sd * (w / 2 - .5), Y + .35, 1.25, -1.3, tz, 5.2, mat=STONE, n=12, corbel=False, tiers=[(1.2 + 1.55 * k, .8, -.75 + .5 * (k % 4)) for k in range(int((tz - 1.6) / 1.55))])
        f = Fr((sd * (w / 2 - .5) + .45, Y + .35 + 1.2, 0), (-1, 0, 0), (0, 1, 0))
    for x, y, up, kw in ch: ridge_ch(m, x, y, rz - (abs(x) if gable_front else abs(y)) * tan(radians(pitch)), up, **kw)
    tp = tan(radians(pitch)); cp, sp = cos(radians(pitch)), sin(radians(pitch)); e = .42; gz = ez - e * tp + .1 + .28 * cp; go = e + .28 * sp + .05
    ytop = fy(n - 1)
    if gable_front:
        for sd in (-1, 1): gutter(m, (sd * (w / 2 + go), -Y - .3, gz), (sd * (w / 2 + go), ytop + .35, gz))
        sd = -1 if da < .5 else 1; x = sd * (w / 2 - .02); pts = [(sd * (w / 2 + go), ytop + .28, gz - .06), (sd * (w / 2 + .02), ytop + .16, gz - .5)]
    else:
        gutter(m, (-w / 2 - .35, ytop + go, gz), (w / 2 + .35, ytop + go, gz)); sd = -1 if da < .5 else 1; x = sd * (w / 2 - .12); pts = [(x, ytop + go, gz - .06), (x, ytop + .16, gz - .55)]
    for i in range(n - 1, 0, -1): pts += [(x, fy(i) + .15, zb[i] + .1), (x, fy(i - 1) + .15, zb[i] - .35)]
    pipe(m, pts + [(x, Y + .15, .25), (x, Y + .36, .12)])
    F0 = faces(-w / 2, w / 2, -Y, Y)
    if ivy_: k, a, iw, ih = ivy_; ivy(m, F0[k][0] if k != 'F' else F0['F'][0], a, iw, ih, maxa=F0[k][1])
    m.r.random(); return 'street'


def rect_wall(m, f, w, b0, b1, mat, wx=None):
    """Deferred: emitted by flush() once every opening in the frame is known."""
    m.walls.append((f, lambda b: 0., lambda b: w, b0, b1, mat, m.d.random()))

def flush(m):
    for f, lo, hi, b0, b1, mat, rd in m.walls:
        st = 3. if m.lod == 0 else .8; hs = [h for h in f.holes if h[3] > b0 + .01 and h[2] < b1 - .01]
        ed = sorted({round(x, 4) for h in hs for x in h[2:] if b0 + .02 < x < b1 - .02}); B = [b0] + ed + [b1]; BB = [b0]
        for x, y in zip(B, B[1:]):
            k = max(1, int(math.ceil((y - x) / st))); BB += [x + (y - x) * (i + 1) / k for i in range(k)]
        uv = []
        for x, y in zip(BB, BB[1:]):
            mid = (x + y) / 2; hh = sorted(h[:2] for h in hs if h[2] < mid < h[3]); L0, L1, R0, R1 = lo(x), lo(y), hi(x), hi(y); segs = []; ca, cb = L0, L1
            for a0, a1 in hh:
                if a0 > max(ca, cb) + .005: segs.append((ca, cb, a0, a0))
                ca = cb = max(a1, ca)
            if R0 > ca + .001: segs.append((ca, cb, R0, max(R1, cb)))
            for a, b, c, d in segs:
                k = max(1, int(math.ceil((c - a) / st)))
                for i in range(k): t0, t1 = i / k, (i + 1) / k; uv.append([(a + (c - a) * t0, x), (a + (c - a) * t1, x), (b + (d - b) * t1, y), (b + (d - b) * t0, y)])
        if uv: uv = np.array(uv); m.quads(f.o + f.u * uv[..., :1] + Z * uv[..., 1:], uv, mat, np.full(len(uv), rd))
    if m.lod == 2:
        for f, w, b0, b1, dn in m.blocks: stone_blocks(m, f, w, b0, b1, dn)

def stone_blocks(m, f, w, b0, b1, dn=1.):
    """Real rubble courses over a stone wall; skips openings."""
    r = m.d; b = b0; ks = f.keep + [h for h in f.holes]
    while b < b1 - .08:
        hh = min(r.uniform(.17, .34) * dn, b1 - b); a = -r.uniform(0, .3)
        if b1 - b - hh < .1: hh = b1 - b
        while a < w - .02:
            l = r.uniform(.24, .68) * dn; a0, a1 = max(a, -.03), min(a + l, w + .03); a += l
            cuts = [(k[0], k[1]) for k in ks if k[2] < b + hh - .02 and k[3] > b + .02 and k[1] > a0 and k[0] < a1]
            for c0, c1 in cuts:
                if c0 - a0 > a1 - c1: a1 = min(a1, c0)
                else: a0 = max(a0, c1)
            if a1 - a0 < .07: continue
            g = .008; c = r.uniform(.012, .045); j = lambda: r.uniform(-.01, .01)
            P = [f.p(x, y, z) for z, q in ((-.03, 0), (c, 1)) for x, y in ((a0 + g + j() * q, b + g + j() * q), (a1 - g + j() * q, b + g + j() * q), (a0 + g + j() * q, b + hh - g + j() * q), (a1 - g + j() * q, b + hh - g + j() * q))]
            m.hexa(P, BLOCK, 0, r.random(), front=True)
        b += hh


def timber_wall(m, f, w, b0, h, st, door_at=None, wins=.6, shutters=.3, brace='diag'):
    r = m.r; b1 = b0 + h; T = .24
    rect_wall(m, f, w, b0, b1, PLASTER)
    n = max(2, round(w / st.get('bay', 1.35))); xs = [w * i / n for i in range(n + 1)]
    for i in range(1, n): xs[i] += r.uniform(-.09, .09)
    beam(m, f, (0, b0 + .13), (w, b0 + .13), .28, .075); beam(m, f, (0, b1 - .22), (w, b1 - .22), .26, .06)
    f.posts = list(xs)
    for i, x in enumerate(xs):
        xx = min(max(x, .13), w - .13)
        beam(m, f, (xx, b0), (xx + r.uniform(-.03, .03), b1), T * (1.2 if i in (0, n) else .92), .05)
    kinds = ['w' if r.random() < wins else 'p' for _ in range(n)]
    if n >= 3 and wins > .3: kinds[0] = kinds[-1] = 'b'
    if wins > .3 and 'w' not in kinds: kinds[n // 2] = 'w'
    if door_at is not None: kinds[min(n - 1, int(door_at * n))] = 'd'
    sill = b0 + h * .36; head = b0 + h * .80
    for i, k in enumerate(kinds):
        x0, x1 = xs[i] + .12, xs[i + 1] - .12; c = (x0 + x1) / 2
        if k == 'd': door(m, f, c, min(1.1, x1 - x0 - .3), 2.05, b0); continue
        if k == 'w':
            beam(m, f, (x0, sill - .1), (x1, sill - .1), .17)
            window(m, f, c, sill, min(x1 - x0 - .16, 1.15), head - sill, 'w', shutters=r.random() < shutters and (x1 - x0) > 1.2)
            if brace == 'x' and r.random() < .7:
                beam(m, f, (x0, b0 + .25), (x1, sill - .2), .15, .035); beam(m, f, (x0, sill - .2), (x1, b0 + .25), .15, .03)
        else:
            mid = b0 + h * r.uniform(.46, .54)
            if k == 'b':
                s = i < n / 2
                a, b = ((x0, b0 + .25), (x1, b1 - .25)) if s else ((x1, b0 + .25), (x0, b1 - .25))
                if brace == 'x': beam(m, f, (x0, b0 + .25), (x1, b1 - .25), .18, .04); beam(m, f, (x1, b0 + .25), (x0, b1 - .25), .18, .035)
                else: beam(m, f, a, b, .2, .04)
            else:
                if not st.get('shop'): beam(m, f, (x0, mid), (x1, mid), .19, .04); continue
                [r.random() for _ in range(7)]; keep_ = r.getstate(); r.seed(int(b0 * 1000) + i * 77 + int(w * 100) * 13 + (5 if f.u[1] > 0 else 0))   # own dice (old rail used 7): chimneys and mounts must not move
                q_ = r.random()
                if abs(f.u[1]) > .5 and r.random() < .32:   # extra side window
                    beam(m, f, (x0, sill - .1), (x1, sill - .1), .17); window(m, f, c, sill, min(x1 - x0 - .16, 1.15), head - sill, 'w', shutters=r.random() < .35 and (x1 - x0) > 1.2)
                    if r.random() < .5: beam(m, f, (x0, b0 + .25), (x1, sill - .2), .15, .035); beam(m, f, (x0, sill - .2), (x1, b0 + .25), .15, .03)
                elif q_ < .3: beam(m, f, (x0, b0 + .25), (x1, b1 - .25), .19, .04)   # long brace
                elif q_ < .5: beam(m, f, (x0, mid), (x1, mid), .19, .04); beam(m, f, (x0, b0 + .25), (x1, mid - .1), .15, .035); beam(m, f, (x1, b0 + .25), (x0, mid - .1), .15, .03)   # St Andrew's cross
                elif q_ < .68: beam(m, f, (x1, b0 + .25), (x0, b1 - .25), .19, .04)
                else: beam(m, f, (x0, mid), (x1, mid), .19, .04)
                r.setstate(keep_)


def stone_wall(m, f, w, b0, h, st, door_at=None, wins=.6, shutters=.3, arch=False, mat=STONE, dbl=False, big=1.0):
    r = m.r; b1 = b0 + h
    rect_wall(m, f, w, b0, b1, mat)
    if mat == STONE: m.blocks.append((f, w, b0 - .3, b1, 1.))
    b = b0 + .02
    while b < b1 - .3:       # quoins
        hh = r.uniform(.3, .42); l1, l2 = r.uniform(.3, .62), r.uniform(.3, .62)
        bar(m, f, -.04, l1, b, min(b + hh, b1), -.05, .045, STONE); bar(m, f, w - l2, w + .04, b, min(b + hh, b1), -.05, .045, STONE)
        b += hh + .02
    n = max(1, round(w / 2.4)); di = None
    if door_at is not None:
        di = door_at * w; door(m, f, di, 1.25 if not dbl else 2.2, 2.15 if not dbl else 2.7, b0, True, dbl)
    for i in range(n):
        c = w * (i + .5) / n + r.uniform(-.15, .15)
        if di is not None and abs(c - di) < (1.5 if not dbl else 2.1): continue
        if r.random() < wins:
            window(m, f, c, b0 + h * .36, .85 * big, h * .42 * min(big, 1.15), 'plain', shutters=r.random() < shutters, deep=True, arch=arch)


def gable(m, f, w, b0, pitch, st, cut=None, mat=PLASTER, win=True, arch=False):
    """Triangular gable wall. cut = height above b0 where a half-hip starts."""
    H = w / 2 * tan(pitch); hh = H if cut is None else min(cut, H)
    top = (H - hh) / tan(pitch)
    P = [(0, b0), (w, b0), (w / 2 + top, b0 + hh), (w / 2 - top, b0 + hh)]
    hw = lambda b: (H - (b - b0)) / tan(pitch)
    m.walls.append((f, lambda b: w / 2 - hw(b), lambda b: w / 2 + hw(b), b0, b0 + hh, mat, m.d.random()))
    c = w / 2
    if mat == PLASTER:
        beam(m, f, (0, b0 + .13), (w, b0 + .13), .28, .08)
        for s in (-1, 1): beam(m, f, (c + s * (w / 2 - .24), b0), (c + s * max(top - .05, 0), b0 + hh - .22), .24, .07)
        lv = [b0 + 2.35] if H < 6 else [b0 + 2.35, b0 + 4.6]
        prev = b0
        for k, l in enumerate(lv + [b0 + hh]):
            if l < b0 + hh - .3: beam(m, f, (c - hw(l) + .1, l), (c + hw(l) - .1, l), .22, .06)
            hh2 = min(l, b0 + hh - .2); wtop = hw(hh2)
            nst = max(0, int(hw(prev) / 1.25))
            for i in range(-nst, nst + 1):
                x = i * 1.15 + .575
                if abs(x) > hw(prev) - .35: continue
                t = min(hh2, b0 + H - (abs(x) + .1) * tan(pitch)); beam(m, f, (c + x, prev + .1), (c + x, t), .19, .045)
            if k == 0 and nst > 1 and not (win and w > 10):
                for s in (-1, 1): beam(m, f, (c + s * (hw(prev) - .5), prev + .2), (c + s * 1.7, min(l, hh2) - .1), .18, .035)
            prev = l
        if win:
            window(m, f, c, b0 + .75, .85, 1.15, 'g', shutters=m.r.random() < .4 and w > 6)
            if w > 10:
                for q in (-3.45, -1.15, 1.15, 3.45): window(m, f, c + q, b0 + .75, .8, 1.15, 'g')
                for q in (-1.15, 1.15): window(m, f, c + q, b0 + 3.0, .7, .95, 'g')
            if len(lv) > 1 and hh > 4: window(m, f, c, b0 + 3.0, .7, .9, 'g')
    elif win:
        window(m, f, c, b0 + H * .18, .8 if not arch else 1.3, 1.2 if not arch else 3.2, 'plain', deep=True, arch=arch)


def lay_slates(m, pos, nrm, ur, L, expo=.31, sw=.36, seed_u=0., thick=.036, vstart=0.):
    """pos(u,v)->(n,3) vectorised; ur(v)->(u0,u1). Lays every slate as its own piece."""
    if m.lod == 0: expo = max(L / 9, expo * 2.); sw = 2.2
    g = m.np; rows = max(2, int(math.ceil((L - vstart) / expo)))
    allu0, allu1, allv = [], [], []
    for j in range(rows):
        v = vstart + j * expo; a, b = ur(min(v + expo, L))
        if b - a < .06: continue
        w = g.uniform(.6, 1.4, int((b - a) / (sw * .6)) + 3) * sw; e = a - g.uniform(0, sw) + np.cumsum(w); e = np.concatenate([[a - sw], e])
        u0 = np.clip(e[:-1], a, b); u1 = np.clip(e[1:], a, b); k = u1 - u0 > .03
        allu0.append(u0[k]); allu1.append(u1[k]); allv.append(np.full(k.sum(), v))
    u0 = np.concatenate(allu0) + .011; u1 = np.concatenate(allu1) - .011; vt = np.concatenate(allv); n = len(u0)
    vb = np.minimum(vt + expo * 1.22, L + .06) + g.normal(0, .014, n) + .012 * np.sin(u0 * .9 + vt * 3.); slip = g.random(n) < .03; vb[slip] += g.uniform(.05, .2, slip.sum())
    lift = .055 + g.gamma(1.5, .011, n); tw = g.normal(0, .009, n); sk = g.normal(0, .012, n); sk[slip] += g.normal(0, .035, slip.sum())   # slipped ones hang askew
    N = np.asarray(nrm)
    ut = np.array([ur(max(v, .001)) for v in vt]); t0 = np.clip(u0, ut[:, 0], ut[:, 1]); t1 = np.clip(u1, ut[:, 0], ut[:, 1])
    A = pos(t0, vt) + N * .006; B = pos(t1, vt) + N * .006
    C = pos(u1, vb + sk) + N * (lift + tw)[:, None]; D = pos(u0, vb - sk) + N * (lift - tw)[:, None]
    C2 = C - N * thick; D2 = D - N * thick; A2 = A - N * thick; B2 = B - N * thick
    keep = g.random(n) > .003; rows_ = g.random(rows + 2); r = np.clip(.62 * g.random(n) + .38 * rows_[np.round((vt - vstart) / expo).astype(int)], 0, 1)   # tone varies by row and by slate
    uv = np.stack([np.stack([u0 * 0, vt * 0], 1), np.stack([u1 - u0, vt * 0], 1), np.stack([u1 - u0, vb - vt], 1), np.stack([u0 * 0, vb - vt], 1)], 1)
    uv = uv + np.stack([u0, -vt], 1)[:, None] * np.array([1, 1]) + (g.random((n, 1, 2)) * 3)
    for q, lp in (((A, D, C, B), (0, 1, 1, 0)), ((D, D2, C2, C), (.3,) * 4), ((A, A2, D2, D), (.2,) * 4), ((B, C, C2, B2), (.2,) * 4))[:4 if m.lod else 1]:
        m.quads(np.stack(q, 1)[keep], uv[keep], SLATE, r[keep], np.array(lp, float))


def roof(m, x0, x1, y0, y1, ez, axis, pitch, eave=.45, verge=.35, hip=(0, 0), hp=None, sag=.17, flare=.16, expo=.31, sw=.36, ridge=True, sides=(1, 1)):
    """axis 'x' or 'y' = ridge direction. hip = horizontal ridge inset at each end measured from the wall (0 = gable)."""
    if axis == 'y':
        O = v3((x0 + x1) / 2, y0, 0); U = v3(0, 1, 0); W = v3(1, 0, 0); ln = y1 - y0; half = (x1 - x0) / 2
    else:
        O = v3(x0, (y0 + y1) / 2, 0); U = v3(1, 0, 0); W = v3(0, -1, 0); ln = x1 - x0; half = (y1 - y0) / 2
    tp = tan(pitch); rise = half * tp; rz = ez + rise; L = (half + eave) / cos(pitch); hp = hp or radians(62)
    ph = m.r.uniform(0, 9); a1, a2 = m.r.uniform(.4, .8), m.r.uniform(1.1, 1.9); nz = .021 if sag else 0
    def zoff(u, v):
        t = np.clip(u / ln, 0, 1); s = -sag * 4 * t * (1 - t) * (1 - np.clip(v / L, 0, 1)) * 1.0
        return s + nz * (np.sin(a1 * u + ph + .5 * v) + .7 * np.sin(a2 * u - ph + 1.3 * v))
    hs = []
    for i in (0, 1):
        I = hip[i]
        if I: run = I + eave; drop = min(run * tan(hp), rise + eave * tp); hs.append((I, run, drop))
        else: hs.append(None)
    def ur(v):
        d = v * sin(pitch); a, b = -verge, ln + verge
        if hs[0] and d < hs[0][2]: a = hs[0][0] - hs[0][1] * d / hs[0][2]
        elif hs[0]: a = -eave if hs[0][2] >= rise else -verge
        if hs[1] and d < hs[1][2]: b = ln - hs[1][0] + hs[1][1] * d / hs[1][2]
        elif hs[1]: b = ln + (eave if hs[1][2] >= rise else verge)
        return a, b
    fl = lambda v: flare * np.clip((np.asarray(v) / L - .72) / .28, 0, 1.3) ** 2
    def deck(pos, ur, L, N, th=.1):
        nv = max(3, int(L / 1.1)); vs = np.linspace(0, L, nv + 1)
        for i in range(nv):
            a0, b0 = ur(vs[i] + 1e-3); a1_, b1_ = ur(vs[i + 1] - 1e-3); nu = max(1, int((b1_ - a1_) / 1.3))
            t = np.linspace(0, 1, nu + 1)
            up = pos(a0 + (b0 - a0) * t, np.full(nu + 1, vs[i])) - N * .02; dn = pos(a1_ + (b1_ - a1_) * t, np.full(nu + 1, vs[i + 1])) - N * .02
            P = np.stack([up[:-1], dn[:-1], dn[1:], up[1:]], 1); uv = np.zeros((nu, 4, 2)); uv[:, 1:3, 1] = 1; uv[:, 2:, 0] = 1
            m.quads(P, uv, DECK, [.5] * nu); m.quads((P - N * th)[:, ::-1], uv, DECK, [.3] * nu)
            for e, o in ((0, 1), (1, -1)):   # edge boards
                A = (up[0], dn[0]) if e == 0 else (up[-1], dn[-1])
                bo = -Z * .2; m.quads([[A[0] + N * .05, A[1] + N * .05, A[1] + bo, A[0] + bo]], [[(0, 0), (0, 1), (.2, 1), (.2, 0)]], TIMBER, [.4])
        m.quads(np.stack([dn[:-1], dn[:-1] - N * th, dn[1:] - N * th, dn[1:]], 1), uv, TIMBER, [.4] * nu)
    for sd, on in zip((-1, 1), sides):
        if not on: continue
        S = W * sd * cos(pitch) - Z * sin(pitch); N = W * sd * sin(pitch) + Z * cos(pitch); R0 = O + Z * (rz + .15)
        def pos(u, v, S=S, N=N):
            u = np.asarray(u, float); v = np.asarray(v, float)
            return R0 + U * u[..., None] + S * v[..., None] + Z * zoff(u, v)[..., None] + N * fl(v)[..., None]
        deck(pos, ur, L, N); lay_slates(m, pos, N, ur, L, expo, sw)
    for i in (0, 1):
        if not hs[i]: continue
        I, run, drop = hs[i]; sg = -1 if i == 0 else 1
        ap = O + U * (I if i == 0 else ln - I) + Z * (rz + .15); hyp = sqrt(run * run + drop * drop)
        S = (U * sg * run - Z * drop) / hyp; N = unit(U * sg * drop + Z * run); hw = drop / tp
        def pos(u, v, S=S, N=N, ap=ap):
            u = np.asarray(u, float); v = np.asarray(v, float)
            return ap + W * u[..., None] + S * v[..., None] + N * (fl(v) if drop >= rise else 0 * v)[..., None]
        urh = lambda v, hw=hw, hyp=hyp: (-hw * min(v / hyp, 1), hw * min(v / hyp, 1))
        deck(pos, urh, hyp, N); lay_slates(m, pos, N, urh, hyp, expo, sw)
        for s2 in (-1, 1):  # hip tiles
            nt = max(3, int(hyp / (.42 if m.lod else 2.)))
            for k in range(nt):
                p0, p1 = (pos(np.array([s2 * hw * (k + d) / nt]), np.array([hyp * (k + d) / nt]))[0] for d in (0, 1.12))
                d_ = unit(p1 - p0); sd_ = unit(np.cross(d_, Z)); up = unit(np.cross(sd_, d_)); w_ = .11
                m.hexa([p + sd_ * x * (.55 if h > .05 else 1) + up * (h + .03 * q) for h in (-.03, .085) for q, p in ((0, p0), (1, p1)) for x in (-w_, w_)], SLATE, 1, m.d.random())
    if ridge:
        a = hip[0] if hs[0] else -verge - .02; b = ln - hip[1] if hs[1] else ln + verge + .02
        nt = max(1, int((b - a) / (.42 if m.lod else 2.5))); xs = np.linspace(a, b, nt + 1)
        for k in range(nt):
            z = [float(zoff(np.array([xs[k + d]]), np.array([0.]))[0]) for d in (0, 1)]; j = m.d.uniform(-.03, .04)
            if m.d.random() < .035 and m.lod: continue
            P = [O + U * (xs[k + d] + (.03 if d else 0)) + W * x + Z * (rz + .09 + z[d] + hz + j + .02 * d) for (hz) in (0,) for _ in (0,) for d in (0, 1) for x in (0,)]
            q0, q1 = P; ww = .19
            low = -ww * tp * .72
            pr = m.d.random()
            for s2 in (-1, 1):
                a_, b_ = q0 + Z * .17, q1 + Z * .17
                c_, d_ = q1 + W * s2 * ww + Z * (.13 + low), q0 + W * s2 * ww + Z * (.13 + low)
                m.quad(a_, b_, c_, d_, SLATE, rnd=pr)
            m.tri(q0 + Z * .17, q0 + W * ww + Z * (.13 + low), q0 - W * ww + Z * (.13 + low), SLATE, [(0, 0), (.1, .1), (0, .1)], pr)
    return rz


def cone_roof(m, cx, cy, z, r, h, n=14, expo=.31, sw=.3, finial=True):
    for i in range(n):
        t0, t1 = 2 * pi * i / n, 2 * pi * (i + 1) / n; tm = (t0 + t1) / 2; hw = r * tan(pi / n); L = sqrt(r * r + h * h)
        W = v3(-sin(tm), cos(tm), 0); D = v3(cos(tm), sin(tm), 0); S = (D * r - Z * h) / L; N = unit(D * h + Z * r); ap = v3(cx, cy, z + h)
        fl = lambda v: .2 * np.clip((np.asarray(v) / L - .75) / .25, 0, 1.3) ** 2
        def pos(u, v): return ap + W * np.asarray(u)[..., None] + S * np.asarray(v)[..., None] + N * fl(v)[..., None]
        ur = lambda v: (-hw * min(v / L, 1) * 1.02, hw * min(v / L, 1) * 1.02)
        lay_slates(m, pos, N, ur, L, expo, sw, vstart=.25)
        e0, e1 = ap + S * L - W * hw, ap + S * L + W * hw
        m.tri(ap - N * .02, e0 - N * .02, e1 - N * .02, DECK, [(0, 1), (0, 0), (1, 0)]); m.tri(v3(cx, cy, z - .05), e1 - N * .1, e0 - N * .1, DECK, [(0, 1), (0, 0), (1, 0)])
    if finial: spike(m, cx, cy, z + h - .25, 1.3)

def spike(m, x, y, z, h):
    m.hexa([(x + a * (.09 if k == 0 else .015), y + b * (.09 if k == 0 else .015), z + k * h) for k in (0, 1) for b in (-1, 1) for a in (-1, 1)], DECK, 2, .1)
    m.box(x - .13, x + .13, y - .13, y + .13, z + h * .4, z + h * .4 + .2, DECK, rnd=.1)

def cyl_wall(m, cx, cy, r, z0, z1, n=14, mat=STONE):
    for i in range(n):
        t0, t1 = 2 * pi * i / n, 2 * pi * (i + 1) / n
        a, b = v3(cx + r * cos(t0), cy + r * sin(t0), 0), v3(cx + r * cos(t1), cy + r * sin(t1), 0); u0, u1 = t0 * r, t1 * r
        m.quad(a + Z * z0, b + Z * z0, b + Z * z1, a + Z * z1, mat, [(u0, z0), (u1, z0), (u1, z1), (u0, z1)], .5)


def chimney(m, x, y, z0, z1, w=.8, d=.65, mat=BRICK, pots=2):
    r = m.r; n = max(3, int((z1 - z0) / 1.1)); px, py = 0., 0.; lx, ly = r.choice([-1, 1]) * r.uniform(.03, .085), r.uniform(-.06, .06)
    rings = []
    for i in range(n + 1):
        t = i / n; s = 1.12 - .2 * t
        rings.append((x + px, y + py, z0 + (z1 - z0) * t, w / 2 * s, d / 2 * s)); px += lx + r.uniform(-.06, .06); py += ly + r.uniform(-.06, .06)
    for (xa, ya, za, wa, da), (xb, yb, zb, wb, db) in zip(rings, rings[1:]):
        A = [v3(xa + i * wa, ya + j * da, za) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; B = [v3(xb + i * wb, yb + j * db, zb) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for k in range(4):
            l = (k + 1) % 4; ww = np.linalg.norm(A[l] - A[k]); m.quad(A[k], A[l], B[l], B[k], mat, [(k, za), (k + ww, za), (k + ww, zb), (k, zb)], .5)
    xt, yt, zt, wt, dt = rings[-1]
    m.box(xt - wt - .06, xt + wt + .06, yt - dt - .06, yt + dt + .06, zt - .32, zt - .18, mat, 0, .5)
    m.box(xt - wt - .12, xt + wt + .12, yt - dt - .12, yt + dt + .12, zt - .02, zt + .11, STONE, 0)
    top = zt + .11; pots = pots if r.random() < .45 else r.choice([1, 2, 3])
    if r.random() < .28:   # stone hood on four posts
        pots = 0; hh = r.uniform(.35, .5)
        for i in (-1, 1):
            for j in (-1, 1): m.box(xt + i * wt * .8 - .07, xt + i * wt * .8 + .07, yt + j * dt * .8 - .07, yt + j * dt * .8 + .07, top, top + hh, STONE)
        for q in (-1, 1): m.hexa([(xt + (i * (wt + .16)), yt + q * jj, top + hh + zz + kk) for kk in (0, .06) for jj, zz in ((dt + .16, 0), (-.02, .34)) for i in (-1, 1)], STONE, 0)
        m.chim.append([xt, yt, top + hh * .6])
    for i in range(pots):
        cx = xt + (i - (pots - 1) / 2) * wt * 2 / max(pots, 1); R = .13; hh = r.uniform(.35, .6)
        for k in range(8):
            a, b = 2 * pi * k / 8, 2 * pi * (k + 1) / 8
            P = [v3(cx + R * q * cos(t), yt + R * q * sin(t), top + z) for q, z, t in ((1.1, 0, a), (1.1, 0, b), (.85, hh, b), (.85, hh, a))]; m.quad(*P, BRICK, rnd=.9)
        m.chim.append([cx, yt, top + hh])
    m.box(xt - wt * .6, xt + wt * .6, yt - dt * .6, yt + dt * .6, top - .02, top + .015, DECK, rnd=.0)


def dormer(m, axis, side, u, half, ez, pitch, cx, cy, w=1.35, h=1.25, back=.55, st=None, wallmat=PLASTER):
    """On a roof with the given ridge axis; u = position along ridge (world coord); side -1/+1; back = inset of front from wall line."""
    shed = m.shed
    if shed: h *= .86
    tp = tan(pitch); rise = half * tp; fd = half - back; zb = ez + back * tp - .1; zt = zb + h + .1
    dp = radians(52); inner = max(0., (ez + rise - (zt + w / 2 * tan(dp))) / tp)
    if axis == 'y': n = v3(side, 0, 0); o = v3(cx, u, 0)
    else: n = v3(0, side, 0); o = v3(u, cy, 0)
    uu = np.cross(Z, n); fo = o + n * fd - uu * w / 2
    f = Fr(fo, uu, n); rect_wall(m, f, w, zb, zt, wallmat)
    window(m, f, w / 2, zb + .28, w - .5, h - .32, 'plain', rd=.6)
    for a in (.09, w - .09): beam(m, f, (a, zb), (a, zt), .18, .06)
    if shed:   # one slope facing the same way as the main roof: seen from above it takes the same light (a gabled one turns into a black square)
        beam(m, f, (0, zt), (w, zt), .16, .07); [m.r.random() for _ in range(3)]   # 3 = what the gabled roof draws
        ta = tan(radians(27)); sl = min(h / (tp - ta), fd - .15)
        for a, k in ((0, 1), (w, -1)):
            p0, p1, p2 = f.p(a, zb), f.p(a, zt), f.p(a, zt + sl * ta, -sl); q = [(0, zb), (0, zt), (sl, zt + sl * ta)]
            if k == 1: m.tri(p0, p1, p2, PLANK, q)
            else: m.tri(p0, p2, p1, PLANK, [q[0], q[2], q[1]])
        s1 = sl + .12; e = .24; slate_quad(m, f.p(-.14, zt + .1 + s1 * ta, -s1), f.p(w + .14, zt + .1 + s1 * ta, -s1), f.p(-.14, zt + .1 - e * ta, e), f.p(w + .14, zt + .1 - e * ta, e))
        return
    m.tri(f.p(0, zt), f.p(w, zt), f.p(w / 2, zt + w / 2 * tan(dp)), wallmat, [(0, 0), (w, 0), (w / 2, w / 2)]); beam(m, f, (0, zt), (w, zt), .16, .07)
    dd = fd - inner + .3
    for a, s in ((0, 1), (w, -1)):
        p0 = f.p(a, 0); m.quad(p0 + Z * zb, p0 + Z * zt, p0 - n * dd + Z * zt, p0 - n * dd + Z * zb, SLATE if wallmat == SLATE else PLANK)
    c = o + n * (fd - dd / 2)
    if axis == 'y': roof(m, c[0] - dd / 2, c[0] + dd / 2, u - w / 2, u + w / 2, zt, 'x', dp, .2, .2 if 1 else 0, sag=.02, flare=.05, expo=.23, sw=.26)
    else: roof(m, u - w / 2, u + w / 2, c[1] - dd / 2, c[1] + dd / 2, zt, 'y', dp, .2, .2, sag=.02, flare=.05, expo=.23, sw=.26)


def faces(x0, x1, y0, y1):
    return {'F': (Fr((x1, y1, 0), (-1, 0, 0), (0, 1, 0)), x1 - x0), 'B': (Fr((x0, y0, 0), (1, 0, 0), (0, -1, 0)), x1 - x0),
            'R': (Fr((x1, y0, 0), (0, 1, 0), (1, 0, 0)), y1 - y0), 'L': (Fr((x0, y1, 0), (0, -1, 0), (-1, 0, 0)), y1 - y0)}


def body(m, x0, x1, y0, y1, storeys, axis, pitch, jet=(0, 0, 0, 0), door='F', door_at=.5, hip=(0, 0), hp=None, z=0., wins=None, st=None, found=1.4,
         eave=.45, verge=.35, sag=.18, brace='diag', shutters=.3, gmat=None, gwin=True, dormers=(), skip='', sides=(1, 1), flare=.16, arch=False, big=1., dbl=False):
    """storeys: list of (height, 's'|'t'|'p'). jet = jetty per upper floor (F,B,R,L). Returns (ridge z, top rect, eave z)."""
    st = st or {}; W = {'F': .72, 'B': .5, 'R': .42, 'L': .42}
    if wins: W.update(wins)
    F = faces(x0, x1, y0, y1)
    for k, (f, w) in F.items():
        rect_wall(m, f, w, z - found, z, STONE)
        if storeys[0][1] != 's': bar(m, f, -.09, w + .09, z - found, z, -.02, .09, STONE, rnd=.5)
    b = z; F_ = F
    for i, (h, kind) in enumerate(storeys):
        if i and any(jet):
            ox = (x0, x1, y0, y1); y1 += jet[0]; y0 -= jet[1]; x1 += jet[2]; x0 -= jet[3]
            m.quad(v3(x0, y0, b), v3(x0, y1, b), v3(x1, y1, b), v3(x1, y0, b), DECK)
            Fp = F; F = faces(x0, x1, y0, y1)
            for k, j in zip('FBRL', jet):
                if j > .1:
                    f, w = F[k]; nj = int(w / .62)
                    for q in range(nj + 1):
                        a = .1 + (w - .2) * q / nj; bar(m, f, a - .08, a + .08, b - .2, b + .01, -j - .1, .05, TIMBER, 2)
                    for a in ((.12, w * .5, w - .12) if w < 5 else (.12, w * .33, w * .67, w - .12)):
                        hs_ = sorted(q_[:2] for q_ in Fp[k][0].holes if q_[3] > b - 1.35 and q_[2] < b)
                        for q_ in hs_:   # never hang in front of a window below
                            if q_[0] - .16 < a < q_[1] + .16: a = q_[0] - .2 if a - q_[0] < q_[1] - a else q_[1] + .2
                        ps_ = Fp[k][0].posts
                        if ps_ and .3 < a < w - .3:   # foot on the nearest free post, never on bare plaster
                            ps_ = [q_ for q_ in ps_ if .3 < q_ < w - .3 and abs(q_ - a) < 1. and not any(h_[0] - .1 < q_ < h_[1] + .1 for h_ in hs_)]
                            if not ps_: continue
                            a = min(ps_, key=lambda q_: abs(q_ - a))
                        if .1 <= a <= w - .1 and not any(q_[0] - .1 < a < q_[1] + .1 for q_ in hs_): bracket(m, f, a, b, j)
                    if m.lod == 2:
                        nd = int(w / .17); [bar(m, f, (q + .5) * w / nd - .04, (q + .5) * w / nd + .04, b + .19, b + .27, .06, .115, TIMBER) for q in range(nd)]   # dentils
        for k, (f, w) in F.items():
            if k in skip: continue
            da = door_at if (i == 0 and k == door) else None
            if st.get('shop') and i == 0 and k == door: shop_wall(m, f, w, b, h, kind, st, door_at); continue
            if kind == 't': timber_wall(m, f, w, b, h, st, da, W[k], shutters, brace)
            elif kind == 'p':
                rect_wall(m, f, w, b, b + h, PLANK); [beam(m, f, (a, b), (a, b + h), .24, .05) for a in (.13, w / 2, w - .13)]; beam(m, f, (0, b + h - .13), (w, b + h - .13), .25)
                if da is not None: door_(m, f, da * w, b)
                elif m.r.random() < W[k]: window(m, f, w * m.r.uniform(.25, .75), b + h * .4, .8, .9, 'plain')
            else: stone_wall(m, f, w, b, h, st, da, W[k], shutters, arch, big=big, dbl=dbl, mat=st.get('wall', STONE))
        b += h
    if storeys[0][1] != 's':   # stone foot along the walls, open at the doors
        for f, w in F_.values():
            x = -.09
            for h_ in sorted(q_ for q_ in f.holes if q_[2] < z + .3): bar(m, f, x, h_[0] - .1, z, z + .42, -.02, .09, STONE, rnd=.5); x = h_[1] + .1
            bar(m, f, x, w + .09, z, z + .42, -.02, .09, STONE, rnd=.5)
    ends = ('B', 'F') if axis == 'y' else ('L', 'R'); span = (x1 - x0) if axis == 'y' else (y1 - y0)
    hp = hp or radians(62)
    for e, h_ in zip(ends, hip):
        f, w = F[e]; rise = w / 2 * tan(pitch); cut = rise - h_ * tan(hp) if h_ else None
        if (cut is None or cut > .3) and e not in skip: gable(m, f, w, b, pitch, st, cut, gmat if gmat is not None else (PLASTER if storeys[-1][1] == 't' else STONE if storeys[-1][1] == 's' else PLANK), gwin, arch)
    rz = roof(m, x0, x1, y0, y1, b, axis, pitch, eave, verge, hip, hp, sag, flare, sides=sides)
    for dm in dormers:
        side, u = dm[:2]; kw = dm[2] if len(dm) > 2 else {}
        dormer(m, axis, side, u, span / 2, b, pitch, (x0 + x1) / 2, (y0 + y1) / 2, **kw)
    return rz, (x0, x1, y0, y1), b

def door_(m, f, a, b):
    door(m, f, a, 2.4, 2.9, b, False, True)

def roof_z(half, ez, pitch, off): return ez + (half - abs(off)) * tan(pitch)

def arch_gate(m, w, d, h, aw, ah, z0=-1.4):
    """Stone block with an arched passage along Y."""
    r = aw / 2; spring = ah - r; n = 14
    for k, (f, W) in faces(-w / 2, w / 2, -d / 2, d / 2).items():
        if k in 'LR': rect_wall(m, f, W, z0, h, STONE); continue
        c = W / 2
        for a, b in ((0, c - r), (c + r, W)): m.quad(f.p(a, z0), f.p(b, z0), f.p(b, h), f.p(a, h), STONE, [(a, z0), (b, z0), (b, h), (a, h)])
        for i in range(n):
            t0, t1 = pi * i / n, pi * (i + 1) / n; a0, b0, a1, b1 = c + r * cos(t0), spring + r * sin(t0), c + r * cos(t1), spring + r * sin(t1)
            m.quad(f.p(a1, b1), f.p(a0, b0), f.p(a0, h), f.p(a1, h), STONE, [(a1, b1), (a0, b0), (a0, h), (a1, h)])
            m.quad(f.p(a0, b0), f.p(a1, b1), f.p(a1, b1, -d / 2 - .01), f.p(a0, b0, -d / 2 - .01), STONE, [(t0 * r, 0), (t1 * r, 0), (t1 * r, d / 2), (t0 * r, d / 2)])
            q = 1.16; m.hexa([f.p(c + r * s * cos(t), spring + r * s * sin(t), cc) for cc in (-.1, .1) for s in (1., q) for t in (t0 + .015, t1 - .015)], STONE, 0)
        for s in (-1, 1): p, q = f.p(c + s * r, z0), f.p(c + s * r, z0, -d / 2 - .01); m.quad(p, q, q + Z * (spring - z0), p + Z * (spring - z0), STONE)
        b = 0
        while b < h - .4:
            l1, l2 = m.r.uniform(.4, .8), m.r.uniform(.4, .8); bar(m, f, -.05, l1, b, b + .4, -.05, .05, STONE); bar(m, f, W - l2, W + .05, b, b + .4, -.05, .05, STONE); b += .43


# ------------------------------------------------------------------ variants
P55, P58, P52, P60 = radians(55), radians(58), radians(52), radians(60)
def ridge_ch(m, x, y, zroof, above, **k): chimney(m, x, y, zroof - 1.0, zroof + above, **k)

def h_gable2(m):
    rz, r, e = body(m, -2.9, 2.9, -4.4, 4.2, [(2.7, 's'), (2.6, 't')], 'y', P58, (.35, 0, 0, 0), door_at=.7)
    ridge_ch(m, 1.0, -1.5, rz - 1.6, 2.9, w=.75); return 'house_small'
def h_gable3(m):
    rz, r, e = body(m, -3.1, 3.1, -5, 4.6, [(2.9, 's'), (2.7, 't'), (2.6, 't')], 'y', P60, (.38, .0, .0, .0), door_at=.3, brace='x', dormers=[(1, -.8)])
    ridge_ch(m, -1.2, -2.2, rz - 2, 3.4, w=.9); return 'house'
def h_gable4(m):
    rz, r, e = body(m, -3.5, 3.5, -5.6, 5, [(3, 's'), (2.8, 't'), (2.7, 't'), (2.6, 't')], 'y', P58, (.36, 0, 0, 0), door_at=.5, hip=(0, .9), dormers=[(-1, -2), (1, 1)])
    ridge_ch(m, 1.4, -3, rz - 2.2, 3.7, w=1.0); ridge_ch(m, -.6, 2., rz - 1, 2.0, w=.7, pots=1); return 'house_tall'
def h_eave2(m):
    rz, r, e = body(m, -5, 5, -3.8, 3.6, [(2.8, 's'), (2.6, 't')], 'x', P55, (.35, 0, 0, 0), door_at=.35, dormers=[(1, -2.6), (1, 2.4), (-1, 0)])
    ridge_ch(m, 4.1, -.7, rz - 1, 2.0, w=.8, d=1.0, mat=STONE); f, w = faces(-5, 5, -3.8, 3.6)['R']; ivy(m, f, w * .4, 3.6, 6.5, maxa=w); return 'house'
def h_eave3(m):
    rz, r, e = body(m, -5.4, 5.4, -4, 3.6, [(3, 's'), (2.7, 't'), (2.6, 't')], 'x', P58, (.36, 0, 0, 0), door_at=.62, brace='x', dormers=[(1, -3.4), (1, 0), (1, 3.4)], shutters=.55)
    ridge_ch(m, -4.6, .5, rz - .8, 1.9, w=.75, d=1.1); ridge_ch(m, 2, -.8, rz - 1.2, 2.3, w=.8); return 'house_tall'
def h_lshape(m):
    rz, r, e = body(m, -5, 1.4, -4.6, 4.2, [(2.8, 's'), (2.7, 't')], 'y', P58, (.35, 0, 0, 0), door_at=.55, dormers=[(-1, 1.2)])
    rz2, r2, e2 = body(m, 1.3, 5.6, -4.4, 1.6, [(2.7, 's'), (2.5, 't')], 'x', P55, door='F', door_at=.6, hip=(0, .8), skip='L')
    ridge_ch(m, -1.2, -2.6, rz - 1, 2.2, w=.9); ridge_ch(m, 4.4, -2.2, rz2 - 1, 1.9, w=.7, mat=STONE); return 'house_corner'
def h_cross(m):
    rz, r, e = body(m, -5.2, 5.2, -4.2, 3.2, [(2.8, 's'), (2.7, 't')], 'x', P55, (.3, 0, 0, 0), door_at=.18, dormers=[(1, 3.5), (-1, 2)])
    body(m, -2.6, 1.4, .2, 4.6, [(2.8, 's'), (2.7, 't'), (1.2, 't')], 'y', P60, (.3, 0, 0, 0), door='', skip='B', brace='x', sag=.04)
    ridge_ch(m, 3.9, -1, rz - 1, 2.3, w=.8, d=.9); ridge_ch(m, -4.2, -.4, rz - .6, 1.7, w=.8, mat=STONE); return 'house_large'
def h_cottage(m):
    rz, r, e = body(m, -4, 4, -2.9, 2.9, [(2.5, 's')], 'x', P52, door_at=.45, sag=.22, dormers=[(1, 1.9, dict(back=.7, h=1.0, w=1.2))])
    chimney(m, -4.3, 0, -.8, rz + 1.1, w=.9, d=1.3, mat=STONE); F = faces(-4, 4, -2.9, 2.9); ivy(m, F['F'][0], 6.6, 2.0, 2.1, maxa=8); ivy(m, F['B'][0], 2, 3.4, 2.1, maxa=8); ivy(m, F['R'][0], 2.6, 2.6, 3.6, maxa=5.8); return 'cottage'
def h_cottage2(m):
    rz, r, e = body(m, -4.6, 4.6, -3.1, 3.1, [(2.6, 't')], 'x', P55, door_at=.45, hip=(1.0, 1.0), sag=.2, dormers=[(1, -1.8, dict(back=.7, h=1.0, w=1.2))])
    ridge_ch(m, .9, -.4, rz - .6, 1.7, w=1.0, d=.8); ivy(m, faces(-4.6, 4.6, -3.1, 3.1)['L'][0], 3, 3, 3.5, maxa=6.2); body(m, 4.5, 6.6, -2.6, 1.6, [(1.9, 'p')], 'y', radians(40), skip='L', sag=.05, door='F', door_at=.5, gwin=False) if 0 else None; return 'cottage'
def h_stone3(m):
    rz, r, e = body(m, -4.2, 4.2, -4.4, 4.4, [(3.0, 's'), (2.8, 's'), (2.6, 's')], 'y', P55, door_at=.5, hip=(.9, .9), shutters=.7, dormers=[(1, 1.4), (-1, -1)], wins=dict(F=1., R=.7, L=.7, B=.8))
    ridge_ch(m, 1.6, -2.6, rz - 2.3, 3.6, w=1.0, mat=STONE); ridge_ch(m, -1.3, 2.4, rz - 1.9, 3.0, w=.8, mat=STONE); F = faces(-4.2, 4.2, -4.4, 4.4); ivy(m, F['B'][0], 5.8, 4, 8.5, maxa=8.4); ivy(m, F['L'][0], 2, 3, 7, maxa=8.8); return 'house_stone'
def h_narrow(m):
    rz, r, e = body(m, -2.3, 2.3, -5, 4.4, [(2.8, 's'), (2.6, 't'), (2.6, 't')], 'y', radians(63), (.32, 0, 0, 0), door_at=.72)
    ridge_ch(m, -.7, -1, rz - 1.4, 2.6, w=.75, pots=1); return 'house_narrow'
def h_turret(m):
    rz, r, e = body(m, -3.8, 3.4, -4.6, 4.2, [(3, 's'), (2.8, 't'), (2.6, 't')], 'y', P58, (.3, 0, 0, 0), door_at=.45, brace='x', dormers=[(-1, 0)])
    cx, cy, R = 3.5, 4.0, 1.5; cyl_wall(m, cx, cy, R * .55, 2.0, 3.2); cyl_wall(m, cx, cy, R, 3.0, 9.9, mat=PLASTER)
    for i in range(14):
        t = 2 * pi * (i + .5) / 14; d = v3(cos(t), sin(t), 0); f = Fr(v3(cx, cy, 0) + d * R * cos(pi / 14) - v3(-sin(t), cos(t), 0) * .33, (-sin(t), cos(t), 0), d)
        for b in (3.0, 5.7, 6.3, 9.7): beam(m, f, (0, b), (.67, b), .24, .06)
        beam(m, f, (0, 3), (0, 9.8), .14, .04)
        if i in (12, 0, 2, 4, 13): window(m, f, .33, 7.2, .42, 1.3, 'plain', flat=True); window(m, f, .33, 4.1, .42, 1.2, 'plain', flat=True)
    cone_roof(m, cx, cy, 9.8, 2.0, 5.6); ridge_ch(m, -1.6, -2, rz - 2.5, 3.9, w=.9); return 'house_turret'
def h_barn(m):
    rz, r, e = body(m, -4, 4, -6.4, 6.4, [(1.4, 's'), (2.7, 'p')], 'y', P52, door='', hip=(.8, .8), sag=.3, wins=dict(F=0, B=0, R=0, L=0), gwin=False)
    f, w = faces(-4, 4, -6.4, 6.4)['F']; door(m, f, 4, 2.9, 3.2, 0, False, True); return 'barn'
def h_twin(m):
    a = body(m, -6, -.02, -4.6, 4.4, [(2.9, 's'), (2.7, 't'), (2.5, 't')], 'y', P58, (.35, 0, 0, 0), door_at=.6, skip='R')
    b = body(m, .02, 6, -4.6, 3.9, [(2.9, 's'), (2.7, 't')], 'y', P60, (.35, 0, 0, 0), door_at=.35, brace='x', dormers=[(1, .4)])
    ridge_ch(m, -4.2, -2, a[0] - 2, 3.3, w=.9); ridge_ch(m, 1.4, -2.4, b[0] - 2.3, 3.6, w=.8); return 'house_large'
def h_lean(m):
    rz, r, e = body(m, -3.9, 3.1, -4.2, 4, [(2.7, 's'), (2.6, 't')], 'x', P55, (.32, .32, 0, 0), door_at=.5, hip=(.9, 0), dormers=[(1, -.4, dict(w=1.9, h=1.4))])
    body(m, 3.0, 5.2, -3.4, 2.4, [(2.3, 's')], 'y', radians(50), skip='L', door='F', gwin=False, sag=.05)
    ridge_ch(m, 2.2, -.4, rz - .7, 1.8, w=.9, d=.9, mat=STONE); return 'house'
def h_tall5(m):
    rz, r, e = body(m, -4.4, 4.4, -4.6, 4, [(3.1, 's'), (2.8, 't'), (2.7, 't')], 'x', radians(60), (.4, 0, 0, 0), door_at=.3, hip=(1.2, 1.2), dormers=[(1, -1.7), (1, 1.7), (1, 0, dict(back=2.3, w=1.1, h=1.0)), (-1, 0)], shutters=.4)
    ridge_ch(m, -2.8, -.6, rz - 1.1, 2.4, w=.8, d=1.2); return 'house_tall'

def s_inn(m):
    rz, r, e = body(m, -7.2, 7.2, -4.4, 4, [(3, 's'), (2.8, 't'), (2.7, 't')], 'x', P55, (.38, 0, 0, 0), door_at=.42, brace='x', dormers=[(1, x) for x in (-5.2, 5.2, 1.7)] + [(-1, -3), (-1, 3)], hip=(1, 1), shutters=.6, wins=dict(F=.95))
    body(m, -4.6, -.2, 1, 5.3, [(3, 's'), (2.8, 't'), (2.7, 't'), (.8, 't')], 'y', P60, (.3, 0, 0, 0), door='F', door_at=.5, skip='B', sag=.04)
    for x, y in ((-6.2, -.5), (3.4, .4), (6.0, -.6)): ridge_ch(m, x, y, rz - 1.2, 2.5, w=.9, d=.9, mat=STONE)
    f = Fr((3.2, 4.8, 0), (-1, 0, 0), (0, 1, 0)); bar(m, f, -.05, .05, 4.5, 4.6, 0, 1.5, TIMBER, 2); m.signs.append(f.p(0, 4.45, .9).tolist()); return 'inn'
def s_guild(m):
    rz, r, e = body(m, -6.6, 6.6, -7, 6.4, [(4.4, 's'), (3.4, 't'), (3.0, 't')], 'y', P58, (.42, 0, .25, .25), door_at=.5, brace='x', dbl=True, big=1.35, arch=True,
                    dormers=[(s, y) for s in (-1, 1) for y in (-4.6, -1.2, 2.2)] + [(s, y, dict(back=3.1, w=1.1, h=1.)) for s in (-1, 1) for y in (-2.9, .5)], wins=dict(F=.95, R=.75, L=.75, B=.8), sag=.1)
    # lantern turret on the ridge
    y = 1.0; z = rz - .9; w = 1.15
    for k, (f, W) in faces(-w, w, y - w, y + w).items():
        rect_wall(m, f, W, z, z + 3.6, PLASTER); [beam(m, f, (a, z), (a, z + 3.6), .2) for a in (.1, W - .1)]; beam(m, f, (0, z + 3.5), (W, z + 3.5), .22); window(m, f, W / 2, z + 1.7, .8, 1.5, 'plain')
    roof(m, -w, w, y - w, y + w, z + 3.6, 'y', radians(72), .3, 0, (w, w), radians(72), sag=0, flare=.18, ridge=False, expo=.24, sw=.26); spike(m, 0, y, z + 3.6 + w * tan(radians(72)) - .2, 1.6)
    ridge_ch(m, 3.4, -5, rz - 4.4, 6.0, w=1.1, d=.9, mat=STONE); ridge_ch(m, -3.2, -4.2, rz - 4.2, 5.8, w=1.1, d=.9, mat=STONE); return 'guild_hall'
def s_church(m):
    st = {}
    rz, r, e = body(m, -4.8, 4.8, -13, 6, [(7.4, 's')], 'y', P58, door='', skip='', arch=True, big=1.5, gwin=True, sag=.1, wins=dict(F=0, B=0, L=0, R=0))
    F = faces(-4.8, 4.8, -13, 6)
    for k in 'LR':
        f, w = F[k]
        for i in range(6):
            a = 1.6 + i * 3.17
            if i < 6 and a < w - 1: window(m, f, a, 2.1, 1.25, 4.2, 'plain', arch=True)
            b = a + 1.58
            if b < w - .3: bar(m, f, b - .35, b + .35, -1.4, 4.2, -.05, 1.0, STONE); bar(m, f, b - .33, b + .33, 4.2, 6.2, -.05, .55, STONE)
    window(m, F['B'][0], 4.8, 2.4, 2.4, 5.2, 'plain', arch=True)
    t = 2.9; ty = 7.6; h = 19.0   # tower in front of the nave
    TF = faces(-t, t, ty - t, ty + t)
    for k, (f, w) in TF.items():
        rect_wall(m, f, w, -1.4, h, STONE)
        for s in (-1, 1): a = .3 if s < 0 else w - .3; bar(m, f, a - .42, a + .42, -1.4, 7, -.05, .75, STONE); bar(m, f, a - .38, a + .38, 7, 13, -.05, .4, STONE)
        for b in (7.1, 13.1, h - .3): bar(m, f, -.15, w + .15, b, b + .28, -.05, .2, STONE)
        for a in (w / 2 - .85, w / 2 + .85): window(m, f, a, 14.2, .95, 3.4, 'plain', arch=True)
        if k != 'B': window(m, f, w / 2, 8.6, .9, 2.4, 'plain', arch=True)
    f, w = TF['F']; door(m, f, w / 2, 1.9, 2.9, 0, True, True); window(m, f, w / 2, 3.7, 1.5, 2.6, 'plain', arch=True)
    roof(m, -t, t, ty - t, ty + t, h, 'y', radians(77), .35, 0, (t, t), radians(77), sag=0, flare=.45, ridge=False)
    top = h + (t) * tan(radians(77)); spike(m, 0, ty, top - .3, 2.2); m.box(-.5, .5, ty - .05, ty + .05, top + 1.1, top + 1.22, DECK, rnd=.1)
    body(m, 4.7, 7.6, -9.5, -5.0, [(3.2, 's')], 'x', radians(50), skip='L', door='F', door_at=.6, sag=.03, gwin=False); ivy(m, TF['L'][0], 2.6, 3.4, 11, maxa=5.8); ivy(m, F['B'][0], 1.8, 3, 8, maxa=9.6); return 'church'
def s_gate(m, v):
    w, d, h = (7.6, 7.2, 8.2) if v == 0 else (6.8, 6.6, 9.6)
    arch_gate(m, w, d, h, 3.7, 4.6)
    F = faces(-w / 2, w / 2, -d / 2, d / 2)
    for k in 'LR': m.blocks.append((*F[k], -.3, h, 1.4))
    for k in 'FB':
        for t in np.linspace(0, pi, 9)[:-1]: F[k][0].keep.append((w / 2 - 2.15 * max(abs(cos(t)), abs(cos(t + pi / 8))), w / 2 + 2.15 * max(abs(cos(t)), abs(cos(t + pi / 8))), 2.75, 2.75 + 2.15 * max(sin(t), sin(t + pi / 8))))
        F[k][0].keep.append((w / 2 - 1.86, w / 2 + 1.86, -2, 2.8)); m.blocks.append((*F[k], -.3, h, 1.4)); hook(m, F[k][0], w / 2 - 2.5, 4.4, .25); hook(m, F[k][0], w / 2 + 2.5, 4.4, .25)
    for k in 'FB': [window(m, F[k][0], w / 2 + a, 6.0, .45, 1.2, 'plain', deep=True, flat=True) for a in (-1.5, 1.5)]
    for k in 'LR': window(m, F[k][0], d / 2, 5.2, .4, 1.2, 'plain', deep=True, flat=True)
    j = .45; X, Y = w / 2 + j, d / 2 + j
    if v == 0:   # timber hoarding + steep hipped roof
        m.quad(v3(-X, -Y, h), v3(-X, Y, h), v3(X, Y, h), v3(X, -Y, h), DECK)
        for k, (f, W) in faces(-X, X, -Y, Y).items():
            timber_wall(m, f, W, h, 2.7, {}, None, .7, 0, 'x')
            for q in range(9): a = .15 + (W - .3) * q / 8; bar(m, f, a - .1, a + .1, h - .28, h, -j - .1, .06, TIMBER, 2)
        roof(m, -X, X, -Y, Y, h + 2.7, 'x', radians(62), .45, 0, (Y * .82, Y * .82), radians(66), sag=.04, flare=.25)
        rr = h + 2.7 + Y * tan(radians(62)); spike(m, -X + Y * .82, 0, rr - .1, 1.4); spike(m, X - Y * .82, 0, rr - .1, 1.4)
    else:        # stone parapet with merlons, inner spire
        m.quad(v3(-X, -Y, h), v3(-X, Y, h), v3(X, Y, h), v3(X, -Y, h), STONE)
        for k, (f, W) in faces(-X, X, -Y, Y).items():
            rect_wall(m, f, W, h, h + 1.1, STONE); f2 = f; bar(m, f2, 0, W, h, h + 1.1, -.45, 0, STONE, 0)
            n = 5
            for q in range(n): a = W * q / (n - .45); bar(m, f, a, a + W / (n - .45) * .55, h + 1.05, h + 2.0, -.45, .02, STONE, 0)
            for q in range(8): a = .2 + (W - .4) * q / 7; bar(m, f, a - .16, a + .16, h - .5, h, -j - .1, .02, STONE, 2)
        t = 2.5
        for k, (f, W) in faces(-t, t, -t, t).items(): rect_wall(m, f, W, h, h + 2.9, STONE); window(m, f, W / 2, h + 1.2, .7, 1.1, 'plain', deep=True)
        roof(m, -t, t, -t, t, h + 2.9, 'y', radians(71), .4, 0, (t, t), radians(71), sag=0, flare=.25, ridge=False); spike(m, 0, 0, h + 2.9 + t * tan(radians(71)) - .2, 1.7)
    ivy(m, F['L' if v else 'R'][0], d * .6, 3.5, 8, maxa=d)
    return 'gate_tower'
def s_mill(m):
    rz, r, e = body(m, -5, 5, -4, 4, [(3.4, 's'), (2.8, 't')], 'x', P55, (0, .0, 0, 0), door_at=.35, hip=(1, 1), found=4.5, sag=.22, dormers=[(1, 1.6), (-1, -1.6)], brace='x')
    f = faces(-5, 5, -4, 4)['B'][0]; bar(m, f, 4.5, 5.5, 1.0, 2.0, -.1, .12, TIMBER)
    f = faces(-5, 5, -4, 4)['R'][0]   # sack hoist
    body(m, 4.9, 7.6, -3.2, 2.2, [(2.6, 'p')], 'y', radians(50), skip='L', door='F', door_at=.5, found=3.5, gwin=False, sag=.05) if 0 else None
    ridge_ch(m, 3, .5, rz - .9, 2.0, w=.9, d=.9, mat=STONE); return 'mill_house'

CH = lambda **k: k
ST = [  # w, d, storeys, options
 (5.2, 10.5, 4, dict(da=.2, brace='x', ch=[(1.1, -2, 2.6, CH(w=.85))], lean=(.006, .022))),
 (6.4, 11, 4, dict(da=.8, ori=(1, .5, 1.7), pitch=62, brace='diag', dor=[(1, -1.5)], ch=[(-1.4, -3, 2.8, CH(w=.95))], lean=(-.008, .015))),
 (4.8, 9.5, 5, dict(da=.2, pitch=66, base='t', jet=.34, ch=[(.8, 0, 2.4, CH(w=.75, pots=1))], lean=(.012, .028))),
 (7.2, 8.2, 4, dict(da=.8, gable_front=False, pitch=61, hip=.9, dor=[(1, -1.8), (1, 1.6)], ch=[(2.6, -.5, 2.2, CH(w=.8, d=1.1))], lean=(0, .012))),
 (6.0, 11.5, 4, dict(da=.2, tur=(-1, 1.15, 2), pitch=64, ch=[(1.2, -2.5, 3.0, CH(w=.9, mat=STONE))], lean=(.004, .015))),
 (5.6, 10, 3, dict(da=.8, pitch=66, brace='diag', ivy_=('F', 1.0, 1.2, 5.5), ch=[(-1.0, -1, 2.8, CH(w=.8))], lean=(-.014, .03))),
 (7.8, 11, 4, dict(da=.2, stair=1, pitch=60, ori=(2, .62, 1.6), hip=.8, dor=[(-1, 0)], ch=[(-1.8, -3, 3.2, CH(w=1.0, mat=STONE))], lean=(0, .010))),
 (5.0, 9.8, 4, dict(da=.8, pitch=65, ori=(2, .5, 1.3), base='s', ch=[(.9, -2, 2.6, CH(w=.8))], lean=(.01, .02))),
 (6.8, 8.0, 3, dict(da=.2, gable_front=False, pitch=63, dor=[(1, -1.9), (1, 0.1), (1, 2.1)], ch=[(-2.6, .3, 2.0, CH(w=.8, d=1.0))], lean=(.006, .02), brace='diag')),
 (5.4, 10.2, 5, dict(da=.8, pitch=63, jet=.36, hip=.7, brace='x', ch=[(-1.0, -2, 2.6, CH(w=.85))], lean=(-.006, .018))),
 (6.2, 10.8, 4, dict(da=.2, tur=(1, 1.0, 3), pitch=65, base='t', brace='diag', ch=[(-1.2, -2.8, 3, CH(w=.85))], lean=(-.004, .012))),
 (4.6, 9.2, 4, dict(da=.8, pitch=67, jet=.34, base='s', ch=[(.7, -1.4, 2.4, CH(w=.7, pots=1))], lean=(.016, .034))),
 (7.4, 11.4, 3, dict(da=.8, pitch=60, ori=(1, .34, 1.9), dor=[(1, 1), (-1, -2)], ch=[(1.7, -3, 3, CH(w=1.0))], lean=(0, .014), ivy_=('F', 6.7, 1.1, 7))),
 (5.8, 10, 4, dict(da=.2, pitch=64, brace='x', base='t', hip=1.0, ori=(1, .5, 1.5), ch=[(1.1, -2, 2.8, CH(w=.8, mat=STONE))], lean=(.01, .024))),
 (6.6, 8.4, 5, dict(da=.8, gable_front=False, pitch=60, jet=.33, dor=[(1, -1.5), (1, 1.5)], ch=[(2.3, -.4, 2.2, CH(w=.8, d=1.1))], lean=(-.006, .01))),
 (5.2, 9.6, 3, dict(da=.2, pitch=66, base='s', brace='x', ch=[(-.9, -1.2, 2.8, CH(w=.8))], lean=(-.018, .03))),
 (6.9, 11.8, 4, dict(da=.2, stair=-1, pitch=63, ori=(1, .38, 1.5), ch=[(1.5, -3, 3, CH(w=.95))], lean=(.004, .012), brace='diag')),
 (5.5, 10.4, 4, dict(da=.8, pitch=65, tur=(1, .95, 1), ch=[(-1.0, -2.4, 2.8, CH(w=.8))], lean=(-.01, .02))),
 (4.9, 9.4, 4, dict(da=.2, pitch=64, base='t', jet=.38, brace='diag', ch=[(.8, -1.6, 2.6, CH(w=.75))], lean=(.008, .03))),
 (7.6, 8.4, 4, dict(da=.2, gable_front=False, pitch=62, hip=1.1, ori=(2, .3, 1.7), dor=[(1, 0), (1, 2.4)], ch=[(-2.8, .2, 2.1, CH(w=.9, d=1.1, mat=STONE))], lean=(0, .014))),
 (6.0, 10.6, 3, dict(da=.8, pitch=67, brace='x', ori=(1, .5, 1.8), base='t', ch=[(1.2, -2, 3, CH(w=.85))], lean=(.012, .02), ivy_=('F', .7, 1., 6))),
 (5.3, 11, 5, dict(da=.2, pitch=62, jet=.35, tur=(1, 1.0, 2), ch=[(-1.0, -3, 3, CH(w=.85))], lean=(-.004, .014), brace='diag')),
 (6.3, 9.8, 4, dict(da=.8, pitch=64, hip=.9, base='s', dor=[(1, 0), (-1, -1)], ch=[(1.3, -2.2, 2.8, CH(w=.9))], lean=(-.012, .022))),
 (7.0, 10.8, 4, dict(da=.8, pitch=61, ori=(2, .5, 2.0), brace='x', dor=[(-1, .5)], ch=[(-1.6, -2.4, 3, CH(w=.95, mat=STONE)), (1.4, 1, 2.6, CH(w=.7, pots=1))], lean=(.005, .016))),
]
VARIANTS = [('gable2', h_gable2, 1), ('gable3', h_gable3, 2), ('gable4', h_gable4, 3), ('eave2', h_eave2, 4), ('eave3', h_eave3, 5), ('lshape', h_lshape, 6), ('cross', h_cross, 7),
            ('cottage_stone', h_cottage, 8), ('cottage_timber', h_cottage2, 9), ('stone3', h_stone3, 10), ('narrow3', h_narrow, 11), ('turret', h_turret, 12), ('barn', h_barn, 13),
            ('twin', h_twin, 14), ('lean', h_lean, 15), ('hipped3', h_tall5, 16), ('gable2_b', h_gable2, 21), ('gable3_b', h_gable3, 22), ('eave2_b', h_eave2, 24), ('narrow3_b', h_narrow, 31),
            ('inn', s_inn, 41), ('guild_hall', s_guild, 42), ('church', s_church, 43), ('gate_tower_a', lambda m: s_gate(m, 0), 44), ('gate_tower_b', lambda m: s_gate(m, 1), 45), ('mill_house', s_mill, 46)]
VARIANTS += [(f'st{i + 1:02d}', (lambda m, q=q: street(m, q[0], q[1], q[2], **q[3])), 101 + i) for i, q in enumerate(ST)]
MIRROR = {'gable2_b', 'gable3_b', 'eave2_b', 'narrow3_b'}
HERO = {f'st{i + 1:02d}' for i in range(len(ST))} | {'gate_tower_a', 'gate_tower_b', 'guild_hall', 'inn', 'turret', 'gable4', 'stone3', 'hipped3'}


# ------------------------------------------------------------------ materials
class NT:
    def __init__(s, mat): s.t = mat.node_tree; s.t.nodes.clear()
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

def make_materials(project):
    def img(a, k):
        q = '2k' if os.path.exists(os.path.join(project, 'downloads', 'polyhaven', a, '2k', f'{a}_{k}_2k.jpg')) else '1k'; p = os.path.join(project, 'downloads', 'polyhaven', a, q, f'{a}_{k}_{q}.jpg'); nm = f'houses_{a}_{k}_{q}'
        im = bpy.data.images.get(nm)
        if im is None: im = bpy.data.images.load(p); im.name = nm
        if k != 'diff': im.colorspace_settings.name = 'Non-Color'
        return im
    gl = bpy.data.node_groups.get('houses_glow') or bpy.data.node_groups.new('houses_glow', 'ShaderNodeTree')
    if not gl.nodes:
        gl.interface.new_socket('Value', in_out='OUTPUT', socket_type='NodeSocketFloat'); v = gl.nodes.new('ShaderNodeValue'); v.name = 'glow'; v.outputs[0].default_value = 1.0
        gl.links.new(v.outputs[0], gl.nodes.new('NodeGroupOutput').inputs[0])
    mats = []
    for nm in MATN:
        full = f'houses_{nm}_mat'; mt = bpy.data.materials.get(full) or bpy.data.materials.new(full); mt.use_nodes = True; t = NT(mt); mats.append(mt)
        out = t.n('ShaderNodeOutputMaterial'); bs = t.n('ShaderNodeBsdfPrincipled'); t.t.links.new(bs.outputs[0], out.inputs[0])
        uv = t.n('ShaderNodeUVMap', uv_map='UVMap').outputs[0]; r = t.n('ShaderNodeAttribute', attribute_name='hrnd').outputs['Fac']
        oi = t.n('ShaderNodeObjectInfo').outputs['Random']; oc = t.n('ShaderNodeTexCoord').outputs['Object']
        off = t.n('ShaderNodeCombineXYZ', i={0: t.math('MULTIPLY', oi, 91.), 1: t.math('MULTIPLY', oi, 53.), 2: 0.}).outputs[0]
        pc = t.n('ShaderNodeVectorMath', operation='ADD', i={0: oc, 1: off}).outputs[0]
        zc = t.n('ShaderNodeSeparateXYZ', i={0: oc}).outputs[2]
        oi2 = t.math('FRACT', t.math('MULTIPLY', oi, 7.31)); oi3 = t.math('FRACT', t.math('MULTIPLY', oi, 23.7))
        def tex(a, k, size, vec=None, box=False):
            mp = t.n('ShaderNodeMapping', i={'Vector': vec if vec is not None else uv, 'Scale': (1 / size,) * 3}).outputs[0]
            nd = t.n('ShaderNodeTexImage', image=img(a, k), i={'Vector': mp})
            if box: nd.projection = 'BOX'; nd.projection_blend = .3
            return nd.outputs[0]
        def bump(h, d, s=1., nrm=None):
            b = t.n('ShaderNodeBump', i={'Height': h, 'Distance': d, 'Strength': s}); 
            if nrm is not None: t.set(b.inputs['Normal'], nrm)
            return b.outputs[0]
        def nmap(a, size, s=1.): return t.n('ShaderNodeNormalMap', uv_map='UVMap', i={'Color': tex(a, 'nor_gl', size), 'Strength': s}).outputs[0]
        big = t.noise(pc, .35, 3.); med = t.noise(pc, 1.6, 5., .62); fine = t.noise(pc, 9., 3.)
        if nm == 'slate':
            lip = t.n('ShaderNodeAttribute', attribute_name='hlip').outputs['Fac']; o4 = t.math('FRACT', t.math('MULTIPLY', oi, 51.3))
            o4 = t.math('MULTIPLY', o4, t.math('LESS_THAN', t.n('ShaderNodeObjectInfo').outputs['Object Index'], .5))     # landmarks are always slate
            cr = t.n('ShaderNodeValToRGB', i={0: o4}); cr.color_ramp.interpolation = 'CONSTANT'; el = cr.color_ramp.elements
            types = [(0, (0.113, 0.111, 0.112)), (.24, (0.118, 0.111, 0.102)), (.38, (0.063, 0.061, 0.062)), (.55, (0.126, 0.098, 0.070)), (.67, (0.116, 0.098, 0.080)), (.77, (0.150, 0.092, 0.068)), (.90, (0.118, 0.078, 0.062))]
            while len(el) < len(types): el.new(1.)
            for e_, (q, k) in zip(el, types): e_.position = q; e_.color = (*k, 1)
            wood = t.math('MULTIPLY', t.math('GREATER_THAN', o4, .55), t.math('LESS_THAN', o4, .77))
            g1 = t.n('ShaderNodeRGBToBW', i={0: t.mix(wood, tex('roof_slates_03', 'diff', 3.), tex('roof_slates_02', 'diff', 3.))}).outputs[0]
            c = t.mix(1., cr.outputs[0], t.n('ShaderNodeCombineColor', i={k: t.ramp(g1, .03, .42, .6, 1.4) for k in (0, 1, 2)}).outputs[0], 'MULTIPLY')
            hv = t.math('ADD', .485, t.math('MULTIPLY', t.math('FRACT', t.math('MULTIPLY', r, 13.)), .03))
            c = t.hsv(c, hv, 1., t.math('ADD', .38, t.math('MULTIPLY', r, 1.15)))                       # every slate differs
            warm = t.math('GREATER_THAN', o4, .55); r2 = t.math('FRACT', t.math('MULTIPLY', r, 57.))
            c = t.mix(t.math('MULTIPLY', warm, t.math('MULTIPLY', t.ramp(r2, .35, .9, 0, .75), 1.)), c, t.mix(t.math('FRACT', t.math('MULTIPLY', r, 91.)), (.075, .068, .062, 1), (.135, .122, .105, 1)))   # silvered or blackened single shingles
            c = t.mix(t.math('MULTIPLY', warm, t.ramp(t.noise(pc, .55, 4.), .44, .62, 0, .6)), c, (.082, .075, .066, 1))      # weathered grey fields
            c = t.hsv(c, .5, 1., t.ramp(t.noise(pc, .8, 3.), .32, .68, .72, 1.28))
            c = t.mix(t.ramp(r, .84, .92, 0, .4), c, (.17, .16, .14, 1)); c = t.mix(t.ramp(t.noise(sv_ := t.n('ShaderNodeVectorMath', operation='MULTIPLY', i={0: pc, 1: (1.4, 1.4, .25)}).outputs[0], 1.3, 3.), .44, .64, 0, .68), c, (.035, .034, .032, 1))   # damp runs
            lich = t.math('MULTIPLY', t.ramp(t.noise(pc, 6., 4.), .58, .66), t.ramp(t.noise(pc, .7, 2.), .5, .66)); c = t.mix(t.math('MULTIPLY', lich, .5), c, (.20, .175, .065, 1))
            m1 = t.math('ADD', t.math('MULTIPLY', big, .5), t.math('MULTIPLY', med, .5)); m1 = t.math('ADD', m1, t.math('MULTIPLY', t.math('SUBTRACT', r, .5), .12)); m1 = t.math('ADD', m1, t.math('MULTIPLY', t.math('SUBTRACT', oi2, .62), .22))
            m1 = t.math('ADD', m1, t.math('MULTIPLY', t.math('SUBTRACT', .5, lip), .10))              # moss starts in the joints
            m1 = t.math('ADD', m1, t.math('MULTIPLY', warm, .03)); moss = t.ramp(m1, .455, .575); mc = t.mix(.6, tex('mossy_rock', 'diff', 1.5, pc, True), (.030, .044, .013, 1)); mc = t.mix(t.ramp(t.noise(pc, 3., 4.), .4, .75), mc, (.052, .058, .021, 1))
            c = t.mix(t.math('MULTIPLY', moss, .78), c, mc)
            shade = t.ramp(lip, .12, .52, .30, 1.); c = t.mix(1., c, t.n('ShaderNodeCombineColor', i={0: shade, 1: shade, 2: shade}).outputs[0], 'MULTIPLY')   # grime under each lip: rows stay readable
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Specular IOR Level'], .35)
            t.set(bs.inputs['Roughness'], t.math('ADD', t.math('ADD', .56, t.math('MULTIPLY', r, .2)), t.math('MULTIPLY', moss, .22), clamp=True))
            t.set(bs.inputs['Normal'], bump(t.math('ADD', t.math('MULTIPLY', moss, t.math('ADD', .4, t.noise(pc, 14., 3.))), t.math('MULTIPLY', fine, .25)), .05, .8))
        elif nm in ('timber', 'plank', 'deck'):
            a = 'wood_planks_grey' if nm == 'plank' else 'weathered_planks'; c = tex(a, 'diff', 1.5 if nm == 'plank' else 2.)
            c = t.mix(t.math('MULTIPLY', oi3, .55), t.hsv(c, .5, .9, .55), t.hsv(c, .5, .5, .95)) if nm != 'deck' else t.hsv(c, .5, .8, .4)
            c = t.hsv(c, .5, 1., t.math('ADD', .72, t.math('MULTIPLY', r, .5)))
            c = t.mix(t.ramp(med, .5, .75, 0, .5), c, (.03, .025, .02, 1))
            if nm == 'deck':   # value > 2 = plants in flower boxes
                pl = t.math('SUBTRACT', r, 2.); c = t.mix(t.math('GREATER_THAN', r, 1.5), c, t.mix(t.ramp(pl, .78, .8), t.mix(t.math('FRACT', t.math('MULTIPLY', r, 31.)), (.022, .042, .010, 1), (.075, .095, .025, 1)), (.24, .035, .04, 1)))
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Roughness'], tex(a, 'rough', 2.)); t.set(bs.inputs['Normal'], nmap(a, 2., 1.2))
        elif nm == 'plaster':
            g = tex('white_rough_plaster', 'diff', 2.4); w = tex('worn_mossy_plasterwall', 'diff', 3.6)
            cr = t.n('ShaderNodeValToRGB', i={0: oi2}); cr.color_ramp.interpolation = 'CONSTANT'
            cols = [(.46, .41, .33), (.42, .33, .195), (.48, .445, .385), (.41, .29, .155), (.45, .37, .255), (.42, .29, .21), (.48, .46, .41), (.49, .39, .25), (.38, .34, .27), (.36, .37, .31), (.44, .27, .18), (.33, .35, .36)]
            el = cr.color_ramp.elements
            while len(el) < len(cols): el.new(1.)
            for i, q in enumerate(cols): el[i].position = i / len(cols); el[i].color = (*q, 1)
            gv = t.n('ShaderNodeRGBToBW', i={0: g}).outputs[0]; c = t.mix(1., cr.outputs[0], t.n('ShaderNodeCombineColor', i={0: t.ramp(gv, .05, .55, .62, 1.05), 1: t.ramp(gv, .05, .55, .6, 1.05), 2: t.ramp(gv, .05, .55, .56, 1.05)}).outputs[0], 'MULTIPLY')
            c = t.hsv(c, .5, 1., t.math('ADD', .85, t.math('MULTIPLY', r, .25)))
            lift = 1.15
            sv = t.n('ShaderNodeVectorMath', operation='MULTIPLY', i={0: pc, 1: (1., 1., .16)}).outputs[0]; stk = t.noise(sv, 2.6, 4.)
            c = t.mix(t.ramp(stk, .46, .68, 0, .75), c, t.mix(.5, w, (.16, .13, .09, 1))); c = t.mix(t.ramp(big, .5, .7, 0, .45), c, w); c = t.mix(t.ramp(zc, 1.6, .3, 0, .6), c, (.13, .12, .08, 1))
            pn = t.math('ADD', t.math('ADD', t.math('MULTIPLY', med, .6), t.math('MULTIPLY', big, .4)), t.ramp(zc, 2.2, 0., 0, .09)); gone = t.ramp(pn, .625, .64)   # plaster fallen off: brick shows
            bk = t.hsv(tex('worn_brick_wall', 'diff', 1.8), .5, .8, .75); c = t.mix(t.math('SUBTRACT', t.ramp(pn, .59, .625), gone, clamp=True), c, (.17, .15, .12, 1)); c = t.mix(gone, c, bk)
            c = t.hsv(c, .5, 1., lift)   # shaded lanes need it
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Roughness'], .9); t.set(bs.inputs['Normal'], bump(t.math('ADD', t.math('MULTIPLY', med, .8), t.math('MULTIPLY', gone, -.7)), .03, .7, nmap('white_rough_plaster', 2.4, 1.)))
        elif nm == 'block':
            c = tex('rock_boulder_dry', 'diff', 1.1); g1 = t.n('ShaderNodeRGBToBW', i={0: c}).outputs[0]; tint = t.mix(t.ramp(oi3, .3, .8), t.mix(r, (.10, .097, .093, 1), (.195, .185, .17, 1)), t.mix(r, (.125, .102, .075, 1), (.225, .187, .132, 1)))
            k = t.ramp(g1, .08, .5, .5, 1.45); c = t.mix(1., tint, t.n('ShaderNodeCombineColor', i={0: k, 1: k, 2: k}).outputs[0], 'MULTIPLY'); c = t.mix(t.ramp(med, .48, .72, 0, .5), c, (.06, .055, .045, 1))
            damp = t.math('ADD', t.ramp(zc, 1.3, 0., 0, .75), t.ramp(big, .5, .68, 0, .5), clamp=True); c = t.mix(t.math('MULTIPLY', damp, t.ramp(med, .35, .6, .2, 1.)), c, (.045, .055, .02, 1))
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Roughness'], t.math('SUBTRACT', .88, t.ramp(zc, .9, 0., 0, .3))); t.set(bs.inputs['Normal'], bump(fine, .02, .4, nmap('rock_boulder_dry', 1.1, 1.2)))
        elif nm == 'iron':
            t.set(bs.inputs['Base Color'], t.mix(t.ramp(med, .5, .7, 0, .5), (.018, .018, .020, 1), t.hsv(tex('rusty_metal_02', 'diff', 1.), .5, .7, .22))); t.set(bs.inputs['Metallic'], .25); t.set(bs.inputs['Roughness'], t.math('ADD', .42, t.math('MULTIPLY', fine, .3))); t.set(bs.inputs['Normal'], bump(fine, .01, .4))
        elif nm == 'leaf':
            pl = t.math('SUBTRACT', r, 2.); c = t.mix(t.ramp(pl, .78, .8), t.mix(t.math('FRACT', t.math('MULTIPLY', r, 31.)), (.022, .045, .010, 1), (.075, .10, .025, 1)), t.mix(t.math('GREATER_THAN', t.math('FRACT', t.math('MULTIPLY', oi, 11.)), .5), (.30, .035, .04, 1), (.32, .20, .36, 1)))
            tr = t.n('ShaderNodeBsdfTranslucent', i={'Color': t.hsv(c, .48, 1.1, 1.8)}); mx = t.n('ShaderNodeMixShader', i={0: .35}); t.t.links.new(bs.outputs[0], mx.inputs[1]); t.t.links.new(tr.outputs[0], mx.inputs[2]); t.t.links.new(mx.outputs[0], out.inputs[0])
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Roughness'], .5)
        elif nm == 'room':
            k = t.n('ShaderNodeSeparateXYZ', i={0: uv}).outputs[0]; lip = t.n('ShaderNodeAttribute', attribute_name='hlip').outputs['Fac']; cr = t.n('ShaderNodeValToRGB', i={0: k}); cr.color_ramp.interpolation = 'CONSTANT'; el = cr.color_ramp.elements
            cols = [(0, (.16, .10, .055)), (.1, (.22, .16, .10)), (.2, (.20, .045, .03)), (.32, (.05, .12, .10)), (.44, (.33, .24, .12)), (.56, (.05, .07, .16)), (.68, (.13, .17, .05)), (.80, (.24, .20, .16)), (.95, (.75, .65, .45))]
            while len(el) < len(cols): el.new(1.)
            for e_, (q, k_) in zip(el, cols): e_.position = q; e_.color = (*k_, 1)
            c = t.mix(.35, cr.outputs[0], t.mix(1., cr.outputs[0], t.hsv(tex('weathered_planks', 'diff', 1.2, oc, True), .5, .3, 3.), 'MULTIPLY')); gn = t.n('ShaderNodeGroup'); gn.node_tree = gl
            lit = t.math('LESS_THAN', t.math('FRACT', t.math('ADD', t.math('MULTIPLY', r, 5.3), t.math('MULTIPLY', oi, 37.))), t.math('ADD', .58, t.math('MULTIPLY', t.math('GREATER_THAN', r, 5.), .5)))
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Roughness'], .7); t.set(bs.inputs['Emission Color'], t.mix(1., c, (1., .47, .16, 1), 'MULTIPLY')); t.set(bs.inputs['Emission Strength'], t.math('MULTIPLY', t.math('MULTIPLY', lit, gn.outputs[0]), t.math('MULTIPLY', lip, 4.5))); mt.cycles.emission_sampling = 'NONE'
        elif nm == 'glassh':   # old leaded glass you can look through
            sx = t.n('ShaderNodeSeparateXYZ', i={0: uv}); a = t.math('MULTIPLY', t.math('ADD', sx.outputs[0], sx.outputs[1]), 5.6); b = t.math('MULTIPLY', t.math('SUBTRACT', sx.outputs[0], sx.outputs[1]), 5.6)
            ln = t.math('MINIMUM', t.math('PINGPONG', a, .5), t.math('PINGPONG', b, .5)); lead = t.ramp(ln, .035, .05, 1., 0.)
            pane = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D', i={'Vector': t.n('ShaderNodeCombineXYZ', i={0: t.math('FLOOR', a), 1: t.math('FLOOR', b)}).outputs[0]})
            nb = t.n('ShaderNodeVectorMath', operation='SCALE', i={0: t.n('ShaderNodeVectorMath', operation='SUBTRACT', i={0: pane.outputs['Color'], 1: (.5, .5, .5)}).outputs[0], 'Scale': .09}).outputs[0]
            nn = bump(t.noise(oc, 7., 2.), .02, .5, t.n('ShaderNodeVectorMath', operation='NORMALIZE', i={0: t.n('ShaderNodeVectorMath', operation='ADD', i={0: t.n('ShaderNodeNewGeometry').outputs['Normal'], 1: nb}).outputs[0]}).outputs[0])
            tp = t.n('ShaderNodeBsdfTransparent', i={0: t.mix(pane.outputs['Value'], (.62, .70, .58, 1), (.80, .80, .68, 1))}); gs = t.n('ShaderNodeBsdfGlossy', i={'Color': (.9, .92, .9, 1), 'Roughness': .05, 'Normal': nn}); fr = t.n('ShaderNodeFresnel', i={'IOR': 1.5, 'Normal': nn})
            m1 = t.n('ShaderNodeMixShader', i={0: t.math('ADD', fr.outputs[0], .03, clamp=True)}); t.t.links.new(tp.outputs[0], m1.inputs[1]); t.t.links.new(gs.outputs[0], m1.inputs[2]); m2 = t.n('ShaderNodeMixShader', i={0: t.math('MAXIMUM', lead, t.ramp(med, .5, .8, .03, .3))}); t.t.links.new(m1.outputs[0], m2.inputs[1]); t.t.links.new(bs.outputs[0], m2.inputs[2]); t.t.links.new(m2.outputs[0], out.inputs[0])
            t.set(bs.inputs['Base Color'], (.022, .022, .023, 1)); t.set(bs.inputs['Roughness'], .6); t.set(bs.inputs['Specular IOR Level'], .2)
        elif nm in ('stone', 'brick'):
            if nm == 'stone': a, sz, a2, s2 = 'stone_wall_04', 1.9, 'rustic_stone_wall', 2.1
            else: a, sz, a2, s2 = 'medieval_red_brick', 2., 'worn_brick_wall', 2.
            c = t.mix(t.ramp(oi3, .3, .8), tex(a, 'diff', sz), tex(a2, 'diff', s2)); c = t.hsv(c, .5, .75, t.math('ADD', .56, t.math('MULTIPLY', r, .34)))
            c = t.mix(t.ramp(med, .48, .72, 0, .55), c, (.07, .065, .05, 1)); damp = t.math('ADD', t.ramp(zc, 1.4, 0., 0, .7), t.ramp(big, .5, .68, 0, .5), clamp=True)
            c = t.mix(t.math('MULTIPLY', damp, t.ramp(med, .3, .6, .3, 1.)), c, (.06, .065, .025, 1))
            t.set(bs.inputs['Base Color'], c); t.set(bs.inputs['Roughness'], tex(a, 'rough', sz)); t.set(bs.inputs['Normal'], nmap(a, sz, 1.3))
        elif nm == 'paint':
            c0 = tex('weathered_planks', 'diff', 1.2); cr = t.n('ShaderNodeValToRGB', i={0: t.math('FRACT', t.math('ADD', oi, t.math('MULTIPLY', r, .12)))}); cr.color_ramp.interpolation = 'CONSTANT'
            cols = [(.05, .075, .045), (.10, .035, .025), (.05, .075, .095), (.11, .075, .045), (.13, .12, .10)]; el = cr.color_ramp.elements
            while len(el) < len(cols): el.new(1.)
            for i, q in enumerate(cols): el[i].position = i / len(cols); el[i].color = (*q, 1)
            t.set(bs.inputs['Base Color'], t.mix(t.ramp(med, .42, .7, .93, .5), t.hsv(c0, .5, .8, .6), cr.outputs[0])); t.set(bs.inputs['Roughness'], .7); t.set(bs.inputs['Normal'], nmap('weathered_planks', 1.2, .8))
        elif nm == 'glass':
            s = t.n('ShaderNodeSeparateXYZ', i={0: uv}); a = t.math('MULTIPLY', t.math('ADD', s.outputs[0], s.outputs[1]), 7.); b = t.math('MULTIPLY', t.math('SUBTRACT', s.outputs[0], s.outputs[1]), 7.)
            ln = t.math('MINIMUM', t.math('PINGPONG', a, .5), t.math('PINGPONG', b, .5)); lead = t.math('LESS_THAN', ln, .06)
            pane = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D', i={'Vector': t.n('ShaderNodeCombineXYZ', i={0: t.math('FLOOR', a), 1: t.math('FLOOR', b)}).outputs[0]})
            lit = t.math('LESS_THAN', t.math('FRACT', t.math('ADD', t.math('MULTIPLY', r, 5.3), t.math('MULTIPLY', oi, 37.))), t.math('ADD', .58, t.math('MULTIPLY', t.math('GREATER_THAN', r, 5.), .5)))
            t.set(bs.inputs['Base Color'], t.mix(lead, (.012, .014, .014, 1), (.05, .05, .052, 1))); t.set(bs.inputs['Roughness'], t.math('ADD', .08, t.math('MULTIPLY', lead, .4)))
            nb = t.n('ShaderNodeVectorMath', operation='SCALE', i={0: t.n('ShaderNodeVectorMath', operation='SUBTRACT', i={0: pane.outputs['Color'], 1: (.5, .5, .5)}).outputs[0], 'Scale': .10}).outputs[0]
            t.set(bs.inputs['Normal'], t.n('ShaderNodeVectorMath', operation='NORMALIZE', i={0: t.n('ShaderNodeVectorMath', operation='ADD', i={0: t.n('ShaderNodeNewGeometry').outputs['Normal'], 1: nb}).outputs[0]}).outputs[0])
            gn = t.n('ShaderNodeGroup'); gn.node_tree = gl; warm = t.mix(t.math('FRACT', t.math('MULTIPLY', r, 17.)), (1., .30, .07, 1), (1., .46, .15, 1))
            st = t.math('MULTIPLY', t.math('MULTIPLY', lit, t.math('SUBTRACT', 1., lead)), t.math('MULTIPLY', gn.outputs[0], t.ramp(t.noise(oc, 1.5, 1.), .25, .75, .25, 1.4)))
            t.set(bs.inputs['Emission Color'], warm); t.set(bs.inputs['Emission Strength'], t.math('MULTIPLY', st, t.math('ADD', .22, t.math('MULTIPLY', t.math('FRACT', t.math('MULTIPLY', r, 71.)), .6))))
            mt.cycles.emission_sampling = 'NONE'   # glow is seen, not sampled as a light (keeps renders cheap)
    return mats


# ------------------------------------------------------------------ assembly
def finish(m, name, mats, mirror=False, pre='houses_'):
    flush(m)
    P = []; UV = []; tot = []; mi = []; rn = []; lp = []
    for blk, k in ((m.q, 4), (m.t, 3)):
        for p, u, mt, r, l_ in blk:
            n = len(p); P.append(p.reshape(-1, 3)); UV.append(u.reshape(-1, 2)); tot.append(np.full(n, k)); mi.append(np.full(n, mt)); rn.append(r); lp.append(np.asarray(l_).ravel())
    P = np.concatenate(P); UV = np.concatenate(UV); tot = np.concatenate(tot); mi = np.concatenate(mi); rn = np.concatenate(rn); lp = np.concatenate(lp)
    ch = np.array(m.chim, float).reshape(-1, 3); g = random.Random(len(name) * 7 + sum(map(ord, name)))
    lx, ly = g.uniform(-.012, .012), g.uniform(-.008, .008)
    if m.lean: lx, ly = m.lean
    ph = [g.uniform(0, 6) for _ in range(6)]
    special = 'gate' in name or 'church' in name
    k = .4 if special else 1.
    def warp(A):   # hand-built, settled over centuries
        x, y, z = A.T.copy(); h = np.clip(z, 0, 22)
        bend = 1. + (h / 14. if m.lean else 0.); x2 = x + k * (lx * h * bend + .035 * np.sin(.55 * z + ph[0] + .3 * y) * np.minimum(h, 1.5)); y2 = y + k * (ly * h * bend + .03 * np.sin(.5 * z + ph[1] + .35 * x) * np.minimum(h, 1.5))
        z2 = z + k * .035 * np.sin(.6 * x + ph[2]) * np.sin(.5 * y + ph[3]) * np.minimum(h, 2.); return np.stack([x2, y2, z2], 1)
    P = warp(P); ch = warp(ch) if len(ch) else ch; mt_ = {}
    for q in ('signs', 'hooks'): a = np.array(getattr(m, q), float).reshape(-1, 3); mt_[q] = warp(a) if len(a) else a
    a = np.array([c[0] for c in m.counters], float).reshape(-1, 3); mt_['counters'] = np.concatenate([warp(a), np.array([c[1:] for c in m.counters], float)], 1) if len(a) else np.zeros((0, 5))
    if mirror:
        P[:, 0] *= -1; ch[:, 0] *= -1
        for a in mt_.values(): a[:, 0] *= -1
    m.mounts = mt_
    old = bpy.data.meshes.get(pre + name)
    if old: bpy.data.meshes.remove(old)
    me = bpy.data.meshes.new(pre + name); nl = len(P)
    if mirror:   # keep outward winding
        st0 = np.concatenate([[0], np.cumsum(tot)[:-1]]); idx = np.concatenate([np.arange(s + t - 1, s - 1, -1) for s, t in zip(st0, tot)]); P = P[idx]; UV = UV[idx]; lp = lp[idx]
    me.vertices.add(nl); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(nl); me.loops.foreach_set('vertex_index', np.arange(nl, dtype=np.int32))
    me.polygons.add(len(tot)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32))
    me.polygons.foreach_set('material_index', mi.astype(np.int32))
    for mt in mats: me.materials.append(mt)
    uvl = me.uv_layers.new(name='UVMap'); uvl.data.foreach_set('uv', UV.astype(np.float32).ravel())
    at = me.attributes.new('hrnd', 'FLOAT', 'FACE'); at.data.foreach_set('value', rn.astype(np.float32)); a2 = me.attributes.new('hlip', 'FLOAT', 'CORNER'); a2.data.foreach_set('value', lp.astype(np.float32)); me.update(calc_edges=True); me.validate()
    wall = np.isin(np.repeat(mi, tot), [PLASTER, PLANK, STONE]) & (P[:, 2] > .5)
    return me, P, P[wall], ch


def purge(col):
    for c in list(col.children): purge(c)
    for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(col)


SHED = {v[0] for v in VARIANTS if not v[0].startswith('st') or v[0] == 'stone3'} - {'inn', 'guild_hall', 'church', 'turret', 'gate_tower_a', 'gate_tower_b', 'mill_house'}   # plain houses, seen from above in the dive

def build(ctx):
    import time; t0 = time.time()
    scene = ctx['scene']
    for n in ('EM_lib_houses', 'EM_lib_houses_hero', 'EM_lib_houses_far', 'EM_houses'):
        c = bpy.data.collections.get(n)
        if c: purge(c)
    top = bpy.data.collections.new('EM_houses'); scene.collection.children.link(top); libs = {}
    for lod, n in ((1, 'EM_lib_houses'), (2, 'EM_lib_houses_hero'), (0, 'EM_lib_houses_far')): lib = bpy.data.collections.new(n); top.children.link(lib); lib.hide_render = True; lib.hide_viewport = True; libs[lod] = lib
    mats = make_materials(ctx['project']); tris = 0; info = []; only = ctx.get('houses_only'); TL = {0: 0, 1: 0, 2: 0}; MD = {}
    for name, fn, seed in VARIANTS:
        if only and name not in only: continue
        for lod in (1, 2, 0):
            if lod == 2 and name not in HERO: continue
            m = MB(seed, lod); m.shed = name in SHED; tag = {0: 'f', 1: 'v', 2: 'h'}[lod]; kind = fn(m); me, P, W, ch = finish(m, name, mats, name in MIRROR, f'houses_{tag}_')
            ob = bpy.data.objects.new(f'houses_{tag}_{name}', me); ob.pass_index = 1 if kind in ('church', 'guild_hall', 'gate_tower', 'house_turret') else 0; c = bpy.data.collections.new(f'houses_{tag}_{name}'); libs[lod].children.link(c); c.objects.link(ob)
            nt = len(me.loops) // 2; tris += nt; TL[lod] += nt
            if lod == 1:
                mn, mx = P.min(0), P.max(0); wn, wx = W.min(0), W.max(0)
                if m.dims: wn = np.array([-m.dims[0] / 2, -m.dims[1] / 2]); wx = -wn
                MD = dict(kind=kind, variant=name, width=float(max(-wn[0], wx[0]) * 2), depth=float(max(-wn[1], wx[1]) * 2), roof_width=float(mx[0] - mn[0]), roof_depth=float(mx[1] - mn[1]), height=float(mx[2]), overhang=float(m.over + (m.lean[1] * 12 * 1.8 if m.lean else 0)), has_hero=int(name in HERO),
                          wall_min=[float(wn[0]), float(wn[1])], wall_max=[float(wx[0]), float(wx[1])], chimneys_json=json.dumps(np.round(ch, 3).tolist()), **{q + '_json': json.dumps(np.round(a, 3).tolist()) for q, a in m.mounts.items()}); CH_ = [float(x) for x in ch.ravel()]
            for k, v in dict(MD, lod={0: 'far', 1: 'mid', 2: 'hero'}[lod]).items(): c[k] = v; ob[k] = v
            c['chimneys'] = ob['chimneys'] = CH_   # flat x,y,z,x,y,z...
            if lod == 1: info.append(dict(name=c.name, tris=nt, **{k: (json.loads(v) if k.endswith('_json') else v) for k, v in MD.items()}))
    print('HOUSES tris far/mid/hero', TL)
    print(f'HOUSES built {len(info)} variants, {tris} tris, {time.time() - t0:.1f}s')
    if only: return top   # partial test builds must not overwrite the published list
    try: json.dump(info, open(os.path.join(ctx['project'], 'modules', 'houses', 'variants.json'), 'w'), indent=1)
    except OSError as e: print('houses: variants.json not written', e)
    return top
