"""A chimney of real field stones for the lens: every stone a rounded lump of its own, snow in the joints, a corbelled collar and a thick round cap of snow.
Made for the bakery's chimney, which stands 6 m from the lens in SH140. Same place, same height and nearly the same width as the plain one in house05.chimney()."""
import math

import numpy as np

from kit05 import A, Wobble, smooth

TAU = 2 * math.pi
TONES = ("#93A2DC", "#B0A4E0", "#8696CC", "#C4B2E0", "#9FB4E4", "#A898D2", "#C8C4EA", "#8290C2", "#BCA6CE")
SNOW = ("snow", None)


def finer(P, axis=0, ring=False):
    """Twice as many points along an axis, on a smooth curve through the old ones: a rounder outline, same place, same height. P: array (n, m, ..); ring: the axis is closed."""
    P = np.moveaxis(A(P), axis, 0)
    Q = np.concatenate([P[-1:], P, P[:2]]) if ring else np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    mid = (-Q[:-3] + 9 * Q[1:-2] + 9 * Q[2:-1] - Q[3:]) / 16
    out = np.empty((len(P) + len(mid), *P.shape[1:]))
    out[0::2], out[1::2] = P, mid
    return np.moveaxis(out, 0, axis)


def box(a, k=0.80):
    """Outline of a rounded square at the angle parameter a (0..1 once round, even steps along the side): x, y in half widths, and which way it looks."""
    t = np.linspace(0, TAU, 1441)
    n = 7.0
    r = (np.abs(np.cos(t)) ** n + np.abs(np.sin(t)) ** n) ** (-1 / n)
    x, y = r * np.cos(t), r * np.sin(t)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    q = np.interp(a % 1.0, s / s[-1], t)
    r = (np.abs(np.cos(q)) ** n + np.abs(np.sin(q)) ** n) ** (-1 / n)
    nx, ny = np.abs(np.cos(q)) ** (n - 1) * np.sign(np.cos(q)), np.abs(np.sin(q)) ** (n - 1) * np.sign(np.sin(q))
    m = np.hypot(nx, ny)
    return r * np.cos(q), r * np.sin(q), nx / m, ny / m


def chimney(b, q, P, w, R, seed=5, bare=0.45):
    """P: the middle line from inside the roof to the top (house05). w: width. bare: this much of the foot lies inside the roof and is left out."""
    r = np.random.default_rng(seed)
    n1, n2, n3 = Wobble(seed + 1), Wobble(seed + 2), Wobble(seed + 3)
    top = float(P[-1][2])
    # profile: (how far out, height), from the foot to the collar's upper edge; the rows follow its length, so the underside of the collar has rows too
    prof = A([(0.0, float(P[0][2]) + bare), (0.0, top - 0.30), (0.012, top - 0.26), (0.050, top - 0.225), (0.058, top - 0.20), (0.058, top - 0.155), (0.085, top - 0.13), (0.125, top - 0.105), (0.135, top - 0.08),
              (0.135, top + 0.085), (0.115, top + 0.115), (0.02, top + 0.125)])
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
    step = 0.021 if q < 2 else 0.0145
    v = np.linspace(0, L[-1], int(L[-1] / step) + 1)
    out, z = np.interp(v, L, prof[:, 0]), np.interp(v, L, prof[:, 1])
    girth = 8 * 0.5 * w * 0.96
    u = np.linspace(0, 1, int(girth / step) // 4 * 4, endpoint=False)
    U, V = np.meshgrid(u, v)

    def skin(U, V, lift):
        O, Z = np.interp(V, L, prof[:, 0]), np.interp(V, L, prof[:, 1])
        t = np.clip((Z - P[0][2]) / (top - P[0][2]), 0, 1)
        cx, cy = np.interp(Z, P[:, 2], P[:, 0]), np.interp(Z, P[:, 2], P[:, 1])
        hw, hd = w * (1.12 - 0.22 * t) / 2 - 0.022, w * (1.05 - 0.20 * t) / 2 - 0.022
        x, y, nx, ny = box(U)
        e = smooth(top - 0.13, top - 0.10, Z)                                               # the collar sits a little askew, like the plain one
        d = O + lift
        p = np.stack([x * hw + nx * d, y * hd + ny * d, 0 * Z], -1)
        p = p @ A(R).T * e[..., None] + p * (1 - e[..., None])
        return p + np.stack([cx, cy, Z], -1)
    # seeds: rows of stones, each a little out of line; the collar gets rows of its own
    collar = L[7] - 0.012
    rows, y = [], -0.02
    while y < L[2] - 0.10:
        h = r.uniform(0.15, 0.235)
        rows.append((y + h / 2, h))
        y += h
    k = (L[2] - rows[0][0] + rows[0][1] / 2) / (y - rows[0][0] + rows[0][1] / 2)
    rows = [(m * k, h * k) for m, h in rows] + [((L[2] + L[6]) / 2, L[6] - L[2]), ((collar + L[10]) / 2 + 0.01, L[10] - collar)]
    S = []
    for i, (m, h) in enumerate(rows):
        last = i >= len(rows) - 2
        n = max(7, int(round(girth / (r.uniform(0.24, 0.31) if not last else (0.22, 0.34)[i - len(rows) + 2]))))
        c = (np.arange(n) + 0.5 * (i % 2) + r.uniform(-0.24, 0.24, n) * (0.7 if last else 1.0)) / n
        for a in c:
            S.append((a % 1.0, m + (0.0 if last else r.uniform(-0.048, 0.048))))
    S = A(S)
    # distance of every point to its own stone and to the joints
    X, Y = U.ravel() * girth, V.ravel()
    warp = 0.016
    X, Y = X + warp * n1(X * 4.2, Y * 4.2, 0 * X), Y + warp * n2(X * 4.2, Y * 4.2, 0 * X)
    C = np.concatenate([S * (girth, 1.0) + (g * girth, 0.0) for g in (-1, 0, 1)])
    own = np.tile(np.arange(len(S)), 3)
    E, near = np.empty(len(X)), np.empty(len(X), int)
    for a in range(0, len(X), 4000):
        d = (X[a:a + 4000, None] - C[None, :, 0]) ** 2 + (1.25 * (Y[a:a + 4000, None] - C[None, :, 1])) ** 2
        i = d.argmin(1)
        g = np.hypot(C[i, 0][:, None] - C[None, :, 0], 1.25 * (C[i, 1][:, None] - C[None, :, 1]))
        e = (d - d[np.arange(len(i)), i][:, None]) / np.maximum(2 * g, 1e-6)                # to the line half way to each neighbour
        e[own[i][:, None] == own[None, :]] = 9.0
        e = np.partition(e, 5, axis=1)[:, :6]
        E[a:a + 4000] = -np.log(np.exp(-e * 55).sum(1)) / 55                                # soft: the corners of a stone are round
        near[a:a + 4000] = own[i]
    tilt = r.uniform(-1, 1, (len(S), 3))
    dx = (X / girth - S[near, 0] + 0.5) % 1.0 - 0.5
    face = 0.034 + 0.012 * tilt[near, 0] + 0.10 * tilt[near, 1] * dx * girth * 0.8 + 0.09 * tilt[near, 2] * (Y - S[near, 1])
    k = np.clip(E / 0.062, 0, 1)
    lift = -0.030 + (0.030 + face) * (1 - (1 - k) ** 2.3) + 0.006 * n3(X * 9, Y * 9, near * 3.1) * k + 0.0035 * n1(X * 26, Y * 26, near * 1.7) * k
    H = lift.reshape(U.shape)
    G = skin(U, V, H)
    nu, nv = len(u), len(v)
    who = near.reshape(U.shape)
    i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu), indexing="ij")
    F = np.stack([i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j], -1).reshape(-1, 4)
    W = who.ravel()[F]
    deep = H.ravel()[F].max(1) < -0.022                                                     # lies under the snow of the joints
    G = G.reshape(-1, 3)
    order = r.permutation(len(S))
    for s in range(len(S)):
        f = F[(W[:, 0] == s) & ~deep]
        if not len(f):
            continue
        ids, back = np.unique(f, return_inverse=True)
        p = G[ids]
        f = back.reshape(-1, 4)
        nr = np.cross(p[f[:, 2]] - p[f[:, 0]], p[f[:, 3]] - p[f[:, 1]]).sum(0)
        b.put(p, f, ("rock", TONES[(order[s] * 5 + s) % len(TONES)]), smooth_=True, up=tuple(nr / np.linalg.norm(nr)))
    # snow in the joints: one smooth skin, here and there blown out
    m = 2
    un, vn = u[::m], np.r_[v[:-1:m], v[-1]]
    A_, B_ = np.meshgrid(un, vn)
    low = 0.000 + 0.006 * n2(A_ * girth * 3.1, B_ * 3.1, 0 * A_) + 0.003 * n1(A_ * girth * 12, B_ * 12, 0 * A_)
    J = skin(A_, B_, low)
    b.put(J.reshape(-1, 3), b.rings(len(vn), len(un), caps=False), SNOW, smooth_=True)
    cap(b, q, P[-1], w, R, seed)


def cap(b, q, e, w, R, seed):
    """The snow on it: 0.24 m thick, round at the edge, a little further out than the stones, sunk in round the warm pot. Then the pot."""
    n1, n2 = Wobble(seed + 11), Wobble(seed + 12)
    N = 96 if q < 2 else 128
    a = np.linspace(0, 1, N, endpoint=False)
    x, y, nx, ny = box(a)
    x, y = x * 0.86 + nx * 0.14, y * 0.86 + ny * 0.14                                        # rounder than the stones under it
    c, s = np.cos(TAU * a), np.sin(TAU * a)
    fat = 1 + 0.10 * n1(c * 1.4, s * 1.4, 0 * a)
    droop = 0.050 * np.clip(0.45 + n2(c * 1.9, s * 1.9, 0 * a), 0, 1.2)                      # the edge hangs down over the stones here and there
    #        how far out, height, share of the droop
    rows = [(0.80, 0.105, 0.0), (0.985, 0.100, 0.9), (1.05, 0.112, 1.0), (1.092, 0.142, 0.9), (1.108, 0.180, 0.7), (1.100, 0.222, 0.5), (1.066, 0.262, 0.3), (1.005, 0.296, 0.15), (0.92, 0.320, 0.05), (0.80, 0.336, 0),
            (0.66, 0.345, 0), (0.54, 0.342, 0), (0.44, 0.322, 0), (0.375, 0.285, 0), (0.335, 0.235, 0), (0.30, 0.17, 0)]
    hw = w * 0.45 + 0.110
    G = []
    for k, z, d in rows:
        inner = 0.34 * smooth(1.10, 0.70, k) + 0.66 * smooth(0.76, 0.36, k)                 # round at the pot, square at the edge
        X, Y = (x * (1 - inner) + c * inner) * hw * k, (y * (1 - inner) + s * inner) * hw * k * 0.97
        g = smooth(0.6, 1.0, k)
        X, Y = X + nx * 0.022 * (fat - 1) * 10 * g * 0.5, Y + ny * 0.022 * (fat - 1) * 10 * g * 0.5
        Z = 0.10 + (z - 0.10) * (1 + (fat - 1) * 0.9) - droop * d + 0.010 * n2(X * 7, Y * 7, 0 * X + 3) * (z > 0.2)
        G.append(np.stack([X, Y, Z], 1) @ A(R).T + A(e))
    G = finer(np.stack(G), 0)                                                               # its outline stands against the sky
    b.put(G.reshape(-1, 3), b.rings(len(G), N, caps=False), SNOW, smooth_=True, up=None)
    clay = ("brick", "#C9744A")
    seg = 22 if q < 2 else 32
    b.lathe([(0.135, 0.10), (0.128, 0.24), (0.112, 0.40), (0.106, 0.465), (0.112, 0.475), (0.132, 0.485), (0.139, 0.503), (0.139, 0.538), (0.132, 0.556), (0.118, 0.562), (0.104, 0.556), (0.098, 0.53), (0.096, 0.40)], clay, e, seg=seg, caps=False)
    t = np.linspace(math.pi * 0.62, math.pi * 1.62, 17)                                      # a crescent of snow on its rim, away from the draught
    b.tube([(e[0] + 0.119 * math.cos(i), e[1] + 0.119 * math.sin(i), e[2] + 0.566) for i in t], 0.027 * np.sin(np.linspace(0.10, math.pi - 0.10, 17)) ** 0.6, SNOW, 9)
    for i, (k, l) in enumerate(((0.045, 0.11), (0.085, 0.17), (0.31, 0.09), (0.36, 0.15), (0.585, 0.12), (0.64, 0.19), (0.67, 0.10), (0.89, 0.14))):      # icicles under the edge
        X, Y, nX, nY = (float(v) for v in box(A(k)))
        p = A((X * hw * 0.93 + nX * 0.035, Y * hw * 0.90 + nY * 0.035, 0.088)) @ A(R).T + A(e)
        b.inst(("icicle", i % 3), tuple(p), None, (0.55 + l, 0.55 + l, l), own=0.5)
