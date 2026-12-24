"""Eight wobbly houses. One House builds walls, roof, snow, chimney, windows, timber and (for shops) the shopfront into a kit05.B, in its own local space:
origin = centre of the footprint on the ground, front towards -Y. Only numpy, so plain Python can use it too (chimneys.json).

Designs: cottage (low, ridge along the street), gable (steep front gable), tall (narrow, three jettied floors), cross (front gable on a long roof), hip, halfhip, gambrel, turret, round.
q: 0 proxy, 1 mid, 2 hero."""
import math
from contextlib import contextmanager

import numpy as np

import layout05 as L
from core import world as W
from kit05 import A, B, Wobble, rot, smax, smin, smooth


def _linear(h):
    """'#RRGGBB' to linear RGB, without Blender."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


LIGHTS = ("#FFB45A", "#FFA23C", "#FFC878", "#FF9440")
SNOW = ("snow", None)

#            pitch, side overhang, front overhang, jetty, ridge sag, lean to the front, first floor, upper floors
DESIGN = {"cottage": (50, 0.62, 0.55, 0.00, 0.42, 0.010, 2.45, 2.3), "gable": (57, 0.42, 0.60, 0.26, 0.30, 0.022, 2.65, 2.4), "tall": (61, 0.40, 0.58, 0.34, 0.24, 0.026, 2.6, 2.3),
          "cross": (52, 0.55, 0.50, 0.18, 0.36, 0.018, 2.65, 2.4), "hip": (50, 0.62, 0.62, 0.12, 0.26, 0.015, 2.7, 2.5), "halfhip": (55, 0.45, 0.60, 0.24, 0.30, 0.022, 2.65, 2.4),
          "gambrel": (56, 0.42, 0.60, 0.20, 0.30, 0.020, 2.65, 2.4), "turret": (52, 0.50, 0.50, 0.16, 0.34, 0.016, 2.65, 2.4), "round": (52, 0.80, 0.80, 0.0, 0.0, 0.0, 2.5, 2.3)}
LAKEWARD = dict(shop_wool="w", shop_clocks="s", shop_toys="w", shop_boots="s", shop_cheese="w", shop_candles="w", shop_hats="s", shop_music="w", shop_lanterns="ws", shop_wreaths="s", shop_sleighs="w")      # w: a lit window, s: bare tiles, on the slope that looks to the lake
GATE = ("shop_teahouse", "shop_sleighs")                             # the two beside the gate
SLID = ("shop_postoffice", "shop_skates", "ring1_01", "ring1_10", "ring1_08", "hill_02")          # those seen best; of the other houses every fifth
TRACKS = ("ring1_01", "ring1_07", "ring1_08", "ring1_10", "ring1_12", "back_02", "back_05", "shop_teahouse", "shop_cheese", "shop_sweets", "shop_inn", "shop_pies", "hill_01")      # a cat walks over these roofs at night
# the four open ends of Main Street. s: metres from the middle of the wall to the right, as one looks at it
ENDWALL = {"shop_inn": dict(shutters={0: "green", 1: "green"}, stair=2, free=(1, 2), trellis=((0.0, 1.0, 2.35, "green"),), ladder=((-2.22, 3.55, 0.75),), garland=(2.75, 3.05, -2.15), things=(("barrel", 2.35, 0.55, 0, 0.9),)),
           "shop_sweets": dict(shutters={0: "red", 1: "red"}, free=(1,), canes=(1, 1.15), trellis=((-2.66, 0.80, 2.45, "red"),), things=(("woodpile", 0.0, 0.42, 0, 0.78),), quoins=1),
           "shop_teahouse": dict(shutters={0: "teal", 1: "teal"}, trellis=((0.0, 1.05, 2.5, "teal"),), quoins=-1),
           "shop_sleighs": dict(shutters={0: "green", 1: "green"}, things=(("sledge_up", 0.0, 0.30, 0, 1.15), ("woodpile", 2.1, 0.42, 0, 0.7)))}
YARD = None
ALONG_Y = ("gable", "tall", "halfhip", "gambrel")               # ridge from front to back


def bell(p, c):
    """Roof profile from ridge (p = 0) to eave (p = 1): steep above, curling out below."""
    return (1 - p) - c * p * (1 - p) + 0.10 * c * smooth(0.82, 1.06, p) * (p - 0.8)


_GP, _GV = A([-0.02, 0.0, 0.25, 0.50, 0.60, 0.75, 0.90, 1.0, 1.1]), A([1.0, 1.0, 0.86, 0.70, 0.56, 0.32, 0.11, 0.0, -0.06])


def barn(p, c):
    return np.interp(p, _GP, _GV)


def roof_uv(q, nr):
    """Rows of shingles follow the height; the other way they run along the eaves, chosen per face. Metres."""
    side = np.abs(nr[:, 0]) > np.abs(nr[:, 1])
    slope = np.sqrt(np.clip(1 - nr[:, 2] ** 2, 0.3, 1))
    return np.stack([np.where(side[:, None], q[:, :, 1], q[:, :, 0]), q[:, :, 2] / np.median(slope)], 2)


def lines(lo, hi, n, breaks=()):
    """n + 1 grid lines from lo to hi; the nearest ones are moved onto the breaks."""
    x = np.linspace(lo, hi, n + 1)
    for q in breaks:
        if lo < q < hi:
            x[1 + int(np.argmin(np.abs(x[1:-1] - q)))] = q
    return np.sort(x)


class House:
    def __init__(self, s, q=0, ground=None):
        """s: a line of layout05 (SHOPS or HOUSES). ground(x, y) -> height, in local coordinates."""
        self.s, self.q, self.seed = s, q, s["seed"]
        self.rng = np.random.default_rng(self.seed)               # the shape of the house: never add a draw, positions of chimneys and doors are agreed with others
        self.rng2 = np.random.default_rng(self.seed + 5000)       # everything that came later
        self.ground = ground or (lambda x, y: np.zeros(np.broadcast(A(x), A(y)).shape))
        self.b, self.shop, self.design = B(), s["kind"] == "shop", s["design"]
        self.lit0 = L.lit_at(s["x"], s["y"])                       # when the wave reaches this house: for its roof
        self.fine = q > 0 and self.design not in ("round", "bakery") and s["id"] != "shop_sweets" and (self.shop or s["y"] < -40 and abs(s["x"]) < 45)      # the row at the shore and the street: real shingles, a lip of snow above them (roof05.py)
        self.pitch, self.ovs, self.ovf, self.jet, self.sag, lean, h0, h1 = DESIGN[self.design]
        r = self.rng
        n = max(1, s["floors"])
        if self.shop:                                            # neighbours stand close together
            self.ovs, h0, h1 = 0.24, 3.05, 2.65 if n == 2 else 2.4      # (the gap to the neighbour is 0.6 to 0.7 m)
            if self.design in ("cross", "hip", "turret"):
                self.ovs = 0.30
        h0, h1 = h0 * r.uniform(0.96, 1.05) if not self.shop else h0, h1 * r.uniform(0.95, 1.07)
        self.pitch += r.uniform(-3, 3)
        r.integers(0, 3)                                         # (kept: the draws of the shape follow)
        self.wall, self.timber = ("plaster", s["wallc"]), ("timber" if s["trim"] == "wood" else "paint", L.TRIM[s["trim"]])
        self.roofmat, self.paint = ("roof", L.ROOF[s["roof"]]), ("paint", L.PAINT[s["paint"]])
        r.random()
        self.trim = self.timber if s["trim"] in ("cream", "white") else ("paint", L.TRIM["white"])                                  # frames of windows
        self.stone = ("stone", ("#8F93AE", "#9A94B4", "#7F8BAA")[int(r.integers(0, 3))])
        # ---- floors: (z0, z1, half width, y front, y back)
        w, d = s["w"], s["d"]
        hx, yf, yb, z = w / 2 - 0.04, -d / 2, d / 2, 0.0
        self.levels = []
        for i in range(n):
            if i:
                hx, yf, yb = hx + (0.0 if self.shop else 0.06), yf - self.jet * (1 if i == 1 else 0.6), yb + 0.05
            z1 = z + (h0 if i == 0 else h1)
            self.levels.append([z, z1, hx, yf + (L.RECESS if self.shop and i == 0 else 0.0), yb])
            z = z1
        self.h, self.hx, self.yf, self.yb = z, hx, yf, yb
        self.ym = (yf + yb) / 2
        self.t = 0.20                                            # thickness of the roof, measured straight down
        self.make_roof(r)
        # ---- how it leans and bulges
        self.lean_f = lean * r.uniform(0.7, 1.4)
        self.lean_s = r.uniform(-1, 1) * (0.008 if self.shop else 0.030)
        self.bulge, self.twist = r.uniform(0.012, 0.030) * (0.6 if self.shop else 1), r.uniform(-1, 1) * (0.010 if self.shop else 0.035)
        self.n1, self.n2, self.n3 = (Wobble(self.seed * 7 + i) for i in range(3))
        self.chimneys, self.doors = [], []
        self.stacks, self.later, self.bare = [], [], []
        self.rng3, self.turn = np.random.default_rng(self.seed + 9100), 0.0      # phase B2: what roofs carry (skylights, more dormers, slides, melted snow)
        self.tone, self.windy = self.rng3.random() if self.design != "bakery" else 0.4, self.rng3.uniform(-0.12, 0.20)      # shade of the snow and how much of it the wind has taken
        self.warmed = self.rng3.random() < 0.72                                         # somebody has the stove on
        self.f0, self.trodden = self.f, None
        if not self.shop and self.design not in ("round", "bakery"):
            self.sagging(self.rng3)
        r2, self.slid = self.rng2, None
        if self.design not in ("round", "bakery") and (s["id"] in SLID or (not self.shop and s["id"] not in SLID and r2.random() < 0.22)):      # one or two spots where it has slid off
            along = self.design in ALONG_Y
            half = (self.yb - self.yf if along else 2 * self.hx) / 2
            side = 1.0 if not along else float(r2.choice([-1, 1]))
            c = (self.ym if along else 0.0) + r2.uniform(-0.45, 0.45) * half
            wide = r2.uniform(1.3, 2.1)
            self.slid = (c, wide, side, along)
            self.bare = [self.bare_spot(c, wide, r2.uniform(0.40, 0.62), side)]

    # ================================================================ the roof as a height field
    def make_roof(self, r):
        d, hx, h, t = self.design, self.hx, self.h + self.t, math.tan(math.radians(self.pitch))
        self.curl = r.uniform(0.26, 0.42)
        g = barn if d == "gambrel" else bell
        c, sag = self.curl, self.sag * r.uniform(0.8, 1.25)
        if self.shop:
            sag *= 0.8
        tip = 0.35 * sag
        X, Y0, Y1 = hx + self.ovs, self.yf - self.ovf, self.yb + (0.30 if self.shop else self.ovf * 0.8)
        ym, Yh = (Y0 + Y1) / 2, (Y1 - Y0) / 2
        self.X, self.Y0, self.Y1, self.breaks = X, Y0, Y1, ([0.0], [ym])
        if d in ALONG_Y:
            pw = hx / X
            R = h + hx * t * (0.92 if d == "gambrel" else 1.0)
            rise = (R - h) / (1 - g(pw, c))
            zE = R - rise

            def f(x, y):
                q = g(np.abs(x) / X, c)
                v = np.clip((y - ym) / Yh, -1.05, 1.05)
                return zE + rise * q - (sag * (1 - v * v) - tip * np.abs(v) ** 3) * (0.3 + 0.7 * q)
            if d == "gambrel":
                self.breaks = ([-0.6 * X, 0.0, 0.6 * X], [])
            if d == "halfhip":
                f0, zc = f, zE + rise * r.uniform(0.56, 0.66)

                def f(x, y):
                    e = np.minimum(y - Y0, Y1 - y)
                    return smin(f0(x, y), zc + 1.25 * e, 0.22)
        else:
            D = (self.yb - self.yf) / 2
            pw = min(0.97, 1 - (self.ovf / Yh) * 0.9)
            R = h + D * t
            rise = (R - h) / (1 - g(pw, c))
            zE = R - rise

            def f(x, y):
                q = g(np.abs(y - ym) / Yh, c)
                u = np.clip(x / X, -1.05, 1.05)
                return zE + rise * q - (sag * (1 - u * u) - tip * np.abs(u) ** 3) * (0.3 + 0.7 * q)
            if d == "hip":
                f0, rise2 = f, rise * X / Yh * 1.35

                def f(x, y):
                    return smin(f0(x, y), zE + rise2 * g(np.abs(x) / X, c), 0.25)
            if d == "cross":
                f0 = f
                xw, ww = r.choice([-1, 1]) * 0.10 * hx, hx * r.uniform(0.56, 0.64)
                rw = min(rise * 1.0, ww * math.tan(math.radians(self.pitch + 5)) * 1.25)
                self.xw, self.ww = xw, ww

                def f(x, y):
                    wing = zE + rw * g(np.minimum(np.abs(x - xw) / ww, 1.6), c) + 0.05
                    return np.where(y < ym, smax(f0(x, y), wing, 0.10), f0(x, y))
                self.breaks = ([xw], [ym])
        self.f, self.zE, self.ridge = f, zE, float(R)

    def sagging(self, r):
        """Old rafters: the ridge hangs down in one place. Walls, gables and chimney keep the heights of f0."""
        f, along = self.f0, self.design in ALONG_Y
        if r.random() < 0.30:
            return
        amp, v0 = r.uniform(0.16, 0.40), r.uniform(-0.35, 0.35)
        ym, Yh, zE, H = (self.Y0 + self.Y1) / 2, (self.Y1 - self.Y0) / 2, self.zE, self.ridge - self.zE

        def g(x, y):
            z = f(x, y)
            v = (y - ym) / Yh if along else x / self.X
            return z - amp * np.exp(-((v - v0) / 0.42) ** 2) * smooth(0.90, 0.45, np.abs(v)) * (0.25 + 0.75 * np.clip((z - zE) / H, 0, 1) ** 2)
        self.f = g

    def under(self, x, y):
        return self.f(x, y) - self.t

    # ================================================================ the four slopes
    @contextmanager
    def turned(self, t):
        """Inside, the slope that looks to the quarter turn t (0 front, 90 local +X, 180 back, -90) is the front slope towards -Y; draws come from rng3."""
        c, sn = round(math.cos(math.radians(t))), round(math.sin(math.radians(t)))
        keep = {k: getattr(self, k) for k in ("f", "yf", "ym", "turn", "rng", "rng2")}
        f = self.f
        self.f = lambda x, y: f(c * A(x) - sn * A(y), sn * A(x) + c * A(y))
        self.yf, self.ym = {0: (self.yf, self.ym), 180: (-self.yb, -self.ym), 90: (-self.hx, 0.0), -90: (-self.hx, 0.0)}[t]
        self.turn, self.rng, self.rng2 = t, self.rng3, self.rng3
        try:
            with self.b.at(R=rot(z=t)):
                yield (lambda x, y: (c * x - sn * y, sn * x + c * y)), (lambda x, y: (c * x + sn * y, -sn * x + c * y))      # into the house and back
        finally:
            for k, v in keep.items():
                setattr(self, k, v)

    def slopes(self):
        """[(how much it faces the lake, -1..1, quarter turn)], the best first: the reveal of SH010 looks from the lake."""
        a, out = math.radians(self.s["yaw"]), []
        for t in (90, -90) if self.design in ALONG_Y else (0, 180):
            k = a + math.radians(t)
            out.append((math.cos(k), t))                       # the slope looks to (sin k, -cos k)
        return sorted(out, reverse=True)

    def extras(self):
        """What makes one roof different from the next: a lit skylight or two, a dormer where the plane is large and bare, a place where the snow has slid or cracked."""
        r, d = self.rng3, self.design
        if d in ("round", "bakery"):
            return
        (k0, t0), (_, t1) = self.slopes()
        taken = d in ("cottage", "cross", "hip", "turret") and t0 == 0           # there the dormer or the wing already is
        half = (self.yb - self.yf) / 2 if d in ALONG_Y else self.hx
        spots, used = [], []
        if not self.shop and not taken and k0 > 0.3 and r.random() < 0.55:
            n = 2 if half > 3.5 and r.random() < 0.5 else 1
            with self.turned(t0) as (into, back):
                mid = back(0.0, (self.yf + self.yb) / 2 if d in ALONG_Y else 0.0)[0] if d in ALONG_Y else 0.0
            for i in range(n):
                spots.append(("dormer", t0, (0.0 if n == 1 else (-1) ** i * 0.46) * half + r.uniform(-0.3, 0.3)))
        elif r.random() < (0.35 if self.shop else 0.75):
            for i in range(1 if r.random() < 0.6 else 2):
                spots.append(("sky", t0 if not taken or r.random() < 0.5 else t1, r.uniform(0.25, 0.60) * half * (-1) ** (i + int(r.integers(0, 2)))))
        if not self.shop and r.random() < 0.40:
            spots.append(("sky", t1, r.uniform(-0.5, 0.5) * half))
        for what, t, u in spots:
            with self.turned(t) as (into, back):
                c0 = back(0.0, self.level(1.0)[3] * 0.5 + self.level(1.0)[4] * 0.5)[0] if d in ALONG_Y else 0.0
                x = u + c0
                pot = [back(px, py)[0] for px, py, _ in self.stacks]
                for _ in range(6):                                                     # not into a chimney, a dormer or each other
                    if all(abs(x - v) > 1.25 for v in pot + [v for q, v in used if q == t]) and not (t == 0 and d == "cottage" and abs(abs(x) - 0.27 * self.s["w"]) < 1.3) and not (t == 0 and d in ("cross", "hip") and abs(x) < 1.9):
                        break
                    x = c0 + r.uniform(-0.7, 0.7) * half
                else:
                    continue
                used.append((t, x))
                self.roofed = used
                if what == "dormer":
                    self.dormer(x, r.uniform(1.05, 1.3))
                else:
                    self.skylight(x, r.uniform(0.40, 0.62), back)
        if not self.shop:
            along = d in ALONG_Y
            Y = (self.Y1 - self.Y0) / 2
            c0, L_ = ((self.Y0 + self.Y1) / 2, Y) if along else (0.0, self.X)
            side = {0: 1.0, 180: -1.0, 90: 1.0, -90: -1.0}
            if self.slid is None and r.random() < 0.62:                                 # slid off, from the eave upwards
                self.bare.append(self.bare_spot(c0 + r.uniform(-0.55, 0.55) * L_, r.uniform(1.3, 3.0), r.uniform(0.28, 0.60), side[t0], seed=int(r.integers(1, 90))))
            if r.random() < 0.45:                                                       # a crack, no longer used: from far away it is a scratch. Its draws stay
                (lambda *_: None)(self.crack(c0 + r.uniform(-0.3, 0.3) * L_, r.uniform(1.6, 3.6), r.uniform(0.70, 0.82), side[t0 if r.random() < 0.7 else t1], seed=int(r.integers(1, 90))))

    def aloft(self):
        """What the lens sees from the lake (SH010) and from above (SH060, SH100, SH130), where a village is all roofs. Icing on a gingerbread house: a cap of snow that runs down
        from the ridge in drips, a broad band of coloured shingles, a thick roll of snow at the eave; big bulbs along the ridge and on the roll. On the houses behind the first ring
        one dormer more in the colour of the wall. Own numbers."""
        r, s, d = np.random.default_rng(self.seed + 8800), self.s, self.design
        if not self.q or d in ("round", "bakery"):
            return
        along = d in ALONG_Y
        c0, half = ((self.Y0 + self.Y1) / 2, (self.Y1 - self.Y0) / 2) if along else (0.0, self.X)
        side = {0: 1.0, 180: -1.0, 90: 1.0, -90: -1.0}
        (_, t0), (_, t1) = self.slopes()
        near = self.shop or s["id"].startswith("ring1")                                 # seen from below and close
        used = [v for q, v in getattr(self, "roofed", []) if q == t0]
        taken = d in ("cottage", "cross", "hip", "turret") and t0 == 0
        if not near and not taken and len(used) < 2:
            with self.turned(t0) as (into, back):
                mid = back(0.0, c0)[0] if along else 0.0
                pot = [back(px, py)[0] for px, py, _ in self.stacks]
                for u in sorted(np.linspace(-0.62, 0.62, 9) * half + mid, key=lambda u: -min([abs(u - v) for v in pot + used] + [9.0]) + 0.3 * r.random()):
                    if all(abs(u - v) > 1.45 for v in pot + used):
                        self.rng = self.rng2 = r
                        self.dormer(float(u), r.uniform(1.05, 1.3))
                        used.append(float(u))
                        break
        rolls = []
        for t in (t0, t1):
            roll, cap = r.uniform(0.74, 0.90) if near else r.uniform(0.58, 0.78), r.uniform(0.25, 0.40)
            if self.fine:
                roll, cap = roll * 0.25 + 0.44, cap * 0.5 + 0.09                          # 35 to 45 % of the slope in colour (00, 22:14)
            self.bare.append(self.iced(side[t], int(r.integers(1, 90)), roll, cap))
            street = self.shop and math.cos(math.radians(s["yaw"] + t + 90)) * -s["x"] > 1.0        # this slope looks into Main Street: there the bulbs hang under the edge
            if not street and not (s["id"].startswith("ring1") and t == 0):
                rolls.append((side[t], roll - 0.20))
        if d == "hip":                                                                  # its short sides are slopes too
            for e in (1.0, -1.0):
                self.bare.append(self.iced_end(e, int(r.integers(1, 90))))
        self.later.append(lambda: self.ridge_bulbs(r))                                  # when the snow lies
        self.later.append(lambda: self.roll_bulbs(r, rolls))

    def iced(self, side, seed, roll, cap):
        """The bare band between the roll of snow at the eave (roll: its width) and the cap on the ridge (cap: its share of the slope), whose lower edge hangs down in uneven round drips."""
        r, w, along = np.random.default_rng(self.seed * 13 + seed), Wobble(self.seed + 377 + seed), self.design in ALONG_Y
        S = self.X if along else (self.Y1 - self.Y0) / 2
        c0, half = ((self.Y0 + self.Y1) / 2, (self.Y1 - self.Y0) / 2) if along else (0.0, self.X)
        u, D = [-half - 1.0], []
        while u[-1] < half + 1.0:
            wide = r.uniform(0.85, 2.1) * (1.35 if self.fine else 1.0)
            D.append(min(r.uniform(0.30, 1.0) * (0.24 + 0.36 * wide), 0.30 * S) * (0.46 if self.fine else 1.0))
            u.append(u[-1] + wide)
        u, D = A(u), A(D)
        rim = 0.56 if self.fine else 0.42 if not self.shop else 0.30
        front, hip = side > 0 and not along, self.design == "hip"

        def raw(x, y):
            a = (y if along else x) - c0
            m = ((self.X - x * side) if along else (y - self.Y0) if side > 0 else (self.Y1 - y))       # metres from the eave, on the plan
            i = np.clip(np.searchsorted(u, a) - 1, 0, len(D) - 1)
            v = np.clip((a - u[i]) / (u[i + 1] - u[i]) * 2 - 1, -1, 1)
            hi = S * (1 - cap) - D[i] * (1 - np.abs(v) ** 2.4) ** 0.62 + 0.12 * w(a * 0.5, 0 * a, 0 * a + 2)
            lo = roll + 0.16 * w(a * 0.8, 0 * a, 0 * a) + 0.06 * w(a * 2.4, 0 * a, 0 * a + 5)
            edge = np.abs(a) - (half - rim - 0.10 * w(m * 1.3, 0 * a, 0 * a + 7) - (0.85 * np.maximum(m, 0) if hip else 0))
            d = np.maximum.reduce([lo - m, m - hi, edge])
            if front and self.design == "cross":                                              # the wing in front keeps its own snow
                d = np.maximum(d, self.ww * 1.05 + 0.25 - np.abs(x - self.xw))
            if front and self.design == "turret":
                d = np.maximum(d, a * (1 if self.seed % 2 else -1) - (self.hx - 2.0))
            return d

        def h(x, y):                                                                          # as metres to the outline, or the snow would fall off steeply at the sides of a drip and fold
            x, y, e = A(x), A(y), 0.04
            d = raw(x, y)
            return d / np.maximum(1.0, np.hypot(raw(x + e, y) - raw(x - e, y), raw(x, y + e) - raw(x, y - e)) / (2 * e))
        h.slope = (along, side, False)
        return h

    def iced_end(self, side, seed):
        """The same on the short side of a hipped roof: a triangle that keeps its snow along both hips and at the eave."""
        w, c0, Yh = Wobble(self.seed + 477 + seed), (self.Y0 + self.Y1) / 2, (self.Y1 - self.Y0) / 2

        def h(x, y):
            x, y = A(x), A(y)
            a, m = np.abs(y - c0), self.X - x * side
            d = np.maximum((0.64 if self.fine else 0.66) + 0.12 * w(y * 0.9, 0 * y, 0 * y) - m, (a - (Yh - (0.50 if self.fine else 0.30) - 1.28 * m)) / 1.62)
            return np.maximum(d, m - (0.72 if self.fine else 0.62) * Yh - 0.16 * np.cos(y * 4.3 + seed)) + 0.05 * w(x * 2, y * 2, 0 * x)
        h.slope = (True, side, True)
        return h

    def roll_bulbs(self, r, rolls):
        """Big bulbs on the roll of snow along the eaves."""
        along, S = self.design in ALONG_Y, self.X if self.design in ALONG_Y else (self.Y1 - self.Y0) / 2
        lo, hi = (self.Y0, self.Y1) if along else (-self.X, self.X)
        a = np.arange(lo + 0.35, hi - 0.30, 0.20)
        for side, m in rolls:
            c = side * (self.X - m) if along else self.Y0 + m if side > 0 else self.Y1 - m
            z = A([self.top_z(c, v) if along else self.top_z(v, c) for v in a])
            ok = np.abs(z - np.median(z)) < 0.45                                                  # not over a dormer, a wing or a place where the roll has broken off
            if self.design in ("cross", "turret", "cottage", "hip") and side > 0 and not along:
                continue                                                                      # there the front has its own strings
            P = np.stack([0 * a + c, a, z] if along else [a, 0 * a + c, z], 1)
            self.rng5 = r
            for part in np.split(np.arange(len(a)), np.flatnonzero(np.diff(ok.astype(int))) + 1):
                if ok[part[0]] and len(part) > 5:
                    self.on_top(P[part], 0.70)

    def ridge_bulbs(self, r):
        """Big bulbs that lie on the snow along the ridge, with a gap at the chimney."""
        along = self.design in ALONG_Y
        lo, hi, c = (self.Y0, self.Y1, 0.0) if along else (-self.X, self.X, (self.Y0 + self.Y1) / 2)
        a = np.arange(lo + 0.30, hi - 0.25, 0.20)
        z = A([max(self.top_z(c + o, v) if along else self.top_z(v, c + o) for o in (-0.12, 0.0, 0.12)) for v in a])
        ok = z > np.max(z) - 1.1
        for px, py, w in self.stacks:
            u, o = (py, px) if along else (px, py)
            ok &= ~((np.abs(a - u) < w * 0.5 + 0.30) & (abs(o - c) < w * 0.5 + 0.35))
        if self.design == "turret":
            ok &= a * (1 if self.seed % 2 else -1) < self.hx - 1.6
        P = np.stack([0 * a + c, a, z + 0.045] if along else [a, 0 * a + c, z + 0.045], 1)
        self.rng5 = r
        for part in np.split(np.arange(len(a)), np.flatnonzero(np.diff(ok.astype(int))) + 1):
            if ok[part[0]] and len(part) > 5:
                self.on_top(P[part], 0.62)

    def on_top(self, P, step):
        """A string of fat bulbs that sit in the snow and light nothing: no line in bulbs.json."""
        self.string(P, step, 0.72 if self.s["id"] == "shop_sweets" else 1.0, "ridgebulb")                    # (the sweet shop stands close behind the two in SH140)
        self.strung.pop()

    def street_edge(self):
        """Shops with their gable to the street show the lens of SH010 the slope that looks to the lake, from below and close: a white slab. What breaks it up: a painted board under the
        snow, icicles, on some a lit window in the roof, on others a place where the snow has slid and the tiles shine. Own numbers."""
        b, r = self.b, np.random.default_rng(self.seed + 6900)
        t = self.slopes()[0][1]
        side = {90: 1.0, -90: -1.0}[t]
        self.street = side
        y0, y1 = self.Y0 + 0.03, min(self.Y0 + 4.6, self.Y1 - 0.3)
        y = np.linspace(y0, y1, 12)
        x = side * (self.X + 0.030)
        z = np.array([float(self.f(side * self.X, v)) for v in y]) - self.t * 0.55
        b.bar([(x, v, w - 0.10) for v, w in zip(y, z)], (0, 0, 1), (side, 0, 0), 0.34, 0.055, ("paint", L.PAINT[self.s["paint"]]), 0.012)
        b.bar([(x + side * 0.012, v, w - 0.265) for v, w in zip(y, z)], (0, 0, 1), (side, 0, 0), 0.075, 0.10, self.trim, 0.014)
        self.fringe = [(x + side * 0.10, float(v), float(np.interp(v, y, z)) - 0.02) for v in np.arange(y0 + 0.15, y1, 0.15)]
        for i, p in enumerate(self.fringe):
            l = 0.13 + 0.15 * r.random() + 0.34 * r.random() ** 3
            if r.random() < 0.82:
                b.inst(("icicle", i % 3), (p[0], p[1] + r.uniform(-0.05, 0.05), p[2]), None, (0.55 + l, 0.55 + l, l), own=0.5)
        k = LAKEWARD.get(self.s["id"], "")
        if "w" in k:
            keep, self.rng3 = self.rng3, r
            with self.turned(t) as (into, back):
                self.skylight(back(0.0, self.Y0 + 2.05)[0], 0.52, back)
            self.rng3 = keep
        if "s" in k:
            self.bare.append(self.bare_spot(self.Y0 + (1.25 if "w" not in k else 4.2), 1.35, 0.55, side, seed=9))

    def skylight(self, x, p, back):
        """A lit window lying in the roof. Its warmth keeps the snow away and draws a wet streak down from it. Inside turned(). p: 0 ridge .. 1 eave."""
        b, r = self.b, self.rng3
        eave = -self.X if self.design in ALONG_Y else (self.Y0 if self.turn == 0 else -self.Y1)
        y, w, h, e = self.ym + (eave - self.ym) * p, r.uniform(0.72, 0.98), r.uniform(0.85, 1.15), 0.3
        z = float(self.f(x, y))
        up = A((0, 2 * e, float(self.f(x, y + e) - self.f(x, y - e))))
        up /= np.linalg.norm(up)
        n = np.cross((1, 0, 0), up)
        warm = LIGHTS[int(r.integers(0, len(LIGHTS)))]
        level = r.uniform(0.75, 1.25)
        a = math.radians(self.s["yaw"] + self.turn)
        at = L.lit_at(self.s["x"] + x * math.cos(a) - y * math.sin(a), self.s["y"] + x * math.sin(a) + y * math.cos(a), r.uniform(-0.012, 0.012))
        with b.frame((x, y, z), (1, 0, 0), up, n):
            b.block((0, 0, 0.11), (w + 0.30, h + 0.30, 0.36), self.timber, 0.02)
            b.inst(("window", round(w, 1), round(h, 1), 0.0, 1, int(r.random() < 0.5), 0), (0, 0, 0.27), None, (w / round(w, 1), h / round(h, 1), 1), tint2=self.trim[1], glow=tuple(v * level for v in _linear(warm)), lit_at=at)
            b.block((0, h / 2 + 0.17, 0.26), (w + 0.30, 0.22, 0.30), SNOW, 0.09, smooth_=True)          # what has gathered above it
        half, wb = abs(up[1]) * h / 2, Wobble(self.seed + 311)
        run = r.uniform(0.5, 1.4) * (0.1 if self.fine else 1.0)                              # (a long wet streak through the coloured band looks like a dagger)

        def hole(u, v):
            i, j = back(A(u), A(v))
            i = i - x + 0.10 * wb(j * 1.4, 0 * j, 0 * j)
            j = np.where(j < y, np.minimum(0, j - y + run * smooth(0.55, 0.1, np.abs(i) / w)), j - y)
            return np.maximum(np.abs(i) - w / 2 - 0.15, np.abs(j) - half - 0.15)
        hole.pane = True
        self.bare.append(hole)

    # ================================================================ leaning
    def warp(self, P):
        x, y, z = P.T
        h, top = self.h, self.ridge
        t = np.clip(z / top, 0, 1.4)
        k = 1 + self.bulge * np.sin(math.pi * np.clip(z / h, 0, 1))
        x, y = x * k, y * k - self.lean_f * np.maximum(z, 0)
        x = x + self.lean_s * np.maximum(z, 0)
        a = self.twist * t
        x, y = x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)
        amp = 0.055 * smooth(0.1, 2.0, z)
        fr = 0.42
        return np.stack([x + amp * self.n1(x * fr, y * fr, z * fr), y + amp * self.n2(x * fr, y * fr, z * fr), z + 1.1 * amp * self.n3(x * fr, y * fr, z * 0.3)], 1)

    def level(self, z):
        for l in self.levels:
            if z < l[1] - 1e-6:
                return l
        return self.levels[-1]

    def place(self, face, s, z, out=0.0):
        """(point, direction to the right, outward direction) on a wall."""
        _, _, hx, yf, yb = self.level(z)
        ym = (yf + yb) / 2
        return {"F": ((s, yf - out, z), (1, 0, 0), (0, -1, 0)), "B": ((-s, yb + out, z), (-1, 0, 0), (0, 1, 0)),
                "L": ((-hx - out, ym - s, z), (0, -1, 0), (-1, 0, 0)), "R": ((hx + out, ym + s, z), (0, 1, 0), (1, 0, 0))}[face]

    def on(self, face, s, z, out=0.0):
        p, u, n = self.place(face, s, z, out)
        return self.b.frame(p, u, (0, 0, 1), n)

    def span(self, face, z):
        _, _, hx, yf, yb = self.level(z)
        return hx if face in "FB" else (yb - yf) / 2

    def ceiling(self, face, s, z=None):
        """How high the wall reaches at this place."""
        p, _, _ = self.place(face, s, self.h if z is None else z)
        return float(self.f0(p[0], p[1]) - self.t)

    def lit(self, face, s, z):
        """lit_at of a window: distance from the tree of this very window, plus a little chance."""
        p, _, _ = self.place(face, s, z)
        a = math.radians(self.s["yaw"] + self.turn)
        x, y = self.s["x"] + p[0] * math.cos(a) - p[1] * math.sin(a), self.s["y"] + p[0] * math.sin(a) + p[1] * math.cos(a)
        return L.lit_at(x, y, self.rng.uniform(-0.012, 0.012))

    # ================================================================ parts
    def walls(self):
        b, q = self.b, self.q
        nf, ns = 12 + 6 * q, 8 + 4 * q
        rows = 3 + q
        extra = [self.xw] if self.design == "cross" else [0.0]
        P = []
        for i, (z0, z1, hx, yf, yb) in enumerate(self.levels):
            last = i == len(self.levels) - 1
            xs, ys = lines(-hx, hx, nf, [e for e in extra]), lines(yf, yb, ns, [self.ym])
            ring = np.concatenate([np.c_[xs[:-1], np.full(nf, yf)], np.c_[np.full(ns, hx), ys[:-1]], np.c_[xs[:0:-1], np.full(nf, yb)], np.c_[np.full(ns, -hx), ys[:0:-1]]])
            top = self.under(ring[:, 0], ring[:, 1]) + 0.05 if last else np.full(len(ring), z1)
            for t in np.linspace(0, 1, rows + (3 if last else 1)):
                P.append(np.c_[ring, z0 + (np.maximum(top, z0 + 0.5) - z0) * t])
        b.loft(P, self.wall, caps=False)
        if not self.shop:                                        # plinth, deep enough for any slope
            z0, _, hx, yf, yb = self.levels[0]
            c = [(-hx, yf), (hx, yf), (hx, yb), (-hx, yb)]
            low = min(0.0, float(np.min(self.ground(*A(c).T)))) - 0.8
            b.block((0, (yf + yb) / 2, (low + 0.42) / 2), (2 * hx + 0.14, yb - yf + 0.14, 0.42 - low), self.stone, bevel=0.06)      # 1 cm behind the corner posts and door frames

    def roof(self):
        b, q = self.b, self.q
        nx, ny = 14 + 8 * q, 12 + 6 * q
        xs, ys = lines(-self.X, self.X, nx, self.breaks[0]), lines(self.Y0, self.Y1, ny, self.breaks[1])
        gx, gy = np.meshgrid(xs, ys, indexing="ij")
        z = self.f(gx, gy)
        b.tiles(np.stack([gx, gy, z], 2), roof_uv, self.roofmat if self.design == "bakery" else (*self.roofmat, 0.45 if self.fine else 1.2), lit=self.lit0)      # where the snow is gone the roof lies in the shade of the moon: lighter wood, or it reads as a hole
        pale = self.shop and self.s["wall"] in ("raspberry", "teal", "plum", "coral", "mustard", "sky")                  # their shutters are pale: seen from the street the boards would be one more white slab
        under = ("paint", L.PAINT[self.s["paint"]] if pale else self.s["shut"]) if "shut" in self.s and self.design != "bakery" else self.timber                 # from the street one looks up at the boards under the overhang: the tone of the shutters, with white rafters
        b.sheet(np.stack([gx, gy, z - self.t], 2), under, up=(0, 0, -1), smooth_=False)
        if self.design in ALONG_Y and self.q:
            y0, y1 = self.Y0 + 0.10, self.yf + 0.02
            d = np.r_[0, np.cumsum(np.hypot(np.diff(xs), np.diff(self.f(xs, 0 * xs + y0))))]
            for u in np.arange(0.30, d[-1] - 0.15, 0.50):
                x_ = float(np.interp(u, d, xs))
                g_ = float(self.f(x_ + 0.04, y0) - self.f(x_ - 0.04, y0)) / 0.08
                s_ = A((1, 0, g_)) / math.hypot(1, g_)
                b.bar([(x_, v, float(self.f(x_, v)) - self.t - 0.045 * math.hypot(1, g_)) for v in (y0, y1)], s_, (-s_[2], 0, s_[0]), 0.13, 0.10, self.trim, 0.012)
        rim = self.rim(nx + 1, ny + 1)
        top = np.stack([gx, gy, z], 2).reshape(-1, 3)[rim]
        b.loft([top - (0, 0, self.t), top], self.timber, caps=False)
        thick = 0.26 + 0.10 * self.rng.random()                    # the snow itself comes last, when the chimney stands
        self.later.append(lambda: self.snow(self.f, -self.X, self.X, self.Y0, self.Y1, thick, over=0.05 if self.shop else 0.12, hang=0.15 if self.shop else 0.19, holes=self.open_places(), ice=0.75))
        # barge boards along the front gable
        if self.design in ALONG_Y or self.design == "cross":
            x = np.linspace(-self.X, self.X, 25) if self.design != "cross" else np.linspace(self.xw - self.ww * 1.02, self.xw + self.ww * 1.02, 25)
            y = np.full(25, self.Y0 - 0.015)
            zz = self.f(x, y) - self.t * 0.75
            for a, c in ((0, 13), (12, 25)):
                P = np.stack([x, y, zz], 1)[a:c]
                T = np.gradient(P, axis=0)
                T /= np.linalg.norm(T, axis=1, keepdims=True)
                b.bar(P, np.cross((0, 1, 0), T), (0, 1, 0), 0.26, 0.07, self.trim)

    @staticmethod
    def rim(nx, ny):
        """Indices of the border of an nx x ny grid, once round."""
        i = lambda a, c: a * ny + c
        return [i(a, 0) for a in range(nx - 1)] + [i(nx - 1, c) for c in range(ny - 1)] + [i(a, ny - 1) for a in range(nx - 1, 0, -1)] + [i(0, c) for c in range(ny - 1, 0, -1)]

    # outline of a lip of snow, seen along the eave: how far out (0 the start of the curve, 1 the outermost point), and the height: above 0 in thicknesses, below 0 in hangs
    LIP = A([(0.22, 0.995), (0.45, 0.95), (0.66, 0.84), (0.83, 0.64), (0.945, 0.36), (1.0, 0.04), (0.975, -0.42), (0.88, -0.82), (0.74, -1.0), (0.60, -0.80)])

    # the same in layers, one for each snowfall, with a groove between them; the third number: how deep the groove is cut
    LAYERS = A([(0.22, 0.995, 0), (0.48, 0.95, 0), (0.72, 0.84, 0), (0.87, 0.68, 0), (0.91, 0.56, 0.09), (0.99, 0.40, 0), (1.04, 0.14, 0), (1.01, -0.10, 0.03), (0.97, -0.20, 0.10), (1.00, -0.42, 0), (0.93, -0.80, 0), (0.78, -1.0, 0), (0.60, -0.80, 0)])

    def snow(self, f, x0, x1, y0, y1, T, n=None, over=0.10, hang=0.16, inside=False, seed=0, press=None, holes=(), ice=0.0, grid=None, relief=0.27):
        """A quilt of snow on the height field f over a rectangle. It ends in a thick round lip: over is how far that reaches past the edge, hang how far it droops at the eaves
        (much less at the gables). inside: the edge lies on the roof instead. press(x, y, z): changes the finished top (the dent on the bakery). holes: functions (x, y) -> metres
        to the bare spot, negative inside; there the shingles show and the snow ends in a round shoulder. ice: chance of icicles."""
        b, r, own = self.b, np.random.default_rng(self.seed * 3 + 700 + seed), self.design == "bakery"      # the bakery's roof is a stage of its own and keeps its plain snow
        cell = (0.44, 0.25, 0.17)[self.q] if own else (0.44, 0.17, 0.13)[self.q]
        nx, ny = n or (int(np.clip((x1 - x0) / cell, 6, 76)), int(np.clip((y1 - y0) / cell, 6, 76)))
        w1, w2, w3 = Wobble(self.seed * 11 + 1 + seed), Wobble(self.seed * 11 + 2 + seed), Wobble(self.seed * 11 + 3 + seed)
        cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        m = min(0.30, 0.30 * hx, 0.30 * hy)                       # here the lip begins
        gx_, gy_ = grid if grid else (np.linspace(x0 + m, x1 - m, nx + 1), np.linspace(y0 + m, y1 - m, ny + 1))      # grid: own lines, denser where the camera comes close
        nx, ny = len(gx_) - 1, len(gy_) - 1
        x, y = np.meshgrid(gx_, gy_, indexing="ij")
        lipped = bool(holes) and self.fine and not inside and f is self.f
        if holes:
            gap = lambda u, v: np.minimum.reduce([h(u, v) for h in holes])
        if holes and not lipped:                                 # move the points near a bare spot onto its outline, then its edge is a line and not a staircase
            d, e = gap(x, y), 0.02
            gx, gy = (gap(x + e, y) - gap(x - e, y)) / (2 * e), (gap(x, y + e) - gap(x, y - e)) / (2 * e)
            k = (np.abs(d) < 0.6 * cell) / np.maximum(gx * gx + gy * gy, 0.25)
            x, y = np.clip(x - d * gx * k, x0 + m, x1 - m), np.clip(y - d * gy * k, y0 + m, y1 - m)
        e = 0.17
        firm = not own and not inside and f is self.f and self.design not in ("hip", "round")          # over a gable the snow is one thick cap with a round edge; folds there would look like cloth
        sides = L.open_sides(self.s) if self.shop else "LR"

        def gable(u, v):
            """1 at the edge over a gable .. 0 a metre further in."""
            if not firm:
                return 0.0 * u
            if self.design in ALONG_Y:
                d = np.minimum(v - y0, y1 - v) if not self.shop else v - y0
            else:
                d = np.minimum(u - x0 if "L" in sides else 9.0 + 0 * u, x1 - u if "R" in sides else 9.0 + 0 * u)
            return smooth(1.05, 0.20, d)
        cl = lambda u, v: f(np.clip(u, x0, x1), np.clip(v, y0, y1))

        def body(x, y):
            """(roof, smoothed roof, thickness of the snow measured straight up)"""
            raw = cl(x, y)
            base = (cl(x + e, y) + cl(x - e, y) + cl(x, y + e) + cl(x, y - e)) / 4
            sx, sy = (cl(x + e, y) - cl(x - e, y)) / (2 * e), (cl(x, y + e) - cl(x, y - e)) / (2 * e)
            steep = np.minimum(np.sqrt(1 + sx * sx + sy * sy), 2.0)
            low = np.clip((np.max(raw) - raw) / max(1e-6, np.ptp(raw)), 0, 1) if np.size(raw) > 1 else 0.5
            fold = np.sin(low * np.ptp(raw) * 4.6 + 2.2 * w3(x * 0.45, y * 0.45, 0 * x)) * smooth(0.08, 0.35, low) if np.size(raw) > 1 else 0       # it creeps down: thicker towards the eaves, in soft folds
            thin = 0 * raw
            if own:                                                  # shape as agreed; the rows of shingles show only away from the seats, the way up to them and the furrows
                s = low * np.ptp(raw) * 1.22
                wind = 0.62 * w2(x * 0.42 + 9, y * 0.42, 0 * x) + 0.30 * w1(x * 1.1, y * 1.1, 0 * x + 4)
                busy = np.maximum(smooth(2.6, 1.5, np.abs(y - 0.9)) * smooth(-2.2, -1.2, x), smooth(0.7, 0.35, np.abs(y)))
                thin = 0.0 * wind * busy                                  # no rows of shingles pressing through: from behind (SH150) they looked like corduroy
            if own or np.size(raw) == 1:
                t = T * steep * (0.82 + 0.36 * low + 0.40 * w2(x * 0.55, y * 0.55, 0 * x) + 0.20 * w1(x * 1.5, y * 1.5, 0 * x) + relief * fold)
            else:                                                    # it creeps down in tongues that lie over each other, each with a round lower lip
                s = low * np.ptp(raw) * 1.22
                ph = s / 1.55 + 0.42 * w3(x * 0.5, y * 0.5, 0 * x) + 0.10 * w1(x * 2.0, y * 2.0, 0 * x)
                fr = ph - np.floor(ph)
                tongue = np.where(fr < 0.80, (fr / 0.80) ** 1.4, 1 - smooth(0.80, 1.0, fr)) * smooth(0.0, 0.9, s)
                wind = 0.62 * w2(x * 0.42 + 9, y * 0.42, 0 * x) + 0.30 * w1(x * 1.1, y * 1.1, 0 * x + 4)              # the wind has been busy near the ridge
                thin = np.clip(0.10 + self.windy * (1 if not self.shop else 0.6) + wind + 0.36 * smooth(1.5, 0.1, s) + 0.22 * smooth(0.0, 0.10, fr) * smooth(0.45, 0.10, fr) - 0.55 * tongue, 0, 1)
                soft = 0.45                                                                            # gentle lumps, and no rows of shingles pressing through:
                thin = 0 * thin - 1.0                                                                  # seen along the slope they are pleats, seen from the lake dark scratches
                t = T * steep * (0.66 + 0.18 * (1 - soft) + 0.30 * low + soft * (0.36 * w2(x * 0.55, y * 0.55, 0 * x) + 0.16 * w1(x * 1.5, y * 1.5, 0 * x) + 0.62 * tongue)) * (1 - 0.62 * thin)
                g_ = gable(x, y)
                full_ = steep + np.maximum(0, 1.55 - steep) * np.clip(1 - low * 6, 0, 1)                    # as thick over the ridge as beside it, or the cap has a notch there
                t, thin = t * (1 - g_) + T * full_ * (1.02 + 0.13 * w2(x * 0.9, y * 0.9, 0 * x + 2) + 0.05 * w1(x * 2.2, y * 2.2, 0 * x)) * g_, thin * (1 - g_) - g_
            if holes and not lipped:
                d0 = gap(x, y)
                near_ = 0.40 * smooth(0.22, 0.02, d0) * own
                thin = np.where(near_ > 0, np.maximum(thin, near_), thin)
                d = np.clip(d0 / np.maximum(0.75 * t, 0.12), -1, 1)
                t = np.where(d > 0, t * np.sqrt(np.clip(1 - (1 - np.clip(d, 0, 1)) ** 2, 0, 1)), -0.12 * np.minimum(1, -d * 6))
            return raw, base, t, thin
        raw, base, t, thin = body(x, y)
        z = np.where(t > 0, np.maximum(base + t, raw + 0.6 * t), raw + t) + (0.012 if self.design != "gambrel" else 0.045)      # at the knee of a gambrel the shingles would come through
        if lipped:                                               # near a bare place it dives under the round lip, which is a body of its own
            z0_, s_ = z, smooth(0.27, 0.12, gap(x, y))
            z, t = z * (1 - s_) + (raw - 0.12) * s_, t * (1 - s_)
        if press is not None:
            z = press(x, y, z)
            if self.trodden is not None:                         # where feet have been: below 0
                thin = np.where(self.trodden > 0.02, -self.trodden, thin)
        P = np.stack([x, y, z], 2)
        tilt = math.sin(math.radians(self.pitch))
        SN = ("roofsnow" if self.trodden is None else "seatsnow", self.roofmat[1])
        lengthwise = f is self.f and self.design in ALONG_Y or f is not self.f           # uv: metres along the slope, counted like the rows of the shingles; metres along the eaves + 100 x shade of this roof
        row = lambda h, x, y: np.stack([h / tilt, (y if lengthwise else x) + 100 * round(self.tone * 50)], -1).reshape(-1, 2)
        fine = self.s["id"] == "shop_sweets" and self.q > 0 and not inside and f is self.f          # its cap stands against the sky of SH140, 5 m from the lens: twice as fine, on a smooth curve through the same points
        if fine:
            import stonework05
            two = lambda G: stonework05.finer(stonework05.finer(G, 0), 1)
            P2 = two(P)
            b.sheet(P2, SN, lit=self.lit0, uv=two(row(raw, x, y).reshape(nx + 1, ny + 1, 2)).reshape(-1, 2), tip=two(thin).ravel())
        else:
            b.sheet(P, SN, lit=self.lit0, uv=row(raw, x, y), tip=thin.ravel())
        gx_, gy_ = P[:, 0, 0], P[0, :, 1]
        if lipped:
            import roof05

            def whole(u, v):
                i, j = np.clip((u - gx_[0]) / (gx_[1] - gx_[0]), 0, nx - 1e-6), np.clip((v - gy_[0]) / (gy_[1] - gy_[0]), 0, ny - 1e-6)
                a, c = i.astype(int), j.astype(int)
                i, j = i - a, j - c
                return (z0_[a, c] * (1 - i) + z0_[a + 1, c] * i) * (1 - j) + (z0_[a, c + 1] * (1 - i) + z0_[a + 1, c + 1] * i) * j
            roof05.lips(self, gap, whole, self.top_z_all(gx_, gy_, P[:, :, 2]), (gx_[0], gx_[-1], gy_[0], gy_[-1]), SN, row)
            roof05.scales(self, self.roofmat[1])
        self.top_z = lambda u, v: float(np.interp(u, gx_, [np.interp(v, gy_, row) for row in P[:, :, 2]]))      # height of the finished snow
        if self.q and not inside and self.s["id"] in TRACKS:
            self.tracks(P, w3)
        # ---- the lip
        rim = self.rim(nx + 1, ny + 1)
        R = P.reshape(-1, 3)[rim]
        full = np.clip(t.reshape(-1)[rim] / T, 0, 1.6)            # 0 where the snow has slid off
        nr = np.stack([(R[:, 0] > x1 - m - 1e-4) * 1.0 - (R[:, 0] < x0 + m + 1e-4), (R[:, 1] > y1 - m - 1e-4) * 1.0 - (R[:, 1] < y0 + m + 1e-4)], 1)
        nr = nr + 0.35 * (np.roll(nr, 1, 0) + np.roll(nr, -1, 0))
        big = np.maximum(np.abs(nr).max(1, keepdims=True), 1e-6)
        nr = nr / big                                             # reaches the edge of the rectangle, corners included
        edge = R[:, :2] + nr * m
        ze = cl(edge[:, 0], edge[:, 1])
        fall = np.clip((cl(edge[:, 0] - nr[:, 0] * 0.35, edge[:, 1] - nr[:, 1] * 0.35) - ze) / 0.35, -0.2, 1.6)      # how steep the roof goes down here, outwards
        eave = smooth(0.15, 0.55, fall)
        u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(edge, axis=0), axis=1))]
        L_ = u[-1] + np.linalg.norm(edge[0] - edge[-1])
        ring = lambda w, k, o: w(np.cos(u / L_ * 2 * math.pi) * L_ * k / 6.28, np.sin(u / L_ * 2 * math.pi) * L_ * k / 6.28, 0 * u + o)
        wide, narrow = ring(w3, 0.75, 1.0), ring(w1, 2.3, 2.0)
        k = np.clip(full * 1.6, 0, 1)
        if not own and not inside and self.q and L_ > 8:                                # the lip has broken off here and there: a clean face, and the edge of the roof shows
            low_ = np.flatnonzero(eave > 0.4)
            for _ in range(int(r.integers(3, 6)) if len(low_) else 0):
                s0, half = float(u[low_[int(r.integers(0, len(low_)))]]), r.uniform(0.14, 0.60)
                away = np.abs((u - s0 + L_ / 2) % L_ - L_ / 2)
                k = np.minimum(k, np.where(eave > 0.4, smooth(half - 0.05, half + 0.09, away + 0.06 * narrow), 1))
        if fine:                                                                       # seen along the street against the sky (SH010 f360) broken pieces and small tongues are jagged fingers: one long soft lip
            k, narrow = np.clip(full * 1.6, 0, 1), 0.30 * narrow
        reach = -0.10 + 0 * u if inside else (over * (0.65 + 0.9 * eave) + 0.06 + 0.11 * wide + 0.045 * narrow) * k
        droop = (0.02 + 0 * u) if inside else np.maximum(0.03, hang * (0.45 + 1.15 * eave) * (1 + 0.45 * wide) + 0.11 * eave * np.clip(narrow - 0.15, 0, 1)) * (0.25 + 0.75 * k)
        if not own and not inside:                                                      # scalloped: every tongue ends where it likes
            reach = reach + 0.085 * eave * narrow * k
            droop = np.maximum(0.03, droop + eave * k * (0.13 * ring(w2, 1.5, 3.0) + 0.09 * np.clip(narrow, -0.2, 1)))
        if getattr(self, "street", 0) and f is self.f:                                   # there the painted board under the roof stays in sight (street_edge)
            droop = droop * (1 - 0.62 * smooth(5.2, 4.2, edge[:, 1] - y0) * (edge[:, 0] * self.street > 0) * eave)
        g_ = gable(edge[:, 0], edge[:, 1]) * np.clip(1 - 1.4 * eave, 0, 1)
        reach = reach * (1 - g_) + (0.145 + 0.025 * wide) * g_
        droop = droop * (1 - g_) + (0.135 + 0.025 * wide) * g_
        rows, tv = [R], np.maximum(R[:, 2] - cl(R[:, 0], R[:, 1]), -0.1)
        cut = ring(w2, 1.7, 8.0) if not own else 0 * u
        for s_, h, groove in (np.c_[self.LIP, np.zeros(len(self.LIP))] if own or fine or not self.q else self.LAYERS):
            out = s_ * (m + reach) - groove * np.clip(0.75 + 0.8 * cut, 0, 1.3) * k * (1 - g_)
            q = R[:, :2] + nr * out[:, None]
            z = cl(q[:, 0], q[:, 1]) - fall * np.maximum(0, out - m) * 0.55 - eave * k * 0.05 * s_ * s_
            rows.append(np.c_[q, z + np.where(tv > 0.02, np.where(h > 0, h * tv, h * droop), -0.10)])
        tl = thin.reshape(-1)[rim]
        fade = np.where(tl < 0, 1.0, 0.0)
        uv_, tip_ = np.concatenate([row(cl(q[:, 0], q[:, 1]) if i else raw.reshape(-1)[rim], q[:, 0], q[:, 1]) for i, q in enumerate(rows)]), np.concatenate([tl * np.maximum(fade, max(0.0, 1 - 0.4 * i)) for i in range(len(rows))])
        if fine:
            n_ = len(rows)
            more = lambda G: stonework05.finer(stonework05.finer(G.reshape(n_, len(R), -1), 1, True), 0)
            G = more(np.stack(rows))
            G[0] = P2.reshape(-1, 3)[self.rim(2 * nx + 1, 2 * ny + 1)]                       # meets the sheet point for point
            G[1] = (G[0] + G[2]) / 2 + (G[1] - (more(np.stack(rows))[0] + G[2]) / 2)
            b.loft(G, SN, lit=self.lit0, caps=False, smooth_=True, uv=more(uv_).reshape(-1, 2), tip=more(tip_).ravel())
        else:
            b.loft(rows, SN, lit=self.lit0, caps=False, smooth_=True, uv=uv_, tip=tip_)
        # ---- icicles under the eaves, in groups
        if ice and not inside:
            Q = rows[8 if len(rows) == 11 else 11]
            group = ring(w2, 0.9, 5.0)
            s0 = 0.0
            while s0 < L_:
                s0 += r.uniform(0.07, 0.30)
                i = int(np.searchsorted(u, s0 % L_)) % len(u)
                if eave[i] > 0.6 and k[i] > 0.8 and r.random() < ice * smooth(-0.35, 0.45, group[i]):
                    j = (i - 1) % len(u)
                    a_ = r.random()
                    p = Q[j] + (Q[i] - Q[j]) * a_
                    l_ = r.uniform(0.10, 0.26) + 0.42 * max(0, group[i]) * r.random() ** 1.5
                    g_ = 0.55 + 0.9 * l_
                    b.inst(("icicle", int(r.integers(0, 3))), (p[0], p[1], p[2] + 0.03), None, (g_, g_, l_))

    def tracks(self, P, w):
        """Paw prints in the snow of the roof: up from an eave, along the ridge, down on the other side. P: the grid of the snow. Small blue hollows, seen from 5 m and more."""
        b, r = self.b, np.random.default_rng(self.seed + 900)
        xs, ys, Z = P[:, 0, 0], P[0, :, 1], P[:, :, 2]
        along = self.design in ALONG_Y
        a0, a1, c0, c1 = (ys[0], ys[-1], xs[0], xs[-1]) if along else (xs[0], xs[-1], ys[0], ys[-1])

        def top(x, y):
            i, j = np.clip(np.interp(x, xs, np.arange(len(xs))), 0, len(xs) - 1.001), np.clip(np.interp(y, ys, np.arange(len(ys))), 0, len(ys) - 1.001)
            i0, j0, u, v = int(i), int(j), i % 1, j % 1
            return (Z[i0, j0] * (1 - u) + Z[i0 + 1, j0] * u) * (1 - v) + (Z[i0, j0 + 1] * (1 - u) + Z[i0 + 1, j0 + 1] * u) * v
        s, m = r.uniform(0.15, 0.35), (c0 + c1) / 2
        way = A([(a0 + (a1 - a0) * s, c0), (a0 + (a1 - a0) * (s + 0.10), c0 + (m - c0) * 0.75), (a0 + (a1 - a0) * (s + 0.25), m), (a0 + (a1 - a0) * (s + 0.45), m), (a0 + (a1 - a0) * (s + 0.55), m + (c1 - m) * 0.4), (a0 + (a1 - a0) * (s + 0.60), c1)])
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]
        for k, d in enumerate(np.arange(0.1, t[-1] - 0.1, 0.24)):
            p, q_ = (A([np.interp(v, t, way[:, 0]), np.interp(v, t, way[:, 1])]) for v in (d, d + 0.1))
            f = (q_ - p) / max(np.linalg.norm(q_ - p), 1e-6)
            p = p + A((-f[1], f[0])) * 0.075 * (-1) ** k + 0.10 * w(d * 0.8, 0, 3.0)
            x, y = (p[1], p[0]) if along else (p[0], p[1])
            e = 0.05
            gx, gy = (top(x + e, y) - top(x - e, y)) / (2 * e), (top(x, y + e) - top(x, y - e)) / (2 * e)
            n = A((-gx, -gy, 1.0)) / math.sqrt(1 + gx * gx + gy * gy)
            u = np.cross((0, 1, 0), n)
            u /= np.linalg.norm(u)
            with b.frame((x, y, top(x, y)), u, np.cross(n, u), n):
                b.ball((0, 0, 0.0), (0.050, 0.060, 0.007), ("paper", "#8FA6D2"), 9, 4)

    def crack(self, where, across, up, side=1.0, seed=0):
        """A long bare gap high on a slope, curved like a smile: the slab below has crept down. up: 0 eave .. 1 ridge."""
        w = Wobble(self.seed + 177 + seed)
        along = self.design in ALONG_Y
        S = self.X if along else (self.Y1 - self.Y0) / 2

        def h(x, y):
            a = (y if along else x) - where
            p = (self.X - x * side) / S if along else (y - self.Y0) / S if side > 0 else (self.Y1 - y) / S
            c = np.clip(np.abs(a) / (across / 2), 0, 1.5)
            wide = 0.24 * (1 - c ** 2)
            return np.where(p > 1.0, 1.0, np.maximum(np.abs((p - up) * S - 0.35 * c * c * -1 + 0.10 * w(a * 1.7, 0 * a, 0 * a)) - np.maximum(wide, -0.3), (np.abs(a) - across / 2) * 0.8) + 0.03 * w(x * 4, y * 4, 0 * x))
        return h

    def blown(self, where, half, up, high, side=1.0, seed=0):
        """An uneven oval on the upper part of a slope where the wind has taken the snow. up: 0 eave .. 1 ridge, its middle; high: half its height, both in parts of the slope."""
        w, along = Wobble(self.seed + 277 + seed), self.design in ALONG_Y
        S = self.X if along else (self.Y1 - self.Y0) / 2

        def h(x, y):
            a = (y if along else x) - where
            p = (self.X - x * side) / S if along else (y - self.Y0) / S if side > 0 else (self.Y1 - y) / S
            d = np.hypot(a / half, (p - up + 0.05 * np.sin(a * 2.1 + seed)) / high)
            return np.where(p > 0.95, 1.0, (d - 1) * min(half, high * S) + 0.13 * w(x * 1.9, y * 1.9, 0 * x))
        return h

    def bare_spot(self, where, across, up, side=1.0, seed=0):
        """A place on the slope towards -Y (or +-X) where the snow slid off: from the eave upwards. where: middle along the eave, across: width, up: 0..1 of the slope."""
        w = Wobble(self.seed + 77 + seed)
        if self.design in ALONG_Y:                               # slopes look to +-X
            def h(x, y):
                a, p = np.abs(y - where), (self.X - x * side) / self.X
                return np.maximum(a - across / 2 * (1 - 0.35 * np.clip(p / up, 0, 1)), (p - up) * self.X * 1.2) + 0.16 * w(x * 1.6, y * 1.6, 0 * x)
        else:
            Yh = (self.Y1 - self.Y0) / 2

            def h(x, y):
                a, p = np.abs(x - where), (y - self.Y0) / Yh if side > 0 else (self.Y1 - y) / Yh
                return np.maximum(a - across / 2 * (1 - 0.35 * np.clip(p / up, 0, 1)), (p - up) * Yh * 1.2) + 0.16 * w(x * 1.6, y * 1.6, 0 * x)
        return h

    @staticmethod
    def top_z_all(gx, gy, Z):
        """The finished sheet of snow as a function of (x, y), for arrays."""
        nx, ny = len(gx) - 1, len(gy) - 1

        def top(u, v):
            i, j = np.clip((u - gx[0]) / (gx[1] - gx[0]), 0, nx - 1e-6), np.clip((v - gy[0]) / (gy[1] - gy[0]), 0, ny - 1e-6)
            a, c = i.astype(int), j.astype(int)
            i, j = i - a, j - c
            return (Z[a, c] * (1 - i) + Z[a + 1, c] * i) * (1 - j) + (Z[a, c + 1] * (1 - i) + Z[a + 1, c + 1] * i) * j
        return top

    def open_places(self):
        """Where the roof is bare. Close to the lens only the coloured band, the ring round the chimney and the window in the roof."""
        rings = self.melt_rings()
        self.holes = rings + ([h for h in self.bare if hasattr(h, "slope") or hasattr(h, "pane")] if self.fine else self.bare)
        return self.holes

    def melt_rings(self):
        """Round every chimney the snow is gone for a hand's breadth; round a warm one much further, and below it the water has cut a streak."""
        out = []
        for x, y, w in self.stacks:
            wb = Wobble(self.seed + 41)
            if self.design in ("bakery", "round") or not self.warmed:
                out.append(lambda u, v, x=x, y=y, w=w, wb=wb: np.sqrt((np.maximum(np.abs(u - x) - w * 0.35, 0)) ** 2 + (np.maximum(np.abs(v - y) - w * 0.35, 0)) ** 2) - w * 0.22 - 0.13 - 0.05 * wb(u * 2, v * 2, 0 * u))
                continue
            wide, run = self.rng3.uniform(0.30, 0.52), self.rng3.uniform(0.7, 2.2)
            if self.fine:
                wide, run = 0.7 * wide, 0.5 + 0.1 * run
            along = self.design in ALONG_Y
            s_ = 1.0 if (x > 0 if along else y > (self.Y0 + self.Y1) / 2) else -1.0

            def ring(u, v, x=x, y=y, w=w, wb=wb):
                a, d = (v - y, (u - x) * s_) if along else (u - x, (v - y) * s_)         # across and down the slope
                a = a + 0.10 * wb(d * 1.6, 0 * d, 0 * d)
                k = np.clip(d / run, 0, 1)
                return np.sqrt(np.maximum(np.abs(a) - w * 0.35 * (1 - 0.7 * k), 0) ** 2 + np.maximum(np.where(d > 0, d - run, -d - w * 0.35), 0) ** 2) - (w * 0.22 + wide) * (1 - 0.62 * k) - 0.06 * wb(u * 2.4, v * 2.4, 0 * u)
            out.append(ring)
        return out

    def chimney(self, x, y, top=1.1, w=0.62, name=""):
        """top: metres above the roof at this place."""
        b, r = self.b, self.rng
        z0, z1 = float(self.f0(x, y)) - 0.7, max(float(self.f0(x, y)) + 0.6, self.ridge) + top
        n = 6
        t = np.linspace(0, 1, n)
        bx, by = r.uniform(-1, 1) * 0.16, r.uniform(-1, 1) * 0.10
        P = np.stack([x + bx * np.sin(t * 2.4) + bx * t * t, y + by * np.sin(t * 2.8), z0 + (z1 - z0) * t], 1)
        i = int(np.argmin(np.abs(P[:, 2] - z0 - 0.75)))
        self.stacks.append((float(P[i, 0]), float(P[i, 1]), w))
        mat = ("brick", "#8E5344") if r.random() < 0.6 else self.stone
        plain = name != "bakery" or not self.q
        if plain:
            b.bar(P, (1, 0, 0), (0, 1, 0), np.linspace(w * 1.12, w * 0.9, n), np.linspace(w * 1.05, w * 0.85, n), mat, 0.03)
        e = P[-1]
        R = rot(r.uniform(-5, 5), r.uniform(-5, 5), r.uniform(-8, 8))
        if not plain:                                                      # 6 m from the lens in SH140
            import stonework05
            stonework05.chimney(b, self.q, P, w, R)
            self.chimneys.append((name, tuple(b.world([e + (0, 0, 0.56)])[0]), 0.10))
            return
        b.block(e + (0, 0, 0.04), (w * 1.25, w * 1.18, 0.16), mat, 0.03, R=R)
        b.block(e + (0, 0, 0.19), (w * 1.28, w * 1.2, 0.20), SNOW, 0.085, R=R, taper=0.86, smooth_=True)
        b.lathe([(0.13, 0.1), (0.12, 0.30), (0.10, 0.48), (0.125, 0.52), (0.125, 0.56), (0.08, 0.56)], ("brick", "#A8623C"), e, seg=10)
        m = b.world([e + (0, 0, 0.56)])[0]
        self.chimneys.append((name or self.s["id"], tuple(m), 0.10))

    def window(self, face, s, z, w=0.86, h=1.12, arch=0.0, shutters=None, sill=True, dim=None, bars=(1, 1)):
        """An instance of parts05.window. shutters: a colour."""
        b, r = self.b, self.rng
        level = dim if dim is not None else (0.35 if r.random() < 0.16 else r.uniform(0.8, 1.15))
        warm = LIGHTS[int(r.integers(0, len(LIGHTS)))]
        if dim is None:                                          # one in nine is dark, one in five has only a night light; the rest differ by a factor of two
            k = self.rng2.random()
            level, warm = (0.012, warm) if k < 0.11 else (self.rng2.uniform(0.10, 0.28), "#FF9440") if k < 0.30 else (self.rng2.uniform(0.6, 1.25), warm)
        glow = tuple(v * level for v in _linear(warm))
        with self.on(face, s, z, getattr(self, "outby", 0.0)):
            with b.at(R=rot(z=r.uniform(-2.2, 2.2))):
                b.inst(("window", round(w, 2), round(h, 2), round(float(arch), 2), *bars, int(sill)), tint2=self.trim[1], glow=glow, lit_at=self.lit(face, s, z))
                for sg in (-1, 1) if shutters else ():
                    R = rot(y=-r.uniform(6, 26)) if sg > 0 else rot(y=r.uniform(6, 26)) @ rot(z=180)
                    b.inst(("shutter", round(w * 0.48, 2), round(h * 1.03, 2)), (sg * (w / 2 + 0.11), r.uniform(-0.02, 0.02), 0.05), R, tint=shutters)

    def door(self, face, s, w=1.02, h=2.05, z=0.0, wreath=True, out=0.0):
        """An instance of parts05.door with its threshold, and stairs down to the snow where the house stands on a slope. z: height of the threshold."""
        b, r = self.b, self.rng
        frame = self.stone[1] if r.random() < 0.5 else self.timber[1]
        with self.on(face, s, z + 0.1, out):
            b.inst(("door", round(w, 2), round(h, 2), int(wreath)), tint=self.paint[1], tint2=frame, glow=LIGHTS[0], lit_at=self.lit(face, s, 1.0))
        p, u, nr = self.place(face, s, z + 0.1, out)
        g = lambda k: float(self.ground(p[0] + nr[0] * k, p[1] + nr[1] * k))
        top, k = z + 0.1, 0.30                                       # one step after the other, until the snow is reached
        with b.frame((p[0], p[1], 0), u, nr, (0, 0, 1)):
            b.block((0, 0.36, top - 0.154), (w + 0.5, 0.80, 0.30), self.stone, 0.035)                       # 4 mm below the sill of the door, not level with it
            while not self.shop and k < 14:
                y = 0.76 + 0.30 * (k - 0.30) / 0.30
                if top - 0.17 < g(y + 0.15) + 0.03:
                    break
                top -= 0.17
                low = min(g(y), g(y + 0.3)) - 0.25
                b.block((0, y + 0.15, (top + low) / 2), (w + 0.45, 0.34, top - low), self.stone, 0.03)
                for sx in (-1, 1):
                    b.block((sx * (w / 2 + 0.10), y + 0.15, top + 0.035), (0.24, 0.33, 0.09), SNOW, 0.04, smooth_=True)
                k += 0.30
        out2 = 0.76 + 0.30 * (k - 0.30) / 0.30 + 0.45
        q = (p[0] + nr[0] * out2, p[1] + nr[1] * out2)
        self.doors.append((s, A((*q, float(self.ground(*q)))), math.degrees(math.atan2(nr[0], -nr[1])), out2))

    def beam(self, face, s0, z0, s1, z1, w=0.17, out=0.03, mat=None, hide=False):
        n = max(2, int(math.hypot(s1 - s0, z1 - z0) / 1.1) + 2)
        e = 1e-3 * (1 if z1 >= z0 else -1)
        P, u, nr = [], None, None
        lv = self.level((z0 + z1) / 2)
        for t in np.linspace(0, 1, n):
            z = z0 + (z1 - z0) * t
            p, u, nr = self.place(face, s0 + (s1 - s0) * t, min(max(z, lv[0] + e), lv[1] - 2e-3) if lv is not self.levels[-1] else max(z, lv[0] + 1e-3), out)
            P.append((p[0], p[1], z))
        P, nr = A(P), A(nr)
        T = (P[-1] - P[0]) / np.linalg.norm(P[-1] - P[0])
        w *= self.rng.uniform(0.9, 1.12)
        if not hide:
            self.b.bar(P, np.cross(nr, T), nr, w, 0.11, mat or self.timber, 0.02)

    def timbering(self, face, i, wins):
        """Half-timbering of floor i on one side. wins: window centres (s) with half widths, to be left free."""
        z0, z1, *_ = self.levels[i]
        sp = self.span(face, z0 + 0.1) - 0.08
        last = i == len(self.levels) - 1
        self.beam(face, -sp, z0 + 0.09, sp, z0 + 0.09, 0.20)
        ends = [min(z1, self.ceiling(face, k * sp)) if last else z1 for k in (-1, 1)]
        for k, zt in zip((-1, 1), ends):
            self.beam(face, k * sp, z0 + 0.1, k * sp, zt, 0.20)
        if not last or face in "LR" or self.design not in ALONG_Y:
            zt = z1 - 0.09
            if not (last and self.design == "cross" and face == "F"):
                self.beam(face, -sp, zt, sp, zt, 0.17)
        edges = sorted([-sp] + [s + k * (hw + 0.22) for s, hw in wins for k in (-1, 1)] + [sp])
        for a, c in zip(edges[::2], edges[1::2]):                # panels without a window
            if a > -sp + 0.05:
                self.beam(face, a, z0 + 0.15, a, z1 - 0.1, 0.14)
            if c < sp - 0.05:
                self.beam(face, c, z0 + 0.15, c, z1 - 0.1, 0.14)
            if 0.45 < c - a < 2.4:
                up = (a + c) / 2 < 0
                self.beam(face, a + 0.08, z0 + (0.2 if up else z1 - z0 - 0.2), c - 0.08, z0 + (z1 - z0 - 0.2 if up else 0.2), 0.14, 0.022, hide=abs(a + c) < 0.6 and self.free(face, i))

    def free(self, face, i):
        """No brace in the middle of floor i on this side: something hangs there."""
        return self.shop and i in ENDWALL.get(self.s["id"], {}).get("free", ()) and face in L.open_sides(self.s)

    def endwall(self, face):
        """The open side of the last house of a row on Main Street: a stone foot, shutters, and what people keep and grow on a wall that gets no customers."""
        what, b, r = ENDWALL.get(self.s["id"], {}), self.b, np.random.default_rng(self.seed + 777)
        z0, z1, hx, yf, yb = self.levels[0]
        sp, sg = self.span(face, 0.1), 1 if face == "R" else -1
        # stone foot with a rough upper edge, corner stones
        lo, end = -sp - (0.05 if sg < 0 else L.RECESS - 0.06), sp + (0.05 if sg > 0 else L.RECESS - 0.06)
        for zc, high in ((0.10, 0.52), (0.55, 0.36)):
            s = lo
            while s < end - 0.01:
                l = min(r.uniform(0.30, 0.66), end - s)
                l = end - s if end - s - l < 0.25 else l
                with self.on(face, s + l / 2, zc):
                    b.block((0, 0, 0.0), (l - 0.012, high - 0.012 + r.uniform(-0.02, 0.02) * (zc > 0.5), 0.15 + r.uniform(0, 0.05)), ("plaster", ("#8E8790", "#857C80", "#9A9094")[int(r.integers(0, 3))]), 0.03)
                if zc > 0.5:
                    with self.on(face, s + l / 2, 0.75):
                        b.block((0, 0, 0.045), (l + 0.02, 0.05 + 0.03 * r.random(), 0.12), SNOW, 0.024, smooth_=True)
                s += l
        if "quoins" in what:
            for k in range(6):
                l = 0.52 if k % 2 else 0.34
                with self.on(face, what["quoins"] * (sp - l / 2 + 0.03), 0.95 + 0.36 * k):
                    b.block((0, 0, 0.02), (l, 0.34, 0.10), ("plaster", "#9A9094"), 0.03)
        # shutters on hinges long enough to lie over the timbers
        for i, col in what.get("shutters", {}).items():
            a0, a1, *_ = self.levels[i]
            ws = self.windows_for(face, i)
            for w in ws:
                with self.on(face, w, a0 + (a1 - a0) * 0.55):
                    for k in (-1, 1):
                        t = r.uniform(4, 13) if r.random() < 0.8 else r.uniform(38, 62)            # one hangs half open
                        R = rot(y=-t) if k > 0 else rot(y=t) @ rot(z=180)
                        b.inst(("shutter", 0.42, 1.16), (k * 0.56, r.uniform(-0.02, 0.02), 0.135), R, tint=self.s["shut"])
        if "canes" in what:                                                                    # the sweet shop's own coat of arms: two crossed canes of painted wood
            i, k = what["canes"]
            import goods05
            with self.on(face, 0.0, (self.levels[i][0] + self.levels[i][1]) / 2):
                for e in (-1, 1):
                    P = [(0, -0.62), (0, -0.2), (0, 0.2), (0, 0.42), (0.05, 0.56), (0.17, 0.62), (0.29, 0.56), (0.33, 0.42)]
                    with b.at((0, 0, 0.10 + 0.05 * e), rot(z=24 * e) @ np.diag([-e, 1.0, 1.0]), k):
                        for c, a0, a1 in [("#F3E6D8", 0, 1)]:
                            b.tube([(x, y, 0) for x, y in P], 0.062, ("paint", c), 9)
                        Q = A(P); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
                        for u in np.arange(0.06, t[-1] - 0.05, 0.20):
                            V = [(np.interp(v, t, Q[:, 0]), np.interp(v, t, Q[:, 1]), 0) for v in (u, u + 0.045, u + 0.09)]
                            b.tube(V, 0.0665, ("paint", "#B3262A"), 9)
                b.ball((0, -0.10, 0.20), 0.10 * k, ("cloth", "#2C6650"), 10, 8)
                for e in (-1, 1):
                    b.tube([(0, -0.10, 0.19), (e * 0.17, 0.0, 0.21), (e * 0.24, -0.10, 0.20), (e * 0.15, -0.19, 0.20), (0, -0.10, 0.19)], [0.03, 0.06, 0.065, 0.06, 0.03], ("cloth", "#2C6650"), 7)
                    b.bar([(0, -0.12, 0.18), (e * 0.10, -0.38, 0.19), (e * 0.17, -0.60, 0.17)], (1, 0, 0), (0, 0, 1), 0.10, 0.02, ("cloth", "#2C6650"), 0.002)
        if "stair" in what:
            z = self.levels[what["stair"]][0] + 0.05
            with self.on(face, 0.0, z):
                b.inst(("stairwindow", 0.72, 1.95), tint2=self.trim[1], glow=tuple(0.9 * v for v in _linear("#FFC878")), lit_at=L.lit_at(self.s["x"], self.s["y"], 0.01))
        for s, w, h, col in what.get("trellis", ()):
            with self.on(face, s, 0.0):
                b.inst(("trellis", w, h, int(self.seed)), (0, 0, 0.012), tint=self.s["shut"])
        for s, h, out in what.get("ladder", ()):
            self.later.append(lambda s=s, h=h, out=out: self.stand(face, s, out, ("ladder", h, out)))
        if "garland" in what:                                                                  # half hung: the rest dangles from the ladder until somebody comes back from supper
            (s, z, e), n, P = what["garland"], 3, []
            for i in range(n):
                for t in np.linspace(0, 1, 7)[: 7 if i == n - 1 else 6]:
                    k = s + (e - s) * (i + t) / n
                    p, _, nr = self.place(face, k, z + 0.02 - 0.34 * (1 - (2 * t - 1) ** 2), 0.17)
                    P.append(p)
            p, _, nr = self.place(face, e - 0.04, z - 0.55, 0.36)
            P += [p, tuple(A(p) - (0, 0, 0.55)), tuple(A(p) - (0, 0.05, 1.05))]
            import goods05
            goods05.garland(b, min(self.q, 1), P, 0.085, int(self.seed), 0.9)
        for part, s, out, yaw, k in what.get("things", ()):
            self.later.append(lambda part=part, s=s, out=out, yaw=yaw, k=k: self.stand(face, s, out, part, yaw, k))

    def stand(self, face, s, out, part, yaw=None, k=1.0):
        """Something at the foot of a wall. yaw None: a part in wall axes (x right, y up, z out), otherwise one that stands on the ground, 0 = its front away from the wall."""
        p, u, nr = self.place(face, s, 0.1)
        g = float(self.ground(p[0] + nr[0] * out, p[1] + nr[1] * out))
        if yaw is None:
            with self.b.frame((p[0], p[1], g), u, (0, 0, 1), nr):
                self.b.inst(part)
            return
        a = math.radians(yaw)
        x, n = A(u), A(nr)
        with self.b.frame((p[0] + nr[0] * out, p[1] + nr[1] * out, g + 0.02), x * math.cos(a) + n * math.sin(a), n * -math.cos(a) + x * math.sin(a), (0, 0, 1)):
            self.b.inst(part, scale=k)

    def gable_boards(self, face):
        """The point of a gable at an open end of Main Street, seen from the roof of the bakery: painted boards lapped like scales, a round lit window, a carved white board under the edge
        of the roof, icicles. Own numbers."""
        b, h, r = self.b, self.h, np.random.default_rng(self.seed + 6400)
        half = self.span(face, h - 0.05)
        S = np.linspace(-half, half, 241)
        C = A([self.ceiling(face, s) for s in S]) - 0.01
        peak, top = float(C.max()), float(S[int(C.argmax())])
        ends = lambda z: (float(S[C >= z][0]), float(S[C >= z][-1])) if (C >= z).any() else (top, top)
        col = ("paint", L.BOARDS[self.s["id"]])
        z, step = h + 0.10, 0.185
        while z < peak - 0.05:
            z1 = min(z + step, peak)
            (a0, c0), (a1, c1) = ends(z), ends(z1)
            n = max(2, int((c0 - a0) / 0.35) + 2)
            t = np.linspace(0, 1, n)
            low = z - 0.012 + 0.004 * np.sin(t * 9 + z * 40)
            on = lambda s, z_, out: self.place(face, s, z_, out)[0]
            rows = [[on(a0 + (c0 - a0) * k, lo, o) for k, lo in zip(t, low)] for o in (0.0, 0.082)] + [[on(a1 + (c1 - a1) * k, z1 + 0.004, 0.036) for k in t]]
            _, _, nr = self.place(face, 0, z)
            b.sheet(rows, col, up=nr, smooth_=False)
            z += step
        with self.on(face, 0.0, h + 0.03, 0.03):                                    # the tie beam: a white cornice
            b.block((0, 0, 0.05), (2 * half + 0.06, 0.20, 0.16), self.trim, 0.02)
            b.block((0, 0.125, 0.07), (2 * half + 0.10, 0.05, 0.24), self.trim, 0.012)
            for s in np.arange(-half + 0.12, half - 0.05, 0.24):
                b.block((s, -0.145, 0.055), (0.10, 0.10, 0.12), self.trim, 0.012)
        with self.on(face, 0.0, h + 0.185, 0.0):
            from parts05 import drift
            drift(b, self.q, 2 * half - 0.15, 0.03, 0.22, 0.085, 0.10, 0.0, self.seed)
        self.rng5 = r
        zo = peak - 0.98
        with self.on(face, top, zo, 0.045):
            b.inst(("oculus", 0.56), tint=L.PAINT[self.s["paint"]], tint2=self.trim[1], glow=tuple(1.25 * v for v in _linear("#FFC25E")), lit_at=self.lit5(face, top, zo), own=0.5)
        # the edge of the roof: a white board, teeth below it, icicles between them
        e = 1 if face == "R" else -1
        y = np.linspace(self.Y0 + 0.02, self.Y1 - 0.02, 49)
        x = np.full(49, e * (self.X + 0.012))
        z = self.f(x, y) - self.t * 0.80
        P = np.stack([x, y, z], 1)
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        k = int(z.argmax())
        for a, c in ((0, k + 1), (k, 49)):
            b.bar(P[a:c], np.cross((e, 0, 0), T[a:c]), (e, 0, 0), 0.27, 0.075, self.trim)
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        w = 0.20
        for u in np.arange(w * 0.5, d[-1], w):
            p = A([np.interp(u, d, P[:, j]) for j in range(3)])
            t = A([np.interp(u, d, T[:, j]) for j in range(3)])
            if abs(u - d[k]) < 0.13:
                continue
            t = t / np.linalg.norm(t) * e
            up = np.cross((e, 0, 0), t)
            with b.frame(p - up * 0.125 + (e * -0.008, 0, 0), t, up, (e, 0, 0)):
                b.inst(("scallop", w), tint=L.PAINT[self.s["paint"]], tint2=self.trim[1], own=0.5)
            if r.random() < 0.55:
                l = r.uniform(0.10, 0.20) + 0.22 * r.random() ** 2
                b.inst(("icicle", int(r.integers(0, 3))), tuple(p - up * 0.13 + (e * 0.02, t[1] * w / 2, 0.0)), None, (0.55 + l, 0.55 + l, l), own=0.5)

    def gable_timber(self, face, xc=0.0, half=None, hide=False):
        """The triangle above the last floor: tie beam, posts and struts under the roof. hide: only its draws are wanted."""
        h = self.h
        half = half or self.span(face, h - 0.05)
        c = lambda s: self.ceiling(face, s) - 0.10
        self.beam(face, xc - half + 0.05, h + 0.02, xc + half - 0.05, h + 0.02, 0.22, 0.05, hide=hide)
        peak = c(xc)
        if peak - h < 1.2:
            return
        for k in (-1, 1):
            s = xc + k * half * 0.50
            self.beam(face, s, h + 0.1, s, c(s), 0.14, hide=hide)
            self.beam(face, xc + k * half * 0.92, h + 0.12, s, min(c(s), h + 0.9), 0.12, 0.02, hide=hide)
        z2 = h + (peak - h) * 0.66
        k = half * 0.30
        if c(xc + k) > z2:
            self.beam(face, xc - k, z2, xc + k, z2, 0.14, hide=hide)
        self.beam(face, xc, z2, xc, peak, 0.14, hide=hide)

    def brackets(self, i):
        z0, _, hx, yf, _ = self.levels[i]
        prev = -self.s["d"] / 2 if i == 1 else self.levels[i - 1][3]
        n = max(3, int(2 * hx / 1.15))
        for k in range(n + 1):
            x = -hx + 0.12 + (2 * hx - 0.24) * k / n
            self.b.bar([(x, prev + 0.02, z0 - 0.42), (x, (prev + yf) / 2 - 0.02, z0 - 0.16), (x, yf - 0.03, z0 - 0.04)], (1, 0, 0), (0, 0.6, 0.8), 0.15, 0.13, self.timber, 0.02)

    def dormer(self, x, w=1.15):
        """A little gable with a window, standing on the front slope."""
        b, r = self.b, self.rng
        y0 = self.yf + 0.55
        z0 = float(self.f(x, y0)) - 0.25
        hw, hh = w / 2, 1.30
        depth = min(2.4, self.ym - y0)
        b.block((x, y0 + depth / 2, z0 + hh / 2), (w, depth, hh + 0.1), self.wall, 0.02)
        X, ry = hw + 0.22, 0.85
        g = lambda u, v: z0 + hh + 0.05 + (ry + 0.25) * bell(np.abs(u - x) / X, 0.35) - 0.2
        ys = (y0 - 0.32, y0 + depth)
        gx, gy = np.meshgrid(lines(x - X, x + X, 8, [x]), lines(*ys, 3), indexing="ij")
        z = g(gx, gy)
        b.tiles(np.stack([gx, gy, z], 2), roof_uv, self.roofmat)
        b.sheet(np.stack([gx, gy, z - 0.12], 2), self.timber, up=(0, 0, -1), smooth_=False)
        rim = np.stack([gx, gy, z], 2).reshape(-1, 3)[self.rim(9, 4)]
        b.loft([rim - (0, 0, 0.12), rim], self.timber, caps=False)
        o = [(-hw, 0), (hw, 0), (0, ry)]
        with b.frame((x, y0 - 0.001, z0 + hh), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.prism(o, 0.02, self.wall)
        self.snow(g, x - X, x + X, ys[0], ys[1], 0.24, (12, 8), over=0.06, hang=0.12, seed=int(50 + x * 10))
        keep = self.levels
        self.levels = keep + [[z0, z0 + 3, hw, y0, y0 + depth]]              # so that window() finds the wall
        try:
            place = self.place
            self.place = lambda face, s, z, out=0.0: ((x + s, y0 - out, z), (1, 0, 0), (0, -1, 0))
            self.window("F", 0, z0 + 0.86, 0.66, 0.82, arch=0.4 if r.random() < 0.5 else 0.0)
        finally:
            self.place, self.levels = place, keep

    def backyard(self, arch):
        """The back of a shop on the ground floor: a door for deliveries, a small window, a beam above them. Seen from the sleigh and from the paths behind Main Street."""
        r = np.random.default_rng(self.seed + 2200)
        kept, self.rng, self.rng2 = (self.rng, self.rng2), r, r
        n, side, sp, have = len(self.doors), r.choice([-1, 1]), self.span("B", 1.0), len(self.b.placed)
        self.backdoor = side * sp * r.uniform(0.42, 0.55)
        self.door("B", self.backdoor, 0.92, 1.95, wreath=False)
        del self.doors[n:]                                                                   # not a door for the paths and the crowd
        z1 = self.levels[0][1]
        for s_ in ((-0.10, -0.62) if sp > 2.9 else (-0.48,)):
            self.window("B", side * sp * s_, min(1.60, z1 - 0.95), 0.72, 0.86, arch, self.paint[1])
        self.beam("B", -sp, min(z1 - 0.22, 2.62), sp, min(z1 - 0.22, 2.62), 0.16)
        if self.s["id"] not in ENDWALL and r.random() < 0.65:                                # split wood under the window
            at = -side * sp * 0.40
            self.later.append(lambda: (self.stand("B", at, 0.42, "woodpile", 0, 0.72), self.b.placed[-1][-1].update(own=0.5)))
        for p in self.b.placed[have:]:
            p[-1]["own"] = r.random()
        self.rng, self.rng2 = kept

    def turret(self, side=1):
        """A round corner tower with a witch's hat."""
        b, r, q = self.b, self.rng, self.q
        rad = 1.28 if not self.shop else 1.10
        cx, cy = side * (self.hx - (0.45 if not self.shop else 1.0)), self.yf + (0.35 if not self.shop else 0.75)
        z0, z1 = (0.0 if not self.shop else self.levels[0][1] + 0.05), self.h + 1.75
        w = Wobble(self.seed + 5)
        wob = lambda a, z: 1 + 0.03 * w(np.cos(a), np.sin(a), np.full(np.shape(a), z * 0.5))
        body = [(rad * 1.02, z0 - (0.9 if z0 == 0 else 0)), (rad, z0 + 0.4), (rad * 0.97, (z0 + z1) / 2), (rad * 1.03, z1 - 0.35), (rad * 1.14, z1 - 0.2), (rad * 1.14, z1)]
        if self.shop:                                            # hangs off the corner like a lantern
            body = [(0.18, z0 - 0.75), (rad * 0.62, z0 - 0.38)] + body
        b.lathe(body, self.wall, (cx, cy, 0), 18 + 8 * q, wob)
        hat = [(rad * 1.55, z1 - 0.18), (rad * 1.18, z1 + 0.22), (rad * 0.80, z1 + 1.05), (rad * 0.46, z1 + 2.05), (rad * 0.20, z1 + 3.0), (0.05, z1 + 3.75)]
        bend = r.uniform(-0.35, 0.35)
        crook = lambda P: np.stack([P[:, 0] + bend * smooth(z1, z1 + 4, P[:, 2]) ** 2, P[:, 1], P[:, 2]], 1)
        with b.bend(crook):
            b.lathe([(rad * 1.0, z1 - 0.22)] + hat, (*self.roofmat, 1.2), (cx, cy, 0), 18 + 8 * q, lit=L.lit_at(self.s["x"], self.s["y"]))
            lump = lambda a, z: 1 + 0.05 * w(np.cos(a) * 2, np.sin(a) * 2, np.full(np.shape(a), z))
            drip = [(rad * 1.50, z1 - 0.20), (rad * 1.68, z1 - 0.22), (rad * 1.74, z1 - 0.05)]
            tip_ = [(0.16, z1 + 3.86), (0.02, z1 + 4.02)]
            snow_ = [(ra + 0.15 + 0.05 * k, z + 0.24) for k, (ra, z) in enumerate(hat[1:-1])] + tip_
            if q:
                self.cone(drip + [(rad * 1.18 + 0.20, z1 + 0.40), (rad * 1.18 + 0.05, z1 + 0.42), (rad * 1.13, z1 + 0.34)], 22 + 10 * q, (cx, cy, 0), w, 0)
                self.cone([(rad * 0.50, z1 + 1.95), (rad * 0.46 + 0.14, z1 + 1.95), (rad * 0.46 + 0.20, z1 + 2.10)] + snow_[-3:], 22 + 10 * q, (cx, cy, 0), w, 0, drip=0.55)
            else:
                self.cone(drip + snow_, 22 + 10 * q, (cx, cy, 0), w, 0)
            if self.shop:                                        # bulbs climb round the white hat: seen from the street it is a tower then, not a pale cone
                self.rng5 = np.random.default_rng(self.seed + 6300)
                u = np.linspace(0, 1, 90)
                z_, t_ = z1 + 0.62 + 3.0 * u, 2 * math.pi * 3.2 * u
                ra_ = np.interp(z_, [p[1] for p in snow_], [p[0] for p in snow_]) + 0.17 - 0.05 * u
                self.string(np.stack([cx + ra_ * np.cos(t_), cy + ra_ * np.sin(t_), z_], 1), 0.30, 0.75)
                self.strung.pop()                                # no line in bulbs.json: it lights nothing
            b.ball((cx, cy, z1 + 4.12), 0.17 if self.shop else 0.11, ("brass", None), 10, 6)
            self.rng5 = np.random.default_rng(self.seed + 6200)
            self.string([(cx + rad * 1.62 * math.cos(t), cy + rad * 1.62 * math.sin(t), z1 - 0.40) for t in np.linspace(0, 2 * math.pi, 31)])
            if not self.shop:                                    # a tall smooth wall over the square: two rings of wood, swags and bows between them, and bulbs that climb round it like the stripe on a candy cane
                zb, R1 = 2.95, rad * 1.045
                for z_ in (zb - 0.34, zb + 0.26):
                    b.lathe([(rad * 0.95, z_ - 0.09), (rad * 1.05, z_ - 0.07), (rad * 1.05, z_ + 0.05), (rad * 0.95, z_ + 0.07)], self.trim, (cx, cy, 0), 18 + 8 * q, wob, caps=False)
                b.lathe([(rad * 1.055, zb + 0.30), (rad * 1.07, zb + 0.34), (rad * 1.02, zb + 0.385), (rad * 0.95, zb + 0.40)], SNOW, (cx, cy, 0), 18 + 8 * q, wob, caps=False)
                m, r5 = 8, self.rng5
                w_ = 2 * R1 * math.sin(math.pi / m)
                on = lambda t, z_, o: b.frame((cx + (R1 + o) * math.cos(t), cy + (R1 + o) * math.sin(t), z_), (-math.sin(t), math.cos(t), 0), (0, 0, 1), (math.cos(t), math.sin(t), 0))
                for j in range(m):
                    t = 2 * math.pi * (j + 0.5) / m
                    with on(t, zb + 0.18, 0.02):
                        b.inst(("swag", round(w_, 1), int(r5.integers(0, 3))), (0, 0, 0), None, (w_ / round(w_, 1), 0.8, 1), glow=L.GLOWS["gold"], lit_at=self.lit5("F", cx, zb), own=0.5)
                    with on(t + math.pi / m, zb + 0.19, 0.10):
                        b.inst(("bow",), (0, 0, 0), rot(z=r5.uniform(-7, 7)), 0.95, tint=L.PAINT[self.s["bow"]], own=0.5)
                lo, hi = zb + 0.62, z1 - 1.75
                if hi - lo > 1.0:
                    self.string([(cx + (rad * 1.03 + 0.07) * math.cos(t), cy + (rad * 1.03 + 0.07) * math.sin(t), lo + (hi - lo) * k) for k, t in zip(np.linspace(0, 1, 49), np.linspace(0, 4 * math.pi, 49))], 0.34)
        place, keep = self.place, self.levels
        try:
            for zc in [z1 - 0.95] + ([1.6] if z0 == 0 else []):
                for a in (-90, -90 - 62 * side * -1, -90 - 124 * side * -1):
                    c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
                    self.place = lambda face, s, z, out=0.0, c=c, s_=s_: ((cx + (rad * 0.97 + out) * c - s * s_, cy + (rad * 0.97 + out) * s_ + s * c, z), (-s_, c, 0), (c, s_, 0))
                    self.window("F", 0, zc, 0.52, 0.95, arch=0.5, bars=(1, 2))
            if self.shop:                                        # the column over the street: a window on every floor, and rings of wood with a little snow
                kept, self.rng, self.rng2, have = (self.rng, self.rng2), *(np.random.default_rng(self.seed + k) for k in (2100, 2101)), len(b.placed)
                for i in range(1, len(keep)):
                    lo, hi = keep[i][0], keep[i][1]
                    for a in (-90, -90 + 62 * side):
                        c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
                        self.place = lambda face, s, z, out=0.0, c=c, s_=s_: ((cx + (rad * 0.98 + out) * c - s * s_, cy + (rad * 0.98 + out) * s_ + s * c, z), (-s_, c, 0), (c, s_, 0))
                        self.window("F", 0, lo + (hi - lo) * 0.52, 0.50, 1.0, arch=0.5, bars=(1, 2))
                    b.lathe([(rad * 0.95, lo - 0.10), (rad * 1.075, lo - 0.08), (rad * 1.075, lo + 0.06), (rad * 0.95, lo + 0.08)], self.timber, (cx, cy, 0), 18 + 8 * q, wob, caps=False)
                    b.lathe([(rad * 1.085, lo + 0.045), (rad * 1.095, lo + 0.075), (rad * 1.05, lo + 0.115), (rad * 0.95, lo + 0.13)], SNOW, (cx, cy, 0), 18 + 8 * q, wob, caps=False)
                for p in b.placed[have:]:
                    p[-1]["own"] = self.rng.random()
                self.rng, self.rng2 = kept
        finally:
            self.place, self.levels = place, keep

    # ================================================================ dressed for Christmas
    def string(self, P, step=0.36, k=0.62, part="bulb"):
        """Bulbs on a wire through the points P: two of the main colour, then one of the others."""
        P = A(P)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        self.b.tube(P, 0.009, ("dark", None), 3 + self.q, caps=False)
        main, two, three = L.GLOWS[L.STRING[self.s["bow"]]], L.GLOWS[L.STRING[self.s["paint"]] if self.s["paint"] != self.s["bow"] else "teal"], L.GLOWS["white"]
        a = math.radians(self.s["yaw"] + self.turn)
        r = self.rng5
        for i, u in enumerate(np.arange(step * 0.5, t[-1], step)):
            p = [float(np.interp(u, t, P[:, j])) for j in range(3)]
            x, y = self.s["x"] + p[0] * math.cos(a) - p[1] * math.sin(a), self.s["y"] + p[0] * math.sin(a) + p[1] * math.cos(a)
            self.b.inst((part,), p, rot(x=r.uniform(-9, 9), y=r.uniform(-9, 9)), k * r.uniform(0.94, 1.06), glow=(main, main, two, main, main, three)[i % 6], lit_at=L.lit_at(x, y, r.uniform(-0.006, 0.006)), own=0.5)
        self.strung = getattr(self, "strung", []) + [(P, main)]

    def festive(self):
        """Bulbs under the edges of the roof, swags of fir with bows over the ground floor, shutters. Everything draws from its own numbers."""
        self.rng5 = r = np.random.default_rng(self.seed + 6100)
        b, X, out = self.b, self.X, 0.09 if self.shop else 0.14
        side = 1 if self.seed % 2 else -1

        def edge(x, y, dx, dy):
            z = self.f(x, y)
            run = np.hypot(np.gradient(x), np.gradient(y))
            drop = 0.16 + 0.13 * np.sqrt(1 + (np.gradient(z) / np.maximum(run, 1e-6)) ** 2)                           # below the barge board, below the lip of snow
            return np.stack([x + dx, y + dy, z - drop], 1)
        n = max(9, int(2 * X / 0.30))
        x = np.linspace(-X + 0.08, X - 0.08, n)
        if self.design == "turret":                              # not through the round tower
            x = x[x * side < self.hx - 2.15]
        self.string(edge(x, np.full(len(x), self.Y0), 0, -out))
        if not self.shop:
            self.string(edge(np.linspace(X - 0.08, -X + 0.08, n), np.full(n, self.Y1), 0, out), 0.44)
        for e, face in ((-1, "L"), (1, "R")):
            if not self.shop or face in L.open_sides(self.s):
                y = np.linspace(self.Y0 + 0.08, self.Y1 - 0.08, max(9, int((self.Y1 - self.Y0) / 0.30)))
                self.string(edge(np.full(len(y), e * X), y, e * out, 0), 0.36 if self.shop else 0.44)
        # swags
        faces = "F" + (L.open_sides(self.s) if self.shop else "LR")
        for i in range(1, len(self.levels)) if len(self.levels) > 1 else (0,):
            for face in faces if i else "F":
                z = self.levels[i][0] + 0.53 if i else self.h - 0.10
                sp = self.span(face, z) - 0.10
                if self.s["id"] in ENDWALL and face != "F":
                    continue
                m = max(2, round(2 * sp / 1.55))
                w = 2 * sp / m
                skip = lambda s: self.design == "turret" and face == "F" and s * side > self.hx - 2.0 - 0.3
                for j in range(m + 1):
                    s = -sp + w * j
                    if j < m and not skip(s + w / 2):
                        with self.on(face, s + w / 2, z, 0.12):
                            b.inst(("swag", round(w, 1), int(r.integers(0, 3))), (0, 0, 0), None, (w / round(w, 1), 1, 1), glow=L.GLOWS["gold"], lit_at=self.lit5(face, s, z), own=0.5)
                    if not skip(s):
                        with self.on(face, min(max(s, -sp + 0.05), sp - 0.05), z + 0.01, 0.17):
                            b.inst(("bow",), (0, 0, 0), rot(z=r.uniform(-7, 7)), r.uniform(0.92, 1.08), tint=L.PAINT[self.s["bow"]], own=0.5)
        # shutters
        if len(self.levels) > 1 or not self.shop:
            for i in range(1 if self.shop else 0, len(self.levels)):
                z0, z1, *_ = self.levels[i]
                for face in "F" if self.shop else "FLR":
                    ws = self.windows_for(face, i)
                    if len(ws) > 1 and ws[1] - ws[0] < 1.72 or i == 0 and face == "F" or self.shutters or self.design == "turret" and face == "F":
                        continue
                    for w in ws:
                        with self.on(face, w, z0 + (z1 - z0) * 0.55):
                            for e in (-1, 1):
                                t = r.uniform(3, 12)
                                b.inst(("shutter", 0.31, 1.14 if i < 2 else 1.0), (e * 0.535, r.uniform(-0.015, 0.015), 0.135), rot(y=-t) if e > 0 else rot(y=t) @ rot(z=180), tint=self.s["shut"], own=0.5)

        self.small()

    def small(self):
        """The second dressing: boxes with holly under the windows, wreaths before some panes, a big one in the gable, and in front of the houses round the square groups of three and five. Own numbers."""
        r, b, s = np.random.default_rng(self.seed + 6300), self.b, self.s
        gold, bow = L.GLOWS["gold"], L.PAINT[s["bow"]]
        self.rng5 = r
        side = 1 if self.seed % 2 else -1
        for i in range(1 if self.shop else 0, len(self.levels)):
            z0, z1, *_ = self.levels[i]
            for face in "F" + (L.open_sides(s) if self.shop else "LR"):
                if self.shop and s["id"] in ENDWALL and face != "F":
                    continue
                ws = self.windows_for(face, i)
                hw = 0.43 if len(ws) < 4 else 0.38
                box = (i == 0 or i >= 2 or self.seed % 2 == 0) and face == "F" or i == 0 and self.seed % 3 == 0
                for j, w in enumerate(ws):
                    if i == 0 and face == "F" and abs(w - getattr(self, "doorat", 99.0)) < 0.1 or self.design == "turret" and face == "F" and w * side > self.hx - 2.25:
                        continue
                    zc = z0 + (z1 - z0) * 0.55
                    high = 1.12 if i < 2 else 0.98
                    if box:
                        with self.on(face, w, zc - high / 2 - 0.175, 0.05):
                            b.inst(("windowbox", round(2 * hw + 0.18, 2)), tint=self.paint[1], tint2=self.trim[1], glow=gold, lit_at=self.lit5(face, w, zc), own=0.5)
                    if r.random() < (0.40 if self.shop else 0.30):
                        with self.on(face, w, zc + 0.12, 0.10):
                            b.inst(("wreathw",), (0, 0, 0), rot(z=r.uniform(-4, 4)), tint=bow, own=0.5)
        if self.design in ("gable", "tall", "halfhip", "gambrel") and not self.shop:
            for face in "B":
                z = float(self.ceiling(face, 0.0)) - 1.25
                if z > self.h + 0.2:
                    with self.on(face, 0.0, z, 0.10):
                        b.inst(("bigwreath",), tint=bow, glow=gold, lit_at=self.lit5(face, 0.0, z), own=0.5)
        if self.shop or not s["id"].startswith("ring") or not hasattr(self, "doorat"):
            return
        d, sp = self.doorat, self.span("F", 0.1)
        put = lambda x, out, part, yaw, k, **o: self.later.append(lambda: self.stand5(x, out, part, yaw, k, **o))
        for e in (-1, 1):                                          # a pair beside the door
            x = d + 0.98 * e
            if abs(x) < sp + 0.2 and self.free5(x, 0.42, 0.35):
                part = ("littree", "giantcane", "littree")[self.seed % 3]
                put(x, 0.42, (part,), r.uniform(-20, 20) + (180 if part == "giantcane" and e > 0 else 0), 0.86 if part == "littree" else 1.0, tint=self.paint[1] if part == "littree" else bow, tint2="#FFF3DE", glow=L.GLOWS[L.STRING[s["bow"]]])
        groups = [("giftpile", int(r.integers(0, 6))), ("lanterntrio",), ("snowfamily",), ("giftpile", int(r.integers(0, 6)))]
        groups = [groups[(k + self.seed) % 4] for k in range(4)]
        for x in sorted(np.arange(-sp + 0.6, sp - 0.5, 0.35), key=lambda v: -abs(v - d)):          # as far from the door as the wall allows, one or two groups
            if not groups or len(groups) < 3:
                break
            big = groups[0][0] == "snowfamily"
            out = 1.25 if big else 0.55
            if abs(x - d) > (2.2 if big else 1.75) and all(abs(x - q) > 2.4 for q in getattr(self, "group5", [])) and self.free5(x, out, 0.95 if big else 0.65):
                put(x, out, groups.pop(0), r.uniform(-14, 14), 1.0, tint=bow, tint2="#FFF3DE", glow=L.GLOWS["gold"])
                self.group5 = getattr(self, "group5", []) + [x]

    def stand5(self, x, out, part, yaw, k, **o):
        p, u, nr = self.place("F", x, 0.1)
        g = float(self.ground(p[0] + nr[0] * out, p[1] + nr[1] * out))
        a = math.radians(yaw)
        X, n = A(u), A(nr)
        q = (p[0] + nr[0] * out, p[1] + nr[1] * out)
        with self.b.frame((*q, g + 0.02), X * math.cos(a) + n * math.sin(a), n * -math.cos(a) + X * math.sin(a), (0, 0, 1)):
            self.b.inst(part, scale=k, lit_at=self.lit5("F", x, 0.5), own=0.5, **o)
        self.feet = getattr(self, "feet", []) + [(part[0], *q, yaw)]

    def free5(self, x, out, rad):
        """Nothing of the yards, no lantern and no path stands there (assets/05/paths.json)."""
        global YARD
        if YARD is None:
            import json
            f = L.ROOT / "assets" / "05" / "paths.json"
            YARD = json.loads(f.read_text("utf-8")) if f.exists() else dict(things=[], lanterns=[])
        p, u, nr = self.place("F", x, 0.1)
        X, Y, _ = to_world(self.s, 0, (p[0] + nr[0] * out, p[1] + nr[1] * out, 0))
        return all(math.hypot(X - t[1], Y - t[2]) > t[5] + rad for t in YARD["things"]) and all(math.hypot(X - t[0], Y - t[1]) > 0.35 + rad for t in YARD["lanterns"]) and math.hypot(X, Y) > 23.6

    def lit5(self, face, s, z):
        p, _, _ = self.place(face, s, z)
        a = math.radians(self.s["yaw"] + self.turn)
        return L.lit_at(self.s["x"] + p[0] * math.cos(a) - p[1] * math.sin(a), self.s["y"] + p[0] * math.sin(a) + p[1] * math.cos(a), self.rng5.uniform(-0.01, 0.01))

    def cone(self, prof, seg, c, w, seed, drip=0.0):
        """Snow on a round roof, prof: (radius, height) from the lower edge up. Tongues and thin places as on the others."""
        r = np.random.default_rng(self.seed + 1300 + seed)
        P = A(prof)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        t = np.linspace(0, s[-1], max(6, int(s[-1] / (0.40, 0.17, 0.12)[self.q])))
        R, Z = np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])
        for _ in range(2):
            R[1:-1], Z[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4, (Z[:-2] + 2 * Z[1:-1] + Z[2:]) / 4
        a = np.linspace(0, 2 * math.pi, seg + 1) + (math.pi / 2 if abs(c[0]) + abs(c[1]) < 0.1 else math.atan2(-c[1], -c[0]))      # open, its seam behind: closed, the pattern would run back round the roof in one strip
        T, G = np.meshgrid(a, t, indexing="xy")
        ca, sa, down = np.cos(T), np.sin(T), s[-1] - G
        n = lambda k, o: w(ca * k, sa * k, G * 0.6 + o)
        ph = down / 1.30 + 0.45 * n(1.6, 0.0) + r.random()
        fr = ph - np.floor(ph)
        edge = smooth(0.15, 0.7, G)
        tongue = np.where(fr < 0.80, (fr / 0.80) ** 1.4, 1 - smooth(0.80, 1.0, fr)) * edge * smooth(0.2, 1.0, down)
        thin = np.clip(0.06 + (0.26 if self.shop else 0.05) + self.windy + 0.62 * n(1.2, 5.0) - 0.45 * tongue, 0, 1) * edge
        rr = np.maximum(0.015, R[:, None] + (0.13 * tongue - 0.06 * thin + 0.05 * n(2.4, 2.0)) * smooth(0.02, 0.4, R[:, None]))
        zz = Z[:, None] + (np.minimum(0.17 * n(3.0, 9.0), 0.02 + 0.10 * smooth(0.0, 0.5, G)) - 0.05) * (1 - smooth(0.0, 0.8, G)) + 0.05 * tongue                      # the lower edge hangs unevenly
        if drip:                                                                       # a cap whose lower edge runs down in round drips, along the slope of the roof
            r_, n_ = np.random.default_rng(self.seed + 1400 + seed), max(6, int(round(2 * math.pi * P[0, 0] / 0.95)))
            u_ = np.r_[0, np.cumsum(r_.uniform(0.6, 1.5, n_))]
            u_, k_ = u_ / u_[-1] * 2 * math.pi, drip * r_.uniform(0.35, 1.0, n_)
            t_ = (T - a[0]) % (2 * math.pi)
            i_ = np.clip(np.searchsorted(u_, t_.ravel()).reshape(t_.shape) - 1, 0, n_ - 1)
            v_ = np.clip((t_ - u_[i_]) / (u_[i_ + 1] - u_[i_]) * 2 - 1, -1, 1)
            down_ = k_[i_] * np.sqrt(1 - v_ * v_) * smooth(0.9, 0.15, G)
            zz, rr = zz - down_, rr + down_ * (P[0, 0] - P[-1, 0]) / max(P[-1, 1] - P[0, 1], 0.1) * 0.95
        Q = np.stack([rr * ca + c[0], rr * sa + c[1], zz + c[2]], 2)
        self.b.loft(Q, ("roofsnow", self.roofmat[1]), lit=self.lit0, caps=False, smooth_=True, closed=False, uv=np.stack([zz * 1.15, (T - math.pi) * 1.6 + 100 * round(self.tone * 50)], 2).reshape(-1, 2), tip=0 * thin.ravel() - 1.0)

    def bank(self, gaps=(), sides="FRBL"):
        """Snow pushed up against the walls, down to the terrain. Not bent with the house."""
        z0, _, hx, yf, yb = self.levels[0]
        if self.shop:
            yf = -self.s["d"] / 2 + 0.25
        w = Wobble(self.seed + 9)
        hx, step = hx + 0.05, 0.55 - 0.12 * self.q
        path = []
        for face, p, c in (("F", (-hx, yf), (hx, yf)), ("R", (hx, yf), (hx, yb)), ("B", (hx, yb), (-hx, yb)), ("L", (-hx, yb), (-hx, yf))):
            n = max(3, int(math.dist(p, c) / step))
            path += [(face, p[0] + (c[0] - p[0]) * k / n, p[1] + (c[1] - p[1]) * k / n) for k in range(n)]
        xy = A([(p[1], p[2]) for p in path])
        c = A((0, (yf + yb) / 2))
        nr = np.stack([np.where(A([p[0] in "RL" for p in path]), np.sign(xy[:, 0] - c[0]), 0), np.where(A([p[0] in "FB" for p in path]), np.sign(xy[:, 1] - c[1]), 0)], 1).astype(float)
        nr = nr + 0.5 * (np.roll(nr, 1, 0) + np.roll(nr, -1, 0))
        nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-6)
        nr[np.array([p[0] == "F" and abs(p[1]) > hx - 0.01 for p in path])] *= 1.3
        amount = 0.30 + 0.16 * w(xy[:, 0] * 0.8, xy[:, 1] * 0.8, 0 * xy[:, 0])
        for (face, x, y), k in zip(path, range(len(path))):
            if face not in sides:
                amount[k] = -0.12
            for gf, gs, gw in gaps:
                if face == gf and abs(x - gs) < gw:
                    amount[k] = -0.05
        amount = 0.25 * np.roll(amount, 1) + 0.5 * amount + 0.25 * np.roll(amount, -1)
        rows = []
        for out, k in ((-0.20, 1.05), (0.04, 1.0), (0.28, 0.72), (0.62, 0.28), (1.05, 0.02)):
            q = xy + nr * out
            g = self.ground(q[:, 0], q[:, 1])
            rows.append(np.c_[q, g + amount * k - (0.05 if out > 1 else 0)])
        P = A(rows)
        P = np.concatenate([P, P[:, :1]], 1)
        self.b.sheet(P, SNOW)

    # ================================================================ putting it together
    def windows_for(self, face, i):
        """Centres of the windows of floor i on one side."""
        z0, z1, *_ = self.levels[i]
        sp = self.span(face, z0 + 0.1)
        n = max(1, round(2 * sp / 2.05)) if face in "FB" else max(1, round(2 * sp / 2.9))
        if self.design == "tall" and face == "F":
            n = 2 if i < 2 else 3
        return [(-sp + 2 * sp * (k + 0.5) / n) for k in range(n)]

    def build(self):
        if self.design == "round":
            return self.build_round()
        s, r, b = self.s, self.rng, self.b
        with b.bend(self.warp):
            self.walls()
            self.roof()
            timbered = r.random() < 0.75 or self.shop
            shut = s["shut"] if r.random() < 0.7 else None
            self.shutters = bool(shut) and not timbered           # these windows bring their own
            arch = r.choice([0.0, 0.0, 0.28])
            open_ = L.open_sides(s) if self.shop else ""
            for i in range(len(self.levels)):
                z0, z1, *_ = self.levels[i]
                for face in "FRBL":
                    if self.shop and (face not in open_ if face in "RL" else i == 0):       # shops stand wall to wall; only the last ones of a row show a side
                        continue
                    ws = self.windows_for(face, i)
                    if i == 0 and face == "F":
                        k = int(r.integers(0, len(ws)))
                        self.door("F", ws[k])
                        self.doorat = ws[k]
                        ws.pop(k)
                    if face == "B":
                        ws = ws[:: 2] or ws
                    hw = 0.43 if len(ws) < 4 else 0.38
                    zc = z0 + (z1 - z0) * 0.55
                    for w in ws:
                        have = len(b.placed)
                        self.window(face, w, zc, hw * 2, 1.12 if i < 2 else 0.98, arch, shut if face in "FR" and hw > 0.4 and not timbered else None)
                        if self.shop and self.design == "turret" and face == "F" and w * (1 if self.seed % 2 else -1) > self.hx - 1.0 - 1.10 - 0.15:
                            for p in b.placed[have:]:                                       # it would stick in the round tower
                                p[-1]["gone"] = True
                    if timbered and (i or not self.shop) and not (i == 0 and face == "F"):
                        self.timbering(face, i, [(w, hw) for w in ws])
            if self.shop:
                self.backyard(arch)
            for face in open_ if s["id"] in ENDWALL else "":
                self.endwall(face)
            if s["id"] == "shop_sweets":                                                     # SH140 looks along its back slope: there the tiles show
                self.bare.append(self.bare_spot(1.95, 1.15, 0.72, -1.0, seed=5))
            for i in range(1, len(self.levels)):
                if self.jet:
                    self.brackets(i)
            # gables
            along = self.design in ALONG_Y
            for face in ("FB" if along else "RL") if self.design not in ("hip",) else "":
                if self.shop and face in "RL" and face not in open_:
                    continue
                boards = self.shop and face in "RL" and s["id"] in ENDWALL
                self.gable_timber(face, hide=boards) if timbered else None
                self.gable_boards(face) if boards else None
                self.outby = 0.06 if boards else 0.0                                         # in front of the boards
                pk = self.ceiling(face, 0) - self.h
                if pk > 1.9 and self.design != "turret" or face in "FB":
                    self.window(face, 0, self.h + min(1.05, pk * 0.36), 0.74, 1.0, 0.4)
                elif pk > 1.9:                                      # came later, so it draws its own numbers
                    keep, self.rng, self.rng2 = (self.rng, self.rng2), self.rng3, self.rng3
                    self.window(face, 0, self.h + min(1.05, pk * 0.36), 0.74, 1.0, 0.4)
                    self.rng, self.rng2 = keep
                self.outby = 0.0
            if self.design == "cross":
                self.gable_timber("F", self.xw, self.ww * 0.86) if timbered else None
                self.window("F", self.xw, self.h + 0.85, 0.74, 0.95, 0.4)
            if self.design == "cottage":
                for x in ((-0.27, 0.27) if s["w"] > 7.7 else (0.12,)):
                    self.dormer(x * s["w"])
            if self.design == "hip":
                self.dormer(0.0, 1.35)
            if self.design == "turret":
                self.turret(1 if self.seed % 2 else -1)
            # chimney: near the ridge, not in the middle
            if along:
                self.chimney(r.choice([-1, 1]) * 0.36 * self.hx, self.ym + 0.18 * s["d"], r.uniform(0.5, 1.0))
            else:
                self.chimney((-1 if self.design == "turret" and self.seed % 2 else 1) * r.uniform(0.45, 0.6) * self.hx, self.ym + 0.25, r.uniform(0.8, 1.4), 0.7)
            self.extras()
            if self.shop and self.q and self.design in ALONG_Y:
                self.street_edge()
            self.aloft()
            self.festive()
            for f in self.later:
                f()
            if self.shop:
                import shop05
                shop05.front(self)
        if self.shop:
            self.bank(sides="B", gaps=[("B", -self.backdoor, 0.80)])
        else:
            self.bank(gaps=[("F", d[0], 0.95) for d in self.doors])
        return self

    def build_round(self):
        """A mushroom: round walls, a big soft cap of a roof pulled down over its ears."""
        s, r, b, q = self.s, self.rng, self.b, self.q
        R0, h = s["w"] / 2 * 0.86, 2.7
        w = Wobble(self.seed + 3)
        wob = lambda a, z: 1 + 0.025 * w(np.cos(a) * 1.5, np.sin(a) * 1.5, np.full(np.shape(a), z * 0.5))
        self.h, self.ridge = h, 7.4
        self.levels = [[0, h, R0, -R0, R0]]
        low = min(0.0, float(np.min(self.ground(A([0, R0, -R0, 0]), A([R0, 0, 0, -R0]))))) - 0.8
        turn = lambda c, s_: (lambda face, s, z, out=0.0: ((c * (R0 * 1.03 + out) - s_ * s, s_ * (R0 * 1.03 + out) + c * s, z), (-s_, c, 0), (c, s_, 0)))
        lean = lambda P: np.stack([P[:, 0] + self.lean_s * 1.6 * np.maximum(P[:, 2], 0) + 0.30 * smooth(4, 8, P[:, 2]) ** 2 * np.sign(self.lean_s), P[:, 1] - 0.02 * np.maximum(P[:, 2], 0), P[:, 2]], 1)
        with b.bend(lean):
            b.lathe([(R0 * 1.05, low), (R0 * 1.05, 0.35), (R0 * 1.02, 0.45)], self.stone, seg=28 + 8 * q, wob=wob)
            b.lathe([(R0, 0.3), (R0 * 1.05, 1.2), (R0 * 1.03, 2.1), (R0 * 0.98, h + 0.5)], self.wall, seg=28 + 8 * q, wob=wob, caps=False)
            cap = [(R0 * 1.30, h - 0.42), (R0 * 1.27, h - 0.10), (R0 * 1.12, h + 0.62), (R0 * 0.90, h + 1.45), (R0 * 0.62, h + 2.40), (R0 * 0.34, h + 3.35), (R0 * 0.14, h + 4.15), (0.10, h + 4.75)]
            b.lathe([(R0 * 0.9, h - 0.30)] + cap, self.roofmat, seg=32 + 8 * q, wob=wob, caps=False, lit=L.lit_at(s["x"], s["y"]))
            lump = lambda a, z: 1 + 0.045 * w(np.cos(a) * 2.2, np.sin(a) * 2.2, np.full(np.shape(a), z * 0.6))
            snow = [(R0 * 1.27, h - 0.50), (R0 * 1.36, h - 0.58), (R0 * 1.42, h - 0.35)] + [(ra + 0.24, z + 0.26) for ra, z in cap[2:-1]] + [(0.30, h + 4.92), (0.02, h + 5.12)]
            if q:
                self.cone(snow[:3] + [(R0 * 1.12 + 0.22, h + 0.62 + 0.20), (R0 * 1.12 + 0.06, h + 0.62 + 0.24), (R0 * 1.07, h + 0.62 + 0.16)], 40 + 12 * q, (0, 0, 0), w, 1)
                self.cone([(R0 * 0.66, h + 2.22), (R0 * 0.62 + 0.20, h + 2.24), (R0 * 0.62 + 0.27, h + 2.42)] + snow[-4:], 40 + 12 * q, (0, 0, 0), w, 1, drip=0.95)
            else:
                self.cone(snow, 40 + 12 * q, (0, 0, 0), w, 1)
            self.rng5 = np.random.default_rng(self.seed + 6200)
            self.string([(R0 * 1.38 * math.cos(t), R0 * 1.38 * math.sin(t), h - 0.66) for t in np.linspace(0, 2 * math.pi, 49)])
            place = self.place
            try:
                for a0, what in ((-90, "door"), (-90 + 48, "win"), (-90 - 50, "win"), (0 + 12, "win"), (180 - 10, "win"), (90, "win"), (135, "win")):
                    a1 = math.radians(a0)
                    self.place = turn(math.cos(a1), math.sin(a1))
                    self.door("F", 0, 1.15, 1.95) if what == "door" else self.window("F", 0, 1.32, 0.80, 0.92, 0.5)
            finally:
                self.place = place
            # an eyebrow window in the cap
            b.lathe([(0.78, 0), (0.75, 0.25), (0.55, 0.62), (0.02, 0.85)], SNOW, (0, -R0 * 0.93, h + 1.18), 16)
            self.place = lambda face, s, z, out=0.0: ((s, -R0 * 0.93 - 0.74 - out, z), (1, 0, 0), (0, -1, 0))
            self.window("F", 0, h + 1.40, 0.62, 0.50, 0.7, sill=False)
            self.place = place
            self.f = lambda x, y: np.interp(np.hypot(x, y), [c[0] for c in cap[::-1]], [c[1] for c in cap[::-1]])
            self.chimney(0.42 * R0, 0.30 * R0, -0.9, 0.6)
            if q:                                                # bulbs climb round the white cap
                self.rng5, u = np.random.default_rng(self.seed + 6300), np.linspace(0, 1, 120)
                z_, t_ = h + 0.95 + 3.3 * u, 2 * math.pi * 2.6 * u + 0.6
                ra_ = np.interp(z_, [p[1] for p in snow[3:]], [p[0] for p in snow[3:]]) + 0.10
                P = np.stack([ra_ * np.cos(t_), ra_ * np.sin(t_), z_], 1)
                self.on_top(P[np.hypot(P[:, 0] - 0.42 * R0, P[:, 1] - 0.30 * R0) > 0.75], 0.42)
        # snow bank
        n = 36
        a = np.linspace(0, 2 * math.pi, n + 1)
        door = np.exp(-((np.angle(np.exp(1j * (a + math.pi / 2)))) / 0.32) ** 2)
        amount = (0.32 + 0.14 * w(np.cos(a) * 2, np.sin(a) * 2, 0 * a + 4)) * (1 - 1.1 * door)
        rows = []
        for out, k in ((-0.2, 1.05), (0.15, 1.0), (0.45, 0.7), (0.8, 0.28), (1.25, 0.0)):
            x, y = (R0 * 1.05 + out) * np.cos(a), (R0 * 1.05 + out) * np.sin(a)
            rows.append(np.stack([x, y, self.ground(x, y) + amount * k - (0.05 if out > 1 else 0)], 1))
        b.sheet(rows, SNOW)
        return self


def base_height(s):
    """Height of a building's own zero: exactly 0 where the ground is flat; on slopes the uphill side is dug in 0.8 m and stairs lead up to the door."""
    pts = [(s["x"], s["y"])] + L.corners(s) + L.corners(s, -1.5)
    z = [W.ground_z(*p) for p in pts]
    return 0.0 if max(z) < 0.10 else max(z) - min(0.8, 0.55 * (max(z) - min(z)))


def make_house(s, q=0, cls=None):
    """(House, base height). Works without Blender."""
    z0, a = base_height(s), math.radians(s["yaw"])
    c, sn = math.cos(a), math.sin(a)

    def ground(x, y):
        x, y = A(x), A(y)
        return W.ground_z(s["x"] + c * x - sn * y, s["y"] + sn * x + c * y) - z0
    return (cls or House)(s, q, ground).build(), z0


def to_world(s, z0, p):
    a = math.radians(s["yaw"])
    return (s["x"] + math.cos(a) * p[0] - math.sin(a) * p[1], s["y"] + math.sin(a) * p[0] + math.cos(a) * p[1], z0 + p[2])
