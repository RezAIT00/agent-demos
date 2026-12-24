"""06 LANDSCAPE: helpers for my asset modules. Fast meshes from numpy, instancing on points, and the materials only the landscape needs."""
import math

import bpy
import numpy as np

from core.meshkit import srgb  # noqa: F401  (used by the asset modules)
from lib import mat_lib
from lib.mat_nodes import G

TAU = 2 * math.pi


# ================================================================== scene
def start(aid):
    col = bpy.data.collections.new(aid)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(aid, None)
    root.empty_display_size = 0.5
    col.objects.link(root)
    return col, root


def control(aid, col, root, **extra):
    """CTRL_<aid> with the properties of the registry, plus extra ones."""
    from core import registry
    c = bpy.data.objects.new(f"CTRL_{aid}", None)
    c.empty_display_size = 0.3
    c.parent = root
    col.objects.link(c)
    for k, v in {**registry.CONTROLS.get(aid, {}), **extra}.items():
        lo, hi = registry.RANGES.get(k, (0, 1))
        c[k] = float(v)
        c.id_properties_ui(k).update(min=float(lo), max=float(hi), soft_min=float(lo), soft_max=float(hi))
    return c


def visitor(aid, col, root):
    """The control of another asset, for a material that listens to it. When the shot is assembled the copies are joined into one (core/assets.join_copies)."""
    return bpy.data.objects.get(f"CTRL_{aid}") or control(aid, col, root)


# ================================================================== meshes
class Bag:
    """Collects pieces of geometry (numpy) for one mesh. Faces are quads or triangles, given as integer arrays; a triangle in a quad array repeats its last corner."""

    def __init__(self):
        self.V, self.Q, self.M, self.S, self.A, self.n = [], [], [], [], {}, 0

    def add(self, V, F, mat=0, smooth=True, **attrs):
        V, F = np.asarray(V, "f").reshape(-1, 3), np.asarray(F, np.int64)
        if F.shape[1] == 3:
            F = np.concatenate([F, F[:, 2:3]], 1)
        self.V.append(V)
        self.Q.append(F + self.n)
        self.M.append(np.broadcast_to(np.asarray(mat, np.int32), (len(F),)))
        self.S.append(np.full(len(F), bool(smooth)))
        for k in set(self.A) | set(attrs):
            lst = self.A.setdefault(k, [])
            have = sum(len(a) for a in lst)
            if have < self.n:
                lst.append(np.zeros(self.n - have, "f"))
            if k in attrs:
                lst.append(np.broadcast_to(np.asarray(attrs[k], "f"), (len(V),)))
        self.n += len(V)
        return self

    def verts(self):
        return np.concatenate(self.V)

    def attr(self, k):
        lst = self.A.get(k, [])
        have = sum(len(a) for a in lst)
        return np.concatenate(lst + [np.zeros(self.n - have, "f")]) if have < self.n else np.concatenate(lst)

    def mesh(self, name, mats, **attrs):
        V, Q = self.verts(), np.concatenate(self.Q)
        A = {k: self.attr(k) for k in self.A}
        A.update(attrs)
        return mesh(name, V, Q, mats, np.concatenate(self.M), np.concatenate(self.S), A)

    def object(self, name, col, root, mats, **attrs):
        return link(name, self.mesh(name, mats, **attrs), col, root)


def mesh(name, V, Q, mats, mat_index=0, smooth=True, attrs=None):
    """V (n, 3), Q (m, 4) with repeated last corner for triangles. attrs: {name: one float, 3 floats or 4 floats per vertex}."""
    V, Q = np.asarray(V, "f"), np.asarray(Q, np.int32)
    tri = Q[:, 2] == Q[:, 3]
    size = np.where(tri, 3, 4)
    keep = np.ones(Q.shape, bool)
    keep[tri, 3] = False
    loops = Q[keep]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(len(loops))
    me.loops.foreach_set("vertex_index", loops)
    me.polygons.add(len(Q))
    me.polygons.foreach_set("loop_start", np.r_[0, np.cumsum(size)[:-1]].astype(np.int32))
    me.polygons.foreach_set("material_index", np.broadcast_to(np.asarray(mat_index, np.int32), (len(Q),)).astype(np.int32))
    me.polygons.foreach_set("use_smooth", np.broadcast_to(np.asarray(smooth, bool), (len(Q),)).copy())
    for m in mats:
        me.materials.append(m)
    for k, v in (attrs or {}).items():
        v = np.asarray(v, "f")
        kind, field = ("FLOAT", "value") if v.ndim == 1 else ("FLOAT_VECTOR", "vector") if v.shape[1] == 3 else ("FLOAT_COLOR", "color")
        me.attributes.new(k, kind, "POINT").data.foreach_set(field, v.ravel())
    me.update()
    me.validate()
    return me


def link(name, data, col, root=None):
    ob = bpy.data.objects.new(name, data)
    col.objects.link(ob)
    ob.parent = root
    return ob


def grid_faces(nu, nv, wrap=False):
    """Quads of a grid with nu points in a row and nv rows. wrap: the last point of a row joins the first."""
    i, j = np.meshgrid(np.arange(nu if wrap else nu - 1), np.arange(nv - 1))
    i, j = i.ravel(), j.ravel()
    k = (i + 1) % nu
    return np.stack([j * nu + i, j * nu + k, (j + 1) * nu + k, (j + 1) * nu + i], 1)


def frames(P):
    """Tangent, sideways (level) and up for points along a line."""
    T = np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    S = np.stack([T[:, 1], -T[:, 0], np.zeros(len(P))], 1)
    ln = np.linalg.norm(S, axis=1, keepdims=True)
    S = np.where(ln > 1e-6, S / np.maximum(ln, 1e-9), np.array([1.0, 0, 0]))
    return T, S, np.cross(S, T)


def sweep(P, prof, closed=True, scale=None):
    """A cross-section (k, 2) [sideways to the right, up] drawn along P. Returns vertices and faces (closed: the section is a loop)."""
    P, prof = np.asarray(P, float), np.asarray(prof, float)
    T, S, U = frames(P)
    k = len(prof)
    sc = np.ones(len(P)) if scale is None else np.broadcast_to(np.asarray(scale, float), (len(P),))
    V = (P[:, None] + S[:, None] * (prof[None, :, 0:1] * sc[:, None, None]) + U[:, None] * (prof[None, :, 1:2] * sc[:, None, None])).reshape(-1, 3)
    return V, grid_faces(k, len(P), closed)


def tube(P, r, seg=8, squash=1.0, cap=True):
    """A round tube through P with radius r (number or one per point)."""
    P = np.asarray(P, float)
    a = np.linspace(0, TAU, seg, endpoint=False)
    T = np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    up = np.array([0.0, 0.0, 1.0]) if abs(T[0][2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    r = np.broadcast_to(np.asarray(r, float), (len(P),))
    V = []
    for p, t, q in zip(P, T, r):
        s = np.cross(t, up)
        s /= max(np.linalg.norm(s), 1e-9)
        up = np.cross(s, t)
        V.append(p + q * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * up * squash))
    V, F = np.concatenate(V), grid_faces(seg, len(P), True)
    if cap:
        n = len(V)
        V = np.concatenate([V, P[:1], P[-1:]])
        i = np.arange(seg)
        F = np.concatenate([F, np.stack([(i + 1) % seg, i, np.full(seg, n), np.full(seg, n)], 1), np.stack([n - seg + i, n - seg + (i + 1) % seg, np.full(seg, n + 1), np.full(seg, n + 1)], 1)])
    return V, F


def ball(c, r, seg=8, rings=5):
    """An ellipsoid; r is a number or three."""
    th, ph = np.linspace(0, math.pi, rings + 1)[1:-1], np.linspace(0, TAU, seg, endpoint=False)
    V = np.stack([np.outer(np.sin(th), np.cos(ph)), np.outer(np.sin(th), np.sin(ph)), np.outer(np.cos(th), np.ones(seg))], -1).reshape(-1, 3)
    n = len(V)
    V = np.concatenate([V, [[0, 0, 1], [0, 0, -1]]])
    i = np.arange(seg)
    F = np.concatenate([grid_faces(seg, rings - 1, True)[:, ::-1], np.stack([i, (i + 1) % seg, np.full(seg, n), np.full(seg, n)], 1),
                        np.stack([n - seg + (i + 1) % seg, n - seg + i, np.full(seg, n + 1), np.full(seg, n + 1)], 1)])
    return V * np.broadcast_to(np.asarray(r, float), (3,)) + np.asarray(c, float), F


def many(V, F, P, scale=1.0, yaw=None):
    """Copies of one small mesh at the points P: joined, for things that carry their own attribute values. Returns V, F and the copy each vertex belongs to."""
    V, F, P = np.asarray(V, float), np.asarray(F), np.asarray(P, float)
    n, k = len(P), len(V)
    s = np.broadcast_to(np.asarray(scale, float), (n,))[:, None, None]
    W = np.repeat(V[None], n, 0) * s
    if yaw is not None:
        c, q = np.cos(yaw)[:, None], np.sin(yaw)[:, None]
        W = np.stack([W[..., 0] * c - W[..., 1] * q, W[..., 0] * q + W[..., 1] * c, W[..., 2]], -1)
    W = (W + P[:, None]).reshape(-1, 3)
    if F.shape[1] == 3:
        F = np.concatenate([F, F[:, 2:3]], 1)
    return W, (F[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, F.shape[1]), np.repeat(np.arange(n), k)


def box(c, size, yaw=0.0, taper=1.0):
    x, y, z = (0.5 * s for s in size)
    V = np.array([(sx * x * t, sy * y * t, zz * z) for zz, t in ((-1, 1.0), (1, taper)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    q, s = math.cos(yaw), math.sin(yaw)
    V = V @ np.array([[q, s, 0], [-s, q, 0], [0, 0, 1]]) + np.asarray(c, float)
    return V, np.array([(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


# ================================================================== instances
def instancer(name, far=0.0):
    """Geometry nodes: every point of the mesh becomes an instance of the child number `kind` of a collection, turned by `turn` (Euler) and scaled by `size`.
    far: an instance is never smaller than this times its distance from the camera of the scene, so a bulb stays a clear point of light in the wide pictures and does not flicker."""
    name = f"{name}_far{far * 1e5:.0f}" if far else name
    ng = bpy.data.node_groups.get(name)
    if ng:
        return ng
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng["film_key"] = f"06|{name}|1"
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Shapes", in_out="INPUT", socket_type="NodeSocketCollection")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, K = ng.nodes, ng.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    ci = N.new("GeometryNodeCollectionInfo")
    ci.inputs["Separate Children"].default_value = True
    ci.inputs["Reset Children"].default_value = True
    iop = N.new("GeometryNodeInstanceOnPoints")
    iop.inputs["Pick Instance"].default_value = True
    K.new(gi.outputs[0], iop.inputs["Points"])
    K.new(gi.outputs[1], ci.inputs[0])
    K.new(ci.outputs[0], iop.inputs["Instance"])

    def attr(n, kind, sock):
        a = N.new("GeometryNodeInputNamedAttribute")
        a.data_type = kind
        a.inputs["Name"].default_value = n
        K.new(a.outputs[0], sock)
        return a
    attr("kind", "INT", iop.inputs["Instance Index"])
    e2r = N.new("FunctionNodeEulerToRotation")
    attr("turn", "FLOAT_VECTOR", e2r.inputs[0])
    K.new(e2r.outputs[0], iop.inputs["Rotation"])
    size = attr("size", "FLOAT_VECTOR", iop.inputs["Scale"])
    if far:
        cam, info, pos = N.new("GeometryNodeInputActiveCamera"), N.new("GeometryNodeObjectInfo"), N.new("GeometryNodeInputPosition")
        info.transform_space = "RELATIVE"
        K.new(cam.outputs[0], info.inputs["Object"])
        dist, big = N.new("ShaderNodeVectorMath"), N.new("ShaderNodeVectorMath")
        dist.operation, big.operation = "DISTANCE", "MAXIMUM"
        K.new(info.outputs["Location"], dist.inputs[0])
        K.new(pos.outputs[0], dist.inputs[1])
        mul = N.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = far
        K.new(dist.outputs["Value"], mul.inputs[0])
        K.new(size.outputs[0], big.inputs[0])
        K.new(mul.outputs[0], big.inputs[1])
        K.new(big.outputs[0], iop.inputs["Scale"])
    K.new(iop.outputs[0], go.inputs[0])
    return ng


def scatter(name, col, root, shapes, P, kind, turn, size, mats=(), far=0.0, **extra):
    """shapes: a collection whose children are sorted by name. P (n, 3), kind (n,), turn (n, 3), size (n,) or (n, 3)."""
    me = bpy.data.meshes.new(name)
    n = len(P)
    me.vertices.add(n)
    me.vertices.foreach_set("co", np.asarray(P, "f").ravel())
    me.attributes.new("kind", "INT", "POINT").data.foreach_set("value", np.asarray(kind, np.int32))
    me.attributes.new("turn", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.asarray(turn, "f").ravel())
    size = np.asarray(size, "f")
    size = np.repeat(size[:, None], 3, 1) if size.ndim == 1 else size
    me.attributes.new("size", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", size.ravel())
    for k, v in extra.items():                                                   # one or three numbers per instance; the material reads them with kind="INSTANCER"
        v = np.ascontiguousarray(v, "f")
        if v.ndim == 2:
            me.attributes.new(k, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.ravel())
        else:
            me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v)
    for m in mats:
        me.materials.append(m)
    ob = link(name, me, col, root)
    md = ob.modifiers.new("scatter", "NODES")
    md.node_group = instancer("LAND_scatter", far)
    getattr(md.properties.inputs, md.node_group.interface.items_tree["Shapes"].identifier).value = shapes       # Blender 5.2: not md["Socket_1"] any more
    return ob


def shapes_collection(name, meshes):
    """An unlinked collection of prototype objects, in the order given (Collection Info sorts by name)."""
    c = bpy.data.collections.new(name)
    for i, me in enumerate(meshes):
        o = bpy.data.objects.new(f"{name}_{i:02d}", me)
        c.objects.link(o)
    return c


# ================================================================== materials
COOL_TIPS = 0.42                                                                   # the cool light on the points of the Great Tree's needles (tree_material)
MOON_PATH = 0.62                                                                   # how bright the moon lies on the ice (lake_ice)


def new_material(name, key):
    m = bpy.data.materials.get(name)
    if m:
        return m, None
    m = bpy.data.materials.new(name)
    m["film_key"] = f"06|{name}|{key}"
    m.displacement_method = "BUMP"
    g = G(m.node_tree)
    g.m = m
    return m, g


def front(g, control, at, soft=0.04):
    """Light level at a place whose `lit_at` is `at`: 0 off, 1 on, 1.6 for a moment just behind the golden front. `wave` brings light, `dark` takes it away; the
    middle of the soft edge is exactly where lib/fx_front.py says the comet is. At 0 and 1 every last light is off or on."""
    h = 0.5 * soft
    wave, dark = g.driven(control, "wave"), g.driven(control, "dark")
    x = wave + g.step(wave, 0.94, 1.0) * 0.10 - g.step(wave, 0.05, 0.0) * (h + 0.01) - at
    y = at - dark - g.step(dark, 0.94, 1.0) * 0.10 + g.step(dark, 0.05, 0.0) * (h + 0.01)
    flash = g.step(x, -h, 0.005) * g.step(x, 0.055, 0.015) * g.step(wave, 0.99, 0.95)
    return g.step(x, -h, h) * g.step(y, -h, h) * (1.0 + flash * 0.6)


FAR = (26.0, 60.0)                          # metres from the lens: nearer than this 08's own window lamps light the snow, further away it is painted
MOON_FROM = (0.485, 0.620, 0.616)           # where 08's moon stands in SH010 (38 degrees from north to east, 38 up)


def warm_light(g, village, forest, spill, woods, x, y):
    """Colour of the lamplight that falls on a far surface: from the windows (control of the village) and from lit trees and lanterns (control of the forest)."""
    d = g.math("SQRT", x * x + y * y)
    v = spill * front(g, village, g.clamp(d / 150.0)) * g.driven(village, "glow") * g.step(g.camera(), *FAR)
    w = woods * front(g, forest, g.clamp(d / 320.0))
    t = v + w
    return g.vscale(g.mix(g.clamp(t), "#FFA02E", "#FFCB7E"), t * 1.2)


def mist(g, v, low):
    """0..1: how much ground mist lies in front of a place. It gathers in patches between the trees, never in the village and only far from the lens. low: 0..1, near the ground."""
    x, y, z = g.xyz(v)
    n = g.noise(g.vmul(v, (1.0, 1.0, 0.0)), 0.011, 2.0, 0.5)
    dx, dy = x, y + 45.0
    out = g.step(g.math("SQRT", dx * dx + dy * dy * 0.6), 58.0, 100.0)
    return g.step(n, 0.42, 0.62) * out * g.step(g.camera(), 70.0, 210.0) * g.step(z, 62.0, 26.0) * low


MIST = "#7FA4E0"


def snow_land(col, root):
    """Terrain: fresh snow, trodden snow where `path` is 1, rock where `rock` is 1 and the face is steep. Fine bumps fade with distance, so that they never shimmer.
    Far from the lens lamplight lies on it (`spill` from windows, `woods` from lit trees), and mist."""
    m, g = new_material("LAND_snow", "14")
    if g is None:
        return m
    village, forest = visitor("ENV_village", col, root), visitor("ENV_forest", col, root)
    v = g.coords("world")
    x, y, z = g.xyz(v)
    path, rock = g.clamp(g.attr("path")), g.clamp(g.attr("rock"))
    near = g.step(g.camera(), 60.0, 12.0)
    wide, big = g.noise(v, 0.05, 3.0, 0.55), g.noise(v, 0.9, 3.0, 0.55)
    fine = g.noise(v, 14.0, 3.0, 0.65)
    c = g.mix(g.step(big, 0.30, 0.70), "#DDE8FA", "#F0F5FF")
    c = g.mix(g.step(wide, 0.35, 0.70) * 0.30, c, "#C6D8F5")                       # slow change of colour, so that no hillside is one flat blue
    tread = g.noise(v, 3.2, 3.0, 0.6, 0.6)
    c = g.mix(path * g.step(tread, 0.35, 0.65) * 0.55, c, "#BFCFE9")
    c = g.mix(g.clamp(g.attr("hollow")) * 0.75, c, "#8796DC")                       # prints and the shade under the lip of the bank (shore06)
    h = big * 0.030 + fine * 0.010 * near + path * tread * 0.05
    n = g.noise(g.vmul(v, (1.0, 1.0, 2.4)), 0.5, 5.0, 0.62)
    nz = g.xyz(g.geo("Normal"))[2]
    k = rock * g.step(nz + (n - 0.5) * 0.7, 0.84, 0.66)
    c = g.mix(k, c, g.mix(g.step(n, 0.35, 0.65), "#39405E", "#6D738F"))
    fog = mist(g, v, 1.0) * 0.42
    lamp = g.vscale(warm_light(g, village, forest, g.attr("spill"), g.attr("woods"), x, y), g.lerp(big, 0.8, 1.15))
    firs = g.vscale(g.attr("firs", "Vector"), front(g, forest, g.clamp(g.math("SQRT", x * x + y * y) / 320.0)) * 0.42)         # fairy lights in the colours each tree wears (land06.fir_light)
    glow = g.vadd(g.vmul(g.vadd(lamp, firs), c), g.vscale(srgb(MIST)[:3], fog * 0.70))
    p = g.principled(Base_Color=g.mix(fog, c, "#31457F"), Roughness=0.88, Specular_IOR_Level=0.25, Sheen_Weight=0.12, Sheen_Tint="#BFD4FF", Normal=g.bump(g.lerp(k, h, n * 0.5), 0.8, 1.0),
                     Emission_Color=glow, Emission_Strength=1.0)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#D9E4F5")
    return m


def wide(g, control):
    """0..1: how much the Great Tree wears its look for wide or blurred pictures: deep green to teal, less snow, cool lamplight, bulbs in all colours instead of mostly amber (which adds up to brown).
    By itself from 60 to 130 m; a shot that shows the tree out of focus sets CTRL_PRP_greattree["jewel"] = 1."""
    far = g.step(g.camera(), 60.0, 130.0)
    return g.max(far, g.driven(control, "jewel")) if "jewel" in control.keys() else far


def feast(g, control):
    """0..1: the Great Tree in a very bright wide picture (SH100 from f1905), where 07 hangs 96 large bulbs on it. My 3,200 small ones are less than a pixel there and mix to pink-grey, and the snow caps
    are as white as the square: so the small bulbs step back, only the outermost tips stay white, and the needles are a deep teal ground for the large ones. 0 in every other shot."""
    return g.driven(control, "feast") if "feast" in control.keys() else 0.0


def bulb_material(name, control, strength=1.7, twinkle=0.22, sampling="NONE", glass=0.55, instances=False):
    """Fairy lights: one mesh holds many, each with the point attributes `lit_at` and `tint` (its colour); instances=True: one bulb, instanced, with the same two attributes on the instances.
    Off, they are coloured glass that catches the light."""
    m, g = new_material(name, f"{control.name}{strength}{twinkle}{sampling}{glass}{instances}{12 if instances else 11}")
    if g is None:
        return m
    kind = "INSTANCER" if instances else "GEOMETRY"
    at, c = g.attr("lit_at", kind=kind), g.attr("tint", "Color", kind)
    rnd = g.white(w=at * 913.7)
    level = front(g, control, at)
    if "glow" in control.keys():
        level = level * g.driven(control, "glow")
    core = 1.0 - g.facing(None, 0.4)
    beat = 1.0 - twinkle * (g.sin(g.time(3.4) * g.map(rnd, 0, 1, 0.7, 1.4) + rnd * 40.0) * 0.5 + 0.5)
    hot = g.mix(core * core * 0.22, g.hsv(c, 0.5, 1.12, 1.0), g.hsv(c, 0.5, 0.62, 1.3))
    if instances:                                                                  # far away the bulbs are all the colour the tree has: clear points, a good deal brighter
        away = g.step(g.camera(), 60.0, 130.0)
        c = g.mix(wide(g, control), c, g.attr("tint_wide", "Color", kind))
        hot = g.mix(core * core * 0.22, g.hsv(c, 0.5, 1.12, 1.0), g.hsv(c, 0.5, 0.62, 1.3))
        hot, strength = g.mix(away, hot, g.hsv(c, 0.5, 1.25, 1.15)), g.lerp(away, strength, strength * 2.3) * (1.0 - feast(g, control) * 0.72)
    p = g.principled(Base_Color=g.hsv(c, 0.5, 1.0, 0.80), Roughness=0.07, IOR=1.45, Transmission_Weight=glass, Coat_Weight=0.5, Coat_Roughness=0.03,
                     Emission_Color=hot, Emission_Strength=level * beat * (0.35 + 0.9 * core) * strength)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = sampling
    m.diffuse_color = srgb("#FFC25A")
    return m


def bulb_glow(g, control):
    """(colour, level): the light of the thousand bulbs as baked by snow06.lamplight into the attribute `lamp` (on the points of a mesh, or one per instance). It comes with the wave and goes with the dark."""
    z = g.xyz(g.coords("world"))[2]
    level = front(g, control, g.clamp((24.3 - z) / 23.8), 0.20) * g.driven(control, "glow") * g.lerp(g.step(g.camera(), 15.0, 90.0), 0.60, 1.0)
    lamp = g.vadd(g.attr("lamp", "Vector"), g.attr("lamp", "Vector", "INSTANCER"))
    cool = g.vscale((0.30, 1.05, 1.10), g.dot(lamp, (0.30, 0.55, 0.15)))                                 # the same light without its gold
    return g.mix(wide(g, control) * 0.80, lamp, cool), level


def tree_snow_material(control):
    """Snow in heaps on the Great Tree: 02's soft snow with light inside it, plus the light of the bulbs that lie in it."""
    m, g = new_material("TREE_snow", "11")
    if g is None:
        return m
    from types import SimpleNamespace
    P = SimpleNamespace(color="#E4EDFF", vary=0.0, snow=0.0, size=1.0)
    v = g.coords("world")
    c, r, h = mat_lib.snow_parts(g, P, v, "cap")
    crumbs = g.noise(v, 34.0, 5.0, 0.72)                                                               # loose, crumbly snow near a lens, not icing
    dents = g.step(g.noise(v, 11.0, 3.0, 0.6), 0.44, 0.60)
    h = h + mat_lib.near(g, 5, 14) * (crumbs * 0.008 * g.lerp(dents, 0.35, 1.0) + g.noise(v, 150.0, 2.0, 0.6) * 0.0015)      # the other half comes from 02's snow_parts
    c = g.mix(mat_lib.near(g, 5, 14) * g.step(crumbs, 0.46, 0.30) * 0.12, c, "#A9BEE6")
    c = g.mix(g.clamp(g.attr("hollow")) * mat_lib.near(g, 30, 90) * 0.50, c, "#8C9AE0")                # blue-violet in the creases between the lumps
    away = wide(g, control)
    c = g.mix(g.max(away, g.step(g.camera(), 28.0, 80.0)) * g.clamp(g.attr("inner")) * g.lerp(away, 0.80, 0.84), c, g.mix(away, "#1C4A3A", "#12504A"))             # from afar only the tips of the boughs are white: heaps further in take the green of the needles
    c = g.mix(feast(g, control) * g.step(g.attr("inner"), -0.05, 0.30) * 0.85, c, "#0F4A46")                                                   # in SH100 only the very ends of the boughs
    lamp, level = bulb_glow(g, control)
    w, n = mat_lib.glints(g, v, 0.004, 0.08)
    solid = 1.0 - g.attr("loose")                                                # crumbs are open below: light that wanders into them never comes back, they would be grey specks
    s = mat_lib.surface(g, P, c, r, h, spec=0.15, sheen=0.18, sheen_rough=0.6, sss=mat_lib.near(g, 8, 25) * 0.6 * solid, sss_radius=(0.22, 0.45, 1.0), sss_scale=0.05, output=False,
                        emit=g.vmul(lamp, c), emit_strength=level * g.lerp(away, 0.62, 0.34))
    mat_lib.sparkle(g, s, w, n)
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#E4EDFF")
    return m


def bark_material(control):
    """Bark of the Great Tree: long broken plates, deep cracks (`crack` 0..1 from the mesh), grey ridges, snow blown into them near the ground, warm where bulbs hang close."""
    m, g = new_material("TREE_bark", "5")
    if g is None:
        return m
    v = g.coords("world")
    x, y, z = g.xyz(v)
    q = g.vmul(v, (1.0, 1.0, 0.22))
    q = g.vadd(q, g.vscale(g.vsub(g.noise(q, 5.0, 4.0, 0.65, out="Color"), (0.5, 0.5, 0.5)), 0.10))
    e, f = g.voronoi(q, 9.0, "DISTANCE_TO_EDGE"), g.noise(v, 40.0, 4.0, 0.7)
    tone = g.xyz(g.voronoi(q, 9.0, out="Color"))[0]
    k = g.step(e, 0.01, 0.16) * g.map(g.attr("crack"), 0.0, 0.7, 1.0, 0.15)
    c = g.mix(g.clamp(tone * 0.5 + f * 0.7 - 0.1), "#39345A", "#7D7AA6")
    c = g.mix(k, "#14122A", c)
    sn = g.step(g.xyz(g.geo("Normal"))[2] + (f - 0.5) * 0.9 + g.step(z, 0.55, 0.0) * 0.22, 0.52, 0.80)
    c = g.mix(sn, c, "#DCE7FB")
    lamp, level = bulb_glow(g, control)
    p = g.principled(Base_Color=c, Roughness=0.86, Specular_IOR_Level=0.25, Normal=g.bump(g.sqrt(g.clamp(k)) * 0.022 + f * 0.006 + sn * 0.008, 1.0, 1.0), Emission_Color=g.vmul(lamp, c), Emission_Strength=level * 0.8)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#5B4030")
    return m


def limb_material(control):
    """Boughs of the Great Tree near a lens (limb06.limb): blue-violet bark in long plates (`crack` 0..1 from the mesh), pale ridges, frost along the upper side, warm where bulbs hang close."""
    m, g = new_material("TREE_limb", "1")
    if g is None:
        return m
    v, N = g.coords("world"), g.geo("Normal")
    f, big = g.noise(v, 46.0, 4.0, 0.72), g.noise(v, 7.0, 3.0, 0.6)
    k = g.clamp(1.0 - g.attr("crack") * g.map(f, 0.3, 0.7, 0.75, 1.25))
    c = g.mix(g.clamp(big * 0.55 + f * 0.75 - 0.18), "#3A3A66", "#8C8AB8")
    c = g.mix(g.step(k, 0.05, 0.55), "#171A3C", c)
    frost = g.step(g.xyz(N)[2] + (f - 0.5) * 1.0 + (big - 0.5) * 0.7, 0.42, 0.78)
    c = g.mix(frost * 0.92, c, "#DCE8FF")
    lamp, level = bulb_glow(g, control)
    up = g.xyz(N)[2] * 0.5 + 0.5
    sky = g.vscale(srgb("#7FA8F0")[:3], g.lerp(up, 0.03, 0.10) * g.lerp(g.driven(control, "glow"), 0.45, 1.0))      # never plain black against the snow of the square
    p = g.principled(Base_Color=c, Roughness=0.84, Specular_IOR_Level=0.25, Normal=g.bump(g.sqrt(k) * 0.006 + f * 0.005 + frost * 0.006, 1.0, 1.0),
                     Emission_Color=g.vadd(g.vscale(g.vmul(lamp, c), level * 0.8), g.vmul(sky, c)), Emission_Strength=1.0)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#5A5A88")
    return m


def cone_material(control):
    """Fir cones: plum-brown scales, rosy towards the rim (`tip`), frost on the rims that look up."""
    m, g = new_material("TREE_cone", "2")
    if g is None:
        return m
    v, tp = g.coords("world"), g.attr("tip")
    f = g.noise(v, 120.0, 3.0, 0.7)
    c = g.mix(g.clamp(tp * 1.25 - 0.20 + (f - 0.5) * 0.5), "#33202C", "#B27E68")
    frost = g.step(tp + (f - 0.5) * 0.7 + (g.xyz(g.geo("Normal"))[2] - 0.2) * 0.35, 0.90, 1.12)
    c = g.mix(frost, c, "#EAF1FF")
    lamp, level = bulb_glow(g, control)
    p = g.principled(Base_Color=c, Roughness=0.70, Specular_IOR_Level=0.3, Normal=g.bump(f * 0.003, 1.0, 1.0), Emission_Color=g.vmul(lamp, c), Emission_Strength=level * 0.8)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#8A5A6C")
    return m


def tree_material(name="LAND_fir", needle="#1F5A3C", tip="#5E9C5A", snow="#E6EFFF", sss=0.0, land=None, lights=None, lights_level=0.55):
    """Forest trees: one material for wood, needles and snow, chosen by the point attributes `snow` and `wood`. Every tree gets its own shade.
    land = (control of the village, control of the forest): the trees of the valley. Seen from afar they carry more snow on their boughs, an edge of moonlight, lamplight on the side
    of the village (instance attribute `spill`), a glow inside when they wear lights (`lit`), and their feet stand in mist.
    lights = control of the Great Tree: a thousand bulbs shine into its needles, so it is green and golden from inside, and dark when the wave has not come or the star is out."""
    m, g = new_material(name, f"{needle}{tip}{snow}{sss}{bool(land)}{bool(lights)}{lights_level}{20 if land else 21 if lights else 19}")
    if g is None:
        return m
    r = g.oinfo("Random")
    v = g.vadd(g.tc("Object"), g.vec(r * 31.0, r * 17.0, 0.0))
    n, fine = g.noise(v, 0.9, 2.0), g.noise(v, 9.0, 3.0, 0.7)
    green = g.mix(g.clamp(n * 0.7 + fine * 0.6 - 0.15), g.hsv(needle, g.map(r, 0, 1, 0.48, 0.53), 1.0, 0.75), g.mix(0.45, needle, tip))
    tp = None
    if lights:                                                                   # painted clusters: blue-green in the depth, clear green on the way out, mint at the points (attribute `tip` of the needles)
        tp = g.attr("tip")
        far = g.step(g.camera(), 28.0, 80.0)                                       # from afar the points would melt into a pale grey: there the tree is deep green and the bulbs are the colour
        deep = g.mix(g.clamp(n * 0.7 + fine * 0.6 - 0.15), g.hsv(needle, g.map(r, 0, 1, 0.48, 0.53), 1.05, 0.60), g.mix(0.22, needle, tip))
        green = g.mix(g.clamp(tp * 1.05 + (fine - 0.5) * 0.45 + (n - 0.5) * 0.30), g.hsv(needle, g.map(r, 0, 1, 0.50, 0.55), 1.08, 0.50), g.mix(0.80, g.hsv(needle, g.map(r, 0, 1, 0.48, 0.53), 1.0, 1.0), tip))
        away = wide(g, lights)                                                     # and darker and bluer still in the wide pictures
        green = g.mix(away, g.mix(far, green, deep), g.mix(g.clamp(n * 0.7 + fine * 0.6 - 0.15), "#0A4440", "#1E7F66"))
    sn, wood = g.attr("snow"), g.attr("wood")
    k = g.step(sn + (fine - 0.5) * 0.9 * g.step(sn, 0.02, 0.3), 0.30, 0.62)
    more = {}
    if land:
        P, N = g.coords("world"), g.geo("Normal")
        x, y, z = g.xyz(P)
        up = g.xyz(N)[2]
        zl = g.xyz(g.tc("Object"))[2]
        far = g.step(g.camera(), 35.0, 100.0)
        k = g.max(k, g.step(up + (n - 0.5) * 0.7, 0.34, 0.80) * far * g.map(r, 0.0, 1.0, 0.18, 0.80))      # some white, some nearly dark: a wood, not a carpet
        k = g.max(k, g.step(up + (n - 0.5) * 0.6, -0.25, 0.25) * g.attr("white", kind="INSTANCER"))                # snowed under
    c = g.mix(wood, green, "#3C4A5A" if lights else "#54402F")
    if lights:
        k = k * g.lerp(away, 1.0, 0.42) * (1.0 - feast(g, lights) * 0.75)
    c = g.mix(k, c, g.mix(n, snow, "#C6D8F6"))
    if land:
        village, forest = land
        inst = lambda a: g.attr(a, kind="INSTANCER")
        fog = mist(g, P, g.step(zl, 8.0, 1.5)) * 0.92
        edge = g.facing(None, 0.42)
        moon = g.vscale(srgb("#A9CCFF")[:3], edge * edge * g.step(g.dot(N, MOON_FROM), -0.25, 0.55) * (0.10 + k * 0.90) * far * 0.42 * g.step(zl, 0.5, 5.0))
        home = g.norm(g.vsub((0.0, -25.0, 4.0), P))
        lamp = g.vscale(warm_light(g, village, forest, inst("spill"), inst("woods"), x, y), g.map(g.dot(N, home), -0.35, 0.95, 0.12, 1.25) * g.map(zl, 0.0, 9.0, 1.15, 0.55))
        d = g.math("SQRT", x * x + y * y)
        own = g.vscale(g.attr("own", "Vector", "INSTANCER"), inst("lit") * front(g, forest, g.clamp(d / 320.0)) * g.map(fine, 0.38, 0.7, 0.02, 0.26) * g.step(zl, 0.3, 2.5))
        # amber on dark needles is brown: they answer with teal and green; on the snow of a near tree the lamplight is a pale rose, not beige
        glow = g.vadd(lamp, own)
        pale = g.vscale(srgb("#FFE3DC")[:3], g.dot(glow, (0.35, 0.60, 0.05)) * 1.1)
        glow = g.mix(k * g.lerp(far, 0.62, 0.15), glow, pale)
        paint = g.vadd(g.vmul(glow, g.mix(0.14, c, "#2B9A8C")), g.vadd(moon, g.vscale(srgb(MIST)[:3], fog * 0.62)))
        c = g.mix(fog, c, "#31457F")
        more = dict(Emission_Color=paint, Emission_Strength=1.0)
    if lights:
        lamp, level = bulb_glow(g, lights)
        up = g.xyz(g.geo("Normal"))[2] * 0.5 + 0.5                                 # and a breath of cool light from the sky on the points, so that no part of the tree is ever plain black
        sky = g.vscale(srgb("#8CC8FF")[:3], g.max(tp * tp, sn * 0.6) * g.lerp(up, 0.35, 1.0) * g.lerp(g.driven(lights, "glow"), 0.45, 1.0) * g.max(g.lerp(far, 1.0, 0.05), away * 0.55) * COOL_TIPS)
        more = dict(Emission_Color=g.vadd(g.vscale(g.vmul(g.mix(0.10 * (1 - away), c, "#FFFFFF"), lamp), level * lights_level * g.lerp(away, 1.0, 0.55)), g.vmul(g.mix(0.25, c, "#FFFFFF"), sky)), Emission_Strength=1.0)
    p = g.principled(Base_Color=c, Roughness=g.lerp(k, 0.62, 0.9), Specular_IOR_Level=0.22, Sheen_Weight=0.2, Sheen_Tint="#BFD4FF", Normal=g.bump(fine * 0.03 * g.step(g.camera(), 80.0, 20.0), 0.6, 1.0), **more)
    g.output(p.outputs[0])
    if land or lights:
        m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#6F93A0")
    return m


def nest_material(control):
    """The nest beside the star and its boughs: plum-brown bark with pale ridges, frost on everything that looks up, and an edge of the star's gold on the side of the star, so that it reads against the sky."""
    m, g = new_material("TREE_nest", "2")
    if g is None:
        return m
    v, N = g.coords("world"), g.geo("Normal")
    long, fine = g.noise(g.vmul(v, (1.0, 1.0, 2.2)), 16.0, 4.0, 0.68), g.noise(v, 70.0, 4.0, 0.7)
    c = g.ramp(g.clamp(long * 0.75 + fine * 0.45 - 0.10), [(0.25, "#2A1C2E"), (0.48, "#5A3B45"), (0.68, "#8A6058"), (0.85, "#B08A78")])
    up = g.xyz(N)[2]
    frost = g.step(up + (fine - 0.5) * 1.1 + (long - 0.5) * 0.6, 0.45, 0.85)
    c = g.mix(frost * 0.85, c, "#DCE8FF")
    lamp, level = bulb_glow(g, control)
    star = g.vsub((0.0, 0.0, 25.5), v)
    toward = g.step(g.dot(N, g.norm(star)), -0.35, 0.85)
    edge = g.facing(None, 0.5)
    rim = g.vscale(g.mix(edge, srgb("#FFB765")[:3], srgb("#FFE9C2")[:3]), toward * (0.10 + 0.90 * edge * edge) * g.driven(control, "glow") * 0.55)
    sky = g.vscale(srgb("#7FB4FF")[:3], edge * edge * 0.14)
    more = g.vadd(g.vadd(rim, sky), g.vscale(g.vmul(c, lamp), level * 0.5))
    p = g.principled(Base_Color=c, Roughness=g.lerp(frost, 0.80, 0.62), Specular_IOR_Level=0.25, Normal=g.bump(long * 0.012 + fine * 0.004, 0.9, 1.0), Emission_Color=more, Emission_Strength=1.0)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#8A6058")
    return m


def garland_cloth():
    """The channel of the garland: quilted red velvet. Diamonds of 31 cm with gold stitches along their seams, a gold band every 1.24 m with a stitched hem, pile that lies this way and that,
    rubbed smooth and paler in the middle where everybody slides, snow in the folds along both edges. Point attributes `along` (metres) and `across` (-0.45..0.45, before scaling)."""
    m, g = new_material("GARLAND_cloth", "1")
    if g is None:
        return m
    s, t = g.attr("along"), g.attr("across")
    v = g.vec(s, t, 0.0)
    P = g.coords("world")
    a, b = (s + t) / 0.31, (s - t) / 0.31
    da, db = abs(g.fract(a) - 0.5) * 0.31 * 0.7071, abs(g.fract(b) - 0.5) * 0.31 * 0.7071                   # metres from the middle of a diamond; seams where it is largest
    seam = 0.1096 - g.max(da, db)                                                                          # metres to the nearest seam
    puff = g.sqrt(g.map(seam, 0.0, 0.055))
    run = g.lerp(g.step(da, db, db + 0.001), s - t, s + t)                                                 # the way along the seam
    stitch = g.step(seam, 0.0042, 0.0026) * g.step(abs(g.fract(run / 0.034) - 0.5), 0.36, 0.30)
    q = g.fract(s / 1.24) * 1.24
    band = g.step(q, 0.0, 0.004) * g.step(q, 0.124, 0.120)
    hem = g.max(g.step(abs(q - 0.012), 0.004, 0.0025), g.step(abs(q - 0.112), 0.004, 0.0025)) * g.step(abs(g.fract(t / 0.026) - 0.5), 0.36, 0.30)
    lie = g.noise(g.vmul(v, (1.6, 5.0, 1.0)), 1.0, 4.0, 0.62, 0.7)                                         # pile brushed one way or the other
    fine = g.noise(P, 260.0, 2.0, 0.6)
    worn = g.step(abs(t), 0.27, 0.05) * g.step(g.noise(g.vmul(v, (0.55, 9.0, 1.0)), 1.0, 5.0, 0.65), 0.38, 0.66)
    snow = g.step(abs(t) + (g.noise(P, 5.5, 5.0, 0.62) - 0.5) * 0.36 - worn * 0.2, 0.385, 0.425)
    red = g.mix(g.step(lie, 0.32, 0.68), "#5E0A14", "#A5141F")
    red = g.mix(g.step(seam, 0.020, 0.0) * 0.75, red, "#33040B")
    red = g.mix(worn * 0.55, red, "#B9474A")
    gold = g.mix(g.noise(g.vmul(v, (260.0, 12.0, 1.0)), 1.0, 1.0), "#B5781F", "#E9B653")
    thread = g.clamp(stitch * (1 - band) + band)
    c = g.mix(thread, red, gold)
    c = g.mix(snow, c, "#E8F0FF")
    high = puff * 0.016 * (1 - band) + stitch * 0.0015 + band * 0.010 + hem * 0.0015 + fine * 0.0008 + snow * (0.012 + 0.006 * g.noise(P, 30.0, 3.0))
    c = g.mix(hem * (1 - snow), c, "#FFE2A0")
    p = g.principled(Base_Color=c, Roughness=g.lerp(snow, g.lerp(thread, g.lerp(worn, 0.90, 0.55), 0.38), 0.75), Metallic=thread * (1 - snow) * 0.35, Specular_IOR_Level=0.35,
                     Sheen_Weight=(1 - thread) * (1 - snow) * (1 - worn * 0.7) * 0.9, Sheen_Roughness=0.35, Sheen_Tint="#FF8A86", Normal=g.bump(high, 1.0, 1.0))
    g.output(p.outputs[0])
    m.diffuse_color = srgb("#8E121C")
    return m


def garland_hull():
    """The body of the garland under its fir coat. Where the coat is thin it must read as deep, dark twigs, not as a surface."""
    m, g = new_material("GARLAND_hull", "3")
    if g is None:
        return m
    v = g.coords("world")
    w = g.vadd(v, g.vscale(g.vsub(g.noise(v, 7.0, 3.0, 0.6, out="Color"), (0.5, 0.5, 0.5)), 0.22))
    a, b = g.noise(g.vmul(w, (1.0, 0.16, 0.6)), 75.0, 3.0, 0.7), g.noise(g.vmul(w, (0.2, 1.0, 0.7)), 62.0, 3.0, 0.7)
    k = g.max(g.step(a, 0.50, 0.68), g.step(b, 0.52, 0.70))
    hole = g.step(g.noise(v, 9.0, 3.0, 0.6), 0.40, 0.62)
    c = g.mix(k, "#0B2A33", g.mix(hole, "#14584F", "#2F9A80"))                       # seen from below in SH080 f1530 it fills a fifth of the picture: deep teal with twigs in it, never black
    p = g.principled(Base_Color=c, Roughness=0.85, Specular_IOR_Level=0.12, Normal=g.bump(k * 0.020 + hole * 0.03, 1.0, 1.0),
                     Emission_Color=g.vmul(g.mix(0.25, c, "#FFFFFF"), srgb("#8CC8FF")[:3]), Emission_Strength=g.lerp(k, 0.035, 0.150))
    g.output(p.outputs[0])
    m.diffuse_color = srgb("#0C2A1C")
    m.cycles.emission_sampling = "NONE"
    return m


def garland_cord():
    """The lip of the garland: a twisted cord of gold thread, snow in its grooves here and there."""
    m, g = new_material("GARLAND_cord", "1")
    if g is None:
        return m
    s, t = g.attr("along"), g.attr("across")
    P = g.coords("world")
    w = abs(g.fract(s / 0.075 + t / 0.11) - 0.5) * 2.0
    strand = g.sqrt(1.0 - w * w)
    thread = g.noise(g.vec(s * 60.0 - t * 40.0, s * 6.0 + t * 9.0, 0.0), 1.0, 2.0)
    N = g.xyz(g.geo("Normal"))[2]
    snow = g.step(N + (g.noise(P, 6.0, 4.0, 0.62) - 0.5) * 1.6 - strand * 0.12, 0.86, 1.04)
    c = g.mix(g.clamp(strand * 0.8 + thread * 0.4 - 0.1), "#6E430F", "#E6AE48")
    p = g.principled(Base_Color=g.mix(snow, c, "#E8F0FF"), Roughness=g.lerp(snow, 0.36, 0.75), Metallic=(1 - snow) * 0.55, Normal=g.bump(strand * 0.012 + thread * 0.0012 + snow * 0.008, 1.0, 1.0))
    g.output(p.outputs[0])
    m.diffuse_color = srgb("#D79B34")
    return m


def lake_ice(col, root, **look):
    """02's lake ice with the moon in it as real ice shows it: not a disc but a path of silver pieces, long towards the lens. Only the few degrees round the mirrored moon change, where
    there is nothing but sky; village, tree and lights keep the clean mirror. The path is painted (no noise, no ray can miss it) and goes on and off with CTRL_ENV_sky["moon"]."""
    from core.standin_world import MOON
    from lib import mat_lib
    m = bpy.data.materials.get("LAKE_ice")
    if m:
        return m
    m = mat_lib.fork(mat_lib.get("ice_lake", **look), "LAKE_ice")
    m["film_key"] = f"06|LAKE_ice|3|{sorted(look.items())}"
    g = G(m.node_tree, clear=False)
    g.m = m
    p = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    v = g.coords("world")
    x, y, z = g.xyz(v)
    ix, iy, iz = g.xyz(g.geo("Incoming"))                                           # towards the lens
    mx, my, mz = g.xyz(g.norm(g.vsub(MOON, v)))
    # 1. the clean mirror lets go of the disc: how far the mirrored ray misses the moon (which is 2.8 degrees in radius)
    hit = ix * mx * -1.0 - iy * my + iz * mz
    off = g.step(hit, math.cos(math.radians(7.5)), math.cos(math.radians(4.2)))
    sock = p.inputs["Specular IOR Level"]
    spec = sock.default_value
    g.put(sock, (1.0 - off) * spec)
    # 2. the slope the ice would need here to throw the moon at the lens, against the slope it has: long low waves, small ones on top
    hz = g.max(iz + mz, 0.02)
    sx, sy = (ix + mx) / hz, (iy + my) / hz
    far = g.step(g.camera(), 25.0, 110.0)
    q = g.vmul(v, (1.0, 1.0, 0.0))
    a, b, _ = g.xyz(g.noise(q, 0.55, 2.0, 0.55, 0.3, out="Color"))
    c, d, _ = g.xyz(g.noise(g.vadd(q, (31.0, 7.0, 0.0)), 2.6, 2.0, 0.6, 0.2, out="Color"))
    fine = g.lerp(far, 0.075, 0.050)
    wx, wy = sx + (a - 0.5) * 0.17 + (c - 0.5) * fine, sy + (b - 0.5) * 0.17 + (d - 0.5) * fine
    near2 = wx * wx + wy * wy
    glint = g.math("EXPONENT", near2 * (-1.0 / (2 * 0.017 ** 2)))
    halo = g.math("EXPONENT", (sx * sx + sy * sy) * (-1.0 / (2 * 0.062 ** 2)))
    frost = g.map(g.noise(q, 1.1, 3.0, 0.6), 0.35, 0.65, 0.55, 1.0)                       # dull places in the ice
    k = (glint * 0.85 + halo * 0.10) * frost * g.driven(visitor("ENV_sky", col, root), "moon")
    g.put(p.inputs["Emission Color"], g.mix(g.clamp(glint), "#8FB2F0", "#F1F4FF"))
    g.put(p.inputs["Emission Strength"], k * MOON_PATH)
    # 3. from above (SH010 f85 to f230, SH130; not from the 30 cm of SH040) real ice mirrors only a sixth of the sky and looks black. There it gets a mirror of its own, clear dark patches, turquoise depth
    #    and swarms of large frozen bubbles
    above = g.step(iz, 0.07, 0.20)
    old = p.inputs["Base Color"].links[0].from_socket
    big = g.noise(q, 0.105, 3.0, 0.55, 0.6)
    clear = g.step(big, 0.50, 0.60)
    depth = g.mix(clear, g.mix(g.noise(q, 0.42, 4.0, 0.62, 1.2), "#0F5F86", "#3FB4C4"), "#062A52")
    bd, bc = g.voronoi(g.vadd(q, g.vscale(g.vsub(g.noise(q, 1.6, 2.0, out="Color"), (0.5, 0.5, 0.5)), 0.25)), 1.15, out=("Distance", "Color"), dims="2D")
    size = g.map(g.xyz(bc)[1], 0, 1, 0.07, 0.30)
    bubble = g.step(bd, size, size * 0.75) * g.map(bd / size, 0.3, 1.0, 0.35, 1.0) * (g.xyz(bc)[0] > 0.45) * g.step(g.noise(g.vadd(q, (9.0, 40.0, 0.0)), 0.13, 2.0), 0.50, 0.60)
    depth = g.mix(bubble * 0.75, depth, "#BDEBF2")
    snowy = g.step(g.xyz(old)[0], 0.30, 0.62)                                      # where the old picture is white (snow, cracks) it stays
    g.put(p.inputs["Base Color"], g.mix(above * (1.0 - snowy), old, g.mix(0.70, old, depth)))
    out = next(n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
    body = out.inputs["Surface"].links[0].from_socket
    N = p.inputs["Normal"].links[0].from_socket if p.inputs["Normal"].links else None
    mirror = g.shader("ShaderNodeBsdfGlossy", Color="#EAF4FF", Roughness=0.055, Normal=N)
    g.put(out.inputs["Surface"], g.mixsh(above * (1.0 - snowy) * (1.0 - bubble * 0.6) * g.lerp(clear, 0.34, 0.56) * (1.0 - off), body, mirror))      # `off`: no moon disc in this one either
    m.cycles.emission_sampling = "NONE"
    return m


def ice_marks_material():
    """Thin strips on the ice: scratches of the blades (kind 0) are frost, seams of the cracks (kind 1) are pale refrozen ice. Both let some of the ice through, more so far away."""
    m, g = new_material("LAKE_marks", "2")
    if g is None:
        return m
    rink = g.attr("kind") > 1.5                                                    # 2: ways that were skated a hundred times, a white bloom on the ice; one sees them from above only
    kind = g.min(g.attr("kind"), 1.0)
    v = g.coords("world")
    worn = g.step(g.noise(v, 9.0, 3.0, 0.6), 0.32, 0.62)
    above = g.step(g.xyz(g.geo("Incoming"))[2], 0.07, 0.20) * g.map(g.noise(v, 0.8, 3.0, 0.6), 0.36, 0.60, 0.25, 0.80)
    p = g.principled(Base_Color=g.mix(kind, "#E9F3FF", "#BFE3F2"), Roughness=g.lerp(kind, 0.65, 0.22), Alpha=g.lerp(rink, g.lerp(kind, g.lerp(worn, 0.30, 0.85), g.lerp(worn, 0.18, 0.60)), above))
    g.output(p.outputs[0])
    return m


def ashlar(col, root):
    """Stone of the viaduct: courses of dressed blocks 0.5 m high, each with its own grey, snow in the joints and on every ledge, warm where a lantern hangs (`lamp`)."""
    m, g = new_material("LAND_ashlar", "3")
    if g is None:
        return m
    forest = visitor("ENV_forest", col, root)
    v = g.coords("world")
    x, y, z = g.xyz(v)
    N = g.geo("Normal")
    nx, ny, nz = g.xyz(N)
    along = g.lerp(g.step(abs(nx), 0.80, 0.90), g.atan2(x, (y + 50.4) * -1.0) * 129.6, y)       # the track is an arc of 129.6 m round (0, -50.4)
    q = z / 0.52
    row = g.floor(q)
    u = along / 1.05 + g.white(w=row * 3.7) * 0.9 + row * 0.5
    cell = g.vec(g.floor(u), row, 0.0)
    a, b = g.fract(u), g.fract(q)
    edge = g.min(g.min(a, 1.0 - a) * 1.05, g.min(b, 1.0 - b) * 0.52)                              # metres to the joint
    n, fine = g.noise(v, 1.6, 3.0, 0.6), g.noise(v, 11.0, 3.0, 0.65)
    joint = g.step(edge + (fine - 0.5) * 0.03, 0.045, 0.012)
    tone = g.white(v=cell)
    c = g.mix(tone, "#6F6E86", "#A8A3AE")
    c = g.mix(g.step(g.white(v=g.vadd(cell, (7.0, 3.0, 0.0))), 0.80, 0.86), c, "#8C7F86")
    c = g.mix(g.step(n, 0.45, 0.75) * 0.45, c, "#565A78")
    snow = g.max(g.step(nz + (fine - 0.5) * 0.5, 0.45, 0.70), g.max(joint * g.step(n, 0.40, 0.55) * 0.85, g.step(b + (n - 0.5) * 0.35, 0.90, 0.99) * g.step(n, 0.42, 0.52)))
    c = g.mix(joint * 0.7, c, "#3E405C")
    c = g.mix(snow, c, "#E3ECFC")
    d = g.math("SQRT", x * x + y * y)
    warm = g.vscale(g.mix(g.clamp(g.attr("lamp")), "#FF9A3C", "#FFCB86"), g.attr("lamp") * front(g, forest, g.clamp(d / 320.0)))
    sky = g.vscale(srgb("#5C86D8")[:3], g.step(ny * -1.0, 0.2, 1.0) * 0.045)                      # snow light from the white slope across: the side in shade is not black
    p = g.principled(Base_Color=c, Roughness=0.9, Specular_IOR_Level=0.2, Normal=g.bump(g.step(edge, 0.0, 0.07) * 0.05 + fine * 0.012 + snow * 0.02, 0.9, 1.0), Emission_Color=g.vmul(g.vadd(warm, sky), c), Emission_Strength=1.0)
    g.output(p.outputs[0])
    m.cycles.emission_sampling = "NONE"
    m.diffuse_color = srgb("#8A8794")
    return m
