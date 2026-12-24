"""S06 THE SPLIT. Owner: SPLIT.  Water = per-frame meshes of a two-phase simulation (work/SPLIT/sim.py -> seq.py), blade section = the simulated one.
The world is baked: a sharp 360 panorama for everything the water and steel see, a blurred plate for the camera. opt: seq=folder, view=yaw/tilt test"""
import sys, os, json, math; sys.path.insert(0, 'core'); sys.path.insert(0, 'work/SPLIT')
from common import *
import numpy as np, timing as tm, rig
MM = .001; P0 = Vector((0, 0, 1.45))

def mesh_np(name, v, f, mat, col):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); n = len(f); k = f.shape[1]
    me.loops.add(n * k); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, n * k, k, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(n, bool)); me.update(); me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); ob["nolod"] = 1; col.objects.link(ob); return ob

def N(nt, t, **inp):
    n = nt.nodes.new(t)
    for k, v in inp.items(): n.inputs[k.replace("_", " ")].default_value = v
    return n

def water():
    m = bpy.data.materials.new("SPLIT_water"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    g = N(nt, "ShaderNodeBsdfGlass", IOR=1.333, Roughness=0.0); g.distribution = 'BECKMANN' if 'BECKMANN' in [e.identifier for e in g.bl_rna.properties['distribution'].enum_items] else g.distribution
    t = N(nt, "ShaderNodeBsdfTransparent"); t.inputs[0].default_value = (.93, .95, .96, 1); lp = N(nt, "ShaderNodeLightPath"); mx = N(nt, "ShaderNodeMixShader"); o = N(nt, "ShaderNodeOutputMaterial")
    # camera -> steel -> water (first bounce, glossy): only a ghost of the drop, or the mirror image reads as extra drops
    lt = N(nt, "ShaderNodeMath"); lt.operation = 'COMPARE'; L(lp.outputs["Ray Depth"], lt.inputs[0]); lt.inputs[1].default_value = 1; lt.inputs[2].default_value = .5; gh = N(nt, "ShaderNodeMath"); gh.operation = 'MULTIPLY'; L(lt.outputs[0], gh.inputs[0]); L(lp.outputs["Is Glossy Ray"], gh.inputs[1])
    nt_ = N(nt, "ShaderNodeMath"); nt_.operation = 'SUBTRACT'; nt_.inputs[0].default_value = 1; L(lp.outputs["Is Transmission Ray"], nt_.inputs[1]); g7 = N(nt, "ShaderNodeMath"); g7.operation = 'MULTIPLY'; L(gh.outputs[0], g7.inputs[0]); L(nt_.outputs[0], g7.inputs[1])   # refracted rays are flagged glossy too
    g8 = N(nt, "ShaderNodeMath"); g8.operation = 'MULTIPLY'; L(g7.outputs[0], g8.inputs[0]); g8.inputs[1].default_value = .90; t2 = N(nt, "ShaderNodeBsdfTransparent"); m0 = N(nt, "ShaderNodeMixShader"); L(g8.outputs[0], m0.inputs[0]); L(g.outputs[0], m0.inputs[1]); L(t2.outputs[0], m0.inputs[2])
    L(lp.outputs["Is Shadow Ray"], mx.inputs[0]); L(m0.outputs[0], mx.inputs[1]); L(t.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); return m

def macro_steel(m):
    """KATANA's steel seen from 8 cm: the hamon becomes a misty band (many taps across the line), and the ground edge carries one thin cold line"""
    nt = m.node_tree; L = nt.links.new; tx = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and 'hamon' in n.image.name); out = tx.outputs[0]; tg = [l.to_socket for l in out.links]; src = tx.inputs[0].links[0].from_socket
    acc = None; taps = [(-1.5, .06), (-1.0, .12), (-.55, .18), (-.15, .20), (.25, .18), (.65, .14), (1.1, .08), (1.6, .04)]
    for k, (d, wt) in enumerate(taps):
        a = N(nt, "ShaderNodeVectorMath"); a.operation = 'ADD'; L(src, a.inputs[0]); a.inputs[1].default_value = ((.45 if k % 2 else -.45) / 720, d / 64, 0); t = nt.nodes.new("ShaderNodeTexImage"); t.image = tx.image; t.interpolation = 'Cubic'; L(a.outputs[0], t.inputs[0])
        mm = N(nt, "ShaderNodeMath"); mm.operation = 'MULTIPLY_ADD'; L(t.outputs[0], mm.inputs[0]); mm.inputs[1].default_value = wt
        if acc: L(acc, mm.inputs[2])
        else: mm.inputs[2].default_value = 0
        acc = mm.outputs[0]
    for q in tg: L(acc, q)
    o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output); sh = o.inputs[0].links[0].from_socket; at = N(nt, "ShaderNodeAttribute"); at.attribute_name = "edge"; e = N(nt, "ShaderNodeEmission"); e.inputs[0].default_value = (.66, .80, 1, 1); e.inputs[1].default_value = 1.5
    mx = N(nt, "ShaderNodeMixShader"); L(at.outputs["Fac"], mx.inputs[0]); L(sh, mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); return m

def steel():
    p = P("publish", "KATANA.blend")
    try:
        with bpy.data.libraries.load(p) as (a, b): b.materials = ["KATANA_A_STEEL"]
        if b.materials[0]: return macro_steel(b.materials[0])
    except Exception as e: print("!! no KATANA steel", e)
    m = bpy.data.materials.new("SPLIT_steel"); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs["Base Color"].default_value = (.6, .62, .65, 1); b.inputs["Metallic"].default_value = 1; b.inputs["Roughness"].default_value = .18; return m

def blade(meta, mat, col):
    V, F, UV, FA = rig.blade_mesh(meta); ob = mesh_np("SPLIT_BLADE", V.astype(np.float32), F, mat, col); me = ob.data
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li); uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", UV.astype(np.float32)[li].ravel())
    a = me.attributes.new("facet", 'FLOAT', 'POINT'); a.data.foreach_set("value", FA.astype(np.float32))
    a = me.attributes.new("edge", 'FLOAT', 'POINT'); a.data.foreach_set("value", (.85 * np.exp(-(V[:, 0] / .045) ** 2)).astype(np.float32)); return ob

def world(S, o):
    """camera rays: blurred plate; everything else: the sharp panorama + a soft cold gradient behind (studio drop light)"""
    w = bpy.data.worlds.new("SPLIT_World"); S.scene.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); L = nt.links.new
    co = N(nt, "ShaderNodeTexCoord"); pan = N(nt, "ShaderNodeTexEnvironment"); pan.image = bpy.data.images.load(P("work/SPLIT/pano_s.exr")); mp = N(nt, "ShaderNodeMapping"); mp.vector_type = 'POINT'; mp.inputs["Rotation"].default_value = (0, 0, -math.pi / 2); L(co.outputs["Generated"], mp.inputs[0]); L(mp.outputs[0], pan.inputs[0])
    pl = N(nt, "ShaderNodeTexEnvironment"); pl.image = bpy.data.images.load(P("work/SPLIT/plate_blur.exr")); L(mp.outputs[0], pl.inputs[0])
    sep = N(nt, "ShaderNodeSeparateXYZ"); L(co.outputs["Generated"], sep.inputs[0])
    b1 = N(nt, "ShaderNodeBackground"); # wet ground: darker and less green in reflections
    gr = N(nt, "ShaderNodeMapRange"); L(sep.outputs[2], gr.inputs[0]); gr.inputs[1].default_value = -.19; gr.inputs[2].default_value = 0; gr.inputs[3].default_value = o("ground", .5); gr.inputs[4].default_value = 1
    hs = N(nt, "ShaderNodeHueSaturation"); L(pan.outputs[0], hs.inputs["Color"]); L(gr.outputs[0], hs.inputs["Value"]); sa = N(nt, "ShaderNodeMapRange"); L(sep.outputs[2], sa.inputs[0]); sa.inputs[1].default_value = -.19; sa.inputs[2].default_value = 0; sa.inputs[3].default_value = .35; sa.inputs[4].default_value = 1; L(sa.outputs[0], hs.inputs["Saturation"])
    L(hs.outputs[0], b1.inputs[0]); b1.inputs[1].default_value = o("pano", .9)
    b2 = N(nt, "ShaderNodeBackground"); L(pl.outputs[0], b2.inputs[0]); b2.inputs[1].default_value = o("plate", 1.0)
    lp = N(nt, "ShaderNodeLightPath")
    # rays that leave the water see the lifted, hazy version (prep.py), tilted so the gate and B stay in the middle of the lens
    mt = N(nt, "ShaderNodeMapping"); mt.vector_type = 'POINT'; L(co.outputs["Generated"], mt.inputs[0]); m2 = N(nt, "ShaderNodeMapping"); m2.vector_type = 'POINT'; m2.inputs["Rotation"].default_value = (0, 0, -math.pi / 2); L(mt.outputs[0], m2.inputs[0])
    pt = N(nt, "ShaderNodeTexEnvironment"); pt.image = bpy.data.images.load(P("work/SPLIT/pano_t.exr")); L(m2.outputs[0], pt.inputs[0]); b3 = N(nt, "ShaderNodeBackground"); L(pt.outputs[0], b3.inputs[0]); b3.inputs[1].default_value = o("tg", 1.0)
    rs = mt.inputs["Rotation"]
    for f in range(0, S.n + 2): rs.default_value = (math.radians(rig.pitch(f, o)), 0, 0); rs.keyframe_insert("default_value", frame=f)
    mr = N(nt, "ShaderNodeMixShader"); L(lp.outputs["Is Transmission Ray"], mr.inputs[0]); L(b1.outputs[0], mr.inputs[1]); L(b3.outputs[0], mr.inputs[2])
    mx = N(nt, "ShaderNodeMixShader"); L(lp.outputs["Is Camera Ray"], mx.inputs[0]); L(mr.outputs[0], mx.inputs[1]); L(b2.outputs[0], mx.inputs[2])
    out = N(nt, "ShaderNodeOutputWorld"); L(mx.outputs[0], out.inputs[0])

def bokeh_mat():
    """far out of focus drops: smooth, no refraction (clean discs at low samples): bright lower crescent + thin rim, half see-through"""
    m = bpy.data.materials.new("SPLIT_bokeh"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    t = N(nt, "ShaderNodeBsdfTransparent"); e = N(nt, "ShaderNodeEmission"); e.inputs[0].default_value = (.50, .62, .80, 1); g = N(nt, "ShaderNodeNewGeometry"); sp = N(nt, "ShaderNodeSeparateXYZ"); L(g.outputs["Normal"], sp.inputs[0])
    r = N(nt, "ShaderNodeMapRange"); L(sp.outputs[2], r.inputs[0]); r.inputs[1].default_value = .9; r.inputs[2].default_value = -.8; r.inputs[3].default_value = .22; r.inputs[4].default_value = .42; L(r.outputs[0], e.inputs[1])
    lw = N(nt, "ShaderNodeLayerWeight"); lw.inputs[0].default_value = .35; f = N(nt, "ShaderNodeMapRange"); L(lw.outputs["Facing"], f.inputs[0]); f.inputs[1].default_value = 0; f.inputs[2].default_value = .8; f.inputs[3].default_value = .30; f.inputs[4].default_value = .5
    mx = N(nt, "ShaderNodeMixShader"); L(f.outputs[0], mx.inputs[0]); L(t.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); o = N(nt, "ShaderNodeOutputMaterial"); L(mx.outputs[0], o.inputs[0]); return m

def rain_drops(S, w, col, n=9, seed=8):
    """other raindrops hanging in the depth: same water, slowly drifting past at their own fall speed"""
    r = np.random.default_rng(seed); bms = []
    for k in range(4):
        import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1); a = r.uniform(.03, .10); b = r.uniform(-.05, .05)
        for v in bm.verts: z = v.co.z; v.co *= 1 - a * (1.5 * z * z - .5) * 1.3 + b * (2.5 * z ** 3 - 1.5 * z) + .03 * math.sin(3 * v.co.x + k)
        me = bpy.data.meshes.new(f"SPLIT_rain{k}"); bm.to_mesh(me); bm.free(); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); me.materials.append(w); bms.append(me)
    for i in range(n):
        dep = (r.uniform(.07, .30) if i > 0 else -.032); dc = .085 + dep; x = r.uniform(-.21, .21) * dc; z = r.uniform(-.135, .135) * dc
        if abs(dep) < .03 and abs(x) < .012 and abs(z) < .012: x += .02
        rad = r.uniform(2.2, 4.6) * MM * (1 if i else .4); ob = bpy.data.objects.new(f"SPLIT_rain_{i:02d}", bms[i % 4]); col.objects.link(ob); ob.visible_glossy = ob.visible_transmission = ob.visible_diffuse = ob.visible_shadow = False; ob.scale = (rad, rad, rad * r.uniform(.88, 1)); ob.rotation_euler = (r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(0, 6))
        p = P0 + Vector((x, dep, z)); v = Vector((r.uniform(-.2, .2), 0, (1.2 * MM - rad) * 6e3)) * MM * .02
        S.key(ob, "location", {0: p, S.n + 1: p + v * S.n * .35})

def build(S):
    o = lambda k, d: S.opt.get(k, d); seq = P(o("seq", "work/SPLIT/m/final")); meta = json.load(open(seq + "/blade.json"))
    Rn = rig.frame_R(o); R = Matrix(Rn.tolist())
    e = bpy.data.objects.new("SPLIT_RIG", None); S.scene.collection.objects.link(e); e.matrix_world = Matrix.Translation(P0) @ R.to_4x4(); e.scale = (MM,) * 3
    col = coll("SPLIT"); w = water(); bl = blade(meta, steel(), col); bl.parent = e
    if o('beads', 1):
        BV, BF = rig.beads(meta); far = np.abs(BV[BF].mean(1)[:, 1]) > o("beadfar", 27)
        for nm, k, m in (("SPLIT_BEADS", ~far, w), ("SPLIT_BEADS_FAR", far, bokeh_mat())):
            ix, inv = np.unique(BF[k], return_inverse=True); b = mesh_np(nm, BV[ix], inv.reshape(-1, 3).astype(np.int32), m, col); b.parent = e
    W = lambda v: P0 + Vector([float(x) for x in v]) * MM
    S.key(e, "location", {f: W(rig.edge_pos(f, o, Rn)) for f in range(0, S.n + 2)})
    ew = bpy.data.objects.new("SPLIT_WATER_RIG", None); S.scene.collection.objects.link(ew); ew.matrix_world = e.matrix_world.copy()      # the drop does not follow the stroke before contact
    ew.location = P0; ew.rotation_euler = R.to_euler(); ew.scale = (MM,) * 3; S.key(ew, "location", {f: W(rig.water_pos(f, Rn)) for f in range(0, S.n + 2)})
    prev = None
    for f in range(1, S.n + 1):
        p = f"{seq}/f{f:04d}.npz"
        if not os.path.exists(p) or (S.opt.get("only") and f not in S.opt["only"]): continue
        d = np.load(p); ob = mesh_np(f"SPLIT_W{f:04d}", d["v"], d["f"], w, col); ob.parent = ew
        S.key(ob, "hide_render", {f - 1: True, f: False, f + 1: True}, 'CONSTANT')
    if o('rain', 1): rain_drops(S, bokeh_mat(), col)
    # ---- camera: rides partly with the blade
    cd = bpy.data.cameras.new("CAM_S06"); cam = bpy.data.objects.new("CAM_S06", cd); S.scene.collection.objects.link(cam); S.scene.camera = cam; S.cam = cam
    cd.clip_start = .002; cd.clip_end = 100; cd.dof.use_dof = True; cam.rotation_mode = 'QUATERNION'
    lr, qr, fr = {}, {}, {}
    for f in range(0, S.n + 2):
        c, t, foc, cd.lens, cd.dof.aperture_fstop = rig.cam_at(f, o, Rn); lr[f] = W(c); qr[f] = (W(t) - W(c)).to_track_quat('-Z', 'Y'); fr[f] = foc * MM
    S.key(cam, "location", lr); S.key(cam, "rotation_quaternion", qr); S.key(cd, "dof.focus_distance", fr)
    world(S, o)
    # ---- light: cold gradient softbox high behind (what the steel mirrors, the bright rim of the water), warm kick from the lanterns
    ls = [S.area("SPLIT_" + n, P0 + Vector(off), P0, sx, pw, c, sy) for n, off, sx, sy, pw, c in rig.lights(o)]
    import look
    for l in ls: l.visible_camera = False; look._soft(l.data)
    S.scene.cycles.film_exposure = o("expo", .8)
    def finish():
        c = S.scene.cycles; c.max_bounces = 24; c.transmission_bounces = 24; c.glossy_bounces = 6; c.sample_clamp_indirect = o("clamp", 5); c.blur_glossy = 0; S.scene.render.use_motion_blur = False
    S.finish = finish
