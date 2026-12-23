"""Popping, flicker and crawling noise in a run of consecutive film frames. Reads graded pictures, changes nothing.
<python> flight/flicker.py src=renders/pv8_png frames=1232-1261 [name=kenya]      -> flight/work/flick/<name>.txt and <name>.jpg (worst places, three frames each)
<python> flight/flicker.py src=renders/ar frames=201-212 selftest=1               plants a pop, a flash and crawling blotches and has to find them
The picture is followed, so camera movement doesn't count: with dist=renders/pv8/dist (flight/exr_dist.py) every pixel is moved by the real camera and the real pose of its land, and optical flow only corrects the rest; without dist it is optical flow alone. Grid of 32 px tiles.
 pop     = a tile looks different from one frame on and stays that way (light version swapped for the full one, a lamp or object appears)
 flash   = one frame differs from both neighbours, which agree with each other
 crawl   = soft blotches (3-12 px) that change in every frame where the picture itself is smooth (sky, water, dark rock)"""
import os, sys, glob, numpy as np, cv2
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = dict(x.split("=", 1) for x in sys.argv[1:]); p, q = map(int, a["frames"].split("-")); src = os.path.join(R, a["src"]); name = a.get("name", f"{os.path.basename(src)}_{p}"); O = os.path.join(R, "flight/work/flick"); os.makedirs(O, exist_ok=True); cv2.setNumThreads(4)
fr = list(range(p, q + 1)); P = [next(iter(sorted(glob.glob(os.path.join(src, f"film_{f:04d}.*")))), None) for f in fr]; miss = [f for f, x in zip(fr, P) if not x]
if miss: sys.exit(f"MISSING frames, not a pass: {miss}")
I = [cv2.imread(x).astype(np.float32) / 255 for x in P]; h, w = I[0].shape[:2]; k = 640 / w; I = [cv2.resize(x, (640, round(h * k)), interpolation=cv2.INTER_AREA) if w != 640 else x for x in I]; h, w = I[0].shape[:2]; n = len(I); TS = 32; gh, gw = h // TS, w // TS
YY, XX = np.mgrid[0:h, 0:w].astype(np.float32); G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s); gray = lambda x: (cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) ** .8 * 255).clip(0, 255).astype(np.uint8); dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(0)
flow = lambda x, y, g=None: dis.calc(gray(x), gray(y), None if g is None else g.copy()); pull = lambda y, f: cv2.remap(y, XX + f[..., 0], YY + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
tile = lambda x: x[:gh * TS, :gw * TS].reshape(gh, TS, gw, TS).swapaxes(1, 2).reshape(gh, gw, -1)


def geo():
    """Where every pixel of frame i goes in frame j, from its distance, the camera and the pose of the land it belongs to. [(i to i+1, i+1 to i)]"""
    import json; from scipy.spatial.transform import Rotation as Q; F = json.load(open(os.path.join(R, a.get("flight", "flight/flight.json")))); E = [F[f - 1] for f in fr]; rot = lambda q: Q.from_quat([q[1], q[2], q[3], q[0]]).as_matrix(); D = []
    for f in fr: x = np.load(os.path.join(R, a["dist"], f"dist_{f:04d}.npy")); D.append(cv2.resize(x, (w, h), interpolation=cv2.INTER_NEAREST) if x.shape != (h, w) else x)
    def one(i, j):
        A, B = E[i], E[j]; foc = A["cam"][7] / 36 * w; ray = np.stack([(XX - w / 2 + .5) / foc, -(YY - h / 2 + .5) / foc, -np.ones_like(XX)], -1); ray /= np.linalg.norm(ray, axis=2, keepdims=True); d = np.where(D[i] > 0, D[i], 60000.)[..., None]; X = np.array(A["cam"][:3]) + d * (ray @ rot(A["cam"][3:7]).T); Y = X.copy(); free = D[i] > 0
        for k in range(8):
            a_, b_ = A["wedges"][k], B["wedges"][k]; L = (X - np.array(a_[:3])) @ rot(a_[3:7]); on = free & (L[..., 1] > 0) & (np.abs(np.arctan2(L[..., 0], L[..., 1])) < np.radians(23)) & (np.hypot(L[..., 0], L[..., 1]) < 1260) & (L[..., 2] > -520) & (L[..., 2] < 420); Y[on] = L[on] @ rot(b_[3:7]).T + np.array(b_[:3]); free = free & ~on
        P_ = (Y - np.array(B["cam"][:3])) @ rot(B["cam"][3:7]); z = np.minimum(P_[..., 2], -1e-3); fo = B["cam"][7] / 36 * w; return np.stack([P_[..., 0] / -z * fo + w / 2 - .5 - XX, -P_[..., 1] / -z * fo + h / 2 - .5 - YY], -1).clip(-2 * w, 2 * w).astype(np.float32)
    return [(one(i, i + 1), one(i + 1, i)) for i in range(n - 1)]


GEO = geo() if a.get("dist") else [(None, None)] * (n - 1)


def best(x, y, g):                                                                # calculated movement, corrected by flow; where the correction makes it worse, the calculated one stays
    if g is None: return flow(x, y)
    f = flow(x, y, g); e = lambda u: G(np.abs(G(pull(y, u), 1.) - G(x, 1.)).mean(2), 3.); return np.where((e(f) < e(g))[..., None], f, g).astype(np.float32)


def seen(f, b):                                                                  # places both frames show: there and back again ends within 1.5 px and inside the picture
    r = pull(b, f); x, y = XX + f[..., 0], YY + f[..., 1]; return (np.linalg.norm(f + r, axis=2) < 1.5) & (x > 2) & (x < w - 3) & (y > 2) & (y < h - 3)


def measure(I):
    Fw = [best(I[i], I[i + 1], GEO[i][0]) for i in range(n - 1)]; Bw = [best(I[i + 1], I[i], GEO[i][1]) for i in range(n - 1)]; step = np.zeros((n - 1, gh, gw)); flash = np.zeros((n, gh, gw)); crawl = np.zeros((n, gh, gw)); ok = np.zeros((n - 1, gh, gw)); S = [G(x, 2.) for x in I]
    for i in range(n - 1):
        m = seen(Fw[i], Bw[i]); d = np.abs(pull(S[i + 1], Fw[i]) - S[i]).mean(2); t, c = tile(d), tile(m.astype(np.float32)); step[i] = (t * c).sum(2) / np.maximum(c.sum(2), 1); ok[i] = c.mean(2)
    for i in range(1, n - 1):
        A, B = pull(I[i - 1], Bw[i - 1]), pull(I[i + 1], Fw[i]); m = (seen(Bw[i - 1], Fw[i - 1]) & seen(Fw[i], Bw[i])).astype(np.float32); e = I[i] - (A + B) / 2; lo = np.abs(G(e, 6.)).mean(2) - .5 * np.abs(G(A - B, 6.)).mean(2); c = tile(m); flash[i] = (tile(np.maximum(lo, 0)) * c).sum(2) / np.maximum(c.sum(2), 1) * (c.mean(2) > .4)
        band = (G(e, 1.5) - G(e, 6.)).mean(2); tex = np.abs(G(I[i], 1.5) - G(I[i], 6.)).mean(2); s = m * (tex < .02); c = tile(s); crawl[i] = np.sqrt((tile(band ** 2) * c).sum(2) / np.maximum(c.sum(2), 1)) * (c.mean(2) > .5) * 1.22          # 1.22: noise of the two neighbours is in there too
    return step, ok, flash, crawl


def judge(step, ok, flash, crawl):
    pops, fl = [], []
    for i in range(n - 1):
        near = [j for j in range(max(0, i - 5), min(n - 1, i + 6)) if j != i]; base = np.median(step[near], 0); hit = (ok[i] > .4) & (step[i] > .012) & (step[i] > 2.2 * base) & (step[i] - base > .008)
        for y, x in zip(*np.where(hit)): pops.append((float((step[i] - base)[y, x]), fr[i], fr[i + 1], int(y), int(x), float(step[i, y, x] / max(base[y, x], 1e-4))))
    for i in range(1, n - 1):
        base = np.median(flash[1:-1], 0)
        for y, x in zip(*np.where((flash[i] > .010) & (flash[i] > 3 * base))): fl.append((float(flash[i, y, x]), fr[i], int(y), int(x)))
    # a flash also makes two steps: count it once. A pop is a step that does not come back
    F_ = {(f, y, x) for _, f, y, x in fl}; pops = [q for q in pops if (q[1], q[3], q[4]) not in F_ and (q[2], q[3], q[4]) not in F_]; return sorted(pops)[::-1], sorted(fl)[::-1]


def report(I, tag, show=True):
    st, ok, fl_, cr = measure(I); pops, fl = judge(st, ok, fl_, cr); c = cr[1:-1]; c = np.where(c > 0, c, np.nan); L = [f"{tag}: {n} frames {fr[0]}-{fr[-1]}, {ok.mean() * 100:.0f} % of the picture could be followed"]; per = {}
    for v, f, g, y, x, r in pops: per.setdefault((f, g), []).append((v, y, x, r))
    L.append(f"POPS: {len(per)} transitions, {len(pops)} tiles" + "".join(f"\n   {f}->{g}: {len(v)} tiles ({len(v) / gh / gw * 100:.1f} % of the picture), strongest {max(v)[0]:.3f} ({max(v)[3]:.1f} times its neighbours) at pixel {max(v)[2] * TS + 16},{max(v)[1] * TS + 16} of 640" for (f, g), v in sorted(per.items(), key=lambda t: -len(t[1]))[:12])); per2 = {}
    for v, f, y, x in fl: per2.setdefault(f, []).append((v, y, x))
    L.append(f"FLASHES: {len(per2)} frames, {len(fl)} tiles" + "".join(f"\n   {f}: {len(v)} tiles, strongest {max(v)[0]:.3f} at pixel {max(v)[2] * TS + 16},{max(v)[1] * TS + 16}" for f, v in sorted(per2.items(), key=lambda t: -len(t[1]))[:12])); cm = np.nanmean(c, 0) if np.isfinite(c).any() else np.zeros((gh, gw))
    L.append("CRAWL: " + (f"mean {np.nanmean(c) * 255:.2f} of 255, worst tile {np.nanmax(cm) * 255:.2f} at pixel {np.nanargmax(cm) % gw * TS + 16},{np.nanargmax(cm) // gw * TS + 16} (about 1 is invisible, over 2.5 is seen in motion); smooth area measured {np.isfinite(c).mean() * 100:.0f} %" if np.isfinite(c).any() else "no smooth area to measure"))
    if show:
        W_ = [(f"pop {f}>{g} x{r:.0f}", g, y, x) for v, f, g, y, x, r in [max(z for z in pops if (z[1], z[2]) == t) for t in list(dict.fromkeys((z[1], z[2]) for z in pops))[:6]]] + [(f"flash {f}", f, y, x) for v, f, y, x in fl[:3]] + ([(f"crawl {np.nanmax(cm) * 255:.1f}", fr[n // 2], int(np.nanargmax(cm) // gw), int(np.nanargmax(cm) % gw))] if np.isfinite(c).any() else []); rows = []
        for t, f, y, x in W_:
            cy, cx = np.clip(y * TS + 16, 48, h - 48), np.clip(x * TS + 16, 80, w - 80); i = np.clip(f - fr[0], 2, n - 2); r_ = np.hstack([cv2.resize(I[j][cy - 48:cy + 48, cx - 80:cx + 80], (480, 288), interpolation=cv2.INTER_CUBIC) for j in (i - 2, i - 1, i, i + 1)]); r_ = (r_ * 255).clip(0, 255).astype(np.uint8).copy(); cv2.putText(r_, f"{t}  frames {fr[i - 2]}-{fr[i + 1]}", (8, 24), cv2.FONT_HERSHEY_SIMPLEX, .7, (255, 255, 255), 2); rows.append(r_)
        if rows: cv2.imwrite(os.path.join(O, name + ".jpg"), np.vstack(rows))
        np.savez_compressed(os.path.join(O, name + ".npz"), step=st, ok=ok, flash=fl_, crawl=cr, frames=fr)
    return "\n".join(L), pops, fl, c


T, pops, fl, c = report(I, name); print(T); open(os.path.join(O, name + ".txt"), "w", encoding="utf-8").write(T + "\n")
if a.get("selftest"):
    J = [x.copy() for x in I]; m = n // 2; rng = np.random.default_rng(1); py, px, fy, fx = int(h * .55), int(w * .2), int(h * .6), int(w * .6)
    for i in range(m, n): J[i][py:py + 90, px:px + 90] = G(J[i][py:py + 90, px:px + 90], 5.) * 1.08                                            # from here on the light version: blurred, a little brighter
    J[m - 2][fy:fy + 80, fx:fx + 80] *= 1.10; N = []                                                                                            # one frame 10 % brighter
    for i in range(n): z = G(rng.normal(0, 1, (h, w)).astype(np.float32), 3.); z = z / z.std() * .012; J[i] = (J[i] + (z * (YY < h * .35))[..., None]).clip(0, 1)      # blotches of 3 of 255 in the upper third
    T2, p2, f2, c2 = report(J, "SELFTEST", False); print(T2); hitp = any(z[1] == fr[m - 1] and py - 32 < z[3] * TS + 16 < py + 122 and px - 32 < z[4] * TS + 16 < px + 122 for z in p2); hitf = any(z[1] == fr[m - 2] and fy - 32 < z[2] * TS + 16 < fy + 112 and fx - 32 < z[3] * TS + 16 < fx + 112 for z in f2)
    print("SELFTEST pop found:", hitp, "| flash found:", hitf, "| crawl rises in the upper third from", round(float(np.nanmean(c[:, :gh // 3])) * 255, 2), "to", round(float(np.nanmean(c2[:, :gh // 3])) * 255, 2), "(planted 3.06)")
