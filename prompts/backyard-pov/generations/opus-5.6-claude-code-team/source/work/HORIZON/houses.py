"""Parametric American suburban houses as plain meshes. Real clapboard courses, windows with frames, blinds and rooms behind, gutters, vents, chimneys. Used by build.py."""
import math, random
import numpy as np

class MB:                                         # mesh builder: quads/tris with a material key and metric UVs
    def __init__(s): s.v, s.f, s.m, s.uv = [], [], [], []
    def poly(s, pts, mat, uv=None):
        i = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(i, i + len(pts)))); s.m.append(mat)
        if uv is None:
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = pts[0], pts[1], pts[2]; ux, uy, uz, vx, vy, vz = bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az; nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx; l = math.sqrt(nx * nx + ny * ny + nz * nz) or 1e-9; nx, ny, nz = nx / l, ny / l, nz / l
            if abs(nz) > .9: a = (1., 0., 0.)
            else: h = math.hypot(nx, ny); a = (-ny / h, nx / h, 0.)
            b = (ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]); uv = [(q[0] * a[0] + q[1] * a[1] + q[2] * a[2], q[0] * b[0] + q[1] * b[1] + q[2] * b[2]) for q in pts]
        s.uv += list(uv)
    def box(s, x0, x1, y0, y1, z0, z1, mat, skip=""):
        A, B, C, D, E, F, G, H = (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)
        for k, q in dict(b=(D, C, B, A), t=(E, F, G, H), s=(A, B, F, E), e=(B, C, G, F), n=(C, D, H, G), w=(D, A, E, H)).items():
            if k not in skip: s.poly(q, mat)
    def cyl(s, x, y, z0, z1, r, mat, n=10, r1=None):
        r1 = r if r1 is None else r1; a = [2 * math.pi * i / n for i in range(n)]
        for i in range(n):
            p, q = a[i], a[(i + 1) % n]; s.poly([(x + r * math.cos(p), y + r * math.sin(p), z0), (x + r * math.cos(q), y + r * math.sin(q), z0), (x + r1 * math.cos(q), y + r1 * math.sin(q), z1), (x + r1 * math.cos(p), y + r1 * math.sin(p), z1)], mat)
        s.poly([(x + r1 * math.cos(p), y + r1 * math.sin(p), z1) for p in a], mat)
    def tube(s, pts, r, mat, n=5):
        pts = [np.array(p, float) for p in pts]; rings = []
        for i, p in enumerate(pts):
            t = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; t /= np.linalg.norm(t); x = np.cross(t, [0, 0, 1.] if abs(t[2]) < .9 else [1., 0, 0]); x /= np.linalg.norm(x); y = np.cross(t, x); rings.append([p + r * (math.cos(6.2832 * k / n) * x + math.sin(6.2832 * k / n) * y) for k in range(n)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n): s.poly([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]], mat, [(0, 0)] * 4)

class Face:                                       # a wall plane: P(s, z, out)
    def __init__(f, O, u): f.O = O; f.u = u; f.n = (u[1], -u[0])
    def P(f, s, z, o=0.0): return (f.O[0] + f.u[0] * s + f.n[0] * o, f.O[1] + f.u[1] * s + f.n[1] * o, z)
    def quad(f, m, s0, s1, z0, z1, o, mat): m.poly([f.P(s0, z0, o), f.P(s1, z0, o), f.P(s1, z1, o), f.P(s0, z1, o)], mat, [(s0, z0), (s1, z0), (s1, z1), (s0, z1)])
    def bar(f, m, s0, s1, z0, z1, o0, o1, mat):   # a board standing proud of the wall
        P = f.P; f.quad(m, s0, s1, z0, z1, o1, mat)
        m.poly([P(s0, z0, o0), P(s0, z0, o1), P(s0, z1, o1), P(s0, z1, o0)], mat); m.poly([P(s1, z0, o1), P(s1, z0, o0), P(s1, z1, o0), P(s1, z1, o1)], mat)
        m.poly([P(s0, z1, o1), P(s1, z1, o1), P(s1, z1, o0), P(s0, z1, o0)], mat); m.poly([P(s0, z0, o0), P(s1, z0, o0), P(s1, z0, o1), P(s0, z0, o1)], mat)

def span(prof, z):                                # interval of s where the wall top profile is above z
    s0 = s1 = None
    for (a, za), (b, zb) in zip(prof, prof[1:]):
        if max(za, zb) < z: continue
        if za >= z: lo = a
        else: lo = a + (b - a) * (z - za) / (zb - za)
        hi = b if zb >= z else a + (b - a) * (z - za) / (zb - za)
        s0 = lo if s0 is None else min(s0, lo); s1 = hi if s1 is None else max(s1, hi)
    return (s0, s1) if s0 is not None else (0, 0)

def wall(m, f, prof, z0, ops, style, rng, mat="wall"):
    top = max(z for _, z in prof); exp = dict(lap=.115, alum=.20, wide=.155).get(style)
    if exp: rows = [z0 + i * exp for i in range(int((top - z0) / exp) + 1)] + [top]
    else: rows = sorted({z0, top} | {z for _, z in prof if z > z0} | {z for o in ops for z in (o[2], o[3]) if z0 < z < top})
    for a, b in zip(rows, rows[1:]):
        if b - a < 1e-4: continue
        c = (a + b) / 2; la, ra = span(prof, a + 1e-6); lb, rb = span(prof, b - 1e-6)
        if ra - la < .02: continue
        cuts = sorted((o[0], o[1]) for o in ops if o[2] < c < o[3]); x = None; segs = []; cur = None
        for s0, s1 in cuts: segs.append((cur, s0)); cur = s1
        segs.append((cur, None)); j = rng.uniform(-.0015, .0015) if exp else 0; o0 = .014 + j if exp else 0
        for s0, s1 in segs:
            A, D = (la, lb) if s0 is None else (s0, s0); B, C = (ra, rb) if s1 is None else (s1, s1)
            if B - A < .005 and C - D < .005: continue
            m.poly([f.P(A, a, o0), f.P(B, a, o0), f.P(C, b, 0), f.P(D, b, 0)], mat, [(A, a), (B, a), (C, b), (D, b)])
            if exp: m.poly([f.P(A, a, 0), f.P(B, a, 0), f.P(B, a, o0), f.P(A, a, o0)], mat, [(A, a), (B, a), (B, a), (A, a)])

def window(m, f, s, z, w, h, rng, kind="dh", grid=False, trim=.09, shut=None, inside=None):
    """s = centre, z = sill. kind dh = double hung, sl = slider, fx = fixed, door = sliding patio door"""
    a, b = s - w / 2, s + w / 2; T = trim
    for q in ((a - T, a, z - .02, z + h + T), (b, b + T, z - .02, z + h + T), (a, b, z + h, z + h + T)): f.bar(m, *q, 0, .028, "trim")
    f.bar(m, a - T - .03, b + T + .03, z - .055, z, 0, .06, "trim")
    F = .045; f.bar(m, a, a + F, z, z + h, -.05, -.005, "frame"); f.bar(m, b - F, b, z, z + h, -.05, -.005, "frame"); f.bar(m, a + F, b - F, z, z + F, -.05, -.005, "frame"); f.bar(m, a + F, b - F, z + h - F, z + h, -.05, -.005, "frame")
    for q in ((a, a), (b, b)): m.poly([f.P(q[0], z, -.12), f.P(q[0], z, 0), f.P(q[0], z + h, 0), f.P(q[0], z + h, -.12)], "frame")
    if kind == "dh": f.bar(m, a + F, b - F, z + h * .5 - .022, z + h * .5 + .022, -.045, -.012, "frame"); f.quad(m, a + F, b - F, z + F, z + h * .5, -.036, "glass"); f.quad(m, a + F, b - F, z + h * .5, z + h - F, -.022, "glass")
    else:
        k = 2 if kind in ("sl", "door") else 1; q = np.linspace(a + F, b - F, k + 1)
        for i in range(k): f.quad(m, q[i], q[i + 1], z + F, z + h - F, -.022 - .014 * i, "glass")
        if k == 2: f.bar(m, q[1] - .025, q[1] + .025, z + F, z + h - F, -.05, -.012, "frame")
    if grid:
        nx = max(2, round(w / .3)); nz = max(2, round(h / .38))
        for i in range(1, nx): x = a + w * i / nx; f.bar(m, x - .009, x + .009, z + F, z + h - F, -.034, -.018, "frame")
        for i in range(1, nz):
            if kind == "dh" and abs(i / nz - .5) < .05: continue
            y = z + h * i / nz; f.bar(m, a + F, b - F, y - .009, y + .009, -.034, -.018, "frame")
    if shut:
        for x0, x1 in ((a - T - .05 - .34, a - T - .05), (b + T + .05, b + T + .05 + .34)): f.bar(m, x0, x1, z - .02, z + h + .05, 0, .035, "shutter")
    k = inside or rng.choice(["blind", "blind", "half", "curtain", "curtain", "sheer", "dark", "dark"])
    f.quad(m, a - .05, b + .05, z - .05, z + h + .05, -1.6 if k != "blind" else -.4, "dark")          # the room
    for q0, q1, zz0, zz1 in ((a - .05, a - .05, z, z + h), (b + .05, b + .05, z, z + h)): m.poly([f.P(q0, zz0, -1.6), f.P(q0, zz0, -.12), f.P(q0, zz1, -.12), f.P(q0, zz1, -1.6)], "dark")
    m.poly([f.P(a - .05, z + h + .02, -.12), f.P(b + .05, z + h + .02, -.12), f.P(b + .05, z + h + .02, -1.6), f.P(a - .05, z + h + .02, -1.6)], "dark"); m.poly([f.P(a - .05, z - .02, -1.6), f.P(b + .05, z - .02, -1.6), f.P(b + .05, z - .02, -.12), f.P(a - .05, z - .02, -.12)], "dark")
    if k in ("blind", "half"):
        lo = z + (0 if k == "blind" else h * rng.uniform(.3, .72)); n = max(3, int((z + h - lo) / .05)); tilt = rng.uniform(.012, .022)
        for i in range(n): y = lo + (z + h - lo) * i / n; dz = (z + h - lo) / n; m.poly([f.P(a + .03, y, -.115 + tilt), f.P(b - .03, y, -.115 + tilt), f.P(b - .03, y + dz * .96, -.115), f.P(a + .03, y + dz * .96, -.115)], "blind")
    if k in ("curtain", "sheer"):
        op = rng.uniform(.18, .42) if k == "curtain" else .5; mt = rng.choice(["curt1", "curt2", "curt3"]) if k == "curtain" else "sheer"
        for s0, s1 in ((a, a + w * op), (b - w * op, b)):
            n = max(8, int((s1 - s0) / .035)); xs = np.linspace(s0, s1, n + 1); os_ = [-.13 - .022 * math.sin(i * 1.9 + s0 * 7) - .01 * math.sin(i * .73) for i in range(n + 1)]
            for i in range(n): m.poly([f.P(xs[i], z - .02, os_[i]), f.P(xs[i + 1], z - .02, os_[i + 1]), f.P(xs[i + 1], z + h, os_[i + 1]), f.P(xs[i], z + h, os_[i])], mt)

def slab(m, pts, du, dv, mat, rng, sag=.012, grid=.6):
    """roof plane from 4 corners (eave L, eave R, ridge R, ridge L), gently uneven, metric UV along du (eave) and dv (up slope)"""
    A, B, C, D = [np.array(p, float) for p in pts]; nu = max(1, int(np.linalg.norm(B - A) / grid)); nv = max(1, int(np.linalg.norm(D - A) / grid)); du = np.array(du, float); dv = np.array(dv, float); n = np.cross(du, dv); ph = [rng.uniform(0, 6) for _ in range(4)]; g = {}
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv; p = (A * (1 - u) + B * u) * (1 - v) + (D * (1 - u) + C * u) * v; x, y = p @ du, p @ dv; e = 1 if 0 < j < nv and 0 < i < nu else 0
            g[i, j] = (p + n * sag * e * (math.sin(x * .9 + ph[0]) * .5 + math.sin(y * 1.7 + ph[1]) * .3 + .35 * math.sin(x * 2.6 + y + ph[2]) - .5), (x, y))
    for j in range(nv):
        for i in range(nu):
            q = [g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1]]; m.poly([a[0] for a in q], mat, [a[1] for a in q])

def caps(m, P, Q, e1, e2, rng):
    """ridge / hip caps: overlapping folded pieces"""
    P, Q = np.array(P, float), np.array(Q, float); L = np.linalg.norm(Q - P); n = max(1, int(L / .24)); d = (Q - P) / L; up = np.array([0, 0, 1.0]); e1 = np.array(e1, float); e2 = np.array(e2, float)
    for i in range(n):
        a = P + d * L * i / n; b = P + d * (L * (i + 1) / n + .02); la, lb = .030, .012; j = rng.uniform(-.005, .005); u = rng.uniform(0, 4)
        for e in (e1, e2): m.poly([a + up * la, a + e * .15 + up * (la - .004 + j), b + e * .15 + up * lb, b + up * lb] if np.cross(d, e)[2] < 0 else [a + up * la, b + up * lb, b + e * .15 + up * lb, a + e * .15 + up * (la - .004 + j)], "roof", [(u, .02), (u + .15, .02), (u + .15, .12), (u, .12)])

def gable(m, x0, x1, y0, y1, ze, pitch, axis, rng, ov=.42, rk=.28, gutter=True, down=True, base=0.0, ends=(1, 1)):
    """axis x = ridge along x. returns ridge z and the gable wall profile for the end walls. ze = wall top"""
    X = axis == "x"; w = (y1 - y0) if X else (x1 - x0); zr = ze + pitch * w / 2; th = .13; L = lambda a, b, z: (a, b, z) if X else (b, a, z)
    a0, a1 = (x0, x1) if X else (y0, y1); b0, b1 = (y0, y1) if X else (x0, x1); c = (b0 + b1) / 2; a0 -= rk * ends[0]; a1 += rk * ends[1]; cs = math.hypot(1, pitch); zt = ze + .10; zl = zt - pitch * ov; zR = zt + pitch * w / 2
    for sg, be in ((1, b0 - ov), (-1, b1 + ov)):
        lo, hi = (a0, a1) if (sg > 0) == X else (a1, a0); E = L(lo, be, zl); F = L(hi, be, zl); G = L(hi, c, zR); H = L(lo, c, zR); du = np.array(F) - np.array(E); du = du / np.linalg.norm(du); dv = np.array(H) - np.array(E); dv = dv / np.linalg.norm(dv)
        slab(m, (E, F, G, H), du, dv, "roof", rng); o = lambda p: (p[0], p[1], p[2] - th)
        m.poly([o(E), o(F), F, E], "trim"); m.poly([F, o(F), o(G), G], "trim"); m.poly([o(E), E, H, o(H)], "trim")                                          # fascia and rakes
        bi = be + sg * ov; m.poly([o(F), o(E), L(lo, bi, zl - th + .01), L(hi, bi, zl - th + .01)], "soffit"); m.poly([L(hi, bi, zl - th + .01), L(lo, bi, zl - th + .01), o(H), o(G)], "soffit")
        if gutter:
            y = be - sg * .055; q0, q1 = min(lo, hi) + .02, max(lo, hi) - .02; g = [L(q0, y - .055, 0), L(q1, y + .055, 0)]; m.box(min(g[0][0], g[1][0]), max(g[0][0], g[1][0]), min(g[0][1], g[1][1]), max(g[0][1], g[1][1]), zl - .125, zl - .015, "gutter", skip="t"); m.poly([L(q0, y - .05, zl - .04), L(q1, y - .05, zl - .04), L(q1, y + .05, zl - .04), L(q0, y + .05, zl - .04)], "dark")
            if down:
                q = (q0 + .25 + rk) if rng.random() < .5 else (q1 - .25 - rk); wy = b0 - .05 if sg > 0 else b1 + .05; m.tube([L(q, y, zl - .11), L(q, y + sg * .02, zl - .2), L(q, wy, zl - .2 - ov * .55), L(q, wy, base + .15)], .035, "gutter", 4)
    dn = 1 / cs; e = pitch / cs; caps(m, L(a0, c, zR), L(a1, c, zR), L(0, -dn, -e), L(0, dn, -e), rng); return zR, [(0, ze), (w / 2, zr), (w, ze)]

def hip(m, x0, x1, y0, y1, ze, pitch, rng, ov=.5, base=0.0):
    w, d = x1 - x0, y1 - y0; h = min(w, d) / 2 + ov; zl = ze + .10 - pitch * ov; zR = zl + pitch * h; X0, X1, Y0, Y1 = x0 - ov, x1 + ov, y0 - ov, y1 + ov; xc, yc = (x0 + x1) / 2, (y0 + y1) / 2
    R0, R1 = ((X0 + h, yc, zR), (X1 - h, yc, zR)) if w >= d else ((xc, Y0 + h, zR), (xc, Y1 - h, zR)); A, B, C, D = (X0, Y0, zl), (X1, Y0, zl), (X1, Y1, zl), (X0, Y1, zl); k = math.hypot(1, pitch); th = .13; e = pitch / k; q = 1 / k
    P = [(A, B, R1, R0), (B, C, R1, R1), (C, D, R0, R1), (D, A, R0, R0)] if w >= d else [(A, B, R0, R0), (B, C, R1, R0), (C, D, R1, R1), (D, A, R0, R1)]
    for pts, du, dv in zip(P, ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0)), ((0, q, e), (-q, 0, e), (0, -q, e), (q, 0, e))):
        slab(m, pts, du, dv, "roof", rng); a, b = pts[0], pts[1]; m.poly([(a[0], a[1], a[2] - th), (b[0], b[1], b[2] - th), b, a], "trim"); n = (du[1], -du[0]); g = lambda p, o, z: (p[0] + n[0] * o, p[1] + n[1] * o, zl + z)
        m.poly([g(a, .11, -.125), g(b, .11, -.125), g(b, .11, -.015), g(a, .11, -.015)], "gutter"); m.poly([g(b, 0, -.125), g(b, .11, -.125), g(a, .11, -.125), g(a, 0, -.125)], "gutter"); m.poly([g(a, .11, -.03), g(b, .11, -.03), g(b, 0, -.03), g(a, 0, -.03)], "dark")
    m.poly([(X0, Y1, zl - th), (X1, Y1, zl - th), (X1, Y0, zl - th), (X0, Y0, zl - th)], "soffit"); caps(m, R0, R1, (0, -q, -e) if w >= d else (-q, 0, -e), (0, q, -e) if w >= d else (q, 0, -e), rng)
    for c, r, a, b in ((A, R0, (0, -1, 0), (-1, 0, 0)), (B, R1 if w >= d else R0, (0, -1, 0), (1, 0, 0)), (C, R1, (0, 1, 0), (1, 0, 0)), (D, R0 if w >= d else R1, (0, 1, 0), (-1, 0, 0))):
        t = np.array(r) - np.array(c); t /= np.linalg.norm(t); up = np.array([0, 0, 1.]); mk = lambda v: (lambda w_: w_ / np.linalg.norm(w_))(np.array(v, float) - t * (np.array(v, float) @ t) - up * .35); caps(m, c, r, mk((b[0], b[1], 0)) * .9, mk(a) * .9, rng)
    for x, y in ((x0 + .3, y0 - .05), (x1 - .3, y1 + .05)): m.tube([(x, y - .4 if y < yc else y + .4, zl - .1), (x, y, zl - .4), (x, y, base + .15)], .035, "gutter", 4)
    return zR

def chimney(m, x, y, z0, z1, w, d, rng):
    m.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z0, z1 - .18, "brick"); m.box(x - w / 2 - .03, x + w / 2 + .03, y - d / 2 - .03, y + d / 2 + .03, z1 - .18, z1 - .09, "brick"); m.box(x - w / 2 - .06, x + w / 2 + .06, y - d / 2 - .06, y + d / 2 + .06, z1 - .09, z1, "concrete"); m.cyl(x + .02, y, z1, z1 + .28, .12, "clay", 10); m.box(x - .2, x + .2, y - .2, y + .2, z1 + .42, z1 + .44, "metal")
    for a, b in ((-.17, -.17), (.17, -.17), (.17, .17), (-.17, .17)): m.cyl(x + a, y + b, z1, z1 + .42, .008, "metal", 4)
def pipe(m, x, y, z, h, r=.045, mat="pvc"): m.cyl(x, y, z - .25, z + h, r, mat, 8); m.cyl(x, y, z - .12, z + .07, r * 2.2, "lead", 8, r * 1.1)
def flue(m, x, y, z, h=.75): m.cyl(x, y, z - .3, z + h, .085, "metal", 10); m.cyl(x, y, z + h, z + h + .05, .10, "metal", 10, .17); m.cyl(x, y, z + h + .05, z + h + .17, .17, "metal", 10, .15); m.cyl(x, y, z + h + .17, z + h + .24, .15, "metal", 10, .03)
def turtle(m, x, y, z, pitch, sg): m.box(x - .2, x + .2, y - .2, y + .2, z - .05, z + .13 , "vent")
def dish(m, x, y, z, az):
    m.tube([(x, y, z - .1), (x, y, z + .45), (x + .1 * math.cos(az), y + .1 * math.sin(az), z + .55)], .02, "metal", 6); c = np.array([x + .12 * math.cos(az), y + .12 * math.sin(az), z + .62]); f = np.array([math.cos(az) * .8, math.sin(az) * .8, .6]); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); prev = None
    for k in range(1, 5):
        rr = .29 * k / 4; ring = [c + (r * math.cos(6.2832 * i / 18) + u * 1.12 * math.sin(6.2832 * i / 18)) * rr + f * .28 * rr * rr / .29 for i in range(18)]
        for i in range(18): m.poly([c, ring[i], ring[(i + 1) % 18]] if prev is None else [prev[i], ring[i], ring[(i + 1) % 18], prev[(i + 1) % 18]], "dish")
        prev = ring
    m.tube([c - u * .3, c + f * .36 - u * .12], .012, "metal", 5); q = c + f * .37 - u * .1; m.box(q[0] - .04, q[0] + .04, q[1] - .04, q[1] + .04, q[2] - .04, q[2] + .05, "pvc")
def aerial(m, x, y, z, az, h=1.9):
    m.tube([(x, y, z - .6), (x + .02, y, z + h)], .016, "metal", 6); d = np.array([math.cos(az), math.sin(az), .02]); s = np.array([-d[1], d[0], 0]); c = np.array([x + .015, y, z + h - .08]); m.tube([c - d * .75, c + d * .95], .010, "metal", 5)
    for i in range(11): t = -.7 + i * .16; l = .52 - i * .030; b = s * l + (np.array([0, 0, (-.03 if i == 4 else .0)])); m.tube([c + d * t - s * l, c + d * t + b], .005, "metal", 4)
def pv(m, E, du, dv, n, cols, rows, w=1.0, h=1.68, up=.10):
    """solar array on a roof plane. E = lower left corner on the shingles"""
    E, du, dv, n = [np.array(q, float) for q in (E, du, dv, n)]
    for r in range(rows):
        for c in range(cols):
            a = E + du * c * (w + .02) + dv * r * (h + .02) + n * up; q = [a, a + du * w, a + du * w + dv * h, a + dv * h]; m.poly([p + n * .001 for p in q], "alu"); i = [a + du * .02 + dv * .02, a + du * (w - .02) + dv * .02, a + du * (w - .02) + dv * (h - .02), a + du * .02 + dv * (h - .02)]; m.poly([p + n * .003 for p in i], "pv", [(0, 0), (6, 0), (6, 10), (0, 10)])
            for j in range(4): p, s = q[j], q[(j + 1) % 4]; m.poly([p - n * .04, s - n * .04, s, p], "alu")
    for r in range(rows): a = E + dv * (r * (h + .02) + .4); m.tube([a + n * .05 - du * .05, a + n * .05 + du * (cols * (w + .02) + .05)], .02, "alu", 4)

def faces(x0, x1, y0, y1): return dict(S=Face((x0, y0), (1, 0)), E=Face((x1, y0), (0, 1)), N=Face((x1, y1), (-1, 0)), W=Face((x0, y1), (0, -1)))

def house(cfg, seed):
    """cfg: blocks = list of dict(rect, base, ze, roof, style{S,E,N,W} or str, win{face: [(s, z, w, h, kind, opts)]}); extra = callable(mb, rng, info)"""
    rng = random.Random(seed); m = MB(); info = []
    for b in cfg["blocks"]:
        x0, x1, y0, y1 = b["rect"]; base = b.get("base", .35); ze = b["ze"]; F = faces(x0, x1, y0, y1); r = b["roof"]; prof = {}
        if r[0] == "gable": zr, p = gable(m, x0, x1, y0, y1, ze, r[1], r[2], rng, ov=r[3] if len(r) > 3 else .42, base=0, down=b.get("down", True)); prof = {k: p for k in (("E", "W") if r[2] == "x" else ("S", "N"))}
        elif r[0] == "hip": zr = hip(m, x0, x1, y0, y1, ze, r[1], rng)
        elif r[0] == "shed":          # single slope falling to -y
            zr = ze + r[1] * (y1 - y0); k = math.hypot(1, r[1]); slab(m, [(x0 - .25, y0 - .35, ze + .1 - .35 * r[1]), (x1 + .25, y0 - .35, ze + .1 - .35 * r[1]), (x1 + .25, y1, zr + .1), (x0 - .25, y1, zr + .1)], (1, 0, 0), (0, 1 / k, r[1] / k), "roof", rng); q = ze + .1 - .35 * r[1]; m.box(x0 - .25, x1 + .25, y0 - .35, y0 - .33, q - .16, q - .01, "trim"); m.box(x0 - .24, x1 + .24, y0 - .46, y0 - .35, q - .13, q - .02, "gutter")
            m.poly([(x0 - .25, y1, zr - .05), (x1 + .25, y1, zr - .05), (x1 + .25, y0 - .35, q - .15), (x0 - .25, y0 - .35, q - .15)], "soffit"); prof = {"E": [(0, ze), (y1 - y0, zr)], "W": [(0, zr), (y1 - y0, ze)]}
        for k, f in F.items():
            L = (x1 - x0) if k in "SN" else (y1 - y0); st = b["style"] if isinstance(b["style"], str) else b["style"].get(k) or b["style"]["*"]; pr = prof.get(k, [(0, ze), (L, ze)])
            if k in b.get("skip", ""): continue
            W = b.get("win", {}).get(k, []); ops = [(s - w / 2, s + w / 2, z, z + h) for s, z, w, h, *_ in W]; mat = "brick" if st == "brick" else "stucco" if st == "stucco" else "wall"
            wall(m, f, pr, base, ops, st, rng, mat); f.quad(m, 0, L, -1.2, base, -.03 if st != "brick" else .0, "concrete")
            if mat != "brick":                      # runs of dirty water under the sills and from the wall foot, thin decals just proud of the boards
                for s, z, w, h, *o in W:
                    if z > .9 and rng.random() < .8: g = rng.uniform(.5, 1.15); f.quad(m, s - w / 2 - .12, s + w / 2 + .12, z - .06 - g, z - .06, .0165, "stain"); q0 = rng.uniform(0, 9); m.uv[-4:] = [(q0, 0), (q0 + w, 0), (q0 + w, 1), (q0, 1)]
            for s, z, w, h, *o in W: window(m, f, s, z, w, h, rng, o[0] if o else "dh", **(o[1] if len(o) > 1 else {}))
            if mat == "wall":
                for s0, s1 in ((-.02, .085), (L - .085, L + .02)): f.bar(m, s0, s1, base - .02, ze - .05, 0, .030, "trim")
                if k in prof and r[0] == "gable": s = L / 2; z = ze + (max(q[1] for q in pr) - ze) * .62; f.bar(m, s - .2, s + .2, z, z + .5, 0, .03, "trim"); [f.bar(m, s - .16, s + .16, z + .04 + i * .055, z + .075 + i * .055, .03, .042, "vent") for i in range(8)]
        info.append(dict(ze=ze, zr=zr, rect=(x0, x1, y0, y1), F=F))
    if cfg.get("extra"): cfg["extra"](m, rng, info)
    return m
