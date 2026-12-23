"""System Python: real Fuji DEM -> polar residual (gullies, crater, Hoei scar) used on our own compressed profile."""
import sys, os, numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); d = H + "/downloads/dem_fuji"
z, X, Y = open(d + "/center.txt").read().split(); z = int(z); X, Y = float(X), float(Y)
T = [int(X) - 2, int(Y) - 2]; big = np.zeros((1280, 1280), np.float32)
for i in range(5):
    for j in range(5):
        a = np.asarray(Image.open(f"{d}/{z}_{T[0] + i}_{T[1] + j}.png").convert("RGB")).astype(np.float32); big[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
mpp = 15.5837; cx, cy = (X - T[0]) * 256, (Y - T[1]) * 256
sub = big[int(cy) - 40:int(cy) + 40, int(cx) - 40:int(cx) + 40]; print("summit", sub.max(), "crater floor near", sub[36:44, 36:44].min())
nr, na = 512, 2048; r = np.linspace(0, 8200, nr); a = np.linspace(0, 2 * np.pi, na, endpoint=False)
rr, aa = np.meshgrid(r, a, indexing="ij"); px = cx + rr * np.sin(aa) / mpp; py = cy - rr * np.cos(aa) / mpp      # a: clockwise from north
x0, y0 = np.floor(px).astype(int), np.floor(py).astype(int); fx, fy = px - x0, py - y0
h = (big[y0, x0] * (1 - fx) + big[y0, x0 + 1] * fx) * (1 - fy) + (big[y0 + 1, x0] * (1 - fx) + big[y0 + 1, x0 + 1] * fx) * fy
m = h.mean(1); print("radial mean", [(int(r[i]), int(m[i])) for i in range(0, nr, 40)])
np.savez_compressed(H + "/assets/fuji_polar.npz", r=r, mean=m, h=h.astype(np.float32))
