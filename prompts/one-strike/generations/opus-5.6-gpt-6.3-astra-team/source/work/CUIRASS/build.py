"""CUIRASS build.  q.py cpu -- --python work/CUIRASS/build.py            writes publish/CUIRASS.blend"""
import sys, time; sys.path.insert(0, 'core'); from common import *; import armour_kit as K, numpy as np
from armour_kit import sst, wob, nz
B = np.load('work/CUIRASS/body.npz'); BV = B['V']; TV = BV[B['arm'] < .35]
rad = np.radians
# ---------------------------------------------------------------- the shape of the do
Z = np.array([.98, 1.02, 1.06, 1.10, 1.15, 1.20, 1.25, 1.30, 1.35, 1.40, 1.44, 1.48])
_a = np.array([.186, .181, .177, .177, .183, .191, .195, .194, .188, .180, .172, .160])
_f = np.array([.170, .165, .163, .166, .173, .178, .179, .174, .162, .143, .126, .108])
_b = np.array([.108, .104, .102, .103, .110, .119, .127, .133, .136, .134, .127, .112])
zz = np.linspace(Z[0], Z[-1], 400); ker = np.hanning(41); ker /= ker.sum()
sm = lambda q: np.convolve(np.pad(np.interp(zz, Z, q), 20, 'edge'), ker, 'valid')
A_, F_, B_ = sm(_a), sm(_f), sm(_b); PW = 2.35
def S(th, z):
    th, z = np.broadcast_arrays(th, z); a = np.interp(z, zz, A_); s, c = np.sin(th), np.cos(th); d = np.where(c > 0, np.interp(z, zz, F_), np.interp(z, zz, B_))
    return np.stack([a * np.sign(s) * np.abs(s) ** (2 / PW), -d * np.sign(c) * np.abs(c) ** (2 / PW), z], -1)
def SX(x, z, back=False):
    x, z = np.broadcast_arrays(x, z); a = np.interp(z, zz, A_); d = np.interp(z, zz, B_ if back else F_); y = d * np.maximum(1 - np.abs(x / a) ** PW, 0) ** (1 / PW)
    return np.stack([x, y if back else -y, z], -1)
def out(P): c = P * [1, 1, 0] - [0, -.02, 0]; return nz(c)
def offs(P, o): return P + out(P) * np.asarray(o)[..., None]
def Wt(P):
    z = P[:, 2]; c = sst(1.10, 1.30, z); p = .5 * (1 - sst(1.0, 1.10, z)) * (1 - c); return {'chest': c, 'pelvis': p, 'spine': 1 - c - p}
chest = lambda P: {'chest': np.ones(len(P))}

def build(suit):
    t0 = time.time(); np.random.seed(3 if suit == 'A' else 8); C = coll('CUIRASS_' + suit); M = K.mats(suit); isB = suit == 'B'; R = np.random.RandomState(5 + isB); T = 'CUI_%s_' % suit
    tr = M['gold'] if not isB else M['iron']; lac = M['lacquer']; lace = M['lace']; objs = []
    kw = dict(pitch=.0086, top='kozane', rows=7, curl=.002, pr=(.0, .08, .36, .78)) if isB else dict(res=.0075, rows=9, curl=.003, dent=1.5)
    # -------------------------------------------------- torso lames
    pitch, h = .046, .061; tops = [1.265 - pitch * i for i in range(5)]
    def ring(back, i):
        th = np.linspace(rad(-88.5), rad(88.5), 70) + (np.pi if back else 0); v = np.linspace(0, 1, 6)
        dip = .014 * np.abs(np.sin(th)) ** 8 * (i == 0); z = tops[i] - dip[:, None] - v[None] * (h - dip[:, None] * .6) + .0024 * wob(th, i + 9 * back + 20 * isB, 1.3)[:, None] + (R.normal(0, .0016) * np.sin(th))[:, None]
        return K.Lame(offs(S(th[:, None], z), .0062 * (1 - v)[None] + .0008 * (not back) + 0 * z), seed=i + 10 * back + 40 * isB, **kw)
    def tate(back, zt, hh, wt, wb, i):
        u = np.linspace(-1, 1, 40) * (-1 if back else 1); v = np.linspace(0, 1, 6); z = zt - v * hh; w = wt + (wb - wt) * v
        return K.Lame(offs(SX(u[:, None] * w[None], z[None] + 0 * u[:, None], back), (.0062 * (1 - v))[None] + 0 * u[:, None]), seed=60 + i + 10 * back + 40 * isB, **kw)
    def topplate(back):                                                    # munaita / oshitsuke-no-ita: one solid plate with a neck scoop
        u = np.linspace(-1, 1, 60) * (-1 if back else 1); v = np.linspace(0, 1, 9); zb = 1.368 if not back else 1.395
        zt = (1.436 - .030 * (1 - sst(.30, .88, np.abs(u)))) if not back else (1.478 - .012 * (1 - sst(.2, .8, np.abs(u)))); w0, w1 = (.128, .139) if not back else (.142, .152)
        z = zt[:, None] + (zb - zt)[:, None] * v[None]; w = w0 + (w1 - w0) * v; P = SX(u[:, None] * w[None], z, back)
        return K.Lame(offs(P, .002 + .007 * sst(.35, 0, v)[None] + 0 * z), thick=.0028, curl=.0045, res=.004, rows=16, seed=80 + back + 40 * isB, dent=1.2)
    F = [topplate(0), tate(0, 1.374, .062, .139, .145, 1), tate(0, 1.322, .072, .145, .160, 2)] + [ring(0, i) for i in range(5)]
    Bk = [topplate(1), tate(1, 1.406, .058, .153, .158, 1), tate(1, 1.360, .058, .158, .166, 2), tate(1, 1.314, .064, .166, .175, 3)] + [ring(1, i) for i in range(5)]
    mb = K.MB(); ml = K.MB()
    for L in F + Bk: L.add(mb, lac, back=False)
    for rows in (F, Bk):
        for i in range(len(rows) - 1):
            u, l = rows[i], rows[i + 1]
            if isB: K.lace_kebiki(ml, lace, u, l, step=.0086, t_out=.36 if i else .72, seed=i, slack=.002, k=8, step_=None) if False else K.lace_kebiki(ml, lace, u, l, step=.0086, t_out=.36 if i else .72, seed=i, slack=.002, res=.0029)
            else:
                n = max(3, int(round(u.L / .062))); K.lace_sugake(ml, lace, u, l, (np.arange(n) + .5) / n, w=.0084, h=.0019, gap=.0098, t_out=.36 if i else .74, seed=i, slack=.0022, broken=.03, step=.0015, k=8)
        if isB: K.stitches(ml, lace, rows[-1], t=.030, step=.0086, slant=.006, seed=3); K.stitches(ml, lace, rows[1], t=.0085, step=.0086, slant=.003, seed=4)
    # rivets along the plain lames (A), on both top plates
    def rivet(L, s, t, r=.0024, mat=None):
        p, n = L.at(s, t); a = nz(np.cross(n, [0, 0, 1.])); b = np.cross(n, a); th = np.arange(9) / 9 * 2 * np.pi; g = []
        for rr, hh in ((1.0, -.0002), (.95, .0005), (.7, .0010), (.3, .0013), (.02, .0014)): g.append(p + n * hh * (r / .0024) + (a * np.cos(th)[:, None] + b * np.sin(th)[:, None]) * r * rr)
        mb.grid(np.array(g)[:, ::-1], mat or tr, None, .5, R.rand(), close=True)
    if not isB:
        for rows in (F, Bk):
            for L in rows[1:]:
                n = int(L.L / .062)
                for i in range(n + 1): rivet(L, .008 + (L.L - .016) * i / n + R.normal(0, .0008), .0095, .0021, M['iron'])
    for L in (F[0], Bk[0]):
        for s in np.linspace(.012, L.L - .012, 7): rivet(L, s, L.H * .50 if False else L.H - .016, .0032)
    # -------------------------------------------------- gold / iron trim and leather piping round the openings
    def edge(L, side, n=16):
        t = np.linspace(0, L.H, n); s = np.full(n, 0. if side < 0 else L.L); p, nn = L.at(s, t); return p - nn * .001
    for L in (F[0], Bk[0]):
        s = np.linspace(0, L.L, 70); p, n = L.at(s, 0 * s); rim = np.vstack([edge(L, -1)[::-1], p - n * .001, edge(L, 1)]); K.tube(mb, tr, rim, .0023, k=9, step=.0022, wear=.6)
        p, n = L.at(s[2:-2], np.full(66, .0085)); K.tube(mb, tr, p + n * .0002, .0009, k=6, step=.0025, wear=.6)
    for rows, sg, nt in ((F, 1, 3), (Bk, -1, 4)):
        for side in (-1, 1):
            q = [edge(rows[i], side, 8)[1:-3] for i in range(1, nt)]; q = np.vstack(q); L = rows[nt]; x = q[-1]; s = L.u; e, n = L.at(s, 0 * s); j = np.argmin(((e - x)[:, :2] ** 2).sum(1))
            e = e - n * .0012; r2 = e[j:][3::4] if side > 0 else e[:j + 1][::-1][3::4]; path = np.vstack([edge(rows[0], side, 6)[2:], q, r2])
            path = K.resample(path, .012); pp = np.pad(path, ((2, 2), (0, 0)), 'edge'); path[1:-1] = ((pp[:-4] + pp[1:-3] + pp[2:-2] + pp[3:-1] + pp[4:]) / 5)[1:-1]
            K.tube(mb, M['leather'], path, .0046, k=12, step=.003, wear=.25, sm=2)
            K.cord(ml, M['cord'], path + out(path) * .0045, .0011, 2, k=6, step=.0016)
    # bottom edge piping
    for rows in (F, Bk):
        L = rows[-1]; s = np.linspace(0, L.L, 90); p, n = L.at(s, np.full(90, L.H)); K.tube(mb, M['leather'], p - n * .001, .0032, k=8, step=.004)
    # -------------------------------------------------- left hinge, right ties
    hx = S(rad(90), np.array([1.035, 1.10, 1.17, 1.25])); hx = hx + [.0045, 0, 0]; zc = np.linspace(1.034, 1.246, 9)
    for i in range(8):
        a, b = zc[i] + .0006, zc[i + 1] - .0006; K.tube(mb, M['iron'], offs(S(rad(90), np.linspace(a, b, 5)), .006), .0042, k=12, step=.003, wear=.5)
    K.tube(mb, tr, offs(S(rad(90), np.linspace(1.026, 1.254, 14)), .006), .0018, k=8, step=.004)
    for j, L in ((1, F), (0, Bk)):
        for i, zz_ in enumerate((1.225, 1.14, 1.055)):
            w, hh = .034, .030; u = np.linspace(0, 1, 16); v = np.linspace(-1, 1, 14); th = rad(90) + (-1 if j else 1) * (.02 + u * w / .15)
            tip = 1 - .55 * sst(.55, 1, u) + .10 * np.sin(u * 9); z = zz_ - v[None] * hh / 2 * tip[:, None]; P = offs(S(th[:, None], z), .0078 + 0 * z); P = P if not j else P[::-1]
            N = K._normals(P); W = np.zeros(z.shape); W[:, [0, -1]] = 1; W[[0, -1]] = 1; K.solid(mb, M['iron'] if isB else M['gold'], P, .0016, N, W, .3 + .1 * i)
    def bow(m, mat, c, X, Y, N, s, r, tails=1., k=None, cord=K.cord):
        """plain bow: two loops, two hanging ends, a wrap"""
        X, Y, N = map(np.asarray, (X, Y, N)); g = lambda L: np.array([c + s * (a * X + b * Y + d * N) for a, b, d in L])
        for q in (1, -1):
            cord(m, mat, g([(0, 0, .15), (q * .35, .28, .35), (q * .95, .32, .30), (q * 1.2, -.05, .2), (q * .85, -.30, .25), (q * .3, -.12, .3), (0, 0, .15)]), r, sm=3)
            cord(m, mat, g([(0, 0, .1), (q * .22, -.45, .3), (q * .34, -1.1 * tails, .1), (q * .30, -1.9 * tails, .05)]), r, sm=3)
        th = np.linspace(0, 2 * np.pi, 9); cord(m, mat, np.array([c + X * np.cos(a) * r * .5 + N * (np.sin(a) * r * 1.7 + r * 1.6) + Y * (np.cos(a) * r * 2.0) for a in th]), r * 1.1)
    for z in (1.215, 1.125):
        for q in (.0, .010):
            th = rad(np.linspace(-72, -108, 8)); K.cord(ml, M['cord'], offs(S(th, z + q + .003 * np.sin(np.linspace(0, 3.1, 8))), .011 + .003 * np.sin(np.linspace(0, 3.1, 8))), .0026)
        p = offs(S(rad(-84), np.array(z)), .014); bow(ml, M['cord'], p, [0, -1, 0], [0, 0, 1], [-1, 0, 0], .030, .0026, 1.1 + .3 * R.rand())
    objs.append(mb.object(T + 'do', C, weights=Wt)); objs.append(ml.object(T + 'do_lacing', C, weights=Wt)); nf = mb.faces(), ml.faces()
    # -------------------------------------------------- shoulder straps, collar, shoulder pads
    ms = K.MB(); tree = lambda x, y: TV[np.hypot(TV[:, 0] - x, TV[:, 1] - y) < .016][:, 2].max() if (np.hypot(TV[:, 0] - x, TV[:, 1] - y) < .016).any() else -1
    for q in (-1, 1):
        ys = np.array([.086, .088, .07, .035, 0., -.035, -.07, -.098, -.128]); xc = np.array([.096, .099, .106, .114, .115, .115, .114, .112, .110])
        top = np.array([1.425, 1.468, 1.492, 0, 0, 0, 1.470, 1.440, 1.405]); 
        for i in range(1, 8): top[i] = max(tree(q * xc[i], ys[i]) + .011, top[i] if i in (1, 7) else 0)
        top = np.convolve(np.pad(top, 1, 'edge'), [.25, .5, .25], 'valid'); c = K.smooth(np.stack([q * xc, ys, top], 1), .008, 3)
        w = np.linspace(-1, 1, 7); wd = np.interp(np.linspace(0, 1, len(c)), [0, .2, .8, 1], [.030, .031, .027, .022]); P = c[:, None] + np.stack([-w[None] * wd[:, None], 0 * w[None] * wd[:, None], q * w[None] * wd[:, None] * .22 - .004 * w[None] ** 2], -1)
        n0 = K._normals(P)[len(P) // 2, 3, 2]; P = P if n0 > 0 else P[:, ::-1]
        L = K.Lame(P, thick=.005, curl=.001, res=.005, rows=10, seed=q + 5, dent=1.6); L.add(ms, lac)
        for t in (0, L.H): s = np.linspace(0, L.L, 50); p, n = L.at(s, np.full(50, t)); K.tube(ms, M['leather'], p - n * .0025, .0036, k=10, step=.003)
        for f in (.10, .30, .5, .70): K.stitches(ms, lace, K.Lame(np.stack([L.at(f * L.L + d, np.linspace(.004, L.H - .004, 12))[0] for d in (-.006, 0, .006)], 1), rows=6, res=.004), t=.006, step=.0085, slant=.005, w=.0042)
        # toggle + cord loop down to the chest plate
        pt, nt = L.at(L.L - .022, L.H / 2); X = nz(np.array([1., 0, 0])); tl = np.linspace(-1, 1, 9)
        K.cord(ms, M['cord'], np.array([pt + nt * .0075 + X * a * .017 + [0, 0, -.004 * a * a] for a in tl]), .0048, 1, k=10, taper=[.35, .9, 1, 1.05, 1, .9, .35]) if False else K.tube(ms, M['iron'] if isB else M['gold'], np.array([pt + nt * .0075 + X * a * .017 for a in tl]), .0042, k=12, wear=.5)
        s0 = (.5 + q * .5 * .64) * F[0].L; pc, nc = F[0].at(np.array([s0 - .009, s0 + .009]), np.array([.026, .026]))
        for j in (0, 1): sx = 2 * j - 1; K.cord(ms, M['cord'], np.array([pt + nt * .012 + X * sx * .002 + [0, 0, .004], pt + nt * .010 + X * sx * .008 - [0, 0, .008], (pt + pc[j]) / 2 + nc[j] * .012 + X * sx * .009, pc[j] + nc[j] * .006, pc[j] + nc[j] * .002 - [0, 0, .006], pc[j] - nc[j] * .004 - [0, 0, .008]]), .0029, 3)
        bow(ms, M['cord'], pt + nt * .013 - np.array([0, 0, .012]), [1, 0, 0], [0, -.5, .85], nt, .019, .0021, 1.4)
    # brigandine: hexagon plates quilted into cloth
    def hexcloth(m, P, size=.0125, thick=.004, hgt=.0022, st=True):
        n, mm = P.shape[:2]; du = np.linalg.norm(np.gradient(P, axis=0), axis=-1); s = np.cumsum(du, 0); s = s - s[:1]; t = np.cumsum(np.linalg.norm(np.gradient(P, axis=1), axis=-1), 1)
        rx, ry = size, size * .866; best = np.full(s.shape, 9.); cx = cy = 0
        for o in (0, .5):
            y = (np.round(t / (2 * ry) - o) + o) * 2 * ry; x = np.round(s / rx - o) + o; dx = np.abs(s - x * rx); dy = np.abs(t - y); d = np.maximum(dx, dx * .5 + dy * .866); best = np.minimum(best, d)
        N = K._normals(P); e = best / (size / 2); bmp = sst(1.02, .72, e); Q = P + N * (bmp * hgt + .0005 * wob(s * 60 + t * 90, 2))[..., None]; W = np.zeros(s.shape); K.solid(m, M['cloth'], Q, thick, K._normals(Q), W, .4, uv=np.stack([s, t], -1))
        if st:
            for o in (0, .5):
                for a in np.arange(o, s.max() / rx, 1):
                    for b in np.arange(o, t.max() / (2 * ry), 1):
                        d = (s - a * rx) ** 2 + (t - b * 2 * ry) ** 2; i, j = np.unravel_index(np.argmin(d), d.shape)
                        if d[i, j] > 4e-6 or min(i, n - 1 - i) < 5 or min(j, mm - 1 - j) < 3: continue
                        p, nn = Q[i, j], N[i, j]; ax = nz(np.cross(nn, [0, 0, 1.])); up = np.cross(ax, nn)
                        for g in (-1, 1): e_ = ax * .0024 + up * .0024 * g; K.cord(m, M['cord'], np.array([p - e_ - nn * .001, p - e_ * .5 + nn * .0008, p + e_ * .5 + nn * .0008, p + e_ - nn * .001]), .0007, 2, k=4, step=.0013)
    th = np.linspace(rad(42), rad(318), 190); v = np.linspace(0, 1, 20); bk = .5 - .5 * np.cos(th)       # 1 at the back
    zb = 1.455 + .040 * bk; rx = .088 + .010 * (1 - v)[None] * 0; hh = .030 + .010 * bk
    P = np.stack([(.092 + .010 * v[None]) * np.sin(th)[:, None], -.012 - (.088 + .012 * v[None]) * np.cos(th)[:, None], zb[:, None] + hh[:, None] * (1 - v)[None]], -1); P[..., :2] = P[..., :2] * 1
    P[..., 0] = np.sin(th)[:, None] * (.098 - .004 * v[None]); P[..., 1] = -.012 - np.cos(th)[:, None] * (.094 - .003 * v[None])
    hexcloth(ms, P); 
    for e_ in (P[:, 0], P[:, -1], P[0], P[-1]): K.tube(ms, M['leather'], e_ - 0 * e_, .0032, k=10, step=.003)
    for q in (-1, 1):                                                     # kohire
        a = np.linspace(0, 1, 90); b = np.linspace(0, 1, 40); y = .062 - a * .125; x = .128 + b[None] * (.052 * np.sin(np.pi * (a * .9 + .05)) ** .6)[:, None]; zt = np.array([[tree(q * xx, yy) for xx in (.13, .15, .17)] for yy in np.linspace(.062, -.063, 9)]); zt = np.where(zt < 1.3, 1.42, zt)
        zf = np.stack([np.interp(a, np.linspace(0, 1, 9), zt[:, k]) for k in range(3)], 1); z = np.stack([np.interp(x[i], (.13, .15, .17), zf[i]) for i in range(90)]) + .020; z = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 8, 'edge'), np.ones(17) / 17, 'valid'), 0, z)
        P = np.stack([q * x, np.repeat(y[:, None], 40, 1), z], -1); P = P if K._normals(P)[45, 20, 2] > 0 else P[::-1]; hexcloth(ms, P); rim = np.vstack([P[:, 0], P[-1], P[:, -1][::-1], P[0][::-1]])[::3]; K.tube(ms, M['leather'], rim, .003, k=10, step=.003)
    objs.append(ms.object(T + 'straps', C, bone='chest'))
    # -------------------------------------------------- agemaki: ring and big silk bow on the back
    L = Bk[1]; pr, nr = L.at(L.L / 2, .026); mr = K.MB(); th = np.linspace(0, 2 * np.pi, 25); ringc = pr + nr * .006 + np.array([0, 0, -.016])
    K.tube(mr, tr, np.array([ringc + [np.cos(a) * .0135, 0, np.sin(a) * .0135] for a in th]), .0026, k=10, wear=.5); K.tube(mr, tr, np.array([pr + nr * (.001 + .010 * np.sin(a)) + [0, 0, -.005 * np.cos(a)] for a in np.linspace(-.3, 3.4, 8)]), .0028, k=10)
    for rr, hh in ((.016, .0012),):
        a = np.arange(16) / 16 * 2 * np.pi; g = [pr + nr * d + np.stack([np.cos(a) * r_, 0 * a, np.sin(a) * r_], -1) for r_, d in ((rr, -.0005), (rr * .97, .0016), (rr * .6, .0024), (rr * .1, .0028))]; mr.grid(np.array(g), tr, None, .4, .3, close=True)
    objs.append(mr.object(T + 'ring', C, bone='chest'))
    ma = K.MB(); c0 = ringc + np.array([0, .004, -.012]); X, Y, N = np.array([1., 0, 0]), np.array([0, 0, 1.]), np.array([0, 1., 0]); s = .088; rc = .0046
    g = lambda L_, s=s: np.array([c0 + s * (a * X + b * Y + d * .62 * N) for a, b, d in L_]); g_ = g; ck = -.55                                     # knot centre below ring
    for q, dd in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        o = q * .055; g0 = g; g = lambda L_, s=s, dd=dd: g_(L_) + (Y * .9 + N * .35 * dd) * rc * dd
        K.cord(ma, M['cord'], g([(q * .05, .12, .0), (q * .08, -.05, .16), (q * .10, -.32, .22), (q * .14, ck + .12, .20), (-q * .12, ck - .05, .30 + o), (-q * .10, ck - .20, .24), (q * .05, ck - .17, .12)]), rc, 3, sm=3)
        K.cord(ma, M['cord'], g([(0, ck + .02, .16), (q * .30, ck + .18, .22 + o), (q * .85, ck + .34 - .05 * q, .17), (q * 1.22, ck + .10, .10), (q * 1.05, ck - .25, .08), (q * .50, ck - .16, .15), (0, ck - .06, .22)]), rc, 3, sm=3)
        K.cord(ma, M['cord'], g([(q * .02, ck, .24), (q * .10, ck - .28, .22), (q * .20, ck - .8, .12), (q * .26 + .03, ck - 1.5, .08), (q * .22, ck - 2.05 - .08 * q, .07)]), rc, 3, sm=3)
        if dd > 0: K.tassel(ma, M['cord'], g_([(q * .22, ck - 2.03 - .08 * q, .07)])[0], .10, .0125, seed=q + 3, n=88)
    for d, tt in ((.0, 0), (.0, 1)):
        a = np.linspace(0, 2 * np.pi, 12); K.cord(ma, M['cord'], np.array([c0 + s * (np.array([0, 0, 0]) + ck * Y + .15 * N) + (X * np.cos(x) * (.15 if tt else .10) + Y * np.sin(x) * (.10 if tt else .16)) * s + N * .004 * np.cos(2 * x + tt * 1.57) for x in a]), rc * .95, 3, sm=2)
    objs.append(ma.object(T + 'agemaki', C, bone='chest', pivot=ringc))
    # -------------------------------------------------- kusazuri
    zk = np.array([.62, .70, .78, .86, .94, 1.0]); ka = lambda z: np.interp(z, zk, [.262, .254, .243, .228, .208, .190]); kf = lambda z: np.interp(z, zk, [.236, .230, .220, .206, .188, .172]); kb = lambda z: np.interp(z, zk, [.200, .192, .180, .162, .136, .112])
    def KP(th, z): s_, c_ = np.sin(th), np.cos(th); return np.stack([ka(z) * s_, -np.where(c_ > 0, kf(z), kb(z)) * c_ + 0 * z, z + 0 * th], -1)
    q_ = np.linspace(0, 2 * np.pi, 721); ar = np.r_[0, np.cumsum(np.linalg.norm(np.diff(KP(q_, .90), axis=0), axis=1))]; angs = np.interp(np.arange(7) / 7 * ar[-1], ar, q_)
    per = [F[-1], Bk[-1]]; nk = 0
    for k, th in enumerate(angs):
        mk = K.MB(); tn = nz(KP(th + .01, .9) - KP(th - .01, .9)); tn[2] = 0; dn = np.cross(tn, [0, 0, 1.]); rows = []; tw = R.normal(0, .032); lean = R.normal(0, .018); sag = R.normal(0, .005)
        for i in range(5):
            zt = .962 - .0475 * i + sag; hh = .061 if i < 4 else .066; v = np.linspace(0, 1, 6); z = zt - v * hh; w = ar[-1] / 14 * .955 - .004 + .0175 * (.962 - z) / .25; u = np.linspace(-1, 1, 24); cv = 1 / (2 * .21)
            x = u[:, None] * w[None]; bow_ = .004 * u[:, None] ** 2 + .0016 * wob(u, i + k * 5 + 50 * isB, 1.6)[:, None] + x * R.normal(0, .010); c = KP(th, z)[None]; P = c + tn * x[..., None] - dn * (cv * x ** 2)[..., None] + dn * (.0062 * (1 - v))[None, :, None]; P[..., 2] += (bow_ + x * tw)
            P = P + tn * ((.962 - z) * lean)[None, :, None] * 4 * .3
            if i == 4: P[..., 2] += (.010 * sst(.72, 1., np.abs(u))[:, None] ** 1.6 * v[None])
            rows.append(K.Lame(P, seed=100 + k * 7 + i + 50 * isB, **kw)); rows[-1].add(mk, lac, back=False)
        for i in range(4):
            if isB: K.lace_kebiki(mk, lace, rows[i], rows[i + 1], step=.0086, t_out=.36, seed=k * 9 + i, slack=.002, res=.0029)
            else: K.lace_sugake(mk, lace, rows[i], rows[i + 1], w=.0084, h=.0019, gap=.0098, cols= [.085, .36, .64, .915], t_out=.36, seed=k * 9 + i, slack=.0028, broken=.05, step=.0015, k=8)
        if isB:
            for sl in (.007, -.007): K.stitches(mk, lace, rows[4], t=.040, step=.0125, slant=sl, seed=k)
        for L in rows[:1]: K.stitches(mk, lace, L, t=.0085, step=.0086, slant=.003, seed=k)
        s_ = np.linspace(0, rows[4].L, 40); p, n = rows[4].at(s_, np.full(40, rows[4].H)); K.tube(mk, tr if not isB else M['leather'], np.vstack([edge(rows[4], -1, 5)[1:], p - n * .001, edge(rows[4], 1, 5)[::-1][:-1]]), .0019, k=8, step=.0025, wear=.6)
        # yurugi-ito: long lacing up to the do
        L0 = rows[0]; n = 13
        for j in range(n):
            f = (j + .5) / n; p1, n1 = L0.at(.004 + f * (L0.L - .008), .003); a = np.arctan2(p1[0] / .18, -p1[1] / (.165 if p1[1] < 0 else .105)); a = th + (a - th + np.pi) % (2 * np.pi) - np.pi; a = th + (a - th) * .97
            p0 = offs(S(np.array(a), np.array(1.044)), .0055); o0 = out(p0); d = p1 - p0; bl = R.normal(0, .0035); q = np.array([p0 - o0 * .006 + [0, 0, .004], p0 + o0 * .001, p0 + d * .3 + o0 * (.004 + abs(bl)), p0 + d * .7 + o0 * (.003 + abs(bl)) + tn * bl, p1 - n1 * .003 + [0, 0, .004], p1 - n1 * .005 - [0, 0, .003]])
            if R.rand() < .035: q = q[:4]; K.fray(mk, lace, q[-1], (0, 0, -1), 16, .02)
            K.braid(mk, lace, q, np.repeat(o0[None], len(q), 0), .0080, .0017, step=.0032, k=6, relief=.6, sm=1)
        nk += mk.faces(); objs.append(mk.object(T + 'kusazuri_%d' % k, C, bone='pelvis', pivot=KP(th, np.array(1.035))))
    # -------------------------------------------------- waist sash: four crossing windings of soaked hemp, square knot, two heavy ends
    mw = K.MB(); clm = K.cloth(suit, 'KIT_sash_' + suit, (.0150, .0140, .0130) if not isB else (.0190, .0145, .0115)); clm['wet'] = 'cloth'
    qa = np.linspace(0, 2 * np.pi, 2001); arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S(qa, 1.06 + 0 * qa), axis=0), axis=1))]; thw = np.interp(np.linspace(0, arc[-1], 210), arc, qa); L_ = arc[-1]; sa = np.linspace(0, 2 * np.pi, 210)
    for k, (zc_, wid, off, am, ph) in enumerate(((1.076, .030, .0068, .004, .3), (1.040, .031, .0062, .005, 2.1), (1.060, .036, .0084, .008, 4.0), (1.049, .027, .0112, .009, 5.3))):
        v = np.linspace(0, 1, 21); A, V_ = np.meshgrid(sa, v, indexing='ij'); per_ = lambda *t: sum(a * np.sin(n * A + m * V_ + R0[int(n * 7 + m) % 97]) for n, m, a in t); R0 = R.uniform(0, 6.28, 97)
        d = per_((1, 0, .22), (2, 1, .16), (5, 2, .10), (9, 1, .05)); warp = V_ + .16 * d; nf_ = 3.2 + .4 * k
        fo = np.abs(np.sin(np.pi * (warp * nf_ + .3 * k))) ** .5 * (.75 + .35 * per_((3, 4, .6), (7, 5, .4))); pf = np.clip(np.minimum(V_, 1 - V_) / .09, 0, 1) ** .5
        z = zc_ + am * np.sin(A + ph) + .0025 * np.sin(2 * A + ph * 2) + (.5 - V_) * (wid * (1 + .10 * per_((2, 0, 1.), (5, 0, .5)))); P = offs(S(thw[:, None], z), off + pf * (.0022 + .0052 * fo) + .0005 * per_((31, 9, 1.), (47, 5, .8))); P[-1] = P[0]
        K.solid(mw, clm, P, .0026, None, None, .2 + .2 * k, closed=True, back=False, uv=np.stack([A / 6.283 * L_, V_ * wid * 1.6], -1))
    ck_ = offs(S(rad(24), np.array(1.054)), .0215); nn = out(ck_); X = nz(np.cross([0, 0, 1.], nn)); Y = np.array([0, 0, 1.])
    def strip(m, path, side, w, seed, th_=.0024, n=52, folds=1., pleats=2.6, rag=0., nq=40):
        """bunched wet cloth: pleats really overlap (sideways shift), folds run along the strip"""
        c = K.resample(K.smooth(path, .004, 3), n=n); l = np.linspace(0, 1, n)[:, None]; side = np.broadcast_to(side, c.shape); q = np.linspace(-1, 1, nq)[None]; T1 = nz(np.gradient(c, axis=0)); sd = nz(side - T1 * (side * T1).sum(1, keepdims=True)); nr_ = np.cross(sd, T1)
        wv = np.interp(l[:, 0], np.linspace(0, 1, len(w)), w)[:, None]; am = np.interp(l[:, 0], [0, .12, 1], [.0035, .0062, .0072])[:, None] * folds; rs = np.random.RandomState(seed); a = rs.uniform(0, 6.28, 6)
        ph = np.pi * pleats * q + a[0] + .9 * np.sin(q * 1.9 + a[1] + 1.4 * l) + .5 * np.sin(l * 3.1 + a[2] + q); f = am * (np.sin(ph) + .28 * np.sin(2 * ph + a[3] + l * 3)) + .0007 * np.sin(l * 19 + q * 5 + a[4]) * np.sin(q * 4 + l * 7 + a[5]); lat = -am * 1.25 * np.sin(2 * ph) * .55
        dn_ = rag * sst(.82, 1., l) * (.5 * np.sin(q * 9 + a[1]) + .35 * np.sin(q * 23 + a[2]) + .25 * np.sin(q * 51 + a[3])); P = c[:, None] + sd[:, None] * (q * wv * (1 + .06 * np.sin(l * 9 + a[4])) + lat)[..., None] + nr_[:, None] * f[..., None] + T1[:, None] * (dn_ + 0 * q)[..., None]
        K.solid(m, clm, P, th_, None, None, .5, uv=np.stack([np.repeat(l * .3, nq, 1), np.repeat(q * wv.mean() * 1.8, n, 0)], -1))
        if rag:
            for i in rs.randint(2, nq - 2, 26): K.fray(m, clm, P[-1, i], T1[-1], 2, .016, r=.0002, spread=.35)
    g = lambda L_: np.array([ck_ + a * X + b * Y + d * nn for a, b, d in L_])
    # two strands cross and bulge, a tight band wraps over them, wet ears droop
    strip(mw, g([(-.060, .010, -.016), (-.036, .010, -.002), (-.012, .004, .007), (.012, -.006, .006), (.032, -.014, -.004), (.052, -.013, -.018)]), Y, [.016, .014, .0105, .0105, .014, .016], 11, folds=.75, pleats=2.)
    strip(mw, g([(.060, .012, -.017), (.036, .012, -.002), (.012, .006, .009), (-.012, -.005, .010), (-.030, -.014, .002), (-.040, -.030, .002)]), Y, [.015, .013, .0105, .0100, .012, .013], 12, folds=.75, pleats=2.)
    a = np.linspace(-.35, 2 * np.pi - .35, 13); strip(mw, np.array([ck_ + (Y * .97 + X * .22) * np.cos(x) * .0205 + nn * (np.sin(x) * .0145 + .004) + X * .004 * np.sin(x) for x in a]), nz(X - .22 * Y), [.0125, .0115, .012, .0125], 13, folds=.42, pleats=1.7)
    strip(mw, g([(-.004, .004, .004), (-.024, .006, .010), (-.046, -.004, .010), (-.062, -.020, .013), (-.062, -.021, .021), (-.046, -.004, .025), (-.024, .007, .021), (-.004, .004, .010)]), Y + X * .35, [.0075, .0125, .0165, .0175, .0175, .0165, .0125, .0075], 14, folds=.6, pleats=1.9, n=64)      # a flat, drooping bow ear, folded over
    objs.append(mw.object(T + 'sash', C, weights=Wt))
    for j, (dx, ln) in enumerate(((-.017, .19), (.013, .245))):
        mt = K.MB(); strip(mt, g([(dx * .3, .0, .008), (dx * .7, -.018, .017), (dx * 1.1, -.045, .018), (dx * 1.5 - .003, -.095, .022), (dx * 1.8 + .004, -ln * .75, .031), (dx * 1.9, -ln, .036)]), nz(X + .25 * (1 - 2 * j) * nn), [.0085, .0125, .017, .0205, .023, .025], 25 + j, n=80, folds=1.0, pleats=2.2 + .3 * j, rag=.007)
        objs.append(mt.object(T + 'sash_end_%d' % j, C, bone='pelvis', pivot=ck_))
    print('TRIS', suit, sum(sum(p.loop_total - 2 for p in o.data.polygons) for o in objs)); print('BUILT', suit, 'do', nf, 'straps', ms.faces(), 'agemaki', ma.faces(), 'kusazuri', nk, 'sash', mw.faces(), 'objects', len(objs), '%.1fs' % (time.time() - t0)); return C

if __name__ == '__main__':
    if "--view" not in sys.argv: reset(); build('A'); build('B'); publish('CUIRASS')
