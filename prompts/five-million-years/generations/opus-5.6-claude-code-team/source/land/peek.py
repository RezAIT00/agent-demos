"""Fast CPU preview of the land from the film camera (no Blender): peek.view(h, dx, t, layers...) -> rgb image."""
import os, sys, numpy as np
from numba import njit, prange
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "shared"))
import timeline as T


@njit(cache=True)
def bil(g, u, v):
    n = g.shape[0]
    if u < 0 or v < 0 or u >= n - 1.001 or v >= n - 1.001:
        return -900.0
    i = int(u); j = int(v); a = u - i; b = v - j
    return (g[j, i] * (1 - a) + g[j, i + 1] * a) * (1 - b) + (g[j + 1, i] * (1 - a) + g[j + 1, i + 1] * a) * b


@njit(cache=True, parallel=True)
def cast(h, dx, half, p, fw, rt, up, s, W, H, sun, zmax):
    out = np.zeros((H, W, 5), np.float32)
    n = h.shape[0]
    for y in prange(H):
        for x in range(W):
            a = (2 * (x + .5) / W - 1) * W / H / s; b = (1 - 2 * (y + .5) / H) / s
            dx_ = fw[0] + a * rt[0] + b * up[0]; dy_ = fw[1] + a * rt[1] + b * up[1]; dz_ = fw[2] + a * rt[2] + b * up[2]
            q = (dx_ * dx_ + dy_ * dy_ + dz_ * dz_) ** .5; dx_ /= q; dy_ /= q; dz_ /= q
            l = 0.0
            if p[2] > zmax:
                if dz_ >= 0: out[y, x, 0] = -1; continue
                l = (zmax - p[2]) / dz_
            pl = l; hit = 0; st = 4.0
            while l < 14000:
                X = p[0] + dx_ * l; Y = p[1] + dy_ * l; Z = p[2] + dz_ * l
                if Z < 0: hit = 2; break
                if Z > zmax and dz_ > 0: break
                z = bil(h, (X + half) / dx - .5, (Y + half) / dx - .5)
                if Z < z: hit = 1; break
                pl = l; l += max(1.5, min(60.0, (Z - z) * .35))
            if hit == 0: out[y, x, 0] = -1; continue
            if hit == 2: l = -p[2] / dz_
            else:
                lo = pl; hi = l
                for _ in range(12):
                    m = .5 * (lo + hi)
                    if p[2] + dz_ * m < bil(h, (p[0] + dx_ * m + half) / dx - .5, (p[1] + dy_ * m + half) / dx - .5): hi = m
                    else: lo = m
                l = hi
            X = p[0] + dx_ * l; Y = p[1] + dy_ * l; Z = p[2] + dz_ * l
            sh = 1.0; k = 3.0 * dx
            while k < 4000:
                zz = Z + 2 + sun[2] * k
                if zz > zmax: break
                if bil(h, (X + sun[0] * k + half) / dx - .5, (Y + sun[1] * k + half) / dx - .5) > zz: sh = 0.0; break
                k += max(dx, k * .02)
            out[y, x, 0] = hit; out[y, x, 1] = X; out[y, x, 2] = Y; out[y, x, 3] = l; out[y, x, 4] = sh
    return out


def view(h, dx, t, L=None, W=540, cam_t=None, clay=False):
    """L: dict of layers on the same grid as h."""
    n = h.shape[0]; half = n * dx / 2; Hh = W * 5 // 4
    p, q, f = T.camera(t if cam_t is None else cam_t)
    fw = (q - p) / np.linalg.norm(q - p); rt = np.cross(fw, [0, 0, 1.]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    s = T.sun(t); sd = s["dir"]
    if sd[2] < .12: sd = np.array([.8, -.4, .45]); sd /= np.linalg.norm(sd)
    r = cast(h.astype(np.float32), float(dx), half, p, fw, rt, up, f / 18.0, W, Hh, sd, float(h.max()) + 2)
    from scipy import ndimage as ndi
    gy, gx = np.gradient(ndi.gaussian_filter(h, .5), dx)
    X, Y = r[..., 1], r[..., 2]; c = [(Y + half) / dx - .5, (X + half) / dx - .5]
    S = lambda g: ndi.map_coordinates(g, c, order=1, mode="nearest")
    a, b = S(gx), S(gy); nn = np.sqrt(1 + a * a + b * b)
    d = np.clip((-a * sd[0] - b * sd[1] + sd[2]) / nn, 0, 1) * r[..., 4]
    amb = .25 + .2 / nn
    ao = np.clip(1 - S(ndi.gaussian_filter(h, 60 / dx) - h) / 90, .35, 1.25)
    col = np.full((Hh, W, 3), (.5, .46, .42))
    z = S(h)
    if L is not None and not clay:
        mixc = lambda c0, c1, w: c0 * (1 - w[..., None]) + np.array(c1) * w[..., None]
        ag = S(L["age"]); col = mixc(np.full((Hh, W, 3), (.07, .07, .075)), (.33, .20, .13), ag)
        col = mixc(col, (.20, .30, .09), S(L["grass"])); col = mixc(col, (.07, .15, .04), S(L["forest"]))
        col = mixc(col, (.85, .78, .62), S(L["sand"]))
    img = col * (d * 1.5 + amb * ao)[..., None]
    if L is not None and not clay:
        img = img + S(L["lava"])[..., None] * np.array([2.0, .5, .05])
    # water
    w = r[..., 0] == 2
    dep = np.clip(-z, 0, 300)
    k = np.array([.14, .035, .028]) * 1.6
    bed = np.full((Hh, W, 3), (.30, .27, .20)) if L is None else (np.array([.30, .27, .2]) * (1 - S(L["sand"])[..., None]) + np.array([.9, .85, .7]) * S(L["sand"])[..., None]) * (1 - .55 * S(L["reef"])[..., None])
    wc = bed * np.exp(-k * dep[..., None] * 1.3) + np.array([.004, .03, .075]) * (1 - np.exp(-dep[..., None] * .06))
    img = np.where(w[..., None], wc, img)
    hz = 1 - np.exp(-r[..., 3] / 22000.0)
    img = img * (1 - hz[..., None]) + np.array([.45, .58, .75]) * hz[..., None]
    img[r[..., 0] == -1] = (.55, .68, .85)
    return (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


def sheet(ims, cols):
    rows = [np.concatenate(ims[i:i + cols] + [ims[0] * 0] * (cols - len(ims[i:i + cols])), 1) for i in range(0, len(ims), cols)]
    return np.concatenate(rows, 0)


if __name__ == "__main__":       # look at the published maps
    import api
    from PIL import Image
    ts = [float(x) for x in (sys.argv[1] if len(sys.argv) > 1 else "0,4,6.5,8,9.5,12.5,16,18,22").split(",")]
    W = int(sys.argv[2]) if len(sys.argv) > 2 else 400
    if len(sys.argv) > 4: api.MAPS = os.path.join(HERE, sys.argv[4])
    im = [view(api.grid("height", t), 4.0, t, {k: (lambda g: g if g.shape[0] == 2048 else np.kron(g, np.ones((2, 2), np.float32)))(api.grid(k, t)) for k in ("age", "grass", "forest", "sand", "lava", "reef")}, W) for t in ts]
    Image.fromarray(sheet(im, min(3, len(im)))).save(sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, "peek.png"))
