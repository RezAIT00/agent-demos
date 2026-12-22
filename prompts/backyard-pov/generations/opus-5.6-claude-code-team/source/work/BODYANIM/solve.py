"""BODYANIM solver. No bpy. Reads core/camera.json, core/events.json, core/door.json, the ground and the chair, and works out the whole body for all 1800 frames.
Writes work/BODYANIM/anim.npz (world pose of every bone), core/body_events.json and core/leaf.json. bake.py turns the npz into an action on any rig with our bone names.
Run:  venv/Scripts/python.exe work/BODYANIM/solve.py [--dry]"""
import os, sys, json, math, numpy as np
from scipy.ndimage import gaussian_filter1d as gf, maximum_filter1d
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation as Ro, Slerp
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path[:0] = [HERE, os.path.join(ROOT, "core"), os.path.join(ROOT, "work", "LIVING")]
import layout as L, ground, plan, rig, beats
from rig import FING, CHAIN
N, FPS = L.FRAMES, L.FPS; T = np.arange(N) / FPS; I3 = np.eye(3)
def fr(t): return 1 + t * FPS
# ---------- small maths, all vectorised over frames ----------
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def mv(R, v): return np.einsum("...ij,...j->...i", R, v)
def tr(R): return np.swapaxes(R, -1, -2)
def _r(a, k):
    a = np.asarray(a, float); c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a)
    m = {"x": [[o, z, z], [z, c, -s], [z, s, c]], "y": [[c, z, s], [z, o, z], [-s, z, c]], "z": [[c, -s, z], [s, c, z], [z, z, o]]}[k]
    return np.moveaxis(np.array(m), (0, 1), (-2, -1))
def rx(a): return _r(a, "x")
def ry(a): return _r(a, "y")
def rz(a): return _r(a, "z")
def mj(t, a, b): u = np.clip((t - a) / max(b - a, 1e-6), 0, 1); return u ** 3 * (10 - 15 * u + 6 * u * u)     # minimum jerk 0..1
def frame_y(y, xh): x = nrm(xh - y * (xh * y).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)
def frame_x(x, yh): y = nrm(yh - x * (yh * x).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)
def keys(k, t=T): k = np.array(k, float); return PchipInterpolator(k[:, 0], k[:, 1:], extrapolate=False)(np.clip(t, k[0, 0], k[-1, 0]))
def noise(seed, f=0.35, t=T):
    r = np.random.RandomState(seed); s = 0
    for i, w in enumerate((1, .6, .35)): s = s + w * np.sin(2 * np.pi * f * (1.9 ** i) * (1 + .17 * r.rand()) * t + 6.28 * r.rand())
    return s / 1.5
def D(a): return np.radians(a)
def mix(A, B, w): return Slerp2(A, B, w)
def Slerp2(A, B, w):
    rel = Ro.from_matrix(tr(A) @ B).as_rotvec(); return A @ Ro.from_rotvec(rel * np.asarray(w)[..., None]).as_matrix()
def smax(a, b, k=.004): return b + k * np.logaddexp(0, (a - b) / k)

# ---------- inputs ----------
BONES, SEM, RJ, EYE0, RSRC = rig.load()
cam = json.load(open(os.path.join(ROOT, "core", "camera.json"))); C = np.array(cam["data"], float); E = C[:, :3].copy()
Q = Ro.from_quat(C[:, [4, 5, 6, 3]]).as_matrix()           # camera looks down -Z
look = -Q[:, :, 2]; up = Q[:, :, 1]
gyaw = np.unwrap(np.arctan2(-look[:, 0], look[:, 1])); gpit = np.arcsin(np.clip(look[:, 2], -1, 1))
flat = np.abs(look[:, 2]) > .95                             # looking almost straight up or down: use the image's up vector for the heading
if flat.any(): gyaw = np.unwrap(np.where(flat, np.arctan2(-np.sign(-look[:, 2]) * up[:, 0], np.sign(-look[:, 2]) * up[:, 1]), gyaw))
B = beats.load(cam)                                         # every timing and every hand authored number
door = np.array(json.load(open(os.path.join(ROOT, "core", "door.json")))["data"], float); PIN = np.array([.4575, -.1665])
RIG = B["rig"]; torso = np.unwrap(D(RIG[:, 3])); hyaw = np.unwrap(D(RIG[:, 4])); hpit = D(RIG[:, 5]); hroll = -D(RIG[:, 6]) * 1.0
def R0(b): return BONES[b]["head"]
def off(c): return R0(c) - R0(BONES[c]["parent"])

# ---------- walking phase ----------
steps = [dict(s) for s in B["steps"]]; steps.sort(key=lambda s: s["t"])
_ts = np.array([s["t"] for s in steps]); ph = np.interp(T, _ts, np.arange(len(steps)))
ph = np.where(T < _ts[0], (T - _ts[0]) / .62, np.where(T > _ts[-1], len(steps) - 1 + (T - _ts[-1]) / .62, ph))
first = 0 if steps[0]["foot"] == "L" else 1                 # phase 0 = left heel strike, .5 = right
gap = np.diff([s["t"] for s in steps]); reg = np.zeros(N)
for a, b, g in zip(steps, steps[1:], gap):                  # 1 where steps follow each other at walking rhythm
    if g < .95 and a["foot"] != b["foot"]: reg[(T >= a["t"] - .05) & (T <= b["t"] + .05)] = 1
Ev = np.stack([gf(np.gradient(gf(E[:, i], 6)) * FPS, 6) for i in range(2)], 1); spd = np.hypot(*Ev.T)
amp = gf(gf(reg, 9) * np.clip(spd / .85, 0, 1.15), 9)
cyc = (ph + first) / 2 % 1; g4 = np.load(os.path.join(HERE, "gait_07_04.npz")); g8 = np.load(os.path.join(HERE, "gait_08_04.npz"))
def gait(name, w=.5, at=None):
    """zero-mean mocap curve sampled at the walking phase, degrees -> radians. two subjects mixed so it is nobody's exact loop"""
    c = cyc if at is None else at; out = 0
    for g, k in ((g4, w), (g8, 1 - w)):
        q = g[name].copy(); q = q - np.linspace(0, q[-1] - q[0], len(q)); q = q - q[:-1].mean(); out = out + k * np.interp(c, np.linspace(0, 1, len(q)), q)
    return D(gf(out, 1.0))

# ---------- trunk heading: CAMERA says where the torso goes, hips trail the shoulders, shoulders trail the head ----------
def near(a, r): return r + (a - r + np.pi) % (2 * np.pi) - np.pi
lagged = lambda a, s: np.interp(T - s, T, a)
still = 1 - np.clip(spd / .45, 0, 1); hyaw = near(hyaw, torso) if np.abs(hyaw - torso).max() < 3 else hyaw
chest_y = gf(torso, 3) + gf(.22 * (lagged(gf(hyaw, 7), .10) - torso), 4)                       # shoulders give a little to where he looks
chest_y = chest_y + gf(np.sign(hyaw - chest_y) * np.maximum(0, np.abs(hyaw - chest_y) - D(62)), 4)
pelv_y = gf(lagged(torso, .12), 6); pelv_y = chest_y + D(20) * np.tanh((pelv_y - chest_y) / D(20))
_so, _st = B["seat_off"], B["stood"]; _d = B["rise_dir"]; _b = lambda a, b_, c, d: mj(T, a, b_) * (1 - mj(T, c, d))
chest_y = chest_y + _d * _b(_so - .75, _so - .05, _so + .35, _st + .1); pelv_y = pelv_y + .75 * _d * _b(_so - .55, _so + .1, _so + .4, _st + .2)
_on, _off = B["on"], B["off"]; _rw = mj(T, _on - .45, _on) * .45 + .55 * mj(T, _on + .35, _off - .35); _rw = _rw * (1 - mj(T, _off - .05, _off + .60))      # right shoulder goes with the hand on the lever
chest_y = chest_y + D(17) * _rw; pelv_y = pelv_y + D(6) * _rw
g = amp
pelv_yaw = pelv_y + .55 * g * gait("pelvis_yaw") + D(.5) * noise(1, .11); chest_yaw = chest_y + .5 * g * gait("chest_yaw") + D(.6) * noise(2, .13)
pelv_roll = .75 * g * gait("pelvis_roll") + D(.5) * noise(3, .09); chest_roll = -.35 * g * gait("chest_roll") + D(.4) * noise(4, .1)
breath = np.sin(2 * np.pi * (.235 * T + .012 * np.sin(.7 * T)) + .4)
H = rz(hyaw) @ rx(hpit) @ ry(hroll)
def fw2(a, d=1.): return np.stack([-np.sin(a) * d, np.cos(a) * d], -1)
DOWN_ = gf(np.maximum(0, .58 * np.maximum(0, -hpit - D(30))), 5) * mj(T, 5., 6.)
AO = E - mv(H, EYE0 - R0("head"))

# ---------- where the pelvis wants to be, seen from above ----------
so, st = B["seat_off"], B["stood"]
seat = np.array([*plan.chair(*B["hip_LF"]), B["hip_z"]])
lean0 = D(B["walk_lean"]) * np.clip(spd / .9, 0, 1)
bxy = RIG[:, 7:9]; dv_ = RIG[:, :2] - bxy; cf_, sf_ = np.cos(torso), np.sin(torso); la = dv_[:, 0] * cf_ + dv_[:, 1] * sf_   # sideways sway goes to the hips, the forward lean stays above them
walk = bxy + np.stack([cf_, sf_], 1) * (1.15 * la)[:, None] - fw2(chest_y, 1.) * (.565 * np.sin(lean0) + B["hip_back"])[:, None]
walk = walk - fw2(chest_y, 1.) * (.085 * DOWN_ / D(15))[:, None]; walk = np.stack([gf(walk[:, 0], 2), gf(walk[:, 1], 2)], 1)
up1 = mj(T, so - .10, st)[:, None]; Ph = seat[:2] * (1 - up1) + walk * up1
sitw = 1 - mj(T, so - .06, so + .28)                        # 1 while the seat carries him
# ---------- trunk solve: lean, side lean and spine curl so that pelvis lands there and the eye is exactly the camera ----------
NK = np.full(N, .48); DOWN = gf(.58 * np.maximum(0, -hpit - D(30)) - .30 * np.maximum(0, hpit - D(18)), 5) * mj(T, 5., 6.)
def trunk(th, ph_, be, full=False):
    G = {}; cw = dict(pelvis=-.55, spine_01=-.22, spine_02=.12, spine_03=.45); yw = dict(pelvis=0, spine_01=.25, spine_02=.62, spine_03=1.); sw = dict(pelvis=.0, spine_01=.7, spine_02=1.1, spine_03=1.1)
    for b in cw:
        w = yw[b]; ptch = th + be * cw[b] + (D(.35) * breath if b == "spine_03" else 0) + DOWN * dict(pelvis=0, spine_01=.15, spine_02=.5, spine_03=1.)[b]
        G[b] = rz(pelv_yaw * (1 - w) + chest_yaw * w) @ ry(pelv_roll * (1 - w) + chest_roll * w + ph_ * sw[b]) @ rx(-ptch)
    G["neck"] = Slerp2(G["spine_03"], H, NK); G["head"] = H
    v = mv(G["head"], EYE0 - R0("head")) + mv(G["neck"], off("head")) + mv(G["spine_03"], off("neck")) + mv(G["spine_02"], off("spine_03")) + mv(G["spine_01"], off("spine_02")) + mv(G["pelvis"], off("spine_01"))
    HC = mv(G["pelvis"], (R0("thigh.L") + R0("thigh.R")) / 2 - R0("pelvis"))
    return (E - v + HC, G, E - v)
def newton(be, zmode):
    th = np.full(N, .05); p = np.zeros(N)
    for it in range(14):
        e = 1e-4; P0 = trunk(th, p, be)[0]; r = P0[:, :2] - Ph
        J1 = (trunk(th + e, p, be)[0] - P0) / e; J2 = (trunk(th, p + e, be)[0] - P0) / e
        J = np.stack([J1[:, :2], J2[:, :2]], -1); J = J + 1e-6 * np.eye(2); d = np.linalg.solve(J, r[..., None])[..., 0]
        th = np.clip(th - np.clip(d[:, 0], -.3, .3), -.8, 1.35); p = np.clip(p - np.clip(d[:, 1], -.2, .2), -.5, .5)
        if zmode:
            P0 = trunk(th, p, be)[0]; dzp = (trunk(th, p, be + 1e-3)[0] - P0)[:, 2] / 1e-3; ez = P0[:, 2] - seat[2]
            be = np.clip(be - np.clip(ez / np.where(np.abs(dzp) < .02, .02, dzp), -.15, .15), D(-4), D(75))
    return th, p, be
b0 = np.full(N, D(5.)) + D(B["extra_curl"](T)); _, _, bs = newton(b0.copy(), True)
bs = np.where(T < so, bs, bs[int(so * FPS)]); beta = gf(bs, 3) * sitw + b0 * (1 - sitw)
th, sl, _ = newton(beta, False)
zwant = RIG[:, 2] - B["neck_to_hip"]; upr = mj(T, st - .35, st + .15)          # upright: the spine curls just enough that the hips keep the height the legs want
bu = b0.copy()
for it in range(5):
    P0 = trunk(th, sl, bu)[0]; d = (trunk(th, sl, bu + .02)[0] - P0)[:, 2] / .02; e_ = np.clip(P0[:, 2] - zwant, -.02, .02); bu = np.clip(bu - np.clip(e_ / np.where(np.abs(d) < .012, .012 * np.sign(d + 1e-9), d), -.12, .12), D(-6), D(30)); th, sl, _ = newton(bu * upr + beta * (1 - upr), False)
beta = gf(bu, 4) * upr + beta * (1 - upr); th, sl, _ = newton(beta, False)
HC, G, PEL = trunk(th, sl, beta)

# ---------- feet: plants ----------
def surf(x, y):
    """height of the sole and its name at a spot"""
    if y > L.PATIO["y1"] - .02: return ground.z(x, y) + getattr(ground, "SOLE", 0.), "lawn"
    if abs(x - .015) < .30 and abs(y - .425) < .20: return -.133, "doormat"          # YARD's coir mat, fibres pressed down 3 mm
    if y > .034: return L.PATIO["z"], "patio"
    if y > -.170 and abs(x) < .46: return .022, "threshold"
    r = plan.RUG; a = D(r["rot"]); dx, dy = x - r["x"], y - r["y"]; u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
    if abs(u) < r["w"] / 2 and abs(v) < r["d"] / 2: return r["top"], "rug"
    return 0., "floor"
ANK = R0("foot.R")[2]; HEEL = RJ["foot"]["heel_behind_ankle"] + RJ["foot"]["shoe_extra"]["heel"]; BALL = R0("toe.R")[1] - R0("foot.R")[1]; TIP = RJ["foot"]["toe_ahead_of_ankle"] + RJ["foot"]["shoe_extra"]["toe"]; ANKB = R0("foot.R")[2] - 0.0
plants = {f: [dict(p) for p in B["plants"][f]] for f in "LR"}
def edge(w):
    """keep a whole shoe off the threshold and patio edge: move the ankle so the sole has one surface under it"""
    fy = math.cos(w["yaw"]); y0, y1 = sorted((w["y"] - HEEL * fy, w["y"] + TIP * fy))
    for e0, e1 in ((-.172, .036), (L.PATIO["y1"] - .015, L.PATIO["y1"] + .02)):
        if y1 > e0 and y0 < e1 and not w.get("on_edge"):
            up_, dn = e1 - y0 + .012, e0 - y1 - .012; w["y"] += up_ if abs(up_) < abs(dn) else dn; w["moved"] = round(up_ if abs(up_) < abs(dn) else dn, 3)
    return w
for f in "LR":
    for w in plants[f]:
        edge(w); ya = w["yaw"]; d, r = np.array([-math.sin(ya), math.cos(ya)]), np.array([math.cos(ya), math.sin(ya)]); p = np.array([w["x"], w["y"]])
        hz, kind = surf(*(p - d * HEEL * .7)); bz, k2 = surf(*(p + d * BALL)); lz, rz_ = surf(*(p + d * .05 - r * .04))[0], surf(*(p + d * .05 + r * .04))[0]
        w["surface"] = k2; w["pit"] = math.atan2(bz - hz, BALL + HEEL * .7); w["rol"] = math.atan2(lz - rz_, .08); w["z"] = hz + (bz - hz) * HEEL * .7 / (BALL + HEEL * .7)
        w["R"] = np.array(rz(ya)) @ np.array(rx(w["pit"])) @ np.array(ry(w["rol"])); w["P"] = np.array([w["x"], w["y"], w["z"]])
# ankle pose + toe bend for every frame
def foot_track(f):
    pl = plants[f]; A = np.zeros((N, 3)); R = np.zeros((N, 3, 3)); toe = np.zeros(N); pit = np.zeros(N); con = np.zeros(N)
    h0, b0_ = np.array([0, -HEEL, -ANK]), np.array([0, BALL, -ANK])
    def stance(w, t):
        """ankle position, foot rotation, pitch, toe bend while planted; heel or toe first, flat, then rolls off the ball"""
        t0, t3 = w["t"], w["t_off"]; dur = t3 - t0; a0 = D(w.get("a0", dict(heel=15, flat=2, toe=-14)[w["land"]])); t1 = t0 + w.get("roll", .10)
        lead = min(.26, .42 * dur) if dur < 1.5 else .30; t2 = t3 - w.get("lead", lead); a1 = -D(w.get("a1", 44 if dur < 1.2 else 34))
        g_ = a0 * (1 - mj(t, t0 - .01, t1)); u = np.clip((t - t2) / (t3 - t2), 0, 1); g2 = a1 * (.55 * u ** 2 + .45 * u ** 3)
        ex = -float(np.interp(t, *w["ex"])) if "ex" in w else 0.
        piv = b0_ if (a0 < 0 or t > .5 * (t1 + t2) or ex < -1e-4) else h0
        base = w["P"] + w["R"] @ np.array([0, 0, ANK]); q = g_ + g2; q = min(q, ex) if ex < -1e-4 else q; Rf = w["R"] @ np.array(rx(q)); return base + w["R"] @ piv - Rf @ piv, Rf, q, -min(0, q) if t > .5 * (t1 + t2) else -min(0, q) * .8
    for i in range(N):
        t = T[i]; k = max([j for j, w in enumerate(pl) if w["t"] <= t], default=0); w = pl[k]
        if t <= w["t_off"] or k + 1 >= len(pl): A[i], R[i], pit[i], toe[i] = stance(w, t); con[i] = 1; continue
        v = pl[k + 1]; ta, tb = w["t_off"], v["t"]; e = 2e-3; Tm = tb - ta; s = (t - ta) / Tm
        pa, Ra, qa, toa = stance(w, ta); pa_ = stance(w, ta - e)[0]; va = (pa - pa_) / e * Tm; pb, Rb, qb, tob = stance(v, tb); vb = (stance(v, tb + .02)[0] - pb) / .02 * Tm * .6
        va = va * min(1, .5 * np.linalg.norm(pb[:2] - pa[:2]) / max(np.linalg.norm(va), 1e-6) * 2.2)
        h = [1 - 10 * s**3 + 15 * s**4 - 6 * s**5, s - 6 * s**3 + 8 * s**4 - 3 * s**5, 10 * s**3 - 15 * s**4 + 6 * s**5, -4 * s**3 + 7 * s**4 - 3 * s**5]
        p = h[0] * pa + h[1] * va + h[2] * pb + h[3] * vb; dz_ = pb[2] - pa[2]
        if dz_ > .06: sw_ = s ** 1.28; k_ = 10 * sw_**3 - 15 * sw_**4 + 6 * sw_**5; p[:2] = pa[:2] + (pb[:2] - pa[:2]) * k_ + va[:2] * (s - 6 * s**3 + 8 * s**4 - 3 * s**5) * .35      # up a step: the knee lifts the foot first, then it goes forward
        if abs(v["z"] - w["z"]) > .06: zq = float(mj(s ** (.46 if v["z"] > w["z"] else 1.7), 0, 1)); p[2] = pa[2] + dz_ * zq + va[2] * (s - 6 * s**3 + 8 * s**4 - 3 * s**5)
        dist = np.linalg.norm(pb[:2] - pa[:2])
        ya = w["yaw"]; yb = ya + (v["yaw"] - ya + np.pi) % (2 * np.pi) - np.pi; yw = ya + (yb - ya) * mj(s, .05, .92)
        q = float(PchipInterpolator([0, .16, .42, .72, 1], [qa, qa * .92, qa * .22 + D(2) * 0, max(qb * .75, D(3)) if qb > 0 else qb * .4, qb])(s))
        if v["z"] - w["z"] > .06: q = float(PchipInterpolator([0, .14, .32, .72, 1], [qa, qa * .62, 0, D(6), qb])(s))
        cl = v.get("lift", .012 + .022 * min(1, dist / .5)) + max(0, pb[2] - pa[2]) * .9 + max(0, pa[2] - pb[2]) * .25; p[2] += cl * (4 * s * (1 - s)) ** 1.5 if dist > .02 else cl * (4 * s * (1 - s)) ** 1.5
        side = (-1 if f == "L" else 1) * .012 * np.sin(np.pi * s); p[:2] += np.array([np.cos(yw), np.sin(yw)]) * side
        A[i], R[i], pit[i], toe[i] = p, rz(yw) @ rx(q + (w["pit"] * (1 - s) + v["pit"] * s)) @ ry(w["rol"] * (1 - s) + v["rol"] * s), q, toa * max(0, 1 - s / .28) ** 2 + D(5) * np.sin(np.pi * s)
        if B.get("via") and f in B["via"]:
            for tv_, dv in B["via"][f]:
                if ta < tv_ < tb: A[i] += np.array(dv) * np.sin(np.pi * s) ** 2
    return A, R, toe, pit, con
LEG = {f: np.linalg.norm(R0("shin." + f) - R0("thigh." + f)) + np.linalg.norm(R0("foot." + f) - R0("shin." + f)) for f in "LR"}
def fit_heel():
    """the heel of the trailing foot rises exactly as early and as far as the leg needs, never later than the usual moment"""
    for f in "LR":
        hip = PEL + mv(G["pelvis"], off("thigh." + f)); b0_ = np.array([0, BALL, -ANK])
        for w in plants[f]:
            m = np.where((T >= w["t"] + .08) & (T <= min(w["t_off"], T[-1])))[0]
            if len(m) < 2: continue
            qs = D(np.arange(0, 66, 1.)); base = w["P"] + w["R"] @ np.array([0, 0, ANK]); A = np.stack([base + w["R"] @ b0_ - w["R"] @ np.array(rx(-q)) @ b0_ for q in qs]); d = np.linalg.norm(hip[m][:, None] - A[None], axis=-1) / LEG[f]
            ok = d <= .9962; req = np.where(ok.any(1), qs[ok.argmax(1)], qs[d.argmin(1)]); w["req"] = float(np.degrees(req.max())); w.pop("ex", None)
            if w["t_off"] < 900:
                opp = max([q["t"] for q in plants["R" if f == "L" else "L"] if q["t"] < w["t_off"]], default=0); best = None
                for cut in np.arange(0, .20, 1 / 60):                      # leave the ground a little earlier if even a full roll does not reach
                    te = w["t_off"] - cut; dur = te - w["t"]
                    if cut > 0 and (te < opp + .05 or dur < .3): break
                    l0 = min(.26, .42 * dur) if dur < 1.5 else .30; a_ = w.get("a1_0", w.get("a1", 44 if dur < 1.2 else 34)); w["a1_0"] = a_; k_ = T[m] <= te
                    for lead in np.arange(l0, max(l0 + .01, min(.62 * dur, .62)), .03):
                        for a1 in np.arange(a_, 63, 3):
                            u = np.clip((T[m] - (te - lead)) / lead, 0, 1); q = D(a1) * (.55 * u ** 2 + .45 * u ** 3); near_ = T[m] > te - .75; miss = np.maximum(0, req - q)[k_ & near_].max() if (k_ & near_).any() else 0; c = max(0, miss - D(.8)) * 40 + (lead - l0) * .9 + D(a1 - a_) * .8 + cut * 3
                            if best is None or c < best[0]: best = (c, lead, a1, miss, te)
                w["lead"], w["a1"], w["miss"], w["t_off"] = float(best[1]), float(best[2]), float(np.degrees(best[3])), float(best[4])
                u = np.clip((T[m] - (w["t_off"] - w["lead"])) / w["lead"], 0, 1); q = D(w["a1"]) * (.55 * u ** 2 + .45 * u ** 3); left = np.maximum(0, req - q) > 1e-6; ex = np.where(left & (T[m] <= w["t_off"]), req, 0)
            else: ex = req.copy()
            if ex.max() > D(.3): ex = gf(maximum_filter1d(ex, 9, mode="nearest"), 4, mode="nearest"); ex[0] = 0 if w["t"] > 0 else ex[0]; w["ex"] = (np.r_[T[m[0]] - .05, T[m]], np.r_[0, ex]); w["ex_max"] = float(np.degrees(ex.max()))
def ground_plant(w):
    ya = w["yaw"]; d, r = np.array([-math.sin(ya), math.cos(ya)]), np.array([math.cos(ya), math.sin(ya)]); p = np.array([w["x"], w["y"]])
    hz, _ = surf(*(p - d * HEEL * .7)); bz, k2 = surf(*(p + d * BALL)); lz, rz_ = surf(*(p + d * .05 - r * .04))[0], surf(*(p + d * .05 + r * .04))[0]
    w["surface"] = k2; w["pit"] = math.atan2(bz - hz, BALL + HEEL * .7); w["rol"] = math.atan2(lz - rz_, .08); w["z"] = hz + (bz - hz) * HEEL * .7 / (BALL + HEEL * .7)
    w["R"] = np.array(rz(ya)) @ np.array(rx(w["pit"])) @ np.array(ry(w["rol"])); w["P"] = np.array([w["x"], w["y"], w["z"]])
def fit_land():
    """a foot never lands further out than the leg reaches at that moment: pull the landing in by what is missing"""
    for f in "LR":
        hip = PEL + mv(G["pelvis"], off("thigh." + f))
        for w in plants[f]:
            if w["t"] < 5.3: continue
            a0 = D(w.get("a0", 15 if w["land"] == "heel" else 2)); piv = np.array([0, BALL if a0 < 0 else -HEEL, -ANK]); w["pulled"] = 0.
            for _ in range(40):
                worst = 0
                for t_, qf_ in ((w["t"], 1.), (w["t"] + .035, .72), (w["t"] + .07, .3)):
                    Rf = w["R"] @ np.array(rx(a0 * qf_)); A = w["P"] + w["R"] @ np.array([0, 0, ANK]) + w["R"] @ piv - Rf @ piv; h_ = np.array([np.interp(t_, T, hip[:, k]) for k in range(3)]); d_ = np.linalg.norm(A - h_) / LEG[f]
                    if d_ > worst: worst, dirn = d_, (h_ - A)[:2]
                if worst <= .9955: break
                w["x"], w["y"] = np.array([w["x"], w["y"]]) + dirn / np.linalg.norm(dirn) * .004; w["pulled"] += .004; ground_plant(w)
def shoe(A, R): y = R[:, :2, 1]; return A[:, :2] - y * .030, A[:, :2] + y * .180
def segdist(a0, a1, b0, b1):
    best = np.full(len(a0), 9.); vec_ = np.zeros((len(a0), 2))
    for u in np.linspace(0, 1, 9):
        p = a0 + (a1 - a0) * u; ab = b1 - b0; k = np.clip(((p - b0) * ab).sum(1) / (ab ** 2).sum(1), 0, 1); q = p - b0 - ab * k[:, None]; d = np.linalg.norm(q, axis=1); m = d < best; best[m] = d[m]; vec_[m] = q[m]
    return best, vec_
def fit_apart():
    allp = sorted([(w["t"], f, w) for f in "LR" for w in plants[f]], key=lambda q: q[0])
    ends = lambda w: (np.array([[w["x"] + math.sin(w["yaw"]) * .030, w["y"] - math.cos(w["yaw"]) * .030]]), np.array([[w["x"] - math.sin(w["yaw"]) * .180, w["y"] + math.cos(w["yaw"]) * .180]]))
    for t, f, w in allp:
        if t < 5.3: continue
        for o in plants["R" if f == "L" else "L"]:
            if o["t"] < t < o["t_off"]:
                sg_ = 1 if f == "R" else -1; w["apart"] = 0.
                while segdist(*ends(w), *ends(o))[0][0] < .118 and w["apart"] < .12: w["x"] += sg_ * math.cos(w["yaw"]) * .004; w["y"] += sg_ * math.sin(w["yaw"]) * .004; w["apart"] += .004
                if w["apart"]: ground_plant(w)
fit_land(); fit_apart(); fit_heel(); foot = {f: foot_track(f) for f in "LR"}
for f, o in (("L", "R"), ("R", "L")):                         # a swinging shoe goes round the standing one, and never further out than its leg reaches
    A, R, toe, pit, con = foot[f]
    for _ in range(3):
        d, v = segdist(*shoe(A, R), *shoe(foot[o][0], foot[o][1])); push = np.maximum(0, .118 - d) * (con < 1) * (T > 5); sg_ = 1 if f == "R" else -1; side = np.stack([np.cos(pelv_yaw), np.sin(pelv_yaw)], 1) * sg_
        nv = nrm(nrm(v + 1e-6) * .4 + side); A[:, :2] += np.stack([gf(push * nv[:, k], 1.4) for k in (0, 1)], 1) * (con < 1)[:, None]
    hip = PEL + mv(G["pelvis"], off("thigh." + f)); dv_ = A - hip; dn = np.linalg.norm(dv_, axis=1); k_ = .004; lim = .9965 * LEG[f]; dc = lim - k_ * np.logaddexp(0, (lim - dn) / k_); sw = (con < 1) & (T > 5)
    A[sw] = (hip + dv_ * (dc / dn)[:, None])[sw]

# ---------- legs ----------
def ik(S, W, pole, l1, l2):
    d = W - S; dist = np.linalg.norm(d, axis=-1); u = nrm(d); m = np.minimum(dist, (l1 + l2) * .9995); p = nrm(pole - u * (pole * u).sum(-1, keepdims=True))
    ca = np.clip((l1 ** 2 + m ** 2 - l2 ** 2) / (2 * l1 * m), -1, 1); el = S + u * (l1 * ca)[..., None] + p * (l1 * np.sqrt(1 - ca ** 2))[..., None]
    x = nrm(np.cross(p, u)); return el, frame_y(nrm(el - S), x), frame_y(nrm(W - el), x), dist / (l1 + l2), np.degrees(np.arccos(np.clip((nrm(el - S) * nrm(W - el)).sum(-1), -1, 1)))
def ln(a, b): return np.linalg.norm(R0(b) - R0(a))
F = {}; POS = {}; rep = {}                                    # F = semantic world frame of every bone, POS = its head
def setg(b, Gb, p): F[b] = Gb @ SEM[b]; POS[b] = p
p = PEL; setg("pelvis", G["pelvis"], p); prev = "pelvis"
for b in ("spine_01", "spine_02", "spine_03", "neck", "head"): p = p + mv(G[prev], off(b)); setg(b, G[b], p); prev = b
eyeerr = np.abs(POS["head"] + mv(H, EYE0 - R0("head")) - E).max()
for f in "LR":
    s = "." + f; hip = PEL + mv(G["pelvis"], off("thigh" + s)); A, Rf, toe, pit, con = foot[f]
    fy = np.unwrap(np.arctan2(-Rf[:, 0, 1], Rf[:, 1, 1])) if False else np.arctan2(-Rf[:, 0, 1], Rf[:, 1, 1]); py = near(fy, pelv_yaw); ky = .55 * py + .45 * pelv_yaw - (1 if f == "R" else -1) * D(3 + 7 * sitw)
    pole = np.stack([-np.sin(ky), np.cos(ky), 0 * ky + .25 * sitw + .02], -1)
    kn, f1, f2, rr, fl = ik(hip, A, pole, ln("thigh" + s, "shin" + s), ln("shin" + s, "foot" + s)); F["thigh" + s], F["shin" + s], POS["thigh" + s], POS["shin" + s] = f1, f2, hip, kn
    setg("foot" + s, Rf, A); POS["toe" + s] = A + mv(Rf, off("toe" + s)); F["toe" + s] = Rf @ rx(toe) @ SEM["toe" + s]; rep["leg" + s] = rr; rep["knee" + s] = fl; rep["con" + s] = con; rep["pit" + s] = pit; rep["ankle" + s] = A

leaf_ang = D(door[:, 0]); seat_load = gf(1 - mj(T, so - .12, so + .22), 1); up_ = up
import hands
def _go():
    hands.run(sys.modules[__name__])
    if __name__ == "__main__": import report; report.main(sys.modules[__name__])
if os.environ.get("PROF"): import cProfile, pstats; _p = cProfile.Profile(); _p.runcall(_go); pstats.Stats(_p).sort_stats("cumulative").print_stats(40)
else: _go()

