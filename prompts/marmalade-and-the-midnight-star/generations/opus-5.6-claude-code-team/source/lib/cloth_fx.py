"""Cloth for everybody: what 03 learned on Marmalade's coat, hat and scarf, for any garment of the film (03; the garments belong to 04, see board/requests/04-from-03-cloth.md).

    topstitch(V, F, W, r, level, size)    a row of sewn stitches on a finished garment, along the line where the field r has the value `level` (mesh: V, F, W to add to the body)
    sew(P, N, size)                       the same along a line of points you already have
    fibres(ob, count, only=...)           loose wool on the outline of knit and felt (strands, follow bones and face keys like the fur)

Plain numpy except fibres(). Sizes in metres. A stitch has 40 triangles on hero, 16 with plain=True."""
import math

import numpy as np

THREAD = (0.694, 0.515, 0.238)                                                 # linear, #D9BE86


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def normals(V, F):
    """Normals per point of a mesh of triangles or quads."""
    F = np.asarray(F, int)
    n = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, -1]] - V[F[:, 1]])
    N = np.zeros_like(V)
    for k in range(F.shape[1]):
        np.add.at(N, F[:, k], n)
    return _unit(N)


# ------------------------------------------------------------------------------------------------ lines on a garment
def contour(V, F, r, level, keep=None, shortest=0.05):
    """The lines on the mesh where the value r (one per point) crosses `level`.
    Returns [(edges (n, 2), t (n,), closed)]: point i of a line lies at V[a] + t * (V[b] - V[a]). keep: bool per point, lines run only there."""
    F, r = np.asarray(F, int), np.asarray(r, float) - level
    r = np.where(np.abs(r) < 1e-9, 1e-9, r)
    k = F.shape[1]
    A, B = F, np.roll(F, -1, 1)
    cut = (r[A] > 0) != (r[B] > 0)
    good = cut.sum(1) == 2                                                     # a quad cut four times is a saddle: the line may end there
    if keep is not None:
        good &= np.asarray(keep)[F].all(1)
    f = np.nonzero(good)[0]
    if not len(f):
        return []
    at = np.argsort(~cut[f], axis=1, kind="stable")[:, :2]
    lo, hi = np.minimum(A, B), np.maximum(A, B)
    n = len(V)
    key = lo[f[:, None], at].astype(np.int64) * n + hi[f[:, None], at]
    ids, inv = np.unique(key, return_inverse=True)
    inv = inv.reshape(-1, 2)
    near = [[] for _ in ids]
    for a, b in inv:
        near[a].append(b)
        near[b].append(a)
    e = np.stack([ids // n, ids % n], 1)
    t = r[e[:, 0]] / (r[e[:, 0]] - r[e[:, 1]])
    X = V[e[:, 0]] + t[:, None] * (V[e[:, 1]] - V[e[:, 0]])
    seen, out = np.zeros(len(ids), bool), []
    for ends_first in (True, False):
        for s in range(len(ids)):
            if seen[s] or (ends_first and len(near[s]) != 1):
                continue
            line, at_ = [s], s
            seen[s] = True
            while True:
                nxt = next((q for q in near[at_] if not seen[q]), None)
                if nxt is None:
                    break
                seen[nxt] = True
                line.append(nxt)
                at_ = nxt
            closed = len(line) > 2 and s in near[at_]
            line = np.array(line)
            if np.linalg.norm(np.diff(X[line], axis=0), axis=1).sum() > shortest:
                out.append((e[line], t[line], closed))
    return out


def _ease(P, closed, times):
    """Takes the steps of the grid out of a line. Every step in is followed by one out, so that a ring does not shrink into the cloth."""
    for f in (0.5, -0.52) * times if len(P) > 2 else ():
        d = (np.roll(P, 1, 0) + np.roll(P, -1, 0)) / 2 - P
        if not closed:
            d[[0, -1]] = 0
        P = P + f * d
    return P


# ------------------------------------------------------------------------------------------------ stitches
def sew(P, N, size=0.0085, closed=False, gap=0.82, thick=0.16, plain=False):
    """Stitches along the line P with normals N. size: length of one stitch, gap: the space to the next and thick: the radius of the thread, both in stitches.
    Returns V, F (quads, facing outwards) and s, the place of every new point on the line P (a number like 3.7: between point 3 and 4), for weights and colours."""
    n0 = len(P)
    if closed:
        P, N = np.vstack([P, P[:1]]), np.vstack([N, N[:1]])
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    n = max(1, int(round(l[-1] / (size * (1 + gap)))))
    pitch, r = l[-1] / n, size * thick
    half = pitch / (1 + gap) / 2
    q = np.array([-1, 0, 1.0]) if plain else np.array([-1, -0.5, 0, 0.5, 1.0])
    seg = 4 if plain else 5
    m = len(q)
    at = ((np.arange(n) + 0.5)[:, None] * pitch + q[None] * half).ravel()
    pick = lambda Y: np.stack([np.interp(at, l, Y[:, i]) for i in range(3)], 1).reshape(n, m, 3)
    X, U = pick(P), _unit(pick(N))
    X = X + U * (r * (1.15 * (1 - q ** 4) - 0.55))[None, :, None]              # both ends dive into the cloth
    T = _unit(np.gradient(X, axis=1))
    B = _unit(np.cross(T, U))
    w = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    fat = r * np.interp(np.abs(q), [0, 0.6, 1], [1, 1, 0.55])
    ring = X[:, :, None] + fat[None, :, None, None] * (np.cos(w)[None, None, :, None] * B[:, :, None] + np.sin(w)[None, None, :, None] * U[:, :, None])
    V = ring.reshape(-1, 3)
    j, b = np.meshgrid(np.arange(m - 1), np.arange(seg), indexing="ij")
    j, b = j.ravel(), b.ravel()
    one = np.stack([j * seg + b, (j + 1) * seg + b, (j + 1) * seg + (b + 1) % seg, j * seg + (b + 1) % seg], 1)
    mid = X[0].mean(0)
    c = V[one[0]].mean(0) - X[0, :2].mean(0)
    if np.cross(V[one[0, 2]] - V[one[0, 0]], V[one[0, 3]] - V[one[0, 1]]) @ c < 0:
        one = one[:, ::-1]
    F = (one[None] + (np.arange(n) * m * seg)[:, None, None]).reshape(-1, 4)
    s = np.interp(np.repeat(((np.arange(n) + 0.5) * pitch), m * seg), l, np.arange(len(l)))        # a stitch is stiff: all its points have the weights of its middle
    return V, F, s % n0 if closed else s


def topstitch(V, F, W, r, level, size=0.0085, keep=None, N=None, plain=False, lift=0.0, ease=4, **kw):
    """Rows of stitches on a garment (V, F, weights W (n, bones)) where r == level: with r = the cut function of the garment and level = -0.02, a seam 2 cm inside every edge.
    Returns V, F, W of the thread, or None when the line does not exist."""
    N = normals(V, F) if N is None else N
    Vs, Fs, Ws, n = [], [], [], 0
    for e, t, closed in contour(V, F, r, level, keep, shortest=4 * size):
        mix = lambda Y: Y[e[:, 0]] * (1 - t)[:, None] + Y[e[:, 1]] * t[:, None]
        P, Q, w = _ease(mix(V), closed, ease), _unit(_ease(mix(N), closed, ease)), mix(W)
        v, f, s = sew(P + Q * lift, Q, size, closed, plain=plain, **kw)
        i = np.floor(s).astype(int)
        j, x = (i + 1) % len(w) if closed else np.minimum(i + 1, len(w) - 1), (s - i)[:, None]
        Vs.append(v)
        Fs.append(f + n)
        Ws.append(w[np.minimum(i, len(w) - 1)] * (1 - x) + w[j] * x)
        n += len(v)
    return (np.vstack(Vs), np.vstack(Fs), np.vstack(Ws)) if Vs else None


# ------------------------------------------------------------------------------------------------ loose wool
def fibres(ob, count, only=("CAST_knit",), long=0.0085, color="tint", seed=0, name=None, thick=1.0, collection=None, dens=None, lay=0.35):
    """Loose wool that catches the light along the outline. long: 0.0085 for knit, 0.0045 for felt (metres, on somebody 1.2 m tall). thick: more for few strands seen from afar.
    Counts against the ceilings of 00 (board/requests/00-GATE-A-notes.md): 12,000 for villagers, 36,000 near the lens, together with the fur."""
    import bpy                                                                 # noqa: F401  (only inside Blender)
    from lib import fur, mat_lib
    if not any(m and any(w in m.name for w in only) for m in ob.data.materials):
        return None
    return fur.grow(name or f"{ob.name}_wool_fur", ob, int(count), long, color, lambda P, N: np.tile((0.3, -0.2, -0.5), (len(P), 1)), mat_lib.get("fur", attr="fur_col"), lay=lay, dens=dens, clump=None, uneven=None, guard=None,
                    curl=long * 0.4, frizz=0.55, droop=0.1, radius=(0.00011 * thick, 0.00005 * thick), seed=41 + seed, only=only, follow=True, collection=collection)
