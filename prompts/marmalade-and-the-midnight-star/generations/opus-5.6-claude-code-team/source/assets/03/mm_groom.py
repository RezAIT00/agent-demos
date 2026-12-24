"""Marmalade's coat: where fur grows, how long, which way it is combed, how it falls into tufts. Strands and shader are 02's (lib/fur.py, mat_lib "fur").

Layers: plush (short, on the face), coat (skull and back), ruff (cheeks, long, falls in points, with a few hairs on his right cheek that never lie flat), wisps in the ears,
brows (dark fur on the brow strips, so they still act), paws and legs, tail.
Every number that belongs to the skin (length, what clothes cover) is worked out per point of the mesh and read at the root of each strand."""
import math

import numpy as np

import mm_cloth
import mm_geo as g
from mm_face import FUR, FUR_HI, STRIPE, ear_frame, ear_paint
from mm_geo import A, lin, step
from mm_face import mix

LONG = .050                                                            # metres of fur_len = 1
SHARE = dict(plush=.365, rims=.115, coat=.13, ruff=.125, tuft=.0006, spare=.0022, earback=.072, earfuzz=.105, earedge=.024, wisps=.011, brows=.022, paws=.185, tail=.10)      # of all strands. spare: nobody's, it keeps the count, and with it every other hair, where it was before the tuft shrank


THROAT_DENS = .81                                                     # of the plush of the face
THROAT = (27, 45)                                                      # degrees from the front where the cream of the throat ends and where all is orange
ONLY = None                                                           # names of layers, for tests


class Skin:
    """Reads values that are stored per point of a mesh at any place on it."""

    def __init__(self, ob):
        from mathutils.bvhtree import BVHTree
        me = ob.data
        n = len(me.vertices)
        self.ob, self.n = ob, n
        self.V, self.N = np.empty(n * 3), np.empty(n * 3)
        me.vertices.foreach_get("co", self.V)
        me.vertices.foreach_get("normal", self.N)
        self.V, self.N = self.V.reshape(-1, 3), self.N.reshape(-1, 3)
        self.polys = [tuple(p.vertices) for p in me.polygons]
        self.tree = BVHTree.FromPolygons(self.V.tolist(), self.polys)
        self.table, self.memo = {}, (None, None, None)

    def triangles(self):
        me = self.ob.data
        me.calc_loop_triangles()
        t = len(me.loop_triangles)
        T, TL, poly, slot = np.empty(t * 3, int), np.empty(t * 3, int), np.empty(t, int), np.empty(len(me.polygons), int)
        me.loop_triangles.foreach_get("vertices", T)
        me.loop_triangles.foreach_get("loops", TL)
        me.loop_triangles.foreach_get("polygon_index", poly)
        me.polygons.foreach_get("material_index", slot)
        return self.V, self.N, T.reshape(-1, 3), TL.reshape(-1, 3), slot[poly]

    def attr(self, name, k=1):
        a = np.empty(self.n * k, "f")
        self.ob.data.attributes[name].data.foreach_get("value" if k == 1 else "color", a)
        return a.reshape(-1, k).astype(float) if k > 1 else a.astype(float)

    def stretch(self, *keys):
        """How many times larger the skin round each point becomes in these shapes (the largest of them), 1 to 8."""
        _, _, T, _, _ = self.triangles()
        size = lambda V: np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
        a, out = size(self.V), np.ones(self.n)
        for k in keys:
            W = np.empty(self.n * 3)
            self.ob.data.shape_keys.key_blocks[k].data.foreach_get("co", W)
            b, s0, s1 = size(W.reshape(-1, 3)), np.zeros(self.n), np.zeros(self.n)
            for i in range(3):
                np.add.at(s0, T[:, i], a)
                np.add.at(s1, T[:, i], b)
            out = np.maximum(out, s1 / np.maximum(s0, 1e-12))
        return np.clip(out, 1, 8)

    def slots(self, *words):
        """Points of the faces that wear these materials."""
        ids = [i for i, m in enumerate(self.ob.data.materials) if any(w in m.name for w in words)]
        out = np.zeros(self.n, bool)
        for p in self.ob.data.polygons:
            if p.material_index in ids:
                out[list(p.vertices)] = True
        return out

    def at(self, P, values):
        if self.memo[0] is not P:
            I, W = np.zeros((len(P), 4), int), np.zeros((len(P), 4))
            for i, p in enumerate(P):
                f = self.polys[self.tree.find_nearest(p)[2]][:4]
                I[i, :len(f)] = f
                W[i, :len(f)] = 1
            W /= np.linalg.norm(self.V[I] - P[:, None], axis=2) + 1e-4
            self.memo = (P, I, W / W.sum(1, keepdims=True))
        _, I, W = self.memo
        v = values[I]
        return (v * W).sum(1) if v.ndim == 2 else (v * W[..., None]).sum(1)


def covered(skin, tree, reach):
    """1 where cloth lies over the skin (straight out and 25 degrees to four sides), 0 where a strand can be seen."""
    from mathutils import Vector
    out = np.ones(skin.n)
    T = np.cross(skin.N, A(.3, .2, .93))
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    B = np.cross(skin.N, T)
    for a, b in ((0, 0), (.47, 0), (-.47, 0), (0, .47), (0, -.47)):
        D = g.unit(skin.N + a * T + b * B)
        O = skin.V + skin.N * .001
        out *= [1.0 if tree.ray_cast(Vector(o), Vector(d), reach)[0] is not None else 0.0 for o, d in zip(O, D)]
    return out


def far_from(skin, tree):
    return np.array([(tree.find_nearest(p, .30) or (None,) * 4)[3] or .30 for p in skin.V.tolist()])


def two_coats(S):
    """Paint for strands: every hair is orange or cream, as on a real cat. Skin colours fade over a centimetre or two, and paint halfway between the two turns yellow in the grade."""
    from mm_head import CREAM, FUR
    T, m, C, O = S.attr("tint", 4)[:, :3], S.attr("cream"), lin(CREAM), lin(FUR)
    base = (T - m[:, None] * C) / np.maximum(1 - m, .05)[:, None]
    base = np.where((m > .6)[:, None], O, base)
    true = np.abs(T - (base * (1 - m[:, None]) + m[:, None] * C)).max(1) < .12                  # edges of lids and lips were painted over later: they keep what they have
    true &= (base > -.02).all(1) & (base[:, 0] > .10)
    base, m = np.where(true[:, None], np.clip(base, 0, 1), T), np.where(true, m, 0)

    def paint(P, N):
        lot = np.random.default_rng(len(P)).normal(0, .07, len(P))
        return locks_of(mix(S.at(P, base), C, step(.40, .60, S.at(P, m) + lot)), P, 5, .40)
    return paint


def locks_of(c, P, seed, k=1.0):
    """Life in one flat colour: locks a little lighter and darker, single hairs warmer. Cream fur without it is a white sheet as soon as the light is soft. The mean stays the same."""
    from lib import fur
    r = np.random.default_rng(len(P) + seed)
    pale = step(.25, .60, c[:, 2])[:, None]
    lock = .10 * fur._waves(P, .024, seed) + .07 * fur._waves(P, .009, seed + 1) + r.normal(0, .045, len(P))
    warm = r.beta(1.2, 3.0, len(P))[:, None] * pale
    return np.clip(c * (1 + k * lock[:, None] * (.55 + .75 * pale)) * (1 + k * (warm - .286 * pale) * A(-.10, -.20, -.34)), 0, 1.02)


def throat_tint(V, mid, off=0.0):
    """The neck: cream under the chin, his orange at the sides and behind. Measured as a direction round the middle of the neck, off = degrees one hair strays."""
    from mm_head import CREAM, FUR
    a = np.degrees(np.arctan2(np.abs(V[:, 0] - mid[0]), -(V[:, 1] - mid[1]))) + off
    return mix(np.tile(lin(FUR), (len(V), 1)), lin(CREAM), step(THROAT[1], THROAT[0], a))


def light_roots(m, name, val=.90, base=None):
    """02's fur darkens the root of every hair to 58 %. That gives orange depth, but on short cream fur every root is a dark speck and looks like dirt. The paler the paint, the lighter the root."""
    from lib import mat_lib
    m = mat_lib.fork(m, name)
    nt = m.node_tree
    done = 0
    for n in [n for n in nt.nodes if n.type == "HUE_SAT"]:
        v, c = n.inputs["Value"], n.inputs["Color"]
        goal = {.58: val, .80: base}.get(round(v.default_value, 3))
        if v.is_linked or not c.is_linked or goal is None:
            continue
        rgb, pale = nt.nodes.new("ShaderNodeSeparateColor"), nt.nodes.new("ShaderNodeMapRange")
        nt.links.new(c.links[0].from_socket, rgb.inputs[0])
        nt.links.new(rgb.outputs[2], pale.inputs["Value"])                    # blue: .03 in his orange, .7 in cream
        for k, x in (("From Min", .22), ("From Max", .55), ("To Min", v.default_value), ("To Max", goal)):
            pale.inputs[k].default_value = x
        nt.links.new(pale.outputs["Result"], v)
        done += 1
    assert done == (2 if base else 1), f"02's fur has changed: {done} places found for the light roots, see light_roots()"
    return m


def grow(obs, rig, count, HC, E, er, pad, L, fine=1.0):
    """obs: {"head", "body", "hat", "coat", "scarf"} -> the strand objects. count: strands on the whole cat. fine: 1 for close-ups, more = thicker strands for fewer of them."""
    from lib import fur, mat_lib
    count = int(count * .985 / (sum(SHARE.values()) + sum(mm_cloth.SHARE.values())))               # the loose wool on the clothes belongs to the same budget
    hair, col = light_roots(mat_lib.get("fur", attr="fur_col"), "MAT_fur_marmalade"), obs["head"].users_collection[0]
    under = light_roots(mat_lib.get("fur", mode="skin", tint_attr="tint"), "MAT_fur_marmalade_skin", .84, .88)
    H, B = Skin(obs["head"]), Skin(obs["body"])
    cloth = {k: Skin(obs[k]).tree for k in ("hat", "coat", "scarf")}
    HC, E, nose = A(HC), A(E), A(0, -.245, -.092)
    made, R = [], (.00032 * fine, .00004 * fine)

    # ---- the head, per point
    ln, hid = H.attr("fur_len"), np.maximum(covered(H, cloth["hat"], .12), covered(H, cloth["scarf"], .09))
    hem = step(.004, .045, far_from(H, cloth["hat"]))
    q = H.V - HC
    ax = np.abs(q[:, 0])
    cheek = step(.13, .23, ax) * step(.05, -.05, q[:, 2]) * step(-.20, -.10, q[:, 1])
    muzzle = np.exp(-(((ax - .02) / .075) ** 2 + ((q[:, 2] - pad[2]) / .070) ** 2)) * step(-.10, -.18, q[:, 1])
    metres = LONG * ln * (1 - .42 * muzzle) * (.45 + .55 * hem)
    skin_part = H.slots("_fur")
    isear = H.attr("ear_t") > .5
    free = (1 - hid) * step(.004, .03, ln) * skin_part * ~isear
    face = step(.42, .30, ln)
    part = dict(plush=free * face, coat=free * (1 - face) * (1 - cheek), ruff=free * (1 - face) * cheek)

    def comb(P, N):
        """Away from the nose over the face, round the eyes, out and back along the cheeks, down the back of the head."""
        p = P - HC
        x, y, z = p.T
        D = g.unit(p - nose)
        for s in (1, -1):                                                 # nothing is combed into an eye
            t = E * A(s, 1, 1) - p
            d = np.linalg.norm(t, axis=1, keepdims=True)
            t = t / d
            D = D - t * np.maximum((D * t).sum(1, keepdims=True), 0) * step(1.75 * er, 1.05 * er, d)
        c = (step(.10, .22, np.abs(x)) * step(.08, -.04, z))[:, None]
        D = D * (1 - .75 * c) + c * np.stack([np.sign(x) * .80, .55 + 0 * x, -.62 + 0 * x], 1)
        b = step(-.03, .10, y)[:, None]
        return D * (1 - b) + b * np.stack([x * 1.8, .35 + 0 * x, -.95 + 0 * x], 1)
    read = lambda S, v: (lambda P, N: S.at(P, v))

    painted = two_coats(H)

    def layer(name, S, length, dens, flow, only=("_fur",), n=None, color=None, at=None, per_m2=None, **kw):
        if ONLY and name not in ONLY:                                          # a test that looks at one place
            return None
        color = color or (painted if S is H and name in ("plush", "rims", "coat", "ruff", "tuft") else "tint")
        n = int(count * SHARE.get(name, 0)) if n is None else n
        V, VN, T, TL, slot = S.triangles()
        ids = [i for i, m in enumerate(S.ob.data.materials) if any(w in m.name for w in only)]
        live = np.isin(slot, ids) & (dens[T].max(1) > .01)                     # strands are thrown only where the layer grows, otherwise a small tuft costs millions
        if not live.any():
            return None
        T, TL = T[live], TL[live]
        area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
        share = (area * dens[T].mean(1)).sum() / area.sum()
        thick, long = read(S, dens), read(S, length) if at is None else None
        if at:                                                                  # density and length by place: for a skin with too few points to hold them
            thick, long, n, share = (lambda P, N: S.at(P, dens * 1.0) * at[0](P)), (lambda P, N: at[1](P)), per_m2 * area.sum() / 2, 1
        plain, fur.mesh_arrays = fur.mesh_arrays, lambda ob: (V, VN, T, TL)
        try:
            o = fur.grow(f"CHR_marmalade_fur_{name}", S.ob, int(n / share), long, color, flow, hair, dens=thick, radius=kw.pop("radius", R), follow=True, uv="fur", collection=col, seed=11 + len(made), **kw)
        finally:
            fur.mesh_arrays = plain
        made.append(o)
        return o
    layer("plush", H, metres, part["plush"], comb, lay=.80, clump=(.0065, .38), uneven=(.030, .16), frizz=.075, curl=.0006, guard=(.06, 1.35, .90, .8), droop=.06)
    # lids and lips: hair of 2 to 4 mm that fills the gap to the plush, so that a shut eye has fur too. Where a wink pulls the cheek out over the eye it is as long as the plush beside it
    rim, thin = H.attr("fur_rim"), H.stretch("blink.L", "blink.R", "fix_happy.L", "fix_happy.R", "mid_happy.L", "mid_happy.R", "grin")                      # the skin of the lids is folded away while the eyes are open: plant as much as the shut lid needs
    layer("rims", H, .0014 + .19 * np.clip(rim, 0, .016) + .0068 * step(1.5, 4.5, thin) * step(.003, .010, rim), np.maximum(step(.0022, .0042, rim), (thin > 1.6) * step(.0017, .0031, rim)) * np.maximum(step(.017, .009, rim), step(1.3, 2.2, thin)) * thin / 8 * (1 - hid) * skin_part * ~isear, comb, lay=.84, clump=None, uneven=None, frizz=.06, curl=.0002, droop=.02, guard=None)
    layer("coat", H, metres, part["coat"], comb, lay=.74, clump=(.013, .55), uneven=(.060, .16))
    layer("ruff", H, metres * 1.10, part["ruff"], comb, lay=.70, clump=(.019, .46), uneven=(.110, .10), droop=.26, frizz=.12)
    # the fur on his right cheek that never lies flat: single hairs that stand out of the ruff, all apart, in his orange. As locks they were a lump, and on the stripe a dark one (SH020 f584)
    spot = np.exp(-(np.linalg.norm(H.V - (HC + A(-.262, -.010, -.100)), axis=1) / .036) ** 2) * (1 - hid) * skin_part
    layer("tuft", H, .046 * np.ones(H.n), spot, lambda P, N: comb(P, N) + A(-.2, 0, .75), lay=.50, clump=None, uneven=None, droop=.02, frizz=.22, curl=.003, color=lambda P, N: locks_of(np.tile(lin(FUR_HI), (len(P), 1)), P, 7))
    # ears: plush on the back and over the rim, long cream wisps from the inner edge and the foot of the cup
    eu, et, cup, bare = H.attr("ear_u"), H.attr("ear_t") - 1, H.slots("_earin"), 1 - covered(H, cloth["hat"], .03)
    fr = {s: ear_frame(L, HC, side) for s, side in ((1, "L"), (-1, "R"))}

    def by_ear(f):
        """A direction in the frame of the ear the strand stands on: f(u, t) -> across, up, face."""
        def flow(P, N):
            u, t, out = H.at(P, eu), np.clip(H.at(P, et), 0, 1), np.zeros((len(P), 3))
            for s, (_, _, up, across, face_) in fr.items():
                m = np.sign(P[:, 0]) == s
                c = f(u[m], t[m])
                out[m] = c[0][:, None] * across + c[1][:, None] * up + c[2][:, None] * face_
            return out
        return flow
    back = isear * H.slots("_fur") * bare
    layer("earback", H, .0130 * (1 - .30 * np.clip(et, 0, 1)), back, by_ear(lambda u, t: (.7 * u, 1 + 0 * u, -.1 + 0 * u)), lay=.70, clump=(.011, .52), uneven=(.035, .24), frizz=.08, curl=.0006, droop=0, guard=(.05, 1.2, .9, .8))
    # a fringe that grows over the edge towards the tip, of very uneven length: all hairs equally long and straight outwards looked like the cut edge of felt
    layer("earedge", H, .0165 * np.ones(H.n), back * np.maximum(step(.74, .93, np.abs(eu)), step(.82, .94, et)), by_ear(lambda u, t: (.80 * u, .85 + .3 * t, -.04 + 0 * u)), lay=.66, clump=(.009, .42), uneven=(.022, .50), frizz=.13,
          curl=.0016, droop=0, guard=(.22, 1.55, .9, .8))

    def ear_dye(P, N):
        """Every hair is orange, cream or rosy; the mixture changes slowly. Bare pink skin with a mat of cream on it looked like flaking paint."""
        r = np.random.default_rng(len(P))
        u, t = H.at(P, eu) + r.normal(0, .07, len(P)), np.clip(H.at(P, et) + r.normal(0, .05, len(P)), 0, 1)
        skin, inside = ear_paint(u, t)
        skin = mix(skin, lin("#FFDEDC"), .26)                                       # rosy hairs keep their dark roots, and those are freckles on the pink: paler hair, the skin below brings the rose
        fur_ = mix(np.tile(lin(FUR), (len(P), 1)), lin(STRIPE), .6 * step(.62, .97, t))
        return np.where((r.random(len(P)) < inside)[:, None], skin, fur_)
    edge = np.maximum(step(.60, .90, np.abs(eu)), step(.72, .92, et))
    layer("earfuzz", H, .0062 + .0060 * edge, isear * cup * bare * (.62 + .38 * edge), by_ear(lambda u, t: (.75 * u, .80 + 0 * u, .10 + 0 * u)), only=("_earin",), color=ear_dye,
          lay=.74, clump=(.008, .30), uneven=(.020, .30), frizz=.10, curl=.0008, droop=0, guard=(.08, 1.35, .9, .8))
    root = np.maximum.reduce([step(-.25, -.85, eu) * step(.01, .10, et) * step(.74, .22, et), step(.32, .04, et) * step(1.0, .6, np.abs(eu)) * .55, step(.50, .92, eu) * step(.40, .06, et) * .5])

    def wisp_dye(P, N):
        r = np.random.default_rng(len(P) + 1).beta(1.3, 2.6, len(P))
        return mix(np.tile(lin("#FFF1E4"), (len(P), 1)), lin("#F6C3AE"), r)
    layer("wisps", H, .066 * (1 - .60 * np.clip(et, 0, 1)) * (.45 + .55 * np.clip(root, 0, 1)), root * isear * cup * bare, by_ear(lambda u, t: (-.75 * u, .95 + 0 * u, .34 + 0 * u)), only=("_earin",), lay=.58, clump=(.012, .46), uneven=(.022, .45),
          droop=.05, curl=.0035, frizz=.15, color=wisp_dye, guard=(.22, 1.35, .8, .8), radius=(R[0] * .75, R[1]))
    # brows: hair on the strips, combed outwards
    def brow_dye(P, N):
        r = np.random.default_rng(len(P) + 2)
        return mix(np.tile(lin("#6B2B0E"), (len(P), 1)), lin("#B9602A"), np.clip(r.beta(1.5, 2.4, len(P)) + .12 * r.normal(0, 1, len(P)), 0, 1))
    layer("brows", H, .0165 * np.ones(H.n), np.ones(H.n) * (1 - hid), lambda P, N: np.stack([np.sign(P[:, 0]), 0 * P[:, 0], .30 - 6.0 * (np.abs(P[:, 0]) - E[0] + .02)], 1), only=("_brow",), lay=.60, color=brow_dye,
          clump=(.007, .50), uneven=(.014, .34), droop=.0, frizz=.12, curl=.0008, guard=(.16, 1.45, .85, .8))

    # ---- paws, legs and tail: combed along their bones
    ln = B.attr("fur_len") * (1 - np.maximum(covered(B, cloth["coat"], .10), covered(B, cloth["scarf"], .08)))
    names = {v.index: v.name for v in obs["body"].vertex_groups}
    D, tail, top = np.zeros((B.n, 3)), np.zeros(B.n), np.zeros(B.n)
    bones = rig.data.bones
    way = {b.name: A((b.tail_local - b.head_local).normalized()) for b in bones}
    for i, v in enumerate(obs["body"].data.vertices):
        for e in v.groups:
            nm = names[e.group]
            D[i] += way[nm] * e.weight
            tail[i] += e.weight * nm.startswith("tail_")
            top[i] = max(top[i], e.weight * (nm in ("tail_05", "tail_06")))
    along = lambda P, N: B.at(P, D) + A(0, 0, -.12)
    Bt = B.attr("tint", 4)[:, :3]
    layer("paws", B, LONG * ln, (ln > .004) * (tail < .5) * B.slots("_fur") * (.55 + .45 * step(.24, .17, B.attr("fur_len"))), along, lay=.88, clump=(.0075, .22), uneven=(.030, .10), frizz=.045, curl=.0006, guard=(.03, 1.2, .95, .9), droop=.08, color=lambda P, N: locks_of(B.at(P, Bt), P, 7, .7))

    def tail_dye(P, N):
        """Where the bands and the white tip begin, hairs of both colours stand between each other: the paint on the skin ends in a line."""
        d = g.unit(B.at(P, D))
        off = .013 * fur._waves(P, .016, 41) + np.random.default_rng(len(P)).normal(-.003, .009, len(P))
        return locks_of(B.at(P + d * off[:, None], Bt), P, 6)
    layer("tail", B, LONG * ln * (1 + .25 * top), (ln > .004) * (tail >= .5).astype(float), along, lay=.56, color=tail_dye, clump=(.014, .55), uneven=(.050, .26), droop=.12)
    made += mm_cloth.fibres(obs, count, fine, hair, col)
    # ---- the throat. The scarf hides it at rest; with the chin up it gapes, and there stood skin like china (SH080 f1643, SH070 f1337). The camera sees .66 to .72 m of height, up to 80 degrees from the front
    # (assets/03/test/bare_neck.py, 12 shots): short plush grows there and nowhere else. The neck is one long ring of faces, so place and length are asked at every root. Last of all layers: every other hair keeps its place
    neck = np.zeros(B.n)
    for i, v in enumerate(obs["body"].data.vertices):
        neck[i] = sum(e.weight for e in v.groups if names[e.group] in ("neck", "head"))
    mid = B.V[neck > 0].mean(0)                                                             # the whole tube, as in CHR_marmalade.make()
    wool = lambda P: np.array([(cloth["scarf"].find_nearest(p, .30) or (None,) * 4)[3] or .30 for p in P.tolist()])
    front = lambda P: np.degrees(np.arctan2(np.abs(P[:, 0] - mid[0]), -(P[:, 1] - mid[1])))
    V, _, T, _, _ = H.triangles()
    T = T[part["plush"][T].max(1) > .01]
    plush = count * SHARE["plush"] / float((np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) / 2 * part["plush"][T].mean(1)).sum())      # strands per square metre on the face

    def neck_dye(P, N):                                                                      # hair by hair, like the tail: paint halfway between orange and cream turns yellow
        off = 6 * fur._waves(P, .016, 43) + np.random.default_rng(len(P)).normal(0, 6, len(P))
        return locks_of(throat_tint(P, mid, off), P, 8, .40)
    layer("neck", B, None, (neck > 0) * B.slots("_fur"), lambda P, N: np.stack([.3 * P[:, 0], 0 * P[:, 0] - .1, 0 * P[:, 0] - 1], 1), color=neck_dye, per_m2=THROAT_DENS * plush,
          at=(lambda P: step(.652, .666, P[:, 2]) * step(.742, .732, P[:, 2]) * step(98, 80, front(P)) * (.30 + .70 * step(82, 58, front(P))) * step(.003, .006, wool(P)), lambda P: np.clip(.62 * wool(P), .0030, .0105)),
          lay=.84, clump=(.0065, .16), uneven=(.030, .16), frizz=.075, curl=.0006, guard=(.05, 1.2, .90, .8), droop=.06, radius=(R[0] * 1.5, R[1] * 1.6))      # chin up, the front of the neck stretches to three times its length and the hairs move apart
    for ob in (obs["head"], obs["body"]):
        for sl in ob.material_slots:
            if sl.material and sl.material.name.split(".")[0].endswith(("_fur", "_brow")):
                sl.material = under
    mm_cloth.materials(obs)
    return made
