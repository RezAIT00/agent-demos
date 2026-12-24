"""PRP_star, the Midnight Star: 1.6 m, hand-blown faceted glass over a brass frame, with a living core. Origin = its centre; faces -Y (Main Street).

CTRL_PRP_star: glow 0-10 (5 = act one, 8 = reborn), flicker 0-1 (dims it), crack 0-1. Three states:
  radiant  glow 5, crack 0        dead  glow 0, crack 1: grey glass, dark hairline cracks, frost       reborn  glow 8, crack 1: warmer, gold light in the cracks
"""
import math

import bpy
import numpy as np

from core import meshkit as mk
from p7 import A, BRASS, Prop, Shapes, ctrl_value, lets_light_in, math_node, worn

ASSET_ID = "PRP_star"
R, RI, D = 0.80, 0.37, 0.27


def ringpoint(i, k=1.0, y=0.0):
    r = (R if i % 2 == 0 else RI) * k
    return A((r * math.sin(math.pi * i / 5), y, r * math.cos(math.pi * i / 5)))


def glass_material(c):
    """The faceted shell: thick golden glass you can look into, with milk in it that takes the light of the core. Dead, it is grey and frosted."""
    m = bpy.data.materials.new(f"{ASSET_ID}_glass")
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    N.clear()
    M = lambda op, a, b=None, clamp=False: math_node(nt, op, a, b, clamp=clamp)
    glow, flick, crack = ctrl_value(nt, c, "glow"), ctrl_value(nt, c, "flicker"), ctrl_value(nt, c, "crack")
    power = M("MULTIPLY", glow, M("SUBTRACT", 1.0, flick))
    lit = M("MULTIPLY", power, 0.5, clamp=True)                                 # 0 dead .. 1 alive
    dead = M("SUBTRACT", 1.0, lit)
    tc = N.new("ShaderNodeTexCoord")

    def node(t, props=None, **inputs):
        n = N.new("ShaderNode" + t)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inputs.items():
            i = n.inputs[k.replace("_", " ")]
            if isinstance(v, bpy.types.NodeSocket):
                K.new(v, i)
            else:
                i.default_value = mk.srgb(v) if isinstance(v, str) else v
        return n

    def mixc(t, a, b):
        n = node("Mix", dict(data_type="RGBA"))
        for i, v in ((0, t), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket):
                K.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = mk.srgb(v) if isinstance(v, str) else v
        return n.outputs[2]

    def mixs(t, a, b):
        n = node("MixShader")
        for i, v in enumerate((t, a, b)):
            if isinstance(v, bpy.types.NodeSocket):
                K.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]
    ln = node("VectorMath", dict(operation="LENGTH"))
    K.new(tc.outputs["Object"], ln.inputs[0])
    r = ln.outputs["Value"]
    # cracks: borders of large irregular cells
    warp = node("TexNoise", Scale=3.0, Vector=tc.outputs["Object"])
    mv = node("VectorMath", dict(operation="MULTIPLY_ADD"))
    K.new(warp.outputs["Color"], mv.inputs[0])
    mv.inputs[1].default_value = (0.13, 0.13, 0.13)                                       # nearly straight: glass breaks in lines, marble has veins
    K.new(tc.outputs["Object"], mv.inputs[2])
    vor = node("TexVoronoi", dict(feature="DISTANCE_TO_EDGE"), Scale=3.1, Vector=mv.outputs[0])
    shard = node("TexVoronoi", dict(feature="F1"), Scale=3.1, Vector=mv.outputs[0])
    ramp = lambda v, lo, hi, x0=0.0, x1=1.0: node("MapRange", dict(interpolation_type="SMOOTHSTEP"), From_Min=lo, From_Max=hi, To_Min=x0, To_Max=x1, Value=v).outputs[0]
    fuzz = lambda sc, det=2.0: node("TexNoise", Scale=sc, Detail=det, Vector=tc.outputs["Object"]).outputs[0]
    width = ramp(fuzz(4.3), 0.30, 0.72, 0.30, 1.25)                                # thin, thinner, gone for a while: no wire has that
    gap = M("DIVIDE", M("ADD", vor.outputs["Distance"], M("MULTIPLY", M("SUBTRACT", fuzz(26.0), 0.5), 0.010)), width)
    there = M("MULTIPLY", crack, ramp(fuzz(2.1), 0.33, 0.47))
    lines = M("MULTIPLY", ramp(gap, 0.0100, 0.0025), there)
    sheet = M("MULTIPLY", M("MULTIPLY", ramp(gap, 0.130, 0.0), ramp(fuzz(9.0, 5.0), 0.38, 0.68)), M("MULTIPLY", there, 0.60))      # the broken face that runs down into the glass
    dark_part = ramp(fuzz(6.2), 0.54, 0.66, 0.0, 0.85)
    # hand-blown swirls and dents
    sw = node("TexNoise", Scale=2.2, Detail=3.0, Distortion=1.4, Vector=tc.outputs["Object"]).outputs[0]
    dents = node("Bump", Height=node("TexNoise", Scale=5.0, Detail=1.0, Vector=tc.outputs["Object"]).outputs[0], Distance=0.03, Strength=0.5).outputs[0]
    tilt = node("VectorMath", dict(operation="MULTIPLY_ADD"))                      # every shard has slipped a little: each mirrors another piece of the sky
    K.new(shard.outputs["Color"], tilt.inputs[0])
    tw = node("CombineXYZ")
    for i in range(3):
        K.new(M("MULTIPLY", crack, 0.34), tw.inputs[i])
    K.new(tw.outputs[0], tilt.inputs[1])
    back = node("VectorMath", dict(operation="MULTIPLY_ADD"))
    K.new(tw.outputs[0], back.inputs[0])
    back.inputs[1].default_value = (-0.5, -0.5, -0.5)
    K.new(dents, back.inputs[2])
    K.new(back.outputs[0], tilt.inputs[2])
    unit = node("VectorMath", dict(operation="NORMALIZE"))
    K.new(tilt.outputs[0], unit.inputs[0])
    dents = unit.outputs[0]
    half = M("MULTIPLY", ramp(power, 0.05, 0.50), ramp(power, 1.2, 2.0, 1.0, 0.0))              # a little flame in it: amber, no longer the grey of the dead glass
    frost = node("TexNoise", Scale=14.0, Detail=8.0, Vector=tc.outputs["Object"]).outputs[0]
    core = M("POWER", 2.718, M("MULTIPLY", M("MULTIPLY", r, r), -4.0))
    hot = M("POWER", 2.718, M("MULTIPLY", M("MULTIPLY", r, r), -14.0))              # 1 at the hub, a quarter at 0.3 m, nothing at the points
    face = node("VectorMath", dict(operation="DOT_PRODUCT"))                       # every facet takes its own share of the light, from its direction alone: alive, the star is cut glass and not a paper lantern
    K.new(tc.outputs["Normal"], face.inputs[0])
    face.inputs[1].default_value = (9.1, 2.0, 13.7)
    facet = M("ADD", 0.5, M("MULTIPLY", M("SINE", M("ADD", face.outputs["Value"], 0.7)), 0.5))
    full = ramp(power, 1.2, 2.6)
    eye = M("ADD", M("MINIMUM", power, 4.5), M("MULTIPLY", M("MAXIMUM", M("SUBTRACT", power, 4.5), 0.0), 0.10))              # glow 10 is for the world: seen by the eye the gold would bleach to salmon
    share = M("ADD", 1.0, M("MULTIPLY", full, M("SUBTRACT", M("MULTIPLY", facet, 1.25), 0.72)))
    amber = mixc(core, mixc(facet, "#DE7400", "#FFA416"), mixc(facet, "#FFBE48", "#FFF1CC"))
    clear = node("BsdfGlass", Color=mixc(half, mixc(lit, "#AEB9CB", mixc(facet, "#E8871C", "#FFEFCC")), "#F0B040"), IOR=1.32, Normal=dents, Roughness=M("ADD", 0.03, M("MULTIPLY", dead, M("MULTIPLY", frost, 0.5)))).outputs[0]
    body = M("ADD", M("MULTIPLY", core, 0.62), M("MULTIPLY", sw, 0.30))
    inner = node("Emission", Color=mixc(half, mixc(full, mixc(core, "#FF9A24", "#FFD88A"), amber), mixc(hot, mixc(core, "#B86A06", "#FFC860"), "#FFF4D6")), Strength=M("MULTIPLY", M("MULTIPLY", body, share), M("MULTIPLY", eye, M("ADD", 0.62, M("MULTIPLY", half, M("ADD", 0.45, M("MULTIPLY", hot, 2.6))))))).outputs[0]
    skin = node("BsdfPrincipled", Base_Color=mixc(half, mixc(frost, "#69738A", "#C3CEDF"), mixc(core, mixc(frost, "#7A4A06", "#B87C12"), "#FFC850")), Roughness=0.45).outputs[0]
    milk = mixs(lit, skin, inner)
    glass = mixs(M("ADD", M("MULTIPLY", sw, 0.45), M("MULTIPLY", dead, 0.30), clamp=True), clear, milk)
    shine = node("BsdfGlossy", Color=mixc(half, "#FFFFFF", "#8FB4FF"), Roughness=0.06, Normal=dents).outputs[0]
    fr = node("Fresnel", IOR=1.45, Normal=dents).outputs[0]
    glass = mixs(M("MULTIPLY", fr, 0.8, clamp=True), glass, shine)
    nz = node("SeparateXYZ", Vector=node("NewGeometry").outputs["True Normal"]).outputs[2]
    blue = M("MULTIPLY", M("MULTIPLY", ramp(nz, -0.02, 0.16), ramp(r, 0.26, 0.60)), M("MULTIPLY", half, 0.86))       # facets that look up mirror the night, most at the tips
    glass = mixs(blue, glass, mixs(0.45, node("Emission", Color=mixc(sw, "#163A9E", "#7FA8FF"), Strength=0.40).outputs[0], shine))
    edge_light = mixs(0.45, node("BsdfDiffuse", Color="#EAF2FF").outputs[0], node("BsdfGlossy", Color="#FFFFFF", Roughness=0.22).outputs[0])
    broken = mixs(dark_part, edge_light, node("BsdfDiffuse", Color="#1A2130").outputs[0])
    seam = mixs(lit, broken, node("Emission", Color="#FFE2A0", Strength=M("MULTIPLY", eye, 1.6)).outputs[0])
    veil = mixs(0.5, node("BsdfTranslucent", Color=mixc(half, "#DDE9FF", "#FFC860")).outputs[0], node("BsdfGlossy", Color=mixc(half, "#F2F7FF", "#FFD890"), Roughness=0.35).outputs[0])
    glass = mixs(M("MULTIPLY", sheet, M("SUBTRACT", 1.0, M("MULTIPLY", lit, 0.75))), glass, veil)
    out = node("OutputMaterial")
    K.new(lets_light_in(nt, mixs(lines, glass, seam), "#FFF1D8"), out.inputs["Surface"])
    m.cycles.emission_sampling = "NONE"                                         # the core is the lamp
    m.diffuse_color = mk.srgb("#FFD36B")
    return m


def core_material(c):
    """The living core: this is the light of the star. Its brightness is a real number of watts, so tree, square and faces get it without another lamp."""
    m = bpy.data.materials.new(f"{ASSET_ID}_core")
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    N.clear()
    glow, flick = ctrl_value(nt, c, "glow"), ctrl_value(nt, c, "flicker")
    power = math_node(nt, "MULTIPLY", glow, math_node(nt, "SUBTRACT", 1.0, flick))
    em, out = N.new("ShaderNodeEmission"), N.new("ShaderNodeOutputMaterial")
    em.inputs["Color"].default_value = mk.srgb("#FFC468")
    lp = N.new("ShaderNodeLightPath")                                           # the eye gets a quarter of what the world gets, or the facets would drown in white
    seen = math_node(nt, "MAXIMUM", lp.outputs["Is Camera Ray"], math_node(nt, "MAXIMUM", lp.outputs["Is Transmission Ray"], lp.outputs["Is Glossy Ray"]))
    tc, ln = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeVectorMath")         # to the eye it is white-hot in the middle and amber towards its points; the world gets the same light as before
    ln.operation = "LENGTH"
    K.new(tc.outputs["Object"], ln.inputs[0])
    q = math_node(nt, "DIVIDE", ln.outputs["Value"], 0.15)
    heart = math_node(nt, "POWER", 2.718, math_node(nt, "MULTIPLY", math_node(nt, "MULTIPLY", q, q), -1.0))
    most = math_node(nt, "ADD", math_node(nt, "MINIMUM", power, 4.5), math_node(nt, "MULTIPLY", math_node(nt, "MAXIMUM", math_node(nt, "SUBTRACT", power, 4.5), 0.0), 0.10))
    eye = math_node(nt, "MULTIPLY", most, math_node(nt, "ADD", 0.40, math_node(nt, "MULTIPLY", heart, 4.6)))
    K.new(math_node(nt, "ADD", math_node(nt, "MULTIPLY", seen, eye), math_node(nt, "MULTIPLY", power, math_node(nt, "MULTIPLY", math_node(nt, "SUBTRACT", 1.0, seen), 9.0))), em.inputs["Strength"])
    mix = N.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    K.new(math_node(nt, "MULTIPLY", seen, 1.0), mix.inputs[0])
    hot = N.new("ShaderNodeMix")
    hot.data_type = "RGBA"
    K.new(heart, hot.inputs[0])
    hot.inputs[6].default_value, hot.inputs[7].default_value = mk.srgb("#FF9420"), mk.srgb("#FFF8E8")
    mix.inputs[6].default_value = mk.srgb("#FFC468")
    K.new(hot.outputs[2], mix.inputs[7])
    K.new(mix.outputs[2], em.inputs["Color"])
    K.new(em.outputs[0], out.inputs["Surface"])
    m.cycles.emission_sampling = "FRONT"
    m.diffuse_color = mk.srgb("#FFF0C0")
    return m


def build(quality):
    P = Prop(ASSET_ID, quality)
    c = P.control(glow=5.0, flicker=0.0, crack=0.0)
    k = Shapes(ASSET_ID)
    k.mats.append(glass_material(c))
    # every point has two long facets per side, broken once by a rising ring, so that light catches at different angles
    for s in (-1, 1):
        V = [A((0, s * D, 0))] + [ringpoint(i, 0.46 if i % 2 == 0 else 0.62, s * D * (0.80 if i % 2 == 0 else 0.56)) for i in range(10)] + [ringpoint(i, 0.985, s * 0.018) for i in range(10)]
        F = [(0, 1 + i, 1 + (i + 1) % 10) for i in range(10)]
        for i in range(10):
            a, b, q, t = 1 + i, 1 + (i + 1) % 10, 11 + i, 11 + (i + 1) % 10
            F += [(a, q, b), (b, q, t)] if i % 2 == 0 else [(a, q, t), (a, t, b)]
        k.add("face", V, F, 0)
    P.put(k, "glass", smooth=False, tidy=True)
    h = Shapes(ASSET_ID)                                                  # a small star of light in the middle of the big one
    h.mats.append(core_material(c))
    for s in (-1, 1):
        V = [A((0, s * 0.105, 0))] + [ringpoint(i, 0.50 if i % 2 == 0 else 0.44, s * 0.012) for i in range(10)]
        h.add("core", V, [(0, 1 + i, 1 + (i + 1) % 10) for i in range(10)], 0)
    P.put(h, "core", smooth=False, tidy=True)
    f = P.kit()
    brass = f.mat("brass", BRASS, rough=0.28, metal=1.0)
    worn(f.mats[brass])
    for i in range(10):
        a, b = ringpoint(i), ringpoint(i + 1)
        f.rod("edge", [a, (a + b) / 2 * 1.004, b], [0.024, 0.019, 0.024] if i % 2 == 0 else [0.024, 0.019, 0.024], brass, seg=P.seg(8), caps=2)
    for i in range(0, 10, 2):
        f.ball("tip", ringpoint(i, 1.012), 0.040, brass)
        for s in (-1, 1):                                                 # leading along the ridge of each point
            f.rod("lead", [ringpoint(i, 0.99, s * 0.02), ringpoint(i, 0.46, s * D * 0.81), A((0, s * D * 1.01, 0))], [0.013, 0.011, 0.013], brass, seg=6)
    for s in (-1, 1):
        f.lathe("boss", [(0, 0.045), (0.035, 0.038), (0.062, 0.015), (0.075, 0.0), (0.06, -0.02)], brass, seg=P.seg(16), rot=mk.rot_xyz(90 * (1 if s < 0 else -1)), at=(0, s * D, 0))
    # socket on the leader of the tree: world Z 23.95 to 24.75. The two lower points stand on a yoke
    f.lathe("socket", [(0.078, -1.55), (0.115, -1.53), (0.118, -1.46), (0.090, -1.42), (0.086, -0.98), (0.115, -0.94), (0.118, -0.86), (0.05, -0.78), (0, -0.75)], brass, seg=P.seg(18))
    f.rod("yoke", [ringpoint(4, 0.80), (0.20, 0, -0.80), (0, 0, -0.86), (-0.20, 0, -0.80), ringpoint(6, 0.80)], [0.022, 0.03, 0.036, 0.03, 0.022], brass, seg=8, smooth_n=5)
    f.rod("stem", [(0, 0, -0.86), ringpoint(5, 0.98)], [0.04, 0.028], brass, seg=10)
    for i in range(3):                                                    # little curls of wire
        a = i * 2.1
        q = [A((0.10 * math.cos(a), 0.10 * math.sin(a), -0.92))] + [A(((0.10 + 0.10 * t) * math.cos(a), (0.10 + 0.10 * t) * math.sin(a), -0.92 + 0.13 * math.sin(3.0 * t))) for t in (0.4, 0.8, 1.2)]
        f.rod("curl", q, [0.014, 0.012, 0.010, 0.007], brass, seg=6, smooth_n=4)
    P.put(f, "frame")
    P.att("core", (0, 0, 0))
    return P.col
