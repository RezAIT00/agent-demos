"""builds publish/LIFE.blend (or -- --out path) from proto.blend + tracks.py. Collection LIFE. Also writes core/life_events.json.   -- [--out work/LIFE/test.blend] [--no-events]"""
import bpy, bmesh, sys, os, math, json, time, shutil, numpy as np
from mathutils import Matrix, Vector, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, R + "/core"]
import tracks as K, eye, layout as L
av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; OUT = os.path.join(R, av[av.index("--out") + 1] if "--out" in av else "publish/LIFE.blend"); t00 = time.time()
bpy.ops.wm.open_mainfile(filepath=HERE + "/proto.blend"); sc = bpy.context.scene; sc.render.fps = 30; sc.frame_start, sc.frame_end = 1, 1800; O = bpy.data.objects; PC = bpy.data.collections["PROTO"]
C = bpy.data.collections.new("LIFE"); sc.collection.children.link(C); GROUP = {}
def sub(n):
    if n not in GROUP: g = bpy.data.collections.new("LIFE_" + n); C.children.link(g); GROUP[n] = g
    return GROUP[n]
def new(n, data, g): o = bpy.data.objects.new("LIFE_" + n, data); sub(g).objects.link(o); return o
def quiet(o, cam_only=False):
    """tiny things: seen by the eye, no part in shadows or bounce light"""
    o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False; o.visible_transmission = False; o.visible_volume_scatter = False
# ---------- fast fcurves
def curves(o, path, F, vals, group=None, interp="LINEAR", eps=0):
    """keys o.path at frames F with vals (n,) or (n, k)"""
    vals = np.asarray(vals, float); vals = vals[:, None] if vals.ndim == 1 else vals; F = np.asarray(F, float); idb = o
    if not o.animation_data: o.animation_data_create()
    ad = o.animation_data
    if not ad.action: a = bpy.data.actions.new(o.name); ad.action = a; s = a.slots.new(id_type="OBJECT", name=o.name); ad.action_slot = s; a.layers.new("L").strips.new(type="KEYFRAME")
    a = ad.action; bag = a.layers[0].strips[0].channelbag(ad.action_slot, ensure=True); code = {"CONSTANT": 0, "LINEAR": 1}[interp]; scalar = vals.shape[1] == 1
    for j in range(vals.shape[1]):
        v = vals[:, j]; keep = np.ones(len(v), bool)
        if len(v) > 2:                                               # drop keys a straight line already gives
            flat = np.zeros(len(v), bool); flat[1:-1] = (np.abs(v[1:-1] - v[:-2]) <= eps) & (np.abs(v[2:] - v[1:-1]) <= eps); keep = ~flat
        f, q = F[keep], v[keep]; c = bag.fcurves.new(path, index=0 if scalar else j); c.keyframe_points.add(len(f)); c.keyframe_points.foreach_set("co", np.stack([f, q], 1).ravel()); c.keyframe_points.foreach_set("interpolation", np.full(len(f), code, np.int32)); c.update()
def quats(M):
    q = np.array([Matrix(m).to_quaternion()[:] for m in M])
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] = -q[i]
    return q
def track(o, F, pos, M=None): o.rotation_mode = "QUATERNION"; curves(o, "location", F, pos, eps=1e-6); M is None or curves(o, "rotation_quaternion", F, quats(M), eps=1e-6)
def show(o, spans):
    """visible only inside spans [(f0, f1)], frames"""
    k = [(-10, 1)]
    for a, b in sorted(spans): k += [(a, 0), (b, 1)]
    curves(o, "hide_render", [q[0] for q in k], [q[1] for q in k], interp="CONSTANT")
fr = lambda t: 1 + 30 * np.asarray(t, float)
def clone(src, n, g, **kw): s = O["LIFE_" + src]; o = s.copy(); o.name = "LIFE_" + n; o.animation_data_clear(); sub(g).objects.link(o); return o
def rig_clone(kind, n):
    a = clone(kind + "_rig", n + "_rig", "birds"); m = clone(kind, n, "birds"); m.parent = a; m.modifiers[0].object = a
    for b in a.pose.bones: b.rotation_mode = "QUATERNION"
    return a, m
def bone(a, n, F, M, eps=1e-5):
    B = np.array(a.data.bones[n].matrix_local.to_3x3()); curves(a, f'pose.bones["{n}"].rotation_quaternion', F, quats([B.T @ m @ B for m in M]), eps=eps)
# ---------- finches
SCAN_TURN = math.radians(63)                                           # the stuffed bird looks to its right, this straightens the head
NAX = K.V(0, -.22, .97)
def finch(b):
    n = b["name"]; ap, mp = rig_clone("finch", n); af, mf = rig_clone("finch_fly", n + "_fly"); W = {}; per, fly = [], []; PF, PL, PR, HB, HH = [], [], [], [], []; FF, FL, FR_, FH, FW = [], [], [], [], []
    for p in ("arm", "hand"):
        for q in "RL": W[p + q] = clone(f"finch_{p}_{q}", f"{n}_{p}_{q}", "birds")
    for q, s in (("R", 1), ("L", -1)): W["arm" + q].parent = af; W["arm" + q].location = (.0125 * s, .012, .006); W["hand" + q].parent = W["arm" + q]; W["hand" + q].location = W["hand" + q]["wrist"]
    for s in b["segs"]:
        if isinstance(s, K.Perch):
            a, z = max(0, s.t0), min(60, s.t1); per.append((s.t0, s.t1)); T = np.unique(np.r_[np.arange(math.ceil(a * 60), int(z * 60) + 1) / 60, a, z])
            for t in T: p, yw, pit, h = s.at(t); PF.append(fr(t)); PL.append(p); PR.append(K.rz(math.radians(yw))); HB.append(K.rx(math.radians(pit))); HH.append(K.rx(math.radians(h[1])) @ K.ry(math.radians(h[2])) @ K.raxis(NAX, SCAN_TURN + math.radians(h[0])))
        elif s:
            T = np.arange(s.t0, min(60.03, s.t1) + 1e-6, 1 / 240); fly.append((s.t0, s.t1))
            for t in T: p, M, w, c = s.at(t); FF.append(fr(t)); FL.append(p + M @ K.V(0, 0, .012)); FR_.append(M); FH.append(K.rx(c + math.radians(30)) @ K.raxis((0, .70, .71), SCAN_TURN)); FW.append(w)
    track(ap, PF, PL, PR); bone(ap, "body", PF, HB); bone(ap, "head", PF, HH); ps = [(math.ceil(fr(a) - .5) if a > 0 else -5, math.ceil(fr(z) - .5)) for a, z in per]; fs = [(math.ceil(fr(a) - .5), math.ceil(fr(z) - .5)) for a, z in fly]
    if not fly:
        for o in [af, mf, *W.values()]: bpy.data.objects.remove(o)
        return
    show(mp, ps); track(af, FF, FL, FR_); bone(af, "head", FF, FH); show(mf, fs); FW = np.array(FW)
    for q, s in (("R", 1), ("L", -1)):
        for part, i in (("arm", 0), ("hand", 2)):
            o = W[part + q]; o.rotation_mode = "XYZ"; curves(o, "rotation_euler", FF, np.stack([0 * FW[:, 0], -FW[:, i] * s, FW[:, i + 1] * s], 1), eps=1e-5); show(o, fs); o.cycles.motion_steps = 3
    af.cycles.motion_steps = 2
def crow(c):
    f = c["fl"]; T = np.arange(24.0, 33.2, 1 / 120); P = [f.at(t) for t in T]; o = clone("crow", c["name"], "birds"); track(o, fr(T), [p[0] for p in P], [p[1] for p in P]); w = np.array([p[2] for p in P]); s0 = [(fr(24), fr(33.2))]; show(o, s0)
    for q, s in (("R", 1), ("L", -1)):
        a = clone(f"crow_arm_{q}", f"{c['name']}_arm_{q}", "birds"); a.parent = o; a.location = (.045 * s, .055, .02); h = clone(f"crow_hand_{q}", f"{c['name']}_hand_{q}", "birds"); h.parent = a; h.location = h["wrist"]
        for x, i in ((a, 0), (h, 2)): x.rotation_mode = "XYZ"; curves(x, "rotation_euler", fr(T), np.stack([0 * w[:, 0], -w[:, i] * s, w[:, i + 1] * s * .6], 1), eps=1e-5); show(x, s0)
# ---------- cloud player: one points mesh holds every position, a tiny node group reads the current frame
def player(n, pos, size, glow, inst, spin=False):
    N, k = pos.shape[:2]; me = bpy.data.meshes.new("LIFE_" + n + "_data"); me.vertices.add(N * k); me.vertices.foreach_set("co", pos.astype(np.float32).ravel())
    for nm, a in (("size", size), ("glow", glow)): me.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", a.astype(np.float32).ravel())
    ng = bpy.data.node_groups.new("LIFE_" + n, "GeometryNodeTree"); ng.interface.new_socket("G", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("G", in_out="OUTPUT", socket_type="NodeSocketGeometry"); Nn, Lk = ng.nodes, ng.links
    def nd(t, **kw):
        x = Nn.new(t)
        for q, v in kw.items(): setattr(x, q, v)
        return x
    def m(op, a, b=None, c=None):
        x = nd("ShaderNodeMath", operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if hasattr(v, "links"): Lk.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    gi, go, st, ix = nd("NodeGroupInput"), nd("NodeGroupOutput"), nd("GeometryNodeInputSceneTime"), nd("GeometryNodeInputIndex"); fp = m("MINIMUM", m("MAXIMUM", m("DIVIDE", m("SUBTRACT", st.outputs["Frame"], 1.0), float(K.STEP)), 0.0), k - 1.001); f0 = m("FLOOR", fp); fk = m("SUBTRACT", fp, f0); i0 = m("ADD", m("MULTIPLY", ix.outputs[0], float(k)), f0); i1 = m("ADD", i0, 1.0)
    def samp(attr, typ, idx):
        s = nd("GeometryNodeSampleIndex", data_type=typ, domain="POINT"); Lk.new(gi.outputs[0], s.inputs["Geometry"])
        if attr: a = nd("GeometryNodeInputNamedAttribute", data_type="FLOAT"); a.inputs["Name"].default_value = attr; Lk.new(a.outputs["Attribute"], s.inputs["Value"])
        else: Lk.new(nd("GeometryNodeInputPosition").outputs[0], s.inputs["Value"])
        Lk.new(idx, s.inputs["Index"]); return s.outputs[0]
    def lerp(a, b, t): x = nd("ShaderNodeMix", data_type=t); s = [q for q in x.inputs if q.enabled]; Lk.new(fk, s[0]); Lk.new(a, s[1]); Lk.new(b, s[2]); return [q for q in x.outputs if q.enabled][0]
    ps = lerp(samp(None, "FLOAT_VECTOR", i0), samp(None, "FLOAT_VECTOR", i1), "VECTOR"); sz = lerp(samp("size", "FLOAT", i0), samp("size", "FLOAT", i1), "FLOAT"); gl = lerp(samp("glow", "FLOAT", i0), samp("glow", "FLOAT", i1), "FLOAT")
    pt = nd("GeometryNodePoints"); pt.inputs["Count"].default_value = N; Lk.new(ps, pt.inputs["Position"]); ob = nd("GeometryNodeObjectInfo", transform_space="ORIGINAL"); ob.inputs["Object"].default_value = inst; ob.inputs["As Instance"].default_value = True
    sid = nd("GeometryNodeSetID"); Lk.new(pt.outputs[0], sid.inputs["Geometry"]); Lk.new(ix.outputs[0], sid.inputs["ID"]); io = nd("GeometryNodeInstanceOnPoints"); Lk.new(sid.outputs[0], io.inputs["Points"]); Lk.new(ob.outputs["Geometry"], io.inputs["Instance"]); Lk.new(sz, io.inputs["Scale"])
    if spin: rv = nd("FunctionNodeRandomValue", data_type="FLOAT_VECTOR"); rv.inputs[0].default_value = (-.6, -.6, 0); rv.inputs[1].default_value = (.6, .6, 6.28); Lk.new(rv.outputs[0], io.inputs["Rotation"])
    sa = nd("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="INSTANCE"); sa.inputs["Name"].default_value = "glow"; Lk.new(io.outputs[0], sa.inputs[0]); Lk.new(gl, sa.inputs["Value"]); Lk.new(sa.outputs[0], go.inputs[0]); o = new(n, me, "air"); o.modifiers.new("play", "NODES").node_group = ng; quiet(o); return o
def additive(n, col, mode="TRANSLUCENT", rough=.25, attr=None):
    """light added on top of what is behind: no dark dots, no alpha"""
    m = bpy.data.materials.new("LIFE_" + n); m.use_nodes = True; N, Kk = m.node_tree.nodes, m.node_tree.links; N.remove(N["Principled BSDF"]); t, a = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeAddShader"); s = N.new({"TRANSLUCENT": "ShaderNodeBsdfTranslucent", "GLOSSY": "ShaderNodeBsdfAnisotropic", "EMISSION": "ShaderNodeEmission"}[mode]); s.inputs[0].default_value = (*col, 1)
    if mode == "GLOSSY": s.inputs["Roughness"].default_value = rough
    if attr: at = N.new("ShaderNodeAttribute"); at.attribute_type, at.attribute_name = attr; mx = N.new("ShaderNodeVectorMath"); mx.operation = "SCALE"; mx.inputs[0].default_value = col; Kk.new(at.outputs["Fac"], mx.inputs["Scale"]); Kk.new(mx.outputs[0], s.inputs[0])
    Kk.new(t.outputs[0], a.inputs[0]); Kk.new(s.outputs[0], a.inputs[1]); Kk.new(a.outputs[0], N["Material Output"].inputs["Surface"]); m.cycles.emission_sampling = "NONE"; return m
def ball(n, m, sub_=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub_, radius=1); me = bpy.data.meshes.new("LIFE_" + n); bm.to_mesh(me); bm.free(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.materials.append(m); return me
def hidden(o): o.hide_render = True; o.location = (0, 0, 0); quiet(o); return o                    # instance source, drawn only through the players
# ================= build
BI = K.birds(); [finch(b) for b in BI]; CR = K.crows(); [crow(c) for c in CR]; print("birds", round(time.time() - t00, 1))
b = K.butterfly(); s = slice(None, None, 2); F = fr(b["T"])[s]; B = clone("white_body", "white", "insects"); track(B, F, b["pos"][s], b["R"][s]); show(B, [(fr(12), 1810)])
for q, sg in (("R", 1), ("L", -1)): w = clone("white_wing_" + q, "white_" + q, "insects"); w.parent = B; w.rotation_mode = "XYZ"; curves(w, "rotation_euler", F, np.stack([0 * F, -sg * b["flap"][s], 0 * F], 1), eps=1e-5); w.cycles.motion_steps = 3; show(w, [(fr(12), 1810)])
f = K.fly_by(); o = clone("fly", "housefly", "insects"); track(o, fr(f["T"]), f["pos"], f["R"]); show(o, [(fr(f["T"][0]), fr(f["T"][-1]))])
BE = []
for i, q in enumerate(K.P.get("bees") or []):                          # dict(kind, centres, t0, t1, seed)
    h = K.hover(q["centres"], 300 + i, q["t0"], q["t1"], q["kind"] == "bee"); o = clone(q["kind"], f"{q['kind']}_{i}", "insects"); track(o, fr(h["T"]), h["pos"], h["R"]); show(o, [(fr(q["t0"]), fr(q["t1"]))]); BE.append((q, h))
# leaves
LV = K.leaves(); lp = R + "/publish/TREES_leaves.blend"; src = []
if os.path.exists(lp):
    with bpy.data.libraries.load(lp, link=False) as (a, d): d.objects = [n for n in a.objects if n.startswith(("TREES_loose", "TREES_fallen_0", "TREES_fallen_1"))]
    src = [o for o in d.objects if o and "loose" in o.name]; dry = [o for o in d.objects if o and "fallen" in o.name]; print("leaves from TREES:", [o.name for o in src])
dry = globals().get("dry") or []
if not src:
    me = bpy.data.meshes.new("LIFE_leaf_tmp"); a = np.linspace(0, 2 * math.pi, 40, endpoint=False); r = .05 * (.72 + .28 * np.cos(5 * a)); me.from_pydata([(0, 0, 0)] + [(q * math.sin(t), q * math.cos(t), -.06 * q * abs(math.sin(2.5 * t))) for q, t in zip(r, a)], [], [(0, 1 + (i + 1) % 40, 1 + i) for i in range(40)]); m = O["LIFE_white"].data.materials[0].copy(); m = bpy.data.materials.new("LIFE_leaf_tmp"); m.use_nodes = True; N = m.node_tree.nodes; tl = N.new("ShaderNodeBsdfTranslucent"); tl.inputs[0].default_value = (.35, .42, .04, 1); mx = N.new("ShaderNodeMixShader"); N["Principled BSDF"].inputs[0].default_value = (.12, .15, .03, 1); m.node_tree.links.new(N["Principled BSDF"].outputs[0], mx.inputs[1]); m.node_tree.links.new(tl.outputs[0], mx.inputs[2]); m.node_tree.links.new(mx.outputs[0], N["Material Output"].inputs["Surface"]); me.materials.append(m); src = [bpy.data.objects.new("LIFE_leaf_tmp", me)]
for i, (n, l) in enumerate(LV.items()):
    o = new("leaf_" + n, (dry[(3 * i) % len(dry)] if n[0] == "p" and dry else src[i % len(src)]).data, "leaves"); T = l["T"]; k = np.ones(len(T), bool); track(o, fr(T[k]), l["pos"][k], l["R"][k]); z = K.LZ[n]; o.scale = (z, z, z); o.cycles.motion_steps = 2
print("leaves", round(time.time() - t00, 1))
# air
mt = additive("mote", (1, .97, .9), attr=("INSTANCER", "glow")); me = ball("speck", mt); sp = hidden(new("speck_src", me, "air")); player("motes", *K.motes(), sp); player("pollen", *K.pollen(), sp); g = hidden(clone("gnat", "gnat_src", "air")); player("gnats", *K.gnats(), g, True); g = hidden(clone("seed", "seed_src", "air")); player("seeds", *K.seeds(), g, True)
# spider silk: each thread hangs between two points and swings about the line through them
ms = additive("silk", (.55, .55, .55), "GLOSSY", .22)
TH = K.P.get("thread") or [(-2.008, 8.608, 1.772), (-1.812, 8.606, 1.907)]
for i, (p, q, sag, r) in enumerate([(TH[0], TH[1], .016, 1.1e-4), (TH[0], [TH[0][j] * .22 + TH[1][j] * .78 for j in range(3)], .034, .8e-4)]):
    p, q = Vector(p), Vector(q); d = q - p; X = d.normalized(); Z = Vector((0, 0, 1)); Y = Z.cross(X).normalized(); Zz = X.cross(Y); bm = bmesh.new(); rows = []; n = 24
    for j in range(n + 1): u = j / n; c = Vector((u * d.length, 0, -sag * 4 * u * (1 - u))); rows.append([bm.verts.new(c + Vector((0, r * math.cos(a), r * math.sin(a)))) for a in (0, 1.257, 2.513, 3.770, 5.027)])
    for j in range(n):
        for a in range(5): bm.faces.new((rows[j][a], rows[j][(a + 1) % 5], rows[j + 1][(a + 1) % 5], rows[j + 1][a]))
    me = bpy.data.meshes.new(f"LIFE_silk_{i}"); [setattr(f_, "smooth", True) for f_ in bm.faces]; bm.to_mesh(me); bm.free(); me.materials.append(ms); o = new(f"silk_{i}", me, "air"); quiet(o); T = np.arange(0, 60.01, 1 / 15); o.rotation_mode = "QUATERNION"; s_ = np.array([K.wind.at(t, p.x, p.y) for t in T]); side = 1 if Y.dot(Vector((.94, -.34, 0))) > 0 else -1; an = side * (1.15 * s_ ** 1.3 + .16 * s_ * np.sin(6.28 * 1.7 * T + i) + .05 * np.sin(6.28 * .43 * T)); LOC, ROT, SC = [], [], []
    for t, a in zip(T, an):                                            # both ends ride their twig
        pa = np.array(p) + K.off("silk_a", t); w1 = 1 - .22 * i; pb = np.array(q) + K.off("silk_b", t) * w1 + K.off("silk_a", t) * (1 - w1); x = pb - pa; ln = np.linalg.norm(x); x /= ln; y = np.cross((0, 0, 1), x); y /= np.linalg.norm(y); LOC.append(pa); ROT.append(np.stack([x, y, np.cross(x, y)], 1) @ K.rx(a)); SC.append((ln / d.length, 1, 1))
    curves(o, "location", fr(T), LOC, eps=1e-6); curves(o, "rotation_quaternion", fr(T), quats(ROT), eps=1e-6); curves(o, "scale", fr(T), SC, eps=1e-5)
# distant jet: 35 m span, 10.5 km up, 32 km away, 240 m/s, drawn at 1500 m (x 0.047), only the eye sees it, in the clear blue over the neighbour
J = K.P.get("jet") or dict(t=38.5, yaw=-66, el=19.5, head=140, k=.047); e = eye.row(1 + 30 * J["t"])[:3]; ya, el = math.radians(J["yaw"]), math.radians(J["el"]); jc = e + 1500 * np.array([-math.sin(ya) * math.cos(el), math.cos(ya) * math.cos(el), math.sin(el)]); hd = math.radians(J["head"]); dr = np.array([math.sin(hd), math.cos(hd), 0]); k = J["k"]
me = bpy.data.meshes.new("LIFE_trail"); V_, Fc, At = [], [], []; rs = np.random.default_rng(8); n = 60
for i in range(n + 1):
    u = i / n; y = -(70 + 3400 * u ** 1.25) * k; w = (14 + 70 * u ** .8) * k; wob = np.interp(u * 9, range(12), rs.normal(0, 1, 12)) * 10 * k * u; a = (ss_ := min(1, u * 14)) * (1 - u) ** 1.1 * (.82 + .18 * np.interp(u * 22, range(26), rs.uniform(-1, 1, 26)))
    for x, m_ in ((-1, 0), (-.45, .8), (0, 1), (.45, .8), (1, 0)): V_.append((wob + x * w, y, 0)); At.append(a * m_)
for i in range(n):
    for j in range(4): Fc.append((i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5))
me.from_pydata(V_, [], Fc); me.attributes.new("glow", "FLOAT", "POINT").data.foreach_set("value", At); me.materials.append(additive("trail", (.95, .97, 1.0), "EMISSION", attr=("GEOMETRY", "glow"))); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); tr = new("jet_trail", me, "sky")
bm = bmesh.new()
for pts in ([(-.09, 1.9), (.09, 1.9), (.10, -1.6), (-.10, -1.6)], [(0, .5), (2.05, -.55), (2.05, -.75), (0, -.2)], [(0, .5), (0, -.2), (-2.05, -.75), (-2.05, -.55)], [(0, -1.25), (.75, -1.62), (.75, -1.75), (-.75, -1.75), (-.75, -1.62)]): bm.faces.new([bm.verts.new((x, y, 0)) for x, y in pts])
me = bpy.data.meshes.new("LIFE_jet"); bm.to_mesh(me); bm.free(); mj = bpy.data.materials.new("LIFE_jet"); mj.use_nodes = True; N = mj.node_tree.nodes; em = N.new("ShaderNodeEmission"); em.inputs[0].default_value = (1.25, 1.35, 1.55, 1); mj.node_tree.links.new(em.outputs[0], N["Material Output"].inputs["Surface"]); mj.cycles.emission_sampling = "NONE"; me.materials.append(mj); jt = new("jet", me, "sky")
for o in (tr, jt): quiet(o); o.rotation_euler = (0, 0, -hd); T = np.array([J["t"] - 10, J["t"] + 10]); curves(o, "location", fr(T), [jc + dr * 240 * k * (t - J["t"]) for t in T]); show(o, [(fr(J["t"] - 9), fr(J["t"] + 6))])
# ---------- events for SOUND and CAMERA
ev = []; rd = lambda p: [round(float(x), 3) for x in p]
def E(t, typ, what, p0, p1=None, dur=0, path=None, **kw): ev.append(dict(t=round(float(t), 3), frame=int(round(fr(t))), type=typ, what=what, p0=rd(p0), **({"p1": rd(p1)} if p1 is not None else {}), dur=round(float(dur), 3), **({"path": path} if path else {}), **kw))
def pth(fn, a, b, n=9): return [[round(float(t), 3), *rd(fn(t))] for t in np.linspace(a, b, n)]
for b_ in BI:
    for s in b_["segs"]:
        if isinstance(s, K.Flight): p0, p1 = s.sp(s.t0), s.sp(s.t1); E(s.t0, "bird_takeoff", b_["name"], p0, p1, s.t1 - s.t0, pth(s.sp, s.t0, s.t1), species="house finch", wingbeat_hz=s.hz); s.flare and E(s.t1, "bird_land", b_["name"], p1, species="house finch")
        elif s:
            E(max(0, s.t0), "bird_perched", b_["name"], s.p, dur=min(60, s.t1) - max(0, s.t0), species="house finch")
            for d in s.drink: E(d, "bird_drinks", b_["name"], s.p, dur=1.5, species="house finch")
for c in CR: E(24, "birds_overhead", c["name"], c["fl"].sp(24), c["fl"].sp(33.2), 9.2, pth(c["fl"].sp, 24, 33.2), species="American crow", wingbeat_hz=c["fl"].hz)
for n, l in LV.items():
    if n[0] == "p": [E(a, "leaf_scrapes_patio", "leaf_" + n, l["pos"][np.searchsorted(l["T"], a)], l["pos"][np.searchsorted(l["T"], b)], b - a) for a, b in {"p1": [(27.0, 28.6), (42.1, 43.4), (45.9, 46.3)], "p2": [(27.6, 28.4), (42.5, 43.8)]}[n]]
    else: i0, i1 = np.searchsorted(l["T"], l["t0"]), np.searchsorted(l["T"], l["land"]); E(l["t0"], "leaf_falls", "leaf_" + n, l["pos"][i0], l["end"], l["land"] - l["t0"], [[round(float(l["T"][i]), 3), *rd(l["pos"][i])] for i in np.linspace(i0, i1, 9).astype(int)]); E(l["land"], "leaf_lands", "leaf_" + n, l["end"])
E(f["T"][0], "insect_pass", "house fly past the face", f["pos"][0], f["pos"][-1], f["T"][-1] - f["T"][0], [[round(float(f["T"][i]), 3), *rd(f["pos"][i])] for i in np.linspace(0, len(f["T"]) - 1, 9).astype(int)], species="house fly", wingbeat_hz=190)
for q, h in BE: E(q["t0"], "insect_hover", q["kind"], np.mean(q["centres"], 0), dur=q["t1"] - q["t0"], path=[[round(float(h["T"][i]), 2), *rd(h["pos"][i])] for i in np.linspace(0, len(h["T"]) - 1, 24).astype(int)], wingbeat_hz=230 if q["kind"] == "bee" else 150)
bt = K.butterfly(); E(12, "butterfly", "small white, silent", bt["pos"][0], bt["pos"][-1], 48, [[round(float(bt["T"][i]), 2), *rd(bt["pos"][i])] for i in np.linspace(0, len(bt["T"]) - 1, 40).astype(int)]); E(J["t"] - 9, "plane", "jet with a short trail, 32 km away, silent", jc, dur=15)
if "--no-events" not in av: tmp = R + "/core/life_events.json.tmp"; json.dump(dict(fps=30, note="LIFE owns this. t seconds = (frame-1)/30, metres, path rows = [t, x, y, z]", events=sorted(ev, key=lambda q: q["t"])), open(tmp, "w"), indent=1); os.replace(tmp, R + "/core/life_events.json")
# ---------- save
for o in list(PC.objects): bpy.data.objects.remove(o)
bpy.data.collections.remove(PC); bpy.ops.outliner.orphans_purge(do_recursive=True)
for k_ in ("objects", "meshes", "materials", "actions", "node_groups", "images", "armatures"):
    for x in getattr(bpy.data, k_):
        if not x.name.startswith("LIFE") and x.library is None and x.name not in ("Render Result", "Viewer Node"): x.name = "LIFE_" + x.name
sc.frame_set(1); tmp = OUT[:-6] + "_tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True); [os.remove(tmp + "1") for _ in (0,) if os.path.exists(tmp + "1")]; os.replace(tmp, OUT); shutil.copy(OUT, HERE + "/last_good.blend") if "publish" in OUT else None
print("SAVED", OUT, round(os.path.getsize(OUT) / 2**20, 1), "MB,", len(C.all_objects), "objects,", sum(len(fc.keyframe_points) for a in bpy.data.actions for bag in a.layers[0].strips[0].channelbags for fc in bag.fcurves), "keys,", len(ev), "events,", round(time.time() - t00, 1), "s")
