"""Shot 3 - the flying squirrel: whiskers, one ear then the other, a blink, a
leaf going by, and where the leaf is going."""
import math

import cv2
import numpy as np

from .. import fx
from ..bg import drop as D
from ..cel import Cel
from ..comp import cam, ease, keys, mask_by, smoothstep
from ..config import EV, FPS, H, W
from ..core import hexc, new_layer, over, over_rgba
from ..hero import poses as P
from ..hero.head import Face
from ..hero.palette import DAWN
from ..leaves import Leaf, draw_leaf, rot3

START = 14.0
LIGHT = (0.75, 0.55)             # the dawn is to the right
U = 330
ORIGIN = (815, 835)
PAWS_AT = (805, 972)
TILT = EV["tilt_start"] - START
BACK = EV["shrink"] - START


def paint():
    far = D.far_view()
    rim, lip, window = D.rim_and_lip()
    tall = D.tall_drop()
    return dict(far=far[..., :3], rim=rim, lip=lip, window=window, tall=tall)


class Shot:
    def __init__(self, p):
        self.p = p
        base = p["far"].copy()
        over(base, p["rim"])
        self.base = base
        self.cache = {}
        self.leaf = Leaf(5521, kind="maple", color="crimson")
        self.motes = fx.Motes(36, (900, 60, 2048, 1100), 91, color="#ffe8d8", size=(1.4, 3.6), drift=(-9.0, 4.0))

    # ------------------------------------------------------------ the hero
    def face_at(self, t2):
        """Face and head attitude on drawing time t2 (shot local)."""
        fl = EV["ear_flick_l"] - START
        fr = EV["ear_flick_r"] - START
        bl = EV["blink"] - START
        lf = EV["leaf_pass"] - START
        face = Face(open=1.0, mouth="omega", reflect=0.7)
        pose = dict(yaw=0.16, pitch=0.02, roll=0.03, dx=0.0, dy=0.0)
        if 0.22 <= t2 < 0.46:
            face.twitch = 1.0 if int(t2 * FPS) % 4 < 2 else -0.7
        for start, side in ((fl, "ear_l"), (fr, "ear_r")):
            k = t2 - start
            if 0 <= k < 0.25:
                v = [0.75, -0.35, 0.18][min(2, int(k / 0.084))]
                setattr(face, side, v)
        k = t2 - bl
        if 0.0 <= k < 0.084:
            face.open = 0.45
        elif 0.084 <= k < 0.34:
            face.open = 0.0
            pose["dy"] = 5.0
        elif 0.34 <= k < 0.42:
            face.open = 0.55
        if k >= 0.42:
            face.reflect = 0.95
            face.mouth = "omega"
        k = t2 - lf
        if k >= -0.08:
            g = keys(k, [(-0.08, 0.0), (0.12, 1.0, 1.4), (0.5, 1.0)])
            down = keys(k, [(0.0, 0.0), (0.5, 1.0, 1.4)])
            face.gaze = (round(0.85 * g - 0.45 * down, 2), round(0.45 * g - 1.15 * down, 2))
            pose["yaw"] = 0.16 + 0.16 * g - 0.04 * down
            pose["pitch"] = 0.02 - 0.34 * down
            pose["roll"] = 0.03 + 0.06 * g
            face.mouth = "tiny" if k > 0.25 else "omega"
        return face, pose

    def scared(self, t2):
        k = t2 - BACK
        flat = keys(k, [(0.0, 0.35), (0.1, 1.45, 1.4), (0.22, 1.3), (0.7, 1.3)])
        back = keys(k, [(0.0, 0.0), (0.12, -0.12), (0.34, 1.0, 1.6), (0.7, 1.08)])
        trem = (1 if int(k * FPS) // 2 % 2 else -1) if k > 0.3 else 0
        face = Face(open=1.0, style="wide", mouth="wavy" if k > 0.2 else "o", gape=0.1, brow="worry",
                    ear_flat=round(flat, 2),
                    gaze=(0.12, -0.35), glint=1.0, twitch=0.3 * trem)
        pose = dict(yaw=0.12, pitch=-0.16 + 0.10 * back, roll=-0.09 * back, dx=-70.0 * back + 4.0 * trem,
                    dy=150.0 * back, U=U * (1.0 - 0.10 * back))
        return face, pose

    def hero(self, face, pose, paws_lift=0.0):
        u = pose.get("U", U)
        key = (round(face.open, 2), face.mouth, face.style, face.gaze, round(face.ear_l, 2), round(face.ear_r, 2),
               round(face.twitch, 2), round(face.ear_flat, 2), face.reflect,
               tuple(round(pose[k], 2) for k in ("yaw", "pitch", "roll", "dx", "dy")), round(u, 1))
        if key not in self.cache:
            if len(self.cache) > 16:
                self.cache.clear()
            ox, oy = ORIGIN[0] + pose["dx"], ORIGIN[1] + pose["dy"]
            cel, a = P.render(P.peeking, (ox, oy), u, DAWN, light=LIGHT, face=face, yaw=pose["yaw"],
                              pitch=pose["pitch"], roll=pose["roll"], paws=False, reach=3.2)
            self._eyes_of_dawn(cel, a, face, u)
            rg = mask_by(cel.rgba(), cel.x0, cel.y0, self.p["window"])
            self.cache[key] = (rg, cel.x0, cel.y0)
        return self.cache[key]

    def _eyes_of_dawn(self, cel, anchors, face, u):
        """The pale morning standing in each eye: a little band of sky."""
        if face.open < 0.9 or face.style == "wide":
            return
        for key in ("eye_l", "eye_r"):
            e = anchors.get(key)
            if e is None:
                continue
            x, y = float(e[0]), float(e[1])
            r = 0.21 * u
            gx, gy = face.gaze
            x += gx * r * 0.18
            y -= gy * r * 0.18
            strength = max(0.0, (face.reflect - 0.55) / 0.4)
            arc = np.linspace(0.2 * math.pi, 0.8 * math.pi, 28)
            taper = np.sin(np.linspace(0.05, math.pi - 0.05, 28))
            for rr, col, wd, al in ((0.60, "#f8c9b4", 0.085, 0.85), (0.47, "#d9b6d4", 0.07, 0.6),
                                    (0.72, "#fff0d8", 0.035, 0.9)):
                pts = np.stack([x + np.cos(arc) * r * rr, y + 0.06 * r + np.sin(arc) * r * rr * 1.05], 1)
                cel.stroke_var(pts, taper * r * wd, hexc(col), al * (0.35 + 0.65 * strength))
            if strength > 0.5:
                fx.glint(cel, x + r * 0.30, y + r * 0.42, r * 0.13, ang=0.2, color=(1.0, 0.97, 0.92), alpha=0.9)

    def paws(self, rgb, dx=0.0, dy=0.0):
        key = ("paws", round(dx), round(dy))
        duck = min(1.0, max(0.0, dy / 18.0))
        if key not in self.cache:
            cel, _ = P.render(P.grip_paws, (PAWS_AT[0] + dx, PAWS_AT[1] + dy), U, DAWN, light=LIGHT, spacing=0.64,
                              size=0.21, reach=1.8,
                              arm=((0.56, 0.30 - 0.14 * duck), (0.77, 0.15 - 0.05 * duck)))
            self.cache[key] = (cel.rgba(), cel.x0, cel.y0)
        rg, x0, y0 = self.cache[key]
        over(rgb, rg, x0, y0)

    def draw_the_leaf(self, rgb, x, y, size, turn, alpha=1.0):
        if x < -size or x > W + size or y < -size or y > H + size:
            return
        n = int(size * 3)
        cel = Cel(x - n, y - n, 2 * n, 2 * n)
        R = rot3(0.65 * math.sin(turn * 1.3) + 0.35, 0.8 * math.sin(turn * 0.9 + 1.0), turn)
        draw_leaf(cel.ctx, self.leaf, x, y, size, R, light=0.95, tint=(0.62, 0.55, 0.85), tint_amt=0.22)
        over(rgb, cel.rgba(), cel.x0, cel.y0, alpha)

    # ------------------------------------------------------------ pictures
    def closeup(self, t, scared=False):
        i2 = int(t * FPS) // 2
        t2 = i2 * 2 / FPS
        if scared:
            face, pose = self.scared(max(BACK, t2))
        else:
            face, pose = self.face_at(t2)
        rgb = self.base.copy()
        rg, x0, y0 = self.hero(face, pose)
        over(rgb, rg, x0, y0)
        over(rgb, self.p["lip"])
        self.paws(rgb, dx=pose["dx"] * 0.35, dy=pose["dy"] * 0.12)
        self.motes.draw(rgb, t2, alpha=0.5)
        return rgb, face, pose

    def leaf_path(self, t):
        """Where the leaf is on the screen in the close-up (before the tilt)."""
        lf = EV["leaf_pass"] - START
        k = t - (lf - 0.32)
        x = keys(k, [(0.0, 1950.0), (0.34, 1180.0, 1.1), (0.55, 960.0), (0.86, 1000.0, 1.2)])
        y = keys(k, [(0.0, 190.0), (0.34, 560.0, 1.0), (0.55, 760.0), (0.86, 1060.0, 1.1)])
        return x, y, 212.0, 0.4 + k * 3.2

    def frame(self, t):
        i2 = int(t * FPS) // 2
        t2 = i2 * 2 / FPS
        lf = EV["leaf_pass"] - START
        if t < TILT:
            rgb, face, pose = self.closeup(t)
            if t2 >= lf - 0.32:
                self.draw_the_leaf(rgb, *self.leaf_path(t2))
            z = 1.0 + 0.055 * ease(t, -0.6, TILT, 1.3)
            return cam(rgb, zoom=z, cx=840, cy=560)
        if t < BACK:
            return self.tilt(t)
        rgb, face, pose = self.closeup(t, scared=True)
        k = t - BACK
        if 0.12 < k:
            cel = Cel(400, 120, 900, 700)
            fx.sweat_drop(cel, 1150 + pose["dx"], 390 + pose["dy"] + 30 * smoothstep(0.1, 0.65, k), 34,
                          DAWN.line)
            if k < 0.45:
                fx.surprise_marks(cel, 560 + pose["dx"], 360 + pose["dy"], 80, hexc("#e8e2f8"))
            over(rgb, cel.rgba(), cel.x0, cel.y0)
        z = 1.10 + 0.10 * (1 - ease(k, 0.0, 0.18, 1.6)) - 0.03 * smoothstep(0.2, 0.7, k)
        return cam(rgb, zoom=z, cx=800, cy=560)

    def tilt(self, t):
        """The camera follows the leaf over the lip and down, and down."""
        k = t - TILT
        dur = BACK - TILT
        span = D.TALL - H
        path = [(0.0, 0.0), (0.18, 100.0, 1.3), (dur - 0.38, span - 150.0, 1.6), (dur - 0.16, float(span), 1.4)]
        off = keys(k, path)
        tall = self.p["tall"]
        o0 = int(math.floor(off))
        fr = off - o0
        o1 = min(o0 + 1, span)
        rgb = tall[o0:o0 + H] * (1 - fr) + tall[o1:o1 + H] * fr
        rgb = np.ascontiguousarray(rgb, np.float32)
        if off < H:
            # the face we were looking at slides up out of the frame
            face, pose = self.face_at(TILT - 0.01)
            top = new_layer(H, W)
            over_rgba(top, self.p["rim"])
            rg, x0, y0 = self.hero(face, pose)
            _over_rgba_at(top, rg, x0, y0)
            over_rgba(top, self.p["lip"])
            tmp = top[..., :3].copy()
            self.paws(tmp, 0, pose["dy"] * 0.12)
            # its foot melts into the long painting so no seam shows
            alpha = top[..., 3:4] * np.clip((H - np.arange(H, dtype=np.float32)) / 170.0, 0, 1)[:, None, None]
            tmp *= (alpha / np.maximum(top[..., 3:4], 1e-6))
            vis = H - o0
            if vis > 0:
                a = alpha[o0:H]
                rgb[:vis] = rgb[:vis] * (1 - a) + tmp[o0:H]
        speed = (keys(min(dur, k + 0.03), path) - off) / 0.03
        blur_len = int(min(44, abs(speed) / FPS * 0.30))
        if blur_len >= 3:
            ker = np.ones((blur_len, 1), np.float32) / blur_len
            rgb = cv2.filter2D(rgb, -1, ker, borderType=cv2.BORDER_REPLICATE)
        # the leaf leads the way, growing small
        x = keys(k, [(0.0, 1000.0), (0.5, 1190.0), (dur, 1330.0)])
        yy = keys(k, [(0.0, 1050.0), (0.25, 860.0), (0.6, 640.0), (dur, 720.0)])
        size = keys(k, [(0.0, 140.0), (0.3, 92.0), (dur, 24.0, 1.0)])
        self.draw_the_leaf(rgb, x, yy, size, 3.2 * (TILT - (lf_start())) + k * 4.6)
        z = 1.0 + 0.11 * ease(k, 0.1, dur + 0.15, 1.5)
        return cam(rgb, zoom=z, cx=1180, cy=760, angle=0.028 * ease(k, 0.2, dur, 1.5))


def lf_start():
    return EV["leaf_pass"] - START - 0.32


def _over_rgba_at(dst, src, x, y):
    H_, W_ = dst.shape[:2]
    h, w = src.shape[:2]
    x, y = int(x), int(y)
    x0, y0 = max(x, 0), max(y, 0)
    x1, y1 = min(x + w, W_), min(y + h, H_)
    if x1 > x0 and y1 > y0:
        s = src[y0 - y:y1 - y, x0 - x:x1 - x]
        d = dst[y0:y1, x0:x1]
        d *= (1.0 - s[..., 3:4])
        d += s
