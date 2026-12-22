"""Jeans macro maps in pattern space (1.28 m square): BODY_jeans_col.jpg (sRGB, wear + seams + stitching), BODY_jeans_h.png (16 bit height, mid .5 = 0, 1.0 = 4 mm). Weave detail is tiled on top in the shader. Seam strips and wear tones from Poly Haven denim_fabric (CC0)."""
import sys, os, glob, numpy as np, cv2; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); OUT = ROOT + "/assets/other/body_tex/"; S = int(sys.argv[1]) if len(sys.argv) > 1 else 4096; W = 1.28; mm = S / W / 1000; rng = np.random.default_rng(3)
p = np.load(HERE + "/patterns.npz"); ids, x, ic = p["jeans_ids"], p["jeans_v"], int(p["jeans_ic"]); D = glob.glob(ROOT + "/assets/ph/denim_fabric/*Diffuse_4k*")[0]; ph = cv2.imread(D).astype(np.float32); ph = cv2.resize(ph, (2048, 2048), interpolation=3); hp = cv2.imread(glob.glob(ROOT + "/assets/ph/denim_fabric/*Displacement_4k*")[0], -1); hp = cv2.resize(hp.astype(np.float32) if hp.ndim == 2 else hp[..., 0].astype(np.float32), (2048, 2048), interpolation=3); hp /= hp.max()
def noise(s, seed=0, asp=1.):   # smooth noise, size s mm, unit std
    r = np.random.default_rng(seed); k = max(2, int(W * 1000 / s)); n = r.normal(size=(int(k * asp) + 3, k + 3)).astype(np.float32); n = cv2.resize(n, (S, S), interpolation=cv2.INTER_CUBIC); return n / n.std()
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); g = lambda x, s: np.exp(-(x / s) ** 2)
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); u = xx / S * W; v = yy / S * W; T = np.full((S, S), .40, np.float32); H = np.zeros((S, S), np.float32); stitch = np.zeros((S, S), np.float32); seamd = np.full((S, S), 1., np.float32); inside = np.zeros((S, S), bool)
T += .035 * noise(60, 1) + .03 * noise(18, 2) + .022 * noise(3, 3, .12) + .016 * noise(2.2, 4, 3)
def line(pts, w=.75, ln=3.1, gap=.8, amp=1.):   # topstitch along a polyline (metres)
    P = np.array(pts, float) / W * S; seg = np.linalg.norm(np.diff(P, axis=0), axis=1); cu = np.concatenate(([0], np.cumsum(seg))); t = 0
    while t < cu[-1]:
        a, b_ = t, min(t + ln * mm, cu[-1]); q = [np.array([np.interp(k, cu, P[:, 0]), np.interp(k, cu, P[:, 1])]) for k in np.linspace(a, b_, 4)]; cv2.polylines(stitch, [np.round(np.array(q) * 16).astype(np.int32)], False, float(amp * rng.uniform(.75, 1.)), max(1, int(round(w * mm))), cv2.LINE_AA, 4); t += (ln + gap) * mm * rng.uniform(.95, 1.05)
sx0, sx1 = int(.372 * 2048), int(.452 * 2048); strip, strh = ph[:, sx0:sx1] / 255., hp[:, sx0:sx1]; pt = ph.mean(2) / 255.
for a_, b_ in ((720, 960), (1840, 1990)):   # take the photo's own seams out of the wear tones
    k_ = np.linspace(0, 1, b_ - a_)[None]; pt[:, a_:b_] = pt[:, a_ - 40:a_].mean(1, keepdims=True) * (1 - k_) + pt[:, b_:b_ + 40].mean(1, keepdims=True) * k_
tone = cv2.GaussianBlur(pt, (0, 0), 9); tone = (tone - tone.mean()) / tone.std()
fseam = strip.mean(2); fseam = fseam / np.median(fseam); shh = cv2.GaussianBlur(strh, (0, 0), 1.5); shh = shh - np.median(shh); SW = 16.0   # strip width in mm
FF = np.ones((S, S), np.float32); info = []; UU, VV, TT, HH, noise0 = u, v, T, H, noise
for s in (0, 1):
    for q in (0, 1):
        SL = slice(max(0, int((.32 * q + .64 * s) * S / W) - 2), min(S, int((.32 * q + .64 * s + .32) * S / W) + 2)); u, v, T, H, FS = UU[:, SL], VV[:, SL], TT[:, SL], HH[:, SL], FF[:, SL]; noise = lambda *a: noise0(*a)[:, SL]
        gr = ids[s, q]; X = x[gr]; uu = np.concatenate((np.zeros((len(X), 1)), np.cumsum(np.linalg.norm(np.diff(X, axis=1), axis=2), 1)), 1); vv = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=2).mean(1)))); u0 = .02 + .32 * q + .64 * s; wid = np.interp(v[:, 0], vv, uu[:, -1])[:, None]; du = u - u0; di = wid - du; M = (du > -.02) & (di > -.02) & (v < vv[-1] + .02); In = (du > -.02) & (du < .30); vhem = vv[-1]; vcr = vv[ic]; vk = np.interp(ic + (.835 - .53) / .0112, np.arange(len(vv)), vv); c = du / np.maximum(wid, 1e-3); A = np.where(M, 1., 0)
        if q == 0:   # front
            T += A * (-.045 + .30 * g(c - .47, .22) * sm(.10, .28, v) * sm(vk + .30, vk + .05, v) + .21 * g(c - .48, .20) * g(v - vk, .070) + .05 * g(c - .45, .2) * g(v - vk - .22, .12))
            for k in range(6):   # whiskers: creases worn in at the hip
                a0 = vcr - .055 + .022 * k + rng.uniform(-.004, .004); sl = -.32 + .11 * k + rng.uniform(-.04, .04); dd = (v - (a0 + sl * (wid - du) * 1. + .006 * np.sin(du * 38 + k))); f = A * g(c - .66, .24) * (.9 if k < 4 else .6); T += f * (.10 * g(dd, .0040) - .055 * g(dd - .0085, .0045)); H += f * .35 * g(dd, .005)
            for k in range(8): e2 = .84 if k % 2 else .14; dd = v - (vk - .062 + .019 * k + .011 * np.sin(du * 30 + 2.3 * k) + (.20 if k < 4 else -.20) * (np.abs(du - wid * e2) - .02)); f = A * g(c - e2, .17) * (.7 + .3 * np.sin(k * 2.7)); T += f * (.11 * g(dd, .0038) - .09 * g(dd - .0085, .0045)); H += f * (.55 * g(dd, .0045) - .30 * g(dd - .009, .005))
        else:
            for k in range(7):   # honeycombs behind the knee
                dd = v - (vk - .06 + .021 * k + (.012 * np.sin(du * 45 + k * 1.9)) + (.05 if k % 2 else -.05) * (du - wid / 2)); f = A * g(c - .5, .33); T += f * (.13 * g(dd, .0036) - .10 * g(dd - .008, .0045)); H += f * (.6 * g(dd, .0045) - .3 * g(dd - .009, .005))
            T += A * .10 * g(c - .55, .3) * g(v - .17, .09)
        T += np.where(In, .028 * tone[((np.arange(S) * 8192 // S) % 2048)][:, ((np.arange(S) * 8192 // S) % 2048)][:, SL] * 1., 0)
        # seams: outseam (busted, flat), inseam and rise (felled, two rows of stitching)
        for dist, kind in ((du, "out"), (di, "in")):
            db = np.abs(dist) * 1000; T += np.where(M, -.10 * g(db - 3, 9) - .055 * g(db, 30), 0); pk = noise(9, 11 + q + 2 * s, 1.) ; wv = np.sin(v * 1000 / 7.5 * 2 * np.pi + 1.2 * noise(40, 21 + q)); T += np.where(M, .075 * wv * g(db - 7, 3.5) * (1. if kind == "in" else .8), 0); H += np.where(M, .16 * wv * g(db - 7, 4), 0)
            if kind == "in" and q == 0 or kind == "out":
                on = M & (dist * 1000 > -.5) & (dist * 1000 < (SW if kind == "in" else 6.)); col_ = np.clip((dist * 1000 / SW if kind == "in" else .5 + dist * 1000 / SW) * (strip.shape[1] - 1), 0, strip.shape[1] - 1); row_ = (v * 1000 / 185. * 2048 + 700 * s) % 2047; ff = cv2.remap(fseam, col_.astype(np.float32), row_.astype(np.float32), 1); FS[:] = np.where(on, 1 + (ff - 1) * .9, FS)
                H += np.where(M & (dist > -.002), (.9 if kind == "in" else .5) * sm(11.5 if kind == "in" else 6.5, 10 if kind == "in" else 5, dist * 1000), 0)
        vb = np.linspace(.01, vhem - .013, 160); wb = np.interp(vb, vv, uu[:, -1])
        if q == 0: line(np.stack((u0 + wb - .0022, vb), 1)); line(np.stack((u0 + wb - .0090, vb), 1))
        # hem: folded band, one row of stitching, roping
        hd = (vhem - v) * 1000; Hm = M & (hd < 13) & (hd > -8); rop = np.sin((du * 1000 + hd * .9) / 8.5 * 2 * np.pi + 1.1 * noise(30, 40 + s)); T += np.where(M & (hd < 30) & (hd > -8), .10 * rop * g(hd - 9, 6.) + .22 * g(hd - .3, 1.8) * (.7 + .4 * noise(5, 51)) - .10 * g(hd - 13, 2.5) + .06 * g(hd - 5, 4), 0); H += np.where(Hm, .8 + .28 * rop * g(hd - 8, 6), 0) + np.where(M & (hd >= 13) & (hd < 26), .22 * rop * g(hd - 13, 7), 0); ub = np.linspace(u0, u0 + uu[-1, -1], 60); line(np.stack((ub, np.full(60, vhem - .0105)), 1), ln=3.4)
        info.append((s, q, u0, vv, uu[:, -1]))
        if q == 0:   # slant pocket, fly, waistband seam
            pa, pb = np.array([u0 + .118, .035]), np.array([u0 + .004, .175]); t = np.linspace(0, 1, 40)[:, None]; cur = pa * (1 - t) + pb * t + np.array([[.012, .010]]) * np.sin(np.pi * t); nrm_ = np.array([.775, .63]); line(cur - nrm_ * .0018); line(cur - nrm_ * .0085); dd = ((u - pa[0]) * nrm_[0] + (v - pa[1]) * nrm_[1]) - .0145 * np.sin(np.pi * np.clip((v - .035) / .14, 0, 1)); e_ = A * (v > .035) * (v < .175) * (du > 0); T += e_ * (.13 * g(dd * 1000 + .4, 1.4) - .10 * g(dd * 1000 - 2.5, 2.5)); H += e_ * .9 * sm(.0006, -.0006, dd) * sm(-.02, -.012, dd)
            if s == 1: vf = np.linspace(.03, .150, 40); wf = np.interp(vf, vv, uu[:, -1]); cu = np.stack((u0 + wf - .036, vf), 1); arc = np.array([[u0 + np.interp(.150 + .035 * np.sin(a_), vv, uu[:, -1]) - .036 * np.cos(a_), .150 + .035 * np.sin(a_)] for a_ in np.linspace(0, np.pi / 2, 20)]); line(np.concatenate((cu, arc))); line(np.concatenate((cu, arc)) + np.array([[-.0065, .003]]))
u, v, T, H, FS, noise = UU, VV, TT, HH, FF, noise0
T = np.clip(T, 0, 1); key = np.array([0, .25, .45, .65, .85, 1.]); cols = np.array([(44, 62, 88), (62, 86, 116), (84, 111, 142), (113, 139, 166), (150, 171, 190), (182, 196, 207)], np.float32)
C = np.stack([np.interp(T, key, cols[:, k]) for k in range(3)], -1).astype(np.float32) * np.clip(FS, .45, 1.6)[..., None] ** .9; dirt = np.zeros((S, S), np.float32)
for s, q, u0, vv, wd in info: hd = (vv[-1] - v) * 1000; dirt += np.where((u > u0 - .02) & (u < u0 + .30) & (np.abs(hd) < 90), (g(hd, 26) * (.75 if q else .48) + g(hd, 7) * .30) * np.clip(.7 + .45 * noise(12, 60 + s + q) + .3 * noise(3, 70), 0, 1.6), 0)
C = C * (1 - .45 * np.clip(dirt, 0, 1)[..., None]) + np.array([112, 98, 78], np.float32) * .45 * np.clip(dirt, 0, 1)[..., None]; st = np.clip(cv2.GaussianBlur(stitch, (0, 0), .5), 0, 1)[..., None]; sh = np.clip(cv2.GaussianBlur(stitch, (0, 0), 1.6 * mm), 0, 1)[..., None]; C *= 1 - .30 * sh; thr = np.array([171, 128, 78], np.float32) * (.92 + .10 * noise(20, 80))[..., None]; C = C * (1 - .85 * st) + thr * .85 * st; H += .35 * st[..., 0] - .35 * sh[..., 0]
cv2.imwrite(OUT + "BODY_jeans_col.jpg", np.clip(C[..., ::-1], 0, 255).astype(np.uint8), [1, 93]); cv2.imwrite(OUT + "BODY_jeans_h.png", np.clip((H / 4 + .5) * 65535, 0, 65535).astype(np.uint16)); print("vk", vk, "vcr", vcr, "vhem", vhem, "H range mm", H.min().round(2), H.max().round(2))
i = np.clip(C[..., ::-1], 0, 255).astype(np.uint8); a = cv2.resize(i, (1100, 1100), interpolation=3); q = int(S * .62 / W); cr = i[int(S * (vhem - .13) / W):int(S * (vhem + .01) / W), int(S * .15 / W):int(S * .35 / W)]; cr = cv2.resize(cr, (1100, int(1100 * cr.shape[0] / cr.shape[1])))[:550]; hh = cv2.resize(cv2.cvtColor(np.clip((H / 2.5 + .4) * 255, 0, 255).astype(np.uint8), 8), (1100, 1100))[:550]; cv2.imwrite(ROOT + "/stills/BODY/research/jeans_tex.jpg", np.concatenate((a, np.concatenate((cr, hh), 0)), 1))
