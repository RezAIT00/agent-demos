"""07. Geometry node graphs written as formulas, for effects that are a pure function of the frame number (no simulation, no cache, any frame alone).

    g = Graph("FX_x")                       a GeometryNodeTree with Geometry in and out
    t = g.frame()                           an expression; + - * / and the functions below work on numbers, sockets and 3-tuples
    g.out(g.points(geo, position=p, radius=r))
"""
import math

import bpy

from core import meshkit as mk

SOCK = bpy.types.NodeSocket


class X:
    """A socket used in a formula. v: it is a vector."""

    def __init__(self, g, s, v=False):
        self.g, self.s, self.v = g, s, v

    def __add__(self, o): return self.g.op("ADD", self, o)
    def __radd__(self, o): return self.g.op("ADD", o, self)
    def __sub__(self, o): return self.g.op("SUBTRACT", self, o)
    def __rsub__(self, o): return self.g.op("SUBTRACT", o, self)
    def __mul__(self, o): return self.g.op("MULTIPLY", self, o)
    def __rmul__(self, o): return self.g.op("MULTIPLY", o, self)
    def __truediv__(self, o): return self.g.op("DIVIDE", self, o)
    def __rtruediv__(self, o): return self.g.op("DIVIDE", o, self)
    def __neg__(self): return self.g.op("MULTIPLY", self, -1.0)
    def __lt__(self, o): return self.g.op("LESS_THAN", self, o)
    def __gt__(self, o): return self.g.op("GREATER_THAN", self, o)


def _vec(a):
    return a.v if isinstance(a, X) else hasattr(a, "__len__")


class Graph:
    def __init__(self, name):
        self.t = bpy.data.node_groups.new(name, "GeometryNodeTree")
        self.t.is_modifier = True
        self.t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
        self.t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        self.N, self.K = self.t.nodes, self.t.links
        self.gi, self.go = self.N.new("NodeGroupInput"), self.N.new("NodeGroupOutput")
        self.geo = self.gi.outputs[0]
        self._t = None

    def new(self, idname, **props):
        n = self.N.new(idname)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if isinstance(v, X):
            v = v.s
        if isinstance(v, SOCK):
            self.K.new(v, sock)
        elif v is not None:
            sock.default_value = v

    def out(self, geo):
        self.K.new(geo, self.go.inputs[0])
        return self.t

    # ---- arithmetic
    def op(self, name, a, b=None, c=None):
        va, vb = _vec(a), b is not None and _vec(b)
        if not va and not vb:
            n = self.new("ShaderNodeMath", operation=name)
            for i, q in enumerate((a, b, c)):
                if q is not None:
                    self.put(n.inputs[i], q)
            return X(self, n.outputs[0])
        if name in ("MULTIPLY", "DIVIDE") and va != vb:              # vector and number
            if not va:
                a, b = b, a
            n = self.new("ShaderNodeVectorMath", operation="SCALE")
            self.put(n.inputs[0], a)
            self.put(n.inputs["Scale"], b if name == "MULTIPLY" else (1.0 / b if not isinstance(b, X) else 1.0 / b))
            return X(self, n.outputs[0], True)
        n = self.new("ShaderNodeVectorMath", operation=name)
        for i, q in enumerate((a, b, c)):
            if q is not None:
                self.put(n.inputs[i], q if _vec(q) else self.xyz(q, q, q))
        return X(self, n.outputs[0], True)

    def f(self, name, a, b=None, c=None): return self.op(name, a, b, c)
    def sin(self, a): return self.op("SINE", a)
    def cos(self, a): return self.op("COSINE", a)
    def exp(self, a): return self.op("EXPONENT", a)
    def pow(self, a, b): return self.op("POWER", a, b)
    def sqrt(self, a): return self.op("SQRT", a)
    def abs(self, a): return self.op("ABSOLUTE", a)
    def fract(self, a): return self.op("FRACT", a) if not _vec(a) else self.op("FRACTION", a)
    def min(self, a, b): return self.op("MINIMUM", a, b)
    def max(self, a, b): return self.op("MAXIMUM", a, b)
    def floor(self, a): return self.op("FLOOR", a)
    def atan2(self, a, b): return self.op("ARCTAN2", a, b)

    def length(self, a):
        n = self.new("ShaderNodeVectorMath", operation="LENGTH")
        self.put(n.inputs[0], a)
        return X(self, n.outputs["Value"])

    def dot(self, a, b):
        n = self.new("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return X(self, n.outputs["Value"])

    def step(self, a, lo, hi, x0=0.0, x1=1.0):
        """Smooth ramp: x0 where a <= lo, x1 where a >= hi (lo may be larger than hi)."""
        n = self.new("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        for k, v in (("Value", a), ("From Min", lo), ("From Max", hi), ("To Min", x0), ("To Max", x1)):
            self.put(n.inputs[k], v)
        return X(self, n.outputs[0])

    def lin(self, a, lo, hi, x0=0.0, x1=1.0):
        n = self.new("ShaderNodeMapRange")
        for k, v in (("Value", a), ("From Min", lo), ("From Max", hi), ("To Min", x0), ("To Max", x1)):
            self.put(n.inputs[k], v)
        return X(self, n.outputs[0])

    def mix(self, t, a, b):
        return a + (b - a) * t

    def xyz(self, x, y, z):
        n = self.new("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            self.put(n.inputs[i], v)
        return X(self, n.outputs[0], True)

    def sep(self, v):
        n = self.new("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return tuple(X(self, o) for o in n.outputs)

    # ---- inputs
    def frame(self):
        if self._t is None:
            self._t = X(self, self.new("GeometryNodeInputSceneTime").outputs["Frame"])
        return self._t

    def pos(self):
        return X(self, self.new("GeometryNodeInputPosition").outputs[0], True)

    def index(self):
        return X(self, self.new("GeometryNodeInputIndex").outputs[0])

    def attr(self, name, kind="FLOAT"):
        n = self.new("GeometryNodeInputNamedAttribute", data_type=kind)
        n.inputs["Name"].default_value = name
        return X(self, n.outputs[0], kind == "FLOAT_VECTOR")

    def prop(self, name, value=0.0, vec=False):
        """A modifier input, so that a keyframe on the modifier drives it. Returns (expression, socket identifier)."""
        s = self.t.interface.new_socket(name, in_out="INPUT", socket_type="NodeSocketVector" if vec else "NodeSocketFloat")
        s.default_value = value
        o = next(o for o in self.gi.outputs if o.identifier == s.identifier)
        return X(self, o, vec), s.identifier

    def object(self, ob, instance=False):
        n = self.new("GeometryNodeObjectInfo", transform_space="ORIGINAL")
        n.inputs["Object"].default_value = ob
        if instance:
            n.inputs["As Instance"].default_value = True
        return n

    def to_local(self, matrix, p):
        """World point into the axes of an object: matrix is Object Info's Transform."""
        inv, tr = self.new("FunctionNodeInvertMatrix"), self.new("FunctionNodeTransformPoint")
        self.K.new(matrix, inv.inputs[0])
        self.put(tr.inputs["Vector"], p)
        self.K.new(inv.outputs[0], tr.inputs["Transform"])
        return X(self, tr.outputs[0], True)

    def to_world(self, matrix, p, direction=False):
        tr = self.new("FunctionNodeTransformDirection" if direction else "FunctionNodeTransformPoint")
        self.put(tr.inputs[0], p)
        self.K.new(matrix, tr.inputs["Transform"])
        return X(self, tr.outputs[0], True)

    # ---- geometry
    def move(self, geo, p):
        n = self.new("GeometryNodeSetPosition")
        self.K.new(geo, n.inputs["Geometry"])
        self.put(n.inputs["Position"], p)
        return n.outputs[0]

    def store(self, geo, name, v, kind="FLOAT", domain="POINT"):
        n = self.new("GeometryNodeStoreNamedAttribute", data_type=kind, domain=domain)
        self.K.new(geo, n.inputs["Geometry"])
        n.inputs["Name"].default_value = name
        self.put(n.inputs["Value"], v)
        return n.outputs[0]

    def points(self, geo, p, r):
        """Vertices become round points (Cycles draws true spheres, no mesh)."""
        n = self.new("GeometryNodeMeshToPoints")
        self.K.new(geo, n.inputs["Mesh"])
        self.put(n.inputs["Position"], p)
        self.put(n.inputs["Radius"], r)
        return n.outputs[0]

    def material(self, geo, m):
        n = self.new("GeometryNodeSetMaterial")
        self.K.new(geo, n.inputs["Geometry"])
        n.inputs["Material"].default_value = m
        return n.outputs[0]

    def instance(self, geo, inst, scale, rot=None, pick=False, index=None):
        n = self.new("GeometryNodeInstanceOnPoints")
        self.K.new(geo, n.inputs["Points"])
        self.K.new(inst, n.inputs["Instance"])
        self.put(n.inputs["Scale"], scale if _vec(scale) else self.xyz(scale, scale, scale))
        if rot is not None:
            e = self.new("FunctionNodeEulerToRotation")
            self.put(e.inputs[0], rot)
            self.K.new(e.outputs[0], n.inputs["Rotation"])
        if pick:
            n.inputs["Pick Instance"].default_value = True
            self.put(n.inputs["Instance Index"], index)
        return n.outputs[0]

    def join(self, *geos):
        n = self.new("GeometryNodeJoinGeometry")
        for q in reversed(geos):
            self.K.new(q, n.inputs[0])
        return n.outputs[0]


def attach(ob, tree, name="FX"):
    m = ob.modifiers.new(name, "NODES")
    m.node_group = tree
    return m


class Shade:
    """Shader nodes in few words."""

    def __init__(self, nt):
        self.nt, self.N, self.K = nt, nt.nodes, nt.links

    def new(self, t, **props):
        n = self.N.new("ShaderNode" + t)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.K.new(v, sock)
        elif isinstance(v, str):
            sock.default_value = mk.srgb(v)
        elif v is not None:
            sock.default_value = v

    def node(self, t, props=None, out=0, **inputs):
        n = self.new(t, **(props or {}))
        for k, v in inputs.items():
            self.put(n.inputs[k.replace("_", " ")], v)
        return n.outputs[out]

    def math(self, op, a, b=None, clamp=False):
        n = self.new("Math", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is not None:
                self.put(n.inputs[i], v)
        return n.outputs[0]

    def attr(self, name, kind="GEOMETRY", out="Fac"):
        n = self.new("Attribute", attribute_type=kind, attribute_name=name)
        return n.outputs[out]

    def vec(self, op, a, b=None, out=0):
        """Vector maths. out 1: the number instead of the vector (DOT_PRODUCT, LENGTH). SCALE takes a number as b."""
        n = self.new("VectorMath", operation=op)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs["Scale"] if op == "SCALE" else n.inputs[1], b)
        return n.outputs[1 if out else 0]

    @staticmethod
    def tint(color, k):
        """A colour made k times as dark, a little bluer."""
        c = mk.srgb(color)
        return (c[0] * k * 0.92, c[1] * k * 0.97, c[2] * min(1.0, k * 1.12), 1.0)

    def ramp(self, a, lo, hi, x0=0.0, x1=1.0):
        return self.node("MapRange", dict(interpolation_type="SMOOTHSTEP"), Value=a, From_Min=lo, From_Max=hi, To_Min=x0, To_Max=x1)

    def mixc(self, t, a, b):
        n = self.new("Mix", data_type="RGBA")
        for i, v in ((0, t), (6, a), (7, b)):
            self.put(n.inputs[i], v)
        return n.outputs[2]

    def mixs(self, t, a, b):
        n = self.new("MixShader")
        for i, v in enumerate((t, a, b)):
            self.put(n.inputs[i], v)
        return n.outputs[0]

    def out(self, surface=None, volume=None):
        o = self.new("OutputMaterial")
        for k, v in (("Surface", surface), ("Volume", volume)):
            if v is not None:
                self.K.new(v, o.inputs[k])
