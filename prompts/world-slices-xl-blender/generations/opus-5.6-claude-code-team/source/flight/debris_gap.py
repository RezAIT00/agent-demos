"""Does any piece of the slice debris leave the gaps? Every piece at every film frame in every land's own coordinates, against the terrain height (flight/work/heights.npz, 4 m grid; planned terrain, the built one can differ by some metres).
python -X utf8 flight/debris_gap.py        after flight/work/dump_debris.py (reads world/slice.blend)"""
import json, os, math, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = np.load(R + "/flight/work/debris_pos.npz"); HM = np.load(R + "/flight/work/heights.npz"); F = json.load(open(R + "/flight/flight.json")); CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); T = math.tan(math.radians(22.5))
def mat(q): w, x, y, z = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def px(P, e, S): M = mat(e["cam"][3:7]); q = (P - e["cam"][:3]) @ M; z = -q[:, 2]; L = e["cam"][7] / 36 * 1920; zz = np.maximum(z, .1); X, Y, W = 960 + q[:, 0] / zz * L, 540 - q[:, 1] / zz * L, 2 * S * L / zz; return X, Y, np.where((z > 1) & (X > -W) & (X < 1920 + W) & (Y > -W) & (Y < 1080 + W), W, 0)
for tag, f0, r in (("cut", 20, range(25, 281)), ("slam", 1746, range(2160, 2222))):
    p = D[tag]; H = {}; rim = {}; n = 0; mx = []
    for f in r:
        e = F[f - 1]; s = e["scene_frame"] - f0; k = int(math.floor(s))
        if k < 0 or k + 1 >= p.shape[1]: continue
        w = s - k; P = p[:, k, :3] * (1 - w) + p[:, k + 1, :3] * w; S = np.minimum(p[:, k, 3], p[:, k + 1, 3]); V = np.linalg.norm(p[:, k + 1, :3] - p[:, k, :3], axis=1) * 30; on = S > 0; X, Y, W = px(P, e, S); n += 1; mx.append((f, int(on.sum()), W.max(), P[on, 2].max() if on.any() else 0, V[on].max() if on.any() else 0))
        for c, cc in enumerate(CC):
            g = e["wedges"][c]; q = (P - g[:3]) @ mat(g[3:7]); x, y, z = q.T; inside = on & (y * T - np.abs(x) > 1.) & (np.hypot(x, y) < 1200) & (y > 60); i = np.where(inside)[0]
            if not len(i): continue
            h = HM[cc][np.clip(((x[i] + 480) / 4).round().astype(int), 0, 240), np.clip(((y[i] - 40) / 4).round().astype(int), 0, 295)]; up = z[i] + S[i] - h
            for j, u in zip(i[up > 0], up[up > 0]): H.setdefault((int(j), cc), []).append((f, float(W[j]), float(z[j]), float(u), float(V[j]), float(S[j])))
        o = on & (np.hypot(P[:, 0], P[:, 1]) > 1200 + e["gap"]) 
        for j in np.where(o)[0]: rim.setdefault(int(j), []).append((f, float(W[j]), float(P[j, 2]), float(V[j])))
    print(f"\n== {tag}: {len(p)} pieces, {n} film frames"); m = np.array(mx)
    if len(m): print("  most in one frame", int(m[:, 1].max()), "| widest", m[:, 2].max().round(1), "px at", int(m[m[:, 2].argmax(), 0]), "| highest", m[:, 3].max().round(1), "m at", int(m[m[:, 3].argmax(), 0]), "| fastest", m[:, 4].max().round(), "m/s")
    print("  over a land and above its terrain:", len({a for a, _ in H}), "pieces;  of them ever 3 px or wider in the picture:", len({a for (a, _), b in H.items() if max(t[1] for t in b) >= 3}))
    for (j, cc), b in sorted(H.items(), key=lambda t: -max(u[1] for u in t[1]))[:14]: k = max(b, key=lambda u: u[1]); print(f"   piece {j} over {cc}: film {b[0][0]}-{b[-1][0]}, widest {k[1]:.0f} px at {k[0]}, z {k[2]:.0f} m, {max(u[3] for u in b):.0f} m above ground, {k[4]:.0f} m/s, size {k[5]:.1f} m")
    big = {j: b for j, b in rim.items() if max(t[1] for t in b) >= 3}; print("  beyond the outer rim:", len(rim), "pieces, 3 px or wider:", len(big)); 
    for j, b in sorted(big.items(), key=lambda t: -max(u[1] for u in t[1]))[:6]: k = max(b, key=lambda u: u[1]); print(f"   piece {j}: film {b[0][0]}-{b[-1][0]}, widest {k[1]:.0f} px at {k[0]}, z {k[2]:.0f} m, {k[3]:.0f} m/s")
