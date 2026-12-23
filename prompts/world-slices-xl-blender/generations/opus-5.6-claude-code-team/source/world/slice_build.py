"""world/slice.blend: real rigid-body debris (Bullet) and dust for the slice (f 31) and the slam (f 1752), in world space.
Wedges are moving kinematic bodies; pieces break off their edges, tumble down the cut faces and fall away. The result is stored in float images (frame x piece) and read by one geometry node instancer."""
import sys, os, math, time
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws, water as W, assemble as asm
from ntree import NT, material
HALF = ws.HALF; F = asm.by_scene(asm.flight()); asm.SF.clear(); T0 = time.time(); g = np.random.default_rng(31)
FR = [e["f"] for e in F]
Mx = {cc: np.array([ws.wedge_matrix(cc, e["gap"], math.radians(e["folds"][k]), e["lift"]) for e in F[:270]]) for k, cc in enumerate(ws.CODES)}
z = np.load(os.path.join(H, "cache", "chunks.npz")); SH, SF = z["v"], z["f"]
ws.fresh(); sc = bpy.context.scene; tmp = bpy.data.collections.new("TMP"); sc.collection.children.link(tmp)


def face(cc, s, r, zz, out, f):
    """Point on a cut face (s = -1 / 1) at frame f (float), 'out' metres into the gap. Returns position, wall velocity (m/s), normal."""
    n = np.array([s * math.cos(HALF), -math.sin(HALF), 0]); p = np.array([s * r * math.sin(HALF), r * math.cos(HALF), zz]) + n * out; i = int(f); M0, M1, M2 = Mx[cc][i - 1], Mx[cc][i], Mx[cc][i - 2]
    a, b, c = M0[:3, :3] @ p + M0[:3, 3], M1[:3, :3] @ p + M1[:3, 3], M2[:3, :3] @ p + M2[:3, 3]; return a + (b - a) * (f - i), (b - c) * 15, M0[:3, :3] @ n


def simulate(spec, f0, f1, walls):
    """spec = list of (shape, size, release frame, position, velocity). Returns positions and quaternions per frame."""
    if sc.rigidbody_world: bpy.ops.rigidbody.world_remove()
    for o in list(tmp.objects): bpy.data.objects.remove(o)
    bpy.ops.rigidbody.world_add(); w = sc.rigidbody_world; w.collection = tmp; w.substeps_per_frame, w.solver_iterations = 8, 10; w.point_cache.frame_start, w.point_cache.frame_end = f0, f1; sc.frame_start, sc.frame_end = f0, f1; sc.render.fps = 30; sc.frame_set(f0)
    def body(o, kind, shape, fr=.75):
        tmp.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.rigidbody.object_add(type=kind); b = o.rigid_body; b.collision_shape = shape; b.friction, b.restitution = fr, .18; o.select_set(False); return b
    if walls:
        rr, zz = np.arange(60, 1206, 11.), -np.concatenate([np.arange(0, 60, 5.), np.arange(60, 441, 14.)]); R_, Z_ = np.meshgrid(rr, zz, indexing="ij")
        for cc in ws.CODES:
            V, Q = [], []
            for j, s in enumerate((-1, 1)):                                              # ledges stick out up to 2.2 m: that is what the pieces bounce on
                o = 2.2 * g.random(R_.shape) ** 2 - .3; n = (s * math.cos(HALF), -math.sin(HALF)); V.append(np.stack([s * R_ * math.sin(HALF) + n[0] * o, R_ * math.cos(HALF) + n[1] * o, Z_], -1).reshape(-1, 3)); Q.append(W._grid(len(rr), len(zz)) + j * R_.size)
            o = W._mesh("WALL_" + cc, np.vstack(V), np.vstack(Q), None, []); b = body(o, "PASSIVE", "MESH"); b.kinematic = True; b.use_margin = True; b.collision_margin = .05
            from mathutils import Matrix
            for f in range(f0, f1 + 1):
                l, q, _ = Matrix(Mx[cc][min(f, 269) - 1].tolist()).decompose(); o.rotation_mode = "QUATERNION"; o.location = l; o.rotation_quaternion = q; o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_quaternion", frame=f)
    else:
        o = W._mesh("GROUND", np.array([(-3000, -3000, 0), (3000, -3000, 0), (3000, 3000, 0), (-3000, 3000, 0.)]), np.array([[0, 1, 2, 3]]), None, []); body(o, "PASSIVE", "MESH")
    me = []
    dirs = g.normal(size=(26, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    for i, v in enumerate(SH): q = v[np.unique((v @ dirs.T).argmax(0))]; m_ = bpy.data.meshes.new(f"C{i}"); m_.from_pydata(q.tolist(), [], [(0, k, k + 1) for k in range(1, len(q) - 1)]); me.append(m_)      # simple hulls for Bullet
    obs = []; bpy.ops.object.select_all(action="DESELECT")
    for i, (k, size, t, p, v) in enumerate(spec):
        o = bpy.data.objects.new(f"P{i}", me[k]); o.scale = (size,) * 3; t = int(t); e0, sp = g.uniform(0, 6, 3), g.normal(size=3) * .10 / size ** .4; o.animation_data_create().action = bpy.data.actions.new(f"P{i}"); ks = sorted({f0, max(f0, t - 3), t})
        for path, fn in (("location", lambda f: p + v * (f - t) / 30 if f > t - 4 else p), ("rotation_euler", lambda f: e0 + sp * (f - t))):
            val = np.array([fn(f) for f in ks])
            for c in range(3):
                fc = o.animation_data.action.fcurve_ensure_for_datablock(o, path, index=c); fc.keyframe_points.add(len(ks)); fc.keyframe_points.foreach_set("co", np.column_stack([ks, val[:, c]]).ravel().astype(np.float32)); fc.keyframe_points.foreach_set("interpolation", np.ones(len(ks), np.int32)); fc.update()
        obs.append(o); tmp.objects.link(o); o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.rigidbody.objects_add(type="ACTIVE")
    for o, (k, size, t, p, v) in zip(obs, spec):
        b = o.rigid_body; b.collision_shape = "CONVEX_HULL"; b.friction, b.restitution = .75, .18; b.mass = max(1., size ** 3 * 200); b.linear_damping, b.angular_damping = .02, .05; b.use_margin = True; b.collision_margin = .02
        fc = o.animation_data.action.fcurve_ensure_for_datablock(o, "rigid_body.kinematic"); fc.keyframe_points.add(2); fc.keyframe_points.foreach_set("co", np.array([f0, 1, int(t) + 1, 0], np.float32)); fc.keyframe_points.foreach_set("interpolation", np.zeros(2, np.int32)); fc.update()
    print("BODIES", len(obs), round(time.time() - T0, 1), "s", flush=True)
    P, Q = np.zeros((f1 - f0 + 1, len(obs), 3), np.float32), np.zeros((f1 - f0 + 1, len(obs), 4), np.float32)
    for f in range(f0, f1 + 1):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for i, o in enumerate(obs):
            l, q, _ = o.evaluated_get(dg).matrix_world.decompose(); P[f - f0, i] = l; Q[f - f0, i] = (q.x, q.y, q.z, q.w)
    for i in range(1, len(Q)): s = np.sign((Q[i] * Q[i - 1]).sum(-1)); Q[i] *= np.where(s == 0, 1, s)[:, None]
    return P, Q


# --- the slice: pieces along sixteen edges --------------------------------------------------------------
def edge_time(r): return 24 + 7 * np.clip((r - 40) / 1500., 0, 1) ** 1.25                 # when the light front passes
quick = "--quick" in sys.argv; N1, N2 = (300, 100) if quick else (1700, 520); S1 = []
for i in range(N1):
    cc, s = ws.CODES[g.integers(8)], g.choice((-1, 1)); r = 60 + 1135 * g.random() ** .85; late = g.random() < .62
    t = g.uniform(37, 92) ** 1. if late else edge_time(r) + g.uniform(6, 14); size = float(np.clip(g.lognormal(.55, .62), .5, 9.)); size *= 1 if late else .8
    zz = -abs(g.normal(0, 26)) - size; p, v, n = face(cc, s, r, zz, size + g.uniform(.2, 2.5), int(t)); v0 = v * (.75 if late else .16) + n * g.uniform(1, 6) + g.normal(size=3) * 1.2 + (0, 0, g.uniform(-1, 2.5)); S1.append((int(g.integers(14)), size, int(t), p, v0))
P1, Q1 = simulate(S1, 20, 262, True); print("SIM slice", round(time.time() - T0, 1), "s", "lowest", P1[-1, :, 2].min().round(), "wildest", np.abs(np.diff(P1, axis=0)).max().round(1), flush=True)
S2 = []
for i in range(N2):                                                                       # the slam throws crumbs up from the seams
    a = math.radians(45 * g.integers(8) + 22.5); r = 60 + 1120 * g.random() ** .85; size = float(np.clip(g.lognormal(-.1, .5), .35, 3.2)); u, n = np.array([math.sin(a), math.cos(a), 0]), np.array([math.cos(a), -math.sin(a), 0])
    S2.append((int(g.integers(14)), size, 1752 + int(g.integers(0, 3)), u * r + n * g.uniform(-2, 2) + (0, 0, size + .5), n * g.normal() * 5 + u * g.normal() * 3 + np.array([0, 0, g.uniform(5, 26)])))
P2, Q2 = simulate(S2, 1746, 1800, False); print("SIM slam", round(time.time() - T0, 1), "s", flush=True)
bpy.ops.rigidbody.world_remove()
for o in list(tmp.objects): bpy.data.objects.remove(o)
bpy.data.collections.remove(tmp)


# --- instancer ------------------------------------------------------------------------------------------
def group(name):
    G = bpy.data.node_groups.new(name, "GeometryNodeTree"); G.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t = NT(G); return G, t, t.n("NodeGroupInput").outputs, t.n("NodeGroupOutput")


def gattr(t, name, kind="FLOAT"): q = t.n("GeometryNodeInputNamedAttribute", data_type=kind); q.inputs["Name"].default_value = name; return q.outputs[0]


def image(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=True, float_buffer=True); im.colorspace_settings.name = "Non-Color"; im.alpha_mode = "CHANNEL_PACKED"; im.pixels.foreach_set(a.astype(np.float32).ravel()); im.update(); im.pack(); return im


m, t = material("WS_SLICE_ROCK"); p = t.n("TexCoord").outputs["Object"]; rnd = t.n("ObjectInfo").outputs["Random"]; n = t.noise(p, 2.2, 6, .65)
c = t.mix(rnd, (.10, .062, .040), (.30, .19, .12)); c = t.mix(n, t.v("SCALE", c, .45), t.v("SCALE", c, 1.5)); t.out(t.bsdf(Base_Color=c, Roughness=.95, Normal=t.bump(t.noise(p, 5., 6, .7), .12)))
shapes = bpy.data.collections.new("WS_SLICE_SHAPES")
for i, v in enumerate(SH): W._mesh(f"WS_SLICE_ROCK{i:02d}", v, SF, shapes, [m])


def debris(tag, S, P, Q, f0, coll):
    n, nf = len(S), len(P); size = np.array([s[1] for s in S]); t0 = np.array([s[2] for s in S]); fr = np.arange(nf)[:, None] + f0
    vis = (fr >= t0[None] - 1) & (P[..., 2] > -620); sz = np.where(vis, size[None], 0.)
    if f0 > 1000: sz = sz * np.clip((1799 - fr) / 14., 0, 1)                              # gone before the loop closes
    a = np.dstack([P, sz]).transpose(1, 0, 2); b = Q.transpose(1, 0, 2); A, B = image(f"WS_SLICE_{tag}_pos", a), image(f"WS_SLICE_{tag}_rot", b)
    ob = W._mesh(f"WS_SLICE_DEBRIS_{tag}", np.zeros((n, 3)), np.zeros((0, 4), np.int32), coll, attrs=dict(row=(np.arange(n) + .5) / n, kind=np.array([s[0] for s in S], np.float32)))
    G, t, i, o = group("WS_SLICE_" + tag); frame = t.n("GeometryNodeInputSceneTime").outputs["Frame"]; uv = t.xyz(t.m("DIVIDE", t.add(frame, .5 - f0), float(nf)), gattr(t, "row"), 0.)
    def im(I): q = t.n("GeometryNodeImageTexture", interpolation="Linear", extension="EXTEND"); q.inputs["Image"].default_value = I; t.l(uv, q.inputs["Vector"]); return q.outputs
    p_, r_ = im(A), im(B); sp = t.n("GeometryNodeSetPosition"); t.l(i[0], sp.inputs["Geometry"]); t.l(p_[0], sp.inputs["Position"]); q = t.n("FunctionNodeSeparateColor"); t.l(r_[0], q.inputs[0]); qr = t.n("FunctionNodeQuaternionToRotation")
    for k, src in (("X", q.outputs[0]), ("Y", q.outputs[1]), ("Z", q.outputs[2]), ("W", r_[1])): t.l(src, qr.inputs[k])
    ci = t.n("GeometryNodeCollectionInfo"); ci.inputs["Collection"].default_value = shapes; ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    ip = t.n("GeometryNodeInstanceOnPoints"); t.l(sp.outputs[0], ip.inputs["Points"]); t.l(ci.outputs[0], ip.inputs["Instance"]); ip.inputs["Pick Instance"].default_value = True; k_ = t.n("FunctionNodeFloatToInt"); t.l(gattr(t, "kind"), k_.inputs[0]); t.l(k_.outputs[0], ip.inputs["Instance Index"]); t.l(qr.outputs[0], ip.inputs["Rotation"]); t.l(p_[1], ip.inputs["Scale"])
    t.l(ip.outputs[0], o.inputs[0]); ob.modifiers.new("d", "NODES").node_group = G; asm.key(ob, "hide_render", [0. if f0 <= f <= f0 + nf else 1. for f in FR]); return ob


D = bpy.data.collections.new("WS_SLICE_DEBRIS"); sc.collection.children.link(D); debris("cut", S1, P1, Q1, 20, D); debris("slam", S2, P2, Q2, 1746, D)

# --- dust -----------------------------------------------------------------------------------------------
B = []                                                                                    # birth, position, velocity, size, life, drag
for i in range(400 if quick else 1900):                                                   # first puff as the edges part
    cc, s = ws.CODES[g.integers(8)], g.choice((-1, 1)); r = 60 + 1138 * g.random() ** .8; r = r if r > 150 or g.random() < .3 else g.uniform(150, 1190); t_ = edge_time(r) + abs(g.normal(3, 6)); p, v, n = face(cc, s, r, -abs(g.normal(0, 14)), g.uniform(0, 3), t_); B.append((t_, p, v * .22 + n * g.uniform(0, 6) + g.normal(size=3) * 1.5 + (0, 0, g.uniform(-3, 4)), g.uniform(6, 20), g.uniform(1.8, 4.6), 1.2))
for i in range(300 if quick else 900):                                                   # dust that keeps pouring down the faces
    cc, s = ws.CODES[g.integers(8)], g.choice((-1, 1)); r = 60 + 1138 * g.random() ** .8; r = r + 25 * math.sin(r * .13); r = max(r, g.uniform(170, 330)); t_ = 38 + 42 * g.random() ** 1.5; p, v, n = face(cc, s, r, -abs(g.normal(0, 40)), g.uniform(.5, 4), t_); B.append((t_, p, v * .7 + n * g.uniform(0, 3) + (0, 0, -g.uniform(5, 16)), g.uniform(4, 13), g.uniform(1.4, 1.9 + max(0., (74 - t_) / 30) * 1.4), .35))
for i, s in enumerate(S1):                                                                # trails behind the bigger pieces
    if s[1] > 3.4:
        for f in range(s[2], min(s[2] + 36, 104), 4): j = f - 20; B.append((f + g.random(), P1[j, i] + g.normal(size=3) * s[1] * .4, (P1[j + 1, i] - P1[j, i]) * 30 * .35, s[1] * g.uniform(.8, 1.6), g.uniform(.8, 2.), .8))
for i in range(400 if quick else 1500):                                                   # the slam
    a = math.radians(45 * g.integers(8) + 22.5); r = 55 + 1145 * g.random() ** .8; u, n = np.array([math.sin(a), math.cos(a), 0]), np.array([math.cos(a), -math.sin(a), 0]); B.append((1751.6 + abs(g.normal(0, 1.6)), u * r + n * g.normal() * 2 + (0, 0, 1.), n * g.normal() * 11 + u * g.normal() * 4 + (0, 0, abs(g.normal(4, 16))), g.uniform(7, 20), g.uniform(.7, 1.35), 2.4))
v = np.array([b[1] for b in B]); DU = bpy.data.collections.new("WS_SLICE_DUST"); sc.collection.children.link(DU)
ob = W._mesh("WS_SLICE_DUST", v, np.zeros((0, 4), np.int32), DU, attrs=dict(birth=np.array([b[0] for b in B]), vx=np.array([b[2][0] for b in B]), vy=np.array([b[2][1] for b in B]), vz=np.array([b[2][2] for b in B]), size=np.array([b[3] for b in B]), life=np.array([b[4] for b in B]), drag=np.array([b[5] for b in B]), seed=g.random(len(B))))
G, t, i, o = group("WS_SLICE_DUST"); frame = t.n("GeometryNodeInputSceneTime").outputs["Frame"]; at = {k: gattr(t, k) for k in ("birth", "vx", "vy", "vz", "size", "life", "drag", "seed")}
age = t.m("DIVIDE", t.m("SUBTRACT", frame, at["birth"]), 30.); q = t.m("DIVIDE", age, at["life"]); alive = t.mul(t.m("GREATER_THAN", age, 0.), t.m("LESS_THAN", q, 1.))
dl = t.n("GeometryNodeDeleteGeometry", domain="POINT"); t.l(i[0], dl.inputs["Geometry"]); bo = t.n("FunctionNodeCompare", data_type="FLOAT", operation="LESS_THAN"); t.l(alive, bo.inputs[0]); bo.inputs[1].default_value = .5; t.l(bo.outputs[0], dl.inputs["Selection"])
go = t.m("DIVIDE", t.m("SUBTRACT", 1., t.m("EXPONENT", t.mul(age, at["drag"], -1.))), at["drag"]); mv = t.v("ADD", t.v("SCALE", t.xyz(at["vx"], at["vy"], at["vz"]), go), t.xyz(t.mul(age, 1.1), t.mul(age, .5), t.mul(age, age, -.5)))
sp = t.n("GeometryNodeSetPosition"); t.l(dl.outputs[0], sp.inputs["Geometry"]); t.l(mv, sp.inputs["Offset"]); ic = t.n("GeometryNodeMeshIcoSphere"); ic.inputs["Subdivisions"].default_value = 3; sm = t.n("GeometryNodeSetShadeSmooth"); t.l(ic.outputs[0], sm.inputs[0])
ip = t.n("GeometryNodeInstanceOnPoints"); t.l(sp.outputs[0], ip.inputs["Points"]); t.l(sm.outputs[0], ip.inputs["Instance"]); sz = t.mul(at["size"], t.add(.35, t.mul(t.m("POWER", t.m("MAXIMUM", age, 0.), .55), .95))); t.l(sz, ip.inputs["Scale"]); t.l(t.xyz(t.mul(at["seed"], 40.), t.mul(at["seed"], 91.), t.mul(at["seed"], 17.)), ip.inputs["Rotation"])
last = ip.outputs[0]
for nm, val in (("q", q), ("sd", at["seed"])): s_ = t.n("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="INSTANCE"); s_.inputs["Name"].default_value = nm; t.l(last, s_.inputs["Geometry"]); t.l(val, s_.inputs["Value"]); last = s_.outputs[0]
m, x = material("WS_SLICE_DUST"); iq = x.n("Attribute", attribute_name="q", attribute_type="INSTANCER").outputs["Fac"]; sd = x.n("Attribute", attribute_name="sd", attribute_type="INSTANCER").outputs["Fac"]
geo = x.n("NewGeometry"); lw_ = x.n("LayerWeight"); lw_.inputs[0].default_value = .5; fc = x.m("SUBTRACT", 1., lw_.outputs["Facing"]); nz = x.noise(x.v("ADD", x.v("SCALE", x.n("TexCoord").outputs["Object"], 1.4), x.xyz(x.mul(sd, 50.), x.mul(iq, .8), 0.)), 1.1, 4, .62)
al = x.mul(x.m("POWER", fc, 2.2), x.ramp(x.add(nz, x.mul(iq, -.20)), .38, .64), x.m("POWER", x.m("SUBTRACT", 1., iq), 2.), x.ramp(iq, 0., .06), .62); al = x.mul(al, x.m("SUBTRACT", 1., geo.outputs["Backfacing"]))
sh = None
for d in (geo.outputs["Incoming"], x.xyz(-.55, .15, .8)):
    df, tl = x.n("BsdfDiffuse"), x.n("BsdfTranslucent")
    for q_ in (df, tl): x.l(x.mix(sd, (.24, .185, .14), (.42, .35, .285)), q_.inputs[0]); x.l(d, q_.inputs["Normal"])
    y = x.adds(df.outputs[0], tl.outputs[0]); sh = y if sh is None else x.adds(sh, y)
fw = x.m("POWER", x.m("MAXIMUM", x.v("DOT_PRODUCT", geo.outputs["Incoming"], (.952, -.214, -.216)), 0.), 5.); em = x.n("Emission"); em.inputs[0].default_value = (1., .74, .46, 1); x.l(x.mul(al, fw, .55), em.inputs[1])      # against the sun dust lights up gold
x.out(x.adds(x.mixs(al, x.n("BsdfTransparent").outputs[0], sh), em.outputs[0])); mt = t.n("GeometryNodeSetMaterial"); mt.inputs["Material"].default_value = m; t.l(last, mt.inputs[0]); t.l(mt.outputs[0], o.inputs[0]); ob.modifiers.new("dust", "NODES").node_group = G
ob.visible_shadow = ob.visible_diffuse = False; asm.key(ob, "hide_render", [0. if (22 <= f <= 270 or 1750 <= f <= 1799) else 1. for f in FR])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, "slice.blend"), compress=True); print("SLICE", os.path.getsize(os.path.join(H, "slice.blend")) >> 20, "MB", len(B), "puffs", round(time.time() - T0, 1), "s")
