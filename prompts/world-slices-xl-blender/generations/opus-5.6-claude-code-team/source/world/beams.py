"""Dust and thin cloud lit by the core, with the shadows of the eight lands in it: light beams between the wedges. Plain numpy, no Blender, no GPU, about 1 s a frame.
Used by grade.py after the render: every pixel gets the light scattered between the camera and the surface (or the sky) behind it."""
import os, math, numpy as np
import detail
H = os.path.dirname(os.path.abspath(__file__)); HF = math.radians(22.5)
_r = np.array([60, 300, 600, 900, 1100, 1200.]); _d = np.array([440, 425, 350, 240, 165, 120.])
PL = [((0, 0, 1.), 3.), ((math.cos(HF), -math.sin(HF), 0), 0.), ((-math.cos(HF), -math.sin(HF), 0), 0.), ((0, 1., 0), 1165.), ((0, -1., 0), -58.)]
for a in range(5): s = (_d[a + 1] - _d[a]) / (_r[a + 1] - _r[a]); PL.append(((0, s, -1.), _d[a] - s * _r[a] + 18.))                      # underside, rounded off by five planes
PN, PC = np.array([p[0] for p in PL], np.float32), np.array([p[1] for p in PL], np.float32)
def _peaks():
    """Up to three mountains per land as pyramids (x, y, half width, height), from the measured heights: they cast shafts too."""
    out = {}; X, Y = np.meshgrid(np.arange(-480, 481, 24.), np.arange(36, 1237, 24.), indexing="ij")
    for cc in detail.CODES:
        T = detail.top(cc, X, Y).copy(); out[cc] = []
        for _ in range(4):
            i = np.unravel_index(T.argmax(), T.shape); h = float(T[i])
            if h < 60: break
            near = np.hypot(X - X[i], Y - Y[i]) < 330; body = near & (T > h * .5); w = math.sqrt(body.sum()) * 24.
            if body.sum() >= 4: out[cc].append((float(X[body].mean()), float(Y[body].mean()), w, h))                                     # single cells are towers or balloons, too thin to matter
            T[np.hypot(X - X[i], Y - Y[i]) < max(60., w)] = 0
        out[cc] = out[cc][:3]
    return out


PEAK = _peaks()


def hits(o, D, W, near=-1e9):
    """First land hit by rays from o along D (n x 3): distance, 1e9 where none. Lands that begin nearer than `near` do not count (a tip that dips into the glowing ball). W = [(M, offset)] for the eight lands."""
    out = np.full(len(D), 1e9, np.float32); D = D.astype(np.float32)
    def solid(N, C, p, d):
        den = d @ N.T; num = C - p @ N.T; t = num / np.where(np.abs(den) < 1e-7, 1e-7, den); lo = np.where(den < 0, t, -1e9).max(1); hi = np.where(den > 0, t, 1e9).min(1); ok = (hi > np.maximum(lo, 0)) & ~((np.abs(den) < 1e-7) & (num < 0)).any(1)
        return np.where(ok & (lo > near), np.maximum(lo, 0), 1e9)
    for k, (M, off) in enumerate(W):
        p = ((np.asarray(o) - off) @ M).astype(np.float32); d = D @ M.astype(np.float32); out = np.minimum(out, solid(PN, PC, p, d))
        for x, y, w, h in PEAK.get(detail.CODES[k], []):
            s = h / w; N = np.array([(s, 0, 1), (-s, 0, 1), (0, s, 1), (0, -s, 1), (0, 0, -1)], np.float32); out = np.minimum(out, solid(N, np.array([h + s * x, h - s * x, h + s * y, h - s * y, 0], np.float32), p, d))
    return out


def dirs(w, h):
    az = (np.arange(w) + .5) / w * 2 * np.pi - np.pi; el = np.pi / 2 - (np.arange(h) + .5) / h * np.pi; A, E = np.meshgrid(az, el); return np.stack([np.cos(E) * np.cos(A), np.cos(E) * np.sin(A), np.sin(E)], -1).reshape(-1, 3)


def _blur(a, s, ax, wrap):
    r = max(1, int(s * 2.5)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in range(a.ndim)], mode="wrap" if wrap else "edge"); return sum(k[i] * np.take(p, np.arange(i, i + a.shape[ax]), ax) for i in range(2 * r + 1))


_n = {}
def _noise():
    """Tiling cloud noise, 96 cells to the tile."""
    if "a" not in _n:
        p = os.path.join(H, "cache", "dust_noise.npy")
        if not os.path.exists(p):
            N = 96; g = np.random.default_rng(3); q = np.fft.fftfreq(N) * N; K = np.sqrt(q[:, None, None] ** 2 + q[None, :, None] ** 2 + q[None, None, :] ** 2); K[0, 0, 0] = 1
            a = np.fft.ifftn(np.fft.fftn(g.normal(size=(N,) * 3)) * K ** -1.75 * (K > 1.5)).real; a = (np.argsort(np.argsort(a.ravel())) / a.size).reshape(a.shape).astype(np.float32); np.save(p + ".tmp.npy", a); os.replace(p + ".tmp.npy", p)
        _n["a"] = np.load(p)
    return _n["a"]


def _tap(p, size):
    a = _noise(); N = a.shape[0]; q = p / size * N; i = np.floor(q).astype(np.int32); f = q - i; f = f * f * (3 - 2 * f); i %= N; j = (i + 1) % N; out = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1): out = out + a[(j if x else i)[..., 0], (j if y else i)[..., 1], (j if z else i)[..., 2]] * (f[..., 0] if x else 1 - f[..., 0]) * (f[..., 1] if y else 1 - f[..., 1]) * (f[..., 2] if z else 1 - f[..., 2])
    return out


def amount(e):
    n = min(1., max(0., (e.get("night", 0.) - .05) / .7)); n = n * n * (3 - 2 * n); g = min(1., max(0., (e["gap"] - 25) / 100.)); return .10 * g * (1 - n) + n


FAR = 3200.
def light(e, W, H_, f, quat, depth, alpha, NX=160, NZ=48):
    """Scattered light (h x w) in units of the core's colour, to be added before exposure. depth in metres, alpha = how much of the pixel is land."""
    am = amount(e)
    if am < .004: return None
    NY = max(8, round(NX * H_ / W)); core = np.array(e["core_pos"], float); cam = np.array(e["cam"][:3], float); Rc = 45. * e.get("core_scale", 1.); MW = [detail.wedge(e, k) for k in range(8)]
    # what the core sees: distance to the first land in every direction, turned into soft shadow shells
    mw, mh = 512, 256; DR = dirs(mw, mh); B = hits(core, DR, MW, .55 * Rc).reshape(mh, mw); sh = np.array([0, 60, 110, 160, 210, 260, 310, 360, 410, 460, 520, 580, 650, 730, 820, 920, 1040, 1200, 1400, 1700, 2100, 2600, 3300.]); T = 1 / (1 + np.exp(-np.clip((B[..., None] - sh) / 12., -30, 30))); T = _blur(_blur(T.astype(np.float32), 1.5, 0, False), 1.5, 1, True); q = e.get("scene_frame", e["f"]) / 30. * .9; R1, R2 = _tap((DR * 96 + 700 + q).astype(np.float32), 300.), _tap((DR * 260 + 90 - 2.2 * q).astype(np.float32), 300.); T = T * (.38 + 1.9 * np.clip((R1 * .55 + R2 * .45 - .30) / .45, 0, 1) ** 1.6).reshape(mh, mw, 1).astype(np.float32)            # the ball burns unevenly, so rays stand out in the dust
    # froxels
    x = ((np.arange(NX) + .5) / NX - .5) * W / f; y = (.5 - (np.arange(NY) + .5) / NY) * H_ / f; X, Y = np.meshgrid(x, y); d = np.stack([X, Y, -np.ones_like(X)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); d = quat(e["cam"][3:7], d)
    zb = FAR * (np.linspace(0, 1, NZ + 1) ** 2.2); g = np.random.default_rng(7); zc = zb[:-1] + np.diff(zb) * (.5 + .7 * (g.random((NY, NX, 1)) - .5)); P = (cam + d[:, :, None] * zc[..., None]).astype(np.float32); zc = zc.astype(np.float32)
    v = P - core.astype(np.float32); s = np.sqrt((v * v).sum(-1)); u = v / np.maximum(s, 1e-3)[..., None]
    i = np.clip(((np.pi / 2 - np.arcsin(np.clip(u[..., 2], -1, 1))) / np.pi * mh).astype(np.int32), 0, mh - 1); j = ((np.arctan2(u[..., 1], u[..., 0]) + np.pi) / (2 * np.pi) * mw).astype(np.int32) % mw; k = np.interp(s, sh, np.arange(len(sh))); k0 = np.minimum(k.astype(np.int32), len(sh) - 2); fr = k - k0
    vis = T[i, j, k0] * (1 - fr) + T[i, j, k0 + 1] * fr
    t = e.get("scene_frame", e["f"]) / 30.; n1 = _tap(P + np.array([t * 1.1, t * .6, -t * .5], np.float32), 1500.); n2 = _tap(P * np.array([1, 1, 1.7], np.float32) + np.array([t * -1.6, t * .9, t * .4], np.float32) + 311., 430.); w = np.clip((n1 * .62 + n2 * .38 - .52) / .28, 0, 1); rho = .10 + 1.0 * w * w * (3 - 2 * w)                 # clear dust with banks of thin cloud in it
    mu = (u * d[:, :, None]).sum(-1); g_ = .62; hg = (1 - g_ * g_) / (1 + g_ * g_ + 2 * g_ * mu) ** 1.5; ph = .45 + .55 * hg                                              # mu = -1: we look towards the core, forward scattering
    I = vis * rho * ph * (s > Rc * 1.01) / (1 + (s / 330.) ** 2) * np.exp(-s / 1500.); ds = np.diff(zb).astype(np.float32); I = np.concatenate([np.zeros((NY, NX, 1), np.float32), np.cumsum(I * ds * np.exp(-zc / 2600.), -1)], -1).astype(np.float32); I = _blur(_blur(I, .8, 0, False), .8, 1, False)
    # read the volume at every pixel's own depth, so edges stay exact
    fx = np.clip((np.arange(W) + .5) / W * NX - .5, 0, NX - 1.001); fy = np.clip((np.arange(H_) + .5) / H_ * NY - .5, 0, NY - 1.001); x0, y0 = fx.astype(int), fy.astype(int); wx, wy = (fx - x0)[None].astype(np.float32), (fy - y0)[:, None].astype(np.float32)
    def read(z):
        q = NZ * np.clip(z / FAR, 0, .99999) ** (1 / 2.2); q0 = q.astype(np.int32); a = (q - q0).astype(np.float32); out = 0
        for yy, by in ((y0, 1 - wy), (y0 + 1, wy)):
            for xx, bx in ((x0, 1 - wx), (x0 + 1, wx)): Y_, X_ = yy[:, None], xx[None]; out = out + by * bx * (I[Y_, X_, q0] * (1 - a) + I[Y_, X_, q0 + 1] * a)
        return out
    far = I[y0][:, x0, -1] * (1 - wy) * (1 - wx) + I[y0][:, x0 + 1, -1] * (1 - wy) * wx + I[y0 + 1][:, x0, -1] * wy * (1 - wx) + I[y0 + 1][:, x0 + 1, -1] * wy * wx
    r = far if depth is None else read(depth) * alpha + far * (1 - alpha)
    return r * (am * e.get("core_power", 1.) ** .6 * 2.6e-4)
