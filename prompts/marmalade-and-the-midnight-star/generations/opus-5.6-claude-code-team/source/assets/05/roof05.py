"""Bare places on the snowy roofs that stand close to the lens: real round shingles in rows, and the snow above them ends in a thick round lip that hangs over them and throws a shadow."""
import math

import numpy as np

from kit05 import A, Wobble, smooth

WIDE, ROW = 0.40, 0.33                                    # one shingle; how much of it shows
GAP = 0.27                                                # so far from the edge of the bare place the lip takes over from the sheet of snow


PURE = {"#FFB83C": "#FFC01C", "#F04C38": "#F5222E", "#E42A72": "#F01F70", "#FF8630": "#FF7A1C", "#3C86F5": "#2A6CF6"}      # golden yellow, cherry, crimson pink, orange, royal blue


def linear(h):
    c = A([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def outlines(gap, x0, x1, y0, y1, step=0.09):
    """The lines gap = 0 inside the rectangle, as [(points (n, 2) 0.11 m apart, closed)]."""
    gx, gy = np.linspace(x0, x1, int((x1 - x0) / step) + 2), np.linspace(y0, y1, int((y1 - y0) / step) + 2)
    G = gap(*np.meshgrid(gx, gy, indexing="ij"))
    G = np.where(np.abs(G) < 1e-6, 1e-6, G)
    s = G < 0
    at, near = {}, {}

    def cut(i, j, d):
        if (i, j, d) not in at:
            i2, j2 = i + (d == 0), j + (d == 1)
            t = G[i, j] / (G[i, j] - G[i2, j2])
            at[i, j, d] = (gx[i] + (gx[i2] - gx[i]) * t, gy[j] + (gy[j2] - gy[j]) * t)
        return i, j, d
    n = s[:-1, :-1] * 1 + s[1:, :-1] + s[:-1, 1:] + s[1:, 1:]
    for i, j in zip(*np.nonzero((n > 0) & (n < 4))):
        e = [k for k, on in (((i, j, 0), s[i, j] != s[i + 1, j]), ((i + 1, j, 1), s[i + 1, j] != s[i + 1, j + 1]), ((i, j + 1, 0), s[i, j + 1] != s[i + 1, j + 1]), ((i, j, 1), s[i, j] != s[i, j + 1])) if on]
        for p, q in ([e] if len(e) == 2 else [(e[0], e[1]), (e[2], e[3])]):
            p, q = cut(*p), cut(*q)
            near.setdefault(p, []).append(q)
            near.setdefault(q, []).append(p)
    out, left = [], set(near)
    for start in sorted(near, key=lambda k: (len(near[k]), k)):                # open lines first, from one end
        if start not in left:
            continue
        line, k = [start], start
        left.discard(start)
        while True:
            k = next((v for v in near[k] if v in left), None)
            if k is None:
                break
            left.discard(k)
            line.append(k)
        closed = len(near[start]) == 2
        P = A([at[k] for k in line])
        if closed:
            P = np.concatenate([P, P[:1]])
        u = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        if u[-1] < 0.9:
            continue
        t = np.linspace(0, u[-1], max(8, round(u[-1] / 0.11)) + 1)
        P = np.stack([np.interp(t, u, P[:, 0]), np.interp(t, u, P[:, 1])], 1)
        if closed:
            P = P[:-1]
        for _ in range(3):
            Q = (np.roll(P, 1, 0) + np.roll(P, -1, 0) + 2 * P) / 4
            if not closed:
                Q[0], Q[-1] = P[0], P[-1]
            P = Q
        out.append((P, closed))
    return out


def lips(h, gap, top, sheet, box, mat, uv):
    """top(x, y): height of the snow where it is whole. sheet(x, y): as it was built, sunk near every bare place. box: the rectangle of the sheet."""
    f, w, e = h.f, Wobble(h.seed + 611), 0.05
    for P, closed in outlines(gap, *box):
        x, y = P.T
        d = -np.stack([gap(x + e, y) - gap(x - e, y), gap(x, y + e) - gap(x, y - e)], 1)        # into the bare place
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        for _ in range(4):
            s = np.roll(d, 1, 0) + np.roll(d, -1, 0) + d
            if not closed:
                s[0], s[-1] = d[0] + d[1], d[-1] + d[-2]
            d = s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-6)
        k = 0.12
        gx, gy = (f(x + k, y) - f(x - k, y)) / (2 * k), (f(x, y + k) - f(x, y - k)) / (2 * k)
        n = np.stack([-gx, -gy, 0 * gx + 1], 1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        t = np.c_[d, gx * d[:, 0] + gy * d[:, 1]]
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        down = -(gx * d[:, 0] + gy * d[:, 1]) / np.maximum(np.hypot(gx, gy), 1e-6)              # 1: the bare place lies below this edge, -1: above it
        hang = smooth(-0.35, 0.65, down)
        wob = w(x * 1.3, y * 1.3, 0 * x)
        over = 0.035 + 0.155 * hang * (1 + 0.45 * wob)
        q = P - d * 0.33
        T0 = np.clip((top(*q.T) - f(*q.T)) * n[:, 2], 0.10, 0.60)                                   # it goes on as thick as the sheet is there ..
        T = np.clip(T0, 0.15, 0.42) * (1 + 0.14 * hang + 0.10 * wob)                                # .. and swells towards its edge
        for _ in range(3):
            T = (T + (np.roll(T, 1) + np.roll(T, -1)) / 2) / 2 if closed else T
        p0 = np.c_[P, f(x, y)]
        rows = [np.c_[P - d * o, top(*(P - d * o).T) + z] for o, z in ((0.50, -0.035), (0.40, -0.004), (0.31, 0.004))]
        rows[0][:, 2] = np.minimum(rows[0][:, 2], sheet(*rows[0][:, :2].T) - 0.035)                  # the open edge stays under the snow, also where another bare place is near
        x0, x1, y0, y1 = box                                                                        # near the border of the roof these rows reached past the sheet and stood free in the air, up to 18 cm over the shingles:
        clip = lambda q, m: np.stack([np.clip(q[:, 0], x0 + m, x1 - m), np.clip(q[:, 1], y0 + m, y1 - m)], 1)
        for r_, k_ in zip(rows, (2.6, 2.0, 1.2)):                                                     # they bend down with the round edge of the sheet ..
            r_[:, 2] -= k_ * np.linalg.norm(r_[:, :2] - clip(r_[:, :2], 0.04), axis=1)
        back = clip(rows[0][:, :2], 0.05)                                                           # .. and one more row leads back under it
        gone = np.linalg.norm(rows[0][:, :2] - back, axis=1) > 1e-6                                 # only there; elsewhere the first edge lies close under the sheet already
        rows.insert(0, np.c_[back, np.where(gone, sheet(*back.T) - 0.022, rows[0][:, 2])])
        low = 0.060
        flat = np.hypot(t[:, 0], t[:, 1])
        for o, k_, z in ((0.20, 0.30, 0.62 * T0 + 0.375 * T), (0.08, 0.72, 0.25 * T0 + 0.68 * T)):      # below a bare place, on the roll at the eave, these two follow the roof, also across the knee of a gambrel
            q = P - d * (o * flat)[:, None]
            low_ = np.c_[q, top(*q.T) * (1 - k_) + (f(*q.T) + (0.99 - 0.6 * (0.20 - o)) * T / n[:, 2]) * k_]
            rows.append((p0 - t * o + n * z[:, None]) * hang[:, None] + low_ * (1 - hang[:, None]))
        for o, z in ( (over * 0.45, 0.76 * T), (over * 0.86, 0.55 * T), (over, 0.35 * T), (over * 0.93, np.maximum(0.17 * T, low + 0.01)),
                     (over * 0.60, low + 0 * T), (-0.05 + 0 * over, low - 0.05 + 0 * T)):
            rows.append(p0 + t * o[:, None] + n * z[:, None])
        R = np.stack(rows)
        h.b.loft(R, mat, caps=False, smooth_=True, closed=closed, up=(0, 0, 1), lit=h.lit0, uv=np.concatenate([uv(f(r[:, 0], r[:, 1]), r[:, 0], r[:, 1]) for r in R]), tip=-1.0)


def scales(h, colour):
    """Shingles in every bare place, their colour that of a roof at night; those under the lip lie in its shade."""
    f, r, b = h.f, np.random.default_rng(h.seed + 6611), h.b
    c = linear(colour)
    lum = float(c @ (0.2126, 0.7152, 0.0722))
    c = linear(PURE.get(colour, colour)) * min(1.0, 0.84 + 0.35 * lum)                          # pure and bright (00, 22:14): a darkened yellow is brown, a darkened red is oxblood; the drawing comes from the shadow lines alone
    main = [v for v in h.holes if hasattr(v, "slope")]
    rings = [v for v in h.holes if v not in main]
    every = lambda x, y: np.minimum.reduce([v(x, y) for v in h.holes])
    for hole in main:
        along, side, ends = hole.slope                                                          # ridge from front to back; which slope; the short side of a hip
        S, c0, half = (h.X, (h.Y0 + h.Y1) / 2, (h.Y1 - h.Y0) / 2) if along else ((h.Y1 - h.Y0) / 2, 0.0, h.X)
        at = (lambda a, m: (side * (h.X - m), c0 + a)) if along else (lambda a, m: (c0 + a, h.Y0 + m if side > 0 else h.Y1 - m))
        up = A((-side, 0.0)) if along else A((0.0, side))
        m = np.linspace(0, S - 0.04, 90)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(m), np.diff(f(*at(0 * m + 0.31 * half, m)))))]
        for k in range(int(s[-1] / ROW) + 1):
            mk = float(np.interp(k * ROW + 0.1, s, m))
            a = np.arange(-half + (0.5 * WIDE if k % 2 else 0.0), half, WIDE + 0.008)
            a = a + r.uniform(-0.012, 0.012, len(a))
            tone, warm, turn, lift, kind, kw = np.exp(np.clip(r.normal(0, 0.24, len(a)), -0.5, 0.45)), r.uniform(-0.07, 0.07, len(a)), r.normal(0, 0.030, len(a)), r.uniform(0, 0.016, len(a)), r.integers(0, 3, len(a)), r.uniform(0.95, 1.03, len(a))
            rime = r.random(len(a))
            x, y = at(a, 0 * a + mk)
            x, y = np.broadcast_to(x, a.shape), np.broadcast_to(y, a.shape)
            own = hole(x, y)
            d = np.minimum.reduce([own] + ([] if ends else [v(x, y) for v in rings]))
            ok = (d < 0.13) & (np.abs(a) < half - 0.15)
            if h.design == "hip" and not ends:
                ok &= np.abs(a) < half - 0.70 * mk
            dark = 0 * a + 1.0                                                                   # how far up the slope the snow begins
            for far, k_ in ((0.62, 0.86), (0.42, 0.66), (0.20, 0.42), (0.02, 0.34)):
                dark = np.where(every(x + up[0] * far, y + up[1] * far) > 0, k_, dark)
            e = 0.10
            gx, gy = (f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)
            for i in np.flatnonzero(ok):
                n = A((-gx[i], -gy[i], 1.0)) / math.sqrt(1 + gx[i] ** 2 + gy[i] ** 2)
                v = A((up[0], up[1], gx[i] * up[0] + gy[i] * up[1]))
                v /= np.linalg.norm(v)
                v = v - 0.105 * n                                                              # the lower end lies on the row below
                v /= np.linalg.norm(v)
                u = np.cross(v, n)
                u /= np.linalg.norm(u)
                u, v = u * math.cos(turn[i]) + v * math.sin(turn[i]), v * math.cos(turn[i]) - u * math.sin(turn[i])
                t = c * tone[i] * dark[i] * (1 + warm[i], 1.0, 1 - warm[i])
                if c[1] > 0.2 and c[2] < 0.05:                                                   # yellow and orange: what is darker is more orange, or it turns olive in the blue night
                    t = t * (1.0, min(1.0, tone[i] * dark[i]) ** 0.35, 1.0)
                if rime[i] < 0.05:
                    t = t * 0.72 + A((0.33, 0.42, 0.66) if c[2] > 0.05 or c[1] < 0.2 else (0.62, 0.50, 0.30)) * 0.28 * dark[i]
                t = np.minimum(t, 1.0)
                p = A((x[i], y[i], float(f(x[i], y[i])))) + n * (0.050 + lift[i])
                b.inst(("scale", int(kind[i])), p, np.stack([u, v, np.cross(u, v)], 1), (kw[i], 1.0, 1.0), tint=tuple(float(q) for q in t), lit_at=h.lit0)
