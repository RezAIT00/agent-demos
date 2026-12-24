"""06: the peaks through any lens of the film, drawn with numpy alone, in seconds and without Blender: shape from land06.peaks(), rock and light as in mountain06.material() (same noise as Cycles).
    python assets/06/peaks06.py out.jpg SH100:1826,1832,1850 SH130:2497-2688:24 [width=640] [zoom=x0,y0,x1,y1]     one sheet; trees as dark triangles
For faces in the rock, for ribs and crests."""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import hashlib
import inspect
import math
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[1]), str(HERE)]
import land06 as L                                                   # noqa: E402
import lens06                                                        # noqa: E402
import mountain06 as M                                               # noqa: E402
import shape06 as S                                                  # noqa: E402

STEP, X0, X1, Y0, Y1 = 2.5, -900.0, 900.0, -960.0, 840.0
hexc = lambda h: (lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4))(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0)


# ------------------------------------------------------------------ the noise of Cycles (perlin with Jenkins' hash), so that a blob here is the blob of the film
def _hash(x, y, z):
    U, rot = np.uint32, lambda v, k: (v << np.uint32(k)) | (v >> np.uint32(32 - k))
    a = np.full(x.shape, 0xdeadbeef + (3 << 2) + 13, np.uint64).astype(U)
    b, c = a.copy(), a.copy()
    a, b, c = a + x.astype(U), b + y.astype(U), c + z.astype(U)
    c = (c ^ b) - rot(b, 14); a = (a ^ c) - rot(c, 11); b = (b ^ a) - rot(a, 25); c = (c ^ b) - rot(b, 16)
    a = (a ^ c) - rot(c, 4); b = (b ^ a) - rot(a, 14); c = (c ^ b) - rot(b, 24)
    return c


def perlin(p):
    i = np.floor(p).astype(np.int64)
    f = p - i
    t = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _hash(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz) & 15
                x, y, z = f[:, 0] - dx, f[:, 1] - dy, f[:, 2] - dz
                u = np.where(h < 8, x, y)
                v = np.where(h < 4, y, np.where((h == 12) | (h == 14), x, z))
                g = np.where(h & 1, -u, u) + np.where(h & 2, -v, v)
                out = out + g * (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2])
    return out * 0.982


def noise(v, scale, detail, rough):
    p, amp, top, s = np.asarray(v, float) * scale, 1.0, 0.0, 0.0
    for _ in range(int(detail) + 1):
        s, top, amp, p = s + amp * perlin(p), top + amp, amp * rough, p * 2.0
    return 0.5 * s / top + 0.5


# ------------------------------------------------------------------ the land on a grid
def land():
    key = hashlib.md5(b"".join((HERE / n).read_bytes() for n in ("land06.py", "shape06.py")) + inspect.getsource(M.fields).encode()).hexdigest()[:12]      # the numbers of the pattern may change without a new grid
    f = Path(tempfile.gettempdir()) / f"peaks06_{key}.npz"
    if not f.exists():
        x, y = np.meshgrid(np.arange(X0, X1, STEP), np.arange(Y0, Y1, STEP))
        old = Path(tempfile.gettempdir()) / "peaks06_shape.npz"                         # the slow half, kept while land06 and shape06 stay as they are
        tag = hashlib.md5(b"".join((HERE / n).read_bytes() for n in ("land06.py", "shape06.py"))).hexdigest()
        if not (old.exists() and str(np.load(old)["tag"]) == tag):
            m, g = L.peaks(x, y)[0], L.far_ground(x, y)
            np.savez(old, m=m, g=g, tag=tag)
        m, g = (np.load(old)[k] for k in "mg")
        np.savez(f, z=np.maximum(m, g), **M.fields(x, y, np.maximum(m, g)), on=m > g, trees=L.forest()["pos"], size=np.array([s[0] for s in L.SHAPES])[L.forest()["kind"]] * L.forest()["size"])
    return dict(np.load(f))


def at(G, x, y):
    u, v = np.clip((x - X0) / STEP, 0, G.shape[1] - 1.001), np.clip((y - Y0) / STEP, 0, G.shape[0] - 1.001)
    j, i = u.astype(int), v.astype(int)
    a, b = u - j, v - i
    return (G[i, j] * (1 - a) + G[i, j + 1] * a) * (1 - b) + (G[i + 1, j] * (1 - a) + G[i + 1, j + 1] * a) * b


def picture(D, cam, W, trees=True, box=(0, 0, 1, 1)):
    p, R, U, B, lens = cam[1:4], cam[4:7], cam[7:10], cam[10:13], cam[13]
    H = round(W * 804 / 1920 * (box[3] - box[1]) / (box[2] - box[0]))
    A = 804 / 1920
    sx, sy = np.meshgrid(box[0] + (np.arange(W) + 0.5) / W * (box[2] - box[0]) - 0.5, (0.5 - box[1] - (np.arange(H) + 0.5) / H * (box[3] - box[1])) * A)
    d = -B + (sx.reshape(-1, 1) * R + sy.reshape(-1, 1) * U) * 36 / lens
    img = np.tile(hexc("#0B2A6E"), (len(d), 1))
    zb, hit, prev, last = np.full(len(d), 1e9), np.zeros(len(d), bool), np.zeros(len(d)), np.ones(len(d))
    run = np.arange(len(d))
    top = D["z"].max()
    for t in np.concatenate([np.arange(3, 200, 3.0), np.arange(200, 1100, 2.5)]):          # t = depth along the axis
        q = p + d[run] * t
        over = q[:, 2] - at(D["z"], q[:, 0], q[:, 1])
        h = over < 0
        k = run[h]
        zb[k], hit[k] = prev[k] + (t - prev[k]) * last[k] / (last[k] - over[h]), True               # where the height above ground passes through zero
        prev[run], last[run] = t, over
        run = run[~h & ~((q[:, 2] > top) & (d[run, 2] > 0))]
        if not len(run):
            break
    k = np.flatnonzero(hit)
    q = p + d[k] * zb[k, None]
    x, y = q[:, 0], q[:, 1]
    q[:, 2] = at(D["z"], x, y)
    e = STEP
    n = np.stack([at(D["z"], x - e, y) - at(D["z"], x + e, y), at(D["z"], x, y - e) - at(D["z"], x, y + e), np.full(len(x), 2 * e)], -1)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    on = at(D["on"].astype(float), x, y) > 0.5
    rock, ledge = M.ribs(noise, q, {a: at(D[a], x, y) for a in M.NAMES})
    c = hexc("#5B6BAC") + (hexc("#94A5D8") - hexc("#5B6BAC")) * S.smooth(0.35, 0.65, ledge)[:, None]
    c = c + (hexc("#E6EFFD") - c) * (1 - rock[:, None])
    dist = np.linalg.norm(q - p, axis=1)
    air = 1 - np.exp(-dist / 1300)
    air = np.clip(air * 0.5 + S.smooth(105, 15, q[:, 2]) * air * 0.6, 0, 1)[:, None]
    side = (np.clip((n @ np.array((-0.80, -0.30, 0.52)) - 0.02) / 0.94, 0, 1) ** 1.6)[:, None]
    crest = S.smooth(0.45, 0.95, n @ np.array((0.485, 0.620, 0.616)))[:, None]
    paint = (hexc("#2C3F92") + (hexc("#9BE0E6") - hexc("#2C3F92")) * side) * (0.022 + 0.318 * side) + hexc("#B9D2FF") * crest * 0.10
    lit = (c + (hexc("#33477E") - c) * air * 0.55) * np.array((0.03, 0.09, 0.26)) + paint * c * (1 - air * 0.6) + hexc("#4468B4") * air * 0.15
    img[k] = np.where(on[:, None], lit, hexc("#33509A") * 0.55)
    im = Image.fromarray((np.clip(img * 1.7, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8).reshape(H, W, 3))
    if trees:
        zb, pen = zb.reshape(H, W), ImageDraw.Draw(im)
        v = D["trees"] - p
        z = -(v @ B)
        full = W / (box[2] - box[0])
        k = lens / 36 * full / np.maximum(z, 1e-3)
        u, w, h = full * (0.5 - box[0]) + v @ R * k, full * A * 0.5 - full * A * box[1] - v @ U * k, D["size"] * k
        for i in np.argsort(-z):
            if z[i] > 2 and -20 < u[i] < W + 20 and w[i] > 0 and w[i] - h[i] < H and h[i] < H:
                a, b = int(np.clip(u[i], 0, W - 1)), int(np.clip(w[i] - 0.7 * h[i], 0, H - 1))
                if zb[b, a] > z[i] - 6:
                    pen.polygon([(u[i], w[i] - h[i]), (u[i] - 0.22 * h[i], w[i]), (u[i] + 0.22 * h[i], w[i])], fill=(28, 50, 98))
    return im


def frames(text):
    if "-" in text:
        r, s = (text.split(":") + ["24"])[:2]
        a, b = (int(q) for q in r.split("-"))
        return list(range(a, b + 1, int(s)))
    return [int(q) for q in text.split(",")]


def camera(shot, f):
    """The row of lens.npz for this frame, between the kept ones by straight interpolation."""
    r = lens06.load([shot])
    c = np.array([np.interp(f, r[:, 0], r[:, i]) for i in range(14)])
    for a in (4, 7, 10):
        c[a:a + 3] /= np.linalg.norm(c[a:a + 3])
    return c


if __name__ == "__main__":
    args = sys.argv[2:]
    W = next((int(a) for a in args if a.isdigit()), 640)
    D = land()
    box = next((tuple(float(q) for q in a[5:].split(",")) for a in args if a.startswith("zoom=")), (0, 0, 1, 1))
    ims = []
    for a in args:
        if ":" in a:
            shot, fr = a.split(":", 1)
            for f in frames(fr):
                im = picture(D, camera(shot, f), W, box=box)
                ImageDraw.Draw(im).text((6, 4), f"{shot} f{f}", fill=(255, 255, 255))
                ims.append(im)
    n = min(len(ims), 3 if W < 800 else 2 if W < 1100 else 1)
    w, h = ims[0].size
    s = Image.new("RGB", (n * (w + 4), math.ceil(len(ims) / n) * (h + 4)))
    for i, im in enumerate(ims):
        s.paste(im, (i % n * (w + 4), i // n * (h + 4)))
    s.save(sys.argv[1], quality=92)
