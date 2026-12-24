"""02 LOOKDEV: growing fur. Hair curves on any mesh, groomed by functions, following the mesh when it is posed.

    from lib import fur
    coat = fur.grow("CHR_x_fur", head, 120000, length=0.03, color=paint, flow=comb, material=mat_lib.get("fur", attr="fur_col"))

ob        mesh object the fur grows on (read in rest pose, object space). Its skin should have mat_lib.get("fur", mode="skin", ...) in the fur's own colour
count     strands
length, lay, dens     numbers, or functions f(P, N) -> array (P, N: root positions and normals, (n, 3) arrays)
          length metres; lay 0 upright .. 1 flat on the skin; dens 0..1 where fur grows (0 round eyes, nose, paws)
flow      f(P, N) -> (n, 3) direction the fur is combed in; default down and a little back
color     f(P, N) -> (n, 3) linear RGB per strand, or the name of a colour attribute of the mesh ("tint"); stored as the curve attribute "fur_col"
only      names (or parts of names) of the materials fur grows on, for example ("_fur",); default everywhere
guard     (share, length, lay, radius): the longer, straighter, thinner hairs that stand out of the undercoat and catch the back light; factors on the normal strand
uneven    (size in metres, strength): patches where the coat is longer, shorter or turned a little, so that it never looks cut
clump     (size in metres, strength 0..1): tufts, and bigger tufts of three times that size. curl: metres of sideways wave. frizz: loose hairs. droop: how far gravity bends the tips
radius    (root, tip) in metres. points: per strand; 6 is enough for short fur
follow    True: the fur follows an armature or shape keys. This needs a UV map that does not overlap: `uv`, or by default one made here ("fur_uv": every face gets its own little square)
"""
import bpy
import numpy as np
from mathutils import kdtree


def _f(v, P, N):
    return np.asarray(v(P, N) if callable(v) else np.full(len(P), v), float)


def _unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)


def mesh_arrays(ob):
    me = ob.data
    me.calc_loop_triangles()
    n, t = len(me.vertices), len(me.loop_triangles)
    V, VN = np.empty(n * 3), np.empty(n * 3)
    me.vertices.foreach_get("co", V)
    me.vertices.foreach_get("normal", VN)
    T, TL = np.empty(t * 3, int), np.empty(t * 3, int)
    me.loop_triangles.foreach_get("vertices", T)
    me.loop_triangles.foreach_get("loops", TL)
    return V.reshape(-1, 3), VN.reshape(-1, 3), T.reshape(-1, 3), TL.reshape(-1, 3)


def points(ob, *mats):
    """Vertices of the faces whose material name contains one of `mats` (all of them without)."""
    me = ob.data
    ids = [i for i, m in enumerate(me.materials) if not mats or any(w in m.name for w in mats)]
    V = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", V)
    return V.reshape(-1, 3)[sorted({v for p in me.polygons if p.material_index in ids for v in p.vertices})]


def away(*sets):
    """f(P) -> distance in metres from each root to the nearest of these points: for bare rims round eyes, nose, lips, hat and scarf."""
    S = np.concatenate(sets)
    kd = kdtree.KDTree(len(S))
    for i, p in enumerate(S):
        kd.insert(p, i)
    kd.balance()
    return lambda P: np.fromiter((kd.find(p)[2] for p in P), float, len(P))


def _waves(P, size, seed):
    """Smooth random values about -1..1 that change over `size` metres."""
    r = np.random.default_rng(seed)
    K = r.normal(0, 1, (7, 3))
    K = K / np.linalg.norm(K, axis=1, keepdims=True) * r.uniform(0.6, 1.6, (7, 1)) * 3.14 / size
    return np.sin(P @ K.T + r.uniform(0, 6.283, 7)).sum(1) / 2.6


def comb_down(P, N):
    return np.tile((0.0, 0.35, -1.0), (len(P), 1))


def grow(name, ob, count, length=0.03, color=None, flow=comb_down, material=None, lay=0.62, dens=None, clump=(0.012, 0.45), curl=0.0015, frizz=0.10, droop=0.18, radius=(0.00032, 0.00004),
         guard=(0.13, 1.50, 0.86, 0.75), uneven=(0.045, 0.26), points=7, seed=1, follow=False, uv=None, collection=None, only=None):
    rng = np.random.default_rng(seed)
    V, VN, T, TL = mesh_arrays(ob)
    A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    area = np.linalg.norm(np.cross(B - A, C - A), axis=1)
    if only:
        me = ob.data
        good = np.array([any(w in (m.name if m else "") for w in only) for m in me.materials])
        slot, poly = np.empty(len(me.polygons), int), np.empty(len(T), int)
        me.polygons.foreach_get("material_index", slot)
        me.loop_triangles.foreach_get("polygon_index", poly)
        area = area * good[slot[poly]]

    def scatter(n):
        tri = rng.choice(len(T), n, p=area / area.sum())
        r1, r2 = np.sqrt(rng.random(n)), rng.random(n)
        w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
        P = np.einsum("ij,ijk->ik", w, V[T[tri]])
        N = _unit(np.einsum("ij,ijk->ik", w, VN[T[tri]]))
        if dens is None:
            return tri, w, P, N
        ok = rng.random(n) < _f(dens, P, N)
        return tri[ok], w[ok], P[ok], N[ok]

    def shape(P, N, wild, long=None):
        n = len(P)
        L = np.maximum(_f(length, P, N), 1e-5) * rng.uniform(0.70, 1.12, n)
        if uneven:
            L = L * np.clip(1 + uneven[1] * _waves(P, uneven[0], seed + 11), 0.45, 1.8)
        D = np.asarray(flow(P, N), float)
        D = _unit(D - (D * N).sum(1, keepdims=True) * N)
        lying = _f(lay, P, N) + rng.normal(0, 0.05, n)
        if uneven:
            a = (uneven[1] * 1.3 * _waves(P, uneven[0] * 1.4, seed + 12))[:, None]
            D = D * np.cos(a) + np.cross(N, D) * np.sin(a)
        if long is not None:
            L, lying = np.where(long, L * guard[1] * rng.uniform(0.75, 1.15, n), L), np.where(long, lying * guard[2], lying)
        k = np.clip(lying, 0, 0.97)[:, None]
        start = _unit(N * (1 - k) + D * k * 0.75 + rng.normal(0, wild, (n, 3)))
        end = _unit(N * (1 - k) * (0.35 if long is None else np.where(long, 0.10, 0.35)[:, None]) + D * k + np.array([0, 0, -droop]) * (1.0 if long is None else np.where(long, 1.8, 1.0)[:, None]) + rng.normal(0, wild, (n, 3)))
        t = np.linspace(0, 1, points)[None, :, None]
        X = P[:, None] + L[:, None, None] * (start[:, None] * (t - t * t / 2) + end[:, None] * (t * t / 2)) * 1.05
        return X, L, D
    tri, w, P, N = scatter(int(count))
    long = rng.random(len(P)) < guard[0] if guard else np.zeros(len(P), bool)
    X, L, D = shape(P, N, np.where(long, frizz * 1.3, frizz)[:, None], long if guard else None)
    for size, strength in ((clump[0] * 3, clump[1] * 0.45), clump) if clump and clump[1] else ():
        nc = max(8, int(area.sum() / 2 / size ** 2))
        _, _, CP, CN = scatter(nc)
        CX, _, _ = shape(CP, CN, 0.05)
        kd = kdtree.KDTree(len(CP))
        for i, p in enumerate(CP):
            kd.insert(p, i)
        kd.balance()
        near = np.fromiter((kd.find(p)[1] for p in P), int, len(P))
        same = (CN[near] * N).sum(1) > 0.3                                          # never pull a strand through an ear or a lip
        t = np.linspace(0, 1, points)
        pull = (t ** 1.6)[None, :, None] * (strength * rng.uniform(0.35, 1.25, len(P)) * same * np.where(long, 0.45, 1.0))[:, None, None]
        X = X + (CX[near] - X) * np.clip(pull, 0, 0.92)
    if curl:
        side = _unit(np.cross(N, D))
        ph, fr = rng.uniform(0, 6.283, len(P)), rng.uniform(0.7, 1.6, len(P))
        t = np.linspace(0, 1, points)[None, :]
        X = X + side[:, None] * (np.sin(ph[:, None] + t * fr[:, None] * 6.283) * t * curl)[..., None]
    if isinstance(color, str):
        at = ob.data.attributes[color]
        ca = np.empty(len(at.data) * 4, "f")
        at.data.foreach_get("color", ca)
        ca = ca.reshape(-1, 4)[:, :3]
        own = np.einsum("ij,ijk->ik", w, ca[(T if at.domain == "POINT" else TL)[tri]])
        color = lambda P_, N_: own
    c = bpy.data.hair_curves.new(name)
    c.add_curves([points] * len(P))
    c.points.foreach_set("position", X.astype("f").ravel())
    t = np.linspace(0, 1, points)
    R = (radius[1] + (radius[0] - radius[1]) * (1 - t ** 1.7))[None] * (rng.uniform(0.75, 1.2, len(P)) * (np.where(long, guard[3], 1.0) if guard else 1.0))[:, None]
    c.points.foreach_set("radius", R.astype("f").ravel())
    if color is not None:
        a = c.attributes.new("fur_col", "FLOAT_COLOR", "CURVE")
        a.data.foreach_set("color", np.c_[np.asarray(color(P, N), float) * np.where(long, 1.10, 1.0)[:, None], np.ones(len(P))].astype("f").ravel())
    if material:
        c.materials.append(material)
    o = bpy.data.objects.new(name, c)
    (collection or (ob.users_collection or [bpy.context.scene.collection])[0]).objects.link(o)
    o.parent = ob
    o["film_fur"] = len(P)
    if follow:
        me = ob.data
        lay_ = me.uv_layers[uv] if uv else _atlas(me)
        U = np.empty(len(me.loops) * 2, "f")
        lay_.uv.foreach_get("vector", U)
        U = np.einsum("ij,ijk->ik", w, U.reshape(-1, 2)[TL[tri]])
        a = c.attributes.new("surface_uv_coordinate", "FLOAT2", "CURVE")
        a.data.foreach_set("vector", U.astype("f").ravel())
        c.surface, c.surface_uv_map = ob, lay_.name
        ob.add_rest_position_attribute = True
        o.modifiers.new("follow", "NODES").node_group = _follow_group()
    return o


def _atlas(me):
    """A UV map only the fur uses: every face lies in a square of its own, so nothing can overlap."""
    lay = me.uv_layers.get("fur_uv")
    if lay is None:
        keep = me.uv_layers.active
        lay = me.uv_layers.new(name="fur_uv", do_init=False)
        if keep:
            me.uv_layers.active = keep
        n, m = len(me.polygons), len(me.loops)
        start, total = np.empty(n, int), np.empty(n, int)
        me.polygons.foreach_get("loop_start", start)
        me.polygons.foreach_get("loop_total", total)
        side = int(np.ceil(np.sqrt(n)))
        face = np.repeat(np.arange(n), total)
        a = 6.28318 * ((np.arange(m) - start[face]) + 0.5) / total[face]
        U = np.stack([(face % side + 0.5 + 0.42 * np.cos(a)) / side, (face // side + 0.5 + 0.42 * np.sin(a)) / side], 1)
        lay.uv.foreach_set("vector", U.astype("f").ravel())
    return lay


def _follow_group():
    t = bpy.data.node_groups.get("FUR_follow")
    if t is None:
        t = bpy.data.node_groups.new("FUR_follow", "GeometryNodeTree")
        t["film_key"] = "FUR_follow"
        t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
        t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        a, d, b = t.nodes.new("NodeGroupInput"), t.nodes.new("GeometryNodeDeformCurvesOnSurface"), t.nodes.new("NodeGroupOutput")
        t.links.new(a.outputs[0], d.inputs[0])
        t.links.new(d.outputs[0], b.inputs[0])
    return t
