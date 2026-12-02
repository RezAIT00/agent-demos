"""Core helpers: skia layers, colour, paths, noise, easing, camera, post FX."""
import math
import numpy as np
import skia
import cv2

W, H = 1920, 1080
FPS = 24
RGBA = skia.ColorType.kRGBA_8888_ColorType


# ----------------------------------------------------------------- layers
class Layer:
    """RGBA premultiplied uint8 buffer with a skia canvas drawing straight into it."""

    def __init__(self, w=W, h=H, arr=None):
        self.w, self.h = w, h
        self.arr = np.zeros((h, w, 4), np.uint8) if arr is None else arr
        self.surf = skia.Surface(self.arr, colorType=RGBA, alphaType=skia.AlphaType.kPremul_AlphaType)
        self.c = self.surf.getCanvas()

    def clear(self, col=(0, 0, 0, 0)):
        self.arr[:] = 0
        if col[3]:
            self.c.clear(C(col))

    def f(self):
        """float32 premultiplied rgba 0..1"""
        return self.arr.astype(np.float32) * (1 / 255.0)


def from_float(img):
    """float rgb(a) 0..1 -> Layer (opaque if rgb)"""
    h, w = img.shape[:2]
    a = np.empty((h, w, 4), np.uint8)
    if img.shape[2] == 3:
        a[..., :3] = np.clip(img * 255 + 0.5, 0, 255)
        a[..., 3] = 255
    else:
        a[:] = np.clip(img * 255 + 0.5, 0, 255)
    return Layer(w, h, a)


def over(dst, src):
    """premultiplied src over dst (float arrays, dst rgb or rgba)."""
    a = src[..., 3:4]
    if dst.shape[2] == 3:
        return src[..., :3] + dst * (1 - a)
    return src + dst * (1 - a)


# ----------------------------------------------------------------- colour
def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def C(col, a=None):
    """colour tuple (0..1 floats, len 3/4) or hex -> skia Color int."""
    if isinstance(col, str):
        col = hexc(col)
    if a is None:
        a = col[3] if len(col) > 3 else 1.0
    r, g, b = col[:3]
    cl = lambda v: int(max(0, min(255, round(v * 255))))
    return skia.Color(cl(r), cl(g), cl(b), cl(a))


def mix(a, b, t):
    if isinstance(a, str):
        a = hexc(a)
    if isinstance(b, str):
        b = hexc(b)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def mul(c, k):
    if isinstance(c, str):
        c = hexc(c)
    return tuple(min(1, x * k) for x in c[:3])


def lum(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


# ----------------------------------------------------------------- paints
def fillp(col, a=None, blend=None, aa=True, shader=None, blur=0):
    p = skia.Paint(AntiAlias=aa)
    p.setColor(C(col, a))
    if blend is not None:
        p.setBlendMode(blend)
    if shader is not None:
        p.setShader(shader)
    if blur > 0:
        p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    return p


def strokep(col, w, a=None, blend=None, cap=skia.Paint.kRound_Cap, join=skia.Paint.kRound_Join, blur=0, aa=True):
    p = skia.Paint(AntiAlias=aa, Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=cap, StrokeJoin=join)
    p.setColor(C(col, a))
    if blend is not None:
        p.setBlendMode(blend)
    if blur > 0:
        p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    return p


ADD = skia.BlendMode.kPlus
SCREEN = skia.BlendMode.kScreen
MULT = skia.BlendMode.kMultiply
SRCATOP = skia.BlendMode.kSrcATop


def lingrad(p0, p1, cols, pos=None):
    return skia.GradientShader.MakeLinear([skia.Point(*p0), skia.Point(*p1)], [C(c) for c in cols], pos)


def radgrad(c, r, cols, pos=None):
    return skia.GradientShader.MakeRadial(skia.Point(*c), max(r, 1e-3), [C(c_) for c_ in cols], pos)


# ----------------------------------------------------------------- paths
def poly(pts, close=True):
    p = skia.Path()
    pts = list(pts)
    if not pts:
        return p
    p.moveTo(float(pts[0][0]), float(pts[0][1]))
    for q in pts[1:]:
        p.lineTo(float(q[0]), float(q[1]))
    if close:
        p.close()
    return p


def smooth(pts, close=True, tension=1.0):
    """Catmull-Rom through pts -> cubic bezier path."""
    pts = [tuple(map(float, q[:2])) for q in pts]
    n = len(pts)
    p = skia.Path()
    if n < 3:
        return poly(pts, close)
    p.moveTo(*pts[0])
    rng = range(n) if close else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if (close or i > 0) else pts[i]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if (close or i + 2 < n) else pts[(i + 1) % n]
        k = tension / 6.0
        c1 = (p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k)
        c2 = (p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k)
        p.cubicTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1])
    if close:
        p.close()
    return p


def capsule2d(a, ra, b, rb, n=10):
    """tapered capsule outline points between circles (a,ra) and (b,rb)."""
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    d = math.hypot(dx, dy)
    if d < 1e-6:
        return [(ax + ra * math.cos(t), ay + ra * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 2 * n, endpoint=False)]
    ang = math.atan2(dy, dx)
    s = (ra - rb) / d
    s = max(-0.999, min(0.999, s))
    off = math.acos(s)  # angle from axis to tangent point normal
    pts = []
    # arc around b from ang-off to ang+off (front cap)
    for t in np.linspace(-off, off, n):
        pts.append((bx + rb * math.cos(ang + t), by + rb * math.sin(ang + t)))
    # arc around a from ang+off to ang+2pi-off (back cap)
    for t in np.linspace(off, 2 * math.pi - off, n + 4):
        pts.append((ax + ra * math.cos(ang + t), ay + ra * math.sin(ang + t)))
    return pts


def merge_paths(paths):
    p = skia.Path()
    p.setFillType(skia.PathFillType.kWinding)
    for q in paths:
        p.addPath(q)
    return p


def crescent(c, path, dx, dy, paint):
    """path minus path shifted by (dx,dy), via clipping (no PathOps, cannot hang)."""
    c.save()
    c.clipPath(path, skia.ClipOp.kIntersect, True)
    c.clipPath(shifted(path, dx, dy), skia.ClipOp.kDifference, True)
    c.drawPaint(paint)
    c.restore()


def _bounds_size(paths):
    r = skia.Rect.MakeEmpty()
    for p in paths:
        r.join(p.computeTightBounds())
    return max(r.width(), r.height())


def union(paths, min_size=60.0):
    paths = [p for p in paths if p is not None]
    if not paths:
        return skia.Path()
    if len(paths) == 1:
        return paths[0]
    if _bounds_size(paths) < min_size:
        return merge_paths(paths)
    try:
        b = skia.OpBuilder()
        for p in paths:
            b.add(p, skia.PathOp.kUnion_PathOp)
        r = b.resolve()
        return r if r is not None else merge_paths(paths)
    except Exception:
        return merge_paths(paths)


def safe_resolve(ob, paths):
    try:
        return ob.resolve()
    except Exception:
        return merge_paths(paths)


def pdiff(a, b):
    try:
        r = skia.Op(a, b, skia.PathOp.kDifference_PathOp)
        return r if r is not None else a
    except Exception:
        return skia.Path()


def pinter(a, b):
    try:
        r = skia.Op(a, b, skia.PathOp.kIntersect_PathOp)
        return r if r is not None else skia.Path()
    except Exception:
        return skia.Path()


def shifted(path, dx, dy):
    p = skia.Path(path)
    p.offset(dx, dy)
    return p


def transformed(path, m):
    p = skia.Path(path)
    p.transform(m)
    return p


# ----------------------------------------------------------------- maths
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def lerp(a, b, t):
    return a + (b - a) * t


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0)) if e1 != e0 else float(x >= e1)
    return t * t * (3 - 2 * t)


def ease_in(t, p=2):
    return clamp(t) ** p


def ease_out(t, p=2):
    return 1 - (1 - clamp(t)) ** p


def ease_io(t, p=2):
    t = clamp(t)
    return 0.5 * (2 * t) ** p if t < 0.5 else 1 - 0.5 * (2 - 2 * t) ** p


def ease_out_back(t, s=1.7):
    t = clamp(t) - 1
    return t * t * ((s + 1) * t + s) + 1


def remap(x, a, b, c=0.0, d=1.0):
    return c + (d - c) * clamp((x - a) / (b - a))


def hash1(i, seed=0):
    x = math.sin(i * 127.1 + seed * 311.7) * 43758.5453
    return x - math.floor(x)


def vnoise1(t, seed=0):
    i = math.floor(t)
    f = t - i
    a, b = hash1(i, seed), hash1(i + 1, seed)
    u = f * f * (3 - 2 * f)
    return (a + (b - a) * u) * 2 - 1


def fbm1(t, seed=0, oct=4):
    s, amp, fr, norm = 0.0, 1.0, 1.0, 0.0
    for o in range(oct):
        s += amp * vnoise1(t * fr, seed + o * 17)
        norm += amp
        amp *= 0.5
        fr *= 2.03
    return s / norm


def noise2d(h, w, scale, seed=0, octaves=4, persistence=0.5):
    """fbm value-noise image in [0,1] (cv2 upsampled random grids)."""
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    s = scale
    for o in range(octaves):
        gh, gw = max(2, int(h / s) + 2), max(2, int(w / s) + 2)
        g = rng.random((gh, gw)).astype(np.float32)
        up = cv2.resize(g, (int(gw * s), int(gh * s)), interpolation=cv2.INTER_CUBIC)[:h, :w]
        if up.shape != (h, w):
            up = cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        acc += amp * up
        tot += amp
        amp *= persistence
        s = max(1.0, s / 2.0)
    return np.clip(acc / tot, 0, 1)


def rng_for(*keys):
    h = 0
    for k in keys:
        h = (h * 1000003 + (hash(k) if not isinstance(k, (int, float)) else int(k * 1000))) & 0xFFFFFFFF
    return np.random.default_rng(h)


# ----------------------------------------------------------------- 3d camera
def norm(v):
    v = np.asarray(v, np.float64)
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def rotx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def roty(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rotz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def euler(p, y, r):
    """yaw (Y) * pitch (X) * roll (Z)"""
    return roty(y) @ rotx(p) @ rotz(r)


class Cam:
    def __init__(self, pos, target, fov=40.0, roll=0.0, w=W, h=H, cx=None, cy=None, up=(0, 1, 0)):
        self.pos = np.asarray(pos, np.float64)
        self.fwd = norm(np.asarray(target, np.float64) - self.pos)
        r = norm(np.cross(self.fwd, up))
        u = np.cross(r, self.fwd)
        cr, sr = math.cos(roll), math.sin(roll)
        self.right = r * cr + u * sr
        self.up = -r * sr + u * cr
        self.w, self.h = w, h
        self.cx = w / 2 if cx is None else cx
        self.cy = h / 2 if cy is None else cy
        self.f = (h / 2) / math.tan(math.radians(fov) / 2)
        self.R = np.stack([self.right, self.up, self.fwd])  # world->cam rows

    def to_cam(self, P):
        P = np.asarray(P, np.float64)
        return (P - self.pos) @ self.R.T

    def proj(self, P):
        """world points (...,3) -> (...,3) [sx, sy, depth]"""
        c = self.to_cam(P)
        z = np.maximum(c[..., 2], 1e-4)
        sx = self.cx + self.f * c[..., 0] / z
        sy = self.cy - self.f * c[..., 1] / z
        return np.stack([sx, sy, c[..., 2]], -1)

    def scale_at(self, depth):
        return self.f / max(depth, 1e-4)

    def dir_cam(self, d):
        """world direction -> camera space direction"""
        return np.asarray(d, np.float64) @ self.R.T

    def screen_dir(self, d):
        c = self.dir_cam(d)
        v = np.array([c[0], -c[1]])
        n = np.linalg.norm(v)
        return (v / n if n > 1e-9 else np.array([0.0, -1.0])), c

    def ray_dirs(self, step=1):
        """per-pixel world ray directions (h,w,3) (subsampled by step)"""
        ys, xs = np.mgrid[0:self.h:step, 0:self.w:step].astype(np.float32)
        x = (xs - self.cx) / self.f
        y = -(ys - self.cy) / self.f
        d = (x[..., None] * self.right[None, None, :].astype(np.float32) +
             y[..., None] * self.up[None, None, :].astype(np.float32) +
             self.fwd[None, None, :].astype(np.float32))
        d /= np.linalg.norm(d, axis=-1, keepdims=True)
        return d


def clip_poly_near(Pc, near=0.05):
    """Sutherland-Hodgman clip of camera-space polygon against z>=near."""
    out = []
    n = len(Pc)
    for i in range(n):
        a, b = Pc[i], Pc[(i + 1) % n]
        ina, inb = a[2] >= near, b[2] >= near
        if ina:
            out.append(a)
        if ina != inb:
            t = (near - a[2]) / (b[2] - a[2])
            out.append(a + (b - a) * t)
    return out


def proj_poly(cam, P, near=0.05):
    """world polygon -> clipped screen polygon list of (x,y) and mean depth"""
    Pc = cam.to_cam(P)
    if np.all(Pc[:, 2] >= near):
        cl = list(Pc)
    else:
        cl = clip_poly_near(list(Pc), near)
    if len(cl) < 3:
        return None, 0
    cl = np.array(cl)
    sx = cam.cx + cam.f * cl[:, 0] / cl[:, 2]
    sy = cam.cy - cam.f * cl[:, 1] / cl[:, 2]
    return np.stack([sx, sy], -1), float(cl[:, 2].mean())


# ----------------------------------------------------------------- post FX
def blur(img, sigma):
    if sigma <= 0.3:
        return img
    return cv2.GaussianBlur(img, (0, 0), sigma)


def fast_blur(img, sigma):
    """blur via downsample for big sigmas"""
    if sigma < 6:
        return blur(img, sigma)
    k = int(min(16, max(2, sigma / 3)))
    h, w = img.shape[:2]
    small = cv2.resize(img, (max(1, w // k), max(1, h // k)), interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), sigma / k)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_LINEAR)


def glow(img, thresh=0.7, strength=1.0, radii=(4, 12, 32, 80), weights=(0.4, 0.3, 0.2, 0.15), tint=None):
    l = (0.2126 * img[..., 0] + 0.7152 * img[..., 1] + 0.0722 * img[..., 2]) if img.ndim == 3 else img
    k = np.clip((l - thresh) / max(1e-3, 1 - thresh), 0, 1)[..., None]
    bright = img * k
    acc = np.zeros_like(img)
    for r, wgt in zip(radii, weights):
        acc += fast_blur(bright, r) * wgt
    if tint is not None:
        acc *= np.asarray(tint, np.float32)
    return img + acc * strength


def chroma(img, amt=0.004, center=None):
    """radial chromatic aberration (scale R out, B in)"""
    h, w = img.shape[:2]
    cx, cy = (w / 2, h / 2) if center is None else center
    out = img.copy()
    for ch, s in ((0, 1 + amt), (2, 1 - amt)):
        M = np.array([[s, 0, cx * (1 - s)], [0, s, cy * (1 - s)]], np.float32)
        out[..., ch] = cv2.warpAffine(img[..., ch], M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return out


def zoom_blur(img, center, amount=0.08, n=8):
    h, w = img.shape[:2]
    cx, cy = center
    acc = np.zeros_like(img)
    for i in range(n):
        s = 1 + amount * i / (n - 1)
        M = np.array([[s, 0, cx * (1 - s)], [0, s, cy * (1 - s)]], np.float32)
        acc += cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return acc / n


def motion_blur(img, dx, dy, n=8):
    h, w = img.shape[:2]
    acc = np.zeros_like(img)
    for i in range(n):
        t = i / (n - 1) - 0.5
        M = np.array([[1, 0, dx * t], [0, 1, dy * t]], np.float32)
        acc += cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return acc / n


def shake_img(img, dx, dy, rot=0.0, zoom=1.0):
    h, w = img.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), rot, zoom)
    M[0, 2] += dx
    M[1, 2] += dy
    return cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def vignette(img, strength=0.35, power=2.2):
    h, w = img.shape[:2]
    y, x = np.ogrid[0:h, 0:w]
    d = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2) / math.sqrt(2)
    v = 1 - strength * np.clip(d, 0, 1) ** power
    return img * v[..., None].astype(np.float32)


_GRAIN = {}


def grain(img, f, amt=0.03, size=1.5):
    h, w = img.shape[:2]
    key = (h, w, f % 8)
    if key not in _GRAIN:
        rng = np.random.default_rng(1000 + f % 8)
        g = rng.standard_normal((int(h / size) + 1, int(w / size) + 1)).astype(np.float32)
        g = cv2.resize(g, (w, h), interpolation=cv2.INTER_LINEAR)
        _GRAIN[key] = g
    g = _GRAIN[key]
    l = img.mean(axis=2, keepdims=True)
    k = amt * (0.4 + 0.6 * np.clip(1 - np.abs(l - 0.45) * 1.6, 0, 1))
    return img + g[..., None] * k


def grade_map(img, stops):
    """gradient map: luminance -> colour ramp. stops = [(pos, rgb), ...]"""
    l = np.clip(0.2126 * img[..., 0] + 0.7152 * img[..., 1] + 0.0722 * img[..., 2], 0, 1)
    xs = np.array([s[0] for s in stops], np.float32)
    out = np.empty(img.shape[:2] + (3,), np.float32)
    for ch in range(3):
        ys = np.array([(hexc(s[1]) if isinstance(s[1], str) else s[1])[ch] for s in stops], np.float32)
        out[..., ch] = np.interp(l, xs, ys)
    return out


def saturate(img, s):
    l = (0.2126 * img[..., 0] + 0.7152 * img[..., 1] + 0.0722 * img[..., 2])[..., None]
    return l + (img - l) * s


def contrast(img, c, pivot=0.45):
    return (img - pivot) * c + pivot


def soft_clip(img):
    x = np.maximum(img, 0)
    knee = 0.82
    hi = knee + (1 - knee) * (1 - np.exp(-(x - knee) / (1 - knee)))
    return np.where(x < knee, x, hi)


def letterbox(img, amount):
    """amount 0..1 -> bars for 2.39:1 at amount=1"""
    if amount <= 0:
        return img
    h, w = img.shape[:2]
    bar = int(round((h - w / 2.39) / 2 * amount))
    if bar > 0:
        img[:bar] = 0
        img[h - bar:] = 0
    return img


def to_u8(img):
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
