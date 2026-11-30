"""tower.py - the drowned town's belfry, painted block by block (every stone, tile, barnacle and weed
strand is its own brush mark)."""
import math
import numpy as np
from core import *
from bell import draw_bell
import ext

TOWER_X = ext.TOWER_X
OPEN_HALF = 1.22
SILL = 3.2
SPRING = 5.85
BELL_H = 1.9
BELL_TOP_Y = 6.45


class Tower:
    def __init__(self, cam, cx=TOWER_X, cz=0.0, rot=26.0, a=2.15):
        self.cam, self.cx, self.cz, self.rot, self.a = cam, cx, cz, math.radians(rot), a
        self.corner = {0: ((-a, -a), (a, -a)), 1: ((a, -a), (a, a)), 2: ((a, a), (-a, a)), 3: ((-a, a), (-a, -a))}
        self.nrm = {0: (0, -1), 1: (1, 0), 2: (0, 1), 3: (-1, 0)}

    def W3(self, lx, y, lz):
        c, s = math.cos(self.rot), math.sin(self.rot)
        return np.array([self.cx + lx * c + lz * s, y, self.cz - lx * s + lz * c])

    def fp(self, fid, u, v, depth=0.0):
        A, B = self.corner[fid]
        lx = A[0] + (B[0] - A[0]) * u
        lz = A[1] + (B[1] - A[1]) * u
        nx, nz = self.nrm[fid]
        return self.W3(lx + nx * depth, v, lz + nz * depth)

    def visible(self, fid):
        nx, nz = self.nrm[fid]
        c, s = math.cos(self.rot), math.sin(self.rot)
        n = np.array([nx * c + nz * s, 0, -nx * s + nz * c])
        p = self.fp(fid, 0.5, 4.0)
        return np.dot(n, self.cam.pos - p) > 0

    def pr(self, p):
        return self.cam.project(p)[..., :2]


def stone_col(rs, v, fid, amb=1.0):
    k = 0.60 + 0.48 * smoothstep(0, 9, v)
    base = C('#2f525c') * k * amb
    base = base * (1 + rs.randn() * 0.11) + rs.randn(3) * 0.012
    wet = smoothstep(2.6, 0.2, v)
    base = mix(base, C('#16343d') * 0.95, wet * 0.6)
    r = rs.rand()
    if r < 0.10:
        base = mix(base, C('#4c7d70'), 0.38)       # mossy block
    elif r < 0.16:
        base = mix(base, C('#7592a6'), 0.26)       # bleached block
    elif r < 0.21:
        base = mix(base, C('#2a3550'), 0.35)       # indigo-stained block
    return np.clip(base, 0, 1)


def paint_stone_quad(ctx, rs, q, col, hl=True, strokes=3):
    q = q + rs.randn(4, 2) * 0.8
    ctx.set_source_rgb(*col)
    poly_path(ctx, q, True)
    ctx.fill()
    ctx.save()
    poly_path(ctx, q, True)
    ctx.clip()
    wid = max(2.0, float(np.hypot(*(q[3] - q[0]))) * 0.5)
    for k in range(strokes):
        t0, t1 = rs.uniform(0.05, 0.95), rs.uniform(0.05, 0.95)
        p0 = q[0] * (1 - t0) + q[3] * t0
        p1 = q[1] * (1 - t1) + q[2] * t1
        c = np.clip(col * (1 + rs.randn() * 0.09) + rs.choice([-0.018, 0.018]), 0, 1)
        bristle(ctx, straight(p0[0], p0[1], p1[0], p1[1], rs.randn() * 0.05, 5), wid, c, rs, nb=4, alpha=0.5, dry=0.35)
    ctx.restore()
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    if hl:
        ctx.set_source_rgba(*np.clip(col * 1.5 + 0.03, 0, 1), 0.5)
        ctx.set_line_width(1.3)
        ctx.move_to(*q[0]); ctx.line_to(*q[1]); ctx.stroke()
    ctx.set_source_rgba(*(col * 0.42), 0.8)
    ctx.set_line_width(1.5)
    ctx.move_to(*q[3]); ctx.line_to(*q[2]); ctx.line_to(*q[1]); ctx.stroke()


def arch_outline(T, f, depth=0.0, n=14, half=OPEN_HALF, sill=SILL, spring=SPRING):
    a = T.a
    hw = half / (2 * a)
    uc = 0.5
    pts = [T.pr(T.fp(f, uc - hw, sill, depth)), T.pr(T.fp(f, uc - hw, spring, depth))]
    for k in range(1, n):
        th = math.pi * k / n
        pts.append(T.pr(T.fp(f, uc - hw * math.cos(th), spring + half * math.sin(th), depth)))
    pts.append(T.pr(T.fp(f, uc + hw, spring, depth)))
    pts.append(T.pr(T.fp(f, uc + hw, sill, depth)))
    return np.array(pts)


V_MIN = -1.3


def paint_face_wall(ctx, rs, T, f):
    a = T.a
    hw = OPEN_HALF / (2 * a)
    uc = 0.5
    v = V_MIN
    while v < 7.4:
        hgt = rs.uniform(0.36, 0.5)
        v1 = min(v + hgt, 7.4)
        u = -rs.uniform(0, 0.06)
        while u < 1.0:
            wu = rs.uniform(0.11, 0.2)
            u1 = min(u + wu, 1.0)
            u0 = max(u, 0.0)
            if u1 - u0 < 0.02:
                u = u1
                continue
            if (v >= SILL - 0.01) and (v1 <= SPRING + OPEN_HALF) and (u0 >= uc - hw - 0.04) and (u1 <= uc + hw + 0.04) and v1 < SPRING + 0.3:
                u = u1
                continue
            q = np.array([T.pr(T.fp(f, u0, v1)), T.pr(T.fp(f, u1, v1)), T.pr(T.fp(f, u1, v)), T.pr(T.fp(f, u0, v))])
            col = stone_col(rs, (v + v1) / 2, f) * (1.0 if f == 0 else 0.84)
            paint_stone_quad(ctx, rs, q, col)
            u = u1
        v = v1
    # cover any gap in the arch zone with wall colour below the arch crown
    # water stains: long dark vertical brush streaks beneath ledges
    for k in range(9):
        u = rs.uniform(0.02, 0.98)
        if abs(u - uc) < hw + 0.03:
            continue
        v0 = rs.uniform(4.0, 7.3)
        ln = rs.uniform(0.8, 3.0)
        p0 = T.pr(T.fp(f, u, v0))
        p1 = T.pr(T.fp(f, u + rs.randn() * 0.01, v0 - ln))
        bristle(ctx, straight(p0[0], p0[1], p1[0], p1[1], rs.randn() * 0.03, 8), rs.uniform(4, 12), C('#0a1b24'), rs, nb=5, alpha=0.22, dry=0.4)
    # opening
    op = arch_outline(T, f, 0.0, 16)
    return op


def paint_opening(ctx, rs, T, f, op, cam):
    ctx.set_source_rgb(*C('#06131b'))
    poly_path(ctx, op, True)
    ctx.fill()
    ctx.save()
    poly_path(ctx, op, True)
    ctx.clip()
    # glimpses of sky through the far arches
    for ff in range(4):
        if T.visible(ff):
            continue
        fo = arch_outline(T, ff, 0.0, 14)
        ctx.set_source_rgba(*C('#1b4452'), 0.8)
        poly_path(ctx, fo, True)
        ctx.fill()
        ctx.set_source_rgba(*C('#4f8f9a'), 0.16)
        poly_path(ctx, fo * 0.98 + fo.mean(0) * 0.02, True)
        ctx.fill()
    # inner wall teal reveal
    inner = arch_outline(T, f, -0.6, 16)
    ctx.set_source_rgba(*C('#0f2b38'), 0.9)
    poly_path(ctx, np.concatenate([op, inner[::-1]]), True)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    ctx.fill()
    ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    # beam & bell
    bell_top = T.W3(0, BELL_TOP_Y, 0)
    a = T.a
    b0 = cam.project(T.W3(-a * 0.95, BELL_TOP_Y + 0.12, 0))[:2]
    b1 = cam.project(T.W3(a * 0.95, BELL_TOP_Y + 0.12, 0))[:2]
    ctx.set_source_rgb(*C('#1a1818'))
    ctx.set_line_width(max(5, 0.30 * float(cam.scale_at(bell_top))))
    ctx.move_to(*b0); ctx.line_to(*b1); ctx.stroke()
    pal = dict(hi=C('#9ad2bd'), mid=C('#4a8f7e'), lo=C('#235a58'), deep=C('#112c35'), lip=C('#7c6034'), rim=C('#d8f3e4'))
    draw_bell(ctx, cam, bell_top, BELL_H, 0.0, 0.0, light=(-0.45, 0.35, 0.8), pal=pal, seed=5)
    ctx.restore()


def paint_face_trim(ctx, rs, T, f):
    a = T.a
    hw = OPEN_HALF / (2 * a)
    uc = 0.5
    nv = 12
    for k in range(nv):
        t0, t1 = math.pi * k / nv, math.pi * (k + 1) / nv
        qs = []
        for (tt, rr) in ((t0, OPEN_HALF), (t1, OPEN_HALF), (t1, OPEN_HALF + 0.42), (t0, OPEN_HALF + 0.42)):
            qs.append(T.pr(T.fp(f, uc - (rr / (2 * a)) * math.cos(tt), SPRING + rr * math.sin(tt))))
        col = stone_col(rs, 7.0, f) * (1.14 if f == 0 else 1.0)
        paint_stone_quad(ctx, rs, np.array(qs), col)
    # jamb stones
    for side in (-1, 1):
        for k in range(5):
            v0 = SILL + k * (SPRING - SILL) / 5
            v1 = v0 + (SPRING - SILL) / 5
            ua, ub = uc + side * hw, uc + side * (hw + 0.13)
            u0, u1 = min(ua, ub), max(ua, ub)
            q = np.array([T.pr(T.fp(f, u0, v1)), T.pr(T.fp(f, u1, v1)), T.pr(T.fp(f, u1, v0)), T.pr(T.fp(f, u0, v0))])
            paint_stone_quad(ctx, rs, q, stone_col(rs, 4.5, f) * 1.1)
    q = np.array([T.pr(T.fp(f, uc - hw - 0.03, SILL)), T.pr(T.fp(f, uc + hw + 0.03, SILL)),
                  T.pr(T.fp(f, uc + hw + 0.03, SILL - 0.34, 0.2)), T.pr(T.fp(f, uc - hw - 0.03, SILL - 0.34, 0.2))])
    paint_stone_quad(ctx, rs, q, C('#5a858f') * (1.0 if f == 0 else 0.8))
    for k in range(3):
        v0, v1 = 7.4 + k * 0.14, 7.4 + (k + 1) * 0.14
        d = 0.1 + 0.08 * k
        q = np.array([T.pr(T.fp(f, -0.04, v1, d)), T.pr(T.fp(f, 1.04, v1, d)), T.pr(T.fp(f, 1.04, v0, d)), T.pr(T.fp(f, -0.04, v0, d))])
        paint_stone_quad(ctx, rs, q, C('#4a7480') * (0.78 + 0.13 * k) * (1.0 if f == 0 else 0.84))


def paint_roof(ctx, rs, T):
    cam = T.cam
    ap = T.W3(0, 11.7, 0)
    eave = T.a + 0.62
    for f in range(4):
        if not T.visible(f):
            continue
        A, B = T.corner[f]
        sA = (A[0] * eave / T.a, A[1] * eave / T.a)
        sB = (B[0] * eave / T.a, B[1] * eave / T.a)
        pA = T.W3(sA[0], 7.5, sA[1])
        pB = T.W3(sB[0], 7.5, sB[1])
        rows = 15
        for r in range(rows):
            t0, t1 = r / rows, (r + 1) / rows

            def pt(e, t):
                p = pA * (1 - e) + pB * e
                p = p * (1 - t) + ap * t
                return p + np.array([0, 0.18 * math.sin(math.pi * min(t * 1.2, 1)) * (1 - t), 0])
            ntile = max(3, int(16 * (1 - t0) ** 0.9) + 2)
            for k in range(ntile):
                e0, e1 = k / ntile, (k + 1) / ntile
                q = np.array([cam.project(pt(e0, t1))[:2], cam.project(pt(e1, t1))[:2],
                              cam.project(pt(e1, t0))[:2], cam.project(pt(e0, t0))[:2]])
                col = np.array([0.19, 0.30, 0.34]) * (0.78 + 0.5 * t0) * (1 + rs.randn() * 0.12) * (1.0 if f == 0 else 0.86)
                rr = rs.rand()
                if rr < 0.14:
                    col = mix(col, C('#3d6a56'), 0.55)
                elif rr < 0.18:
                    col = mix(col, C('#2a2e4a'), 0.5)
                if rs.rand() < 0.03:
                    col = C('#06121a')
                paint_stone_quad(ctx, rs, q, np.clip(col, 0, 1), hl=(rs.rand() < 0.5), strokes=2)
        ctx.set_source_rgba(*C('#0e2630'), 0.9)
        ctx.set_line_width(3.2)
        for p in (pA, pB):
            s0 = cam.project(p)[:2]
            s1 = cam.project(ap)[:2]
            ctx.move_to(*s0); ctx.line_to(*s1); ctx.stroke()
    s0 = cam.project(ap)[:2]
    s1 = cam.project(ap + np.array([0.0, 1.0, 0.0]))[:2]
    ctx.set_source_rgb(*C('#101a20'))
    ctx.set_line_width(3.2)
    ctx.move_to(*s0); ctx.line_to(*s1); ctx.stroke()
    ctx.set_line_width(2.4)
    c1 = cam.project(ap + np.array([0.0, 0.75, 0.0]))[:2]
    ctx.move_to(c1[0] - 12, c1[1] + 1); ctx.line_to(c1[0] + 10, c1[1] - 3); ctx.stroke()
    ctx.move_to(c1[0] - 3, c1[1] + 14); ctx.line_to(c1[0] + 1, c1[1] - 12); ctx.stroke()


def seaweed(ctx, rs, p0, length_px, width, sway=1.0, hang=1.0, cols=None, n=14):
    cols = cols or (C('#17331f'), C('#2c5a3c'), C('#4f7f55'))
    ph = rs.uniform(0, 6.28)
    t = np.linspace(0, 1, n)
    xs = p0[0] + np.sin(t * rs.uniform(2.5, 5.0) + ph) * length_px * 0.07 * sway * (0.3 + t) + t * length_px * rs.uniform(-0.06, 0.06)
    ys = p0[1] + t * length_px * hang
    pts = np.stack([xs, ys], 1)
    c0 = mix(cols[0], cols[1], rs.uniform(0, 1))
    wid = width * (1 - t * 0.85)
    # tapered ribbon: filled polygon with bristle highlights
    ink_poly(ctx, pts, wid, c0, alpha=0.95)
    pts2 = pts + np.stack([wid * 0.18, np.zeros_like(wid)], 1)
    ink_poly(ctx, pts2[:int(n * 0.8)], wid[:int(n * 0.8)] * 0.35, mix(cols[1], cols[2], rs.uniform(0, 1)), alpha=0.7)


def barnacles(ctx, rs, T, f, count=170):
    for i in range(count):
        u = rs.uniform(0.0, 1.0)
        v = rs.uniform(-0.8, 1.7) if rs.rand() < 0.85 else rs.uniform(1.7, 3.1)
        dens = smoothstep(2.6, 0.0, v)
        if rs.rand() > dens + 0.12:
            continue
        p = T.pr(T.fp(f, u, v, 0.02))
        sc = float(T.cam.scale_at(T.fp(f, u, v)))
        for k in range(rs.randint(3, 8)):
            o = rs.randn(2) * sc * 0.07
            r = sc * rs.uniform(0.018, 0.045)
            x, y = p[0] + o[0], p[1] + o[1]
            ctx.set_source_rgba(0.05, 0.1, 0.12, 0.7)
            ctx.arc(x + 0.6, y + 0.9, r * 1.1, 0, 2 * math.pi)
            ctx.fill()
            c = mix(C('#a9bcb8'), C('#dfe9e3'), rs.uniform(0, 1)) * rs.uniform(0.7, 0.98)
            ctx.set_source_rgba(c[0], c[1], c[2], 0.95)
            ctx.arc(x, y, r, 0, 2 * math.pi)
            ctx.fill()
            ctx.set_source_rgba(0.12, 0.16, 0.18, 0.9)
            ctx.arc(x, y - r * 0.1, r * 0.38, 0, 2 * math.pi)
            ctx.fill()


def paint_tower(cam, seed=404, cx=TOWER_X, rot=26.0, cz=0.0, vmin=-1.3, barn=True, weed=True):
    global V_MIN
    V_MIN = vmin
    T = Tower(cam, cx=cx, rot=rot, cz=cz)
    rs = RS(seed)
    cv = Cv(cam.w, cam.h)
    ctx = cv.ctx
    vis = [f for f in range(4) if T.visible(f)]
    # the near faces' stone
    ops = {}
    for f in vis:
        ops[f] = paint_face_wall(ctx, rs, T, f)
    for f in vis:
        paint_opening(ctx, rs, T, f, ops[f], cam)
        paint_face_trim(ctx, rs, T, f)
    paint_roof(ctx, rs, T)
    for f in (vis if barn else []):
        barnacles(ctx, rs, T, f)
    # weed trailing from cornice, sill and arch crowns
    for f in vis:
        for k in range(15):
            u = rs.uniform(0.02, 0.98)
            v = 7.38
            p = T.pr(T.fp(f, u, v, 0.28))
            sc = float(cam.scale_at(T.fp(f, u, v)))
            seaweed(ctx, rs, p, sc * rs.uniform(0.5, 2.6), sc * rs.uniform(0.07, 0.16), sway=rs.uniform(0.6, 1.4))
        for k in range(4):
            u = rs.uniform(0.5 - OPEN_HALF / (2 * T.a), 0.5 + OPEN_HALF / (2 * T.a))
            p = T.pr(T.fp(f, u, SILL - 0.2, 0.24))
            sc = float(cam.scale_at(T.fp(f, u, SILL)))
            seaweed(ctx, rs, p, sc * rs.uniform(0.6, 1.8), sc * rs.uniform(0.06, 0.12))
        # trailing weed at waterline zone
        for k in range(10):
            u = rs.uniform(0.0, 1.0)
            p = T.pr(T.fp(f, u, rs.uniform(0.8, 2.4), 0.06))
            sc = float(cam.scale_at(T.fp(f, u, 1.0)))
            seaweed(ctx, rs, p, sc * rs.uniform(0.4, 1.3), sc * rs.uniform(0.06, 0.13), cols=(C('#10281f'), C('#2c5a3c'), C('#59885a')))
    return cv, T, vis


def finish_tower(rgb, a):
    """painterly rim light from the moon on the tower's silhouette + sky glow, in numpy."""
    k = 5
    am = cv2.GaussianBlur(a, (0, 0), 1.2)
    left = a * (1 - np.roll(a, k, axis=1))          # pixels whose left neighbour is empty
    up = a * (1 - np.roll(a, k, axis=0))
    rim = np.clip(left * 0.9 + up * 0.55, 0, 1)
    rim = cv2.GaussianBlur(rim, (0, 0), 1.6)
    # taper the rim along height: strongest toward the upper-left
    yy = np.linspace(0, 1, H)[:, None]
    rim = rim * (0.35 + 0.65 * np.clip(1.2 - yy * 1.1, 0, 1))
    tint = np.array([0.62, 0.88, 0.9], np.float32)
    rgb = rgb + rim[..., None] * tint * 0.55 * a[..., None]
    return rgb
