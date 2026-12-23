"""Land shaping for is and br on top of a raw height function: level pads, road and river corridors, natural drainage. numpy only.
L = Land("countries/br/cache/land", raw, pads=[...], rivers=[...], roads=[...], drain=dict(...)); z = L(x, y, raw(x, y))
pad   = dict(c=(x, y), r=(rx, ry), rot=deg, z=None | m, bl=blend metres, keep=share of the natural slope kept)
river = dict(p=[(x, y, z)...], w=half width, v=valley half width)      z = bed; a jump in z is a fall
road  = dict(n=name, p=[(x, y)...], w=half width, closed=False, sm=smoothing metres, z=None)"""
import os, math, hashlib, json, heapq
import numpy as np
from a3geo import *


def blur(a, k):
    for _ in range(k):
        b = np.pad(a, 1, "edge"); a = (b[1:-1, 1:-1] * 4 + b[:-2, 1:-1] + b[2:, 1:-1] + b[1:-1, :-2] + b[1:-1, 2:]) / 8
    return a


def arclen(p): return np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]


def resample(p, st):
    s = arclen(p); k = max(2, int(s[-1] / st) + 1); q = np.linspace(0, s[-1], k); return np.stack([np.interp(q, s, p[:, i]) for i in range(p.shape[1])], 1)


def gsm(z, sig, closed=False):
    if sig <= 0: return z
    k = np.arange(-int(3 * sig), int(3 * sig) + 1); w = np.exp(-.5 * (k / sig)**2); w /= w.sum()
    return np.convolve(np.pad(z, len(k) // 2, "wrap" if closed else "edge"), w, "valid")


def drainage(z, keep, st):
    """flow accumulation (m2) on a grid by priority flood; keep = cells that carry water, the others are outlets"""
    h, w = z.shape; zf = z.copy(); done = ~keep; par = np.full(h * w, -1, np.int64); hq = []
    edge = keep & (np.roll(done, 1, 0) | np.roll(done, -1, 0) | np.roll(done, 1, 1) | np.roll(done, -1, 1)); edge[0] = edge[-1] = False; edge[:, 0] = edge[:, -1] = False
    for j, i in zip(*np.nonzero(edge)): heapq.heappush(hq, (float(z[j, i]), int(j * w + i))); done[j, i] = True
    done[0] = done[-1] = True; done[:, 0] = done[:, -1] = True
    order = []; dn = done.ravel().tolist(); zl = zf.ravel().tolist(); pl = par.tolist(); nb = [(-1, 1), (1, 1), (-w, 1), (w, 1), (-w - 1, 1.41), (-w + 1, 1.41), (w - 1, 1.41), (w + 1, 1.41)]
    while hq:
        q, c = heapq.heappop(hq); order.append(c)
        for d, _ in nb:
            k = c + d
            if not dn[k]: dn[k] = True; pl[k] = c; zl[k] = max(zl[k], q + 1e-4); heapq.heappush(hq, (zl[k], k))
    acc = [st * st] * (h * w); inq = keep.ravel()
    for c in reversed(order):                                       # steepest lower neighbour, else the cell that flooded it
        b, t = 0., pl[c]
        for d, l in nb:
            k = c + d
            if inq[k]:
                g = (zl[c] - zl[k]) / l
                if g > b: b, t = g, k
        if t >= 0: acc[t] += acc[c]
    return np.array(acc, np.float32).reshape(h, w) * keep


class Land:
    def __init__(s, cache, raw, pads=(), rivers=(), roads=(), drain=None, st=2.0, keep=None, ver=0):
        s.raw, s.pads, s.rivers, s.roads = raw, [dict(p) for p in pads], rivers, roads; s.drain_opt = drain
        X, Y, x0, y0, st = raster_grid(st=st); key = hashlib.md5((json.dumps([list(map(str, pads)), list(map(str, rivers)), list(map(str, roads)), str(drain), ver])).encode()).hexdigest()[:10]
        f = os.path.join(ROOT, cache + "_" + key + ".npz")
        for p in s.pads:
            cx, cy = p["c"]; e = 6.0; h = raw(np.array([cx, cx + e, cx - e, cx, cx]), np.array([cy, cy, cy, cy + e, cy - e])); p["z0"] = float(np.mean(h)) if p.get("z") is None else p["z"]
            if p.get("keep"): m = np.linspace(-1, 1, 9); u, v = np.meshgrid(m * p["r"][0], m * p["r"][1]); hh = raw(cx + u, cy + v); A_ = np.c_[u.ravel(), v.ravel(), np.ones(u.size)]; q = np.linalg.lstsq(A_, hh.ravel(), rcond=None)[0]; p["g"] = (q[0] * p["keep"], q[1] * p["keep"]); p["z0"] = float(q[2]) if p.get("z") is None else p["z"]
        if os.path.exists(f): d = dict(np.load(f))
        else:
            Z = s.padded(X, Y, raw(X, Y)); d = {}
            r = np.hypot(X, Y); land = (np.abs(X) < Y * TAN + 3) & (r < 1206) & (r > 54) & (Z > -.5)
            # rivers with a given bed
            rd, rz, rw, rv, ra = np.full(X.shape, 1e3), np.zeros(X.shape), np.ones(X.shape), np.ones(X.shape), np.zeros(X.shape)
            for k, R_ in enumerate(rivers):
                p = np.array(R_["p"], float); q = np.c_[chaikin(p[:, :2], 2), np.zeros(1)[0] * np.ones(len(chaikin(p[:, :2], 2)))]; q = resample(q, 1.0); sq = arclen(q); sp = [sq[np.argmin(np.hypot(q[:, 0] - a, q[:, 1] - b))] for a, b, _ in p]; zz = np.interp(sq, sp, p[:, 2])
                D, al, _ = poly_dist(X, Y, q[:, :2]); m = D - R_["w"] < rd - rw * 0; rd = np.where(m, D - R_["w"], rd); rz = np.where(m, np.interp(al, sq, zz), rz); rv = np.where(m, R_["v"], rv); ra = np.where(m, al, ra)
            Z = np.where(rd < 60, lerp(rz, Z, smooth(0, 1, np.clip(rd / rv, 0, 1))), Z)
            if drain:
                a = drainage(blur(Z, 1), land & (Z > .3), st); a = np.where(rd < 3, 0, a); lg = np.log1p(np.maximum(blur(a, 1) - drain.get("a0", 250), 0) / drain.get("a1", 400))
                lim = smooth(4, 26, np.minimum(X * math.cos(HALF) + Y * math.sin(HALF), -X * math.cos(HALF) + Y * math.sin(HALF))) * smooth(0, 40, 1200 - r)
                line = lg * lim; wide = blur(line, 10) * 2.2; d["carve"] = np.minimum(wide * drain.get("deep", .8), drain.get("cap", 6)) + np.minimum(blur(line, 1) * drain.get("bed", .35), 1.4); d["stream"] = np.clip(blur(line, 1) * .8, 0, 2) * land
                Z = Z - d["carve"] * land
            else: d["carve"] = d["stream"] = 0 * Z
            G = Raster(Z, x0, y0, st); D0, num, den, wm = np.full(X.shape, 1e3), np.zeros(X.shape), np.zeros(X.shape), np.zeros(X.shape)
            for k, R_ in enumerate(roads):
                q = s.line(R_); wq = Raster(rd - rv * .9, x0, y0, st)(q[:, 0], q[:, 1]) < 0; zq = G(q[:, 0], q[:, 1]); zq = np.interp(np.arange(len(q)), np.flatnonzero(~wq), zq[~wq]) if R_.get("z") is None else np.interp(arclen(q), np.linspace(0, arclen(q)[-1], len(R_["z"])), R_["z"])
                zq = gsm(zq, R_.get("sm", 14) / 2.0, R_.get("closed", False)); zq = gsm(np.maximum(zq, R_.get("min", 2.2)), 3, R_.get("closed", False)); sq = arclen(q)
                D, al, _ = poly_dist(X, Y, q[:, :2]); z_ = np.interp(al, sq, zq); w_ = 1 / (np.maximum(D - R_["w"], 0) + .7)**4; num += z_ * w_; den += w_; D = D - R_["w"]; wm = np.where(D < D0, R_["w"], wm); D0 = np.minimum(D0, D)
            d.update(rd=rd, rz=rz, rv=rv, ra=ra, od=D0, oz=num / np.maximum(den, 1e-12), ow=wm); d = {k: v.astype(np.float32) for k, v in d.items()}; np.savez_compressed(f, **d)
        s.f = {k: Raster(v, x0, y0, st) for k, v in d.items()}

    @staticmethod
    def line(R_, st=2.0):
        c = R_.get("closed", False); p = chaikin(np.array(R_["p"], float)[:, :2], R_.get("ch", 3), c); p = np.r_[p, p[:1]] if c else p; return resample(p, st)

    def padded(s, x, y, z):
        for p in s.pads:
            a = math.radians(p.get("rot", 0)); dx, dy = x - p["c"][0], y - p["c"][1]; u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
            if p.get("round"): d = (np.hypot(u / p["r"][0], v / p["r"][1]) - 1) * min(p["r"])
            else: d = np.hypot(np.maximum(np.abs(u) - p["r"][0], 0), np.maximum(np.abs(v) - p["r"][1], 0))
            g = p.get("g", (0, 0)); z = np.where(d < p["bl"], lerp(p["z0"] + g[0] * dx + g[1] * dy, z, smooth(0, p["bl"], d)), z)
        return z

    def __call__(s, x, y, z, wob=None):
        f = s.f; z = s.padded(x, y, z); rd = f["rd"](x, y)
        z = np.where(rd < 60, lerp(f["rz"](x, y), z, smooth(0, 1, np.clip((rd + (0 if wob is None else wob)) / f["rv"](x, y), 0, 1))), z)
        z = np.where(z > .2, np.maximum(z - f["carve"](x, y), .15), z); od = f["od"](x, y)
        r = np.where(od < 14, lerp(f["oz"](x, y) - .10, z, smooth(.3, np.maximum(3.0, 3 + 1.2 * np.abs(z - f["oz"](x, y))).clip(3, 13), od)), z); return np.where(rd < 8, lerp(z, r, smooth(1.0, 6.0, rd)), r)

    def road(s, x, y): return s.f["od"](x, y)                          # metres from the kerb (negative on the road)
    def river(s, x, y): return s.f["rd"](x, y)
    def stream(s, x, y): return s.f["stream"](x, y)
    def roadz(s, x, y): return s.f["oz"](x, y)
