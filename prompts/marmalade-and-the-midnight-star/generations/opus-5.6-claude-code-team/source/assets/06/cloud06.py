"""The cloud of SH010 as data (plain Python with numpy and scipy, no Blender): billows as spheres with children, light baked into them, and a small ray marcher to judge the dive.

    python assets/06/cloud06.py make                     writes assets/06/cloud.npz (ENV_clouds turns it into cloud.vdb when it is built)
    python assets/06/cloud06.py look 62-97 out.jpg        36 small frames through the camera of lib/flight010, about half a minute, without the graphics card

Fields on one grid: `f` metres inside the surface (+) or outside (-), `cool` light of moon and aurora from above, `warm` light of the village from below and from the north, both 0..1.
"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[1]), str(HERE)]
from lib import flight010 as FL                                      # noqa: E402

LO, HI, VOX = np.array([-37.0, -357.0, 40.0]), np.array([37.0, -222.0, 116.0]), 0.4
N = np.round((HI - LO) / VOX).astype(int)
OUT = -1.6                                                            # value of `f` in clear air
SHARP = 3.4


def path(f):
    m = FL.move()
    return np.array([np.interp(f, np.arange(FL.FIRST, FL.LAST + 1), m.pos[:, i]) for i in range(3)]).T


def seen(f, x, y, d):
    """The world place that frame f shows at x, y (0..1, y upwards) at the depth d."""
    return FL._screen(FL.move(), f, x, y, d)


# ------------------------------------------------------------------ the billows
def head(rng, c, r, up=0.35, kids=15, grand=9, squash=0.82):
    """One heap: a ball, smaller balls on its upper side, smaller ones on those."""
    out = [(*c, r)]
    for lvl, (n, k) in enumerate(((kids, (0.34, 0.52)), (grand, (0.30, 0.46)))):
        src = out if lvl == 0 else out[1:]
        new = []
        for (x, y, z, q) in src:
            u = rng.normal(size=(n, 3))
            u[:, 2] = u[:, 2] * 0.8 + up
            u /= np.linalg.norm(u, axis=1)[:, None]
            s = q * rng.uniform(*k, n)
            p = np.array([x, y, z]) + u * (q * 0.80)[None] if np.ndim(q) else np.array([x, y, z]) + u * q * 0.80
            new += [(*a, b) for a, b in zip(p, s)]
        out = out + new
    o = np.array(out)
    o[:, 2] = c[2] + (o[:, 2] - c[2]) * squash
    return o


def billows(seed=6):
    rng = np.random.default_rng(seed)
    H = []
    add = lambda c, r, **k: H.append(head(rng, c, r, **k))
    # --- the tops one looks across on f62-72: a sea of heads that rises towards the back
    for x, y, z, r in ((-7.5, -317, 95.0, 3.6), (6.0, -313, 96.5, 4.2), (-14, -309, 94, 5.0), (15, -305, 97, 5.0), (-3, -300, 94.5, 4.6), (8, -294, 98, 5.0), (-11, -292, 98.5, 5.5), (21, -290, 97, 6),
                       (-22, -288, 97, 6.5), (1.5, -281, 99.5, 5.5), (14, -276, 100, 6.5), (-13, -273, 101, 7), (28, -272, 97, 8), (-31, -270, 97, 8), (2, -262, 101, 7.5), (20, -256, 102, 9), (-20, -252, 103, 9),
                       (0, -242, 102, 10), (32, -240, 99, 10), (-35, -238, 99, 10)):
        add((x, y, z), r, squash=0.95)
    # --- the two walls of the shaft
    for x, y, z, r in ((-15, -326, 82, 7.5), (-18, -318, 70, 9), (-12.5, -303, 76, 7), (13.5, -322, 86, 6.5), (16, -316, 73, 8.5), (11.5, -300, 67, 6.5), (24, -300, 84, 10), (-26, -298, 82, 10),
                       (-13, -300, 60, 7), (22, -296, 62, 9), (-25, -290, 66, 10)):
        add((x, y, z), r)
    # --- the wall at the back, with dark clefts between its towers
    for x, y, z, r in ((-9, -268, 84, 9), (8, -262, 78, 10), (-4, -252, 68, 9), (-22, -258, 76, 11), (22, -256, 72, 11), (10, -246, 90, 11), (-12, -244, 92, 12), (30, -250, 88, 12), (-32, -248, 86, 12)):
        add((x, y, z), r)
    # --- a shelf the lens breaks through on f83-85
    for x, y, z, r in ((-6.5, -311, 67.5, 3.0), (5.5, -308, 66, 3.4), (-1, -299, 69, 3.4)):
        add((x, y, z), r, squash=0.6)
    # --- the floor, torn: flat heads, and holes where the valley shows
    holes = np.array([(0.0, -305, 8.0, 15), (-7, -270, 5.0, 25), (9, -264, 5.0, 24), (21, -276, 4.5, 22), (-22, -266, 5.0, 24), (31, -250, 4, 18), (-19, -302, 5, 8), (17, -306, 4.5, 8)])
    pts = []
    for k in range(4000):
        x, y, r = rng.uniform(-37, 37), rng.uniform(-352, -226), rng.uniform(1.3, 3.6)
        e = ((x - holes[:, 0]) / (holes[:, 2] + r * 0.6)) ** 2 + ((y - holes[:, 1]) / (holes[:, 3] + r * 0.6)) ** 2
        if e.min() < 1 or any((x - a) ** 2 + (y - b) ** 2 < (0.62 * (r + c)) ** 2 for a, b, c in pts):
            continue
        pts.append((x, y, r))
        add((x, y, 52.5 + 0.055 * max(0, y + 300) + rng.uniform(-1.2, 1.6)), r, kids=9, grand=5, squash=0.62, up=0.1)
    B = np.concatenate(H)
    # clear air for the lens: a tube round the path, and a longer one straight ahead of it, so that every frame has something with a shape in it and no frame is only fog
    m, fr = FL.move(), np.arange(60, 98, 0.25)
    P = path(fr)
    ahead = np.array([m.fwd[int(f) - 1] for f in fr])
    # the cone the lens looks through, open for `deep` metres: only the edges of the picture may hold something close
    deep = np.interp(fr, (60, 66, 72, 84, 90, 97), (16, 24, 30, 24, 16, 14))
    half = np.array([18.0 / m.lens[int(f) - 1] for f in fr])
    L, keep = [P], [np.full(len(P), 2.3)]
    for k in np.linspace(0.08, 1, 12):
        L.append(P + ahead * (deep * k)[:, None])
        keep.append(np.maximum(half * deep * k * np.interp(fr, (66, 71, 74, 80), (0.62, 0.95, 0.95, 0.62)), 2.0 - 1.2 * k))
    L, keep = np.concatenate(L), np.concatenate(keep)
    d = np.concatenate([(np.sqrt(((B[i:i + 4000, None, :3] - L[None]) ** 2).sum(-1)) - keep).min(1) for i in range(0, len(B), 4000)]) - B[:, 3] - 0.45
    B = B[d > 0]
    # shreds: strings of small balls that lean with the wind; the noise tears them. The lens passes close to some of them
    H = []
    for f in np.arange(77, 97, 0.9):
        d = rng.uniform(7, 18)
        c = seen(int(f), rng.choice([rng.uniform(0.0, 0.33), rng.uniform(0.67, 1.0)]), rng.uniform(-0.3, 0.7), d)
        a = np.array([rng.uniform(0.6, 1.0) * rng.choice([-1, 1]), rng.uniform(-0.5, 0.5), rng.uniform(-0.35, 0.35)])
        for k in np.linspace(-1, 1, 9):
            H.append((*(c + a * k * rng.uniform(1.4, 2.6) + rng.normal(size=3) * 0.16), (0.50 - 0.45 * k * k) * rng.uniform(0.6, 1.1) * (0.4 + d / 18) - 0.12))
    H = np.array(H)
    d = np.sqrt(((H[:, None, :3] - P[None]) ** 2).sum(-1)).min(1) - H[:, 3]
    return np.concatenate([B, H[d > 1.7]])


def field(B):
    S = np.full(N, np.exp(OUT * SHARP), np.float32)
    ax = [LO[i] + (np.arange(N[i]) + 0.5) * VOX for i in range(3)]
    for x, y, z, r in B:
        q = r - OUT
        a = [np.searchsorted(ax[i], c - q) for i, c in enumerate((x, y, z))]
        b = [np.searchsorted(ax[i], c + q) for i, c in enumerate((x, y, z))]
        if any(p >= e for p, e in zip(a, b)):
            continue
        X, Y, Z = np.ix_(ax[0][a[0]:b[0]] - x, ax[1][a[1]:b[1]] - y, ax[2][a[2]:b[2]] - z)
        S[a[0]:b[0], a[1]:b[1], a[2]:b[2]] += np.exp((r - np.sqrt(X * X + Y * Y + Z * Z)) * SHARP).astype(np.float32)
    F = np.log(S) / SHARP
    return F + (wisp(3.1, 3) * 0.75 + wisp(1.3, 4) * 0.40) * np.clip((F - OUT) / 0.9, 0, 1)


@lru_cache(None)
def wisp(size, seed):
    """Smooth noise about -1..1 with features of `size` metres."""
    n = np.maximum((N * VOX / size).astype(int) + 3, 4)
    g = np.random.default_rng(seed).uniform(-1, 1, n).astype(np.float32)
    return (nd.zoom(g, (N + 0.0) / n, order=3, mode="nearest", grid_mode=True)[:N[0], :N[1], :N[2]] * 1.5).astype(np.float32)


# ------------------------------------------------------------------ light
def through(sig, axis, sign, slope, ds):
    """How much light arrives when it comes along `axis` from the `sign` side, leaning by `slope` cells of the other two axes per cell. Marches slab by slab."""
    a = np.moveaxis(sig, axis, 0)
    if sign > 0:
        a = a[::-1]
    T = np.empty_like(a)
    t = np.ones(a.shape[1:], np.float32)
    for k in range(len(a)):
        T[k] = t
        t = nd.shift(t * np.exp(-a[k] * ds), slope, order=1, mode="nearest", prefilter=False)
        t = 0.95 * t + 0.05 * nd.uniform_filter(t, 3)                  # a little wrap round corners, as in real cloud
    if sign > 0:
        T = T[::-1]
    return np.moveaxis(T, 0, axis)


def dens(F, soft=(-0.45, 0.9)):
    t = np.clip((F - soft[0]) / (soft[1] - soft[0]), 0, 1)
    return t * t * (3 - 2 * t)


def light(F, k=2):
    n = [s // k * k for s in F.shape]
    d = dens(F[:n[0], :n[1], :n[2]]).reshape(n[0] // k, k, n[1] // k, k, n[2] // k, k).mean((1, 3, 5)).astype(np.float32)
    v = VOX * k
    sky = through(d * 0.75, 2, +1, (-1.5, 0.5), v) * 0.75 + through(d * 0.30, 2, +1, (0.5, 0.5), v) * 0.25
    low = through(d * 0.60, 2, -1, (0.25, -0.8), v)
    north = through(d * 0.22, 1, +1, (0.0, 0.12), v)
    up = lambda a: nd.zoom(nd.gaussian_filter(a, 0.5), np.array(F.shape) / np.array(a.shape), order=1, mode="nearest", grid_mode=True).astype(np.float32)
    # creases stay dark, crowns catch the light: the surface against its own smooth copy; and rooms deep between the heaps are dark
    G = np.clip(F, -1.2, 2.0)
    form = np.clip(0.5 + (G - nd.gaussian_filter(G, 1.1 / VOX)) * 0.75, 0, 1)
    form = 0.22 + 1.0 * form
    # which way the surface looks: gold only where it sees the village (north and below), teal only where it sees the sky. We come from the south, so the pieces near us show their shaded, violet side
    n0, n1, n2 = np.gradient(-nd.gaussian_filter(G, 0.55 / VOX))
    ln = np.sqrt(n0 * n0 + n1 * n1 + n2 * n2) + 0.02
    see = lambda x, y, z, a, b: np.clip(((n0 * x + n1 * y + n2 * z) / ln - a) / (b - a), 0, 1)
    gold, teal = 0.32 + 0.98 * see(0.0, 0.80, -0.60, -0.60, 0.60), 0.62 + 0.55 * see(-0.35, -0.25, 0.90, -0.6, 0.6)
    open_ = np.clip(1.25 - 1.15 * up(nd.gaussian_filter(d, 3.0 / v)), 0.15, 1)
    return up(sky) * form * (0.35 + 0.65 * open_) * teal, up(0.62 * low + 0.38 * north) * form * gold, open_ * form


def make():
    B = billows()
    F = field(B)
    c, w, o = light(F)
    print(f"[film] {len(B)} balls, grid {tuple(N)}, {100 * (F > -0.5).mean():.0f} % of it cloud")
    np.savez_compressed(HERE / "cloud.npz", f=np.clip(F, OUT, 3.0).astype(np.float16), cool=c.astype(np.float16), warm=w.astype(np.float16), open=o.astype(np.float16), lo=LO, vox=VOX)


# ------------------------------------------------------------------ the ray marcher
@lru_cache(None)
def tile(n=96, seed=9):
    """Noise that repeats, 0.16 m a cell: stands in for the shader's own fine noise."""
    r, out = np.random.default_rng(seed), 0
    for k, a in ((12, 1.0), (24, 0.55), (48, 0.30)):
        out = out + a * nd.zoom(np.pad(r.uniform(-1, 1, (k,) * 3), 3, mode="wrap"), n / k, order=3, grid_mode=True, mode="nearest")[3 * n // k:3 * n // k + n, 3 * n // k:3 * n // k + n, 3 * n // k:3 * n // k + n]
    return out.astype(np.float32)


def fine(q):
    i = [np.mod(q[..., j] / 0.16, 96) for j in range(3)]
    return nd.map_coordinates(tile(), i, order=1, mode="grid-wrap")


SIGMA = 0.85
hexc = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0) ** 2.2


def paint(c, w, o, z, below=0.0):
    """The colours, the same rule as in ENV_clouds: violet shade, blue to teal light from above, peach and gold from below. below: 0 while we fall through the cloud, 1 once it hangs over us (f86 to f93):
    then its body is blue-violet like the night and only the lowest lumps have a thin rose-gold edge."""
    c, w, o = (np.clip(a, 0, 1.2)[..., None] for a in (c, w, o))
    low = np.clip((90 - z) / 36, 0, 1)[..., None]                     # the deeper, the more the village lights it
    k = np.clip((c - 0.25) / 0.6, 0, 1)
    k = k * k * (3 - 2 * k)
    sky = (hexc("#3F62B4") * (1 - k) + hexc("#74E0D0") * k) * 0.95 * c ** 1.5 * (1 - 0.72 * low)
    inside = hexc("#4A4AA0") * 0.62 * o + (hexc("#EE8068") * (1 - low) + hexc("#FFA64C") * low) * w ** 1.9 * (0.55 + 1.75 * low)
    under = hexc("#6E74C8") * (0.55 * o ** 2.2) + hexc("#F0B49A") * 0.55 * (w / 1.1) ** 5
    return sky + inside * (1 - below) + under * below


def shoot(args):
    f, W, sub = args
    D = np.load(HERE / "cloud.npz") if isinstance(DATA, dict) and not DATA else DATA
    if not DATA:
        DATA.update({k: D[k].astype(np.float32) if D[k].ndim == 3 else D[k] for k in D.files})
    m = FL.move()
    hgt = int(W * 804 / 1920)
    acc = 0
    for s in range(sub):
        g = f + (s + 0.5) / sub * 0.5 - 0.25 if sub > 1 else f
        i0 = int(np.floor(g)); t = g - i0
        P = [m.pos[i0 - 1 + j] for j in (0, 1)]
        Bs = [np.array(m.basis(i0 - 1 + j)) for j in (0, 1)]
        pos, (r, u, b), lens = P[0] * (1 - t) + P[1] * t, Bs[0] * (1 - t) + Bs[1] * t, m.lens[i0 - 1] * (1 - t) + m.lens[i0] * t
        X, Y = np.meshgrid((np.arange(W) + 0.5) / W - 0.5, 0.5 - (np.arange(hgt) + 0.5) / hgt)
        d = -b + (r * X[..., None] * 36 + u * Y[..., None] * 36 * hgt / W) / lens
        d /= np.linalg.norm(d, axis=-1)[..., None]
        n = 150
        e = np.linspace(0, 1, n + 1) ** 1.7 * 130 + 0.3
        jit = np.random.default_rng(f * 10 + s).uniform(0, 1, d.shape[:2])
        T, C = np.ones(d.shape[:2]), np.zeros(d.shape)
        for k in range(n):
            q = pos + d * (e[k] + (e[k + 1] - e[k]) * jit)[..., None]
            idx = [(q[..., j] - LO[j]) / VOX - 0.5 for j in range(3)]
            F = nd.map_coordinates(DATA["f"], idx, order=1, mode="constant", cval=OUT)
            near = F > -1.3
            F[near] += fine(q[near]) * 0.42
            sg = dens(F) * SIGMA
            a = 1 - np.exp(-sg * (e[k + 1] - e[k]))
            on = (a * T) > 1e-3
            if on.any():
                ii = [c[on] for c in idx]
                col = paint(nd.map_coordinates(DATA["cool"], ii, order=1), nd.map_coordinates(DATA["warm"], ii, order=1), nd.map_coordinates(DATA["open"], ii, order=1), q[..., 2][on], (lambda t: t * t * (3 - 2 * t))(min(max((f - 86) / 7, 0.0), 1.0)))
                C[on] += col * (a * T)[on][:, None]
            T *= 1 - a
        # behind it: night sky, a dark valley, the glow of the village
        el = np.degrees(np.arcsin(d[..., 2]))[..., None]
        sky = hexc("#16285C") * np.clip(1 - el / 30, 0.3, 1) + hexc("#2F9C93") * 0.35 * np.exp(-((el - 6) / 4) ** 2)
        gd = np.array([0, -20, 4]) - pos
        dist = np.maximum(-pos[2] / np.minimum(d[..., 2], -1e-3), 0)[..., None]
        hit = pos + d * dist
        rr = np.hypot(hit[..., 0], hit[..., 1] + 20)[..., None]
        val = hexc("#1B2A55") * 0.6 + hexc("#FFB04E") * 2.2 * np.exp(-(rr / 55) ** 2)
        acc = acc + C + T[..., None] * np.where((el < -0.6) & (dist < 700), val, sky)
    x = acc / sub * 1.25
    x = x / (1 + 0.55 * x)                                            # a soft shoulder
    return (np.clip(x, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


DATA = {}


def look(frames, out, W=320, sub=2, cols=6):
    from concurrent.futures import ProcessPoolExecutor
    from PIL import Image, ImageDraw
    with ProcessPoolExecutor(8) as ex:
        ims = list(ex.map(shoot, [(f, W, sub) for f in frames]))
    h = ims[0].shape[0]
    sheet = Image.new("RGB", (cols * (W + 4), -(-len(ims) // cols) * (h + 4)))
    for i, (f, im) in enumerate(zip(frames, ims)):
        p = Image.fromarray(im)
        ImageDraw.Draw(p).text((4, 2), str(f), fill="white")
        sheet.paste(p, (i % cols * (W + 4), i // cols * (h + 4)))
    sheet.save(out, quality=90)


if __name__ == "__main__":
    if sys.argv[1] == "make":
        make()
    else:
        a, b = (int(v) for v in sys.argv[2].split("-"))
        look(range(a, b + 1), sys.argv[3], *(int(v) for v in sys.argv[4:]))
