"""The coats of the supporting cast: every species from one place, strands by 02's lib/fur.py.

critter.py notes for every piece it builds what it is (zone: skin, head, lid, ear, brow, hand, foot, tail, trim, tuft, puff), which way it lies and how much hair it may have; Critter.finish() calls grow().
All lengths are parts of the head height, so a coat fits a mouse and a bear. What clothes cover, and what lies inside another part, gets no hair. A character changes its own coat with cr.coat.update(cheek=0.10, ...)."""
import math

import numpy as np

import critter_geo as g  # noqa: F401
from core import meshkit
from critter_geo import A, smoothstep, unit

# strands on one character. Shots use mid (core/shots.py), so mid has to stand up to a head as tall as a third of the picture
STRANDS = {"light": 15000, "mid": 45000, "hero": 205000}                                       # board/requests/04-from-01-strand-limits.md: 46k and 210k, crowd 12k and 36k. fur.grow lands within 1 % of the number
CROWD = {"light": 2000, "mid": 11800, "hero": 35400}

# hair lengths in head heights. face: round nose and eyes, skull, cheek, body, limb: arms and legs, tail; lay: 1 = flat on the skin; tuft: size of the locks; soft: how much the locks differ
COATS = {
    "rabbit": dict(face=0.020, skull=0.036, cheek=0.050, ear=0.012, body=0.045, limb=0.026, tail=0.085, lay=0.70, tuft=0.030, wisp=0.10),
    "fox": dict(face=0.018, skull=0.040, cheek=0.105, ear=0.016, body=0.050, limb=0.030, tail=0.190, lay=0.72, tuft=0.040, wisp=0.20),
    "bear": dict(face=0.026, skull=0.060, cheek=0.085, ear=0.040, body=0.085, limb=0.070, tail=0.080, lay=0.62, tuft=0.050),
    "cat": dict(face=0.017, skull=0.036, cheek=0.070, ear=0.012, body=0.045, limb=0.028, tail=0.060, lay=0.72, tuft=0.032, wisp=0.16),
    "mouse": dict(face=0.017, skull=0.032, cheek=0.042, ear=0.010, body=0.036, limb=0.022, tail=0.0, lay=0.68, tuft=0.028),
    "penguin": dict(face=0.015, skull=0.020, cheek=0.034, ear=0.0, body=0.028, limb=0.012, tail=0.030, lay=0.72, tuft=0.020),
    "owl": dict(face=0.026, skull=0.040, cheek=0.050, ear=0.030, body=0.052, limb=0.040, tail=0.040, lay=0.74, tuft=0.055),
    "reindeer": dict(face=0.012, skull=0.018, cheek=0.022, ear=0.016, body=0.026, limb=0.013, tail=0.060, lay=0.80, tuft=0.024),
}
lin = lambda c: A(meshkit.srgb(c)[:3])
CLOTH = ("cloth", "knit", "plaid", "metal", "glass", "horn")


class Skin:
    """One mesh in arrays, and what its points know at any place on its fur."""

    def __init__(self, ob):
        from mathutils.bvhtree import BVHTree
        me = self.me = ob.data
        self.ob, n = ob, len(me.vertices)
        V, N = np.empty(n * 3), np.empty(n * 3)
        me.vertices.foreach_get("co", V)
        me.vertices.foreach_get("normal", N)
        self.n, self.V, self.N = n, V.reshape(-1, 3), N.reshape(-1, 3)
        me.calc_loop_triangles()
        t = len(me.loop_triangles)
        T, TL, poly, slot = np.empty(t * 3, int), np.empty(t * 3, int), np.empty(t, int), np.empty(len(me.polygons), int)
        me.loop_triangles.foreach_get("vertices", T)
        me.loop_triangles.foreach_get("loops", TL)
        me.loop_triangles.foreach_get("polygon_index", poly)
        me.polygons.foreach_get("material_index", slot)
        self.T, self.TL = T.reshape(-1, 3), TL.reshape(-1, 3)
        kinds = [m.name.split("_")[1] if m.name.startswith("CAST_") else "earin" if m.get("film_mat") == "fur" else m.name for m in me.materials]
        self.kind = np.array(kinds)[slot[poly]]                                # of every triangle
        self.furry = np.isin(self.kind, ("fur", "earin", "earback", "earskin"))                        # the cup of an ear carries only the wisps
        self.tree = BVHTree.FromPolygons(self.V.tolist(), self.T.tolist())
        self.own = BVHTree.FromPolygons(self.V.tolist(), self.T[self.furry].tolist()) if self.furry.any() else None
        self.TF = self.T[self.furry]
        self.memo = (None, None, None)

    def points(self, *kinds):
        """True for the points of triangles of these kinds."""
        out = np.zeros(self.n, bool)
        out[self.T[np.isin(self.kind, kinds)].ravel()] = True
        return out

    def attr(self, name):
        v = np.empty(self.n, "f")
        self.me.attributes[name].data.foreach_get("value", v)
        return v.astype(float)

    def dye(self, live, lid, cup, crowd=False, size=0.3):
        """The strands swallow yellow first: fox orange came out crimson. Warm, saturated paint gets more green in the paint itself, so that skin and strands agree."""
        v = np.empty(self.n * 4, "f")
        t = self.me.attributes["tint"].data
        t.foreach_get("color", v)
        v = v.reshape(-1, 4)
        r, y = v[:, 0], v[:, 1]
        if crowd:                                                              # light and dark locks, and no fur blacker than soot: a black cat was a hole in the picture
            tone = np.zeros(self.n)
            for f, a, b, c_, d in ((62, 0.3, 0.9, 0.4, 0.1), (47, -0.8, 0.2, 0.6, 1.3), (95, 0.5, -0.6, 0.6, 2.2), (120, 0.7, 0.7, -0.2, 4.0)):
                tone += np.sin(f / size * (self.V @ A(a, b, c_)) * 0.30 + d)
            lum = v[:, :3] @ A(0.3, 0.6, 0.1)
            lift = np.maximum(0.072 - lum, 0)[:, None] * A(1.16, 0.98, 0.94)
            loud = np.interp(lum, [0.05, 0.30], [0.13, 0.040])                 # pale fur with loud locks looks dirty, black fur without them has no form
            v[:, :3] = (v[:, :3] + lift * live[:, None]) * (1 + loud * tone * live)[:, None]
            r, y = v[:, 0], v[:, 1]
        k = np.clip((0.5 - y / np.maximum(r, 1e-4)) / 0.36, 0, 1.2) * (r > v[:, 2]) * live
        v[:, 1] = y * (1 + 0.75 * k)
        v[:, 0] = r * (1 + 0.10 * k)
        v[:, :3] *= np.where(lid, 1.12 if crowd else 1.0, 1.0)[:, None]                          # hair on the lids is too short to hide the skin, which is darker than strands
        pale = v[:, :3].max(1, keepdims=True) * A(1.0, 0.80, 0.74)
        v[:, :3] += (pale - v[:, :3]) * (0.50 * smoothstep(0.3, 0.9, cup))[:, None]          # the velvet in the cup of an ear is deeper than its paint
        t.foreach_set("color", np.clip(v, 0, 1).ravel())

    def at(self, P, values):
        """Values per point, read on the fur at P."""
        if self.memo[0] is not P:
            f = self.own.find_nearest
            I = self.TF[np.fromiter((f(p)[2] for p in P.tolist()), int, len(P))]
            a, b, c = (self.V[I[:, i]] for i in range(3))
            ab, ac, ap = b - a, c - a, P - a
            d00, d01, d11, d20, d21 = ((x * y).sum(1) for x, y in ((ab, ab), (ab, ac), (ac, ac), (ap, ab), (ap, ac)))
            q = np.maximum(d00 * d11 - d01 * d01, 1e-18)
            v, w = (d11 * d20 - d01 * d21) / q, (d00 * d21 - d01 * d20) / q
            W = np.clip(np.stack([1 - v - w, v, w], 1), 0, 1)
            self.memo = (P, I, W / W.sum(1, keepdims=True))
        _, I, W = self.memo
        v = values[I]
        return (v * W).sum(1) if v.ndim == 2 else (v * W[..., None]).sum(1)


def hidden(skins, S, live, reach, h):
    """1 where nobody can see hair: under clothes (straight out and 25 degrees to four sides), or inside another part of the body."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    parts, tris, k = [], [], 0
    for s in skins:
        t = s.T[np.isin(s.kind, CLOTH)]
        parts.append(s.V)
        tris.append(t + k)
        k += s.n
    V, t = np.concatenate(parts), np.concatenate(tris)
    cloth = BVHTree.FromPolygons(V.tolist(), t.tolist()) if len(t) else None
    out, far = np.zeros(S.n), np.full(S.n, 1e3)
    X = unit(np.cross(S.N, A(0.3, 0.2, 0.93)))
    Y = np.cross(S.N, X)
    eps = 0.0012 * h
    for i in np.nonzero(live)[0]:
        o, n = Vector(S.V[i] + S.N[i] * eps), S.N[i]
        for s in skins:                                                        # looking out from inside something solid: the first wall is seen from behind
            q = s.tree.ray_cast(o, Vector(n), 0.5 * h)
            if q[0] is not None and q[1].dot(Vector(n)) > 0.2:
                out[i] = 1
                break
        if out[i] or cloth is None:
            continue
        q = cloth.find_nearest(o, 0.10 * h)
        far[i] = q[3] if q[0] is not None else 1e3
        if q[0] is None:
            continue
        for a, b in ((0, 0), (0.47, 0), (-0.47, 0), (0, 0.47), (0, -0.47)):
            if cloth.ray_cast(o, Vector(unit(n + a * X[i] + b * Y[i])), reach)[0] is None:
                break
        else:
            out[i] = 1
    return out, far


def bright_hair():
    """02's strand with brighter tips: a rim light needs something to catch, and a coat reads as fur by the difference between root and tip."""
    import bpy
    from lib import mat_lib
    m = bpy.data.materials.get("CAST_hair")
    if m:
        return m
    m = mat_lib.fork(mat_lib.get("fur", attr="fur_col", glow=0.58), "CAST_hair")
    m["film_key"] = "CAST_hair"
    n = [n for n in m.node_tree.nodes if n.bl_idname == "ShaderNodeHueSaturation" and abs(n.inputs["Value"].default_value - 1.36) < 0.01]
    assert len(n) == 1, "02 changed the tip of the fur"
    n[0].inputs["Saturation"].default_value = 0.80
    a, r = m.node_tree.nodes.new("ShaderNodeAttribute"), m.node_tree.nodes.new("ShaderNodeMapRange")
    a.attribute_name = "fur_calm"
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 1.95, 1.10
    m.node_tree.links.new(a.outputs["Fac"], r.inputs["Value"])
    m.node_tree.links.new(r.outputs[0], n[0].inputs["Value"])
    return m


def ear_dye(S, back, r):
    """Every hair in the cup of an ear is skin coloured or fur coloured, never halfway: the mixture changes slowly over the last fifth. A little paler than the skin below, or their dark roots are freckles."""
    def paint(P, N):
        c = np.empty(S.n * 4, "f")
        S.me.attributes["tint"].data.foreach_get("color", c)
        c = c.reshape(-1, 4)[:, :3].astype(float)
        dice = np.random.default_rng(len(P))
        fur_ = c[back].mean(0) if back.any() else c.mean(0)
        skin = S.at(P, c)
        skin = skin + (lin("#FFE4DE") - skin) * 0.28
        q = 0.85 * smoothstep(0.84, 1.0, S.at(P, r) + dice.normal(0, 0.035, len(P)))
        return np.where((dice.random(len(P)) < q)[:, None], fur_, skin)
    return paint


def brow_dye(S):
    """Hairs of a brow in several tones, most of them dark."""
    def paint(P, N):
        c = np.empty(S.n * 4, "f")
        S.me.attributes["tint"].data.foreach_get("color", c)
        base = S.at(P, c.reshape(-1, 4)[:, :3].astype(float))
        return base * np.random.default_rng(len(P) + 2).beta(1.5, 2.4, len(P))[:, None] * 1.5 + base * 0.30
    return paint


def calm(o, k):
    """How much weaker the bright tips of this coat are, 0 = as they are (bright_hair reads it): on the short hair of a face they look like frost (00 and 03, 22 Dec)."""
    d = o.data.attributes.new("fur_calm", "FLOAT", "CURVE").data
    d.foreach_set("value", np.full(len(d), k, "f"))


def grow(cr, body, face):
    from lib import fur, mat_lib
    table = {**COATS.get(cr.p.get("species"), COATS["cat"]), **cr.coat}
    if cr.crowd:                                                               # they are seen small and out of focus: longer hair in bigger locks, or they read as plastic behind Marmalade
        for k, f in (("skull", 1.75), ("cheek", 1.75), ("ear", 1.9), ("body", 1.25), ("limb", 1.30), ("tail", 1.6), ("tuft", 1.7)):
            table[k] = table[k] * f
        table["lay"] = table["lay"] - 0.10
    count = (CROWD if cr.crowd else STRANDS)[cr.quality] - getattr(cr, "wool", 0) * (1 if cr.quality == "mid" else 3)     # loose wool (critter.TAILORED) counts against the same limit
    count = int(count * table.get("share", 1.0))
    L, h = cr.L, cr.h
    HC, K, er = A(L["head_centre"]), 2 * float(L["head_radii"][2]), L["eye_radius"]
    E = A(L["eye.L"][0])
    m = lambda name: table[name] * K
    hair, under = bright_hair(), mat_lib.get("fur", mode="skin", tint_attr="tint", coords="rest")
    sparse = cr.crowd and cr.quality != "hero"                                  # 12,000 strands are too few for short hair, it looks like stubble: there the surface itself is the fuzz, and all strands go to the long hair
    if sparse:
        under = mat_lib.get("fur", mode="fuzz", tint_attr="tint", coords="rest")
    skins = [Skin(body), Skin(face)]
    jobs = []                                                                  # (skin, layer, length, density, direction, how flat)
    for S, buf in zip(skins, (cr.body, cr.face)):
        if S.own is None:
            continue
        zone, way, much, aim = np.full(S.n, "", "U8"), np.zeros((S.n, 3)), np.ones(S.n), np.zeros((S.n, 3))
        for a, n, kind, z, w, q, v in buf.pelt:
            zone[a:a + n] = z or ""
            if w is not None:
                way[a:a + n] = w
            if q is not None:
                much[a:a + n] = q
            if v is not None:
                aim[a:a + n] = v
        live = np.zeros(S.n, bool)
        live[S.TF.ravel()] = True
        gone, cloth = hidden(skins, S, live, 0.10 * h, h)
        is_ = lambda *z: np.isin(zone, z)
        P = S.V
        gone = np.where(is_("lid"), 0, gone)                                   # most of a lid lies inside the head while the eye is open. It came out bald when the eye closed (Pip asleep, 22 Dec)
        # ---- which way: along the bones, on the trunk downwards
        ln = {b: unit(A(L[b][1]) - A(L[b][0])) for b in cr.bones if isinstance(L.get(b), tuple)}
        W = np.concatenate(buf.W)
        D = np.zeros((S.n, 3))
        for i, b in enumerate(cr.bones):
            v = A(0, 0.15, -1.0) if b.startswith(("hips", "spine", "chest", "neck", "head", "shoulder", "body")) else ln.get(b, A(0, 0, -1.0))
            D += W[:, i:i + 1] * v
        limb = W[:, [i for i, b in enumerate(cr.bones) if b.startswith(("upper_arm", "forearm", "hand", "finger", "thumb", "thigh", "shin", "foot", "toe"))]].sum(1)
        D = D + A(0, 0, -0.12)
        given = (way ** 2).sum(1) > 0.1
        D = np.where(given[:, None], way, D)
        size = (m("body") + (m("limb") - m("body")) * smoothstep(0.35, 0.75, limb))
        size = np.where(is_("hand"), 0.75 * m("limb"), np.where(is_("foot"), 0.85 * m("limb"), size))
        lay = np.full(S.n, table["lay"])
        # ---- the tail is longest in its last third
        t = is_("tail")
        size = np.where(t, m("tail") * np.interp(much, [0, 0.25, 0.7, 1.0], [0.35, 0.75, 1.0, 1.15]), size)
        lay = np.where(t, 0.56, lay)
        # ---- trims and pompoms stand up, beards and tufts lie along themselves
        t = is_("trim", "puff")
        out = unit(np.where(t[:, None], S.N, 0) + 1e-9)
        size, lay = np.where(t, table.get("trim", 0.075) * K, size), np.where(t, 0.30, lay)
        tail_ball = is_("puff") & (P[:, 2] < 0.5 * h)
        size = np.where(tail_ball, m("tail"), size)
        t = is_("tuft")
        size, lay = np.where(t, 0.055 * K, size), np.where(t, 0.80, lay)
        # ---- ears: short outside, nothing in the cup
        t = is_("ear")
        thin = S.points("earback")
        size, lay = np.where(t, m("ear") * np.where(thin, 2.6, 1.0) if table["ear"] else 1e-5, size), np.where(t, np.where(thin, 0.42, 0.80), lay)      # the fine halo of a thin ear stands off its edge
        dens = np.where(t, 1 - smoothstep(0.3, 0.6, much), 1.0) * np.where(S.points("earback"), np.where(is_("ear"), smoothstep(0.90, 0.97, S.attr("ear_r") if S.points("earback").any() else 0 * much), 1), 1.0)      # thin ears: hair along the rim only. Behind the leaf every hair threw a dark dash into the glowing cup
        # ---- 03's ear fur (requests/04-from-03-ear-fur.md): a fringe of very uneven length that grows over the edge towards the tip, short fuzz in the cup, hairs of both colours where fur turns into skin
        if is_("ear").any() and table["ear"] and not sparse:
            t, bare_ = is_("ear"), S.points("earskin", "earin")
            r = S.attr("ear_r") if thin.any() else np.maximum(np.abs(S.attr("ear_u")), smoothstep(0.55, 1.0, S.attr("ear_t")))
            edge, over = smoothstep(0.78, 0.95, r), way - 0.9 * aim                  # over: outwards and towards the tip
            dens = np.where(t & thin, 0.0, dens)                                   # the fringe takes the place of the halo
            see = t * (1 - gone) * live
            jobs.append((S, "earedge", np.full(S.n, (0.045 if thin.any() else 0.037) * K), see * edge * ~bare_, over, np.full(S.n, 0.64), "tint"))
            jobs.append((S, "earfuzz", (0.010 + 0.016 * edge) * K, see * bare_ * (0.62 + 0.38 * edge), over + 0.15 * S.N, np.full(S.n, 0.74), ear_dye(S, t & ~bare_, r)))
        # ---- the head
        t = is_("head", "lid")
        if t.any():
            q = (P - HC) / K
            bare = P[S.points("nose", "mouth", "horn", "skin", "lash") & ~is_("whisker", "lash", "skin", "hand", "foot", "tuft")]
            d = fur.away(bare)(P) if len(bare) else np.full(S.n, 1e3)
            de = np.minimum(np.linalg.norm(P - E, axis=1), np.linalg.norm(P - E * A(-1, 1, 1), axis=1)) / er
            ax = np.abs(q[:, 0])
            front = smoothstep(0.05, -0.18, q[:, 1]) * smoothstep(0.34, 0.12, q[:, 2])      # short on the face, not on the forehead
            cheek = smoothstep(0.20, 0.36, ax) * smoothstep(0.08, -0.10, q[:, 2]) * smoothstep(-0.45, -0.18, q[:, 1])
            size_h = m("skull") + (m("face") - m("skull")) * front
            size_h = size_h + (m("cheek") - size_h) * cheek
            size_h = size_h * np.interp(d / K, [0.0, 0.012, 0.12], [0.15, 0.30, 1.0]) * np.interp(de, [1.0, 1.25, 1.9], [0.45, 0.55, 1.0])
            size_h = np.where(is_("lid"), er * (np.clip(0.045 + 0.40 * d / er, 0, 0.24) if cr.crowd else np.clip(0.075 + 0.40 * d / er, 0, 0.13)), size_h)      # longer away from the edge: it hides the crease between lid and cheek
            nose = HC + A(0, -0.42, -0.14) * K
            v = unit(P - nose)
            for s in (1, -1):                                                  # nothing is combed into an eye
                e = E * A(s, 1, 1) - P
                r = np.linalg.norm(e, axis=1, keepdims=True)
                e = e / r
                v = v - e * np.maximum((v * e).sum(1, keepdims=True), 0) * smoothstep(1.9 * er, 1.1 * er, r)
            c = cheek[:, None] * 0.75
            v = v * (1 - c) + c * np.stack([np.sign(q[:, 0]) * 0.80, 0.55 + 0 * ax, -0.62 + 0 * ax], 1)
            b = smoothstep(-0.05, 0.18, q[:, 1])[:, None]
            v = v * (1 - b) + b * np.stack([q[:, 0] * 1.4, 0.35 + 0 * ax, -0.95 + 0 * ax], 1)
            up = (P[:, 2] - E[2]) / er                                          # the fur of the brow falls over the upper fold, or a closed lid has a ring round it (00, 22 Dec)
            over = is_("head") * smoothstep(0.30, 0.75, up) * smoothstep(1.60, 1.18, de) * (q[:, 1] < 0.05)
            v = v * (1 - over[:, None]) + over[:, None] * np.stack([0.25 * np.sign(P[:, 0]) * (ax * K > E[0]), -0.15 + 0 * ax, -1.0 + 0 * ax], 1)
            size_h = size_h + (0.24 * er - size_h) * over
            lids = P - np.where(P[:, :1] > 0, E, E * A(-1, 1, 1)) + A(0, er, 0)
            v = np.where(is_("lid")[:, None], lids, v)
            D = np.where(t[:, None], v, D)
            size = np.where(t, size_h, size)
            lay = np.where(t, np.where(is_("lid"), 0.86 if cr.crowd else 0.78, table["lay"] + 0.08 * front * (1 - cheek) + (0.66 - table["lay"]) * over), lay)
            dens = np.where(is_("head"), smoothstep(0.004, 0.012, d / K), np.where(is_("lid"), much, dens))
        t = is_("brow")
        size, lay = np.where(t, (0.045 if cr.crowd else 0.056) * K, size), np.where(t, 0.76 if cr.crowd else 0.62, lay)
        # ---- clothes: shorter towards their edge, nothing under them
        size = size * np.where(is_("trim", "puff", "tuft", "brow", "lid"), 1.0, 0.40 + 0.60 * smoothstep(0.0, 0.10, cloth / K))
        dens = dens * (1 - gone) * live * (size > 0.002 * K) * (1 - np.where(is_("tuft"), 0, 0))
        fluffy = is_("trim", "puff")
        D = np.where(fluffy[:, None], out * 0.3 + A(0, 0, -0.3), D)
        brow = is_("brow")
        short = (size < 0.030 * K) & ~fluffy & ~brow
        if sparse:
            dens = dens * np.where(fluffy | brow | is_("tuft"), 1.0, smoothstep(0.018 * K, 0.030 * K, size))
            short = short & False
        for name, on in (("plush", short), ("coat", ~short & ~fluffy & ~brow), ("fluff", fluffy), ("brow", brow)):
            if (on & (dens > 0.05)).any():
                w = np.where(is_("lid"), 1.0 if cr.crowd else 1.8, np.where(is_("head"), 1.25, 0.45)) if name == "plush" else 1.0         # a lid is more than twice as large when it is shut: plant for that
                jobs.append((S, name, size, dens * on * w, D, lay, brow_dye(S) if name == "brow" and not cr.crowd else "tint"))
        # ---- long pale wisps from the rim of the ear across its cup
        if table.get("wisp") and is_("ear").any():
            u, up = S.attr("ear_u"), S.attr("ear_t")
            cup = is_("ear") * smoothstep(0.55, 0.95, much) * (1 - gone)
            on = cup * np.maximum(smoothstep(0.35, 0.70, np.abs(u)) * smoothstep(0.60, 0.35, up), 0.6 * smoothstep(0.30, 0.18, up))
            jobs.append((S, "wisp", table["wisp"] * K * (1.15 - up), on, 0.9 * way + 0.8 * aim, np.full(S.n, 0.72), table.get("wisp_color", "#FFEBD2")))
        for sl in S.ob.material_slots:
            if sl.material and sl.material.name.startswith("CAST_fur_"):
                sl.material = under
        S.dye(live, is_("lid"), is_("ear") * much * ~S.points("earskin"), cr.crowd, K)
        S.ob.add_rest_position_attribute = True
    # ---- strands go where there is skin to cover: the shorter the hair, the more of them
    way_kw = dict(plush=dict(clump=(0.55 * table["tuft"] * K, 0.22), uneven=(0.08 * K, 0.16), frizz=0.08, curl=0.001 * K, guard=(0.06, 1.35, 0.9, 0.8), droop=0.05),
                  coat=dict(clump=(table["tuft"] * K, 0.52), uneven=(0.12 * K, 0.20), frizz=0.10, curl=0.003 * K, guard=(0.10, 1.40, 0.86, 0.75), droop=0.16),
                  fluff=dict(clump=(0.05 * K, 0.35), uneven=(0.08 * K, 0.25), frizz=0.30, curl=0.010 * K, guard=(0.08, 1.25, 0.9, 0.8), droop=0.10),
                  earedge=dict(clump=(0.018 * K, 0.42), uneven=(0.045 * K, 0.50), frizz=0.13, curl=0.003 * K, guard=(0.22, 1.55, 0.9, 0.8), droop=0.0),
                  earfuzz=dict(clump=(0.016 * K, 0.30), uneven=(0.040 * K, 0.30), frizz=0.10, curl=0.0016 * K, guard=(0.08, 1.35, 0.9, 0.8), droop=0.0),
                  wisp=dict(clump=(0.04 * K, 0.70), uneven=(0.05 * K, 0.25), frizz=0.13, curl=0.008 * K, guard=(0.2, 1.35, 0.8, 0.8), droop=0.05),
                  brow=dict(clump=(0.02 * K, 0.45), uneven=None, frizz=0.08, curl=0.001 * K, guard=(0.10, 1.35, 0.8, 0.8), droop=0.0))
    if not cr.crowd:                                                           # hairs, not a grey arc: 03's recipe for Marmalade's brows
        way_kw["brow"].update(clump=(0.022 * K, 0.50), uneven=(0.045 * K, 0.36), frizz=0.12, guard=(0.16, 1.45, 0.85, 0.8))
    if cr.crowd:                                                               # pointed locks of very different length: only the outline survives the blur of the lens
        way_kw["coat"].update(clump=(table["tuft"] * K, 0.66), uneven=(0.13 * K, 0.42))
    plan, need = [], 0.0
    for S, name, size, dens, D, lay, paint in jobs:
        T, TL = S.T[S.furry], S.TL[S.furry]
        on = dens[T].max(1) > 0.02
        T, TL = T[on], TL[on]
        if not len(T):
            continue
        area = np.linalg.norm(np.cross(S.V[T[:, 1]] - S.V[T[:, 0]], S.V[T[:, 2]] - S.V[T[:, 0]]), axis=1) / 2
        full = (area * dens[T].mean(1)).sum()
        long = (area * dens[T].mean(1) * size[T].mean(1)).sum() / max(full, 1e-12)
        w = full / long ** 0.6 * {"brow": 1.5, "wisp": 0.5, "earedge": 3.0, "earfuzz": 1.2}.get(name, 1.0)
        plan.append((S, name, size, dens, D, lay, paint, T, TL, area.sum(), full, long, w))
        need += w
    made = {}
    for j, (S, name, size, dens, D, lay, paint, T, TL, total, full, long, w) in enumerate(plan):
        n = count * w / need
        thick = min(2.4 * full / (1.3 * n * long), (0.0090 if cr.crowd and cr.quality == "light" else 0.0042 if name == "plush" and cr.quality == "mid" else 0.0030) * K)                  # as thick as it takes to cover the skin about two and a half times
        read = lambda v, S=S: (lambda P, N: S.at(P, v))
        kw = dict(way_kw[name])
        kw["clump"] = (min(kw["clump"][0], math.sqrt(full / 108)), kw["clump"][1])       # at least a dozen tufts, however small the patch: with none at all fur.grow fails (CRD_23)
        plain, fur.mesh_arrays = fur.mesh_arrays, lambda ob, S=S, T=T, TL=TL: (S.V, S.N, T, TL)
        try:
            o = fur.grow(f"{cr.aid}_{name}{j}", S.ob, int(n * total / full), read(size), paint if paint == "tint" or callable(paint) else (lambda P, N, c=paint: np.tile(lin(c), (len(P), 1))), read(D), hair, lay=read(lay), dens=read(dens), radius=(thick, 0.12 * thick), points=(4 if cr.quality == "light" else 5) if cr.crowd else 6,
                         follow=True, collection=cr.col, seed=3 + j, **kw)
        finally:
            fur.mesh_arrays = plain
        calm(o, {"plush": 0.75, "brow": 0.75}.get(name, 0.45) if not cr.crowd and S is skins[1] else 0.0)
        made.setdefault(S.ob.name, []).append(o)
    return [merge(k + "_fur", v, cr.col) for k, v in made.items()]


def merge(name, obs, col):
    """Several coats on one mesh in one object: fewer things to move in every frame."""
    import bpy
    if len(obs) == 1:
        obs[0].name = name
        return obs[0]
    c = bpy.data.hair_curves.new(name)
    size = np.concatenate([[k.points_length for k in o.data.curves] for o in obs])
    c.add_curves(size.tolist())

    def carry(at, data, field, k, typ=None, domain=None):
        out = []
        for o in obs:
            d = o.data.points if at is None else o.data.attributes[at].data
            v = np.empty(len(d) * k, "f")
            d.foreach_get(field, v)
            out.append(v)
        d = data if at is None else c.attributes.new(at, typ, domain).data
        d.foreach_set(field, np.concatenate(out))
    carry(None, c.points, "position", 3)
    carry(None, c.points, "radius", 1)
    carry("fur_col", None, "color", 4, "FLOAT_COLOR", "CURVE")
    carry("fur_calm", None, "value", 1, "FLOAT", "CURVE")
    carry("surface_uv_coordinate", None, "vector", 2, "FLOAT2", "CURVE")
    c.materials.append(obs[0].data.materials[0])
    o = bpy.data.objects.new(name, c)
    col.objects.link(o)
    a = obs[0]
    o.parent, c.surface, c.surface_uv_map = a.parent, a.data.surface, a.data.surface_uv_map
    o["film_fur"] = len(size)
    o.modifiers.new("follow", "NODES").node_group = a.modifiers["follow"].node_group
    for x in obs:
        d = x.data
        bpy.data.objects.remove(x)
        bpy.data.hair_curves.remove(d)
    return o
