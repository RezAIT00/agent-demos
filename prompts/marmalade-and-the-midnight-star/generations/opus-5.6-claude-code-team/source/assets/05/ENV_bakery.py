"""ENV_bakery: Hazel's, at (-12, -27, 0). The ridge is a stage: SH140 plays on it. Local axes: front (-Y) looks at the tree, local -X is the end towards Main Street
(layout05.ALONG), so the big window looks at whoever comes up the street. The snow on the seat is exactly at Z = 7.500; the roof is not bent by the usual wobble."""
import math

import numpy as np

import goods05
import layout05 as L
from core import world as W
from env05 import Env, to_world
from house05 import DESIGN, SNOW, House, bell
from kit05 import A, rot, smooth
from parts05 import drift
import letters05

ASSET_ID = "ENV_bakery"
DESIGN["bakery"] = (47, 0.55, 0.60, 0.0, 0.0, 0.0, 3.9, 2.4)
S = L.dress(dict(L.BAKERY, design="bakery", floors=1, seed=77))
ROW = dict(marmalade=0.0, pip=0.42)                    # local x of the two seats (Pip west of him)
DENT = (0.21, 0.55)                                    # middle and half length of the dent, local x
ZS = W.BAKERY_SEAT[2]
# The slope away from the tree (local +Y) is the lower third of SH140: they came up through a hatch in it.
HATCH = (3.36, 0.96, 0.52, 0.46)                       # x, y of its middle, width along the ridge, height up the slope
SLIPPED = (-1.98, 0.27, 0.66, 0.42)                    # here the snow has slid off the ridge: x, y, half length, half width
WAY = A([(2.80, 0.88), (2.50, 0.66), (2.12, 0.47), (1.70, 0.36), (1.28, 0.34), (0.95, 0.40), (0.62, 0.50)])      # their way from the hatch to the seats, behind the ridge


class Bakery(House):
    def make_roof(self, r):
        self.levels[0][1] = self.h = 3.9
        self.curl, c = 0.30, 0.30
        X, Yh = self.hx + self.ovs, self.yb + 0.60
        crest = 7.365                                  # bare ridge under the seat; the ends of the ridge rise 0.40 m above it: a saddle to sit in
        rise = Yh * math.tan(math.radians(self.pitch)) / (1 + c)
        self.X, self.Y0, self.Y1, self.breaks, self.zE, self.ridge = X, -Yh, Yh, ([0.0], [0.0]), crest - rise, crest

        def f(x, y):
            q, u = bell(np.abs(y) / Yh, c), np.abs((x - DENT[0]) / X)
            return crest - rise + rise * q + 0.40 * np.clip(u, 0, 1.1) ** 2.2 * (0.35 + 0.65 * q)
        self.f = f
        self.pitch = 47

    def warp(self, P):
        x, y, z = P.T                                  # only the walls bulge, everything from the eaves up stays where it is
        k = 1 + 0.022 * np.sin(math.pi * np.clip(z / 3.6, 0, 1))
        amp = 0.05 * smooth(0.1, 1.2, z) * smooth(3.9, 2.8, z)
        return np.stack([x * k + amp * self.n1(x * 0.42, y * 0.42, z * 0.42), y * k + amp * self.n2(x * 0.42, y * 0.42, z * 0.42), z], 1)

    def dent(self, x, y, z):
        """Two have sat here before: 1.1 m long, flat for 0.36 m across, then down with the roof on both sides."""
        away = np.abs(x - DENT[0]) + 0.07 * self.n2(y * 1.7, 0 * y, 0 * y) * smooth(0.25, 0.7, np.abs(y))
        w = smooth(DENT[1] + 0.75, DENT[1] - 0.09, away) * smooth(1.75, 0.60, np.abs(y))      # runs out softly on all sides
        seat = ZS - np.maximum(0, np.abs(y) - 0.18) * 1.02
        z = z * (1 - w) + np.maximum(seat, self.f(x, y) + 0.05) * w
        close = smooth(3.0, 2.2, y) * smooth(-1.6, -0.7, y) * (1 - w)                              # nothing here is as smooth as cream: crumbs and little hollows, but not under the seats
        z = z + close * (0.010 * self.n3(x * 5.5, y * 5.5, 0 * x) + 0.005 * self.n1(x * 14, y * 14, 0 * x))
        z = z + self.wind(x, y) * (1 - w * smooth(0.72, 0.42, np.abs(y)))
        z = z + self.quilt(x, y)
        for bx, y0, y1, k in self.rolled:                                            # the furrows of the snowballs that rolled down the slope behind them
            c = bx + 0.10 * (y - y0) + 0.03 * np.sin(y * 5 + bx * 9)
            z = z - 0.55 * k * smooth(1.3 * k, 0.3 * k, np.abs(x - c)) * smooth(y0, y0 + 0.25, y) * smooth(y1 + 0.03, y1 - 0.02, y)
        self.trodden = np.zeros(np.shape(x))
        for px, py, a, k in self.prints:                                             # they came up from the hatch
            u, v = (x - px) * math.cos(a) + (y - py) * math.sin(a), -(x - px) * math.sin(a) + (y - py) * math.cos(a)
            near = (np.abs(u) < 0.3 * k) & (np.abs(v) < 0.3 * k)
            if not near.any():
                continue
            u, v = u[near] / k, v[near] / k
            pad = [(-0.012, 0.0, 0.052, 0.046)] + [(0.058 - 0.55 * abs(o) * abs(o) * 8, o, 0.022, 0.018) for o in (-0.046, -0.016, 0.016, 0.046)]
            d = np.minimum.reduce([np.hypot((u - c) / rx, (v - s) / ry) for c, s, rx, ry in pad])
            low = 0.4 + 1.1 * smooth(-0.02, 0.05, y[near] - py)                          # the snow they pushed out lies on the downhill side
            z[near] += k * (-0.092 * smooth(1.30, 0.78, d) + 0.020 * low * smooth(1.25, 1.65, d) * smooth(3.2, 1.65, d))
            self.trodden[near] = np.maximum(self.trodden[near], smooth(1.35, 0.85, d))
        return z

    def quilt(self, x, y):
        """The slope towards the tree, close to the lens in SH140: gentle lumps, a soft shelf where a layer has crept, and the mark of something that slid down. Nothing within reach of the seats and feet."""
        far = np.maximum(smooth(-1.05, -1.60, y), smooth(1.25, 1.95, np.abs(x - DENT[0]))) * smooth(0.10, -0.25, y) * smooth(self.Y0 + 0.30, self.Y0 + 0.75, y)
        out = 0.052 * self.n1(x * 1.15, y * 1.35, 0 * x + 5) + 0.026 * self.n2(x * 2.7, y * 2.7, 0 * x + 1) + 0.008 * self.n3(x * 7, y * 7, 0 * x)
        e = y + 1.15 + 0.22 * np.sin(x * 1.1 + 0.4) + 0.10 * self.n3(x * 1.3, 0 * x, 0 * x + 3)                                   # the shelf: 5 cm, round
        out = out + 0.055 * smooth(-0.05, 0.10, e) + 0.022 * np.exp(-((e - 0.09) / 0.08) ** 2) - 0.03
        for cx, y0, y1, k in ((2.62, -0.42, -1.75, 0.13), (-2.55, -0.60, -1.95, 0.10)):                                             # a furrow, its rims, and the heap at its lower end
            c = cx + 0.10 * np.sin((y - y0) * 2.1)
            t = smooth(y0 + 0.10, y0 - 0.25, y) * smooth(y1 - 0.02, y1 + 0.10, y)
            u = np.abs(x - c) / k
            out = out + t * (-0.075 * smooth(1.15, 0.45, u) + 0.028 * np.exp(-((u - 1.45) / 0.35) ** 2))
            out = out + 0.085 * np.exp(-((x - c) / (k * 1.5)) ** 2 - ((y - y1) / 0.13) ** 2) * (1 + 0.35 * self.n3(x * 8, y * 8, 0 * x))
        return out * far

    def crust(self, x):
        """The lower edge of the last wind crust, local y at x: a long soft scalloped line across the slope behind them."""
        return 0.86 + 0.20 * np.sin(x * 0.85 + 0.6) + 0.10 * self.n1(x * 1.1, 0 * x + 7, 0 * x) + 0.055 * np.abs(np.sin(x * 4.1 + 1.5 * self.n2(x * 0.9, 0 * x, 0 * x))) + 0.012 * self.n3(x * 9, 0 * x, 0 * x)

    def wind(self, x, y):
        """What the wind has made of the slope behind them: a crust 4 cm thick that ends in a soft edge, plates that broke off it, ripples in the older snow below; and the heap that slid off
        the ridge, the snow dug away round the hatch, the rim behind the seats."""
        on = smooth(0.16, 0.42, y) * smooth(self.Y1 - 0.35, self.Y1 - 0.9, y)
        e = self.crust(x) - y                                                                   # > 0: on the crust
        out = 0.042 * smooth(-0.022, 0.030, e) + 0.014 * np.exp(-((e - 0.045) / 0.05) ** 2) - 0.012 * np.exp(-((e + 0.05) / 0.045) ** 2)
        patch = smooth(-0.35, 0.55, self.n2(x * 0.55 + 3, y * 0.7, 0 * x)) * (0.20 + 0.80 * smooth(-3.1, -1.5, x))
        ph = (y * 1.0 + 0.30 * x) * 6.283 / 0.165 + 1.7 * self.n1(x * 0.8, y * 1.3, 0 * x + 2) + 0.5 * self.n3(x * 2.6, y * 1.2, 0 * x)
        ripple = (0.5 + 0.5 * np.sin(ph + 0.55 * np.sin(ph))) ** 1.4
        out = out + ripple * (0.0095 * smooth(0.02, -0.10, e) + 0.0045 * smooth(0.02, 0.12, e)) * (0.12 + 0.88 * patch)
        for px, py, r, a in ((4.15, 1.17, 0.13, 0.5), (2.02, 1.20, 0.10, -0.4), (1.80, 1.31, 0.075, 0.9), (0.62, 1.03, 0.11, 0.2), (-0.35, 1.02, 0.09, -0.7), (-0.52, 1.17, 0.06, 0.3)):      # plates of crust, slid a hand's breadth
            u, v = (x - px) * math.cos(a) + (y - py) * math.sin(a), -(x - px) * math.sin(a) + (y - py) * math.cos(a)
            d = np.maximum.reduce([np.abs(u) / 1.25, np.abs(v) * 1.15, np.abs(u * 0.7 + v * 0.75)]) / r
            out = np.maximum(out, 0.040 * smooth(1.22, 0.80, d) * (0.75 + 0.35 * u / r))
        hx, hy, hw, hh = HATCH
        near = np.maximum(np.abs(x - hx) - hw / 2, np.abs(y - hy) - hh * 0.36)
        out = out * smooth(0.05, 0.30, near) - 0.07 * smooth(0.26, 0.02, near)                 # shovelled away round the hatch, and thrown to its lower side
        out = out + 0.075 * np.exp(-((x - hx - 0.36) / 0.40) ** 2 - ((y - hy - 0.54) / 0.15) ** 2) * (1 + 0.5 * self.n1(x * 5, y * 5, 0 * x))
        st, ct = self.tilt(hy)
        yt = hy - (1.5 * hh + 0.05) * ct - 0.30 * st * ct + 0.045                                            # the lid was thrown back into the snow: some lies over its edge and corners
        ragged = 0.035 * self.n1(x * 6, 0 * x + 3, 0 * x) + 0.05 * np.abs((x - hx) / hw) ** 2
        out = out + 0.12 * smooth(hw * 0.78, hw * 0.45, np.abs(x - hx - 0.03)) * np.exp(-((y - yt - ragged) / 0.075) ** 2)
        sx, sy, sl, sw = SLIPPED
        lump = 1 + 0.45 * self.n1(x * 4.5, y * 4.5, 0 * x) + 0.20 * self.n3(x * 11, y * 11, 0 * x)
        out = out + 0.115 * lump * np.exp(-((x - sx - 0.08) / (sl * 0.85)) ** 4 - ((y - sy - sw - 0.30) / 0.21) ** 2)            # what slid off the ridge lies just below
        rim = np.exp(-((y - 0.66 - 0.06 * np.sin(x * 7)) / 0.075) ** 2) * smooth(DENT[1] + 0.32, DENT[1] + 0.02, np.abs(x - DENT[0]))
        return (out + 0.030 * rim * (1 + 0.6 * self.n3(x * 7, y * 7, 0 * x))) * on

    def roof(self):
        keep, self.snow = self.snow, lambda *a, **k: None
        super().roof()
        self.snow, self.later = keep, []
        self.bare = [self.bare_spot(2.75, 1.7, 0.46, 1.0)]
        self.shingles(self.bare[0], 1.7, 3.95)
        q = self.q
        r = np.random.default_rng(81)
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(WAY, axis=0), axis=1))]
        at = lambda s_: A([np.interp(s_, d, WAY[:, 0]), np.interp(s_, d, WAY[:, 1])])
        self.prints = []
        for i, s_ in enumerate(np.arange(0.05, d[-1], 0.29)):                          # his feet, one row
            p, t = at(s_), at(s_ + 0.1) - at(s_ - 0.1)
            t = t / np.linalg.norm(t)
            p = p + A((-t[1], t[0])) * 0.070 * (-1) ** i
            self.prints.append((p[0] + r.uniform(-0.015, 0.015), p[1] + r.uniform(-0.012, 0.012), math.atan2(t[1], t[0]) + r.uniform(-0.16, 0.16), 1.28))
        for i, s_ in enumerate(np.arange(0.12, d[-1] - 0.05, 0.185)):                   # and somebody very small, hopping beside him with both feet at once; twice he stops to look
            if i in (6, 7):
                s_ += 0.05 * (i - 7.4)
            p, t = at(s_), at(s_ + 0.1) - at(s_ - 0.1)
            t = t / np.linalg.norm(t)
            n = A((-t[1], t[0])) * (1 if t[0] > 0 else -1)                                # downhill of him
            p = p + n * (0.33 + 0.030 * math.sin(i * 1.3))
            self.prints += [(p[0] - 0.034 * n[0] * s2, p[1] - 0.034 * n[1] * s2, math.atan2(t[1], t[0]) + 0.12 * s2, 0.52) for s2 in (-1, 1)]
        self.rolled = [(1.86, 0.86, 1.34, 0.038), (1.33, 0.80, 1.20, 0.030), (0.10, 0.74, 1.28, 0.042), (4.20, 1.28, 1.95, 0.050)]
        self.bare += [self.opening(-0.03), self.slipped(), self.blown(-4.22, 0.52, 0.60, 0.17, -1.0, 3)]
        self.split(self.bare[-1], -5.0, -3.4, 2.4, 0.5, np.random.default_rng(84))
        fine = lambda lo, hi, a, c, d, e: np.unique(np.round(np.r_[np.linspace(lo, a, max(2, int((a - lo) / e))), np.linspace(a, c, int((c - a) / d)), np.linspace(c, hi, max(2, int((hi - c) / e)))], 5))
        rows = np.r_[fine(self.Y0 + 0.3, 0.12, -0.50, 0.12, (0.06, 0.027, 0.019)[q], 0.085)[:-1], np.linspace(0.12, 1.62, (30, 84, 112)[q])[:-1], fine(1.62, self.Y1 - 0.3, 1.62, 1.95, 0.05, 0.10)]      # finest where SH140 looks
        grid = (np.unique(np.r_[np.linspace(-self.X + 0.3, -2.45, (18, 70, 100)[q]), fine(-2.45, self.X - 0.3, -2.45, 4.75, (0.05, 0.0195, 0.015)[q], 0.10)]), np.unique(np.round(rows, 5)))
        self.later.append(lambda: self.snow(self.f, -self.X, self.X, self.Y0, self.Y1, 0.36, grid=grid, relief=0.15, press=self.dent, over=0.14, hang=0.22, holes=self.melt_rings() + self.bare, ice=0.9))
        self.hatch()
        self.later.append(self.ridge_tiles)                                             # needs to know where the chimney stands

    def opening(self, more):
        """The hatch as a hole in the snow."""
        hx, hy, hw, hh = HATCH
        c = self.tilt(hy)[1]
        return lambda x, y: np.maximum(np.abs(A(x) - hx) - hw / 2 - more, (np.abs(A(y) - hy) - hh / 2 * c) / c - more)

    def slipped(self):
        sx, sy, sl, sw = SLIPPED
        w = self.n2

        def hole(x, y):
            x, y = A(x), A(y)
            d = np.hypot((x - sx) / sl, (y - sy) / np.where(y > sy, sw * (1.05 + 0.25 * np.sin(x * 8)), sw * 1.05))
            return (d - 1) * 0.40 + 0.055 * w(x * 3.1, y * 3.1, 0 * x)
        return hole

    def tilt(self, y, x=None):
        """(slope of the roof, its cosine) at y."""
        x = HATCH[0] if x is None else x
        s = float(self.f(x, y + 0.2) - self.f(x, y - 0.2)) / 0.4
        return s, 1 / math.sqrt(1 + s * s)

    def hatch(self):
        """A roof hatch with its lid thrown back, the top of a ladder in it: this is where they came up."""
        b, (hx, hy, hw, hh) = self.b, HATCH
        s, c = self.tilt(hy)
        up, n = A((0, -c, -s * c)), A((0, -s * c, c))
        OLD, IN, IRON, RUNG = ("paint", "#F6E7CC"), ("paint", "#FFF3DE"), ("iron", None), ("wood", "#D79A55")           # painted like the shop below: teal boards, cream battens, a red heart
        with b.frame((hx, hy, float(self.f(hx, hy))), (1, 0, 0), up, n):
            b.fan([(-hw / 2, -hh / 2), (hw / 2, -hh / 2), (hw / 2, hh / 2), (-hw / 2, hh / 2)], 0.028, ("dark", None))
            for k in (-1, 1):
                b.bar([(k * hw / 2, -hh / 2 - 0.03, 0.12), (k * hw / 2, hh / 2 + 0.03, 0.12)], (1, 0, 0), (0, 0, 1), 0.050, 0.30, OLD, 0.010)
                b.bar([(-hw / 2 - 0.04, k * hh / 2, 0.115), (hw / 2 + 0.04, k * hh / 2, 0.115)], (0, 1, 0), (0, 0, 1), 0.048, 0.28, OLD, 0.010)
            # the lid: five boards, two battens and a brace on the inside, leaning back on the snow above
            with b.at((0, hh / 2 + 0.02, 0.265), rot(x=-172, z=3)):
                x = -hw / 2 - 0.045
                for i, w in enumerate(np.array((0.155, 0.135, 0.165, 0.140, 0.155)) * (hw + 0.09) / 0.69):
                    b.bar([(x + w / 2, 0.0, 0), (x + w / 2, -hh - 0.05 - 0.012 * (i % 2), 0)], (1, 0, 0), (0, 0, 1), w - 0.007, 0.026, ("paint", ("#12A3A0", "#19B0A6", "#0F979A", "#1CB4AC", "#129E9C")[i]), 0.005)
                    x += w
                for y in (-0.13, -hh + 0.10):
                    b.bar([(-hw / 2, y, -0.026), (hw / 2, y, -0.026)], (0, 1, 0), (0, 0, 1), 0.080, 0.026, IN, 0.006)
                with b.at((0, -hh / 2 - 0.015, -0.012), rot(y=180)):                                                                           # a heart on the inside, seen while the lid is open
                    t = np.linspace(0, 2 * math.pi, 28, endpoint=False)
                    b.fan([(0.0074 * 16 * math.sin(a) ** 3 * 0.62, -0.0074 * 0.62 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))) for a in t], 0.004, ("paint", "#E63950"))
                b.tube([(0.05 * math.cos(t), -hh + 0.11 + 0.05 * math.sin(t), -0.045) for t in np.linspace(0, 6.283, 14, endpoint=False)], 0.007, IRON, 6, closed=True)
                b.block((0.02, -hh * 0.62, 0.045), (hw * 0.94, hh * 0.72, 0.085), SNOW, 0.035, smooth_=True)          # the snow that lay on it
            for k in (-1, 1):
                b.bar([(k * hw * 0.32, hh / 2 + 0.015, 0.275), (k * hw * 0.32, hh / 2 - 0.13, 0.275)], (1, 0, 0), (0, 0, 1), 0.035, 0.010, IRON, 0.002)
        # ladder, nearly upright, against the upper edge
        top = A((hx, hy, float(self.f(hx, hy)))) + up * (hh / 2 - 0.10) + n * 0.24
        foot, lean = top + A((0, 0.42, -1.05)), A((0, 0.42, -1.05)) / np.linalg.norm((0, 0.42, -1.05))
        for k in (-1, 1):
            b.tube([foot + (k * 0.165, 0, 0), top + (k * 0.150, 0, 0) - lean * 0.20], [0.021, 0.018], RUNG, 8)
        for i in range(4):
            q = top - lean * (0.10 - 0.235 * i)
            b.tube([q - (0.175, 0, 0), q + (0.175, 0, 0)], 0.014, RUNG, 7)
        # the attic below is warm: a lamp hangs beside the ladder, and its light stands on the painted wood
        a = math.radians(S["yaw"] + self.turn)
        b.inst(("lantern",), top + (-0.215, 0.02, 0.02), None, 0.42, glow=(1.0, 0.50, 0.16), lit_at=L.lit_at(S["x"] + hx * math.cos(a) - hy * math.sin(a), S["y"] + hx * math.sin(a) + hy * math.cos(a)))

    def snow_mouse(self):
        """Between his prints and the small ones somebody has built himself a friend out of what rolled down the slope."""
        b, (x, y) = self.b, (2.25, 0.68)                                                          # whole in the picture of SH140 from f2689 to f2720 (00 and 08, 23 Dec; at y 1.40 only its ears were seen); 1.5 cm free of every print
        z = self.top_z(x, y)
        with b.at((x, y, z - 0.03), rot(z=158)):                                                    # it looks over its shoulder, down to the village
            wob = lambda k: (lambda a, h: 1 + 0.05 * self.n1(np.cos(a) * 1.5 + k, np.sin(a) * 1.5, np.full(np.shape(a), h * 12)))
            ball = lambda c, r_, k: b.lathe([(r_ * max(0.02, math.sin(t)), -r_ * math.cos(t)) for t in np.linspace(0, math.pi, 11)], SNOW, c, 18, wob(k), caps=False)
            ball((0, 0, 0.10), 0.120, 1.0)
            ball((0, -0.008, 0.262), 0.086, 4.0)
            b.ball((0, -0.092, 0.250), (0.030, 0.036, 0.026), SNOW, 10, 7)                             # snout, berry, eyes
            b.ball((0, -0.130, 0.254), 0.013, ("glaze", "#E22A3E"), 8, 6)
            for k in (-1, 1):
                b.ball((k * 0.034, -0.078, 0.292), 0.0095, ("dark", None), 8, 6)
                with b.at((k * 0.070, 0.012, 0.345), rot(y=k * 16)):
                    b.ball((0, 0, 0), (0.052, 0.017, 0.052), SNOW, 14, 8)
                    b.ball((0, -0.012, 0), (0.034, 0.009, 0.034), ("paint", "#F59DB4"), 12, 6)
                b.tube([(k * 0.105, -0.01, 0.125), (k * 0.165, -0.035, 0.165), (k * 0.205, -0.040, 0.215)], [0.006, 0.005, 0.003], ("wood", "#8A5A3A"), 6)
            for i in range(2):
                b.ball((0, -0.116 + 0.008 * i, 0.135 - 0.055 * i), 0.0105, ("glaze", ("#17A8A4", "#FFC23A")[i]), 8, 6)
            t = np.linspace(0, 2 * math.pi, 22, endpoint=False)                                        # a scrap of red wool
            b.tube([(0.079 * math.cos(a), 0.079 * math.sin(a) - 0.004, 0.196 + 0.006 * math.sin(3 * a)) for a in t], 0.017, ("knit", "#E2293F"), 8, closed=True)
            b.bar([(0.050, -0.070, 0.196), (0.072, -0.106, 0.150), (0.070, -0.118, 0.098)], (1, 0.4, 0), (0.3, -1, 0.2), 0.034, 0.011, ("knit", "#E2293F"), 0.004)

    def ridge_tiles(self):
        """Half-round tiles on the ridge and split shingles below them, where the snow has slid off."""
        b, r, (sx, sy, sl, sw) = self.b, np.random.default_rng(83), SLIPPED
        hole = self.slipped()
        a = np.linspace(-0.12 * math.pi, 1.12 * math.pi, 11)
        for i, x in enumerate(np.arange(sx - sl - 0.42, sx + sl + 0.40, 0.29)):
            z, k = float(self.f(x + 0.16, 0.0)) - 0.035, 1 + 0.05 * r.normal()
            dy, dz, col = r.uniform(-0.008, 0.008), r.uniform(-0.004, 0.006), ("glaze", ("#D8324E", "#FFF1E2")[i % 2])                      # red and white in turn, like everything Hazel bakes
            r.integers(0, 4)
            P = []
            for t, R in ((0.0, 0.118), (0.006, 0.128), (0.045, 0.128), (0.050, 0.120), (0.33, 0.112)):
                P.append(np.stack([np.full(len(a), x + t), dy + 1.10 * k * R * np.cos(a), z + dz + k * R * np.sin(a)], 1))
            b.sheet(P, col, up=(0, 0, 1))
            b.put(P[0], [tuple(range(len(a)))], ("dark", None), up=(-1, 0, 0))
        rings = self.melt_rings()
        self.split(lambda x, y: np.minimum.reduce([h(x, y) for h in [hole] + rings]), -3.85, sx + sl + 0.35, 1.40, 0.10, r)

    def split(self, hole, xa, xb, y, top, r):
        """Rows of split and painted larch on the slope behind them, from y up to top; no two alike, a little snow left on some."""
        b, xm, s5 = self.b, 0.5 * (xa + xb), np.random.default_rng(int(1000 * abs(xa)))
        while y > top:
            sl_ = float(self.f(xm, y) - self.f(xm, y - 0.1)) / 0.1
            dy = 0.17 / math.sqrt(1 + sl_ * sl_)
            x = xa - r.uniform(0, 0.2)
            while x < xb:
                w = r.uniform(0.10, 0.19)
                m = x + w / 2
                if float(hole(np.array(m), np.array(y))) < 0.14:
                    z = lambda v: float(self.f(m, v))
                    lift, over = 0.030 + r.uniform(0, 0.012), dy * 1.7
                    p0, p1 = A((m, y + r.uniform(0, 0.025), z(y) + lift)), A((m + r.uniform(-0.010, 0.010), max(y - over, 0.02), z(max(y - over, 0.02)) + 0.010))
                    d = (p1 - p0) / np.linalg.norm(p1 - p0)
                    n = np.cross((1, 0, 0), d) * -1
                    b.bar([p0 - d * 0.02, p0, p1], (1, 0, 0), n, [w * 0.6, w - 0.010, w - 0.010], 0.034, ("wood", ("#E2503F", "#F0764A", "#D23A58", "#E0668E", "#B83A6E")[int(r.integers(0, 5))]), 0.007)
                    if s5.random() < 0.45:                                                            # rime and crumbs on the lower edge
                        b.ball(p0 + d * s5.uniform(0.015, 0.05) + n * 0.016 + (s5.uniform(-0.25, 0.25) * w, 0, 0), (w * s5.uniform(0.22, 0.45), s5.uniform(0.020, 0.040), 0.014), SNOW, 9, 5)
                x += w
            y -= dy

    def snowballs(self):
        """Each lies at the end of its furrow, half sunk in."""
        for bx, y0, y1, k in self.rolled:
            x = bx + 0.10 * (y1 - y0) + 0.03 * math.sin(y1 * 5 + bx * 9)
            self.b.lathe([(k * max(0.02, math.sin(t)), -k * math.cos(t)) for t in np.linspace(0, math.pi, 10)], SNOW, (x, y1 + 0.3 * k, self.top_z(x, y1) + 0.35 * k), 14, lambda a, z: 1 + 0.10 * self.n1(np.cos(a) * 1.4 + bx, np.sin(a) * 1.4, np.full(np.shape(a), z * 20)), caps=False)

    def shingles(self, hole, xa, xb):
        """Boards of larch, split and cut by hand, no two alike, where the snow has slid off the slope towards the square."""
        b, r = self.b, np.random.default_rng(78)
        Yh, y, k = self.Y1, self.Y0 + 0.02, 0
        while y < -1.0:
            sl = float(self.f(0.5 * (xa + xb), y + 0.1) - self.f(0.5 * (xa + xb), y)) / 0.1
            dy = 0.20 / math.sqrt(1 + sl * sl)
            x = xa - r.uniform(0, 0.2)
            while x < xb:
                w = r.uniform(0.13, 0.24)
                m = x + w / 2
                if float(hole(np.array(m), np.array(y))) < 0.16:
                    z = lambda v: float(self.f(m, v))
                    lift, over = 0.030 + r.uniform(0, 0.012), dy * 1.75
                    p0, p1 = A((m, y - 0.02 - r.uniform(0, 0.03), z(y - 0.02) + lift)), A((m + r.uniform(-0.012, 0.012), y + over, z(y + over) + 0.010))
                    d = (p1 - p0) / np.linalg.norm(p1 - p0)
                    c = ("#C0443E", "#D05A46", "#A83A4C", "#B84E6A", "#983048")[int(r.integers(0, 5))]
                    b.bar([p0 - d * 0.03, p0, p1], (1, 0, 0), np.cross((1, 0, 0), d), [w * 0.55, w - 0.012, w - 0.012], 0.020, ("wood", c), 0.005)
                x += w
            y += dy
            k += 1

    def lights(self):
        """Bulbs under both gables and the eaves, and a string along the ridge, well away from the seats. Nothing between x = -1.9 and 1.1, where they sit, come and go."""
        self.rng5 = np.random.default_rng(6100)
        for e in (-1, 1):
            y = np.linspace(self.Y0 + 0.08, self.Y1 - 0.08, 31)
            z = self.f(np.full(31, e * self.X), y)
            self.string(np.stack([np.full(31, e * (self.X + 0.10)), y, z - 0.16 - 0.13 * np.sqrt(1 + np.gradient(z, y) ** 2)], 1), 0.36)
        x = np.linspace(-self.X + 0.1, self.X - 0.1, 33)
        for y, o in ((self.Y0, -0.10), (self.Y1, 0.10)):
            self.string(np.stack([x, np.full(33, y + o), self.f(x, np.full(33, y)) - 0.32], 1), 0.40)
        q = L.GLOWS
        warm = L.GLOWS["gold"]
        for x0, x1, step, k in ((-4.75, -1.90, 0.27, 0.50), (1.08, 1.30, 0.16, 0.22), (2.35, 4.75, 0.27, 0.50)):      # they lie in the snow of the ridge: no stakes, nothing black against the sky of SH140. In the middle only two, small and warm
            x = np.linspace(x0, x1, max(9, int((x1 - x0) / 0.05)))
            y = -0.12 + 0.05 * np.sin(x * 3.1) - (0.05 if k < 0.4 else 0.0)
            z = np.array([self.top_z(u, v) for u, v in zip(x, y)])
            if k > 0.4:
                self.b.tube(np.stack([x, y, z + 0.004], 1), 0.006, ("dark", None), 5)
            for i, u in enumerate(np.arange(x0 + 0.04, x1, step)):
                v = float(np.interp(u, x, y))
                a = math.radians(S["yaw"] + self.turn)
                wx, wy = S["x"] + u * math.cos(a) - v * math.sin(a), S["y"] + u * math.sin(a) + v * math.cos(a)
                self.b.inst(("bulb",), (u, v, float(np.interp(u, x, z)) + 0.01 * k), rot(x=180 + self.rng5.uniform(-55, 55), y=self.rng5.uniform(-35, 35)), k,
                            glow=(q["pink"], q["gold"], q["teal"], q["red"], q["blue"])[i % 5] if k > 0.4 else warm, lit_at=L.lit_at(wx, wy, 0.002 * (i % 4)), own=0.5)

    def build(self):
        b, r = self.b, self.rng
        with b.bend(self.warp):
            self.walls()
            self.roof()
            ws = [-2.9, 2.9]
            self.door("F", -0.35, 1.2, 2.25)
            for w in ws:
                self.window("F", w, 1.62, 1.25, 1.45, 0.4, S["shut"], bars=(1, 2), dim=1.1)
            for w in (-2.4, 0.2, 2.8):
                self.window("B", w, 1.62, 0.95, 1.20, 0.4, bars=(1, 1))
            self.window("R", 0.9, 1.62, 0.95, 1.20, 0.4)
            self.timbering("R", 0, [(0.9, 0.5)])
            agreed, self.rng = self.rng, np.random.default_rng(80)              # what came in phase B draws from its own numbers: the place of the chimney hangs on the old ones
            self.timbering("F", 0, [(-2.9, 0.95), (-0.35, 0.75), (2.9, 0.95)])
            g = [(x, self.yf - 0.12, 3.62 - 0.16 * (i % 2)) for i, x in enumerate(np.linspace(-4.3, 4.3, 13))]
            goods05.garland(b, max(1, self.q), g, 0.075, seed=79, dense=3.0)
            for i, x in enumerate(np.arange(-4.2, 4.3, 0.42)):
                k = 3.62 - 0.16 * (1 - abs(((x + 4.3) / 8.6 * 12) % 2 - 1))
                b.inst(("bulb",), (float(x), self.yf - 0.20, k - 0.02), None, 0.62, glow=L.GLOWS[("red", "gold", "teal", "pink")[i % 4]], lit_at=self.lit("F", float(np.clip(x, -4, 4)), 2.0))
            self.rng = agreed
            self.timbering("B", 0, [(w, 0.5) for w in (-2.4, 0.2, 2.8)])
            for face in "LR":
                self.gable_timber(face, 0.0, 3.1)
                self.window(face, 0, 5.05, 0.95, 1.25, 0.5, dim=1.0)
            # the biggest window of the village, and what lies in it
            with self.on("L", 0, 0.0):
                b.inst(("bay", 3.6, 2.05, 0.85, S["paper"]), tint=L.PAINT["berry"], tint2=L.TRIM["white"], glow=tuple(1.25 * v for v in (1.0, 0.58, 0.24)), lit_at=self.lit("L", 0, 1))
                goods05.display(b, max(1, self.q), "bakery", 3.6, 0.85, seed=77, lit=self.lit("L", 0, 1))
            with b.frame((-self.hx - 0.10, 0, 3.05), (0, -1, 0), (0, 0, 1), (-1, 0, 0)):
                b.inst(("awning", 3.8), tint=L.PAINT["berry"], tint2="#F4F6FF")
            with b.frame((-self.hx - 0.02, 0, 3.40), (0, -1, 0), (0, 0, 1), (-1, 0, 0)):
                b.block((0, 0, 0.05), (3.9, 0.42, 0.07), ("paint", "#8E1658"), 0.02)
                b.border([(-1.93, -0.19), (1.93, -0.19), (1.93, 0.19), (-1.93, 0.19)], 0.05, 0.11, ("paint", "#FFF3DE"), back=0.02)
                with b.at((0, 0, 0.086)):
                    letters05.word(b, "HAZEL'S BAKERY", 0.255, ("paint", "#F6DFA6"), 0.03, fat=0.21, width=3.45)
                drift(b, max(1, self.q), 4.0, 0.03, 0.11, 0.10, 0.065, 0.235, 12)
            with b.frame((2.05 - 3.6, self.yf, 3.25), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                b.inst(("bracket",))
                b.inst(("sign", "pie"), (0, -0.02, 0.60), tint="#FFB62E", tint2="#FFF3DE")
            r.uniform(size=3)                                                   # with the lit() just above: the four numbers the plain goods of phase A drew
            self.chimney(-3.0, 0.45, 0.75, 0.80, "bakery")
            for f in self.later:
                f()
            self.snowballs()
            self.snow_mouse()
            self.lights()
        self.bank(gaps=[("F", d[0], 1.1) for d in self.doors])
        return self


def build(quality):
    E = Env(ASSET_ID, quality)
    h, z0 = E.house(S, 2, Bakery)
    import bpy
    bpy.context.view_layer.update()
    ob = next(o for o in E.col.objects if o.name == f"{ASSET_ID}_bakery")
    down = lambda x, y: ob.ray_cast((x, y, 9.4), (0, 0, -1))[1].z
    for who, x in ROW.items():
        z = down(x, 0.0)
        print(f"[film] {ASSET_ID}: snow under {who} at Z = {z:.4f}")
        assert abs(z - ZS) < 0.004, (who, z)
        E.empty(f"ATT_bakery_seat_{who}", L.seat_point(who), S["yaw"])
        ahead = 0.40 if who == "marmalade" else 0.17                       # where the heels touch the slope below
        E.empty(f"ATT_bakery_feet_{who}", to_world(S, z0, (x, -0.18 - ahead, down(x, -0.18 - ahead))), S["yaw"])
    E.lights("LGT_bakery")
    return E.done()
