"""06: a ground mesh that is fine only where a lens comes near (numpy only). Square cells of 4, 2, 1 and 0.5 m; a cell is split when some lens of the film would see it large, or when the ground or a painted
value (path, lamplight) inside it differs visibly from the straight line between its corners. Neighbours differ by one step at the most, and a cell beside smaller ones becomes a fan: no cracks."""
import numpy as np

import lens06

FINE = 0.5
UP = 3                                                                             # the coarsest cell is FINE * 2 ** UP


def pixels_per_metre(p, L, unseen=0.35, slack=1.4, margin=4.0):
    """The largest scale (pixels of the 1920 wide film per metre) at which any lens sees the points p (n, 3); where a lens only passes and looks elsewhere, `unseen` times that."""
    out = np.zeros(len(p), "f")
    p = p.astype("f")
    for q in L.astype("f"):
        v = (p - q[1:4]) @ q[4:13].reshape(3, 3).T
        k = q[13] * (1920 / 36)
        d = np.sqrt((v ** 2).sum(1))
        see = (v[:, 2] < margin - 1) & (np.abs(v[:, 0]) < 960 / k * np.maximum(-v[:, 2], 0) + margin) & (np.abs(v[:, 1]) < 402 / k * np.maximum(-v[:, 2], 0) + margin)      # 4 m to spare: cameras still move a little
        out = np.maximum(out, np.where(see, k, unseen * k) / np.maximum(d - slack, 0.7))
    return out


def adaptive(values, x0, y0, nx, ny, always=None, cell=64.0, err=0.8, slope=0.05, tint=0.05, limit=None, fine=FINE, up=UP, L=None, slack=1.4, small=7, margin=4.0, unseen=0.35):
    """values(x, y) -> (z, painted (n, k)). nx, ny: number of coarsest cells. always(x, y) -> labels: a cell whose corners carry different labels is split down to FINE.
    cell: no cell larger than this many pixels; err: pixels the ground may be off; slope, tint: how much the steepness and the painted values may be off; limit(x, y): metres the ground may be off at most.
    fine, up: the smallest cell and how often it is doubled; L: the lenses (all of the film if None); slack: how far a lens may still move; small: cells below so many pixels are not split for slope and tint. Returns x, y, faces (m, 4; triangles repeat the last corner)."""
    FINE, UP = fine, up
    L = lens06.load()[::2] if L is None else L
    split = {}
    J, I = np.meshgrid(np.arange(ny), np.arange(nx), indexing="ij")
    I, J = I.ravel(), J.ravel()
    for lv in range(UP, 0, -1):
        s = FINE * 2 ** lv
        cx, cy = x0 + (I + 0.5) * s, y0 + (J + 0.5) * s
        o = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1), (0, 0), (0, -1), (1, 0), (0, 1), (-1, 0)]) * s / 2
        X, Y = cx[:, None] + o[:, 0], cy[:, None] + o[:, 1]
        z, col = values(X.ravel(), Y.ravel())
        z, col = z.reshape(-1, 9), col.reshape(len(I), 9, -1)
        flat = lambda v: np.stack([v[:, :4].mean(1), *[(v[:, a] + v[:, b]) / 2 for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]], 1)
        e = np.abs(z[:, 4:] - flat(z)).max(1)
        c = np.abs(col[:, 4:] - flat(col)).max((1, 2))
        px = pixels_per_metre(np.c_[cx, cy, z[:, 4]], L, unseen, slack, margin)
        want = (s * px > cell) | ((e * px > err) & (s * px > (small * 0.7 if small > 7 else 0))) | ((s * px > small) & ((e * 4 / s > slope) | (c > tint)))
        if limit is not None:
            want |= e > limit(cx, cy)
        if always is not None:
            k = always(X.ravel(), Y.ravel()).reshape(-1, 9)
            want |= (k != k[:, :1]).any(1)
        S = np.zeros((ny << (UP - lv), nx << (UP - lv)), bool)
        S[J[want], I[want]] = True
        split[lv] = S
        I, J = (np.concatenate([2 * I[want] + a for a in (0, 1, 0, 1)]), np.concatenate([2 * J[want] + b for b in (0, 0, 1, 1)]))
    grow = lambda S: S | np.pad(S, 1)[2:, 1:-1] | np.pad(S, 1)[:-2, 1:-1] | np.pad(S, 1)[1:-1, 2:] | np.pad(S, 1)[1:-1, :-2]
    for lv in range(1, UP):                                                        # beside a cell that is split, none may be more than one step larger
        g = grow(split[lv])
        split[lv + 1] |= g[::2, ::2] | g[1::2, ::2] | g[::2, 1::2] | g[1::2, 1::2]
    w = (nx << UP) + 1
    quads = []
    for lv in range(UP, -1, -1):
        n = 1 << lv
        here = np.ones((ny, nx), bool) if lv == UP else np.repeat(np.repeat(split[lv + 1], 2, 0), 2, 1)
        S = split.get(lv, np.zeros_like(here))
        j, i = np.nonzero(here & ~S)
        P = np.pad(S, 1)
        side = np.stack([P[j, i + 1], P[j + 1, i + 2], P[j + 2, i + 1], P[j + 1, i]], 1)      # south, east, north, west: is the neighbour split?
        at = lambda a, b: (j * n + b) * w + i * n + a
        C = np.stack([at(0, 0), at(n, 0), at(n, n), at(0, n)], 1)
        plain = ~side.any(1)
        quads.append(C[plain])
        if n > 1:
            M, c = np.stack([at(n // 2, 0), at(n, n // 2), at(n // 2, n), at(0, n // 2)], 1), at(n // 2, n // 2)
            for k in range(4):
                a, b = C[:, k], C[:, (k + 1) % 4]
                f, h = ~plain & side[:, k], ~plain & ~side[:, k]
                quads += [np.stack([c[f], a[f], M[f, k], M[f, k]], 1), np.stack([c[f], M[f, k], b[f], b[f]], 1), np.stack([c[h], a[h], b[h], b[h]], 1)]
    Q = np.concatenate(quads)
    use, Q = np.unique(Q, return_inverse=True)
    return x0 + (use % w) * FINE, y0 + (use // w) * FINE, Q.reshape(-1, 4)
