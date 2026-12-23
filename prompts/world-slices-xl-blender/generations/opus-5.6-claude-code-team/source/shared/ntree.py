"""Short node language. t = NT(material.node_tree); every method takes numbers, tuples or sockets."""
import bpy


class NT:
    def __init__(s, nt, clear=True):
        s.nt = nt
        if clear: nt.nodes.clear()
    def n(s, t, **kw):
        o = s.nt.nodes.new(t if t[:6] in ("Shader", "Geomet", "Functi", "NodeGr") else "ShaderNode" + t)
        for k, v in kw.items(): setattr(o, k, v)
        return o
    def l(s, a, b): s.nt.links.new(a, b)
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.l(v, sock)
        elif hasattr(v, "outputs"): s.l(v.outputs[0], sock)
        elif hasattr(sock.default_value, "__len__"):
            v = tuple(v) if hasattr(v, "__len__") else (v,) * 3
            sock.default_value = v + ((1.,) if len(sock.default_value) == 4 and len(v) == 3 else ())
        else: sock.default_value = v
    def m(s, op, *a, clamp=False):
        o = s.n("Math", operation=op, use_clamp=clamp)
        for i, v in enumerate(a): s.set(o.inputs[i], v)
        return o.outputs[0]
    def add(s, *a):
        r = a[0]
        for v in a[1:]: r = s.m("ADD", r, v)
        return r
    def mul(s, *a):
        r = a[0]
        for v in a[1:]: r = s.m("MULTIPLY", r, v)
        return r
    def v(s, op, *a):
        o = s.n("VectorMath", operation=op)
        for i, v in enumerate(a): s.set(o.inputs[3] if op == "SCALE" and i == 1 else o.inputs[i], v)
        return o.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else o.outputs[0]
    def xyz(s, x=0., y=0., z=0.):
        o = s.n("CombineXYZ")
        for i, v in enumerate((x, y, z)): s.set(o.inputs[i], v)
        return o.outputs[0]
    def sep(s, v):
        o = s.n("SeparateXYZ"); s.l(v, o.inputs[0]); return o.outputs
    def ramp(s, x, a, b, c=0., d=1., mode="SMOOTHSTEP"):
        o = s.n("MapRange", interpolation_type=mode)
        for i, v in enumerate((x, a, b, c, d)): s.set(o.inputs[i], v)
        return o.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        o = s.n("Mix", data_type="RGBA", blend_type=mode)
        s.set(o.inputs[0], f); s.set(o.inputs[6], a); s.set(o.inputs[7], b)
        return o.outputs[2]
    def noise(s, vec, scale, detail=2., rough=.5, dist=0., w=None, kind="FBM", norm=True, lac=2.):
        o = s.n("TexNoise", noise_dimensions="4D" if w is not None else "3D", noise_type=kind)
        if hasattr(o, "normalize"): o.normalize = norm
        for k, v in (("Vector", vec), ("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", dist), ("Lacunarity", lac)): s.set(o.inputs[k], v)
        if w is not None: s.set(o.inputs["W"], w)
        return o.outputs[0]
    def voro(s, vec, scale, feature="F1", rand=1., w=None):
        o = s.n("TexVoronoi", feature=feature, voronoi_dimensions="4D" if w is not None else "3D")
        s.set(o.inputs["Vector"], vec); s.set(o.inputs["Scale"], scale); s.set(o.inputs["Randomness"], rand)
        if w is not None: s.set(o.inputs["W"], w)
        return o.outputs["Distance"]
    def val(s, name, v):
        o = s.n("Value"); o.name = o.label = name; o.outputs[0].default_value = v
        return o.outputs[0]
    def rgb(s, name, v):
        o = s.n("RGB"); o.name = o.label = name; o.outputs[0].default_value = (*v, 1)
        return o.outputs[0]
    def attr(s, name, out="Fac"): return s.n("Attribute", attribute_name=name).outputs[out]
    def time(s, expr="frame/30"):
        """Seconds, driven by the frame (plain expression, no Python, works in linked files)."""
        o = s.n("Value"); o.name = o.label = "TIME"
        o.outputs[0].driver_add("default_value").driver.expression = expr
        return o.outputs[0]
    def bump(s, h, dist=1., strength=1., normal=None):
        o = s.n("Bump"); s.set(o.inputs["Height"], h); s.set(o.inputs["Distance"], dist); s.set(o.inputs["Strength"], strength)
        if normal is not None: s.l(normal, o.inputs["Normal"])
        return o.outputs[0]
    def bsdf(s, **kw):
        o = s.n("BsdfPrincipled")
        for k, v in kw.items(): s.set(o.inputs[k.replace("_", " ")], v)
        return o.outputs[0]
    def mixs(s, f, a, b):
        o = s.n("MixShader"); s.set(o.inputs[0], f); s.l(a, o.inputs[1]); s.l(b, o.inputs[2]); return o.outputs[0]
    def adds(s, a, b):
        o = s.n("AddShader"); s.l(a, o.inputs[0]); s.l(b, o.inputs[1]); return o.outputs[0]
    def out(s, surf=None, vol=None, disp=None):
        o = s.n("OutputMaterial")
        for k, v in (("Surface", surf), ("Volume", vol), ("Displacement", disp)):
            if v is not None: s.l(v, o.inputs[k])
        return o


def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, NT(m.node_tree)
