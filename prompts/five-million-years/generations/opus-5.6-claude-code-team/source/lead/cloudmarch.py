"""Ray-marches the distant cumulus for one frame on the CPU (numba) and returns premultiplied RGBA in scene-linear light.
Real density volumes (make_clouds.py), real sun direction, self-shadowing by marching every cloudy voxel toward the sun,
multiple scattering by the octave method (Wrenninge), sky light from above, sea light from below, the film's own haze.
No noise, so nothing for the denoiser to smear and nothing that can flicker."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import seafield as F
import numpy as np, numba as nb
import timeline as T
DIR = os.path.join(HERE, "cache", "clouds")
SIG = 0.030
BLK = 6


@nb.njit(fastmath=True, inline="always")
def tri(a, x, y, z):
    n, m, l = a.shape
    if x < 0 or y < 0 or z < 0 or x >= n - 1 or y >= m - 1 or z >= l - 1: return 0.0
    i, j, k = int(x), int(y), int(z); u, v, w = x - i, y - j, z - k
    return (((a[i, j, k] * (1 - w) + a[i, j, k + 1] * w) * (1 - v) + (a[i, j + 1, k] * (1 - w) + a[i, j + 1, k + 1] * w) * v) * (1 - u)
            + ((a[i + 1, j, k] * (1 - w) + a[i + 1, j, k + 1] * w) * (1 - v) + (a[i + 1, j + 1, k] * (1 - w) + a[i + 1, j + 1, k + 1] * w) * v) * u)


@nb.njit(fastmath=True, parallel=True, cache=True)
def blocks(d, b):
    n, m, l = d.shape
    o = np.zeros((n // b + 1, m // b + 1, l // b + 1), np.uint8)
    for i in nb.prange(o.shape[0]):
        for j in range(o.shape[1]):
            for k in range(o.shape[2]):
                f = 0
                for a in range(max(0, i * b - 1), min(n, i * b + b + 2)):
                    for c in range(max(0, j * b - 1), min(m, j * b + b + 2)):
                        for e in range(max(0, k * b - 1), min(l, k * b + b + 2)):
                            if d[a, c, e] > 0.004: f = 1; break
                        if f: break
                    if f: break
                o[i, j, k] = f
    return o


@nb.njit(fastmath=True, parallel=True, cache=True)
def depth_to(d, s, vox):
    """optical path (m of full density) from every cloudy voxel toward direction s"""
    n, m, l = d.shape
    o = np.zeros((n, m, l), np.float32)
    for i in nb.prange(n):
        for j in range(m):
            for k in range(l):
                c = False                                             # a voxel or one of its neighbours is cloudy
                for a in range(max(0, i - 1), min(n, i + 2)):
                    for b in range(max(0, j - 1), min(m, j + 2)):
                        for e in range(max(0, k - 1), min(l, k + 2)):
                            if d[a, b, e] > 0.003: c = True
                if not c: continue
                q, h, acc = 0.6, 1.0, 0.0
                for r in range(26):
                    acc += tri(d, i + s[0] * q, j + s[1] * q, k + s[2] * q) * h
                    q += h; h *= 1.14
                o[i, j, k] = acc * vox
    return o


@nb.njit(fastmath=True, inline="always")
def hg(c, g):
    return (1 - g * g) / (4 * np.pi * (1 + g * g - 2 * g * c) ** 1.5)


@nb.njit(fastmath=True, parallel=True, cache=True)
def march(W, Hh, y0, y1, cam, fw, rt, up, tanx, tany, dens, occ, ods, odu, pos, rot, scl, vox, sun, sunc, amb, sea, hz, beta, hsc, sig, zmax, dsz, n2, n3, tm):
    lim = zmax.shape[0] > 1
    out = np.zeros((Hh, W, 4), np.float32)
    N = len(dens)
    for py in nb.prange(y0, y1):
        tn = np.empty(N); tf = np.empty(N); order = np.empty(N, np.int64)
        for px in range(W):
            sx, sy = (2 * (px + .5) / W - 1) * tanx, (2 * (py + .5) / Hh - 1) * tany      # row 0 = bottom
            dx, dy, dz = fw[0] + rt[0] * sx + up[0] * sy, fw[1] + rt[1] * sx + up[1] * sy, fw[2] + rt[2] * sx + up[2] * sy
            q = 1 / np.sqrt(dx * dx + dy * dy + dz * dz); dx *= q; dy *= q; dz *= q
            cnt = 0
            for p in range(N):
                n, m, l = dens[p].shape; s = vox[p] * scl[p]
                ca, sa = np.cos(rot[p]), np.sin(rot[p])
                ox, oy, oz = cam[0] - pos[p, 0], cam[1] - pos[p, 1], cam[2] - pos[p, 2]
                lx, ly, lz = (ca * ox + sa * oy) / s + n / 2, (-sa * ox + ca * oy) / s + m / 2, oz / s
                ex, ey, ez = (ca * dx + sa * dy) / s, (-sa * dx + ca * dy) / s, dz / s
                a, b = 0.0, 1e12
                for o_, e_, z_ in ((lx, ex, n - 1.0), (ly, ey, m - 1.0), (lz, ez, l - 1.0)):
                    if abs(e_) < 1e-12:
                        if o_ < 0 or o_ > z_: b = -1.0
                    else:
                        u, v = -o_ / e_, (z_ - o_) / e_
                        if u > v: u, v = v, u
                        a = max(a, u); b = min(b, v)
                if b > a:
                    tn[cnt], tf[cnt], order[cnt] = a, b, p; cnt += 1
            if cnt == 0: continue
            for a in range(1, cnt):                                     # nearest first
                for b in range(a, 0, -1):
                    if tn[b] < tn[b - 1]:
                        tn[b], tn[b - 1] = tn[b - 1], tn[b]; tf[b], tf[b - 1] = tf[b - 1], tf[b]; order[b], order[b - 1] = order[b - 1], order[b]
            Tr, r0, r1, r2 = 1.0, 0.0, 0.0, 0.0
            c = dx * sun[0] + dy * sun[1] + dz * sun[2]
            az = int((np.degrees(np.arctan2(dy, dx)) % 360.0)) % 360
            for b in range(cnt):
                p = order[b]; D = dens[p]; O = occ[p]; n, m, l = D.shape; s = vox[p] * scl[p]
                ca, sa = np.cos(rot[p]), np.sin(rot[p])
                ox, oy, oz = cam[0] - pos[p, 0], cam[1] - pos[p, 1], cam[2] - pos[p, 2]
                lx, ly, lz = (ca * ox + sa * oy) / s + n / 2, (-sa * ox + ca * oy) / s + m / 2, oz / s
                ex, ey, ez = (ca * dx + sa * dy) / s, (-sa * dx + ca * dy) / s, dz / s
                h = 0.75 * s; big = 0.55 * BLK * s
                near = lim and dsz[p] > 0
                te = min(tf[b], zmax[py, px]) if lim else tf[b]
                t = tn[b] + h * (((px * 0.754877666 + py * 0.569840291) % 1.0) * 0.9)
                # haze is constant over one cloud
                L = tn[b] / 1000.0; z0, z1 = cam[2], cam[2] + dz * tn[b]
                q_ = abs(z1 - z0) + 1.0; L = L * np.exp(-min(z0, z1) / hsc) * (1 - np.exp(-q_ / hsc)) / (q_ / hsc)
                h0, h1, h2 = np.exp(-L * beta[0]), np.exp(-L * beta[1]), np.exp(-L * beta[2])
                while t < te and Tr > 0.004:
                    x, y, z = lx + ex * t, ly + ey * t, lz + ez * t
                    if O[int(x) // BLK, int(y) // BLK, int(z) // BLK] == 0:
                        t += big; continue
                    d = tri(D, x, y, z); e_ = 0.0; hs = h
                    if d > 0.003 and dsz[p] > 0:                      # billows finer than the voxels: they shape the edge and catch the light
                        X, Y, Z = x * s - 7.0 * tm, y * s, z * s - 3.0 * tm; q_ = dsz[p]
                        pm = 2 * tany / Hh * t                        # metres per pixel here: billows smaller than a few pixels only make grain
                        f1 = min(max((q_ / 7 / pm - 3.0) / 5.0, 0.0), 1.0); f2 = min(max((q_ / 16 / pm - 3.0) / 5.0, 0.0), 1.0)
                        if f1 > 0: e_ = 0.62 * f1 * (wrap(n3, X / q_, Y / q_, Z / q_) - 0.42)
                        if f2 > 0: e_ += 0.38 * f2 * (wrap(n2, X / q_ * 2.7 + .3, Y / q_ * 2.7, Z / q_ * 2.7) - 0.42)
                        am = min(max((tm - 3.0) / 2.5, 0.0), 1.0); e_ *= am          # before dawn the far clouds are soft dark shapes
                        if near:                                      # the shower stands 3 km away: crisp edges, and knobs of 8 m on the billows
                            e_ += 0.24 * am * min(max((q_ / 42 / pm - 2.0) / 3.0, 0.0), 1.0) * (wrap(n3, X / q_ * 5.3 + .6, Y / q_ * 5.3 + .2, Z / q_ * 5.3) - 0.42)
                            d = min(max((d - 0.5) * 2.7 + 0.5 + 2.9 * e_ * min(4 * d * (1 - d) + 0.12, 1.0), 0.0), 1.0); hs = 0.34 * h
                        else:
                            d = min(max((d - 0.5) * (1 + 0.7 * am) + 0.5 + 1.8 * e_ * min(4 * d * (1 - d) + 0.15, 1.0), 0.0), 1.0); hs = 0.5 * h
                    if d > 0.003:
                        od = max(tri(ods[p], x, y, z) * sig * scl[p] - (2.6 if near else 2.8) * e_, 0.0); ou = tri(odu[p], x, y, z) * sig * scl[p]
                        S, A, B, g = 0.0, 1.0, 1.0, 0.75
                        for o_ in range(5):                               # octaves of multiple scattering
                            S += A * (0.72 * hg(c, g) + 0.28 * hg(c, -0.35 * g)) * np.exp(-od * B)
                            A *= 0.52; B *= 0.48; g *= 0.55
                        k = d * sig * s_len(hs) * (1.6 if near else 1.0)
                        a = 1 - np.exp(-k)
                        au = 0.42 * np.exp(-ou * 0.22) + 0.25 * np.exp(-ou * 0.03)
                        w = Tr * a
                        r0 += w * ((sunc[0] * S * 1.75 + amb[0] * au + sea[0]) * h0 + hz[az, 0] * (1 - h0))
                        r1 += w * ((sunc[1] * S * 1.75 + amb[1] * au + sea[1]) * h1 + hz[az, 1] * (1 - h1))
                        r2 += w * ((sunc[2] * S * 1.75 + amb[2] * au + sea[2]) * h2 + hz[az, 2] * (1 - h2))
                        Tr *= 1 - a
                    t += hs
            out[py, px, 0], out[py, px, 1], out[py, px, 2], out[py, px, 3] = r0, r1, r2, 1 - Tr
    return out


@nb.njit(fastmath=True, inline="always")
def s_len(h): return h


_P = None


def patches():
    global _P
    if _P is None:
        z = np.load(os.path.join(DIR, "patches3.npz")); _P = []
        for i in range(int(z["n"])):
            d = z[f"d{i}"].astype(np.float32) / 255.0
            _P.append((d, float(z["vox"][i]), blocks(d, BLK)))
    return _P


def field():
    """where the patches stand at t = 0: (x, y, z, rotation, scale, which)"""
    r = np.random.default_rng(T.SEED + 5); pts = []; tries = 0
    while len(pts) < 78 and tries < 20000:
        tries += 1
        az = math.radians(r.uniform(-14, 128)); R = 13500 + 68000 * r.uniform(0, 1) ** 0.8
        q = np.array([math.cos(az), math.sin(az)]) * R
        if any(np.hypot(q[0] - p[0], q[1] - p[1]) < 4300 for p in pts): continue
        a = T.camera(23.0)[0][:2]; b = np.array(T.NEXT_ISLAND[:2]); d = (b - a) / np.linalg.norm(b - a)      # a clear view of the next island
        if -1 < (q - a) @ d < np.linalg.norm(b - a) + 3500 and abs((q - a) @ np.array([-d[1], d[0]])) < 5200: continue
        pts.append((q[0], q[1], 720 + 25 * r.normal(), r.uniform(0, 2 * math.pi), 0.62 + 1.05 * r.uniform(0, 1) ** 2.2, int(r.choice(5, p=[.24, .24, .12, .22, .18]))))
    return pts


_F = None


def frame(t, W, Hh, sunc, amb, sea, hz, beta, hsc):
    """RGBA (Hh, W, 4), row 0 at the bottom, or None when no cloud is in the picture"""
    global _F
    _F = _F or field()
    P = patches()
    p, q, f = T.camera(t)
    fw = (q - p) / np.linalg.norm(q - p); rt = np.cross(fw, [0, 0, 1.0]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    tany = T.SENSOR / 2 / f; tanx = tany * T.RES[0] / T.RES[1]
    w = T.wind(t, 1200); sd = T.sun(t)["dir"]
    sel = []; lo, hi = 1.0, 0.0
    for c in _F:
        x, y = c[0] + w[0] * t, c[1] + w[1] * t
        d, vox, occ = P[c[5]]
        R = d.shape[0] * vox * c[4] * .5
        th = c[3] + np.linspace(0, 2 * np.pi, 9)
        pt = np.array([[x + R * np.cos(a), y + R * np.sin(a), c[2] + z] for a in th for z in (0, d.shape[2] * vox * c[4])])
        pr = T.project(pt, t)
        if pr[:, 2].min() < 100 or pr[:, 0].max() < 0 or pr[:, 0].min() > 1 or pr[:, 1].max() < 0 or pr[:, 1].min() > 1: continue
        lo, hi = min(lo, pr[:, 1].min()), max(hi, pr[:, 1].max())
        sel.append((x, y, c[2], c[3], c[4], c[5]))
    if not sel: return None
    D, O, S_, U = nb.typed.List(), nb.typed.List(), nb.typed.List(), nb.typed.List()
    for x, y, z, a, s, i in sel:
        d, vox, occ = P[i]
        ca, sa = math.cos(a), math.sin(a)
        ls = np.array([ca * sd[0] + sa * sd[1], -sa * sd[0] + ca * sd[1], max(sd[2], 0.015)], np.float64)
        D.append(d); O.append(occ); S_.append(depth_to(d, ls, vox))
        if i not in _U: _U[i] = depth_to(d, np.array([0.0, 0, 1]), vox)
        U.append(_U[i])
    y0, y1 = max(0, int((1 - hi) * Hh) - 2), min(Hh, int((1 - lo) * Hh) + 2)
    v = np.array([P[c[5]][1] for c in sel])
    return march(W, Hh, y0, y1, p.astype(np.float64), fw, rt, up, tanx, tany, D, O, S_, U, np.array([c[:3] for c in sel], np.float64), np.array([c[3] for c in sel]),
                 np.array([c[4] for c in sel]), v, sd.astype(np.float64), np.array(sunc, np.float64), np.array(amb, np.float64), np.array(sea, np.float64), np.array(hz, np.float64), np.array(beta, np.float64), float(hsc), SIG, np.zeros((1, 1), np.float32), np.full(len(sel), 760.0), noise3()[1], _N[2], float(t))


_U = {}

# ------------------------------------------------------------------ the cloud snagged on the peak
CV = 9.0
CN = (190, 170, 58)                      # box 1710 x 1530 x 520 m, long side along the wind
_aw = math.radians(T.WIND_TO); CW = np.array([math.cos(_aw), math.sin(_aw)]); CQ = np.array([-CW[1], CW[0]])
CSP = 12.0
CELL_AT = 760.0 * np.array([math.cos(math.radians(135)), math.sin(math.radians(135))]) - 420.0 * np.array([math.cos(math.radians(45)), math.sin(math.radians(45))])


@nb.njit(parallel=True, fastmath=True, cache=True)
def _worleyp(p, cells, n):
    o = np.empty((n, n, n), np.float32)
    for i in nb.prange(n):
        for j in range(n):
            for k in range(n):
                x, y, z = i / n * cells, j / n * cells, k / n * cells
                a, b, c = int(x), int(y), int(z); m = 9.0
                for u in range(a - 1, a + 2):
                    for v in range(b - 1, b + 2):
                        for w in range(c - 1, c + 2):
                            q = p[u % cells, v % cells, w % cells]
                            d = (u + q[0] - x) ** 2 + (v + q[1] - y) ** 2 + (w + q[2] - z) ** 2
                            if d < m: m = d
                o[i, j, k] = 1 - np.sqrt(m)
    return o


@nb.njit(fastmath=True, inline="always")
def wrap(a, x, y, z):
    n = a.shape[0]
    x = x % 1.0 * n; y = y % 1.0 * n; z = z % 1.0 * n
    i, j, k = int(x) % n, int(y) % n, int(z) % n; u, v, w = x - int(x), y - int(y), z - int(z)
    i1, j1, k1 = (i + 1) % n, (j + 1) % n, (k + 1) % n
    return (((a[i, j, k] * (1 - w) + a[i, j, k1] * w) * (1 - v) + (a[i, j1, k] * (1 - w) + a[i, j1, k1] * w) * v) * (1 - u)
            + ((a[i1, j, k] * (1 - w) + a[i1, j, k1] * w) * (1 - v) + (a[i1, j1, k] * (1 - w) + a[i1, j1, k1] * w) * v) * u)


@nb.njit(fastmath=True, inline="always")
def bil(h, x, y):
    n = h.shape[0]; c = n / (2 * F.EXT)
    u = min(max((x + F.EXT) * c - .5, 0.0), n - 1.001); v = min(max((y + F.EXT) * c - .5, 0.0), n - 1.001)
    i, j = int(u), int(v); u -= i; v -= j
    return (h[j, i] * (1 - u) + h[j, i + 1] * u) * (1 - v) + (h[j + 1, i] * (1 - u) + h[j + 1, i + 1] * u) * v


@nb.njit(parallel=True, fastmath=True, cache=True)
def _capd(hs, c, W, Q, z0, thr, amount, t, n1, n2, n3, nx, ny, nz, vox, sp):
    o = np.zeros((nx, ny, nz), np.float32)
    for i in nb.prange(nx):
        for j in range(ny):
            x, y = (i - nx * .42) * vox, (j - ny / 2) * vox
            lift = -1e9
            for q in range(5):                                          # drawn out down the wind, sinking slowly
                d = q * 115.0
                l = bil(hs, c[0] + (x - d) * W[0] + y * Q[0], c[1] + (x - d) * W[1] + y * Q[1]) - d * (0.12 + 0.05 * q)
                if l > lift: lift = l
            th = min(max((lift - thr) / 170.0, 0.0), 1.25)
            if th <= 0: continue
            # a flat condensation level at 70 m in the box, tops that follow the lifted air
            wob = 40 * (wrap(n1, (x - sp * t) / 900 + .5, y / 900, .2) - .42)
            lo, hi = 70.0 + wob + 0.10 * max(0.0, 200 - th * 160), 95.0 + 235.0 * th ** 0.8 + 2 * wob
            edge = min(1.0, min(min(i, nx - 1 - i), min(j, ny - 1 - j)) / 6.0)
            for k in range(nz):
                z = (k + .5) * vox
                b = min((z - lo) / 60.0, (hi - z) / ((hi - lo) * .55))
                if b <= -0.6: continue
                b = min(b, th * 1.5)
                ax, ay, az = x - sp * t, y, z - 1.5 * t
                n = 0.60 * (wrap(n1, ax / 900, ay / 900, az / 900) - .42) + 0.42 * (wrap(n2, (ax - 1.5 * t) / 410 + .3, ay / 410 + .1, az / 410) - .42) + 0.26 * (wrap(n3, ax / 170, ay / 170, (az - 2 * t) / 170) - .42)
                v = (b - 0.50 + 1.9 * n - (1 - amount) * 1.2) / 0.55
                o[i, j, k] = min(max(v, 0.0), 1.0) * edge * min(1.0, (nz - 1 - k) / 5.0)
    return o


@nb.njit(parallel=True, fastmath=True, cache=True)
def _terrain(W, Hh, x0, x1, y0, y1, cam, fw, rt, up, tanx, tany, h, r0, r1):
    """distance along each pixel's ray to the ground, searched between r0 and r1 metres"""
    o = np.full((Hh, W), 1e9, np.float32)
    for py in nb.prange(y0, y1):
        for px in range(x0, x1):
            sx, sy = (2 * (px + .5) / W - 1) * tanx, (2 * (py + .5) / Hh - 1) * tany
            dx, dy, dz = fw[0] + rt[0] * sx + up[0] * sy, fw[1] + rt[1] * sx + up[1] * sy, fw[2] + rt[2] * sx + up[2] * sy
            q = 1 / np.sqrt(dx * dx + dy * dy + dz * dz); dx *= q; dy *= q; dz *= q
            t = r0; pt = r0
            while t < r1:
                g = cam[2] + dz * t - max(0.0, bil(h, cam[0] + dx * t, cam[1] + dy * t))
                if g < 0:
                    a, b = pt, t
                    for _ in range(5):
                        m = (a + b) / 2
                        if cam[2] + dz * m - bil(h, cam[0] + dx * m, cam[1] + dy * m) < 0: b = m
                        else: a = m
                    o[py, px] = b; break
                pt = t; t += min(max(g * 0.45, 6.0), 120.0)
    return o


_N = None
_ref = None
_pk = None


def summit(h):
    import scipy.ndimage as ndi
    s = ndi.gaussian_filter(h[::4, ::4], 9.0); n = s.shape[0]
    j, i = np.unravel_index(s.argmax(), s.shape); c = 2 * T.DOMAIN / n
    return s, np.array([-T.DOMAIN + (i + .5) * c, -T.DOMAIN + (j + .5) * c]), float(s.max())


def cap_amount(t):
    return float(T.smoothstep(5.6, 8.6, t) * (1 - T.smoothstep(15.2, 17.4, t)))


def rain_amount(t):
    """the shower that passes over while the valleys are being cut"""
    return float(T.smoothstep(7.0, 8.4, t) * (1 - T.smoothstep(8.9, 10.4, t)))


def cell_amount(t):
    """its cloud, which grows and thins slowly: this gives an even growth of its volume (volume against amount was measured)"""
    vol = T.smoothstep(5.2, 8.6, t) * (1 - T.smoothstep(8.7, 11.7, t))
    return float(np.interp(vol, [0, .002, .01, .036, .098, .206, .353, .518, .683, .841, 1], np.linspace(0, 1, 11)))


CELL = (120, 96, 40, 20.0)               # shower cloud: 2400 x 1920 x 800 m


@nb.njit(parallel=True, fastmath=True, cache=True)
def _celld(amount, t, n1, n2, n3, nx, ny, nz, vox, sp):
    o = np.zeros((nx, ny, nz), np.float32)
    for i in nb.prange(nx):
        for j in range(ny):
            x, y = i * vox, j * vox
            a, b = (i / nx - .5) * 2, (j / ny - .5) * 2
            r = np.sqrt(a * a + b * b) + 0.55 * (wrap(n1, (x - sp * t) / 1500 + .2, y / 1500 + .6, .1) - .42)
            if r >= 1: continue
            hi = 170 + 560 * np.sqrt(1 - max(r, 0.0) ** 2) * (0.45 + 1.1 * wrap(n1, (x - sp * t) / 1100 + .7, y / 1100, .55))
            lo = 50 * wrap(n2, (x - sp * t) / 700, y / 700, .3)
            for k in range(nz):
                z = (k + .5) * vox
                e = min(min((z - lo) / 60.0, (hi - z) / 170.0), (1 - r) * 3.2)
                if e <= -0.6: continue
                e = min(e, 1.4)
                ax, ay, az = x - sp * t, y, z - 1.5 * t
                n = 0.60 * (wrap(n1, ax / 1050, ay / 1050, az / 1050) - .42) + 0.42 * (wrap(n2, (ax - 1.5 * t) / 460 + .3, ay / 460 + .1, az / 460) - .42) + 0.26 * (wrap(n3, ax / 200, ay / 200, (az - 2 * t) / 200) - .42)
                v = (e - 0.50 + 1.9 * n - (1 - amount) * 1.7) / 0.55
                o[i, j, k] = min(max(v, 0.0), 1.0) * min(1.0, (nz - 1 - k) / 4.0)
    return o


@nb.njit(parallel=True, fastmath=True, cache=True)
def _raind(col, amount, t, zb, n1, n2, n3, nx, ny, nz, vox):
    """rain shafts under the thick parts of the cloud (col = its thickness in metres), slanted by the wind, falling at 8 m/s"""
    o = np.zeros((nx, ny, nz), np.float32)
    for i in nb.prange(nx):
        for j in range(ny):
            for k in range(nz):
                z = (k + .5) * vox
                u = i - (zb - z) * .42 / vox                              # where this drop left the cloud
                if u < 0 or u >= nx - 1.001: continue
                a = int(u); q = u - a
                c = col[a, j] * (1 - q) + col[a + 1, j] * q
                c = min(max((c - 110.0) / 260.0, 0.0), 1.0); c = c * c * (3 - 2 * c)
                if c <= 0: continue
                x, y = u * vox, j * vox
                s = wrap(n1, x / 760 + .1, y / 760, .3 + t * .012)
                s = min(max((s - .30) / .30, 0.0), 1.0)
                f = 0.35 + 1.3 * wrap(n2, x / 330, y / 330, (z + 8 * t) / 2600) * wrap(n3, x / 210 + .4, y / 210, (z + 8 * t) / 1500) * 2.2
                top = min(max((zb + 60 - z) / 90.0, 0.0), 1.0)
                o[i, j, k] = 0.19 * amount * c * s * f * top * (0.55 + 0.45 * z / zb)
    return o


def noise3():
    """three tiles of billowy noise, 128 cubed"""
    global _N
    if _N is None:
        _N = []
        for c, sd in ((5, 1), (6, 2), (7, 3)):
            r = np.random.default_rng(sd); _N.append(_worleyp(r.random((c, c, c, 3)).astype(np.float32), c, 128))
    return _N


def cap(t, height, ref_height, W, Hh, sunc, amb, sea, hz, beta, hsc):
    """-> (RGBA premultiplied, shadow (n, n) transmission image, (centre x, centre y, half size, height of cloud)) or None"""
    global _ref
    am = cap_amount(t)
    ra, ca_ = rain_amount(t), cell_amount(t)
    if am <= 0.01 and ca_ <= 0.05: return None
    noise3()
    if _ref is None: _ref = summit(ref_height)
    s, _, top = summit(height)
    global _pk
    if _pk is None: _pk = np.load(os.path.join(HERE, "cache", "peak.npz"))                                    # lead/peak_table.py: the summit's height without the jumps of the raw maps
    peak, top = (float(np.interp(t, _pk["t"], _pk[k])) for k in ("peak", "top"))
    c = _ref[1]; z0 = peak - 235.0 - 70.0
    d = _capd(s, c, CW, CQ, z0, top - 150.0 - 40 * am, am, t, *_N, *CN, CV, CSP)
    if d.max() <= 0 and ca_ <= 0.05: return None
    p, q, f = T.camera(t)
    fw = (q - p) / np.linalg.norm(q - p); rt = np.cross(fw, [0, 0, 1.0]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    tany = T.SENSOR / 2 / f; tanx = tany * T.RES[0] / T.RES[1]
    ctr = c + CW * CV * CN[0] * (.5 - .42)
    hx, hy, hz_ = CN[0] * CV / 2, CN[1] * CV / 2, CN[2] * CV
    pt = np.array([[*(ctr + CW * a * hx + CQ * b * hy), z0 + e * hz_] for a in (-1, 1) for b in (-1, 1) for e in (0, 1)])
    pr = T.project(pt, t); dist = np.linalg.norm(pt - p, axis=1)
    x0, x1 = int(np.clip(pr[:, 0].min(), 0, 1) * W), int(np.clip(pr[:, 0].max(), 0, 1) * W)
    y0, y1 = int(np.clip(1 - pr[:, 1].max(), 0, 1) * Hh), int(np.clip(1 - pr[:, 1].min(), 0, 1) * Hh)
    if (x1 <= x0 or y1 <= y0) and ca_ <= 0.05: return None
    zm = _terrain(W, Hh, x0, x1, y0, y1, p, fw, rt, up, tanx, tany, height, max(300.0, dist.min() - 1200), dist.max() + 50)
    sd = T.sun(t)["dir"]; rot = _aw
    ls = np.array([CW @ sd[:2], CQ @ sd[:2], max(sd[2], .015)])
    ods = depth_to(d, ls, CV); odu = depth_to(d, np.array([0.0, 0, 1]), CV)
    vols = [(d, blocks(d, BLK), ods, odu, z0, CV, ctr)]; cell = None
    if ca_ > 0.05:                                                       # the shower: its cloud, and the rain under it
        nx, ny, nz, v = CELL
        c2 = c + CELL_AT; zb = 560.0
        dc = _celld(ca_, t, *_N, nx, ny, nz, v, 7.0)
        th = dc.sum(2) * v; dr = _raind(th, ra, t, zb, *_N, nx, ny, int((zb + 60) / v) + 2, v)
        cell = (np.exp(-th * 0.020 * 0.40), c2, (nx * v, ny * v), zb + 180.0)
        if dc.max() > 0: vols.append((dc, blocks(dc, BLK), depth_to(dc, ls, v), depth_to(dc, np.array([0.0, 0, 1]), v), zb, v, c2))
        if dr.max() > 0.003:
            sh_ = th[:, :, None]
            vols.append((dr, blocks(dr, BLK), depth_to(dr, ls, v) + 0.45 * sh_, depth_to(dr, np.array([0.0, 0, 1]), v) + 0.7 * sh_, 0.0, v, c2))
        pt = np.array([[*(c2 + CW * a * nx * v / 2 + CQ * b * ny * v / 2), e] for a in (-1, 1) for b in (-1, 1) for e in (0, zb + nz * v)])
        pr = T.project(pt, t); d2 = np.linalg.norm(pt - p, axis=1)
        x0, x1 = min(x0, int(np.clip(pr[:, 0].min(), 0, 1) * W)), max(x1, int(np.clip(pr[:, 0].max(), 0, 1) * W))
        y0, y1 = min(y0, int(np.clip(1 - pr[:, 1].max(), 0, 1) * Hh)), max(y1, int(np.clip(1 - pr[:, 1].min(), 0, 1) * Hh))
        zm = _terrain(W, Hh, x0, x1, y0, y1, p, fw, rt, up, tanx, tany, height, 300.0, max(d2.max(), dist.max()) + 50)
    L = lambda k: nb.typed.List([a[k] for a in vols])
    im = march(W, Hh, y0, y1, p.astype(np.float64), fw, rt, up, tanx, tany, L(0), L(1), L(2), L(3), np.array([[*a[6], a[4]] for a in vols]), np.array([rot] * len(vols)), np.ones(len(vols)),
               np.array([float(a[5]) for a in vols]), sd.astype(np.float64), np.array(sunc, np.float64), np.array(amb, np.float64), np.array(sea, np.float64), np.array(hz, np.float64), np.array(beta, np.float64), float(hsc), 0.020, zm, np.array([330.0 if i == 1 and cell and a[5] == CELL[3] and a[4] > 0 else 0.0 for i, a in enumerate(vols)]), _N[1], _N[2], float(t))
    k = np.arange(CN[2]) * CV; col = d.sum(2)
    zc = z0 + float((d.sum((0, 1)) * k).sum() / max(d.sum(), 1e-6))
    sh = np.exp(-col * CV * 0.020 * 0.40)
    return im, sh, (ctr, (hx, hy), zc), cell



if __name__ == "__main__":
    import time, skymodel as K, grade as G
    ims = []
    for t in [float(x) for x in sys.argv[1:]] or [6, 12.5, 18, 23]:
        s = T.sun(t); irr = K.irradiance(t); hz = K.horizon(t)
        a = time.time()
        sc = np.array(s["color"]) * s["strength"]
        im = frame(t, 1080, 1350, sc, irr / math.pi, irr / math.pi * .06 + sc * .01, hz, (0.026, .035, .055), 1000.0)
        b = time.time() - a
        bg = np.zeros((1350, 1080, 3), np.float32) + hz[int(math.degrees(math.atan2(*(T.camera(t)[1] - T.camera(t)[0])[[1, 0]]))) % 360] * .8
        if im is not None: bg = bg * (1 - im[..., 3:]) + im[..., :3]
        r = [r for r in range(1350) if im is not None and im[r, :, 3].max() > 0]
        print(t, round(b, 2), "s", (r[0], r[-1]) if r else None)
        c = min(max((r[-1] if r else 1300), 330), 1350)
        ims.append(G.apply(bg[c - 330:c][::-1], look="AgX - High Contrast"))
    G.save(os.path.join(HERE, "..", "renders", "march.png"), np.concatenate(ims, 0))
