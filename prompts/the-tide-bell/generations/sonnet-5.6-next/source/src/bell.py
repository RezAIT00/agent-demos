"""bell.py - the great bronze bell gone green: a surface of revolution painted as cel-stepped bands
with hand-brushed verdigris (patina is a noise field, then brush strokes along the meridians)."""
import math
import numpy as np
from core import *

PROFILE = np.array([(0.0, 0.64), (0.025, 0.605), (0.07, 0.535), (0.14, 0.46), (0.24, 0.395),
                    (0.38, 0.335), (0.54, 0.285), (0.70, 0.245), (0.83, 0.215), (0.92, 0.17),
                    (0.97, 0.10), (1.0, 0.05)])

_PAT = {}


def patina_field(nh, nseg, seed):
    key = (nh, nseg, seed)
    if key not in _PAT:
        r = RS(seed)
        a = gaussian_filter(r.randn(nh, nseg), (2.0, 2.6), mode=('nearest', 'wrap'))
        b = gaussian_filter(r.randn(nh, nseg), (4.5, 1.1), mode=('nearest', 'wrap'))   # vertical streaks
        f = a / a.std() * 0.6 + b / b.std() * 0.8
        _PAT[key] = f
    return _PAT[key]


def blit_rgba(ctx, rgba_pm, x0, y0, alpha=1.0):
    """paint a premultiplied float RGBA numpy image onto a cairo context."""
    h, w = rgba_pm.shape[:2]
    a = np.clip(rgba_pm * 255.0 + 0.5, 0, 255).astype(np.uint8)
    buf = np.zeros((h, w, 4), np.uint8)
    buf[..., 0] = a[..., 2]; buf[..., 1] = a[..., 1]; buf[..., 2] = a[..., 0]; buf[..., 3] = a[..., 3]
    buf = np.ascontiguousarray(buf)
    surf = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, w, h, w * 4)
    ctx.set_source_surface(surf, x0, y0)
    ctx.paint_with_alpha(alpha)


def _rot(v, ax, ang):
    c, s = math.cos(ang), math.sin(ang)
    x, y, z = v[..., 0], v[..., 1], v[..., 2]
    if ax == 'z':
        return np.stack([x * c - y * s, x * s + y * c, z], -1)
    if ax == 'x':
        return np.stack([x, y * c - z * s, y * s + z * c], -1)
    return np.stack([x * c + z * s, y, -x * s + z * c], -1)


def draw_bell(ctx, cam, top, height, tilt_z=0.0, tilt_x=0.0, light=(-0.5, 0.7, -0.5), pal=None,
              seed=1, nseg=112, nh=44, amb=0.0, hum=0.0, spin=0.0, strokes=True, rim_col=None):
    """top: world point of the crown (pivot); the bell hangs below. tilt_z swings it in the picture plane."""
    rs = RS(seed)
    pal = pal or dict(hi=C('#bfe6d2'), mid=C('#5aa58f'), lo=C('#2a6a61'), deep=C('#16383f'),
                      lip=C('#8a6a3a'), rim=C('#d8f3e4'))
    L = np.asarray(light, np.float64)
    L = L / np.linalg.norm(L)
    h = np.linspace(0, 1, nh)
    r = np.interp(h, PROFILE[:, 0], PROFILE[:, 1])
    ang = np.linspace(0, 2 * math.pi, nseg, endpoint=False) + spin
    pts = np.zeros((nh, nseg, 3))
    for i in range(nh):
        rr = r[i] * (1 + hum * 0.025 * math.sin(i * 1.3 + 0.7))
        pts[i, :, 0] = rr * np.cos(ang) * height * (1 + hum * 0.015 * np.cos(2 * ang))
        pts[i, :, 2] = rr * np.sin(ang) * height * (1 + hum * 0.015 * np.cos(2 * ang))
        pts[i, :, 1] = (h[i] - 1.0) * height
    q = pts.reshape(-1, 3)
    q = _rot(q, 'x', tilt_x)
    q = _rot(q, 'z', tilt_z)
    q = q + np.asarray(top)
    P = q.reshape(nh, nseg, 3)
    S = cam.project(P)
    axis_pts = np.array([[0, (hh - 1) * height, 0] for hh in h])
    axis_pts = _rot(_rot(axis_pts, 'x', tilt_x), 'z', tilt_z) + np.asarray(top)
    nrm = np.zeros((nh, nseg, 3))
    for i in range(nh):
        i0, i1 = max(i - 1, 0), min(i + 1, nh - 1)
        tvec = P[i1] - P[i0]
        cvec = np.roll(P[i], -1, 0) - np.roll(P[i], 1, 0)
        n = np.cross(cvec, tvec)
        n /= (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9)
        outw = P[i] - axis_pts[i]
        sgn = np.sign(np.sum(n * outw, -1, keepdims=True))
        sgn[sgn == 0] = 1
        nrm[i] = n * sgn
    pf = patina_field(nh, nseg, seed + 11)
    quads = []
    for i in range(nh - 1):
        for j in range(nseg):
            j2 = (j + 1) % nseg
            n = (nrm[i, j] + nrm[i + 1, j] + nrm[i, j2] + nrm[i + 1, j2]) / 4
            c3 = (P[i, j] + P[i + 1, j2]) / 2
            if np.dot(n, cam.pos - c3) <= 0:
                continue
            quad = np.array([S[i, j, :2], S[i, j2, :2], S[i + 1, j2, :2], S[i + 1, j, :2]])
            quads.append((S[i, j, 2], quad, float(np.dot(n, L)) + amb, i, j))
    quads.sort(key=lambda q_: -q_[0])
    # ---- smooth shading field: per-vertex values drawn as mesh patches, quantised into cel bands in numpy
    allpts = S[:, :, :2].reshape(-1, 2)
    bx0, by0 = int(allpts[:, 0].min()) - 8, int(allpts[:, 1].min()) - 8
    bx1, by1 = int(allpts[:, 0].max()) + 8, int(allpts[:, 1].max()) + 8
    bw_, bh_ = bx1 - bx0, by1 - by0
    fld = Cv(bw_, bh_)
    fc = fld.ctx
    fc.set_antialias(cairo.ANTIALIAS_NONE)
    fc.translate(-bx0, -by0)
    # vertex scalars
    dV = np.zeros((nh, nseg)); nvV = np.zeros((nh, nseg))
    for i in range(nh):
        for_i = nrm[i]
        dV[i] = for_i @ L + amb + 0.38 * (1 - h[i]) ** 1.6
        v = cam.pos[None, :] - P[i]
        v = v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
        nvV[i] = np.sum(for_i * v, -1)
    patV = np.clip(0.5 + 0.28 * pf + 0.25 * (h[:, None] - 0.5), 0, 1)
    lipV = np.clip(1.0 - h / 0.07, 0, 1)[:, None] * np.ones((1, nseg))
    for z, quad, d, i, j in quads:
        j2 = (j + 1) % nseg
        mp = cairo.MeshPattern()
        mp.begin_patch()
        mp.move_to(*quad[0]); mp.line_to(*quad[1]); mp.line_to(*quad[2]); mp.line_to(*quad[3])
        for ci, (ii, jj) in enumerate(((i, j), (i, j2), (i + 1, j2), (i + 1, j))):
            R_ = float(np.clip(dV[ii, jj] * 0.5 + 0.5, 0, 1))
            G_ = float(np.clip(patV[ii, jj] * 0.30 + 0.62 * lipV[ii, jj], 0, 1))
            B_ = float(np.clip(nvV[ii, jj], 0, 1))
            mp.set_corner_color_rgb(ci, R_, G_, B_)
        mp.end_patch()
        fc.set_source(mp)
        poly_path(fc, quad, True)
        fc.fill()
    frgb, fa = fld.arr()
    msk = np.clip(cv2.GaussianBlur(fa.astype(np.float32), (0, 0), 0.7) * 1.15, 0, 1)
    with np.errstate(invalid='ignore', divide='ignore'):
        un = frgb / np.maximum(fa[..., None], 1e-4)
    dd = (un[..., 0] * 2 - 1)
    gg = un[..., 1]
    nv = un[..., 2]
    dd = cv2.GaussianBlur(dd.astype(np.float32), (0, 0), 0.8)
    gy_, gx_ = np.gradient(dd)
    gm = np.hypot(gx_, gy_) + 1e-3

    def step(t):
        return np.clip((dd - t) / gm * 0.9 + 0.5, 0, 1)
    s3, s2, s1 = step(-0.28), step(0.12), step(0.55)
    lipm = np.clip((gg - 0.36) / 0.1, 0, 1)
    pat = np.clip(gg / 0.30, 0, 1) * (1 - lipm)
    col = pal['deep'][None, None, :] * (1 - s3[..., None]) + pal['lo'][None, None, :] * s3[..., None]
    col = col * (1 - s2[..., None]) + mix(pal['lo'], pal['mid'], 0.7)[None, None, :] * s2[..., None]
    col = col * (1 - s1[..., None]) + mix(pal['mid'], pal['hi'], 0.6)[None, None, :] * s1[..., None]
    bronze = C('#4a3a24')
    bron = bronze[None, None, :] * (0.5 + 0.8 * np.clip(dd, 0, 1))[..., None]
    wear = ((1 - pat) * 0.45)[..., None]
    col = col * (1 - wear) + bron * wear
    col = col * (1 - lipm[..., None] * 0.55) + pal['lip'][None, None, :] * (lipm[..., None] * 0.55)
    # moonlit silhouette rim and a fine ink contour (hand-inked edge)
    rimm = np.clip((0.34 - nv) / 0.2, 0, 1) * np.clip((dd + 0.2) / 0.5, 0, 1) * msk
    col = col * (1 - rimm[..., None] * 0.85) + (pal['rim'] if rim_col is None else rim_col)[None, None, :] * (rimm[..., None] * 0.85)
    er = cv2.erode(msk, np.ones((3, 3), np.uint8))
    edge = np.clip(msk - er, 0, 1)
    edge = cv2.GaussianBlur(edge, (0, 0), 0.7)
    col = col * (1 - edge[..., None] * 0.8) + (pal['deep'] * 0.35)[None, None, :] * (edge[..., None] * 0.8)
    # hand-painted texture: vertical brush streaks and cloudy pigment, plus bronze/verdigris flecks
    r1 = RS(seed + 7)
    st = cv2.GaussianBlur(r1.randn(bh_, bw_).astype(np.float32), (0, 0), sigmaX=1.4, sigmaY=11.0)
    st /= (st.std() + 1e-6)
    cl = cv2.GaussianBlur(r1.randn(bh_, bw_).astype(np.float32), (0, 0), 14.0)
    cl /= (cl.std() + 1e-6)
    col = col * (1 + 0.075 * st[..., None] + 0.05 * cl[..., None])
    col[..., 1] += 0.012 * cl
    col[..., 0] += 0.01 * st
    shaded = np.concatenate([np.clip(col * msk[..., None], 0, 1), msk[..., None]], -1)
    blit_rgba(ctx, shaded, bx0, by0)
    # incised rings
    for hb, wid in ((0.055, 3.2), (0.11, 1.8), (0.80, 2.2), (0.855, 1.5)):
        ii = int(round(hb * (nh - 1)))
        vis = [k for k in range(nseg) if np.dot(nrm[ii, k], cam.pos - P[ii, k]) > 0]
        if len(vis) > 2:
            seq = sorted(vis, key=lambda k: ((k - vis[0]) % nseg))
            ring = S[ii, :, :2]
            sc = height * float(cam.scale_at(top)) / 600.0
            ctx.set_source_rgba(*(pal['deep'] * 0.7), 0.85)
            ctx.set_line_width(max(1.0, wid * sc))
            ctx.move_to(*ring[seq[0]])
            for k in seq[1:]:
                ctx.line_to(*ring[k])
            ctx.stroke()
            ctx.set_source_rgba(*pal['hi'], 0.4)
            ctx.set_line_width(max(0.8, wid * sc * 0.45))
            ctx.move_to(*(ring[seq[0]] + np.array([0, -wid * sc])))
            for k in seq[1:]:
                ctx.line_to(*(ring[k] + np.array([0, -wid * sc])))
            ctx.stroke()
    # hand-brushed verdigris streaks (vertical, along the meridians) and flecks
    if strokes:
        sc = height * float(cam.scale_at(top)) / 600.0
        rr = RS(seed + 2)
        for k in range(120):
            j = rr.randint(0, nseg)
            i0 = rr.randint(2, nh - 8)
            i1 = min(nh - 1, i0 + rr.randint(3, 9))
            if np.dot(nrm[i0, j], cam.pos - P[i0, j]) <= 0.05:
                continue
            path = np.array([S[i, j, :2] for i in range(i0, i1)])
            if len(path) < 2:
                continue
            col = mix(pal['hi'], C('#e2fff0'), rr.rand()) if rr.rand() < 0.6 else mix(C('#1a4a44'), pal['lo'], rr.rand())
            bristle(ctx, path, max(2.0, rr.uniform(3, 9) * sc), col, rr, nb=3, alpha=0.20, dry=0.5, ragged=0.4)
        rimc = rim_col if rim_col is not None else pal['rim']
        # rim light: the lit silhouette edge as a thin bright line
        edge_j = [j for j in range(nseg) if np.dot(nrm[nh // 2, j], cam.pos - P[nh // 2, j]) > 0]
    return S, P


def clapper(ctx, cam, top, height, tilt_z, tilt_x, swing=0.0, col=None):
    col = col if col is not None else C('#14292c')
    p0 = np.array([[0, -0.30 * height, 0], [0, -0.80 * height, 0]])
    p0 = _rot(p0, 'z', swing)
    p = _rot(_rot(p0, 'x', tilt_x), 'z', tilt_z) + np.asarray(top)
    s = cam.project(p)
    sc = float(cam.scale_at(top))
    ctx.set_source_rgb(*col)
    ctx.set_line_width(max(2.0, height * sc * 0.03))
    ctx.move_to(s[0, 0], s[0, 1])
    ctx.line_to(s[1, 0], s[1, 1])
    ctx.stroke()
    ctx.arc(s[1, 0], s[1, 1], max(2.0, height * sc * 0.055), 0, 2 * math.pi)
    ctx.fill()
