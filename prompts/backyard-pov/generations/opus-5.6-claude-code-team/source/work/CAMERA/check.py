"""Numbers + a CPU sketch sheet (separate stills, no GPU). python check.py [--sheet s0,s1,...] """
import sys, os, json, math, numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [os.path.join(ROOT, "core"), HERE]
import layout as L, ground, score as S
d = dict(np.load(os.path.join(HERE, "last.npz"))); eye, yaw, pit, roll, lid = d["eye"], d["yaw"], d["pit"], d["roll"], d["lid"]; N = len(eye); FPS = 30; t = np.arange(N) / FPS
q = d["Q"]; dq = np.clip(np.abs((q[1:] * q[:-1]).sum(1)), 0, 1); w = np.degrees(2 * np.arccos(dq)) * FPS; w = np.r_[w[:1], w]
v = np.gradient(eye, axis=0) * FPS; sp = np.linalg.norm(v, axis=1); ac = np.linalg.norm(np.gradient(v, axis=0) * FPS, axis=1)
print("angular speed deg/s  median %.1f  p90 %.1f  p95 %.1f  p99 %.1f  max %.1f | share >60: %.1f%%  >100: %.1f%%" % (*np.percentile(w, (50, 90, 95, 99)), w.max(), 100 * (w > 60).mean(), 100 * (w > 100).mean()))
wa = np.abs(np.gradient(w)) * FPS; print("angular accel deg/s2 p95 %.0f max %.0f" % (np.percentile(wa, 95), wa.max()))
rr = np.abs(np.gradient(roll)) * FPS; print("roll range %.1f..%.1f  roll speed p95 %.1f max %.1f" % (roll.min(), roll.max(), np.percentile(rr, 95), rr.max()))
print('hold share (<12 deg/s) %.0f%%, <20: %.0f%%' % (100 * (w < 12).mean(), 100 * (w < 20).mean())); one = np.convolve(w, np.ones(30) / 30, "same"); print("worst 1 s mean angular speed %.0f deg/s at %.1fs" % (one.max(), one.argmax() / 30))
pk = [i for i in range(5, N - 5) if w[i] == w[i - 5:i + 6].max() and w[i] > 85]; print("fast glances:", ", ".join("%.1fs %.0f" % (i / 30, w[i]) for i in pk))
print("eye speed max %.2f m/s (vertical %.2f) accel max %.1f p95 %.1f m/s2" % (sp.max(), np.abs(v[:, 2]).max(), ac.max(), np.percentile(ac, 95)), "at %.2fs" % (ac.argmax() / 30))
def cl(a, lo, hi): return np.linalg.norm(np.maximum(np.maximum(np.array(lo) - a, a - np.array(hi)), 0), axis=-1)
def hgt(i):
    x, y = eye[i, :2]; g = 0 if y < 0 else L.PATIO["z"] if y < 3.6 else ground.z(float(x), float(y)); return eye[i, 2] - g
for a, b, n in ((0, 2.5, "seated"), (5.6, 9.5, "walk in"), (10, 13, "at door"), (15, 18, "patio"), (19.4, 21.2, "look down"), (21.8, 23.6, "lawn"), (24.5, 31, "canopy"), (33.3, 35.5, "leaf"), (42.6, 46, "back"), (55, 58, "inside")):
    h = [hgt(i) for i in range(int(a * 30), int(b * 30))]; s = d["speed"][int(a * 30):int(b * 30)]; print("  %-10s eye height %.3f..%.3f mean %.3f | speed mean %.2f max %.2f" % (n, min(h), max(h), np.mean(h), s.mean(), s.max()))
k = np.array(S.DOOR_KEYS); deg = np.interp(t, k[:, 0], k[:, 1]); jp = os.path.join(ROOT, "core", "door.json"); hx, hy = .4575, -.1665
if os.path.exists(jp) and "--mydoor" not in sys.argv: deg = np.array([r[0] for r in json.load(open(jp))["data"]]); print("door.json: 10/45/75 deg at", [round(float(t[(deg > a).argmax()]), 2) for a in (10, 45, 75)])
pin = np.hypot(eye[:, 0] - hx, eye[:, 1] - hy); m = (deg > 30) & (deg < 75) & (t < 14); print("eye to hinge pin while leaf 30..75 deg: min %.2f m (want 1.20)" % pin[m].min())
def leaf(i, inner=-.03, pts=8): a = math.radians(deg[i]); r = np.linspace(0, .91, pts); return np.stack([hx - r * math.cos(a), hy - r * math.sin(a)], 1)
def seg(p, a, b): ab = b - a; u = np.clip(np.dot(p - a, ab) / np.dot(ab, ab), 0, 1); return np.linalg.norm(p - a - u * ab)
de = np.array([seg(eye[i, :2], *leaf(i, pts=2)) if 0 < eye[i, 2] < 2.03 else 9 for i in range(N)]) - .023
ch = d["neck"][:, :2] + np.stack([-np.sin(np.radians(d["torso"])), np.cos(np.radians(d["torso"]))], 1) * .02; dc = np.array([seg(ch[i], *leaf(i, pts=2)) for i in range(N)]) - .023
print("door leaf: eye min %.2f m at %.2fs | torso axis min %.2f m at %.2fs" % (de.min(), de.argmin() / 30, dc.min(), dc.argmin() / 30))
B = {"jamb L": ((-.6, -.17, 0), (-.455, .01, 2.1)), "jamb R": ((.455, -.17, 0), (.6, .01, 2.1)), "door head": ((-.6, -.17, 2.03), (.6, .01, 2.5)), "coffee table": ((-2.33, -3.2, 0), (-1.79, -2.16, .42)), "dining": ((1.0, -4.0, 0), (2.6, -2.6, .9)), "sofa": ((-3.6, -3.6, 0), (-2.7, -1.6, .8)), "eave": ((-6, 0, 2.7), (7, .5, 3)), "trunk": ((-4.45, 10.25, -.2), (-3.95, 10.75, 4)), "low branch tip": ((-1.78, 8.32, 1.45), (-1.72, 8.38, 1.51))}
for n, (lo, hi) in B.items(): c = cl(eye, lo, hi); nb = cl(np.c_[d["neck"][:, :2], np.full(N, .4)], lo, hi); print("  clear %-14s eye %.2f m at %.1fs%s" % (n, c.min(), c.argmin() / 30, "" if lo[2] > .4 or n.startswith("jamb") or n == "trunk" else " | legs axis %.2f at %.1fs" % (nb.min(), nb.argmin() / 30)))
hd = yaw - d["hy"]; ht = d["hy"] - d["torso"]; print("eye in head yaw max %.0f, head on torso max %.0f at %.1fs" % (np.abs(hd).max(), np.abs(ht).max(), np.abs(ht).argmax() / 30), "| lowest pitch %.0f highest %.0f" % (pit.min(), pit.max()))
# ---- sketch sheet ----
def boxes(i):
    R, D, W, K = L.ROOM, L.DOOR, L.WIN_LIVING, L.WIN_KITCHEN; o = []
    def b(c, x0, x1, y0, y1, z0, z1): o.append((c, x0, x1, y0, y1, z0, z1))
    b((150, 110, 80), R["x0"], R["x1"], R["y0"], 0, -.02, 0); w = (205, 210, 215)
    xs = [R["x0"], W["x"] - W["w"] / 2, W["x"] + W["w"] / 2, -D["w"] / 2, D["w"] / 2, K["x"] - K["w"] / 2, K["x"] + K["w"] / 2, R["x1"]]
    for j in (0, 2, 4, 6): b(w, xs[j], xs[j + 1], -.16, 0, 0, 2.55)
    for q_, a in ((W, 1), (K, 5)): b(w, xs[a], xs[a + 1], -.16, 0, 0, q_["z0"]); b(w, xs[a], xs[a + 1], -.16, 0, q_["z1"], 2.55)
    b(w, xs[3], xs[4], -.16, 0, 2.03, 2.55); b((190, 195, 200), R["x0"] - .1, R["x0"], R["y0"], 0, 0, 2.55); b((190, 195, 200), R["x1"], R["x1"] + .1, R["y0"], 0, 0, 2.55); b((180, 185, 190), R["x0"], -.7, R["y0"] - .1, R["y0"], 0, 2.55); b((180, 185, 190), .3, R["x1"], R["y0"] - .1, R["y0"], 0, 2.55); b((90, 90, 95), -1, .6, -8.2, -8.1, 0, 2.55); b((180, 185, 190), -.7, .3, R["y0"] - .1, R["y0"], 2.05, 2.55)
    b((90, 80, 60), -2.13, -1.37, -4.55, -3.85, .1, .43); b((80, 70, 50), -2.13, -1.37, -4.65, -4.5, .1, 1.0); b((60, 90, 150), -2.31, -1.81, -3.18, -2.18, .36, .42); b((40, 60, 230), -2.04, -1.96, -3.06, -2.98, .42, .52); b((120, 120, 120), -3.55, -2.7, -3.6, -1.6, .05, .75)
    b((170, 170, 160), 1.75, 4.4, -.78, -.16, 0, .91); b((170, 170, 160), 3.78, 4.4, -3.7, -.16, 0, .91); b((225, 225, 225), 3.65, 4.4, -4.6, -3.75, 0, 1.8); b((70, 110, 160), 1.4, 2.6, -3.7, -2.9, .7, .74)
    b((165, 170, 170), -4, 4, 0, 3.6, -.17, -.15)
    for a in range(-8, 8, 2):
        for c in range(0, 14, 2): b((70, 140 + 10 * ((a + c) // 2 % 2), 80), a, a + 2, 3.6 + c, min(17, 5.6 + c), -.2, -.19)
    f = (110, 130, 150); [b(f, -8.05, -8, y, y + 4.25, -.2, 1.63) for y in (0, 4.25, 8.5, 12.75)]; [b(f, 8, 8.05, y, y + 4.25, -.2, 1.63) for y in (0, 4.25, 8.5, 12.75)]; [b(f, x, x + 4, 17, 17.05, -.2, 1.63) for x in (-8, -4, 0, 4)]
    b((140, 140, 110), 5.1, 7.5, 13.95, 15.85, -.2, 2.1); b((60, 60, 60), 1.9, 3.1, 1.7, 2.5, .5, .56); b((30, 30, 30), 3.3, 3.8, .4, .8, -.15, .85); b((60, 80, 110), -4.36, -4.04, 10.34, 10.66, -.2, 4); b((60, 80, 110), 2.5, 2.7, 14.6, 14.8, -.2, 2.2); b((50, 120, 50), -4, -1.35, 0, .5, -.15, .4); b((50, 120, 50), -8, -6.7, 5, 16.6, -.2, .5)
    b((70, 80, 90), -6.1, 7.9, -7, .5, 2.72, 2.9); b(w, -5.6, -3.7, -.2, 0, -.2, 2.72); b(w, 4.5, 7.4, -.2, 0, -.2, 2.72); b((150, 160, 170), 11, 19, 5, 12, -.2, 4.5)
    return o
def sketch(i, W=480, H=270):
    im = np.full((H, W, 3), (235, 205, 170), np.uint8); a, p, r = np.radians([yaw[i], 90 + pit[i], roll[i]]); cz, sz, cx, sx, cr, sr = math.cos(a), math.sin(a), math.cos(p), math.sin(p), math.cos(r), math.sin(r)
    M = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]]); f = W / 2 / math.tan(math.radians(S.HFOV / 2))
    fs = []
    def face(P, c):
        C = (np.array(P, float) - eye[i]) @ M; n = 24; out = []
        for u in range(len(C)):      # clip near
            A, B_ = C[u], C[(u + 1) % len(C)]
            if A[2] < -.03: out.append(A)
            if (A[2] < -.03) != (B_[2] < -.03): s = (-.03 - A[2]) / (B_[2] - A[2]); out.append(A + s * (B_ - A))
        if len(out) > 2: C2 = np.array(out); fs.append((np.linalg.norm(np.array(P).mean(0) - eye[i]), np.clip(np.stack([W / 2 + f * C2[:, 0] / -C2[:, 2], H / 2 - f * C2[:, 1] / -C2[:, 2]], 1), -9e3, 9e3).astype(np.int32), c))
    for c, x0, x1, y0, y1, z0, z1 in boxes(i):
        V = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        for ff, sh in (((0, 3, 2, 1), .5), ((4, 5, 6, 7), 1.05), ((0, 1, 5, 4), .8), ((2, 3, 7, 6), .8), ((1, 2, 6, 5), .65), ((3, 0, 4, 7), .65)): face([V[j] for j in ff], tuple(min(255, x * sh) for x in c))
    a = math.radians(deg[i]); q1 = np.array([hx, hy]); q2 = q1 + .91 * np.array([-math.cos(a), -math.sin(a)]); face([(*q1, .02), (*q2, .02), (*q2, .6), (*q1, .6)], (120, 170, 200)); face([(*q1, 1.95), (*q2, 1.95), (*q2, 2.03), (*q1, 2.03)], (120, 170, 200)); l = q1 + .84 * np.array([-math.cos(a), -math.sin(a)]); face([(*l, .93), (*(q1 + .72 * (q2 - q1) / .91), .93), (*(q1 + .72 * (q2 - q1) / .91), .97), (*l, .97)], (0, 0, 255))
    rng = np.random.default_rng(1)
    for _ in range(260):
        u = rng.normal(size=3); u /= np.linalg.norm(u); p_ = np.array([-4.2, 10.5, 5.7]) + u * np.array([3.1, 3.1, 2.6]) * rng.uniform(.55, 1); s = .16; face([p_ + (s, 0, 0), p_ + (0, s, .1), p_ - (s, 0, 0), p_ - (0, s, .1)], (40, 110 + int(60 * rng.random()), 60))
    for s_ in np.linspace(0, 1, 9): p_ = np.array([-4.2, 10.5, 2.4]) * (1 - s_) + np.array(S.LEAF["rest"]) * s_; face([p_ + (.03, 0, 0), p_ + (0, .03, 0), p_ - (.03, 0, 0), p_ - (0, .03, 0)], (30, 160, 60))
    tt_ = t[i]
    if S.FALL[0][0] < tt_ < S.FALL[-1][0]: p_ = S.fall(tt_); face([p_ + (.05, 0, 0), p_ + (0, 0, .05), p_ - (.05, 0, 0), p_ - (0, 0, .05)], (0, 160, 255))
    for ff_ in EVT["footfalls"]:
        if ff_["contact"] - 8 <= i + 1 <= ff_["toe_off"] + 4: h = math.radians(ff_["yaw"]); e1 = np.array([-math.sin(h), math.cos(h)]) * .15; e2 = np.array([math.cos(h), math.sin(h)]) * .05; c_ = np.array([ff_["x"], ff_["y"]]); face([(*(c_ + e1 + e2), ff_["z"] + .06), (*(c_ + e1 - e2), ff_["z"] + .06), (*(c_ - e1 - e2), ff_["z"] + .08), (*(c_ - e1 + e2), ff_["z"] + .08)], (60, 40, 120) if ff_["foot"] == "L" else (120, 40, 60))
    sd = np.array([-math.sin(math.radians(L.SUN["azimuth_deg_left_of_Y"])) * math.cos(math.radians(L.SUN["elevation_deg"])), math.cos(math.radians(L.SUN["azimuth_deg_left_of_Y"])) * math.cos(math.radians(L.SUN["elevation_deg"])), math.sin(math.radians(L.SUN["elevation_deg"]))]) @ M
    if sd[2] < -.1: cv2.circle(im, (int(W / 2 - f * sd[0] / sd[2]), int(H / 2 + f * sd[1] / sd[2])), 12, (120, 240, 255), -1)
    for _, p_, c in sorted(fs, key=lambda z: -z[0]): cv2.fillPoly(im, [p_], c); cv2.polylines(im, [p_], True, tuple(x * .8 for x in c), 1)
    im = (im * (1 - .85 * lid[i])).astype(np.uint8); cv2.drawMarker(im, (W // 2, H // 2), (0, 0, 255), cv2.MARKER_CROSS, 8, 1); g = [g_ for g_ in S.GAZE if g_["t"] <= tt_ + 1e-6][-1]["name"]; cv2.putText(im, "%.1fs f%d  y%.0f p%.0f  %s" % (tt_, i + 1, yaw[i], pit[i], g), (5, 13), 0, .38, (0, 0, 0), 2); cv2.putText(im, "%.1fs f%d  y%.0f p%.0f  %s" % (tt_, i + 1, yaw[i], pit[i], g), (5, 13), 0, .38, (255, 255, 255), 1); return im
if "--sheet" in sys.argv:
    EVT = json.load(open(os.path.join(ROOT, "core", "events.json"))); a = sys.argv[sys.argv.index("--sheet") + 1]; ts = [float(x) for x in a.split(",")] if "," in a else [min(59.9, g["t"] + .95) for g in S.GAZE][int(a) * 24:int(a) * 24 + 24]
    ims = [sketch(int(x * 30)) for x in ts]; ims += [np.zeros_like(ims[0])] * (-len(ims) % 4); cv2.imwrite(os.path.join(ROOT, "stills", "CAMERA", "sketch_%s.jpg" % (a if "," not in a else "x")), np.vstack([np.hstack(ims[i:i + 4]) for i in range(0, len(ims), 4)]))
