"""the wet road at 962-997: signs that lie in it (seen only in the reflection), steam from two rows of gratings"""
import bpy, numpy as np, math
import fr_motion as M, fr_nodes as N, fr_mats as X
from fr_motion import FR, IX
def signs(obj, c):
    """above the frame hang the street's signs: we never see them, only their light rippling in the road. they fade before the sky comes into the picture"""
    f = FR.astype(float); 
    m = bpy.data.materials["FR_neon"].copy(); m.name = "FR_neonroad"; v = m.node_tree.nodes.new("ShaderNodeValue"); v.name = "FR_road"; N.key_path(m.node_tree, 'nodes["FR_road"].outputs[0].default_value', FR, 1.35*M.ss(f, 962, 973)*(1-M.ss(f, 985, 996)))
    em = next(n for n in m.node_tree.nodes if n.type == "EMISSION"); l = em.inputs[1].links[0]; mu = m.node_tree.nodes.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; a = l.from_socket; m.node_tree.links.remove(l); m.node_tree.links.new(a, mu.inputs[0]); m.node_tree.links.new(v.outputs[0], mu.inputs[1]); m.node_tree.links.new(mu.outputs[0], em.inputs[1]); m.cycles.emission_sampling = "NONE"
    r = np.random.default_rng(12); B = [q for q in bpy.data.meshes if q.name.startswith("FR_blade_")]; n = 0
    for ix, x in enumerate((-10.5, -5.2, .4, 5.8, 11.)):
        y = -8+r.uniform(0, 9)
        while y < 125:
            me = B[int(r.integers(len(B)))]; s_ = r.uniform(1.25, 1.9); H = me.vertices and max(q.co[2] for q in me.vertices)*s_; o = obj("FR_roadsign", me, c, None, (x+r.normal()*.7+1.9*s_, y, 27+r.uniform(-3, 5)), (math.radians(-90), 0, 0), (s_, s_, s_))
            for i, sl in enumerate(o.material_slots):
                if sl.material and sl.material.name == "FR_neon": sl.link = "OBJECT"; sl.material = m
            o.visible_camera = o.visible_diffuse = o.visible_transmission = o.visible_shadow = o.visible_volume_scatter = False; N.key_path(o, "hide_render", FR, ((FR < 962) | (FR > 997)).astype(float)); y += H+r.uniform(3, 12); n += 1
    print("FR signs in the road", n)
VENTS = [(2.9, -12.4, (1., .10, .42)), (-3.5, -9.6, (.06, .62, 1.)), (3.4, -5.2, (1., .42, .10)), (-3.1, -2.4, (.55, .10, 1.)), (-3.3, -17.5, (1., .10, .42))]
def steam(obj, c):
    """steam from the gratings, lit by the neon round it. It carries its own soft light (no lamp has to be sampled in it) and is gone before the lens is near the ground"""
    f = FR.astype(float); on = M.ss(f, 962, 973)*(1-M.ss(f, 987, 996)); gm, t, o = N.material("FR_grate"); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.16, .16, .17, 1), "Metallic": 1., "Roughness": .33, "Coat Weight": 1.}, 0)); lm, t, o = N.material("FR_grateglow"); v = t.n("ShaderNodeValue"); v.name = "FR_on"; N.key_path(lm.node_tree, 'nodes["FR_on"].outputs[0].default_value', FR, on); gn = t.n("ShaderNodeTexNoise", {"Vector": t.n("ShaderNodeTexCoord").outputs["Object"], "Scale": 9., "Detail": 4.}).outputs[0]; t.set(o, 0, t.n("ShaderNodeEmission", {0: (1, .30, .06, 1), 1: t.m("MULTIPLY", v.outputs[0], t.rng(gn, .38, .72, .015, .42))}, 0))
    for i, (x, y, col) in enumerate(VENTS):
        m, t, o = N.material("FR_steam%d" % i); p = t.n("ShaderNodeTexCoord").outputs["Object"]; q = t.sep(p); ck = X.rain_clock(t, m); v = t.n("ShaderNodeValue"); v.name = "FR_on"; N.key_path(m.node_tree, 'nodes["FR_on"].outputs[0].default_value', FR, on)
        up = t.v("ADD", p, t.xyz(i*7.3, i*3.1, t.m("MULTIPLY", ck, -1.5))); w = t.n("ShaderNodeTexNoise", {"Vector": up, "Scale": .75, "Detail": 2.}).outputs["Color"]; nz = t.n("ShaderNodeTexNoise", {"Vector": t.v("ADD", t.v("MULTIPLY", up, (1.5, 1.5, .8)), t.v("SCALE", w, scale=1.5)), "Scale": 1.5, "Detail": 5., "Roughness": .55}).outputs[0]
        ax = t.xyz(t.m("ADD", q[0], t.m("MULTIPLY", t.m("SINE", t.m("ADD", t.m("MULTIPLY", q[2], 1.3), float(i))), t.m("MULTIPLY", q[2], .09))), q[1], 0); rr = t.m("DIVIDE", t.v("LENGTH", ax), t.m("ADD", .30, t.m("MULTIPLY", q[2], .24))); den = t.m("MULTIPLY", t.rng(nz, .36, .66, 0., 1., True), t.m("MULTIPLY", t.rng(rr, .25, 1., 1., 0., True), t.m("MULTIPLY", t.rng(q[2], .0, .15), t.rng(q[2], .9, 3.2, 1., 0., True))))
        t.set(o, 1, t.n("ShaderNodeEmission", {0: t.mix(t.rng(q[2], 0, 2.4), (1, .46, .16, 1), (*col, 1), "RGBA"), 1: t.m("MULTIPLY", t.m("MULTIPLY", den, v.outputs[0]), t.rng(q[2], 0, 2.2, 2.6, 1.15))}, 0))
        me = bpy.data.meshes.new("FR_steam%d" % i); a = np.arange(16)/16*2*np.pi; Z = [(.02, .42), (1.6, .85), (3.2, 1.20)]; V = [(R*math.cos(k), R*math.sin(k), z) for z, R in Z for k in a]; F = [(j*16+k, j*16+(k+1) % 16, (j+1)*16+(k+1) % 16, (j+1)*16+k) for j in range(2) for k in range(16)]+[tuple(range(15, -1, -1)), tuple(range(32, 48))]; me.from_pydata(V, [], F); me.materials.append(m); ob = obj("FR_steam%d" % i, me, c, None, (x, y, 0)); ob.visible_shadow = False; N.key_path(ob, "hide_render", FR, (on < .004).astype(float))
        V = []; F = []; mi = []          # a square drain of cast iron: frame, straight bars, two cross bars, a glow from below in the slots
        def quad(x0, y0, x1, y1, z0, z1, k_):
            b = len(V); V.extend([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]); q_ = ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)); F.extend([tuple(b+u for u in g_) for g_ in q_]); mi.extend([k_]*5)
        h_, w_ = .40, .30; quad(-h_, -w_, h_, w_, .001, .002, 1); [quad(*q_, .001, .016, 0) for q_ in ((-h_-.045, -w_-.045, h_+.045, -w_), (-h_-.045, w_, h_+.045, w_+.045), (-h_-.045, -w_, -h_, w_), (h_, -w_, h_+.045, w_))]
        [quad(-h_+(k+.5)*2*h_/13-.019, -w_, -h_+(k+.5)*2*h_/13+.019, w_, .001, .013, 0) for k in range(13)]; [quad(-h_, y_-.016, h_, y_+.016, .001, .012, 0) for y_ in (-.10, .10)]
        me = bpy.data.meshes.new("FR_grate%d" % i); me.from_pydata(V, [], F); me.materials.append(gm); me.materials.append(lm); me.polygons.foreach_set("material_index", np.array(mi, "i4")); me.update(); obj("FR_grate%d" % i, me, c, None, (x, y, .004)); N.key_path(bpy.data.objects["FR_grate%d" % i], "hide_render", FR, (FR < 962).astype(float))
def build(s, E, coll, obj, GREY, log):
    c = coll("FR_street"); signs(obj, c); steam(obj, c); log("street")
