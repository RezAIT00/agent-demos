"""Where is a land close or large in the picture while its NEAR detail (or its CUT detail) is off? Independent of the rule in world/detail.py: only distances and picture share, no "facing" test. No Blender.
python flight/near_gaps.py [m=200] -> list of runs"""
import sys, os, json, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); sys.path.insert(0, "world"); import detail as D
A = dict(x.split("=", 1) for x in sys.argv[1:]); M = float(A.get("m", 200)); F = json.load(open(A.get("flight", "flight/flight.json"))); F = sorted(F["frames"] if isinstance(F, dict) else F, key=lambda e: e["f"])
st, share, land, cut = D.states(F); P, N, _, T = D._pts(); n = len(F); dt, dc, vis = (np.full((n, 8), 1e9) for _ in range(3))
for i, e in enumerate(F):
    q = np.array(e["cam"][3:7], float); w, x, y, z = q / np.linalg.norm(q); C = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]]); t = 18. / e["cam"][7]
    for k, cc in enumerate(D.CODES):
        W_, o = D.wedge(e, k); Q = np.vstack([np.column_stack([P[:T, :2], np.maximum(D.top(cc, P[:T, 0], P[:T, 1]), 0)]), P[T:]]) @ np.asarray(W_, float).T + o - np.array(e["cam"][:3]); d = np.linalg.norm(Q, axis=1); V = Q @ C; z_ = np.maximum(-V[:, 2], 1e-3); on = (V[:, 2] < 0) & (abs(V[:, 0]) < t * z_ * 1.1) & (abs(V[:, 1]) < t * 9 / 16 * z_ * 1.1)
        dt[i, k] = d[:T].min(); dc[i, k] = d[T:].min(); vis[i, k] = d[:T][on[:T]].min() if on[:T].any() else 1e9
for tag in ("NEAR", "CUT"):
    print(f"--- {tag} off, top of the land in the picture nearer than {M:.0f} m, or camera within 60 m" if tag == "NEAR" else f"--- {tag} off, a cut face within 150 m of the camera")
    for k, cc in enumerate(D.CODES):
        off = ~st[cc][tag]; m = off & ((vis[:, k] < M) | (dt[:, k] < 60)) if tag == "NEAR" else off & (dc[:, k] < 150)
        for a, b in D._runs(m): print(f"{cc} film {a + 1}-{b} (scene {F[a].get('scene_frame')}-{F[b - 1].get('scene_frame')}): in view from {min(vis[a:b, k].min(), 9999):.0f} m, nearest point {min(dt[a:b, k].min(), dc[a:b, k].min()):.0f} m, fills up to {share[a:b, k].max() * 100:.0f} % of the picture, white {max(e.get('white', 0) for e in F[a:b]):.1f}")
print("NEAR runs:", " | ".join(cc + " " + " ".join(f"{a + 1}-{b}" for a, b in D._runs(st[cc]["NEAR"])) for cc in D.CODES))
print("--- camera over, in or under the land (its own sector, 60 m margin), less than 250 m above its surface, NEAR off")
for k, cc in enumerate(D.CODES):
    m = np.zeros(n, bool); hh = np.zeros(n)
    for i, e in enumerate(F):
        W_, o = D.wedge(e, k); x, y, z = (np.array(e["cam"][:3], float) - o) @ np.asarray(W_, float); r = np.hypot(x, y); h = z - float(D.top(cc, np.array([x]), np.array([y]))[0]); hh[i] = h; m[i] = 20 < r < 1260 and np.sin(D.HALF - abs(np.arctan2(x, y))) * r > -60 and -500 < h < 250
    for a, b in D._runs(m & ~st[cc]["NEAR"]): print(f"{cc} film {a + 1}-{b} (scene {F[a].get('scene_frame'):.0f}-{F[b - 1].get('scene_frame'):.0f}): height over the surface {hh[a:b].min():.0f} to {hh[a:b].max():.0f} m, fills up to {share[a:b, k].max() * 100:.0f} %, NEAR on elsewhere: {' '.join(c for c in D.CODES if st[c]['NEAR'][a:b].any())}")
ch = D.chunks(F, [e["f"] for e in F]); json.dump([[c[0], c[-1]] for c in ch], open("flight/work/final/chunks.json", "w")); print("chunks:", " ".join(f"{c[0]}-{c[-1]}" for c in ch))
