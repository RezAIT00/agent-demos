"""Right hand -> final mesh data for both hands (left = mirrored): joined skin + nail plates + hairs, weights on MHR joints, corrective shapes compressed to a few keyed shapes. -> hands_final.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from hand_common import *; import scipy.sparse as sp, time, rigdef
t0 = time.time(); HERE = os.path.dirname(os.path.abspath(__file__)); z = np.load(HERE + "/hand_detail.npz"); h = Hand(); b = h.b; J = b.J; S = np.array([0, 0, rigdef.SOLE]); jt = np.load(HERE + "/joints.npz")
v = z["v"].astype(float); f = z["f"]; n = len(v); a_ = b.t0[J['r_wrist']]; e_ = b.t0[J['r_lowarm']]; sx = (v - a_) @ ((a_ - e_) / np.linalg.norm(a_ - e_)); fk = (sx[f] > -.13).all(1); f = f[fk]; uvk = fk; W = sp.csr_matrix((z["Wd"], z["Wi"], z["Wp"]), shape=(n, 127)); C = sp.csr_matrix((z["Cd"], z["Ci"], z["Cp"]), shape=(n, int(z["nC"]))); uv = z["uv"].astype(float)[uvk]; nn = nrm(v, f); O = {}
import bones; bh = bones.sculpt(h, v, nn, W, J, FN) * (z["nailsd"] > 2.5); bh = np.nan_to_num(smooth(bh, edges(f), 3)); v = v + nn * bh[:, None] * 1e-3; nn = nrm(v, f); print("bones mm", bh.min().round(2), bh.max().round(2))
# ---- nail plates appended as extra geometry (material 1), each follows its nail bed
V, Ws, Cs, faces, nuv, reg = [v], [W], [C], [], [], [np.zeros(n, int)]; off = n
for k, fn in enumerate(FN):
    pv, q, u = z[f"nail_{fn}_v"].astype(float), z[f"nail_{fn}_q"], z[f"nail_{fn}_uv"].astype(float); m = len(pv); V.append(pv); bed = np.nonzero((z["bed"] > .5) & (W[:, [J[f"r_{fn}3"], J[f"r_{fn}_null"]]].sum(1).A1 > .5 if hasattr(W, "A1") else np.asarray((z["bed"] > .5)) & (np.asarray(W[:, [J[f"r_{fn}3"], J[f"r_{fn}_null"]]].sum(1)).ravel() > .5)))[0]
    w1 = sp.lil_matrix((m, 127)); w1[:, J[f"r_{fn}3"]] = 1; Ws.append(w1.tocsr()); c = sp.csr_matrix(C[bed].mean(0)); Cs.append(sp.vstack([c] * m).tocsr()); faces.append(q + off); nuv.append(u[q]); off += m; reg.append(np.full(m, k + 1))
# ---- hairs: thin three-sided tapered tubes (material 2)
rng = np.random.default_rng(5); mask_b = np.clip((nn[:, 2] - .15) / .5, 0, 1); w = lambda *a: np.asarray(W[:, [J["r_" + x] for x in a]].sum(1)).ravel(); el, wr = b.t0[J["r_lowarm"]], b.t0[J["r_wrist"]]; ax = (wr - el) / np.linalg.norm(wr - el); s = (v - wr) @ ax * 1000   # mm past the wrist
# "dorsal" per region from the finger frames, forearm from the hand's dorsal side
dz = h.fr["middle"]["z"]; dors = np.clip((nn @ dz + .1) / .7, 0, 1); dens = np.zeros(n)     # hairs per mm2
dens = np.where((s < -2) & (s > -24), .20 * np.clip((-s - 0) / 16, 0, 1) * (.30 + .70 * dors), 0); ulnar = np.clip(((v - wr) @ np.cross(ax, dz)) * 1000 / 30, -1, 1); ulnar *= np.sign((b.t0[J["r_pinky1"]] - b.t0[J["r_index1"]]) @ np.cross(ax, dz)); dens += (s >= -2) * (s < 75) * .050 * np.clip(.50 + ulnar, 0, 1) * dors * np.clip(1 - s / 80, 0, 1) * w("wrist")
for fn in FN[1:]:
    l = h.loc(fn, v); L1 = np.linalg.norm(b.t0[J[f"r_{fn}2"]] - b.t0[J[f"r_{fn}1"]]) * 1000; d1 = b.t0[J[f"r_{fn}2"]] - b.t0[J[f"r_{fn}1"]]; d1 /= np.linalg.norm(d1); a1 = (v - b.t0[J[f"r_{fn}1"]]) @ d1 * 1000; q = np.exp(-((a1 - L1 * .52) / (L1 * .20)) ** 2) * (w(f"{fn}1") > .55); dd = np.clip((nn @ h.fr[fn]["z"] - .45) / .4, 0, 1); dens += .24 * q * dd
    d2 = b.t0[J[f"r_{fn}3"]] - b.t0[J[f"r_{fn}2"]]; L2 = np.linalg.norm(d2) * 1000; a2 = (v - b.t0[J[f"r_{fn}2"]]) @ (d2 / L2 * 1000) * 1000; dens += .08 * np.exp(-((a2 - L2 * .5) / (L2 * .2)) ** 2) * (w(f"{fn}2") > .6) * dd * (fn in ("middle", "ring"))
tri = v[f] * 1000; A = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2; lam = A * dens[f].mean(1); cnt = rng.poisson(lam); fi = np.repeat(np.arange(len(f)), cnt); H = len(fi); r1, r2 = rng.random((2, H)); r1 = np.sqrt(r1); bc = np.stack((1 - r1, r1 * (1 - r2), r1 * r2), 1); root = np.einsum("ij,ijk->ik", bc, v[f[fi]]); hn = np.einsum("ij,ijk->ik", bc, nn[f[fi]]); hn /= np.linalg.norm(hn, axis=1, keepdims=True); hs = np.einsum("ij,ij->i", bc, s[f[fi]])
fore = np.clip(-hs / 30, 0, 1); side = np.cross(ax, dz); grow = ax[None] * .8 + side[None] * (-.55 if 0 else .55) * np.sign((b.t0[J["r_pinky1"]] - b.t0[J["r_index1"]]) @ side) + rng.normal(size=(H, 3)) * .28
for fn in FN[1:]:
    k = np.asarray(W[f[fi, 0]][:, [J[f"r_{fn}1"], J[f"r_{fn}2"]]].sum(1)).ravel() > .5; d1 = b.t0[J[f"r_{fn}2"]] - b.t0[J[f"r_{fn}1"]]; d1 /= np.linalg.norm(d1); grow[k] = d1 * .8 + side * .45 * np.sign((b.t0[J["r_pinky1"]] - b.t0[J["r_index1"]]) @ side) + rng.normal(size=(k.sum(), 3)) * .3
grow -= hn * np.einsum("ij,ij->i", grow, hn)[:, None]; grow /= np.linalg.norm(grow, axis=1, keepdims=True); Lh = (4.0 + 9.0 * fore) * rng.lognormal(-.1, .32, H) / 1000; rad = (.031 + .014 * fore) * rng.uniform(.75, 1.15, H) / 1000; SEG = 5; lift = rng.uniform(.38, .75, H)
pts = np.stack([root - hn * .15e-3 + grow * (Lh * t)[:, None] + hn * (Lh * (lift * t - .52 * lift * t * t))[:, None] + np.cross(hn, grow) * (Lh * .10 * np.sin(t * 2.2 + rng.uniform(0, 6, H)))[:, None] for t in np.linspace(0, 1, SEG)], 1); tg = np.gradient(pts, axis=1); tg /= np.linalg.norm(tg, axis=2, keepdims=True); u1 = np.cross(tg, hn[:, None]); u1 /= np.linalg.norm(u1, axis=2, keepdims=True) + 1e-9; u2 = np.cross(tg, u1); hv = []; tp = np.array([1, .95, .8, .55, .12])
for a in range(3): an = a * 2 * np.pi / 3; hv.append(pts + (u1 * np.cos(an) + u2 * np.sin(an)) * (rad[:, None] * tp)[..., None])
hv = np.stack(hv, 2).reshape(-1, 3); hq = []; base = np.arange(H) * SEG * 3
for sg in range(SEG - 1):
    for a in range(3): c = (a + 1) % 3; hq.append(np.stack((base + sg * 3 + a, base + sg * 3 + c, base + sg * 3 + 3 + c, base + sg * 3 + 3 + a), 1))
hq = np.concatenate(hq); rv = f[fi][np.arange(H), bc.argmax(1)]; rep = np.repeat(rv, SEG * 3); V.append(hv); Ws.append(W[rep]); Cs.append(C[rep]); hoff = off; off += len(hv); reg.append(np.full(len(hv), 9)); print("hairs", H, "verts", len(hv))
V = np.concatenate(V); Wa = sp.vstack(Ws).tocsr(); Ca = sp.vstack(Cs).tocsr(); reg = np.concatenate(reg); nq = np.concatenate(faces)
# ---- corrective shapes: offsets(frame) = act @ corr -> few principal shapes
used = np.unique(np.concatenate((f.ravel(), np.arange(n, len(V))))); cols = np.unique(Ca[used].indices); corr = np.asarray(b.m.corr[:, cols], np.float32); Cc = sp.diags(np.isin(np.arange(len(V)), used).astype(np.float32)) @ Ca[:, cols]
# the correctives and weights come from coarser meshes: smooth them on the dense skin or they show as facets
ed = edges(z["f"]); Ad = sp.coo_matrix((np.ones(len(ed)), ed.T), shape=(n, n)); Ad = (Ad + Ad.T).tocsr(); Sm = .5 * sp.eye(n) + .5 * sp.diags(1 / np.maximum(np.asarray(Ad.sum(1)).ravel(), 1)) @ Ad; Sm = Sm.tocsr()
def smooth_shape(x):
    y = x.copy(); q = x[:n]
    for _ in range(45): q = Sm @ q
    y[:n] = q; y[hoff:] = q[rep]; return y
wq = W
for _ in range(10): wq = Sm @ wq
wq.data[wq.data < 1e-3] = 0; wq.eliminate_zeros(); wq = (sp.diags(1 / np.asarray(wq.sum(1)).ravel()) @ wq).tocsr(); nb_ = (z["bed"] > .02).astype(float); wq = (sp.diags(nb_) @ W + sp.diags(1 - nb_) @ wq).tocsr(); Wa = sp.vstack([wq] + Ws[1:-1] + [wq[rep]]).tocsr()
for s_ in "rl":
    a = jt["h_" + s_]; k = np.nonzero(a.max(0) > 1e-5)[0]; off_ = (a[:, k] @ corr[k].reshape(len(k), -1)).reshape(len(a), -1, 3) @ b_W.T * b.k if 0 else (a[:, k] @ corr[k].reshape(len(k), -1)).reshape(len(a), len(cols), 3) @ body.W.T.astype(np.float32) * b.k
    X = off_.reshape(len(a), -1); mu = X.mean(0); _, sv, Vt = np.linalg.svd((X - mu)[::3], full_matrices=False); prj = (X - mu) @ Vt[:60].T; dist = np.asarray((Wc_ @ np.ones(1)) if 0 else 0)
    
    for K in range(4, 60, 2):
        err = np.abs((prj[::7, :K]) @ Vt[:K] + mu - X[::7]).max(); 
        if err < 1.8e-4: break
    co = prj[:, :K]; scl = np.abs(co).max(0); sh = np.concatenate((mu[None], Vt[:K] * scl[:, None])).reshape(K + 1, len(cols), 3); full = np.stack([smooth_shape(Cc @ x) for x in sh]).astype(np.float32); O[f"key_{s_}"] = full; O[f"val_{s_}"] = np.concatenate((np.ones((len(a), 1)), co / scl), 1).astype(np.float32); gm = np.abs(X).reshape(len(a), len(cols), 3).max((0, 2)); lx = (b.v[cols] - a_) @ ((a_ - e_) / np.linalg.norm(a_ - e_)); print("   corrective max mm by distance past the wrist:", [(int(q), round(float(gm[(lx * 1000 > q) & (lx * 1000 <= q + 30)].max(initial=0)) * 1000, 1)) for q in range(-150, 210, 30)]); print(s_, "shapes", K + 1, "worst error mm", err * 1000, "largest corrective mm", np.abs(X).max() * 1000)
# ---------- pinch on the leaf: both pads flatten against each other (right hand), driven by the measured gap
from scipy.spatial import cKDTree; Mj, Tj = jt["M"].astype(float), jt["T"].astype(float); VS = V + S; Wd_ = Wa[:n].toarray(); jsu = np.nonzero(Wd_.max(0) > 1e-4)[0]
def pose_r(fr, ix): v_ = VS[ix] + np.tensordot(O["val_r"][fr - 1], O["key_r"][:, ix], 1); w_ = Wd_[ix][:, jsu]; A_ = np.einsum("nj,jkl->nkl", w_, Mj[fr - 1][jsu]); return np.einsum("nkl,nl->nk", A_, v_) + w_ @ Tj[fr - 1][jsu], A_
ti = np.nonzero(Wd_[:, [J["r_thumb3"], J["r_thumb_null"]]].sum(1) > .6)[0]; ii = np.nonzero(Wd_[:, [J["r_index3"], J["r_index_null"]]].sum(1) > .6)[0]; gap = np.full(len(Mj), 99.)
for fr in range(985, 1085): gap[fr - 1] = cKDTree(pose_r(fr, ii)[0]).query(pose_r(fr, ti)[0])[0].min() * 1000
hold = np.clip((2.2 - gap) / 1.9, 0, 1); hold = hold * hold * (3 - 2 * hold); from scipy.ndimage import gaussian_filter1d; hold = np.clip(gaussian_filter1d(hold, 1.0), 0, 1); print("pinch frames", np.nonzero(hold > .5)[0][[0, -1]] + 1); F0 = 1036; A1, R1 = pose_r(F0, ti); A2, R2 = pose_r(F0, ii); fl = z["f"]
full_n = np.zeros((n, 3)); allp, _ = pose_r(F0, np.arange(n)); full_n = nrm(allp, fl); d_, i_ = cKDTree(A2).query(A1); k_ = np.argsort(d_)[:60]; cen = (A1[k_].mean(0) + A2[i_[k_]].mean(0)) / 2; ax_ = full_n[ti[k_]].mean(0) - full_n[ii[i_[k_]]].mean(0); ax_ /= np.linalg.norm(ax_); dsp = np.zeros((n, 3))
for ix, P_, R_, sg in ((ti, A1, R1, -1.), (ii, A2, R2, 1.)):
    q = (P_ - cen) * 1000; h_ = (q @ ax_) * sg; r_ = np.linalg.norm(q - np.outer(q @ ax_, ax_), axis=1); face = (full_n[ix] @ ax_) * -sg > .1; w_ = np.clip((8.5 - r_) / 5.0, 0, 1); w_ = w_ * w_ * (3 - 2 * w_) * face * (h_ < 4.5); new = .20 + .10 * np.maximum(h_ - .2, 0); mv = (new - h_) * w_; bul = .32 * np.exp(-((r_ - 9.0) / 2.2) ** 2) * (full_n[ix] @ ax_ * -sg > -.4) * (h_ < 7); out = ax_[None] * (sg * mv)[:, None] / 1000 + full_n[ix] * bul[:, None] / 1000; dsp[ix] = np.linalg.solve(R_, out[..., None])[..., 0]; print("pad", "thumb" if sg < 0 else "index", "patch mm2 ~", int((w_ > .9).sum() * .45), "largest move mm", np.abs(mv).max().round(2))
for _ in range(6): dsp = Sm @ dsp
dsp[z["bed"] > .02] *= .15; kp = np.zeros((1, len(V), 3), np.float32); kp[0, :n] = dsp; kp[0, hoff:] = dsp[rep]; O["key_r"] = np.concatenate((O["key_r"], kp)); O["val_r"] = np.concatenate((O["val_r"], hold[:, None].astype(np.float32)), 1); O["hold"] = hold.astype(np.float32)
nuv = [u + np.array([2. * k, 0]) for k, u in enumerate(nuv)]
Wc = Wa.tocsr(); np.savez(HERE + "/hands_final.npz", v=(V + S).astype(np.float32), f=f, uv=uv.astype(np.float32), nq=nq, nuv=np.concatenate(nuv).astype(np.float32), hq=hq + hoff, reg=reg, Wd=Wc.data.astype(np.float32), Wi=Wc.indices, Wp=Wc.indptr, bed=z["bed"], hr=rng.random(H).astype(np.float32), **O); print("done", round(time.time() - t0, 1), "s", V.shape)
