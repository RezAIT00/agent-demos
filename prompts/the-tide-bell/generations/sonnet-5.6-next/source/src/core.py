"""core.py - shared toolkit for "The Tide Bell": colour, noise, metric camera,
gouache bristle-brush engine, cairo<->numpy bridges, ink-line helpers, 35mm finish.
Everything is deterministic (all random state is seeded)."""
import os, math
import numpy as np
import cv2
import cairo
from scipy.ndimage import gaussian_filter1d, gaussian_filter

W, H, FPS = 2048, 1152, 24
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, 'work')
PLATES = os.path.join(WORK, 'plates')
os.makedirs(PLATES, exist_ok=True)


def RS(seed):
    return np.random.RandomState(int(seed) & 0x7fffffff)


# ----------------------------------------------------------------- colour
def C(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float64)


def mix(a, b, t):
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def clamp01(x):
    return np.clip(x, 0, 1)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-12), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ------------------------------------------------------------------ noise
def fbm(h, w, seed, cell=64, octaves=5, gain=0.5, lac=2.0):
    """Unit-std fractal value noise (float32)."""
    r = RS(seed)
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    c = float(cell)
    for o in range(octaves):
        if c < 1.5:
            g = r.randn(h, w).astype(np.float32)
            out += amp * g
        else:
            gh, gw = int(h / c) + 4, int(w / c) + 4
            g = r.randn(gh, gw).astype(np.float32)
            up = cv2.resize(g, (int(gw * c), int(gh * c)), interpolation=cv2.INTER_CUBIC)
            oy = r.randint(0, max(1, up.shape[0] - h))
            ox = r.randint(0, max(1, up.shape[1] - w))
            out += amp * up[oy:oy + h, ox:ox + w]
        amp *= gain
        c /= lac
    out -= out.mean()
    out /= (out.std() + 1e-8)
    return out


class Noise1D:
    """smooth deterministic 1-D noise, evaluated at arbitrary t."""

    def __init__(self, seed, n=4096):
        r = RS(seed)
        self.v = gaussian_filter1d(r.randn(n), 3, mode='wrap')
        self.v /= self.v.std()
        self.n = n

    def __call__(self, t, freq=1.0):
        x = (np.asarray(t) * freq * 7.0) % self.n
        i = np.floor(x).astype(int)
        f = x - i
        a = self.v[i % self.n]
        b = self.v[(i + 1) % self.n]
        f = f * f * (3 - 2 * f)
        return a + (b - a) * f


# ----------------------------------------------------------------- camera
def _norm(v):
    v = np.asarray(v, np.float64)
    return v / (np.linalg.norm(v) + 1e-12)


class Cam:
    """Metric pinhole camera. World units are metres, +y up."""

    def __init__(self, pos, target, fov_h=50.0, w=W, h=H, roll=0.0, shift=(0.0, 0.0)):
        self.pos = np.asarray(pos, np.float64)
        self.w, self.h = w, h
        self.f = (w / 2.0) / math.tan(math.radians(fov_h) / 2.0)
        fwd = _norm(np.asarray(target, np.float64) - self.pos)
        right = _norm(np.cross(np.array([0.0, 1.0, 0.0]), fwd))   # left-handed world: +x right, +z away
        up = np.cross(fwd, right)
        if roll:
            c, s = math.cos(math.radians(roll)), math.sin(math.radians(roll))
            right, up = right * c + up * s, -right * s + up * c
        self.fwd, self.right, self.up = fwd, right, up
        self.cx = w / 2.0 + shift[0]
        self.cy = h / 2.0 + shift[1]

    def project(self, P):
        P = np.asarray(P, np.float64)
        d = P - self.pos
        xc = d @ self.right
        yc = d @ self.up
        zc = d @ self.fwd
        zs = np.where(np.abs(zc) < 1e-6, 1e-6, zc)
        return np.stack([self.cx + self.f * xc / zs, self.cy - self.f * yc / zs, zc], axis=-1)

    def ground(self, sx, sy, y=0.0):
        """world point on plane Y=y under screen pixel (sx,sy)."""
        sx = np.asarray(sx, np.float64)
        sy = np.asarray(sy, np.float64)
        dirc = ((sx - self.cx)[..., None] * self.right + (-(sy - self.cy))[..., None] * self.up
                + self.f * self.fwd)
        dy = dirc[..., 1]
        t = (y - self.pos[1]) / np.where(np.abs(dy) < 1e-9, 1e-9, dy)
        return self.pos + dirc * t[..., None]

    def scale_at(self, P):
        """pixels per metre at world point P."""
        zc = (np.asarray(P) - self.pos) @ self.fwd
        return self.f / np.maximum(zc, 1e-3)


# ------------------------------------------------------------ cairo bridge
class Cv:
    def __init__(self, w, h, fill=None):
        self.w, self.h = int(w), int(h)
        self.surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, self.w, self.h)
        self.ctx = cairo.Context(self.surf)
        self.ctx.set_antialias(cairo.ANTIALIAS_BEST)
        if fill is not None:
            self.ctx.set_source_rgb(*fill)
            self.ctx.paint()

    def set_rgb(self, img):
        """underpaint: write an opaque float RGB image into the surface."""
        self.surf.flush()
        s = self.surf.get_stride()
        buf = np.frombuffer(self.surf.get_data(), np.uint8).reshape(self.h, s // 4, 4)
        a = np.clip(img * 255.0 + 0.5, 0, 255).astype(np.uint8)
        buf[:, :self.w, 0] = a[..., 2]
        buf[:, :self.w, 1] = a[..., 1]
        buf[:, :self.w, 2] = a[..., 0]
        buf[:, :self.w, 3] = 255
        self.surf.mark_dirty()

    def arr(self):
        """premultiplied float32 RGB (h,w,3), alpha (h,w)."""
        self.surf.flush()
        s = self.surf.get_stride()
        buf = np.frombuffer(self.surf.get_data(), np.uint8).reshape(self.h, s // 4, 4)[:, :self.w]
        f = buf.astype(np.float32) / 255.0
        return f[..., 2::-1].copy(), f[..., 3].copy()

    def rgb(self):
        r, a = self.arr()
        return r  # (premult) assumed opaque

    def rgba_u8(self):
        self.surf.flush()
        s = self.surf.get_stride()
        buf = np.frombuffer(self.surf.get_data(), np.uint8).reshape(self.h, s // 4, 4)[:, :self.w]
        out = buf[..., [2, 1, 0, 3]].copy()
        return out


def over(base, rgb_pm, a):
    return rgb_pm + base * (1.0 - a)[..., None]


def u8(rgb):
    return np.clip(rgb * 255.0 + 0.5, 0, 255).astype(np.uint8)


def load_pm(path):
    """premultiplied uint8 RGBA npy -> (rgb float32 premult, alpha)"""
    a = np.load(path, mmap_mode='r')
    f = np.asarray(a, np.float32) / 255.0
    return f[..., :3], f[..., 3]


def save_pm(path, rgb_pm, a):
    out = np.concatenate([np.clip(rgb_pm, 0, 1), np.clip(a, 0, 1)[..., None]], -1)
    np.save(path, (out * 255.0 + 0.5).astype(np.uint8))


# -------------------------------------------------------------- polylines
def resample(pts, step):
    pts = np.asarray(pts, np.float64)
    if len(pts) < 2:
        return pts
    seg = np.hypot(*np.diff(pts, axis=0).T)
    L = np.concatenate([[0], np.cumsum(seg)])
    if L[-1] < 1e-6:
        return pts[:2]
    n = max(2, int(L[-1] / step) + 1)
    s = np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, pts[:, 0]), np.interp(s, L, pts[:, 1])], 1)


def catmull(pts, per=8, closed=False):
    P = np.asarray(pts, np.float64)
    n = len(P)
    if n < 3:
        return P
    out = []
    rng_ = range(n) if closed else range(n - 1)
    for i in rng_:
        p0 = P[(i - 1) % n] if (closed or i > 0) else P[0]
        p1 = P[i]
        p2 = P[(i + 1) % n]
        p3 = P[(i + 2) % n] if (closed or i + 2 < n) else P[-1]
        t = np.linspace(0, 1, per, endpoint=False)[:, None]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2
                          + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    if not closed:
        out.append(P[-1:])
    return np.concatenate(out, 0)


def bezier(p0, p1, p2, p3, n=24):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = [np.asarray(p, np.float64) for p in (p0, p1, p2, p3)]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def poly_path(ctx, pts, close=True):
    pts = np.asarray(pts)
    ctx.move_to(float(pts[0][0]), float(pts[0][1]))
    for x, y in pts[1:]:
        ctx.line_to(float(x), float(y))
    if close:
        ctx.close_path()


def smooth_closed(pts, sigma):
    pts = np.asarray(pts, np.float64)
    return np.stack([gaussian_filter1d(pts[:, 0], sigma, mode='wrap'),
                     gaussian_filter1d(pts[:, 1], sigma, mode='wrap')], 1)


def normals_open(pts):
    d = np.gradient(pts, axis=0)
    ln = np.hypot(d[:, 0], d[:, 1]) + 1e-9
    return np.stack([-d[:, 1] / ln, d[:, 0] / ln], 1), d / ln[:, None]


def normals_closed(pts):
    d = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
    ln = np.hypot(d[:, 0], d[:, 1]) + 1e-9
    return np.stack([-d[:, 1] / ln, d[:, 0] / ln], 1), d / ln[:, None]


def ink_poly(ctx, pts, widths, col, alpha=1.0, closed=False):
    """filled variable-width stroke along a polyline (the 'pressure' line)."""
    pts = np.asarray(pts, np.float64)
    if len(pts) < 2:
        return
    widths = np.broadcast_to(np.asarray(widths, np.float64), (len(pts),))
    n, _ = (normals_closed(pts) if closed else normals_open(pts))
    L = pts + n * (widths[:, None] * 0.5)
    R = pts - n * (widths[:, None] * 0.5)
    ctx.set_source_rgba(col[0], col[1], col[2], alpha)
    if closed:
        poly_path(ctx, L, True)
        poly_path(ctx, R[::-1], True)
        ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        ctx.fill()
        ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    else:
        poly = np.concatenate([L, R[::-1]], 0)
        poly_path(ctx, poly, True)
        ctx.fill()
        # round the ends
        for k in (0, -1):
            ctx.arc(float(pts[k][0]), float(pts[k][1]), float(widths[k]) * 0.5, 0, 2 * math.pi)
            ctx.fill()


def taper(n, a=0.2, b=0.2, floor=0.05):
    t = np.linspace(0, 1, n)
    w = np.ones(n)
    if a > 0:
        w = np.minimum(w, np.clip(t / a, 0, 1))
    if b > 0:
        w = np.minimum(w, np.clip((1 - t) / b, 0, 1))
    w = np.sin(w * math.pi / 2)
    return floor + (1 - floor) * w


# ------------------------------------------------------------ bristle brush
def bristle(ctx, pts, width, col, rs, nb=None, alpha=1.0, cj=0.035, dry=0.0,
            ragged=0.3, wob=0.5, step=None, lw=1.35):
    """One gouache brush stroke: many fine bristle lines with colour jitter,
    ragged ends, slight wander and optional dry-brush gaps."""
    pts = np.asarray(pts, np.float64)
    if len(pts) < 2:
        return
    pts = resample(pts, step or max(2.5, width * 0.35))
    if len(pts) < 2:
        return
    n = len(pts)
    nrm, _ = normals_open(pts)
    nb = nb or int(np.clip(width / 2.0, 3, 28))
    bw = width / nb
    col = np.asarray(col, np.float64)
    for b in range(nb):
        u = (b + 0.5) / nb - 0.5
        i0 = int(rs.uniform(0, ragged) * n * (0.4 + abs(u) * 1.6))
        i1 = n - int(rs.uniform(0, ragged) * n * (0.4 + abs(u) * 1.6))
        if i1 - i0 < 2:
            continue
        w = gaussian_filter1d(rs.randn(n), 1.5) * bw * wob if n > 3 else np.zeros(n)
        off = u * width + w
        xs = pts[i0:i1, 0] + nrm[i0:i1, 0] * off[i0:i1]
        ys = pts[i0:i1, 1] + nrm[i0:i1, 1] * off[i0:i1]
        c = col * (1 + rs.randn() * cj) + rs.randn(3) * cj * 0.25
        c = np.clip(c, 0, 1)
        a = alpha * rs.uniform(0.72, 1.0)
        ctx.set_source_rgba(float(c[0]), float(c[1]), float(c[2]), float(a))
        ctx.set_line_width(max(0.9, bw * lw))
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        if dry > 0 and rs.rand() < dry:
            seg = max(2.0, bw * rs.uniform(2, 7))
            ctx.set_dash([seg * rs.uniform(1, 4), seg * rs.uniform(0.4, 2.5),
                          seg * rs.uniform(1, 3), seg * rs.uniform(0.5, 3)], rs.uniform(0, seg))
        ctx.move_to(float(xs[0]), float(ys[0]))
        for x, y in zip(xs[1:], ys[1:]):
            ctx.line_to(float(x), float(y))
        ctx.stroke()
        if dry > 0:
            ctx.set_dash([])


def straight(x0, y0, x1, y1, bend=0.0, n=8, rs=None):
    t = np.linspace(0, 1, n)
    x = x0 + (x1 - x0) * t
    y = y0 + (y1 - y0) * t
    if bend:
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy) + 1e-9
        b = np.sin(t * math.pi) * bend * L
        x = x + (-dy / L) * b
        y = y + (dx / L) * b
    return np.stack([x, y], 1)


def paint_field(ctx, box, colfn, rs, angle=0.0, bw=36, blen=150, density=1.0, alpha=0.85,
                bend=0.06, jitter=0.4, dry=0.0, nb=None, cj=0.03, passes=1, mask_fn=None, ragged=0.3):
    """Cover box=(x0,y0,x1,y1) with brush strokes oriented at `angle` (deg).
    colfn(xs,ys)->(n,3) colours sampled at stroke centres. mask_fn(xs,ys)->bool keep."""
    x0, y0, x1, y1 = box
    ca, sa = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    for p in range(passes):
        gx = np.arange(x0 - blen * 0.5, x1 + blen * 0.5, blen * 0.62 / max(density, 0.05))
        gy = np.arange(y0 - bw, y1 + bw, bw * 0.62 / max(density, 0.05))
        GX, GY = np.meshgrid(gx, gy)
        # rotate grid about box centre so angled fills still cover
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        ux, uy = GX.ravel() - cx, GY.ravel() - cy
        px = cx + ux * ca - uy * sa + rs.randn(ux.size) * blen * 0.18 * jitter
        py = cy + ux * sa + uy * ca + rs.randn(ux.size) * bw * 0.35 * jitter
        keep = (px > x0 - blen) & (px < x1 + blen) & (py > y0 - blen) & (py < y1 + blen)
        px, py = px[keep], py[keep]
        if mask_fn is not None:
            m = mask_fn(px, py)
            px, py = px[m], py[m]
        if len(px) == 0:
            continue
        cols = colfn(px, py)
        order = rs.permutation(len(px))
        for i in order:
            L = blen * rs.uniform(0.7, 1.3)
            a2 = angle + rs.randn() * 3.0
            c2, s2 = math.cos(math.radians(a2)), math.sin(math.radians(a2))
            pts = straight(px[i] - c2 * L / 2, py[i] - s2 * L / 2, px[i] + c2 * L / 2, py[i] + s2 * L / 2,
                           bend=bend * rs.randn(), n=7)
            bristle(ctx, pts, bw * rs.uniform(0.8, 1.2), cols[i], rs, nb=nb, alpha=alpha, dry=dry, cj=cj,
                    ragged=ragged)


def grad_sampler(stops, axis_fn):
    """stops: list of (t, rgb); axis_fn(xs,ys)->t. returns colfn."""
    ts = np.array([s[0] for s in stops], np.float64)
    cs = np.array([s[1] for s in stops], np.float64)

    def f(xs, ys):
        t = np.clip(axis_fn(xs, ys), ts[0], ts[-1])
        return np.stack([np.interp(t, ts, cs[:, k]) for k in range(3)], 1)
    return f


def noisy(colfn, nz, amp=0.04, vs=1.0, scale=(1, 1)):
    """modulate colfn by a precomputed noise image (unit-std) sampled at stroke centres."""
    def f(xs, ys):
        c = colfn(xs, ys)
        ix = np.clip((xs * scale[0]).astype(int), 0, nz.shape[1] - 1)
        iy = np.clip((ys * scale[1]).astype(int), 0, nz.shape[0] - 1)
        v = nz[iy, ix][:, None]
        return np.clip(c * (1 + v * amp) + v * amp * 0.1, 0, 1)
    return f


def star4(ctx, x, y, r, col, rs, alpha=1.0, thin=0.09):
    ctx.set_source_rgba(col[0], col[1], col[2], alpha)
    ang = rs.uniform(-0.12, 0.12)
    for k in range(2):
        a = ang + k * math.pi / 2
        ca, sa = math.cos(a), math.sin(a)
        rr = r * (1.0 if k == 0 else rs.uniform(0.6, 0.9))
        ctx.move_to(x - ca * rr, y - sa * rr)
        ctx.line_to(x - sa * rr * thin, y + ca * rr * thin)
        ctx.line_to(x + ca * rr, y + sa * rr)
        ctx.line_to(x + sa * rr * thin, y - ca * rr * thin)
        ctx.close_path()
        ctx.fill()


# --------------------------------------------------------------- gouache
_TOOTH = {}


def paper_tooth(h, w, seed=11):
    key = (h, w, seed)
    if key not in _TOOTH:
        a = fbm(h, w, seed, cell=2.0, octaves=3, gain=0.6)
        b = fbm(h, w, seed + 1, cell=9.0, octaves=3, gain=0.5)
        _TOOTH[key] = (a * 0.6 + b * 0.5).astype(np.float32)
    return _TOOTH[key]


def gouache_finish(img, seed=3, tooth=0.012, mottle=0.03, grain_dark=0.5):
    """img float32 (h,w,3). paper tooth, pigment granulation, colour mottling."""
    h, w = img.shape[:2]
    t = paper_tooth(h, w)
    m = fbm(h, w, seed + 40, cell=150, octaves=4)
    mc = fbm(h, w, seed + 41, cell=260, octaves=3)
    lum = img.mean(-1, keepdims=True)
    gran = tooth * (0.6 + 0.8 * (1 - lum))
    out = img * (1 + t[..., None] * gran + m[..., None] * mottle)
    # mottling shifts hue a touch (warm/cool pigment drift)
    out[..., 0] *= 1 + mc * 0.006
    out[..., 2] *= 1 - mc * 0.006
    return np.clip(out, 0, 1)


# -------------------------------------------------------------- 35mm finish
_GRAIN = []


def _grain_bank():
    if not _GRAIN:
        for k in range(6):
            g = RS(900 + k).randn(H + 16, W + 16).astype(np.float32)
            g = cv2.GaussianBlur(g, (0, 0), 0.75)
            g /= g.std()
            c = RS(950 + k).randn(H + 16, W + 16, 3).astype(np.float32)
            c = cv2.GaussianBlur(c, (0, 0), 1.1)
            c /= c.std()
            _GRAIN.append((g, c))
    return _GRAIN


_VIG = {}


def vignette():
    if 'v' not in _VIG:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2))
        _VIG['v'] = (1.0 - 0.20 * np.clip(r - 0.35, 0, 1.4) ** 1.8)[..., None].astype(np.float32)
    return _VIG['v']


def finish(img, frame, halation=0.5, grain=1.0, vig=1.0, shoulder=0.80):
    """restrained 35mm finish: halation, highlight shoulder, luminance-weighted grain, vignette."""
    img = img.astype(np.float32)
    # halation from bright areas (warm bleed), computed at 1/4 res
    lum = img.max(-1)
    bright = np.clip(lum - 0.70, 0, 1) / 0.30
    src = img * bright[..., None]
    sm = cv2.resize(src, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    g1 = cv2.GaussianBlur(sm, (0, 0), 4.5)
    g2 = cv2.GaussianBlur(sm, (0, 0), 13.0)
    hal = cv2.resize(g1 * 0.65 + g2 * 0.9, (W, H), interpolation=cv2.INTER_CUBIC)
    tint = np.array([1.0, 0.62, 0.42], np.float32)
    lumh = hal.mean(-1, keepdims=True)
    img = img + halation * (hal * 0.35 + lumh * tint * 0.55)
    # highlight shoulder
    s = shoulder
    over_ = np.maximum(img - s, 0)
    img = np.where(img > s, s + (1 - s) * (1 - np.exp(-over_ / (1 - s))), img)
    # vignette
    if vig:
        v = vignette()
        img = img * (1 - vig * (1 - v))
    # grain (luminance weighted)
    if grain:
        bank = _grain_bank()
        r = RS(frame * 7919 + 13)
        k1, k2 = r.randint(0, len(bank)), r.randint(0, len(bank))
        oy, ox = r.randint(0, 16), r.randint(0, 16)
        oy2, ox2 = r.randint(0, 16), r.randint(0, 16)
        g = bank[k1][0][oy:oy + H, ox:ox + W] * 0.65 + bank[k2][0][oy2:oy2 + H, ox2:ox2 + W] * 0.55
        c = bank[k2][1][oy:oy + H, ox:ox + W]
        L = img.mean(-1)
        amp = (0.006 + 0.016 * 4 * L * (1 - L)) * grain
        img = img + (g * amp)[..., None] + c * (amp * 0.35)[..., None]
    return np.clip(img, 0, 1)


# --------------------------------------------------------------- timing
def ease_io(t, p=2.2):
    t = np.clip(t, 0, 1)
    return np.where(t < 0.5, 0.5 * (2 * t) ** p, 1 - 0.5 * (2 * (1 - t)) ** p)


def ease_out(t, p=2.5):
    t = np.clip(t, 0, 1)
    return 1 - (1 - t) ** p


def ease_in(t, p=2.5):
    t = np.clip(t, 0, 1)
    return t ** p


def back_out(t, s=1.7):
    t = np.clip(t, 0, 1) - 1
    return t * t * ((s + 1) * t + s) + 1


def hold_t(f, k):
    """frame index held to multiples of k (animation on twos/threes)."""
    return (int(f) // k) * k


def seg(t, a, b):
    return np.clip((t - a) / (b - a + 1e-12), 0, 1)


def lag(fn, t, tau, n=14):
    """exponentially-lagged value of fn(t): overlapping action without simulation state."""
    ws = np.exp(-np.arange(n) / (n / 3.0))
    ws /= ws.sum()
    dt = tau / (n / 3.0)
    vals = [fn(t - i * dt) for i in range(n)]
    return sum(w * np.asarray(v) for w, v in zip(ws, vals))
