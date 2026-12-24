"""What lib/fur.py needs from Marmalade's meshes (board/requests/03-from-02-head-mesh.md): the UV map "fur" and the point attribute "fur_len".

fur_rim: distance to the nearest lid edge, lip or the nose in metres, 0 on and behind them.
fur_len: 0 = bare, 1 = the longest coat, about 50 mm. Face .26 (13 mm), skull .60, cheeks and back of the head 1. Brows, whiskers, nose, mouth, pads and the inside of the ears are 0."""
import numpy as np

from mm_geo import step

UV, LEN, RIM = "fur", "fur_len", "fur_rim"
BARE = .007                                                            # no fur this near to lids, lips and nose, in metres


def nearest(P, Q):
    """Distance from each point of P to the nearest of Q."""
    return np.concatenate([np.sqrt(((p[:, None] - Q[None]) ** 2).sum(-1).min(1)) for p in np.array_split(P, max(1, len(P) // 2000))])


def head_len(H, nose):
    """For the skin of the head, in head coordinates, rest pose. nose: the points of the nose."""
    P = H.P
    d = nearest(P, np.vstack([P[H.rings["L"][H.Ke]], P[H.rings["R"][H.Ke]], P[H.rings["M"][H.Km]], nose]))
    x, y, z = P.T
    cheek = step(.15, .25, np.abs(x)) * step(.06, -.06, z)
    long = .60 + .40 * np.maximum(cheek, step(.02, .16, y))
    v = .26 + (long - .26) * step(.03, .12, d) * step(-.20, -.08, y - .10 * cheek)
    v = v * step(BARE, BARE + .012, d)
    for ring, k in (("L", H.Ke), ("R", H.Ke), ("M", H.Km)):              # lid edges, lips and all that lies behind them
        v[np.unique(H.rings[ring][k:])] = 0
        d[np.unique(H.rings[ring][k:])] = 0
    return v, d


def uv(ob):
    """Every face lies in a square of its own, so nothing can overlap and fur finds its place whatever the face does."""
    me = ob.data
    n, m = len(me.polygons), len(me.loops)
    start, total = np.empty(n, int), np.empty(n, int)
    me.polygons.foreach_get("loop_start", start)
    me.polygons.foreach_get("loop_total", total)
    side, face = int(np.ceil(np.sqrt(n))), np.repeat(np.arange(n), total)
    a = 2 * np.pi * (np.arange(m) - start[face] + .5) / total[face]
    U = np.stack([(face % side + .5 + .42 * np.cos(a)) / side, (face // side + .5 + .42 * np.sin(a)) / side], 1)
    me.uv_layers.new(name=UV, do_init=False).uv.foreach_set("vector", U.astype("f").ravel())
    return ob
