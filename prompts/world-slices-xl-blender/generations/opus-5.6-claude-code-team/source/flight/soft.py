"""CPU preview of the film on light copies of the real countries (flight/work/proxy/*.npz). No Blender, no GPU. Also measures how much of each frame is land, open sky or cloud, and core.
A frame = dict(mats 8x4x4, cam (3,), R 3x3 columns right/up/back, lens, core (3,), core_r, core_p, sun_dir, sun, night, expo, cloud_z)"""
import os, numpy as np, numba as nb
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CODES = ["jp", "eg", "is", "br", "us", "in", "au", "ke"]; W, H = 480, 270
_W = {}
def world(step=1):
    if step not in _W:
        P, N, C, E, K = [], [], [], [], []
        for k, cc in enumerate(CODES):
            q = os.path.join(ROOT, "flight/work/proxy", cc + "_c.npz"); d = np.load(q if os.path.exists(q) else q.replace("_c.npz", ".npz")); p = d["p"][::step]; P.append(p); N.append(d["n"][::step]); C.append((d["c"][::step] / 255.) ** 2.2); E.append(d["e"][::step]); K.append(np.full(len(p), k, np.int8))
        _W[step] = [np.concatenate(x).astype(np.float32) for x in (P, N, C, E)] + [np.concatenate(K)]
    return _W[step]
@nb.njit(fastmath=True, cache=True)
def shadow(P, K, M, core, sm):
    h, w = sm.shape
    for i in range(P.shape[0]):
        m = M[K[i]]; x, y, z = P[i, 0], P[i, 1], P[i, 2]
        X = m[0, 0] * x + m[0, 1] * y + m[0, 2] * z + m[0, 3] - core[0]; Y = m[1, 0] * x + m[1, 1] * y + m[1, 2] * z + m[1, 3] - core[1]; Z = m[2, 0] * x + m[2, 1] * y + m[2, 2] * z + m[2, 3] - core[2]
        d = (X * X + Y * Y + Z * Z) ** .5 + 1e-3; u = int((np.arctan2(Y, X) / 6.2831853 + .5) * w); v = int(np.arccos(Z / d) / 3.1415927 * h)
        if u >= w: u = w - 1
        if v >= h: v = h - 1
        if d < sm[v, u]: sm[v, u] = d
@nb.njit(fastmath=True, cache=True)
def draw(P, N, C, E, K, M, cam, R, foc, core, cr, cp, sd, sun, night, W, H, spacing, img, zb, idb, sm):
    # M: 8x3x4. light: sun, core (falls off with distance, not squared, like the film), sky fill, lamps at night
    for i in range(P.shape[0]):
        m = M[K[i]]; x, y, z = P[i, 0], P[i, 1], P[i, 2]
        X = m[0, 0] * x + m[0, 1] * y + m[0, 2] * z + m[0, 3]; Y = m[1, 0] * x + m[1, 1] * y + m[1, 2] * z + m[1, 3]; Z = m[2, 0] * x + m[2, 1] * y + m[2, 2] * z + m[2, 3]
        dx, dy, dz = X - cam[0], Y - cam[1], Z - cam[2]
        d = -(R[0, 2] * dx + R[1, 2] * dy + R[2, 2] * dz)
        if d < 2.: continue
        u = (R[0, 0] * dx + R[1, 0] * dy + R[2, 0] * dz) / d * foc + W * .5; v = H * .5 - (R[0, 1] * dx + R[1, 1] * dy + R[2, 1] * dz) / d * foc
        if u < -4 or v < -4 or u > W + 4 or v > H + 4: continue
        if z < -3.:
            nx, ny, nz = N[i, 0], N[i, 1], N[i, 2]
            if (m[0, 0] * nx + m[0, 1] * ny + m[0, 2] * nz) * dx + (m[1, 0] * nx + m[1, 1] * ny + m[1, 2] * nz) * dy + (m[2, 0] * nx + m[2, 1] * ny + m[2, 2] * nz) * dz > 0: continue
        s = spacing * foc / d; s = 1. if s < 1. else (9. if s > 9. else s); u0 = int(u - s * .5 + .5); v0 = int(v - s * .5 + .5); n_ = int(s + .5)
        done = False; r = g = b = 0.
        for vv in range(max(v0, 0), min(v0 + n_, H)):
            for uu in range(max(u0, 0), min(u0 + n_, W)):
                if d < zb[vv, uu]:
                    if not done:
                        done = True; nx, ny, nz = N[i, 0], N[i, 1], N[i, 2]; a = m[0, 0] * nx + m[0, 1] * ny + m[0, 2] * nz; b_ = m[1, 0] * nx + m[1, 1] * ny + m[1, 2] * nz; c = m[2, 0] * nx + m[2, 1] * ny + m[2, 2] * nz
                        if a * dx + b_ * dy + c * dz > 0: a, b_, c = -a, -b_, -c
                        ls = max(0., a * sd[0] + b_ * sd[1] + c * sd[2]) * sun
                        lx, ly, lz = core[0] - X, core[1] - Y, core[2] - Z; L = (lx * lx + ly * ly + lz * lz) ** .5 + 1.; lc = max(0., (a * lx + b_ * ly + c * lz) / L) * cp * 430. / (L + 130.); su = int((np.arctan2(-ly, -lx) / 6.2831853 + .5) * sm.shape[1]); sv = int(np.arccos(max(-1., min(1., -lz / L))) / 3.1415927 * sm.shape[0]); su = min(su, sm.shape[1] - 1); sv = min(sv, sm.shape[0] - 1); lc = (lc if L < sm[sv, su] * 1.012 + 5. else lc * .10) + .02 * cp
                        am = .22 * (1 - night) + .02
                        r = C[i, 0] * (ls * 1.0 + lc * 1.0 + am * .75); g = C[i, 1] * (ls * .74 + lc * .66 + am * .9); b = C[i, 2] * (ls * .48 + lc * .36 + am * 1.25)
                        if E[i] > 0: r += .8 * night; g += .5 * night; b += .2 * night
                    zb[vv, uu] = d; img[vv, uu, 0] = r; img[vv, uu, 1] = g; img[vv, uu, 2] = b; idb[vv, uu] = K[i]
def turned(step):
    """Christ turned towards the camera line of the eclipse (br_christ rotation z from 122 to -6 degrees while nobody looks)"""
    k = ("t", step)
    if k not in _W:
        P, N, C, E, K = world(step); P, N = P.copy(), N.copy(); m = (K == 3) & (np.hypot(P[:, 0] - 85, P[:, 1] - 806) < 17) & (P[:, 2] > 146.5); a = np.radians(-128.4); c, s = np.cos(a), np.sin(a); R = np.array([[c, -s], [s, c]], np.float32); P[m, :2] = (P[m, :2] - [85, 806]) @ R.T + [85, 806]; N[m, :2] = N[m, :2] @ R.T; _W[k] = [P, N, C, E, K]
    return _W[k]
def render(fr, w=W, h=H, step=1, small=True):
    P, N, C, E, K = (turned if fr.get("turn") else world)(step); img = np.zeros((h, w, 3), np.float32); zb = np.full((h, w), 1e9, np.float32); idb = np.full((h, w), -1, np.int8); foc = fr["lens"] / 36. * w; R = np.asarray(fr["R"], np.float64); cam = np.asarray(fr["cam"], float)
    MM = np.asarray(fr['mats'], np.float64)[:, :3]; sm = np.full((720, 1440), 1e9, np.float32); shadow(P[::2], K[::2], MM, np.asarray(fr['core'], float), sm); sm = np.maximum(sm, np.partition(np.stack([np.roll(sm, q, (0, 1)) for q in ((0, 0), (0, 1), (0, -1), (1, 0), (-1, 0))]), 2, 0)[2])
    draw(P, N, C, E, K, np.asarray(fr["mats"], np.float64)[:, :3], cam, R, foc, np.asarray(fr["core"], float), fr["core_r"], fr["core_p"], np.asarray(fr["sun_dir"], float), fr["sun"], fr["night"], w, h, 1.9 * step ** .5, img, zb, idb, sm)
    # fill pin holes from their neighbours
    for _ in range(2):
        hole = idb < 0; n = np.zeros((h, w)); a = np.zeros((h, w, 3)); zz = np.zeros((h, w)); ii = np.full((h, w), -1, np.int8)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            q = np.roll(idb, (dy, dx), (0, 1)); ok = q >= 0; n += ok; a += np.roll(img, (dy, dx), (0, 1)) * ok[..., None]; zz += np.where(ok, np.roll(zb, (dy, dx), (0, 1)), 0); ii = np.where(ok, q, ii)
        f = hole & (n >= 5); img[f] = (a / np.maximum(n, 1)[..., None])[f]; zb[f] = (zz / np.maximum(n, 1))[f]; idb[f] = ii[f]
    land = idb >= 0; v, u = np.mgrid[0:h, 0:w]; D = (((u - w / 2 + .5) / foc)[..., None] * R[:, 0] + ((h / 2 - v - .5) / foc)[..., None] * R[:, 1] - R[:, 2]); dl = np.linalg.norm(D, axis=-1); D /= dl[..., None]; dist = np.where(land, zb * dl, 1e9)
    nt = fr["night"]; up = D[..., 2]; g = np.clip(up * 2.2 + .15, 0, 1)[..., None]; sky = (1 - nt) * ((1 - g) * [1.0, .62, .36] + g * [.22, .38, .66]) + nt * ((1 - g) * [.10, .075, .13] + g * [.010, .016, .045])
    if nt > .2:
        c = np.floor(np.nan_to_num(D) * 260).astype(np.int64); hsh = ((c[..., 0] * 73856093) ^ (c[..., 1] * 19349663) ^ (c[..., 2] * 83492791)) & 1023; sky = sky + ((hsh < 5) & (up > -.05))[..., None] * nt * .8
    tz = (fr["cloud_z"] - cam[2]) / np.where(np.abs(up) < 1e-5, 1e-5, up); cl = (tz > 0) & (up < 0); q = cam + D * np.minimum(tz, 5e4)[..., None]; bump = .5 + .25 * np.sin(q[..., 0] / 210) * np.cos(q[..., 1] / 170) + .25 * np.sin(q[..., 0] / 67 + q[..., 1] / 91); far = np.exp(-np.minimum(tz, 5e4) / 9000)[..., None]
    lit = fr["core_p"] * 430 / (np.linalg.norm(q - fr["core"], axis=-1) + 130) * .22; cc = ((1 - nt) * np.array([.95, .74, .56]) * (.55 + .45 * bump[..., None]) + nt * np.array([.05, .05, .09]) * (.6 + .6 * bump[..., None]) + lit[..., None] * np.array([1, .55, .25]) * bump[..., None]) * far + sky * (1 - far); bg = np.where(cl[..., None], cc, sky)
    haze = (1 - np.exp(-np.minimum(dist, 1e5) / 5200))[..., None] * land[..., None]; hz = (1 - nt) * np.array([.85, .62, .45]) + nt * np.array([.10, .055, .05]); out = np.where(land[..., None], img * (1 - haze) + hz * haze, bg)
    oc = cam - fr["core"]; B = (D * oc).sum(-1); q2 = (oc ** 2).sum() - B * B; hit = (q2 < fr["core_r"] ** 2) & (B < 0) & (-B - fr["core_r"] < dist); rr = np.sqrt(np.maximum(q2, 0)) / fr["core_r"]; vis = (-B < dist) | hit
    glow = np.where((B < 0) & vis, np.exp(-np.maximum(rr - 1, 0) * 1.1), 0) * min(1.5, .16 * fr["core_p"] ** 1.); out = out + glow[..., None] * np.array([1., .55, .22]) * 1.3; hp = (oc + D * (-B - np.sqrt(np.maximum(fr["core_r"] ** 2 - q2, 0)))[..., None]) / fr["core_r"]; ins = (oc ** 2).sum() < fr["core_r"] ** 2; tx = sum(np.sin(hp @ np.array(a) * k + b) / k ** .35 for a, k, b in (((.8, .5, -.3), 7, 1.), ((-.4, .8, .5), 9, 2.), ((.3, -.6, .75), 15, .5), ((.7, .1, .7), 23, 4.), ((-.6, -.7, .4), 37, 2.5), ((.2, .9, -.4), 61, 1.1))); tx = np.clip(.5 + .7 * tx, 0, 1)[..., None]      # stand-in for the crust of the real core, so a close-up can be told from a blank frame
    out = np.where(hit[..., None], (np.array([3.5, 2.6, 1.5]) * tx + np.array([.9, .32, .08]) * (1 - tx)) * (1.15 - .4 * np.clip(rr, 0, 1)[..., None]) if not ins else np.array([6., 6., 6.]), out)
    wt = fr.get("white", 0.); out = out * 2. ** fr.get("expo", 0.) * 1.15; out = out * (1 - wt) + 6 * wt; out = 1 - np.exp(-out * 1.25); out = np.clip(out, 0, 1) ** (1 / 2.2)
    near = dist[land]; st = dict(land=float((land & ~hit).mean()), core=float(hit.mean()), open=float((~land & ~hit).mean()), med=float(np.median(near)) if len(near) else 9e9, p5=float(np.percentile(near, 5)) if len(near) else 9e9, seen=[CODES[k] for k in range(8) if ((idb == k).mean() > .06)])
    return (out * 255).astype(np.uint8), st
