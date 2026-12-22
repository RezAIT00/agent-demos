"""Sim result -> rest-space offsets -> few keyed shapes. usage: cloth_post.py jeans torso sleeves. Adds hem folds (inner side) so edges have thickness. -> cloth_NAME.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np, time; from scipy.ndimage import gaussian_filter1d
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = HERE + "/tmp"; p = np.load(HERE + "/patterns.npz"); sp_ = np.load(HERE + "/sim_pose.npz"); PRE = int(sp_["PRE"]); M, T = sp_["M"], sp_["T"]; TOL = dict(jeans=.0022, torso=.0025, sleeves=.0020); MAXK = dict(jeans=110, torso=40, sleeves=24)   # shirt and sleeves are out of the picture
def cuffs(X, J, mir):
    """the ribbed cuff sits on the detailed wrist: per frame push it at least 1.4 mm outside the skin"""
    from scipy.spatial import cKDTree; import scipy.sparse as sp; h = np.load(HERE + "/hands_final.npz"); n = int(h["f"].max()) + 1; W = sp.csr_matrix((h["Wd"], h["Wi"], h["Wp"]), shape=(len(h["v"]), 127))[:n].toarray(); v = h["v"][:n]; wr, el = (np.load(HERE + "/joints.npz")["rest"][J[q]] for q in ("r_wrist", "r_lowarm")); ax = (wr - el) / np.linalg.norm(wr - el); s_ = (v - wr) @ ax; used = np.zeros(n, bool); used[h["f"].ravel()] = 1; sub = np.nonzero((s_ > -.10) & (s_ < .012) & used)[0]; f = h["f"]; k = np.zeros(n, bool); k[sub] = 1; f = f[k[f].all(1)]; mp = np.zeros(n, int); mp[sub] = np.arange(len(sub)); f = mp[f]; W = W[sub]; js = np.nonzero(W.max(0) > 1e-4)[0]
    r = p["sleeve_rows"]; n1 = len(r); NC = int((r == 0).sum()); cr = np.nonzero(r > r.max() - 13)[0]; t0 = time.time(); mv = []
    for side, off, mm, m in (("r", 0, 1, None), ("l", n1, np.array([-1, 1, 1], np.float32), mir)):
        key, val = h["key_" + side][:, sub], h["val_" + side]; vs = v[sub] * mm; jj = js if m is None else np.array([m[j] for j in js]); ff = f if m is None else f[:, ::-1]
        for fr in range(len(X)):
            x = vs + np.tensordot(val[fr], key, 1); q = np.zeros_like(x)
            for a, j in zip(js, jj): q += W[:, a:a + 1] * (x @ M[PRE + fr, j].T + T[PRE + fr, j])
            N = np.zeros_like(q); c = np.cross(q[ff[:, 1]] - q[ff[:, 0]], q[ff[:, 2]] - q[ff[:, 0]]); [np.add.at(N, ff[:, i], c) for i in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
            y = X[fr, off + cr]; d, i = cKDTree(q[::2]).query(y); i = i * 2; e = np.einsum("ij,ij->i", y - q[i], N[i]); push = np.clip(.0014 - e, 0, .008) * (d < .02); g = push.reshape(-1, NC); g = np.maximum(g, .25 * (np.roll(g, 1, 1) + np.roll(g, -1, 1)) + .5 * g); X[fr, off + cr] = y + N[i] * g.reshape(-1, 1); mv.append(push.max())
    print("cuff push mm: median of worst", round(float(np.median(mv)) * 1000, 2), "max", round(max(mv) * 1000, 2), round(time.time() - t0, 1), "s", flush=True); return X
def run(name):
    t0 = time.time(); g = np.load(f"{TMP}/{name}.npz"); v0, quad = g["v"].astype(np.float32), g["f"]; n = len(v0); X = np.load(f"{TMP}/sim_{name}.npy", mmap_mode="r"); F = len(X) - PRE; 
    if name == "sleeves":
        from body import Body; b = Body(1); J = b.J; mir = np.array([J[("l_" + q[2:]) if q[:2] == "r_" else ("r_" + q[2:]) if q[:2] == "l_" else q] for q in b.names]); W = np.concatenate((p["sleeve_W"], p["sleeve_W"][:, mir]))
    else: W = p[name + "_W"]
    X = np.array(X[PRE:], np.float32)
    if name == "torso":   # hem follows the pelvis, not the thighs: legs bent 90 deg made the inverse skinning ill-conditioned (54 cm offsets)
        from body import Body; b = Body(1); W = W.copy(); leg = [j for j, q in enumerate(b.names) if any(k in q for k in ("upleg", "lowleg", "foot", "ankle", "ball", "talocrural", "subtalar", "transversetarsal"))]; W[:, b.names.index("root") if isinstance(b.names, list) else list(b.names).index("root")] += W[:, leg].sum(1); W[:, leg] = 0
    # the solver leaves point-to-point crumple at cell size when cloth is pressed together (seated thighs): low-pass over the mesh, folds wider than ~4 cells stay
    it = dict(jeans=4, torso=5, sleeves=2)[name]; e = np.unique(np.sort(np.concatenate([quad[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0); e = e[e[:, 0] != e[:, 1]]; import scipy.sparse as sp; A_ = sp.coo_matrix((np.ones(2 * len(e), np.float32), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); dg = np.asarray(A_.sum(1)).ravel(); ec, cn = np.unique(np.sort(np.concatenate([quad[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0, return_counts=True); bd = np.zeros(n, bool); bd[ec[cn == 1].ravel()] = 1; LB = sp.diags(np.where(bd | (dg == 0), 0, 1 / np.maximum(dg, 1)).astype(np.float32)) @ A_; free = (~bd & (dg > 0)).astype(np.float32)[:, None]; Xf = X.transpose(1, 0, 2).reshape(n, -1)
    for _ in range(it):
        for lam in (.55, -.58): Xf = Xf + lam * (LB @ Xf - free * Xf)
    if name != "torso":   # the simulated folds a little stronger: push the band between small crumple and body shape
        low = Xf
        for _ in range(14 if name == "jeans" else 8): low = low + .6 * (LB @ low - free * low)
        bst = dict(jeans=.75, sleeves=.35)[name] * (np.clip((v0[:, 2] - v0[:, 2].min() - .07) / .10, 0, 1) if name == 'jeans' else np.ones(n)); Xf = Xf + bst.astype(np.float32)[:, None] * (Xf - low)
    X = Xf.reshape(n, F, 3).transpose(1, 0, 2)
    W = W.copy(); keep = np.argsort(-W, 1)[:, :6]; m = np.zeros_like(W); np.put_along_axis(m, keep, 1, 1); W *= m; W /= W.sum(1, keepdims=True); js = np.nonzero(W.max(0) > 0)[0]; Y = np.empty((F, n, 3), np.float32)
    for a in range(0, F, 150):
        c = min(a + 150, F); A = np.einsum("nj,fjkl->fnkl", W[:, js], M[PRE + a:PRE + c][:, js], optimize=True); B = np.einsum("nj,fjk->fnk", W[:, js], T[PRE + a:PRE + c][:, js], optimize=True); Y[a:c] = np.linalg.solve(A.astype(np.float64), (X[a:c] - B)[..., None].astype(np.float64))[..., 0] - v0
    if F > 20: Y = gaussian_filter1d(Y, .8, axis=0, mode="nearest")   # takes out the solver's shiver, keeps the motion
    if name == "jeans":   # while the legs rest, only slow changes are real: stronger smoothing there, faded in and out by how fast the legs move
        q = np.concatenate([M[PRE:PRE + F, j][:, :, k] * .4 for j in js for k in (0, 1, 2)] + [T[PRE:PRE + F, j] for j in js], 1); sp_d = np.zeros(F); sp_d[1:] = np.abs(np.diff(q, axis=0)).max(1) * 1000; from scipy.ndimage import maximum_filter1d; still = gaussian_filter1d(1 - np.clip((maximum_filter1d(sp_d, 13) - 1.) / 2.5, 0, 1), 4); print("still frames", int((still > .5).sum()), "speed mm/frame p10/50/90", np.percentile(sp_d, [10, 50, 90]).round(2)); Y5 = gaussian_filter1d(Y, 5., axis=0, mode="nearest"); Y = Y + (Y5 - Y) * still[:, None, None].astype(np.float32); del Y5
    Z = Y.reshape(F, -1); mu = Z.mean(0); Z = Z - mu; C = Z @ Z.T; ev, U = np.linalg.eigh(C); U = U[:, ::-1][:, :MAXK[name]]; V = U.T @ Z; nv = np.linalg.norm(V, axis=1, keepdims=True); ok = nv[:, 0] > 1e-6; V = V[ok] / nv[ok]; co = Z @ V.T; best = len(V)
    for K in range(8, len(V) + 1, 4):
        e = np.linalg.norm((co[::5, :K] @ V[:K] - Z[::5]).reshape(-1, n, 3), axis=2); 
        if np.percentile(e, 99.5) < TOL[name]: best = K; break
    K = best; e = np.linalg.norm((co[::5, :K] @ V[:K] - Z[::5]).reshape(-1, n, 3), axis=2); co, V = co[:, :K], V[:K]; sc = np.abs(co).max(0); key = np.concatenate((mu[None], V * sc[:, None])).reshape(K + 1, n, 3).astype(np.float32); val = np.concatenate((np.ones((F, 1)), co / sc), 1).astype(np.float32); print(name, "frames", F, "shapes", K + 1, "error mm p50/p99.5/max", (np.percentile(e, [50, 99.5, 100]) * 1000).round(2), "offset max cm", round(float(np.abs(Y).max() * 100), 1), round(time.time() - t0, 1), "s", flush=True)
    np.savez(f"{HERE}/cloth_{name}.npz", v=v0, f=quad, W=W, key=key, val=val)
for n in sys.argv[1:]: run(n)
