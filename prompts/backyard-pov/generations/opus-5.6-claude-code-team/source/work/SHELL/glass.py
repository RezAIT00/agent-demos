"""Shared window glass. One thin quad (or gently bulged grid) per sheet, no Refraction/Glass BSDF, no solidify.
  import sys; sys.path.insert(0, ".../work/SHELL"); from glass import make_glass
  mat = make_glass("DOOR_glass", dirt=1.0, image="//../assets/SHELL/glass_dirt.png")
Needs a UV map running 0..1 over the pane, v up (dirt is heavier at the bottom and in the corners).
R = dust film and wipe streaks, G = finger smudges, B = dried rain spots. dirt scales all of it. Shadow rays: plain transparent x0.88."""
import bpy, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IMG = os.path.join(ROOT, "assets", "SHELL", "glass_dirt.png")

def make_glass(name="SHELL_glass", dirt=1.0, image=None, uv_offset=(0, 0), uv_scale=(1, 1), tint=(.955, .972, .962), haze=.0025):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; K = t.links.new
    def math(op, a, b=None, c=None, clamp=False):
        n = N("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: K(v, n.inputs[i])
        return n.outputs[0]
    out = N("ShaderNodeOutputMaterial"); uv = N("ShaderNodeTexCoord"); mp = N("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (*uv_offset, 0); mp.inputs["Scale"].default_value = (*uv_scale, 1); K(uv.outputs["UV"], mp.inputs["Vector"])
    im = N("ShaderNodeTexImage"); p = image or IMG; im.image = bpy.data.images.load(p, check_existing=True); im.image.colorspace_settings.name = "Non-Color"; K(mp.outputs[0], im.inputs[0])
    s = N("ShaderNodeSeparateColor"); K(im.outputs[0], s.inputs[0]); R, G, B = s.outputs[0], s.outputs[1], s.outputs[2]
    # dust coverage, seen edge-on it gets denser
    lw = N("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .5; f = lw.outputs["Facing"]      # 1 - |cos|, same from both sides
    cos = math("SUBTRACT", 1.0, f); cov = math("ADD", math("MULTIPLY", R, .055 * dirt), math("MULTIPLY", B, .09 * dirt)); cov = math("ADD", cov, math("MULTIPLY", G, .05 * dirt)); cov = math("ADD", cov, haze)
    cov = math("MINIMUM", math("DIVIDE", cov, math("MAXIMUM", cos, .18)), .6)
    # two-surface thin slab: 2R/(1+R), Schlick
    r = math("MULTIPLY_ADD", math("POWER", f, 5.0), .958, .042); r2 = math("DIVIDE", math("MULTIPLY", r, 2.0), math("ADD", r, 1.0))
    tr = N("ShaderNodeBsdfTransparent"); tr.inputs[0].default_value = (*tint, 1)
    df = N("ShaderNodeBsdfDiffuse"); df.inputs[0].default_value = (.62, .60, .56, 1); tl = N("ShaderNodeBsdfTranslucent"); tl.inputs[0].default_value = (.70, .67, .61, 1)
    dm = N("ShaderNodeMixShader"); dm.inputs[0].default_value = .6; K(df.outputs[0], dm.inputs[1]); K(tl.outputs[0], dm.inputs[2])
    a = N("ShaderNodeMixShader"); K(cov, a.inputs[0]); K(tr.outputs[0], a.inputs[1]); K(dm.outputs[0], a.inputs[2])
    gl = N("ShaderNodeBsdfGlossy"); K(math("MULTIPLY", G, .12 * dirt), gl.inputs["Roughness"])
    b = N("ShaderNodeMixShader"); K(r2, b.inputs[0]); K(a.outputs[0], b.inputs[1]); K(gl.outputs[0], b.inputs[2])
    lp = N("ShaderNodeLightPath"); st = N("ShaderNodeBsdfTransparent"); st.inputs[0].default_value = (.88, .89, .88, 1)
    e = N("ShaderNodeMixShader"); K(lp.outputs["Is Shadow Ray"], e.inputs[0]); K(b.outputs[0], e.inputs[1]); K(st.outputs[0], e.inputs[2]); K(e.outputs[0], out.inputs[0])
    return m
