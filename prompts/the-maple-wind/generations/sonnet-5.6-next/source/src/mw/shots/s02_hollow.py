"""Shot 2 - inside the hollow: sleep, waking, the little cape, a yawn, a wash,
and the first look out into the cold."""
import numpy as np

from .. import fx
from ..bg import hollow as HW
from ..comp import cam, ease, keys, mask_by, smoothstep
from ..config import EV, FPS, H, W
from ..core import blur, hexc, new_layer, over, over_rgba
from ..hero import poses as P
from ..hero.head import Face
from ..hero.palette import DAWN, HOLLOW

START = 7.0
LIGHT = (-0.75, 0.6)
CUT = EV["peek"] - START           # outside from here on
NEST = (980, 930, 540, 150)
SEAT = (985, 962)
U = 170


def paint():
    img = HW.interior()
    HW.nest(img, *NEST, seed=901)
    keeps = HW.treasures(img)
    front = new_layer(H, W)
    HW.nest(front, *NEST, seed=901, front=True)
    over_rgba(front, keeps)
    beam = fx.light_shaft(H, W, [(300, 150), (520, 190), (1520, 960), (1120, 1120), (640, 1040), (210, 470)], 912,
                          color="#a9a6e0", strength=0.20, streak_angle=0.78)
    # everything away from the little pool of light sinks into the dark
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((xs - 930) / 1250) ** 2 + ((ys - 780) / 850) ** 2)
    shade = 1.0 - 0.42 * np.clip((d - 0.35) / 0.75, 0, 1)
    shade = np.maximum(shade, np.clip(1.2 - np.hypot(xs - 356, ys - 318) / 330, 0, 1))
    contact = np.zeros((H, W), np.float32)
    contact += np.exp(-(((xs - 985) / 250) ** 2 + ((ys - 958) / 44) ** 2) * 1.1)
    contact = np.clip(contact, 0, 1) * 0.55
    out_plate, lip, window = HW.doorway_outside()
    return dict(room=img[..., :3], front=front, beam=beam, shade=shade.astype(np.float32),
                contact=contact.astype(np.float32), out=out_plate[..., :3], lip=lip, window=window.astype(np.float32))


def _q(x, step):
    return round(x / step) * step


class Shot:
    def __init__(self, p):
        self.p = p
        self.motes = fx.Motes(70, (230, 180, 1480, 1040), 77, color="#d8d4ff", size=(1.0, 3.0), drift=(7.0, 4.0))
        self.cache = {}

    # ------------------------------------------------------------ drawings
    def pose_for(self, i):
        """Which drawing is on the cel at local frame i: (key, function, origin, U, kwargs)."""
        t = i / FPS
        i2 = i // 2
        t2 = i2 * 2 / FPS
        wake = EV["wake"] - START
        stretch = EV["stretch"] - START
        yawn = EV["yawn"] - START
        groom = EV["groom"] - START
        if t < wake + 0.75:
            if t < wake:
                # slow breathing, held drawings
                cyc = (t2 % 1.9) / 1.9
                br = keys(cyc, [(0.0, 0.0), (0.42, 1.0, 1.5), (0.55, 1.0), (0.92, 0.0, 1.5), (1.0, 0.0)])
                br = _q(br, 0.2)
                ear = 0.35 if 1.25 <= t < 1.42 else 0.0
                face = Face(open=0.0, shut="sleep", mouth="none", ear_flat=0.18, ear_l=ear)
                return ("sleep", br, ear), P.curled, SEAT, dict(face=face, breathe=br)
            k = t2 - wake
            if k < 0.17:
                face, up, br = Face(open=0.0, shut="sleep", mouth="none", ear_flat=0.05), 0.14, 1.0
            elif k < 0.34:
                face, up, br = Face(open=0.34, mouth="tiny", ear_flat=0.0), 0.34, 0.6
            elif k < 0.42:
                face, up, br = Face(open=0.0, shut="sleep", mouth="tiny"), 0.44, 0.4
            elif k < 0.58:
                face, up, br = Face(open=0.7, mouth="tiny", gaze=(-0.5, 0.25)), 0.70, 0.2
            else:
                face, up, br = Face(open=1.0, mouth="tiny", gaze=(-0.65, 0.35)), 0.86, 0.0
            return ("wake", round(up, 2), face.open), P.curled, SEAT, dict(face=face, head_up=up, breathe=br)
        if t < yawn:
            k = t2 - stretch
            if k < 0.0:
                face = Face(open=0.0, shut="happy", mouth="tiny", ear_flat=0.35)
                return ("antic", 0), P.sitting, (SEAT[0], SEAT[1]), dict(face=face, arms="down", pitch=-0.25,
                                                                        head_dy=-0.16, breathe=-1.4)
            if k < 0.62:
                spread = keys(k, [(0.0, 0.18), (0.17, 0.62, 1.2), (0.33, 1.08, 1.4), (0.5, 0.97), (0.62, 1.0)])
                sway = 0.0
                roll = 0.0
            elif k < 0.92:
                j = i2 % 2
                spread, sway, roll = 1.0 + (0.022 if j else 0.0), (0.5 if j else -0.5), (0.012 if j else -0.012)
            else:
                spread = keys(k, [(0.92, 0.82), (1.05, 0.38), (1.2, 0.12)])
                sway, roll = 0.0, 0.0
            spread = round(spread, 3)
            face = Face(open=0.0, shut="happy" if k < 0.92 else "sleep", mouth="smile", ear_flat=0.28)
            return ("stretch", spread, sway, roll), P.stretch, (SEAT[0], SEAT[1] - 6), dict(
                face=face, spread=spread, sway=sway, roll=roll, pitch=0.14 + 0.18 * min(1.0, spread))
        if t < groom:
            k = t2 - yawn
            if k < 0.17:
                face = Face(open=0.35, mouth="o", gape=0.25, ear_flat=0.15)
                return ("yawn0",), P.sitting, SEAT, dict(face=face, arms="chest", pitch=0.05)
            if k < 0.66:
                gape = keys(k, [(0.17, 0.6), (0.34, 1.0, 1.2), (0.66, 0.96)])
                j = (i2 % 2) if k > 0.34 else 0
                face = Face(open=0.0, shut="squeeze", mouth="o", gape=round(gape, 2), ear_flat=0.55 + 0.05 * j)
                return ("yawn1", round(gape, 2), j), P.sitting, SEAT, dict(
                    face=face, arms="yawn", pitch=0.30 + 0.02 * j, roll=-0.08, breathe=0.9 + 0.3 * j)
            if k < 0.8:
                face = Face(open=0.0, shut="squeeze", mouth="tiny", ear_flat=0.3)
                return ("yawn2",), P.sitting, SEAT, dict(face=face, arms="chest", pitch=-0.05, breathe=-0.6)
            face = Face(open=0.45, mouth="omega", ear_flat=0.05)
            return ("yawn3",), P.sitting, SEAT, dict(face=face, arms="chest")
        # grooming: a brisk little scrub, two drawings
        k = t - groom
        j = int(k * FPS) // 2 % 2
        if k > 0.68:
            face = Face(open=1.0, mouth="omega", gaze=(-0.8, 0.3))
            return ("gdone",), P.sitting, SEAT, dict(face=face, arms="groom", yaw=-0.45, pitch=0.12)
        face = Face(open=0.0, shut="happy", mouth="tiny" if j else "smile", ear_flat=0.2 + 0.1 * j)
        return ("groom", j), P.sitting, SEAT, dict(face=face, arms="groom", groom=j, pitch=-0.40 - 0.04 * j,
                                                    head_dy=-0.36 - 0.05 * j, head_dx=-0.06 + 0.12 * j,
                                                    roll=0.10 - 0.2 * j)

    def inside(self, t):
        p = self.p
        i = int(t * FPS + 1e-6)
        key, fn, origin, kw = self.pose_for(i)
        if key not in self.cache:
            if len(self.cache) > 12:
                self.cache.clear()
            cel, _ = P.render(fn, origin, U, HOLLOW, light=LIGHT, **kw)
            self.cache[key] = (cel.rgba(), cel.x0, cel.y0)
        rg, x0, y0 = self.cache[key]
        rgb = p["room"] * p["shade"][..., None]
        rgb = rgb * (1.0 - p["contact"][..., None])
        over(rgb, rg, x0, y0)
        over(rgb, p["front"])
        pulse = 1.0 + 0.05 * np.sin(t * 2.1) + 0.12 * smoothstep(2.0, 4.5, t)
        fx.screen_add(rgb, p["beam"], pulse)
        self.motes.draw(rgb, int(t * FPS) // 2 * 2 / FPS, alpha=0.7, mask=np.clip(blur_beam(p) * 6.0, 0, 1))
        # camera: a slow lean in, then closer for the yawn and the wash
        yawn = EV["yawn"] - START
        stretch = EV["stretch"] - START
        groom = EV["groom"] - START
        if t < stretch - 0.15:
            k = ease(t, -0.8, stretch, 1.5)
            return cam(rgb, zoom=1.10 + 0.09 * k, cx=985, cy=840, dy=0.0)
        if t < yawn:
            k = ease(t, stretch - 0.15, stretch + 0.6, 1.6)
            return cam(rgb, zoom=1.10 - 0.07 * k, cx=985, cy=760)
        if t < groom:
            k = ease(t, yawn, groom, 1.4)
            return cam(rgb, zoom=1.52 + 0.06 * k, cx=985, cy=700, dy=60)
        k = ease(t, groom, CUT, 1.3)
        return cam(rgb, zoom=1.34 + 0.04 * k, cx=985, cy=720, dy=40)

    # ------------------------------------------------------------- outside
    def outside(self, t):
        p = self.p
        k = t - CUT
        i2 = int(k * FPS) // 2
        k2 = i2 * 2 / FPS
        rgb = p["out"].copy()
        # emerging: eyes in the dark, then the face, then all of it into the cold light
        if k2 < 0.22:
            Uh, oy, rise, dim = 150, 700, 0.82, 0.22
            face = Face(open=1.0 if k2 > 0.08 else 0.35, mouth="none", gaze=(0.0, 0.0), reflect=0.7, glint=1.0)
        elif k2 < 0.36:
            Uh, oy, rise, dim = 172, 655, 0.92, 0.55
            face = Face(open=1.0, mouth="tiny", ear_flat=0.45)
        elif k2 < 0.45:
            Uh, oy, rise, dim = 196, 590, 1.04, 1.0
            face = Face(open=1.0, mouth="tiny", ear_flat=0.2, style="wide")
        else:
            Uh, oy, rise, dim = 190, 600, 1.0, 1.0
            blink = 0.0 if 0.82 <= k2 < 0.92 else (0.5 if 0.75 <= k2 < 0.82 else 1.0)
            face = Face(open=blink, mouth="omega" if k2 < 0.6 else "smile",
                        gaze=(0.0, 0.0) if k2 < 0.92 else (0.55, -0.1), ear_l=0.5 if 0.92 <= k2 < 1.0 else 0.0,
                        twitch=0.6 if (i2 % 5) == 0 else 0.0)
        breathing = 0.5 + 0.5 * np.sin(k2 * 5.0)
        key = ("peek", Uh, face.open, face.mouth, face.gaze, face.ear_l, face.twitch, k2 >= 0.30)
        if key not in self.cache:
            wrists = [(905 + s * 0.6 * 190, 800) for s in (-1, 1)] if k2 >= 0.30 else None
            cel, a = P.render(P.peeking, (905, oy), Uh, DAWN, light=(-0.75, 0.55), face=face, rise=rise, paws=False,
                              yaw=0.04, roll=-0.03, wrists=wrists)
            rg = mask_by(cel.rgba(), cel.x0, cel.y0, p["window"])
            self.cache[key] = (rg, cel.x0, cel.y0)
        rg, x0, y0 = self.cache[key]
        if dim < 1.0:
            rg = rg.copy()
            a = rg[..., 3:4]
            rg[..., :3] = rg[..., :3] * dim + hexc("#1a0f18") * a * (1 - dim) * 0.6
        over(rgb, rg, x0, y0)
        over(rgb, p["lip"])
        if k2 >= 0.30:
            lift = (0.30, 0.0) if k2 < 0.38 else (0.0, 0.0)
            cel, _ = P.render(P.grip_paws, (905, 806), 190, DAWN, light=(-0.75, 0.55), lift=lift, cuff=False)
            over(rgb, cel.rgba(), cel.x0, cel.y0)
        if k2 >= 0.55:
            fx.breath(rgb, 934, 572, (k2 - 0.55) / 0.62, direction=(1.0, 0.24), size=1.25, seed=5)
        z = 1.045 + 0.05 * ease(k, -0.2, 1.4, 1.5)
        return cam(rgb, zoom=z, cx=905, cy=500)

    def frame(self, t):
        if t < CUT:
            return self.inside(t)
        return self.outside(t)


_beam_cache = {}


def blur_beam(p):
    key = id(p["beam"])
    if key not in _beam_cache:
        _beam_cache.clear()
        _beam_cache[key] = blur(p["beam"][..., 2].astype(np.float32), 4.0)
    return _beam_cache[key]
