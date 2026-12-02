"""3D skeleton -> projected, cel-shaded anime characters (2.5D rig).

Character local space: X = character's right, Y = up, Z = facing forward.
"""
import math
import numpy as np
import skia
import cv2
from core import *

# ------------------------------------------------------------------ characters
REN = dict(
    name='ren', scale=1.0, shoulder=0.175, hipw=0.095,
    upper=0.29, fore=0.27, thigh=0.45, shin=0.44, head_r=0.112,
    mat=dict(
        skin=('#f6d3b9', '#d28f7f'), hair=('#eceaf6', '#a9a3cf'), jacket=('#273454', '#141b31'),
        pants=('#2c2b36', '#16151d'), boots=('#4a3328', '#24170f'), wrap=('#efe7d6', '#b7a99a'),
        scarf=('#d8213a', '#7d0d24'), trim=('#e8b34a', '#9c6a1e'), inner=('#1d1d26', '#101016'),
        eye=('#ffb21c', '#9a4a00'), line='#1b1222'),
    energy=('#ffb02e', '#fff1b8', '#ff5a1a'),
)
VAEL = dict(
    name='vael', scale=1.07, shoulder=0.19, hipw=0.1,
    upper=0.30, fore=0.28, thigh=0.46, shin=0.45, head_r=0.108,
    mat=dict(
        skin=('#efd6c8', '#b98f8f'), hair=('#22202e', '#0e0d16'), coat=('#dfe2ea', '#8f93ad'),
        lining=('#3a2d5c', '#1e1733'), inner=('#1c1c25', '#0e0e14'), pants=('#24242f', '#121219'),
        boots=('#1d1d26', '#0c0c11'), metal=('#69718c', '#2c3045'), glow=('#5ff3ff', '#3a7cff'),
        eye=('#8ff0ff', '#2a6ab0'), line='#120f1e', sash=('#6a4bd0', '#33207a')),
    energy=('#5ff3ff', '#e9fdff', '#9a5bff'),
)


def P(**kw):
    """default (standing) pose, overridden by kw"""
    d = dict(
        root=(0, 0, 0), yaw=0.0, rpitch=0.0, rroll=0.0,
        hip=(0, 0.98, 0), pel=(0, 0, 0), spine=(0.05, 0, 0), neck=(0, 0, 0),
        hr=(0.24, 0.92, 0.04), hl=(-0.24, 0.92, 0.04), er=(0.4, -0.2, -1), el=(-0.4, -0.2, -1),
        fr=(0.12, 0.075, 0.0), fl=(-0.12, 0.075, 0.0), kr=(0.1, 0, 1), kl=(-0.1, 0, 1),
        tr=(0.05, -0.3, 1), tl=(-0.05, -0.3, 1),
        eyes=1.0, glow=0.0, mouth=0.0, brow=0.0, look=(0, 0),
    )
    d.update(kw)
    return d


def pose_mix(a, b, t):
    out = {}
    for k, va in a.items():
        vb = b.get(k, va)
        if isinstance(va, (tuple, list, np.ndarray)):
            out[k] = tuple(x + (y - x) * t for x, y in zip(va, vb))
        elif isinstance(va, (int, float)):
            out[k] = va + (vb - va) * t
        else:
            out[k] = va if t < 0.5 else vb
    return out


def pose_add(a, **kw):
    out = dict(a)
    for k, v in kw.items():
        if isinstance(v, (tuple, list)):
            out[k] = tuple(x + y for x, y in zip(out[k], v))
        else:
            out[k] = out[k] + v
    return out


def keyed(keys, t, ease=ease_io):
    """keys: list of (time, pose). piecewise eased blend."""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, p0), (t1, p1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / max(1e-6, t1 - t0)
            e = ease(u) if callable(ease) else u
            return pose_mix(p0, p1, e)
    return keys[-1][1]


def two_bone(a, t, l1, l2, pole):
    a = np.asarray(a, float)
    t = np.asarray(t, float)
    d = t - a
    dist = np.linalg.norm(d)
    dirv = d / max(dist, 1e-6)
    dist = clamp(dist, abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4)
    x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(l1 * l1 - x * x, 0))
    p = np.asarray(pole, float)
    p = p - dirv * np.dot(p, dirv)
    if np.linalg.norm(p) < 1e-6:
        p = np.array([0, 0, 1.0]) - dirv * dirv[2]
    p = norm(p)
    mid = a + dirv * x + p * h
    end = a + dirv * dist
    return mid, end


def solve(ch, pose):
    """-> dict of world joint positions + frames"""
    s = ch['scale']
    E = lambda v: euler(*v)
    Rr = euler(pose['rpitch'], pose['yaw'], pose['rroll'])
    root = np.asarray(pose['root'], float)
    L = lambda v: root + Rr @ (np.asarray(v, float) * s)
    Lr = lambda R: Rr @ R

    Rp = E(pose['pel'])
    hip = np.asarray(pose['hip'], float)
    sp = np.asarray(pose['spine'], float)
    Rm = Rp @ E(sp * 0.5)
    Rc = Rp @ E(sp)
    abd = hip + Rm @ np.array([0, 0.22, 0])
    chest = abd + Rc @ np.array([0, 0.2, 0])
    neckb = chest + Rc @ np.array([0, 0.13, -0.01])
    Rh = Rc @ E(pose['neck'])
    head = neckb + Rh @ np.array([0, 0.125, 0.015])
    sh = ch['shoulder']
    shr = chest + Rc @ np.array([sh, 0.085, -0.015])
    shl = chest + Rc @ np.array([-sh, 0.085, -0.015])
    hw = ch['hipw']
    hpr = hip + Rp @ np.array([hw, -0.07, 0])
    hpl = hip + Rp @ np.array([-hw, -0.07, 0])

    J = {}
    for side, shp, hp in (('r', shr, hpr), ('l', shl, hpl)):
        el, wr = two_bone(shp, pose['h' + side], ch['upper'], ch['fore'], pose['e' + side])
        kn, an = two_bone(hp, pose['f' + side], ch['thigh'], ch['shin'], pose['k' + side])
        J['sh' + side], J['el' + side], J['wr' + side] = shp, el, wr
        J['hp' + side], J['kn' + side], J['an' + side] = hp, kn, an
        tdir = norm(pose['t' + side])
        J['toe' + side] = an + tdir * 0.19 + np.array([0, -0.035, 0])
        fdir = norm(wr - el)
        J['fist' + side] = wr + fdir * 0.065
    J.update(hip=hip, abd=abd, chest=chest, neck=neckb, head=head)
    W_ = {k: L(v) for k, v in J.items()}
    W_['Rp'] = Lr(Rp)
    W_['Rc'] = Lr(Rc)
    W_['Rh'] = Lr(Rh)
    W_['Rr'] = Rr
    W_['s'] = s
    return W_


# ------------------------------------------------------------------ lighting
class Light:
    def __init__(self, key=(0.3, 0.5, -0.8), shadow_mul=(1, 1, 1), base_mul=(1, 1, 1), rims=(),
                 line=None, points=(), flat=0.0, line_mul=1.0, sil=None):
        self.key = norm(key)
        self.shadow_mul = shadow_mul
        self.base_mul = base_mul
        self.rims = list(rims)       # (world dir toward light, rgb, width px-at-1000, alpha)
        self.points = list(points)   # (world pos, rgb, width, alpha, radius)
        self.line = line
        self.flat = flat             # 1 = silhouette-ish
        self.line_mul = line_mul
        self.sil = sil               # override fill colour (impact frames)


def matcol(ch, light, key):
    b, s = ch['mat'][key]
    b, s = hexc(b), hexc(s)
    b = tuple(x * m for x, m in zip(b, light.base_mul))
    s = tuple(x * m for x, m in zip(s, light.shadow_mul))
    if light.sil is not None:
        return light.sil, light.sil
    return b, s


# ------------------------------------------------------------------ geometry
def circle_pts(c, r, n=24):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([c[0] + r * np.cos(t), c[1] + r * np.sin(t)], -1)


def hull_path(pts, sm=False):
    pts = np.asarray(pts, np.float32).reshape(-1, 2)
    h = cv2.convexHull(pts).reshape(-1, 2)
    return smooth(h) if sm else poly(h)


def proj_sphere(cam, c, r, n=20):
    p = cam.proj(c)
    rr = r * cam.f / max(p[2], 1e-3)
    return circle_pts(p, rr, n), p[2]


def capsule_path(cam, a, ra, b, rb):
    pa, pb = cam.proj(a), cam.proj(b)
    if pa[2] < 0.05 or pb[2] < 0.05:
        return None, 1e9
    r1 = ra * cam.f / pa[2]
    r2 = rb * cam.f / pb[2]
    pts = capsule2d(pa[:2], r1, pb[:2], r2, 12)
    return poly(pts), (pa[2] + pb[2]) / 2


def ellipse3(c, R, rx, rz, n=18, yoff=0.0):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    loc = np.stack([rx * np.cos(t), np.full_like(t, yoff), rz * np.sin(t)], -1)
    return c + loc @ R.T


def superq(c, R, sx, sy, sz, e=0.35, n=10):
    u = np.linspace(-np.pi / 2, np.pi / 2, n)
    v = np.linspace(-np.pi, np.pi, 2 * n, endpoint=False)
    U, V = np.meshgrid(u, v)
    f = lambda w, m: np.sign(w) * np.abs(w) ** m
    x = sx * f(np.cos(U), e) * f(np.cos(V), e)
    y = sy * f(np.sin(U), e)
    z = sz * f(np.cos(U), e) * f(np.sin(V), e)
    loc = np.stack([x.ravel(), y.ravel(), z.ravel()], -1)
    return c + loc @ R.T


def frame_from(z_axis, up_hint=(0, 1, 0)):
    z = norm(z_axis)
    x = np.cross(up_hint, z)
    if np.linalg.norm(x) < 1e-5:
        x = np.cross((1, 0, 0), z)
    x = norm(x)
    y = np.cross(z, x)
    return np.stack([x, y, z], 1)  # columns


# ------------------------------------------------------------------ shading
class Ctx:
    """per-render context: camera, light, scale-dependent line width"""

    def __init__(self, cam, light, lw=1.0):
        self.cam, self.light, self.lw = cam, light, lw


def light2d(ctx, center, ldir=None):
    cam = ctx.cam
    d = ctx.light.key if ldir is None else ldir
    l2, lc = cam.screen_dir(d)
    return l2, lc[2]


def cel(ctx, c, path, center, size2d, base, shadow, line, lw, rim_scale=1.0, ldir=None, detail=None, hi=None,
        shade_amt=None, line_on=True):
    """draw a cel-shaded closed shape.  size2d = rough screen size (px)."""
    L = ctx.light
    cam = ctx.cam
    l2, lz = light2d(ctx, center, ldir)
    # lz: camera-space z of direction toward light. -1 => light behind camera (front lit)
    k = 0.12 + 0.88 * (lz + 1) / 2 if shade_amt is None else shade_amt
    off = size2d * k * 1.05
    if line_on and lw > 0:
        # heavier line on the shadow side
        c.drawPath(shifted(path, -l2[0] * lw * 0.9, -l2[1] * lw * 0.9), fillp(line))
        c.drawPath(path, strokep(line, lw * 2.0))
    c.save()
    c.clipPath(path, skia.ClipOp.kIntersect, True)
    if L.flat >= 0.999:
        c.drawPath(path, fillp(base))
    else:
        c.drawPath(path, fillp(shadow))
        c.drawPath(shifted(path, l2[0] * off, l2[1] * off), fillp(base))
        if hi is not None and lz < 0.3:
            o2 = size2d * 0.75
            crescent(c, path, -l2[0] * size2d * 0.18, -l2[1] * size2d * 0.18, fillp(hi, 0.55))
    if detail is not None:
        detail(c)
    # rim lights (directional)
    for rdir, rcol, rw, ra in L.rims:
        r2, rc = cam.screen_dir(rdir)
        strength = ra * clamp(0.35 + 0.65 * (rc[2] + 0.3))
        if strength <= 0.02:
            continue
        w_ = rw * rim_scale * max(lw, 0.6)
        crescent(c, path, -r2[0] * w_, -r2[1] * w_, fillp(rcol, strength))
    for ppos, pcol, pw, pa, prad in L.points:
        dvec = np.asarray(ppos) - np.asarray(center)
        dist = np.linalg.norm(dvec)
        fall = pa * clamp(1 - dist / prad) ** 1.5
        if fall <= 0.02:
            continue
        r2, rc = cam.screen_dir(dvec / max(dist, 1e-6))
        w_ = pw * rim_scale * max(lw, 0.6) * (0.5 + fall)
        crescent(c, path, -r2[0] * w_, -r2[1] * w_, fillp(pcol, min(1, fall * 1.3)))
        # soft bounce on the whole shape
        c.drawPath(path, fillp(pcol, fall * 0.18, blend=SCREEN))
    c.restore()


# ------------------------------------------------------------------ cloth
class Ribbon:
    """2 x N verlet strip.  pins: callable(t)->(pA,pB) world positions of the root pair"""

    def __init__(self, n, seg, width, root_a, root_b, down=(0, -1, 0)):
        self.n, self.seg, self.w = n, seg, width
        a = np.asarray(root_a, float)
        b = np.asarray(root_b, float)
        d = np.asarray(down, float)
        self.A = np.array([a + d * seg * i for i in range(n)])
        self.B = np.array([b + d * seg * i for i in range(n)])
        self.pA, self.pB = self.A.copy(), self.B.copy()

    def collide(self, caps):
        for arr in (self.A, self.B):
            for a, b, r in caps:
                ab = b - a
                L2 = float(ab @ ab) + 1e-9
                tt = np.clip(((arr - a) @ ab) / L2, 0, 1)
                cp = a + tt[:, None] * ab
                d = arr - cp
                dist = np.linalg.norm(d, axis=1) + 1e-9
                m = dist < r
                m[0] = False
                if m.any():
                    arr[m] = cp[m] + d[m] / dist[m, None] * r

    def step(self, dt, pa, pb, wind, t, turb=1.0, grav=9.8, drag=0.985, iters=8, seed=0, stiff_root=2, caps=None):
        g = np.array([0, -grav, 0])
        for arr, prev in ((self.A, self.pA), (self.B, self.pB)):
            vel = (arr - prev) * drag
            prev[:] = arr
            n = self.n
            i = np.arange(n)[:, None]
            ph = t * 9.0 + i * 0.7 + seed
            flutter = np.concatenate([np.sin(ph * 1.3) * 0.6, np.cos(ph * 1.7 + 1.0), np.sin(ph * 0.9 + 2.0) * 0.8], 1)
            f = g + np.asarray(wind) * (0.3 + 0.7 * i / n) + flutter * turb * np.linalg.norm(wind) * 0.35 * (i / n)
            arr += vel + f * dt * dt
        self.A[0], self.B[0] = pa, pb
        self.pA[0], self.pB[0] = pa, pb
        for _ in range(iters):
            for k in range(1, self.n):
                for arr in (self.A, self.B):
                    self._con(arr, k - 1, arr, k, self.seg, k - 1 == 0)
                self._con(self.A, k, self.B, k, self.w * (1 - 0.35 * k / self.n), False, both=True)
                dg = math.hypot(self.seg, self.w)
                self._con(self.A, k - 1, self.B, k, dg, k - 1 == 0)
                self._con(self.B, k - 1, self.A, k, dg, k - 1 == 0)
            self.A[0], self.B[0] = pa, pb
            if caps:
                self.collide(caps)

    @staticmethod
    def _con(X, i, Y, j, L, pin_first, both=False):
        d = Y[j] - X[i]
        dist = np.linalg.norm(d)
        if dist < 1e-9:
            return
        corr = d * (1 - L / dist)
        if pin_first:
            Y[j] -= corr
        else:
            X[i] += corr * 0.5
            Y[j] -= corr * 0.5

    def state(self):
        return np.stack([self.A.copy(), self.B.copy()])


def draw_ribbon(ctx, c, st, cols_front, cols_back, line, lw, taper=0.0, tip='point'):
    """st: (2,N,3). draws quads far->near with front/back colours."""
    cam = ctx.cam
    A, B = st[0], st[1]
    n = A.shape[0]
    if taper > 0:
        mid = (A + B) / 2
        k = (1 - taper * np.linspace(0, 1, n))[:, None]
        A = mid + (A - mid) * k
        B = mid + (B - mid) * k
    pa = cam.proj(A)
    pb = cam.proj(B)
    if np.any(pa[:, 2] < 0.05) or np.any(pb[:, 2] < 0.05):
        return
    l2 = cam.screen_dir(ctx.light.key)[0]
    quads = []
    for i in range(n - 1):
        q = [pa[i, :2], pb[i, :2], pb[i + 1, :2], pa[i + 1, :2]]
        if tip == 'point' and i == n - 2:
            m = (pa[i + 1, :2] + pb[i + 1, :2]) / 2
            q = [pa[i, :2], pb[i, :2], m]
        # winding
        e1 = pb[i, :2] - pa[i, :2]
        e2 = pa[i + 1, :2] - pa[i, :2]
        cr = e1[0] * e2[1] - e1[1] * e2[0]
        # 3d normal for shading
        nrm = np.cross(B[i] - A[i], A[i + 1] - A[i])
        nrm = norm(nrm)
        lit = abs(np.dot(nrm, ctx.light.key))
        depth = (pa[i, 2] + pb[i, 2] + pa[i + 1, 2] + pb[i + 1, 2]) / 4
        quads.append((depth, q, cr > 0, lit))
    outline = list(pa[:, :2]) + list(pb[::-1, :2])
    if tip == 'point':
        outline = list(pa[:-1, :2]) + [((pa[-1, :2] + pb[-1, :2]) / 2)] + list(pb[-2::-1, :2])
    op = poly(outline)
    if lw > 0:
        c.drawPath(op, strokep(line, lw * 2))
    for depth, q, front, lit in sorted(quads, key=lambda x: -x[0]):
        cols = cols_front if front else cols_back
        col = cols[0] if lit > 0.45 else cols[1]
        pth = poly(q)
        c.drawPath(pth, fillp(col))
        c.drawPath(pth, strokep(col, 1.2))
    # edge lines on top for crispness
    if lw > 0:
        c.drawPath(poly(pa[:, :2], False), strokep(line, lw * 0.9))
        c.drawPath(poly(pb[:, :2], False), strokep(line, lw * 0.9))


# ------------------------------------------------------------------ hair specs
def ren_hair():
    """spike specs in head-radius units (base on unit sphere, len/w in r)"""
    rng = np.random.default_rng(7)
    sp = []
    for i, x in enumerate(np.linspace(-0.62, 0.62, 6)):
        y = 0.78 - abs(x) * 0.2
        base = (x, y, math.sqrt(max(0.05, 1 - x * x - y * y)))
        tip = (x * 0.5 + 0.15 * math.sin(i * 2.3), -1.0, 0.35)
        sp.append(dict(base=base, tip=tip, len=0.62 + 0.12 * rng.random() - 0.15 * abs(x), w=0.2, bend=0.35 * (1 if x > 0 else -1), flex=0.3, front=True))
    for sgn in (-1, 1):
        for j in range(2):
            base = (sgn * 0.9, 0.38 - j * 0.25, 0.22 - j * 0.2)
            tip = (sgn * 0.35, -1.0, -0.1)
            sp.append(dict(base=base, tip=tip, len=0.62 + 0.15 * j, w=0.2, bend=0.3 * sgn, flex=0.5, front=True))
    for k in range(5):
        th = math.pi + (k - 2) * 0.32
        base = (math.sin(th) * 0.9, -0.35, math.cos(th) * 0.9)
        sp.append(dict(base=base, tip=(math.sin(th) * 0.3, -1.0, -0.55), len=0.55, w=0.24, bend=0.2 * (k - 2), flex=0.8, front=False))
    for i in range(18):
        th = rng.uniform(-2.7, 2.7)
        el = rng.uniform(0.1, 1.25)
        base = (math.sin(th) * math.cos(el), math.sin(el), math.cos(th) * math.cos(el))
        out = np.array(base) + np.array([0, 0.35, -1.1])
        tip = tuple(out)
        sp.append(dict(base=base, tip=tip, len=0.55 + 0.35 * rng.random(), w=0.26, bend=rng.uniform(-0.4, 0.4), flex=1.0, front=False))
    return sp


def vael_hair():
    rng = np.random.default_rng(11)
    sp = []
    for i, x in enumerate([-0.62, -0.45, -0.3, -0.12, 0.1, 0.26, 0.42, 0.6]):
        y = 0.8
        base = (x, y, math.sqrt(max(0.05, 1 - x * x - y * y)))
        tip = (x * 0.9 + 0.35 * np.sign(x), -1.0, 0.15)
        sp.append(dict(base=base, tip=tip, len=0.85 + 0.3 * abs(x), w=0.2, bend=-0.35 * np.sign(x), flex=0.4, front=True))
    for sgn in (-1, 1):
        for j in range(2):
            sp.append(dict(base=(sgn * 0.93, 0.3 - j * 0.25, 0.15), tip=(sgn * 0.15, -1, -0.05), len=1.25 + 0.25 * j, w=0.22, bend=0.15 * sgn, flex=0.6, front=True))
    for i in range(14):
        th = rng.uniform(-2.8, 2.8)
        if abs(th) < 1.0:
            th = np.sign(th) * (1.0 + abs(th))
        el = rng.uniform(-0.2, 0.9)
        base = (math.sin(th) * math.cos(el), math.sin(el), math.cos(th) * math.cos(el))
        tip = (math.sin(th) * 0.35, -0.9, -0.6)
        sp.append(dict(base=base, tip=tip, len=1.1 + 0.5 * rng.random(), w=0.3, bend=rng.uniform(-0.25, 0.25), flex=1.0, front=False))
    return sp


HAIR = {'ren': ren_hair(), 'vael': vael_hair()}


# ------------------------------------------------------------------ build items
def build(ch, J, pose, ctx, cloth=None, wind=(0, 0, 0), t=0.0, extra=None):
    """returns list of (depth, fn(canvas)) for one character"""
    cam = ctx.cam
    L = ctx.light
    M = lambda k: matcol(ch, L, k)
    line = hexc(ch['mat']['line']) if L.line is None else L.line
    s = J['s']
    items = []
    TD = [1e9]
    # line width scales with projected size of the head
    hp = cam.proj(J['head'])
    if hp[2] < 0.1:
        return items
    px_per_m = cam.f / hp[2]
    lw = clamp(px_per_m * 0.0042, 0.5, 7.0) * L.line_mul
    name = ch['name']
    Rc, Rp, Rh = J['Rc'], J['Rp'], J['Rh']
    windv = np.asarray(wind, float)

    def add(depth, fn):
        items.append((depth, fn))

    # ---------------- legs
    for side in 'lr':
        hpj, kn, an, toe = J['hp' + side], J['kn' + side], J['an' + side], J['toe' + side]
        if name == 'ren':
            rr = [0.088, 0.066, 0.05]
        else:
            rr = [0.095, 0.075, 0.062]
        pth1, d1 = capsule_path(cam, hpj, rr[0] * s, kn, rr[1] * s)
        cm = kn + (an - kn) * 0.32
        pth2, d2 = capsule_path(cam, kn, rr[1] * s, cm, rr[1] * s * 1.12)
        pth3, _ = capsule_path(cam, cm, rr[1] * s * 1.12, an, rr[2] * s)
        if pth1 is None or pth2 is None or pth3 is None:
            continue
        leg = union([pth1, pth2, pth3])
        depth = (d1 + d2) / 2
        size = rr[0] * s * px_per_m * 2.0 * (hp[2] / max(depth, 0.1))
        base, shadow = M('pants')

        def dleg(c, leg=leg, base=base, shadow=shadow, size=size, kn=kn, side=side, hpj=hpj, an=an):
            def det(cv):
                # fold lines near knee
                pk = cam.proj(kn)
                ph = cam.proj(hpj)
                d = pk[:2] - ph[:2]
                n_ = np.array([-d[1], d[0]]) / (np.linalg.norm(d) + 1e-6)
                for j in (-1, 1):
                    a_ = pk[:2] + n_ * j * size * 0.25 - d * 0.12
                    b_ = pk[:2] + n_ * j * size * 0.05 + d * 0.05
                    cv.drawLine(*a_, *b_, strokep(line, lw * 0.6, 0.7))
            cel(ctx, c, leg, (hpj + an) / 2, size, base, shadow, line, lw, detail=det)
        add(depth, dleg)
        # boot
        Rb = frame_from(toe - an)
        bc = (an + toe) / 2 + np.array([0, -0.01, 0])
        pts = superq(bc, Rb, 0.055 * s, 0.06 * s, 0.13 * s, e=0.45)
        pp = cam.proj(pts)
        if np.all(pp[:, 2] > 0.05):
            bpath = hull_path(pp[:, :2])
            # shin cuff
            cuff, dc = capsule_path(cam, an + (kn - an) * 0.28, rr[2] * s * 1.15, an, rr[2] * s * 1.1)
            bpath = union([bpath, cuff]) if cuff is not None else bpath
            bb, bs = M('boots')
            dep = float(pp[:, 2].mean()) - 0.01
            bsize = 0.08 * s * px_per_m * hp[2] / max(dep, 0.1)
            add(dep, lambda c, bpath=bpath, bb=bb, bs=bs, bc=bc, bsize=bsize: cel(ctx, c, bpath, bc, bsize, bb, bs, line, lw))

    # ---------------- hips / waist (pants top)
    hip = J['hip']
    hipsec = ellipse3(hip + Rp @ np.array([0, -0.03, 0]) * s, Rp, 0.16 * s * (1.05 if name == 'vael' else 1), 0.11 * s, 18)
    waist = ellipse3(J['abd'], Rp, 0.135 * s, 0.1 * s, 18)
    pp = cam.proj(np.concatenate([hipsec, waist]))
    if np.all(pp[:, 2] > 0.05):
        hpth = hull_path(pp[:, :2])
        dep = float(pp[:, 2].mean())
        base, shadow = M('pants')
        hsz = 0.16 * s * px_per_m * hp[2] / dep

        def dhips(c, hpth=hpth, base=base, shadow=shadow, hsz=hsz):
            cel(ctx, c, hpth, hip, hsz * 2, base, shadow, line, lw)
        add(dep + 0.02, dhips)

    # ---------------- torso
    chest = J['chest']
    secs = [
        (J['abd'], Rp, 0.135, 0.1),
        (chest + Rc @ np.array([0, -0.08, 0.0]) * s, Rc, 0.165, 0.115),
        (chest + Rc @ np.array([0, 0.06, -0.01]) * s, Rc, (0.19 if name == 'ren' else 0.205), 0.11),
        (chest + Rc @ np.array([0, 0.12, -0.015]) * s, Rc, 0.13, 0.085),
    ]
    rings = [ellipse3(c_, R_, rx * s, rz * s, 20) for c_, R_, rx, rz in secs]
    prs = [cam.proj(r) for r in rings]
    if all(np.all(p[:, 2] > 0.05) for p in prs):
        parts = [hull_path(np.concatenate([prs[i][:, :2], prs[i + 1][:, :2]])) for i in range(3)]
        tpath = union(parts)
        dep = float(np.mean([p[:, 2].mean() for p in prs]))
        tsize = 0.19 * s * px_per_m * hp[2] / dep * 2
        key = 'jacket' if name == 'ren' else 'coat'
        base, shadow = M(key)

        def dtorso(c, tpath=tpath, base=base, shadow=shadow, tsize=tsize):
            def det(cv):
                # front centre line (zip / coat opening), belt, collar
                fr = [chest + Rc @ np.array([0.0, y, 0.0]) * s for y in (0.17, 0.05, -0.08)]
                fr = [p_ + (Rc @ np.array([0, 0, 0.118])) * s for p_ in fr] + [J['abd'] + Rp @ np.array([0, 0, 0.1]) * s]
                fp = cam.proj(np.array(fr))
                facing = np.dot(Rc @ np.array([0, 0, 1.0]), norm(cam.pos - chest))
                if facing > 0.05:
                    if name == 'ren':
                        cv.drawPath(smooth(fp[:, :2], False), strokep(M('trim')[0], lw * 1.3))
                        cv.drawPath(smooth(fp[:, :2], False), strokep(line, lw * 0.5))
                    else:
                        # open coat: dark inner shirt wedge
                        ib, is_ = M('inner')
                        wl = [chest + Rc @ np.array([x, y, 0.1]) * s for x, y in ((-0.07, 0.15), (0.07, 0.15), (0.03, -0.12), (-0.03, -0.12))]
                        wl = cam.proj(np.array(wl))
                        cv.drawPath(poly(wl[:, :2]), fillp(ib))
                        cv.drawPath(poly(wl[:, :2]), strokep(line, lw * 0.8))
                # belt / sash
                bl = ellipse3(J['abd'] + Rp @ np.array([0, -0.04, 0]) * s, Rp, 0.142 * s, 0.106 * s, 24)
                bp = cam.proj(bl)
                vis = (bl - J['abd']) @ norm(cam.pos - J['abd'])
                if name == 'ren':
                    col = M('trim')[1]
                else:
                    col = M('sash')[0]
                seg = []
                for i in range(len(bp)):
                    if vis[i] > -0.02:
                        seg.append(bp[i, :2])
                    elif seg:
                        if len(seg) > 1:
                            cv.drawPath(poly(seg, False), strokep(col, lw * 3.5))
                        seg = []
                if len(seg) > 1:
                    cv.drawPath(poly(seg, False), strokep(col, lw * 3.5))
                # chest fold lines
                for k_ in (-1, 1):
                    a_ = cam.proj(chest + Rc @ np.array([0.1 * k_, -0.02, 0.105]) * s)
                    b_ = cam.proj(chest + Rc @ np.array([0.05 * k_, -0.12, 0.11]) * s)
                    if facing > 0.1:
                        cv.drawLine(a_[0], a_[1], b_[0], b_[1], strokep(line, lw * 0.6, 0.6))
            cel(ctx, c, tpath, chest, tsize, base, shadow, line, lw, detail=det)
        TD[0] = dep
        add(dep, dtorso)

    # ---------------- arms
    for side in 'lr':
        shp, el, wr, fist = J['sh' + side], J['el' + side], J['wr' + side], J['fist' + side]
        r_sh, r_el, r_wr = (0.066, 0.05, 0.04) if name == 'ren' else (0.072, 0.058, 0.05)
        p1, d1 = capsule_path(cam, shp, r_sh * s, el, r_el * s)
        fm = el + (wr - el) * 0.3
        p2a, d2 = capsule_path(cam, el, r_el * s * 0.92, fm, r_el * s * 1.0)
        p2b, _ = capsule_path(cam, fm, r_el * s * 1.0, wr, r_wr * s * 0.85)
        dl, _ = capsule_path(cam, shp + (el - shp) * 0.05, r_sh * s * 1.18, shp + (el - shp) * 0.3, r_sh * s * 1.02)
        if p1 is None or p2a is None or p2b is None:
            continue
        p2 = union([p2a, p2b])
        if dl is not None:
            p1 = union([p1, dl])
        depth = (d1 + d2) / 2
        size = r_sh * 2 * s * px_per_m * hp[2] / depth
        if name == 'ren':
            sleeve = p1
            sb, ss = M('jacket')
            fb, fs = M('wrap')
        else:
            sleeve = p1
            sb, ss = M('coat')
            fb, fs = (M('metal') if side == 'r' else M('inner'))

        def darm(c, sleeve=sleeve, p2=p2, sb=sb, ss=ss, fb=fb, fs=fs, size=size, el=el, wr=wr, shp=shp, side=side):
            def det_fore(cv):
                pe, pw = cam.proj(el), cam.proj(wr)
                d = pw[:2] - pe[:2]
                n_ = np.array([-d[1], d[0]]) / (np.linalg.norm(d) + 1e-6)
                if name == 'ren':
                    # bandage wraps
                    for u in np.linspace(0.15, 0.95, 6):
                        q = pe[:2] + d * u
                        cv.drawLine(*(q + n_ * size * 0.5 - d * 0.04), *(q - n_ * size * 0.5 + d * 0.04), strokep(line, lw * 0.5, 0.55))
                elif side == 'r':
                    # gauntlet plates + glowing seams
                    for u in (0.3, 0.6, 0.85):
                        q = pe[:2] + d * u
                        cv.drawLine(*(q + n_ * size * 0.6), *(q - n_ * size * 0.6), strokep(line, lw * 0.9))
                    gcol = hexc(ch['mat']['glow'][0])
                    cv.drawLine(*(pe[:2] + d * 0.1), *(pe[:2] + d * 0.95), strokep(gcol, lw * 1.2, 0.9))
            cel(ctx, c, p2, (el + wr) / 2, size * 0.8, fb, fs, line, lw, detail=det_fore)
            cel(ctx, c, sleeve, (shp + el) / 2, size, sb, ss, line, lw)
        add(depth, darm)
        # fist
        fdir = norm(fist - wr)
        Rf = frame_from(fdir, Rc[:, 1])
        fpts = superq(fist, Rf, 0.047 * s, 0.052 * s, 0.055 * s, e=0.5)
        fp = cam.proj(fpts)
        if np.all(fp[:, 2] > 0.05):
            fpath = hull_path(fp[:, :2])
            fdep = float(fp[:, 2].mean())
            fsize = 0.1 * s * px_per_m * hp[2] / fdep
            if name == 'vael' and side == 'r':
                kb, ks = M('metal')
            elif name == 'ren':
                kb, ks = M('skin')
            else:
                kb, ks = M('inner')

            def dfist(c, fpath=fpath, kb=kb, ks=ks, fsize=fsize, fist=fist, Rf=Rf):
                def det(cv):
                    # knuckle lines
                    for u in (-0.5, 0.0, 0.5):
                        a_ = cam.proj(fist + Rf @ np.array([u * 0.04, 0.03, 0.05]) * s)
                        b_ = cam.proj(fist + Rf @ np.array([u * 0.04, -0.01, 0.055]) * s)
                        cv.drawLine(a_[0], a_[1], b_[0], b_[1], strokep(line, lw * 0.55, 0.8))
                cel(ctx, c, fpath, fist, fsize, kb, ks, line, lw, detail=det)
            add(fdep - 0.005, dfist)

    # ---------------- neck
    hr_ = ch['head_r'] * s
    _sph = np.array([[math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b)]
                     for a in np.linspace(0, 2 * np.pi, 16, endpoint=False) for b in np.linspace(-1.4, 1.4, 9)])
    _jaw = [J['head'] + Rh @ np.array(v) * hr_ for v in ((0, -1.25, 0.55), (0.45, -1.0, 0.5), (-0.45, -1.0, 0.5), (0.7, -0.6, 0.45), (-0.7, -0.6, 0.45))]
    head_path = hull_path(cam.proj(np.concatenate([J['head'] + (_sph * hr_) @ Rh.T, np.array(_jaw)]))[:, :2])
    pn, dn = capsule_path(cam, J['neck'] + Rc @ np.array([0, -0.03, 0]) * s, 0.042 * s, J['head'] + Rh @ np.array([0, -0.06, -0.01]) * s, 0.036 * s)
    if pn is not None:
        nb, ns = M('skin')
        def dneck(c, pn=pn, nb=nb, ns=ns):
            def det(cv):
                hsh = cam.proj(J['head'] + Rh @ np.array([0, -0.045, 0.0]) * s)[:2] - cam.proj(J['head'])[:2]
                cv.drawPath(shifted(head_path, hsh[0], hsh[1]), fillp(ns))
            cel(ctx, c, pn, J['neck'], 0.1 * px_per_m, nb, ns, line, lw, shade_amt=0.5, detail=det)
        add(min(hp[2], TD[0]) - 0.0004, dneck)

    # ---------------- head + face + hair
    head = J['head']
    sphere = np.array([[math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b)]
                       for a in np.linspace(0, 2 * np.pi, 16, endpoint=False) for b in np.linspace(-1.4, 1.4, 9)])
    hpts = head + (sphere * hr_) @ Rh.T
    jaw = [head + Rh @ np.array(v) * hr_ for v in ((0, -1.25, 0.55), (0.45, -1.0, 0.5), (-0.45, -1.0, 0.5), (0.7, -0.6, 0.45), (-0.7, -0.6, 0.45))]
    hpp = cam.proj(np.concatenate([hpts, np.array(jaw)]))
    hdep = hp[2]
    hsize = hr_ * 2 * px_per_m
    view = norm(cam.pos - head)
    fwd = Rh @ np.array([0, 0, 1.0])
    facing = float(np.dot(fwd, view))
    head_path = hull_path(hpp[:, :2])
    sb, ss = M('skin')
    hb, hs = M('hair')
    spikes = HAIR[name]
    hl_wind = Rh.T @ windv  # wind in head space

    def spike_geo(sp):
        b = np.asarray(sp['base'], float)
        b = b / np.linalg.norm(b) * 1.0
        tdir = norm(np.asarray(sp['tip'], float))
        ln = sp['len'] * hr_
        w = hl_wind * sp['flex'] * ln * 0.12 * (1 + 0.35 * math.sin(t * 17 + b[0] * 9 + b[1] * 5))
        T = b * hr_ + tdir * ln + w
        side = np.cross(tdir, b)
        side = side / (np.linalg.norm(side) + 1e-6)
        Mid = b * hr_ + tdir * ln * 0.5 + side * sp['bend'] * ln * 0.35 + b * ln * 0.12 + w * 0.4
        Bw = head + Rh @ (b * hr_)
        return Bw, head + Rh @ Mid, head + Rh @ T, b

    def draw_spike(c, sp, alpha=1.0):
        Bw, Mw, Tw, b = spike_geo(sp)
        pb_, pm_, pt_ = cam.proj(Bw), cam.proj(Mw), cam.proj(Tw)
        d = pt_[:2] - pb_[:2]
        ln = np.linalg.norm(d) + 1e-6
        n_ = np.array([-d[1], d[0]]) / ln
        w2 = sp['w'] * hr_ * px_per_m * hdep / max(pb_[2], 0.1)
        a1 = pb_[:2] + n_ * w2
        a2 = pb_[:2] - n_ * w2
        pth = skia.Path()
        pth.moveTo(*a1)
        pth.quadTo(*(pm_[:2] + n_ * w2 * 0.55), *pt_[:2])
        pth.quadTo(*(pm_[:2] - n_ * w2 * 0.55), *a2)
        pth.close()
        l2 = cam.screen_dir(L.key)[0]
        sd = 1 if np.dot(n_, l2) < 0 else -1
        sh_ = skia.Path()
        sh_.moveTo(*pb_[:2])
        sh_.quadTo(*(pm_[:2] + n_ * sd * w2 * 0.1), *pt_[:2])
        sh_.quadTo(*(pm_[:2] + n_ * sd * w2 * 0.55), *(pb_[:2] + n_ * sd * w2))
        sh_.close()
        c.drawPath(pth, strokep(line, lw * 1.8))
        c.drawPath(pth, fillp(hb))
        c.drawPath(sh_, fillp(hs))
        # shine
        if name == 'ren':
            q = pb_[:2] + d * 0.3
            c.drawLine(*(q - n_ * w2 * 0.2 * sd), *(q - n_ * w2 * 0.2 * sd + d * 0.18), strokep((1, 1, 1), max(1, lw * 0.8), 0.7))
        else:
            q = pb_[:2] + d * 0.25
            c.drawLine(*(q - n_ * w2 * 0.3 * sd), *(q - n_ * w2 * 0.3 * sd + d * 0.12), strokep('#6f74c9', max(1, lw), 0.8))
        for rdir, rcol, rw, ra in L.rims:
            r2, rc = cam.screen_dir(rdir)
            st = ra * clamp(0.35 + 0.65 * (rc[2] + 0.3))
            if st > 0.05 and np.dot(n_, r2) * 1 != 0:
                c.save()
                c.clipPath(pth, skia.ClipOp.kIntersect, True)
                crescent(c, pth, -r2[0] * rw * max(lw, .6), -r2[1] * rw * max(lw, .6), fillp(rcol, st))
                c.restore()
        for ppos, pcol, pw, pa, prad in L.points:
            dv = np.asarray(ppos) - Bw
            dist = np.linalg.norm(dv)
            fall = pa * clamp(1 - dist / prad) ** 1.5
            if fall > 0.03:
                r2 = cam.screen_dir(dv / dist)[0]
                crescent(c, pth, -r2[0] * pw * max(lw, .6), -r2[1] * pw * max(lw, .6), fillp(pcol, min(1, fall * 1.3)))

    back, front = [], []
    for sp in spikes:
        Bw, Mw, Tw, b = spike_geo(sp)
        dd = cam.proj(Bw)[2]
        if sp['front'] or dd < hdep - hr_ * 0.15:
            front.append((dd, sp))
        else:
            back.append((dd, sp))
    back.sort(key=lambda x: -x[0])
    front.sort(key=lambda x: -x[0])

    def dback(c):
        for _, sp in back:
            draw_spike(c, sp)
        cel(ctx, c, cap_path, head + Rh @ np.array([0, 0.3, 0]) * hr_, hsize, hb, hs, line, lw, shade_amt=0.5)
    add(hdep + hr_ * 0.5, dback)

    # ponytail / scarf cloth handled by caller via cloth dict
    # hair cap (sphere cap above tilted plane)
    capn = norm(np.array([0, 1.0, -0.95 if name == 'ren' else -0.75]))
    cap_pts, cap_front = [], []
    for a in np.linspace(0, 2 * np.pi, 24, endpoint=False):
        for b_ in np.linspace(-1.5, 1.5, 13):
            v = np.array([math.cos(a) * math.cos(b_), math.sin(b_), math.sin(a) * math.cos(b_)])
            if np.dot(v, capn) > (-0.02 if name == 'ren' else -0.1):
                pw_ = head + Rh @ (v * hr_ * 1.07)
                cap_pts.append(pw_)
                if np.dot(Rh @ v, norm(cam.pos - pw_)) > -0.05:
                    cap_front.append(pw_)
    cpp = cam.proj(np.array(cap_pts))
    cap_path = hull_path(cpp[:, :2])
    # visible cap = union of camera-facing surface cells (exact, non-convex hairline)
    thr = -0.02 if name == 'ren' else -0.1
    na, nb_ = 28, 16
    A_ = np.linspace(0, 2 * np.pi, na + 1)
    B_ = np.linspace(-1.55, 1.55, nb_ + 1)
    AA, BB = np.meshgrid(A_, B_, indexing='ij')
    V = np.stack([np.cos(AA) * np.cos(BB), np.sin(BB), np.sin(AA) * np.cos(BB)], -1)
    Vw = head + (V * hr_ * 1.07) @ Rh.T
    PV = cam.proj(Vw)
    ob = skia.OpBuilder()
    cnt_ = 0
    qpaths = []
    for i in range(na):
        for j in range(nb_):
            vc = (V[i, j] + V[i + 1, j + 1]) / 2
            if np.dot(vc, capn) <= thr:
                continue
            wc = (Vw[i, j] + Vw[i + 1, j + 1]) / 2
            if np.dot(Rh @ vc, norm(cam.pos - wc)) <= 0:
                continue
            q = [PV[i, j, :2], PV[i + 1, j, :2], PV[i + 1, j + 1, :2], PV[i, j + 1, :2]]
            qc = np.mean(q, 0)
            q = [qc + (p_ - qc) * 1.08 for p_ in q]
            qp = poly(q)
            ob.add(qp, skia.PathOp.kUnion_PathOp)
            qpaths.append(qp)
            cnt_ += 1
    if not cnt_:
        capf_path = None
    elif hsize < 60:
        capf_path = merge_paths(qpaths)
    else:
        capf_path = safe_resolve(ob, qpaths)

    def dhead(c):
        def face(cv):
            if facing < -0.2:
                return
            # face shadow under hair
            l2 = cam.screen_dir(L.key)[0]
            draw_face_mid(cv, ch, J, pose, ctx, hr_, lw, line, facing)
        cel(ctx, c, head_path, head, hsize, sb, ss, line, lw, detail=face, shade_amt=0.16 if facing > 0 else 0.5)
        # ear
        for sx in (-1, 1):
            ep = head + Rh @ np.array([sx * 0.97, -0.15, -0.08]) * hr_
            en = Rh @ np.array([sx, 0, 0.0])
            if np.dot(en, view) > 0.25:
                pe = cam.proj(ep)
                rr = hr_ * 0.28 * cam.f / pe[2]
                c.drawOval(skia.Rect(pe[0] - rr * 0.55, pe[1] - rr, pe[0] + rr * 0.55, pe[1] + rr), strokep(line, lw * 1.6))
                c.drawOval(skia.Rect(pe[0] - rr * 0.55, pe[1] - rr, pe[0] + rr * 0.55, pe[1] + rr), fillp(ss))
        if capf_path is not None:
            cel(ctx, c, capf_path, head + Rh @ np.array([0, 0.3, 0]) * hr_, hsize, hb, hs, line, lw, shade_amt=0.5)
        for _, sp in front:
            draw_spike(c, sp)
    add(min(hdep, TD[0]) - 0.0009, dhead)

    # ---------------- cloth (scarf / coat tails / ponytail)
    if cloth:
        for key, st in cloth.items():
            dep = float(cam.proj(st.reshape(-1, 3))[:, 2].mean())
            if key.startswith('scarf'):
                fb_, fs_ = M('scarf')
                cols = (fb_, fs_), (fs_, mul(fs_, 0.75))
                add(dep, lambda c, st=st, cols=cols: draw_ribbon(ctx, c, st, cols[0], cols[1], line, lw * 0.9, taper=0.15, tip='cut'))
            elif key.startswith('tail'):
                fb_, fs_ = M('coat')
                lb_, ls_ = M('lining')
                add(dep + 0.03, lambda c, st=st, a=(fb_, fs_), b=(lb_, ls_): draw_ribbon(ctx, c, st, a, b, line, lw, taper=0.0, tip='cut'))
            elif key.startswith('pony'):
                hb_, hs_ = M('hair')
                add(dep, lambda c, st=st: draw_ribbon(ctx, c, st, (hb, hs), (hs, mul(hs, 0.8)), line, lw, taper=0.85, tip='point'))
    # scarf wrap at neck (ren)
    if name == 'ren':
        nk = J['neck'] + Rc @ np.array([0, 0.0, 0.0]) * s
        ring = ellipse3(nk + Rc @ np.array([0, -0.015, 0]) * s, Rc, 0.088 * s, 0.078 * s, 18)
        ring2 = ellipse3(nk + Rc @ np.array([0, 0.045, 0]) * s, Rc, 0.066 * s, 0.062 * s, 18)
        pr = cam.proj(np.concatenate([ring, ring2]))
        if np.all(pr[:, 2] > 0.05):
            wp = hull_path(pr[:, :2])
            fb_, fs_ = M('scarf')
            nd = float(pr[:, 2].mean())
            fwdc = Rc @ np.array([0, 0, 1.0])
            depth_bias = -0.04 if np.dot(fwdc, view) > -0.3 else 0.05

            def dwrap(c, wp=wp, fb_=fb_, fs_=fs_):
                def det(cv):
                    for y in (0.0, 0.025):
                        rg = ellipse3(nk + Rc @ np.array([0, y, 0.0]) * s, Rc, 0.083 * s, 0.073 * s, 24)
                        pg = cam.proj(rg)
                        vis = (rg - nk) @ view
                        pts = [pg[i, :2] for i in range(len(pg)) if vis[i] > 0]
                        if len(pts) > 2:
                            cv.drawPath(poly(pts, False), strokep(line, lw * 0.6, 0.7))
                cel(ctx, c, wp, nk, 0.17 * px_per_m * s, fb_, fs_, line, lw, detail=det)
            add(min(hdep, TD[0]) - 0.0006, dwrap)
    if extra:
        items.extend(extra)
    return items


def draw_face_mid(c, ch, J, pose, ctx, hr_, lw, line, facing):
    """eyes / brows / nose / mouth for mid and wide shots"""
    cam = ctx.cam
    head, Rh = J['head'], J['Rh']
    name = ch['name']
    view = norm(cam.pos - head)
    eb, es = hexc(ch['mat']['eye'][0]), hexc(ch['mat']['eye'][1])
    right2 = cam.proj(head + Rh @ np.array([1.0, 0, 0]) * hr_)[:2] - cam.proj(head)[:2]
    up2 = cam.proj(head + Rh @ np.array([0, 1.0, 0]) * hr_)[:2] - cam.proj(head)[:2]
    eo = pose.get('eyes', 1.0)
    glow = pose.get('glow', 0.0)
    brow = pose.get('brow', 0.0)
    for sx in (-1, 1):
        d = norm(np.array([sx * 0.42, -0.1, 0.9]))
        n_w = Rh @ d
        cosv = float(np.dot(n_w, view))
        if cosv < 0.12:
            continue
        pc = cam.proj(head + n_w * hr_ * 0.99)
        ux = right2 / hr_ * cosv  # foreshortened
        uy = up2 / hr_

        def E(x, y):
            return pc[:2] + ux * x * hr_ + uy * y * hr_

        # anime eye: almond white, tall iris, heavy upper lash line
        hgt = 0.25 * max(0.06, eo)
        wid = 0.21
        look = pose.get('look', (0, 0))
        top = [E(sx * wid * x, hgt * (1 - x * x) ** 0.6 + 0.02 * x * sx * sx) for x in np.linspace(-1, 1, 11)]
        bot = [E(sx * wid * x, -hgt * 0.75 * (1 - x * x) ** 0.9) for x in np.linspace(1, -1, 11)]
        ep = poly(top + bot)
        c.drawPath(ep, fillp((1, 0.97, 0.95)))
        c.save()
        c.clipPath(ep, skia.ClipOp.kIntersect, True)
        ic = E(look[0] * 0.06, -0.01 + look[1] * 0.04)
        sc = cam.f / pc[2]
        irx, iry = 0.085 * hr_ * sc * max(cosv, 0.3), 0.15 * hr_ * sc
        rect = skia.Rect(ic[0] - irx, ic[1] - iry, ic[0] + irx, ic[1] + iry)
        c.drawOval(rect, fillp(mix(es, eb, glow * 0.6)))
        r2 = skia.Rect(ic[0] - irx * 0.85, ic[1] - iry * 0.1, ic[0] + irx * 0.85, ic[1] + iry * 0.95)
        c.drawOval(r2, fillp(mix(eb, (1, 1, 1), glow * 0.45)))
        c.drawOval(skia.Rect(ic[0] - irx * 0.42, ic[1] - iry * 0.42, ic[0] + irx * 0.42, ic[1] + iry * 0.42), fillp(mix(line, eb, glow * 0.4)))
        # top shadow from the lid
        c.drawPath(shifted(ep, 0, -iry * 1.2), fillp(es, 0.0))
        c.drawPath(poly(top + [E(sx * wid, hgt - 0.08), E(-sx * wid, hgt - 0.08)]), fillp(mul(es, 0.5), 0.45))
        c.drawCircle(ic[0] + irx * 0.3 * sx, ic[1] - iry * 0.45, max(1.0, irx * 0.38), fillp((1, 1, 1)))
        c.drawCircle(ic[0] - irx * 0.35 * sx, ic[1] + iry * 0.45, max(0.6, irx * 0.18), fillp((1, 1, 1), 0.8))
        c.restore()
        # upper lash line, thicker toward the outer corner, with flick
        lp = top[2:]
        c.drawPath(smooth(lp, False), strokep(line, lw * 2.6))
        c.drawPath(poly([top[-1], E(sx * (wid + 0.05), hgt * 0.1 + 0.03)], False), strokep(line, lw * 2.0))
        c.drawPath(smooth(bot[1:5], False), strokep(line, lw * 0.9, 0.85))
        ir = irx
        # brow
        by = 0.4 + 0.05 * (1 - eo)
        bp_ = [E(sx * (-0.12 + 0.36 * u), by + 0.05 * math.sin(u * 3.0) - brow * 0.09 * (1 - u)) for u in np.linspace(0, 1, 6)]
        c.drawPath(smooth(bp_, False), strokep(line, lw * 1.3))
        if glow > 0.05:
            gp = fillp(eb, glow * 0.6, blend=ADD, blur=ir * 1.5)
            c.drawCircle(ic[0], ic[1], ir * 1.6, gp)
    # nose + mouth
    nw = Rh @ norm(np.array([0, -0.32, 0.95]))
    if np.dot(nw, view) > 0.1:
        pn = cam.proj(head + nw * hr_ * 1.0)
        c.drawLine(pn[0], pn[1], pn[0] + up2[0] * -0.06, pn[1] + up2[1] * -0.06 + 1, strokep(line, lw * 0.9, 0.8))
    mw = Rh @ norm(np.array([0, -0.62, 0.8]))
    if np.dot(mw, view) > 0.1:
        pm = cam.proj(head + mw * hr_ * 0.97)
        mo = pose.get('mouth', 0.0)
        cosm = float(np.dot(mw, view))
        hw_ = right2 * 0.17 * cosm
        if mo > 0.1:
            hh = up2 * 0.12 * mo
            mp = poly([pm[:2] - hw_, pm[:2] + hh * 0.2, pm[:2] + hw_, pm[:2] - hh])
            c.drawPath(mp, fillp((0.35, 0.08, 0.12)))
            c.drawPath(mp, strokep(line, lw * 1.0))
            # teeth
            c.drawLine(*(pm[:2] - hw_ * 0.8 + hh * 0.05), *(pm[:2] + hw_ * 0.8 + hh * 0.05), strokep((1, 1, 1), lw * 1.2))
        else:
            c.drawLine(*(pm[:2] - hw_), *(pm[:2] + hw_), strokep(line, lw * 1.0))


def render_items(c, items):
    for d, fn in sorted(items, key=lambda x: -x[0]):
        fn(c)
