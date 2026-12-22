"""Lightning inside the ash: draws the channels, sinks them into the smoke and works out how their light spreads through it.
python erupt/bolts.py [--stage] [--only 0,1] [--hide .5] [--dry] [--out vdb]
reads vdb/main_XXXX.vdb; writes vdb/bolts.npz (channels) and vdb/fl_XXXX.vdb (the same smoke plus the light grids lf_b0 main, lf_b1, lf_b2 sparks) for the keys while a flash is alight."""
import os, sys, math, time, argparse
H_ = os.path.dirname(os.path.abspath(__file__)); L_ = os.path.dirname(H_)
ap = argparse.ArgumentParser(); ap.add_argument("--stage", action="store_true"); ap.add_argument("--only", default=""); ap.add_argument("--hide", type=float, default=.5); ap.add_argument("--dry", action="store_true"); ap.add_argument("--out", default=os.path.join(L_, "vdb")); ap.add_argument("--first", action="store_true", help="only the first key of each flash"); o = ap.parse_args()
sys.path[:0] = [L_, H_]
if o.stage: sys.path.insert(0, os.path.join(L_, "stage"))
import numpy as np, choreo as C
from choreo import TL
from scipy.ndimage import gaussian_filter
from vdbmod import openvdb as vdb
O = np.array((-440., -520., -40.)); KA, KS = .10, .055
def key_of(t): return max(0, int(round(t * 60)) // 2 * 2)
def grids(fr):
    p = os.path.join(L_, "vdb", f"main_{fr:04d}.vdb"); return {n: vdb.read(p, n) for n in ("ash", "steam", "lf_fire", "lf_sun", "lf_sky")}
def full(G):
    dx = float(G["ash"].transform.voxelSize()[2]); N = [int(round(q / dx / 32) * 32) for q in (1320, 960, 1280)]; a = [np.zeros(N, "f4") for _ in range(2)]
    for q, n in zip(a, ("ash", "steam")): G[n].copyToArray(q, ijk=(0, 0, 0))
    return a[0], a[1], dx, N

# ---------------------------------------------------------------- channels
def crooked(a, b, r, smallest=1.3, amp=.15):
    """a line that bends at every scale: split at uneven places, with now and then a sharp kink"""
    p = [np.array(a, float), np.array(b, float)]
    while True:
        q = []; more = False
        for u, v in zip(p[:-1], p[1:]):
            q.append(u); d = v - u; l = np.linalg.norm(d)
            if l < smallest * 1.6: continue
            more = True; f = r.uniform(.30, .70); n = r.normal(size=3); n -= d * (n @ d) / (l * l); n /= np.linalg.norm(n) + 1e-9
            k = r.standard_t(3) * .72; q.append(u + d * f + n * l * amp * float(np.clip(k, -2.6, 2.6)))
        q.append(p[-1]); p = q
        if not more: return np.array(p)
def along(P):
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); return s
def rough(s, r, scales=((55, .42), (19, .30), (6, .22))):
    """uneven brightness along a channel"""
    y = np.zeros(len(s))
    for l, a in scales:
        g = np.arange(-2, s[-1] / l + 3) * l; y += a * np.interp(s, g, r.normal(size=len(g)))
    return np.exp(y - .15)
def tree(p0, p1, r, n, reach, w0=1.0, kind=0):
    """[(points, brightness, 0 = main / 1 = branch)] : one channel and the branches that thin out to nothing"""
    M = crooked(p0, p1, r); s = along(M); L = s[-1]; out = [(M, w0 * rough(s, r) * np.clip((L - s) / (.16 * L), .12, 1) * np.clip(s / (.18 * L) + .04, 0, 1), 0)]
    def branch(P, s, w, n, reach, lev):
        for _ in range(n):
            i = int(np.searchsorted(s, s[-1] * r.uniform(.05, .92))); i = min(max(i, 1), len(P) - 3); d = P[min(i + 8, len(P) - 1)] - P[max(i - 8, 0)]; d /= np.linalg.norm(d) + 1e-9
            q = r.normal(size=3) * np.array([1, .8, 1]); q -= d * (q @ d); q /= np.linalg.norm(q) + 1e-9; an = math.radians(float(np.clip(r.normal(46, 17), 14, 88))); e = d * math.cos(an) + q * math.sin(an)
            l = reach * float(np.clip(r.lognormal(-.75, .65), .10, 1.4)); B = crooked(P[i], P[i] + e * l, r, 1.1, .16); sb = along(B); wb = w * float(np.exp(r.uniform(math.log(.07), math.log(.26)))) * (3.2 if lev else 1); out.append((B, wb * rough(sb, r) * (1 - sb / sb[-1]) ** 1.3, 1))
            if lev < 2 and l > 14: branch(B, sb, wb * .5, int(r.integers(1, 4)), l * .55, lev + 1)
    branch(M, s, w0, n, reach, 0); return out

def place(tr, ys, tau, dx, hide, seed):
    """depth: along the smoothed face of the ash, pushed in until the wanted share of the main channel is covered"""
    r = np.random.default_rng(seed); ph = r.uniform(0, 6.28, 4); M = tr[0][0]
    def surf(P):
        i = np.clip((P[:, 0] - O[0]) / dx, 0, ys.shape[0] - 1.01).astype(int); k = np.clip((P[:, 2] - O[2]) / dx, 0, ys.shape[1] - 1.01).astype(int); return ys[i, k]
    def wave(P): q = P[:, 2] * .8 + P[:, 0] * .6; return np.sin(q / 17 + ph[0]) + .6 * np.sin(q / 8.5 + ph[1]) + .9 * np.sin(q / 41 + ph[2])
    def T(P):
        i, j, k = [np.clip(((P[:, a] - O[a]) / dx).astype(int), 0, tau.shape[a] - 1) for a in range(3)]; return np.exp(-tau[i, j, k])
    c0 = M.mean(0); g = np.stack(np.meshgrid(np.linspace(-1, 1, 9), [0], np.linspace(-1, 1, 9), indexing="ij"), -1).reshape(-1, 3) * (np.ptp(M, axis=0) / 2 + 25) + c0; best = None
    for sx in ((0, -20, 20, -40, 40) if len(M) > 110 else (0, -12, 12)):                                          # a flat sheet through the face of the ash: the folds bulge out over it here and there
        for sz in ((0, -20, 20, 40) if len(M) > 110 else (0, -12, 12)):
            m = np.array([sx, 0, sz]); co = np.linalg.lstsq(np.stack([g[:, 0], g[:, 2], np.ones(len(g))], 1), surf(g + m), rcond=None)[0]; s0 = M[:, 0] * co[0] + M[:, 2] * co[1] + co[2] + M[:, 1]; w0 = wave(M)
            for wb in (4, 9, 15, 22):
                for off in np.arange(50, -110, -3.0):
                    Q = np.stack([M[:, 0] + sx, s0 + wb * w0 + off, M[:, 2] + sz], 1); t = T(Q); h, c = float((t < .04).mean()), float((t > .45).mean()); e = abs(h - hide) + 1.2 * max(0, .32 - c) + .003 * wb + (.0008 if len(M) > 110 else .004) * (abs(sx) + abs(sz))
                    if best is None or e < best[0]: best = (e, off, h, c, wb, m, co)
    _, off, h, c, wb, m, co = best; out = []
    for P, w, k in tr:
        Q = P.copy(); Q[:, 1] = P[:, 0] * co[0] + P[:, 2] * co[1] + co[2] + wb * wave(P) + off + P[:, 1]; out.append((Q + m, w, k))
    print(f"  seed {seed} moved {m[0]} {m[2]} m, depth {off:+.0f} m, in and out by {wb} m, hidden {h:.2f}, clear {c:.2f}, {len(M)} points", flush=True); return out

def channels(i):
    t0, st, (x0, z0, x1, z1), seed, _ = C.FLASH[i]; G = grids(key_of(t0 + .02)); a, s, dx, N = full(G); e = (a * KA + s * KS) * dx
    tau = np.cumsum(e[:, ::-1], 1)[:, ::-1]; hit = tau > .9; j = N[1] - 1 - hit[:, ::-1].argmax(1); y = np.where(hit.any(1), O[1] + dx * j, np.nan)     # the camera is on the +y side
    ok = np.isfinite(y); sg = 34 / dx; ys = gaussian_filter(np.where(ok, y, 0), sg) / np.maximum(gaussian_filter(ok.astype("f4"), sg), 1e-3)
    r = np.random.default_rng(seed); T = []
    tr = tree((x0, 0, z0), (x1, 0, z1), r, 22, 70); T.append(place(tr, ys, tau, dx, o.hide, seed))
    for q, ((u0, v0, u1, v1), _, w) in enumerate(C.SPARK[i]): T.append(place(tree((u0, 0, v0), (u1, 0, v1), r, 8, 30), ys, tau, dx, o.hide * (.8, 1.1)[q], seed + q + 1))
    return T

def sources(T):
    """little lamps every 4-5 m along the channels; all of one channel together have strength 1"""
    P, W = [], []
    for Q, w, k in T:
        s = along(Q); n = max(1, int(s[-1] / 4.5)); u = (np.arange(n) + .5) / n * s[-1]; P.append(np.stack([np.interp(u, s, Q[:, a]) for a in range(3)], 1)); W.append(np.interp(u, s, w) * s[-1] / n)
    P, W = np.concatenate(P), np.concatenate(W); g = W > W.max() * .01; return P[g].astype("f4"), (W[g] / 200.0).astype("f4")          # strength per 200 m of full channel

if __name__ == "__main__":
    ids = [int(x) for x in o.only.split(",")] if o.only else range(len(C.FLASH)); f = os.path.join(o.out, "bolts.npz"); Z = dict(np.load(f)) if os.path.exists(f) else {}; TT = {}
    from concurrent.futures import ThreadPoolExecutor
    for i, T in zip(ids, ThreadPoolExecutor(6).map(channels, ids)):
        TT[i] = T
        for k in [k for k in Z if k.startswith(f"{i}_")]: del Z[k]
        for c, tr in enumerate(TT[i]):
            for n, (P, w, kind) in enumerate(tr): Z[f"{i}_{c}_{n}"] = np.concatenate([P, w[:, None], np.full((len(P), 1), kind)], 1).astype("f4")
    np.savez(f + ".part.npz", **Z); os.replace(f + ".part.npz", f)
    if o.dry: sys.exit()
    sys.path.insert(0, H_); from sim import *
    @wp.kernel
    def spread(E2: wp.array3d(dtype=F), E4: wp.array3d(dtype=F), P: Par, lp: wp.array(dtype=V3), ls: wp.array(dtype=F), n0: int, n1: int, n2: int, eye: V3, out: wp.array(dtype=V3, ndim=3)):
        i, j, k = wp.tid(); n = E2.shape; m = float(0.0)
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2): m = wp.max(m, E2[wp.clamp(i + a, 0, n[0] - 1), wp.clamp(j + b, 0, n[1] - 1), wp.clamp(k + c, 0, n[2] - 1)])
        if m < 1.0e-5: return
        h2 = 2.0 * P.h; x = V3(float(i), float(j), float(k)); X = P.o + P.h * (2.0 * x + V3(0.5, 0.5, 0.5)); ed = wp.normalize(eye - X); r3 = V3(0.0, 0.0, 0.0)
        for q in range(n2):
            d = lp[q] - X; r = wp.length(d) + 0.01
            if r > 330.0: continue
            d = d / r; t = depth(E2, E4, x, d, r, h2)
            v = ls[q] * hg(-wp.dot(d, ed), 0.25) * (0.74 * wp.exp(-0.85 * t) + 0.26 * wp.exp(-0.26 * t)) / (r * r + 90.0)
            if q < n0: r3 += V3(v, 0.0, 0.0)
            elif q < n1: r3 += V3(0.0, v, 0.0)
            else: r3 += V3(0.0, 0.0, v)
        out[i, j, k] = r3 * 1000.0
    # first everything that needs no graphics card, then one short turn on it, then the files
    J = []; t1 = time.time()
    for i in ids:
        t0, st = C.FLASH[i][:2]; S = [sources(T) for T in TT[i]]; lp = np.concatenate([s[0] for s in S]); ls = np.concatenate([s[1] for s in S]); c = [int(x) for x in np.cumsum([len(s[0]) for s in S])]
        keys = [k for k in range(0, 400, 2) if t0 - .034 < k / 60 < t0 + st[-1] + .235]; J += [(k, lp, ls, c) for k in (keys[:1] if o.first else keys)]
    def load(j):
        a, s, dx, N = full(grids(j[0])); e = a * KA + s * KS; return e.reshape(N[0] // 2, 2, N[1] // 2, 2, N[2] // 2, 2).mean((1, 3, 5)), dx
    def write(j, R):
        fr = j[0]; G = grids(fr); out = [G[n] for n in G]
        for g, n in zip(out, G): g.name = n; g.saveFloatAsHalf = True
        for q in range(3):
            A = R[..., q]; e = 3e-4; A = np.where(A > e, np.exp2(np.round(np.log2(np.maximum(A, e)) * 24) / 24), 0).astype("f4"); on = A > 0; v = vdb.FloatGrid()
            if on.any():
                ix = [np.where(on.any(axis=tuple(b for b in range(3) if b != ax)))[0] for ax in range(3)]; lo = [int(x[0]) // 8 * 8 for x in ix]; hi = [int(x[-1]) + 1 for x in ix]; v.copyFromArray(A[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]].copy(), ijk=tuple(lo)); v.prune()
            v.name = f"lf_b{q}"; v.saveFloatAsHalf = True; v.transform = G["lf_fire"].transform; out.append(v)
        p = os.path.join(o.out, f"fl_{fr:04d}.vdb"); vdb.write(p + ".part", grids=out); os.replace(p + ".part", p); return f"  key {fr} {os.path.getsize(p) / 1e6:.0f} MB, brightest {R.max(axis=(0, 1, 2)).round(2)}"
    pool = ThreadPoolExecutor(6); E = list(pool.map(load, J)); print(f"read {len(J)} keys {time.time() - t1:.0f} s", flush=True); dev = "cuda:0"; RR = []
    with Turn("life-bolts", 40):
        t1 = time.time()
        for (fr, lp, ls, c), (e2, dx) in zip(J, E):
            h = e2.shape; P = Par(); P.o = V3(*O); P.h = dx; eye = C.to_sim(TL.camera(fr / 60)[0]); E2 = wp.array(e2.astype("f4"), dtype=F, device=dev); E4 = wp.zeros(tuple(n // 2 for n in h), dtype=F, device=dev); L = wp.zeros(h, dtype=V3, device=dev)
            wp.launch(half3, E4.shape, [E2, E4], device=dev); wp.launch(spread, h, [E2, E4, P, wp.array(lp, dtype=V3, device=dev), wp.array(ls, dtype=F, device=dev), *c, V3(*eye), L], device=dev); RR.append(L.numpy())
        print(f"card {time.time() - t1:.1f} s", flush=True)
    t1 = time.time()
    for x in pool.map(write, J, RR): print(x, flush=True)
    print(f"written in {time.time() - t1:.0f} s", flush=True)
