"""Shared helpers for the Lead's parts: paths, GPU, node building."""
import os, sys, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
for p in (os.path.join(ROOT, "shared"), HERE):
    if p not in sys.path:
        sys.path.insert(0, p)
import timeline as T
import bpy


def low_priority():
    if sys.platform == "win32":
        import ctypes
        k = ctypes.windll.kernel32
        k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)


def use_gpu(scene):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices() if hasattr(prefs, "refresh_devices") else prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPTIX"
    if hasattr(scene.cycles, "denoising_use_gpu"):
        scene.cycles.denoising_use_gpu = True
    names = [d.name for d in prefs.devices if d.use]
    print("RENDER DEVICE:", scene.cycles.device, names, flush=True)
    if not names:
        raise SystemExit("no OPTIX device")


def collection(scene, name):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if name not in scene.collection.children:
        scene.collection.children.link(c)
    return c


class G:
    """Tiny shader-graph builder: g = G(tree); g.add(a, b) -> socket. Sockets, floats and tuples mix freely."""

    def __init__(self, nt):
        self.nt = nt
        self.x = 0

    def node(self, typ, **props):
        n = self.nt.nodes.new(typ)
        n.location = (self.x, 0)
        self.x += 30
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        else:
            if sock.type == "RGBA" and hasattr(v, "__len__") and len(v) == 3:
                v = (*v, 1.0)
            if sock.type == "VECTOR" and not hasattr(v, "__len__"):
                v = (v, v, v)
            if sock.type == "RGBA" and not hasattr(v, "__len__"):
                v = (v, v, v, 1)
            sock.default_value = v

    # ---- scalars
    def m(self, op, a, b=None, c=None, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    def add(self, a, b): return self.m("ADD", a, b)
    def sub(self, a, b): return self.m("SUBTRACT", a, b)
    def mul(self, a, b): return self.m("MULTIPLY", a, b)
    def div(self, a, b): return self.m("DIVIDE", a, b)
    def pw(self, a, b): return self.m("POWER", a, b)
    def mn(self, a, b): return self.m("MINIMUM", a, b)
    def mx(self, a, b): return self.m("MAXIMUM", a, b)
    def exp(self, a): return self.m("EXPONENT", a)
    def sin(self, a): return self.m("SINE", a)
    def cos(self, a): return self.m("COSINE", a)
    def fract(self, a): return self.m("FRACT", a)
    def floor(self, a): return self.m("FLOOR", a)
    def abs(self, a): return self.m("ABSOLUTE", a)
    def sat(self, a): return self.m("ADD", a, 0.0, clamp=True)
    def one_minus(self, a): return self.m("SUBTRACT", 1.0, a)

    def total(self, *a):
        r = a[0]
        for v in a[1:]:
            r = self.add(r, v)
        return r

    def step(self, a, b, x):
        """smoothstep a..b (a may be larger than b)"""
        n = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP", clamp=True)
        for s, v in zip(n.inputs, (x, a, b, 0.0, 1.0)):
            self.put(s, v)
        return n.outputs[0]

    def lin(self, a, b, x, lo=0.0, hi=1.0):
        n = self.node("ShaderNodeMapRange", interpolation_type="LINEAR", clamp=True)
        for s, v in zip(n.inputs, (x, a, b, lo, hi)):
            self.put(s, v)
        return n.outputs[0]

    # ---- vectors
    def v(self, op, a, b=None, c=None, scale=None):
        n = self.node("ShaderNodeVectorMath", operation=op)
        for s, val in zip(n.inputs, (a, b, c)):
            self.put(s, val)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else n.outputs["Vector"]

    def vadd(self, a, b): return self.v("ADD", a, b)
    def vsub(self, a, b): return self.v("SUBTRACT", a, b)
    def vmul(self, a, b): return self.v("MULTIPLY", a, b)
    def vscale(self, a, s): return self.v("SCALE", a, scale=s)
    def dot(self, a, b): return self.v("DOT_PRODUCT", a, b)

    def xyz(self, v):
        n = self.node("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return n.outputs[0], n.outputs[1], n.outputs[2]

    def vec(self, x=0.0, y=0.0, z=0.0):
        n = self.node("ShaderNodeCombineXYZ")
        for s, v in zip(n.inputs, (x, y, z)):
            self.put(s, v)
        return n.outputs[0]

    def rgb(self, c):
        n = self.node("ShaderNodeSeparateColor")
        self.put(n.inputs[0], c)
        return n.outputs[0], n.outputs[1], n.outputs[2]

    def col(self, r, g, b):
        n = self.node("ShaderNodeCombineColor")
        for s, v in zip(n.inputs, (r, g, b)):
            self.put(s, v)
        return n.outputs[0]

    # ---- colours
    def mix(self, f, a, b, blend="MIX"):
        n = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend, clamp_factor=True)
        self.put(n.inputs[0], f)
        ins = [s for s in n.inputs if s.type == "RGBA"]
        self.put(ins[0], a); self.put(ins[1], b)
        return [s for s in n.outputs if s.type == "RGBA"][0]

    def mixf(self, f, a, b):
        n = self.node("ShaderNodeMix", data_type="FLOAT", clamp_factor=True)
        self.put(n.inputs[0], f); self.put(n.inputs[2], a); self.put(n.inputs[3], b)
        return n.outputs[0]

    # ---- textures
    def noise(self, vec, scale=1.0, detail=2.0, rough=0.5, lac=2.0, dist=0.0, dims="3D", w=None, color=False, normalize=True, typ="FBM"):
        n = self.node("ShaderNodeTexNoise", noise_dimensions=dims)
        n.noise_type = typ
        if typ == "FBM":
            n.normalize = normalize
        self.put(n.inputs["Vector"], vec) if dims != "1D" else None
        if w is not None:
            self.put(n.inputs["W"], w)
        self.put(n.inputs["Scale"], scale); self.put(n.inputs["Detail"], detail)
        self.put(n.inputs["Roughness"], rough); self.put(n.inputs["Lacunarity"], lac); self.put(n.inputs["Distortion"], dist)
        return n.outputs[1] if color else n.outputs[0]

    def voronoi(self, vec, scale=1.0, feature="F1", out="Distance", dims="3D", w=None, rand=1.0, smooth=None):
        n = self.node("ShaderNodeTexVoronoi", voronoi_dimensions=dims, feature=feature)
        self.put(n.inputs["Vector"], vec); self.put(n.inputs["Scale"], scale); self.put(n.inputs["Randomness"], rand)
        if w is not None:
            self.put(n.inputs["W"], w)
        if smooth is not None:
            self.put(n.inputs["Smoothness"], smooth)
        return n.outputs[out]

    def image(self, img, vec, interp="Linear", ext="REPEAT", out=0):
        n = self.node("ShaderNodeTexImage", image=img, interpolation=interp, extension=ext)
        self.put(n.inputs[0], vec)
        return n.outputs[out]

    def ramp(self, f, stops):
        n = self.node("ShaderNodeValToRGB")
        self.put(n.inputs[0], f)
        e = n.color_ramp.elements
        while len(e) > 1:
            e.remove(e[-1])
        e[0].position = stops[0][0]; e[0].color = (*stops[0][1], 1)
        for p, c in stops[1:]:
            x = e.new(p); x.color = (*c, 1)
        return n.outputs[0]

    def value(self, name, v=0.0):
        n = self.node("ShaderNodeValue", name=name, label=name)
        n.outputs[0].default_value = v
        return n.outputs[0]


def data_image(name, w, h, ext_float=True):
    im = bpy.data.images.get(name)
    if im and tuple(im.size) != (w, h):
        bpy.data.images.remove(im); im = None
    if not im:
        im = bpy.data.images.new(name, w, h, alpha=True, float_buffer=ext_float, is_data=True)
        im.alpha_mode = "CHANNEL_PACKED"
    return im


def fill_image(im, arr):
    """arr (h, w, 4) float32, row 0 = bottom (v = 0)"""
    im.pixels.foreach_set(np.ascontiguousarray(arr, dtype=np.float32).ravel())
    im.update()
    im.update_tag()     # without this Cycles keeps the first frame's pixels when use_persistent_data is on
