"""02 LOOKDEV: a small language for shader nodes, used by mat_lib.py, sky.py and grade.py.

    g = G(material.node_tree)
    p = g.coords("object")                       a vector
    h = g.noise(p, 40) * 0.5 + 0.2               sockets are wrapped, so + - * / and comparisons make Math nodes
    col = g.mix(h, "#203050", "#E0F0FF")
"""
import math

import bpy

from core.meshkit import drive_value, srgb

SOCK = bpy.types.NodeSocket


class S:
    """A node output with arithmetic. For vectors and colours use the functions of G (vadd, vscale, mix ...)."""
    __slots__ = ("g", "s")

    def __init__(self, g, s):
        self.g, self.s = g, s

    def __add__(self, o): return self.g.math("ADD", self, o)
    __radd__ = __add__
    def __sub__(self, o): return self.g.math("SUBTRACT", self, o)
    def __rsub__(self, o): return self.g.math("SUBTRACT", o, self)
    def __mul__(self, o): return self.g.math("MULTIPLY", self, o)
    __rmul__ = __mul__
    def __truediv__(self, o): return self.g.math("DIVIDE", self, o)
    def __rtruediv__(self, o): return self.g.math("DIVIDE", o, self)
    def __pow__(self, o): return self.g.math("POWER", self, o)
    def __neg__(self): return self.g.math("MULTIPLY", self, -1.0)
    def __abs__(self): return self.g.math("ABSOLUTE", self)
    def __lt__(self, o): return self.g.math("LESS_THAN", self, o)
    def __gt__(self, o): return self.g.math("GREATER_THAN", self, o)


class G:
    def __init__(self, tree, clear=True):
        self.t, self.N, self.L = tree, tree.nodes, tree.links
        self._one = {}
        if clear:
            tree.nodes.clear()
            if tree.animation_data:
                tree.animation_data_clear()

    # ---- basics
    def add(self, idname, **props):
        n = self.N.new(idname)
        for k, v in props.items():
            setattr(n, k, v)
        n.location = (220 * (len(self.N) % 40), -260 * (len(self.N) // 40))
        return n

    def once(self, idname, **props):
        k = (idname, tuple(sorted(props.items())))
        if k not in self._one:
            self._one[k] = self.add(idname, **props)
        return self._one[k]

    def put(self, sock, v):
        if v is None:
            return
        if isinstance(v, S):
            v = v.s
        if isinstance(v, SOCK):
            self.L.new(v, sock)
            return
        if isinstance(v, str) and hasattr(sock.default_value, "__len__"):
            v = srgb(v)
        d = sock.default_value
        if hasattr(d, "__len__") and not isinstance(d, str):
            n = len(d)
            v = tuple(v) if hasattr(v, "__len__") else (v,) * min(3, n)
            v = (v + (1.0,) * n)[:n] if n == 4 else (v + (0.0,) * n)[:n]
        sock.default_value = v

    def set(self, node, **inputs):
        """Sockets by name, spaces written as underscores: set(n, Base_Color=c)."""
        for k, v in inputs.items():
            self.put(node.inputs[k.replace("_", " ")], v)
        return node

    def out(self, node, name=0):
        return S(self, node.outputs[name])

    # ---- numbers
    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.add("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.put(n.inputs[i], v)
        return S(self, n.outputs[0])

    def min(self, a, b): return self.math("MINIMUM", a, b)
    def max(self, a, b): return self.math("MAXIMUM", a, b)
    def sin(self, a): return self.math("SINE", a)
    def cos(self, a): return self.math("COSINE", a)
    def fract(self, a): return self.math("FRACT", a)
    def floor(self, a): return self.math("FLOOR", a)
    def sqrt(self, a): return self.math("SQRT", self.math("MAXIMUM", a, 0.0))
    def atan2(self, a, b): return self.math("ARCTAN2", a, b)
    def pingpong(self, a, b=1.0): return self.math("PINGPONG", a, b)
    def clamp(self, a): return self.math("ADD", a, 0.0, clamp=True)
    def value(self, v):
        n = self.add("ShaderNodeValue")
        n.outputs[0].default_value = v
        return S(self, n.outputs[0])

    def map(self, v, a, b, c=0.0, d=1.0, smooth=False, clamp=True):
        """v from a..b to c..d."""
        n = self.add("ShaderNodeMapRange", clamp=clamp, interpolation_type="SMOOTHSTEP" if smooth else "LINEAR")
        for k, x in (("Value", v), ("From Min", a), ("From Max", b), ("To Min", c), ("To Max", d)):
            self.put(n.inputs[k], x)
        return S(self, n.outputs[0])

    def step(self, v, a, b):
        """Smooth 0..1 where v goes from a to b (a may be larger than b)."""
        if not isinstance(a, S) and not isinstance(b, S) and a > b:
            return self.map(v, b, a, 1.0, 0.0, smooth=True)
        return self.map(v, a, b, 0.0, 1.0, smooth=True)

    def lerp(self, f, a, b):
        n = self.add("ShaderNodeMix", data_type="FLOAT")
        for i, v in ((0, f), (2, a), (3, b)):
            self.put(n.inputs[i], v)
        return S(self, n.outputs[0])

    def driven(self, control, prop, scale=1.0, offset=0.0):
        """A value that follows control[prop]."""
        n = self.add("ShaderNodeValue")
        n.label = f"{control.name}.{prop}"
        drive_value(n.outputs[0], "default_value", control, prop, scale=scale, offset=offset)
        return S(self, n.outputs[0])

    def time(self, scale=1.0):
        """Seconds of film time, times scale."""
        k = ("time", scale)
        if k not in self._one:
            n = self.add("ShaderNodeValue")
            n.label = "time"
            d = n.outputs[0].driver_add("default_value").driver
            d.type, d.expression = "SCRIPTED", f"frame*{scale / 24:.8g}"
            self._one[k] = S(self, n.outputs[0])
        return self._one[k]

    # ---- vectors
    def vmath(self, op, a, b=None, c=None, scale=None, out=0):
        n = self.add("ShaderNodeVectorMath", operation=op)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.put(n.inputs[i], v)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return S(self, n.outputs[out])

    def vadd(self, a, b): return self.vmath("ADD", a, b)
    def vsub(self, a, b): return self.vmath("SUBTRACT", a, b)
    def vmul(self, a, b): return self.vmath("MULTIPLY", a, b)
    def vscale(self, a, k): return self.vmath("SCALE", a, scale=k)
    def dot(self, a, b): return self.vmath("DOT_PRODUCT", a, b, out="Value")
    def length(self, a): return self.vmath("LENGTH", a, out="Value")
    def norm(self, a): return self.vmath("NORMALIZE", a)

    def xyz(self, v):
        n = self.add("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return tuple(S(self, n.outputs[i]) for i in range(3))

    def vec(self, x=0.0, y=0.0, z=0.0):
        n = self.add("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            self.put(n.inputs[i], v)
        return S(self, n.outputs[0])

    # ---- where am I
    def tc(self, name): return S(self, self.once("ShaderNodeTexCoord").outputs[name])
    def geo(self, name): return S(self, self.once("ShaderNodeNewGeometry").outputs[name])
    def oinfo(self, name): return S(self, self.once("ShaderNodeObjectInfo").outputs[name])
    def lightpath(self, name): return S(self, self.once("ShaderNodeLightPath").outputs[name])
    def camera(self, name="View Distance"): return S(self, self.once("ShaderNodeCameraData").outputs[name])

    def attr(self, name, out="Fac", kind="GEOMETRY"):
        n = self.once("ShaderNodeAttribute", attribute_type=kind, attribute_name=name)
        return S(self, n.outputs[out])

    def coords(self, kind="object", size=1.0, seed=0.0, spread=0.0):
        """object: metres in the object's own space. uv, generated. rest: metres before posing (needs mat_lib.prep). world.
        spread: every object or instance looks at another part of the pattern."""
        k = ("coords", kind, size, seed, spread)
        if k in self._one:
            return self._one[k]
        if kind == "object":
            v = self.tc("Object")
        elif kind == "uv":
            v = self.tc("UV")
        elif kind == "generated":
            v = self.tc("Generated")
        elif kind == "rest":
            v = self.attr("rest_position", "Vector")
        elif kind == "world":
            v = self.geo("Position")
        else:
            raise ValueError(f"coords '{kind}': object, uv, generated, rest or world")
        if size != 1.0:
            v = self.vscale(v, 1.0 / size)
        if seed:
            v = self.vadd(v, (seed * 7.31, seed * 3.77, seed * 5.13))
        if spread:
            r = self.oinfo("Random")
            v = self.vadd(v, self.vec(r * (61.7 * spread), r * (37.3 * spread), r * (17.9 * spread)))
        self._one[k] = v
        return v

    def box(self, v):
        """Flat pattern coordinates (u, v, 0) for walls, posts and floors, chosen from the object-space normal: v is up on walls."""
        x, y, z = self.xyz(v)
        nx, ny, nz = self.xyz(self.tc("Normal"))
        side = abs(nx) > abs(ny)
        flat = abs(nz) > 0.75
        u = self.lerp(side, x, y)
        return self.vec(self.lerp(flat, u, x), self.lerp(flat, z, y), 0.0)

    def object_scale(self):
        """How much bigger the object is drawn than it was built (the village in the snow globe is 0.001)."""
        if "oscale" not in self._one:
            n = self.add("ShaderNodeVectorTransform", vector_type="VECTOR", convert_from="OBJECT", convert_to="WORLD")
            self.put(n.inputs[0], (0.0, 0.0, 1.0))
            self._one["oscale"] = self.length(S(self, n.outputs[0]))
        return self._one["oscale"]

    def facing(self, normal=None, blend=0.5):
        """0 where the surface looks at the camera, 1 at the silhouette."""
        n = self.add("ShaderNodeLayerWeight")
        self.put(n.inputs["Blend"], blend)
        if normal is not None:
            self.put(n.inputs["Normal"], normal)
        return S(self, n.outputs["Facing"])

    def fresnel(self, ior=1.45, normal=None):
        n = self.add("ShaderNodeFresnel")
        self.put(n.inputs["IOR"], ior)
        if normal is not None:
            self.put(n.inputs["Normal"], normal)
        return S(self, n.outputs[0])

    # ---- patterns
    def noise(self, v, scale=5.0, detail=2.0, rough=0.5, distort=0.0, out="Fac", dims="3D", w=None, kind=None, normalize=True):
        n = self.add("ShaderNodeTexNoise", noise_dimensions=dims)
        if kind:
            n.noise_type = kind
        n.normalize = normalize
        if dims != "1D":
            self.put(n.inputs["Vector"], v)
        if w is not None:
            self.put(n.inputs["W"], w)
        for k, x in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", distort)):
            self.put(n.inputs[k], x)
        return S(self, n.outputs[out if out == "Color" else 0])

    def voronoi(self, v, scale=5.0, feature="F1", out="Distance", rand=1.0, dims="3D", smooth=None, metric=None):
        n = self.add("ShaderNodeTexVoronoi", voronoi_dimensions=dims, feature=feature)
        if metric:
            n.distance = metric
        self.put(n.inputs["Vector"], v)
        self.put(n.inputs["Scale"], scale)
        self.put(n.inputs["Randomness"], rand)
        if smooth is not None:
            self.put(n.inputs["Smoothness"], smooth)
        return S(self, n.outputs[out]) if isinstance(out, str) else tuple(S(self, n.outputs[o]) for o in out)

    def white(self, v=None, w=None, out="Value"):
        n = self.add("ShaderNodeTexWhiteNoise", noise_dimensions="1D" if v is None else "3D" if w is None else "4D")
        if v is not None:
            self.put(n.inputs["Vector"], v)
        if w is not None:
            self.put(n.inputs["W"], w)
        return S(self, n.outputs[out])

    # ---- colour
    def mix(self, f, a, b, mode="MIX", clamp=False):
        n = self.add("ShaderNodeMix", data_type="RGBA", blend_type=mode)
        n.clamp_result = clamp
        for i, v in ((0, f), (6, a), (7, b)):
            self.put(n.inputs[i], v)
        return S(self, n.outputs[2])

    def tint(self, col, k):
        """Colour times a number."""
        return self.mix(1.0, col, self.gray(k) if isinstance(k, S) else (k, k, k, 1), "MULTIPLY")

    def gray(self, v):
        n = self.add("ShaderNodeCombineColor")
        for i in range(3):
            self.put(n.inputs[i], v)
        return S(self, n.outputs[0])

    def rgb(self, r, g, b):
        n = self.add("ShaderNodeCombineColor")
        for i, v in enumerate((r, g, b)):
            self.put(n.inputs[i], v)
        return S(self, n.outputs[0])

    def hsv(self, col, h=0.5, s=1.0, v=1.0):
        n = self.add("ShaderNodeHueSaturation")
        for k, x in (("Hue", h), ("Saturation", s), ("Value", v), ("Color", col)):
            self.put(n.inputs[k], x)
        return S(self, n.outputs[0])

    def ramp(self, f, stops, interp="LINEAR", out="Color"):
        """stops: [(position, '#hex' or number), ...]"""
        n = self.add("ShaderNodeValToRGB")
        r = n.color_ramp
        r.interpolation = interp
        c = lambda x: srgb(x) if isinstance(x, str) else (x, x, x, 1.0) if not hasattr(x, "__len__") else tuple(x)
        e = r.elements
        e[0].position, e[0].color = stops[0][0], c(stops[0][1])
        e[1].position, e[1].color = stops[-1][0], c(stops[-1][1])
        for p, x in stops[1:-1]:
            q = e.new(p)
            q.color = c(x)
        self.put(n.inputs[0], f)
        return S(self, n.outputs[out])

    def pick(self, f, colors):
        """One of several colours by a random number 0..1."""
        k = len(colors)
        return self.ramp(f, [(i / k, c) for i, c in enumerate(colors)] if k > 1 else [(0, colors[0]), (1, colors[0])], "CONSTANT")

    def lum(self, col):
        n = self.add("ShaderNodeRGBToBW")
        self.put(n.inputs[0], col)
        return S(self, n.outputs[0])

    # ---- normals
    def bump(self, height, strength=1.0, distance=1.0, normal=None):
        """height in metres when distance is 1. Follows the scale of the object, so the village in the snow globe keeps its relief."""
        n = self.add("ShaderNodeBump")
        for k, v in (("Height", height), ("Strength", strength), ("Distance", self.object_scale() * distance), ("Normal", normal)):
            if v is not None:
                self.put(n.inputs[k], v)
        return S(self, n.outputs[0])

    # ---- shaders
    def principled(self, **inputs):
        n = self.add("ShaderNodeBsdfPrincipled")
        for k, v in inputs.items():
            if v is not None:
                self.put(n.inputs[k.replace("_", " ")], v)
        return n

    def shader(self, idname, **inputs):
        n = self.add(idname)
        self.set(n, **{k: v for k, v in inputs.items() if v is not None})
        return n.outputs[0]

    def mixsh(self, f, a, b):
        n = self.add("ShaderNodeMixShader")
        self.put(n.inputs[0], f)
        self.L.new(a, n.inputs[1])
        self.L.new(b, n.inputs[2])
        return n.outputs[0]

    def addsh(self, a, b):
        n = self.add("ShaderNodeAddShader")
        self.L.new(a, n.inputs[0])
        self.L.new(b, n.inputs[1])
        return n.outputs[0]

    def emission(self, color, strength):
        return self.shader("ShaderNodeEmission", Color=color, Strength=strength)

    def transparent(self, color=(1, 1, 1, 1)):
        return self.shader("ShaderNodeBsdfTransparent", Color=color)

    def lets_light_in(self, shader, color=(1, 1, 1, 1)):
        """Glass, ice, corneas: the camera sees real refraction, light passes straight through with this tint. The film renders without caustics
        (they need thousands of samples), and without this trick everything behind or inside glass would sit in a black shadow."""
        k = self.max(self.lightpath("Is Shadow Ray"), self.lightpath("Is Diffuse Ray"))
        return self.mixsh(k, shader, self.transparent(color))

    def no_shadow(self, alpha):
        """Alpha of flames and glowing dust: they never throw a shadow, or they would block the lamp that stands inside them."""
        return alpha * (1.0 - self.lightpath("Is Shadow Ray"))

    def to_object(self, v, kind="VECTOR"):
        n = self.add("ShaderNodeVectorTransform", vector_type=kind, convert_from="WORLD", convert_to="OBJECT")
        self.put(n.inputs[0], v)
        return self.out(n)

    def own(self, color, name="own"):
        """Tell the grade which colour this thing really has (two extra render passes, they cost nothing). lib/grade.py uses it to keep orange orange in golden light."""
        for aov, v, sock in ((f"{name}_col", color, "Color"), (name, 1.0, "Value")):
            n = self.add("ShaderNodeOutputAOV")
            n.aov_name = aov
            self.put(n.inputs[sock], v)

    def output(self, surface=None, volume=None, displacement=None):
        n = self.add("ShaderNodeOutputMaterial")
        for k, v in (("Surface", surface), ("Volume", volume), ("Displacement", displacement)):
            if v is not None:
                self.put(n.inputs[k], v)
        return n


PI2 = 2 * math.pi
