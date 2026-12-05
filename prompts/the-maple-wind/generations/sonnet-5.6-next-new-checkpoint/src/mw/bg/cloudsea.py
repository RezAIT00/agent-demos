"""The sea of cloud seen from just above it: an immense clean sky, thousands of
painted billows laid back to front in true perspective, and autumn peaks that
stand out of it into the sun."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..comp import glow
from ..core import catmull, fbm, fnoise1, hexc, new_layer, over_rgba, smooth, value_noise
from .ridge import Ridge
from .sky import cirrus, sky
from .trees import Grade

PW, PH = 2800, 1900
HORIZON = 1000.0
FOCAL = 1250.0
CAM_H = 1.0
# the sun stands ahead and to the right; billows are lit from there
LIGHT = (0.56, -0.83)
SUN = (2160.0, 330.0)

LIT = hexc("#fff6e8")
MID = hexc("#dccadc")
SHADE = hexc("#8e94ca")
DEEP = hexc("#6470b0")
GOLD = hexc("#ffd9a8")


def sky_plate(seed=7000, w=PW, h=PH, horizon=HORIZON, sun=SUN):
    img = sky(h, w, [(0.0, "#0c2c6c"), (0.30, "#1a4c9c"), (0.58, "#3c84d0"), (0.76, "#7cbcea"), (0.90, "#c4e4f4"),
                     (1.0, "#fff0d6")], seed=seed, strokes=900, y1=int(horizon + 14))
    cirrus(img, seed + 1, 9, hexc("#e6f2ff"), 80, horizon * 0.55, opacity=0.42, slant=-0.14)
    cirrus(img, seed + 2, 12, hexc("#f6f4ff"), horizon * 0.62, horizon * 0.90, opacity=0.40, slant=-0.04)
    cirrus(img, seed + 3, 7, hexc("#ffe8c8"), horizon * 0.80, horizon * 0.96, opacity=0.55, slant=0.03)
    rgb = img[..., :3]
    glow(rgb, sun[0], sun[1], 820, hexc("#fff0c4"), 0.42)
    glow(rgb, sun[0], sun[1], 260, hexc("#fff8e0"), 0.70)
    glow(rgb, sun[0], horizon + 20, 640, hexc("#ffe2ac"), 0.50)
    return np.clip(rgb, 0, 1)


def billow(layer, cx, cy, rx, ry, g, cols, haze=None, haze_amt=0.0, light=LIGHT, foot=0.9, cast=0.5):
    """One heap of cloud on a premultiplied RGBA layer, painted as overlapping
    rounded lumps each turned to the sun."""
    lit, mid, shade = cols
    h, w = layer.shape[:2]
    pad = 4 + rx * 0.22
    x0, x1 = int(max(0, cx - rx - pad)), int(min(w, cx + rx + pad + 1))
    y0, y1 = int(max(0, cy - ry * 2.3 - pad)), int(min(h, cy + ry * foot + pad + 1))
    if x1 - x0 < 2 or y1 - y0 < 2:
        return
    xs = np.arange(x0, x1, dtype=np.float32)[None, :]
    ys = np.arange(y0, y1, dtype=np.float32)[:, None]
    n = int(np.clip(4 + rx / 22.0, 4, 11))
    lumps = []
    for i in range(n):
        u = (i + g.uniform(0.2, 0.8)) / n * 2 - 1
        r = ry * g.uniform(0.46, 0.92) * (1.0 - 0.45 * abs(u) ** 1.6)
        lx_ = cx + u * max(0.0, rx - r * 0.8)
        ly_ = cy - ry * (0.62 * (1 - u * u) * g.uniform(0.35, 1.15))
        lumps.append((ly_, lx_, max(1.2, r)))
    lumps.append((cy + ry * 0.12, cx, ry * 0.62))
    lumps.sort()
    # ragged edge: nudge the sampling position with noise
    if rx > 14:
        cell = max(3.0, ry * 0.20)
        gh, gw = y1 - y0, x1 - x0
        small = (max(2, int(gh / cell) + 2), max(2, int(gw / cell) + 2))
        nx = cv2.resize(g.random(small).astype(np.float32), (gw, gh), interpolation=cv2.INTER_CUBIC) - 0.5
        ny = cv2.resize(g.random(small).astype(np.float32), (gw, gh), interpolation=cv2.INTER_CUBIC) - 0.5
        amp = ry * 0.17
        px, py = xs + nx * amp, ys + ny * amp
    else:
        px, py = np.broadcast_to(xs, (y1 - y0, x1 - x0)), np.broadcast_to(ys, (y1 - y0, x1 - x0))
    acc = np.zeros((y1 - y0, x1 - x0, 3), np.float32)
    alpha = np.zeros((y1 - y0, x1 - x0), np.float32)
    Lx, Ly = light
    # the base: a flat ellipse that joins the lumps
    d = 1.0 - np.sqrt(((px - cx) / (rx * 0.98)) ** 2 + ((py - cy - ry * 0.12) / (ry * 0.52)) ** 2)
    a = np.clip(d * ry * 0.5 + 0.5, 0, 1)
    acc[:] = shade * a[..., None]
    alpha[:] = a
    for ly_, lx_, r in lumps:
        dx, dy = (px - lx_) / r, (py - ly_) / r
        dist = np.sqrt(dx * dx + dy * dy)
        a = np.clip((1.0 - dist) * r * 0.9 + 0.5, 0, 1)
        if a.max() <= 0:
            continue
        # a hard-ish lit cap, a soft turn into shadow
        t = (dx * Lx + dy * Ly)
        k1 = smooth(-0.22, -0.06, t + dist * 0.0)[..., None]
        k2 = smooth(0.36, 0.48, t)[..., None]
        col = shade + (mid - shade) * k1
        col = col + (lit - col) * k2
        # the underside of every lump turns into its own shadow
        under = smooth(0.0, 0.75, dy)[..., None]
        col = col + (shade - col) * under * 0.8
        fade = 1.0 - smooth(0.35, 1.0, dy)
        a = a * (0.45 + 0.55 * fade)
        acc = col * a[..., None] + acc * (1 - a[..., None])
        alpha = a + alpha * (1 - a)
    # the sun catches the very edge of the crown
    if rx > 16:
        o = max(1.5, min(7.0, rx * 0.035))
        M = np.float32([[1, 0, -light[0] * o], [0, 1, -light[1] * o]])
        inner = cv2.warpAffine(alpha, M, (alpha.shape[1], alpha.shape[0]))
        edge = np.clip(alpha - inner, 0, 1) * (1.0 - smooth(cy - ry * 0.5, cy, ys + 0.0 * xs))
        k = (cv2.GaussianBlur(edge, (0, 0), 0.8) * 0.8)[..., None]
        bright = np.minimum(lit * 1.04 + 0.02, 1.0)
        acc = acc * (1 - k) + bright * alpha[..., None] * k
    # the foot melts into the sea
    melt = 1.0 - smooth(cy + ry * 0.05, cy + ry * foot, ys + 0.0 * xs)
    alpha *= melt
    acc *= melt[..., None]
    if haze is not None and haze_amt > 0:
        acc = acc * (1 - haze_amt) + haze * (alpha * haze_amt)[..., None]
    tile = layer[y0:y1, x0:x1]
    if cast > 0 and rx > 6:
        # it stands off what is behind it: a soft shadow up and away from the sun
        M = np.float32([[1, 0, -light[0] * rx * 0.20], [0, 1, light[1] * ry * 0.34]])
        sh = cv2.warpAffine(alpha, M, (alpha.shape[1], alpha.shape[0]))
        sh = cv2.GaussianBlur(sh, (0, 0), max(0.8, ry * 0.13))
        k = (np.clip(sh * (1 - alpha), 0, 1) * cast)[..., None]
        under_col = shade if haze is None else shade * (1 - haze_amt) + haze * haze_amt
        tile[..., :3] = tile[..., :3] * (1 - k) + under_col * tile[..., 3:4] * k
    tile *= (1 - alpha)[..., None]
    tile[..., :3] += acc
    tile[..., 3] += alpha


PEAK_GRADE = Grade(mul=(1.04, 0.94, 0.92), shadow_tint="#34307c", shadow_amt=0.42, light_tint="#ffc46c", light_amt=0.46,
                   sat=1.10)
PEAK_MIX = (("cedar", 0.30), ("cedar_blue", 0.08), ("scarlet", 0.18), ("orange", 0.16), ("crimson", 0.14),
            ("ginkgo", 0.14))


def peak(width, height, seed, haze, fog, tree_h):
    """A single summit on its own canvas: the foot of the mountain is the canvas
    bottom, its middle the canvas middle.  Each has its own profile."""
    g = np.random.default_rng(seed)
    W = int(width * 1.25) + 8
    H = int(height * 1.16) + 8
    sx = W / 2 + g.uniform(-0.16, 0.16) * width
    top = H - height
    u = lambda a, b: g.uniform(a, b)
    left = [(-0.40, u(0.16, 0.34)), (-0.27, u(0.36, 0.60)), (-0.15, u(0.58, 0.74)), (-0.06, u(0.82, 0.95))]
    kind = int(g.integers(3))
    if kind == 0:      # a horn with a shoulder
        right = [(0.05, u(0.84, 0.92)), (0.11, u(0.62, 0.72)), (0.22, u(0.56, 0.66)), (0.33, u(0.28, 0.42))]
    elif kind == 1:    # twin summits
        right = [(0.06, u(0.70, 0.80)), (0.14, u(0.86, 0.96)), (0.22, u(0.60, 0.70)), (0.34, u(0.30, 0.46))]
    else:              # a long back
        right = [(0.09, u(0.88, 0.95)), (0.18, u(0.76, 0.86)), (0.28, u(0.66, 0.76)), (0.38, u(0.30, 0.44))]
    pts = [(W * 0.02, H + 6)] + [(sx + x * width, H - y * height) for x, y in left] + [(sx, top)] +         [(sx + x * width, H - y * height) for x, y in right] + [(W * 0.98, H + 6)]
    P = np.array(pts, np.float64)
    P[:, 0] = np.maximum.accumulate(np.clip(P[:, 0], 0, W - 1) + np.arange(len(P)) * 0.5)
    xs = np.arange(W, dtype=np.float64)
    crest = np.interp(xs, P[:, 0], P[:, 1], left=H + 40, right=H + 40)
    crest += fnoise1(xs, seed + 1, 1 / max(8.0, width * 0.07), 5) * height * 0.045
    rg = Ridge(W, H, crest, grade=PEAK_GRADE, mix_=PEAK_MIX, tree_h=tree_h, haze=haze, fog=fog,
               depth_px=height * 0.9, seed=seed + 2, lx=1.0, spur_n=11, foot_fog=0.75).paint()
    # bare rock at the head of it: sunlit faces and violet ones
    rows = np.arange(H, dtype=np.float32)[:, None] + 0.0 * xs[None, :].astype(np.float32)
    cols = xs[None, :].astype(np.float32) + 0.0 * rows
    cap = 1.0 - smooth(top + height * 0.22, top + height * 0.50,
                       rows + (fbm(H, W, max(6, int(height * 0.10)), seed + 3, 4) - 0.5).astype(np.float32) * height * 0.5)
    spine = sx + (rows - top) * 0.10 + fnoise1(np.arange(H, dtype=np.float64), seed + 4, 1 / max(6.0, height * 0.08), 4)[:, None] \
        * width * 0.07
    lit_side = smooth(-2.0, 2.0, cols - spine.astype(np.float32))
    rock_lit = hexc("#ffca98")
    rock_sh = hexc("#6e629c")
    tex = (fbm(H, W, max(4, int(height * 0.03)), seed + 5, 3, cell_y=max(8, int(height * 0.14))) - 0.5).astype(np.float32)
    rock = rock_sh + (rock_lit - rock_sh) * lit_side[..., None]
    rock = rock + tex[..., None] * 0.24
    rock = rock * (1 - fog) + haze * fog
    a = (cap * 0.93 * rg[..., 3])[..., None]
    rg[..., :3] = rg[..., :3] * (1 - a) + np.clip(rock, 0, 1) * a
    # gullies scored down the rock
    d = br.Dabs()
    m = int(width / 7)
    px = sx + g.normal(0, width * 0.14, m)
    py = np.interp(px, xs, crest) + g.uniform(2, height * 0.34, m)
    side = px > sx
    col = np.where(side[:, None], hexc("#e08c74")[None, :], hexc("#4c447c")[None, :]) * (1 - fog) + haze * fog
    d.add(px, py, g.uniform(0.03, 0.12, m) * height, g.uniform(0.8, 2.6, m) * max(0.5, width / 700), np.clip(col, 0, 1),
          angle=np.where(side, 1.05, 2.05) + g.normal(0, 0.18, m), opacity=0.55, shape=br.RAGGED, hard=0.4,
          bristle=0.6, g=g)
    gul = new_layer(H, W)
    d.paint(gul)
    gul *= rg[..., 3:4]
    rg[..., :3] = rg[..., :3] * (1 - gul[..., 3:4]) + gul[..., :3]
    # the sun runs a gold edge down the side it strikes
    al = rg[..., 3]
    sh = cv2.warpAffine(al, np.float32([[1, 0, -max(2.0, width / 220)], [0, 1, max(1.5, height / 200)]]), (W, H))
    edge = np.clip(al - sh, 0, 1) * smooth(sx - width * 0.1, sx + width * 0.02, cols)
    edge = cv2.GaussianBlur(edge.astype(np.float32), (0, 0), 0.9)[..., None]
    gold = hexc("#ffeab8") * (1 - fog * 0.6) + haze * fog * 0.6
    rg[..., :3] = rg[..., :3] * (1 - edge) + gold * al[..., None] * edge
    # its foot goes down into the cloud
    melt = (1.0 - smooth(H - height * 0.20, H - 2, rows))[..., None]
    return np.clip(rg * melt, 0, 1).astype(np.float32)


def _paste(layer, tile, x0, y0):
    h, w = layer.shape[:2]
    th, tw = tile.shape[:2]
    ax0, ay0 = max(0, x0), max(0, y0)
    ax1, ay1 = min(w, x0 + tw), min(h, y0 + th)
    if ax1 <= ax0 or ay1 <= ay0:
        return
    src = tile[ay0 - y0:ay1 - y0, ax0 - x0:ax1 - x0]
    dst = layer[ay0:ay1, ax0:ax1]
    dst *= 1 - src[..., 3:4]
    dst += src


# screen-space summits of the wide view: (x on plate, depth, height in world units, width / height)
PEAKS = ((600, 8.6, 1.95, 2.2), (880, 34.0, 2.6, 3.4), (1180, 62.0, 3.2, 2.4), (1500, 88.0, 3.6, 4.2),
         (1860, 24.0, 2.0, 1.7), (2150, 46.0, 2.9, 3.0), (2420, 12.5, 2.05, 2.5), (160, 20.0, 2.5, 2.6),
         (2700, 28.0, 2.2, 2.0))

# great heaps that stand up out of the sea: (x on plate, depth, radius in world units)
HEAPS = ((300, 7.2, 1.15), (2300, 6.3, 0.95), (1760, 15.0, 1.5), (760, 21.0, 1.6), (1300, 38.0, 2.4), (2600, 18.0, 1.4))


def sea(seed=7100, w=PW, h=PH, horizon=HORIZON, peaks=PEAKS, bands=(16.0, 5.5), z_near=1.3, z_far=130.0,
        centre_gap=0.0, heaps=HEAPS):
    """Returns three RGBA layers (far, middle, near)."""
    g = np.random.default_rng(seed)
    layers = [new_layer(h, w) for _ in range(3)]
    # a continuous bed under everything so no sky shows through below the horizon
    rows = np.arange(h, dtype=np.float32)[:, None]
    bed_a = smooth(horizon - 2, horizon + 10, rows + (fbm(h, w, 60, seed + 1, 4, cell_y=9) - 0.5) * 16)
    t = np.clip((rows - horizon) / 620.0, 0, 1) + 0 * bed_a
    bed = np.dstack([np.interp(t, [0.0, 0.12, 0.45, 1.0], [hexc(c)[k] for c in ("#ffecd4", "#e8dcee", "#b4b6e2", "#8e98d0")])
                     for k in range(3)]).astype(np.float32)
    bed += ((fbm(h, w, 300, seed + 2, 4, cell_y=60) - 0.5) * 0.14)[..., None]
    layers[0][..., :3] = np.clip(bed, 0, 1) * bed_a[..., None]
    layers[0][..., 3] = bed_a
    big = value_noise(512, 512, 40, seed + 3)
    swell = value_noise(512, 512, 22, seed + 4)

    def field(tex, X, z, sx, sz):
        return float(tex[int(z * sz) % 512, int((X + 200.0) * sx) % 512])

    zs = []
    z = z_near
    while z < z_far:
        zs.append(z)
        z *= 1.075
    peak_list = sorted(peaks, key=lambda p: -p[1])
    heap_list = sorted(heaps, key=lambda p: -p[1])
    pi = hi = 0
    for z in reversed(zs):
        band = 0 if z > bands[0] else (1 if z > bands[1] else 2)
        while hi < len(heap_list) and heap_list[hi][1] >= z:
            hx, hz, hr = heap_list[hi]
            hg = np.random.default_rng(seed + 300 + hi)
            rpx = FOCAL * hr / hz
            base = horizon + FOCAL * CAM_H / hz
            hb = 0 if hz > bands[0] else (1 if hz > bands[1] else 2)
            amt = float(np.clip((hz - 7) / 70.0, 0, 0.8))
            warm = math.exp(-((hx - SUN[0]) / 700.0) ** 2)
            cols = ((LIT + (GOLD - LIT) * warm * 0.7).astype(np.float32), MID.astype(np.float32),
                    SHADE.astype(np.float32))
            hz_col = hexc("#fff0da") if hx > w * 0.5 else hexc("#e6e4f8")
            # piled from the shoulders up to the crown
            lumps = []
            for k in range(30):
                a = hg.uniform(-1, 1)
                up = (1 - abs(a) ** 1.5) * hg.uniform(0.0, 0.66)
                rr = rpx * hg.uniform(0.17, 0.38) * (1.1 - 0.45 * abs(a))
                lumps.append((base - up * rpx, hx + a * rpx * 0.95, rr))
            for ly_, lx_, rr in sorted(lumps):
                billow(layers[hb], lx_, ly_, rr, rr * hg.uniform(0.66, 0.86), hg, cols, haze=hz_col, haze_amt=amt,
                       foot=1.35)
            hi += 1
        while pi < len(peak_list) and peak_list[pi][1] >= z:
            px, pz, ph, aspect = peak_list[pi]
            hpx = FOCAL * ph / pz
            base = horizon + FOCAL * CAM_H / pz + hpx * 0.06
            fog = float(np.clip((pz - 9) / 85.0, 0.04, 0.68))
            haze = hexc("#c4d6f4") if px < w * 0.55 else hexc("#ead8e4")
            tile = peak(hpx * aspect, hpx, seed + 100 + pi * 13, haze, fog, max(3.0, FOCAL * 0.085 / pz))
            pb = 0 if pz > bands[0] else (1 if pz > bands[1] else 2)
            _paste(layers[pb], tile, int(px - tile.shape[1] / 2), int(base - tile.shape[0]))
            pi += 1
        half = (w / 2 + 200) * z / FOCAL
        X = -half + g.uniform(0, 0.5)
        while X < half:
            R = g.uniform(0.24, 0.66)
            sw = field(swell, X, z, 9.0, 13.0)
            R *= 0.45 + 1.7 * sw ** 1.8
            zj = z * g.uniform(0.965, 1.035)
            cx = w / 2 + FOCAL * X / zj
            lift = (field(big, X, z, 5.0, 7.0) - 0.5) * 0.62 + (sw - 0.5) * 0.24
            cy = horizon + FOCAL * (CAM_H - lift) / zj
            rx = FOCAL * R / zj
            ry = rx * g.uniform(0.36, 0.60) * (0.55 if z > 40 else 1.0)
            X += R * g.uniform(0.80, 1.35)
            if centre_gap and z < 4.0 and abs(cx - w / 2) < centre_gap * w:
                continue
            shadow = float(np.clip((0.60 - field(big, X * 0.7 + 9, z * 0.8, 6.0, 9.0)) * 3.2, 0, 1))
            sunward = math.exp(-((cx - SUN[0]) / 700.0) ** 2)
            lit = LIT + (GOLD - LIT) * sunward * 0.80
            mid = MID + (SHADE - MID) * shadow * 0.85 + (GOLD - MID) * sunward * 0.30
            shade = SHADE + (DEEP - SHADE) * shadow * 0.9
            lit = lit + (MID - lit) * shadow * 0.95
            haze = hexc("#fff0da") if cx > w * 0.5 else hexc("#e6e4f8")
            amt = float(np.clip((z - 7) / 70.0, 0, 0.82))
            billow(layers[band], cx, cy, rx, ry, g, (lit.astype(np.float32), mid.astype(np.float32),
                   shade.astype(np.float32)), haze=haze, haze_amt=amt, foot=1.15)
    for i, layer in enumerate(layers):
        brush_over(layer, seed + 40 + i, horizon, (1500, 1300, 900)[i], (0.5, 1.0, 1.9)[i])
    return layers


def brush_over(layer, seed, horizon, n, scale):
    """Level drags of the brush over the cloud, taking its own colour a shade
    lighter or cooler."""
    h, w = layer.shape[:2]
    g = np.random.default_rng(seed)
    px, py = g.uniform(0, w, n * 4), g.uniform(horizon, h, n * 4)
    a = layer[py.astype(int), px.astype(int), 3]
    keep = a > 0.8
    px, py = px[keep][:n], py[keep][:n]
    m = len(px)
    if m == 0:
        return
    base = layer[py.astype(int), px.astype(int), :3] / np.maximum(layer[py.astype(int), px.astype(int), 3:4], 1e-3)
    pick = g.random(m)[:, None] < 0.5
    cols = np.where(pick, base + (hexc("#fffaf0") - base) * 0.55, base + (hexc("#a2aade") - base) * 0.42)
    near = np.clip((py - horizon) / 600.0, 0.12, 1.2)
    d = br.Dabs()
    d.add(px, py, g.uniform(20, 90, m) * (0.3 + near) * scale, g.uniform(1.6, 6.5, m) * (0.3 + near) * scale,
          np.clip(cols, 0, 1), angle=g.normal(0, 0.04, m), opacity=g.uniform(0.07, 0.28, m), shape=br.RAGGED, hard=0.2,
          bristle=0.7, tooth=0.2, g=g)
    paint = new_layer(h, w)
    d.paint(paint)
    clip = np.clip(layer[..., 3:4] * 1.0, 0, 1)
    paint *= clip
    keep_a = layer[..., 3:4].copy()
    layer[..., :3] = layer[..., :3] * (1 - paint[..., 3:4]) + paint[..., :3] * keep_a
    np.clip(layer, 0, 1, out=layer)


def paint():
    far, mid, near = sea()
    return dict(sky=sky_plate(), far=far, mid=mid, near=near)
