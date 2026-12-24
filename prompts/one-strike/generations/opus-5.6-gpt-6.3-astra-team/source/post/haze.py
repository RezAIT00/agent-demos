"""LOOK: the rain haze, computed in the grade instead of rendered. Exact single scattering of the back light (and the lightning) in the same thin air
that core/look.py's LOOK_Haze volume had: marched along every camera ray up to the depth of the picture (Mist pass: antialiased, blurred with the lens).
add(rgb, mist, depth, shot, frame, cfg) -> rgb, linear, same scale as the EXR. Pure function: no noise, no flicker.
cfg = grade.json[shot]["haze"]: k strength, c what the key points at, az el the key's direction, w its watts, orbit = how far the key follows the camera, mist = (start, depth) of the shot,
flashes = [[frame, amount]], flash_az, va = camera azimuth in the middle of the shot"""
import os, json, math, numpy as np, cv2
from functools import lru_cache
from numba import njit
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DENS, G, EXPO = .00012, .55, .55
COL = np.array([.60 * .93, .775 * .96, 1.0]); FCOL = np.array([.80 * .93, .88 * .96, 1.0]); SLABS = ((-7.5, 7.5), (14.6, 30.)); ZTOP = 16.
ZK = np.concatenate([np.linspace(0, 6, 9), np.linspace(6, 60, 28)[1:]])           # depths of the table, metres
@lru_cache(None)
def cams(shot): return {f["n"]: f for f in json.load(open(os.path.join(ROOT, "core", "cams", shot + ".json")))["f"]}
def rot(q):
    w, x, y, z = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
def flash(fl, f):
    v = 0.
    for t, a in fl:
        d = f - t
        if d >= 0: v = max(v, a * math.exp(-d / 2.1))
        elif d > -1: v = max(v, a * (1 + d))
    return v if v > .004 else 0.
def lamps(frame, cam, C):
    """[(position, axis, on-axis W/sr, tan of the half spread or 0, colour)]"""
    c = np.array(C["c"], float); az = math.radians(C["az"]); el = math.radians(C.get("el", 27)); kd = np.array([math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)])
    if C.get("orbit"):                        # the same turn as LOOK_PIVOT_KEY
        v = rot(cam["quat"]) @ np.array([0, 0, -1.]); a = math.atan2(v[0], v[1]) * C["orbit"]; s, k = math.sin(a), math.cos(a); kd = np.array([k * kd[0] + s * kd[1], -s * kd[0] + k * kd[1], kd[2]])
    h = math.radians(22); th = math.tan(h); L = [(c + kd * 14, -kd, C["w"] / math.pi * th / (th - h), th, COL)]
    e = flash(C.get("flashes", []), frame)
    if e:
        a = math.radians(C["va"] + C.get("flash_az", 62)); q = np.array([math.sin(a) * 14, math.cos(a) * 14, 11.]); L.append((c + q, -q / np.linalg.norm(q), 42000 * e / math.pi, 0, FCOL))
    return L
def table(o, d, zc, L):
    """light gathered from the lens to each depth ZK. d: rays HxWx3 with length 1/zc per metre of depth"""
    T = np.zeros(d.shape[:2] + (len(ZK), 3), np.float32); n = 6; dl = np.linalg.norm(d, axis=-1)
    for i in range(1, len(ZK)):
        s = np.zeros(d.shape[:2] + (3,)); h = (ZK[i] - ZK[i - 1]) / n
        for j in range(n):
            p = o + d * (ZK[i - 1] + (j + .5) * h); y, z = p[..., 1], p[..., 2]; ins = ((y > SLABS[0][0]) & (y < SLABS[0][1]) | (y > SLABS[1][0]) & (y < SLABS[1][1])) & (z > -.02) & (z < ZTOP) & (abs(p[..., 0]) < 26)
            for q, ax, I, th, col in L:
                v = p - q; r2 = (v * v).sum(-1) + 1.5; r = np.sqrt(r2); ca = np.maximum((v @ ax) / r, 1e-3); ta = np.sqrt(np.maximum(1 / ca ** 2 - 1, 0)); at = np.maximum(1 - ta / th, 0) if th else 1.
                cs = -(v * d).sum(-1) / (r * dl); ph = (1 - G * G) / (4 * math.pi * (1 + G * G - 2 * G * cs) ** 1.5)
                s += (ins * I * ca * at / r2 * ph)[..., None] * col
        T[:, :, i] = T[:, :, i - 1] + s * (h * dl)[..., None] * DENS * EXPO
    return T
@njit(cache=True, fastmath=True)
def lay(a, mist, dep, T, R, zk, m0, m1, k, wat, near):
    """a += haze up to the pixel's depth; on the flood also the haze mirrored in it (R = mirrored ray, last slice)"""
    H, W, _ = a.shape; h, w, K, _ = T.shape
    for y in range(H):
        fy = min(max((y + .5) * h / H - .5, 0.), h - 1.001); iy = int(fy); ty = fy - iy
        for x in range(W):
            fx = min(max((x + .5) * w / W - .5, 0.), w - 1.001); ix = int(fx); tx = fx - ix
            m = mist[y, x]; n = min(dep[y, x], m0, near)
            for part in range(2):          # clear part of the pixel (figures) and the misty part, mixed as the lens mixed them
                pass
            z = m0 + m * m1 if m > 0 else min(max(n, 0.), m0)
            if m <= .02: z = min(z, max(n, 0.) + m * m1)
            z = min(z, zk[K - 1] - 1e-3); i = 0
            while zk[i + 1] <= z: i += 1
            t = (z - zk[i]) / (zk[i + 1] - zk[i])
            for c in range(3):
                v = 0.; q = 0.
                for b in range(2):
                    for g in range(2):
                        u = (ty if b else 1 - ty) * (tx if g else 1 - tx); v += u * (T[iy + b, ix + g, i, c] * (1 - t) + T[iy + b, ix + g, i + 1, c] * t); q += u * R[iy + b, ix + g, c]
                a[y, x, c] += k * (v + wat[y, x] * q)
def rays(cam, w, h, W, H):
    M = rot(cam["quat"]); xs = ((np.arange(w) + .5) / w - .5) * 36 / cam["lens"]; ys = -((np.arange(h) + .5) / h - .5) * 36 * H / W / cam["lens"]
    d = np.stack([np.broadcast_to(xs, (h, w)), np.broadcast_to(ys[:, None], (h, w)), -np.ones((h, w))], -1); return np.array(cam["loc"], float), d @ M.T
def add(rgb, mist, dep, shot, frame, C):
    H, W = rgb.shape[:2]; cam = cams(shot)[int(frame)]; o, d = rays(cam, 96, 54, W, H); L = lamps(frame, cam, C); T = table(o, d, 1, L)
    dep = np.minimum(dep, 1e4).astype(np.float32); wat = np.zeros((H, W), np.float32); R = np.zeros(d.shape, np.float32)
    if C.get("water"):
        dm = d.copy(); dm[..., 2] = np.abs(dm[..., 2]); om = np.array([o[0], o[1], -o[2]]); R = table(om, dm, 1, L)[:, :, -1]
        _, D = rays(cam, W // 2, H // 2, W, H); z2 = dep[::2, ::2][:H // 2, :W // 2]; pz = o[2] + D[..., 2] * z2; co = np.abs(D[..., 2]) / np.linalg.norm(D, axis=-1)
        f = ((pz < .035) & (pz > -.06)) * (.02 + .98 * (1 - co) ** 5) * C["water"]; wat = cv2.resize(cv2.GaussianBlur(f.astype(np.float32), (0, 0), 1.5), (W, H), interpolation=cv2.INTER_LINEAR)
    a = np.ascontiguousarray(rgb, np.float32).copy(); lay(a, np.ascontiguousarray(mist, np.float32), dep, T, R.astype(np.float32), ZK, float(C["mist"][0]), float(C["mist"][1]), float(C.get("k", 1)), wat, float(C.get("near", 4)))
    return a
