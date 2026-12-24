"""Thick soft snow on a sloping cloth (awnings of the shops, roofs of the stalls): one closed body with a round lip, never a sheet."""
import math

import numpy as np

from kit05 import A, Wobble

SNOW = ("snow", None)
#      how far out (of rim + overhang), height (of the thickness; below 0: of the droop)
LIP = ((0.22, 0.985), (0.42, 0.93), (0.60, 0.84), (0.75, 0.71), (0.87, 0.55), (0.955, 0.37), (1.0, 0.17), (0.995, -0.05), (0.94, -0.55), (0.83, -0.92), (0.68, -1.0), (0.52, -0.80), (0.38, -0.25))


def cushion(b, q, f, up, hu, hv, T, over=(0.07, 0.05, 0.0), droop=0.045, seed=1, dents=2, icicles=0, icicle=None):
    """f(u, v) -> points of the cloth, u -hu .. hu across, v -hv (front edge) .. hv (back edge), also a little beyond. up: the direction in which it lies thick. T: thickness.
    over: how far the lip reaches past the front edge, the sides, the back. droop: how far it hangs below the cloth there. icicles: how many hang from the front lip, icicle(b, q, kind) makes one."""
    w1, w2, w3 = Wobble(seed * 7 + 1), Wobble(seed * 7 + 2), Wobble(seed * 7 + 3)
    r = np.random.default_rng(4000 + seed)
    up, m, c = A(up), min(0.15, 0.3 * hv), min(0.26, 0.45 * hv)
    # the top is a net of even cells (rings that shrink to one point crease in the middle), its corners drawn round; the lip goes round its edge
    cell = (0.17, 0.075, 0.052)[q]
    nu, nv = max(6, round(2 * (hu - m) / cell)), max(4, round(2 * (hv - m) / cell))
    gu, gv = np.meshgrid(np.linspace(m - hu, hu - m, nu + 1), np.linspace(m - hv, hv - m, nv + 1), indexing="ij")
    ku, kv = np.clip(gu, m + c - hu, hu - m - c), np.clip(gv, m + c - hv, hv - m - c)
    du, dv = gu - ku, gv - kv
    k = np.maximum(abs(du), abs(dv)) / np.maximum(np.hypot(du, dv), 1e-9)
    gu, gv = ku + du * k, kv + dv * k
    number = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1)
    edge = np.r_[number[:-1, 0], number[-1, :-1], number[:0:-1, -1], number[0, :0:-1]]                 # once round, against the clock
    N, bu, bv = len(edge), gu.ravel()[edge], gv.ravel()[edge]
    nx, ny = bu - ku.ravel()[edge], bv - kv.ravel()[edge]
    nx, ny = nx / np.hypot(nx, ny), ny / np.hypot(nx, ny)
    s = np.cumsum(np.hypot(bu - np.roll(bu, 1), bv - np.roll(bv, 1)))
    ring = lambda w, k, o: w(np.cos(s / s[-1] * 2 * math.pi) * k, np.sin(s / s[-1] * 2 * math.pi) * k, 0 * s + o)
    front, back = np.clip(-ny, 0, 1) ** 2, np.clip(ny, 0, 1) ** 2
    out = (over[0] * front + over[1] * np.clip(1 - front - back, 0, 1) + over[2] * back) * (1 + 0.70 * ring(w3, 2.6, 1.0))
    hang = droop * (0.35 + 0.65 * front + 0.75 * front * np.clip(ring(w1, 4.2, 2.0), -0.5, 1)) * (1 - 0.8 * back)      # the front edge hangs down in soft drips
    D = [(r.uniform(-0.7, 0.7) * hu, r.uniform(-0.45, 0.5) * hv, r.uniform(0.17, 0.36), r.uniform(0.20, 0.44), r.uniform(0, 3.14), r.uniform(0.5, 0.95)) for _ in range(dents)]

    def thick(u, v):
        t = (1 + 0.38 * w1(u * 1.1, v * 1.1, 0 * u) + 0.20 * w2(u * 2.6, v * 2.6, 0 * u)) * (1.0 - 0.12 * v / hv)            # it creeps down: thicker in front
        for du, dv, rad, deep, turn, flat in D:                              # a dent where a lump fell in or a bird sat, with a low wall round it
            p, o = u - du, v - dv
            d = np.hypot(p * math.cos(turn) + o * math.sin(turn), (o * math.cos(turn) - p * math.sin(turn)) / flat) / rad
            t = t - deep * np.exp(-d * d * 1.6) + 0.13 * np.exp(-((d - 1.45) / 0.50) ** 2)
        return T * np.clip(t, 0.40, 1.60)
    G = [f(gu.ravel(), gv.ravel()) + up * thick(gu.ravel(), gv.ravel())[:, None]]
    t = thick(bu, bv)
    for o, h in LIP:
        u, v = bu + nx * (m + out) * o, bv + ny * (m + out) * o
        G.append(f(u, v) + up * np.where(h > 0, h * t, h * hang - 0.004)[:, None])
    a, z = number[:-1, :-1].ravel(), len(G[0])
    F = [np.stack([a, a + nv + 1, a + nv + 2, a + 1], 1)]
    loops = [edge] + [z + N * i + np.arange(N) for i in range(len(LIP))]
    F += [np.stack([p, o, np.roll(o, -1), np.roll(p, -1)], 1) for p, o in zip(loops, loops[1:])]
    b.put(np.concatenate(G), np.concatenate(F), SNOW, smooth_=True, up=None)
    low = [i for i, (o, h) in enumerate(LIP) if h == -1.0][0] + 1
    at = np.flatnonzero((front > 0.8) & (hang > 0.4 * droop))
    if icicles and icicle and len(at):
        side = np.cross(up, (1.0, 0, 0))
        for n_, i in enumerate(at[np.linspace(0.04, 0.96, icicles).__mul__(len(at)).astype(int) % len(at)]):
            l, fat = r.uniform(0.07, 0.20) * (0.6 + 0.8 * (n_ % 2)), r.uniform(0.55, 0.8)
            with b.frame(tuple(G[low][i] + up * 0.012), (1, 0, 0), tuple(side), tuple(up)):
                with b.at(scale=(fat, fat, l)):
                    icicle(b, 0, n_ % 3)
