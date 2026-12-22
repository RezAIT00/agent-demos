"""GPU-free clay previews: venv python work/YARD/splat.py out.jpg "name:x,y,z,yaw,pitch,hfov;name:f1200" (needs work/YARD/tris.npz from export.py)"""
import sys, json, math, numpy as np
from PIL import Image, ImageDraw
d = np.load("work/YARD/tris.npz"); T, C = d["T"].astype(float), d["C"].astype(float); cam = json.load(open("core/camera.json"))["data"]; W, H = 960, 540; sun = np.array((-math.sin(math.radians(35)) * math.cos(math.radians(38)), math.cos(math.radians(35)) * math.cos(math.radians(38)), math.sin(math.radians(38)))); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; ims = []; rng = np.random.default_rng(0)
def Rq(q): w, x, y, z = q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
for v in sys.argv[2].split(";"):
    n, w = v.split(":")
    if w[0] == "f": r = cam[int(w[1:]) - 1]; e = np.array(r[:3]); R = Rq(r[3:7]); hf = r[7]
    else:
        q = [float(x) for x in w.split(",")]; e = np.array(q[:3]); a, p = math.radians(q[3]), math.radians(90 + q[4]); R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]]); hf = q[5]
    f = W / 2 / math.tan(math.radians(hf / 2)); P = (T - e) @ R; z = -P[..., 2]; ok = (z > .05).all(1); u, y = W / 2 + f * P[..., 0] / np.maximum(z, .05), H / 2 - f * P[..., 1] / np.maximum(z, .05); ok &= (u.max(1) > 0) & (u.min(1) < W) & (y.max(1) > 0) & (y.min(1) < H); i = np.where(ok)[0]
    U, Y, Z = u[i], y[i], z[i]; ar = np.abs((U[:, 1] - U[:, 0]) * (Y[:, 2] - Y[:, 0]) - (U[:, 2] - U[:, 0]) * (Y[:, 1] - Y[:, 0])) / 2; k = np.minimum(np.ceil(ar * 3.5 + 1.2), 60000).astype(int); j = np.repeat(np.arange(len(i)), k); a, b = rng.random(len(j)), rng.random(len(j)); m = a + b > 1; a[m], b[m] = 1 - a[m], 1 - b[m]
    px, py = (((1 - a - b) * Q[j, 0] + a * Q[j, 1] + b * Q[j, 2]) for Q in (U, Y)); zz = 1 / ((1 - a - b) / Z[j, 0] + a / Z[j, 1] + b / Z[j, 2]); m = (px >= 0) & (px < W) & (py >= 0) & (py < H); idx = py[m].astype(int) * W + px[m].astype(int); zz, j = zz[m], j[m]; o = np.lexsort((zz, idx)); idx, j = idx[o], j[o]; first = np.r_[True, idx[1:] != idx[:-1]]; idx, j = idx[first], i[j[first]]
    nn = N[j]; nn = nn * np.sign(np.sum(nn * (e - T[j, 0]), 1))[:, None]; sh = .35 + .25 * nn[:, 2] * .5 + .65 * np.clip(nn @ sun, 0, 1); im = np.full((H * W, 3), .72); im[idx] = C[j] * sh[:, None]; im = Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8).reshape(H, W, 3)); ImageDraw.Draw(im).text((6, 4), n, fill=(255, 0, 0)); ims.append(im)
c = 2 if len(ims) > 1 else 1; s = Image.new("RGB", (W * c, H * ((len(ims) + c - 1) // c)))
for k, m in enumerate(ims): s.paste(m, (k % c * W, k // c * H))
s.save(sys.argv[1], quality=90)
