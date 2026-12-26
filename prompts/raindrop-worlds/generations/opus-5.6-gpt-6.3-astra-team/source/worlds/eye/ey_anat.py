"""Eyeball, cornea, lids, lashes, tear: pure geometry (numpy). 10 units = 1 mm."""
import numpy as np
from ey_util import *
import ey_time as TM

ZO = TM.O_BALL[2]; RB = TM.R_BALL


def eye_rho(th):
    """distance from the eyeball centre to the eye surface at angle th from the axis: sclera sphere + cornea sphere, soft furrow between"""
    s = np.full_like(np.asarray(th, float), RB); c = 54 * np.cos(th) + np.sqrt(np.maximum(0, 78.0 ** 2 - (54 * np.sin(th)) ** 2)); k = 2.2
    h = np.clip(.5 + .5 * (c - s) / k, 0, 1); return s * (1 - h) + c * h + k * h * (1 - h) * .5


def eye_z(x, y):
    """height of the eye surface over the point (x, y)"""
    r = np.hypot(x, y); th = np.arcsin(np.clip(r / RB, 0, .999))
    for _ in range(12): th = np.arcsin(np.clip(r / eye_rho(th), 0, .9995))
    return ZO + eye_rho(th) * np.cos(th)


def eyeball(col, mats, nt=720, nr=420):
    """outer surface: cornea (glass) and white of the eye in one mesh, uv = (x, y)/250 + .5"""
    th = np.concatenate([np.linspace(0, .56, nr // 2, endpoint=False), np.linspace(.56, 1.62, nr // 2)]); th[0] = 1e-4; ph = np.arange(nt) / nt * 2 * np.pi
    rho = eye_rho(th); r = rho * np.sin(th); z = ZO + rho * np.cos(th)
    V = np.stack(np.broadcast_arrays(r[None] * np.cos(ph)[:, None], r[None] * np.sin(ph)[:, None], z[None]), -1).reshape(-1, 3)
    return mesh_np("eyeball", V, grid_faces(nt, nr, True)[:, ::-1], mat=mats, col=col)


# ------------------------------------------------------------------ lids
C_KEYS = [-.2, 0, .2, .4, .6, .8, 1.0]
XW = 300.0; XS = 176.0; XR = 250.0


def rho_col(x, phi, k0=84, k1=128):
    """radius in the y-z plane (about y = 0, z = ZO) of the eye surface at column x and elevation phi. Sides are carried on past the ball"""
    x, phi = np.broadcast_arrays(np.asarray(x, float), np.asarray(phi, float)); side = np.minimum(RB * np.sqrt(np.maximum(.02, 1 - (x / XW) ** 2)), 500); rr = side.copy(); xb = np.clip(x, -104, 104)
    for _ in range(8):
        d = np.sqrt(xb ** 2 + rr ** 2); th = np.arccos(np.clip(rr * np.cos(phi) / d, -1, 1)); rr = np.sqrt(np.maximum(100., eye_rho(th) ** 2 - xb ** 2))
    k = sstep(k0, k1, np.abs(x)); shell = np.maximum(side, rr); return rr * (1 - k) + (shell + 1) * k, shell


def openings(x, c):
    """elevations of the upper and lower lid edge at column x for closure c"""
    u_ = np.clip(np.abs(x + 6) / 162, 0, 1); s = np.clip(1 - u_ ** 2.6, 0, 1) ** (1 + .75 * u_ ** 4); yu = 55 * s ** 1.0 * (1 + .05 * np.sin(x / 60 + .6)); yl = -58.5 * s ** .95 * (1 + .04 * np.sin(x / 50 + 2)); close = -15.5 * s
    pu, pl, pc = [np.arcsin(np.clip(y / 131.0, -1, 1)) for y in (yu, yl, close)]
    e = c if c > 0 else c * .55
    return pu + (pc + .004 - pu) * e, pl + (pc - .004 - pl) * e


def lid_grid(upper, c, nu, nst, nsk, xs=None, rows=None, relief=None):
    """points (nu, nst + nsk, 3) of one lid at closure c, and its natural coordinates. xs, rows: own spacing; relief(x, n) lifts the surface along its normal"""
    x = np.linspace(-XR, XR, nu)[:, None] if xs is None else np.asarray(xs, float)[:, None]; nu = len(x); pu, pl = openings(x, c); sg = 1 if upper else -1; pm = pu if upper else pl; p1, _ = openings(x, 1.0); pc = openings(x, 1.0)[0 if upper else 1]
    # wet edge strip from the ball outwards
    t = np.linspace(0, 1, nst)[None]; T = (12.5 if upper else 12.0) * (1 - .62 * sstep(70, 165, np.abs(x + 6)))
    ball, shell = rho_col(x, pm); tis = rho_col(x, pm, 82, 158)[0]; inner = np.minimum(ball, RB * np.sqrt(np.maximum(.02, 1 - (np.clip(x, -104, 104) / 420) ** 2)) + 9 * sstep(70, 104, np.abs(x))) - 2.2; inner = np.where(np.abs(x) > 82, np.minimum(inner, tis - 2.0), inner); outer = shell + T
    ang = pm + sg * (.012 + .045 * t ** 1.5 + .10 * sstep(.82, 1, t) ** 2 * .30); rad = inner + (outer - inner) * (t * 1.02 - .02 * sstep(.8, 1, t) * 2.2) + .0 * t
    a0 = pm + sg * .012 - sg * .018 * (1 - sstep(0, .14, t)); ang = np.where(t < .14, a0 * (1 - t / .14) + ang * t / .14, ang)
    # skin
    s = (np.linspace(0, 1, nsk + 1)[1:] if rows is None else np.asarray(rows))[None]; nsk = s.shape[1]; end = sg * 1.45; pe = ang[:, -1:]; clos = pc + sg * .087; Lc = np.abs(end - clos); Lo = np.abs(end - pe); hide = np.maximum(0, Lc - Lo)
    f0, f1 = (.17, .60) if upper else (.12, .60)
    n = s * Lc                                                     # natural angle from the edge
    fold = sstep5(f0 * Lc, f1 * Lc, n) * hide; phi = pe + sg * (n - fold)
    amt = np.clip(hide / (.70 if upper else .20), 0, 1.3); fc = .5 * (f0 + f1) * Lc
    ball2, sh2 = rho_col(x, phi); far = np.abs(phi - pe)
    soft = sh2 + T + 3 * np.sin(np.clip(far / .5, 0, 1) * np.pi) * (1 if upper else .6)
    grow = (sstep(.25, 1.2, np.abs(phi) if upper else np.abs(phi) - .2) * 26)
    crease = np.exp(-((n - fc) / (.10 * Lc)) ** 2); lip = np.exp(-((n - (f1 + .02) * Lc) / (.075 * Lc)) ** 2)
    r2 = soft + grow - (13 if upper else 4.5) * amt * crease + (8 if upper else 2.5) * amt * lip
    r2 = r2 - (r2[:, :1] - rad[:, -1:]) * np.exp(-n * 137 / 3.2); ang = np.concatenate([ang, phi], 1); rad = np.concatenate([rad, r2], 1); X = np.broadcast_to(x, ang.shape)
    nat = np.concatenate([np.broadcast_to((t - 1) * 20, (nu, nst)), np.broadcast_to(n * 137, (nu, nsk))], 1)
    P_ = np.stack([X, rad * np.sin(ang), ZO + rad * np.cos(ang)], -1)
    if relief is not None:
        N = normals_grid(P_); rd_ = (P_ - np.array([0, 0, ZO])) * np.array([0, 1, 1]); N = N if np.median((N * rd_)[:, nst:].sum(-1)) > 0 else -N; tt = np.concatenate([np.broadcast_to(sstep(.08, .24, t), (nu, nst)), np.ones((nu, nsk))], 1); P_ = P_ + N * (relief(X, nat) * tt)[..., None]
    return P_, nat


def normals_grid(P):
    du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); n = np.cross(du, dv); return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)


def edge_point(upper, x, c, t=1.0):
    P, _ = lid_grid(upper, c, 301, 24, 60); i = np.clip((x + 150), 0, 300); j = int(round(t * 23)); a = int(np.floor(i)); b = min(300, a + 1); f = i - a; return P[a, j] * (1 - f) + P[b, j] * f


LASH_N = {True: (400, 11), False: (300, 12)}
root_n = lambda row: ((21.4 - row) / 23. - 1.) * 20.          # skin coordinate n of a lash root


def lash_set(upper, n, seed):
    """wet lashes, made clump by clump: shared direction, crossing neighbours, tips drawn together. Fixed for all poses"""
    r = np.random.default_rng(seed); out = []; x = -142.; g = 0; step = 284. / n
    while x < 142:
        g += 1; k = int(r.choice([1, 2, 3, 4, 5], p=[.46, .28, .15, .08, .03] if upper else [.60, .20, .11, .06, .03])); w = step * k * r.uniform(.85, 1.25); xc = x + w / 2; side = 1 - (abs(xc) / 180) ** 2
        cf = np.radians(xc / 138 * (46 if upper else 38) + r.normal(0, 8 if upper else 13)); c1 = r.normal(122 if upper else -100, 11 if upper else 17); cL = r.uniform(.80, 1.08); bend = r.normal(0, .14 if upper else .30) + xc / 138 * .38
        for i in range(k):
            L = (r.uniform(62, 98) if upper else r.uniform(20, 50)) * (.60 + .40 * side) * cL * (1. if r.random() > .09 else .55)
            out.append(dict(x=x + (i + r.uniform(.1, .9)) * w / k, row=(r.choice([0., 2.6, 5.4], p=[.42, .34, .24]) + r.uniform(0, 1.9)) if upper else min(3.4, abs(r.normal(0, 1.15)) + r.uniform(0, .5)), L=L, fan=cf + np.radians(r.normal(0, 6 if upper else 14)), a0=np.radians(r.normal(-20 if upper else 6, 7)), a1=np.radians(c1 + r.normal(0, 8)), r0=r.choice([.28, .42, .58], p=[.36, .42, .22]) * r.uniform(.9, 1.1) * (.80 if upper else .52), tw=r.normal(0, .12), bend=bend + r.normal(0, .12), g=g, pull=r.uniform(.10, .55) if r.random() > .3 else .03, tip=r.uniform(.8, 1.)))
        x += w + (0 if r.random() < .7 else step * r.uniform(.3, 1.1))
    if not upper:                                                      # the tear pushes the wet lower lashes apart
        for d in out:
            e = d["x"] - 27.
            if abs(e) < 36: s = 1 if e > 0 else -1; k = 1 - abs(e) / 36; d["x"] += s * 8 * k; d["fan"] += s * np.radians(42) * k; d["a1"] -= np.radians(10) * k; d["g"] += 1000 * s
    return out


def fuzz_set(upper, n, seed):
    """vellus hairs: almost invisible, soft, all over the lid skin"""
    r = np.random.default_rng(seed); return dict(x=r.uniform(-190, 190, n), v=.03 + .75 * r.random(n) ** 1.5, L=r.uniform(3.5, 9.5, n), fan=r.normal(0, .35, n) + r.uniform(-190, 190, n) * 0, lift=r.uniform(.25, .75, n), curl=r.uniform(-.5, .5, n), r0=r.uniform(.035, .065, n))


def fuzz_points(upper, d, c, seg=6):
    P, _ = lid_grid(upper, c, 501, 24, 120); N = normals_grid(P); rd_ = (P - np.array([0, 0, ZO])) * np.array([0, 1, 1]); N = N if np.median((N * rd_)[100:400, 24:].sum(-1)) > 0 else -N
    i = np.clip(d["x"] + XR, 1, 498); a = i.astype(int); f = (i - a)[:, None]; j_ = 24 + d["v"] * 118; j = j_.astype(int); g = (j_ - j)[:, None]; S = lambda A: (A[a, j] * (1 - f) + A[a + 1, j] * f) * (1 - g) + (A[a, j + 1] * (1 - f) + A[a + 1, j + 1] * f) * g
    root, nn = S(P), S(N); nn /= np.linalg.norm(nn, axis=1, keepdims=True); away = P[a, np.minimum(j + 2, 143)] - P[a, j]; away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-6); side = np.cross(nn, away); fan = (d["fan"] + d["x"] / 260.)[:, None]; tang = away * np.cos(fan) + side * np.sin(fan) * np.sign((side[:, :1] * 1.) + 1e-9)
    t = np.linspace(0, 1, seg)[None, :, None]; L = d["L"][:, None, None]; lf = d["lift"][:, None, None]; return root[:, None] - nn[:, None] * .15 + L * (tang[:, None] * t + nn[:, None] * lf * (t - .55 * t ** 2) + side[:, None] * (d["curl"][:, None, None] * t ** 2 * .5))


def vellus_points(upper, d, c, seg=9):
    """very fine downy hairs that lie along the skin, all combed the same way (down and towards the temple)"""
    P, _ = lid_grid(upper, c, 501, 24, 120); N = normals_grid(P); rd_ = (P - np.array([0, 0, ZO])) * np.array([0, 1, 1]); N = N if np.median((N * rd_)[100:400, 24:].sum(-1)) > 0 else -N; t = np.linspace(0, 1, seg); st = np.zeros((len(d["x"]), seg, 3)); x, j_ = d["x"].copy(), 24 + d["v"] * 118; Ln = d["L"] / (seg - 1)
    for k in range(seg):                                               # walk over the surface, so that no hair cuts through a fold
        i = np.clip(x + XR, 1, 498); a = i.astype(int); f = (i - a)[:, None]; jj = np.clip(j_, 1, 141.9); j = jj.astype(int); g = (jj - j)[:, None]; S = lambda A: (A[a, j] * (1 - f) + A[a + 1, j] * f) * (1 - g) + (A[a, j + 1] * (1 - f) + A[a + 1, j + 1] * f) * g; p, nn = S(P), S(N); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        st[:, k] = p + nn * (-.55 + d["lift"] * 2.4 * np.sin(min(1., t[k] * 1.15) * np.pi * .62))[:, None]; dv = np.maximum(np.linalg.norm(P[a, np.minimum(j + 1, 143)] - P[a, j], axis=1), .05); an = d["fan"] + d["curl"] * t[k]; x = x + Ln * np.cos(an); j_ = j_ + Ln * np.sin(an) / dv
    return st


def vellus_set(upper, n, seed):
    r = np.random.default_rng(seed); x = r.uniform(-190, 190, n); v = .02 + .70 * r.random(n) ** 1.4; flow = .75 + .35 * np.sin(x / 31. + v * 9.) + .22 * np.sin(x / 11. - v * 23.)
    return dict(x=x, v=v, L=r.uniform(3.5, 11., n) * (1. - .35 * (v < .06)), fan=flow + r.normal(0, .13, n), curl=r.normal(.25, .22, n), lift=r.uniform(.45, 1., n), r0=r.uniform(.016, .034, n))


def meniscus(upper, c, xs, m=9):
    """the band of tear water where the lid meets the eye: a hollow curve from the eye up onto the wet edge"""
    x = np.asarray(xs, float)[:, None]; pu, pl = openings(x, c); pm, sg = (pu, 1) if upper else (pl, -1); phc = pm + sg * .015; w = (1.35 if upper else 1.9) * (1 + .22 * np.sin(x / 7.3 + 1.) + .16 * np.sin(x / 2.9) + .10 * np.sin(x / 1.27 + 2.)) + (0 if upper else 1.5 * np.exp(-((x - 27.) / 16.) ** 2)); w = w * (1 - .7 * sstep(80, 118, np.abs(x)))
    a = phc - sg * w / 130.; ra = rho_col(x, a)[0] - .04; b = phc + sg * .017; rb = rho_col(x, b)[0] + w * 1.02 + .05; k0 = phc - sg * .10 * w / 130.; rk = rho_col(x, k0)[0] + w * .13
    t = np.linspace(0, 1, m)[None]; pt = lambda an, rr: np.stack([np.broadcast_to(x, an.shape), rr * np.sin(an), ZO + rr * np.cos(an)], -1); A, B, C = pt(a, ra), pt(b, rb), pt(k0, rk); q = t[..., None]; return A * (1 - q) ** 2 + 2 * C * q * (1 - q) + B * q ** 2


def dew_set(upper, n, seed):
    """fine water drops left on the skin: many tiny, few big, densest near the tear and the outer corner. No two overlap"""
    r = np.random.default_rng(seed); out = []
    for _ in range(n * 14):
        if len(out) >= n: break
        x = r.normal(92, 48) if (r.random() < .66 and not upper) else r.uniform(-175, 175); v = (.035 + .62 * r.random() ** 1.25) if not upper else (.04 + .70 * r.random()); R = (.55 + 3.0 * r.random() ** 3.4) * (1. if not upper else .8)
        if abs(x) > 185 or any((x - q[0]) ** 2 + ((v - q[1]) * 190) ** 2 < (1.15 * (R + q[2]) + .3) ** 2 for q in out): continue
        out.append((x, v, R, r.uniform(0, 6.3), r.uniform(.03, .14), r.uniform(.50, .74)))
    return np.array(out)


def dew_mesh(upper, D, c, nr=7, na=18):
    P, _ = lid_grid(upper, c, 501, 24, 120); N = normals_grid(P); rd_ = (P - np.array([0, 0, ZO])) * np.array([0, 1, 1]); N = N if np.median((N * rd_)[100:400, 24:].sum(-1)) > 0 else -N
    i = np.clip(D[:, 0] + XR, 1, 498); a = i.astype(int); f = (i - a)[:, None]; j_ = 24 + D[:, 1] * 118; j = j_.astype(int); g = (j_ - j)[:, None]; S = lambda A: (A[a, j] * (1 - f) + A[a + 1, j] * f) * (1 - g) + (A[a, j + 1] * (1 - f) + A[a + 1, j + 1] * f) * g
    root, nn = S(P), S(N); nn /= np.linalg.norm(nn, axis=1, keepdims=True); aw = P[a, np.minimum(j + 2, 143)] - P[a, j]; aw -= (aw * nn).sum(1, keepdims=True) * nn; aw /= np.maximum(np.linalg.norm(aw, axis=1, keepdims=True), 1e-6); sd = np.cross(nn, aw)
    th = np.linspace(0, np.pi / 2 * 1.12, nr)[:, None]; ph = (np.arange(na) / na * 2 * np.pi)[None]; m = len(D); R, p0, ec, hh = D[:, 2], D[:, 3], D[:, 4], D[:, 5]
    rad = np.sin(th)[None] * (1 + ec[:, None, None] * np.sin(2 * ph[None] + p0[:, None, None]) + .05 * np.sin(3 * ph[None] + 2 * p0[:, None, None]))
    U, W, H = rad * np.cos(ph)[None], rad * np.sin(ph)[None], np.broadcast_to(np.cos(th)[None], rad.shape) * hh[:, None, None]; V = root[:, None, None] + R[:, None, None, None] * (U[..., None] * sd[:, None, None] + W[..., None] * aw[:, None, None] + H[..., None] * nn[:, None, None])
    o = np.arange(m)[:, None, None] * nr * na; s = np.arange(nr - 1)[None, :, None] * na; k = np.arange(na)[None, None]; k2 = (k + 1) % na; F = np.stack(np.broadcast_arrays(o + s + k, o + s + k2, o + s + na + k2, o + s + na + k), -1).reshape(-1, 4); return V.reshape(-1, 3), F


def lash_points(upper, lashes, c, seg=26):
    """centre lines (n, seg, 3) for closure c"""
    P, _ = lid_grid(upper, c, 501, 24, 60); N = normals_grid(P); rd_ = (P - np.array([0, 0, ZO])) * np.array([0, 1, 1]); N = N if np.median((N * rd_)[100:400, 24:].sum(-1)) > 0 else -N; t = np.linspace(0, 1, seg) ** 1.55; C = np.zeros((len(lashes), seg, 3))
    for k, d in enumerate(lashes):
        i = np.clip(d["x"] + XR, 1, 499); a = int(i); f = i - a; j_ = 21.4 - d["row"]; j = int(j_); g_ = j_ - j; root = (P[a, j] * (1 - f) + P[a + 1, j] * f) * (1 - g_) + (P[a, j + 1] * (1 - f) + P[a + 1, j + 1] * f) * g_
        rad = np.array([0, root[1], root[2] - ZO]); rad /= np.linalg.norm(rad); up = np.array([0, rad[2], -rad[1]]); sx = np.array([1.0, 0, 0])
        ang = d["a0"] + (d["a1"] - d["a0"]) * t ** .95 + d["tw"] * np.sin(t * 5); fan = d["fan"] * (.45 + .55 * t) + d["bend"] * t ** 1.6
        dirs = np.cos(ang)[:, None] * (np.cos(fan)[:, None] * rad + np.sin(fan)[:, None] * sx) + np.sin(ang)[:, None] * (np.cos(fan * .6)[:, None] * up + np.sin(fan * .6)[:, None] * sx)
        nn = N[a, min(j + 1, 83)]; e0 = nn * .50 + rad * .85; e0 /= np.linalg.norm(e0); w_ = sstep(.3, 9., t * d["L"])[:, None]; dirs /= np.linalg.norm(dirs, axis=1, keepdims=True); dirs = e0 * (1 - w_) + dirs * w_; dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
        C[k] = root - e0 * 1.5 + np.concatenate([[np.zeros(3)], np.cumsum((dirs[1:] + dirs[:-1]) * .5 * np.diff(t)[:, None], 0)]) * d["L"]          # starts 1.5 under the skin, passes exactly through its pit
    g = np.array([d["g"] for d in lashes])
    for q in np.unique(g):                                              # wet clumps: tips come together
        i = np.where(g == q)[0]
        if len(i) > 1:
            pl = np.array([lashes[j]["pull"] for j in i]); m = np.average(C[i], 0, weights=pl)[None]; w = (pl[:, None] * sstep(.05, .80, t)[None])[..., None]; C[i] = C[i] * (1 - w) + (m + (C[i] - m) * .04) * w
    return C


def tubes(C, r0, sides=8, taper=1.35, L=None, bend=1.):
    """(n, seg, 3) centre lines -> verts, faces"""
    n, seg, _ = C.shape; T_ = np.gradient(C, axis=1); T_ /= np.linalg.norm(T_, axis=-1, keepdims=True); ref = np.array([.31, .22, .92]); A = np.cross(T_, ref); A /= np.linalg.norm(A, axis=-1, keepdims=True); B = np.cross(T_, A)
    t = np.linspace(0, 1, seg)[None] ** bend; R = np.asarray(r0)[:, None] * (np.maximum(.03, 1 - t ** taper) if L is None else np.maximum(.02, (1 - .38 * t) * (1 - np.clip((t - .30) / .70, 0, 1) ** 1.45)) * (.42 + .58 * sstep(.012, .125, t))); a = np.arange(sides) / sides * 2 * np.pi
    V = C[:, :, None] + R[..., None, None] * (np.cos(a)[None, None, :, None] * A[:, :, None] + np.sin(a)[None, None, :, None] * B[:, :, None])
    i = np.arange(n)[:, None, None] * seg * sides; s = np.arange(seg - 1)[None, :, None] * sides; k = np.arange(sides)[None, None]; k2 = (k + 1) % sides
    F = np.stack(np.broadcast_arrays(i + s + k, i + s + k2, i + s + sides + k2, i + s + sides + k), -1).reshape(-1, 4); return V.reshape(-1, 3), F


def lid_weights(lid):
    """per-frame weights of the poses (first C_KEYS entry = basis)"""
    k = np.array(C_KEYS); W = np.zeros((len(lid), len(k))); i = np.clip(np.searchsorted(k, lid, side="right") - 1, 0, len(k) - 2); f = (lid - k[i]) / (k[i + 1] - k[i]); W[np.arange(len(lid)), i] = 1 - f; W[np.arange(len(lid)), i + 1] = f; return W


def key_poses(ob, poses):
    ks = shape_keys(ob, [("c%d" % i, p) for i, p in enumerate(poses[1:], 1)]); W = lid_weights(TM.lid)
    for i in range(1, len(poses)): kf(ks, 'key_blocks["c%d"].value' % i, TM.FR, W[:, i])


def tear_mesh(nu=96, nv=72):
    """hanging drop, attachment at the origin, unit = its radius, hangs to -y, bulges to +z"""
    v = np.linspace(0, np.pi, nv); u = np.arange(nu) / nu * 2 * np.pi; prof = np.sin(v) ** 1.0 * (1 - .34 * np.exp(-(v / .75) ** 2)); y = np.cos(v) * 1.08 - 1.0 + .16 * np.exp(-(v / .5) ** 2)
    return np.stack(np.broadcast_arrays(prof[None] * np.cos(u)[:, None], y[None], prof[None] * np.sin(u)[:, None]), -1).reshape(-1, 3), grid_faces(nu, nv, True)


def conjunctiva(col, mat, nx=120, ny=160):
    """pink wet tissue that closes the corners between the ball and the lids"""
    out = []
    for sg in (-1, 1):
        x = sg * np.linspace(80, 178, nx)[:, None]; phi = np.linspace(-.75, .75, ny)[None]; rr, sh = rho_col(x, phi, 82, 158); rr = rr - 1.5 * (1 - sstep(80, 104, np.abs(x))); X = np.broadcast_to(x, rr.shape); f = grid_faces(nx, ny)
        out.append(mesh_np("conj_%s" % ("r" if sg > 0 else "l"), np.stack([X, rr * np.sin(phi), ZO + rr * np.cos(phi)], -1).reshape(-1, 3), f if sg > 0 else f[:, ::-1], mat=mat, col=col))
    return out
