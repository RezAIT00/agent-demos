"""RAINDROP WORLDS / world 1 INSIDEOUT: a lantern-lit old town that lines the inside of a hollow ball. Everything is driven by the frame number."""
import os, sys, time
if sys.platform == "win32":
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
HERE = r"{{FOLDER}}\worlds\insideout"; SHARED = r"{{FOLDER}}\shared"
for p in (HERE, SHARED): sys.path.insert(0, p) if p not in sys.path else None
import bpy, math, random, importlib
import numpy as np
import ramgate
if "--norg" not in sys.argv: ramgate.enter(heavy=False)
import io_geo, io_cam, io_town, io_mats, io_props, portal, look
for mod in (io_geo, io_cam, io_town, io_mats, io_props): importlib.reload(mod)
import io_water as WA; importlib.reload(WA)
from io_geo import *; from io_props import *
import io_cam as C, io_town as T, io_mats as M
from mathutils import Matrix, Vector
T0 = time.time(); FR = np.arange(85, 431)
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; scene.name = "IO_scene"
def coll(n, hide=False):
    c = bpy.data.collections.new("IO_"+n); scene.collection.children.link(c); c.hide_render = c.hide_viewport = hide; return c
col = coll("world"); lib = coll("lib"); lib.hide_render = lib.hide_viewport = True

# ================================================================= time curves
def ease_out_back(x, k=1.4): x = min(1, max(0, x)); return 1+(k+1)*(x-1)**3+k*(x-1)**2
def band_angle(i, f):
    """bands turn against each other while the clocks run, and stop when the rain lands"""
    t = (f-306)/(C.LAND-306); s = 0 if t <= 0 else 1 if t >= 1 else sm5(t); return s
TURN = {}                                                      # final angle per band
for h, g in (("n", 1), ("s", -1)):
    for i in range(T.NB): TURN[h+str(i)] = g*(1 if i % 2 == 0 else -1)*math.radians((62, 74, 88, 104)[i])
    TURN[h+"c"] = 0.
TURN["c"] = 0.
def wheel_z(f):                                                # distance of the wheel centres from the middle of the ball
    a = 75-(75-25.3)*sm5((f-268)/(C.MESH-268)); q = smooth((f-C.POP+3)/6.); return a+q*11.5+.35*math.sin((f-C.MESH)*.9)*math.exp(-max(0, f-C.MESH)*.12)*(f >= C.MESH)
def wheel_rot(f):                                              # integral of the speed
    r = 0.
    for x in range(91, int(f)): r += .10+4.0*smooth((x-C.MESH)/34.)+3.0*smooth((x-322)/22.)-6.9*smooth((x-C.LAND+4)/30)
    return math.radians(r)
root = obj("IO_root", None, col); root.rotation_mode = "QUATERNION"
Mx = np.stack([C.TAN, unit(np.cross((0, 0, 1.), C.TAN)), (0, 0, 1.)], 1); q = Matrix(Mx.tolist()).to_quaternion()
# root = rotation to the squash axis * scale; a child empty turns back, so the town keeps its own coordinates
root.rotation_quaternion = q; unroot = obj("IO_axes", None, col, root); unroot.rotation_mode = "QUATERNION"; unroot.rotation_quaternion = q.inverted()
e = np.array([C.squash(f) for f in FR])
curve(root, "scale", 0, FR, 1+e); [curve(root, "scale", k, FR, 1/np.sqrt(1+e)) for k in (1, 2)]
BE = {}
for b, s0, s1 in T.bands():
    o = obj("IO_band_"+b, None, col, unroot); BE[b] = o
    if TURN[b]: curve(o, "rotation_euler", 2, FR, [TURN[b]*band_angle(b, f) for f in FR])

# ================================================================= materials
mat = dict(cob=M.paving("cobbles", "cobblestone_floor_04", 2.6, .62, pool=1.5), flag=M.paving("flags", "slate_floor_02", 2.4, .75, pool=1.2), base=M.paving("ground", "cobblestone_floor_04", 2.6, .33, (.45, .6), plaza=True),
           wall=M.stone("wall", "castle_wall_slates", 3.2, .8), kerb=M.stone("kerb", "stone_brick_wall_001", 2.4, .9, .25), water=M.canal_water())
def slate_fn(g, out, b):
    uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u = M.scaled(g, uv, .5); g.put(b.inputs["Base Color"], g.N("ShaderNodeHueSaturation", {"Saturation": .8, "Value": .55, "Color": M.tex(g, "roof_slates_03", "diff", u)}).outputs[0]); g.put(b.inputs["Normal"], g.N("ShaderNodeNormalMap", {"Color": M.tex(g, "roof_slates_03", "nor_gl", u)}, uv_map="UVMap").outputs[0])
def wood_fn(g, out, b):
    uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u = M.scaled(g, uv, .7); g.put(b.inputs["Base Color"], g.N("ShaderNodeHueSaturation", {"Saturation": 1.1, "Value": .55, "Color": M.tex(g, "weathered_planks", "diff", u)}).outputs[0]); g.put(b.inputs["Normal"], g.N("ShaderNodeNormalMap", {"Color": M.tex(g, "weathered_planks", "nor_gl", u)}, uv_map="UVMap").outputs[0])
def opal_fn(g, out, b):
    oc = g.N("ShaderNodeTexCoord").outputs["Object"]; x, y, z = g.xyz(oc); r = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", x, x), g.m("MULTIPLY", z, z))); k = g.key("face", [(91, 1.7), (142, 1.7), (157, .45), (196, .36), (299, .36), (302, 1.6), (306, .6), (324, .75), (340, 1.15), (346, 2.5), (352, .6), (366, .4), (421, .4)])
    s = g.m("MULTIPLY", g.ramp(r, 13.5, 2., .55, 1.35), g.ramp(g.noise(oc, .55, 4.), .25, .75, .6, 1.2)); # a rose window: twelve jewel-coloured petals with a flower of lead lines in each, amber glass between them
    an = g.m("DIVIDE", g.m("ADD", g.m("ARCTAN2", x, z), 2*pi), pi/6); se = g.m("FLOOR", an); al = g.m("MULTIPLY", g.m("SUBTRACT", g.m("SUBTRACT", an, se), .5), pi/6); px, pz = g.m("MULTIPLY", r, g.m("SINE", al)), g.m("SUBTRACT", g.m("MULTIPLY", r, g.m("COSINE", al)), 7.2); dp = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", px, px), g.m("MULTIPLY", pz, pz))); pa = g.m("ARCTAN2", px, pz)
    cr = g.N("ShaderNodeValToRGB", {0: g.m("DIVIDE", g.m("ADD", g.m("MODULO", se, 4.), .5), 4.)}); cr.color_ramp.interpolation = "CONSTANT"; el = cr.color_ramp.elements; jew = [(0, (.95, .035, .015)), (.25, (1., .30, .015)), (.5, (.012, .14, 1.)), (.75, (.80, .03, .26))]
    while len(el) < 4: el.new(1.)
    for e_, (p_, c_) in zip(el, jew): e_.position = p_; e_.color = (*c_, 1)
    inp = g.m("LESS_THAN", dp, 1.9); heart = g.m("LESS_THAN", dp, .62); leaf = g.m("ABSOLUTE", g.m("COSINE", g.m("MULTIPLY", pa, 4.))); lead = g.m("MULTIPLY", g.ramp(leaf, .05, .16), g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", dp, .66)), .04, .09)); lead = g.m("ADD", g.m("MULTIPLY", inp, lead), g.m("SUBTRACT", 1., inp)); fan = g.ramp(g.m("PINGPONG", g.m("MULTIPLY", an, 2.), .5), .03, .08); web = g.m("MULTIPLY", fan, g.ramp(g.m("PINGPONG", g.m("MULTIPLY", r, .9), .5), .03, .08)); lead = g.m("MULTIPLY", lead, g.m("MAXIMUM", inp, web))
    amber = g.mix(g.ramp(r, 1., 12.), (1., .44, .09, 1), (1., .20, .015, 1)); gl = g.mix(inp, amber, g.mix(heart, cr.outputs[0], (1., .55, .14, 1))); g.put(b.inputs["Base Color"], g.v("SCALE", gl, scale=.22)); g.put(b.inputs["Emission Color"], gl); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", g.m("MULTIPLY", s, k), g.m("MULTIPLY", g.m("ADD", .05, g.m("MULTIPLY", lead, .95)), g.m("ADD", .85, g.m("MULTIPLY", inp, .15)))))
def paper_mat():
    m = M.emit("paper", (1., .27, .035), 2.4); g = NT(m.node_tree); em = [n for n in m.node_tree.nodes if n.type == "EMISSION"][0]; tc = g.N("ShaderNodeTexCoord").outputs["Object"]; x, y, z = g.xyz(tc); r = g.N("ShaderNodeObjectInfo").outputs["Random"]
    wn = g.N("ShaderNodeTexWhiteNoise", {0: g.vec(g.m("MULTIPLY", g.N("ShaderNodeNewGeometry").outputs["Random Per Island"], 311.), 0., g.m("MULTIPLY", r, 91.))}, noise_dimensions="3D").outputs[0]
    cr = g.N("ShaderNodeValToRGB", {0: wn}); cr.color_ramp.interpolation = "CONSTANT"; el = cr.color_ramp.elements; cols = [(0, (1., .27, .035)), (.42, (1., .40, .08)), (.62, (1., .16, .02)), (.76, (1., .085, .09)), (.86, (.10, .75, .28)), (.92, (.08, .38, 1.)), (.97, (.75, .12, .9))]
    while len(el) < len(cols): el.new(1.)
    for e_, (p_, c_) in zip(el, cols): e_.position = p_; e_.color = (*c_, 1)
    g.put(em.inputs[0], cr.outputs[0]); fc = g.N("ShaderNodeLayerWeight", {0: .4}).outputs["Facing"]; old = em.inputs[1].links[0].from_socket; uu, vv, _ = g.xyz(g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]); rib = g.ramp(g.m("PINGPONG", g.m("MULTIPLY", vv, 12.), .5), .03, .22, .42, 1.); belly = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", vv, .42)), .0, .5, 1.15, .45); g.put(em.inputs[1], g.m("MULTIPLY", g.m("MULTIPLY", old, g.m("MULTIPLY", rib, belly)), g.ramp(fc, 0., .9, 1.05, .30))); return m
PM = [M.metal("brass", (.86, .56, .20), .20), M.metal("copper", (.72, .33, .16), .26, .7), M.metal("iron", (.10, .095, .09), .38, .4), mat["wall"], material("propslate", slate_fn, Roughness=.22, Coat_Weight=.7, Coat_Roughness=.08), material("wood", wood_fn, Roughness=.3, Coat_Weight=.5, Coat_Roughness=.12),
      material("opal", opal_fn, Base_Color=(.42, .27, .11), Roughness=.2), M.emit("lamp", (1., .40, .075), 4.4), M.window_mat(), M.metal("gold", (1., .72, .25), .14, .1), paper_mat(), M.awning_mat(), M.goods_mat(), M.enamel_mat(), M.emit("ruby", (1., .05, .02), 2.6)]

# ================================================================= houses
t1 = time.time()
with bpy.data.libraries.load(os.path.join(HERE, "lib_houses.blend"), link=False) as (src, dst): dst.collections = [c for c in src.collections if c.startswith("IO_") and c[3:5] in ("h_", "v_", "f_")]
HL = {}
for c in dst.collections:
    ob = c.objects[0]; HL[(c.name[3], c.name[5:])] = ob
    for o2 in list(c.objects): c.objects.unlink(o2)
for c in list(dst.collections): bpy.data.collections.remove(c)
hc = bpy.data.collections.new("IO_houses"); lib.children.link(hc); IDX = {}
for n, k in enumerate(sorted(HL)): ob = HL[k]; ob.name = "IO_%03d_%s_%s" % (n, *k); hc.objects.link(ob); IDX[k] = n
print("HOUSES %d in %.1fs" % (len(IDX), time.time()-t1), flush=True)
def town_glow():
    """house shaders: windows follow the town's glow knob; warm lantern light climbs the fronts from the street"""
    gg = M.glow_group(); ng = bpy.data.node_groups.get("IO_ng_glow"); g = NT(ng); v = ng.nodes["glow"]; go = [n for n in ng.nodes if n.type == "GROUP_OUTPUT"][0]; g.put(go.inputs[0], g.m("MULTIPLY", g.N("ShaderNodeGroup", node_tree=gg).outputs[0], 5.))
    for n in ("plaster", "timber", "stone", "block", "brick", "plank", "paint", "deck"):
        m = bpy.data.materials["IO_mt_%s_mat" % n]; g = NT(m.node_tree); bs = [x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; bc = bs.inputs["Base Color"].links[0].from_socket
        oc = g.N("ShaderNodeTexCoord").outputs["Object"]; x, y, z = g.xyz(oc); k = g.m("EXPONENT", g.m("MULTIPLY", g.m("ABSOLUTE", g.m("SUBTRACT", z, 2.6)), -.30)); k = g.m("MULTIPLY", k, g.ramp(y, 0., 3., .12, 1.)); k = g.m("MULTIPLY", k, g.ramp(g.noise(oc, .28, 2.), .3, .7, .35, 1.4))
        g.put(bs.inputs["Emission Color"], g.mix(1., bc, (1., .46, .14, 1), "MULTIPLY")); g.put(bs.inputs["Emission Strength"], g.m("MULTIPLY", k, g.m("MULTIPLY", g.N("ShaderNodeGroup", node_tree=gg).outputs[0], 2.1)))
def more_light():
    for n in ("glass", "room"):
        nt = bpy.data.materials["IO_mt_%s_mat" % n].node_tree
        for x in nt.nodes:
            if x.type == "MATH" and x.operation == "ADD" and not x.inputs[0].links and abs(x.inputs[0].default_value-.20) < 1e-4: x.inputs[0].default_value = .52
    m = bpy.data.materials["IO_mt_glass_mat"]; g = NT(m.node_tree); bs = [x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; h_ = g.N("ShaderNodeAttribute", attribute_name="hrnd").outputs["Fac"]; o_ = g.N("ShaderNodeObjectInfo").outputs["Random"]; g.put(bs.inputs["Emission Color"], M.pane_ramp(g, g.m("FRACT", g.m("ADD", g.m("MULTIPLY", h_, 17.), g.m("MULTIPLY", o_, 5.))))); st_ = bs.inputs["Emission Strength"].links[0].from_socket; g.put(bs.inputs["Emission Strength"], g.m("MULTIPLY", st_, .8))
    m = bpy.data.materials["IO_mt_slate_mat"]; g = NT(m.node_tree); bs = [x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; oc = g.N("ShaderNodeTexCoord").outputs["Object"]; x, y, z = g.xyz(oc); r = g.N("ShaderNodeObjectInfo").outputs["Random"]
    cx, cz = g.m("DIVIDE", g.m("ADD", x, y), 1.9), g.m("DIVIDE", z, 2.1); fx, fz = g.m("FRACT", cx), g.m("FRACT", cz); wn = g.N("ShaderNodeTexWhiteNoise", {0: g.vec(g.m("FLOOR", cx), g.m("FLOOR", cz), g.m("MULTIPLY", r, 77.))}, noise_dimensions="3D")
    inside = g.m("MULTIPLY", g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", fx, .5)), .21), g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", fz, .5)), .27)); inside = g.m("MULTIPLY", inside, g.m("MULTIPLY", g.m("GREATER_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", fx, .5)), .022), g.m("GREATER_THAN", g.m("PINGPONG", g.m("SUBTRACT", fz, .5), .09), .014))); inside = g.m("MULTIPLY", inside, g.ramp(fz, .2, .75, .55, 1.25)); on = g.m("LESS_THAN", wn.outputs[0], .075); far = g.ramp(g.N("ShaderNodeCameraData").outputs["View Distance"], 34., 60.)
    s = g.m("MULTIPLY", g.m("MULTIPLY", inside, on), g.m("MULTIPLY", far, g.m("MULTIPLY", g.N("ShaderNodeGroup", node_tree=M.glow_group()).outputs[0], .95))); g.put(bs.inputs["Emission Strength"], s); g.put(bs.inputs["Emission Color"], g.mix(wn.outputs[0], (1., .22, .02, 1), (1., .40, .08, 1))); bs.inputs["Coat Roughness"].default_value = .15; bs.inputs["Coat IOR"].default_value = 1.6; hs = bs.inputs["Base Color"].links[0].from_node; hs.inputs["Value"].default_value = 1.; hs.inputs["Saturation"].default_value = .5
    vo = g.N("ShaderNodeTexVoronoi", {"Vector": oc, "Scale": 1.5}); dot = g.ramp(vo.outputs["Distance"], .10, .20, 1., 0.); keep = g.m("LESS_THAN", g.xyz(vo.outputs["Color"])[0], .40); gold = g.m("MULTIPLY", g.m("MULTIPLY", dot, keep), g.key("gold", [(91, 0.), (421, 0.)])); base_c = bs.inputs["Emission Color"].links[0].from_socket
    g.put(bs.inputs["Emission Color"], g.mix(g.m("GREATER_THAN", gold, .02), base_c, (1., .42, .06, 1))); g.put(bs.inputs["Emission Strength"], g.m("ADD", s, gold))
    tn = g.N("ShaderNodeAttribute", attribute_name="tint", attribute_type="INSTANCER").outputs["Color"]; lum = g.N("ShaderNodeRGBToBW", {0: hs.outputs[0]}).outputs[0]; k_ = g.m("MULTIPLY", lum, 13.); tc_ = g.v("SCALE", tn, scale=g.m("MINIMUM", k_, 2.2)); g.put(bs.inputs["Base Color"], g.mix(.66, hs.outputs[0], tc_))
town_glow(); more_light()
QUART = [(.030, .20, .23), (.115, .055, .24), (.050, .21, .115), (.27, .055, .060), (.045, .085, .20), (.20, .10, .045)]     # teal glaze, violet slate, verdigris, rose tile, blue slate, amber tile
def district(p):
    """0..5: which quarter a place belongs to. Big, soft-edged patches"""
    n = unit(p); C_ = [((1, .2, .1), 0), ((0, 0, 1), 1), ((0, 0, -1), 1), ((-.8, .5, .2), 2), ((-.5, -.75, .35), 3), ((.35, .85, .4), 3), ((.2, -.9, -.35), 2), ((-.3, .8, -.5), 0), ((.75, -.2, -.65), 4), ((-.85, -.2, -.5), 5), ((.55, -.55, .6), 2), ((-.45, .3, .8), 4)]
    return max(C_, key=lambda c: float(np.dot(n, unit(c[0]))))[1]
def points(name, recs, parent, group, extra=()):
    """recs: (pos, M3 (x,y,z columns), scale, index). One mesh of points; geometry nodes puts the instances there"""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(r[0]) for r in recs], [], []); eu = [Matrix(np.asarray(r[1]).tolist()).to_euler() for r in recs]
    me.attributes.new("rot", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [c for e_ in eu for c in e_]); me.attributes.new("scl", "FLOAT", "POINT").data.foreach_set("value", [r[2] for r in recs]); me.attributes.new("vi", "INT", "POINT").data.foreach_set("value", [r[3] for r in recs])
    for n, v in extra: me.attributes.new(n, "FLOAT", "POINT").data.foreach_set("value", v)
    gq = random.Random(5); me.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [c*k_ for r in recs for k_ in (gq.uniform(.65, 1.45),) for c in QUART[district(r[0]) if gq.random() < .86 else gq.randrange(6)]])
    o = obj(name, me, col, parent); md = o.modifiers.new("inst", "NODES"); md.node_group = group; return o
def wave_nodes(t, pos, band=None):
    """shock wave after the slam: a ring runs from the point of impact to the far side; everything rides over it. -> offset vector, tilt axis, tilt angle"""
    a = -TURN[band] if band else 0.; d = C.AX; D = (d[0]*math.cos(a)-d[1]*math.sin(a), d[0]*math.sin(a)+d[1]*math.cos(a), d[2]); n = t.v("NORMALIZE", pos); cs = t.v("DOT_PRODUCT", n, D); ang = t.m("ARCCOSINE", t.m("MULTIPLY", cs, .99999)); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]
    age = t.m("MAXIMUM", t.m("SUBTRACT", f, C.SLAM), 0.); q = t.m("DIVIDE", t.m("SUBTRACT", ang, t.m("MULTIPLY", age, .062)), .17); env = t.m("EXPONENT", t.m("MULTIPLY", t.m("MULTIPLY", q, q), -1.)); u6 = t.m("MINIMUM", t.m("DIVIDE", age, 6.), 1.); A = t.m("MULTIPLY", 9., t.m("MULTIPLY", t.m("MULTIPLY", u6, u6), t.m("SUBTRACT", 3., t.m("MULTIPLY", u6, 2.))))      # the wave swells over six frames while it runs outwards, it does not stand there at once
    off = t.v("SCALE", n, scale=t.m("MULTIPLY", t.m("MULTIPLY", env, A), -1.)); slope = t.m("MULTIPLY", t.m("MULTIPLY", q, env), t.m("MULTIPLY", A, 2/(R*.17))); ax = t.v("NORMALIZE", t.v("CROSS_PRODUCT", D, n)); return off, ax, slope
def inst_group(name, collection, band):
    g, t, gi, go = gn(name); pos = t.N("GeometryNodeInputPosition").outputs[0]; off, ax, sl = wave_nodes(t, pos, band); sp = t.N("GeometryNodeSetPosition", {0: gi, "Offset": off}); ci = t.N("GeometryNodeCollectionInfo", {0: collection, 1: True, 2: True}, transform_space="ORIGINAL")
    r = t.N("FunctionNodeEulerToRotation", {0: attr(t, "rot", "FLOAT_VECTOR")}).outputs[0]; tilt = t.N("FunctionNodeAxisAngleToRotation", {0: ax, 1: sl}).outputs[0]; rr = t.N("FunctionNodeRotateRotation", {0: r, 1: tilt}, rotation_space="GLOBAL").outputs[0]
    i = t.N("GeometryNodeInstanceOnPoints", {"Points": sp.outputs[0], "Instance": ci.outputs[0], "Pick Instance": True, "Instance Index": attr(t, "vi", "INT"), "Rotation": rr, "Scale": attr(t, "scl")}); t.put(go, i.outputs[0]); return g
def ride_group(name, band):
    g, t, gi, go = gn(name); off, ax, sl = wave_nodes(t, t.N("GeometryNodeInputPosition").outputs[0], band); sp = t.N("GeometryNodeSetPosition", {0: gi, "Offset": off}); t.put(go, sp.outputs[0]); return g
RIDE = {b: ride_group("ride_"+b, b) for b in BE}
def ride(o, b): o.modifiers.new("ride", "NODES").node_group = RIDE[b]; return o
def frame_at(phi, s, h, yaw):
    """town frame: z = up (to the centre), y = the way the front faces (yaw from east to north)"""
    p, up, ea, no = sph(phi, s, h); y = math.cos(yaw)*ea+math.sin(yaw)*no; x = np.cross(y, up); return p, np.stack([x, y, up], 1)
CP, CM, CL = C.cam(range(91, 421))                              # camera path, for level of detail and clearance
def cam_dist(p, a=0, b=330): return float(np.min(np.linalg.norm(CP[a:b]-p, axis=1)))
LM = []                                                        # landmarks: (variant, phi, s, clear radius, yaw, scale)
g = random.Random(3)
for phi, s, v, rad, sc in ((.62, 44, "church", 21, 1.25), (1.9, -40, "church", 20, 1.2), (2.75, 66, "guild_hall", 16, 1.25), (3.9, 38, "church", 21, 1.3), (5.2, -66, "church", 19, 1.2), (4.6, 95, "guild_hall", 16, 1.2), (.95, -95, "church", 18, 1.15), (3.05, -36, "guild_hall", 16, 1.3), (5.75, 40, "guild_hall", 15, 1.2), (2.3, 118, "church", 17, 1.1), (4.2, -118, "church", 17, 1.1), (3.62, -98, "church", 18, 1.35), (1.35, 60, "guild_hall", 15, 1.2)): LM.append((v, phi, s, rad, g.uniform(0, 6.28), sc))
i136 = C.X-85; p0, m0, _ = C.cam([C.X]); p0, m0 = p0[0], m0[0]
SPIRES = []                                                    # (phi, s, height, yaw): needles; some reach up to the camera's path so that we fall between them
def needle(tip, yaw=.4, rad=6.5): n_ = unit(tip); s_ = R*math.asin(n_[2]); p_ = math.atan2(n_[1], n_[0]) % (2*pi); SPIRES.append((p_, s_, R-np.linalg.norm(tip), yaw)); LM.append((None, p_, s_, rad, 0, 0))
needle(p0-m0[:, 2]*30+m0[:, 0]*15.5+m0[:, 1]*9.5); needle(p0-m0[:, 2]*46-m0[:, 0]*24.-m0[:, 1]*3.)
for s_, sd_, H_ in ((104, 1, 60.), (85, -1, 52.), (75, 1, 57.), (56, -1, 48.), (27, 1, 54.)): p_ = (C.PHI_AV+sd_*T.dphi(T.AVW+1.6+4.4, s_)) % (2*pi); SPIRES.append((p_, s_, H_, 0.)); LM.append((None, p_, s_, 5.2, 0, 0))
for du, sd_, H_ in ((-64, -1, 52.), (-40, 1, 42.), (34, -1, 50.), (62, 1, 58.), (92, -1, 48.)): p_ = (C.PHI_E+du/R) % (2*pi); s_ = sd_*(T.CANAL_W+T.QUAY+5.2); SPIRES.append((p_, s_, H_, 0.)); LM.append((None, p_, s_, 5.0, 0, 0))
for du, s_, H_ in ((22, 26, 92.), (-30, -28, 84.), (42, -36, 74.), (-50, 32, 70.)): p_ = (C.PHI_E+du/R) % (2*pi); SPIRES.append((p_, s_, H_, .4)); LM.append((None, p_, s_, 7.5, 0, 0))     # very tall ones that reach up past the lens after the rain bursts
g = random.Random(12)
for k in range(400):
    if len(SPIRES) >= 41: break
    p_, s_ = g.uniform(0, 2*pi), g.uniform(26, 150)*g.choice((-1, 1)); q_ = sph(p_, s_)[0]; H_ = g.uniform(40, 58)
    if min(abs((p_-a_+pi) % (2*pi)-pi)*R*math.cos(s_/R) for a_ in T.AV) < 11 or any(np.linalg.norm(q_-sph(l[1], l[2])[0]) < 34 for l in LM) or min(cam_dist(sph(p_, s_, h_)[0]) for h_ in range(0, int(H_)+4, 3)) < 9: continue
    SPIRES.append((p_, s_, H_, g.uniform(0, 1.5))); LM.append((None, p_, s_, 6.5, 0, 0))
H = T.layout(landmarks=LM); per = {b: [] for b in BE}; cnt = dict(h=0, v=0, f=0)
for v, phi, s, rad, yaw, sc in [l for l in LM if l[0]]: H.append(dict(v=v, phi=phi, s=s, yaw=yaw, scl=sc, band=T.band_of(s)))
for h in H:
    p, m3 = frame_at(h["phi"], h["s"], 0, h["yaw"]); top = p+m3[:, 2]*10; d = min(cam_dist(p), cam_dist(top)); lod = "h" if d < 24 and ("h", h["v"]) in IDX else "v" if d < 85 else "f"; cnt[lod] += 1; per[h["band"]].append((p, m3, h["scl"], IDX[(lod, h["v"])]))
for b, r in per.items():
    if r: points("IO_town_"+b, r, BE[b], inst_group("town_"+b, hc, b))
print("TOWN %d houses, lod %s, %.1fs" % (len(H), cnt, time.time()-T0), flush=True)

spc = bpy.data.collections.new("IO_spires"); lib.children.link(spc); spr = {b: [] for b in BE}
SH = (42., 50., 58., 68.)
def patina_fn(g, out, b):
    oc = g.N("ShaderNodeTexCoord").outputs["Object"]; n = g.noise(oc, .9, 5., .65); g.put(b.inputs["Base Color"], g.mix(g.ramp(n, .42, .60), (.035, .17, .14, 1), (.20, .075, .025, 1))); g.put(b.inputs["Normal"], M.bump(g, n, .03, .4))
def tslate_fn(g, out, b):
    slate_fn(g, out, b); c = b.inputs["Base Color"].links[0].from_socket; g.put(b.inputs["Base Color"], g.mix(1., g.N("ShaderNodeHueSaturation", {"Value": 2.2, "Color": c}).outputs[0], (.16, .42, .52, 1), "MULTIPLY"))
PMT = list(PM); PMT[COPPER] = material("patina", patina_fn, Roughness=.62, Specular_IOR_Level=.3); PMT[SLATE] = material("towerslate", tslate_fn, Roughness=.6, Specular_IOR_Level=.18)      # nothing polished up here: it would mirror the lights as white rings
for k, h_ in enumerate(SH): obj("IO_spire_%d" % k, spire_tower("IO_spire_%d" % k, PMT, h_, 6.6+k*.5, k), spc)
for p_, s_, H_, y_ in SPIRES: k = min(range(4), key=lambda i: abs(SH[i]-H_)); p, m3 = frame_at(p_, s_, 0, y_); spr[T.band_of(s_)].append((p, m3, H_/SH[k], k))
for b in BE:
    if spr[b]: points("IO_spire_pts_"+b, spr[b], BE[b], inst_group("spires_"+b, spc, b))
print("SPIRES", [(round(x[0], 2), round(x[1]), round(x[2])) for x in SPIRES][:6], len(SPIRES), flush=True)

# ================================================================= ground, streets, canal
def zone(b, s0, s1, h, phi0=0., phi1=2*pi, ds=3., dp=3., uvo=0.):
    n = max(2, int(abs(s1-s0)/ds)+1); k = max(2, int(abs(phi1-phi0)*R/dp)+1); S = np.linspace(s0, s1, n); PH = np.linspace(phi0, phi1, k); sm = (s0+s1)/2
    return [[sph(p, s, h)[0] for s in S] for p in PH], [[(p*R*math.cos(sm/R), s-uvo) for s in S] for p in PH]
def strip_ring(m, b, sc, prof, flip=False):
    """prof = [(offset, height, material)...] across a ring street, u = along, v = offset"""
    for (o0, h0, mt), (o1, h1, _) in zip(prof, prof[1:]):
        k = max(24, int(2*pi*R*math.cos(sc/R)/3.)); PH = np.linspace(0, 2*pi, k); n = max(2, int(abs(o1-o0)/1.8)+1); Q = np.linspace(0, 1, n); P = [[sph(p, sc+o0+(o1-o0)*q_, h0+(h1-h0)*q_)[0] for q_ in Q] for p in PH]; UV = [[(p*R*math.cos(sc/R), o0+(o1-o0)*q_) for q_ in Q] for p in PH]; m.grid(P, mt, UV, True, flip=False)
def strip_av(m, pa, a, b, prof):
    """an avenue piece between s = a and s = b"""
    for (o0, h0, mt), (o1, h1, _) in zip(prof, prof[1:]):
        S = np.linspace(a, b, max(2, int(abs(b-a)/2.5)+1)); n = max(2, int(abs(o1-o0)/1.8)+1); Q = np.linspace(0, 1, n); P = [[sph(pa+T.dphi(o0+(o1-o0)*q_, s), s, h0+(h1-h0)*q_)[0] for q_ in Q] for s in S]; UV = [[(s, o0+(o1-o0)*q_) for q_ in Q] for s in S]; m.grid(P, mt, UV, True, flip=True)
import io_market as MK; importlib.reload(MK); MK.load(); [MK.dress_cloth(PM[k_]) for k_ in (11, 12)]; MK.dress_lamp(PM[7])
GM = [mat["cob"], mat["flag"], mat["base"], mat["wall"], mat["kerb"]]
def road(w): return [(-w-1.5, .16, 1), (-w, .16, 4), (-w+.05, .03, 0), (-w+.45, .02, 0), (0, .10, 0), (w-.45, .02, 0), (w-.05, .03, 4), (w, .16, 1), (w+1.5, .16, 1)]
strings = []                                                   # lantern strings (pos, m3, scale, idx) per band
strings = {b: [] for b in BE}; posts = {b: [] for b in BE}; g = random.Random(21)
for b, s0, s1 in T.bands():
    m = MB()
    if b == "c":
        for sg in (1, -1):
            a = sg*(T.CANAL_W+T.QUAY); P, UV = zone(b, a, sg*T.B0, 0); m.grid(P, 2, UV, True, flip=sg < 0)
            P, UV = zone(b, sg*T.CANAL_W, a, .12, ds=1.2); m.grid(P, 1, UV, True, flip=sg < 0)
            P, UV = zone(b, sg*(T.CANAL_W-.18), sg*(T.CANAL_W+.35), .30, ds=.3); m.grid(P, 4, UV, False, flip=sg < 0)
            PH = np.linspace(0, 2*pi, 280); m.grid([[sph(p, sg*(T.CANAL_W-.18), h)[0] for h in (-3., -1.4, .30)] for p in PH], 3, [[(p*R, h) for h in (-3., -1.4, .30)] for p in PH], False, flip=sg > 0)
        for pa in T.AV:
            for sg in (1, -1): strip_av(m, pa, sg*11.2, sg*21.9, road(T.AVW)); MK.sill(m, pa, sg*11.15, road(T.AVW), T.dphi, frame_at, .12); MK.sill(m, pa, sg*21.975, road(T.AVW), T.dphi, frame_at, 0., .42)
    else:
        P, UV = zone(b, s0, s1*(1 if abs(s1) < T.POLE-1 else .9999), 0); sg = 1 if s1 > 0 else -1; m.grid(P, 2, UV, True, flip=sg < 0); mid = sg*(min(abs(s0), abs(s1))+T.BW/2)
        if abs(mid)+4 < T.POLE-10: strip_ring(m, b, mid, road(T.STW))
        for pa in T.AV:
            if b[1] == "c": continue
            lo, hi = sorted((s0, s1)); strip_av(m, pa, lo+.05, mid-5., road(T.AVW)); strip_av(m, pa, mid+5., hi-.05, road(T.AVW))
            for s_, fl_ in ((mid-5.05, .11), (mid+5.05, .11), (s1, 0.)): MK.sill(m, pa, s_, road(T.AVW), T.dphi, frame_at, fl_)      # stone sills over the seams
            # crossing
            P = [[sph(pa+T.dphi(o, s), s, .11)[0] for o in np.linspace(-T.AVW-1.5, T.AVW+1.5, 6)] for s in np.linspace(mid-5.1, mid+5.1, 6)]; m.grid(P, 0, [[(s, o) for o in np.linspace(-6, 6, 6)] for s in np.linspace(mid-5, mid+5, 6)], True, flip=True)
        # the seam between two bands: a low stone rail with teeth, like the edge of a gear
        for e_, dr in ((s0, sg), (s1, -sg)):
            if abs(e_) > T.POLE-5: continue
            k = int(2*pi*R*math.cos(e_/R)/2.4); kk = k//2*2
            for j in range(kk):
                if j % 2: continue
                if min(abs((2*pi*(j+.5)/kk-q_+pi) % (2*pi)-pi) for q_ in T.AV)*R*math.cos(e_/R) < 4.6: continue      # keep the avenues open
                p, m3 = frame_at(2*pi*(j+.5)/kk, e_+dr*.42, .2, pi/2); m.box(p, (2.4, .7, .8), 3, m3)
    ride(obj("IO_ground_"+b, m.mesh("IO_ground_"+b, GM), col, BE[b]), b)
for b, s0, s1 in T.bands():
    if b == "c": continue
    mid = (1 if s1 > 0 else -1)*(min(abs(s0), abs(s1))+T.BW/2)
    if abs(mid)+4 > T.POLE-10: continue
    L = 2*pi*R*math.cos(mid/R); n = int(L/7.5)
    for j in range(n):
        if g.random() < .16: continue
        p, m3 = frame_at(2*pi*(j+g.uniform(-.42, .42))/n, mid+g.uniform(-.4, .4), g.uniform(6.6, 9.), g.uniform(-.35, .35)); strings[b].append((p, m3, g.uniform(.9, 1.35), g.choice((0, 1, 2))))
    if b[1] == "c": continue
    for pa in T.AV:
        for s in (mid-11.2, mid-7.8, mid+7.8, mid+11.2): p, m3 = frame_at(pa, s, g.uniform(8.0, 9.4), pi/2); strings[b].append((p, m3, 1.2, g.choice((0, 1, 2))))
for pa in T.AV:
    for sg in (1, -1):
        for s in (13.5, 17., 20.5): p, m3 = frame_at(pa, sg*s, g.uniform(8., 9.4), pi/2); strings["c"].append((p, m3, 1.2, g.choice((0, 1, 2))))
n = int(2*pi*R/9.)
for j in range(n):
    for sg in (1, -1): p, m3 = frame_at(2*pi*(j+.5*(sg > 0))/n, sg*(T.CANAL_W+.9), .12, 0.); posts["c"].append((p, m3, 1.1, 0))
sc_ = bpy.data.collections.new("IO_strings"); lib.children.link(sc_); pc_ = bpy.data.collections.new("IO_posts"); lib.children.link(pc_)
for k in range(3): obj("IO_string_%d" % k, lantern_string("IO_string_%d" % k, PM, 9.5, 5+k, k), sc_)
for k in (3, 4): obj("IO_string_%d" % k, laundry("IO_string_%d" % k, PM, 9.5, k), sc_)
lr = random.Random(9); strings = {b: [(*x[:3], 3+lr.randrange(2)) if lr.random() < .24 else x for x in v] for b, v in strings.items()}
obj("IO_post_0", lamp_post("IO_post_0", PM), pc_)
ns = 0
for b in BE:
    r = [x for x in strings[b] if min(cam_dist(x[0]), cam_dist(x[0]+x[1][:, 0]*3), cam_dist(x[0]-x[1][:, 0]*3), cam_dist(x[0]-x[1][:, 2]*1.2)) > 2.2]; ns += len(r)
    if r: points("IO_strings_"+b, r, BE[b], inst_group("strings_"+b, sc_, b))
    r = [x for x in posts[b] if cam_dist(x[0]+x[1][:, 2]*3) > 1.8]
    if r: points("IO_posts_"+b, r, BE[b], inst_group("posts_"+b, pc_, b))
m = MB(); P, UV = zone("c", -T.CANAL_W-.1, T.CANAL_W+.1, -1.2, ds=1.6, dp=2.); m.grid(P, 0, UV, True, flip=False); water = ride(obj("IO_water", m.mesh("IO_water", [mat["water"]]), col, BE["c"]), "c")
# moon bridges: at every avenue but the one we fly down, and one between, that we fly through
bm = moon_bridge("IO_bridge", PM); bl = [(a, 1.) for a in T.AV[1:]]+[(C.PHI_AV+33/R, 1.)]+[(a+.31, 1.) for a in T.AV[1:]]; bc = bpy.data.collections.new("IO_bridges"); lib.children.link(bc); obj("IO_bridge", bm, bc); r = []
for a, s in bl: p, m3 = frame_at(a, 0, -1.2, 0.); r.append((p, m3, s, 0))
points("IO_bridge_pts", r, BE["c"], inst_group("bridges", bc, "c"))

stc = bpy.data.collections.new("IO_stalls"); lib.children.link(stc); MK.stalls(PM, lib, stc)
with bpy.data.libraries.load(r"{{EARLIER_FILM_1}}\modules\trees_broadleaf\lib_town.blend", link=False) as (src, dst): dst.collections = [c for c in src.collections if c in ("trees_broadleaf_town_street_lime", "trees_broadleaf_town_pollard_lime", "trees_broadleaf_town_apple_red")]
trc = bpy.data.collections.new("IO_trees"); lib.children.link(trc)
for k, c in enumerate(sorted(dst.collections, key=lambda c: c.name)):
    o_ = c.objects[0]; o_.name = "IO_tree_%d" % k; trc.objects.link(o_); [c.objects.unlink(x) for x in list(c.objects)]
for c in list(dst.collections): bpy.data.collections.remove(c)
sta = {b: [] for b in BE}; tre = {b: [] for b in BE}; g = random.Random(77); pw = MB()
def polar(b, rho, ph, h, face):                                 # face: +1 looks at the tower, -1 away
    sg = 1 if b[0] == "n" else -1; return frame_at(ph, sg*(T.POLE-rho), h, (pi/2 if sg > 0 else -pi/2) if face > 0 else (-pi/2 if sg > 0 else pi/2))
for b in ("nc", "sc"):
    m = MB(); PH = np.linspace(0, 2*pi, 129); sg = 1 if b[0] == "n" else -1
    for r_ in (13.6, 18.4): m.grid([[sph(p, sg*(T.POLE-(r_+o)), h)[0] for o, h in ((-.4, 0), (-.4, .45), (-.3, .55), (.3, .55), (.4, .45), (.4, 0))] for p in PH], 4, [[(p*r_, q*.35) for q in range(6)] for p in PH], False, flip=sg < 0)
    m.grid([[sph(p, sg*(T.POLE-r_), .34)[0] for r_ in np.linspace(13.3, 18.7, 6)] for p in PH], 5, [[(p*16, r_) for r_ in np.linspace(13.3, 18.7, 6)] for p in PH], True, flip=sg < 0)
    for k in range(24):                                          # paving: a star of pale stone around the pool
        a_ = 2*pi*k/24; P = [[sph(a_+o*(1-q)*.115, sg*(T.POLE-(19.2+q*8.6)), .09)[0] for o in (-1, 1)] for q in np.linspace(0, .97, 5)]; m.grid(P, 4, [[(o*1.5, q*8) for o in (-1, 1)] for q in np.linspace(0, 1, 5)], True, flip=sg < 0)
    ride(obj("IO_pool_"+b, m.mesh("IO_pool_"+b, GM+[mat["water"]]), col, BE[b]), b)
    for k in range(20):
        if k % 5 == 0: continue
        p, m3 = polar(b, 22.6+g.uniform(-.3, .3), 2*pi*(k+.5)/20+g.uniform(-.02, .02), .05, g.choice((1, 1, -1))); sta[b].append((p, m3, g.uniform(.95, 1.1), g.randrange(5)))
    for k in range(10): p, m3 = polar(b, 26.6, 2*pi*k/10, .05, 1); tre[b].append((p, m3, g.uniform(.8, 1.05), g.choice((1, 2))))
    for k in range(16): p, m3 = polar(b, 19.6, 2*pi*(k+.5)/16, .05, 1); posts[b].append((p, m3, 1.25, 0))
for j in range(46):                                              # trees and stalls on the quays
    a_ = 2*pi*(j+g.uniform(-.3, .3))/46; sg = g.choice((-1, 1)); p, m3 = frame_at(a_, sg*(T.CANAL_W+3.2), .1, g.uniform(0, 6))
    if cam_dist(p+m3[:, 2]*4) < 5.5: continue
    if g.random() < .6: tre["c"].append((p, m3, g.uniform(.6, .85), g.choice((1, 2))))
    else: p, m3 = frame_at(a_, sg*(T.CANAL_W+3.4), .1, -sg*pi/2); sta["c"].append((p, m3, 1., g.randrange(5)))
for pa, no_ in ((T.AV[0], 1), (T.AV[5], 1), (T.AV[5], -1)):       # a night market along the avenues we fly down: stalls and little trees on both sides
    for j, s_ in enumerate(np.arange(17, 118, 7.2)):
        for sd_ in (1, -1):
            if g.random() < .22: continue
            s2_ = no_*(s_+g.uniform(-1.2, 1.2)+(3.4 if sd_ > 0 else 0)); p, m3 = frame_at(pa+sd_*T.dphi(T.AVW-1.0, s2_), s2_, .08, pi if sd_ > 0 else 0.)
            if cam_dist(p+m3[:, 2]*2.) < 3.2: continue
            if g.random() < .72: sta[T.band_of(s2_)].append((p, m3, g.uniform(.8, .95), g.randrange(5)))
            else: tre[T.band_of(s2_)].append((p, m3, g.uniform(.38, .5), g.choice((1, 2))))
for j, s_ in enumerate(np.arange(8.5, 64, 4.6)):
    for sd_ in (1, -1):
        s2_ = s_+(1.6 if sd_ > 0 else 0)+g.uniform(-.4, .4); p, m3 = frame_at(C.PHI_AV+sd_*T.dphi(2.9, s2_), s2_, .08, pi if sd_ > 0 else 0.)
        if cam_dist(p+m3[:, 2]*2.4) < 2.9: continue
        sta[T.band_of(s2_)].append((p, m3, g.uniform(.72, .85), g.randrange(5)))
STQ = (0, 5, 2, 4, 6, 3, 1)                                     # neighbours never sell the same
cm_ = MB(); cg = random.Random(8)
for s_ in np.arange(6., 122., .95):
    for la_ in (1.35, 4.6):
        for sd_ in (1, -1):
            r_ = cg.uniform(.10, .17); o_ = la_+cg.uniform(-.12, .12)+(.24 if la_ > 4 else 0.); ds_ = cg.uniform(-.2, .2); mi_ = (abs(s_)-T.B0) % T.BW-T.BW/2; h_ = max(MK.road_h(road(T.AVW), o_), .11 if abs(mi_) < 5.2 and s_ > T.B0 else 0., .12 if s_+ds_ < 11.2 else 0.)-.006; p, up, ea, no = sph(C.PHI_AV+sd_*T.dphi(o_, s_), s_+ds_, h_); kd_ = cg.choice((0, 0, 0, 1, 2))
            if s_+ds_ > 7.05: MK.storm_lantern(cm_, p, np.stack([ea, no, up], 1), r_, kd_)      # small storm lanterns that stand on the street
obj("IO_candles", cm_.mesh("IO_candles", [MK.lamp_glass("candle0", (1., .36, .05), 1.9), MK.lamp_glass("candle1", (1., .13, .035), 1.7), MK.lamp_glass("candle2", (.08, .70, .56), 1.3), PM[IRON]]), col, unroot)
for b in BE:
    if sta[b]: points("IO_stall_pts_"+b, [(*x_[:3], STQ[j_ % 7]) for j_, x_ in enumerate(sta[b])], BE[b], inst_group("stalls_"+b, stc, b), [("aw", [((j_*3) % 5+.5)/5 for j_ in range(len(sta[b]))])])
    if tre[b]: points("IO_tree_pts_"+b, tre[b], BE[b], inst_group("trees_"+b, trc, b))
    if b in ("nc", "sc"): points("IO_posts_"+b, posts[b], BE[b], inst_group("posts_"+b, pc_, b))

# gilded guild signs along the streets and the quay we fly through
sgc = bpy.data.collections.new("IO_signs"); lib.children.link(sgc); [obj("IO_sign_%d" % k, sign("IO_sign_%d" % k, PM, k), sgc) for k in range(5)]
sgn_ = {b: [] for b in BE}; g = random.Random(404)
def add_sign(phi, s, h, out):                                    # out = direction the arm points to
    p, up, ea, no = sph(phi, s, h); x = unit(out-up*(out @ up)); y = np.cross(up, x)
    if min(cam_dist(p), cam_dist(p+x*2)) > 2.6: sgn_[T.band_of(s)].append((p, np.stack([x, y, up], 1), g.uniform(1., 1.35), g.randrange(5)))
for pa in (T.AV[0], T.AV[5]):
    for s_ in np.arange(15, 122, 6.5):
        for sd_ in (1, -1):
            for no_ in ((1, -1) if pa else (1,)): s2_ = no_*(s_+g.uniform(-1.6, 1.6)); q_ = sph(pa, s2_)[2]; add_sign(pa+sd_*T.dphi(T.AVW+1.4, s2_), s2_, g.uniform(4.2, 6.6), -sd_*q_)
for u_ in np.arange(4, 84, 7.5):
    for sd_ in (1, -1): add_sign(C.PHI_AV+(u_+g.uniform(-2, 2))/R, sd_*(T.CANAL_W+T.QUAY+.55), g.uniform(4., 6.), -sd_*np.array((0, 0, 1.)))
for u_ in np.arange(-60, 61, 8.):
    for sd_ in (1, -1): add_sign(C.PHI_E+(u_+g.uniform(-2, 2))/R, sd_*(T.CANAL_W+T.QUAY+.55), g.uniform(4., 6.), -sd_*np.array((0, 0, 1.)))
for b in BE:
    if sgn_[b]: points("IO_sign_pts_"+b, sgn_[b], BE[b], inst_group("signs_"+b, sgc, b))
print("SIGNS", sum(len(v) for v in sgn_.values()))

# ================================================================= boats: each rides on its own turning empty
bms = bms_boat = [boat("IO_boat_%d" % k, PM, k) for k in range(3)]; g = random.Random(8); BO = []
def add_boat(phi_at, f_at, speed, lane, k, h=-1.2):
    """longitude phi_at at frame f_at, speed in m per frame (negative = towards us)"""
    piv = obj("IO_bpiv_%d" % len(BO), None, col, BE["c"]); w = speed/R; curve(piv, "rotation_euler", 2, [60, 460], [phi_at+w*(60-f_at), phi_at+w*(460-f_at)]); p, m3 = frame_at(0, lane, h, 0. if speed > 0 else pi); o = obj("IO_boat_o%d" % len(BO), bms[k % 3], col, piv, M=mat4(p, m3[:, 0], m3[:, 1], m3[:, 2])); BO.append(o)
    fr = np.arange(85, 431, 5); ph = g.uniform(0, 6)
add_boat(C.PHI_AV+69/R, 276, -.16, .15, 0); add_boat(C.PHI_AV+20/R, 250, .10, -3.4, 1); add_boat(C.PHI_AV+52/R, 262, -.12, 3.2, 2); add_boat(C.PHI_AV+93/R, 276, -.14, -2.6, 1)
for k in range(22):
    a = 2*pi*k/22+g.uniform(-.08, .08)
    if abs((a-C.PHI_AV-.35+pi) % (2*pi)-pi) < .52: continue
    add_boat(a, 300, g.choice((-1, 1))*g.uniform(.08, .16), 0, k); BO[-1].location = BO[-1].location+Vector((0, 0, (3. if BO[-1].matrix_basis[2][1] == 0 and g.random() < .5 else -3.)))

# ================================================================= clock towers
WZ = np.array([wheel_z(f) for f in FR]); WR = np.array([wheel_rot(f) for f in FR])+.09      # so that the lens passes in the middle between two spires at 171
def heat(m0):
    """the teeth that have just crushed the sun carry its fire away with them and cool down as they turn"""
    m = m0.copy(); m.name = m0.name+"_hot"; g = NT(m.node_tree); bs = [x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; P_ = g.N("ShaderNodeNewGeometry").outputs["Position"]; E_ = (-math.sin(C.PHI_C), math.cos(C.PHI_C), 0.); x = g.m("MULTIPLY", g.v("DOT_PRODUCT", P_, E_), HOT_SIGN); z = g.xyz(P_)[2]
    wz = g.key("wz", list(zip(FR.tolist(), WZ.tolist()))); t_ = g.m("SUBTRACT", wz, g.m("ABSOLUTE", z)); psi = g.m("ARCTAN2", x, t_); psi = g.m("ADD", psi, g.m("MULTIPLY", g.m("LESS_THAN", psi, -.16), 2*pi)); r = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", x, x), g.m("MULTIPLY", t_, t_)))
    turned = g.key("turned", [(int(f), max(0., float(wr-WR[C.MESH-85]))) for f, wr in zip(FR, WR)]); on = g.ramp(psi, g.m("ADD", turned, .10), g.m("SUBTRACT", turned, .12), 0., 1.); n = g.noise(P_, .55, 4., .6); h = g.m("MULTIPLY", g.m("MULTIPLY", on, g.m("EXPONENT", g.m("MULTIPLY", g.m("MAXIMUM", psi, 0.), -.85))), g.m("MULTIPLY", g.ramp(r, 19., 29., .10, 1.), g.ramp(n, .28, .62, .25, 1.35))); h = g.m("MULTIPLY", h, g.key("fade", [(91, 0.), (299, 0.), (302, 1.), (326, .75), (340, .07), (374, .04), (421, 0.)]))
    c = g.mix(g.ramp(h, .05, .85), (1., .055, .004, 1), (1., .40, .06, 1)); old_s = bs.inputs["Emission Strength"]
    g.put(bs.inputs["Emission Color"], c); g.put(old_s, g.m("MULTIPLY", h, 1.9)); return m
HOT_SIGN = 1.
PMW = list(PM); PMW[SLATE] = PMT[SLATE]; [PMW.__setitem__(k, heat(PMW[k])) for k in (COPPER, STONE, SLATE, GOLD)]
ww = PM[WINDOW].copy(); ww.name = "IO_wheelwindow"; PMW[WINDOW] = ww                                  # the clock's own windows stay lit while the town dims
for n_ in [x for x in ww.node_tree.nodes if x.type == "GROUP" and x.node_tree and x.node_tree.name == "IO_glow"]:
    v_ = ww.node_tree.nodes.new("ShaderNodeValue"); v_.outputs[0].default_value = 1.25; [ww.node_tree.links.new(v_.outputs[0], l.to_socket) for l in list(n_.outputs[0].links)]
gm_ = MB(); Y_ = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]); h_ = WHEEL["half"]
for sg in (1, -1):
    for r0_, r1_, y_ in ((18.02, 18.30, h_+.30), (13.05, 13.22, h_+.05)): gm_.lathe([(r0_, -.10), (r1_, -.10), (r1_, .10), (r0_, .10), (r0_, -.10)], 160, 0, c=(0, sg*y_, 0), M=Y_, smooth=False)
wgm = M.emit("wheelglow", (1., .40, .06), 2.0, False); g_ = NT(wgm.node_tree); g_.put([n for n in wgm.node_tree.nodes if n.type == "EMISSION"][0].inputs[1], g_.key("k", [(91, 2.), (141, 2.), (156, 1.25), (421, 1.25)])); wglow = gm_.mesh("IO_wheelglow", [wgm])
def bulb_fn(g, out, b):
    fc = g.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; q = g.ramp(fc, .12, .72); g.put(b.inputs["Emission Color"], g.mix(q, (1., .60, .24, 1), (1., .20, .018, 1))); g.put(b.inputs["Emission Strength"], g.ramp(fc, .10, .80, 2.3, .62))
BULB = material("bulbglass", bulb_fn, Base_Color=(.10, .03, .005), Roughness=.06, Coat_Weight=1., Coat_Roughness=.02); wbul = wheel_bulbs("IO_wheelbulbs", [BULB, PM[GOLD]])      # warm glass: bright in the middle, dark orange towards the edge
wm = clock_wheel("IO_wheel", PMW); fk = tower_fork("IO_fork", PM); hh = clock_hand("IO_hand_h", PM, 6.2, 1.0); mh = clock_hand("IO_hand_m", PM, 10.4, .72); sizes = [(17., 21., 4), (13.4, 15., 3), (11.2, 15., 3), (9.2, 15., 2)]; seg = [tower_segment("IO_tseg_%d" % i, PM, *z) for i, z in enumerate(sizes)]
az = C.PHI_C+pi/2                  # wheel axis points at the camera of the last act
for h, g_ in (("s", 1), ("n", -1)):
    base = obj("IO_tower_"+h, None, col, unroot); base.rotation_mode = "XYZ"; base.rotation_euler = (0 if g_ > 0 else pi, 0, az if g_ > 0 else az)      # local z = towards the centre
    o = obj("IO_t0_"+h, seg[0], col, base, (0, 0, -R)); top0 = R-21.
    foot = WZ+33.+2.                                           # where the fork's foot is (distance from the centre)
    for i in (1, 2, 3): t = i/3.; o = obj("IO_t%d_%s" % (i, h), seg[i], col, base); d = top0+(foot-top0)*t; curve(o, "location", 2, FR, -(d+0.)-(0 if i < 3 else 0)-0*WZ-0.0+(0) if 0 else -(d+(15.*(1-0)))+0.0+ (15. if i == 99 else 0))
    f_ = obj("IO_fork_"+h, fk, col, base); curve(f_, "location", 2, FR, -WZ)
    w = obj("IO_wheel_"+h, wm, col, base); wg_ = obj("IO_wheelglow_"+h, wglow, col, w); wb_ = obj("IO_wheelbulbs_"+h, wbul, col, w); [curve(wb_, q_, 0, [85, 141, 142], [1, 1, 0], "CONSTANT") for q_ in ("hide_render", "hide_viewport")]; curve(w, "location", 2, FR, -WZ); ph = 0 if g_ > 0 else pi/WHEEL["n"]; curve(w, "rotation_euler", 1, FR, (WR if g_ > 0 else WR)*1.+ph)
    for me_, sp_, nm in ((hh, 1/3., "h"), (mh, 4., "m")):
        for sd in (1, -1):
            pv = obj("IO_hand_%s_%s%d" % (nm, h, sd), me_, col, base, (0, sd*(WHEEL["half"]+(.35 if nm == "h" else .62)), 0)); curve(pv, "location", 2, FR, -WZ); curve(pv, "rotation_euler", 1, FR, -sd*(WR*sp_*2.+(1.1 if nm == "h" else 4.0)))

# ================================================================= the sun-drop, light
sun_m = M.emit("sun", (1., .52, .14), 1., False); g_ = NT(sun_m.node_tree); em = [n for n in sun_m.node_tree.nodes if n.type == "EMISSION"][0]; geo = g_.N("ShaderNodeNewGeometry"); lw = g_.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; tt = g_.key("t", [(0, 0), (600, 30)]); nz = g_.noise(g_.N("ShaderNodeTexCoord").outputs["Object"], 1.6, 5., .6, "4D", tt)
# molten gold: slow swirls, a deep orange rim, never white
sw = g_.N("ShaderNodeTexNoise", {"Vector": g_.v("ADD", g_.N("ShaderNodeTexCoord").outputs["Object"], g_.v("SCALE", g_.noise(g_.N("ShaderNodeTexCoord").outputs["Object"], 1.1, 2., .5, "4D", tt, color=True), scale=1.5)), "Scale": 1.7, "Detail": 5., "Distortion": 1.2}).outputs[0]
hot = g_.m("MULTIPLY", g_.ramp(sw, .36, .66), g_.ramp(lw, .25, .95, 1., .15)); g_.put(em.inputs[0], g_.mix(hot, (.90, .15, .006, 1), (1., .40, .05, 1))); g_.put(em.inputs[1], g_.m("MULTIPLY", g_.m("ADD", .55, g_.m("MULTIPLY", hot, 1.35)), g_.key("k", [(91, 1.), (299, 1.), (303, 1.2), (341, 1.3), (344, 1.35), (346, 1.9), (347, 1.9)])))
def ico(name, sub, mats):
    me = portal._ico(name, sub)
    for x in mats: me.materials.append(x)
    return me
sun = obj("IO_sun", ico("IO_sun", 5, [sun_m]), col, unroot); sm = sun.modifiers.new("wob", "NODES"); sm.node_group = portal.wobble_tree("IO_sun_wob", [(91, .10), (300, .10), (303, .5), (320, .22), (346, .5)]); sun.visible_shadow = False
S = np.array([3.3 if f < 300 else 3.3-1.2*smooth((f-300)/5.) if f < 341 else 2.1+1.7*smooth((f-337)/7.)-3.1*smooth((f-344)/3.) if f < 347 else 0.0001 for f in FR])
for k in range(3): curve(sun, "scale", k, FR, S*(np.array([1+.5*smooth((f-300)/4)-.4*smooth((f-339)/5.) for f in FR]) if k != 2 else np.array([1-.45*smooth((f-300)/4)+.42*smooth((f-339)/5.) for f in FR])))
def light(name, typ, energy, color, loc, parent=unroot, **kw):
    l = bpy.data.lights.new("IO_"+name, typ); l.energy = energy if np.isscalar(energy) else 1.; l.color = color
    for a, v in kw.items(): setattr(l, a, v)
    o = obj("IO_"+name, l, col, parent, loc)
    if not np.isscalar(energy): curve(l, "energy", 0, [k[0] for k in energy], [k[1] for k in energy])
    return o
SUN0 = p0-m0[:, 2]*62+m0[:, 0]*-21+m0[:, 1]*20; SP = np.array([SUN0*(1-sm5((f-205)/75.)) for f in FR])
for k in range(3): curve(sun, "location", k, FR, SP[:, k])
P0 = 3.8e5; DUSK_SIGN = 1.
light("sunlight", "POINT", [(91, P0), (298, P0), (302, P0*1.7), (306, P0*.75), (338, P0*.40), (344, P0*.30), (353, P0*.34), (366, P0*.38), (384, P0*.36), (421, P0*.32)], (1., .50, .17), (0, 0, 0), shadow_soft_size=3.6)
for k in range(3): curve(bpy.data.objects['IO_sunlight'], 'location', k, FR, SP[:, k])
# in the middle of the ball the light falls off more gently than in nature, so the clock teeth and tower tips next to it are not burnt out while the far walls stay lit
sl = bpy.data.objects["IO_sunlight"].data; sl.use_nodes = True; g_ = NT(sl.node_tree); em = [n for n in sl.node_tree.nodes if n.type == "EMISSION"][0]; fo = g_.N("ShaderNodeLightFalloff", {"Strength": 1.}); g_.put(em.inputs[1], g_.m("ADD", g_.m("MULTIPLY", g_.m("SUBTRACT", 1., (k_ := g_.key("soft", [(91, 0.), (284, 0.), (300, 1.), (421, 1.)]))), fo.outputs["Quadratic"]), g_.m("MULTIPLY", k_, g_.m("ADD", g_.m("MULTIPLY", (n1_ := g_.key("near", [(91, .35), (322, .35), (341, .05), (421, .05)])), g_.m("DIVIDE", fo.outputs["Linear"], 125.)), g_.m("MULTIPLY", g_.m("SUBTRACT", 1., n1_), g_.m("DIVIDE", fo.outputs["Constant"], 15625.))))))
# small gold drops circling the sun-drop
bg = random.Random(21); bmt = M.emit("sunbeads", (1., .34, .04), 2.2, False)
for n_ in range(3):
    e_ = obj("IO_sunring_%d" % n_, None, col, unroot); e_.rotation_mode = "XYZ"; ax_ = (bg.uniform(-.9, .9), bg.uniform(-.9, .9)); [curve(e_, "location", k, FR, SP[:, k]) for k in range(3)]; curve(e_, "rotation_euler", 0, [85], [ax_[0]]); curve(e_, "rotation_euler", 1, [85], [ax_[1]]); curve(e_, "rotation_euler", 2, FR, (FR-91)*(.045+.02*n_)*(1 if n_ != 1 else -1)); [curve(e_, "scale", k, FR, np.maximum(S/3.3, .0001)) for k in range(3)]
    m = MB()
    for k in range(16): a_, rr_, q_ = 2*pi*k/16+bg.uniform(-.15, .15), 4.6+n_*1.1+bg.uniform(-.5, .9), bg.uniform(.10, .34); m.lathe([(0, -q_)]+[(q_*math.cos(b_), q_*math.sin(b_)) for b_ in np.linspace(-1.2, 1.2, 6)]+[(0, q_)], 10, 0, c=(rr_*math.cos(a_), rr_*math.sin(a_), bg.uniform(-.5, .5)))
    o_ = obj("IO_sunbeads_%d" % n_, m.mesh("IO_sunbeads_%d" % n_, [bmt]), col, e_); o_.visible_shadow = False
dusk = light("dusk", "POINT", [(91, 9e5), (336, 9.5e5), (346, 14e5), (380, 13e5), (402, 9.5e5)], (.08, .24, .85), (0, 0, 0), shadow_soft_size=34.); dusk.visible_glossy = True
for o_ in (dusk, bpy.data.objects['IO_sunlight']): o_.visible_transmission = False          # or the big soft light shows up as a flat white disc behind every piece of glass
# streets and water get the same light without its mirror image, or they turn white when we look straight down on them
flat = bpy.data.collections.new("IO_flat"); [flat.objects.link(o_) for o_ in col.all_objects if o_.name.startswith("IO_ground_") or o_.name == "IO_water"]
dusk2 = dusk.copy(); dusk2.name = "IO_dusk_flat"; col.objects.link(dusk2); dusk2.visible_glossy = False; dusk2.light_linking.receiver_collection = flat
rest = bpy.data.collections.new("IO_not_flat"); [rest.objects.link(o_) for o_ in flat.objects]; dusk.light_linking.receiver_collection = rest
for x_ in rest.collection_objects: x_.light_linking.link_state = "EXCLUDE"
s1 = bpy.data.objects["IO_sunlight"]; s2 = s1.copy(); s2.name = "IO_sunlight_flat"; col.objects.link(s2); s2.visible_glossy = False; s2.light_linking.receiver_collection = flat; s1.light_linking.receiver_collection = rest
dl = dusk.data; dl.color = (1, 1, 1); dl.use_nodes = True; nt = dl.node_tree; g_ = NT(nt); em = [n for n in nt.nodes if n.type == "EMISSION"][0]; I_ = g_.v("NORMALIZE", g_.N("ShaderNodeNewGeometry").outputs["Incoming"]); LC = [((1, .2, .1), (.02, .62, .85)), ((0, 0, 1), (.36, .14, 1.)), ((0, 0, -1), (.36, .14, 1.)), ((-.8, .5, .2), (.06, .55, .52)), ((-.5, -.75, .35), (.78, .20, .56)), ((.35, .85, .4), (.78, .20, .56)), ((.2, -.9, -.35), (.06, .55, .52)), ((-.3, .8, -.5), (.02, .62, .85)), ((.75, -.2, -.65), (.08, .26, 1.)), ((-.85, -.2, -.5), (.08, .26, 1.)), ((.55, -.55, .6), (.06, .55, .52)), ((-.45, .3, .8), (.08, .26, 1.))]
# the twelve soft colour lobes baked into one small packed map: a single lookup per light sample instead of some ninety nodes
W_, H_ = 128, 64; u_, v_ = np.meshgrid((np.arange(W_)+.5)/W_, (np.arange(H_)+.5)/H_); ph_, th_ = (.5-u_)*2*pi, (v_-.5)*pi; D_ = np.stack([np.cos(th_)*np.cos(ph_), np.cos(th_)*np.sin(ph_), np.sin(th_)], -1)
wt = np.stack([np.exp(7.*(D_ @ (unit(c_)*DUSK_SIGN)-1.)) for c_, _ in LC], -1); rgb = (wt @ np.array([k_ for _, k_ in LC]))/wt.sum(-1, keepdims=True)
im = bpy.data.images.new("IO_duskmap", W_, H_, float_buffer=True, alpha=False); im.colorspace_settings.name = "Non-Color"; im.pixels.foreach_set(np.concatenate([rgb, np.ones((H_, W_, 1))], -1).astype(np.float32).ravel()); im.update(); im.pack()
g_.put(em.inputs[0], g_.N("ShaderNodeTexEnvironment", {"Vector": I_}, image=im).outputs[0]); fo = g_.N("ShaderNodeLightFalloff", {"Strength": 1.}); g_.put(em.inputs[1], g_.m("ADD", (n2_ := g_.key("near", [(91, .22), (322, .22), (341, .02), (421, .02)])), g_.m("MULTIPLY", g_.m("SUBTRACT", 1., n2_), g_.m("DIVIDE", fo.outputs["Constant"], 15625.))))      # tower tips and clock teeth stand close to this 34 m wide light: do not burn them white
scene.world = bpy.data.worlds.new("IO_world"); scene.world.use_nodes = True; scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.004, .008, .02, 1)

# rings of light where the drops land, and the great ring that runs round the ball after the slam: thrown by one tiny lamp in the middle, so they lie on every roof, wall and street by themselves
rl = light("ringlight", "POINT", [(91, 0.), (341, 0.), (342, 1.6e6), (421, 1.6e6)], (1., .36, .06), tuple(C.AX*8.), shadow_soft_size=.12); rl.visible_glossy = False; rl.visible_transmission = False; l_ = rl.data; l_.use_nodes = True; nt = l_.node_tree; em = [n for n in nt.nodes if n.type == "EMISSION"][0]; pn = portal.node
I_ = portal.vm(nt, "NORMALIZE", pn(nt, "ShaderNodeNewGeometry").outputs["Incoming"]); fr_ = portal.keyed(nt, "fr", [(330, 330), (430, 430)], "LINEAR"); vo = pn(nt, "ShaderNodeTexVoronoi", {"Vector": portal.vm(nt, "ADD", portal.vm(nt, "SCALE", I_, 8.), (3.1, 7.7, 1.9)), "Scale": 1., "Randomness": .85}, voronoi_dimensions="3D", feature="F1"); D_ = portal.out(vo, "Distance"); q_ = portal.xyz(nt, vo.outputs["Color"])
age = (fr_-(351.+q_[0]*34.))/15.; on_ = age.gt(0.)*(1-age.gt(1.)); a_ = age.max(0.).min(1.); rr_ = a_.sqrt()*(.44+q_[1]*.16); band = lambda r, w: 1-(D_-r).abs().step(w*.55, w)
rings = (band(rr_, .046)+band(rr_-.12, .026)*.6)*on_*(1-a_)**.7*11
ang = portal.vm(nt, "DOT_PRODUCT", I_, tuple(C.AX), o=1)._m("ARCCOSINE"); w_ = (fr_-float(C.SLAM)).max(0.); bw = lambda o, w: 1-(ang-w_*.062+o).abs().step(w*.6, w); great = (bw(0., .034)*1.3+bw(.075, .014)*.8+bw(.115, .008)*.6)*w_.gt(.5)*(1-(w_/34.).min(1.))*(w_/9.).min(1.)*9
an2 = portal.vm(nt, "DOT_PRODUCT", I_, tuple(C.look(350)), o=1)._m("ARCCOSINE"); w2_ = (fr_-341.)*.19; dd_ = w2_-an2; front = dd_.step(0., .02)*(dd_*-1.9).exp()*(1-((fr_-346.)/22.).max(0.).min(1.))*3.7
fo = pn(nt, "ShaderNodeLightFalloff", {"Strength": 1.}); nt.links.new(((rings+great+front)*(portal.out(fo, "Constant")/15625.)).s, em.inputs[1])

# the great clock throws its own warm light on to the square round it while we look at it through the hole in the water
for sg in (1, -1):
    cl_ = light("clocklight%d" % sg, "POINT", [(91, 1.6e5), (145, 1.6e5), (172, 0.)], (1., .50, .15), tuple(np.array((0, 0, 73.))+sg*22.*np.array((math.cos(C.PHI_C), math.sin(C.PHI_C), 0.))), shadow_soft_size=2.5); cl_.visible_glossy = False; cl_.visible_transmission = False
    cl_.data.use_nodes = True; nt = cl_.data.node_tree; em = [n for n in nt.nodes if n.type == "EMISSION"][0]; fo = pn(nt, "ShaderNodeLightFalloff", {"Strength": 1.}); nt.links.new((portal.out(fo, "Linear")/50.).s, em.inputs[1])
# moonlight from three sides, none of them the middle: without it every house wall lies edge-on to the light and stays a brown shadow
for i, (d_, c_) in enumerate((((.55, .62, .56), (.16, .34, 1.)), ((-.80, .10, -.59), (.12, .40, 1.)), ((.28, -.85, .44), (.26, .28, 1.)))):
    mo = light("moon%d" % i, "POINT", 4.6e5, c_, tuple(np.array(d_)*62), shadow_soft_size=5.); mo.visible_glossy = False; mo.visible_transmission = False; mo.data.use_nodes = True; nt = mo.data.node_tree; em = [n for n in nt.nodes if n.type == "EMISSION"][0]; fo = pn(nt, "ShaderNodeLightFalloff", {"Strength": 1.}); nt.links.new((portal.out(fo, "Constant")/15625.).s, em.inputs[1])

# lantern garlands down the two bell towers we fall between at 185-205: their stone was the darkest thing in that second
gm_ = MB(); g = random.Random(44)
for k in range(4):
    Mz = rz(k*pi/2)
    for x_ in (-3.05, 0., 3.05):
        top_ = 25.5-(0 if x_ else 1.2); gm_.tube([tuple(Mz @ np.array((x_, -5.35 if x_ else -4.35, z))) for z in (top_+.6, top_*.5, 4.6)], .022, 5, 1)
        for z in np.arange(5.2, top_, 1.75): paper_ball(gm_, Mz @ np.array((x_+g.uniform(-.05, .05), -5.38 if x_ else -4.4, z+g.uniform(-.15, .15))), g.uniform(.27, .40))
garl = gm_.mesh("IO_garland", PM); gl_l = bpy.data.lights.new("IO_garlandlight", "POINT"); gl_l.energy = 900.; gl_l.color = (1., .46, .14); gl_l.shadow_soft_size = .5
for n_, (p_, s_, H_, y_) in enumerate([x for x in SPIRES if x[1] in (104, 85, 75)]):
    p, m3 = frame_at(p_, s_, 0, y_); e_ = obj("IO_garland_%d" % n_, garl, col, unroot, M=mat4(p, m3[:, 0], m3[:, 1], m3[:, 2]))
    for k in range(4):
        for z in (7., 15., 23.): v_ = rz(k*pi/2) @ np.array((0., -8., z)); o_ = obj("IO_garlandlight_%d_%d_%d" % (n_, k, z), gl_l, col, unroot, tuple(p+m3 @ v_)); o_.visible_glossy = False

lp = []
for u_ in np.arange(-14, 118, 9.5):
    for sg in (1, -1): lp.append((sph(C.PHI_AV+(u_+(4.7 if sg > 0 else 0))/R, sg*(T.CANAL_W+1.2), 3.6)[0], (1., .42, .12)))
for s_ in np.arange(16, 120, 11.):
    for sg in (1, -1): lp.append((sph(C.PHI_AV+sg*T.dphi(3.9, s_+(5.5 if sg > 0 else 0)), s_+(5.5 if sg > 0 else 0), 6.4)[0], (1., .40, .11) if int(s_) % 3 else (1., .20, .16)))
for u_ in np.arange(-70, 71, 14.):
    for sg in (1, -1): lp.append((sph(C.PHI_E+u_/R, sg*(T.CANAL_W+1.2), 3.8)[0], (1., .42, .12)))
for sg in (1, -1): lp.append((sph(C.PHI_AV+33/R, sg*2.7, 4.5)[0], (1., .42, .12)))
ld = {}
for k, (p_, c_) in enumerate(lp):
    if c_ not in ld: l = bpy.data.lights.new("IO_lamp%d" % len(ld), "POINT"); l.energy = 750.; l.color = c_; l.shadow_soft_size = .22; ld[c_] = l
    o_ = obj("IO_lamp_%03d" % k, ld[c_], col, unroot, tuple(p_)); o_.visible_glossy = False

RAINT = 24.          # frames a drop needs from the middle to the wall
# ================================================================= rain: falls outward from the centre, lands on every wall at once
# the sun-drop bursts into a round shell of big clear drops, each with the gold sun in it; the shell swells past the lens and every drop falls on to a wall. No lines
g = np.random.default_rng(4); N = 330; k_ = np.arange(N)+.5; ph_ = pi*(1+5**.5)*k_; cz_ = 1-2*k_/N; d = np.stack([np.sqrt(1-cz_**2)*np.cos(ph_), np.sqrt(1-cz_**2)*np.sin(ph_), cz_], 1)+g.normal(size=(N, 3))*.045; d /= np.linalg.norm(d, axis=1)[:, None]; t0 = g.normal(-2.5, .35, N); sz = g.uniform(.62, 1.25, N)
N2 = 130; d2 = g.normal(size=(N2, 3))*.62+C.AX+C.TAN*.45; d2 /= np.linalg.norm(d2, axis=1)[:, None]; d = np.vstack([d, d2]); t0 = np.concatenate([t0, g.uniform(1.5, 9., N2)]); sz = np.concatenate([sz, g.uniform(.5, .95, N2)]); N += N2
# no drop may flash past the lens: whoever would grow wider than a third of the picture in any frame (or half frame) is left out, so we fly through a gap in the shell
def drop_px(f):
    p_, M_, l_ = C.cam([f]); u_ = np.clip((f-C.POP-t0)/RAINT, 0, 1.); r_ = 3.1+u_**2.2*(R-3.1); c_ = (d*r_[:, None]-p_[0]) @ M_[0]; z_ = -c_[:, 2]; ds = np.linalg.norm(c_, axis=1); fx = l_[0]/36*1350; w_ = sz*np.minimum(r_*.118, 1.4)*np.where(u_ < 1, 1, 0)
    a_ = c_[:, :2]/np.maximum(z_, .3)[:, None]*fx; px = w_/np.maximum(z_, .3)*fx; return np.where(ds < w_*1.5+1.2, 9999, np.where((z_ > .3) & (abs(a_[:, 0])-px < 560) & (abs(a_[:, 1])-px < 700), px, 0))
big_ = np.max([drop_px(f) for f in np.arange(344, 385, .5)], axis=0); keep_ = big_ < 170; print("SHELL kept", int(keep_.sum()), "of", N, "biggest radius px", round(float(big_[keep_].max()))); d, t0, sz = d[keep_], t0[keep_], sz[keep_]; N = len(d)
import io_drops as DR; importlib.reload(DR); lib_r = bpy.data.collections.new("IO_rainkinds")
for k, m_ in enumerate(DR.mats(True)): me = portal._ico("IO_raindrop_%d" % k, 4); me.materials.append(m_); me.shade_smooth(); lib_r.objects.link(bpy.data.objects.new("IO_raindrop_%d" % k, me))
me = bpy.data.meshes.new("IO_rain"); me.from_pydata([tuple(x) for x in d], [], []); me.attributes.new("t0", "FLOAT", "POINT").data.foreach_set("value", t0); me.attributes.new("sz", "FLOAT", "POINT").data.foreach_set("value", sz); rain = obj("IO_rain", me, col, unroot); rain.visible_shadow = False
G, t, gi, go = gn("rain"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; age = t.m("SUBTRACT", t.m("SUBTRACT", f, float(C.POP)), attr(t, "t0")); u = t.m("DIVIDE", age, float(RAINT)); up_ = t.m("MAXIMUM", u, 0.); rad = t.m("ADD", 3.1, t.m("MULTIPLY", t.m("POWER", up_, 2.2), R-3.1)); pos = t.N("GeometryNodeInputPosition").outputs[0]
sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": t.v("SCALE", pos, scale=rad)}); sel = t.N("FunctionNodeBooleanMath", {0: t.N("FunctionNodeCompare", {0: u, 1: 0.}, data_type="FLOAT", operation="GREATER_THAN").outputs[0], 1: t.N("FunctionNodeCompare", {0: u, 1: 1.}, data_type="FLOAT", operation="LESS_THAN").outputs[0]}, operation="AND").outputs[0]
al = t.N("FunctionNodeAlignEulerToVector", {"Vector": pos}, axis="Z").outputs[0]; ci = t.N("GeometryNodeCollectionInfo", {0: lib_r, 1: True, 2: True})
w = t.m("MULTIPLY", t.m("MULTIPLY", attr(t, "sz"), t.m("MINIMUM", t.m("MULTIPLY", rad, .118), 1.4)), t.ramp(u, .0, .05, .2, 1.))      # radius in metres
i = t.N("GeometryNodeInstanceOnPoints", {"Points": sp.outputs[0], "Selection": sel, "Instance": ci.outputs[0], "Pick Instance": True, "Rotation": al, "Scale": t.vec(w, w, t.m("MULTIPLY", w, t.ramp(u, .15, .8, 1., 1.5)))}); t.put(go, i.outputs[0]); rain.modifiers.new("rain", "NODES").node_group = G
# the shape and water of the small sparks
rm = bpy.data.materials.new("IO_spark"); rm.use_nodes = True; nt = rm.node_tree; nt.nodes.clear(); fc = portal.out(portal.node(nt, "ShaderNodeLayerWeight", {0: .5}), "Facing"); gN = portal.node(nt, "ShaderNodeNewGeometry").outputs["Normal"]
nc = portal.vm(nt, "NORMALIZE", portal.out(portal.node(nt, "ShaderNodeVectorTransform", {0: gN}, vector_type="NORMAL", convert_from="WORLD", convert_to="CAMERA"))); lit = portal.vm(nt, "DOT_PRODUCT", nc, (-.62, .78, 0.), o=1).step(.25, .85, .06, 1.); zz = portal.xyz(nt, portal.node(nt, "ShaderNodeTexCoord").outputs["Object"])[2]
# clear water: the town shows through, only the edge towards the light is bright, brighter still in the round head
gl_ = portal.node(nt, "ShaderNodeBsdfRefraction", {"Color": (.96, .98, 1., 1), "Roughness": 0., "IOR": 1.16}); em_ = portal.node(nt, "ShaderNodeEmission", {0: (1., .55, .17, 1), 1: fc.step(.45, .80)*lit*zz.step(-.5, .5, .9, 4.2)}); ad = portal.node(nt, "ShaderNodeAddShader"); nt.links.new(gl_.outputs[0], ad.inputs[0]); nt.links.new(em_.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], portal.node(nt, "ShaderNodeOutputMaterial").inputs[0]); rm.cycles.emission_sampling = "NONE"
m = MB(); m.lathe([(0, -.5), (.10, -.36), (.26, -.05), (.44, .28), (.50, .44), (.38, .55), (.18, .605), (0, .62)], 10, 0); drop_o = obj("IO_dropshape", m.mesh("IO_dropshape", [rm]), lib)
# the big ones: glass drops that burst out with the light, hang round the lens while we fly through the middle (the town upside down in every one of them), then fall ahead of us and hit the town at the slam
g = np.random.default_rng(52); import io_drops as DR; importlib.reload(DR); bms = []
for bm_ in DR.mats(): bme = portal._ico("IO_bigdrop", 5); bme.materials.append(bm_); bme.shade_smooth(); bms.append(bme)
FW = unit(C.AX*math.cos(.7)+C.TAN*math.sin(.7)); RT = np.array((0, 0, 1.)); UPV = np.cross(RT, FW); fb = np.arange(344, 389); nb = 0
for k in range(400):
    r_ = float(g.choice((1.1, 1.4, 1.7))); fw_ = g.uniform(4., 27.); a_ = g.uniform(0, 2*pi); lat = (r_+2.3)+g.uniform(0, 1)**.8*(fw_*.85+2.)
    if k < 8: r_ = (2.1, 1.6, 2.0, 1.5, 2.4, 1.6, 2.2, 1.5)[k]; fw_ = (8., 6.5, 10., 8.5, 13., 7., 16., 11.)[k]; a_ = (.5, 2.4, 4.0, 5.4, 3.1, 1.5, 4.8, .1)[k]; lat = r_+2.5+.12*fw_          # six heroes big enough to read the town in them
    o_ = FW*fw_+(RT*math.cos(a_)+UPV*math.sin(a_))*lat; tt = fb-353.; dr = -FW[None]*(.50*tt)[:, None]+(o_/np.linalg.norm(o_))[None]*(.05*tt)[:, None]; fall_ = np.maximum(0, fb-361-g.uniform(0, 3))[:, None]**2*.19*unit(C.AX+o_*.012)[None]
    tg = CP[fb-91]+o_+dr+fall_; s_k = np.array([sm5(min(1, max(0, (x-344.2)/7.5))) for x in fb])[:, None]; Pk = tg*s_k; dist_ = np.linalg.norm(Pk-CP[fb-91], axis=1)
    if dist_.min() < r_+2.2: continue
    rr2 = np.linalg.norm(Pk, axis=1); sk = r_*np.minimum(1, s_k[:, 0]*1.6+.12)*(rr2 < 121); o2 = obj("IO_big_%02d" % nb, bms[nb % len(bms)], col, unroot); o2.visible_shadow = False; [curve(o2, "location", q, fb, Pk[:, q]) for q in range(3)]; wob = .10*np.exp(-np.maximum(0, fb-346)*.10)*np.sin((fb-346)*1.1+k)
    [curve(o2, "scale", q, fb, np.maximum(sk*(1+(wob if q == 2 else -wob*.5)), .0001)) for q in range(3)]; [curve(o2, h_, 0, [85, 343, 344, 388, 389], [1, 1, 0, 0, 1], "CONSTANT") for h_ in ("hide_render", "hide_viewport")]; nb += 1
    if nb >= 10: break
print("BIGDROPS", nb)

# ================================================================= lantern koi: swim through the air along the canal ride
import io_koi as KO; importlib.reload(KO)
import io_airboat as AB; importlib.reload(AB); AB.add(FR, col, unroot, bms_boat[0], PM[IRON], PM[GOLD], BULB, curve, obj, Matrix)
for k_, o_ in enumerate(BO): MK.cargo(o_, int(o_.data.name[8]), col)
MK.cargo(bpy.data.objects["IO_airboat_hull"], 0, col, lambda o_: [curve(o_, h_, 0, [85, 145, 146, 186, 187], [1, 1, 0, 0, 1], "CONSTANT") for h_ in ("hide_render", "hide_viewport")])
koi_ = KO.school(FR, col, unroot, [KO.koi_mat(), KO.fin_mat(), M.metal("koieye", (.01, .01, .012), .08, .0), PM[GOLD]], curve, Matrix); print("KOI", len(koi_))

# ================================================================= sky lanterns: drift up from the streets to the middle, the burst blows them back
def lan_r(r0, f): age = np.maximum(0., f-(C.POP+r0/6.6)); return r0-.075*(f-91)+15.*(1-np.exp(-age*.11))
g = np.random.default_rng(77); LN = []                            # (direction, r0)
for k in range(620): v_ = unit(g.normal(size=3)); LN.append((v_, 118*g.uniform(.17, .93)**(1/3.)))
for f0_, f1_, n_, a_, b_ in ((150, 190, 34, 4.5, 16.), (290, 312, 26, 6., 18.)):      # some right beside the flight path
    for k in range(n_):
        f_ = g.uniform(f0_, f1_); p_ = CP[int(f_)+int(g.uniform(2, 9))-91]; q_ = p_+unit(g.normal(size=3))*g.uniform(a_, b_); rt = float(np.linalg.norm(q_)); r0 = rt
        for _ in range(12): r0 = rt-(float(lan_r(r0, f_))-r0)
        LN.append((q_/rt, r0))
ff = np.arange(91, 421); keep = []
fj = np.arange(376, 421); CB = np.array([C.blob(x) for x in fj])-CP[fj-91]; DB = np.linalg.norm(CB, axis=1); VB = CB/DB[:, None]          # never between the lens and the exit drop: the join must stay clean
for v_, r0 in LN:
    P_ = v_[None]*lan_r(r0, ff)[:, None]; near = float(np.min(np.linalg.norm(P_-CP, axis=1))); s_ = R*math.asin(np.clip(v_[2], -1, 1))
    pole = np.linalg.norm(P_[:, :2], axis=1).min() < 9.5 or (abs(v_ @ C.AX) < .5 and lan_r(r0, 330.) < 66)      # leave room for the two clocks
    rel = P_[fj-91]-CP[fj-91]; al_ = np.sum(rel*VB, 1); la_ = np.linalg.norm(rel-al_[:, None]*VB, axis=1)
    if np.any((al_ > 0) & (al_ < DB+C.BLOB_R) & (la_ < C.BLOB_R*np.clip(al_/DB, 0, 1)*1.25+2.)): continue
    op = np.arange(91, 161)-91; hide = False                       # not in front of the sun-drop or the great clock while we look at them
    for tg, deg in ((SP[op+6], 6.5), (np.tile((0., 0., 75.), (len(op), 1)), 10.)):
        a1 = tg-CP[op]; b1 = P_[op]-CP[op]; ca = np.sum(a1*b1, 1)/np.linalg.norm(a1, axis=1)/np.linalg.norm(b1, axis=1); hide |= bool(np.any((ca > math.cos(math.radians(deg))) & (np.linalg.norm(b1, axis=1) < np.linalg.norm(a1, axis=1))))
    if hide: continue
    if near > 3.0 and r0 < 119 and lan_r(r0, 420.) < 121 and not pole: keep.append((v_, r0))
me = bpy.data.meshes.new("IO_skylan"); me.from_pydata([tuple(v_) for v_, _ in keep], [], []); me.attributes.new("r0", "FLOAT", "POINT").data.foreach_set("value", [r0 for _, r0 in keep]); me.attributes.new("ph", "FLOAT", "POINT").data.foreach_set("value", g.uniform(0, 6.28, len(keep))); sky = obj("IO_skylan", me, col, unroot)
sm_ = PM[PAPER].copy(); sm_.name = "IO_skypaper"; g_ = NT(sm_.node_tree); em = [n for n in sm_.node_tree.nodes if n.type == "EMISSION"][0]; cr = [n for n in sm_.node_tree.nodes if n.type == "VALTORGB" and n.color_ramp.interpolation == "CONSTANT"][0]
for e_, c_ in zip(cr.color_ramp.elements, ((1., .20, .012), (1., .30, .03), (1., .11, .010), (.95, .05, .05), (1., .24, .02), (.75, .05, .30), (.10, .16, .95))): e_.color = (*c_, 1)
for n_ in [x for x in sm_.node_tree.nodes if x.type == "GROUP" and x.node_tree and x.node_tree.name == "IO_glow"]:
    v_ = sm_.node_tree.nodes.new("ShaderNodeValue"); v_.outputs[0].default_value = .50; [sm_.node_tree.links.new(v_.outputs[0], l.to_socket) for l in list(n_.outputs[0].links)]
vv = g_.xyz(g_.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0])[1]; old = em.inputs[1].links[0].from_socket; g_.put(em.inputs[1], g_.m("MULTIPLY", old, g_.ramp(vv, .42, .70, .95, .60)))      # the flame lights the paper from below
uu2, vv2, _ = g_.xyz(g_.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]); fc2 = g_.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; oc2 = g_.N("ShaderNodeTexCoord").outputs["Object"]; fib = g_.ramp(g_.noise(g_.v("MULTIPLY", oc2, (9., 9., 3.)), 1.6, 6., .7), .3, .7, .62, 1.15); seam = g_.ramp(g_.m("PINGPONG", g_.m("MULTIPLY", uu2, 8.), .5), .015, .07, .35, 1.)
core = g_.ramp(fc2, .05, .75, 1., 0.); cs = em.inputs[0].links[0].from_socket; g_.put(em.inputs[0], g_.mix(g_.m("MULTIPLY", core, .55), cs, (1., .46, .07, 1))); o3 = em.inputs[1].links[0].from_socket; g_.put(em.inputs[1], g_.m("MULTIPLY", g_.m("MULTIPLY", o3, g_.m("MULTIPLY", fib, seam)), g_.m("ADD", .55, g_.m("MULTIPLY", core, .95))))
MK.dress_paper(PM[PAPER]); SPM = list(PM); SPM[PAPER] = sm_; slo = obj("IO_skylan_0", sky_lantern("IO_skylan_0", SPM), lib)
G, t, gi, go = gn("skylan"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; r0_ = attr(t, "r0"); ph = attr(t, "ph"); pos = t.N("GeometryNodeInputPosition").outputs[0]; age = t.m("MAXIMUM", t.m("SUBTRACT", f, t.m("ADD", float(C.POP), t.m("DIVIDE", r0_, 6.6))), 0.)
rad = t.m("ADD", t.m("SUBTRACT", r0_, t.m("MULTIPLY", .075, t.m("SUBTRACT", f, 91.))), t.m("MULTIPLY", 15., t.m("SUBTRACT", 1., t.m("EXPONENT", t.m("MULTIPLY", age, -.11))))); w1_ = t.m("SINE", t.m("ADD", t.m("MULTIPLY", f, .055), ph)); w2_ = t.m("SINE", t.m("ADD", t.m("MULTIPLY", f, .041), t.m("MULTIPLY", ph, 2.3)))
sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": t.v("SCALE", pos, scale=rad), "Offset": t.vec(t.m("MULTIPLY", w1_, .35), t.m("MULTIPLY", w2_, .35), 0.)}); al = t.N("FunctionNodeAlignEulerToVector", {"Vector": t.v("ADD", t.v("SCALE", pos, scale=-1.), t.vec(t.m("MULTIPLY", w2_, .10), t.m("MULTIPLY", w1_, .10), 0.))}, axis="Z").outputs[0]
sz_ = t.m("MULTIPLY", t.m("ADD", .75, t.m("MULTIPLY", t.m("FRACT", t.m("MULTIPLY", ph, 3.7)), .75)), t.ramp(t.m("SUBTRACT", f, t.m("ADD", C.POP-2., t.m("DIVIDE", r0_, 15.))), 0., 4., 1., 0.)); i = t.N("GeometryNodeInstanceOnPoints", {"Points": sp.outputs[0], "Instance": t.N("GeometryNodeObjectInfo", {0: slo}).outputs["Geometry"], "Rotation": al, "Scale": t.vec(sz_, sz_, sz_)}); t.put(go, i.outputs[0]); sky.modifiers.new("skylan", "NODES").node_group = G; print("SKYLAN", len(keep))

# landings: crowns on the canal and streets near the last act, on roofs everywhere
g = random.Random(31); rec = []; wm_ = WA.water_mat("splashwater", glow=2.2)
for k in range(170):
    p_ = C.PHI_E+g.gauss(0, .55); s_ = g.uniform(-6., 6.); p, up, ea, no = sph(p_, s_, -1.2); rec.append((p, up, g.uniform(.9, 2.1), C.LAND+g.uniform(-1.5, 14)**1.0))
for k in range(620):
    n_ = np.array([g.gauss(0, 1) for _ in range(3)]); n_ = unit(n_-C.AX*0+C.AX*.6); s_ = R*math.asin(n_[2]); p_ = math.atan2(n_[1], n_[0]); p, up, ea, no = sph(p_, s_, .1); rec.append((p, up, g.uniform(.7, 2.0), C.LAND+g.uniform(-1.5, 11)))
for k in range(420):
    h = g.choice(H); p, up, ea, no = sph(h["phi"]+g.uniform(-2, 2)/R, h["s"]+g.uniform(-2, 2), T.LIB[h["v"]]["height"]*.80*h["scl"]); rec.append((p, up, g.uniform(.6, 1.6), C.LAND+g.uniform(-2.5, 9)))
WA.splashes(rec, unroot, col, lib, wm_, wave=wave_nodes)
p, m3 = frame_at(C.PHI_E, 0, -1.2, 0.); WA.leap(unroot, col, WA.water_mat("leapwater", glow=.5), mat4(p, m3[:, 0], m3[:, 1], m3[:, 2]), 371, 400, 19., birth=C.birth, heave=C.heave)

g = np.random.default_rng(12); N = 1500; t0 = np.sort(C.MESH-1+(C.POP-C.MESH+1)*g.random(N)**.8); E_ = np.array((-math.sin(C.PHI_C), math.cos(C.PHI_C), 0.)); sg = np.where(g.random(N) < .72, HOT_SIGN, -HOT_SIGN); v = E_[None]*(sg*g.uniform(.5, 2.3, N))[:, None]+g.normal(size=(N, 3))*.42; p0_ = g.normal(size=(N, 3))*1.0
me = bpy.data.meshes.new("IO_sparks"); me.from_pydata([tuple(x) for x in p0_], [], []); me.attributes.new("vel", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.ravel()); me.attributes.new("t0", "FLOAT", "POINT").data.foreach_set("value", t0); me.attributes.new("sz", "FLOAT", "POINT").data.foreach_set("value", g.uniform(.4, 1.25, N)); sparks = obj("IO_sparks", me, col, unroot)
G, t, gi, go = gn("sparks"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; age = t.m("SUBTRACT", f, attr(t, "t0")); u = t.m("DIVIDE", age, 26.); ve = attr(t, "vel", "FLOAT_VECTOR"); pos = t.v("ADD", t.N("GeometryNodeInputPosition").outputs[0], t.v("SCALE", ve, scale=t.m("SUBTRACT", age, t.m("MULTIPLY", t.m("MULTIPLY", age, age), .012))))
sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": pos}); sel = t.N("FunctionNodeBooleanMath", {0: t.N("FunctionNodeCompare", {0: u, 1: 0.}, data_type="FLOAT", operation="GREATER_THAN").outputs[0], 1: t.N("FunctionNodeCompare", {0: u, 1: 1.}, data_type="FLOAT", operation="LESS_THAN").outputs[0]}, operation="AND").outputs[0]; al = t.N("FunctionNodeAlignRotationToVector", {"Vector": ve}, axis="Z").outputs[0]; k_ = t.m("MULTIPLY", t.m("MULTIPLY", attr(t, "sz"), t.ramp(u, 1., .3, 0., 1.)), t.ramp(f, 343., 349., 1., 0.)); w = t.m("MULTIPLY", k_, .15); i = t.N("GeometryNodeInstanceOnPoints", {"Points": sp.outputs[0], "Selection": sel, "Instance": t.N("GeometryNodeObjectInfo", {0: bpy.data.objects["IO_dropshape"]}).outputs["Geometry"], "Rotation": al, "Scale": t.vec(w, w, t.m("MULTIPLY", k_, t.m("ADD", .35, t.m("MINIMUM", t.m("MULTIPLY", t.v("LENGTH", ve), .85), .55))))}); t.put(go, i.outputs[0]); sparks.modifiers.new("sparks", "NODES").node_group = G

# ================================================================= camera, portals
cd = bpy.data.cameras.new("IO_cam"); cam = obj("IO_cam", cd, col); cd.sensor_width = 36; cd.sensor_fit = "AUTO"; cd.clip_start = .03; cd.clip_end = 600; scene.camera = cam; cam.rotation_mode = "QUATERNION"
P, Ms, Ls = C.cam(FR); Q = [Matrix(m_.tolist()).to_quaternion() for m_ in Ms]
for i in range(1, len(Q)):
    if Q[i].dot(Q[i-1]) < 0: Q[i] = -Q[i]
Q = np.array([tuple(q_) for q_ in Q])
for k in range(3): curve(cam, "location", k, FR, P[:, k])
for k in range(4): curve(cam, "rotation_quaternion", k, FR, Q[:, k])
curve(cd, "lens", 0, FR, Ls)
ec = bpy.data.cameras.new("IO_eyecam"); eo = obj("IO_eyecam", ec, col); ec.sensor_width = 36; ec.sensor_fit = "HORIZONTAL"; D_ = 330.; ec.lens = 18/math.tan(math.asin(R*1.075/D_)); ec.clip_start = D_-46; ec.clip_end = 900
vx = unit(C.AX+np.array((0, 0, -.16))); eo.matrix_world = Matrix(np.vstack([np.column_stack([C.basis(vx, (0, 0, 1.)), -vx*D_]), (0, 0, 0, 1)]).tolist())
pcol = coll("portal"); drop = portal.add_exit(C.X2, tuple(C.BLOB_C0), C.BLOB_R, cam, collection=pcol); portal.add_burst(cam, C.X, scale=.2, collection=pcol)
# the water opens twice as fast as the shared default and ripples less, so second 4 shows the clock through a clean hole (only in this file, director's OK 10:23)
sk_ = next(o_ for o_ in pcol.objects if o_.name.startswith("PORTAL_skin_")).modifiers["skin"].node_group; NEW = {"hole": [(C.X-4, .0), (C.X-3, .06), (C.X-1, .42), (C.X+1, 1.05), (C.X+4, 1.9), (C.X+7, 2.4)], "ripple": [(C.X-9, 0.), (C.X-4, .55), (C.X+3, .35), (C.X+8, .1)]}; nk_ = 0
for fc_ in [q_ for l_ in sk_.animation_data.action.layers for st_ in l_.strips for cb_ in st_.channelbags for q_ in cb_.fcurves]:
    for n_, ks_ in NEW.items():
        if 'nodes["%s"]' % n_ in fc_.data_path:
            assert [round(k_.co[0]) for k_ in fc_.keyframe_points] == [k_[0] for k_ in ks_], fc_.data_path
            for k_, (f_, v_) in zip(fc_.keyframe_points, ks_): k_.co = (f_, v_)
            fc_.update(); nk_ += 1
assert nk_ == 2, "skin keys not found"; print("SKIN keys", nk_)
BL = np.array([C.blob(f) for f in FR])
# the drop is born out of the canal: a bulge at 357, a ball on a neck, one overshoot and one wobble; from 376 on it hangs exactly where the contract wants it
RB = np.array([C.birth(f) for f in FR]); rh_ = unit(C.BLOB_C0)
for i_, f in enumerate(FR):
    if f < 376: BL[i_] = rh_*(R-(RB[i_, 0]-1.2))
for k in range(3): curve(drop, 'location', k, FR, BL[:, k]); curve(drop, 'scale', k, FR, C.BLOB_R*RB[:, 1])
G, t, gi, go = gn("dropstretch"); pos = t.N("GeometryNodeInputPosition").outputs[0]; k_ = t.key("stretch", [(int(f), float(q_[2])) for f, q_ in zip(FR, RB) if 350 <= f <= 380]); al_ = t.v("SCALE", tuple(rh_), scale=t.v("DOT_PRODUCT", pos, tuple(rh_))); sq_ = t.m("INVERSE_SQRT", k_)
sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": t.v("ADD", t.v("SCALE", al_, scale=k_), t.v("SCALE", t.v("SUBTRACT", pos, al_), scale=sq_))}); sw = t.N("GeometryNodeSwitch", {0: t.m("GREATER_THAN", t.N("GeometryNodeInputSceneTime").outputs["Frame"], 375.5)}, input_type="GEOMETRY"); t.nt.links.new(sp.outputs[0], [x for x in sw.inputs if x.name == "False"][0]); t.nt.links.new(gi, [x for x in sw.inputs if x.name == "True"][0]); t.put(go, sw.outputs[0]); drop.modifiers.new("birth", "NODES").node_group = G
for f, h in ((90, True), (356, True), (357, False)): drop.hide_render = h; drop.keyframe_insert("hide_render", frame=f)
look.base(scene, "insideout"); tris = sum(len(o.data.polygons) for o in col.objects if o.type == "MESH")
if __name__ == "__main__" and "--nosave" not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, os.environ.get("IO_OUT", "insideout.blend")), compress=False)
print("BUILD OK %.1fs, %d strings, own polys %d" % (time.time()-T0, ns, tris), flush=True)
