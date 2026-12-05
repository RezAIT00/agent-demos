"""Painting the valley: ground tones and brushwork, then every tree where the
layout says it stands, then terraces, water, rock and the things people built."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..cel import Cel
from ..core import blur, fbm, fnoise1, hexc, mix, new_layer, smooth, value_noise
from ..leaves import Leaf, draw_leaf, rot3
from . import sky as skylib
from . import terrain as T
from . import village as V
from .trees import Grade, tree

SUN = np.array([0.56, 0.60, -0.57])
SUN = SUN / np.linalg.norm(SUN)
HAZE = hexc("#a9c4ec")
GRADE = Grade(mul=(1.09, 1.01, 0.93), shadow_tint="#1e2468", shadow_amt=0.36, light_tint="#ffd890", light_amt=0.30,
              sat=1.16)
SHADE_GRADE = Grade(mul=(0.80, 0.82, 1.02), shadow_tint="#1c2060", shadow_amt=0.44, sat=1.05)
BANDS = ((2300.0, 7000.0), (1060.0, 2300.0), (640.0, 1060.0), (40.0, 640.0))

GROUND = {T.FOREST: ("#171f34", "#34442f", "#6c682c"), T.MEADOW: ("#4a5a36", "#8c9640", "#c8bc58"),
          T.FIELD: ("#94661e", "#d4a22c", "#f8d252"), T.WATER: ("#274a80", "#4a7cb8", "#9cc8ec"),
          T.ROCK: ("#423654", "#827482", "#ccb6a0"), T.PATH: ("#7c624e", "#b69670", "#e6cc9a"),
          T.PRECINCT: ("#857466", "#c2ac8e", "#ead8b6")}


def fog_of(z):
    return np.clip((np.asarray(z, np.float64) - 330.0) / 4800.0, 0.0, 1.0) ** 0.78 * 0.90


def foot_fog(y, z):
    """The feet of far ridges swim in haze; their crests stand clear of it."""
    return 0.50 * smooth(800.0, 2300.0, np.asarray(z)) * smooth(130.0, 10.0, np.asarray(y))


def total_fog(y, z):
    f = fog_of(z)
    return f + (1 - f) * foot_fog(y, z)


class Painter:
    def __init__(self, land=None, view=None, seed=2100):
        self.land = land or T.Land()
        self.view = view or T.View()
        self.shadow = self.land.shadows(SUN)
        self.seed = seed
        self.info = dict(glints=[], smoke=[])
        self.grade = GRADE
        nz, nx = self.land.H.shape
        # painter's maps laid over the whole valley
        self.n_a = fbm(nz, nx, 36, seed + 500, 3, cell_y=30)
        self.n_b = fbm(nz, nx, 9, seed + 501, 3, cell_y=8)
        self.n_c = fbm(nz, nx, 130, seed + 502, 3, cell_y=90)

    def wn(self, x, z, grid):
        return self.land.sample(x, z, grid)

    def cloud_shade(self, x, z):
        """Large soft shadows of passing cloud: value masses a painter would block in."""
        c = self.wn(x, z, self.n_c)
        far = smooth(500.0, 1100.0, np.asarray(z))
        return 1.0 - 0.55 * smooth(0.50, 0.60, c) * far

    # ------------------------------------------------------------- ground
    def ground(self, depth, wx, wy, wz, seed):
        land = self.land
        H, W = depth.shape
        hit = np.isfinite(depth)
        z = np.where(hit, depth, 1e4)
        # ragged material edges: look up a few metres astray
        n1 = fbm(H, W, 9, seed + 1, 3) - 0.5
        n2 = fbm(H, W, 9, seed + 2, 3) - 0.5
        amp = np.clip(z / 140.0, 1.5, 9.0)
        M = land.material(wx + n1 * amp * 1.6, wz + n2 * amp * 3.0)
        raw = land.material(wx, wz)
        M = np.where(raw == T.WATER, np.where((M == T.WATER) | (np.abs(n1) < 0.2), T.WATER, M), M)
        M = np.where((wy > 24) & ((M == T.WATER) | (M == T.MEADOW)), T.FOREST, M)
        gx = land.sample(wx, wz, land.gx)
        gz = land.sample(wx, wz, land.gz)
        norm = np.sqrt(gx * gx + gz * gz + 1.0)
        lam = np.clip((-gx * SUN[0] + SUN[1] - gz * SUN[2]) / norm, 0, 1)
        sh = land.sample(wx, wz, self.shadow) * self.cloud_shade(wx, wz)
        tone = lam * (0.30 + 0.70 * sh) + (fbm(H, W, 38, seed + 3, 4) - 0.5) * 0.45
        flat = (M == T.FIELD) | (M == T.MEADOW) | (M == T.PATH) | (M == T.PRECINCT) | (M == T.WATER)
        tone = np.where(flat, 0.55 + 0.30 * (sh - 0.6) + (fbm(H, W, 26, seed + 4, 4) - 0.5) * 0.5, tone)
        col = np.zeros((H, W, 3), np.float32)
        for code, (a, b, c) in GROUND.items():
            m = M == code
            if not m.any():
                continue
            t = tone[m][:, None]
            lo, mid, hi = hexc(a), hexc(b), hexc(c)
            s = np.where(t < 0.5, lo + (mid - lo) * np.clip(t / 0.5, 0, 1), mid + (hi - mid) * np.clip((t - 0.5) / 0.45, 0, 1))
            col[m] = s
        # the meadow is a patchwork: ochre grass, russet weeds, damp deep green
        meadow = M == T.MEADOW
        if meadow.any():
            a = self.wn(wx, wz, self.n_a)
            b = self.wn(wx + 91.0, wz - 57.0, self.n_b)
            for colour, mask in (("#c8a23e", smooth(0.52, 0.60, a)), ("#a8683a", smooth(0.60, 0.66, b) * 0.8),
                                 ("#4e7040", smooth(0.46, 0.38, a)), ("#d4c46a", smooth(0.42, 0.34, b) * 0.7)):
                w = (mask * meadow)[..., None].astype(np.float32) * 0.85
                tint = hexc(colour) * np.clip(0.72 + 0.5 * (tone[..., None] - 0.4), 0.4, 1.15).astype(np.float32)
                col = col * (1 - w) + tint * w
        f = total_fog(wy, z).astype(np.float32)[..., None]
        col = col * (1 - f) + HAZE * f
        col = col.astype(np.float32)
        alpha = blur(hit.astype(np.float32), 0.7)
        alpha = np.where(hit, np.maximum(alpha, 0.0), alpha * 0.9)
        colf = np.where(hit[..., None], col, np.roll(col, -2, axis=0))
        layer = np.dstack([colf * alpha[..., None], alpha]).astype(np.float32)
        return layer, M, sh, lam

    def brushwork(self, layer, depth, M, seed):
        """Strokes that follow what the ground is."""
        g = np.random.default_rng(seed)
        ys, xs = np.nonzero(np.isfinite(depth))
        if len(xs) == 0:
            return
        n = int(len(xs) / 44)
        pick = g.integers(0, len(xs), n)
        px, py = xs[pick].astype(np.float64), ys[pick].astype(np.float64)
        z = depth[ys[pick], xs[pick]]
        mat = M[ys[pick], xs[pick]]
        base = layer[ys[pick], xs[pick], :3]
        d = br.Dabs()
        scale = np.clip(420.0 / z, 0.22, 1.5)
        jit = np.clip(base * (1 + g.normal(0, 0.11, (n, 1))) + g.normal(0, 0.014, (n, 3)), 0, 1)
        meadow = mat == T.MEADOW
        level = (mat == T.PATH) | (mat == T.PRECINCT) | (mat == T.FIELD)
        rock = mat == T.ROCK
        other = ~(level | rock | meadow | (mat == T.WATER))
        for m, ang, rx, ry, op, sp in ((level, 0.0, 10.0, 1.7, 0.7, br.RAGGED), (rock, math.pi / 2, 14.0, 3.0, 0.8, br.RAGGED),
                                       (other, 0.4, 7.0, 4.0, 0.6, br.RAGGED), (meadow, 0.0, 12.0, 2.2, 0.65, br.RAGGED),
                                       (meadow, -math.pi / 2, 4.6, 1.2, 0.8, br.LEAF)):
            k = int(m.sum())
            if k == 0:
                continue
            c = jit[m]
            if sp == br.LEAF:
                c = np.clip(c * g.choice(np.array([0.74, 1.22]), k)[:, None], 0, 1)
            d.add(px[m], py[m], g.uniform(0.6, 1.5, k) * rx * scale[m], np.maximum(0.7, g.uniform(0.7, 1.3, k) * ry * scale[m]),
                  c, angle=ang + g.normal(0, 0.14, k), opacity=op, shape=sp, hard=0.7, bristle=0.5, tooth=0.2, g=g)
        d.paint(layer)

    # --------------------------------------------------------------- rock
    def rock_faces(self, layer, depth, wx, wy, wz, M, seed):
        """The cliff: columns of rock, deep clefts, broken blocks."""
        H, W = depth.shape
        g = np.random.default_rng(seed)
        z = np.where(np.isfinite(depth), depth, 1e4)
        m = (M == T.ROCK) & np.isfinite(depth) & (z < T.CLIFF_Z + 300) & (z > T.CLIFF_Z - 150) & (wx < -140)
        # the flank of the plateau is rock too
        m |= np.isfinite(depth) & (z > T.CLIFF_Z - 70) & (z < T.CLIFF_Z + 90) & (wx < -150) & (wy > 22) & (wy < 160)
        if m.sum() < 400:
            return
        ys, xs = np.nonzero(m)
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
        base = np.zeros((H, W, 3), np.float32) + hexc("#8a7880")
        n = fbm(H, W, 60, seed + 3, 5, cell_y=110)[..., None]
        base = base + (hexc("#c2a894") - hexc("#8a7880")) * np.clip((n - 0.5) * 3.5, 0, 1)
        base = base + (hexc("#5c4a6e") - base) * np.clip((0.5 - n) * 3.5, 0, 1)
        clip = np.dstack([base, np.ones((H, W), np.float32)]).astype(np.float32)

        cel = Cel(x0 - 40, y0 - 40, x1 - x0 + 80, y1 - y0 + 80, ss=2)
        x = x0 - 10.0
        i = 0
        while x < x1 + 20:
            w = float(g.choice([g.uniform(8, 18), g.uniform(18, 34), g.uniform(34, 58)], p=[0.38, 0.40, 0.22]))
            top = y0 + g.uniform(-20, 90) * (g.random() < 0.6)
            bot = y1 + 20.0 - g.uniform(0, 70) * (g.random() < 0.35)
            t = np.linspace(0, 1, 26)
            yy = top + (bot - top) * t
            axis = x + w * 0.5 + g.normal(0, 14) * t + fnoise1(t * 4.0 + i, seed + i, 1.0) * w * 0.22
            half = w * (0.5 + 0.22 * fnoise1(t * 6.0, seed + i + 7, 1.0) + 0.18 * t)
            left = np.stack([axis - half, yy], 1)
            right = np.stack([axis + half * 0.9, yy + g.normal(0, 3, 26)], 1)
            ridge = np.stack([axis + half * g.uniform(-0.1, 0.45) + fnoise1(t * 9, seed + i + 9, 1.0) * 3, yy], 1)
            tone = g.random()
            lit = mix(hexc("#a8909a"), hexc("#e2c8a4"), tone)
            mid = mix(hexc("#75627c"), hexc("#a08a88"), tone)
            dark = mix(hexc("#3c3056"), hexc("#625070"), tone)
            cel.fill(np.concatenate([left, right[::-1]]), mid)
            cel.fill(np.concatenate([ridge, right[::-1]]), lit, 0.95)
            cel.fill(np.concatenate([left, (left * 0.68 + ridge * 0.32)[::-1]]), dark, 0.9)
            cel.ink(left, g.uniform(2.0, 4.6), hexc("#2a2044"), alpha=0.9, seed=seed + i, taper=(0.1, 0.25))
            cel.stroke_var(ridge[2:-3], np.sin(np.linspace(0.1, 3.0, len(ridge) - 5)) * 2.6, hexc("#f4dcb4"), 0.7)
            # blocks broken out of the column
            for k in range(int(g.integers(2, 6))):
                j = int(g.integers(1, 22))
                by_ = left[j, 1] + g.uniform(-6, 6)
                a_ = left[j, 0] + g.uniform(0, 4)
                b_ = right[j, 0] - g.uniform(0, 6)
                if b_ - a_ < 7:
                    continue
                hh = g.uniform(4, 13)
                top_e = np.array([(a_, by_), ((a_ + b_) / 2, by_ + g.normal(0, 3)), (b_, by_ - g.uniform(0, 6))])
                under = np.concatenate([top_e, (top_e + (0, hh) + g.normal(0, 2.0, (3, 2)))[::-1]])
                cel.fill(under, dark, 0.78)
                cel.stroke_var(top_e, [0.6, 2.8, 0.8], lit, 0.95)
                cel.stroke_var(under[3:], [0.5, 1.6, 0.5], hexc("#2a2044"), 0.7)
            x += w * g.uniform(0.62, 1.0)
            i += 1
        for k in range(420):
            j = g.integers(len(xs))
            px_, py_ = float(xs[j]), float(ys[j])
            ln = g.uniform(7, 38)
            line = np.array([(px_, py_), (px_ + g.normal(0, 3), py_ + ln * 0.5), (px_ + g.normal(0, 4), py_ + ln)])
            if k % 4:
                cel.stroke_var(line, [0.4, g.uniform(0.9, 2.2), 0.3], hexc("#32264a"), 0.75)
            else:
                cel.stroke_var(line, [0.3, g.uniform(1.0, 2.6), 0.3], hexc("#ecd6b0"), 0.65)
        rock = cel.rgba()
        ax, ay = max(0, cel.x0), max(0, cel.y0)
        bx, by = min(W, cel.x0 + cel.w), min(H, cel.y0 + cel.h)
        src = rock[ay - cel.y0:by - cel.y0, ax - cel.x0:bx - cel.x0]
        clip[ay:by, ax:bx] = src + clip[ay:by, ax:bx] * (1 - src[..., 3:4])
        # water stains and moss washed over the stone
        d = br.Dabs()
        for k in range(130):
            j = g.integers(len(xs))
            d.add([float(xs[j])], [float(ys[j]) + 20], g.uniform(20, 66), g.uniform(2.0, 7.0),
                  hexc(str(g.choice(["#2c2348", "#4a3a54", "#6a5a50"]))), angle=math.pi / 2 + g.normal(0, 0.04),
                  opacity=g.uniform(0.18, 0.42), shape=br.RAGGED, hard=0.3, bristle=0.7, seed=g.random())
        for k in range(70):
            j = g.integers(len(xs))
            cx_, cy_ = float(xs[j]), float(y0 + (ys[j] - y0) * g.uniform(0.3, 1.0))
            nn = int(g.integers(8, 30))
            d.add(cx_ + g.normal(0, 11, nn), cy_ + g.normal(0, 4.0, nn), g.uniform(2.0, 6.0, nn), g.uniform(1.2, 3.0, nn),
                  np.array([hexc(str(g.choice(["#4a6034", "#728038", "#a09440", "#37503a"]))) for _ in range(nn)]),
                  angle=g.normal(0, 0.3, nn), opacity=0.85, shape=br.RAGGED, hard=0.75, g=g)
        d.paint(clip)
        soft = blur(m.astype(np.float32), 0.9)
        a = clip[..., 3:4] * soft[..., None]
        f = total_fog(wy, z).astype(np.float32)[..., None]
        rgb = clip[..., :3] / np.maximum(clip[..., 3:4], 1e-5)
        shade = self.cloud_shade(wx, wz)[..., None].astype(np.float32)
        rgb = rgb * (0.55 + 0.45 * shade)
        rgb = rgb * (1 - f) + HAZE * f
        layer[..., :3] = layer[..., :3] * (1 - a) + rgb * a
        layer[..., 3] = np.maximum(layer[..., 3], a[..., 0])

    def rock_gardens(self, layer, depth, M, seed):
        """Pines and shrubs clinging to the face, and the fringe hanging over its lip."""
        H, W = depth.shape
        g = np.random.default_rng(seed)
        z = np.where(np.isfinite(depth), depth, 1e4)
        m = (M == T.ROCK) & np.isfinite(depth) & (z < T.CLIFF_Z + 90) & (z > T.CLIFF_Z - 90)
        if m.sum() < 400:
            return
        ys, xs = np.nonzero(m)
        fall, fw, _ = V.fall_geometry(self.view)
        d = br.Dabs()

        def clear_of_fall(x, y):
            j = int(np.argmin(np.abs(fall[:, 1] - y)))
            return abs(x - fall[j, 0]) > fw[j] * 0.8 + 8

        for k in range(42):
            j = g.integers(len(xs))
            cx_, cy_ = float(xs[j]), float(ys[j])
            for i in range(int(g.integers(3, 11))):
                x = cx_ + g.normal(0, 15)
                y = cy_ + g.normal(0, 4) + abs(x - cx_) * 0.12
                if not clear_of_fall(x, y):
                    continue
                zz = float(depth[ys[j], xs[j]])
                h = self.view.px(g.uniform(3.5, 9.0), zz)
                kind = str(g.choice(["pine", "crimson", "olive", "orange", "scarlet", "cedar"],
                                    p=[0.3, 0.2, 0.2, 0.12, 0.1, 0.08]))
                tree(d, kind, x, y + h * 0.35, h, GRADE, g, lx=1.0, haze=HAZE, fog=float(fog_of(zz)), light=0.85)
        # the lip
        for x in np.unique(xs)[::5]:
            top = int(ys[xs == x].min())
            if top < 2:
                continue
            for i in range(int(g.integers(1, 4))):
                px_ = float(x) + g.normal(0, 3)
                py_ = float(top) + g.uniform(-2, 12) + i * 3
                if not clear_of_fall(px_, py_):
                    continue
                below = depth[min(H - 1, top + 3), x]
                zz = float(below) if np.isfinite(below) else T.CLIFF_Z
                h = self.view.px(g.uniform(5.0, 11.0), zz)
                kind = str(g.choice(["pine", "crimson", "olive", "orange", "scarlet", "cedar", "amber"]))
                tree(d, kind, px_, py_ + h * 0.3, h, GRADE, g, lx=1.0, haze=HAZE, fog=float(fog_of(zz)), light=0.95)
        d.paint(layer)

    def steep_forest(self, layer, depth, wx, wy, wz, M, sh, seed):
        """Walls too steep to hold a plan-view scatter still carry trees."""
        g = np.random.default_rng(seed)
        land = self.land
        slope = np.hypot(land.sample(wx, wz, land.gx), land.sample(wx, wz, land.gz))
        z = np.where(np.isfinite(depth), depth, 1e4)
        m = (M == T.FOREST) & np.isfinite(depth) & (slope > 1.15) & (z > 400)
        ys, xs = np.nonzero(m)
        if len(xs) < 50:
            return
        n = int(len(xs) / 34)
        pick = np.sort(g.integers(0, len(xs), n))          # row order: top first
        d = br.Dabs()
        for j in pick:
            x, y = float(xs[j]), float(ys[j])
            zz = float(depth[ys[j], xs[j]])
            h = self.view.px(g.uniform(6.0, 11.0), zz)
            kind = str(g.choice(["cedar", "crimson", "orange", "scarlet", "olive", "amber"],
                                p=[0.34, 0.24, 0.12, 0.12, 0.1, 0.08]))
            tree(d, kind, x + g.normal(0, 2), y + h * 0.4, h, GRADE, g, lx=1.0, haze=HAZE,
                 fog=float(total_fog(float(wy[ys[j], xs[j]]), zz)), light=0.3 + 0.7 * float(sh[ys[j], xs[j]]))
        d.paint(layer)

    # -------------------------------------------------------------- water
    def water(self, layer, depth, M, seed):
        H, W = depth.shape
        g = np.random.default_rng(seed)
        m = (M == T.WATER) & np.isfinite(depth)
        if m.sum() < 30:
            return
        wm = blur(m.astype(np.float32), 0.8)
        ys, xs = np.nonzero(m)
        z = depth[ys, xs]
        zf = np.where(np.isfinite(depth), depth, 1e4)
        inner = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 3)
        t = np.clip(inner / (self.view.px(6.0, zf) + 1.0), 0, 1)
        col = hexc("#1e3452") + (hexc("#74a8da") - hexc("#1e3452")) * t[..., None].astype(np.float32)
        col += ((fbm(H, W, 40, seed, 3, cell_y=5) - 0.5) * 0.30)[..., None]
        # whatever stands on the far bank hangs upside down in the stream
        wob = ((value_noise(H, W, 3, seed + 5, cell_y=2) - 0.5) * 4).astype(int)
        for k, amount in ((5, 0.55), (11, 0.30)):
            yy = np.clip(np.arange(H)[:, None] - k, 0, H - 1)
            xx = np.clip(np.arange(W)[None, :] + wob, 0, W - 1)
            above = layer[yy, xx, :3]
            a = ((~m[yy, xx]) * m * amount).astype(np.float32)[..., None]
            col = col * (1 - a) + above * np.array([0.55, 0.62, 0.82], np.float32) * a
        f = (fog_of(zf) * 0.9).astype(np.float32)[..., None]
        col = col * (1 - f) + HAZE * f
        a = (wm * np.isfinite(depth))[..., None]
        layer[..., :3] = layer[..., :3] * (1 - a) + np.clip(col, 0, 1) * a
        d = br.Dabs()
        n = int(len(xs) / 80) + 4
        pick = g.integers(0, len(xs), n)
        sc = np.clip(420.0 / z[pick], 0.25, 1.7)
        cols = np.array([mix(hexc("#a8d0f4"), hexc("#fffbe4"), g.random() ** 2) for _ in range(n)])
        d.add(xs[pick], ys[pick], g.uniform(3, 13, n) * sc, np.maximum(0.6, 1.2 * sc), cols,
              opacity=g.uniform(0.35, 0.95, n), shape=br.RAGGED, hard=0.8, g=g)
        # stones breaking the surface, with a collar of white
        for i in range(int(len(xs) / 1500)):
            j = g.integers(len(xs))
            x, y, zz = float(xs[j]), float(ys[j]), float(z[j])
            for k in range(int(g.integers(1, 4))):
                xx, yy = x + g.normal(0, self.view.px(4, zz)), y + g.normal(0, self.view.px(1.5, zz))
                r = self.view.px(g.uniform(0.8, 2.0), zz)
                d.add([xx], [yy + r * 0.35], r * 1.7, r * 0.42, hexc("#e8f4ff"), opacity=0.9, shape=br.RAGGED,
                      hard=0.7, seed=g.random())
                d.add([xx], [yy], r, r * 0.65, hexc("#5a5068"), shape=br.RAGGED, hard=0.85, seed=g.random())
                d.add([xx + r * 0.25], [yy - r * 0.22], r * 0.6, r * 0.3, hexc("#c8b8a8"), shape=br.RAGGED, hard=0.8,
                      seed=g.random())
        d.paint(layer)
        pick = g.integers(0, len(xs), min(len(xs), int(len(xs) / 160) + 6))
        for k in pick:
            self.info["glints"].append((float(xs[k]), float(ys[k]), float(depth[ys[k], xs[k]])))

    def brook(self, layer, depth, z0, z1, seed):
        """The stream from the plunge pool down to the river, painted as one ribbon."""
        g = np.random.default_rng(seed)
        view, land = self.view, self.land
        t = np.linspace(0, 1.035, 160)
        ax, az = T.POOL
        bx, bz = float(T.river_x(700.0)), 700.0
        x = ax + (bx - ax) * t - 14.0 * np.sin(t * 9.0) + fnoise1(t * 14.0, seed, 1.0) * 5.0
        z = az + (bz - az) * t
        y = land.sample(x, z) + 0.4
        keep = (z >= z0) & (z < z1)
        if keep.sum() < 3:
            return
        u, v = view.project(x[keep], y[keep], z[keep])
        line = np.stack([u, v], 1)
        zz = z[keep]
        wide = view.px(1.0, zz) * (4.2 + 2.2 * fnoise1(t[keep] * 11.0, seed + 1, 1.0) + 2.0 * t[keep])
        tall = np.maximum(1.8, wide * 0.55) * smooth(1.035, 0.95, t[keep]) + 0.4
        f = float(fog_of(zz.mean()))
        col = lambda c: hexc(c) * (1 - f) + HAZE * f
        cel = Cel(u.min() - 30, v.min() - 20, u.max() - u.min() + 60, v.max() - v.min() + 40, ss=2)
        cel.stroke_var(line, tall * 1.55, col("#6c6a44"), 0.9)
        cel.stroke_var(line, tall * 1.15, col("#263c52"))
        cel.stroke_var(line + (0, 1.0), tall * 0.66, col("#5a88b4"))
        for i in range(60):
            j = int(g.integers(0, max(1, len(line) - 4)))
            seg = line[j:j + 4] + (g.normal(0, 1.5), g.normal(0, tall[j] * 0.18))
            if len(seg) > 1:
                cel.stroke_var(seg, [0.4] + [1.7] * (len(seg) - 2) + [0.4], col("#e4f4ff"), g.uniform(0.4, 0.95))
        zbuf = np.where(np.isfinite(depth), depth, np.inf).astype(np.float32)
        V.stamp(layer, zbuf, cel, float(zz.min()) - 40.0)
        d = br.Dabs()
        for i in range(int(keep.sum() * 2.6)):
            j = int(g.integers(0, len(line)))
            side = g.choice((-1.0, 1.0))
            px_, py_ = line[j][0] + g.normal(0, 3), line[j][1] + side * tall[j] * g.uniform(0.42, 1.0)
            c = str(g.choice(["#d8ccb4", "#9c90a0", "#6c7c34", "#a89c3c", "#c8582c"]))
            d.add([px_], [py_], g.uniform(1.6, 4.4), g.uniform(1.0, 2.6), col(c), shape=br.RAGGED, hard=0.8,
                  seed=g.random(), depth=float(zz[j]) - 40.0)
        d.paint(layer, zbuf=zbuf)

    def banks(self, layer, depth, z0, z1, seed):
        """Gravel bars and silver pampas grass along the river."""
        g = np.random.default_rng(seed)
        view, land = self.view, self.land
        zbuf = np.where(np.isfinite(depth), depth, np.inf).astype(np.float32)
        d = br.Dabs()
        zz = np.arange(max(z0, 300.0), min(z1, 2600.0), 2.2)
        patch = value_noise(1, 4000, 13, seed + 3)[0], value_noise(1, 4000, 13, seed + 4)[0]
        for z in zz[::-1]:
            rx, rw = float(T.river_x(z)), float(T.river_w(z)) * 0.5
            for side in (-1, 1):
                n = float(patch[(side + 1) // 2][int(z) % 4000])
                if n > 0.56 and g.random() < 0.8:          # a gravel bar
                    x = rx + side * (rw + g.uniform(-2.0, 2.5))
                    u, v = view.project(x, land.sample(x, z) + 0.2, z)
                    c = mix(hexc("#a89c98"), hexc("#f0e4c8"), g.random())
                    d.add([float(u)], [float(v)], view.px(g.uniform(0.8, 2.6), z), view.px(g.uniform(0.35, 0.8), z), c,
                          shape=br.RAGGED, hard=0.8, seed=g.random(), depth=z - 14)
                if g.random() < 0.50 and n < 0.62:         # pampas
                    x = rx + side * (rw + g.uniform(2.5, 13.0))
                    y = float(land.sample(x, z))
                    if y > 18 or int(land.material(x, z)) == T.FIELD:
                        continue
                    u, v = view.project(x, y, z)
                    u, v = float(u), float(v)
                    h = float(view.px(g.uniform(2.0, 3.8), z))
                    fg = float(fog_of(z))
                    for i in range(int(g.integers(3, 7))):
                        lean = g.normal(0.12, 0.35)
                        stem = hexc(str(g.choice(["#8a8a40", "#b49c48", "#6c7a3a"]))) * (1 - fg) + HAZE * fg
                        d.add([u + lean * h * 0.3], [v - h * 0.35], h * 0.46, max(0.6, h * 0.05), stem,
                              angle=-math.pi / 2 + lean * 0.7, shape=br.NEEDLE, hard=0.8, seed=g.random(), depth=z - 14)
                        plume = mix(hexc("#e4d4b8"), hexc("#fffaea"), g.random()) * (1 - fg) + HAZE * fg
                        d.add([u + lean * h * 0.75], [v - h * 0.78], h * 0.25, max(0.7, h * 0.095), plume,
                              angle=0.55 * np.sign(lean) + lean * 0.5, shape=br.LEAF, hard=0.75, seed=g.random(),
                              depth=z - 14)
        if len(d):
            d.paint(layer, zbuf=zbuf)

    # ------------------------------------------------------------- fields
    def terraces(self, layer, depth, wx, wz, M, seed):
        """Irregular paddies on stone-faced steps, each at its own stage of harvest."""
        H, W = depth.shape
        g = np.random.default_rng(seed)
        field = (M == T.FIELD) & np.isfinite(depth)
        if field.sum() < 100:
            return
        level = np.round(self.land.sample(wx, wz) / 2.6)
        warp = self.wn(wx, wz, self.n_a) * 90.0 + self.wn(wx, wz, self.n_b) * 18.0
        strip = np.floor((wz + warp + level * 17.0) / 44.0)
        side = (wx > 0).astype(np.float32)
        plot = (level * 977 + strip * 131 + side * 7).astype(np.int64)
        kinds = (("#f8d044", 0.45), ("#e8a828", 0.55), ("#fbe27a", 0.55), ("#c07c30", 0.60), ("#d8c068", 0.55),
                 ("#aab440", 0.55), ("#f0bc30", 0.35), ("#b49468", 0.65), ("#ffd858", 0.40))
        which = (np.abs(plot * 2654435761 % 1000003)) % len(kinds)
        tints = np.array([hexc(c) for c, _ in kinds], np.float32)[which]
        amt = np.array([a for _, a in kinds], np.float32)[which][..., None]
        z = np.where(np.isfinite(depth), depth, 1e4)
        f = fog_of(z).astype(np.float32)[..., None]
        lum = layer[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
        ref = float(np.median(lum[field]))
        shade = np.clip(0.55 + 0.45 * lum / max(ref, 0.1), 0.6, 1.25)[..., None]
        painted = np.clip(tints * shade, 0, 1) * (1 - f) + HAZE * f
        w = field[..., None] * amt
        layer[..., :3] = layer[..., :3] * (1 - w) + painted * w
        below = np.roll(plot, -1, axis=0)
        right = np.roll(plot, -1, axis=1)
        edge = field & ((plot != below) | (plot != right))
        stepdown = field & (level != np.roll(level, -1, axis=0))
        em = cv2.dilate(edge.astype(np.uint8), np.ones((2, 2), np.uint8)).astype(np.float32)
        wall = hexc("#6a4a34") * (1 - f) + HAZE * f
        bund = hexc("#8c8438") * (1 - f) + HAZE * f
        lip = hexc("#fcecac") * (1 - f) + HAZE * f
        a = (blur(em, 0.6) * 0.95)[..., None]
        layer[..., :3] = layer[..., :3] * (1 - a) + bund * a
        sm = cv2.dilate(stepdown.astype(np.uint8), np.ones((3, 2), np.uint8)).astype(np.float32)
        a = (blur(sm, 0.5) * 0.95)[..., None]
        layer[..., :3] = layer[..., :3] * (1 - a) + wall * a
        up = np.roll(em, -2, axis=0)
        a = (blur(np.clip(up - em, 0, 1), 0.5) * 0.85)[..., None] * field[..., None]
        layer[..., :3] = layer[..., :3] * (1 - a) + lip * a
        # standing rice, planted in rows that follow each plot
        ys, xs = np.nonzero(field)
        n = int(len(xs) / 17)
        pick = g.integers(0, len(xs), n)
        z = depth[ys[pick], xs[pick]]
        h = np.maximum(1.2, self.view.px(1.25, z))
        base = layer[ys[pick], xs[pick], :3]
        stubble = which[ys[pick], xs[pick]] == 7
        cols = np.clip(base * (1 + g.normal(0, 0.18, (n, 1))), 0, 1)
        d = br.Dabs()
        d.add(xs[pick], ys[pick] - h * 0.4, np.maximum(0.8, h * 0.2),
              h * g.uniform(0.5, 1.0, n) * np.where(stubble, 0.4, 1.0), cols,
              angle=g.normal(0, 0.12, n), opacity=0.85, shape=br.LEAF, hard=0.8, depth=0.0, g=g)
        d.paint(layer)

    # ------------------------------------------------------------- forest
    def forest(self, layer, depth, z0, z1, seed, features=()):
        land, view = self.land, self.view
        g = np.random.default_rng(seed)
        W, H = view.W, view.H
        zbuf = np.where(np.isfinite(depth), depth, np.inf).astype(np.float32)
        pending = list(features)          # farthest first
        pts = []
        z = max(z0, 90.0)
        while z < min(z1, 5600.0):
            step = max(6.4, z / 195.0)
            half = z * (W / 2 + 60) / view.f
            xs = np.arange(view.x - half, view.x + half, step)
            xs = xs + g.uniform(-0.48, 0.48, len(xs)) * step
            zs = z + g.uniform(-0.55, 0.55, len(xs)) * step
            pts.append(np.stack([xs, zs], 1))
            z += step * 0.88
        if not pts:
            for _, draw in pending:
                draw(layer, zbuf)
            return
        P = np.concatenate(pts)
        P = P[(P[:, 1] >= z0) & (P[:, 1] < z1) & (np.abs(P[:, 0]) < 1990)]
        x, z = P[:, 0], P[:, 1]
        y = land.sample(x, z)
        mat = land.material(x, z)
        # groves: each kind keeps to its own patches
        gxi = ((x + 2000) / 4000 * 399).astype(int)
        gzi = (z / 7000 * 699).astype(int)
        kinds = ("cedar", "crimson", "scarlet", "orange", "amber", "ginkgo", "olive", "cedar_blue", "rust", "green")
        weight = (0.23, 0.21, 0.12, 0.13, 0.09, 0.07, 0.06, 0.04, 0.06, 0.03)
        fields = np.stack([value_noise(700, 400, 9, 2200 + i) + math.log(w) * 0.2 for i, w in enumerate(weight)])
        score = fields[:, gzi, gxi] + g.uniform(-0.085, 0.085, (len(kinds), len(x)))
        kind = np.argmax(score, axis=0)
        # stray dark cedars and bright maples break up each patch
        stray = g.random(len(x))
        kind = np.where(stray < 0.05, 0, np.where(stray < 0.08, 1, np.where(stray < 0.095, 5, kind)))
        grove = self.wn(x, z, self.n_b)
        copse = (mat == T.MEADOW) & (grove > 0.615) & (g.random(len(x)) < 0.55)
        lone = (mat == T.MEADOW) & (g.random(len(x)) < 0.004)
        keep = (mat == T.FOREST) | copse | lone
        keep |= (mat == T.ROCK) & (g.random(len(x)) < 0.22) & ~((z < T.CLIFF_Z + 250) & (x < -140))
        # leave the stair, the yards and the shrine's front open
        sx, sz = T.SHRINE
        ax, az = T.STAIR_FOOT
        vx, vz = sx - 18 - ax, sz - 8 - az
        t = np.clip(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1)
        keep &= np.hypot(x - (ax + vx * t), z - (az + vz * t)) > 10.5
        keep &= ~((np.abs(x - sx) < 33) & (z < sz + 24) & (z > sz - 27))
        keep &= np.hypot((x - T.FALL_X) / 34.0, (z - (T.CLIFF_Z - 40)) / 90.0) > 1.0
        keep &= np.hypot((x - T.VILLAGE[0]) / 82.0, (z - T.VILLAGE[1]) / 96.0) > 1.0
        keep &= np.abs(x - T.river_x(z)) > np.where(z < 3400, T.river_w(z) * 0.5 + 5.0, 0.0)
        u, v = view.project(x, y, z)
        size = g.uniform(6.8, 12.5, len(x))
        size = size * (1.0 + 0.55 * (g.random(len(x)) > 0.93)) * (0.82 + 0.5 * self.wn(x, z, self.n_a))
        size = np.where(copse | lone, size * 0.9, size)
        # a wall of old cedars behind the shrine, so the vermilion sings
        grove_back = (np.abs(x - sx) < 52) & (z >= sz + 24) & (z < sz + 90) & (mat == T.FOREST)
        kind = np.where(grove_back, 0, kind)
        size = np.where(grove_back, size * 1.35, size)
        # and only low growth on the slope below it
        below = (np.abs(x - sx) < 60) & (z < sz - 27) & (z > sz - 90) & (x > sx - 55)
        size = np.where(below, size * 0.72, size)
        cedar = (kind == 0) | (kind == 7)
        size = np.where(cedar, size * 1.28, size * 0.96)
        hp = view.px(size, z)
        # trees that would hide the stair or the shrine stay low
        marks = [V.stair_points(s, lat) for s in np.linspace(0, 1, 30) for lat in (-3.0, 3.0)]
        marks += [np.array([sx + dx_, T.SHRINE_Y + hy, sz - 20.0]) for dx_ in range(-28, 31, 7) for hy in (-5.0, 2.0)]
        marks += [np.array([ax - 4.0 + dx_, 4.0, az - 5.0]) for dx_ in (-12, -4, 4, 12)]
        for mk in marks:
            su, sv = view.project(mk[0], mk[1], mk[2])
            hide = (z < mk[2]) & (np.abs(u - su) < hp * 0.42 + view.px(3.0, mk[2])) & (v - hp * 0.9 < sv) & (v > sv - 3)
            hp = np.where(hide, np.minimum(hp, np.maximum(0.0, (v - sv) * 1.1 + 4)), hp)
        keep &= (u > -hp) & (u < W + hp) & (v > 0) & (v - hp < H)
        ui = np.clip(u.astype(int), 0, W - 1)
        top = np.clip((v - hp * 0.8).astype(int), 0, H - 1)
        keep &= zbuf[top, ui] > z - 14.0
        idx = np.nonzero(keep)[0]
        idx = idx[np.argsort(-z[idx])]
        nz_x = land.sample(x[idx], z[idx], land.gx)
        nz_z = land.sample(x[idx], z[idx], land.gz)
        lam = np.clip((-nz_x * SUN[0] + SUN[1] - nz_z * SUN[2]) / np.sqrt(nz_x ** 2 + nz_z ** 2 + 1), 0, 1)
        sh = land.sample(x[idx], z[idx], self.shadow)
        cloud = self.cloud_shade(x[idx], z[idx])
        light = (0.12 + 0.88 * sh * np.clip(0.18 + 1.10 * lam, 0, 1)) * cloud
        fog = total_fog(y[idx], z[idx])
        d = br.Dabs()
        for j, i in enumerate(idx):
            # whatever stands beyond this tree goes on first
            if pending and pending[0][0] >= z[i]:
                if len(d):
                    d.paint(layer, zbuf=zbuf)
                    d = br.Dabs()
                while pending and pending[0][0] >= z[i]:
                    pending.pop(0)[1](layer, zbuf)
            k = kinds[kind[i]]
            h = float(hp[i])
            if h < 1.5:
                continue
            shaded = g.random() < (0.55 - light[j]) * 2.2
            tree(d, k, float(u[i]), float(v[i]) + h * 0.06, h, SHADE_GRADE if shaded else GRADE, g, lx=1.0, haze=HAZE,
                 fog=float(fog[j]), light=float(light[j]), depth=float(z[i] - 9.0))
            if len(d) > 60000:
                d.paint(layer, zbuf=zbuf)
                d = br.Dabs()
        if len(d):
            d.paint(layer, zbuf=zbuf)
        for _, draw in pending:
            draw(layer, zbuf)

    # --------------------------------------------------------------- all
    def band(self, i):
        z0, z1 = BANDS[i]
        seed = self.seed + i * 100
        depth, wx, wy, wz = T.raycast(self.land, self.view, z0, z1)
        layer, M, sh, lam = self.ground(depth, wx, wy, wz, seed)
        self.brushwork(layer, depth, M, seed + 10)
        self.rock_faces(layer, depth, wx, wy, wz, M, seed + 15)
        self.terraces(layer, depth, wx, wz, M, seed + 20)
        self.water(layer, depth, M, seed + 30)
        self.brook(layer, depth, z0, z1, seed + 35)
        V.decor(self, layer, depth, z0, z1, seed + 50)
        self.banks(layer, depth, z0, z1, seed + 55)
        self.steep_forest(layer, depth, wx, wy, wz, M, sh, seed + 57)
        self.rock_gardens(layer, depth, M, seed + 58)
        if z0 <= T.CLIFF_Z - 40.0 < z1:
            zbuf = np.where(np.isfinite(depth), depth, np.inf).astype(np.float32)
            V.waterfall(layer, zbuf, self.view, self.seed + 907, self.info)
            V.rainbow(layer, self.view, seed + 60, self.info)
        self.forest(layer, depth, z0, z1, seed + 40, V.features(self, z0, z1, self.seed + 900))
        layer = np.clip(layer, 0, 1)
        zbuf = np.where(np.isfinite(depth), depth, 1e5).astype(np.float32)
        height = np.where(np.isfinite(depth), wy, 400.0).astype(np.float32)
        return layer, zbuf, height, np.stack([wx, wz], -1)


# ------------------------------------------------------------------ the sky
def sky_plate(W=2048, H=1152, seed=2400):
    """Clear autumn morning: deep cobalt overhead, a far snow-touched peak,
    small heaps of cloud standing behind the ranges."""
    img = skylib.sky(H, W, [(0.0, "#2c68c4"), (0.40, "#5e9ee4"), (0.72, "#a4d0f4"), (1.0, "#e8f4fa")], seed=seed,
                     mottle=0.016, strokes=1100, y0=0, y1=360)
    skylib.cirrus(img, seed + 1, 17, hexc("#f4faff"), 6, 150, opacity=0.55, slant=-0.10)
    for i, (cx, cy, wd, ht) in enumerate(((330, 190, 430, 120), (760, 262, 300, 92), (1245, 250, 380, 118),
                                          (1830, 178, 460, 130), (1010, 306, 520, 74))):
        cl = skylib.cumulus(W, H, cx, cy, wd, ht, seed + 10 + i, hexc("#fffdf2"), hexc("#dcebfa"), hexc("#a4bfe8"),
                            rim=hexc("#ffffff"), light=(0.7, -0.7), soft=1.2, opacity=0.94)
        img[..., :3] = cl[..., :3] + img[..., :3] * (1 - cl[..., 3:4])
    # a far mountain, already touched with snow
    g = np.random.default_rng(seed + 30)
    s = np.linspace(-1, 1, 90)
    xs = 1012 + s * 300 + 18
    ys = 168 + np.abs(s) ** 1.25 * 175 + fnoise1(s * 9.0, seed + 31, 1.0) * 7 * (0.3 + np.abs(s))
    crest = np.stack([xs, ys], 1)
    poly = np.concatenate([crest, [[1340, 420], [700, 420]]])
    cel = Cel(660, 120, 720, 320, ss=2)
    cel.fill_grad(poly, (1000, 168), (1000, 360), ((0.0, hexc("#7a98d2"), 1.0), (0.55, hexc("#9ab8e4"), 1.0),
                                                    (1.0, hexc("#cfe4f6"), 1.0)))
    with cel.clip(poly):
        shade = np.concatenate([crest[:46], [(1032, 215), (1002, 260), (1018, 300), (968, 360), (900, 420), (700, 420)]])
        cel.fill(shade, hexc("#5e78b8"), 0.45)
        # a first real cap, ragged underneath, deeper in the hollows
        s2 = np.linspace(0, 1, 40)
        j0, j1 = 30, 62
        along = crest[j0:j1]
        low_x = np.linspace(along[-1, 0], along[0, 0], 40)
        low_y = np.interp(low_x[::-1], along[:, 0], along[:, 1])[::-1]
        deep = np.sin(s2 * math.pi) ** 0.7 * (17 + 15 * np.abs(fnoise1(s2 * 13.0, seed + 34, 1.0)))
        deep *= 1.0 + 0.7 * (np.arange(40) % 5 == 2)
        cap = np.concatenate([along, np.stack([low_x, low_y + deep + 2], 1)])
        cel.fill(cap, hexc("#f2f8ff"), 0.97)
        left_cap = cap.copy()
        left_cap[:, 0] = np.minimum(left_cap[:, 0], 1024 + fnoise1(left_cap[:, 1] * 0.11, seed + 33, 1.0) * 12)
        cel.fill(left_cap, hexc("#c4d6f6"), 0.95)
        # old snow in the high hollows, thinning into streaks, longest in the gullies
        for i in range(90):
            j = int(np.clip(g.normal(46, 10), 24, 70))
            drop = abs(g.normal(0, 13))
            top = crest[j] + ((j - 45) / 45.0 * drop + g.normal(0, 5), drop + g.uniform(-1, 3))
            ln = g.uniform(4, 15) * max(0.2, 1 - drop / 40.0) * (2.4 if g.random() < 0.08 else 1.0)
            lean = (j - 45) / 45.0 + g.normal(0, 0.16)
            line = np.array([top, top + (lean * ln * 0.6 + g.normal(0, 2), ln * 0.5),
                             top + (lean * ln * 1.2 + g.normal(0, 3), ln)])
            lit = top[0] > 1022 + fnoise1(top[1] * 0.09, seed + 33, 1.0) * 14
            cel.stroke_var(line, [g.uniform(3, 11) * max(0.35, 1 - drop / 38.0), 2.4, 0.2],
                           hexc("#f4f9ff" if lit else "#c2d4f4"), g.uniform(0.7, 0.96))
        for i in range(26):
            j = int(g.integers(14, 76))
            top = crest[j] + (g.normal(0, 8), g.uniform(10, 90))
            ln = g.uniform(14, 60)
            lean = (j - 45) / 45.0
            line = np.array([top, top + (lean * ln * 0.5 + g.normal(0, 4), ln * 0.5), top + (lean * ln + g.normal(0, 6), ln)])
            cel.stroke_var(line, [0.3, g.uniform(1.2, 3.4), 0.2], hexc("#5874b6" if top[0] < 1022 else "#7894cc"), 0.55)
    cel.ink(crest, 1.4, hexc("#6c86c0"), alpha=0.55, seed=seed + 32)
    V.stamp(img, None, cel, 0)
    # mist lying at its feet
    d = br.Dabs()
    n = 220
    d.add(g.uniform(700, 1340, n), g.normal(318, 18, n), g.uniform(24, 90, n), g.uniform(5, 15, n), hexc("#e4f2fc"),
          opacity=g.uniform(0.18, 0.5, n), shape=br.RAGGED, hard=0.2, bristle=0.4, g=g)
    d.paint(img)
    return np.clip(img, 0, 1)


# ------------------------------------------------------------- the foreground
def foreground(W=2048, H=1152, seed=2500):
    """Great crowns rising past the bottom corners: the nearest thing we fly over."""
    g = np.random.default_rng(seed)
    layer = new_layer(H, W)
    grade = Grade(mul=(0.84, 0.76, 0.84), shadow_tint="#180f46", shadow_amt=0.46, light_tint="#ffb458", light_amt=0.34,
                  sat=1.18)
    placed = (
        ("cedar", -14, 1178, 335), ("cedar_blue", 66, 1236, 300), ("crimson", 168, 1262, 300), ("cedar", 262, 1308, 296),
        ("orange", 322, 1268, 206), ("scarlet", 44, 1284, 262), ("ginkgo", 410, 1300, 196),
        ("cedar", 2052, 1130, 360), ("cedar_blue", 1976, 1196, 296), ("scarlet", 1900, 1262, 292),
        ("cedar", 2022, 1288, 340), ("ginkgo", 1796, 1316, 262), ("crimson", 2040, 1262, 250), ("amber", 1698, 1300, 168),
    )
    for k, (kind, x, y, h) in enumerate(placed):
        d = br.Dabs()
        tree(d, kind, x, y, h, grade, g, lx=1.0, light=0.9)
        d.paint(layer)
        if kind.startswith("cedar") or kind == "ginkgo":
            continue
        # crisp single leaves round each maple's edge
        cel = Cel(x - h * 0.7, y - h * 1.2, h * 1.4, h * 1.0, ss=2)
        names = {"crimson": ("crimson", "scarlet", "vermilion"), "scarlet": ("scarlet", "vermilion", "orange"),
                 "orange": ("orange", "amber", "vermilion"), "amber": ("amber", "gold", "orange")}[kind]
        for i in range(int(h * 0.62)):
            ang = g.uniform(-math.pi * 1.08, math.pi * 0.08)
            rr = g.uniform(0.55, 1.06) ** 0.5
            px_ = x + math.cos(ang) * rr * h * 0.44
            py_ = y - h * 0.60 + math.sin(ang) * rr * h * 0.37
            up = max(0.0, -math.sin(ang) * 0.6 + math.cos(ang) * 0.5)
            leaf = Leaf(seed + k * 997 + i, kind="maple", color=str(g.choice(names)))
            draw_leaf(cel.ctx, leaf, px_, py_, g.uniform(7.0, 13.5),
                      rot3(g.normal(0.3, 0.6), g.normal(0, 0.6), g.uniform(0, 6.28)), light=0.55 + 0.6 * up * rr, vein=False)
        V.stamp(layer, None, cel, 0)
    return layer
