"""Stage 2: flight.json, one entry per FILM frame. python flight/build_flight.py && python flight/build_film.py [--fold N] [--out ..] [--plots]
Per entry: f (film frame), scene_frame (float), rate (scene frames per film frame, shutter = share of a film frame, see shutter.py), night (0-1), wedges (8 x [x, y, z, qw, qx, qy, qz], world matrix of every land, use these),
cloud_drop (m, how far the cloud sea has sunk), and everything the old file had. Slow motion comes from the agents' own speed, so a new handoff is enough to rebuild."""
import os, sys, json, argparse, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import fold2 as F2, poses as ps
from fmath import *
from scipy.interpolate import CubicSpline
from scipy.ndimage import binary_closing, label
ap = argparse.ArgumentParser(); ap.add_argument("--fold", default="N"); ap.add_argument("--out", default=os.path.join(HERE, "flight.json")); ap.add_argument("--plots", action="store_true"); ap.add_argument("--max", type=float, default=2240); a = ap.parse_args()
Z_ = np.load(os.path.join(HERE, "work", "base.npz")); B = [json.loads(str(r)) for r in Z_["rows"]]; s1 = np.arange(1, 1801.); CUT = 1622.5
def two(Y):                                              # smooth function of the scene frame, with a jump allowed in the white-out, closed at the loop
    Y = np.asarray(Y, float); L = Y[:1622]; R = Y[1622:]; e = CubicSpline(np.r_[np.arange(1623, 1801) - 1800., np.arange(1, 1623)], np.concatenate([R, L])); return lambda x: e(np.where(np.asarray(x, float) > CUT, np.maximum(np.asarray(x, float), 1623) - 1800., np.minimum(np.asarray(x, float), 1622.)))
pos, fwd, up, lens = (two(Z_[k]) for k in ("pos", "fwd", "up", "lens"))
# ---- slow motion: one dip per country, where its own path is slow
v = np.linalg.norm(np.diff(Z_["pos"], axis=0, append=Z_["pos"][:1]), axis=1) * 30; v = gauss(v, 6); g = np.arange(1, 1801.01, .25); W = {}
def dips(k):
    r = np.ones(len(g))
    for i, cc in enumerate(CODES):
        s0 = 151 + 150 * i; x = v[s0 - 1:s0 + 149]; slow = binary_closing(x < max(112., np.percentile(x, 38)), iterations=9); lb, n = label(slow)
        if not n: continue
        j = max(range(1, n + 1), key=lambda q: (lb == q).sum()); w = np.where(lb == j)[0]; lo, hi = s0 + w[0], s0 + w[-1]; lo, hi = max(lo, s0 + 6), min(hi, s0 + 143); m = np.median(x[w]); t = float(np.clip(57. / m, .55, .92)); e = min(24., (hi - lo) * .45); W[cc] = (int(lo), int(hi), round(float(m)), t)
        r = np.minimum(r, 1 - k * (1 - t) * (ss(lo - 4, lo + e, g) * (1 - ss(hi - e, hi + 4, g))))
    return r
fold_rate = np.where((g >= 1351) & (g <= 1801), F2.RATE(np.clip(g, 1351, 1800)), 1.)
def total(k): r = dips(k) * fold_rate; return r, np.concatenate([[0], np.cumsum(.25 / ((r[1:] + r[:-1]) / 2))])
lo, hi = 0., 1.
if total(1.)[1][-1] > a.max:
    for _ in range(30): m = (lo + hi) / 2; lo, hi = (m, hi) if total(m)[1][-1] < a.max else (lo, m)
    kd = lo
else: kd = 1.
rate, u = total(kd); N = int(round(u[-1])); u = u * N / u[-1]; S_ = np.interp(np.arange(N), u, g); S_ = np.where((S_ > 1622) & (S_ < 1623), np.where(S_ < 1622.5, 1622., 1623.), S_); rt = np.interp(S_, g, rate) * (u[-1] and 1.)
# ---- the camera: agents' paths up to Egypt's second pass, then the fold, then the return
VV = F2.VAR[a.fold](quiet=True); P, D, U_, Lz = pos(S_), unit(fwd(S_)), unit(up(S_)), lens(S_); inn = (S_ >= 1366) & (S_ <= 1622); p2, d2, u2, _, l2 = F2.track(VV, S_[inn]); w = ss(1380, 1416, S_[inn])[:, None]
P[inn] = P[inn] * (1 - w) + p2 * w; D[inn] = unit(D[inn] * (1 - w) + d2 * w); U_[inn] = unit(U_[inn] * (1 - w) + u2 * w); Lz[inn] = Lz[inn] * (1 - w[:, 0]) + l2 * w[:, 0]
x = np.radians(-6. * np.exp(-((S_ - 1402) / 15) ** 2))[:, None]; D = unit(D * np.cos(x) + unit(U_ - D * (U_ * D).sum(1, keepdims=True)) * np.sin(x)); Q = quat(D, U_)      # less sky over Japan just before the world tips up
for f_, dz, w_ in [(1407, 20., 17)]: P[:, 2] += dz * np.exp(-((S_ - f_) / w_) ** 2)      # more air over Tokyo's roofs on the second pass (scene frame, metres, width)
def lerp(k): y = np.array([r[k] for r in B], float); return np.where(S_ > CUT, np.interp(np.maximum(S_, 1623), s1[1622:], y[1622:]), np.interp(np.minimum(S_, 1622), s1[:1622], y[:1622]))
folds = np.stack([(lambda y: np.where(S_ > CUT, np.interp(np.maximum(S_, 1623), s1[1622:], y[1622:]), np.interp(np.minimum(S_, 1622), s1[:1622], y[:1622])))(np.array([r["folds"][k] for r in B])) for k in range(8)], 1); gap, lift = lerp("gap"), lerp("lift")
nc = np.arange(N) - np.searchsorted(S_, CUT); WHITE = np.where(nc < 0, ss(-6.5, -2.5, nc), 1 - ss(0., 5., nc)) * (np.abs(nc) < 30)      # film frames from the hidden cut: the core's surface can be read right up to it, nine frames are blank
import shutter; SHUT = shutter.curve(np.arange(1, N + 1), S_); rows = []; f_in = (S_ >= 1351) & (S_ <= CUT); el, az_, sun, sky, expo, haze, cut, white, cs, cpw = (lerp(k) for k in ("sun_el", "sun_az", "sun", "sky", "exposure", "haze", "cut", "white", "core_scale", "core_power")); cz = np.where(S_ > CUT, np.interp(np.maximum(S_, 1623), s1[1622:], [r["core_pos"][2] for r in B[1622:]]), -250.); az_ = np.interp(S_, s1, np.degrees(np.unwrap(np.radians([r["sun_az"] for r in B])))) % 360
MM = []
for i, s in enumerate(S_):
    if f_in[i]: M = np.array(VV.mats(float(s))); c, k_, pw = VV.core(float(s)); cp = [float(x) for x in c]; n = float(ss(1405, 1482, s)); el[i] = el[i] * (1 - ss(1398, 1482, s)) - 8. * ss(1398, 1482, s); sun[i] *= float(np.clip((el[i] + 2) / 9, 0, 1)); drop = float(850 * ss(1372, 1450, s)); cs[i], cpw[i] = k_, pw
    else: M = np.array([ps.plain(k, gap[i], folds[i, k], lift[i]) for k in range(8)]); cp = [0, 0, float(cz[i])]; n = 0.; drop = 420 * np.sin(np.radians(np.clip(folds[i].mean(), 0, 90))) ** 1.5
    MM.append(M)
    if f_in[i]: folds[i] = np.degrees(np.arccos(np.clip(M[:, 2, 2], -1, 1)))      # true angle between every land's up and the world's up, 0-180
    rows.append(dict(f=i + 1, scene_frame=round(float(s), 5), rate=round(float(rt[i]), 5), shutter=float(SHUT[i]), night=round(n, 4), gap=round(float(gap[i]), 4), fold=round(float(folds[i].mean()), 4), folds=[round(float(x), 4) for x in folds[i]], lift=round(float(lift[i]), 4), cloud_drop=round(drop, 2), core_pos=[round(x, 3) for x in cp], core_scale=round(float(cs[i]), 4), core_power=round(float(cpw[i]), 4), cut=round(float(cut[i]), 4), white=round(float(WHITE[i]), 4),
                     sun_az=round(float(az_[i]), 3), sun_el=round(float(el[i]), 3), sun=round(float(sun[i]), 4), sky=round(float(sky[i] * (1 - .9 * n)), 4), exposure=round(float(expo[i]), 4), haze=round(float(haze[i]), 4), cam=[round(float(x), 5) for x in (*P[i], *Q[i], Lz[i])]))
MM = np.array(MM); W_ = np.zeros((N, 8, 7)); W_[:, :, :3] = MM[:, :, :3, 3]
for k in range(8): R = MM[:, k, :3, :3]; W_[:, k, 3:] = quat(-R[:, :, 2], R[:, :, 1])                     # same convention as the camera: columns x y z
for i in range(N): rows[i]["wedges"] = [[round(float(x), 6) for x in W_[i, k]] for k in range(8)]
tmp = a.out + ".tmp"; json.dump(rows, open(tmp, "w")); os.replace(tmp, a.out)
if os.path.basename(a.out) == "flight.json":      # the same film at whole scene frames 1..1800, for tools that index by scene frame
    q = [min(range(max(0, j - 1), min(N, j + 2)), key=lambda i: abs(S_[i] - f)) for f in range(1, 1801) for j in [int(np.searchsorted(S_, f))]]; out = []
    for f, i in zip(range(1, 1801), q): e = dict(rows[i], f=f, scene_frame=float(f), rate=1.0); j = i + 1 if S_[i] < f and i + 1 < N else max(i - 1, 0); w_ = 0. if S_[j] == S_[i] or (S_[i] - CUT) * (S_[j] - CUT) < 0 else (f - S_[i]) / (S_[j] - S_[i]); w_ = float(np.clip(w_, 0, 1)); c0, c1 = np.array(rows[i]["cam"]), np.array(rows[j]["cam"]); c1[3:7] *= np.sign((c0[3:7] * c1[3:7]).sum()) or 1; c = c0 * (1 - w_) + c1 * w_; c[3:7] /= np.linalg.norm(c[3:7]); e["cam"] = [round(float(x), 5) for x in c]; out.append(e)
    json.dump(out, open(os.path.join(HERE, "flight_scene.json"), "w"))
np.savez(os.path.join(HERE, "work", "film.npz"), S=S_, rate=rt, P=P, D=D, U=U_, L=Lz, M=MM)
sp = np.linalg.norm(np.diff(P, axis=0), axis=1) * 30; an = lambda A: np.degrees(np.arccos(np.clip((A[1:] * A[:-1]).sum(1), -1, 1))) * 30; tw, tu = an(D), an(U_); ac = np.linalg.norm(np.diff(P, 2, axis=0), axis=1) * 900; ok = np.abs(S_[1:] - 1622.5) > 2; ok2 = ok[1:] & ok[:-1]
at = lambda y, o: f"{y[o].max():.0f} at film {np.where(o)[0][y[o].argmax()] + 1} (scene {S_[np.where(o)[0][y[o].argmax()]]:.0f})"
print(f"{N} film frames = {N / 30:.1f} s | slow motion used {kd:.2f} of what was asked |", {c: dict(scene=(x[0], x[1]), own_speed=x[2], rate=round(1 - kd * (1 - x[3]), 2)) for c, x in W.items()}); print("speed max", at(sp, ok), "| turn max", at(tw, ok), "| up max", at(tu, ok), "| acceleration max", at(ac, ok2)); print("loop: last to first", round(float(np.linalg.norm(P[0] - P[-1])), 2), "m, steps beside it", round(float(sp[0] / 30), 2), round(float(sp[-1] / 30), 2))
print("on-screen speed in the hero stretches", {c: int(np.median(sp[(S_[1:] > x[0] + 15) & (S_[1:] < x[1] - 15)])) for c, x in W.items() if x[1] - x[0] > 40})
if a.plots:
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
    x = np.arange(1, N + 1); q = lambda y, o, n: np.where(np.r_[[False] * n, o], np.r_[[np.nan] * n, y], np.nan); fig, ax = plt.subplots(6, 1, figsize=(16, 15), sharex=True); nm = [(1, "open")] + [(151 + 150 * i, c) for i, c in enumerate(CODES)] + [(1351, "fold"), (1623, "return")]
    sd = unit(np.cross(D, U_)); hz = unit(np.cross(D, [0, 0, 1.])); rl = np.degrees(np.arcsin(np.clip((np.cross(hz, sd) * D).sum(1), -1, 1))); rl[(S_ > 1360) & (S_ < 1690)] = np.nan
    for A_, y, l in ((ax[0], q(sp, ok, 1), "speed m/s"), (ax[1], q(ac, ok2, 2), "acceleration m/s²"), (ax[2], q(tw, ok, 1), "turn rate °/s"), (ax[3], rl, "bank ° (level flight only)"), (ax[4], rt, "scene frames per film frame"), (ax[5], [r["night"] for r in rows], "night, core height / 1000 m")): A_.plot(x, y, lw=1.2, color="#2a5fa8"); A_.set_ylabel(l); A_.grid(alpha=.25)
    ax[2].plot(x, q(tu, ok, 1), lw=.8, color="#c2552e"); ax[2].legend(["view", "up"], loc="upper left"); ax[5].plot(x, [r["core_pos"][2] / 1000 for r in rows], lw=1, color="#c2552e"); ax[5].set_xlabel("film frame")
    for s0, c in nm:
        i = int(np.searchsorted(S_, s0)) + 1
        for A_ in ax: A_.axvline(i, color="k", lw=.5, alpha=.4)
        ax[0].text(i + 6, ax[0].get_ylim()[1] * .93, c, fontsize=10)
    plt.tight_layout(); plt.savefig(os.path.join(HERE, "stills", "plots.png"), dpi=75)
