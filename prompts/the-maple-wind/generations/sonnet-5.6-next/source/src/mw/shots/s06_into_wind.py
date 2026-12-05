"""Shot 6, Into the Wind (0:32-0:39).  The updraft; thousands of maple and
ginkgo leaves wound up into a river of red and gold; the view straight up
through them; the hawk feather caught in the teeth."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..bg import sky as skylib
from ..cel import Cel
from ..comp import cam, ease, glow, keys, rim, smoothstep
from ..config import FPS, H, W, seed_of
from ..core import catmull, fbm, hexc, new_layer, over
from ..flyers import wind_lines
from ..hero import bite
from ..fx import glint, speed_lines
from ..hero.glide import render_glide, view_matrix
from ..hero.head import Face
from ..hero.palette import BACKLIT, SKY_GLIDE, SUNRISE, Pal
from ..leaves import Leaf, draw_leaf, rot3
from . import s05_fall as S5

CLOSE = 1.50
LOOKUP = 2.75
FEATHER = 4.90
CATCH = 5.90

R = math.radians
SUN_UP = (1440.0, 300.0)
VP_UP = (990.0, 590.0)

# the squirrel against the sun: body in violet shadow, light glowing through the
# membrane and the thin of the ears
SILHOUETTE = Pal(
    fur="#3c2436", fur_sh="#2a182c", fur_hi="#7a4a4c", fur_dk="#321e30",
    belly="#7c5260", belly_sh="#583a52", belly_hi="#96656a",
    memb="#c2684a", memb_sh="#8a4046", memb_under="#ff9e55", memb_under_sh="#e06c48",
    ear_in="#ff9470", ear_in_sh="#d46058", paw="#c4706a", paw_sh="#8c4454", nose="#a4505c", nose_sh="#7c3848",
    eye="#12060e", eye_low="#3c1c2a", eye_rim="#240c1a", line="#1c0a16", reflect="#9cc8ff",
    whisker="#1c0a16", whisker_hi="#ffe6c0", mouth="#5c1c2c", tongue="#b45060",
)

ARMS = (("crimson", "scarlet", "scarlet", "vermilion", "russet"),
        ("gold", "ginkgo", "ginkgo", "amber", "orange"),
        ("orange", "vermilion", "scarlet", "amber", "crimson"))


class Swirl:
    """Leaves, each with its own shape and place in one of three turning arms."""

    def __init__(self, n, seed):
        g = np.random.default_rng(seed)
        self.items = []
        for i in range(n):
            arm = int(g.integers(3))
            stray = g.random() < 0.16
            col = str(g.choice(ARMS[int(g.integers(3)) if stray else arm]))
            kind = "ginkgo" if col == "ginkgo" or (col == "gold" and g.random() < 0.5) else "maple"
            self.items.append(dict(
                leaf=Leaf(seed * 131 + i, kind=kind, color=col), u=g.random(), arm=arm,
                jr=g.normal(0, 1.0) * (3.0 if stray else 1.0), jth=g.normal(0, 0.17) * (6.0 if stray else 1.0),
                sp=g.uniform(0.82, 1.2), sz=g.uniform(0.72, 1.32), spin=g.normal(0, 4.0), tum=g.uniform(2.0, 8.0),
                ph=g.uniform(0, 6.28), ph2=g.uniform(0, 6.28)))
        ph = np.array([[q["u"], q["arm"], q["jr"], q["jth"], q["sp"]] for q in self.items])
        self.u, self.arm, self.jr, self.jth, self.sp = ph.T

    def column(self, t, base, length, rise, om, r0, r1, twist, jr=0.5):
        """Positions round an upright axis: returns x, y, z (z about the axis)."""
        h = base + np.mod(self.u * length + t * rise * self.sp, length)
        f = (h - base) / length
        r = r0 + r1 * f ** 1.3 + self.jr * jr * (0.4 + f)
        th = self.arm * 2.0944 + h * twist + t * om * (1.15 - 0.3 * f) + self.jth
        return r * np.cos(th), h, r * np.sin(th)

    def ribbons(self, rgb, project_arm, clip=None, alpha=0.34, width=1.0, seed=0):
        """The current itself, brushed under the leaves: three broad strokes."""
        cel = Cel(0, 0, W, H, ss=1)
        cols = (("#d8301c", "#ff7a34"), ("#f0b418", "#ffe66c"), ("#e4661a", "#ffb044"))
        for arm in range(3):
            sx, sy, depth = project_arm(arm)
            g = np.random.default_rng(seed + arm)
            for lane in range(7):
                off = g.normal(0, 1.0)
                wid = np.clip(1500.0 * width / depth * g.uniform(0.18, 0.7), 1.0, 90.0)
                pts = np.stack([sx + off * 800.0 / depth, sy + g.normal(0, 400.0) / depth.mean()], 1)
                n = len(pts)
                a0 = int(g.integers(0, n // 3))
                a1 = min(n, a0 + int(g.integers(n // 4, n)))
                seg = np.arange(a0, a1)
                if clip is not None:
                    seg = seg[pts[seg, 1] > clip]
                if len(seg) < 4:
                    continue
                taper = np.sin(np.linspace(0.06, math.pi - 0.06, len(seg))) ** 0.7
                cel.stroke_var(pts[seg], wid[seg] * taper, hexc(cols[arm][lane % 2]), alpha * g.uniform(0.35, 1.0))
        layer = cel.rgba()
        layer = cv2.GaussianBlur(layer, (0, 0), 3.0)
        # dry bristles: the stroke breaks up along its length
        if not hasattr(self, "_dry"):
            self._dry = (np.clip((fbm(H + 400, W, 9, 6335, 3, cell_y=46) - 0.5) * 3.2 + 0.72, 0, 1.15)).astype(np.float32)
        layer *= self._dry[200:200 + H, :, None]
        over(rgb, layer)

    def tunnel(self, t, near, length, away, om, rad, twist, jr=0.7):
        z = near + np.mod(self.u * length + t * away * self.sp, length)
        rho = rad + self.jr * jr + 0.9 * np.sin(z * 0.19 + self.arm)
        th = self.arm * 2.0944 + z * twist + t * om + self.jth
        return rho * np.cos(th), rho * np.sin(th), z

    def draw(self, cel, t, sx, sy, size, depth, order, light, haze=None, fog=None, backlit=0.0, keep=None,
             smear=None, alpha=1.0):
        for i in order:
            s = float(size[i])
            x, y = float(sx[i]), float(sy[i])
            if s < 1.6 or x < -2 * s or x > W + 2 * s or y < -2 * s or y > H + 2 * s:
                continue
            if keep is not None:
                kx, ky, kr = keep
                if (x - kx) ** 2 + (y - ky) ** 2 < (kr + s * 0.8) ** 2:
                    continue
            q = self.items[i]
            Rm = rot3(0.4 + 0.95 * math.sin(q["ph2"] + t * q["tum"]), 0.95 * math.sin(q["ph"] + t * q["tum"] * 0.7),
                      q["ph"] + t * q["spin"])
            lt = float(light[i]) if np.ndim(light) else light
            amt = float(fog[i]) if fog is not None else 0.0
            if smear is not None and s > 40:
                vx, vy = smear[0][i], smear[1][i]
                sp_ = math.hypot(vx, vy)
                if sp_ > s * 0.34 and (i % 3):
                    # a fast leaf trails a few drawn streaks of its own colour
                    c_ = q["leaf"].cols[2]
                    nx, ny = -vy / sp_, vx / sp_
                    run = min(sp_ * 2.6, s * 3.2)
                    ux, uy = vx / sp_, vy / sp_
                    for off, ln, wd in ((-0.34, 0.8, 0.07), (0.04, 1.0, 0.11), (0.37, 0.62, 0.06)):
                        bx, by = x + nx * off * s - ux * s * 0.3, y + ny * off * s - uy * s * 0.3
                        cel.ctx.set_source_rgba(c_[0], c_[1], c_[2], 0.42 * alpha)
                        cel.ctx.move_to(bx + nx * wd * s, by + ny * wd * s)
                        cel.ctx.line_to(bx - ux * run * ln, by - uy * run * ln)
                        cel.ctx.line_to(bx - nx * wd * s, by - ny * wd * s)
                        cel.ctx.close_path()
                        cel.ctx.fill()
            draw_leaf(cel.ctx, q["leaf"], x, y, s, Rm, light=lt, tint=haze, tint_amt=amt, backlit=backlit,
                      alpha=alpha, line=s > 22, vein=s > 16)


# ------------------------------------------------------------------ painting
def tall_vista(seed=6000):
    """The stillness view with more sky above it, so that we can rise."""
    still = S5.stillness()
    ext = 360
    top = still[0:3].mean(axis=(0, 1))
    sk = skylib.sky(ext + 80, W, [(0.0, "#143c8c"), (0.55, "#205098"), (1.0, "#2c64b4")], seed=seed, strokes=500)[..., :3]
    sk += top - sk[-60:].mean(axis=(0, 1))
    skylib.cirrus(sk, seed + 1, 9, hexc("#e8f0ff"), 20, 330, opacity=0.5, slant=-0.12)
    sk = np.clip(sk, 0, 1)
    out = np.zeros((H + ext, W, 3), np.float32)
    out[ext:] = still
    k = np.linspace(0, 1, 80, dtype=np.float32)[:, None, None]
    out[:ext] = sk[:ext]
    out[ext:ext + 80] = sk[ext:] * (1 - k) + still[:80] * k
    return out


def zenith(seed=6100, w=W + 500, h=H + 500):
    """Looking straight up: a pale well of sky at the heart of the whirl, the
    sun off to one side, cobalt in the corners."""
    sx, sy = SUN_UP[0] + 250, SUN_UP[1] + 250
    vx, vy = VP_UP[0] + 250, VP_UP[1] + 250
    xs, ys = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wob = (fbm(h, w, 240, seed, 4) - 0.5).astype(np.float32)
    r = np.sqrt((xs - vx) ** 2 + (ys - vy) ** 2) + wob * 190
    stops = (0, 200, 430, 700, 1000, 1350, 1900)
    cols = ("#cfeafc", "#a6d6f8", "#6cb4ee", "#3e88da", "#245cb8", "#173e92", "#0e2866")
    img = np.dstack([np.interp(r, stops, [hexc(c)[k] for c in cols]) for k in range(3)]).astype(np.float32)
    glow(img, sx, sy, 520, hexc("#fff2c8"), 0.70)
    glow(img, sx, sy, 170, hexc("#fffbe6"), 0.92)
    g = np.random.default_rng(seed + 1)
    n = 900
    px, py = g.uniform(0, w, n), g.uniform(0, h, n)
    a = np.arctan2(py - vy, px - vx)
    base = img[py.astype(int), px.astype(int)]
    d = br.Dabs()
    d.add(px, py, g.uniform(50, 190, n), g.uniform(7, 30, n), np.clip(base + g.normal(0, 0.016, (n, 1)), 0, 1),
          angle=a + math.pi / 2 + g.normal(0, 0.28, n), opacity=g.uniform(0.22, 0.5, n), shape=br.RAGGED, hard=0.15,
          bristle=0.65, tooth=0.16, g=g)
    d.paint(img)
    rgba = np.dstack([img, np.ones((h, w), np.float32)]).astype(np.float32)
    skylib.cirrus(rgba, seed + 2, 9, hexc("#eef8ff"), 90, 470, opacity=0.55, slant=-0.4)
    skylib.cirrus(rgba, seed + 3, 8, hexc("#d4e8ff"), 1050, 1520, opacity=0.45, slant=0.22)
    skylib.cirrus(rgba, seed + 4, 5, hexc("#fff4dc"), 300, 700, opacity=0.4, slant=-0.25)
    return np.clip(rgba[..., :3], 0, 1)


def bright_sky(seed=6200):
    """Behind the close views: clear morning, a low bank of lit cloud."""
    img = skylib.sky(H + 200, W + 200, [(0.0, "#1c50a8"), (0.45, "#4c90dc"), (0.75, "#a8d4f6"), (1.0, "#fff0d8")],
                     seed=seed, strokes=1100)
    skylib.cirrus(img, seed + 1, 14, hexc("#f0f8ff"), 60, 520, opacity=0.55, slant=-0.18)
    rgb = img[..., :3]
    hh, ww = rgb.shape[:2]
    for i, (cx, cy, wd, ht) in enumerate(((320, 1130, 760, 250), (1150, 1260, 700, 200), (1960, 1100, 800, 300),
                                          (1620, 1330, 560, 180), (760, 1340, 520, 160))):
        cl = skylib.cumulus(ww, hh, cx, cy, wd, ht, seed + 10 + i, hexc("#fffaec"), hexc("#e4ddea"), hexc("#a4b0dc"),
                            rim=hexc("#ffffff"), light=(0.7, -0.7), soft=1.6, opacity=0.97)
        rgb[:] = cl[..., :3] + rgb * (1 - cl[..., 3:4])
    glow(rgb, 1900, 80, 620, hexc("#fff0c0"), 0.5)
    return np.clip(rgb, 0, 1)


def paint():
    return dict(vista=tall_vista(), zenith=zenith(), sky=bright_sky())


# ------------------------------------------------------------------ the shot
class Shot:
    def __init__(self, p):
        self.p = p
        self.river = Swirl(5200, 6301)
        self.close = Swirl(1500, 6302)
        self.up = Swirl(3600, 6303)
        self.back = Swirl(1700, 6304)
        g = np.random.default_rng(6305)
        spots = ((60, 90), (330, 20), (-30, 520), (120, 1010), (470, 1160), (900, 1175), (1460, 1130), (1890, 1040),
                 (2050, 700), (2010, 260), (1830, -20), (760, -50), (250, 700), (1760, 1180), (40, 330))
        cols = ("crimson", "scarlet", "vermilion", "russet", "orange", "amber", "gold")
        self.frame_set, self.frame_leaves = [], []
        for i, (x, y) in enumerate(spots):
            col = cols[(i * 3 + 1) % len(cols)]
            self.frame_set.append(Leaf(630500 + i, kind="ginkgo" if col == "gold" else "maple", color=col))
            self.frame_leaves.append((x + g.normal(0, 40), y + g.normal(0, 40), g.uniform(110, 230) * (0.75 if i > 11 else 1),
                                      col, g.uniform(0, 6.28)))

    # ------------------------------------------------------- A: the updraft
    def camera_a(self, t):
        # push in and rise with it
        zoom = keys(t, ((0.0, 1.0), (0.35, 1.0), (1.5, 1.34)))
        rise = keys(t, ((0.0, 0.0), (0.4, 0.0), (1.5, 215.0, 1.5)))
        return zoom, rise

    def hero_a(self, t):
        x = keys(t, ((0.0, 1030.0), (0.5, 1030.0), (0.72, 1044.0), (1.5, 1000.0)))
        y = keys(t, ((0.0, 452.0), (0.42, 458.0), (0.50, 476.0), (0.78, 380.0, 1.3), (1.5, 430.0)))
        U = keys(t, ((0.0, 56.0), (0.5, 56.0), (0.8, 74.0), (1.5, 118.0)))
        return x, y, U

    def updraft(self, t):
        dr = int(t * FPS) // 2
        td = dr * 2 / FPS
        zoom, rise = self.camera_a(t)
        crop = S5.window(self.p["vista"], 0, 360 - rise)
        rgb = cam(crop, zoom, 1030, 452)
        hx, hy, U = self.hero_a(td)
        f = 1500.0
        Z = 17.0
        horizon = 560.0 + rise * 0.8

        def project(tt):
            x, y, z = self.river.column(tt, -22.0, 44.0, 12.5, 2.9, 2.2, 7.4, 0.29, jr=0.42)
            depth = Z + z
            return 1040 + f * x / depth, horizon - f * y / depth, depth

        def arm_path(arm):
            h = np.linspace(-22.0, 22.0, 90)
            fr = (h + 22.0) / 44.0
            r = 2.2 + 7.4 * fr ** 1.3
            th = arm * 2.0944 + h * 0.29 + t * 2.9 * (1.15 - 0.3 * fr)
            depth = Z + r * np.sin(th)
            return 1040 + f * r * np.cos(th) / depth, horizon - f * h / depth, depth

        sx, sy, depth = project(t)
        px, py, _ = project(t - 1.0 / FPS)
        size = f * 0.25 / depth * np.array([q["sz"] for q in self.river.items])
        # the column climbs out of the mist: nothing above its head yet
        front = keys(t, ((0.05, 1300.0), (0.55, 720.0), (0.95, 160.0), (1.3, -400.0)))
        shown = (sy > front + 90 * np.sin(self.river.u * 40.0)) & (depth > 4.5)
        order = np.argsort(-depth)
        order = order[shown[order]]
        light = np.clip(1.16 - (depth - 12) * 0.022, 0.74, 1.18)
        fog = np.clip((depth - 17) / 18.0, 0, 0.55)
        smear = (sx - px, sy - py)
        far_ = order[depth[order] >= Z]
        near_ = order[depth[order] < Z]
        if front < 1200:
            self.river.ribbons(rgb, arm_path, clip=front, alpha=0.40, seed=6331)
        cel = Cel(0, 0, W, H, ss=1)
        self.river.draw(cel, t, sx, sy, size, depth, far_, light, haze=hexc("#c8c8ee"), fog=fog)
        over(rgb, cel.rgba())
        if 0.3 < t < 1.2:
            wind_lines(rgb, t - 0.3, 6311, n=30, region=(500, 500, 1900, 1300), direction=(0.14, -1.0), speed=2400,
                       alpha=0.65, length=(220, 560))
        # lifted: first a jolt, then it rides
        pitch = keys(td, ((0.42, 54.0), (0.62, 66.0), (1.1, 50.0)))
        roll = keys(td, ((0.42, -3.0), (0.66, 12.0), (1.0, -9.0), (1.5, 4.0)))
        hy_ = keys(td, ((0.5, 7.0), (0.68, -55.0), (0.95, 40.0), (1.2, 128.0)))
        surprised = 0.5 < td < 0.9
        face = Face(mouth="o" if surprised else ("open" if td > 0.9 else "o"), gape=0.36, ear_flat=0.35,
                    wind=(0.1, 0.7 if td > 0.45 else 0.0), glint=1.35, blush=0.55)
        V = view_matrix(face="behind", pitch=R(pitch), roll=R(roll))
        bill = keys(td, ((0.42, 0.46), (0.55, 0.9), (0.75, 0.62), (1.5, 0.6)))
        cel, a = render_glide((hx, hy), U, V, SKY_GLIDE, light=(0.7, 0.6), head_pitch=R(12), head_yaw=R(hy_), face=face,
                              tail_len=0.66, billow=bill, drawing=dr, seed=dr % 3, flutter=1.4 if td > 0.45 else 0.0,
                              tail_swing=0.4 * math.sin(td * 9) if td > 0.45 else 0.0, spread=1.0)
        rgba = cel.rgba()
        rim(rgba, (-0.6, 0.8), hexc("#4a3c78"), width=U * 0.2, strength=0.5, soft=1.0)
        rim(rgba, (0.8, -0.6), hexc("#ffe2a8"), width=max(2.0, U * 0.08), strength=0.95, soft=0.7)
        over(rgb, rgba, cel.x0, cel.y0)
        cel = Cel(0, 0, W, H, ss=1)
        self.river.draw(cel, t, sx, sy, size, depth, near_, light, keep=(hx, hy + U * 0.2, U * 2.4), smear=smear)
        over(rgb, cel.rgba())
        return rgb

    # ---------------------------------------------- B: riding up the middle
    def riding(self, t):
        u = t - CLOSE
        dr = int(t * FPS) // 2
        rgb = S5.window(self.p["sky"], 100 - 40 * u, 200 - 150 * u)
        f = 1300.0
        Z = 13.0

        def project(tt):
            x, y, z = self.close.column(tt, -14.0, 28.0, 13.0, 3.2, 4.4, 3.6, 0.30, jr=0.55)
            depth = Z + z
            return 1024 + f * x / depth, 620 - f * y / depth, depth

        def arm_path(arm):
            h = np.linspace(-14.0, 14.0, 70)
            fr = (h + 14.0) / 28.0
            r = 4.4 + 3.6 * fr ** 1.3
            th = arm * 2.0944 + h * 0.30 + t * 3.2 * (1.15 - 0.3 * fr)
            depth = Z + r * np.sin(th)
            return 1024 + f * r * np.cos(th) / depth, 620 - f * h / depth, depth

        sx, sy, depth = project(t)
        px, py, _ = project(t - 1.0 / FPS)
        size = f * 0.27 / depth * np.array([q["sz"] for q in self.close.items])
        order = np.argsort(-depth)
        order = order[depth[order] > 3.4]
        light = np.clip(1.14 - (depth - 10) * 0.03, 0.78, 1.18)
        fog = np.clip((depth - 12) / 14.0, 0, 0.5)
        far_ = order[depth[order] >= 9.5]
        near_ = order[depth[order] < 9.5]
        self.close.ribbons(rgb, arm_path, alpha=0.24, width=0.7, seed=6332)
        cel = Cel(0, 0, W, H, ss=1)
        self.close.draw(cel, t, sx, sy, size, depth, far_, light, haze=hexc("#bcd4f6"), fog=fog)
        far_layer = cel.rgba()
        far_layer = cv2.GaussianBlur(far_layer, (0, 0), 1.6)
        over(rgb, far_layer)
        wind_lines(rgb, 0.1 + u * 0.4, 6321, n=26, region=(0, 200, 2000, 1500), direction=(0.1, -1.0), speed=2600,
                   alpha=0.45, length=(220, 600))
        # eyes shut with joy, then wide to take it all in
        joy = u < 0.62
        flap = 0.16 * math.sin(dr * 2.3)
        face = Face(open=0.0 if joy else 1.0, shut="happy", style="normal", mouth="open", gape=0.55 if joy else 0.4,
                    ear_flat=0.2, ear_l=flap, ear_r=-flap, wind=(0.1, 0.55 + 0.18 * (dr % 3)), glint=1.5, reflect=0.95,
                    blush=0.75, gaze=(0.0, 0.2))
        U = 245.0 + 20.0 * ease(u, -0.1, 1.3, 1.4)
        bob = 18.0 * math.sin(u * 5.2)
        roll = keys(u, ((0.0, -14.0), (0.65, 6.0), (1.25, 16.0)))
        V = view_matrix(face="front", pitch=R(20.0), roll=R(roll), yaw=R(keys(u, ((0.0, 14.0), (1.25, -12.0)))))
        cel, a = render_glide((1024 - 30 * u, 470 - 50 * u + bob), U, V, SUNRISE, light=(0.65, 0.7), seed=dr % 3,
                              head_pitch=R(-4.0 if joy else -10.0), head_roll=R(8.0 if joy else 0.0), face=face,
                              spread=1.0, billow=0.5, flutter=1.4, drawing=dr, tail_len=0.7, persp=9.0, lw=4.4,
                              reach=4.4, tail_lift=0.25, tail_swing=0.35 * math.sin(u * 7.0))
        rgba = cel.rgba()
        S5.sunlit(rgba, U * 0.6)
        S5.fur_flicks(rgba, (0.1, -1.0), 50, 52.0, seed_of("ride", dr), 3.4)
        over(rgb, rgba, cel.x0, cel.y0)
        cel = Cel(0, 0, W, H, ss=1)
        self.close.draw(cel, t, sx, sy, size, depth, near_, light, keep=(1024 - 30 * u, 580 - 50 * u, 430),
                        smear=(sx - px, sy - py))
        over(rgb, cel.rgba())
        return rgb

    # ---------------------------------------------- C: straight up
    def framing(self, t):
        """Big soft leaves close to the lens round the edges: we are inside it."""
        u = t - LOOKUP
        cel = Cel(0, 0, W, H, ss=1)
        for i, (x, y, s, col, rz) in enumerate(self.frame_leaves):
            dx, dy = x - VP_UP[0], y - VP_UP[1]
            k = 1.0 + 0.055 * u * (1.0 + 0.4 * (i % 3))
            ang = 0.10 * u
            ca, sa = math.cos(ang), math.sin(ang)
            px, py = VP_UP[0] + (dx * ca - dy * sa) * k, VP_UP[1] + (dx * sa + dy * ca) * k
            Rm = rot3(0.35 + 0.5 * math.sin(u * 2.2 + i * 1.7), 0.5 * math.sin(u * 1.7 + i), rz + u * 0.6 * (-1) ** i)
            draw_leaf(cel.ctx, self.frame_set[i], px, py, s * (1 + 0.1 * u), Rm, light=0.74, backlit=0.55)
        return cv2.GaussianBlur(cel.rgba(), (0, 0), 6.0)

    def straight_up(self, t):
        u = t - LOOKUP
        dr = int(t * FPS) // 2
        spin_ = -0.11 * u
        rgb = cam(self.p["zenith"], 1.0 + 0.025 * u, SUN_UP[0] + 250, SUN_UP[1] + 250, angle=spin_ * 0.35)
        f = 1150.0
        vp = VP_UP

        def project(tt):
            x, y, z = self.up.tunnel(tt, 4.4, 44.0, 6.0, 1.15, 6.5, 0.125, jr=0.85)
            return vp[0] + f * x / z, vp[1] + f * y / z, z

        def arm_path(arm):
            z = np.linspace(6.5, 44.0, 90)
            rho = 6.5 + 0.9 * np.sin(z * 0.19 + arm)
            th = arm * 2.0944 + z * 0.125 + t * 1.15
            return vp[0] + f * rho * np.cos(th) / z, vp[1] + f * rho * np.sin(th) / z, z

        sx, sy, depth = project(t)
        px, py, _ = project(t - 1.0 / FPS)
        sz = np.array([q["sz"] for q in self.up.items])
        size = f * 0.44 / depth * sz
        order = np.argsort(-depth)
        order = order[depth[order] > 6.2]
        # leaves against the sun blaze like panes of stained glass
        d_sun = np.hypot(sx - SUN_UP[0], sy - SUN_UP[1])
        light = np.clip(1.24 - d_sun / 2300.0 - (depth < 9) * 0.14, 0.72, 1.24)
        fog = np.clip((depth - 18) / 34.0, 0, 0.68)
        far_ = order[depth[order] >= 19.0]
        mid_ = order[(depth[order] < 19.0) & (depth[order] >= 11.0)]
        near_ = order[depth[order] < 11.0]

        # the sun itself, behind everything that flies
        glow(rgb, SUN_UP[0], SUN_UP[1], 76, hexc("#ffffff"), 1.0)
        self.up.ribbons(rgb, arm_path, alpha=0.22, width=0.55, seed=6333)
        cel = Cel(0, 0, W, H, ss=1)
        self.up.draw(cel, t, sx, sy, size, depth, far_, light, haze=hexc("#cfe6ff"), fog=fog, backlit=1.0)
        far_layer = cel.rgba()
        cel = Cel(0, 0, W, H, ss=1)
        self.up.draw(cel, t, sx, sy, size, depth, mid_, light, haze=hexc("#cfe6ff"), fog=fog * 0.5, backlit=1.0)
        mid_layer = cel.rgba()

        hx = VP_UP[0] - 40 + 40 * math.sin(u * 2.1)
        hy = VP_UP[1] + 70 - 120 * ease(u, 0.0, 2.15, 1.4) + 16 * math.sin(u * 3.3)
        U = 70.0 + 30.0 * ease(u, 0.0, 2.15, 1.5)
        cel = Cel(0, 0, W, H, ss=1)
        self.up.draw(cel, t, sx, sy, size, depth, near_, light, keep=(hx, hy, U * 3.1), smear=(sx - px, sy - py),
                     backlit=0.8)
        near_layer = cel.rgba()

        # how much of the sun the passing leaves leave open
        cover = 1 - (1 - far_layer[..., 3] * 0.8) * (1 - mid_layer[..., 3]) * (1 - near_layer[..., 3])
        x0, y0 = int(SUN_UP[0]) - 60, int(SUN_UP[1]) - 60
        yy, xx = np.mgrid[0:121, 0:121]
        disc = (xx - 60) ** 2 + (yy - 60) ** 2 < 58 ** 2
        open_ = float(1.0 - cover[y0:y0 + 121, x0:x0 + 121][disc].mean())
        flash = np.clip((open_ - 0.22) / 0.6, 0, 1) ** 1.2

        over(rgb, far_layer)
        over(rgb, mid_layer)
        # light spilling through the gaps in long shafts
        self.sun_shafts(rgb, cover, SUN_UP)

        pal = BACKLIT.blend(SILHOUETTE, 1.0)
        face = Face(mouth="open", gape=0.28, ear_flat=0.25, glint=1.35, wind=(0.1, 0.3), blush=0.0)
        V = view_matrix(face="below", pitch=R(-8.0), roll=R(-18.0 + 30.0 * ease(u, 0.0, 2.15, 1.3)))
        cel, a = render_glide((hx, hy), U, V, pal, light=(0.0, 1.0), seed=dr % 3, head_pitch=R(-62.0),
                              head_yaw=R(10.0 * math.sin(u * 1.7)), face=face, spread=1.0, billow=0.5, flutter=0.9,
                              drawing=dr, tail_len=0.78, tail_swing=0.35 * math.sin(u * 4.0), persp=9.0)
        rgba = cel.rgba()
        self.through_skin(rgba, cel, a, (hx, hy), U)
        for direction in ((1.0, -0.6), (0.2, -1.0)):
            rim(rgba, direction, hexc("#ffe9a8"), width=max(3.0, U * 0.06), strength=0.95, soft=0.6)
        rim(rgba, (-1.0, 0.1), hexc("#ffc890"), width=max(2.0, U * 0.035), strength=0.7, soft=0.6)
        over(rgb, rgba, cel.x0, cel.y0)
        over(rgb, near_layer)
        over(rgb, self.framing(t))

        # flare: rays drawn only as strong as the gap is wide
        if flash > 0.02:
            glow(rgb, SUN_UP[0], SUN_UP[1], 90 + 190 * flash, hexc("#fff6cc"), 0.25 + 0.55 * flash)
            ray = Cel(0, 0, W, H, ss=1)
            g = np.random.default_rng(seed_of("flare", dr))
            for k in range(14):
                ang = k * 0.4488 + u * 0.35 + g.normal(0, 0.06)
                ln = (130 + 430 * flash) * g.uniform(0.35, 1.0) * (1.5 if k % 7 == 0 else 1.0)
                d_ = np.array((math.cos(ang), math.sin(ang)))
                p0 = np.array(SUN_UP)
                ray.stroke_var(np.linspace(p0 + d_ * 20, p0 + d_ * ln, 8), np.linspace(8.0 * flash + 1.2, 0.2, 8),
                               hexc("#fffbe4"), 0.30 + 0.45 * flash)
            glint(ray, SUN_UP[0], SUN_UP[1], 40 + 170 * flash, ang=0.15 + u * 0.2, color=hexc("#ffffff"), alpha=flash)
            over(rgb, ray.rgba())
            for frac, rad, col, al_ in ((0.55, 40, "#ffd8a0", 0.17), (1.35, 70, "#b8f0d8", 0.12),
                                        (1.85, 28, "#ffc0d8", 0.16)):
                q = (SUN_UP[0] + (W / 2 - SUN_UP[0]) * frac * 1.5, SUN_UP[1] + (H / 2 - SUN_UP[1]) * frac * 1.5)
                ghost = Cel(q[0] - rad - 4, q[1] - rad - 4, rad * 2 + 8, rad * 2 + 8, ss=2)
                ang = np.arange(6) * math.pi / 3 + 0.2
                ghost.fill(np.stack([q[0] + np.cos(ang) * rad, q[1] + np.sin(ang) * rad], 1), hexc(col), al_ * flash)
                over(rgb, ghost.rgba(), ghost.x0, ghost.y0)
        return rgb

    @staticmethod
    def through_skin(rgba, cel, a, centre, U):
        """The sun through the membrane: hottest where the skin is thinnest,
        with the fine vessels showing."""
        al = rgba[..., 3]
        col = rgba[..., :3] / np.maximum(al[..., None], 1e-4)
        d1 = np.linalg.norm(col - SILHOUETTE.memb_under, axis=-1)
        d2 = np.linalg.norm(col - SILHOUETTE.memb_under_sh, axis=-1)
        skin = ((np.minimum(d1, d2) < 0.09) & (al > 0.7)).astype(np.float32)
        if skin.sum() < 50:
            return
        h, w = al.shape
        ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
        c = np.array((centre[0] - cel.x0, centre[1] - cel.y0), np.float32)
        d = np.hypot(xs - c[0], ys - c[1]) / (U * 2.2)
        # darker by the body, then amber, then pale gold toward the open edge
        inner = np.clip((0.62 - d) / 0.4, 0, 1)[..., None]
        outer = np.clip((d - 0.55) / 0.45, 0, 1)[..., None]
        out = col + (hexc("#a4404c") - col) * inner * 0.62
        out = out + (hexc("#ffd878") - out) * outer * 0.60
        veins = Cel(0, 0, w, h, ss=2)
        for side in (-1, 1):
            wr = a.get("wrist_%d" % side)
            if wr is None:
                continue
            wr = np.array(wr) - (cel.x0, cel.y0)
            root = c + (side * U * 0.35, 0)
            span = wr - root
            g = np.random.default_rng(6350 + side)
            for k in range(6):
                end = root + np.array((side * U * g.uniform(1.0, 1.7), U * (-1.0 + 0.42 * k + g.normal(0, 0.1))))
                start = root + np.array((0.0, U * (-0.45 + 0.2 * k)))
                mid = (start + end) / 2 + (g.normal(0, U * 0.08), g.normal(0, U * 0.12))
                pts = catmull(np.array([start, mid, end]), False, 10)
                veins.stroke_var(pts, np.linspace(max(1.2, U * 0.022), 0.4, len(pts)), hexc("#9c3840"), 0.55)
        v = veins.rgba()
        out = out * (1 - v[..., 3:4]) + v[..., :3]
        mott = (fbm(h, w, max(8, int(U * 0.35)), 6351, 3) - 0.5).astype(np.float32)
        out = np.clip(out + mott[..., None] * 0.12, 0, 1)
        rgba[..., :3] = np.where(skin[..., None] > 0, out * al[..., None], rgba[..., :3])

    @staticmethod
    def sun_shafts(rgb, cover, sun, reach=300.0):
        """Zoom the open sky round the sun outwards: every gap between leaves
        throws its own beam."""
        small = cv2.resize(1.0 - cover, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
        ys, xs = np.mgrid[0:H // 4, 0:W // 4].astype(np.float32)
        d = np.hypot(xs - sun[0] / 4, ys - sun[1] / 4)
        src = small * np.clip(1.0 - d / (reach / 4), 0, 1).astype(np.float32)
        acc = np.zeros_like(src)
        total = 0.0
        for k, s in enumerate(np.linspace(1.0, 2.6, 22)):
            M = np.float32([[s, 0, (1 - s) * sun[0] / 4], [0, s, (1 - s) * sun[1] / 4]])
            wgt = 1.0 - k / 26.0
            acc += cv2.warpAffine(src, M, (W // 4, H // 4), flags=cv2.INTER_LINEAR) * wgt
            total += wgt
        acc = np.clip(acc / total * 1.7, 0, 1)
        acc = cv2.resize(acc, (W, H), interpolation=cv2.INTER_CUBIC)
        light_ = np.clip(acc, 0, 1)[..., None] * hexc("#fff0c0").astype(np.float32) * 0.62
        rgb[...] = 1.0 - (1.0 - rgb) * (1.0 - light_)

    # ---------------------------------------------- D: the feather
    def feather(self, t):
        u = t - FEATHER
        c = CATCH - FEATHER
        dr = int(t * FPS) // 2
        td = dr * 2 / FPS - FEATHER
        bg = S5.window(self.p["sky"], 100 + 30 * math.sin(u), 90 - 20 * u)
        f = 1200.0
        Z = 12.0

        def project(tt):
            x, y, z = self.back.column(tt, -13.0, 26.0, 9.0, 2.2, 5.0, 4.0, 0.24, jr=0.9)
            depth = Z + z
            return 1024 + f * x / depth, 600 - f * y / depth, depth

        sx, sy, depth = project(t)
        px, py, _ = project(t - 1.0 / FPS)
        size = f * 0.25 / depth * np.array([q["sz"] for q in self.back.items])
        order = np.argsort(-depth)
        order = order[depth[order] > 4.0]

        def arm_path(arm):
            h = np.linspace(-13.0, 13.0, 70)
            fr = (h + 13.0) / 26.0
            r = 5.0 + 4.0 * fr ** 1.3
            th = arm * 2.0944 + h * 0.24 + t * 2.2 * (1.15 - 0.3 * fr)
            dp = Z + r * np.sin(th)
            return 1024 + f * r * np.cos(th) / dp, 600 - f * h / dp, dp

        self.back.ribbons(bg, arm_path, alpha=0.20, width=0.55, seed=6334)
        light = np.clip(1.12 - (depth - 10) * 0.03, 0.78, 1.16)
        far_ = order[depth[order] >= 9.0]
        near_ = order[depth[order] < 6.4]
        cel = Cel(0, 0, W, H, ss=1)
        self.back.draw(cel, t, sx, sy, size, depth, far_, light, haze=hexc("#bcd4f6"),
                       fog=np.clip((depth - 11) / 14.0, 0, 0.5))
        over(bg, cv2.GaussianBlur(cel.rgba(), (0, 0), 3.4))
        rgb = bg
        # the squirrel, eyes on the prize
        caught = td >= c - 1e-6
        U = 232.0
        lunge = keys(td, ((0.45, 0.0), (0.78, -26.0), (c - 0.04, 46.0, 1.3), (c + 0.14, 8.0), (2.1, 0.0)))
        centre = (850 + lunge * 1.2 + 14 * math.sin(td * 2.4), 500 - 0.3 * lunge + 10 * math.sin(td * 4.1))
        if not caught:
            face = Face(mouth="o" if td < 0.62 else "open", gape=0.2 if td < 0.62 else 0.7, brow="firm", ear_flat=0.2,
                        glint=1.5, reflect=0.9, gaze=(0.55, 0.28) if td < 0.8 else (0.3, 0.05), wind=(-0.25, 0.5),
                        blush=0.5)
        elif td < c + 0.34:
            face = Face(mouth="none", brow="firm", ear_flat=0.35, glint=1.6, reflect=0.9, gaze=(0.1, 0.0),
                        wind=(-0.25, 0.5), blush=0.6, puff=0.12)
        else:
            face = Face(open=0.0, shut="happy", mouth="none", ear_flat=0.1, wind=(-0.25, 0.45 + 0.15 * (dr % 3)),
                        blush=0.8, puff=0.18)
        yaw = keys(td, ((0.0, -24.0), (0.7, -26.0), (c, -14.0), (c + 0.4, -6.0)))
        roll = keys(td, ((0.0, -8.0), (0.7, -13.0), (c, 7.0), (c + 0.5, -4.0), (2.1, -7.0)))
        V = view_matrix(face="front", pitch=R(18.0), roll=R(roll), yaw=R(yaw))
        cel, a = render_glide(centre, U, V, SUNRISE, light=(0.65, 0.7), seed=dr % 3,
                              head_pitch=R(keys(td, ((0.5, -8.0), (c, 2.0), (c + 0.4, -6.0)))),
                              head_yaw=R(keys(td, ((0.0, 18.0), (c - 0.2, 8.0), (c + 0.4, 2.0)))), face=face, spread=1.0,
                              billow=0.5, flutter=1.2, drawing=dr, tail_len=0.7, persp=9.0, lw=4.2, reach=4.4,
                              tail_lift=0.25, tail_swing=0.4 * math.sin(td * 5.0))
        rgba = cel.rgba()
        S5.sunlit(rgba, U * 0.6)
        S5.fur_flicks(rgba, (-0.4, -1.0), 44, 48.0, seed_of("feather", dr), 3.2)
        mouth = np.array(a.get("mouth", a.get("head")), np.float64)
        nose = np.array(a.get("nose", mouth - (0, U * 0.12)), np.float64)
        # the feather swings in on the swirl and is taken
        path = catmull(np.array([(2260, 40), (1750, 300), (1440, 150), (1250, 380), (1300, 640), (1120, 660)],
                                np.float64), False, 40)
        k = ease(u, 0.0, c, 1.25)
        k = min(1.0, max(0.0, u / c)) ** 1.25
        q = path[int(k * (len(path) - 1))]
        hold_angle = R(-12.0)
        length = 500.0
        hold_at = bite.centre_of(mouth, U, hold_angle, length)
        if caught:
            quiver = math.exp(-(td - c) * 5.0) * math.sin((td - c) * 38.0)
            fa = hold_angle + 0.30 * quiver
            fp = bite.centre_of(mouth, U, fa, length)
            turn = 0.25 * quiver
            bend = 0.14 + 0.10 * quiver
        else:
            blend = smoothstep(0.68, 1.0, u / c)
            fp = q * (1 - blend) + hold_at * blend
            spin_a = -2.3 + 6.9 * (u / c) ** 0.8
            fa = spin_a * (1 - blend) + (hold_angle + 2 * math.pi * round((spin_a - hold_angle) / (2 * math.pi))) * blend
            turn = (u * 6.0) % (2 * math.pi) * (1 - blend)
            bend = 0.12
        fr, fx0, fy0 = bite.feather_cel(fp, length, fa, turn=turn, bend=bend, lw=3.4)
        over(rgb, rgba, cel.x0, cel.y0)
        if caught:
            bite.mouth_dark(rgb, mouth, U)
        if not caught:
            for kk, al_ in ((2, 0.16), (1, 0.30)):
                if k < 0.9:
                    q2 = path[int(max(0.0, k - 0.025 * kk) * (len(path) - 1))]
                    over(rgb, fr, fx0 + int(q2[0] - q[0]), fy0 + int(q2[1] - q[1]), al_)
        over(rgb, fr, fx0, fy0)
        if caught:
            bite.teeth(rgb, mouth, U)
            if td < c + 0.12:
                speed_lines(rgb, (mouth[0], mouth[1]), None, seed_of("catch", dr), n=46, length=(90, 300),
                            width=(2.0, 9.0), color="#fffdf2", alpha=0.85, clear=300.0)
        cel = Cel(0, 0, W, H, ss=1)
        self.back.draw(cel, t, sx, sy, size, depth, near_, light, keep=(1080, 640, 520), smear=(sx - px, sy - py))
        over(rgb, cel.rgba())
        wind_lines(rgb, 0.1 + (u % 0.9) * 0.6, 6341, n=14, region=(0, 100, 2000, 1200), direction=(-0.2, -1.0),
                   speed=2000, alpha=0.4, length=(200, 480))
        z = 1.0 + 0.05 * ease(u, c - 0.1, 2.1, 1.4) + (0.025 if c <= td < c + 0.1 else 0.0)
        return cam(rgb, z, 940, 560)

    def frame(self, t):
        if t < CLOSE:
            return self.updraft(t)
        if t < LOOKUP:
            return self.riding(t)
        if t < FEATHER:
            return self.straight_up(t)
        return self.feather(t)
