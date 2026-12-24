"""S09 rev 2: opens the saved scene and changes ONLY the cloth of samurai A's streaming tail (+ its hem and frayed threads).
blender render/scenes/S09.blend --python work/BACKDROP/tailfix.py -- test OUTDIR 118,136,150 v1,v2 | save v1"""
import bpy, sys, os
R = os.getcwd().replace("\\", "/"); a = sys.argv[sys.argv.index("--") + 1:]
P = dict(v7=dict(spec=0., wr=.0080, st=.030, base=(.0011, .0015, .0025)), v5=dict(spec=0., wr=.0080, st=.030, base=(.0010, .0014, .0027)), v6=dict(spec=.03, wr=.0080, st=.045, base=(.0018, .0025, .0047)), v3=dict(spec=.05, wr=.0075, st=.060, base=(.0042, .0058, .0105)), v4=dict(spec=.22, wr=.0095, st=.050, base=(.0028, .0040, .0075)), v1=dict(spec=.06, wr=.0060, st=.055, base=(.0085, .0115, .0200)), v2=dict(spec=.0, wr=.0095, st=.085, base=(.0070, .0095, .0170)))
def make(name, p, hem=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; g = m.node_tree; g.nodes.clear(); L = g.links.new
    def nd(t, ins=None, **kw):
        n = g.nodes.new(t)
        for k, v in kw.items(): setattr(n, k, v)
        for k, v in (ins or {}).items():
            if isinstance(v, bpy.types.NodeSocket): L(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n
    M = lambda op, x, y=0., z=0.: nd('ShaderNodeMath', {0: x, 1: y, 2: z}, operation=op).outputs[0]
    sat = lambda x: M('MINIMUM', M('MAXIMUM', x, 0.), 1.)
    uv = nd('ShaderNodeUVMap').outputs[0]; sp = nd('ShaderNodeSeparateXYZ', {0: uv}); u, v = sp.outputs[0], sp.outputs[1]
    vec = lambda x, y: nd('ShaderNodeCombineXYZ', {0: x, 1: y}).outputs[0]
    noise = lambda co, sc, de=3., ro=.55, di=0.: next(o for o in nd('ShaderNodeTexNoise', {'Vector': co, 'Scale': sc, 'Detail': de, 'Roughness': ro, 'Distortion': di}).outputs if o.type == 'VALUE')
    ridge = lambda n, k: M('POWER', M('SUBTRACT', 1., M('MINIMUM', M('MULTIPLY', M('ABSOLUTE', M('SUBTRACT', n, .5)), 5.), 1.)), k)     # sharp creases where the noise passes .5
    # wrinkles: long tight pleats along the cloth, short crushed creases across them (uv is in metres)
    pleat = ridge(noise(vec(M('MULTIPLY', u, 30.), M('MULTIPLY', v, 5.)), 1., 2., .5, .6), 1.4); crush = ridge(noise(uv, 24., 3., .6, 1.2), 1.6); fine = noise(vec(M('MULTIPLY', u, 190.), M('MULTIPLY', v, 60.)), 1., 3., .6)
    H = M('MULTIPLY', M('ADD', M('ADD', M('MULTIPLY', pleat, .55), M('MULTIPLY', crush, .45)), M('MULTIPLY', fine, .14)), p['wr'])
    # heavy hand-woven cotton: 1.1 mm threads with thick and thin ones (slubs) that still read as grain from 3 m
    wob = M('MULTIPLY', M('SUBTRACT', noise(uv, 60., 2.), .5), .004); x = M('ADD', u, wob); y = M('ADD', v, wob); PI = 6.28318
    wx = M('SINE', M('MULTIPLY', x, PI / .0022)); wy = M('SINE', M('MULTIPLY', y, PI / .0022)); weave = M('MULTIPLY_ADD', M('MULTIPLY', wx, wy), .5, .5)
    slub = M('ADD', noise(vec(M('MULTIPLY', x, 420.), M('MULTIPLY', y, 24.)), 1., 2., .6), noise(vec(M('MULTIPLY', x, 24.), M('MULTIPLY', y, 420.)), 1., 2., .6))      # 0..2
    grain = sat(M('MULTIPLY_ADD', M('SUBTRACT', slub, 1.), 2.6, .5)); wear = noise(uv, 7., 5., .65)
    # running stitches: rows every 34 mm along the cloth (hem: one row along it)
    if hem: along, row = u, M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', M('ADD', v, .003), .006)), .5)); rowm = M('LESS_THAN', row, .22)
    else: along = v; row = M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', x, .034)), .5)); rowm = sat(M('MULTIPLY', M('SUBTRACT', .045, row), 60.))
    dash = M('LESS_THAN', M('FRACT', M('DIVIDE', along, .0170)), .62); stitch = M('MULTIPLY', rowm, dash)
    val = M('MULTIPLY', M('MULTIPLY_ADD', grain, 1.5, .35), M('MULTIPLY_ADD', wear, 1.2, .45)); val = M('MULTIPLY', val, M('MULTIPLY_ADD', weave, .6, .7)); val = M('MULTIPLY', val, M('SUBTRACT', 1., M('MULTIPLY', crush, .35)))
    b = tuple(c * (2.6 if hem else 1.) for c in p['base'])
    col = nd('ShaderNodeVectorMath', {0: b, 3: val}, operation='SCALE').outputs[0]; col = nd('ShaderNodeMix', {0: M('MULTIPLY', stitch, .9), 6: col, 7: (p['st'], p['st'] * .98, p['st'] * .9, 1)}, data_type='RGBA').outputs[2]
    b1 = nd('ShaderNodeBump', {'Strength': 1., 'Distance': 1., 'Height': H}).outputs[0]
    h2 = M('ADD', M('ADD', M('MULTIPLY', weave, .00018), M('MULTIPLY', grain, .00042)), M('MULTIPLY', stitch, .0006)); b2 = nd('ShaderNodeBump', {'Strength': 1., 'Distance': 1., 'Height': h2, 'Normal': b1}).outputs[0]
    bs = nd('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': M('MULTIPLY_ADD', wear, .2, .52), 'Specular IOR Level': p['spec'], 'Coat Weight': 0., 'Normal': b2}); L(bs.outputs[0], nd('ShaderNodeOutputMaterial').inputs[0]); return m
def apply(k):
    n = 0
    for o in bpy.data.objects:
        if o.name in ("CLOTH_A_CLASH_tailA", "CLOTH_A_CLASH_tailA_hem"): new = make(f"S09_{o.name[-3:]}_{k}", P[k], o.name.endswith("hem")); print("LINK", o.name, o.material_slots[0].link); o.data.materials[0] = new; o.material_slots[0].material = new; assert o.material_slots[0].material == new; n += 1
    assert n == 2, n
    f = bpy.data.objects["CLOTH_A_CLASH_tailA_fray"].material_slots[0].material; b = next(x for x in f.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs["Specular IOR Level"].default_value = .1; b.inputs["Roughness"].default_value = .7; print("TAIL applied", k)
if a[0] == "save":
    apply(a[1]); t = R + "/render/scenes/S09_rev2_tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=t, copy=True, compress=True, relative_remap=True); os.replace(t, R + "/render/scenes/S09.blend"); print("TAIL saved")
elif a[0] == "test":
    sys.path.insert(0, R + "/core"); import shot, time
    s = bpy.context.scene; shot.gpu(s); r = s.render; c = s.cycles; c.samples = 32; c.adaptive_threshold = .02; c.max_bounces = 6; r.resolution_percentage = 100; r.use_persistent_data = True; r.use_border = True; r.use_crop_to_border = False; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0, .36, 0, .52
    for k in a[3].split(","):
        if k != 'saved': apply(k)
        for f in map(int, a[2].split(",")): t = time.time(); s.frame_set(f); r.filepath = f"{R}/{a[1]}/S09_tail_{k}_{f:04d}.exr"; bpy.ops.render.render(write_still=True); print("TAIL", k, f, round(time.time() - t, 1), flush=True)
