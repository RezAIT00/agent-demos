"""Shot 8, The Valley (0:44-0:52).  The climax: high above and behind, the
mist burning off every ridge, the river of leaves, the red dragonflies."""
import math

import cv2
import numpy as np

from .. import brush as br
from .. import dragonfly as DF
from ..bg import terrain as T
from ..bg import valley as VL
from ..cel import Cel
from ..comp import cam, ease, rim
from ..config import FPS, rng, seed_of
from ..hero import bite
from ..core import catmull, fbm, hexc, noise1, over, smooth
from ..hero.glide import render_glide, view_matrix
from ..hero.head import Face
from ..hero.palette import SKY_WARM
from ..leaves import Leaf, draw_leaf, rot3

W, H = 2048, 1152
FOCUS = (1040.0, 540.0)
ZOOM = dict(sky=0.012, b0=0.028, b1=0.050, b2=0.085, b3=0.135)
HAZE = hexc("#a9c4ec")


def d2r(v):
    return math.radians(v)


def spline(t, table):
    """Catmull-Rom through (time, value...) keys: continuous speed, no stops."""
    K = np.asarray(table, np.float64)
    ts, V = K[:, 0], K[:, 1:]
    if t <= ts[0]:
        return V[0]
    if t >= ts[-1]:
        return V[-1]
    i = int(np.searchsorted(ts, t, side="right") - 1)
    a, b = i, i + 1
    ma = (V[b] - V[max(a - 1, 0)]) / (ts[b] - ts[max(a - 1, 0)]) * (ts[b] - ts[a])
    mb = (V[min(b + 1, len(ts) - 1)] - V[a]) / (ts[min(b + 1, len(ts) - 1)] - ts[a]) * (ts[b] - ts[a])
    u = (t - ts[a]) / (ts[b] - ts[a])
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * V[a] + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * V[b] + (u3 - u2) * mb


# ----------------------------------------------------------------- painting
def paint():
    p = VL.Painter()
    data = dict(sky=VL.sky_plate())
    nz, nx = p.land.H.shape
    g1 = fbm(nz, nx, 44, 2801, 4, cell_y=26)
    g2 = fbm(nz, nx, 12, 2802, 3, cell_y=7)
    for i in range(4):
        layer, zbuf, height, wxz = p.band(i)
        wx, wz = wxz[..., 0], wxz[..., 1]
        n = p.wn(wx, wz, g1) * 0.72 + p.wn(wx + 37, wz - 61, g2) * 0.28
        streak = fbm(H, W, 150, 2803, 4, cell_y=22)
        n = np.clip((n - 0.5) * 1.5 + 0.5 + (streak - 0.5) * 0.55, 0, 1)
        # crowns that stand above a skyline take the height and distance of the ground they grow from
        hit = zbuf < 9e4
        height = np.where(hit, height, np.nan).astype(np.float32)
        dist = np.where(hit, zbuf, np.nan).astype(np.float32)
        n = np.where(hit, n, np.nan).astype(np.float32)
        for row in range(H - 2, -1, -1):
            gap = np.isnan(height[row])
            height[row][gap] = height[row + 1][gap]
            dist[row][gap] = dist[row + 1][gap]
            n[row][gap] = n[row + 1][gap]
        n = np.nan_to_num(n, nan=0.5)
        data["l%d" % i] = layer
        data["h%d" % i] = np.nan_to_num(height, nan=400.0).astype(np.float16)
        data["z%d" % i] = np.nan_to_num(dist, nan=6000.0).astype(np.float16)
        data["n%d" % i] = n.astype(np.float16)
    data["tone"] = fbm(H, W, 120, 2810, 4, cell_y=34).astype(np.float16)
    data["fg"] = VL.foreground()
    gl = np.array(p.info["glints"], np.float32)
    data["glints"] = gl
    data["smoke"] = np.array(p.info["smoke"], np.float32)
    f = p.info["fall"]
    data["fall_pts"] = np.asarray(f["pts"], np.float32)
    data["fall_w"] = np.asarray(f["width"], np.float32)
    data["fall_z"] = np.float32(f["z"])
    return data


# ----------------------------------------------------------------- the air
MIST_LIT = hexc("#fff4ea")
MIST_SHADE = hexc("#bfcdf2")


# distance: mist top at the start, mist top when burnt, softness, raggedness, opacity
MIST_Z = np.array((250.0, 640.0, 1060.0, 2300.0, 5000.0))
MIST_TABLE = np.array(((40, 70, 98, 128, 165), (-30, -8, 16, 36, 60), (17, 24, 34, 42, 55), (30, 44, 54, 62, 72),
                       (0.96, 0.95, 0.91, 0.87, 0.85)), np.float64)


def mist(layer, height, dist, noise, tone, burn):
    """Lay the morning mist into one band.  The mist is a property of the place
    (height and distance), so it runs unbroken from band to band."""
    start, end, soft, spread, opacity = (np.interp(dist, MIST_Z, row).astype(np.float32) for row in MIST_TABLE)
    level = start + (end - start) * burn
    a = np.clip((level + (noise - 0.5) * spread - height) / soft + 0.5, 0, 1)
    a = a * a * (3 - 2 * a) * opacity
    if a.max() <= 0.002:
        return layer
    t = np.clip((tone - 0.34) * 2.4 + (a - 0.6) * 0.3, 0, 1)[..., None]
    col = MIST_SHADE + (MIST_LIT - MIST_SHADE) * t
    a = a[..., None]
    layer[..., :3] = layer[..., :3] * (1 - a) + col * layer[..., 3:4] * a      # premultiplied
    return layer


class Leaves:
    """A river of leaves winding down the valley, near and huge to far and tiny."""

    PATH = np.array([(1760, 1300, 46), (1370, 1090, 35), (1130, 925, 26), (1085, 770, 19), (1160, 652, 14),
                     (1215, 566, 10), (1100, 488, 7.5), (1010, 436, 5.5), (1030, 385, 3.8)], np.float64)

    def __init__(self, n=1500, seed=2830):
        g = np.random.default_rng(seed)
        P = catmull(self.PATH, False, 40)
        seg = np.hypot(np.diff(P[:, 0]), np.diff(P[:, 1]))
        size = np.maximum(P[:, 2], 1.5)
        s = np.concatenate([[0], np.cumsum(seg / ((size[1:] + size[:-1]) / 2))])
        self.s = s / s[-1]
        self.P = P
        self.items = []
        for i in range(n):
            col = str(g.choice(["crimson", "scarlet", "vermilion", "orange", "amber", "gold", "ginkgo"],
                               p=[0.2, 0.22, 0.14, 0.14, 0.08, 0.1, 0.12]))
            kind = "ginkgo" if col == "ginkgo" or (col == "gold" and g.random() < 0.6) else "maple"
            self.items.append(dict(
                leaf=Leaf(seed * 31 + i, kind=kind, color=col),
                u=g.random(), off=g.normal(0, 1.0), lift=g.normal(0, 0.5), sz=g.uniform(0.40, 0.95) ** 1.3 + 0.26,
                spin=g.normal(0, 4.0), tum=g.uniform(2.5, 8.0), ph=g.uniform(0, 6.28), speed=g.uniform(0.88, 1.16)))
        self.items.sort(key=lambda q: q["sz"])

    def at(self, u):
        x = np.interp(u, self.s, self.P[:, 0])
        y = np.interp(u, self.s, self.P[:, 1])
        sz = np.interp(u, self.s, self.P[:, 2])
        return x, y, sz

    def draw(self, rgb, t, front, grow=1.0):
        cel = Cel(0, 0, W, H, ss=1)
        for q in self.items:
            u = (q["u"] + t * 0.105 * q["speed"]) % 1.0
            if u > grow:
                continue
            x, y, s = self.at(u)
            x2, y2, _ = self.at(min(1.0, u + 0.004))
            dx, dy = x2 - x, y2 - y
            L = math.hypot(dx, dy) + 1e-6
            nx, ny = -dy / L, dx / L
            braid = math.sin(u * 34.0 - t * 2.2 + (q["off"] > 0) * 2.4) * 1.5
            wide = s * (2.2 + 0.9 * math.sin(u * 17.0 + 1.0))
            o = (q["off"] * 0.9 + braid) * wide
            depth_front = q["lift"] > 0.45
            if depth_front != front:
                continue
            px = x + nx * o + math.sin(q["ph"] + t * 3.1) * s * 0.6
            py = y + ny * o * 0.75 + q["lift"] * s * 1.4 + math.cos(q["ph"] + t * 2.6) * s * 0.5
            size = s * q["sz"] * 0.95
            if px < -60 or px > W + 60 or py < -60 or py > H + 60 or size < 1.2:
                continue
            R = rot3(0.5 + 0.9 * math.sin(q["ph"] * 2 + t * q["tum"]), 0.9 * math.sin(q["ph"] + t * q["tum"] * 0.7),
                     q["ph"] + t * q["spin"])
            far = min(1.0, max(0.0, (9.0 - s) / 9.0))
            flash = max(0.0, math.sin(q["ph"] * 3 + t * q["tum"] * 1.3)) ** 6
            draw_leaf(cel.ctx, q["leaf"], px, py, size, R, light=1.02 + 0.4 * flash, tint=HAZE, tint_amt=far * 0.45,
                      backlit=0.25 + 0.6 * flash, line=size > 9, vein=size > 14)
        over(rgb, cel.rgba())


class Swarm:
    """Red dragonflies lifting out of the fields to fly beside it."""

    def __init__(self, lead, n=300, seed=2850):
        g = np.random.default_rng(seed)
        self.items = []
        fields = ((1180, 1800, 950, 1100, 0.50), (430, 780, 880, 1040, 0.28), (900, 1220, 610, 700, 0.22))
        weights = np.array([f[4] for f in fields])
        for i in range(n):
            f = fields[int(g.choice(len(fields), p=weights / weights.sum()))]
            start = np.array((g.uniform(f[0], f[1]), g.uniform(f[2], f[3])))
            born = 0.3 + 4.6 * g.beta(1.4, 1.9)
            dur = g.uniform(1.5, 3.2)
            depth = g.random() ** 1.8
            size = 12.0 + 34.0 * depth
            arrive = born + dur
            here = lead(min(8.0, arrive))
            offset = np.array((g.normal(0, 1.0) * (380 + 140 * depth), g.normal(-30, 175)))
            room = math.hypot(offset[0] / 340.0, offset[1] / 230.0)
            if room < 1.0:                                          # leave it room
                offset = offset / max(room, 0.15) * 1.05
            self.items.append(dict(fly=DF.Fly(seed * 13 + i), start=start, born=born, dur=dur, size=size,
                                   far=9.0 if f[2] < 800 else 10.0 + 3 * depth, offset=offset, here=here,
                                   ph=g.uniform(0, 100), face=g.normal(-0.55, 0.38) if g.random() < 0.8 else g.normal(-2.5, 0.35),
                                   drift=np.array((g.normal(14, 24), g.normal(-8, 14))), tilt=g.uniform(0.35, 0.75),
                                   seed=i))
        # a few right beside the camera
        for i, (born, ox, oy, size) in enumerate(((1.7, -430, 110, 74), (2.5, 520, -40, 66), (3.0, -300, -190, 58),
                                                  (3.9, 370, 230, 90), (4.6, -520, 40, 60), (5.1, 250, -180, 52))):
            here = lead(min(8.0, born + 2.0))
            self.items.append(dict(fly=DF.Fly(seed * 13 + n + i), start=np.array((here[0] + ox * 1.5, 1230.0)), born=born,
                                   dur=1.9, size=float(size), far=16.0, offset=np.array((ox, oy), float), here=here,
                                   ph=i * 7.7, face=-0.45 - 0.1 * i, drift=np.array((8.0, -6.0)), tilt=0.6, seed=n + i))
        self.items.sort(key=lambda q: q["size"])

    def place(self, q, t, lead):
        a = t - q["born"]
        if a < 0:
            return None
        u = min(1.0, a / q["dur"])
        e = u * u * (3 - 2 * u)
        now = lead(t)
        goal = now + q["offset"] + q["drift"] * max(0.0, a - q["dur"])
        p0 = q["start"]
        c = p0 + np.array((q["offset"][0] * 0.15, -190.0 - 0.15 * q["size"]))
        pos = p0 * (1 - e) ** 2 + c * 2 * e * (1 - e) + goal * e * e
        size = q["far"] + (q["size"] - q["far"]) * e ** 1.5
        # darting: it hangs, then flicks somewhere else
        step = int((t * FPS + q["ph"]) // 4)
        k = 3.0 + size * 0.32
        jit = np.array((noise1(step * 0.83 + q["ph"], 61), noise1(step * 0.71 + q["ph"], 62))) * k
        sub = ((t * FPS + q["ph"]) % 4) / 4.0
        pos = pos + jit * min(1.0, sub * 3.0)
        # heading follows the climb, then settles into its own
        d = 2 * (1 - e) * (c - p0) + 2 * e * (goal - c)
        climb = math.atan2(d[1], d[0] + 1e-6)
        diff = (q["face"] - climb + math.pi) % (2 * math.pi) - math.pi
        heading = climb + diff * smooth(0.25, 0.9, u)
        return pos, size, float(heading)

    def draw(self, rgb, t, lead, near, keep_out=0.0):
        cel = Cel(0, 0, W, H, ss=2)
        drawing = int(t * FPS)
        for q in self.items:
            if (q["size"] > 34) != near:
                continue
            got = self.place(q, t, lead)
            if got is None:
                continue
            pos, size, heading = got
            away = pos - lead(t)
            room = math.hypot(away[0] / 1.15, away[1]) / max(keep_out, 1.0)
            if room < 1.0 and keep_out > 0:
                pos = lead(t) + away / max(room, 0.05)
            if pos[0] < -80 or pos[0] > W + 80 or pos[1] < -80 or pos[1] > H + 80:
                continue
            flash = 1.0 if noise1(drawing * 0.9 + q["ph"], 63) > 0.70 else 0.0
            far = float(max(0.0, 1.0 - size / 22.0))
            DF.draw(cel, q["fly"], pos[0], pos[1], size, heading, drawing + q["seed"], tilt=q["tilt"], haze=HAZE,
                    fog=far * 0.25, flash_bias=flash, alpha=float(min(1.0, (t - q["born"]) * 4)))
        over(rgb, cel.rgba())


# ----------------------------------------------------------------- the shot
class Shot:
    def __init__(self, pl):
        self.p = pl
        self.leaves = Leaves()
        self.swarm = Swarm(self.lead)
        g = rng("s08", "spray")
        self.spray = [(g.uniform(-1, 1), g.random(), g.uniform(0.6, 1.4), g.random()) for _ in range(46)]
        self.falls = [(g.random(), g.uniform(0.06, 0.94), g.uniform(0.07, 0.2), g.uniform(1.0, 2.8), g.uniform(0.7, 1.4))
                      for _ in range(54)]
        gl = pl["glints"]
        pick = rng("s08", "glints").permutation(len(gl))[:170]
        self.glints = [(gl[i], rng("s08", "g", i).random() * 10) for i in pick]

    # where the squirrel is on the screen
    def lead(self, t):
        return spline(t, ((0.0, 470, 1400), (0.8, 610, 965), (1.7, 735, 770), (2.7, 800, 700), (3.8, 842, 668),
                          (5.0, 930, 662), (6.3, 986, 622), (8.0, 1020, 590)))

    def size(self, t):
        return float(spline(t, ((0.0, 215), (0.8, 158), (1.7, 108), (2.7, 90), (3.8, 82), (5.0, 70), (6.3, 58),
                                (8.0, 46)))[0])

    def attitude(self, t):
        v = spline(t, ((0.0, -16, 42, -6), (1.2, -12, 50, -8), (2.4, 4, 52, -2), (3.6, 13, 48, 6), (4.8, 7, 46, 4),
                       (6.0, -9, 52, -6), (8.0, -3, 56, 0)))
        return v  # roll, pitch, yaw (degrees)

    # ------------------------------------------------------------- pieces
    def fall_water(self, layer, t):
        pts, wd = self.p["fall_pts"], self.p["fall_w"]
        n = len(pts)
        tt = np.linspace(0, 1, n)
        cel = Cel(pts[:, 0].min() - 80, pts[:, 1].min() - 20, np.ptp(pts[:, 0]) + 160, np.ptp(pts[:, 1]) + 110, ss=2)
        dr = int(t * FPS) // 2 * 2 / FPS
        for s0, lat, ln, w, sp in self.falls:
            a = (s0 + dr * 0.55 * sp) % 1.0
            a = a ** 1.25                              # gathering speed as it drops
            b = min(1.0, a + ln * (0.5 + a))
            u = np.linspace(a, b, 8)
            x = np.interp(u, tt, pts[:, 0]) + (lat - 0.5) * np.interp(u, tt, wd) * 0.96
            y = np.interp(u, tt, pts[:, 1])
            col = hexc("#ffffff") if lat > 0.3 else hexc("#d4e8ff")
            cel.stroke_var(np.stack([x, y], 1), np.sin(np.linspace(0.12, math.pi - 0.12, 8)) * w, col, 0.88)
        base = pts[-1]
        for ox, ph, sz, k in self.spray:
            a = (ph + dr * 0.5 * (0.6 + 0.8 * k)) % 1.0
            x = base[0] + ox * (24 + a * 52)
            y = base[1] + 8 - math.sin(a * math.pi * 0.9) * 34 * sz * (1 - 0.4 * abs(ox))
            r = (5 + a * 12) * sz
            cel.radial(x, y, r * 1.5, hexc("#ffffff"), 0.42 * math.sin(a * math.pi), inner=0.2)
        rgba = cel.rgba()
        self.stamp(layer, rgba, cel.x0, cel.y0)

    @staticmethod
    def stamp(layer, rgba, x0, y0):
        h, w = rgba.shape[:2]
        ax, ay = max(0, x0), max(0, y0)
        bx, by = min(W, x0 + w), min(H, y0 + h)
        if bx <= ax or by <= ay:
            return
        src = rgba[ay - y0:by - y0, ax - x0:bx - x0]
        layer[ay:by, ax:bx] = src + layer[ay:by, ax:bx] * (1 - src[..., 3:4])

    def smoke(self, layer, t, band):
        z0, z1 = VL.BANDS[band]
        dr = int(t * FPS) // 3 * 3 / FPS
        for u, v, z, seed in self.p["smoke"]:
            if not z0 <= z < z1:
                continue
            cel = Cel(u - 50, v - 120, 150, 126, ss=2)
            s = np.linspace(0, 1, 20)
            for k in range(3):
                ph = seed * 20 + k * 2.1
                x = u + np.sin(s * (5.0 + k) - dr * 2.1 + ph) * (2.0 + 9.0 * s) * s + (30 + 14 * k) * s * s * (0.6 + seed)
                y = v - s * (78 + 12 * k)
                for j in range(0, 18, 3):
                    fade = (1 - s[j]) ** 0.8
                    wdt = 2.0 + s[j] * (11 - 2 * k)
                    cel.stroke_var(np.stack([x[j:j + 4], y[j:j + 4]], 1), wdt, hexc("#e6ecff" if k else "#fff6ec"),
                                   0.30 * fade * (0.6 + 0.4 * math.sin(ph + j - dr * 4)))
            self.stamp(layer, cel.rgba(), cel.x0, cel.y0)

    def glint_stars(self, rgb, t, zooms):
        cel = Cel(0, 0, W, H, ss=1)
        step = int(t * FPS) // 2
        for (x, y, z), ph in self.glints:
            k = noise1(step * 0.47 + ph * 13.0, 71)
            if k < 0.52:
                continue
            band = next((i for i, (a, b) in enumerate(VL.BANDS) if a <= z < b), 3)
            zm = zooms[band]
            px = FOCUS[0] + (x - FOCUS[0]) * zm
            py = FOCUS[1] + (y - FOCUS[1]) * zm
            r = (k - 0.52) * 16 * min(1.6, 600.0 / max(z, 200.0))
            if r < 0.8:
                continue
            col = hexc("#fffdf0")
            cel.stroke_var(np.array([(px - r * 1.7, py), (px, py), (px + r * 1.7, py)]), [0.2, max(0.8, r * 0.45), 0.2], col)
            cel.stroke_var(np.array([(px, py - r), (px, py), (px, py + r)]), [0.2, max(0.7, r * 0.4), 0.2], col)
        over(rgb, cel.rgba())

    def squirrel(self, rgb, t):
        drawing = int(t * FPS) // 2
        td = drawing * 2 / FPS
        pos = self.lead(t)
        U = self.size(t)
        roll, pitch, yaw = self.attitude(td)
        hy = float(spline(td, ((0, 8), (3.25, 10), (3.5, 60), (3.75, 146), (4.9, 142), (5.2, 52), (5.55, 14), (8, 6)))[0])
        glancing = hy > 100
        if glancing:
            face = Face(mouth="none", ear_flat=0.3, wind=(0.35, 0.2), open=1.0, glint=1.25, blush=0.6)
            hp = 6.0
        else:
            face = Face(mouth="none", ear_flat=0.5, wind=(0.5, 0.35))
            hp = 14.0
        V = view_matrix(face="behind", pitch=d2r(pitch), roll=d2r(roll), yaw=d2r(yaw))
        cel, anchors = render_glide((pos[0], pos[1]), U, V, SKY_WARM, light=(0.6, 0.7), seed=drawing % 3,
                              head_pitch=d2r(hp), head_yaw=d2r(hy), face=face, tail_len=0.66,
                              tail_swing=0.45 * math.sin(td * 2.3 + 0.5), tail_lift=0.12 * math.sin(td * 3.1),
                              billow=0.40 + 0.10 * math.sin(td * 4.0), flutter=0.9, drawing=drawing)
        rgba = cel.rgba()
        rgba = rim(rgba, (-0.6, 0.8), hexc("#4a3c78"), width=U * 0.22, strength=0.55, soft=1.0)
        rgba = rim(rgba, (0.7, -0.7), hexc("#ffe8ac"), width=max(2.0, U * 0.085), strength=0.95, soft=0.7)
        # a breath of shadow under it keeps the little shape clear of the busy ground
        a = rgba[..., 3]
        sh = cv2.GaussianBlur(a, (0, 0), max(2.0, U * 0.12))
        x0, y0 = cel.x0, cel.y0
        halo = np.dstack([np.zeros(a.shape + (3,), np.float32) + hexc("#22265a") * (sh * 0.34)[..., None], sh * 0.34])
        over(rgb, halo.astype(np.float32), x0 - int(U * 0.12), y0 + int(U * 0.16))
        # the hawk feather, still in its teeth
        mouth = anchors.get("mouth") if hy > 62 else None
        if mouth is None:
            bite.from_behind(rgb, (pos[0], pos[1]), U, V, lw=max(1.0, U / 90.0))
        over(rgb, rgba, x0, y0)
        if mouth is not None:
            bite.held(rgb, mouth, U, angle=d2r(14.0), length=U * 1.9, detail=U > 120)

    # ------------------------------------------------------------ the frame
    def frame(self, t):
        p = self.p
        move = ease(t, -0.8, 8.8, 1.5)
        zm = {k: 1.0 + v * move for k, v in ZOOM.items()}
        rise = 10.0 * move
        rgb = cam(p["sky"], zm["sky"], FOCUS[0], FOCUS[1], dx=5.0 * move)[..., :3].copy()
        burn = ease(t, -0.2, 5.4, 1.25)
        drift = int(t * 22)
        tone = np.roll(p["tone"], drift, axis=1)
        for i in range(4):
            layer = p["l%d" % i].copy()
            if i == 2:
                self.fall_water(layer, t)
            if i >= 2:
                self.smoke(layer, t, i)
            noise = np.roll(p["n%d" % i], drift // 3, axis=1)
            mist(layer, p["h%d" % i], p["z%d" % i], noise, tone, burn)
            z = zm["b%d" % i]
            layer = cam(layer, z, FOCUS[0], FOCUS[1], dy=rise * (i - 2) * 0.35)
            np.clip(layer, 0, 1, out=layer)
            rgb = layer[..., :3] + rgb * (1 - layer[..., 3:4])
        zooms = [zm["b%d" % i] for i in range(4)]
        self.glint_stars(rgb, t, zooms)
        grow = min(1.0, 0.25 + t * 0.4)
        self.leaves.draw(rgb, t, front=False, grow=grow)
        fgm = ease(t, -0.3, 6.5, 1.4)
        fg = cam(p["fg"], 1.0 + 0.58 * fgm, W / 2, 360, dy=-90.0 * fgm, border=cv2.BORDER_CONSTANT)
        np.clip(fg, 0, 1, out=fg)
        rgb = fg[..., :3] + rgb * (1 - fg[..., 3:4])
        room = self.size(t) * 2.9
        self.swarm.draw(rgb, t, self.lead, near=False, keep_out=room)
        self.squirrel(rgb, t)
        self.leaves.draw(rgb, t, front=True, grow=grow)
        self.swarm.draw(rgb, t, self.lead, near=True, keep_out=room * 1.25)
        # low sun off the right shoulder
        xs = (np.arange(W, dtype=np.float32) - 2150.0) / 1150.0
        ys = (np.arange(H, dtype=np.float32) + 160.0) / 900.0
        glow = np.exp(-(xs[None, :] ** 2 + ys[:, None] ** 2) * 1.3)[..., None] * 0.30
        rgb = 1 - (1 - np.clip(rgb, 0, 1)) * (1 - glow * hexc("#ffd890"))
        return rgb
