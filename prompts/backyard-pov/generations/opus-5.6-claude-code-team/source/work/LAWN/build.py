"""Builds publish/LAWN.blend from scatter.npz + protos.py.
  venv python work/LAWN/screen_time.py ; work/LAWN/scatter.py      (positions, needs scipy)
  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/LAWN/build.py -- [out.blend]      default work/LAWN/test.blend, `publish` = publish/LAWN.blend"""
import bpy, sys, os, math, time, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [H, R + "/core"]; import protos, wind
av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; OUT = R + "/publish/LAWN.blend" if "publish" in av else (os.path.join(R, av[0]) if av else H + "/test.blend"); t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); D = np.load(H + "/scatter.npz"); sc = bpy.context.scene; sc.render.fps = 30; sc.frame_end = 1800
TOP = bpy.data.collections.new("LAWN"); sc.collection.children.link(TOP); PC = bpy.data.collections.new("LAWN_protos"); TOP.children.link(PC); PS = bpy.data.collections.new("LAWN_protos_still"); TOP.children.link(PS)

def mesh(name, v, f, mat, attrs=(), smooth=True):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, "f4").ravel())
    if f is not None and len(f):
        tri = f[:, 2] == f[:, 3]; n = np.where(tri, 3, 4); st = np.concatenate([[0], np.cumsum(n)[:-1]]); lo = f.ravel()[np.stack([tri * 0 + 1, tri * 0 + 1, tri * 0 + 1, ~tri], 1).astype(bool).ravel()]
        me.loops.add(len(lo)); me.loops.foreach_set("vertex_index", lo.astype("i4")); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", st.astype("i4")); me.polygons.foreach_set("use_smooth", np.full(len(f), smooth))
    for n, t, d in attrs:
        a = me.attributes.new(n, t, "POINT"); a.data.foreach_set({"FLOAT": "value", "INT": "value", "FLOAT_VECTOR": "vector", "FLOAT_COLOR": "color", "BYTE_COLOR": "color"}[t], np.ascontiguousarray(d).ravel())
    if mat: me.materials.append(mat)
    me.update(); me.validate(); return me

# ---------------------------------------------------------------- materials
class NT:
    def __init__(s, t): s.t = t; s.n = t.nodes; s.l = t.links
    def add(s, ty, inp=None, **kw):
        n = s.n.new(ty)
        for k, v in kw.items(): setattr(n, k, v)
        for k, v in (inp or {}).items():
            if isinstance(v, bpy.types.NodeSocket): s.l.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n
    def m(s, op, a, b=0., c=0., clamp=False): return s.add("ShaderNodeMath", {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]
    def v(s, op, a, b=(0, 0, 0)): return s.add("ShaderNodeVectorMath", {0: a, 1: b}, operation=op).outputs["Value" if op in ("DOT_PRODUCT", "LENGTH") else "Vector"]
    def mix(s, f, a, b, mode="MIX"): n = s.add("ShaderNodeMix", data_type="RGBA", blend_type=mode); [s.l.new(q, n.inputs[i]) if isinstance(q, bpy.types.NodeSocket) else setattr(n.inputs[i], "default_value", q) for i, q in ((0, f), (6, a), (7, b))]; return n.outputs[2]
    def ramp(s, f, a, b): return s.add("ShaderNodeMapRange", {0: f, 1: a, 2: b, 3: 0., 4: 1.}, interpolation_type="SMOOTHSTEP").outputs[0]
def newmat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, NT(m.node_tree)

def blade_mat():
    """leaf tissue: vertex colour, faded toward straw by the tuft's dryness, waxy upper face, dull underside, yellow-green light coming through"""
    m, N = newmat("LAWN_blade"); at = N.add("ShaderNodeAttribute", attribute_name="Col"); ti = N.add("ShaderNodeAttribute", attribute_name="tint", attribute_type="INSTANCER"); sp = N.add("ShaderNodeSeparateXYZ", {0: ti.outputs["Vector"]}); dry, tone, shd = sp.outputs
    tone = N.m("MAXIMUM", tone, .35); c = at.outputs["Color"]; k = N.m("MULTIPLY", N.ramp(dry, .18, 1.0), .62); lum = N.v("DOT_PRODUCT", c, (.3, .6, .1)); straw = N.v("SCALE", (1.42, 1.02, .50)); N.l.new(N.m("MULTIPLY", N.m("POWER", lum, .85), 1.0), straw.node.inputs["Scale"])
    c = N.mix(k, c, straw); c = N.mix(N.m("MULTIPLY", shd, .5), c, N.v("MULTIPLY", c, (.80, .92, 1.0))); s = N.v("SCALE", c); N.l.new(tone, s.node.inputs["Scale"]); c = s
    bf = N.add("ShaderNodeNewGeometry").outputs["Backfacing"]; und = N.mix(bf, c, N.v("ADD", N.v("MULTIPLY", c, (1.08, 1.06, 1.12)), (.008, .010, .007)))
    p = N.add("ShaderNodeBsdfPrincipled", {"Base Color": und, "Roughness": N.m("MULTIPLY_ADD", bf, .20, .36), "IOR": 1.42, "Specular IOR Level": N.m("MULTIPLY_ADD", bf, -.22, .5)})
    tr = N.add("ShaderNodeBsdfTranslucent", {"Color": N.v("MINIMUM", N.v("MULTIPLY", c, (2.05, 2.05, .85)), (.9, .9, .9))}); w = N.m("MULTIPLY", at.outputs["Alpha"], .86)
    mx = N.add("ShaderNodeMixShader", {0: w, 1: p.outputs[0], 2: tr.outputs[0]}); N.l.new(mx.outputs[0], N.add("ShaderNodeOutputMaterial").inputs[0]); return m
def bit_mat():
    m, N = newmat("LAWN_soilbit"); at = N.add("ShaderNodeAttribute", attribute_name="Col"); ti = N.add("ShaderNodeAttribute", attribute_name="tint", attribute_type="INSTANCER"); sp = N.add("ShaderNodeSeparateXYZ", {0: ti.outputs["Vector"]}); s = N.v("SCALE", at.outputs["Color"]); N.l.new(N.m("MAXIMUM", sp.outputs[1], .35), s.node.inputs["Scale"])
    no = N.add("ShaderNodeTexNoise", {"Scale": 700., "Detail": 2.}); N.l.new(N.add("ShaderNodeTexCoord").outputs["Object"], no.inputs["Vector"]); p = N.add("ShaderNodeBsdfPrincipled", {"Base Color": s, "Roughness": .93, "Specular IOR Level": .25, "Normal": N.add("ShaderNodeBump", {"Strength": .5, "Distance": .0006, "Height": no.outputs[0]}).outputs[0]}); N.l.new(p.outputs[0], N.add("ShaderNodeOutputMaterial").inputs[0]); return m
def tex(N, path, uv, data):
    im = bpy.data.images.load(R + "/" + path, check_existing=True); im.name = "LAWN_" + os.path.basename(path); im.colorspace_settings.name = "Non-Color" if data else "sRGB"; return N.add("ShaderNodeTexImage", {"Vector": uv}, image=im).outputs[0]
def soil_mat():
    """bare crumbly soil, a mat of dead stems between the shoots, damp dark ground where nothing dries, a green cast where moss sits"""
    m, N = newmat("LAWN_soil"); geo = N.add("ShaderNodeNewGeometry").outputs["Position"]; a = {k: N.add("ShaderNodeAttribute", attribute_name=k).outputs["Fac"] for k in ("wear", "moss", "dry", "den")}
    def uv(sz, rot): return N.add("ShaderNodeMapping", {"Vector": geo, "Rotation": (0, 0, rot), "Scale": (1 / sz,) * 3}).outputs[0]
    u1, u2, u3 = uv(1.7, .4), uv(1.15, 1.9), uv(1.3, 2.6); P = "assets/ph/"
    big = N.add("ShaderNodeTexNoise", {"Vector": geo, "Scale": 1.7, "Detail": 3.}).outputs[0]; f = N.ramp(big, .42, .58)
    soil = N.mix(f, tex(N, P + "farm_soil/farm_soil_Diffuse_2k.jpg", u1, False), tex(N, P + "brown_mud_02/brown_mud_02_Diffuse_2k.jpg", u2, False)); soil = N.mix(1., soil, N.mix(N.ramp(a["wear"], .3, .9), (.30, .325, .37, 1), (.62, .655, .72, 1)), "MULTIPLY")
    th = tex(N, P + "withered_grass/withered_grass_Diffuse_2k.jpg", u3, False); th = N.mix(1., th, (.24, .24, .23, 1), "MULTIPLY"); k = N.m("MULTIPLY", N.m("SUBTRACT", 1., N.ramp(a["wear"], .25, .75)), .72)
    c = N.mix(k, soil, th); c = N.mix(N.m("MULTIPLY", N.m("SUBTRACT", .55, a["dry"], clamp=True), .8), c, N.mix(1., c, (.50, .48, .46, 1), "MULTIPLY")); c = N.mix(N.m("MULTIPLY", a["moss"], .65), c, (.055, .066, .018, 1))
    dn = N.add("ShaderNodeTexNoise", {"Vector": geo, "Scale": 95., "Detail": 4., "Roughness": .65}).outputs[0]; nm = N.add("ShaderNodeNormalMap", {"Color": tex(N, P + "farm_soil/farm_soil_nor_gl_2k.jpg", u1, True), "Strength": 1.}).outputs[0]
    p = N.add("ShaderNodeBsdfPrincipled", {"Base Color": c, "Roughness": .95, "Specular IOR Level": .2, "Normal": N.add("ShaderNodeBump", {"Strength": .7, "Distance": .004, "Height": dn, "Normal": nm}).outputs[0]}); N.l.new(p.outputs[0], N.add("ShaderNodeOutputMaterial").inputs[0]); return m
MB, MS, MG = blade_mat(), bit_mat(), soil_mat()

# ---------------------------------------------------------------- wind on the prototypes: 5 strips across the wind front, each its own delay
def gn(name): t = bpy.data.node_groups.new(name, "GeometryNodeTree"); t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); return t, NT(t)
def fattr(N, n, ty="FLOAT"): return N.add("GeometryNodeInputNamedAttribute", {"Name": n}, data_type=ty).outputs[0]
def wind_tree(b):
    """tips lean downwind by k*at^1.6 and tremble at their own 1.6-2.4 Hz; blade space +X is downwind. Strength is baked to keys from core/wind.py"""
    t, N = gn(f"LAWN_wind_{b}"); gi, go = N.add("NodeGroupInput"), N.add("NodeGroupOutput"); dl = (b + .5) / 5 * 20.8 - 9.3; px, py = {0: (-6, 12), 1: (-3.5, 9), 2: (-1.2, 7), 3: (2, 5), 4: (5, 3)}[b]
    g = N.add("ShaderNodeValue"); g.label = "wind.at"; fr = np.arange(1, 1801, 3); val = np.array([float(wind.at((f - 1) / 30, px, py)) for f in fr]); g.outputs[0].default_value = float(val[0]); t.animation_data_create(); ac = bpy.data.actions.new(t.name); t.animation_data.action = ac
    g.outputs[0].keyframe_insert("default_value", frame=1); fc = fcurves(t)[0]; fc.keyframe_points.add(len(fr) - 1); fc.keyframe_points.foreach_set("co", np.stack([fr, val], 1).astype("f4").ravel()); fc.keyframe_points.foreach_set("interpolation", np.ones(len(fr), "i4")); fc.update()
    sec = N.add("GeometryNodeInputSceneTime").outputs["Seconds"]; w, ph = fattr(N, "w"), fattr(N, "ph"); at = g.outputs[0]; lean = N.m("MULTIPLY", N.m("POWER", at, 1.6), .021); tre = N.m("MULTIPLY", at, .0042)
    s1 = N.m("SINE", N.m("ADD", N.m("MULTIPLY", sec, N.m("MULTIPLY_ADD", N.m("SINE", N.m("MULTIPLY", ph, 7.)), 2.4, 12.4)), ph)); s2 = N.m("SINE", N.m("ADD", N.m("MULTIPLY", sec, 9.1), N.m("MULTIPLY", ph, 2.3)))
    x = N.m("MULTIPLY", w, N.m("ADD", N.m("MULTIPLY", lean, N.m("MULTIPLY_ADD", N.m("SINE", N.m("MULTIPLY", ph, 3.)), .3, .85)), N.m("MULTIPLY", tre, s1))); y = N.m("MULTIPLY", w, N.m("MULTIPLY", N.m("MULTIPLY", tre, .55), s2)); z = N.m("MULTIPLY", N.m("ABSOLUTE", x), -.3)
    sp = N.add("GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Offset": N.add("ShaderNodeCombineXYZ", {0: x, 1: y, 2: z}).outputs[0]}); N.l.new(sp.outputs[0], go.inputs[0]); return t
def fcurves(idb):
    a = idb.animation_data.action
    try: return a.fcurves
    except AttributeError: return a.layers[0].strips[0].channelbags[0].fcurves
WT = [wind_tree(b) for b in range(5)]; tris = 0
for n, c, l, b, p in protos.library():
    me = mesh(n, p["v"], p["f"], MS if p["m"] == "soilbit" else MB, [("Col", "FLOAT_COLOR", p["col"])] + ([("w", "FLOAT", p["w"]), ("ph", "FLOAT", p["ph"])] if b >= 0 else []), smooth=p["m"] != "soilbit"); o = bpy.data.objects.new(n, me); (PC if b >= 0 else PS).objects.link(o); tris += 2 * len(p["f"])
    if b >= 0: o.modifiers.new("wind", "NODES").node_group = WT[b]
LV = R + "/publish/TREES_leaves.blend"; want = [str(q) for q in D["names"] if str(q).startswith("TREES_")]
with bpy.data.libraries.load(LV, link=False) as (src, dst): dst.objects = [q for q in want if q in src.objects]
for q, o in zip(want, dst.objects): assert o and o.name == q, q; PS.objects.link(o); o.animation_data_clear(); o.location = (0, 0, 0); tris += sum(len(f.vertices) - 2 for f in o.data.polygons)
def dry_leaf(name, dark=(1.70, .84, .33), light=(1.45, .93, .33), gain=.85):
    """the scan of these leaves is pink: keep only its light and dark, the pigment is fixed (dark parts browner, light parts yellower)"""
    m = bpy.data.materials.get(name); t = m.node_tree; bs = next(n for n in t.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"); tr = next(n for n in t.nodes if n.bl_idname == "ShaderNodeBsdfTranslucent"); src = bs.inputs["Base Color"].links[0].from_socket
    bw = t.nodes.new("ShaderNodeRGBToBW"); t.links.new(src, bw.inputs[0]); mr = t.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = .08; mr.inputs[2].default_value = .40; t.links.new(bw.outputs[0], mr.inputs[0])
    mx = t.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; A_, B_ = [i for i in mx.inputs if i.type == "RGBA"]; A_.default_value = (*dark, 1); B_.default_value = (*light, 1); t.links.new(mr.outputs[0], mx.inputs[0])
    g = t.nodes.new("ShaderNodeMath"); g.operation = "MULTIPLY"; g.inputs[1].default_value = gain; t.links.new(bw.outputs[0], g.inputs[0]); sc = t.nodes.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; t.links.new(next(o for o in mx.outputs if o.type == "RGBA"), sc.inputs[0]); t.links.new(g.outputs[0], sc.inputs["Scale"])
    t.links.new(sc.outputs[0], bs.inputs["Base Color"]); t.links.new(sc.outputs[0], tr.inputs["Color"]); print("  dry leaf", name, [l.from_node.name for i in (bs.inputs["Base Color"], tr.inputs["Color"]) for l in i.links])
dry_leaf("TREES_fallen_yellow")
for c in (PC, PS): c.hide_render = c.hide_viewport = True

# ---------------------------------------------------------------- scatter trees
def scatter_tree(press, src):
    t, N = gn("LAWN_scatter_pressed" if press else "LAWN_scatter" if src == PC else "LAWN_scatter_still"); gi, go = N.add("NodeGroupInput"), N.add("NodeGroupOutput"); rot = N.add("FunctionNodeEulerToRotation", {0: fattr(N, "rot", "FLOAT_VECTOR")}).outputs[0]; scl = fattr(N, "scl", "FLOAT_VECTOR")
    if press:   # down in ~4 frames as the sole lands, held, then: springs up a third at once, more over a second, the rest over ~15 s, and never quite all
        fr = N.add("GeometryNodeInputSceneTime").outputs["Frame"]; best = None
        for e in ("e1", "e2", "e3"):
            q = N.add("ShaderNodeSeparateXYZ", {0: fattr(N, e, "FLOAT_VECTOR")}).outputs; dn = N.ramp(fr, N.m("SUBTRACT", q[0], 1.), N.m("ADD", q[0], 5.)); s = N.m("MULTIPLY", N.m("MAXIMUM", N.m("SUBTRACT", fr, q[1]), 0.), 1 / 30)
            ex = lambda tau: N.m("EXPONENT", N.m("MULTIPLY", s, -1 / tau)); rec = N.m("ADD", .22, N.m("ADD", N.m("MULTIPLY", ex(.35), .28), N.m("ADD", N.m("MULTIPLY", ex(1.6), .20), N.m("MULTIPLY", ex(14.), .30)))); a = N.m("MULTIPLY", N.m("MULTIPLY", dn, rec), q[2]); best = a if best is None else N.m("MAXIMUM", best, a)
        ax = N.add("ShaderNodeVectorMath", {0: (0, 0, 1), 1: fattr(N, "pd", "FLOAT_VECTOR")}, operation="CROSS_PRODUCT").outputs[0]; push = N.add("FunctionNodeAxisAngleToRotation", {"Axis": ax, "Angle": N.m("MULTIPLY", best, .22)}).outputs[0]
        rot = N.add("FunctionNodeRotateRotation", {0: rot, 1: push}, rotation_space="GLOBAL").outputs[0]; k = N.m("SUBTRACT", 1., N.m("MULTIPLY", best, .89)); scl = N.v("MULTIPLY", scl, N.add("ShaderNodeCombineXYZ", {0: 1., 1: 1., 2: k}).outputs[0])
    ci = N.add("GeometryNodeCollectionInfo", {"Collection": src, "Separate Children": True, "Reset Children": True}); idx = fattr(N, "idx", "INT")
    io = N.add("GeometryNodeInstanceOnPoints", {"Points": gi.outputs[0], "Instance": ci.outputs[0], "Pick Instance": True, "Instance Index": idx, "Rotation": rot, "Scale": scl}); N.l.new(io.outputs[0], go.inputs[0]); return t
NM = [str(q) for q in D["names"]]; LOC = np.zeros(len(NM), 'i4')   # global prototype number -> number inside its collection (Blender sorts by name)
for c in (PC, PS):
    for i, n in enumerate(sorted(o.name for o in c.objects)): LOC[NM.index(n)] = i
def points(name, k, press, src=PC):
    at = [("idx", "INT", LOC[D["i"][k]]), ("rot", "FLOAT_VECTOR", D["r"][k]), ("scl", "FLOAT_VECTOR", D["s"][k]), ("tint", "FLOAT_VECTOR", D["t"][k])] + ([(q, "FLOAT_VECTOR", D[q][k]) for q in ("e1", "e2", "e3", "pd")] if press else [])
    o = bpy.data.objects.new(name, mesh(name, D["p"][k], None, None, at)); TOP.objects.link(o); o.modifiers.new("scatter", "NODES").node_group = scatter_tree(press, src); return o
st = D["static"][D["i"]]; assert len(PC.objects) + len(PS.objects) == len(NM); points("LAWN_grass", ~D["press"] & ~st, False); points("LAWN_trodden", D["press"] & ~st, True); points("LAWN_litter", st, False, PS)
g = D["gm"]; so = bpy.data.objects.new("LAWN_soil", mesh("LAWN_soil", D["gv"], D["gf"], MG, [(q, "FLOAT", g[:, i]) for i, q in enumerate(("wear", "moss", "dry", "den"))])); TOP.objects.link(so)
for im in bpy.data.images:
    if im.filepath: im.filepath = bpy.path.relpath(bpy.path.abspath(im.filepath) if not im.filepath.startswith('//') else os.path.join(R, 'publish', im.filepath[2:]), start=os.path.dirname(OUT)); print('  tex', im.name, im.filepath, im.size[:])
tmp = OUT[:-6] + f".{os.getpid()}.tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, relative_remap=False); os.replace(tmp, OUT); print(f"BUILT {OUT} {os.path.getsize(OUT) / 1e6:.1f} MB, proto tris {tris}, instances {len(D['i'])}, {time.time() - t0:.1f}s")
