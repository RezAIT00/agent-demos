"""CAMERA: the performance of the eye. Writes core/camera.json + core/events.json.   venv python work/CAMERA/build_camera.py [--dry]
Order: footfalls -> body (neck pivot) path -> gait/breath/sway -> gaze targets (world points, saccade + head follow) -> eye position (neck geometry) -> roll, focus, lids, exposure guess.
The gaze is aimed at WORLD POINTS from the bobbing eye, so whatever he looks at stays still while he walks: that is the vestibulo-ocular reflex."""
import sys, os, json, math
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d as gf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, os.path.join(ROOT, "core"))
import layout as L, ground
from score import *                                  # the performance itself: STEPS, GAZE, BLINKS, STS, DOOR ... (score.py)
FPS, N = L.FPS, L.FRAMES; t = np.arange(N) / FPS; R = np.random.default_rng(SEED); D2R = math.pi / 180
F = lambda s: int(1 + round(s * FPS))                # seconds -> frame
def sm(x, s): return gf(x, s * FPS, axis=0, mode="nearest")
def mj(u): u = np.clip(u, 0, 1); return u ** 3 * (10 - 15 * u + 6 * u * u)
def skew(u, p): u = np.clip(u, 0, 1); return mj(u ** p)                   # p<1: early peak, long settle
def noise(rms, lo, hi, beta=1.0, seed=0):                                 # 1/f drift from sines, zero mean
    r = np.random.default_rng(SEED * 1000 + seed); f = np.geomspace(lo, hi, 26); a = f ** (-beta / 2); ph = r.uniform(0, 2 * math.pi, 26); f = f * r.uniform(.93, 1.07, 26)
    y = (a[:, None] * np.sin(2 * math.pi * f[:, None] * t + ph[:, None])).sum(0); y -= y.mean(); return y / y.std() * rms

# ---------- 1. feet ----------
def support(x, y):
    if y < 0.0: return .011 if -2.78 < x < -1.18 and -3.77 < y < -1.47 else 0.0      # LIVING's rug
    return L.PATIO["z"] if y < L.LAWN["y0"] else float(ground.z(x, y)) + getattr(ground, "SOLE", .012)
feet = []; prev_yaw = L.CHAIR["face_deg"]
P = [STAND0] + [s[2:4] for s in STEPS]
for i, s in enumerate(STEPS):
    T, foot, x, y, yaw, kind = s; a, b = P[i], P[min(i + 2, len(P) - 1)]
    if yaw is None: yaw = math.degrees(math.atan2(-(b[0] - a[0]), b[1] - a[1]))
    yaw = prev_yaw + (yaw - prev_yaw + 180) % 360 - 180; prev_yaw = yaw
    sd = -1 if foot == "L" else 1; w = (.055 if kind == "walk" else .105) + R.normal(0, .006); c, sn = math.cos(yaw * D2R), math.sin(yaw * D2R)
    fx, fy = x + sd * w * c - .04 * sn, y + sd * w * sn + .04 * c                               # right of heading = (cos yaw, sin yaw)
    if T in SOLE_AT: fx, fy = SOLE_AT[T]
    feet.append(dict(t=T, foot=foot, x=fx, y=fy, z=support(fx, fy), yaw=yaw - sd * (6 + R.normal(0, 1.5)), body=(x, y), body_yaw=yaw, kind=kind))
# ---------- 2. body path: over each foot at mid stance ----------
A = [(0.0, *STAND0, L.CHAIR["face_deg"], 0.0)]; first = feet[0]["t"]; A.append((first - .42, *STAND0, L.CHAIR["face_deg"], 0.0)); mids = []
for i, f in enumerate(feet):
    nxt = feet[i + 1]["t"] if i + 1 < len(feet) else 99; gap = nxt - f["t"]; d = min(gap, .80)
    tm = f["t"] + .5 * d if gap < 1.0 else f["t"] + .34; mids.append(tm); A.append((tm, *f["body"], f["body_yaw"], f["z"]))
    if gap >= 1.0 and nxt < 99: A.append((nxt - .46, f["body"][0], f["body"][1], f["body_yaw"], f["z"]))   # stands until the next toe-off
A.append((61.0, *A[-1][1:])); h0, h1 = HOLD[0][0], HOLD[-1][0]; A = [r for r in A if not h0 - .02 < r[0] < h1 + .02] + [(a_, x_, y_, 0.0, 0.0) for a_, x_, y_ in HOLD]; A = np.array(sorted(A)); tt = A[:, 0]; keep = np.r_[True, np.diff(tt) > 1e-3]; A = A[keep]; tt = A[:, 0]
bx, by = (sm(PchipInterpolator(tt, A[:, k])(t), .085) for k in (1, 2)); torso = sm(PchipInterpolator(tt, A[:, 3])(t), .16)
speed = np.hypot(np.gradient(bx), np.gradient(by)) * FPS
# support height under the body: going down, the head drops until just after contact; going up, it rises over the new foot
Z = [(0, 0.0)]; zp = 0.0
for i, f in enumerate(feet):
    pm = mids[i - 1] if i else f["t"] - .4; dz = f["z"] - zp
    if dz < -.03: Z += [(pm + .06, zp), (f["t"] + .09, f["z"] - .010)]
    elif dz > .03: Z += [(f["t"] + .05, zp - .004)]
    Z.append((mids[i] + (.07 if dz > .03 else 0), f["z"])); zp = f["z"]
Z.append((61, zp)); Z = np.array(Z); Z = Z[np.r_[True, np.diff(Z[:, 0]) > 1e-3]]; zs = sm(PchipInterpolator(Z[:, 0], Z[:, 1])(t), .075)
# ---------- 3. gait: two rises per stride, one sway per stride, every step a little different ----------
bob = np.zeros(N); surge = np.zeros(N); lat = [(0, 0.0), (first - .75, 0.0), (first - .28, -.030)]; thud = np.zeros(N); rollg = [(0, 0.0), (first - .4, 0.0)]
for i, f in enumerate(feet):
    a, b = P[i], P[i + 1]; ln = math.dist(a, b); nxt = feet[i + 1]["t"] if i + 1 < len(feet) else f["t"] + .7; d = min(nxt - f["t"], .85); soft = f["y"] > 3.6; k = R.uniform(.84, 1.16)
    pp = .64 * ln * ln / (8 * .90) * k * (.86 if soft else 1.0); u = (t - f["t"] - .07) / d; bob += np.where((u > 0) & (u < 1), pp * (np.sin(math.pi * np.clip(u, 0, 1)) ** 2 - .5) * np.where(u < .5, 1, 1), -0.0)
    surge += np.where((u > 0) & (u < 1), .0075 * min(1.2, ln / .55) * k * np.sin(2 * math.pi * np.clip(u, 0, 1)), 0)
    e = t - f["t"] - .02; thud += np.where(e > 0, -(.0010 if soft else .0019) * min(1, ln / .5) * k * np.sin(2 * math.pi * 6.0 * e) * np.exp(-np.maximum(e, 0) / .07), 0)
    sd = -1 if f["foot"] == "L" else 1; w = (.017 if f["kind"] == "walk" else .011) * R.uniform(.8, 1.25) * min(1.25, max(.55, d / .6)); lat.append((mids[i], sd * w)); rollg.append((mids[i], sd * .42 * R.uniform(.6, 1.3) * min(1, ln / .5)))
    if nxt - f["t"] > 1.0 or i + 1 == len(feet): lat.append((mids[i] + .5, 0.0)); rollg.append((mids[i] + .5, 0.0)); 
    if nxt - f["t"] > 1.6: lat += [(nxt - .72, 0.0), (nxt - .30, sd * .026)]
bob = sm(bob, .035); lat.append((61, 0)); rollg.append((61, 0)); g = lambda K, s: sm(PchipInterpolator(*np.array(sorted(dict(K).items())).T)(t), s); lat = g(lat, .07); rollg = g(rollg, .07)
still = np.clip(1 - speed / .35, 0, 1); still = sm(still, .25); seated = np.clip((STS[0][0] + .3 - t) / .5, 0, 1); up = sm(np.interp(t, *np.array(LOOKUP).T), .3)
ap = noise(.0042, .06, .9, 1.3, 1) * (.35 + .65 * still) * (1 + .6 * up) * (1 - .6 * seated); ml = noise(.0034, .06, .9, 1.3, 2) * (.35 + .65 * still) * (1 + .6 * up) * (1 - .6 * seated)
for (T, side) in WEIGHT: ml += side * .017 * (mj((t - T) / 1.1) - mj((t - T - 3.6) / 1.4))        # settles on one leg, comes back
rate = np.interp(t, *np.array(BREATH).T); phb = 2 * math.pi * np.cumsum(rate) / FPS; br = np.sin(phb) + .25 * np.sin(2 * phb + .6); deep = sum(np.exp(-((t - T) / 1.0) ** 2) for T in SIGHS)
zb = .0021 * br * (1 + 1.2 * deep) + .0045 * deep
# ---------- 4. neck pivot in the world: seat -> stand blend ----------
S = np.array(STS); fz = PchipInterpolator(S[:, 0], S[:, 2]); ff = PchipInterpolator(S[:, 0], S[:, 1]); ts = np.clip(t, S[0, 0], S[-1, 0]); sv = np.subtract(STAND0, SEAT0); sD = np.linalg.norm(sv); sv = sv / sD
sf = sm(ff(ts), .055); sz = sm(fz(ts), .055); stsT = S[-1, 0]; c, sn = np.cos(torso * D2R), np.sin(torso * D2R)
nx = bx + (sf - S[-1, 1]) * sv[0] + lat * c + ml * c - ap * sn; ny = by + (sf - S[-1, 1]) * sv[1] + lat * sn + ml * sn + ap * c
surge = sm(surge, .04); nx0 = -np.sin(torso * D2R) * surge; ny0 = np.cos(torso * D2R) * surge
drop = np.interp(np.clip(speed, 0, 1.2), (0, .9, 1.05), (0, .017, .025)); lean = sm(PchipInterpolator(*np.array(LEAN)[:, [0, 1]].T)(t), .10); leanz = sm(PchipInterpolator(*np.array(LEAN)[:, [0, 2]].T)(t), .10)
nx += nx0; ny += ny0; nx += -np.sin(torso * D2R) * lean; ny += np.cos(torso * D2R) * lean
nz = sz + zs + bob + thud + zb - drop + leanz
# ---------- 5. gaze ----------
def angles(eye, k):
    g = GAZE[k]; tg = g["to"]
    if callable(tg): p = np.array([tg(x) for x in t])
    elif len(tg) == 2: return np.full(N, float(tg[0])), np.full(N, float(tg[1]))
    elif g.get("rel"): h = torso * D2R; p = np.stack([bx - np.sin(h) * tg[1] + np.cos(h) * tg[0], by + np.cos(h) * tg[1] + np.sin(h) * tg[0], zs + tg[2]], 1)
    else: p = np.tile(np.array(tg, float), (N, 1))
    d = p - eye; return np.degrees(np.unwrap(np.arctan2(-d[:, 0], d[:, 1]))), np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
def curves(T, amp, slow, sd):
    """eye part jumps first (capped so the picture never whips), head follows and settles, a last small corrective glance finishes it"""
    ce = min(.72, EYE_CAP / max(amp, 1e-3)); cor = .055 if amp > 16 else 0.0; De = (.16 + .0030 * min(amp, 60)) * (1 + .15 * sd); Dh = (.38 + .0098 * amp) * slow * (1 + .08 * sd); lagh = .05 + .03 * abs(sd)
    H = skew((t - T - lagh) / Dh, .78); E = skew((t - T) / De, .86); C = skew((t - T - lagh - Dh * .97 - .07) / .15, .9)
    return ce * E + (1 - ce - cor) * H + cor * C, H
J = np.random.default_rng(SEED + 7); sds = J.normal(0, 1, (len(GAZE), 3)).clip(-1.5, 1.5)
def cube(ax, deg):
    a = np.asarray(deg) * D2R; c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a)
    m = dict(z=(c, -s, z, s, c, z, z, z, o), x=(o, z, z, z, c, -s, z, s, c), y=(c, z, s, z, o, z, -s, z, c))[ax]; return np.stack(m, -1).reshape(*a.shape, 3, 3)
NF, NU = .085, .125                                     # eye in front of / above the pivot in the neck: 40 deg down = 6 cm forward, 8 cm lower, as in life
eye = np.stack([nx, ny, nz + NU], 1)
for it in range(7):
    Y, Pp = angles(eye, 0); HY, HP = Y.copy(), Pp.copy(); info = [dict(yaw=Y[0], amp=0)]; Yk, Pk = Y, Pp; wdist = np.zeros(N, int)
    for k in range(1, len(GAZE)):
        T = GAZE[k]["t"]; i0 = min(N - 1, int(T * FPS)); a, b = angles(eye, k); a = a + 360 * round((Y[i0] - a[i0]) / 360)
        i1 = min(N - 1, i0 + 14); amp = math.hypot((a[i1] - Y[i0]) * math.cos(b[i1] * D2R * .5), b[i1] - Pp[i0]); sl = GAZE[k].get("slow", 1.0)
        wy, hy = curves(T, amp, sl, sds[k, 0]); wp, hp = curves(T + .012 + .02 * abs(sds[k, 1]), amp, sl * 1.06, sds[k, 1])      # yaw leads pitch a touch: the path curves
        Y = Y + wy * (a - Y); Pp = Pp + wp * (b - Pp); HY = HY + hy * (a - HY); HP = HP + hp * (b - HP); wdist[t >= T] = k; info.append(dict(amp=amp))
    hy_, hp_ = sm(HY, .07), sm(HP, .07) * .84
    hroll = np.zeros(N)
    Rm = cube("z", hy_) @ cube("x", hp_); off = Rm @ np.array([0, NF, NU]); new = np.stack([nx, ny, nz], 1) + off
    err = np.abs(new - eye).max(); eye = eye + (new - eye) * (.8 if it < 5 else 1)
print("eye/gaze loop residual %.5f m" % err)
# small looks around the thing he is looking at: quick little steps, never a jitter
mz = np.random.default_rng(SEED + 3); gx = np.zeros(N); gy = np.zeros(N); cx = cy = 0.0; tn = .5; ons = [g["t"] for g in GAZE]; micro = []
while tn < 59.0:
    if all(not (-.55 < tn - o < .95) for o in ons + [m_[0] for m_ in MICRO0]):
        amp = mz.uniform(.45, 1.35) * (.55 if np.interp(tn, t, speed) > .3 else 1); ang = mz.uniform(0, 2 * math.pi); nxx, nyy = (-.35 * cx + amp * math.cos(ang)), (-.35 * cy + .62 * amp * math.sin(ang)); d = mz.uniform(.10, .15)
        w = skew((t - tn) / d, .85); gx += (nxx - cx) * w; gy += (nyy - cy) * w; cx, cy = nxx, nyy; micro.append(round(tn, 2))
    tn += mz.uniform(.55, 1.25)
for tn, ax_, ay_ in MICRO0: w = skew((t - tn) / .16, .85) * (1 - mj((t - next(o for o in ons if o > tn)) / .5)); gx -= ax_ * w; gy += ay_ * w
walk = sm(np.clip(speed / .8, 0, 1), .2)
yaw = Y + gx + noise(.24, .07, 1.0, 1.3, 4) - lat * 9 * walk; pit = Pp + gy + noise(.20, .07, 1.0, 1.3, 5) + .10 * br * still - bob * 7
yr = np.gradient(sm(hy_, .10)) * FPS; roll = .017 * yr + rollg + noise(.42, .04, .6, 1.4, 6) + sm(PchipInterpolator(*np.array(TILT).T)(t), .22)
yaw, pit, roll = sm(yaw, .012), sm(pit, .012), sm(roll, .05)
M = cube("z", yaw) @ cube("x", 90 + pit) @ cube("z", roll)
def quat(m):
    from scipy.spatial.transform import Rotation as Ro
    q = Ro.from_matrix(m).as_quat()[:, [3, 0, 1, 2]]
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0: q[i] = -q[i]
    return q
Q = quat(M)
# ---------- 6. focus: dioptres, latency then a soft settle ----------
gd = np.zeros(N)
for k in range(len(GAZE)):
    m = wdist == k; g = GAZE[k]
    if "focus" in g: gd[m] = g["focus"]
    elif "focus_pt" in g: gd[m] = np.linalg.norm(np.array(g["focus_pt"]) - eye, axis=1)[m]
    else:
        tg = g["to"]; p = np.array([tg(x) for x in t]) if callable(tg) else np.stack([bx - np.sin(torso * D2R) * tg[1], by + np.cos(torso * D2R) * tg[1], zs + tg[2]], 1) if g.get("rel") else np.tile(np.array(tg, float), (N, 1)); gd[m] = np.linalg.norm(p - eye, axis=1)[m]
di = 1 / np.clip(gd, .25, 60); lagf = int(.17 * FPS); di = np.r_[np.full(lagf, di[0]), di[:-lagf]]; s1 = s2 = di[0]; fo = np.zeros(N)
for i in range(N): s1 += (di[i] - s1) * (1 - math.exp(-1 / FPS / .065)); s2 += (s1 - s2) * (1 - math.exp(-1 / FPS / .065)); fo[i] = s2
fo = 1 / np.maximum(fo + noise(.018, .3, 2.2, .8, 8), 1 / 60)                  # accommodation is never perfectly quiet
# ---------- 7. lids ----------
lid = sm(np.interp(t, *np.array(SQUINT).T), .10)
def blink(T, close=.12, hold=.035, op=.21, depth=1.0):
    a = mj((t - T) / close) ; b = 1 - np.clip((t - T - close - hold) / op, 0, 1); b = np.where(t > T + close + hold, b ** 1.7, 1); return depth * np.minimum(a, b)
for b in BLINKS: lid = np.maximum(lid, blink(*b))
T, c_, = LAST_BLINK; u = np.clip((t - T) / c_, 0, 1); lid = np.maximum(lid, .30 * mj(u / .45) + .70 * mj((u - .36) / .64)); lid = np.clip(lid, 0, 1)
# ---------- 7b. where the fovea really is, relative to the picture centre (deg right, up): it lands early, the picture follows ----------
GY, GP = angles(eye, 0)
for k in range(1, len(GAZE)):
    a, b = angles(eye, k) if "eye" not in GAZE[k] else (lambda d_: (np.degrees(np.unwrap(np.arctan2(-d_[:, 0], d_[:, 1]))), np.degrees(np.arctan2(d_[:, 2], np.hypot(d_[:, 0], d_[:, 1])))))(np.array(GAZE[k]["eye"]) - eye)
    i0 = min(N - 1, int(GAZE[k]["t"] * FPS)); a = a + 360 * round((GY[i0] - a[i0]) / 360); u = np.clip((t - GAZE[k]["t"]) / (.045 + .0012 * min(60, info[k]["amp"])), 0, 1); u = mj(u); GY = GY + u * (a - GY); GP = GP + u * (b - GP)
ox, oy = -(GY - Y) * np.cos(pit * D2R), GP - Pp; m = np.hypot(ox, oy); lim = 17 * np.tanh(m / 17) / np.maximum(m, 1e-6); ox, oy = sm(ox * lim, .012), sm(oy * lim, .012)
# ---------- 8. exposure: first guess, or whatever LIGHT/VISION publish in core/exposure.json ----------
ev = np.interp(t, *np.array(EV).T); e = np.zeros(N); s = ev[0]
for i in range(N): tau = .32 if ev[i] < s else 1.1; s += (ev[i] - s) * (1 - math.exp(-1 / FPS / tau)); e[i] = s
src = "CAMERA guess"; xp = os.path.join(ROOT, "core", "luminance.json")
if os.path.exists(xp):
    j = json.load(open(xp)).get("ev")
    if j and len(j) == N: e = np.array(j, float); src = "LIGHT core/luminance.json (preview only; the film uses VISION core/eye.json)"
# ---------- write ----------
data = [[round(float(x), 5) for x in (*eye[i], *Q[i], HFOV, fo[i], e[i], lid[i])] for i in range(N)]
rig = [[round(float(x), 4) for x in (nx[i], ny[i], nz[i], torso[i], hy_[i], hp_[i], roll[i], bx[i], by[i], zs[i])] for i in range(N)]
ang = [[round(float(yaw[i]), 3), round(float(pit[i]), 3), round(float(roll[i]), 3)] for i in range(N)]
cam = dict(fps=FPS, frames=N, version=VERSION, columns="x,y,z,qw,qx,qy,qz,hfov_deg,focus_m,exposure_ev,lid(0 open..1 shut; .05-.3 = squint)", exposure_source=src, exposure_note="placeholder, VISION owns adaptation (core/eye.json)", data=data, angles_columns="yaw(+left of +Y, unwrapped),pitch(+up),roll(+head tilts left)", angles=ang,
           rig_columns="neck pivot x,y,z (mid-neck, eye = pivot + R(head_yaw, head_pitch) * (0, .085 forward, .125 up)), torso_yaw, head_yaw, head_pitch, head_roll, body x,y over the feet, support height", rig=rig)
ff_ = []
for i, f in enumerate(feet):
    same = [g for g in feet[i + 1:] if g["foot"] == f["foot"]]; nxt = feet[i + 1]["t"] if i + 1 < len(feet) else None
    toe = round((max(nxt + .12, same[0]["t"] - .48) if feet[i + 1]["foot"] != f["foot"] else nxt - .48) if same else 60, 3)                  # a standing foot stays down until its own next swing
    ff_.append(dict(i=i, t=f["t"], f_on=F(f["t"]), f_off=F(toe), yaw_deg=round(f["yaw"], 1), foot=f["foot"], contact=F(f["t"]), contact_s=f["t"], toe_off=F(toe), toe_off_s=toe, x=round(f["x"], 3), y=round(f["y"], 3), z=round(f["z"], 4), yaw=round(f["yaw"], 1), kind=f["kind"], surface="lawn" if f["y"] > 3.6 else "patio" if f["y"] > 0 else "floor"))
gz = [dict(start=F(g["t"]), start_s=g["t"], end=F(GAZE[k + 1]["t"]) - 1 if k + 1 < len(GAZE) else N, name=g["name"], why=g.get("why", ""), at="moving" if callable(g["to"]) else ("body-relative" if g.get("rel") else "direction yaw,pitch" if len(g["to"]) == 2 else "point"), to=None if callable(g["to"]) else list(g["to"]),
           yaw=round(float(Y[min(N - 1, int(g["t"] * FPS) + 18)]), 1), pitch=round(float(Pp[min(N - 1, int(g["t"] * FPS) + 18)]), 1), turn_deg=round(info[k]["amp"], 1)) for k, g in enumerate(GAZE)]
cross = lambda y0, a, b, sgn: next(i + 1 for i in range(F(a) - 1, N) if (eye[i, 1] - y0) * sgn > 0)
beats = {k: F(v) for k, v in BEATS.items()}; beats.update(threshold_out=cross(0, 13, 16, 1), threshold_in=cross(0, 47, 52, -1), eye_over_lawn=cross(3.6, 15, 20, 1), eye_over_patio_again=cross(3.6, 43, 48, -1), end=N)
ev_ = dict(version=VERSION, fps=FPS, note="frame = 1 + round(t*30). *_s are seconds. Owner CAMERA. Foot x,y,z = centre of the sole on the ground, yaw = toe direction (+ = left of +Y, unwrapped).",
           steps=[dict(foot=f["foot"], t=f["t"]) for f in feet], beats=dict(sorted(beats.items(), key=lambda k: k[1])), beats_s={k: round((v - 1) / FPS, 2) for k, v in sorted(beats.items(), key=lambda k: k[1])},
           feet_start=dict(L=dict(x=round(STAND0[0] - .12, 3), y=round(STAND0[1] + .02, 3), z=0.011, yaw=14), R=dict(x=round(STAND0[0] + .12, 3), y=round(STAND0[1] - .0, 3), z=0.011, yaw=2)), footfalls=ff_,
           door=dict(note="suggested curves, key = [frame, value]; DOOR's core/door.json wins if it differs", lever_deg=[[F(a), b] for a, b in LEVER], open_deg=[[F(a), b] for a, b in DOOR_KEYS]),
           leaf=LEAF, falling_leaf=[[F(a), *map(lambda v: round(float(v), 3), fall(a))] for a in np.arange(FALL[0][0], FALL[-1][0] + .01, .1)], bird=BIRD, gaze=gz, blinks=[dict(start=F(b[0]), shut=F(b[0] + (b[1] if len(b) > 1 else .12)), open=F(b[0] + .365)) for b in BLINKS] + [dict(start=F(LAST_BLINK[0]), shut=F(LAST_BLINK[0] + LAST_BLINK[1]), open=None, last=True)],
           sit_to_stand=[dict(t=a, forward=b, neck_z=c) for a, b, c in STS], breaths_note="breathing phase, sin>0 = lungs full", breath=[round(float(x), 3) for x in br[::3]])
np.savez(os.path.join(HERE, "last.npz"), eye=eye, yaw=yaw, pit=pit, roll=roll, focus=fo, lid=lid, ev=e, speed=speed, torso=torso, hy=hy_, hp=hp_, Q=Q, bx=bx, by=by, zs=zs, neck=np.stack([nx, ny, nz], 1), gd=gd)
if "--dry" in sys.argv: json.dump(cam, open(os.path.join(HERE, "draft.json"), "w"))
else:
    gz_ = dict(version=VERSION, note="fovea relative to the frame centre, degrees right / up", data=[[round(float(a), 3), round(float(b), 3)] for a, b in zip(ox, oy)])
    for n, o in (("camera.json", cam), ("events.json", ev_), ("gaze.json", gz_)):
        p = os.path.join(ROOT, "core", n); json.dump(o, open(p + ".tmp", "w"), **(dict(indent=1) if n == "events.json" else {})); os.replace(p + ".tmp", p)
    json.dump(cam, open(os.path.join(HERE, f"camera_{VERSION}.json"), "w")); print("WROTE", VERSION, "exposure:", src)
