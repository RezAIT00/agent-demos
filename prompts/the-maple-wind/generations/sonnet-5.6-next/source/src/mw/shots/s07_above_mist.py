"""Shot 7, Above the Mist (0:39-0:44).  It bursts up out of the cloud into the
sun; close, ears and whiskers streaming; then a long slow banking turn, tiny
against an immense clean sky."""
import math

import cv2
import numpy as np

from ..bg import cloudsea as CS
from ..cel import Cel, blob
from ..comp import ease, glow, keys, rim
from ..config import FPS, H, W, seed_of
from ..core import catmull, hexc, new_layer, noise1, over
from ..flyers import wind_lines
from ..fx import glint, speed_lines
from ..hero import bite
from ..hero.glide import render_glide, view_matrix
from ..hero.head import Face, rotation
from ..hero.palette import SKY_WARM
from ..leaves import Leaf, draw_leaf, rot3
from . import s05_fall as S5

CLOSE = 1.30
WIDE = 2.70
R = math.radians

BURST_AT = np.array((1010.0, 930.0))

MIST_LIT = hexc("#fffdf6")
MIST_MID = hexc("#f4e0e4")
MIST_SH = hexc("#a29cd2")
MIST_LINE = hexc("#7a72ac")


def paint():
    return CS.paint()


def view(plate, left, top, zoom=1.0, angle=0.0, pivot=None, border=cv2.BORDER_CONSTANT):
    """A window on a large plate: crop at (left, top), then scale and turn about
    a screen point."""
    px, py = pivot or (W / 2.0, H / 2.0)
    c, s = math.cos(angle) * zoom, math.sin(angle) * zoom
    # screen = pivot + R (plate - origin - pivot)
    ox, oy = left + px, top + py
    M = np.float32([[c, -s, px - c * ox + s * oy], [s, c, py - s * ox - c * oy]])
    return cv2.warpAffine(plate, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=border)


LIGHT = np.array((0.56, -0.83))


def lumps(rgb, circles, alpha=1.0, line=0.55, wobble_seed=0):
    """One continuous drawn shape of cloud made of overlapping curls: lit body,
    two tones of shadow turned from the sun, a faint pencil edge."""
    C = np.array([c for c in circles if c[2] >= 1.0], np.float64)
    if len(C) == 0 or alpha <= 0.02:
        return rgb
    ss = 2
    pad = 6
    x0 = int(max(0, (C[:, 0] - C[:, 2]).min() - pad))
    y0 = int(max(0, (C[:, 1] - C[:, 2]).min() - pad))
    x1 = int(min(W, (C[:, 0] + C[:, 2]).max() + pad))
    y1 = int(min(H, (C[:, 1] + C[:, 2]).max() + pad))
    if x1 - x0 < 3 or y1 - y0 < 3:
        return rgb
    m = np.zeros(((y1 - y0) * ss, (x1 - x0) * ss), np.uint8)
    for x, y, r in C:
        cv2.circle(m, (int((x - x0) * ss * 8), int((y - y0) * ss * 8)), int(r * ss * 8), 255, -1, cv2.LINE_8, 3)
    # a hand never draws a perfect circle: push the outline about with noise, big
    # swellings first and then small curls
    rmed = float(np.median(C[:, 2])) * ss
    g = np.random.default_rng(7000 + wobble_seed + len(C))
    gh, gw = m.shape
    yy, xx = np.mgrid[0:gh, 0:gw].astype(np.float32)
    for cell, amp in ((max(8.0, rmed * 1.1), rmed * 0.42), (max(5.0, rmed * 0.36), rmed * 0.15)):
        small = (int(gh / cell) + 3, int(gw / cell) + 3)
        for axis in (xx, yy):
            n_ = cv2.resize(g.random(small).astype(np.float32), (gw, gh), interpolation=cv2.INTER_CUBIC) - 0.5
            axis += n_ * float(amp)
    m = cv2.remap(m, xx, yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    m = cv2.GaussianBlur(m, (0, 0), 1.6)
    m = (np.clip((m.astype(np.float32) - 127.0) * 0.06 + 0.5, 0, 1)).astype(np.float32)
    rm = float(np.median(C[:, 2])) * ss

    def moved(k):
        t = LIGHT * k
        return cv2.warpAffine(m, np.float32([[1, 0, t[0]], [0, 1, t[1]]]), (m.shape[1], m.shape[0]))

    deep = np.clip(m * (1 - moved(rm * 0.34)), 0, 1)[..., None]
    half = np.clip(m * (1 - moved(rm * 0.75)), 0, 1)[..., None]
    col = np.zeros(m.shape + (3,), np.float32) + MIST_LIT.astype(np.float32)
    col = col + (MIST_MID.astype(np.float32) - col) * half
    col = col + (MIST_SH.astype(np.float32) - col) * deep
    if line > 0:
        edge = np.clip(m - cv2.erode(m, np.ones((5, 5), np.uint8)), 0, 1)[..., None] * line
        col = col + (MIST_LINE.astype(np.float32) - col) * edge
    tile = np.dstack([col * m[..., None], m]).astype(np.float32)
    tile = cv2.resize(tile, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    over(rgb, tile, x0, y0, alpha)
    return rgb


def splash(rgb, centre, age, seed, size=1.0):
    """The cloud thrown open where it bursts through.  age: 0 .. 1."""
    if age < 0 or age >= 1:
        return rgb
    g = np.random.default_rng(seed)
    cx, cy = centre
    out = 1.0 - (1.0 - age) ** 2.4
    # drawn effects break up and shrink away; they hardly fade
    fade = 1.0 - max(0.0, (age - 0.8) / 0.2)
    wane = 1.0 - max(0.0, (age - 0.42) / 0.58) ** 1.2
    size *= 0.35 + 0.65 * wane
    tongues = []
    # a crown of long licks of cloud, thick at the root, curling over at the tip
    for k in range(11):
        ang = -math.pi / 2 + (k - 5) / 5.0 * 1.46 + g.normal(0, 0.09)
        side = abs(k - 5) / 5.0
        reach = size * (190 + 250 * g.random()) * (1.0 + 0.30 * side - 0.28 * (k % 2))
        curl = g.uniform(0.6, 1.4) * (1 if math.cos(ang) > 0 else -1)
        w0 = size * g.uniform(66, 106)
        n = 34
        circles, loose = [], []
        for j in range(n):
            s = j / (n - 1.0)
            d = s * reach * out
            a2 = ang + curl * s ** 3 * 0.9
            x = cx + math.cos(a2) * d * 1.12
            y = cy + math.sin(a2) * d * (0.95 - 0.3 * side) + age * age * 260 * size * s * s
            # waisted: swelling curls strung along a thinning stem
            swell = 0.80 + 0.20 * abs(math.sin(s * 13.0 + k * 1.7))
            r = w0 * (1.0 - 0.90 * s ** 0.8) * swell * (0.55 + 0.45 * out)
            r *= max(0.0, 1.0 - max(0.0, age - 0.35) * 1.5 * (0.4 + s))
            nrm = (-math.sin(a2), math.cos(a2))
            jit = g.normal(0, 0.22) * r
            (loose if (age > 0.55 and (j // 4) % 2) else circles).append((x + nrm[0] * jit, y + nrm[1] * jit, r))
        tongues.append((math.sin(ang), k, circles + [(c[0], c[1] + age * 20, c[2] * 0.8) for c in loose]))
    for _, k, circles in sorted(tongues, reverse=True):
        lumps(rgb, circles, alpha=fade, line=0.7)
    # the heaving crown at the root
    for row in range(3):
        circles = []
        spread_x = size * (150 + 170 * out) * (1.0 - 0.18 * row)
        for k in range(30):
            a = g.uniform(-1.0, 1.0)
            x = cx + a * spread_x
            y = cy - (1 - a * a) * size * (20 + 70 * g.random()) * (0.4 + 0.6 * out) + (24 + 24 * row) * size
            r = size * g.uniform(14, 52) * (1.0 - 0.55 * abs(a)) * (0.6 + 0.4 * out) * (1.0 - 0.45 * age)
            circles.append((x, y, r))
        lumps(rgb, circles, alpha=fade, line=0.55, wobble_seed=row * 17)
    # flecks flung clear
    for k in range(60):
        a = -math.pi / 2 + g.normal(0, 0.85)
        v = size * g.uniform(260, 820)
        x = cx + math.cos(a) * v * out
        y = cy + math.sin(a) * v * out + age * age * 430 * size
        r = size * g.uniform(3.0, 12.0) * (1.0 - age * 0.7)
        lumps(rgb, [(x, y, r), (x - math.cos(a) * r, y - math.sin(a) * r, r * 0.62)], alpha=fade, line=0.35)
    return rgb


def trail(rgb, pts, w0, seed, alpha=1.0, broken=0.0):
    """A rope of mist drawn out behind it: curls shrinking along a path from the
    squirrel (start) back to where it broke through (end)."""
    P = catmull(np.asarray(pts, np.float64), False, 30)
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    total = seg[-1]
    if total < 20:
        return rgb
    g = np.random.default_rng(seed)
    d = 0.0
    k = 0
    groups = [[]]
    while d < total:
        s = d / total
        x = np.interp(d, seg, P[:, 0])
        y = np.interp(d, seg, P[:, 1])
        r = w0 * (0.18 + 0.82 * s ** 0.8) * (0.72 + 0.28 * abs(math.sin(d * 0.045)))
        if g.random() >= broken * (1.0 - s * 0.6):
            groups[-1].append((x + g.normal(0, r * 0.22), y + g.normal(0, r * 0.12), r * (1.0 - 0.5 * broken)))
        elif groups[-1]:
            groups.append([])
        d += max(3.0, r * 0.34)
        k += 1
    for circles in groups:
        lumps(rgb, circles, alpha=alpha, line=0.4)
    return rgb


def veil(rgb, t, seed, n, speed, y_range, scale, alpha):
    """Shreds of cloud sliding past close to the lens."""
    g = np.random.default_rng(seed)
    layer = new_layer(H, W)
    cel = Cel(0, 0, W, H, ss=1)
    for i in range(n):
        y = g.uniform(*y_range)
        L = g.uniform(220, 700) * scale
        x = (g.uniform(0, W + 1600) + speed * g.uniform(0.75, 1.25) * t) % (W + 1600) - 800
        th = g.uniform(8, 34) * scale
        s = np.linspace(0, 1, 24)
        pts = np.stack([x + s * L, y + np.sin(s * math.pi * g.uniform(0.7, 1.6) + g.uniform(0, 6)) * th * 0.8], 1)
        cel.stroke_var(pts, np.sin(s * math.pi * 0.96 + 0.06) ** 0.8 * th, MIST_LIT, alpha * g.uniform(0.35, 1.0))
    layer = cv2.GaussianBlur(cel.rgba(), (0, 0), 5.0)
    over(rgb, layer)
    return rgb


class Shot:
    def __init__(self, p):
        self.p = p
        g = np.random.default_rng(7201)
        cols = ("scarlet", "vermilion", "gold", "crimson", "orange", "amber")
        self.leaves = [dict(leaf=Leaf(720000 + i, color=cols[int(g.integers(len(cols)))]), lag=g.uniform(0.05, 1.0),
                            off=g.normal(0, 1.0, 2), sz=g.uniform(0.7, 1.35), ph=g.uniform(0, 6.28),
                            spin=g.uniform(2.0, 7.0)) for i in range(46)]

    def sea(self, left, top, zooms=(1.0, 1.0, 1.0), pan=(0.0, 0.0, 0.0, 0.0), angle=0.0, pivot=None):
        """The four plates, each with its own pan and growth (parallax)."""
        p = self.p
        rgb = view(p["sky"], left + pan[0], top, 1.0, angle, pivot, border=cv2.BORDER_REPLICATE)
        for i, k in enumerate(("far", "mid", "near")):
            over(rgb, view(p[k], left + pan[i + 1], top, zooms[i], angle, pivot))
        return rgb

    # ------------------------------------------------------------ A: burst
    def burst(self, t):
        dr = int(t * FPS) // 2
        td = dr * 2 / FPS
        top = keys(t, ((0.0, 585.0), (0.25, 580.0), (1.0, 470.0, 1.5), (1.3, 455.0)))
        push = ease(t, 0.15, 1.3, 1.4)
        shake = 0.0
        if 0.17 <= t < 0.46:
            shake = 15.0 * math.exp(-(t - 0.17) * 9.0) * (1 if dr % 2 else -1)
        pivot = (W / 2.0, 1000.0 - top)
        rgb = self.sea(376 + shake, top + shake * 0.6, zooms=(1.0 + 0.015 * push, 1.0 + 0.045 * push, 1.0 + 0.11 * push),
                       pivot=pivot)
        # the camera tips up to follow
        lift = 585.0 - top
        centre = BURST_AT + (0.0, lift * 0.75)
        if t < 0.17:
            # the surface heaves and brightens before it breaks
            k = ease(t, 0.0, 0.17, 1.6)
            glow(rgb, centre[0], centre[1], 130 + 130 * k, hexc("#fffbe8"), 0.30 + 0.45 * k)
            g = np.random.default_rng(7211)
            circles = []
            for j in range(18):
                a = g.uniform(math.pi, 2 * math.pi)
                rr = g.uniform(20, 170)
                x = centre[0] + math.cos(a) * rr * 1.3
                y = centre[1] + math.sin(a) * rr * 0.30 - 70 * k * (1 - rr / 180.0)
                circles.append((x, y, g.uniform(24, 56) * (0.45 + 0.75 * k)))
            lumps(rgb, circles, line=0.6)
            return rgb

        glow(rgb, centre[0], centre[1] - 60, 520, hexc("#fffbe8"), 0.7 * math.exp(-(t - 0.17) * 5.0))
        # where it is: up fast, easing to the held pose
        x = keys(td, ((0.17, 1010.0), (0.42, 1000.0), (0.75, 975.0, 1.4), (1.3, 960.0)))
        y = keys(td, ((0.17, 820.0), (0.34, 520.0), (0.55, 390.0), (0.85, 440.0, 1.4), (1.3, 470.0)))
        U = keys(td, ((0.17, 56.0), (0.42, 100.0), (0.75, 168.0, 1.3), (1.3, 196.0)))
        y += lift * 0.15
        age = (td - 0.17) / 1.2
        splash(rgb, centre, age, 7220 + 0, size=1.55)
        if td < 0.26:
            speed_lines(rgb, (centre[0], centre[1]), None, seed_of("impact", dr), n=60, length=(120, 460),
                        width=(2.0, 11.0), color="#ffffff", alpha=0.9, clear=330.0)
        if td >= 0.33:
            back = (x, y + U * 1.9)
            trail(rgb, [back, ((x + centre[0]) / 2 + 55, (back[1] + centre[1]) / 2), (centre[0], centre[1] + 30)],
                  62.0 * max(0.35, 1.0 - (td - 0.33) * 0.7), 7230 + dr % 3, alpha=max(0.0, 1.0 - (td - 0.5) * 1.25),
                  broken=min(0.95, max(0.0, (td - 0.45) * 1.3)))

        if td < 0.34:
            # smear drawing: the whole animal dragged out along its path
            face = Face(open=0.0, shut="squeeze", mouth="none", ear_flat=0.9, wind=(0.0, -0.4))
            V = view_matrix(face="front", pitch=R(-62.0))            # shooting up, nose first
            cel, a = render_glide((x, y), U * 1.1, V, SKY_WARM, light=(0.65, 0.7), head_pitch=R(-40), face=face,
                                  spread=0.62, billow=0.2, drawing=dr, tail_len=0.7, persp=9.0)
            rgba = cel.rgba()
            stretch = 2.5 if dr % 3 == 0 else 1.7
            hy_ = y - cel.y0 - U * 0.5
            M = np.float32([[1.0 / math.sqrt(stretch) * 1.1, 0, 0], [0, stretch, hy_ * (1 - stretch)]])
            M[0, 2] = (x - cel.x0) * (1 - M[0, 0])
            big = cv2.warpAffine(rgba, M, (rgba.shape[1], int(rgba.shape[0] * 1.7)))
            over(rgb, big, cel.x0, cel.y0)
            speed_lines(rgb, (x, y + U), (0.0, 1.0), seed_of("burst", dr), n=40, length=(160, 520), width=(2.0, 8.0),
                        color="#fffdf4", alpha=0.85, clear=U * 0.7, spread=420)
        else:
            apex = td >= 0.74
            blink = 0.92 <= td < 1.02
            face = Face(open=0.0 if (td < 0.55 or blink) else 1.0, shut="happy", mouth="none",
                        ear_flat=keys(td, ((0.34, 0.9), (0.55, 0.55), (0.8, 0.22), (1.3, 0.3))),
                        ear_l=0.10 * math.sin(dr * 2.1), ear_r=-0.10 * math.sin(dr * 2.1 + 1.0),
                        wind=(0.06, -0.55) if td < 0.55 else (0.12 * (dr % 3 - 1), 0.35), glint=1.6, reflect=1.0,
                        blush=0.7, puff=0.1, gaze=(0.12, -0.25) if apex else (0.0, 0.0))
            spread = keys(td, ((0.34, 0.66), (0.50, 1.0), (1.3, 1.0)))
            # climbing belly-first, then it rolls out into the sun and looks about
            V = view_matrix(face="front", pitch=R(keys(td, ((0.34, -22.0), (0.55, -20.0), (0.8, -23.0), (1.3, -20.0)))),
                            roll=R(keys(td, ((0.34, -4.0), (0.58, -10.0), (0.82, 13.0), (1.3, 9.0)))),
                            yaw=R(keys(td, ((0.34, 0.0), (0.55, -6.0), (0.8, -22.0), (1.3, -25.0)))))
            cel, a = render_glide((x, y), U * 1.04, V, SKY_WARM, light=(0.65, 0.7), seed=dr % 3,
                                  head_pitch=R(keys(td, ((0.34, -30.0), (0.55, -27.0), (0.8, -11.0)))), face=face,
                                  spread=spread, billow=keys(td, ((0.34, 0.15), (0.5, 0.75), (0.7, 0.5))), flutter=1.1,
                                  drawing=dr, tail_len=0.7, persp=9.0, lw=max(2.6, 4.2 * min(1.0, U / 180.0)),
                                  reach=4.6, tail_lift=0.2, tail_swing=0.4 * math.sin(td * 7.0))
            rgba = cel.rgba()
            S5.sunlit(rgba, U * 0.6)
            if U > 120:
                S5.fur_flicks(rgba, (0.05, 1.0) if td < 0.55 else (0.5, -0.6), 36, 40.0 * U / 190.0,
                              seed_of("rise", dr), 3.0)
            over(rgb, rgba, cel.x0, cel.y0)
            mouth = a.get("mouth")
            if mouth is not None:
                bite.held(rgb, mouth, U, angle=R(-12.0 + 5.0 * math.sin(dr * 2.4)), length=U * 2.15)
            if td < 0.55:
                speed_lines(rgb, (x, y + U), (0.0, 1.0), seed_of("burst", dr), n=26, length=(140, 420),
                            width=(1.5, 6.0), color="#fffdf4", alpha=0.7, clear=U * 2.0, spread=640)
            if 0.74 <= td < 0.92:
                cel = Cel(0, 0, W, H, ss=2)
                k = math.sin((td - 0.74) / 0.18 * math.pi)
                glint(cel, x + U * 1.55, y - U * 1.05, 56 * k, color=hexc("#ffffff"), alpha=k)
                glint(cel, x - U * 1.75, y - U * 0.2, 34 * k, ang=0.4, color=hexc("#fff4d0"), alpha=k)
                over(rgb, cel.rgba())
        # the first few drawings it is still half inside the cloud
        if td < 0.50:
            g = np.random.default_rng(7240)
            sink = (td - 0.17) * 260.0
            circles = []
            for j in range(18):
                u_ = (j / 17.0) * 2 - 1
                circles.append((centre[0] + u_ * 260 + g.normal(0, 24),
                                centre[1] + 40 + u_ * u_ * 110 + sink * 0.3 + g.normal(0, 26),
                                g.uniform(30, 86) * (1.0 - 0.45 * abs(u_)) * (1.0 - 0.35 * max(0.0, td - 0.3) * 4)))
            lumps(rgb, circles, line=0.55, wobble_seed=3)
        return rgb

    # ------------------------------------------------------------ B: close
    def close(self, t):
        u = t - CLOSE
        dr = int(t * FPS) // 2
        td = dr * 2 / FPS - CLOSE
        bank = ease(u, 0.25, 1.4, 1.7)
        angle = R(-2.0 - 7.0 * bank)
        # flying to the left: the world slides to the right
        rgb = self.sea(900, 560 - 25 * bank, zooms=(1.12, 1.16, 1.24),
                       pan=(-40 * u, -90 * u, -230 * u, -520 * u), angle=angle, pivot=(W / 2.0, 440.0))
        veil(rgb, u, 7300, 16, 900.0, (700, 1150), 1.0, 0.55)
        wind_lines(rgb, 0.15 + (u % 0.8) * 0.7, 7301, n=18, region=(0, 80, 2048, 1000), direction=(1.0, -0.12),
                   speed=2600, alpha=0.55, length=(240, 640))

        U = 232.0 + 16.0 * ease(u, 0.0, 1.4, 1.2)
        cx = 1160.0 - 80.0 * ease(u, 0.0, 1.4, 1.4) + 9.0 * math.sin(u * 5.0)
        cy = 560.0 + 18.0 * math.sin(u * 3.4 + 0.5) - 16.0 * bank
        bliss = td >= 0.66
        opening = keys(td, ((0.0, 1.0), (0.58, 1.0), (0.66, 0.0), (0.92, 0.0), (1.0, 0.55), (1.4, 0.62)))
        flick = 0.22 * math.sin(dr * 2.6)
        face = Face(open=opening if opening > 0.2 else 0.0, shut="happy", mouth="none", ear_flat=0.78,
                    ear_l=flick, ear_r=-flick * 0.7, wind=(0.78 + 0.12 * (dr % 3 - 1), 0.14 + 0.10 * math.sin(dr * 1.9)),
                    glint=1.5, reflect=1.0, blush=0.75, gaze=(-0.45, -0.1) if not bliss else (-0.1, 0.0),
                    twitch=math.sin(dr * 2.2), puff=0.08)
        V = view_matrix(face="front", pitch=R(25.0 + 6.0 * bank), yaw=R(-36.0 + 8.0 * bank),
                        roll=R(-9.0 - 17.0 * bank))
        cel, a = render_glide((cx, cy), U, V, SKY_WARM, light=(0.75, 0.62), seed=dr % 3,
                              head_pitch=R(22.0 + 3.0 * math.sin(u * 3.0)), head_yaw=R(5.0 - 10.0 * bank),
                              head_roll=R(8.0 + 12.0 * bank), face=face, spread=1.0, billow=0.5, flutter=1.5, drawing=dr,
                              tail_len=0.74, persp=9.0, lw=4.5, reach=5.0, tail_lift=0.35,
                              tail_swing=0.45 * math.sin(td * 6.5))
        rgba = cel.rgba()
        S5.sunlit(rgba, U * 0.55)
        S5.fur_flicks(rgba, (1.0, -0.22), 110, 62.0, seed_of("close7", dr), 3.4)
        rim(rgba, (0.75, -0.66), hexc("#fff0c4"), width=9.0, strength=0.75, soft=0.8)
        # a soft violet shadow lifts it off the white cloud
        al = rgba[..., 3]
        sh = cv2.GaussianBlur(al, (0, 0), 22.0)
        halo_ = np.dstack([np.zeros(al.shape + (3,), np.float32) + hexc("#3c3c84") * (sh * 0.24)[..., None], sh * 0.24])
        over(rgb, halo_.astype(np.float32), cel.x0 - 22, cel.y0 + 30)
        over(rgb, rgba, cel.x0, cel.y0)
        # whiskers laid back hard by the wind, bright in the sun
        mouth_ = a.get("mouth")
        if mouth_ is not None:
            wk = Cel(mouth_[0] - U * 1.2, mouth_[1] - U * 1.2, U * 4.2, U * 2.4, ss=2)
            g = np.random.default_rng(7320)
            for j in range(5):
                p0 = np.array(mouth_) + (U * (0.06 + 0.03 * j), U * (-0.02 + 0.03 * j))
                lift = 0.16 + j * 0.11 + 0.05 * math.sin(dr * 2.1 + j * 1.7)
                p1 = p0 + (U * 0.62, U * lift * 0.75)
                p2 = p0 + (U * (1.35 + 0.25 * g.random()), U * (lift * 1.35 + 0.08 * math.sin(dr * 2.9 + j)))
                pts = catmull(np.array([p0, p1, p2]), False, 18)
                wk.stroke_var(pts, np.linspace(3.2, 0.3, len(pts)), hexc("#fff6e6") if j % 2 else hexc("#4a3430"), 0.85)
            over(rgb, wk.rgba(), wk.x0, wk.y0)
        mouth = a.get("mouth")
        if mouth is not None:
            bite.held(rgb, mouth, U, angle=R(25.0 + 4.0 * math.sin(dr * 2.7)), length=U * 1.75,
                      bend=0.15 + 0.03 * math.sin(dr * 3.1))
        # a few long leaves of the river still keeping it company
        cel = Cel(0, 0, W, H, ss=1)
        for i, q in enumerate(self.leaves[:11]):
            x = -200 + ((q["lag"] * 2600 + u * (760 + 420 * q["sz"])) % 2600)
            y = 140 + (i * 173) % 880 + math.sin(u * 4 + q["ph"]) * 38
            if abs(x - cx) < 520 and abs(y - cy) < 360:
                continue
            Rm = rot3(0.4 + 0.9 * math.sin(q["ph"] + t * q["spin"]), 0.8 * math.sin(t * 3 + q["ph"]), q["ph"] + t * q["spin"])
            draw_leaf(cel.ctx, q["leaf"], x, y, 26 * q["sz"] * (1.6 if i % 4 == 0 else 1.0), Rm, light=1.08)
        over(rgb, cel.rgba())
        veil(rgb, u * 1.7, 7302, 5, 1500.0, (880, 1150), 1.5, 0.5)
        return rgb

    # ------------------------------------------------------------ C: wide
    PATH = ((0.0, 1760.0, 300.0), (0.55, 1420.0, 352.0), (1.1, 1080.0, 430.0), (1.6, 880.0, 505.0),
            (2.0, 862.0, 538.0), (2.3, 905.0, 545.0))

    def where(self, u):
        K = np.array(self.PATH)
        u = float(np.clip(u, K[0, 0], K[-1, 0]))
        i = int(min(len(K) - 2, max(0, np.searchsorted(K[:, 0], u, side="right") - 1)))
        t0, t1 = K[i, 0], K[i + 1, 0]
        m0 = (K[i + 1, 1:] - K[max(i - 1, 0), 1:]) / (t1 - K[max(i - 1, 0), 0]) * (t1 - t0)
        j = min(i + 2, len(K) - 1)
        m1 = (K[j, 1:] - K[i, 1:]) / (K[j, 0] - t0) * (t1 - t0)
        s = (u - t0) / (t1 - t0)
        s2, s3 = s * s, s * s * s
        return (2 * s3 - 3 * s2 + 1) * K[i, 1:] + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * K[i + 1, 1:] + (s3 - s2) * m1

    def wide(self, t):
        u = t - WIDE
        dr = int(t * FPS) // 2
        td = dr * 2 / FPS - WIDE
        k = ease(u, 0.0, 2.3, 1.3)
        angle = R(-3.5 + 6.0 * k)
        top = 262 + 34 * k
        rgb = self.sea(376, top, zooms=(1.0 + 0.012 * k, 1.0 + 0.032 * k, 1.0 + 0.085 * k),
                       pan=(-30 * k, -50 * k, -95 * k, -170 * k), angle=angle, pivot=(W / 2.0, 1000.0 - top))
        # the way it has come: a fine thread of wind and the leaves strung on it
        cel = Cel(0, 0, W, H, ss=2)
        back = []
        for j in range(30):
            tt = u - j * 0.026
            if tt >= 0:
                back.append(self.where(tt))
            else:
                back.append(self.where(0.0) + (-tt * 640.0, -tt * 92.0))
        back = np.array(back)
        for lane, (off, al, wd) in enumerate(((-26.0, 0.85, 3.6), (24.0, 0.6, 2.6), (4.0, 0.35, 8.0))):
            pts = back[2:] + np.stack([np.zeros(28), np.linspace(off * 0.5, off * 1.5, 28)
                                       + 7 * np.sin(np.linspace(0, 9, 28) + lane * 2 + dr * 1.3)], 1)
            cel.stroke_var(pts, np.linspace(wd, 0.2, len(pts)), hexc("#ffffff"), al)
        for i, q in enumerate(self.leaves):
            tt = u - q["lag"] * 1.25
            pos = self.where(tt) if tt >= 0 else self.where(0.0) + (-tt * 640.0, -tt * 92.0)
            spread = 12.0 + 74.0 * q["lag"]
            x = pos[0] + q["off"][0] * spread + 14 * math.sin(t * 5 + q["ph"])
            y = pos[1] + q["off"][1] * spread * 0.55 + 10 * math.cos(t * 4 + q["ph"])
            Rm = rot3(0.4 + 0.9 * math.sin(q["ph"] + t * q["spin"]), 0.8 * math.sin(t * 3 + q["ph"]), q["ph"] + t * q["spin"])
            draw_leaf(cel.ctx, q["leaf"], x, y, (13.0 - 5.0 * q["lag"]) * q["sz"] * (1.0 - 0.25 * k), Rm, light=1.1,
                      line=False)
        over(rgb, cel.rgba())

        x, y = self.where(td)
        yaw = keys(td, ((0.0, 88.0), (0.7, 80.0), (1.3, 56.0), (1.8, 30.0), (2.3, 16.0)))
        roll = keys(td, ((0.0, 0.0), (0.55, -6.0), (1.1, 26.0), (1.7, 30.0), (2.3, 12.0)))
        U = keys(td, ((0.0, 66.0), (1.1, 55.0), (2.3, 43.0)))
        pitch = keys(td, ((0.0, 50.0), (1.1, 58.0), (2.3, 57.0)))
        V = view_matrix(face="behind", yaw=R(yaw), pitch=R(pitch), roll=R(roll))
        face = Face(mouth="none", ear_flat=0.55, wind=(0.5, 0.2), glint=1.3)
        head_yaw = keys(td, ((0.0, -28.0), (0.9, -40.0), (1.5, 18.0), (2.3, 6.0)))
        cel, a = render_glide((x, y), U, V, SKY_WARM, light=(0.75, 0.6), seed=dr % 3, head_pitch=R(12.0),
                              head_yaw=R(head_yaw), face=face, spread=1.0, billow=0.5, flutter=1.2, drawing=dr,
                              tail_len=0.7, tail_swing=0.35 * math.sin(td * 5.0), persp=11.0, reach=4.8)
        # the feather crosswise in its teeth, the ends showing past the cheeks
        hc = np.array((0.0, 0.14, 1.62))
        Rl = rotation(R(head_yaw), R(12.0), 0.0)
        mo = (hc + Rl @ np.array((0.0, -0.40, 0.90))) @ V.T
        s = 11.0 / (11.0 - mo[2])
        mouth = np.array((x + mo[0] * U * s, y - mo[1] * U * s))
        # while we can see its face the quill is in front of it; once it turns
        # away only the ends show past the cheeks
        in_front = td < 1.45
        length = U * (1.35 if in_front else 1.7)
        ang = R(keys(td, ((0.0, 62.0), (1.0, 68.0), (1.45, 40.0), (1.5, 6.0), (2.3, -4.0))))
        if in_front:
            mouth = mouth + (-U * 0.12, U * 0.06)
        fr, fx0, fy0 = bite.feather_cel(bite.centre_of(mouth, U, ang, length), length, ang, lw=1.2)
        if not in_front:
            over(rgb, fr, fx0, fy0)
        rgba = cel.rgba()
        rim(rgba, (0.75, -0.66), hexc("#fff2c8"), width=max(2.0, U * 0.09), strength=0.95, soft=0.7)
        # a soft violet edge so it holds against the bright cloud
        al = rgba[..., 3]
        sh = cv2.GaussianBlur(al, (0, 0), 6.0)
        halo_ = np.dstack([np.zeros(al.shape + (3,), np.float32) + hexc("#34387c") * (sh * 0.26)[..., None], sh * 0.26])
        over(rgb, halo_.astype(np.float32), cel.x0 - 4, cel.y0 + 7)
        over(rgb, rgba, cel.x0, cel.y0)
        if in_front:
            over(rgb, fr, fx0, fy0)
        veil(rgb, u * 0.6, 7400, 7, 520.0, (960, 1150), 1.6, 0.4)
        return rgb

    def frame(self, t):
        if t < CLOSE:
            return self.burst(t)
        if t < WIDE:
            return self.close(t)
        return self.wide(t)
