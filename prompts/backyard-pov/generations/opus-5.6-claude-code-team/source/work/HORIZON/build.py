"""HORIZON: everything past the fence. python tools/q.py cpu -- blender -b -Y --factory-startup --python work/HORIZON/build.py [-- out.blend]"""
import bpy, sys, os, math, random, json, time, warnings; warnings.filterwarnings('ignore'); T0 = time.time(); lap = lambda s: print(f'[{time.time() - T0:.1f}s] {s}', flush=True)
import numpy as np
from mathutils import Matrix, Vector
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [H, os.path.join(ROOT, "core")]
import layout as L, ground, wind, houses as B
av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; OUT = os.path.join(ROOT, av[0] if av else "work/HORIZON/test.blend")
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = L.FPS; sc.frame_end = L.FRAMES
TOP = bpy.data.collections.new("HORIZON"); sc.collection.children.link(TOP); rnd = random.Random(7)
LJ = json.load(open(os.path.join(ROOT, "work/LIGHT/light.json")))
def ss(a, b, x): x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
def gz(x, y):
    """terrain outside the yard: about lawn level at the fence, the block behind lies a little higher, bumps everywhere"""
    d = max(abs(x) - 8.1, y - 17.1, 0); far = math.hypot(x, y)
    return -.27 + ss(0, 6, d) * (.10 * math.sin(x * .13 + 1) * math.sin(y * .11) + .05 * math.sin(x * .41 + y * .3)) + .45 * ss(20, 36, y) + .9 * ss(48, 110, far) + 2.5 * ss(110, 260, far)
# ------------------------------------------------------------------ materials
def haze_group():
    g = bpy.data.node_groups.new("HORIZON_haze", "ShaderNodeTree"); g.interface.new_socket("Shader", in_out="INPUT", socket_type="NodeSocketShader"); g.interface.new_socket("Shader", in_out="OUTPUT", socket_type="NodeSocketShader"); N, K = g.nodes, g.links
    i, o, cd, ge, lp, mx, em = [N.new(k) for k in ("NodeGroupInput", "NodeGroupOutput", "ShaderNodeCameraData", "ShaderNodeNewGeometry", "ShaderNodeLightPath", "ShaderNodeMixShader", "ShaderNodeEmission")]
    def M(op, a, b=None):
        n = N.new("ShaderNodeMath"); n.operation = op
        for k, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[k].default_value = v
            else: K.new(v, n.inputs[k])
        return n.outputs[0]
    f = M("SUBTRACT", 1.0, M("EXPONENT", M("MULTIPLY", cd.outputs["View Distance"], -.00052))); f = M("MULTIPLY", f, lp.outputs["Is Camera Ray"]); s = LJ["sun_dir"]; h = math.hypot(s[0], s[1])
    dt = N.new("ShaderNodeVectorMath"); dt.operation = "DOT_PRODUCT"; K.new(ge.outputs["Incoming"], dt.inputs[0]); dt.inputs[1].default_value = (-s[0] / h, -s[1] / h, 0); r = N.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; k = max(LJ["horizon_toward_sun"]); q = lambda n: [c / k for c in LJ[n]] + [1]
    e[0].position = 0; e[0].color = q("horizon_away"); e[1].position = 1; e[1].color = q("horizon_toward_sun"); m = e.new(.55); m.color = q("horizon_side"); K.new(M("MULTIPLY", M("ADD", dt.outputs["Value"], 1.0), .5), r.inputs[0])
    K.new(r.outputs[0], em.inputs[0]); em.inputs[1].default_value = k; K.new(f, mx.inputs[0]); K.new(i.outputs[0], mx.inputs[1]); K.new(em.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], o.inputs[0]); return g
HAZE = haze_group(); IMG = {}
def img(rel, data=False):
    if rel not in IMG:
        i = bpy.data.images.load(os.path.join(ROOT, rel)); i.name = "HORIZON_" + os.path.basename(rel); IMG[rel] = i
        if data: i.colorspace_settings.name = "Non-Color"
    return IMG[rel]
class Mat:
    """tiny node helper; .p = principled"""
    def __init__(s, name, col=(.5, .5, .5), rough=.7, spec=.4, metal=0.0):
        s.m = bpy.data.materials.new("HORIZON_" + name); s.m.use_nodes = True; s.t = s.m.node_tree; s.N, s.K = s.t.nodes, s.t.links; s.N.clear(); s.p = s.N.new("ShaderNodeBsdfPrincipled"); s.set("Base Color", (*col, 1)); s.set("Roughness", rough); s.set("Specular IOR Level", spec); s.set("Metallic", metal); s.sh = s.p.outputs[0]
    def set(s, k, v):
        if hasattr(v, "is_linked") or hasattr(v, "links"): s.K.new(v, s.p.inputs[k])
        else: s.p.inputs[k].default_value = v
    def n(s, t, ins=None, **kw):
        n = s.N.new(t); [setattr(n, k, v) for k, v in kw.items()]
        for k, v in (ins or {}).items():
            if hasattr(v, "links"): s.K.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n
    def math(s, op, a, b=0.0, c=None): return s.n("ShaderNodeMath", {0: a, 1: b, **({2: c} if c is not None else {})}, operation=op).outputs[0]
    def mul(s, a, b): return s.n("ShaderNodeMix", {0: 1.0, 6: a, 7: b}, data_type="RGBA", blend_type="MULTIPLY").outputs[2]
    def mix(s, f, a, b): return s.n("ShaderNodeMix", {0: f, 6: a, 7: b}, data_type="RGBA").outputs[2]
    def noise(s, scale, det=3, vec=None, rough=.55): return s.n("ShaderNodeTexNoise", {"Scale": scale, "Detail": det, "Roughness": rough, **({"Vector": vec} if vec is not None else {})}).outputs[0]
    def ramp(s, f, a, b, lo=0.0, hi=1.0): return s.n("ShaderNodeMapRange", {0: f, 1: a, 2: b, 3: lo, 4: hi}).outputs[0]
    def gray(s, f): return s.n("ShaderNodeCombineColor", {0: f, 1: f, 2: f}).outputs[0]
    def pos(s, sx=1, sy=1, sz=1): return s.n("ShaderNodeMapping", {0: s.n("ShaderNodeNewGeometry").outputs["Position"], 3: (sx, sy, sz)}).outputs[0]
    def uv(s, k=1.0): return s.n("ShaderNodeMapping", {0: s.n("ShaderNodeUVMap").outputs[0], 3: (k, k, k)}).outputs[0]
    def tex(s, i, vec, **kw): return s.n("ShaderNodeTexImage", {0: vec}, image=i, **kw).outputs[0]
    def bump(s, h, d, st=1.0): s.K.new(s.n("ShaderNodeBump", {"Height": h, "Distance": d, "Strength": st}).outputs[0], s.p.inputs["Normal"])
    def done(s):
        g = s.n("ShaderNodeGroup"); g.node_tree = HAZE; o = s.n("ShaderNodeOutputMaterial"); s.K.new(s.sh, g.inputs[0]); s.K.new(g.outputs[0], o.inputs[0]); s.m.cycles.emission_sampling = "NONE"; return s.m   # haze must never become a mesh light
def siding(name, c, dirt=.35):
    m = Mat(name, c, .55, .35); st = m.ramp(m.noise(1.0, 4, m.pos(2.6, 2.6, .22)), .38, .72, 1.0, 1 - dirt); bl = m.ramp(m.noise(.35, 3), .3, .7, .90, 1.06); low = m.ramp(m.n("ShaderNodeSeparateXYZ", {0: m.pos()}).outputs[2], .2, 2.2, .72, 1.0); m.set("Base Color", m.mul((*c, 1), m.mul(m.gray(m.math("MULTIPLY", m.math("MULTIPLY", st, bl), low)), (1.0, .985, .95, 1)))); m.bump(m.noise(14, 2, m.pos(1, 1, 4)), .003, .6); return m.done()
def roofm(name, c, kind, moss=.0, streak=.35):
    m = Mat(name, c, .93, .25); u = m.uv(.25); t = m.tex(img(f"assets/other/HORIZON/shingle_{kind}_col.jpg"), u); col = m.mul(m.n("ShaderNodeVectorMath", {0: t, "Scale": 2.0}, operation="SCALE").outputs[0], (*c, 1))
    stv = m.n("ShaderNodeMapping", {0: m.n("ShaderNodeUVMap").outputs[0], 3: (1.3, .12, 1)}).outputs[0]; col = m.mul(col, m.gray(m.ramp(m.noise(1.0, 4, stv), .42, .75, 1.05, 1 - streak))); col = m.mul(col, m.gray(m.ramp(m.noise(.4, 2), .3, .7, .88, 1.1)))
    if moss: col = m.mix(m.ramp(m.noise(1.6, 6, None, .7), .56, .70, 0, moss), col, (.045, .055, .018, 1))
    m.set("Base Color", col); m.bump(m.tex(img(f"assets/other/HORIZON/shingle_{kind}_h.jpg", True), u), .009, .9); return m.done()
def phm(name, id, k, gain=(1, 1, 1)):
    m = Mat(name, rough=.85, spec=.3); d = f"assets/ph/{id}/{id}_"; u = m.uv(k); m.set("Base Color", m.mul(m.mul(m.tex(img(d + "Diffuse_1k.jpg"), u), (*gain, 1)), m.gray(m.ramp(m.noise(.5, 4, m.pos(1, 1, .4)), .35, .7, 1.05, .75)))); m.bump(m.tex(img(d + "Displacement_1k.png", True), u), .012, .8); return m.done()
MT = {}
def shared():
    m = Mat("glass", (0, 0, 0), .03, .5); tr = m.n("ShaderNodeBsdfTransparent", {0: (.80, .84, .82, 1)}); gl = m.n("ShaderNodeBsdfGlossy", {"Color": (.95, .97, 1, 1), "Roughness": .015}); fr = m.n("ShaderNodeFresnel", {"IOR": 1.62}); nb = m.n("ShaderNodeBump", {"Height": m.noise(1.3, 1), "Distance": .012, "Strength": .6}); m.K.new(nb.outputs[0], gl.inputs["Normal"]); m.K.new(nb.outputs[0], fr.inputs["Normal"])
    lp = m.n("ShaderNodeLightPath"); mx = m.n("ShaderNodeMixShader", {0: m.math("MULTIPLY", m.math("ADD", m.math("MULTIPLY", fr.outputs[0], 1.5), .02), m.math("SUBTRACT", 1.0, lp.outputs["Is Shadow Ray"]))}); m.K.new(tr.outputs[0], mx.inputs[1]); m.K.new(gl.outputs[0], mx.inputs[2]); m.sh = mx.outputs[0]; MT["glass"] = m.done()
    for n, c, r, s, me in (("dark", (.035, .030, .026), .9, .1, 0), ("concrete", (.36, .34, .31), .9, .3, 0), ("clay", (.33, .13, .07), .85, .3, 0), ("metal", (.42, .42, .42), .42, .5, .85), ("alu", (.55, .56, .58), .35, .5, .9), ("pvc", (.62, .61, .57), .5, .4, 0), ("lead", (.16, .16, .17), .6, .4, .3), ("vent", (.10, .09, .08), .7, .3, 0), ("dish", (.46, .47, .48), .5, .4, 0),
                           ("curt1", (.52, .47, .38), .95, .1, 0), ("curt2", (.16, .20, .27), .95, .1, 0), ("curt3", (.36, .19, .14), .95, .1, 0), ("sheer", (.72, .71, .68), .95, .1, 0), ("pole", (.17, .13, .10), .9, .2, 0), ("cable", (.012, .012, .013), .6, .3, 0), ("wire", (.05, .048, .045), .55, .4, .4), ("insul", (.20, .09, .05), .25, .6, 0), ("can", (.40, .42, .42), .5, .5, .2),
                           ("net", (.012, .012, .014), .9, .2, 0), ("foam", (.02, .06, .20), .7, .3, 0), ("canvas", (.235, .070, .058), .9, .2, 0), ("green", (.02, .12, .06), .7, .3, 0), ("cedar", (.24, .14, .075), .85, .2, 0), ("asphalt", (.055, .055, .056), .95, .2, 0), ("white", (.70, .69, .66), .55, .4, 0)):
        MT[n] = Mat(n, c, r, s, me).done()
    m = Mat("blind", (.66, .64, .58), .6, .3); MT["blind"] = m.done(); MT["brick"] = phm("brick", "brick_wall_001", 1 / 3); MT["brick2"] = phm("brick2", "mixed_brick_wall", 1 / 1.7, (1.0, .95, .9)); MT["stucco"] = phm("stucco", "white_stucco_02", 1 / 1.8, (.80, .72, .58))
    m = Mat("pv", (.010, .013, .028), .12, .6); u = m.n("ShaderNodeUVMap").outputs[0]; s = m.n("ShaderNodeSeparateXYZ", {0: u}); ln = [m.math("LESS_THAN", m.math("ABSOLUTE", m.math("SUBTRACT", m.math("FRACT", s.outputs[k]), .5)), .482) for k in (0, 1)]; m.set("Base Color", m.mix(m.math("MULTIPLY", *ln), (.16, .17, .19, 1), (.010, .013, .030, 1))); MT["pv"] = m.done()
    m = Mat("stain", (.075, .070, .055), .9, .1); u = m.n("ShaderNodeUVMap").outputs[0]; v = m.n("ShaderNodeSeparateXYZ", {0: u}).outputs[1]; st = m.ramp(m.noise(1.0, 4, m.n("ShaderNodeMapping", {0: u, 3: (9, .35, 1)}).outputs[0]), .44, .72); tr = m.n("ShaderNodeBsdfTransparent"); mx = m.n("ShaderNodeMixShader", {0: m.math("MULTIPLY", m.math("MULTIPLY", st, m.math("POWER", v, 1.6)), .62)}); m.K.new(tr.outputs[0], mx.inputs[1]); m.K.new(m.p.outputs[0], mx.inputs[2]); m.sh = mx.outputs[0]; MT["stain"] = m.done()
    m = Mat("ground", rough=1, spec=.05); a = m.mix(m.ramp(m.noise(.35, 5), .32, .68), (.040, .046, .018, 1), (.095, .082, .038, 1)); a = m.mix(m.ramp(m.noise(1.3, 6, None, .7), .52, .70), a, (.100, .076, .048, 1)); m.set("Base Color", m.mul(a, m.gray(m.ramp(m.noise(9, 5, None, .75), .25, .75, .45, 1.35)))); m.bump(m.noise(16, 4, None, .7), .04, .9); MT["ground"] = m.done()
    m = Mat("canvas", rough=.95, spec=.08); f = m.ramp(m.noise(1.7, 4), .3, .7); c = m.mix(f, (.200, .066, .055, 1), (.300, .135, .110, 1)); m.set("Base Color", m.mul(c, m.gray(m.ramp(m.noise(7, 4, m.pos(1, 1, .3), .65), .3, .7, .78, 1.06)))); m.bump(m.noise(3.2, 3, m.pos(1, 1, .45)), .05, .7); MT["canvas"] = m.done()
    m = Mat("woods", rough=1, spec=.0); a = m.mix(m.ramp(m.noise(.02, 4), .35, .65), (.018, .034, .012, 1), (.050, .066, .018, 1)); m.set("Base Color", m.mul(a, m.gray(m.ramp(m.noise(.11, 5, None, .65), .3, .7, .35, 1.5)))); MT["woods"] = m.done()
def leafm(name, refl, trans, var=.22, yellow=.03):
    m = Mat("leaf_" + name, refl, .60, .20); r = m.n("ShaderNodeNewGeometry").outputs["Random Per Island"]; v = m.ramp(r, 0, 1, 1 - var, 1 + var); patch = m.noise(.09, 2); w = m.ramp(patch, .35, .65, .86, 1.14)
    big = m.n("ShaderNodeCombineColor", {0: m.ramp(patch, .35, .65, .84, 1.22), 1: w, 2: m.ramp(patch, .35, .65, 1.12, .85)}).outputs[0]; ye = m.math("GREATER_THAN", m.math("FRACT", m.math("MULTIPLY", r, 37.7)), 1 - yellow); f = m.mul(m.gray(v), big)
    if name == "arbor": ye = m.math("MAXIMUM", ye, m.math("MULTIPLY", m.ramp(m.noise(1.1, 4, None, .7), .60, .68), m.math("GREATER_THAN", m.math("FRACT", m.math("MULTIPLY", r, 11.3)), .3)))
    a = m.mix(ye, (*refl, 1), (.20, .15, .025, 1) if name != "arbor" else (.13, .085, .035, 1)); b = m.mix(ye, (*trans, 1), (.42, .30, .03, 1)); m.set("Base Color", m.mul(a, f)); t = m.n("ShaderNodeBsdfTranslucent", {0: m.mul(b, f)}); s = m.n("ShaderNodeAddShader", {0: m.p.outputs[0], 1: t.outputs[0]}); m.sh = s.outputs[0]; return m.done()
def barkm(name, tint, birch=False):
    m = Mat("bark_" + name, rough=.92, spec=.2)
    if birch: f = m.ramp(m.noise(3.0, 5, m.pos(1.2, 1.2, 7), .6), .56, .62); m.set("Base Color", m.mix(f, (.50, .47, .41, 1), (.035, .03, .026, 1)))
    else:
        o = m.n("ShaderNodeMapping", {0: m.n("ShaderNodeTexCoord").outputs["Object"], 3: (.9, .9, .9)}).outputs[0]; m.set("Base Color", m.mul(m.tex(img("assets/ph/bark_brown_02/bark_brown_02_Diffuse_1k.jpg"), o, projection="BOX", projection_blend=.3), (*tint, 1)))
    return m.done()
lap('start'); shared(); lap('mats')
LEAF = dict(maple=((.040, .072, .026), (.12, .20, .032)), oak=((.050, .066, .014), (.17, .205, .014)), locust=((.068, .094, .026), (.20, .26, .034)), birch=((.052, .084, .028), (.15, .22, .034)), pear=((.028, .062, .029), (.08, .17, .025)), plum=((.042, .015, .017), (.15, .022, .022)),
            young=((.050, .080, .024), (.135, .205, .032)), snag=((.075, .078, .020), (.26, .24, .030)), spruce=((.028, .047, .041), (.026, .040, .024)), pine=((.036, .054, .022), (.05, .075, .018)), arbor=((.040, .060, .020), (.075, .105, .022)))
def photo(c, k):                # CRITIC measured real trees over a fence at display saturation ~.38, a bit bluer than botanical data: lift blue, trim red
    l = .3 * c[0] + .6 * c[1] + .1 * c[2]; return tuple(m * (v * (1 - k) + l * k * g) for v, g, m in zip(c, (.92, 1.0, 1.0), (.86, 1.0, 1.06)))
_plum = LEAF["plum"]; LEAF = {k: (tuple(.70 * v for v in photo(r, .16)), tuple(.70 * v for v in photo(t, .22))) if k != "plum" else (photo(r, .25), tuple(.8 * v for v in photo(t, .32))) for k, (r, t) in LEAF.items()}
for k, (r, t) in LEAF.items(): MT["leaf_" + k] = leafm(k, r, t, .3 if k in ("spruce", "pine", "arbor") else .22, dict(maple=.03, arbor=.10, snag=.16, birch=.05, locust=.04).get(k, .008)); MT["bark_" + k] = barkm(k, dict(pine=(1.15, .85, .7), spruce=(.8, .75, .75), plum=(.6, .5, .5)).get(k, (.95, .95, .95)), k == "birch")
# ------------------------------------------------------------------ meshes
def mesh(name, v, polys4, tris, mats, idx4, idx3, uv=None):
    me = bpy.data.meshes.new("HORIZON_" + name); n4, n3 = len(polys4), len(tris); me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, "f4").ravel()); me.loops.add(n4 * 4 + n3 * 3); me.polygons.add(n4 + n3)
    me.loops.foreach_set("vertex_index", np.concatenate([np.asarray(polys4, "i4").ravel(), np.asarray(tris, "i4").ravel()])); me.polygons.foreach_set("loop_start", np.concatenate([np.arange(n4) * 4, n4 * 4 + np.arange(n3) * 3]).astype("i4"))
    me.polygons.foreach_set("material_index", np.concatenate([np.full(n4, idx4), np.full(n3, idx3)]).astype("i4")); sm = np.concatenate([np.ones(n4, bool), np.zeros(n3, bool)]); [me.materials.append(m) for m in mats]; me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", sm); return me
def put(me, col, name=None, M=None): o = bpy.data.objects.new(name or me.name, me); col.objects.link(o); o.matrix_world = M or Matrix(); return o
def from_mb(name, mb, over=None, z=0):
    me = bpy.data.meshes.new("HORIZON_" + name); me.from_pydata(mb.v, [], mb.f); keys = list(dict.fromkeys(mb.m)); [me.materials.append((over or {}).get(k) or MT[k]) for k in keys]; d = {k: i for i, k in enumerate(keys)}; me.polygons.foreach_set("material_index", [d[k] for k in mb.m]); u = me.uv_layers.new(name="UVMap"); u.data.foreach_set("uv", np.array(mb.uv, "f4").ravel()); me.update(); return me
# ------------------------------------------------------------------ trees: rigid parts + a shared bank of sway actions
def bank(tag, n, lean, amp, hz, tau):
    fr = np.arange(1, L.FRAMES + 4, 3); t = (fr - 1) / 30.0; acts = []
    for k in range(n):
        r = np.random.default_rng(1000 + k + int(hz * 100)); x, y = r.uniform(-25, 25), r.uniform(18, 45); s = wind.heavy(t, x, y, tau); f = hz * r.uniform(.8, 1.2); p = r.uniform(0, 6.28, 6); ln = lean * np.asarray(s) ** 1.6; am = amp * np.asarray(s)
        w = lambda i, q: np.sin(6.2832 * f * q * t + p[i]) * .7 + np.sin(6.2832 * f * q * 1.63 * t + p[i + 1]) * .3
        ch = [ln * .34 + am * w(0, 1.0), ln * .94 + am * .8 * w(2, 1.12), am * .5 * w(4, .9)]        # lean toward +X -Y means + about Y and + about X
        a = bpy.data.actions.new(f"HORIZON_{tag}{k:02d}"); sl = a.slots.new(id_type="OBJECT", name="sway"); st = a.layers.new("L").strips.new(type="KEYFRAME"); cb = st.channelbag(sl, ensure=True)
        for i in range(3):
            fc = cb.fcurves.new("rotation_euler", index=i); fc.keyframe_points.add(len(fr)); fc.keyframe_points.foreach_set("co", np.stack([fr, np.radians(ch[i])], 1).astype("f4").ravel()); fc.keyframe_points.foreach_set("interpolation", np.full(len(fr), 2, "i4")); fc.update()
        acts.append((a, sl))
    return acts
BK = {0: bank("trunk", 6, .45, .16, .30, 1.2), 1: bank("limb", 20, 1.5, .8, .55, .6), 2: bank("bough", 28, 3.0, 2.2, 1.05, .25)}
def act(o, lev, k): a, s = BK[lev][k % len(BK[lev])]; o.animation_data_create(); o.animation_data.action = a; o.animation_data.action_slot = s
lap('banks'); PROTO, LOD = {}, {}
def leaf_tris(n, o): i = np.arange(n)[:, None] * 4 + o; return np.concatenate([i + [0, 1, 2], i + [0, 2, 3]], 1).reshape(-1, 3)
def tree(name):
    d = np.load(os.path.join(H, "trees", name + ".npz")); key = name.rstrip("0123456789"); mats = [MT["bark_" + key], MT["leaf_" + key]]; col = bpy.data.collections.new("HORIZON_tree_" + name); obs = []; r = random.Random(name)
    for k in range(int(d["n"])):
        v, f, l = d[f"v{k}"], d[f"f{k}"], d[f"l{k}"]; me = mesh(f"{name}_{k}", np.concatenate([v, l.reshape(-1, 3)]), f, leaf_tris(len(l), len(v)), mats, 0, 1); o = bpy.data.objects.new(me.name, me); col.objects.link(o); p = int(d["parent"][k])
        if p >= 0: o.parent = obs[p]; o.location = d["pivot"][k] - d["pivot"][p]
        act(o, int(d["level"][k]) if name[:5] != "arbor" else 1, r.randrange(999)); obs.append(o)
    PROTO[name] = col; l = d["lod_l"]; LOD[name] = mesh("lod_" + name, np.concatenate([d["lod_v"], l.reshape(-1, 3)]), d["lod_f"], leaf_tris(len(l), len(d["lod_v"])), mats, 0, 1)
for n in "maple oak locust birch pear plum young snag spruce pine arbor0 arbor1 arbor2".split(): tree(n)
lap('trees')
C_T = bpy.data.collections.new("HORIZON_trees"); C_H = bpy.data.collections.new("HORIZON_houses"); C_F = bpy.data.collections.new("HORIZON_far"); C_W = bpy.data.collections.new("HORIZON_utility"); [TOP.children.link(c) for c in (C_T, C_H, C_F, C_W)]
def plant(n, x, y, s, rz=None, sz=None, tilt=0.0):
    e = bpy.data.objects.new(f"HORIZON_{n}_{x:.0f}_{y:.0f}", None); e.instance_type = "COLLECTION"; e.instance_collection = PROTO[n]; e.empty_display_size = .1; e.location = (x, y, gz(x, y) - .05); e.rotation_euler = (rnd.uniform(-tilt, tilt), rnd.uniform(-tilt, tilt), rnd.uniform(0, 6.28) if rz is None else rz); e.scale = (s, s, s * (sz or rnd.uniform(.95, 1.06))); C_T.objects.link(e)
exec(open(os.path.join(H, "place.py"), encoding="utf-8").read())
lap('placed'); sc.frame_set(1); tmp = OUT + ".tmp.blend"; lap('frame')
for i in bpy.data.images:
    if i.filepath: i.filepath = "//" + os.path.relpath(bpy.path.abspath(i.filepath), os.path.dirname(OUT)).replace("\\", "/")
bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, relative_remap=False); os.replace(tmp, OUT); [os.remove(q) for q in (tmp + '1',) if os.path.exists(q)]; print("SAVED", OUT, round(os.path.getsize(OUT) / 1e6, 1), "MB  objects", len(bpy.data.objects))

lap('saved')
# dump for work/HORIZON/layout_preview.py (CPU composition check, no GPU)
if "publish" not in OUT:
    dg = bpy.context.evaluated_depsgraph_get(); Q, Cc = [], []; cols = {m.name: next((tuple(n.inputs["Base Color"].default_value)[:3] for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), (.5, .5, .5)) for m in bpy.data.materials}
    for m in bpy.data.materials:
        if m.name.startswith("HORIZON_wall_") or m.name.startswith("HORIZON_roof_"):
            for n in m.node_tree.nodes:
                if n.type == "MIX" and n.blend_type == "MULTIPLY":
                    for i in (6, 7):
                        if not n.inputs[i].is_linked and max(n.inputs[i].default_value[:3]) < .9: cols[m.name] = tuple(n.inputs[i].default_value[:3])
    cols.update(HORIZON_glass=(.12, .16, .2), HORIZON_brick=(.25, .12, .09), HORIZON_brick2=(.27, .16, .12), HORIZON_stucco=(.45, .40, .32))
    for o in [*C_H.objects, *C_W.objects]:
        if o.type != "MESH": continue
        M = np.array(o.matrix_world); me = o.data; v = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; mc = [cols[m.name] for m in me.materials]
        for p in me.polygons:
            i = list(p.vertices); Q.append(v[(i + [i[-1]] * 4)[:4] if len(i) <= 4 else i[:4]]); Cc.append(mc[p.material_index])
    TR = [(e.instance_collection.name.replace("HORIZON_tree_", ""), *np.array(e.matrix_world).ravel()) for e in C_T.objects] + [(o.data.name.replace("HORIZON_lod_", ""), *np.array(o.matrix_world).ravel()) for o in C_F.objects if "far" in o.name]
    np.savez(os.path.join(H, "dump.npz"), q=np.array(Q, "f4"), c=np.array(Cc, "f4"), tn=np.array([t[0] for t in TR]), tm=np.array([t[1:] for t in TR]), lc=json.dumps({k: [a + b for a, b in zip(*v)] for k, v in LEAF.items()})); lap("dump")
