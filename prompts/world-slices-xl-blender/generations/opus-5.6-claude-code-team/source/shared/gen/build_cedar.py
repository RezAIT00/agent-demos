"""Japanese cedar and bamboo -> shared/jp_trees.blend"""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
from a2lib import *
import wscommon as ws
from veg_mats import *
from build_broadleaf import coll, emit, report, join
from plants import blades
def tube(pts, r, n=8, vs=1.):
    b = Build(); b.tube(pts, r, n); return np.vstack(b.V), np.vstack(b.Q), np.vstack(b.UV)
def assemble(tr, lv, lt, lr, ld):
    nb = len(tr[0]); return dict(co=np.vstack([tr[0], lv]), q=tr[1], t=lt + nb, uv=np.vstack([tr[2], np.zeros((len(lv), 2))]), lt=np.r_[np.zeros(nb), lr], ld=np.r_[np.zeros(nb), ld])
def cedar(seed, h, lod):
    rng = np.random.default_rng(seed); r0 = h * .0165; z = np.linspace(0, h, 14); lean = np.cumsum(rng.normal(0, .035, (14, 2)), 0) * h / 14 * .5; T = np.c_[lean, z]; tr = tube(T, np.maximum(r0 * (1 - z / h) ** .8 * (1 + .5 * np.exp(-z / .6)), .015), [10, 6, 4][lod])
    nb = [330, 150, 62][lod]; ns = [15, 9, 6][lod]; sz = [.46, .70, 1.10][lod]; t = 1 - (1 - np.linspace(.17, .995, nb)) ** 1.0; zb = t * h; ph = np.arange(nb) * 2.39996 + rng.normal(0, .3, nb); prof = (1 - t) ** .78 * np.clip((t - .10) / .16, .35, 1); L = h * .178 * prof * rng.uniform(.68, 1.18, nb) + .25
    u = (np.arange(ns) + .7) / ns; U = np.repeat(u[None], nb, 0); d = np.stack([np.cos(ph), np.sin(ph)], 1); up = np.interp(t, [.1, .5, 1.], [-.32, -.02, .75]); R = U * L[:, None]; Z = zb[:, None] + R * up[:, None] - .10 * R ** 1.6 + .055 * R ** 2.0
    bx = np.interp(zb, z, T[:, 0]), np.interp(zb, z, T[:, 1]); P = np.stack([bx[0][:, None] + d[:, :1] * R, bx[1][:, None] + d[:, 1:] * R, Z], -1).reshape(-1, 3); D3 = np.repeat(np.c_[d, up], ns, 0); m = len(P); k = 3 if lod == 0 else 2
    P = np.repeat(P, k, 0) + rng.normal(0, .10 * sz + .05, (m * k, 3)); D3 = np.repeat(D3, k, 0); s = np.stack([-D3[:, 1], D3[:, 0], D3[:, 0] * 0], 1); a = rng.uniform(-1.15, 1.15, m * k); ax = D3 * np.cos(a)[:, None] + s * np.sin(a)[:, None] + np.array([0, 0, 1.]) * rng.uniform(-.55, .30, m * k)[:, None]; ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    q = rng.normal(size=(m * k, 3)) * .5 + np.array([0, 0, 1.]); sd = np.cross(ax, q); sd /= np.linalg.norm(sd, axis=1, keepdims=True); l = sz * rng.uniform(.6, 1.25, m * k)[:, None] * (.55 + .45 * np.repeat(np.repeat(prof, ns), k)[:, None]); w = l * .30; dn = np.array([0, 0, -1.])
    v = np.stack([P, P + ax * l * .45 + sd * w + dn * l * .06, P + ax * l + dn * l * .22, P + ax * l * .45 - sd * w + dn * l * .06], 1); f = np.array([[0, 1, 2], [0, 2, 3]]); return assemble(tr, v.reshape(-1, 3), (np.arange(m * k)[:, None, None] * 4 + f).reshape(-1, 3), np.repeat(rng.random(m * k), 4), np.repeat(np.repeat(U.ravel(), k), 4))
def bamboo(seed, n, rad, lod):
    rng = np.random.default_rng(seed); parts = []; V, F, LR, LD = [], [], [], []; b = Build(); o = 0
    for i in range(n):
        a, r = rng.random() * 6.28, rad * rng.random() ** .5; x, y = r * math.cos(a), r * math.sin(a); h = rng.uniform(9, 14); la = rng.random() * 6.28; ln = rng.uniform(.03, .10) * h; t = np.linspace(0, 1, 9); C_ = np.c_[x + math.cos(la) * ln * t ** 2.6 * 1.6, y + math.sin(la) * ln * t ** 2.6 * 1.6, h * (t - .05 * t ** 4)]; b.tube(C_, .048 * (1 - t) ** .5 + .006, 6 if lod == 0 else 4, rnd=rng.random())
        m = [330, 120][lod]; tt = rng.uniform(.38, 1., m) ** .8; p = np.stack([np.interp(tt, t, C_[:, k]) for k in range(3)], 1); aa = rng.random(m) * 6.28; rr = 1.05 * np.sin(np.clip((tt - .3) / .72, 0, 1) * 2.7) * rng.random(m) ** .6; p = p + np.stack([np.cos(aa) * rr, np.sin(aa) * rr, -.25 * rr], 1); ax = np.stack([np.cos(aa), np.sin(aa), rng.uniform(-1.3, .0, m)], 1); ax /= np.linalg.norm(ax, axis=1, keepdims=True); sd = np.cross(ax, rng.normal(size=(m, 3))); sd /= np.linalg.norm(sd, axis=1, keepdims=True); l = [.24, .42][lod] * rng.uniform(.7, 1.3, m)[:, None]; w = l * .13 * [1, 1.6][lod]
        V.append(np.stack([p, p + ax * l * .4 + sd * w, p + ax * l, p + ax * l * .4 - sd * w], 1).reshape(-1, 3)); F.append((np.arange(m)[:, None, None] * 4 + np.array([[0, 1, 2], [0, 2, 3]])).reshape(-1, 3) + o); o += m * 4; LR.append(np.repeat(rng.random(m), 4)); LD.append(np.repeat(tt, 4))
    return assemble((np.vstack(b.V), np.vstack(b.Q), np.vstack(b.UV)), np.vstack(V), np.vstack(F), np.concatenate(LR), np.concatenate(LD))
if __name__ == "__main__":
    ws.fresh(); rng = np.random.default_rng(2); mats = [bark("A2_bark_cedar", "japanese_cedar_bark", 1., (.62, .48, .40), .35), leaf("A2_leaf_cedar", (.016, .034, .013), (.052, .082, .026), (.09, .14, .03), hue=.02, rough=.5, tr=.22), leaf("A2_leaf_cedar_dark", (.012, .027, .014), (.040, .066, .028), (.07, .11, .03), hue=.02, rough=.5, tr=.2)]; names = []; D = {}
    for nm, h, sd in (("A", 23., 1), ("B", 18., 5), ("C", 12.5, 9)):
        for lod, tag in enumerate(("HERO", "MID", "FAR")): d = cedar(sd, h, lod); c = coll(f"TREE_cedar_{nm}_{tag}"); emit(c.name, d, mats, c); names.append(c.name); D[nm] = (d, h * .165)
    for cn, n, rad, sd in (("TREE_CLUMP_CEDAR_A", 17, 13, 1), ("TREE_CLUMP_CEDAR_B", 21, 13.5, 2), ("TREE_CLUMP_CEDAR_C", 15, 12, 3)):
        r2 = np.random.default_rng(sd); P, parts = [], []
        for _ in range(5000):
            if len(parts) >= n: break
            k = r2.choice(["A", "B", "C"], p=[.4, .4, .2]); a, r = r2.random() * 6.28, rad * r2.random() ** .5; x, y, s = r * math.cos(a), r * math.sin(a), r2.uniform(.72, 1.12); cr = D[k][1] * s
            if all(math.hypot(x - p[0], y - p[1]) > .62 * (cr + p[2]) for p in P): P.append((x, y, cr)); parts.append((D[k][0], x, y, r2.random() * 6.28, s, 0))
        emit(cn, join(parts, r2), mats, coll(cn)); names.append(cn)
    g = mat("A2_bamboo_culm"); z = g.obj().z; r = g.attr("rnd"); nd = (z / .34).frac(); c = g.mix(g.mix((.105, .165, .040), (.21, .22, .07), r), (.035, .05, .02), nd.lt(.07) * .8); c = g.mix(c, (.38, .38, .26), (nd - .11).abs().lt(.03) * .5); g.out(g.bsdf(c, .38)); bm = [g.m, leaf("A2_leaf_bamboo", (.045, .075, .016), (.13, .18, .036), (.26, .33, .05), tr=.42)]
    for i, (n, tag) in enumerate(((22, "HERO"), (24, "MID"))): c = coll(f"BAMBOO_CLUMP_{tag}"); emit(c.name, bamboo(4 + i, n, 3.4, i), bm, c); names.append(c.name)
    report(names); ws.save("shared/jp_trees.blend")
