"""Materials of Marmalade. Simple versions for the grey-box film; 02's mat_lib takes over fur, knit, felt and eyes in phase B."""
import bpy

from core import meshkit


def _new(name, color, rough=.6, **kw):
    m = meshkit.simple_material(name, color, rough=rough, **kw)
    m["film_key"] = name
    return m, m.node_tree, next(n for n in m.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")


def painted(name, viewport, rough=.8, sheen=.35, fuzz=.35, bump=0.0, scale=60.0, spec=.25, sss=0.0):
    """Colour from the vertex attribute "tint", with a soft lighter edge like short plush."""
    m, nt, p = _new(name, viewport, rough)
    if len(nt.nodes) > 3:
        return m
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "tint"
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = .28
    pw = nt.nodes.new("ShaderNodeMath")
    pw.operation, pw.inputs[1].default_value, pw.use_clamp = "MULTIPLY", fuzz, True
    nt.links.new(lw.outputs["Facing"], pw.inputs[0])
    hs = nt.nodes.new("ShaderNodeHueSaturation")
    hs.inputs["Value"].default_value, hs.inputs["Saturation"].default_value = 1.55, .92
    nt.links.new(a.outputs["Color"], hs.inputs["Color"])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    nt.links.new(pw.outputs[0], mx.inputs["Factor"])
    nt.links.new(a.outputs["Color"], mx.inputs["A"])
    nt.links.new(hs.outputs[0], mx.inputs["B"])
    nt.links.new(mx.outputs["Result"], p.inputs["Base Color"])
    p.inputs["Sheen Weight"].default_value, p.inputs["Sheen Roughness"].default_value = sheen, .45
    nt.links.new(a.outputs["Color"], p.inputs["Sheen Tint"])
    p.inputs["Specular IOR Level"].default_value = spec
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Radius"].default_value = (1.0, .35, .15)
        p.inputs["Subsurface Scale"].default_value = .02
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 4
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = bump, .004
        nt.links.new(n.outputs[0], b.inputs["Height"])
        nt.links.new(b.outputs[0], p.inputs["Normal"])
    return m


def cornea(name):
    """Clear and only seen by its reflections."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m["film_key"] = name
    nt = m.node_tree
    nt.nodes.clear()
    out, mix = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeMixShader")
    tr, gl, fr = nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeBsdfAnisotropic"), nt.nodes.new("ShaderNodeFresnel")
    gl.inputs["Roughness"].default_value = .06
    fr.inputs["IOR"].default_value = 1.38
    nt.links.new(fr.outputs[0], mix.inputs["Fac"])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    m.surface_render_method = "BLENDED"
    m.use_transparent_shadow = True
    m.diffuse_color = (1, 1, 1, .08)
    return m


def eye_paint(name, viewport, glow=.10, rough=.35):
    """Iris and white: painted, with a little light of its own so that the eyes live in dark shots."""
    m, nt, p = _new(name, viewport, rough)
    if len(nt.nodes) > 3:
        return m
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "tint"
    nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(a.outputs["Color"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = glow
    return m


def plain(name, color, **kw):
    m, _, _ = _new(name, color, **kw)
    return m


def enamel(name):
    """Teeth: paint from "tint", smooth and a little wet."""
    m, nt, p = _new(name, "#FFF8EA", rough=.24)
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "tint"
    nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Coat Weight"].default_value = .35
    return m


def water(name):
    """A thread of tears on the lid: throws back whatever light there is, with a faint glow of its own so that it is still a line in a dark street."""
    m, _, p = _new(name, "#F6FBFF", rough=.05)
    p.inputs["Specular IOR Level"].default_value = 1.0
    p.inputs["Coat Weight"].default_value = 1.0
    p.inputs["Emission Color"].default_value = (.85, .93, 1.0, 1.0)
    p.inputs["Emission Strength"].default_value = .06
    return m


def velvet(name, color):
    """Dark and quite without shine: the line of the lid. With shine it looks like a rubber cord in a close-up."""
    m, _, p = _new(name, color, rough=1.0)
    p.inputs["Specular IOR Level"].default_value = .04
    return m


def catchlight(name, gain=5.0, rest=.06):
    """04's solution for both casts (requests/03-from-04-catchlights.md): no lamp, but paint five times whiter than white that throws back the light that really falls on the eye.
    In the dark a faint soft point is left: `rest` times `tint`, which is 1 in the middle of the large point and 0 at its edge and on the small one."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m["film_key"] = name
    nt = m.node_tree
    nt.nodes.clear()
    a, d, e, s, o = (nt.nodes.new(f"ShaderNode{x}") for x in ("Attribute", "BsdfDiffuse", "Emission", "AddShader", "OutputMaterial"))
    a.attribute_name = "tint"
    d.inputs["Color"].default_value, e.inputs["Strength"].default_value = (gain, gain, gain, 1), rest
    nt.links.new(a.outputs["Color"], e.inputs["Color"])
    nt.links.new(d.outputs[0], s.inputs[0])
    nt.links.new(e.outputs[0], s.inputs[1])
    nt.links.new(s.outputs[0], o.inputs["Surface"])
    m.diffuse_color = (1, 1, 1, 1)
    return m
