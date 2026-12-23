"""Which debris pieces the film camera really sees (line of sight against the terrain of all eight lands, 5 m steps; houses and trees are ignored, so it sees rather too much).
python -X utf8 flight/debris_seen.py [min=3]"""
import json, os, sys, math, numpy as np
sys.argv, A = sys.argv[:1], dict(a.split("=", 1) for a in sys.argv[1:])
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = np.load(R + "/flight/work/debris_pos.npz"); HM = np.load(R + "/flight/work/heights.npz"); F = json.load(open(R + "/flight/flight.json")); CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); T = math.tan(math.radians(22.5)); MIN = float(A.get("min", 3)); LOW = -440.
def mat(q): w, x, y, z = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def seen(c, P, e):
    d = P - c; L = np.linalg.norm(d, axis=1); n = int(min(L.max(), 2500) / 5) + 2; t = np.linspace(.002, .998, n)[None, :, None]; Q = c + d[:, None] * t; hid = np.zeros(len(P), bool)
    for k, cc in enumerate(CC):
        g = e["wedges"][k]; q = (Q - g[:3]) @ mat(g[3:7]); x, y, z = q[..., 0], q[..., 1], q[..., 2]; ins = (y * T > np.abs(x)) & (np.hypot(x, y) < 1200) & (y > 60) & (z > LOW); h = HM[cc][np.clip(((x + 480) / 4).round().astype(int), 0, 240), np.clip(((y - 40) / 4).round().astype(int), 0, 295)]; hid |= (ins & (z < h)).any(1)
    return ~hid
out = []
for tag, f0, r in (("cut", 20, range(25, 285)), ("slam", 1746, range(2160, 2222))):
    p = D[tag]
    for f in r:
        e = F[f - 1]; s = e["scene_frame"] - f0; k = int(math.floor(s)); w = s - k
        if k < 0 or k + 1 >= p.shape[1]: continue
        P = p[:, k, :3] * (1 - w) + p[:, k + 1, :3] * w; S = np.minimum(p[:, k, 3], p[:, k + 1, 3]); V = np.linalg.norm(p[:, k + 1, :3] - p[:, k, :3], axis=1) * 30; c = np.array(e["cam"][:3]); q = (P - c) @ mat(e["cam"][3:7]); z = -q[:, 2]; L = e["cam"][7] / 36 * 1920; zz = np.maximum(z, .1); X, Y, W = 960 + q[:, 0] / zz * L, 540 - q[:, 1] / zz * L, 2 * S * L / zz
        i = np.where((S > 0) & (z > 1) & (W >= MIN) & (X > 0) & (X < 1920) & (Y > 0) & (Y < 1080))[0]
        if len(i): v = seen(c, P[i], e); i = i[v]
        out += [(tag == "slam", f, j, X[j], Y[j], W[j], V[j], P[j, 2], S[j], z[j]) for j in i]
O = np.array(out); np.savez_compressed(R + "/flight/work/debris_seen.npz", o=O)
C = O[O[:, 0] == 0]; f = C[:, 1].astype(int); print("CUT pieces seen, per film frame:", {int(a): int((f == a).sum()) for a in list(range(30, 150, 10)) + list(range(150, 285, 15))}); print("last film frame with a visible piece:", f.max())
for a in sorted(set(f[f >= f.max() - 2])): q = C[f == a]; print("  at", a, [(int(t[2]), f"{t[5]:.0f} px", f"({t[3]:.0f},{t[4]:.0f})") for t in q[np.argsort(-q[:, 5])][:10]])
print("biggest:"); 
for j in sorted(set(C[:, 2]), key=lambda j: -C[C[:, 2] == j][:, 5].max())[:14]: q = C[C[:, 2] == j]; b = q[q[:, 5].argmax()]; print(f"   piece {int(j)}: seen {int(q[0, 1])}-{int(q[-1, 1])} ({len(q)}), {b[5]:.0f} px at {int(b[1])} ({b[3]:.0f},{b[4]:.0f}), z {b[7]:.0f} m, {b[6]:.0f} m/s, {b[8]:.1f} m big, {b[9]:.0f} m away")
Q = C[(C[:, 6] > 130)]; print("faster than 130 m/s and seen:", len(set(Q[:, 2])), "pieces, widest", Q[:, 5].max().round(1) if len(Q) else 0)
for j in sorted(set(Q[:, 2]), key=lambda j: -Q[Q[:, 2] == j][:, 5].max())[:10]: q = Q[Q[:, 2] == j]; b = q[q[:, 5].argmax()]; print(f"   piece {int(j)}: {int(q[0, 1])}-{int(q[-1, 1])}, {b[5]:.0f} px at {int(b[1])} ({b[3]:.0f},{b[4]:.0f}), z {b[7]:.0f}, {b[6]:.0f} m/s")
