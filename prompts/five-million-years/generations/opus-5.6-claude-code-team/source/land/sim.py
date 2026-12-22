"""Five Million Years: the life of the island on a height field.
   .venv/Scripts/python sim.py --out maps [--dx 4] [--set name=value ...] [--until 24]
Film time t drives everything; `erosion_rate(t)` and `sub(t)` are the clock of the land."""
import landpack
import argparse, json, os, sys, time
import numpy as np
from scipy import ndimage as ndi
import kern

HERE = os.path.dirname(os.path.abspath(__file__))
EXT = 4096.0

P = dict(
    seed=11, peak=1060.0, R=1760.0, shelf=690.0, shelf_z=-32.0, floor=-900.0,
    K=2.55, m=0.45, Ac=1200.0, Sc=1.30, Sv=.33, D=0.035, soft=1.6, soft_r=620.0, soft_x=-190.0, soft_y=-300.0, soft_len=1500.0,
    ndyke=26, nplug=5, layer=26.0, lay_k=0.55, lay_s=0.75, dip=0.16,
    cut=0.17, wind=232.0, e_end=0.05, breach=214.0, early=34.0, tx=-262.0, ty=168.0, tw=118.0, cache=1.0, off=-45.0,
)


def smooth(a, b, x):
    x = np.asarray(x)
    if x.dtype == np.float32 and x.ndim == 2 and np.ndim(a) == 0 and np.ndim(b) == 0:
        return kern.sstep(np.float32(a), np.float32(b), x)
    x = np.clip((x.astype(np.float64) - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def fbm(n, dx, rng, lo, hi, beta=2.0):
    """Gaussian random field with power between wavelengths lo..hi (m), unit variance."""
    k = np.fft.fftfreq(n, dx); kx, ky = np.meshgrid(k, k[: n // 2 + 1] * 0 + np.fft.rfftfreq(n, dx)[: n // 2 + 1], indexing="ij")
    q = np.hypot(kx, ky); q[0, 0] = 1
    amp = q ** (-beta / 2 - 0.5) * np.exp(-(q * lo) ** 2) * (1 - np.exp(-(q * hi) ** 2))
    ph = rng.normal(size=q.shape) + 1j * rng.normal(size=q.shape)
    f = np.fft.irfft2(amp * ph, s=(n, n), axes=(0, 1)).astype(np.float32)
    return (f - f.mean()) / f.std()


def ring_noise(th, rng, kmin, kmax, p=1.0):
    v = np.zeros_like(th)
    for k in range(kmin, kmax + 1):
        v += rng.normal() * k ** -p * np.cos(k * th + rng.uniform(0, 6.283))
    return v


def beds(p):
    """Hardness of the lava pile by height, every 0.5 m from -500 m: massive flows (1) and clinker or ash (0), 4 to 40 m thick."""
    r = np.random.default_rng(p["seed"] + 3); o = []
    while len(o) < 4600:
        o += [r.uniform(.72, 1)] * int(2 * min(r.lognormal(2.45, .55), 42)) + [r.uniform(0, .38)] * int(2 * min(r.lognormal(1.5, .5), 14))
    o = ndi.gaussian_filter1d(np.array(o[:4600], np.float32), 1.6)
    return (o - o.mean() + .5).astype(np.float32)


# ---------------------------------------------------------------- clocks
def growth(t):            # 0 newborn cone .. 1 full shield
    x = np.clip((t - 2.35) / (6.45 - 2.35), 0, 1)
    return float(x * x * (3 - 2 * x) * 0.55 + 0.45 * (1 - (1 - x) ** 1.8) * smooth(0, .25, x))


def erosion_rate(t, p):   # per film second; integral 6.2..11 is about 1
    r = smooth(6.0, 7.2, t) * (1 - smooth(9.8, 11.2, t))
    r = r * (0.35 + 0.65 * smooth(6.6, 8.6, t)) / 3.0
    return float(r + 0.004 * smooth(6, 7, t) * (1 - smooth(20, 20.6, t)) + p["e_end"] * smooth(14.4, 15.6, t) * (1 - smooth(19.2, 20.4, t)))


class Sub:
    def __init__(self, total, early=60.0):
        T = np.linspace(0, 24, 2401)
        v = smooth(14.2, 16.0, T) * (1 - smooth(18.9, 20.75, T))
        w = smooth(7, 9, T) * (1 - smooth(13.8, 15.5, T)) * 0.6
        w = w / w.sum() * early
        z = np.cumsum(v)
        self.T, self.z = T, z / z[-1] * (total - early) + np.cumsum(w)

    def __call__(self, t):
        return float(np.interp(t, self.T, self.z))

    def meet(self, t, left, end):
        """Bend the rest of the sinking gently, so that `left` metres more are gone at `end`."""
        extra = left - (self(end) - self(t)); self.z = self.z + extra * smooth(t, end, self.T); return extra


KEYS = np.unique(np.round(np.concatenate([
    np.arange(0, 2.4, 0.2), np.arange(2.4, 7.0, 0.05), np.arange(7.0, 11.2, 0.1), np.arange(11.2, 14.2, 0.25),
    np.arange(14.2, 21.0, 0.1), np.arange(21.0, 24.01, 0.5)]), 3))


class Island:
    def __init__(s, p, dx=4.0, half=2816.0):
        s.p, s.dx = p, dx
        s.n = n = int(round(2 * half / dx)); s.half = half
        a = -half + (np.arange(n) + 0.5) * dx
        s.X, s.Y = np.meshgrid(a, a); s.X = s.X.astype(np.float32); s.Y = s.Y.astype(np.float32)
        rng = s.rng = np.random.default_rng(p["seed"])
        s.r = np.hypot(s.X, s.Y); s.th = np.arctan2(s.Y, s.X)
        # noise is drawn on a fixed 4 m lattice so that a seed gives the same island at any dx
        s.N = {}
        nn = int(round(2 * half / 4.0))
        for name, lo, hi in (("big", 300, 2200), ("mid", 60, 500), ("fine", 14, 90), ("lobe", 30, 320), ("m2", 80, 700)):
            f = fbm(nn, 4.0, rng, lo, hi)
            s.N[name] = f if nn == n else ndi.zoom(f, n / nn, order=1)
        s.rnd = np.random.default_rng(p["seed"] + 5).random((n, n), dtype=np.float32)
        th = np.linspace(-np.pi, np.pi, 1441)
        rn = 0.075 * ring_noise(th, rng, 1, 5, .7) + 0.022 * ring_noise(th, rng, 6, 18, .5)
        rift = rng.uniform(0, 6.283)
        for q in range(3):
            c = rift + q * 2.1 + rng.normal() * .25
            rn += (0.16, .12, .08)[q] * np.exp(-((np.angle(np.exp(1j * (th - c)))) / .33) ** 2)
        rn -= rn.mean()
        s.shore = np.interp(s.th, th, 1 + rn).astype(np.float32)
        wn = 1 + 0.13 * ring_noise(th, rng, 1, 7, .5)
        outer = (p["R"] + p["shelf"]) * (1 + .035 * ring_noise(th, rng, 1, 5, .6) + .010 * ring_noise(th, rng, 6, 16, .5))
        outer = np.clip(outer, 2300, 2640)
        s.shw = np.interp(s.th, th, np.clip((outer - p["R"] * (1 + rn)) / p["shelf"], .35, 1.6)).astype(np.float32)
        s.rock_fields(); s.beds = beds(p)

    def rock_fields(s):
        """Hardness that never moves: radial dykes, plugs, a soft caldera fill breached on one side."""
        p, rng = s.p, np.random.default_rng(s.p["seed"] + 11)
        X, Y = s.X, s.Y
        hard = np.zeros_like(X)
        cx, cy = p["soft_x"] * .4, p["soft_y"] * .4
        for q in range(int(p["ndyke"])):
            a = rng.uniform(0, 6.283); r0 = rng.uniform(150, 800); L = rng.uniform(300, 1300); w = rng.uniform(7, 20)
            b = a + rng.normal() * .25
            x0, y0 = cx + r0 * np.cos(a), cy + r0 * np.sin(a)
            u = (X - x0) * np.cos(b) + (Y - y0) * np.sin(b); v = -(X - x0) * np.sin(b) + (Y - y0) * np.cos(b) + 14 * s.N["mid"]
            hard = np.maximum(hard, np.exp(-(v / w) ** 2) * smooth(0, 90, u) * (1 - smooth(L - 200, L, u)))
        for q in range(int(p["nplug"])):
            a = rng.uniform(0, 6.283); r0 = rng.uniform(330, 950); w = rng.uniform(45, 100)
            d = np.hypot(X - cx - r0 * np.cos(a), (Y - cy - r0 * np.sin(a)))
            hard = np.maximum(hard, np.exp(-(d / w) ** 4))
        s.tower = (p["tx"], p["ty"])
        d = np.hypot((X - p["tx"]) * 1.0, Y - p["ty"]) * (1 + .10 * s.N["mid"])
        hard = np.maximum(hard, 1.15 * np.exp(-(d / p["tw"]) ** 3))
        s.hard = hard.astype(np.float32)
        # soft heart: a caldera open toward (soft_x, soft_y)
        L = np.hypot(p["soft_x"], p["soft_y"]) + 1e-6; ux, uy = p["soft_x"] / L, p["soft_y"] / L
        u = X * ux + Y * uy; v = -X * uy + Y * ux
        u2 = np.clip(u, 0, p["soft_len"])
        w = p["soft_r"] * (1 - .55 * u2 / p["soft_len"])
        d = np.hypot(u - u2, v) / w + .16 * s.N["mid"]
        s.soft = (1 - smooth(.7, 1.1, d)).astype(np.float32)

    def edifice(s, g):
        p = s.p
        if not hasattr(s, "dth"):
            s.dth = np.angle(np.exp(1j * (s.th - np.radians(p["breach"])))).astype(np.float32); s.r = s.r.astype(np.float32)
        return kern.edifice(s.r, s.dth, s.shore, s.shw, s.N["mid"], g, 330 + (p["R"] - 330) * g, 150 + (p["peak"] + 70 - 150) * g ** .92,
                            p["shelf"], p["shelf_z"], p["floor"], 105 + 170 * g, 1.0 + .18 * g, float(1 - smooth(.10, .55, g)))

    def bathy_full(s, h, n=2048):
        """Crop -> full square; outside the crop the edifice function goes on down to the ocean floor."""
        raise NotImplementedError


def shade(h, dx, az=315, alt=35):
    gy, gx = np.gradient(h, dx)
    a, b = np.radians(az), np.radians(alt)
    n = np.sqrt(1 + gx * gx + gy * gy)
    return np.clip((np.sin(b) - (gx * np.sin(a) + gy * np.cos(a)) * np.cos(b)) / n, 0, 1)


class Run:
    def __init__(s, p, dx=4.0):
        s.p, s.I, s.dx = p, Island(p, dx), dx
        I = s.I
        s.g = 0.0
        s.lobes = 3.5 * I.N["lobe"] + 6 * np.abs(I.N["mid"]) * smooth(200, 900, I.r)
        s.h = I.edifice(0.0) + (0.15 * s.lobes).astype(np.float32)
        s.age = np.zeros_like(s.h); s.lava = np.zeros_like(s.h)
        s.forest = np.zeros_like(s.h); s.grass = np.zeros_like(s.h); s.soil = np.zeros_like(s.h)
        s.sand = np.zeros_like(s.h); s.reef = np.zeros_like(s.h); s.flow = np.zeros_like(s.h)
        s.A = np.zeros(s.h.size, np.float32)
        s.notch = np.zeros_like(s.h)
        s.sub = Sub(760.0, p["early"]); s.t = 0.0
        w = np.radians(p["wind"])
        s.windward = ((I.X * np.cos(w) + I.Y * np.sin(w)) / 2000).astype(np.float32)   # + where the swell and trade wind arrive
        s.rain = np.clip(1 + .35 * s.windward, .6, 1.4).astype(np.float32)
        s.plan_reef = None
        s.zoff = 0.0

    # ------------------------------------------------ eruption
    def erupt(s, t):
        I = s.I; g = growth(t)
        if g > s.g:
            a = I.edifice(s.g); b = I.edifice(g)
            s.h += (b - a) + ((g - s.g) * s.lobes * smooth(-60, 10, s.h)).astype(np.float32)
            s.g = g
        s.flows(t)

    def plan_vents(s):
        rng = np.random.default_rng(s.p["seed"] + 31)
        E = [(-1.0, 3.0, s.p["breach"], .95, 1.0), (-.6, 2.7, s.p["breach"] - 38, 1.25, .5), (-.5, 2.8, 262.0, 1.35, .45), (-.4, 2.6, 160.0, 1.3, .4)]
        t = 2.3
        while t < 5.75:          # most vents face the half of the island the camera sees (azimuth 150..310)
            az = rng.uniform(140, 320) if rng.random() < .72 else rng.uniform(-40, 140)
            far = rng.random() < .38
            E.append((t, t + rng.uniform(.55, 1.15), az, rng.uniform(1.8, 3.4) if far else rng.uniform(1.0, 1.25), rng.uniform(.3, .85)))
            t += rng.uniform(.035, .10)
        for az in (222.0, 246.0, 196.0):
            E.append((5.3, 6.1, az + rng.normal() * 6, 1.1, .55))
        return E

    def flows(s, t):
        """Lava flow over lava flow: a viscoplastic cellular automaton fed by summit overflows and flank fissures."""
        I, dx = s.I, s.dx; q = 8.0 / dx
        if not hasattr(s, "L"):
            z = np.zeros_like(s.h)
            s.L = [z.copy() for _ in range(7)]           # h T glow fz fh fT src
            s.L[1:1] = []
            s.vents = s.plan_vents(); s.fine = np.exp(.38 * I.N["fine"] + .35 * I.N["mid"]).astype(np.float32) * .27
            s.acc = 0.0; s.tl = -0.35; s.zl = s.h.copy()
            pre = True
        else:
            pre = False
        h, T, G, fz, fh, fT, src = s.L
        rate = 1400.0 * q if pre else (5.0 * q + 560 * q * float(smooth(2.35, 3.2, t)))
        n = rate * (t - s.tl) + s.acc; s.tl = t; k = int(n); s.acc = n - k
        if k <= 0 or t > 9:
            return
        g = s.g; rc = 105 + 170 * g
        src[:] = 0
        for a, b, az, f, Q in s.vents:
            if a <= t < b:
                r = rc * f; w = np.radians(az); r = min(r, .62 * (330 + (s.p["R"] - 330) * g))
                u = (I.X * np.cos(w) + I.Y * np.sin(w)) - r; v = -I.X * np.sin(w) + I.Y * np.cos(w)
                m = np.exp(-((u / (9 + 16 * g)) ** 2 + (v / (8 + 6 * g)) ** 2) ** 2)
                src += (m * Q * .42 / q * (.35 + .65 * g)).astype(np.float32)
        z = s.h - h
        slow = 1.0 if not pre and t < 2.4 else 0.0
        dgl = (.985 - .03 * float(smooth(5.9, 6.6, t))) ** (1 / q) if t > 2.35 or pre else .90 ** (1 / q)
        cool = .0022 / q * (1 + 14 * float(smooth(5.9, 6.7, t)))
        done = 0
        while done < k:                                  # only the window that holds lava, re-fitted every 40 steps
            hot = (h > 0) | (src > 1e-3) | (G > .004)
            jj = np.flatnonzero(hot.any(1)); ii = np.flatnonzero(hot.any(0))
            if jj.size == 0: break
            w = np.s_[max(0, jj[0] - 44):jj[-1] + 45, max(0, ii[0] - 44):ii[-1] + 45]; m = min(40, k - done)
            v = [q[w].copy() for q in (z, h, T, G, src, s.fine)]; f = [np.zeros_like(v[0]) for _ in range(3)]
            for _ in range(m):
                kern.lava_step(*v, *f, .55, cool, dgl, 0.0, dx)
                v[0], f[0] = f[0], v[0]; v[1], f[1] = f[1], v[1]; v[2], f[2] = f[2], v[2]
            e = np.s_[1:-1, 1:-1]
            for q, u in zip((z, h, T, G), v): q[w][e] = u[e]
            done += m
        s.L = [h, T, G, fz, fh, fT, src]
        s.h = (z + h).astype(np.float32)
        lake = np.clip(1.6 - I.r / (rc * .42), 0, 1) * (1 - smooth(5.0, 6.3, t))
        G *= np.float32(1 - smooth(7.0, 7.4, t))
        s.lava = np.clip(np.maximum(G, lake * (.55 + .45 * np.clip(I.N["fine"], -1, 1))), 0, 1).astype(np.float32)

    # ------------------------------------------------ rock properties at the present surface
    def rockK(s):
        p, I = s.p, s.I; N = I.N
        if not hasattr(s, "_K"): s._K, s._S = np.ones_like(s.h), np.ones_like(s.h)
        kern.rock(s.h, s.zoff, I.r, N["mid"], N["m2"], N["big"], N["fine"], I.hard, I.soft, p["K"], p["soft"], I.beds, p["lay_k"], p["lay_s"], p["dip"], p["Sc"], p["Sv"], s._K, s._S)
        return s._K, s._S

    # ------------------------------------------------ rivers, slopes, sea
    def erode(s, dt, t):
        p, dx, I = s.p, s.dx, s.I
        F, order = kern.flood(s.h, 0.0, 1e-3)
        rec, dist = kern.receivers(F, order, I.rnd, dx)
        A = kern.accumulate(order, rec, s.rain, dx * dx)
        K, S = s.rockK()
        h0 = s.h.copy()
        kern.spl(s.h, F, order, rec, dist, A, K, dt, p["m"], 0.0, .3 * float(smooth(6.0, 8.4, t)) ** 1.5, p["Ac"])
        kd = np.where(s.h > 0, np.minimum(p["D"] * dt * 30 * (4 / dx) ** 2 * (1 - .8 * I.hard), .2), 0).astype(np.float32)
        s.h = kern.diffuse(s.h, kd, 0.0)
        h1 = s.h.copy() if t < 7.4 else None
        kern.talus(s.h, order, S, dx, 0.0)
        kern.talus(s.h, order, S, dx, 0.0)
        if h1 is not None: s.h = h1 + (s.h - h1) * np.float32(.02 + .98 * smooth(6.0, 7.4, t) ** 1.5)      # the young cone starts to fail little by little, not all at once
        s.A = A; s.order, s.rec, s.dist = order, rec, dist
        if t > 7.5:
            z = np.full(s.h.shape, 1e6, np.float32)
            kern.alluvium(s.h, order, rec, dist, A, z, 0.05, min(.35, .1 + dt * 4), 0.0)
            s.valley(t)
        if s.plan_reef:                                  # the sea, not the rivers, builds the reef islets
            m = s.motu > .02; s.h[m] = h0[m]
        s.ero = (h0 - s.h) / max(dt, 1e-6)

    def valley(s, t):
        """Rivers swing from side to side: flat floors of gravel and soil, and a delta with a beach where they meet the sea."""
        H = s.h; A = s.A.reshape(H.shape); land = H > 0
        def near(m):
            d, (jj, ii) = ndi.distance_transform_edt(~m, return_indices=True)
            return (d * s.dx).astype(np.float32), jj.astype(np.int64) * s.I.n + ii
        ch = land & (A > 9e4) & (H < 170)
        if ch.sum() < 10: return
        d, k = near(ch); kern.floors(H, d, k, s.A, s.I.N["mid"], s.I.hard, float(smooth(7.6, 10.6, t)))
        mouth = ch & (H < 3) & (A > 2e5)
        if mouth.any():
            d, k = near(mouth); kern.delta(H, d, k, s.A, s.I.N["mid"], float(smooth(8.0, 11.0, t)))

    def waves(s, dtf, t):
        """Surf notches the coast; the slope above falls to its angle of repose: sea cliffs."""
        I = s.I
        rate = s.p["cut"] * smooth(6.6, 7.6, t) * (1 - .93 * smooth(10.2, 11.2, t)) * (1 - smooth(13, 15, t))
        if rate <= 0:
            return
        for _ in range(3):
            sea = ndi.uniform_filter((s.h <= 0).astype(np.float32), int(20 / s.dx) | 1)
            kern.surf(s.h, sea, s.notch, s.A, s.windward, I.N["m2"], I.rnd, I.hard, rate * dtf * 156 / (s.dx * ((int(20 / s.dx) | 1) // 2)))      # the notch works on a strip 8 to 10 m wide: same retreat at every cell size

    # ------------------------------------------------ coral
    def coral(s, dtf, t):
        I = s.I
        if t < 8.6:
            return
        if s.plan_reef is None:
            deep = (ndi.gaussian_filter(s.h, 24 / s.dx) < s.p["shelf_z"] - 8) & (I.r > 1500)
            lab, _ = ndi.label(deep); deep = lab == lab[2, 2]
            De = kern.edt_like(deep.astype(np.uint8), s.dx)
            De += (22 * I.N["mid"] + 9 * I.N["lobe"]) * smooth(0, 90, De)
            groove = smooth(.55, .95, .5 + .5 * np.cos(I.th * 330 + 5 * I.N["mid"]))     # spurs and grooves on the outer edge
            De -= 34 * groove * smooth(5, 40, De) * (1 - smooth(60, 110, De))
            n = I.N["big"]
            wid = 135 + 35 * n
            E = smooth(2, 28, De) * (1 - smooth(wid, wid + 90, De))
            # passes: opposite the biggest river mouths and on the lee side
            s.De = De.astype(np.float32); land = s.h > 0
            coast = land & ndi.binary_dilation(~land, iterations=1)
            c = np.flatnonzero(coast.ravel()); c = c[np.argsort(-s.A[c])]
            th = I.th.ravel(); pick = []
            for k in c:
                if all(abs(np.angle(np.exp(1j * (th[k] - q)))) > .75 for q in pick):
                    pick.append(th[k])
                if len(pick) == 4:
                    break
            pick = pick[:3]; s.passes = pick; s.passm = np.zeros_like(s.h)
            for i, q in enumerate(pick):
                v = np.abs(np.angle(np.exp(1j * (I.th - q - .05 * I.N["mid"] * .4)))) * I.r
                v = np.abs(v + 16 * I.N["mid"] * .5)
                E *= smooth(*((44, 80) if i < 2 else (30, 60)), v)
                s.passm = np.maximum(s.passm, (1 - smooth(*((30, 78) if i < 2 else (18, 55)), v)) * (1 - smooth(250, 420, De))).astype(np.float32)
            s.E = E.astype(np.float32); s.De = De.astype(np.float32)
            rimd = kern.edt_like((E > .6).astype(np.uint8), s.dx)
            s.Di = np.where(De > 60, rimd, 0).astype(np.float32); s.Do = np.where(De <= 60, rimd, 0).astype(np.float32)
            rng = np.random.default_rng(s.p["seed"] + 77)
            # patch reefs: fixed seeds, gathered in fields, from single heads to patches 200 m across
            m = np.zeros_like(s.h)
            dens = np.clip(.5 + .9 * I.N["big"] * .5 + .8 * I.N["m2"], 0, None) ** 2.2
            N = 2600; ang = rng.uniform(-np.pi, np.pi, 40000); rr = 2500 * np.sqrt(rng.uniform(.02, 1, 40000))
            x, y = rr * np.cos(ang), rr * np.sin(ang)
            ii, jj = ((x + I.half) / s.dx).astype(int), ((y + I.half) / s.dx).astype(int)
            ok = np.flatnonzero(rng.uniform(0, 9, 40000) < dens[jj, ii])[:N]
            a = np.minimum(rng.pareto(1.25, len(ok)) * 4 + 4, 95); top = rng.uniform(.35, 1, len(ok)); ell = rng.uniform(.45, 1, len(ok)); rot = rng.uniform(0, 3.14, len(ok))
            wob = .32 * I.N["fine"] + .30 * I.N["lobe"]
            for q_, k in enumerate(ok):
                w = a[q_]; i, j = ii[k], jj[k]; q = int(w * 1.7 / s.dx) + 2
                sl = np.s_[max(0, j - q):j + q + 1, max(0, i - q):i + q + 1]
                X_, Y_ = I.X[sl] - x[k], I.Y[sl] - y[k]; c, s_ = np.cos(rot[q_]), np.sin(rot[q_])
                d = np.hypot(X_ * c + Y_ * s_, (-X_ * s_ + Y_ * c) / ell[q_]) / w + wob[sl] * min(w / 40, 1)
                v = top[q_] * (1 - smooth(.55, 1.1, d))
                if w > 45: v = v * (.45 + .55 * smooth(.25, .8, d))          # the big ones have sandy hearts, like little atolls
                m[sl] = np.maximum(m[sl], v)
            m *= smooth(60, 130, De)
            tw = I.tower; s.heart = (1 - smooth(180, 760, np.hypot(I.X - tw[0], I.Y - tw[1]) * (1 + .12 * I.N["m2"]))).astype(np.float32)
            sh = ndi.uniform_filter((s.h > 0).astype(np.float32), int(260 / s.dx) | 1)
            s.fringe = (.25 + .75 * smooth(.35, .6, sh)).astype(np.float32)
            c = np.linspace(-np.pi, np.pi, 2881); mo = ring_noise(c, rng, 3, 22, .45); mo = mo / mo.std()
            mo += .75 * np.cos(c - np.radians(232))                    # rubble piles up where the swell arrives: islets on the west and south
            hi = np.percentile(mo, 52); mo = np.interp(I.th, c, mo) - hi + .16 * I.N["lobe"]
            wm = wid + 30 + 45 * np.clip(mo, 0, 1.6)
            s.motu = (smooth(-.12, .22, mo) * smooth(92, 128, De) * (1 - smooth(wm, wm + 50, De))).astype(np.float32)
            for q in pick:
                v = np.abs(np.angle(np.exp(1j * (I.th - q)))) * I.r
                s.motu *= smooth(130, 200, v)
            s.patch = m.astype(np.float32); s.lagfloor = np.full_like(s.h, -900); s.fr = np.zeros(s.h.shape, np.uint8)
            s.plan_reef = True
        s.nc = getattr(s, "nc", 0) + 1
        if s.nc % 2 == 1:
            s.dl = kern.edt_like((s.h > 0).astype(np.uint8), s.dx)
        N = I.N
        kern.corals(s.h, s.De, s.Do, s.Di, s.E, s.patch, s.motu, s.dl, I.rnd, N["mid"], N["lobe"], N["m2"], t, dtf, s.lagfloor, s.fr, s.heart, s.fringe, s.passm)

    # ------------------------------------------------ skins
    def skins(s, dtf, t):
        I, dx = s.I, s.dx; z0 = I.N["mid"]
        near = ndi.uniform_filter(s.forest, int(20 / dx) | 1); neag = ndi.uniform_filter(s.grass, int(28 / dx) | 1)
        blur = ndi.uniform_filter(s.h, int(48 / dx) | 1)
        q = s.plan_reef
        P_ = (s.De, s.E, s.patch, s.motu, s.lagfloor, s.fr) if q else (z0, z0, z0, z0, z0, np.zeros((1, 1), np.uint8))
        conc = ndi.uniform_filter((s.h > 0).astype(np.float32), int(150 / dx) | 1)
        kern.skins(s.h, dx, s.A, conc, blur, near, neag, s.lava, s.age, s.soil, s.forest, s.grass, s.sand, s.reef, s.flow, z0, I.N["m2"], *P_, t, dtf, bool(q))

    def cached(s, t):
        """Ground and glow of the finished 4 m eruption (work/erupt.npz), on this run's grid."""
        c = s.cache; k = int(np.argmin(np.abs(c["t"] - t))); up = 4 / s.dx
        u = c["h"][k].astype(np.float32) / 32767; h = ENC * u * np.abs(u); g = c["lava"][k].astype(np.float32) / 255
        if up != 1:
            h = ndi.zoom(h, up, order=3, mode="nearest", grid_mode=True); g = ndi.zoom(g, up, order=1, mode="nearest", grid_mode=True)
        s.h = h + np.float32(s.sub(t)) - np.float32(s.sub(t)); s.lava = np.clip(g, 0, 1).astype(np.float32); s.g = 1.0

    def go(s, until, cb, keys=KEYS):
        f = os.path.join(HERE, "work", "erupt.npz"); s.cache = None
        if s.p["cache"] and os.path.exists(f):
            z = np.load(f); s.cache = {k: z[k] for k in z.files}; print("eruption taken from", f)
        T0 = 6.0 if s.cache else -1.0
        if s.cache: s.cached(0.0); s.skins(0, 0.0)
        else: s.skins(0, 0.0); s.erupt(0.0)
        t0 = time.time()
        for k, t in enumerate(keys):
            if t > until + 1e-6:
                break
            dtf = t - s.t
            if dtf > 0 and t <= T0 + 1e-6:
                s.cached(t); s.t = t; s.skins(dtf, t)
                if abs(t - T0) < 1e-6: s.G0 = s.lava.copy()
            elif dtf > 0:
                n = max(1, int(np.ceil(dtf / .05)))
                for q in range(n):
                    tt = s.t + dtf / n; dd = dtf / n
                    if s.cache:
                        s.lava = (s.G0 * np.float32((1 - smooth(6.0, 7.3, tt)) ** 1.5)) if tt < 7.4 else s.lava * 0
                    elif tt < 8.6:
                        s.erupt(tt)
                    dz = s.sub(tt) - s.sub(s.t)
                    s.h -= dz; s.zoff = s.sub(tt)
                    e = erosion_rate(tt, s.p)
                    if e > 1e-3:
                        s.erode(e * dd, tt)
                    s.waves(dd, tt)
                    s.coral(dd, tt)
                    s.t = tt
                s.skins(dtf, t)
            if t >= 13.0 and not getattr(s, 'fitted', False):
                s.fitted = True; tb = t
                top = float(s.h.max()); old = s.sub(tb)
                s.sub = Sub(top + old + s.p["off"], s.p["early"])
                k0 = old - s.sub(tb)
                s.sub.z = s.sub.z + k0 * (1 - smooth(tb, tb + 1.0, s.sub.T))
                print("peak at the breath", round(top), "m, total sinking", round(s.sub.z[-1]), "m, clock jump", round(k0, 3))
            for q in (18.0, 19.2):                       # the last rock slips under at 20.3 s
                if s.t < 20 and t >= q and getattr(s, 'met', 0) < q:
                    s.met = q; left = float(s.h[I_r(s)].max()); print("at", t, "last peak", round(left), "m, bend", round(s.sub.meet(t, left - (8 if q < 19 else 2), 20.3), 1))
            cb(k, t, s)
            if k % 20 == 0:
                print(f"t {t:5.2f}  top {s.h.max():6.0f}  land {(s.h > 0).sum() * s.dx ** 2 / 1e6:5.2f} km2  forest {s.forest.mean():.3f}  {time.time() - t0:.0f} s", flush=True)


ENC = 1600.0
# layer: cells a side, first and last second stored (outside, the end key holds)
LAYERS = dict(height=(2048, 0, 24), lava=(2048, 0, 7.6), age=(1024, 0, 24), flow=(1024, 0, 24), soil=(1024, 6.8, 24),
              forest=(1024, 7.4, 24), grass=(1024, 7.4, 24), sand=(2048, 8.7, 24), reef=(2048, 8.7, 24))
FINE = 2176          # height2: the island itself at 2 m, +-2176 m, from 5.5 s to 20.8 s (only from 2 m runs)


def I_r(s): return s.I.r < 1500


class Writer:
    def __init__(w, out, run, keys=KEYS):
        w.out, w.run, w.keys = out, run, keys
        def mm(name, keep, dt, n):                          # packed without loss (landpack.py); a render still reading the spare set keeps it until it ends
            sel = np.flatnonzero(keep); w.k0[name] = int(sel[0]); w.len[name] = len(sel); f = os.path.join(out, name + w.tag + ".bin"); told = False
            while True:
                try: w.f[name] = landpack.Writer(f, dt, n, n); return
                except OSError:
                    if not told: print("waiting for", os.path.basename(f), "(in use)", flush=True); told = True
                    time.sleep(3)
        os.makedirs(out, exist_ok=True); w.tag = w.slot()
        w.f, w.k0, w.len = {}, {}, {}
        for name, (nm, t0, t1) in LAYERS.items(): mm(name, (keys >= t0) & (keys <= t1), np.int16 if name == "height" else np.uint8, nm)
        if run.dx == 2: mm("height2", (keys >= 5.5) & (keys <= 20.8), np.int16, FINE)
        I = run.I
        # the square outside the simulated crop
        a = -EXT + (np.arange(2048) + .5) * 4
        w.outer = None
        w.a = a

    def frame(w, h, fillv=0.0, outer=None):
        s = w.run; n = 2048
        f = h if s.dx == 4 else kern.shrink2(h) if s.dx == 2 else ndi.zoom(h, s.dx / 4, order=1)
        m = f.shape[0]; o = (n - m) // 2
        g = np.full((n, n), fillv, np.float32) if outer is None else outer.copy()
        g[o:o + m, o:o + m] = f
        return g, o, m

    def slot(w):
        """Two fixed file sets, _a and _b: always write the one that meta.json does not name, so a running render keeps its files."""
        try: live = json.load(open(os.path.join(w.out, "meta.json")))["layers"]["height"]["file"]
        except (OSError, ValueError, KeyError): live = ""
        return "_b" if "_a" in live else "_a"

    def __call__(w, k, t, s):
        if not hasattr(w, "far"):
            X, Y = np.meshgrid(w.a, w.a)
            w.big = Island.__new__(Island)
            I = s.I; b = w.big; b.p, b.dx = I.p, 4.0
            b.X, b.Y = X.astype(np.float32), Y.astype(np.float32); b.r = np.hypot(X, Y).astype(np.float32)
            b.th = np.arctan2(Y, X)
            c = np.linspace(-np.pi, np.pi, 1441)
            # radial functions from the crop's outer ring
            j = lambda F: np.interp(b.th, c, np.interp(c, *w._ring(I, F), period=2 * np.pi)).astype(np.float32)
            b.shore, b.shw = j(I.shore), j(I.shw)
            b.N = {"mid": np.zeros((2048, 2048), np.float32)}
            w.far = True; w.gl = -1
        g = s.g
        if g != w.gl:
            w.out_h = w.big.edifice(g); w.gl = g
        far = w.out_h - np.float32(s.sub(t))
        H, o, m = w.frame(s.h, outer=far)
        if not hasattr(w, "bl"):
            X, Y = np.meshgrid(w.a, w.a)
            q = np.minimum.reduce([X - X.min(), X.max() - X, Y - Y.min(), Y.max() - Y]) - (o * 4)
            w.bl = smooth(0, 260, q).astype(np.float32)
        H = H * w.bl + far * (1 - w.bl)
        w.f["height"].add(kern.enc16(H.astype(np.float32), ENC))
        for name in w.f:
            q = k - w.k0[name]
            if name == "height2" and 0 <= q < w.len[name]:
                c = (s.I.n - FINE) // 2; w.f[name].add(kern.enc16(s.h[c:c + FINE, c:c + FINE].copy(), ENC))
            if name[:6] == "height" or q < 0 or q >= w.len[name]:
                continue
            G, _, _ = w.frame(getattr(s, name))
            if w.f[name].ny == 1024:
                G = kern.shrink2(G)
            w.f[name].add(kern.enc8(G))
        w.n = k + 1

    @staticmethod
    def _ring(I, F):
        n = I.n; r = n // 2 - 4
        th = np.linspace(-np.pi, np.pi, 2000, endpoint=False)
        i = (n / 2 + r * np.cos(th)).astype(int); j = (n / 2 + r * np.sin(th)).astype(int)
        return I.th[j, i][np.argsort(I.th[j, i])], F[j, i][np.argsort(I.th[j, i])]

    def close(w):
        I = w.run.I; np.save(os.path.join(w.out, "beds" + w.tag + ".npy"), I.beds)
        np.save(os.path.join(w.out, "bedwarp" + w.tag + ".npy"), (w.run.p["dip"] * I.r + 9 * I.N["mid"]).astype(np.float32)[:: 2 if w.run.dx == 2 else 1, :: 2 if w.run.dx == 2 else 1])
        meta = {"layers": {}, "tag": w.tag, "half": I.half, "sub": {"t": list(map(float, w.run.sub.T[::10])), "z": list(map(float, w.run.sub.z[::10]))},
                "made": time.strftime("%H:%M:%S"), "params": w.run.p, "passes": list(map(float, getattr(w.run, "passes", [])))}
        for name, f in w.f.items():
            assert f.n == w.len[name], (name, f.n); f.close(); T = w.keys[w.k0[name]: w.k0[name] + f.n]
            meta["layers"][name] = {"file": name + w.tag + ".bin", "times": list(map(float, T)), "enc": "sqrt16" if name[:6] == "height" else "u8", "scale": ENC if name[:6] == "height" else 1.0}
        w.f = {}
        json.dump(meta, open(os.path.join(w.out, "meta.tmp"), "w")); os.replace(os.path.join(w.out, "meta.tmp"), os.path.join(w.out, "meta.json"))
        json.dump(meta["params"], open(os.path.join(w.out, "params.json"), "w"), indent=1)


if __name__ == "__main__":
    import ctypes
    ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="maps"); ap.add_argument("--dx", type=float, default=4.0)
    ap.add_argument("--until", type=float, default=24.0); ap.add_argument("--set", nargs="*", default=[])
    o = ap.parse_args()
    p = dict(P)
    for kv in o.set:
        k, v = kv.split("="); p[k] = type(P[k])(float(v))
    r = Run(p, o.dx); w = Writer(os.path.join(HERE, o.out), r)
    r.go(o.until, w); w.close()
    print("done")
