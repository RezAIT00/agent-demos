"""Paints the floor of Main Street and of the square: worn stones under trodden snow, with everybody's tracks. System Python (numpy, scipy), not Blender:

    python assets/05/floor05.py street        -> assets/05/tex/street_<VER>.png          python assets/05/floor05.py square

One 8-bit RGBA image per floor: R height of the stones, G height of the snow, B tone of the stone (0 dark slate .. 1 warm sandstone), A how much the snow is polished by feet.
The shader (mats05.floor) decides itself where the snow lies above the stone and adds the fine detail, so edges stay sharp at any distance. Heights in metres, 0 = the ground
everybody stands on; stones reach 0, joints lie 2.5 cm deeper, snow between -2 cm and +2 cm."""
import math
import struct
import sys
import time
import zlib
from pathlib import Path

import numpy as np

VER = "v3"                                             # v3: as v2, 8 bit (a quarter of the memory), heights dithered so that no steps can show
ROOT = next(p for p in Path(__file__).resolve().parents if (p / "core").is_dir())
TEX = ROOT / "assets" / "05" / "tex"
STONE, SNOW = (-0.03, 0.015), (-0.03, 0.03)              # what 0 and 1 mean in R and G
STREET = (-4.95, 4.95, -94.6, -21.4)
SQUARE = 22.2
F = np.float32


def path(name):
    return TEX / f"{name}_{VER}.png"


def write_png(p, img):
    """img: (h, w, 4) in 0..1, first row = top."""
    h, w, c = img.shape
    grain = np.random.default_rng(8).random((512, 512), np.float32)                       # one step of height is 0.2 mm; the rounding is scattered over the pixels, or a long soft slope would become a stair
    a = np.empty((h, w, c), np.uint8)
    for k in range(c):
        d = np.tile(np.roll(grain, 137 * k, 1), (h // 512 + 1, w // 512 + 1))[:h, :w] if k < 2 else 0.5
        a[..., k] = np.clip(img[..., k] * 255 + d, 0, 255.49)
    b = a.view(np.uint8).reshape(h, -1)
    d = b.copy()
    d[1:] = b[1:] - b[:-1]                                # filter 2 (up)
    raw = np.concatenate([np.r_[np.uint8(0), b[0]][None], np.c_[np.full((h - 1, 1), 2, np.uint8), d[1:]]])
    chunk = lambda t, x: struct.pack(">I", len(x)) + t + x + struct.pack(">I", zlib.crc32(t + x))
    p.parent.mkdir(exist_ok=True)
    p.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw.tobytes(), 5)) + chunk(b"IEND", b""))


class Paint:
    def __init__(self, x0, x1, y0, y1, w, h, seed):
        self.box, self.w, self.h = (x0, x1, y0, y1), w, h
        self.x = np.linspace(x0, x1, w, dtype=F)[None, :]
        self.y = np.linspace(y1, y0, h, dtype=F)[:, None]
        self.px, self.py = (x1 - x0) / (w - 1), (y1 - y0) / (h - 1)
        self.r = np.random.default_rng(seed)

    def noise(self, size):
        """Smooth random field, about -1..1, with features of `size` metres."""
        from scipy.ndimage import map_coordinates, spline_filter
        x0, x1, y0, y1 = self.box
        n, m = int((y1 - y0) / size) + 5, int((x1 - x0) / size) + 5
        g = spline_filter(self.r.normal(size=(n, m)), order=3).astype(F)
        u, v = (self.x[0] - x0) / size + 2, (y1 - self.y[:, 0]) / size + 2
        out = np.empty((self.h, self.w), F)
        for k in range(0, self.h, 512):                   # in strips, to keep memory small
            V, U = np.meshgrid(v[k:k + 512], u, indexing="ij")
            out[k:k + 512] = map_coordinates(g, [V, U], order=3, prefilter=False, output=F)
        return np.clip(out * 0.75, -1.4, 1.4)

    def fbm(self, size, octaves=3, gain=0.5):
        return sum(self.noise(size / 2 ** i) * gain ** i for i in range(octaves)) / sum(gain ** i for i in range(octaves))

    # ---- stamps: a print is a function of local coordinates (u to the right, v ahead, metres) giving the depth 0..1
    def stamp(self, field, x, y, heading, fn, size, depth, rim=0.35, mode="add"):
        x0, x1, y0, y1 = self.box
        c, r = int((x - x0) / self.px), int((y1 - y) / self.py)
        n = int(size / self.px) + 2
        r0, r1, c0, c1 = max(0, r - n), min(self.h, r + n), max(0, c - n), min(self.w, c + n)
        if r1 - r0 < 3 or c1 - c0 < 3:
            return
        X, Y = self.x[:, c0:c1] - x, self.y[r0:r1] - y
        s, k = math.sin(heading), math.cos(heading)       # heading 0 = +y
        u, v = X * k - Y * s, X * s + Y * k
        d = fn(u, v)
        field[r0:r1, c0:c1] += (np.clip(-d - 0.0, -1, 0) + rim * np.exp(-((d + 0.45) / 0.30) ** 2) * (d < 0.05)) * depth


def ell(u, v, cx, cy, rx, ry, soft=0.35):
    """1 inside the ellipse, falling to about -1 outside of it."""
    q = np.sqrt(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2)
    return np.clip((1.0 - q) / soft, -1.5, 1)


def paw(k=1.0, claws=False):
    """Cat, fox, dog: one pad, four toes."""
    def fn(u, v):
        u, v = u / k, v / k
        d = ell(u, v, 0, -0.012, 0.034, 0.026)
        for a, b in ((-0.036, 0.022), (-0.013, 0.042), (0.013, 0.042), (0.036, 0.022)):
            d = np.maximum(d, ell(u, v, a, b, 0.0125, 0.017, 0.5))
        return d
    return fn, 0.08 * k


def boot(k=1.0):
    """The sole and heel of a boot."""
    def fn(u, v):
        u, v = u / k, v / k
        return np.maximum(ell(u + 0.12 * v, v, 0, 0.045, 0.040, 0.075, 0.3), ell(u, v, 0, -0.075, 0.032, 0.036, 0.35))
    return fn, 0.17 * k


def hare(k=1.0):
    """Both long hind feet side by side, the front feet behind them."""
    def fn(u, v):
        u, v = u / k, v / k
        d = np.maximum(ell(u, v, -0.055, 0.05, 0.022, 0.065), ell(u, v, 0.055, 0.05, 0.022, 0.065))
        return np.maximum(d, np.maximum(ell(u, v, 0.012, -0.10, 0.018, 0.024), ell(u, v, -0.010, -0.18, 0.018, 0.024)))
    return fn, 0.24 * k


def bird(k=1.0):
    """Penguin and birds: three toes, webbed for the penguin when k > 1."""
    def fn(u, v):
        u, v = u / k, v / k
        d = np.full(np.broadcast(u, v).shape, -1.5, F)
        for a in (-0.55, 0.0, 0.55):
            s, c = math.sin(a), math.cos(a)
            p, q = u * c - (v + 0.03) * s, u * s + (v + 0.03) * c
            d = np.maximum(d, np.clip((1 - np.abs(p) / 0.008) * 1.2, -1.5, 1) * (q > 0) * (q < 0.075) - 1.5 * ((q <= 0) | (q >= 0.075)))
        return np.maximum(d, ell(u, v, 0, -0.03, 0.011, 0.014))
    return fn, 0.09 * k


def walk(P, snow, pts, kind, step, gauge, depth, r, polish=None):
    """Prints along a smooth line of points."""
    from scipy.interpolate import CubicSpline
    pts = np.asarray(pts, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    if t[-1] < 0.5:
        return
    f = CubicSpline(t, pts)
    fn, size = kind
    side = 1
    for s in np.arange(0.1, t[-1], step):
        p, d = f(s), f(s, 1)
        h = math.atan2(d[0], d[1])
        side = -side
        n = np.array([math.cos(h), -math.sin(h)])
        q = p + n * gauge * side + r.normal(size=2) * 0.018
        P.stamp(snow, q[0], q[1], h + r.normal() * 0.12 + 0.10 * side, fn, size, depth * r.uniform(0.7, 1.15))


def groove(P, snow, stone_top, pts, gauge, r, depth=0.009, width=0.022):
    """The two runners of a sledge along a smooth line: polished grooves with a small ridge outside."""
    from scipy.interpolate import CubicSpline
    pts = np.asarray(pts, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    f = CubicSpline(t, pts)
    for side in (-1, 1):
        def fn(u, v):
            return np.clip((1 - np.abs(u) / width) * 1.5, -1.5, 1) * (np.abs(v) < 0.028) - 1.5 * (np.abs(v) >= 0.028)
        for s in np.arange(0, t[-1], 0.05):
            p, d = f(s), f(s, 1)
            h = math.atan2(d[0], d[1])
            q = p + np.array([math.cos(h), -math.sin(h)]) * gauge * side
            P.stamp(snow, q[0], q[1], h, fn, 0.09, depth, rim=0.25)


def rows(u, v, height, wmin, wmax, r, bond=True, tilt=0.004, rough=0.05):
    """Stones in rows: u along the row, v across the rows (metres). Returns (height of the stone, 0 at its top; tone; id)."""
    k = np.floor(v / height).astype(np.int32)
    lo = int(k.min())
    n = int(k.max()) - lo + 1
    wid, off = r.uniform(wmin, wmax, n).astype(F), r.uniform(0, 1, n).astype(F)
    i = k - lo
    q = u / wid[i] + off[i]
    c = np.floor(q)
    # uneven joints: each boundary moves by up to 22 percent, the same for both neighbours
    hsh = lambda a, b, s: np.mod(np.sin(a * F(12.9898) + b * F(78.233) + F(s)) * F(43758.547), 1).astype(F)
    left, right = hsh(c, i, 0.1) * 0.44 - 0.22, hsh(c + 1, i, 0.1) * 0.44 - 0.22
    a, b = (q - c - left), (c + 1 + right - q)
    c = np.where(a < 0, c - 1, np.where(b < 0, c + 1, c))
    left, right = hsh(c, i, 0.1) * 0.44 - 0.22, hsh(c + 1, i, 0.1) * 0.44 - 0.22
    du = np.minimum(q - c - left, c + 1 + right - q) * wid[i]
    fv = v / height - k
    dv = np.minimum(fv, 1 - fv) * height
    rad = 0.062                                            # round corners
    e = np.where((du < rad) & (dv < rad), rad - np.sqrt(np.clip(rad - du, 0, None) ** 2 + np.clip(rad - dv, 0, None) ** 2), np.minimum(du, dv))
    h1, h2, h3 = hsh(c, i, 1.7), hsh(c, i, 3.1), hsh(c, i, 5.3)
    dome = np.sqrt(np.clip(1 - (1 - np.clip((e - 0.007) / 0.068, 0, 1)) ** 2, 0, 1))
    um = ((q - c) - 0.5) * wid[i]
    z = -0.027 + 0.027 * dome - (0.007 * h2) * dome + (h3 - 0.5) * tilt * um / 0.1 * dome
    return z.astype(F), h1.astype(F), c


def finish(P, name, stone, snow, tone, polish, mask=None):
    """Snow settles between the stones; everything into one image."""
    img = np.stack([(stone - STONE[0]) / (STONE[1] - STONE[0]), (snow - SNOW[0]) / (SNOW[1] - SNOW[0]), tone, polish], 2)
    write_png(path(name), img)
    write_png(TEX / f"{name}_{VER}_mid.png", img[:P.h // 2 * 2, :P.w // 2 * 2].reshape(P.h // 2, 2, P.w // 2, 2, 4).mean((1, 3)))
    cover = (snow > stone).mean()
    print(f"{path(name).name}: {P.w} x {P.h}, {P.px * 1000:.1f} mm, {path(name).stat().st_size / 1e6:.0f} MB, snow covers {100 * cover:.0f} %")
    # a look at it from above, lit from the side
    from PIL import Image
    top = np.maximum(stone, snow)
    s = np.clip(0.55 + (np.gradient(top, axis=1) - np.gradient(top, axis=0)) * 60, 0, 1)
    c = np.where((snow > stone)[..., None], np.array([0.80, 0.87, 1.0]), 0.18 + 0.35 * tone[..., None] * np.array([1.0, 0.9, 0.8])) * s[..., None]
    Image.fromarray((c * 255).astype(np.uint8)).save(TEX / f"_look_{name}.jpg", quality=88)


def street():
    x0, x1, y0, y1 = STREET
    P = Paint(x0, x1, y0, y1, 1126, 8192, 7)
    r, x, y = P.r, P.x, P.y
    ax = np.abs(x)
    wob = P.noise(1.6) * 0.03 + P.noise(0.5) * 0.010
    # roadway in flat arches, a line of long slabs as gutter, flagstones in front of the shops
    z, tone, _ = rows(x + wob, y + 0.42 * (x / 3.8) ** 2 + wob, 0.172, 0.18, 0.27, r)
    z2, t2, _ = rows(y + 0 * x, np.where(x > 0, ax, -ax) + 40 * 0.27 + 0.0 * y, 0.27, 0.45, 0.70, r)
    z3, t3, _ = rows(x + 0 * y + wob, y + 0 * x + wob, 0.52, 0.46, 0.62, r)
    g0, g1 = 3.72, 3.99
    road, gut = ax < g0, (ax >= g0) & (ax < g1)
    stone = np.where(road, z, np.where(gut, z2 - 0.006, z3))
    tone = np.where(road, 0.15 + 0.55 * tone, np.where(gut, 0.75 + 0.2 * t2, 0.45 + 0.35 * t3)).astype(F)
    stone = stone + P.noise(0.06) * 0.0010
    # where people walk: two lanes along the shops, one in the middle, and to every door
    lane = lambda c, w: np.exp(-((x - c - 0.25 * np.sin(y * 0.13 + c)) / w) ** 2)
    busy = np.clip(0.75 * lane(-2.0, 0.55) + 0.75 * lane(2.0, 0.55) + 0.55 * lane(0.1, 0.8), 0, 1)
    big, mid, small = P.fbm(2.6, 3), P.fbm(0.55, 3), P.noise(0.09)
    snow = 0.0015 + 0.0080 * big + 0.006 * mid + 0.0016 * small - 0.0075 * busy
    snow += 0.010 * np.clip((ax - 3.3) / 0.9, 0, 1) ** 2 + 0.006 * np.exp(-((ax - 3.05) / 0.35) ** 2)          # more of it beside the lamps and along the banks
    polish = np.clip(busy * 0.8 + 0.35 * mid, 0, 1)
    prints = np.zeros_like(snow)
    for c, a, b in ((-0.65, -94, -48), (0.95, -94, -21.5), (2.3, -71, -40), (-1.2, -58, -21.5)):          # sledges, each on its own way
        yy = np.arange(a, b, 4.5)
        pts = [(c + 0.45 * math.sin(v * 0.16 + c * 3) + r.normal() * 0.18, v) for v in yy]
        groove(P, prints, stone, pts, r.uniform(0.17, 0.24), r)
    kinds = ((paw(1.0), 0.23, 0.05), (paw(1.35), 0.30, 0.07), (boot(0.85), 0.34, 0.075), (boot(1.05), 0.42, 0.09), (boot(0.6), 0.24, 0.05), (paw(2.4), 0.52, 0.14), (hare(0.9), 0.60, 0.0), (bird(1.3), 0.13, 0.05))
    for i in range(46):                                        # walkers along the street
        k = kinds[i % len(kinds)]
        c = r.choice([-2.0, 2.0, 0.1, -1.3, 1.4, 3.0, -3.0]) + r.normal() * 0.25
        a, b = sorted(r.uniform(-94, -22, 2))
        if b - a < 12:
            a, b = max(-94, a - 9), min(-22, b + 9)
        yy = np.arange(a, b, 2.2)
        if r.random() < 0.5:
            yy = yy[::-1]
        walk(P, prints, [(np.clip(c + r.normal() * 0.22, -3.6, 3.6), v) for v in yy], *k, 0.012, r)
    for i in range(44):                                        # and to the shop windows
        k = kinds[int(r.integers(0, 6))]
        s, v = r.choice([-1, 1]), r.uniform(-92, -24)
        walk(P, prints, [(s * 1.7, v - 1.8), (s * 2.6, v - 0.8), (s * 3.6, v - 0.2), (s * 4.45, v)][::int(r.choice([-1, 1]))], *k, 0.012, r)
    for i in range(14):                                        # sparrows, hopping about
        c, v = r.uniform(-3.4, 3.4), r.uniform(-92, -24)
        walk(P, prints, [(c, v), (c + r.normal() * 0.4, v + 0.5), (c + r.normal() * 0.6, v + 1.1)], bird(0.62), 0.075, 0.022, 0.006, r)
    snow = snow + prints
    finish(P, "street", stone.astype(F), snow.astype(F), tone, polish.astype(F))


def square():
    P = Paint(-SQUARE, SQUARE, -SQUARE, SQUARE, 4096, 4096, 11)
    r, x, y = P.r, P.x, P.y
    rad, ang = np.sqrt(x * x + y * y), np.arctan2(x, -y)
    wob = P.noise(1.8) * 0.03
    k = np.floor((rad + wob) / 0.18).astype(int)
    # rings of stones; the number of stones per ring is whole, so u runs in stones of about 0.2 m
    z, t, _ = rows(ang * np.maximum(k, 1) * 0.18 + 500, rad + wob, 0.18, 0.18, 0.26, r)
    stone = z + P.noise(0.07) * 0.0010
    tone = 0.18 + 0.42 * t
    # the pattern one sees from the tree top: two light rings, a star with eight points and rays of light slabs between dark ones
    star = lambda n, r0, r1, turn=0.0: rad < r0 + (r1 - r0) * np.abs(((ang + turn) * n / (2 * math.pi)) % 1 * 2 - 1)
    s1, s2 = star(8, 8.9, 14.6, math.pi / 8), star(8, 8.6, 12.4)
    light = lambda m, v: np.where(m, v + 0.18 * (t - 0.5), 0)
    tone = np.where(s1, 0.86 + 0.25 * (t - 0.5), tone)
    tone = np.where(s2, 0.08 + 0.16 * t, tone)
    for r0, r1, v in ((8.35, 8.75, 0.95), (16.9, 17.35, 0.92), (17.5, 17.75, 0.08), (21.2, 21.7, 0.85)):
        tone = np.where((rad > r0) & (rad < r1), v + 0.12 * (t - 0.5), tone)
    big, mid, small = P.fbm(3.2, 3), P.fbm(0.6, 3), P.noise(0.09)
    ring = np.exp(-((rad - 12.6) / 2.9) ** 2)                   # the dance floor is swept: here the stones show best
    ways = np.zeros_like(rad)
    for a in (0, -24, 180, -53, 43, 90, -86, -121, 133):         # beaten tracks from the streets and doors to the tree
        d = np.radians(a)
        off = np.abs(x * math.cos(d) + y * math.sin(d) + 0.5 * np.sin(rad * 0.5 + a))
        ways = np.maximum(ways, np.exp(-(off / 0.8) ** 2) * np.clip(((x * math.sin(d) - y * math.cos(d)) - 7) / 2.5, 0, 1))
    snow = 0.0030 + 0.0060 * big + 0.0055 * mid + 0.0016 * small - 0.0135 * ring - 0.004 * ways
    snow += 0.010 * np.clip((rad - 18.5) / 3.0, 0, 1) + 0.012 * np.clip((8.6 - rad) / 1.5, 0, 1)
    polish = np.clip(0.75 * ring + 0.6 * ways + 0.3 * mid, 0, 1)
    prints = np.zeros_like(snow)
    kinds = ((paw(1.0), 0.23, 0.05), (paw(1.35), 0.30, 0.07), (boot(0.85), 0.34, 0.075), (boot(1.05), 0.42, 0.09), (boot(0.6), 0.24, 0.05), (paw(2.4), 0.52, 0.14), (hare(0.9), 0.60, 0.0), (bird(1.3), 0.13, 0.05))
    pol = lambda a, q: (q * math.sin(a), -q * math.cos(a))
    for i in range(34):                                          # round the tree, on all kinds of feet
        a0, q0, n = r.uniform(0, 6.28), r.uniform(9.6, 16.5), r.uniform(0.6, 2.6) * r.choice([-1, 1])
        t_ = np.linspace(0, 1, 14)
        walk(P, prints, [pol(a0 + n * s, q0 + r.normal() * 0.35) for s in t_], *kinds[i % 8], 0.012, r)
    for a in (0, -8, 6, -24, 180, 174, -53, 43, 90, -86, -121, 133, 160):
        for j in range(2):
            t_ = np.linspace(21.8, r.uniform(9.5, 13), 8)
            walk(P, prints, [pol(math.radians(a) + r.normal() * 0.02, q) for q in t_][::int(r.choice([-1, 1]))], *kinds[int(r.integers(0, 8))], 0.012, r)
    for j in range(3):                                            # sledges that went once round the tree
        a0 = r.uniform(0, 6.28)
        groove(P, prints, stone, [pol(a0 + s, 15.4 + j * 0.9 + 0.3 * math.sin(3 * s)) for s in np.linspace(0, r.uniform(2.5, 5.5), 22)], 0.2, r)
    finish(P, "square", stone.astype(F), (snow + prints).astype(F), np.clip(tone, 0, 1).astype(F), polish.astype(F))


if __name__ == "__main__":
    t0 = time.time()
    for w in sys.argv[1:]:
        dict(street=street, square=square)[w]()
    print(f"{time.time() - t0:.0f} s")
