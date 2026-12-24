p='core/splash.py';s=open(p).read();i=s.index('def mask(S, land')
s=s[:i]+'''def mask(S, p1=(-2.5126, -2.9973), hit1=57.6, p2=(-2.6513, -2.9881), hit2=65.4):
    """S10: two thin crowns that tear into drops, at the two strikes of the fallen half mask. No pool in them: they stand on the shot's own ring water. Returns the two objects."""
    import glob; out = []; m = bpy.data.materials.get("SPLASH_glass")
    if not m:
        m = bpy.data.materials.new("SPLASH_glass"); m.use_nodes = True; t = m.node_tree; N, L = t.nodes.new, t.links.new; t.nodes.clear(); o = N("ShaderNodeOutputMaterial"); g = N("ShaderNodeBsdfGlass"); g.inputs["IOR"].default_value = 1.333; g.inputs["Roughness"].default_value = 0
        tr = N("ShaderNodeBsdfTransparent"); lp = N("ShaderNodeLightPath"); x = N("ShaderNodeMixShader"); L(lp.outputs["Is Shadow Ray"], x.inputs[0]); L(g.outputs[0], x.inputs[1]); L(tr.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); m["wet"] = "none"
    for nm, p, h in (("a", p1, hit1), ("b", p2, hit2)):
        d = P("publish", "splash", "S10", nm); n = len(glob.glob(d + "/m*.ply")); f0 = math.ceil(h - .02); o = ply_sequence(S, "SPLASH_mask_" + nm, d, 0, n - 1, -f0, m, 1.0); o.location = (p[0], p[1], 0); o["water"] = 1; o["wet"] = "none"
        for f, v in ((0, True), (f0, False), (f0 + n, True)): o.hide_render = v; o.keyframe_insert("hide_render", frame=f)
        out.append(o)
    return out
'''
a=s.index('splash.mask(S, land');b=s.index('\n',a);s=s[:a]+'splash.mask(S)                        S10: two thin crowns at the strikes f57.6 and f65.4, drops fly on for 14 frames'+s[b:]
open(p,'w').write(s)
