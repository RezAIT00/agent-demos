"""The physics behind the sea. numpy + scipy + numba, no Blender.

1. Open-sea wind waves: a Pierson-Moskowitz / Phillips spectrum for WIND_SPEED with cos^2s spreading, evolved with the
   real dispersion relation w^2 = g k and turned into slope + whitecap tiles by FFT, in three bands of wavelength.
2. Main swell near the island: the eikonal equation |grad S| = k(depth) (fast sweeping), so crests slow down, shorten and
   bend round the island and its reef; energy arrives only where swell can reach (directional visibility) and is lost to
   breaking over shallow ground.
Everything is a pure function of t, so any frame can be made alone.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for p in (os.path.join(HERE, "pylib"), os.path.join(HERE, "..", "shared")):
    if p not in sys.path:
        sys.path.insert(0, p)
import numpy as np
import scipy.fft as sfft
import numba as nb
import timeline as T

nb.set_num_threads(min(8, nb.get_num_threads()))
G = 9.81
EXT = T.DOMAIN


# ------------------------------------------------------------------ open sea
class Band:
    """One tile of side L metres, n cells, holding waves of wavelength lo..hi metres."""

    def __init__(self, L, n, lo, hi, seed, U=T.WIND_SPEED, to=T.WIND_TO, chop=1.0):
        self.L, self.n = L, n
        f = np.fft.fftfreq(n, 1.0 / n) * 2 * np.pi / L
        kx, ky = np.meshgrid(f, f)
        k = np.hypot(kx, ky); k[0, 0] = 1
        kp = G / (1.14 * U) ** 2 * 1.35
        S = 0.0081 / 2 * k ** -3.0 * np.exp(-1.25 * (kp / k) ** 2)          # omnidirectional S(k)
        th = np.arctan2(ky, kx) - np.radians(to)
        s = np.clip(9.0 * (k / kp) ** -0.65, 1.1, 9.0)
        D = np.abs(np.cos(th / 2)) ** (2 * s)
        thg = np.linspace(-np.pi, np.pi, 181)
        su = np.unique(np.round(s, 1)); nrm = np.array([np.trapezoid(np.abs(np.cos(thg / 2)) ** (2 * q), thg) for q in su])
        D /= np.interp(s, su, nrm)
        kl, kh = 2 * np.pi / hi, 2 * np.pi / lo
        win = np.clip((np.log(k / kl)) / 0.25 + 0.5, 0, 1) * np.clip((np.log(kh / k)) / 0.25 + 0.5, 0, 1)
        P = S * D / k * win                                                  # 2-D density
        P[0, 0] = 0
        dk = 2 * np.pi / L
        r = np.random.default_rng(seed)
        z = (r.standard_normal((n, n)) + 1j * r.standard_normal((n, n))) / np.sqrt(2)
        self.h0 = (z * np.sqrt(P * dk * dk)).astype(np.complex64)
        self.w = np.sqrt(G * k).astype(np.float32)
        self.kx, self.ky, self.k = kx.astype(np.float32), ky.astype(np.float32), k.astype(np.float32)
        self.chop = chop
        self.mss = float((P * k * k).sum() * dk * dk)
        self.hs = 4 * float(np.sqrt(P.sum()) * dk)
        self.neg = np.roll(np.arange(n)[::-1], 1)

    def spec(self, t):
        a = self.h0 * np.exp(-1j * self.w * np.float32(t))
        return (a + np.conj(a[self.neg][:, self.neg])) * np.float32(np.sqrt(0.5) * 1.0)

    def eval(self, t, foam=True):
        """(n, n, 4): slope x, slope y, height, compression (0 calm .. 1+ breaking)"""
        n = self.n
        h = self.spec(t)
        n2 = n * n
        a = sfft.ifft2((1j * self.kx - self.ky) * h, workers=8, overwrite_x=True) * n2      # sx + i sy
        out = np.empty((n, n, 4), np.float32)
        out[..., 0], out[..., 1] = a.real, a.imag
        c = h / self.k * self.chop
        b = sfft.ifft2(h + 1j * (self.kx * self.ky * c), workers=8, overwrite_x=True) * n2   # height + i Dxy
        out[..., 2] = b.real
        if foam:
            d = sfft.ifft2(self.kx ** 2 * c + 1j * (self.ky ** 2 * c), workers=8, overwrite_x=True) * n2
            out[..., 3] = 1.0 - ((1 - d.real) * (1 - d.imag) - b.imag ** 2)                    # 1 - Jacobian
        else:
            out[..., 3] = 0
        return out


# ------------------------------------------------------------------ swell near the island
def wavenumber(depth, period=T.SWELL_PERIOD):
    """k(depth) from w^2 = g k tanh(k h) (Guo 2002 closed form, within 0.75 %)"""
    w = 2 * np.pi / period
    x = np.maximum(depth, 0.7) * w * w / G
    return w * w / G * (1 - np.exp(-(x ** 1.25))) ** -0.4


@nb.njit(cache=True, fastmath=True)
def _sweep(S, f, fixed, its):
    n, m = S.shape
    for it in range(its):
        for sw in range(4):
            r0, r1, rs = (0, n, 1) if sw in (0, 1) else (n - 1, -1, -1)
            c0, c1, cs = (0, m, 1) if sw in (0, 2) else (m - 1, -1, -1)
            for i in range(r0, r1, rs):
                for j in range(c0, c1, cs):
                    if fixed[i, j]:
                        continue
                    a = 1e9
                    if i > 0: a = S[i - 1, j]
                    if i < n - 1 and S[i + 1, j] < a: a = S[i + 1, j]
                    b = 1e9
                    if j > 0: b = S[i, j - 1]
                    if j < m - 1 and S[i, j + 1] < b: b = S[i, j + 1]
                    q = f[i, j]
                    d = a - b
                    if abs(d) >= q:
                        u = min(a, b) + q
                    else:
                        u = 0.5 * (a + b + np.sqrt(2 * q * q - d * d))
                    if u < S[i, j]:
                        S[i, j] = u


def swell_phase(depth, to=T.SWELL_TO, period=T.SWELL_PERIOD):
    """phase S (rad) on the grid of `depth` (n, n), and the plane-wave phase it would have in deep water"""
    n = depth.shape[0]
    c = 2 * EXT / n
    x = (-EXT + (np.arange(n) + 0.5) * c).astype(np.float64)
    k0 = (2 * np.pi / period) ** 2 / G
    d = np.radians(to)
    plane = k0 * (np.cos(d) * x[None, :] + np.sin(d) * x[:, None])
    f = (wavenumber(depth, period) * c).astype(np.float64)
    S = np.full((n, n), 1e8)
    fixed = np.zeros((n, n), np.bool_)
    fixed[:, 0] = True; fixed[0, :] = True
    S[:, 0] = plane[:, 0]; S[0, :] = plane[0, :]
    _sweep(S, f, fixed, 2)
    return S, plane


@nb.njit(cache=True, fastmath=True, parallel=True)
def _visible(att, dirs, w):
    n = att.shape[0]
    nd = dirs.shape[0]
    acc = np.zeros((nd, n, n), np.float32)
    for q in nb.prange(nd):
        dx, dy = dirs[q, 0], dirs[q, 1]
        V = acc[q]
        if abs(dy) >= abs(dx):                       # march by rows
            s = dx / abs(dy)
            rows = range(0, n) if dy > 0 else range(n - 1, -1, -1)
            L = np.sqrt(1 + s * s)
            for i in rows:
                p = i - 1 if dy > 0 else i + 1
                for j in range(n):
                    if p < 0 or p >= n:
                        V[i, j] = 1.0; continue
                    u = j - s
                    if u < 0 or u >= n - 1:
                        V[i, j] = 1.0; continue
                    j0 = int(u); fr = u - j0
                    V[i, j] = (V[p, j0] * (1 - fr) + V[p, j0 + 1] * fr) * np.exp(-att[i, j] * L)
        else:
            s = dy / abs(dx)
            cols = range(0, n) if dx > 0 else range(n - 1, -1, -1)
            L = np.sqrt(1 + s * s)
            for j in cols:
                p = j - 1 if dx > 0 else j + 1
                for i in range(n):
                    if p < 0 or p >= n:
                        V[i, j] = 1.0; continue
                    u = i - s
                    if u < 0 or u >= n - 1:
                        V[i, j] = 1.0; continue
                    i0 = int(u); fr = u - i0
                    V[i, j] = (V[i0, p] * (1 - fr) + V[i0 + 1, p] * fr) * np.exp(-att[i, j] * L)
    out = np.zeros((n, n), np.float32)
    for i in nb.prange(n):
        for q in range(nd):
            for j in range(n):
                out[i, j] += w[q] * acc[q, i, j]
    return out


def _st(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def exposure(height, to=T.SWELL_TO, spread=48.0, nd=13, lose=42.0, brk=(1.0, 3.4), floor=0.0):
    """0..1 how much swell energy reaches each cell: blocked by land, lost over ground shallower than about 3 m.
    A second, weaker, much broader sea adds surf on the sides facing away from the swell."""
    n = height.shape[0]
    c = 2 * EXT / n
    h = -height
    shallow = 1.0 - _st(brk[0], brk[1], h)
    att = (shallow * c / lose + np.where(h < 0.05, c / 5.0, 0.0)).astype(np.float32)
    off = np.linspace(-1, 1, nd) * spread
    w = np.cos(np.radians(off) * 0.9) ** 6
    a = np.radians(to + off)
    d = np.stack([np.cos(a), np.sin(a)], 1).astype(np.float32)
    main = _visible(att, d, (w / w.sum()).astype(np.float32))
    a2 = np.radians(np.arange(0, 360, 30) + 7.0)
    d2 = np.stack([np.cos(a2), np.sin(a2)], 1).astype(np.float32)
    allr = _visible(att, d2, np.full(12, 1 / 12, np.float32))
    return main, allr, shallow.astype(np.float32)


# ------------------------------------------------------------------ stand-in island until Land's maps exist
_sn = {}


def _fbm(n, scale, seed, octs=5, rough=0.5):
    key = (n, scale, seed, octs, rough)
    if key not in _sn:
        r = np.random.default_rng(seed)
        f = np.fft.fftfreq(n, 1.0 / n); k = np.hypot(*np.meshgrid(f, f)); k0 = 2 * EXT / scale
        a = np.where(k > 0, 1 / np.maximum(k, k0 * 0.5) ** (1 + 2 * (1 - rough) * 0.8), 0) * (k < k0 * 2 ** octs)
        z = sfft.ifft2(sfft.fft2(r.standard_normal((n, n)).astype(np.float32), workers=8) * a, workers=8).real
        _sn[key] = (z / z.std()).astype(np.float32)
    return _sn[key]


def standin(t, n=2048, full=False):
    c = 2 * EXT / n
    x = (-EXT + (np.arange(n, dtype=np.float32) + 0.5) * c)
    X, Y = np.meshgrid(x, x)
    n1, n2, n3 = _fbm(n, 2500, 1), _fbm(n, 500, 2), _fbm(n, 90, 3, 3)
    r = np.hypot(X, Y); th = np.arctan2(Y, X)
    grow = float(_st(1.0, 7.5, t)); sink = float(_st(14.2, 20.5, t)); carve = float(_st(6, 11, t))
    rr = r * (1 + 0.06 * n1)
    R1 = 260 + 1540 * grow
    cone = np.where(rr < R1, (60 + 840 * grow) * np.clip(1 - rr / R1, 0, 1) ** 1.35, -(rr - R1) * (0.42 + 0.2 * (1 - grow)))
    cone = cone + carve * np.clip(cone + 60, 0, 400) * 0.35 * (np.abs(np.sin(5.5 * th + 0.5 * n1)) - 0.7) + 4 * n2 * grow
    cone = cone - 760 * sink
    R = 2380 * (1 + 0.035 * n1 + 0.03 * np.sin(2 * th + 0.6))
    d = R - r + 14 * n2 + 5 * n3                                  # + inside the reef edge
    rk = float(_st(9, 14, t))
    flat = -0.9 + 0.35 * n3
    lag = -1.2 - 24 * _st(260, 1100, d) + 1.6 * n2 * _st(200, 500, d) + 5.0 * np.clip(n1 + 0.4 * n2, 0, 2) * _st(250, 700, d)
    ring = np.where(d < 0, d * 0.75, np.where(d < 240, flat, lag))
    isl = _st(-0.1, 0.5, n1 * 0.5 + 0.7 * np.sin(4 * th + 1.0) + 0.3) * _st(90, 135, d) * (1 - _st(250, 330, d))
    ring = np.where(isl > 0.01, np.maximum(ring, -1 + 3.8 * isl * float(_st(12, 18, t))), ring)
    ring = ring - 90 * (1 - rk)
    z = np.maximum(cone, ring) if rk > 0 else cone
    z = np.maximum(z, -620).astype(np.float32)
    if not full:
        return z
    sand = ((d > 60) * _st(-0.6, 0.2, n1 * 0.4 + 0.5 + 0.2 * n2) * rk * (cone < ring)).astype(np.float32)
    sand = np.maximum(sand, _st(5, 2, z) * _st(-14, -1, z) * carve * (cone >= ring))
    reef = (_st(-60, -20, d) * (1 - _st(150, 300, d)) * rk + 0.6 * (n2 > 1.1) * _st(250, 400, d) * rk).astype(np.float32)
    return z, sand.astype(np.float32), np.clip(reef, 0, 1).astype(np.float32)


if __name__ == "__main__":
    import time
    bs = [Band(1733, 1024, 24, 200, 1), Band(439, 1024, 7, 24, 2), Band(113, 512, 1.6, 7, 3)]
    for b in bs:
        b.eval(1.0)
        s = time.time(); o = b.eval(3.0); e = time.time() - s
        print(f"L={b.L} hs={b.hs:.2f} mss={b.mss:.4f} measured slope var={o[..., 0].var() + o[..., 1].var():.4f} height sd*4={4 * o[..., 2].std():.2f} comp p99={np.percentile(o[..., 3], 99):.2f} {e:.3f}s")
    for rep in range(2):
        s = time.time(); z = standin(17.0); print("standin", time.time() - s)
        s = time.time(); S, P = swell_phase(-z[::2, ::2]); print("phase", time.time() - s, np.nanmax(S - P))
        s = time.time(); m, al, sh = exposure(z); print("exposure", time.time() - s, m.mean(), al.mean())
    prev = None
    for t in np.arange(1, 23, 1.0):
        zz = standin(t); S0, _ = swell_phase(-zz[::2, ::2]); S1, _ = swell_phase(-standin(t + 0.1)[::2, ::2])
        w = zz[::2, ::2] < -3
        r = np.abs(S1 - S0)[w] / 0.1
        print(t, "dS/dt p50 p95 max", np.round(np.percentile(r, [50, 95, 99.5]), 2), "w=0.52")
