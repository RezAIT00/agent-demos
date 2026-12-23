"""India's floating lamps (film ~1874-1970): 700 flames smaller than a pixel; the denoiser guesses anew in every frame whether they are points or a blotch, so they blink. The river is flat and camera and land are known,
so neighbouring graded frames can be laid exactly over each other there and averaged in linear light. Only the water between the banks changes, everything else stays bit for bit. Never writes into renders/frames_png.
<python> flight/river_still.py 1880-1905 [out=flight/work/river] [n=5] [sig=3] [src=renders/frames_png]"""
import os, sys, json, numpy as np, cv2; from scipy.spatial.transform import Rotation as Q
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "countries/in/scripts")); import layout as Y
a = dict(x.split("=", 1) for x in sys.argv[1:] if "=" in x); p, q = map(int, sys.argv[1].split("-")); N, SIG = int(a.get("n", 5)), float(a.get("sig", 3)); S = os.path.join(R, a.get("src", "renders/frames_png")); O = os.path.join(R, a.get("out", "flight/work/river")); os.makedirs(O, exist_ok=True)
assert os.path.realpath(O) != os.path.realpath(S), "never over the source"
F = {e["f"]: e for e in json.load(open(os.path.join(R, "renders/frames/flight.json")))}; W, H, K, LV = 1920, 1080, 5, Y.RL + .05; rot = lambda v: Q.from_quat([v[1], v[2], v[3], v[0]]).as_matrix(); cv2.setNumThreads(3)
YY, XX = np.mgrid[0:H, 0:W].astype(np.float64); gx, gy = np.meshgrid(np.arange(-100, 520, 1.), np.arange(780, 1300, 1.)); D = Y.rdist(gx, gy).astype(np.float32)      # distance from the middle of the river, metre by metre


def plane(f):                                                                     # every pixel's place on the river plane, in India's own metres
    e = F[f]; c, w = e["cam"], e["wedges"][K]; fo = c[7] / 36 * W; ray = np.stack([(XX - W / 2 + .5) / fo, -(YY - H / 2 + .5) / fo, -np.ones_like(XX)], -1) @ rot(c[3:7]).T @ rot(w[3:7]); o = rot(w[3:7]).T @ (np.array(c[:3]) - np.array(w[:3])); t = (LV - o[2]) / np.where(np.abs(ray[..., 2]) < 1e-9, 1e-9, ray[..., 2]); return o[0] + ray[..., 0] * t, o[1] + ray[..., 1] * t, t > 0


def pix(f, x, y):                                                                 # and back: where such a place is in the picture of frame f
    e = F[f]; c, w = e["cam"], e["wedges"][K]; P = (np.stack([x, y, np.full_like(x, LV)], -1) @ rot(w[3:7]).T + np.array(w[:3]) - np.array(c[:3])) @ rot(c[3:7]); fo = c[7] / 36 * W; return (P[..., 0] / -P[..., 2] * fo + W / 2 - .5).astype(np.float32), (-P[..., 1] / -P[..., 2] * fo + H / 2 - .5).astype(np.float32)


C = {}
def lin(f):
    if f not in C:
        for k in [k for k in C if k < f - 2 * N - 1]: del C[k]
        i = cv2.imread(os.path.join(S, f"film_{f:04d}.png")); C[f] = None if i is None else ((i.astype(np.float32) / 255) ** 2.2)
    return C[f]


def still(f):
    x, y, ok = plane(f); d = cv2.remap(D, (x + 100).astype(np.float32), (y - 780).astype(np.float32), 1, borderMode=cv2.BORDER_CONSTANT, borderValue=1e3); d = np.where(ok & (np.hypot(x, y) < 1200) & (Y.edge(x, y) > 3), d, 1e3); m = np.clip((43. - d) / 8., 0, 1).astype(np.float32); src = cv2.imread(os.path.join(S, f"film_{f:04d}.png"))
    if not m.any(): return src, m, 0
    ys, xs = np.where(m > 0); s = np.s_[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]; A = 0; G = 0; n = 0
    for j in range(f - N, f + N + 1):
        L = lin(j) if j in F else None
        if L is None: continue
        if j == f: v, c = L[s], np.ones(m[s].shape, np.float32)
        else: u, w = pix(j, x[s], y[s]); v = np.maximum(cv2.remap(L, u, w, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE), 0); c = np.clip(np.minimum(np.minimum(u, W - 1 - u), np.minimum(w, H - 1 - w)) / 6., 0, 1)
        g = (np.exp(-.5 * ((j - f) / SIG) ** 2) * c)[..., None]; A = A + v * g; G = G + g; n += 1
    r = src.astype(np.float32); z = (A / np.maximum(G, 1e-6)) ** (1 / 2.2) * 255; k = m[s][..., None]; r[s] = np.where(k > 0, r[s] * (1 - k) + z * k, r[s]); return np.clip(np.round(r), 0, 255).astype(np.uint8), m, n


if __name__ == "__main__":
    for f in range(p, q + 1):
        r, m, n = still(f); cv2.imwrite(os.path.join(O, f"film_{f:04d}.png"), r, [cv2.IMWRITE_PNG_COMPRESSION, 3]); print(f, f"{(m > 0).mean() * 100:.2f} % of the picture is river, {n} frames laid over each other", flush=True)
