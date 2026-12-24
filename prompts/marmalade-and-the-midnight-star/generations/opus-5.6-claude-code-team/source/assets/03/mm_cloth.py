"""What Marmalade's clothes are made of: stitch coordinates for the knit, sewn stitches, loose fibres, the yarn of the pom-pom, and the library's materials (02) in place of the plain ones.

Knitted parts carry three point attributes: kn_u (stitches across), kn_v (rows along), kn_p (stitches once round, 0 where the pattern does not close)."""
import math

import bpy
import numpy as np

import mm_geo as g
from mm_geo import A, lin

UV = "knit"
THREAD = "#D9BE86"
SHARE = dict(hat=.040, scarf=.030, coat=.045, pompom=.030)                              # strands, in the unit of mm_groom.SHARE


def knit_uv(ob):
    """The UV map the knit is drawn with, one unit per stitch and per row. Goes first, because materials read the first map."""
    me = ob.data
    n, m = len(me.vertices), len(me.loops)
    u, v, p, vi = np.zeros(n, "f"), np.zeros(n, "f"), np.zeros(n, "f"), np.empty(m, int)
    for a, k in ((u, "kn_u"), (v, "kn_v"), (p, "kn_p")):
        me.attributes[k].data.foreach_get("value", a)
    me.loops.foreach_get("vertex_index", vi)
    start = np.empty(len(me.polygons), int)
    me.polygons.foreach_get("loop_start", start)
    x, per = u[vi].astype(float), p[vi].astype(float)
    total = np.diff(np.append(start, m))
    face = np.repeat(np.arange(len(start)), total)
    top = np.maximum.reduceat(x, start)[face]
    x = np.where((per > 0) & (top - x > per / 2), x + per, x)                            # the face that closes the round
    lay = me.uv_layers.new(name=UV, do_init=False)
    lay.uv.foreach_set("vector", np.stack([x, v[vi]], 1).astype("f").ravel())
    me.uv_layers.active = lay
    lay.active_render = True
    return ob


def sew(k, name, P, N, mat, weights, length=.0085, gap=.0070, r=.00135, closed=False):
    """A row of stitches along the line P (points on the cloth) with normals N. weights(points) -> list of dicts."""
    if closed:
        P, N = np.vstack([P, P[:1]]), np.vstack([N, N[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    n = max(1, int(round(s[-1] / (length + gap))))
    step_ = s[-1] / n
    at = lambda q, X: np.stack([np.interp(q, s, X[:, i]) for i in range(3)], 1)
    a = (np.arange(n) + .5) * step_
    half = step_ * length / (length + gap) / 2
    W = weights(at(a, P))
    V, F, WW, seg = [], [], [], 6
    for i, c in enumerate(a):
        q = np.linspace(-1, 1, 5)
        X, U = at(c + q * half, P), g.unit(at(c + q * half, N))
        X = X + U * (r * (1.15 * (1 - q ** 4) - .55))[:, None]                             # the ends dive into the cloth
        T = g.unit(np.gradient(X, axis=0))
        B = np.cross(T, U)
        w = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        ring = X[:, None] + r * (np.cos(w)[None, :, None] * B[:, None] + np.sin(w)[None, :, None] * U[:, None]) * np.interp(np.abs(q), [0, .6, 1], [1, 1, .55])[:, None, None]
        o = len(V) * 5 * seg
        V.append(ring.reshape(-1, 3))
        F += [(o + j * seg + b, o + j * seg + (b + 1) % seg, o + (j + 1) * seg + (b + 1) % seg, o + (j + 1) * seg + b) for j in range(4) for b in range(seg)]
        WW += [W[i]] * (5 * seg)
    V = np.vstack(V)
    f = F[2 * seg]
    if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ (V[f[0]] - V[2 * seg:3 * seg].mean(0)) < 0:
        F = [tuple(reversed(q)) for q in F]
    k.add(name, V, F, mat, WW, tint=lin(THREAD))


def fibres(obs, count, fine, hair, col):
    """Loose wool on knit and felt, and the yarn of the pom-pom. count: strands on the whole cat."""
    from lib import fur
    made = []
    out = lambda P, N: np.tile(A(.3, -.2, -.5), (len(P), 1))
    wool = dict(material=hair, color="tint", follow=True, uv="fur", collection=col, clump=None, uneven=None, guard=None)
    thin = (.00011 * fine, .00005 * fine)
    made.append(fur.grow("CHR_marmalade_fuzz_hat", obs["hat"], int(count * SHARE["hat"]), .0085, flow=out, lay=.35, curl=.0035, frizz=.55, droop=.1, radius=thin, seed=31, only=("_knit",), **wool))
    made.append(fur.grow("CHR_marmalade_fuzz_scarf", obs["scarf"], int(count * SHARE["scarf"]), .0080, flow=out, lay=.35, curl=.0035, frizz=.55, droop=.1, radius=thin, seed=32, **wool))
    made.append(fur.grow("CHR_marmalade_fuzz_coat", obs["coat"], int(count * SHARE["coat"]), .0042, flow=out, lay=.45, curl=.0012, frizz=.45, droop=.1, radius=thin, seed=33, only=("_felt",), **wool))
    wool.update(clump=(.010, .55), uneven=(.03, .16))
    # yarn in tufts, with 02's dark roots: with the light roots of the cream fur it was a white disc without shade
    from lib import mat_lib
    wool.update(clump=(.013, .72), uneven=(.024, .30), material=mat_lib.get("fur", attr="fur_col"),
                color=lambda P, N: lin("#E6CDA0") + (lin("#FFF3DC") - lin("#E6CDA0")) * np.random.default_rng(5).beta(1.6, 1.2, len(P))[:, None])
    made.append(fur.grow("CHR_marmalade_pompom", obs["hat"], int(count * SHARE["pompom"]), .0280, flow=out, lay=.04, curl=.0016, frizz=.13, droop=.10, radius=(.00055 * fine ** .5, .00042 * fine ** .5), seed=34, only=("_pompom",), **wool))
    return made


def materials(obs):
    """The library's materials instead of the plain ones the meshes are built with."""
    from lib import mat_lib
    get = mat_lib.get
    new = {"_knit": get("knit_wool", tint_attr="tint", stitches=(1, 1), depth=.0036, fuzz=.6), "_wool": get("knit_wool", tint_attr="tint", stitches=(1, 1), depth=.0040, fuzz=.6),
           "_pompom": get("fur", mode="skin", tint_attr="tint"), "_felt": get("felt_cloth", tint_attr="tint", coords="rest", fuzz=.5), "_suede": get("felt_cloth", tint_attr="tint", coords="rest", fuzz=.35),
           "_wood": get("wood_raw", color="#B57D42", axis=0, polish=.35, coords="rest"), "_wood_odd": get("wood_raw", color="#6E4327", axis=0, polish=.35, coords="rest"),
           "_nose": get("skin_nose", color="#E27D83", wet=.8), "_pad": get("skin_nose", tint_attr="tint", wet=.15)}
    new.update({"_iris": get("eye_iris_deep"), "_cornea": get("eye_cornea"), "_eyewhite": get("eye_white", tint_attr="tint"), "_catchlight": get("eye_glint")})
    mat_lib.prep(*obs.values())
    for ob in obs.values():
        for sl in ob.material_slots:
            m = sl.material and next((v for k, v in new.items() if sl.material.name.split(".")[0].endswith("marmalade" + k)), None)
            if m:
                sl.material = m
