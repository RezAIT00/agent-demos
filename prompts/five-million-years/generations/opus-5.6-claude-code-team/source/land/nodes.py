"""Tiny shader-graph helper."""
import bpy


class N:
    def __init__(s, nt): s.t = nt; s.x = 0

    def new(s, typ, **kw):
        n = s.t.nodes.new(typ); n.location = (s.x, 0); s.x += 25
        for k, v in kw.items(): setattr(n, k, v)
        return n

    def put(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock); return
        if sock.type == "RGBA": v = (v, v, v, 1) if not hasattr(v, "__len__") else (*v, 1.0)[:4]
        elif sock.type == "VECTOR" and not hasattr(v, "__len__"): v = (v, v, v)
        sock.default_value = v

    def m(s, op, a, b=None, c=None, clamp=False):
        n = s.new("ShaderNodeMath", operation=op, use_clamp=clamp)
        for q, v in zip(n.inputs, (a, b, c)): s.put(q, v)
        return n.outputs[0]

    def add(s, *a):
        r = a[0]
        for v in a[1:]: r = s.m("ADD", r, v)
        return r

    def mul(s, *a):
        r = a[0]
        for v in a[1:]: r = s.m("MULTIPLY", r, v)
        return r

    def sub(s, a, b): return s.m("SUBTRACT", a, b)
    def inv(s, a): return s.m("SUBTRACT", 1.0, a)
    def sat(s, a): return s.m("ADD", a, 0.0, clamp=True)
    def mx(s, a, b): return s.m("MAXIMUM", a, b)
    def mn(s, a, b): return s.m("MINIMUM", a, b)
    def pw(s, a, b): return s.m("POWER", a, b)

    def step(s, a, b, x, lo=0.0, hi=1.0):
        n = s.new("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP", clamp=True)
        for q, v in zip(n.inputs, (x, a, b, lo, hi)): s.put(q, v)
        return n.outputs[0]

    def vec(s, x=0.0, y=0.0, z=0.0):
        n = s.new("ShaderNodeCombineXYZ")
        for q, v in zip(n.inputs, (x, y, z)): s.put(q, v)
        return n.outputs[0]

    def xyz(s, v):
        n = s.new("ShaderNodeSeparateXYZ"); s.put(n.inputs[0], v); return n.outputs

    def rgb(s, c):
        n = s.new("ShaderNodeSeparateColor"); s.put(n.inputs[0], c); return n.outputs

    def v(s, op, a, b=None, scale=None):
        n = s.new("ShaderNodeVectorMath", operation=op); s.put(n.inputs[0], a)
        if b is not None: s.put(n.inputs[1], b)
        if scale is not None: s.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT", "DISTANCE") else n.outputs["Vector"]

    def mix(s, f, a, b, blend="MIX"):
        n = s.new("ShaderNodeMix", data_type="RGBA", blend_type=blend, clamp_factor=True)
        s.put(n.inputs[0], f); i = [q for q in n.inputs if q.type == "RGBA"]; s.put(i[0], a); s.put(i[1], b)
        return [q for q in n.outputs if q.type == "RGBA"][0]

    def mixf(s, f, a, b):
        n = s.new("ShaderNodeMix", data_type="FLOAT", clamp_factor=True)
        s.put(n.inputs[0], f); s.put(n.inputs[2], a); s.put(n.inputs[3], b); return n.outputs[0]

    def attr(s, name): return s.new("ShaderNodeAttribute", attribute_name=name)

    def noise(s, p, wl, detail=3.0, rough=.55, dim="3D", dist=0.0, color=False):
        n = s.new("ShaderNodeTexNoise", noise_dimensions=dim); s.put(n.inputs["Vector"], p)
        n.inputs["Scale"].default_value = 1.0 / wl; n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough; n.inputs["Distortion"].default_value = dist
        return n.outputs["Color" if color else 0]

    def voro(s, p, wl, feature="F1", dim="3D", rnd=1.0, out=0):
        n = s.new("ShaderNodeTexVoronoi", voronoi_dimensions=dim, feature=feature); s.put(n.inputs["Vector"], p)
        n.inputs["Scale"].default_value = 1.0 / wl; n.inputs["Randomness"].default_value = rnd
        return n.outputs[out]

    def img(s, image, uv, interp="Linear"):
        n = s.new("ShaderNodeTexImage", image=image, interpolation=interp); s.put(n.inputs[0], uv); return n.outputs[0]

    def bump(s, h, strength=1.0, dist=1.0, normal=None):
        n = s.new("ShaderNodeBump"); s.put(n.inputs["Strength"], strength); s.put(n.inputs["Distance"], dist)
        s.put(n.inputs["Height"], h)
        if normal is not None: s.put(n.inputs["Normal"], normal)
        return n.outputs[0]
