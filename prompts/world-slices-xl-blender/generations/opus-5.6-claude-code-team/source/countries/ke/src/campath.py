"""camera path -> handoff.json camera block. python campath.py au|ke  (needs scipy). The curve and the speed are designed apart: way points give the line, the look point, lens and roll;
speed keys give m/s per frame, and the ones marked free are scaled until the camera covers the whole line in the 150 frames of the country."""
import sys, json, math, os; import numpy as np; from scipy.interpolate import CubicSpline, PchipInterpolator
R = r"{{FOLDER}}"; H = math.radians(22.5); cc = sys.argv[1]; h0 = np.array([math.cos(H), math.sin(H), 0]); h1 = np.array([math.cos(H), -math.sin(H), 0])
gate = lambda s, z: np.array([s*(math.sin(H)*700 + math.cos(H)*150*math.sin(H)), math.cos(H)*700 - math.sin(H)*150*math.sin(H), z])
A = dict(
 au=dict(f0=1051, z=(15, -30), near=([1040, 1212], [1565, 1608]), heroat=(135, 789), pts=[     # x y z | look x y z | lens roll
    (-320.9, 624.7, 15, -215, 672, 2, 22, 0), (-272, 645.5, 6.8, -196, 646, 5.0, 21, -1, 3.0), (-236, 663, 3.4, -166, 638, 7.5, 20, 0, 1.6), (-208, 677.5, 3.6, -136, 659, 8.0, 20, 1, 1.9), (-190, 687, 3.8, -112, 692, 9, 20, 2, 2.2), (-150, 706, 6.2, -72, 735, 14, 20, 0), (-100, 722, 8.4, 0, 752, 18, 19, -6), (-40, 740, 9.4, 60, 742, 24, 19, -3), (14, 765, 10.5, 98, 700, 32, 19, 8), (62, 789, 13.0, 108, 676, 33, 20, 18), (106, 798, 17.0, 110, 664, 32, 20, 24), (149, 783, 20.0, 124, 655, 28, 20, 25), (184, 746, 19.0, 140, 652, 24, 20, 17), (220, 694, 10.0, 240, 618, 0, 21, 4), (262, 651, -9.0, 330, 615, -24, 22, -5), (320.9, 624.7, -30, 400, 592, -34, 22, 0)],
    speed=[(0, 120, 0), (10, 104, 0), (21, 52, 0), (44, 50, 0), (60, 1.0, 1), (80, 1.05, 1), (106, .70, 1), (130, 1.0, 1), (149, 120, 0)]),
 ke=dict(f0=1201, z=(-30, 45), near=([1190, 1395],), heroat=(-82, 706), pts=[
    (-320.9, 624.7, -30, -268, 646, -22, 24, 0), (-292, 636.5, -26, -270, 654, -18, 23, 0), (-279.5, 642, -19.5, -268, 657, -14.5, 22, 2), (-274, 646, -8, -240, 667, -2, 21, 3), (-267, 650, 3.0, -205, 682, 4, 20, 0, 1.8), (-250, 659.5, 5, -180, 692, 4, 20, -1, 1.9), (-222, 672, 2.4, -150, 700, 2.6, 20, -2, 1.7), (-180, 687, 2.1, -100, 706, 2.4, 20, -1, 1.7), (-130, 699, 2.2, -40, 710, 2, 20, 2, 1.8), (-104, 703, 4.7, -20, 713, 4, 20, 2), (-82, 706, 4.2, 0, 718, 4, 20, 1), (-58, 708.6, 3.4, 28, 724, 6, 20, -1), (-36, 711, 3.6, 60, 730, 10, 20, -3), (14, 720, 9.0, 112, 738, 24, 21, -7), (68, 727, 19.5, 121, 739, 29, 21, -6), (110, 723, 28.5, 170, 722, 24, 20, 3), (150, 710, 35, 225, 695, 14, 21, 8), (206, 685, 42, 290, 650, 16, 22, 5), (262, 654, 45, 345, 617, 30, 24, 1), (320.9, 624.7, 45, 420, 584, 45, 24, 0)],
    speed=[(0, 120, 0), (9, 62, 0), (22, 42, 0), (38, 60, 0), (60, 72, 0), (86, 88, 0), (103, 1, 1), (126, 1.0, 1), (149, 120, 0)]))
S = A[cc]; f0 = S["f0"]; K = np.array([p[:8] for p in S["pts"]], float); N_ = np.load(os.path.join(R, f"countries/{cc}/assets/ground.npz"))
def ground(x, y, r=5): i, j = np.abs(N_["x"]-x) < r, np.abs(N_["y"]-y) < r; return N_["z"][np.ix_(i, j)].max()
for i, p in enumerate(S["pts"]):
    if len(p) > 8: dz = max(ground(p[0], p[1]), p[9] if len(p) > 9 else -99) + p[8] - K[i, 2]; K[i, 2] += dz; print("  ground", p[:2], ground(p[0], p[1]).round(1), "camera z", K[i, 2].round(1))
K[0, :3], K[-1, :3] = gate(-1, S["z"][0]), gate(1, S["z"][1]); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K[:, :3], axis=0), axis=1)**.75)]
C = CubicSpline(u, K[:, :3], bc_type=((1, h0*np.linalg.norm(K[1, :3]-K[0, :3])/(u[1]-u[0])), (1, h1*np.linalg.norm(K[-1, :3]-K[-2, :3])/(u[-1]-u[-2])))); w = np.linspace(0, u[-1], 20001); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C(w), axis=0), axis=1))]; T = s[-1]
sp = np.array(S["speed"], float); g = np.linspace(0, 149, 14901)
def dist(k): v = PchipInterpolator(sp[:, 0], np.where(sp[:, 2] > 0, sp[:, 1]*k, sp[:, 1]))(g)/30; return np.r_[0, np.cumsum((v[1:]+v[:-1])/2*np.diff(g))]
lo, hi = 10., 2000.
for _ in range(60): m = (lo+hi)/2; lo, hi = (m, hi) if dist(m)[-1] < T else (lo, m)
def at(f):
    """frame (global, any float) -> pos, look, lens, roll"""
    d = np.interp(np.asarray(f, float) - f0, g, dist(lo)); q = np.interp(d, s, w); O = PchipInterpolator(u, K[:, 3:])(q); D = CubicSpline(u, K[:, 3:6] - K[:, :3], bc_type="natural")(q); P = C(q); return P, P + D, O[:, 3], O[:, 4]
if __name__ == "__main__":
    f = np.arange(f0, f0+150); P, L, le, ro = at(f); v = np.linalg.norm(np.diff(P, axis=0), axis=1)*30; print(cc, "length", round(T), "speed every 10 f", np.round(v[::10]).astype(int), "max", int(v.max())); d = L - P; yaw = np.unwrap(np.arctan2(d[:, 0], d[:, 1])); r = np.abs(np.diff(yaw))*180/np.pi*30; print("  look min", np.linalg.norm(d, axis=1).min().round(1), "yaw deg/s max", int(r.max()), "at", f[r.argmax()], "z min", P[:, 2].min().round(1))
    for n in range(0, 150, 10): print("  ", f[n], P[n].round(1), end="")
    print(); hero = int(f[np.argmin(np.linalg.norm(P[:, :2] - S["heroat"], axis=1))]); hp = os.path.join(R, f"countries/{cc}/handoff.json"); D = json.load(open(hp)) if os.path.exists(hp) else {}
    cam = [dict(f=int(f[k]), pos=[round(float(q), 2) for q in P[k]], look=[round(float(q), 2) for q in L[k]], lens=round(float(le[k]), 1), roll=round(float(ro[k]), 1)) for k in list(range(0, 149, 5)) + [149]]
    D.update(cc=cc, blend=f"countries/{cc}/{cc}.blend", hero_frame=hero, camera=cam, near_frames=list(S["near"])); D["sun"] = dict(au=dict(az=300, el=28, sun=5.5, sky=.07, note="high enough that the bridge does not shade the Opera House shells"), ke=dict(az=285, el=14, sun=5.5, sky=.07, note="low sun rakes the grass and lights the entry face"))[cc]; D.setdefault("haze", dict(density=1.0, tint=[1, 1, 1])); json.dump(D, open(hp, "w"), indent=1); np.save(os.path.join(R, f"countries/{cc}/assets/cam.npy"), np.c_[f, P, L, le, ro])
