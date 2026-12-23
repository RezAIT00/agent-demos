"""<blender python> slow/colab/glow.py test | ID ID ...
Film 2023-2037: the camera is inside the core's glow sphere, the front half of the glow is missing in the render. The film got it back in grading (flight/glow_half.py, flight/regrade_glow.py by agent 6). Same here for exact pictures;
between two film frames the half comes from the film frame before, sampled where the same line of sight passes the core (it depends on that alone; the frame after is closer to the core and does not see the corners)."""
import sys, os, json, numpy as np
sys.path.insert(0, "world/slowmo"); import g, entries as E, OpenImageIO as oiio
G = g.grade; W = E.whole(); w, h = 1920, 1080
def half(f): q = oiio.ImageInput.open(f"flight/work/glow/half/half_{f:04d}.exr"); s = q.spec(); x = np.asarray(q.read_image(0, 0, 0, s.nchannels, oiio.FLOAT)).reshape(s.height, s.width, -1); q.close(); return x[..., :3].astype(np.float32)
def rot(q): a, b, c, d = np.array(q, float) / np.linalg.norm(q); return np.array([[1 - 2 * (c * c + d * d), 2 * (b * c - a * d), 2 * (b * d + a * c)], [2 * (b * c + a * d), 1 - 2 * (b * b + d * d), 2 * (c * d - a * b)], [2 * (b * d - a * c), 2 * (c * d + a * b), 1 - 2 * (b * b + c * c)]])
def seen(e, n, H):                                                             # neighbour n's half glow H as the camera of e sees it
    c, k = np.array(e["cam"][:3]), e["cam"][7] / 36 * w; X, Y = np.meshgrid((np.arange(w) + .5 - w / 2) / k, -(np.arange(h) + .5 - h / 2) / k); d = np.stack([X, Y, -np.ones_like(X)], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); d = d @ rot(e["cam"][3:7]).T
    o = np.array(e["core_pos"]); P = c + d * np.maximum((o - c) @ d.reshape(-1, 3).T, 1.).reshape(h, w, 1); v = (P - np.array(n["cam"][:3])) @ rot(n["cam"][3:7]); k = n["cam"][7] / 36 * w; z = np.maximum(-v[..., 2], 1e-3)
    x = np.clip(v[..., 0] / z * k + w / 2 - .5, 0, w - 1.001); y = np.clip(-v[..., 1] / z * k + h / 2 - .5, 0, h - 1.001); i, j = y.astype(int), x.astype(int); a, b = (y - i)[..., None], (x - j)[..., None]
    return (H[i, j] * (1 - b) + H[i, j + 1] * b) * (1 - a) + (H[i + 1, j] * (1 - b) + H[i + 1, j + 1] * b) * a
def glow(p, lo=None): a = int(p) if lo is None else lo; return seen(E.at(W, p), W[a - 1], half(a)).astype(np.float32)
if __name__ == "__main__" and sys.argv[1] == "test":
    r = half(2035); x = glow(2035., 2034); n = half(2034); B = lambda q: q[:1080, :1920].reshape(27, 40, 48, 40, 3).mean((1, 3)); print("mean", r.mean(), x.mean(), "| error in 40 px blocks", np.abs(B(x) - B(r)).mean(), np.abs(B(x) - B(r)).max(), "| neighbour unshifted", np.abs(B(n) - B(r)).mean(), np.abs(B(n) - B(r)).max(), "| corner", r[:40, :40].mean(), x[:40, :40].mean())
elif __name__ == "__main__":
    L = {q["id"]: q for q in json.load(open("slow/exact_list.json"))}; d = "slow/exact_exr/no_glow"; os.makedirs(d, exist_ok=True)
    for i in sys.argv[1:]:
        e = E.at(W, L[i]["pos"]); f = e["f"]; assert 2023 <= L[i]["pos"] < 2037
        for l in ("main", "sky"):
            y = f"{d}/{l}_{f:04d}.exr"; os.path.exists(y) and os.remove(y); os.link(f"slow/exact_exr/{l}_{i}.exr", y)
        m, s = G.load(d, f); [os.remove(f"{d}/{l}_{f:04d}.exr") for l in ("main", "sky")]; H = glow(L[i]["pos"])
        m = (np.concatenate([m[0][..., :3] + H, m[0][..., 3:]], -1).astype(np.float32), m[1], m[2], m[3], (m[4] + H).astype(np.float32)); y = f"slow/exact_exr/no_glow/{i}.png"; G.write(y, G.finish(m, s, e)); os.replace(y, f"slow/exact/{i}.png"); print("GLOW", i, L[i]["pos"], f"{H.mean():.4f}", flush=True)
