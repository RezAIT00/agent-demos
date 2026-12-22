"""Shoe scan -> fitted right and left trainers on the rest feet: scale, no emblem or lettering, weights foot/ball, crease shape at the toe bend. -> shoes_final.npz, body_tex/BODY_shoe_col.png"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np, cv2; from body import Body; import rigdef, scipy.sparse as sp; from hand_common import edges, smooth, nrm
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); b = Body(1); J = b.J; S = np.array([0, 0, rigdef.SOLE]); BV = b.v + S; jt = b.t0 + S; z = np.load(HERE + "/shoe_dec.npz"); v = z["v"].astype(float) / 1000; f = z["f"]; uv = z["uv"].astype(float)
# weld (UV seams stay per corner)
k = np.round(v / 2e-5).astype(np.int64); _, i0, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); v = v[i0]; f = inv[f]; g = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0]); f, uv = f[g], uv[g]; u_, i_ = np.unique(f, return_inverse=True); v = v[u_]; f = i_.reshape(-1, 3)
v[:, 2] -= np.percentile(v[:, 2], .05); e = edges(f); n = nrm(v, f); print("shoe", v.min(0).round(4), v.max(0).round(4), len(v))
# emblem on the tongue and lettering under the arch / on the insole: smooth the relief away, paint the area with its surroundings
def box(x0, x1, y0, y1, z0, z1): return (v[:, 0] > x0) & (v[:, 0] < x1) & (v[:, 1] > y0) & (v[:, 1] < y1) & (v[:, 2] > z0) & (v[:, 2] < z1)
np.savez(HERE + "/research/shoe_w.npz", v=v, f=f, uv=uv); O = {}
tong = box(-.026, .020, -.040, .012, .085, .13) & (n[:, 2] > .2); under = (n[:, 2] < -.4) & (v[:, 2] < .02) & (np.abs(v[:, 1] - .0) < .040) & (np.abs(v[:, 0]) < .03)
for m, it in ((tong, 60), (under, 80)):
    w = smooth(m.astype(float), e, 3)[:, None] * m[:, None]
    for _ in range(it): v += w * (smooth(v, e, 1, 1.) - v) * .7
T = cv2.imread(ROOT + "/assets/other/body_tex/shoe_scan_src.png").astype(np.float32); H = T.shape[0]; rng = np.random.default_rng(0)
for m in (tong, under):
    mk = np.zeros((H, H), np.uint8)
    for t in np.nonzero(m[f].any(1))[0]: cv2.fillConvexPoly(mk, np.round(np.stack((uv[t][:, 0] * H, uv[t][:, 1] * H), 1) * 16).astype(np.int32), 255, 8, 4)
    mk = cv2.dilate(mk, np.ones((3, 3))); area = mk > 0; med = np.median(T[area], 0); q = T.copy(); q[area] = med * .8 + .2 * cv2.blur(T, (15, 15))[area] + rng.normal(size=(area.sum(), 1)) * 2.5; a_ = cv2.blur(mk, (5, 5))[..., None] / 255.; T = T * (1 - a_) + q * a_; print("cleaned texels %", round(area.mean() * 100, 2), "BGR", med)
q = T
cv2.imwrite(ROOT + "/assets/other/body_tex/BODY_shoe_col.png", np.clip(q, 0, 255).astype(np.uint8))
# fit: LEFT shoe on the left foot
R = BV[(BV[:, 0] < 0) & (BV[:, 2] < .11)]; hl, bl = jt[J["l_foot"]], jt[J["l_ball"]]; foot_c = lambda y: R[np.abs(R[:, 1] - y) < .01][:, 0]; heel = np.array([(foot_c(-.10).min() + foot_c(-.10).max()) / 2, R[:, 1].min()]); toe = np.array([(foot_c(.085).min() + foot_c(.085).max()) / 2, R[:, 1].max()]); L = toe[1] - heel[1]; sc = (L + .031) / (v[:, 1].max() - v[:, 1].min())
sx = lambda y: v[np.abs(v[:, 1] - y) < .006][:, 0]; ya, yb = v[:, 1].min() + .03, v[:, 1].max() - .055; ca, cb = (sx(ya).min() + sx(ya).max()) / 2, (sx(yb).min() + sx(yb).max()) / 2; ang = np.arctan2(toe[0] - heel[0], .085 + .10) - np.arctan2(cb - ca, yb - ya); c, s = np.cos(-ang), np.sin(-ang); v *= sc; v[:, 0] *= 1.04; v[:, :2] = v[:, :2] @ np.array([[c, s], [-s, c]]); v[:, 1] += heel[1] - .012 - v[:, 1].min(); y0 = -.10; q = v[np.abs(v[:, 1] - y0) < .006][:, 0]; v[:, 0] += heel[0] - (q.min() + q.max()) / 2; print("scale", round(sc, 3), "toe angle deg", round(np.degrees(ang), 1), "length mm", round((v[:, 1].max() - v[:, 1].min()) * 1000), "foot", round(L * 1000))
n = nrm(v, f); w = np.clip((v[:, 1] - (bl[1] - .022)) / .044, 0, 1); w = w * w * (3 - 2 * w); W = np.zeros((len(v), 127), np.float32); W[:, J["l_ball"]] = w; W[:, J["l_foot"]] = 1 - w; top = np.clip((n[:, 2] - .1) / .5, 0, 1) * np.clip((v[:, 2] - .040) / .012, 0, 1); a = v[:, 1] - bl[1] - .012; wob = .5 * np.sin(v[:, 0] * 190 + 1) + .35 * np.sin(v[:, 0] * 410)
crease = -(np.exp(-((a + .004 + .0022 * wob) / .0030) ** 2) * .0030 + np.exp(-((a - .010 + .0026 * wob) / .0034) ** 2) * .0022 + np.exp(-((a + .017 - .002 * wob) / .0032) ** 2) * .0016) + np.exp(-((a - .003) / .0045) ** 2) * .0016 + np.exp(-((a + .011) / .0045) ** 2) * .0012; dn = smooth(n, e, 10); dn /= np.linalg.norm(dn, axis=1, keepdims=True); cr = dn * (crease * top)[:, None]
v = v + cr * .45   # he has worn them for years: part of the crease stays
np.savez_compressed(HERE + "/shoes_final.npz", v=v.astype(np.float32), f=f, uv=np.stack((uv[..., 0], 1 - uv[..., 1]), -1).astype(np.float32), W=W, crease=(cr * .8).astype(np.float32))
