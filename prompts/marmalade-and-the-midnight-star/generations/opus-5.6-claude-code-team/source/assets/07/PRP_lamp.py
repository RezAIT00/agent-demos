"""PRP_lamp: street lamp, 3.0 m, crooked iron with a snow cap. Built once; 22 instances stand in Main Street and carry `on` (0-1, up to 1.4 for the spark).
The glass is at Z 2.44 to 2.80. Its material reads `on` from the instancing empty."""
import math

import bpy
import numpy as np

from core import meshkit as mk
from p7 import A, IRON, Prop, math_node, snowy, worn

ASSET_ID = "PRP_lamp"


def build(quality):
    P = Prop(ASSET_ID, quality)
    P.root["on"] = 0.0
    k = P.kit()
    iron, snow, brass = k.mat("iron", IRON, rough=0.48, metal=0.75), snowy(k), k.mat("brass", "#A97C38", rough=0.35, metal=1.0)
    worn(k.mats[iron], 0.22, 9)
    s = P.seg(12)
    k.lathe("foot", [(0.0, 0.0), (0.21, 0.0), (0.22, 0.05), (0.18, 0.09), (0.165, 0.20), (0.11, 0.27), (0.085, 0.42), (0.10, 0.45), (0.075, 0.49)], iron, seg=s)
    post = [(0, 0, 0.45), (0.025, 0, 0.95), (0.045, 0.01, 1.35), (0.015, 0.01, 1.85), (-0.025, 0, 2.20), (0.0, 0, 2.36)]          # not quite straight: somebody leaned a ladder on it
    k.rod("post", post, [0.060, 0.050, 0.045, 0.042, 0.040, 0.050], iron, seg=s, smooth_n=4)
    for z, x in ((0.98, 0.026), (1.86, 0.014)):
        k.ring("knot", (x, 0, z), 0.052, 0.017, iron, seg=s, sub=6)
    k.rod("rest", [(-0.27, 0, 2.02), (-0.24, 0, 2.03), (0.21, 0, 2.05), (0.24, 0, 2.04)], [0.014, 0.017, 0.017, 0.014], iron, seg=8)        # ladder rest
    for x in (-1, 1):
        k.ball("knob", (x * 0.26 - 0.015, 0, 2.035), 0.026, iron, seg=10, rings=7)
        pts = [A((x * t * 0.16 - 0.01, 0, 2.05 + 0.26 * t - 0.10 * math.sin(math.pi * t))) for t in np.linspace(0.15, 1, 6)]
        k.rod("scroll", pts, [0.012, 0.013, 0.013, 0.012, 0.011, 0.009], iron, seg=6)
    # a six-sided lantern, wider at the top
    k.lathe("cup", [(0.03, 2.32), (0.085, 2.36), (0.135, 2.40), (0.150, 2.425), (0.135, 2.445)], iron, seg=6)
    for i in range(6):
        a = math.pi / 3 * i
        d = A((math.cos(a), math.sin(a), 0))
        k.rod("bar", [d * 0.133 + A((0, 0, 2.43)), d * 0.182 + A((0, 0, 2.805))], 0.0105, iron, seg=6)
    k.lathe("roof", [(0.175, 2.790), (0.225, 2.795), (0.232, 2.812), (0.150, 2.872), (0.085, 2.905), (0.060, 2.930), (0.060, 2.950), (0.0, 2.955)], iron, seg=6)
    k.lathe("finial", [(0.022, 2.95), (0.030, 2.975), (0.018, 2.992), (0, 3.02)], brass, seg=10)
    k.lathe("cap", [(0.236, 2.806), (0.246, 2.828), (0.215, 2.878), (0.150, 2.925), (0.080, 2.958), (0.030, 2.972), (0, 2.974)], snow, seg=P.seg(18), wobble=lambda p, z: 1 + 0.045 * math.sin(3 * p + 0.6) + 0.03 * math.sin(5 * p + z * 9))
    for x in (-1, 1):
        k.blob("restsnow", (x * 0.15, 0, 2.055), (0.075, 0.026, 0.024), snow, seed=3 + x, seg=12, rings=8)
    k.blob("footsnow", (0.02, 0, 0.0), (0.36, 0.34, 0.085), snow, seed=9, bump=0.18, seg=P.seg(18), rings=10, flat=0.1)
    P.put(k, "post")
    g = P.kit()
    g.mats.append(milk_glass())
    g.lathe("glass", [(0.0, 2.438), (0.122, 2.438), (0.172, 2.800), (0.0, 2.800)], 0, seg=6)
    P.put(g, "glass", smooth=False)
    b = P.kit()
    mantle = mk.simple_material(f"{ASSET_ID}_mantle", "#FFD9A0", rough=0.6, emit=110.0, attr="on")
    mantle.cycles.emission_sampling = "NONE"                                 # the glass is the lamp that lights the street, the mantle is only seen
    b.mats.append(mantle)
    b.lathe("mantle", [(0.0, 2.520), (0.016, 2.528), (0.030, 2.560), (0.032, 2.610), (0.022, 2.655), (0.0, 2.675)], 0, seg=P.seg(10))
    b.lathe("burner", [(0.010, 2.43), (0.012, 2.50), (0.022, 2.51), (0.020, 2.525), (0, 2.527)], b.mat("brass"), seg=10)
    m = P.put(b, "mantle")
    m.visible_shadow = m.visible_diffuse = False
    return P.col


def milk_glass():
    """Milky panes round the mantle: half clear glass, half a glow that is strongest near the mantle. Reads `on` from the lamp that instances it."""
    m = bpy.data.materials.new(f"{ASSET_ID}_glass")
    m.diffuse_color = mk.srgb("#FFB45A")
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    N.clear()
    at = N.new("ShaderNodeAttribute")
    at.attribute_type, at.attribute_name = "INSTANCER", "on"
    tc, sub, ln = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeVectorMath"), N.new("ShaderNodeVectorMath")
    sub.operation, ln.operation = "SUBTRACT", "LENGTH"
    sub.inputs[1].default_value = (0, 0, 2.60)
    K.new(tc.outputs["Object"], sub.inputs[0])
    K.new(sub.outputs[0], ln.inputs[0])
    near = N.new("ShaderNodeMapRange")
    near.interpolation_type = "SMOOTHSTEP"
    for k, v in (("From Min", 0.23), ("From Max", 0.12), ("To Min", 0.45), ("To Max", 1.0)):
        near.inputs[k].default_value = v
    K.new(ln.outputs["Value"], near.inputs["Value"])
    em, gl, add, mix, milk, out = (N.new(f"ShaderNode{t}") for t in ("Emission", "BsdfGlass", "AddShader", "MixShader", "BsdfTranslucent", "OutputMaterial"))
    em.inputs["Color"].default_value = mk.srgb("#FFA23C")
    K.new(math_node(nt, "MULTIPLY", math_node(nt, "MULTIPLY", at.outputs["Fac"], near.outputs[0]), 7.5), em.inputs["Strength"])
    gl.inputs["Roughness"].default_value = 0.06
    milk.inputs["Color"].default_value = mk.srgb("#D8D2C4")
    mix.inputs[0].default_value = 0.35
    K.new(gl.outputs[0], mix.inputs[1])
    K.new(milk.outputs[0], mix.inputs[2])
    K.new(mix.outputs[0], add.inputs[0])
    K.new(em.outputs[0], add.inputs[1])
    K.new(add.outputs[0], out.inputs["Surface"])
    m.cycles.emission_sampling = "FRONT"
    return m
