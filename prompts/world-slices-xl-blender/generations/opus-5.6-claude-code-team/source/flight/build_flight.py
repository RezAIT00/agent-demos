"""Stage 1 of the flight: the whole film in scene frames (1800), saved as flight/work/base.npz. flight/build_film.py turns it into flight.json (film frames, slow motion, the new fold). python flight/build_flight.py [--fold C] [--out flight/flight.json] [--plots]
Per frame: gap, fold (mean degrees), folds[8] (degrees, order jp eg is br us in au ke), lift, core_pos, core_scale, core_power, cut (0..1 flash of the seams), white (0..1),
sun_az (world, degrees clockwise from +Y), sun_el, sun, sky, exposure, haze, cam [x,y,z,qw,qx,qy,qz,lens]."""
import os, sys, json, argparse, numpy as np; from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
from fmath import *
from fold_versions import VERSIONS, U, V, Z
from scipy.interpolate import PchipInterpolator, Akima1DInterpolator
ap = argparse.ArgumentParser(); ap.add_argument("--fold", default="E"); ap.add_argument("--out", default=os.path.join(HERE, "work", "base.json")); ap.add_argument("--plots", action="store_true"); ap.add_argument("--stand-in", action="store_true"); ap.add_argument("--sm", type=float, default=5.); ap.add_argument("--back", type=int, default=2); ap.add_argument("--no-nudge", action="store_true"); a = ap.parse_args()
CUT = 1622                                       # orientation may jump here, everything is white
SLICE, SLAM = 31, 1752
fv = VERSIONS[a.fold]()
HP = os.path.join(HERE, "work", "heights.npz"); HM = dict(np.load(HP)) if os.path.exists(HP) else {}
def ground(cc, x, y, r=5):
    if cc not in HM: return 5.
    i, j = int((x + 480) / 4), int((y - 40) / 4); return float(HM[cc][max(0, i - r):i + r + 1, max(0, j - r):j + r + 1].max())
def stand_in(cc):
    """Gate to gate with a slow low hero pass, in local space. Used until the country's handoff.json exists."""
    g0, d0 = gate(cc, "in"); g1, d1 = gate(cc, "out"); f0 = SEG[cc][0]
    P = [(0, g0, d0), (10, g0 + d0 * 42, d0), (22, (-218, 664, 30), (.9, .42, -.05)), (36, (-128, 700, 15), (.72, .69, 0)), (56, (-98, 716, 14), (.6, .8, .02)), (80, (-66, 730, 14), (.5, .86, .04)), (104, (-28, 738, 16), (.52, .85, .05)), (122, (62, 728, 24), (.76, .64, .03)), (137, (185, 682, 26), (.92, .3, 0)), (144, g1 * [1, 1, 0] - d1 * 72 + [0, 0, 14], d1), (150, g1, d1)]
    if cc == "br": P[2:8] = [(t, (x, y, z + 42), d) for t, (x, y, z), d in P[2:8]]
    out = []
    for t, p, d in P:
        p = np.array(p, float)
        if 10 < t < 150: p[2] += ground(cc, p[0], p[1])
        elif t == 10: p[2] = max(p[2], ground(cc, p[0], p[1]) + 14)
        out.append(dict(f=f0 + t, pos=list(p), look=list(p + 200 * unit(np.asarray(d, float))), lens=22 if 30 < t < 120 else 20, roll=0))
    return out, None
def country(cc):
    p = os.path.join(ROOT, "countries", cc, "handoff.json")
    if a.stand_in or not os.path.exists(p): return (*stand_in(cc), False)
    try: h = json.load(open(p, encoding="utf-8")); cam = sorted(h["camera"], key=lambda c: c["f"]); assert len(cam) >= 4
    except Exception as e: print("bad handoff", cc, e); return (*stand_in(cc), False)
    return cam, h, True
T, P, F, UP, LN, RL = [], [], [], [], [], []       # keys on the shifted timeline: 1623..3422 so the white cut is at both ends
def key(f, pos, fwd, up, lens, roll=0.): T.append(f + 1800 if f <= CUT else f); P.append(np.asarray(pos, float)); F.append(unit(np.asarray(fwd, float))); UP.append(unit(np.asarray(up, float))); LN.append(lens); RL.append(roll)
# --- return: out of the core, straight up, over the top and back to the overview
C0 = np.array([0, 0, 0.]); P1 = U * -2250 + Z * 760
def lk(p, t): return np.asarray(t) - p
for f, u, z, tg, up, l in ((1623, 0, -190, (0, 0, -900), U, 17), (1636, -4, 236, (0, 0, -900), U, 17), (1652, -46, 741, (0, 0, -700), U, 17.5), (1672, -291, 1174, (0, 0, -450), U, 19), (1700, -998, 1412, (0, 0, -220), None, 21), (1728, -1900, 1180, (0, 0, -130), None, 23.5), (1752, -2390, 905, (0, 0, -130), None, 25.8), (1776, -2545, 755, (0, 0, -145), None, 26.8)):
    p = U * u + Z * z; key(f, p, lk(p, tg), U if up is not None else Z, l)
# --- opening: the whole rim, the torn underside with the falls and cloud below it are in the first (and last) frame
for f, u, v, z, tg, l in ((1, -2480, 0, 692, Z * -145, 26.9), (15, -2350, 0, 680, Z * -140, 26.6), (30, -2140, 0, 656, Z * -115, 25.4), (46, -1800, -4, 606, Z * -60, 23.4), (62, -1340, -20, 530, U * 60 - V * 20 - Z * 85, 21), (78, -775, -62, 425, U * 330 - V * 90, 20), (92, -290, -125, 300, U * 640 - V * 110, 19.5), (106, 130, -190, 185, U * 860 - V * 40, 19.5), (120, 480, -190, 105, U * 900 + V * 160 + Z * 25, 20), (133, 685, -120, 62, U * 830 + V * 420 + Z * 25, 20), (143, 748, -45, 48, U * 780 + V * 500 + Z * 30, 20)):
    p = U * u + V * v + Z * z; key(f, p, lk(p, tg), Z, l)
# --- countries
SUN, used = [], {}
for cc in CODES:
    cam, h, real = country(cc); used[cc] = real; k = CODES.index(cc); A, t = wedge(cc, GAP); f0 = SEG[cc][0]
    fs = np.array([c["f"] for c in cam], float); fs = f0 + (fs - fs[0]) * 150 / (fs[-1] - fs[0])
    n = len(cam) if cc == "ke" else len(cam) - 1       # the exit gate is the next country's entry gate
    for i in range(n):
        c = cam[i]; p = np.asarray(c["pos"], float); d = np.asarray(c["look"], float) - p
        if f0 + 150 - fs[i] < 2 and i < len(cam) - 1: continue
        key(min(fs[i], 1350.999), A @ p + t, A @ d, Z, c.get("lens", 22), c.get("roll", 0))
    s = (h or {}).get("sun", {}); SUN.append((f0 + 74, s.get("az", 285) + 45 * k, s.get("el", 14), s.get("sun", 5.5), s.get("sky", .07), (h or {}).get("haze", {}).get("density", 1.)))
for f, p, d, u, l in fv["keys"]: key(f, p, d, u, l)
o = np.argsort(T); T, P, F, UP, LN, RL = (np.array(x, float)[o] for x in (T, P, F, UP, LN, RL)); T, i = np.unique(T, return_index=True); P, F, UP, LN, RL = P[i], F[i], UP[i], LN[i], RL[i]
g = np.arange(CUT + 1, CUT + 1801, dtype=float); fr = ((g - 1) % 1800 + 1).astype(int)
SM, BACK = a.sm, a.back
def sp(Y, s): q = Akima1DInterpolator(T, Y, method="makima")(np.clip(g, T[0], T[-1])); return gauss(q, s) if s else q
raw = sp(P, 0); pos = gauss(raw, SM)
inland = (ss(150, 175, fr) * (1 - ss(1330, 1350, fr)))[:, None]
for _ in range(BACK): pos = pos + gauss(raw - pos, SM) * inland      # put back what the smoothing cut off the corners, so the camera stays on the agents' paths
fwd = unit(sp(F, 6.)); up = unit(sp(UP, 8.)); lens = sp(LN, 8.); roll = sp(RL, 6.)
NUDGE = [(203, 1., 14), (215, .7, 6), (226, -.35, 4), (291, 1.3, 6), (356, .9, 6), (477, .5, 7), (486, .9, 10), (588, 8.5, 9), (592, .35, 5), (668, .6, 6), (773, 1.5, 6), (921, 1.7, 6), (964, .3, 10), (1079, .6, 5), (1085, .5, 6), (1101, 1.3, 6), (1237, 3.8, 7), (1257, 1.95, 14), (1285, 1.1, 14), (1299, 2.6, 7)]      # (frame, metres up, width): small lifts (or dips, under a bridge) where the agents' own path is lower than 1.5 m, from clearance.py. Real paths only
for f_, dz, w_ in ([] if a.no_nudge else NUDGE): pos[:, 2] += dz * np.exp(-((fr - f_) / w_) ** 2) * used[next(c for c in CODES if SEG[c][0] <= f_ <= SEG[c][0] + 150)]
PUSH = [("ke", 1230, (-.924, -.383, 0), 8., 9)]       # (land, frame, direction in the land's own space, metres, width): more distance to Kenya's wall, so the finds in it can be read
for c_, f_, d_, m_, w_ in ([] if a.no_nudge else PUSH): pos += used[c_] * m_ * np.exp(-((fr - f_) / w_) ** 2)[:, None] * (wedge(c_, GAP)[0] @ np.array(d_, float))
TILT = [(1193, 6., 9)]                              # (frame, degrees up, width): Kenya's skyline stays in the picture while we leave the harbour
for f_, d_, w_ in ([] if a.no_nudge else TILT): x = np.radians(d_ * np.exp(-((fr - f_) / w_) ** 2))[:, None]; fwd = unit(fwd * np.cos(x) + unit(up - fwd * (up * fwd).sum(1, keepdims=True)) * np.sin(x))
TURN = 80.                                          # deg/s. A faster turn starts earlier and ends later instead, the path itself is untouched
for _ in range(60):
    w = np.degrees(np.linalg.norm(np.gradient(fwd, axis=0), axis=1)) * 30; hot = (w > TURN) & (fr != CUT) & (np.abs(g - g[0]) > 8) & (np.abs(g - g[-1]) > 8)
    if not hot.any(): break
    m = np.clip(gauss(ndimage.binary_dilation(hot, iterations=22).astype(float), 8.), 0, 1)[:, None]; fwd = unit(fwd * (1 - m) + unit(gauss(fwd, 7.)) * m)
vel = np.gradient(pos, axis=0) * 30; acc = np.gradient(vel, axis=0) * 30
side = unit(np.cross(fwd, up)); lat = (acc * side).sum(1); bank = 22 * np.tanh(gauss(lat, 11) / 420.)
free = np.where(fr < 1351, ss(20, 70, fr) * (1 - .75 * np.exp(-((fr - 151) / 14.) ** 2)), 1 - ss(1352, 1380, fr)) * np.where(fr > 1500, 0, 1)      # auto bank only in normal gravity
roll = roll + np.clip(bank, -25, 25) * free; r_ = np.abs(roll); roll = np.sign(roll) * np.where(r_ > 14, 14 + 10.5 * np.tanh((r_ - 14) / 10.5), r_);      # soft limit, never flat
CALM = [(1130, 1182, 16.)]                           # (from, to, degrees): the Opera House must not look as if it falls over
for f0_, f1_, m_ in CALM: x = ss(f0_ - 14, f0_, fr) * (1 - ss(f1_, f1_ + 14, fr)); roll = roll * (1 - x) + m_ * np.tanh(roll / m_) * x
q = np.radians(roll)[:, None]; u2 = unit(np.cross(side, fwd)); up = u2 * np.cos(q) + side * np.sin(q)
Q = np.empty((1800, 4)); Q[:] = quat(fwd, up)
# --- the world
f = fr.astype(float); ret = f > CUT
folds = np.stack([fv["fold"](x) for x in f]); gap = np.array([fv["gap"](x) for x in f], float); end = np.array([38., 40, 37, 39, 38, 36, 39, 37])     # in the white the closed world becomes an open flower, so land is there as soon as the white clears
d = np.array([0, 1, 2, 3, 4, 3, 2, 1.]) * 4.5
rf = np.stack([np.where(True, end * (1 - ss(1636, 1712, f - w)) - 5. * np.sin(np.pi * np.clip((f - w - 1700) / 46, 0, 1)) ** 2 * (f - w < 1746), 0) for w in d], 1) if False else np.stack([end[i] * (1 - ss(1632 + d[i], 1722 + d[i], f)) for i in range(8)], 1)
folds = np.where(ret[:, None], rf, np.where(f[:, None] < 1351, 0, folds))
op = 7 * ss(SLICE - 1, SLICE + 2, f) + 143 * (1 - np.exp(-np.maximum(0, f - SLICE - 1) / 13)) * ss(SLICE, SLICE + 14, f); op = np.where(f > 135, op + (150 - op) * ss(135, 150, f), op)
rg = 14 + 76 * ss(1650, 1715, f) ; sl = np.clip((f - (SLAM - 16)) / 16, 0, 1); rg = rg * (1 - sl ** 2.6)
gap = np.where(ret, rg, np.where(f < 151, op, np.where(f < 1351, 150., gap)))
core = np.array([fv["core"](x) for x in f]); ce = np.array([-560., 2.4, 4.2]); q = ss(1640, 1735, f)[:, None]; core = np.where(ret[:, None], ce * (1 - q) + np.array([-250, 1, 1.]) * q, np.where(f[:, None] < 1351, [-250, 1, 1.], core))
cut = np.exp(-((f - SLICE) / 3.2) ** 2) * (f <= 70) + np.exp(-((f - SLAM - 1) / 5.) ** 2) * (f > 1700); white = np.where(ret, 1 - ss(1623, 1637, f), ss(1604, 1619, f) * (f > 1500))
S = np.array(sorted([(x[0], *x[1:]) for x in SUN])); tt = np.r_[S[:, 0], S[0, 0] + 1800]; ff = np.where(f < S[0, 0], f + 1800, f)
def sun(c, w=0): y = np.r_[S[:, c], S[0, c] + w]; return PchipInterpolator(tt, y)(ff)
saz, sel, sst, sky, haze = sun(1, 360) % 360, sun(2), sun(3), sun(4), sun(5); wf = np.where(ret, 1 - ss(1640, 1730, f), ss(1390, 1530, f)); sel = sel * (1 - wf) + 7. * wf; sst = sst * (1 - .45 * wf); ov = np.where(f < 200, 1 - ss(40, 150, f), ss(1660, 1760, f)); sel = sel * (1 - ov) + 11. * ov
expo = -.35 * wf * (1 - white)
lift = np.zeros(1800); lift += np.where((f > SLAM) & (f < SLAM + 40), 5. * np.exp(-(f - SLAM) / 9) * np.sin((f - SLAM) / 4.2), 0)
rows = []
for i in np.argsort(fr):
    rows.append(dict(f=int(fr[i]), gap=round(float(gap[i]), 4), fold=round(float(folds[i].mean()), 4), folds=[round(float(x), 4) for x in folds[i]], lift=round(float(lift[i]), 4), core_pos=[0, 0, round(float(core[i, 0]), 3)], core_scale=round(float(core[i, 1]), 4), core_power=round(float(core[i, 2]), 4), cut=round(float(cut[i]), 4), white=round(float(white[i]), 4),
                     sun_az=round(float(saz[i]), 3), sun_el=round(float(sel[i]), 3), sun=round(float(sst[i]), 4), sky=round(float(sky[i]), 4), exposure=round(float(expo[i]), 4), haze=round(float(haze[i]), 4), cam=[round(float(x), 5) for x in (*pos[i], *Q[i], lens[i])]))
json.dump(rows, open(a.out, "w")); np.savez(os.path.join(HERE, "work", "base.npz"), rows=np.array([json.dumps(r) for r in rows]), pos=pos[np.argsort(fr)], fwd=fwd[np.argsort(fr)], up=up[np.argsort(fr)], lens=lens[np.argsort(fr)], roll=roll[np.argsort(fr)], real=np.array([used[c] for c in CODES])); o = np.argsort(fr); sp_ = np.linalg.norm(vel, axis=1); w = np.degrees(np.linalg.norm(np.gradient(fwd, axis=0), axis=1)) * 30
print("fold", a.fold, "real paths:", [c for c in CODES if used[c]], "max speed", round(sp_.max()), "at", fr[sp_.argmax()], "| max turn deg/s", round(w[6:-6].max()), "at", fr[6 + w[6:-6].argmax()], "| max roll", round(np.abs(roll).max(), 1), "| loop gap", np.round(np.linalg.norm(pos[fr == 1][0] - pos[fr == 1800][0]), 2), "m vs step", np.round(np.linalg.norm(pos[fr == 2][0] - pos[fr == 1][0]), 2))
if a.plots:
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
    x = fr[o]; s = np.arange(1800) + 1; fig, ax = plt.subplots(6, 1, figsize=(15, 14), sharex=True)
    for A_, y, l in ((ax[0], sp_[o], "speed m/s"), (ax[1], np.linalg.norm(acc, axis=1)[o], "acceleration m/s2"), (ax[2], w[o], "turn rate deg/s"), (ax[3], roll[o], "bank deg"), (ax[4], lens[o], "lens mm")): A_.plot(x, y, lw=1); A_.set_ylabel(l); A_.grid(alpha=.3)
    ax[2].set_ylim(0, 200); ax[5].plot(x, folds[o], lw=1); ax[5].plot(x, gap[o], "k", lw=1); ax[5].set_ylabel("folds deg, gap m (black)"); ax[5].grid(alpha=.3); [q.set_xticks(range(0, 1801, 150)) for q in ax]; plt.tight_layout(); plt.savefig(os.path.join(HERE, "stills", "plots.png"), dpi=75)
