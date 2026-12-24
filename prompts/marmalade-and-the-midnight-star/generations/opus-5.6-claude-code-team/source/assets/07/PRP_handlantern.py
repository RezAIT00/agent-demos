"""PRP_handlantern: Marmalade's lantern. Origin = top of the ring he holds; 0.24 m tall, 0.12 m wide, front to -Y.

CTRL_PRP_handlantern: flame 0-1 (size and light), door 0-1 (hinge at local -X, swings out towards -Y), lean_x, lean_y -1..1 (the flame bends; it is almost a character),
world 0-1 (default 1): how much of its light falls on the world. Set 0 where a lamp of the shot's light stands for it, or it is done twice.

Its lamp does not touch its own brass and glass: from 5 cm away it filled the box with flat orange. A weak one of its own (`self`) draws the edges. The halo belongs to the prop, so it is the same in every shot."""
import math

import bpy
import numpy as np

from core import meshkit as mk
from p7 import A, BRASS, Prop, Shapes, ctrl_value, math_node, real_glass, worn

ASSET_ID = "PRP_handlantern"
W, Z0, Z1 = 0.050, -0.212, -0.098            # half width of the glass box, its bottom and top


def flame_material(c):
    m = bpy.data.materials.new(f"{ASSET_ID}_flame")
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    p = next(n for n in N if n.bl_idname == "ShaderNodeBsdfPrincipled")
    tc, sep = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    K.new(tc.outputs["Object"], sep.inputs[0])
    lw = N.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.45
    h = math_node(nt, "MULTIPLY", sep.outputs["Z"], 1 / 0.058, clamp=True)
    mixf = math_node(nt, "ADD", math_node(nt, "MULTIPLY", lw.outputs["Facing"], 0.75), math_node(nt, "MULTIPLY", h, 0.45), clamp=True)
    r = N.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.0, mk.srgb("#FFF0B0"), 1.0, mk.srgb("#FF6A10")
    q = e.new(0.50)
    q.color = mk.srgb("#FFBE48")
    K.new(mixf, r.inputs[0])
    p.inputs["Base Color"].default_value = mk.srgb("#201008")
    K.new(r.outputs[0], p.inputs["Emission Color"])
    K.new(math_node(nt, "MULTIPLY", math_node(nt, "SUBTRACT", 1.30, mixf), 9.0), p.inputs["Emission Strength"])
    m.cycles.emission_sampling = "NONE"                                   # the point light in the flame lights the world, this is what the eye sees
    m.diffuse_color = mk.srgb("#FF8A2A")
    return m


def halo_material(name, color, strength, fall):
    """Light in the air round the flame: bright in the middle, nothing at the rim, seen from outside only. Reads the object property `level`."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    N.clear()
    lw, geo, at = N.new("ShaderNodeLayerWeight"), N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeAttribute")
    lw.inputs["Blend"].default_value = 0.5
    at.attribute_type, at.attribute_name = "OBJECT", "level"
    k = math_node(nt, "POWER", math_node(nt, "SUBTRACT", 1.0, lw.outputs["Facing"]), fall)
    k = math_node(nt, "MULTIPLY", math_node(nt, "MULTIPLY", k, at.outputs["Fac"]), math_node(nt, "SUBTRACT", 1.0, geo.outputs["Backfacing"]))
    tr, em, add, out = (N.new(f"ShaderNode{q}") for q in ("BsdfTransparent", "Emission", "AddShader", "OutputMaterial"))
    em.inputs["Color"].default_value = mk.srgb(color)
    K.new(math_node(nt, "MULTIPLY", k, strength), em.inputs["Strength"])
    K.new(tr.outputs[0], add.inputs[0])
    K.new(em.outputs[0], add.inputs[1])
    K.new(add.outputs[0], out.inputs["Surface"])
    m.cycles.emission_sampling = "NONE"
    return m


def build(quality):
    P = Prop(ASSET_ID, quality)
    c = P.control(flame=1.0, door=0.0, lean_x=0.0, lean_y=0.0, world=1.0)
    k = P.kit()
    brass, dark = k.mat("brass", BRASS, rough=0.27, metal=1.0), k.mat("dark", "#4A3420", rough=0.5, metal=0.8)
    worn(k.mats[brass], scale=30)
    gl = real_glass(f"{ASSET_ID}_glass", "#FFF6E6", bump=0.0012, scale=22.0, through="#FFEFD6", warm=(c, "flame", "#FFC860", 0.018))
    k.mats.append(gl)
    glass = len(k.mats) - 1
    s = P.seg(1)
    # ring, swivel, chimney cap and a pagoda roof
    k.ring("ring", (0, 0, -0.019), 0.017, 0.0032, brass, rot=mk.rot_xyz(90), seg=24, sub=8)
    k.lathe("cap", [(0, -0.036), (0.006, -0.037), (0.008, -0.042), (0.005, -0.046), (0.017, -0.050), (0.020, -0.054), (0.016, -0.057), (0.015, -0.066)], brass, seg=20)
    for i in range(6):
        a = i * math.pi / 3
        k.ball("vent", (0.0155 * math.cos(a), 0.0155 * math.sin(a), -0.0615), 0.0028, dark, seg=8, rings=5)
    n4 = lambda r, z: [(r * x, r * y, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    prof = [(0.014, -0.064), (0.026, -0.072), (0.046, -0.086), (0.064, -0.0925), (0.066, -0.0955), (0.062, -0.0985), (0.050, -0.0985)]
    V = [q for r, z in prof for q in n4(r, z)]
    F = [(i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4) for i in range(len(prof) - 1) for j in range(4)]
    k.add("roof", V, F, brass)
    for x, y, _ in n4(0.066, 0):
        k.ball("corner", (x, y, -0.0965), 0.0042, brass, seg=8, rings=6)
    k.rbox("base", (0, 0, Z0 - 0.010), (0.124, 0.124, 0.014), 0.004, brass)
    k.rbox("foot", (0, 0, Z0 - 0.021), (0.104, 0.104, 0.010), 0.003, brass)
    for x in (-1, 1):
        for y in (-1, 1):
            k.rod("post", [(x * W, y * W, Z0 - 0.003), (x * W, y * W, Z1 + 0.001)], 0.0045, brass, seg=8)
    h, zc = Z1 - Z0, (Z0 + Z1) / 2
    for x, y, sx, sy in ((1, 0, 0.0015, 2 * W), (-1, 0, 0.0015, 2 * W), (0, 1, 2 * W, 0.0015)):
        k.box("pane", (x * W, y * W, zc), (sx, sy, h), glass)
        for t in (-1, 1):                                                  # crossed wires in front of the panes
            q = A((x * (W + 0.003), y * (W + 0.003), zc))
            side = A((0, 1, 0)) if x else A((1, 0, 0))
            k.rod("wire", [q - side * W * t + A((0, 0, -h / 2)), q + side * W * t + A((0, 0, h / 2))], 0.0011, brass, seg=5)
    k.lathe("burner", [(0.0, Z0 + 0.016), (0.0035, Z0 + 0.016), (0.0045, Z0 + 0.010), (0.013, Z0 + 0.008), (0.018, Z0 + 0.002), (0.020, Z0 - 0.004)], dark, seg=16)
    k.rod("wick", [(0, 0, Z0 + 0.012), (0.0008, 0, Z0 + 0.022)], 0.0016, k.mat("wick", "#1A120C"), seg=6)
    cage = P.put(k, "cage")
    d = P.kit()
    brass2 = d.mat("brass")
    d.mats.append(gl)
    fz = h / 2 - 0.004
    for a, b in (((0.004, 0, -fz), (0.004, 0, fz)), ((2 * W - 0.004, 0, -fz), (2 * W - 0.004, 0, fz)), ((0.004, 0, fz), (2 * W - 0.004, 0, fz)), ((0.004, 0, -fz), (2 * W - 0.004, 0, -fz))):
        d.rod("frame", [a, b], 0.0034, brass2, seg=8)
    d.box("pane", (W, 0, 0), (2 * W - 0.008, 0.0014, 2 * fz), len(d.mats) - 1)
    d.ball("knob", (2 * W - 0.010, -0.006, 0), 0.0048, brass2, seg=10, rings=7)
    door = P.put(d, "door", at=(-W, -W - 0.002, zc))
    mk.drive_value(door, "rotation_euler", c, "door", index=2, scale=-1.95)
    # the flame: a drop with its foot at the origin; it leans by shear (rotation at the foot) and shrinks with `flame`
    f = Shapes(ASSET_ID)
    f.mats.append(flame_material(c))
    prof = [(0, -0.003), (0.0078, 0.0002), (0.0136, 0.007), (0.0152, 0.016), (0.0134, 0.027), (0.0092, 0.040), (0.0046, 0.053), (0.0015, 0.062), (0, 0.068)]
    f.lathe("flame", prof, 0, seg=P.seg(16))
    fl = P.put(f, "flame", at=(0, 0, Z0 + 0.018))
    fl.visible_shadow = fl.visible_diffuse = False                          # the light sits inside it
    for i, (a, b) in enumerate(((0.55, 0.45), (0.55, 0.45), (0.98, 0.02))):
        mk.drive_value(fl, "scale", c, "flame", index=i, scale=a, offset=b)
    dr = fl.driver_add("hide_render").driver                               # no speck of light while the lantern is empty
    dr.type = "SCRIPTED"
    v = dr.variables.new()
    v.name, v.type = "v", "SINGLE_PROP"
    v.targets[0].id, v.targets[0].data_path = c, '["flame"]'
    dr.expression = "v < 0.02"
    mk.drive_value(fl, "rotation_euler", c, "lean_y", index=0, scale=-0.7)
    mk.drive_value(fl, "rotation_euler", c, "lean_x", index=1, scale=0.7)
    mid = (0, 0, Z0 + 0.045)
    for nm, rad, col, st, fall in (("halo", 0.115, "#FFC25A", 1.15, 2.6), ("halo_wide", 0.34, "#FF9E38", 0.30, 3.2)):
        g = Shapes(ASSET_ID)
        g.mats.append(halo_material(f"{ASSET_ID}_{nm}", col, st, fall))
        g.ball(nm, (0, 0, 0), rad, 0, seg=40, rings=24)
        o = P.put(g, nm, at=mid)
        o["level"] = 1.0
        mk.drive_value(o, '["level"]', c, "flame")
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
    lo, own = P.light("light", mid, 9.0, "#FFB054", 0.014), P.light("self", mid, 0.55, "#FFC873", 0.010)
    mk.drive_value(own.data, "energy", c, "flame", scale=0.55)
    d = lo.data.driver_add("energy").driver
    d.type = "SCRIPTED"
    for nm in ("flame", "world"):
        v = d.variables.new()
        v.name, v.type = nm[0], "SINGLE_PROP"
        v.targets[0].id, v.targets[0].data_path = c, f'["{nm}"]'
    d.expression = "9.0 * f * w"
    for l, state in ((lo, "EXCLUDE"), (own, "INCLUDE")):
        only = bpy.data.collections.new(f"{l.name}_reach")
        for o in (cage, door):
            only.objects.link(o)
        l.light_linking.receiver_collection = only
        for q in only.collection_objects:
            q.light_linking.link_state = state
    P.att("flame", (0, 0, Z0 + 0.018))
    P.att("door", (W - 0.010, -W - 0.008, zc))
    return P.col
