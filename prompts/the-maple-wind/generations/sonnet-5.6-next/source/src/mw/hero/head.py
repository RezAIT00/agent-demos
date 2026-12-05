"""The head, built like an animator's construction drawing: a few ellipsoids
give a silhouette that stays on-model from any angle; eyes, ears, nose, mouth
and markings sit on them in 3-D and are then inked flat."""
import math
from dataclasses import dataclass, field

import cv2
import numpy as np

from ..cel import add_tufts, curve, ellipse_pts, fill_rings, mask_polys, mask_rings
from ..core import noise1


@dataclass
class Face:
    open: float = 1.0            # eyelid: 1 open .. 0 shut
    open_r: float = None         # independent right eye
    style: str = "normal"        # normal | wide | happy
    shut: str = "sleep"          # shape of a closed eye: sleep | happy | squeeze
    gaze: tuple = (0.0, 0.0)     # x right, y up
    brow: str = ""               # '' | worry | firm | up
    mouth: str = "omega"         # omega | smile | open | o | tiny | wavy | none
    gape: float = 0.5
    ear_flat: float = 0.0
    ear_l: float = 0.0           # flick angles
    ear_r: float = 0.0
    wind: tuple = (0.0, 0.0)     # pushes whiskers and cowlick (screen units)
    twitch: float = 0.0
    glint: float = 1.0
    reflect: float = 0.55
    puff: float = 0.0            # fluffed-up cheeks
    blush: float = 0.35


PRIMS = [  # centre, radii (head units: half-width of skull ~ 1)
    ((0.0, 0.10, -0.02), (0.99, 0.83, 0.90)),
    ((-0.42, -0.25, 0.14), (0.64, 0.45, 0.60)),
    ((0.42, -0.25, 0.14), (0.64, 0.45, 0.60)),
    ((0.0, -0.27, 0.69), (0.39, 0.28, 0.44)),
]


def rotation(yaw, pitch, roll):
    cy, sy = math.cos(yaw), math.sin(yaw)
    cp, sp = math.cos(-pitch), math.sin(-pitch)
    cr, sr = math.cos(roll), math.sin(roll)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


class Head:
    def __init__(self, cx, cy, U, yaw=0.0, pitch=0.0, roll=0.0, face=None, R=None):
        self.cx, self.cy, self.U = cx, cy, U
        if R is None:
            self.R = rotation(yaw, pitch, roll)
        else:
            self.R = np.asarray(R, np.float64)
            yaw = math.atan2(self.R[0, 2], self.R[2, 2])
        self.yaw, self.pitch, self.roll = yaw, pitch, roll
        self.face = face or Face()

    # ---------------------------------------------------------- geometry
    def project(self, pts):
        P = np.atleast_2d(np.asarray(pts, np.float64))
        w = P @ self.R.T
        persp = 1.0 + 0.05 * w[:, 2]
        x = self.cx + w[:, 0] * self.U * persp
        y = self.cy - w[:, 1] * self.U * persp
        return np.stack([x, y], axis=1), w[:, 2]

    def pt(self, p):
        q, _ = self.project([p])
        return q[0]

    def surface_z(self, x, y):
        best = -9.0
        for (c, r) in PRIMS:
            d = 1 - ((x - c[0]) / r[0]) ** 2 - ((y - c[1]) / r[1]) ** 2
            if d > 0:
                best = max(best, c[2] + r[2] * math.sqrt(d))
        return best if best > -9 else 0.3

    def on_face(self, pts2d, lift=0.012):
        return np.array([[x, y, self.surface_z(x, y) + lift] for x, y in pts2d])

    def _raster(self, light):
        """Silhouette, markings and cel shadow computed on a construction grid."""
        U = self.U
        G = min(max(U * 1.4, 60.0), 230.0)          # grid pixels per head unit
        ext = 1.45
        n = int(2 * ext * G)
        xs = (np.arange(n) + 0.5) / G - ext
        X, Yd = np.meshgrid(xs, xs)
        Y = -Yd
        Rt = self.R.T
        a = Rt[:, 2]
        o0 = np.stack([X * Rt[k, 0] + Y * Rt[k, 1] for k in range(3)], axis=-1)
        best = np.full((n, n), -1e9)
        which = np.full((n, n), -1, np.int8)
        puff = self.face.puff
        prims = [(np.array(c), np.array(r) * (1 + puff * (0.1 if i in (1, 2) else 0.05)))
                 for i, (c, r) in enumerate(PRIMS)]
        for i, (c, r) in enumerate(prims):
            q = (o0 - c) / r
            d = a / r
            A = float(d @ d)
            B = 2 * (q @ d)
            C = np.sum(q * q, axis=-1) - 1
            disc = B * B - 4 * A * C
            hit = disc > 0
            s = np.where(hit, (-B + np.sqrt(np.maximum(disc, 0))) / (2 * A), -1e9)
            upd = s > best
            best = np.where(upd, s, best)
            which = np.where(upd, i, which)
        mask = (which >= 0).astype(np.float32)
        mask = (cv2.GaussianBlur(mask, (0, 0), 0.055 * G) > 0.5)
        # local hit points and normals
        s = np.where(which >= 0, best, 0.0)
        p = o0 + s[..., None] * a
        nrm = np.zeros((n, n, 3))
        for i, (c, r) in enumerate(prims):
            sel = which == i
            nrm[sel] = (p[sel] - c) / (r * r)
        nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True) + 1e-9
        wn = nrm @ self.R.T
        L = np.array([light[0], light[1], 1.15])
        L = L / np.linalg.norm(L)
        lit = (wn @ L).astype(np.float32)
        lit = np.where(which >= 0, lit, -0.4).astype(np.float32)
        lit = cv2.GaussianBlur(lit, (0, 0), 0.12 * G)
        # markings in head-local coordinates (smoothed hit points)
        pl = cv2.GaussianBlur(p.astype(np.float32), (0, 0), 0.02 * G)
        px, py, pz = pl[..., 0], pl[..., 1], pl[..., 2]
        ax = np.abs(px)
        yb = np.interp(ax, [0.0, 0.12, 0.24, 0.40, 0.58, 0.76, 0.92, 1.2],
                       [-0.10, -0.17, -0.31, -0.40, -0.33, -0.16, -0.06, -0.02])
        wob = 0.018 * np.sin(px * 23.0) + 0.012 * np.sin(px * 51.0 + 1.3)
        white = (((py < yb + wob) & (pz > -0.28)) | (py < -0.46 + wob)) & (which >= 0)
        # locks of fur beyond the construction silhouette keep their local colour
        k = max(3, int(0.28 * G)) | 1
        grown = cv2.dilate(white.astype(np.uint8), np.ones((k, k), np.uint8)) > 0
        low = np.arange(n)[:, None] > (ext + 0.12) * G
        white = white | (grown & (which < 0) & low)
        return mask, white, lit, p, G, ext

    # ---------------------------------------------------------- drawing
    def draw(self, cel, pal, light=(-0.45, 0.75), lw=3.0, seed=0, part="all",
             clip=None, whiskers=True):
        f = self.face
        U = self.U
        mask, white, lit, plocal, G, ext = self._raster(light)
        scale = U / G
        off = (self.cx - ext * U, self.cy - ext * U)
        outline = mask_polys(mask, offset=off, scale=scale, sigma=0.018 * G + 0.5)
        if not outline:
            return {}
        outline = outline[0]
        # cheek and chin fluff
        tufts = []
        for sx in (-1, 1):
            for (x, y, z, ln, base, sl) in ((1.02, -0.20, 0.02, 0.13, 0.20, 0.5),
                                           (0.98, -0.37, 0.10, 0.20, 0.22, 0.75),
                                           (0.82, -0.55, 0.18, 0.16, 0.20, 0.9),
                                           (0.56, -0.66, 0.28, 0.08, 0.14, 0.9)):
                q, z2 = self.project([(sx * x, y, z)])
                side_view = 1.0 - 0.45 * abs(math.sin(self.yaw)) * (1.0 if y < -0.45 else 0.3)
                tufts.append((q[0], ln * U * side_view * (1 + 0.5 * f.puff), base * U,
                              sl * sx * (1 if self.R[2, 2] >= 0 else -1) * 0.8))
        outline = add_tufts(outline, tufts, step=max(1.0, U / 110.0))
        ears_behind, ears_front = [], []
        for side in (-1, 1):
            e = self._ear(side, outline)
            (ears_front if e["depth"] > 0.36 else ears_behind).append(e)
        for e in ears_behind:
            self._draw_ear(cel, pal, e, lw, light)

        cel.fill(outline, pal.fur)
        with cel.clip(outline):
            sh = (lit < 0.03) & mask
            fill_rings(cel, mask_rings(white, off, scale, 1.8), pal.belly)
            fill_rings(cel, mask_rings(sh & ~white, off, scale, 2.2), pal.fur_sh)
            fill_rings(cel, mask_rings(sh & white, off, scale, 2.2), pal.belly_sh)
            self._highlight(cel, pal, seed)
            # little pale brow tufts
            for side in (-1, 1):
                self._brow_tuft(cel, pal, side)
            if f.blush > 0:
                for side in (-1, 1):
                    q, z = self.project(self.on_face([(side * 0.66, -0.32)]))
                    if z[0] > 0.1:
                        cel.radial(q[0, 0], q[0, 1], 0.20 * U, (0.95, 0.52, 0.52), f.blush * 0.55)
            self._eyes(cel, pal, lw)
            self._fur_strokes(cel, pal, lw, seed)
        cel.ink(outline, lw * 1.05, pal.line, closed=True, light=light, seed=seed)
        # inner contour of the muzzle when seen from the side
        if abs(self.yaw) > 0.55:
            s = 1 if self.yaw > 0 else -1
            pts = self.on_face([(-s * 0.02, -0.06), (-s * 0.26, -0.2), (-s * 0.3, -0.38)], 0.0)
            q, z = self.project(pts)
            if z.min() > 0:
                cel.line(q, lw * 0.6, pal.line, alpha=0.5)
        for e in ears_front:
            self._draw_ear(cel, pal, e, lw, light)
        self._cowlick(cel, pal, lw)
        anchors = self._nose_mouth(cel, pal, lw, outline)
        if whiskers:
            self._whiskers(cel, pal, lw)
        anchors["outline"] = outline
        anchors["top"] = self.pt((0.0, 0.92, 0.15))
        anchors["eye_l"] = self.pt((-0.47, -0.03, 0.78))
        anchors["eye_r"] = self.pt((0.47, -0.03, 0.78))
        return anchors

    def _brow_tuft(self, cel, pal, side):
        pts = [(side * 0.30, 0.425), (side * 0.38, 0.475), (side * 0.49, 0.47), (side * 0.585, 0.43),
               (side * 0.50, 0.435), (side * 0.40, 0.43)]
        q, z = self.project(self.on_face(pts, 0.0))
        if z.mean() > 0.2:
            cel.fill(curve_closed(q, 6), pal.fur_hi, 0.85)

    def _highlight(self, cel, pal, seed):
        """A broken band of light along the crown, drawn as thin locks."""
        for (x, y, dx, dy, w) in ((-0.64, 0.44, -0.08, -0.12, 0.026), (-0.50, 0.62, -0.16, -0.11, 0.036),
                                  (-0.30, 0.73, -0.20, -0.05, 0.045), (-0.14, 0.77, -0.10, -0.015, 0.022),
                                  (0.30, 0.74, 0.09, -0.03, 0.018)):
            pts = self.on_face([(x, y), (x + dx * 0.5, y + dy * 0.28 + 0.018), (x + dx, y + dy)], 0.005)
            q, z = self.project(pts)
            if z.min() > 0.1:
                c = curve(q, 10)
                cel.stroke_var(c, w * self.U * np.sin(np.linspace(0.1, math.pi - 0.1, len(c))) + 0.2, pal.fur_hi, 0.8)

    def _patch(self, cel, c, a, b, color, ang=0.0, alpha=1.0):
        t = np.linspace(0, 2 * math.pi, 28, endpoint=False)
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [(c[0] + a * math.cos(u) * ca - b * math.sin(u) * sa,
                c[1] + a * math.cos(u) * sa + b * math.sin(u) * ca) for u in t]
        q, z = self.project(self.on_face(pts, 0.0))
        if z.mean() > 0.15:
            cel.fill(q, color, alpha)

    def _fur_strokes(self, cel, pal, lw, seed):
        g = np.random.default_rng(seed % 1000 + 11)
        # a few drawn locks on forehead and cheeks
        for (x, y, dx, dy, col) in ((-0.1, 0.74, -0.05, -0.13, pal.fur_sh), (0.08, 0.76, 0.02, -0.14, pal.fur_sh),
                                    (0.02, 0.70, -0.01, -0.12, pal.fur_sh), (-0.78, -0.22, -0.14, -0.07, pal.belly_sh),
                                    (-0.72, -0.34, -0.12, -0.10, pal.belly_sh), (0.78, -0.22, 0.14, -0.07, pal.belly_sh),
                                    (0.72, -0.34, 0.12, -0.10, pal.belly_sh)):
            pts = self.on_face([(x, y), (x + dx * 0.5, y + dy * 0.45), (x + dx, y + dy)], 0.01)
            q, z = self.project(pts)
            if z.min() > 0.05:
                cel.line(q, lw * 0.55, col, taper=(0.5, 0.5))

    # ------------------------------------------------------------- eyes
    def _eye_frame(self, side):
        e = np.array([side * 0.465, -0.035, 0.755])
        n = np.array([side * 0.40, 0.0, 0.917])
        n /= np.linalg.norm(n)
        up = np.array([0.0, 1.0, 0.0])
        u = np.cross(up, n)
        u /= np.linalg.norm(u)
        v = np.cross(n, u)
        return e, u, v, n

    def _eye_pts(self, side, ts, a, b, tilt=0.09):
        e, u, v, n = self._eye_frame(side)
        c, s = math.cos(tilt * side), math.sin(tilt * side)
        pu = a * np.cos(ts)
        pv = b * np.sin(ts) * np.where(np.sin(ts) > 0, 1.0, 0.95)
        ru = pu * c - pv * s
        rv = pu * s + pv * c
        pts = e[None] + u[None] * ru[:, None] + v[None] * rv[:, None]
        pts = pts + n[None] * (0.04 - 0.30 * (ru ** 2 + rv ** 2))[:, None]
        return pts

    def _eyes(self, cel, pal, lw):
        f = self.face
        U = self.U
        for side in (-1, 1):
            e, u, v, n = self._eye_frame(side)
            facing = (self.R @ n)[2]
            if facing < 0.16:
                continue
            opening = f.open if (side < 0 or f.open_r is None) else f.open_r
            wide = f.style == "wide"
            a = 0.262 * (1.08 if wide else 1.0)
            b = 0.305 * (1.10 if wide else 1.0)
            ts = np.linspace(0, 2 * math.pi, 72, endpoint=False)
            shape, _ = self.project(self._eye_pts(side, ts, a, b))
            c = shape.mean(0)
            w2 = (shape[:, 0].max() - shape[:, 0].min()) / 2
            h2 = (shape[:, 1].max() - shape[:, 1].min()) / 2
            if opening <= 0.08:
                self._closed_eye(cel, pal, side, lw, a, b)
                continue
            ring = c + (shape - c) * 1.075
            gx, gy = f.gaze
            # lid line: how far the upper lid has come down
            top = shape[:, 1].min()
            lid_y = top + (1 - opening) * h2 * 2.0
            clip_poly = None
            if opening < 0.97:
                xs = np.linspace(c[0] - w2 * 1.5, c[0] + w2 * 1.5, 24)
                bow = ((xs - c[0]) / w2) ** 2
                ys = lid_y + bow * h2 * 0.28 - h2 * 0.10
                clip_poly = np.vstack([np.stack([xs, ys], 1),
                                       [[c[0] + w2 * 1.5, c[1] + h2 * 2], [c[0] - w2 * 1.5, c[1] + h2 * 2]]])

            # with the lid half down the light in the eye drops with it
            lid_eff = lid_y if clip_poly is not None else top
            keep = min(1.0, opening) ** 2

            def body():
                cel.fill(ring, pal.eye_rim)
                if wide:
                    cel.fill(shape, (0.94, 0.93, 0.96))
                    pr = np.array([w2 * 0.64, h2 * 0.65])
                    pc = c + (gx * w2 * 0.18, -gy * h2 * 0.18)
                    cel.dot(pc[0], pc[1], pr[0], pal.eye, ry=pr[1])
                    dc, dw, dh = pc, pr[0], pr[1]
                else:
                    mag = math.hypot(gx, gy)
                    if mag > 0.12:
                        cel.fill(shape, (0.80, 0.74, 0.76))
                        with cel.clip(shape):
                            pc = c + (gx * w2 * 0.17, -gy * h2 * 0.17)
                            cel.dot(pc[0], pc[1], w2 * 1.04, pal.eye, ry=h2 * 1.04)
                        dc = pc
                    else:
                        cel.fill(shape, pal.eye)
                        dc = c
                    dw, dh = w2, h2
                with cel.clip(shape):
                    # warm light pooled in the lower half, and the sky mirrored in it
                    cel.dot(dc[0], dc[1] + dh * 0.50, dw * 0.70, pal.eye_low, ry=dh * 0.40, alpha=0.9 * keep)
                    cel.radial(dc[0], dc[1] + dh * 0.62, dw * 0.85, pal.reflect, f.reflect * keep)
                    arc = np.linspace(0.18 * math.pi, 0.82 * math.pi, 24)
                    band = np.stack([dc[0] + np.cos(arc) * dw * 0.72, dc[1] + np.sin(arc) * dh * 0.74], 1)
                    cel.stroke_var(band, np.sin(np.linspace(0, math.pi, len(band))) * dh * 0.11,
                                   pal.reflect, f.reflect * keep)
                    # upper shade of the eyeball
                    cel.dot(c[0], lid_eff - h2 * 0.28, w2 * 1.5, (0.0, 0.0, 0.0), ry=h2 * 0.72, alpha=0.35)
                    if f.glint > 0:
                        jx = gx * w2 * 0.07
                        jy = -gy * h2 * 0.07
                        k = 0.8 if wide else 1.0
                        gy0 = c[1] - h2 * 0.36
                        if clip_poly is not None:
                            gy0 = max(gy0, lid_y + h2 * 0.24)
                            k *= 0.45 + 0.55 * min(1.0, opening)
                        cel.dot(c[0] - w2 * 0.32 + jx, gy0 + jy, w2 * 0.29 * k, pal.glint,
                                ry=h2 * 0.25 * k, ang=-0.5, alpha=f.glint)
                        cel.dot(c[0] + w2 * 0.38 + jx, c[1] + h2 * 0.34 + jy, w2 * 0.125 * k, pal.glint,
                                ry=h2 * 0.115 * k, alpha=f.glint * keep)
                        cel.dot(c[0] + w2 * 0.12 + jx, c[1] + h2 * 0.56 + jy, w2 * 0.055, pal.glint,
                                alpha=f.glint * 0.9 * keep)

            if clip_poly is not None:
                with cel.clip(clip_poly):
                    body()
            else:
                body()
            # upper lid: a heavy tapering brush line
            if opening >= 0.97:
                arc = np.linspace(math.pi * 1.02, math.pi * 1.98, 40) if False else np.linspace(math.pi * 0.97, math.pi * 0.03, 40)
                lid, _ = self.project(self._eye_pts(side, arc, a * 1.10, b * 1.10))
                wv = lw * 2.3 * (0.35 + 0.65 * np.sin(np.linspace(0.12, math.pi - 0.12, len(lid))))
                cel.stroke_var(lid, wv, pal.line)
                low, _ = self.project(self._eye_pts(side, np.linspace(math.pi * 1.28, math.pi * 1.72, 20), a * 1.12, b * 1.12))
                cel.ink(low, lw * 0.7, pal.line, taper=(0.45, 0.45))
                outer = lid[0] if side < 0 else lid[-1]
                # which end of the arc is the outer corner depends on the side
                outer = lid[np.argmax((lid[:, 0] - c[0]) * side)]
                tick = np.array([outer, outer + (side * w2 * 0.26, -h2 * 0.04)])
                cel.stroke_var(np.linspace(tick[0], tick[1], 8), np.linspace(lw * 1.5, 0.2, 8), pal.line)
            else:
                xs = np.linspace(c[0] - w2 * 1.12, c[0] + w2 * 1.12, 28)
                bow = ((xs - c[0]) / w2) ** 2
                ys = lid_y + bow * h2 * 0.28 - h2 * 0.10
                line = np.stack([xs, ys], 1)
                wv = lw * 2.2 * (0.3 + 0.7 * np.sin(np.linspace(0.15, math.pi - 0.15, len(line))))
                cel.stroke_var(line, wv, pal.line)
            if f.brow:
                self._brow(cel, pal, side, lw, a, b)
        if f.brow and f.open <= 0.08:
            for side in (-1, 1):
                if (self.R @ self._eye_frame(side)[3])[2] > 0.16:
                    self._brow(cel, pal, side, lw, 0.262, 0.305)

    def _brow(self, cel, pal, side, lw, a, b):
        f = self.face
        if f.brow == "worry":
            pts = [(side * 0.62, 0.34), (side * 0.46, 0.41), (side * 0.28, 0.48)]
        elif f.brow == "firm":
            pts = [(side * 0.66, 0.46), (side * 0.46, 0.40), (side * 0.27, 0.32)]
        else:
            pts = [(side * 0.63, 0.43), (side * 0.46, 0.52), (side * 0.30, 0.47)]
        q, z = self.project(self.on_face(pts, 0.03))
        if z.min() > 0:
            cel.line(q, lw * 1.35, pal.line, taper=(0.4, 0.4))

    def _closed_eye(self, cel, pal, side, lw, a, b):
        f = self.face
        e, u, v, n = self._eye_frame(side)

        def pts(lst):
            P = np.array([e + u * (x * a) + v * (y * b) + n * (0.04 - 0.3 * ((x * a) ** 2 + (y * b) ** 2))
                          for x, y in lst])
            return self.project(P)[0]

        if f.shut == "squeeze":
            tipx = -side * 0.35
            lst = [(side * 0.95, 0.52), (tipx, 0.0), (side * 0.95, -0.48)]
            q = pts(lst)
            for i in range(2):
                seg = np.linspace(q[i], q[i + 1], 14)
                wv = np.linspace(lw * 0.7, lw * 2.4, 14) if i == 0 else np.linspace(lw * 2.4, lw * 0.7, 14)
                cel.stroke_var(seg, wv, pal.line)
            return
        sgn = 1.0 if f.shut == "happy" else -1.0
        ts = np.linspace(-1, 1, 7)
        lst = [(t * 1.02, -0.1 + sgn * 0.42 * (1 - t * t) - (0.2 if sgn > 0 else -0.2)) for t in ts]
        q = pts(lst)
        d = curve(q, 10)
        wv = lw * 2.1 * (0.28 + 0.72 * np.sin(np.linspace(0.1, math.pi - 0.1, len(d))))
        cel.stroke_var(d, wv, pal.line)
        # two lashes at the outer corner
        o = q[0] if side < 0 else q[-1]
        for k, (dx, dy) in enumerate(((0.24, 0.10), (0.17, 0.24))):
            tip = o + (side * dx * a * self.U, dy * b * self.U * (-sgn))
            cel.stroke_var(np.linspace(o, tip, 6), np.linspace(lw * 1.0, 0.2, 6), pal.line)

    # ------------------------------------------------------------- ears
    def _ear(self, side, skull=None):
        f = self.face
        base = np.array([side * 0.66, 0.66, -0.10])
        n = np.array([side * 0.26, 0.10, 0.96])
        n /= np.linalg.norm(n)
        # an animator never lets an ear vanish edge-on: tip it toward the camera
        view = self.R.T @ np.array([0.0, 0.0, 1.0])
        d = float(n @ view)
        if abs(d) < 0.55:
            toward = view if d >= -0.05 else -view
            t_ = (0.55 - abs(d)) / 0.55
            n = n * (1 - t_ * 0.8) + toward * t_ * 0.8
            n /= np.linalg.norm(n)
        up = np.array([side * 0.50, 0.87, 0.0])
        up -= n * (up @ n)
        up /= np.linalg.norm(up)
        right = np.cross(up, n)
        flick = f.ear_l if side < 0 else f.ear_r
        fl = f.ear_flat

        def rot(vec, axis, ang):
            axis = axis / np.linalg.norm(axis)
            c, s = math.cos(ang), math.sin(ang)
            return vec * c + np.cross(axis, vec) * s + axis * (axis @ vec) * (1 - c)

        ang_out = -side * (1.12 * fl) + flick * 0.45
        up2 = rot(up, n, ang_out)
        right2 = rot(right, n, ang_out)
        up2 = rot(up2, right2, -0.75 * fl * (1 if right2[0] >= 0 else -1))
        base = base + np.array([side * 0.24 * fl, -0.27 * fl, -0.04 * fl])
        size = 1.0 + 0.04 * fl

        def to3(lst):
            return np.array([base + right2 * (x * size) + up2 * (y * size) + n * (-(x * x) * 0.5 + 0.03)
                             for x, y in lst])

        outer = [(-0.27, -0.06), (-0.30, 0.17), (-0.22, 0.36), (-0.06, 0.47), (0.10, 0.47),
                 (0.24, 0.35), (0.30, 0.16), (0.26, -0.06), (0.0, -0.16)]
        inner = [(-0.17, 0.0), (-0.19, 0.17), (-0.10, 0.31), (0.04, 0.35), (0.16, 0.26), (0.18, 0.09), (0.12, -0.02)]
        o3 = to3(outer)
        i3 = to3(inner)
        o, z = self.project(o3)
        i, _ = self.project(i3)
        # an animator's cheat: an ear always breaks the skull's outline.  Seen from
        # above or in profile it would sit in the middle of the head like a ring,
        # so it is carried up and back to the edge of the skull.
        shift = np.zeros(2)
        if skull is not None:
            ref = self.project([(0.0, 0.0, 0.0), (0.0, 0.0, 1.0)])[0]
            rel = np.asarray(skull) - ref[0]
            bearing = np.arctan2(rel[:, 1], rel[:, 0])

            def edge(vec):
                off = np.angle(np.exp(1j * (bearing - math.atan2(vec[1], vec[0]))))
                near = np.hypot(*rel[np.abs(off) < 0.2].T) if (np.abs(off) < 0.2).any() else np.hypot(*rel.T)
                return float(np.median(near))

            mid = o.mean(0) - ref[0]
            depth = edge(mid) - float(np.hypot(*mid))           # how far inside the outline
            k = min(1.0, max(0.0, (depth - 0.14 * self.U) / (0.14 * self.U)))
            if k > 0:
                back = ref[0] - ref[1]
                way = np.array((0.8 * back[0] / self.U + side * 0.10, -1.0))
                way /= np.hypot(*way)
                shift = (way * (edge(way) - 0.04 * self.U) - mid) * k
        nw = (self.R @ n)
        return dict(outer=curve_closed(o + shift), inner=curve_closed(i + shift), depth=float(z.mean()),
                    facing=float(nw[2]), side=side, base=base, up=up2, right=right2, to3=to3, shift=shift)

    def _draw_ear(self, cel, pal, e, lw, light):
        o = e["outer"]
        back = e["facing"] <= 0.12
        # the back of an ear is darker, so that it never reads as a hole
        cel.fill(o, pal.fur_dk if back else pal.fur)
        cel.crescent(o, light[0] * 0.09 * self.U, -light[1] * 0.09 * self.U, pal.fur_sh)
        if e["facing"] > 0.12:
            with cel.clip(o):
                cel.fill(e["inner"], pal.ear_in)
                cel.crescent(e["inner"], -light[0] * 0.07 * self.U, light[1] * 0.07 * self.U, pal.ear_in_sh)
                # pale hairs at the root
                for x0, x1, y1 in ((-0.12, -0.16, 0.16), (-0.03, -0.04, 0.2), (0.07, 0.11, 0.15)):
                    q, _ = self.project(e["to3"]([(x0, -0.1), ((x0 + x1) / 2, 0.04), (x1, y1)]))
                    cel.line(q + e["shift"], lw * 0.75, pal.belly, taper=(0.1, 0.7))
        cel.ink(o, lw * 1.0, pal.line, closed=True, light=light, seed=3 + e["side"])

    def _cowlick(self, cel, pal, lw):
        f = self.face
        wx, wy = f.wind
        if self.R[2, 2] < -0.2:
            # the back of the head: soft locks swept down the nape
            g = np.random.default_rng(29)
            for k in range(11):
                x0, y0 = g.uniform(-0.5, 0.5), g.uniform(-0.35, 0.55)
                p0 = np.array((self.cx, self.cy)) + np.array((x0, -y0)) * self.U
                d = np.array((x0 * 0.25 + wx * 0.3, 0.2 - wy * 0.12)) * self.U
                cel.line(np.array([p0, p0 + d * 0.5 + (g.normal(0, 0.02) * self.U, 0), p0 + d]), lw * 0.6,
                         pal.fur_sh if k % 3 else pal.fur_hi, taper=(0.5, 0.5))
            return
        for (x0, dx, ln, ph) in ((-0.06, -0.10, 0.20, 0.0), (0.04, 0.02, 0.26, 1.7), (0.13, 0.13, 0.17, 3.1)):
            base = self.pt((x0, 0.89, 0.18))
            tipb = self.pt((x0 + dx, 0.89 + ln, 0.22))
            tip = tipb + np.array([wx * 0.22, -wy * 0.12]) * self.U
            mid = (base + tip) / 2 + (tipb - base) * 0.16 + np.array([wx, -wy]) * 0.02 * self.U
            if self.R[1, 1] < 0.35:
                continue
            c = curve([base, mid, tip], 10)
            w = np.linspace(0.085 * self.U, 0.3, len(c))
            cel.stroke_var(c, w, pal.fur)
            nr = np.array([-(tip - base)[1], (tip - base)[0]])
            nr = nr / (np.linalg.norm(nr) + 1e-6)
            cel.ink(c + nr * w[:, None] * 0.5, lw * 0.7, pal.line, taper=(0.35, 0.2))
            cel.ink(c - nr * w[:, None] * 0.5, lw * 0.6, pal.line, taper=(0.35, 0.2))

    # ------------------------------------------------------ nose, mouth
    def _nose_mouth(self, cel, pal, lw, outline):
        f = self.face
        U = self.U
        anchors = {}
        nz = self.R @ np.array([0, 0, 1.0])
        if nz[2] < -0.15:
            return anchors
        nose2 = [(-0.082, -0.172), (-0.045, -0.145), (0.0, -0.150), (0.045, -0.145), (0.082, -0.172),
                 (0.035, -0.225), (0.0, -0.240), (-0.035, -0.225)]
        q, _ = self.project(self.on_face(nose2, 0.035))
        nose = curve_closed(q, 8)

        mo = self.on_face([(0.0, -0.385)], 0.02)
        anchors["mouth"] = self.project(mo)[0][0]
        if f.mouth == "open":
            g = f.gape
            top = [(-0.17, -0.31), (-0.08, -0.285), (0.0, -0.30), (0.08, -0.285), (0.17, -0.31)]
            bot = [(0.135, -0.33 - 0.12 * g), (0.065, -0.34 - 0.22 * g), (0.0, -0.345 - 0.235 * g),
                   (-0.065, -0.34 - 0.22 * g), (-0.135, -0.33 - 0.12 * g)]
            m, _ = self.project(self.on_face(top + bot, 0.03))
            m = curve_closed(m, 8)
            cel.fill(m, pal.mouth)
            with cel.clip(m):
                tg, _ = self.project(self.on_face([(0.0, -0.36 - 0.24 * g)], 0.03))
                cel.dot(tg[0, 0], tg[0, 1], 0.12 * U, pal.tongue, ry=0.09 * U * (0.4 + g))
                for sx in (-0.032, 0.032):
                    t, _ = self.project(self.on_face([(sx - 0.028, -0.285), (sx + 0.028, -0.285),
                                                      (sx + 0.018, -0.34), (sx - 0.018, -0.34)], 0.05))
                    cel.fill(t, pal.tooth)
                    cel.ink(t, lw * 0.45, pal.line, closed=True)
            cel.ink(m, lw * 0.95, pal.line, closed=True)
        elif f.mouth == "wavy":
            # a mouth that cannot hold still
            xs = np.linspace(-0.15, 0.15, 22)
            ys = -0.345 + 0.022 * np.sin(xs * 58.0) * np.cos(xs * 8.0) - 0.9 * xs ** 2
            pts, z = self.project(self.on_face(list(zip(xs, ys)), 0.03))
            if z.min() > -0.1:
                cel.line(pts, lw * 0.85, pal.line, taper=(0.15, 0.15))
        elif f.mouth == "o":
            g = f.gape
            m, _ = self.project(self.on_face([(math.cos(t) * 0.07 * (0.6 + g), -0.355 + math.sin(t) * 0.08 * (0.5 + g))
                                              for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)], 0.03))
            cel.fill(m, pal.mouth)
            cel.ink(m, lw * 0.85, pal.line, closed=True)
        elif f.mouth != "none":
            stem, _ = self.project(self.on_face([(0.0, -0.238), (0.0, -0.268), (0.0, -0.295)], 0.03))
            cel.line(stem, lw * 0.7, pal.line, taper=(0.1, 0.1))
            lift = {"omega": 0.0, "smile": 0.035, "tiny": -0.012}.get(f.mouth, 0.0)
            wdt = 0.13 if f.mouth == "tiny" else 0.165
            for s in (-1, 1):
                pts, z = self.project(self.on_face([(0.0, -0.295), (s * wdt * 0.38, -0.335),
                                                    (s * wdt * 0.74, -0.332), (s * wdt, -0.30 + lift)], 0.03))
                if z.min() > -0.1:
                    cel.line(pts, lw * 0.78, pal.line, taper=(0.08, 0.5))
            if f.mouth == "smile":
                m, _ = self.project(self.on_face([(-0.06, -0.335), (0.0, -0.325), (0.06, -0.335),
                                                  (0.03, -0.385), (0.0, -0.395), (-0.03, -0.385)], 0.03))
                m = curve_closed(m, 8)
                cel.fill(m, pal.mouth)
                cel.ink(m, lw * 0.6, pal.line, closed=True)
        cel.fill(nose, pal.nose)
        cel.crescent(nose, -0.02 * U, -0.035 * U, pal.nose_sh)
        cel.ink(nose, lw * 0.8, pal.line, closed=True)
        hl, _ = self.project(self.on_face([(-0.026, -0.170)], 0.06))
        cel.dot(hl[0, 0], hl[0, 1], 0.022 * U, pal.glint, ry=0.013 * U, ang=-0.3, alpha=0.9)
        anchors["nose"] = nose.mean(0)
        return anchors

    # --------------------------------------------------------- whiskers
    def _whiskers(self, cel, pal, lw):
        f = self.face
        U = self.U
        wx, wy = f.wind
        for side in (-1, 1):
            for k, (ry, dy, ln) in enumerate(((-0.285, 0.00, 1.00), (-0.330, -0.17, 1.16), (-0.375, -0.38, 0.90))):
                root = np.array([side * (0.20 + 0.025 * k), ry, 0.0])
                root[2] = self.surface_z(root[0], root[1]) + 0.01
                tw = f.twitch * (0.16 if k != 1 else -0.11) * (1 if side > 0 else -0.8)
                d = np.array([side * 0.95, dy + tw, 0.22])
                d /= np.linalg.norm(d)
                rootn = np.array([side * 0.35, -0.15, 0.92])
                if (self.R @ rootn)[2] < 0.18:
                    continue
                mid = root + d * ln * 0.55 + np.array([0, 0.045 - 0.015 * k, 0.04])
                tip = root + d * ln + np.array([0, -0.05 - 0.04 * k, -0.18])
                P = np.stack([root, mid, tip])
                q, z = self.project(P)
                if (self.R @ d)[2] < -0.75:
                    continue
                q = q + np.array([[0, 0], [wx * 0.22, -wy * 0.22], [wx * 0.62, -wy * 0.62]]) * U
                c = curve(q, 16)
                w = np.linspace(lw * 0.62, 0.22, len(c))
                cel.stroke_var(c, w, pal.whisker, 0.88)


def curve_closed(pts, samples=10):
    from ..core import catmull
    return catmull(pts, closed=True, samples=samples)
