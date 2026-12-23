"""Seat 04 helpers: node building, mesh building, sources."""
import sys, math, random
sys.path.insert(0, r"{{FOLDER}}/common")
if sys.platform == "win32":
    import ctypes
    _k = ctypes.windll.kernel32; _k.SetPriorityClass(_k.GetCurrentProcess(), 0x4000)
import bpy, numpy as np
from mathutils import Vector, Matrix, noise, Quaternion, Euler
import refuge_common as rc


class G:
    """tiny geometry/shader node builder. Sockets or plain numbers/tuples both accepted as inputs."""
    def __init__(s, name, kind="GeometryNodeTree", tree=None):
        s.t = tree or bpy.data.node_groups.new(name, kind)
        s.x = 0

    def n(s, idn, **props):
        nd = s.t.nodes.new(idn); s.x += 1
        nd.location = ((s.x % 40) * 180, -(s.x // 40) * 260)
        for k, v in props.items():
            setattr(nd, k, v)
        return nd

    def set(s, sock, val):
        if val is None:
            return
        if isinstance(val, bpy.types.NodeSocket):
            s.t.links.new(val, sock)
        elif isinstance(val, bpy.types.Node):
            s.t.links.new(val.outputs[0], sock)
        else:
            sock.default_value = val

    def m(s, op, a, b=None, c=None, clamp=False):
        nd = s.n("ShaderNodeMath", operation=op); nd.use_clamp = clamp
        s.set(nd.inputs[0], a); s.set(nd.inputs[1], b); s.set(nd.inputs[2], c)
        return nd.outputs[0]

    def add(s, a, b): return s.m("ADD", a, b)
    def sub(s, a, b): return s.m("SUBTRACT", a, b)
    def mul(s, a, b): return s.m("MULTIPLY", a, b)
    def div(s, a, b): return s.m("DIVIDE", a, b)

    def v(s, op, a, b=None, c=None, scale=None):
        nd = s.n("ShaderNodeVectorMath", operation=op)
        s.set(nd.inputs[0], a)
        if b is not None: s.set(nd.inputs[1], b)
        if c is not None: s.set(nd.inputs[2], c)
        if scale is not None: s.set(next(i for i in nd.inputs if i.name == "Scale"), scale)
        return nd.outputs["Value"] if op in {"DOT_PRODUCT", "LENGTH", "DISTANCE"} else nd.outputs["Vector"]

    def vscale(s, a, f): return s.v("SCALE", a, scale=f)
    def vadd(s, a, b): return s.v("ADD", a, b)

    def vsum(s, *a):
        r = a[0]
        for q in a[1:]: r = s.vadd(r, q)
        return r

    def xyz(s, x, y, z):
        nd = s.n("ShaderNodeCombineXYZ"); s.set(nd.inputs[0], x); s.set(nd.inputs[1], y); s.set(nd.inputs[2], z)
        return nd.outputs[0]

    def sep(s, v):
        nd = s.n("ShaderNodeSeparateXYZ"); s.set(nd.inputs[0], v); return nd.outputs

    def smooth(s, x, a, b, to0=0.0, to1=1.0, interp="SMOOTHSTEP"):
        nd = s.n("ShaderNodeMapRange"); nd.interpolation_type = interp; nd.clamp = True
        s.set(nd.inputs["Value"], x); s.set(nd.inputs["From Min"], a); s.set(nd.inputs["From Max"], b)
        s.set(nd.inputs["To Min"], to0); s.set(nd.inputs["To Max"], to1)
        return nd.outputs["Result"]

    def attr(s, name, dt="FLOAT"):
        nd = s.n("GeometryNodeInputNamedAttribute", data_type=dt); nd.inputs["Name"].default_value = name
        return nd.outputs["Attribute"]

    def store(s, geo, name, val, dt="FLOAT", dom="POINT"):
        nd = s.n("GeometryNodeStoreNamedAttribute", data_type=dt, domain=dom)
        s.set(nd.inputs["Geometry"], geo); nd.inputs["Name"].default_value = name; s.set(nd.inputs["Value"], val)
        return nd.outputs[0]

    def setpos(s, geo, pos=None, off=None, sel=None):
        nd = s.n("GeometryNodeSetPosition"); s.set(nd.inputs["Geometry"], geo)
        if pos is not None: s.set(nd.inputs["Position"], pos)
        if off is not None: s.set(nd.inputs["Offset"], off)
        if sel is not None: s.set(nd.inputs["Selection"], sel)
        return nd.outputs[0]

    def switch(s, cond, f, t, kind="GEOMETRY"):
        nd = s.n("GeometryNodeSwitch", input_type=kind); s.set(nd.inputs["Switch"], cond)
        s.set(nd.inputs["False"], f); s.set(nd.inputs["True"], t)
        return nd.outputs[0]

    def cmp(s, op, a, b):
        nd = s.n("FunctionNodeCompare", data_type="FLOAT", operation=op); s.set(nd.inputs["A"], a); s.set(nd.inputs["B"], b)
        return nd.outputs[0]

    def sin(s, x): return s.m("SINE", x)

    def sock(s, name, io="INPUT", kind="NodeSocketFloat", default=None):
        it = s.t.interface.new_socket(name, in_out=io, socket_type=kind)
        if default is not None: it.default_value = default
        return it

    def seconds(s):
        return s.n("GeometryNodeInputSceneTime").outputs["Seconds"]


def mod_id(ng, name):
    return next(i.identifier for i in ng.interface.items_tree if getattr(i, "in_out", "") == "INPUT" and i.name == name)


def add_mod(ob, ng, drive_growth=True, **vals):
    md = ob.modifiers.new(ng.name, "NODES"); md.node_group = ng
    for k, v in vals.items():
        getattr(md.properties.inputs, mod_id(ng, k)).value = v          # Blender 5.2: no more md["Socket_n"]
    if drive_growth:
        rc.drive(getattr(md.properties.inputs, mod_id(ng, "Growth")), "value", "growth")
    return md


# ------------------------------------------------------------------ mesh builder
class MB:
    """collects verts/faces with per-vertex float/vector attributes"""
    def __init__(s):
        s.v = []; s.f = []; s.a = {}; s.mi = []

    def vert(s, p, **at):
        i = len(s.v); s.v.append((p[0], p[1], p[2]))
        for k, val in at.items():
            s.a.setdefault(k, {})[i] = val
        return i

    def face(s, *idx, mat=0):
        s.f.append(idx); s.mi.append(mat)

    def mesh(s, name, mats=(), smooth=True):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f)
        for m in mats: me.materials.append(m)
        if s.f:
            me.polygons.foreach_set("material_index", s.mi)
            me.polygons.foreach_set("use_smooth", [smooth] * len(s.f))
        n = len(s.v)
        for k, d in s.a.items():
            smp = next(iter(d.values()))
            if isinstance(smp, (tuple, list, Vector)):
                arr = np.zeros((n, 3), np.float32)
                for i, val in d.items(): arr[i] = tuple(val)
                at = me.attributes.new(k, "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", arr.ravel())
            elif isinstance(smp, int) and not isinstance(smp, bool):
                arr = np.zeros(n, np.int32)
                for i, val in d.items(): arr[i] = val
                at = me.attributes.new(k, "INT", "POINT"); at.data.foreach_set("value", arr)
            else:
                arr = np.zeros(n, np.float32)
                for i, val in d.items(): arr[i] = val
                at = me.attributes.new(k, "FLOAT", "POINT"); at.data.foreach_set("value", arr)
        me.update()
        return me

    def obj(s, name, mats=(), col=None, smooth=True):
        o = bpy.data.objects.new(name, s.mesh(name, mats, smooth))
        if col: col.objects.link(o)
        return o


def points_mesh(name, pos, attrs):
    """mesh of loose verts with numpy attributes"""
    me = bpy.data.meshes.new(name); n = len(pos); me.vertices.add(n)
    me.vertices.foreach_set("co", np.asarray(pos, np.float32).ravel())
    for k, arr in attrs.items():
        arr = np.asarray(arr)
        if arr.ndim == 2:
            at = me.attributes.new(k, "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", arr.astype(np.float32).ravel())
        elif arr.dtype.kind == "i":
            at = me.attributes.new(k, "INT", "POINT"); at.data.foreach_set("value", arr.astype(np.int32))
        else:
            at = me.attributes.new(k, "FLOAT", "POINT"); at.data.foreach_set("value", arr.astype(np.float32))
    me.update()
    return me


def frame_from(d, up=Vector((0, 0, 1))):
    d = Vector(d).normalized()
    a = up.cross(d)
    if a.length < 1e-4: a = Vector((1, 0, 0)).cross(d)
    a.normalize(); b = d.cross(a).normalized()
    return a, b          # a x-ish, b y-ish, perpendicular to d


def src_collection(name, obs):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    for o in obs: c.objects.link(o)
    return c


# ------------------------------------------------------------------ materials
def new_mat(name):
    m = bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear()
    return m, G(None, tree=m.node_tree)


def sh_attr(g, name, typ="GEOMETRY"):
    nd = g.n("ShaderNodeAttribute"); nd.attribute_name = name; nd.attribute_type = typ
    return nd


def ramp(g, fac, stops, interp="LINEAR"):
    nd = g.n("ShaderNodeValToRGB"); cr = nd.color_ramp; cr.interpolation = interp
    while len(cr.elements) < len(stops): cr.elements.new(0.5)
    for e, (p, c) in zip(cr.elements, stops):
        e.position = p; e.color = (*c, 1) if len(c) == 3 else c
    g.set(nd.inputs[0], fac)
    return nd.outputs[0]


def mixc(g, f, a, b, blend="MIX"):
    nd = g.n("ShaderNodeMix", data_type="RGBA", blend_type=blend); nd.clamp_factor = True
    ins = [i for i in nd.inputs if i.type == "RGBA"]
    g.set(nd.inputs[0], f)
    for sck, v in zip(ins, (a, b)):
        g.set(sck, (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v)
    return next(o for o in nd.outputs if o.type == "RGBA")
