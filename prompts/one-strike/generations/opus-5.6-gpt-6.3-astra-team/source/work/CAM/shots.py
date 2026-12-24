import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import *
# ===== where things are: POSE's anchors, reread on every build =====
AN = json.load(open(os.path.join(R, "core/anchors.json"))); an = lambda who, pose, k: np.array(AN[f"{who}_{pose}"][k])
_R0 = np.eye(4); _y = nrm(V(0, -.02, .19)); _R0[:3, 0] = (1, 0, 0); _R0[:3, 1] = _y; _R0[:3, 2] = np.cross(V(1, 0, 0), _y); _R0[:3, 3] = (0, -.03, 1.56)
def headM(who, pose): return np.array(json.load(open(os.path.join(R, f"core/pose_{who}_{pose}.json")))["head"]) @ np.linalg.inv(_R0)
# mask landmarks in the rest pose, side +1 = the character's left. Camera side (-Y) is A's right, B's left
LM = dict(eye=(.034, -.142, 1.636), nose=(0, -.185, 1.60), chin=(0, -.175, 1.50), mouth=(.034, -.168, 1.553), centre=(0, -.17, 1.592), tusk=(.030, -.182, 1.578), brow=(0, -.17, 1.668))
def lm(who, pose, k, near=True):
    x, y, z = LM[k]; s = (-1 if who == "A" else 1) * (1 if near else -1); return (headM(who, pose) @ V(x * s, y, z, 1))[:3]
def hdir(who, pose, yaw, pitch):
    """unit vector from the face to a camera standing yaw deg round towards the camera side (-Y) and pitch deg above the face's own axis"""
    y, q = np.radians(np.asarray(yaw, float)), np.radians(np.asarray(pitch, float)); s = -1 if who == "A" else 1
    d = np.stack([s * np.sin(y) * np.cos(q), -np.cos(y) * np.cos(q), np.sin(q)], -1); return d @ headM(who, pose)[:3, :3].T
def geo(a, b, c): return np.exp(np.log(a) + (np.log(b) - np.log(a)) * c)      # zoom-like even push
def dist(H, lens): return H * lens / 20.25
CROSS = V(*json.load(open(os.path.join(R, "core/clash.json")))["contact"]); HA, HB = lm("A", "CLASH", "centre"), lm("B", "CLASH", "centre")
A_FACE, B_FACE = lm("A", "STANCE", "centre"), lm("B", "STANCE", "centre")
TSUBA4 = an("A", "STANCE", "saya_mouth"); DRAW4 = nrm(an("A", "STANCE", "saya_mouth") - an("A", "STANCE", "saya_end"))
FOOT = an("A", "CLASH", "footR") * V(1, 1, 0) + V(0, 0, .02)
DROP6 = V(0, 0, 1.45)                                            # S06 split point
B7, D7 = V(-.95, -.05, 1.38), nrm(V(.91, .41, .05))              # S07 blade: tsuba, direction to tip

def other(p):
    """load another owner's plain-numpy layout module"""
    import importlib.util; p = os.path.join(R, p); d = os.path.dirname(p); sys.path.insert(0, d)
    try: m = importlib.util.module_from_spec(q := importlib.util.spec_from_file_location("o_" + os.path.basename(p)[:-3], p)); q.loader.exec_module(m); return m
    finally: sys.path.remove(d)
# ===== S01 THE DROP =====
def s01():
    N = 108; n = np.arange(N + 2); rack0, rack1 = 68, 98; D0 = .079
    dt = keys(N, {0: .0015, 68: .0015, 84: .004, 108: .004}, 2); v = 8.5
    t = np.concatenate([[0], np.cumsum(dt)[:-1]]); t -= t[1]
    vc = v * dt * (1 - smooth(np.clip((n - 60) / 40, 0, 1))); zc = -np.cumsum(vc); zc = zc - zc[-1] + .22        # falls with the drop, then brakes just above the water
    zd = zc[1] - v * (t - t[1]); f0 = .045; near = D0 - .004
    fd = np.exp(keys(N, {0: np.log(near), rack0: np.log(near), 80: np.log(.38), 90: np.log(2.7), rack1: np.log(8.42), 109: np.log(8.42)}, 2.2))
    m = 1 / (1 - f0 / np.maximum(fd, near)); k = (146. / (f0 * 1000) - 1) / (1 / (1 - f0 / near) - 1); lens = f0 * 1000 * (1 + (m - 1) * k); lens = gaussian_filter1d(lens, 1.5, mode='nearest')
    ap = np.exp(keys(N, {0: np.log(.0015), rack0: np.log(.0015), 88: np.log(.010), rack1: np.log(.030), 109: np.log(.030)}, 3))
    loc = np.stack([keys(N, {0: .10, 66: .04, 108: 0.}, 6), keys(N, {0: -8.55, 66: -8.55, 109: -8.27}, 7), zc], 1)
    pit = np.tan(np.radians(keys(N, {0: 4.6, 60: 3.9, 100: 2.4, 108: 2.3}, 8)))
    look = np.stack([keys(N, {0: -.55, 58: -.50, 98: 0, 108: 0}, 7), 0 * n, loc[:, 2] + 8.5 * pit], 1)
    r = np.array([aim(loc[i], look[i], (0, 0), lens[i]) for i in range(N + 2)]); fw, rt, up = r[:, 2], r[:, 0], r[:, 1]
    W = 36 / 146. * D0; drop = loc + fw * D0 + rt * W * -.045 + up * W * .012; rel = zd - zc; drop[:, 2] += rel - rel[1]
    shot("S01", "RAIN", N, "STANCE", loc, look, (0, 0), lens, lens / 1000 / ap, fd, dt,
         dict(camera_brakes=60, drop_leaves=67, rack=rack0, rack_done=rack1), dict(A_face=A_FACE, B_face=B_FACE, drop=drop[1]),
         "Drop diameter 8 mm, 70 % of frame height, a little left of centre, centre = tracks.drop (falls 8.5 m/s, camera with it). Lens breathing 146->50 is real macro behaviour during the rack. Ends 22 cm above the water, horizon at 37 %.", shake=.0009, seed=11, tracks=dict(drop=drop))
# ===== S02 BLACK =====
def s02():
    N = 72; c = lin(N, 0., 1., .3, .3); e, m_ = lm("A", "STANCE", "eye"), lm("A", "STANCE", "mouth"); L = 180.
    H = geo(.205, .098, c); aimp = e + (m_ - e) * (.30 * c)[:, None]
    loc = aimp + hdir("A", "STANCE", 36 - 7 * c, -7 + 5 * c) * dist(H, L)[:, None]
    shot("S02", "MASK", N, "STANCE", loc, aimp, np.stack([-.07 + .02 * c, .095 - .058 * c], 1), L, 6.3 + 1.2 * c, e, .0025,
         dict(breath=14, eye_glint=50), dict(face=A_FACE, eye=e, mouth=m_), "Mask only: eyes on the upper third, chin just in at f1; ends on one eye, cheek wrinkles, nose, mouth corner. Focus on the near eye.", seed=22, handloc=.0008, shake=.0022)
# ===== S03 RED =====
def s03():
    N = 66; c = lin(N, 0., 1., .3, .3); q = lin(N, 0., 1., .45, .45); L = 150.; e, ce = lm("B", "STANCE", "eye"), lm("B", "STANCE", "centre")
    fang = json.load(open(os.path.join(R, "work/MASK/attach.json")))["B_fang_L"]; tip = (headM("B", "STANCE") @ V(*min(fang, key=lambda p: p[2])[:3], 1))[:3]; drop = tip - V(0, 0, .004)
    g = smooth(np.clip((np.arange(N + 2) - 4) / 52, 0, 1)); aimp = ce + (drop - ce) * g[:, None]
    H = geo(.30, .076, c); loc = aimp + hdir("B", "STANCE", 25 + 22 * q, -13 + 3 * c) * dist(H, L)[:, None]
    f = smooth(np.clip((np.arange(N + 2) - 20) / 20, 0, 1)); fp = e + (drop - e) * f[:, None]
    shot("S03", "HAIR", N, "STANCE", loc, aimp, np.stack([.02 - .13 * g, .01 - .075 * g], 1), L, 6.3 + 2.7 * c, fp, .0025,
         dict(lightning=9, lightning2=30, rack_tusk=24, tusk_drop=40), dict(face=B_FACE, eye=e, fang_tip=tip, drop=drop), "Below his chin looking up, mask 2/3 of the height; the slider arcs in and lands on the camera-side fang with its hanging drop, lower left third.", seed=33, handloc=.0006, shake=.0022)
# ===== S04 DRAW =====
RIG_T = V(-1.45, -.25, 1.02)
def rig04():
    """S04 cheat: where the katana frame of saya + left hand stands (HANDS builds the shot on it). Camera sees the thumb on top, the tsuba's face, steel to the right."""
    ro, tw = np.radians(236), np.radians(16); z = V(0, 0, 1); d = V(np.cos(ro), np.sin(ro), 0); dk = nrm(d * np.cos(tw) - z * np.sin(tw)); rk = nrm(-z + dk * (z @ dk)); uk = np.cross(dk, rk)
    dw = nrm(V(-.10, -1, .16)); rw, uw, _ = basis(-dw, 0); ro2 = np.radians(9); rw, uw = rw * np.cos(ro2) + uw * np.sin(ro2), uw * np.cos(ro2) - rw * np.sin(ro2)
    M = np.eye(4); M[:3, :3] = np.array([rw, uw, dw]).T @ np.array([rk, uk, dk]); M[:3, 3] = RIG_T; return M
def s04():
    """HANDS' own camera, converted (work/HANDS/s04lay.py + the focus pull in shots/S04.py)"""
    Y = other("work/HANDS/s04lay.py"); N = 66; fs = np.arange(N + 2); c = [Y.cam(f) for f in fs]; loc = np.array([x[0] for x in c]); tgt = np.array([x[1] for x in c])
    sh = np.exp(-np.maximum(fs - 10, 0) / 5) * np.clip(fs - 10, 0, 1) * .00028; loc = loc + np.stack([np.sin((fs - 10) * .95), 0 * fs, np.sin((fs - 10) * .95 + .6)], 1) * sh[:, None]
    k = Y.sst(17, 33, fs)[:, None]; fp = Y.w([-.014, -.036, .012]) * (1 - k) + Y.w([-.004, 0, -.008]) * k; M = np.eye(4); M[:3, :3] = Y.M; M[:3, 3] = Y.T0
    shot("S04", "HANDS", N, "STANCE", loc, tgt, (0, 0), c[0][2], 7.1, fp, .004,
         dict(tsuba_click=10, blade_out=16, light_runs=34), dict(rig=M, tsuba=Y.T0, draw_dir=-Y.M[:, 2]), "HANDS' camera (converted from work/HANDS/s04lay.py). points.rig = 4x4 world matrix of the katana frame.", seed=44, handloc=0, shake=0)
# ===== S05 STEP =====
def s05():
    """SPLASH's own camera, converted"""
    K = json.load(open(os.path.join(R, "work/SPLASH/cam05.json")))["keys"]; N = 54; hit = 7; g = lambda k: np.array([K[min(i, len(K) - 1)][k] for i in range(N + 2)], float)
    shot("S05", "SPLASH", N, "CLASH", g("loc"), g("target"), (0, 0), g("lens"), g("fstop"), g("focus"), np.where(np.arange(N + 2) < 6, .006, .0010),
         dict(foot_hit=hit), dict(foot=FOOT), "SPLASH's camera (converted from work/SPLASH/cam05.json).", seed=55, handloc=0, shake=0)
# ===== S06 SPLIT =====
def s06():
    """SPLIT's own camera, converted (work/SPLIT/rig.py, mm around the drop). The time curve in core/cams/S06.json is kept as it is."""
    rig = other("work/SPLIT/rig.py"); o = lambda k, d: d; N = 108; R_ = rig.frame_R(o); c = [rig.cam_at(f, o, R_) for f in range(N + 2)]; W = lambda j: np.array([x[j] for x in c], float) * .001 + DROP6
    dt = np.array([e["dt"] for e in json.load(open(os.path.join(R, "core/cams/S06.json")))["f"]])
    shot("S06", "SPLIT", N, None, W(0), W(1), (0, 0), [x[3] for x in c], [x[4] for x in c], np.array([x[2] for x in c]) * .001, dt,
         dict(blade_enters=6, blade_touches_drop=24, drop_cut_through=41, sheets_tear=60, halves_free=95), dict(split=DROP6, blade_to_guard=R_[:, 1], edge_dir=R_[:, 0]),
         "SPLIT's camera (converted from work/SPLIT/rig.py). Drop 7 mm. Blade rises from below left, edge towards the lens.", seed=66, handloc=0, shake=0)
# ===== S07 STEEL =====
def s07():
    """KATANA's own camera, converted; timing stays 3 ms per frame"""
    K = json.load(open(os.path.join(R, "work/KATANA/cam_S07.json")))["keys"]; N = 84; g = lambda k: np.array([K[min(i, len(K) - 1)][k] for i in range(N + 2)], float)
    shot("S07", "KATANA", N, None, g("loc"), g("target"), (0, 0), g("lens"), g("fstop"), g("focus"), .003, dict(mask_in_steel=20, mask_close=80, rack_into_mirror=24), dict(ji=V(0, 0, 1.42)),
         "KATANA's camera (converted from work/KATANA/cam_S07.json).", roll=g("roll"), seed=77, handloc=0, shake=0)
# ===== S08 CLASH =====
def s08():
    N = 72; hit = 10; n = np.arange(N + 2); L = 135.; c = lin(N, 0., 1., 0, .2); sep = abs(HB[0] - HA[0]); mid = (HA + HB) / 2
    W = geo((sep + .24) / .71, sep / .66, c); az = np.radians(-98.2 + 1.9 * c); d = W * L / 36
    aimp = V(mid[0], mid[1], (mid[2] * .42 + CROSS[2] * .58)); loc = aimp + np.stack([d * np.cos(az), d * np.sin(az), -.10 + .04 * c], 1)
    kick = np.where(n >= hit, np.exp(-(n - hit) / 7.) * np.sin((n - hit) * .95), 0); kick = gaussian_filter1d(kick, .6); near = V(0, min(HA[1], HB[1]) - .03, HA[2])
    shot("S08", "SPARKS", N, "CLASH", loc, aimp, np.stack([.004 * kick, .007 * kick], 1), L, 4.0, V(0, -.05, 1.35), 
         keys(N, {0: .005, 7: .004, 12: .0011, 40: .0009, 55: .0004, 65: .00012, 73: .00012}, 1.2),
         dict(contact=hit, bloom_peak=13), dict(cross=CROSS, A_mask=HA, B_mask=HB), "135 mm compresses the two masks against the crossed blades; push while they shove in. Impact shudder at contact, then time drains away into S09.", seed=88, handloc=.002)
# ===== S09 ORBIT =====
def s09():
    N = 156
    az = keys(N, {1: -164, 22: -159, 48: -139, 78: -103, 108: -70, 134: -50, 156: -43}, 9)
    r = keys(N, {1: 1.60, 20: 1.78, 50: 3.0, 78: 3.95, 104: 3.55, 134: 2.15, 156: 1.80}, 9)
    z = keys(N, {1: 1.42, 22: 1.32, 52: .74, 78: .50, 104: .64, 134: 1.24, 156: 1.50}, 10)
    loc = np.stack([r * np.cos(np.radians(az)), r * np.sin(np.radians(az)), z], 1)
    mb, ma = (HB + CROSS) / 2, (HA + CROSS) / 2
    P = np.stack([keys(N, {1: HB[0] * .75, 22: HB[0] * .6, 60: 0, 100: 0, 134: HA[0] * .5, 156: HA[0] * .62}, 8), keys(N, {1: -.08, 60: 0, 156: 0}, 8), keys(N, {1: 1.36, 22: 1.33, 52: 1.08, 78: .90, 104: .96, 134: 1.26, 156: 1.36}, 8)], 1)
    fz = keys(N, {1: HB[2], 60: 1.35, 100: 1.35, 156: HA[2]}, 5)
    fp = np.stack([keys(N, {1: HB[0], 34: HB[0], 62: 0, 100: 0, 126: HA[0], 156: HA[0]}, 5), keys(N, {1: HB[1], 34: HB[1], 62: -.08, 100: -.08, 126: HA[1], 156: HA[1]}, 5), fz], 1)
    shot("S09", "BACKDROP", N, "CLASH", loc, P, np.stack([keys(N, {1: .03, 60: 0, 156: -.03}, 8), 0 * z], 1), keys(N, {1: 46, 78: 32, 156: 44}, 12), keys(N, {1: 2.8, 30: 3.5, 62: 5.6, 105: 5.6, 135: 3.5, 156: 2.8}, 5), fp,
         keys(N, {0: .00012, 144: .00012, 157: .006}, 1.0),
         dict(profile=89, time_ramps=146), dict(cross=CROSS, A_mask=HA, B_mask=HB), "Tight over A's shoulder on B's mask under the crossed blades; opens to full bodies at 0.5 m height in profile; closes over B's shoulder on A's mask in his crescent. t continues S08.", seed=99, shake=.0020, handloc=.003,
         roll=keys(N, {1: 1.6, 78: 0, 156: -2.0}, 10))
# ===== S10 CUT =====
def s10():
    N = 96; splash = 58; L0 = V(-3.12, -3.22, .066); L = 28.; T = V(.07, 0, 0)
    fh = nrm((T - L0) * V(1, 1, 0)); rh = V(fh[1], -fh[0], 0); land = L0 * V(1, 1, 0) + fh * .51 + rh * .175 + V(0, 0, .030)
    c = lin(N, 0., 1., 0, .35); loc = L0 + fh * (-.07 + .07 * c)[:, None] + V(0, 0, 1) * (.010 * (1 - c))[:, None]
    n = np.arange(N + 2); kick = np.where(n >= splash, np.exp(-(n - splash) / 5.) * np.sin((n - splash) * .95), 0); kick = gaussian_filter1d(kick, .6)
    fd = 1 / keys(N, {0: 1 / 3.7, splash - 4: 1 / 3.7, splash + 11: 1 / .49, 97: 1 / .49}, 2.4)
    P = np.stack([0 * n + T[0], 0 * n, .070 + np.hypot(T[0] - L0[0], L0[1]) * np.tan(np.radians(12.0 - 1.9 * c))], 1)
    shot("S10", "LEGS", N, "AFTER", loc, P, np.stack([0 * n, .004 * kick], 1), L, 2.8, fd, 1 / 24,
         dict(time_resumes=1, mask_falls=splash - 5, mask_splash=splash, rack=splash - 4), dict(mask_land=land, A=V(1.7, 0, 0), B=V(-1.7, 0, 0)),
         "Real time. Half mask falls from above frame, lands 0.5 m from the lens, lower right third, ~45 % of frame height.", seed=110, shake=.0012, handloc=.0015)
for f in (s01, s02, s03, s04, s05, s06, s07, s08, s09, s10): f()
write(())
if __name__ == "__main__":
    dof("S01", (1, 66, 75, 85, 95, 108), .008); dof("S02", (1, 72)); dof("S03", (1, 66)); dof("S04", (1,), .02); dof("S05", (7, 54)); dof("S06", (1, 108), .0035)
    dof("S07", (1, 84), .015); dof("S08", (10, 64), .45); dof("S09", (1, 78, 156), .5); dof("S10", (1, 96), .1)
