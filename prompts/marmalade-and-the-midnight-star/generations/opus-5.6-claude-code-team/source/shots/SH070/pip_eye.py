"""04. SH070, Pip's eye in the close-up (f1354-1390), order of 00, 23 Dec. Two things, in this shot only:
glow()  the wide glow of the lantern (0.34 m, light that is only added) hangs in front of his face and laid a brown veil over his black pupils. It now leaves out what lies on a pupil; ring, white, catchlights, lids and fur keep it.
tear()  the tear was real water: it bent the dark iris and the skin under the fur into a brown spot, and nearly all lamps are hidden from mirrors, so it had no glint. Now it is clear, with a cool and a warm glint of its own."""
import math

import bpy
from mathutils import Matrix, Vector


def glow(face="CHR_pip_face", ball="PRP_handlantern_halo_wide", mark="pupil_mark"):
    me = bpy.data.objects[face].data
    i = next(k for k, m in enumerate(me.materials) if m and "pupil" in m.name.lower())
    on = [0.0] * len(me.vertices)
    for p in me.polygons:
        if p.material_index == i:
            for v in p.vertices:
                on[v] = 1.0
    a = me.attributes.get(mark) or me.attributes.new(mark, "FLOAT", "POINT")
    a.data.foreach_set("value", on)
    nt = bpy.data.objects[ball].material_slots[0].material.node_tree
    N, K = nt.nodes, nt.links
    geo = N.new("ShaderNodeNewGeometry")

    def op(kind, *x, vec=False, out=0):
        n = N.new("ShaderNodeVectorMath" if vec else "ShaderNodeMath")
        n.operation = kind
        S = [s for s in n.inputs if s.enabled]
        for s, v in zip(S, x):
            if isinstance(v, bpy.types.NodeSocket):
                K.new(v, s)
            else:
                s.default_value = v
        return next(s for s in n.outputs if s.enabled)

    def shoot(at, to):
        """What lies next behind `at`: where, and is it a pupil?"""
        n = N.new("ShaderNodeRaycast")
        n.inputs["Length"].default_value = 1.0
        K.new(at, n.inputs["Position"]), K.new(to, n.inputs["Direction"])
        n.sample_attribute_items.new("FLOAT", mark)
        n.inputs[mark].default_value = mark
        return n.outputs["Hit Position"], n.outputs[mark]
    to = op("SCALE", geo.outputs["Incoming"], -1.0, vec=True)
    step = op("SCALE", to, 0.0002, vec=True)
    first, _ = shoot(op("ADD", geo.outputs["Position"], step, vec=True), to)       # the clear cornea, or a lid, a hair, a catchlight: then it is no pupil
    _, pupil = shoot(op("ADD", first, step, vec=True), to)
    em = next(n for n in N if n.type == "EMISSION")
    K.new(op("MULTIPLY", em.inputs["Strength"].links[0].from_socket, op("SUBTRACT", 1.0, pupil)), em.inputs["Strength"])


def tear(name="PRP_tear_water", body="PRP_tear_body", tilt=60, lift=0.0025, tail=0.5, rim_=1.6, low_=0.55, hi=2.4):
    """tilt: the skin under his eye looks down, so the tail of the drop pointed at the lens; now it points up the cheek (degrees). lift: so far towards us, out of the fur (metres). tail: share of its length, a long one stood on the lid like a thorn."""
    a = math.radians(tilt)
    bpy.data.objects[body].visible_glossy = False                          # or the clear dome of the eye mirrors its glint
    me = bpy.data.objects[body].data
    for v in me.vertices:
        if v.co.z > 0:
            v.co.z *= tail
    me.transform(Matrix.Translation(lift * Vector((0, -math.cos(a), math.sin(a)))) @ Matrix.Rotation(-a, 4, "X"))
    nt = bpy.data.materials[name].node_tree
    N, K = nt.nodes, nt.links
    out = next(n for n in N if n.type == "OUTPUT_MATERIAL")
    geo, cam, sep, lw = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeVectorTransform"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeLayerWeight")
    cam.vector_type, cam.convert_from, cam.convert_to = "NORMAL", "WORLD", "CAMERA"
    K.new(geo.outputs["Normal"], cam.inputs[0]), K.new(cam.outputs[0], sep.inputs[0])
    lw.inputs["Blend"].default_value = 0.5
    x, y, rim = sep.outputs[0], sep.outputs[1], lw.outputs["Facing"]

    def op(kind, *v):
        n = N.new("ShaderNodeMath")
        n.operation = kind
        for s, q in zip(n.inputs, v):
            if isinstance(q, bpy.types.NodeSocket):
                K.new(q, s)
            else:
                s.default_value = q
        return n.outputs[0]

    def spot(cx, cy, r, soft):                                              # a round glint where the skin of the drop looks to (cx, cy), seen from the lens
        d = op("SQRT", op("ADD", op("POWER", op("SUBTRACT", x, cx), 2.0), op("POWER", op("SUBTRACT", y, cy), 2.0)))
        n = N.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        K.new(d, n.inputs["Value"])
        for k, v in (("From Min", r), ("From Max", r + soft), ("To Min", 1.0), ("To Max", 0.0)):
            n.inputs[k].default_value = v
        return n.outputs["Result"]

    def light(color, strength):
        n = N.new("ShaderNodeEmission")
        n.inputs["Color"].default_value = (*color, 1.0)
        K.new(strength, n.inputs["Strength"]) if isinstance(strength, bpy.types.NodeSocket) else setattr(n.inputs["Strength"], "default_value", strength)
        return n.outputs[0]

    def add(a, b):
        n = N.new("ShaderNodeAddShader")
        K.new(a, n.inputs[0]), K.new(b, n.inputs[1])
        return n.outputs[0]
    clear, mix = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    K.new(op("POWER", rim, rim_), mix.inputs[0])
    mix.inputs[6].default_value, mix.inputs[7].default_value = (1, 1, 1, 1), (0.40, 0.52, 0.72, 1)      # the edge of a drop is a little darker and cooler
    K.new(mix.outputs[2], clear.inputs[0])
    low = op("MULTIPLY", spot(0.14, -0.66, 0.08, 0.34), low_)                                            # light that came through gathers at the lower side
    s = add(add(add(clear.outputs[0], light((0.86, 0.90, 1.0), op("MULTIPLY", spot(-0.36, 0.34, 0.23, 0.10), hi))), light((1.0, 0.62, 0.26), op("MULTIPLY", spot(0.46, 0.02, 0.09, 0.09), 1.0))), light((1.0, 0.86, 0.70), low))
    front = N.new("ShaderNodeMixShader")                                                                    # only the near side of the drop: the far one would double everything
    see = N.new("ShaderNodeBsdfTransparent")
    K.new(geo.outputs["Backfacing"], front.inputs[0]), K.new(s, front.inputs[1]), K.new(see.outputs[0], front.inputs[2])
    K.new(front.outputs[0], out.inputs["Surface"])
    bpy.data.materials[name].cycles.emission_sampling = "NONE"
