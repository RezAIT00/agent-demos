"""Rough CPU preview of the lawn (no Blender, no GPU): painter's algorithm + sun shadow map. For composition, density and colour only.
venv python work/LAWN/pre.py OUT.jpg FRAME|x,y,z,yaw,pitch,hfov [width] [maxdist]"""
import sys, os, json, math, time, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import protos; from maps import R, L, ground
t0 = time.time(); out, view = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 1280; MX = float(sys.argv[4]) if len(sys.argv) > 4 else 4.5; H = W * 9 // 16; D = np.load(R + "/work/LAWN/scatter.npz"); lib = protos.library()
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
if "," in view: v = [float(q) for q in view.split(",")]; C, M, fov = np.array(v[:3]), rz(math.radians(v[3])) @ rx(math.radians(90 + v[4])), v[5]
else:
    r = json.load(open(R + "/core/camera.json"))["data"][int(view) - 1]; w, x, y, z = r[3:7]; C, fov = np.array(r[:3]), r[7]; M = np.array([[1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y)], [2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x)], [2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]])
F = W / 2 / math.tan(math.radians(fov) / 2)
def proj(P): q = (P - C) @ M; d = np.maximum(-q[..., 2], 1e-3); return np.stack([W / 2 + q[..., 0] / d * F, H / 2 - q[..., 1] / d * F], -1), -q[..., 2]
uv, dep = proj(D["p"]); keep = (dep > .1) & (dep < MX) & (uv[:, 0] > -150) & (uv[:, 0] < W + 150) & (uv[:, 1] > -150) & (uv[:, 1] < H + 150); Q, K, T = [], [], []
PF = 625; am = np.zeros(len(D["p"]))
for e in ("e1", "e2", "e3"): on, of, q = D[e].T; am = np.maximum(am, np.where(PF < on, 0, np.where(PF <= of, 1., .22 + .3 * np.exp(-np.maximum(PF - of, 0) / 420) + .2 * np.exp(-np.maximum(PF - of, 0) / 48) + .28 * np.exp(-np.maximum(PF - of, 0) / 10))) * q)
PK = 1 - .89 * am * D["press"]
for i in np.unique(D["i"][keep]):
    if i >= len(lib): continue
    p = lib[i][4]; k = np.flatnonzero(keep & (D["i"] == i)); a, b, c = D["r"][k].T; ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    A = np.stack([cb*cc, sa*sb*cc-ca*sc, ca*sb*cc+sa*sc, cb*sc, sa*sb*sc+ca*cc, ca*sb*sc-sa*cc, -sb, sa*cb, ca*cb], -1).reshape(-1, 3, 3) * (D["s"][k] * np.stack([1 + 0 * PK[k], 1 + 0 * PK[k], PK[k]], 1))[:, None, :]; V = np.einsum("kij,nj->kni", A, p["v"]) + D["p"][k][:, None]
    Q.append(V[:, p["f"]].reshape(-1, 4, 3)); cq = p["col"][p["f"]].mean(1); t = D["t"][k]; dr = np.clip((t[:, 0] - .18) / .82, 0, 1); dr = (dr * dr * (3 - 2 * dr) * .62)[:, None, None]; cc3 = cq[None, :, :3]; lum = (cc3 @ [.3, .6, .1])[..., None] ** .85; cc3 = cc3 * (1 - dr) + dr * lum * [1.42, 1.02, .50]
    if p["m"] == "soilbit": cc3 = cq[None, :, :3] * np.ones((len(k), 1, 1))
    K.append((cc3 * np.maximum(t[:, 1], .35)[:, None, None]).reshape(-1, 3)); T.append(np.tile(cq[:, 3], len(k)))
g = D["gv"]; guv, gd = proj(g); gf = D["gf"]; ok = ((gd > .1) & (gd < MX + .5) & (guv[:, 0] > -60) & (guv[:, 0] < W + 60) & (guv[:, 1] > -60) & (guv[:, 1] < H + 60))[gf].all(1); rng = np.random.default_rng(1); G = g[gf[ok]]; we = D["gm"][gf[ok]].mean(1)[:, :1]
Q.append(G); K.append((np.array([.10, .072, .048]) * we + (1 - we) * np.array([.13, .098, .060])) * rng.uniform(.6, 1.4, (len(G), 1))); T.append(np.zeros(len(G))); Q, K, T = np.concatenate(Q), np.concatenate(K), np.concatenate(T)
az, el = math.radians(L.SUN["azimuth_deg_left_of_Y"]), math.radians(L.SUN["elevation_deg"]); S = np.array([-math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)]); N = np.cross(Q[:, 1] - Q[:, 0], Q[:, 3] - Q[:, 0]) + np.cross(Q[:, 2] - Q[:, 1], Q[:, 3] - Q[:, 1]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; c = Q.mean(1)
u = np.cross(S, [0, 0, 1]); u /= np.linalg.norm(u); w = np.cross(u, S); o = c.mean(0); ext = np.abs((c - o) @ np.stack([u, w], 1)).max() + .05; n = 3000; k = n / 2 / ext; sp = np.rint(((Q - o) @ np.stack([u, w], 1) * k + n / 2) * 16).astype(np.int32); sd = (c - o) @ S; sm = np.full((n, n), -9., np.float32)
for i in np.argsort(sd): cv2.fillConvexPoly(sm, sp[i], float(sd[i]), 8, 4)
cp = (c - o) @ np.stack([u, w], 1) * k + n / 2; lit = np.zeros(len(c))
for dx, dy in ((0, 0), (2, 1), (-1, 2), (1, -2), (-2, -1)): lit += sm[np.clip(cp[:, 1] + dy, 0, n - 1).astype(int), np.clip(cp[:, 0] + dx, 0, n - 1).astype(int)] <= sd + .004
lit /= 5; E = C - c; E /= np.linalg.norm(E, axis=1)[:, None]; nl, ne = (N * S).sum(1), (N * E).sum(1); same = nl * ne > 0; hz = c[:, 2] - ground.z(c[:, 0], c[:, 1]); ao = .10 + .90 * np.clip(hz / .055, 0, 1) ** 1.2; h = S + E; h /= np.linalg.norm(h, axis=1)[:, None]; spec = np.abs((N * h).sum(1)) ** 40 * .10 * same
wt = T * .86; tr = np.minimum(K * [2.05, 2.05, .85], .9); I = lit[:, None] * np.abs(nl)[:, None] * np.where(same[:, None], K * (1 - wt)[:, None], tr * wt[:, None]) * [1.0, .88, .70] * 9 + (lit * spec)[:, None] * 9 + ao[:, None] * (K * (1 - wt)[:, None] + tr * wt[:, None] * .6) * [1.05, 1.25, 1.7] * .85
im = np.zeros((H, W, 3), np.float32); q, d = proj(Q); q = np.rint(q * 16).astype(np.int32); I = I[:, ::-1].astype(float)
for i in np.argsort(-d.mean(1)): cv2.fillConvexPoly(im, q[i], I[i].tolist(), 8, 4)
im = im * float(os.environ.get("EXPO", 1.0)); im = im / (1 + im * .55); im = np.clip(im, 0, 1); im = np.where(im < .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055); cv2.imwrite(out, np.uint8(im * 255), [cv2.IMWRITE_JPEG_QUALITY, 92]); print(out, len(Q), "quads", f"{time.time() - t0:.0f}s")
