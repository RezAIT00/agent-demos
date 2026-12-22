"""Garment patterns on the rest body (armature space, metres): jeans (4 panels), sweatshirt torso and sleeves. Regular grids, seams on grid lines, UV in metres. -> patterns.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np, scipy.sparse as sp; from scipy.spatial import cKDTree; from body import Body; import rigdef, time
HERE = os.path.dirname(os.path.abspath(__file__)); t0 = time.time(); b = Body(1); J = b.J; S = np.array([0, 0, rigdef.SOLE]); BV = b.v + S; jt = b.t0 + S; BF = b.f; O = {}
def nrm(v, f):
    q = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(q, f[:, k], a)
    return q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-15)
def subdiv(v, f, W):
    e = np.sort(np.concatenate((f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]])), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); n = len(v); m = inv.reshape(3, -1) + n; v2 = np.concatenate((v, v[u].mean(1))); W2 = sp.vstack((W, (W[u[:, 0]] + W[u[:, 1]]) * .5)).tocsr(); a, b_, c = f.T; return v2, np.concatenate((np.stack((a, m[0], m[2]), 1), np.stack((b_, m[1], m[0]), 1), np.stack((c, m[2], m[1]), 1), m.T)), W2
si, sw = b.m.si, b.m.sw; BW = sp.csr_matrix((sw.ravel(), (np.repeat(np.arange(len(BV)), si.shape[1]), si.ravel())), shape=(len(BV), 127)); BW.sum_duplicates()
armj = [i for i, n in enumerate(b.names) if n[2:].startswith(("lowarm", "wrist", "thumb", "index", "middle", "ring", "pinky"))]; uparm = [i for i, n in enumerate(b.names) if n[2:].startswith("uparm")]; legj = [i for i, n in enumerate(b.names) if n[2:].startswith(("upleg", "lowleg", "foot", "talo", "subt", "trans", "ball")) or n in ("root", "c_spine0")]; headj = [i for i, n in enumerate(b.names) if n.startswith(("c_head", "c_neck", "c_jaw", "l_eye", "r_eye", "c_t", "c_teeth"))]
def sub(joints, th=.5):
    k = np.asarray(BW[:, joints].sum(1)).ravel() > th; f = BF[k[BF].all(1)]; u, i = np.unique(f, return_inverse=True); v, f, W = BV[u], i.reshape(-1, 3), BW[u]
    v, f, W = subdiv(v, f, W); v, f, W = subdiv(v, f, W); return v, f, W, nrm(v, f), cKDTree(v)
def push(x, B, d):   # keep every point at least d outside the body
    dd, i = B[4].query(x, k=4); w = 1 / (dd + 1e-4); w /= w.sum(1, keepdims=True); s = (np.einsum("nkj,nkj->nk", x[:, None] - B[0][i], B[3][i]) * w).sum(1); n = (B[3][i] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True); return x + n * np.maximum(0, d - s)[:, None], s
def lap(nv, q):
    e = np.unique(np.sort(np.concatenate((q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]])), 1), axis=0); A = sp.coo_matrix((np.ones(len(e)), e.T), shape=(nv, nv)); A = (A + A.T).tocsr(); return sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A, e
def weights(x, B, extra=None):   # smooth skin weights from the body
    dd, i = B[4].query(x, k=6); w = 1 / (dd + 2e-3) ** 2; w /= w.sum(1, keepdims=True); r = np.repeat(np.arange(len(x)), 6); return (sp.csr_matrix((w.ravel(), (r, i.ravel())), shape=(len(x), len(B[0]))) @ B[2]).tocsr()
def fair(x, L, B, d, fix, n, zlock=None):
    for it in range(n):
        y = L @ x; y = x + .6 * (y - x); y, s = push(y, B, d); 
        if fix is not None: y = fix(y)
        x = y
    return x
# ------------------------------------------------------------------ jeans
legonly = [i for i in legj if not b.names[i][2:].startswith(('foot', 'talo', 'subt', 'trans', 'ball'))]; B = sub(legonly, .8); zc, zw, zh, h = .835, 1.050, .045, .0112; NC = 23; ic = int(round((zw - zc) / h)); NR = ic + int(round((zc - zh) / h)); ids = -np.ones((2, 2, NR + 1, NC + 1), int); nv = 0   # side(0 right,1 left), panel(0 front,1 back), row, col
for s in (0, 1):
    for p in (0, 1):
        for i in range(NR + 1):
            for j in range(NC + 1):
                if p == 1 and j == 0: ids[s, p, i, j] = ids[s, 0, i, 0]; continue
                if j == NC and i > ic and p == 1: ids[s, p, i, j] = ids[s, 0, i, NC]; continue
                if j == NC and i <= ic and s == 1: ids[s, p, i, j] = ids[0, p, i, NC]; continue
                if j == NC and i == ic and p == 1: ids[s, p, i, j] = ids[0, 0, ic, NC]; continue
                ids[s, p, i, j] = nv; nv += 1
hip, knee, ank = jt[J["r_upleg"]], jt[J["r_lowleg"]], jt[J["r_foot"]]
def legc(z): return np.array([np.interp(z, [ank[2], knee[2], .74, zc], [ank[0], knee[0] + .008, .115, .100]), np.interp(z, [ank[2], .25, knee[2], .74, zc], [ank[1] + .005, -.066, -.045, -.006, .01])])
x = np.zeros((nv, 3)); d = np.zeros(nv); rows = np.zeros(nv); cols_ = np.zeros(nv)
for s in (0, 1):
    for p in (0, 1):
        for i in range(NR + 1):
            zs = zw - (zw - zc) * i / ic if i <= ic else zc - (zc - zh) * (i - ic) / (NR - ic)
            for j in range(NC + 1):
                q = ids[s, p, i, j]; th = np.pi * j / NC * (1 if p == 0 else -1); c = legc(min(zs, zc)); rx, ry = (.10, .11) if zs > .6 else (.075, .085); leg = np.array([c[0] + rx * np.cos(th), c[1] + ry * np.sin(th), zs])
                ph = np.pi / 2 * j / NC * (1 if p == 0 else -1); yf, yb = np.interp(zs, [zc, .87, .93, 1.05], [.02, .075, .118, .135]), np.interp(zs, [zc, .87, .93, 1.05], [.016, -.03, -.10, -.12]); ytop = yf if p == 0 else yb; pel = np.array([.195 * np.cos(ph), (ytop * abs(np.sin(ph)) if True else 0), zs]); w = np.clip((i - (ic - 9)) / 9, 0, 1); w = w * w * (3 - 2 * w); X = pel * (1 - w) + leg * w if i <= ic else leg
                if i == ic and j == NC: X = np.array([0, .018, zc - .012])
                X = X * np.array([1 if s == 0 else -1, 1, 1]); x[q] = X; rows[q] = i; z_ = zs; d[q] = np.interp(z_, [.03, .10, .25, .45, .55, .75, .85, .95, 1.05], [.030, .026, .019, .016, .015, .012, .009, .008, .004])
quads = []
for s in (0, 1):
    for p in (0, 1):
        g = ids[s, p]; q = np.stack((g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]), -1).reshape(-1, 4); flip = (s == 0) == (p == 0); quads.append(q if flip else q[:, ::-1])
Q = np.concatenate(quads); L, e = lap(nv, Q); mid = np.unique(np.concatenate((ids[0, 0, :ic + 1, NC], ids[0, 1, :ic + 1, NC]))); z0 = x[:, 2].copy(); rowz = np.array([zw - (zw - zc) * i / ic if i <= ic else zc - (zc - zh) * (i - ic) / (NR - ic) for i in range(NR + 1)])
def fx(y):
    y[mid, 0] = 0; top = rows == 0; y[top, 2] = z0[top] - .012 * np.clip((y[top, 1] + .0) / .13, -1, 1) ; bot = rows == NR; y[bot, 2] = z0[bot]; k = rows > ic + 12; y[k, 2] = rowz[rows[k].astype(int)]; mr = np.empty(nv, int); return y
mi = np.zeros(nv, int); LOW = NR - int(round((.135 - zh) / h))
for p in (0, 1): mi[ids[0, p]] = ids[1, p]; mi[ids[1, p]] = ids[0, p]
def low(y):
    for s in (0, 1):
        for p in (0, 1):
            g = ids[s, p]; r0 = y[g[LOW]]; c = np.concatenate([y[ids[s, a, LOW]] for a in (0, 1)]).mean(0); 
            for i in range(LOW + 1, NR + 1): t = (i - LOW) / (NR - LOW); R = r0 - c; y[g[i]] = c + R * (1 + .10 * t) + np.array([.004 * t * (1 if s == 0 else -1), .012 * t, 0]); y[g[i], 2] = rowz[i]
    return y
def fixj(y): y = fx(y); y = .5 * (y + y[mi] * np.array([-1, 1, 1])); return low(y)
x = fair(x, L, B, d, fixj, 260)
def straight(x):   # legs hang straight: bring each ring to a smooth target girth
    y = x.copy(); k0 = ic + 3
    for s in (0, 1):
        for i in range(k0, NR + 1):
            g = np.concatenate((ids[s, 0, i], ids[s, 1, i, 1:NC])); c = x[g].mean(0); per = sum(np.linalg.norm(np.diff(x[ids[s, p, i]], axis=0), axis=1).sum() for p in (0, 1)); want = np.interp(rowz[i], [.045, .20, .53, .70, .80], [.445, .455, .490, .570, .635]); t = min(1, (i - k0) / 8); k = 1 + t * (max(want / per, 1) - 1); y[g, :2] = c[:2] + (x[g, :2] - c[:2]) * k
    return y
x = straight(x); 
for _ in range(6): x = fixj(push(x + .5 * (L @ x - x), B, d * .8)[0])
x = straight(x); _, sd = push(x, B, d); O.update(jeans_v=x, jeans_q=Q, jeans_ids=ids, jeans_ic=ic, jeans_rows=rows)
ring = lambda i: sum(np.linalg.norm(np.diff(x[ids[0, p, i]], axis=0), axis=1).sum() for p in (0, 1)); print("jeans verts", nv, "rows", NR, "crotch row", ic, "circumference cm: waist", round(ring(0) * 200, 1), "hip", round(ring(12) * 200, 1), "thigh", round(ring(ic + 5) * 100, 1), "knee", round(ring(int(np.argmin(abs(rowz - .53)))) * 100, 1), "hem", round(ring(NR) * 100, 1), "min clearance mm", round(sd.min() * 1000, 1), "edge mm", (np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1) * 1000).mean().round(1), flush=True)
# UV: u = arc length from the side seam, v = height along the side seam
uvp = []
for s in (0, 1):
    for p in (0, 1):
        g = ids[s, p]; u = np.concatenate((np.zeros((NR + 1, 1)), np.cumsum(np.linalg.norm(np.diff(x[g], axis=1), axis=2), 1)), 1); vv = np.concatenate((np.zeros((1, NC + 1)), np.cumsum(np.linalg.norm(np.diff(x[g], axis=0), axis=2), 0)), 0); vv = vv.mean(1, keepdims=True) * np.ones((1, NC + 1)); U = np.stack(((u + .02 + .32 * p) * (1 if s == 0 else 1) + .64 * s, -vv), -1); uq = np.stack((U[:-1, :-1], U[1:, :-1], U[1:, 1:], U[:-1, 1:]), -2).reshape(-1, 4, 2); flip = (s == 0) == (p == 0); uvp.append(uq if flip else uq[:, ::-1])
O["jeans_uv"] = np.concatenate(uvp); O["jeans_W"] = np.asarray(weights(x, B).todense(), np.float32)
# ------------------------------------------------------------------ tubes: sweatshirt torso and sleeves
def tube(cent, dirs, NR, NC, r0, B, dfun, n, lockrow=None, sym=False, ends=False):
    """cent: (NR+1,3) centres, dirs: (e1,e2) section axes; closed rings"""
    g = np.arange((NR + 1) * NC).reshape(NR + 1, NC); th = 2 * np.pi * np.arange(NC) / NC; X = cent[:, None] + r0[:, None, None] * 1.0 * (np.cos(th)[None, :, None] * dirs[0][:, None] * 1.0 + np.sin(th)[None, :, None] * dirs[1][:, None]); X = X.reshape(-1, 3); g2 = np.concatenate((g, g[:, :1]), 1); q = np.stack((g2[:-1, :-1], g2[:-1, 1:], g2[1:, 1:], g2[1:, :-1]), -1).reshape(-1, 4); L, e = lap(len(X), q); rr = np.repeat(np.arange(NR + 1), NC); d = dfun(rr); ax = np.gradient(cent, axis=0); ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    def fx(y):
        k = np.ones(len(y), bool) if lockrow is None else lockrow(rr); a = ax[rr]; y[E0] = X0[E0]; y = y - np.where(k[:, None], a * np.einsum("ij,ij->i", y - cent[rr], a)[:, None], 0); return y
    X0 = X.copy(); E0 = (rr == NR) if ends else (rr < 3)
    def even(X):   # equal spacing around every ring
        G = X.reshape(NR + 1, NC, 3).copy()
        for i in range(NR + 1): r = np.concatenate((G[i], G[i][:1])); c = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1)))); t = np.arange(NC) / NC * c[-1]; G[i] = np.stack([np.interp(t, c, r[:, a]) for a in range(3)], 1)
        return G.reshape(-1, 3)
    X = fair(X, L, B, d, fx, n)
    for _ in range(12): X = even(fair(X, L, B, d, fx, 2))
    X = X; vv = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(X.reshape(NR + 1, NC, 3), axis=0), axis=2).mean(1)))); G = X[g2]; G = X[g2.ravel()].reshape(NR + 1, NC + 1, 3); u = np.concatenate((np.zeros((NR + 1, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)), 1); u -= u[:, -1:] / 2; U = np.stack((u, np.repeat(vv[:, None], NC + 1, 1)), -1); uq = np.stack((U[:-1, :-1], U[:-1, 1:], U[1:, 1:], U[1:, :-1]), -2).reshape(-1, 4, 2); return X, q, uq, rr, u[:, -1] * 2
tor = [i for i, n in enumerate(b.names) if n in ("root", "body_world") or n.startswith(("c_spine", "c_neck")) or n[2:].startswith(("clavicle", "upleg", "uparm_twist0"))]; Bt = sub(tor)
NRt, NCt = 66, 96; zz = np.concatenate((np.linspace(.915, 1.44, 48), np.linspace(1.45, 1.535, NRt + 1 - 48))); cen = np.stack((np.zeros(NRt + 1), np.interp(zz, [.9, 1.0, 1.15, 1.3, 1.45, 1.54], [.005, .005, .035, .04, .02, .026]), zz), 1); one = np.ones((NRt + 1, 1)); r0 = np.interp(zz, [.9, 1.3, 1.44, 1.47, 1.5, 1.54], [.20, .22, .20, .15, .11, .083])
dt = lambda rr: np.interp(zz[rr], [.915, .97, 1.05, 1.2, 1.35, 1.45, 1.54], [.012, .022, .030, .026, .016, .008, .006]); X, q, uq, rr, per = tube(cen, (one * np.array([0, -1., 0]), one * np.array([1., 0, 0])), NRt, NCt, r0, Bt, dt, 300, lambda rr: rr < 40, ends=True); print("torso", X.shape, "circumference cm hem/belly/chest/neck", per[[0, 12, 36, -1]].round(3) * 100, flush=True); O.update(torso_v=X, torso_q=q, torso_uv=uq, torso_rows=rr, torso_W=np.asarray(weights(X, Bt).todense(), np.float32))
Ba = sub(armj + uparm); sh, el, wr = jt[J["r_uparm"]], jt[J["r_lowarm"]], jt[J["r_wrist"]]; NRs, NCs = 62, 40
L1, L2 = np.linalg.norm(el - sh), np.linalg.norm(wr - el); s_ = np.linspace(-.022, L1 + L2 - .022, NRs + 1); d1, d2 = (el - sh) / L1, (wr - el) / L2; w = np.clip((s_ - (L1 - .05)) / .10, 0, 1)[:, None]; w = w * w * (3 - 2 * w); cen = np.where((s_ < L1)[:, None], sh + d1 * s_[:, None], el + d2 * (s_ - L1)[:, None]); k = np.ones(9) / 9; cs = np.stack([np.convolve(np.pad(cen[:, a], 4, mode="reflect", reflect_type="odd"), k, "valid") for a in range(3)], 1); ax = np.gradient(cs, axis=0); ax /= np.linalg.norm(ax, axis=1, keepdims=True); dn = np.array([0, 0, -1.]); e1 = dn - ax * (ax @ dn)[:, None]; e1 /= np.linalg.norm(e1, axis=1, keepdims=True); e2 = np.cross(ax, e1); sl = s_
ds = lambda rr: np.interp(sl[rr], [-.02, .06, L1 - .05, L1 + .05, L1 + L2 - .11, L1 + L2 - .085, L1 + L2], [.016, .014, .014, .016, .016, .0035, .0022]); X, q, uq, rr, per = tube(cs, (e1, e2), NRs, NCs, np.interp(s_, [0, L1, L1 + L2], [.066, .055, .042]), Ba, ds, 160, lambda rr: np.ones(len(rr), bool)); print("sleeve", X.shape, "circumference cm top/elbow/forearm/cuff", per[[4, 30, 45, -1]].round(3) * 100, "length", round(float(s_[-1] - s_[0]) * 100, 1)); O.update(sleeve_v=X, sleeve_q=q, sleeve_uv=uq, sleeve_rows=rr, sleeve_s=s_[rr] - (L1 + L2), sleeve_W=np.asarray(weights(X, Ba).todense(), np.float32))
_e = O['sleeve_v'][O['sleeve_q']]; print('sleeve shortest edge mm', (np.linalg.norm(_e - np.roll(_e, 1, 1), axis=2).min() * 1000).round(2)); np.savez_compressed(HERE + "/patterns.npz", **O); print("done", round(time.time() - t0, 1), "s")
import prev, cv2; tri = lambda q: np.concatenate((q[:, [0, 1, 2]], q[:, [0, 2, 3]])); XV = np.concatenate((O["jeans_v"], O["torso_v"], O["sleeve_v"], BV)); n1, n2, n3 = len(O["jeans_v"]), len(O["torso_v"]), len(O["sleeve_v"]); F = np.concatenate((tri(Q), tri(O["torso_q"]) + n1, tri(O["sleeve_q"]) + n1 + n2, BF + n1 + n2 + n3)); vc = np.concatenate((np.tile([140, 90, 60], (n1, 1)), np.tile([150, 150, 150], (n2 + n3, 1)), np.tile([130, 160, 205], (len(BV), 1)))).astype(float)
prev.sheet([prev.img(XV, F, az=a, el=e_, vc=vc, light=(-.4, -.5, .8)) for a, e_ in ((180, 5), (0, 5), (90, 5), (150, -40))] + [prev.img(O["jeans_v"], tri(Q), az=a, el=e_, col=(140, 90, 60), light=(-.4, -.5, .8)) for a, e_ in ((180, 5), (180, -60), (0, 5), (90, 5))], 4, os.path.dirname(os.path.dirname(HERE)) + "/stills/BODY/research/pattern.jpg")
