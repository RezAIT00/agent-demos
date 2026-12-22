"""Everything upholstered: armchair (shape keys: seat 'dent', arms 'press'), sofa, scatter cushions, plaid throw. Shapes come from sims.py, here they get piping, cloth, wear, fuzz and pills."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
import pickle
from mathutils import Matrix
FAST = "--fast" in sys.argv; WHAT = sys.argv[-1] if sys.argv[-1] in ("chair", "sofa") else "chair"
sc = fresh(); C = coll("LIVING_" + WHAT); A, S, RL, B = plan.ARM, plan.SEAT, plan.RAIL, plan.BACK; FULL = {}
if WHAT == "chair": W = np.array(Matrix.Translation((plan.CH["x"], plan.CH["y"], 0)) @ Matrix.Rotation(math.radians(plan.CH["face_deg"]), 4, "Z")); FLIP = False
else: G_ = plan.SOFA; W = np.array(Matrix.Translation((G_["x"] + .01, G_["y"], 0)) @ Matrix.Rotation(math.radians(G_["rot"]), 4, "Z") @ Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))); FLIP = True
TR = lambda v: v @ W[:3, :3].T + W[:3, 3]
def pick(n): return pickle.load(open(os.path.join(SIM, n + ".pkl"), "rb"))
def mesh_of(d): m = M(); m.f, m.uv, m.m = [list(f) for f in d["f"]], list(d["uv"]), list(d["m"]); return m
def finish(m, states, seams, attrs, name, mats, sub=1, rad=.0046, puck=.0036, calm=None):
    """adds piping to every state, then one object with shape keys, wear attributes and subsurf"""
    keys = list(states); base = states[keys[0]]; mm = M(); mm.f, mm.uv, mm.m = list(m.f), list(m.uv), list(m.m); mm.v = [base]; mm.n = len(base); allv = {k: [states[k]] for k in keys}; pipes = []; Nn = None
    F = np.array([f for f in m.f if len(f) == 4]); from_ = {}
    for k in keys:
        V = states[k]; a, b, c, d = (V[F[:, i]] for i in range(4)); n = np.cross(c - a, d - b); q = np.zeros_like(V); [np.add.at(q, F[:, i], n) for i in range(4)]; from_[k] = q / (np.linalg.norm(q, axis=1)[:, None] + 1e-12)
    if puck and seams:                                   # cloth gathers where the needle pulled it: short ridges square to every seam
        b0 = states[keys[0]]; D_ = np.full(len(b0), 9.); H_ = np.zeros(len(b0)); step = np.median(np.linalg.norm(np.diff(b0[seams[0][0]], axis=0), axis=1)); sd = len(name) * 7
        for loop, closed in seams:
            q = b0[loop]; e = np.linspace(0, len(q) - 1, max(len(q), int(len(q) * step / .004))); q = np.stack([np.interp(e, np.arange(len(q)), q[:, i]) for i in range(3)], 1); near = np.where(((b0 > q.min(0) - .06) & (b0 < q.max(0) + .06)).all(1))[0]
            for ch in np.array_split(near, max(1, len(near) // 1500)): d2 = ((b0[ch][:, None] - q[None]) ** 2).sum(-1); j = d2.argmin(1); d = np.sqrt(d2[np.arange(len(ch)), j]); g = d < D_[ch]; D_[ch[g]] = d[g]; H_[ch[g]] = (noise(q[j[g]], 62, sd, 2) * (.35 + .9 * np.clip(noise(q[j[g]], 9, sd + 1, 2) + .4, 0, 1)))
        amp = puck * H_ * 1.7 * np.exp(-D_ / .023) * (1 - np.exp(-(D_ / .006) ** 2)); amp = amp * (1 - calm(b0)) if calm else amp; log("gathers", name, f"max {1000 * np.abs(amp).max():.2f} mm, {(np.abs(amp) > .0003).sum()} of {len(amp)} verts, on top {1000 * np.abs(amp[b0[:, 2] > .59]).max() if (b0[:, 2] > .59).any() else 0:.2f} mm"); states = {k: states[k] + from_[k] * amp[:, None] for k in keys}
    for loop, closed in seams:
        for k in keys:
            t = M(); q = states[k][loop].copy(); on = from_[k][loop]
            for _ in range(3): q = q * .5 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * .25 if closed else np.concatenate([q[:1], q[1:-1] * .5 + (q[:-2] + q[2:]) * .25, q[-1:]])
            tube(t, q + on * rad * .55, rad, 7, 2, closed, wob=.10); allv[k].append(np.concatenate(t.v))
        off = mm.n; mm.n += len(t.v[0]); mm.v.append(allv[keys[0]][-1]); mm.f += [[i + off for i in x] for x in t.f]; mm.uv += t.uv; mm.m += t.m; pipes.append((off, mm.n))
    o = mm.obj(name, mats, C); full = {k: np.concatenate(allv[k]) for k in keys}; set_verts(o, TR(full[keys[0]]))
    if FLIP: o.data.flip_normals()
    if len(keys) > 1:
        o.shape_key_add(name="Basis")
        for k in keys[1:]: s = o.shape_key_add(name=k); s.data.foreach_set("co", TR(full[k]).astype(np.float32).ravel()); s.slider_min = -1.; s.slider_max = 2.
    v = full[keys[0]]; w, d = attrs(v); ip = np.zeros(len(v), bool)
    for a, b in pipes: ip[a:b] = True
    attr(o, "wear", np.where(ip, np.clip(w * 1.3 + .25 * (noise(v, 40, 5) > .15), 0, 1), w)); attr(o, "dirt", d)
    if sub: s = o.modifiers.new("sub", "SUBSURF"); s.levels = 0; s.render_levels = sub; s.boundary_smooth = "PRESERVE_CORNERS"
    FULL[name] = (o, full, m); return o
def soft(n, attrs, mats, states=None, **kw): d = pick(n); st = d["states"]; st = states(st) if states else st; return finish(mesh_of(d), st, d["seams"], attrs, "LIVING_" + n, mats, **kw)
def arm_attrs(v):
    L, F, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; top = ss(.565, .607, z); front = ss(-.05, .17, F); n = noise(v, 9, 3) * .5 + .5; n2 = noise(v, 30, 4) * .5 + .5
    w = top * front * (.45 + .75 * n) + ss(.30, .325, F) * ss(.53, .60, z) * .55 * n2; w += .5 * top * np.exp(-((L - A["inner"] - .01) / .02) ** 2) * front
    d = .30 * ss(.30, .13, z) * n + top * front * .20 * n2 + .55 * ss(.45, .40, z) * ss(.35, .28, L) * 0 + .22 * ss(.55, .75, n); return np.clip(w, 0, 1), np.clip(d, 0, 1)
def press_shape(v, side, wall=None):
    """palm at |L| .35, F .10-.20 presses 14 mm, fingers curl over the front edge; padding bulges a little around it"""
    L, F, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; top = ss(.50, .60, z); a = np.exp(-(((F - .165) / .075) ** 2) ** 1.3 - (((L - .350) / .058) ** 2) ** 1.3); b = .35 * np.exp(-((F - .27) / .06) ** 2 - ((L - .352) / .05) ** 2); ring = np.exp(-((np.hypot((F - .165) / .13, (L - .35) / .09) - 1.) / .28) ** 2)
    o = v.copy(); o[:, 2] -= top * (.0145 * a + .0145 * b - .0022 * ring); o[:, 0] += np.sign(v[:, 0]) * np.sign(L - .3485) * .003 * a * ss(.53, .58, z) * ss(.03, .07, np.abs(L - .3485)); return o

def seat_attrs(v):
    L, F, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; top = ss(.38, .43, z); n = noise(v, 8, 6) * .5 + .5; n2 = noise(v, 26, 7) * .5 + .5
    return np.clip(top * (np.exp(-(L / .17) ** 2 - ((F - .05) / .2) ** 2) * (.2 + .6 * n) + ss(.24, .34, F) * .45 * n2), 0, 1), np.clip(.25 * ss(.5, .8, n) + .4 * ss(.24, .27, L) * n2 + .3 * top * ss(.62, .8, n2), 0, 1)
def back_attrs(v): n = noise(v, 6, 9) * .5 + .5; n2 = noise(v, 25, 10) * .5 + .5; t = ss(.88, .97, v[:, 2]); return np.clip(t * (.25 + .6 * n), 0, 1), np.clip(.25 * ss(.5, .8, n) + .35 * ss(.3, .13, v[:, 2]) * n2, 0, 1)
def cb_attrs(v): n = noise(v, 7, 12) * .5 + .5; n2 = noise(v, 25, 13) * .5 + .5; c = np.exp(-(v[:, 0] / .15) ** 2); return np.clip(ss(.80, .95, v[:, 2]) * c * (.3 + .7 * n) + .35 * n2 * c, 0, 1), np.clip(.45 * ss(.82, .95, v[:, 2]) * c * n + .25 * ss(.5, .8, n2), 0, 1)
def surf_pts(name, dens, mask, seed, count=0):
    """random points on faces (excluding piping). returns points, normals per state, in chair-local"""
    q, full, m = FULL[name]; r = np.random.default_rng(seed); keys = list(full); F = np.array([f for f, k in zip(m.f, m.m) if k < 2 and len(f) == 4]); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); V = full[keys[0]]; a = V[T]; c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); ar = np.linalg.norm(c, axis=1) / 2
    w = ar * mask(a.mean(1), c / (2 * ar[:, None] + 1e-12)); n = count or int(w.sum() * dens); t = r.choice(len(T), n, p=w / w.sum()); u, s = r.random(n), r.random(n); k = u + s > 1; u[k], s[k] = 1 - u[k], 1 - s[k]; out = {}
    for key in keys:
        a = full[key][T[t]]; nn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12; out[key] = (a[:, 0] + u[:, None] * (a[:, 1] - a[:, 0]) + s[:, None] * (a[:, 2] - a[:, 0]), nn)
    return out, r
def gn_hair(o, rad, mat):
    g = bpy.data.node_groups.get("LIVING_edges_to_hair")
    if not g:
        g = bpy.data.node_groups.new("LIVING_edges_to_hair", "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        i, o_ = g.nodes.new("NodeGroupInput"), g.nodes.new("NodeGroupOutput"); c = g.nodes.new("GeometryNodeMeshToCurve"); r = g.nodes.new("GeometryNodeSetCurveRadius"); s = g.nodes.new("GeometryNodeSetMaterial")
        g.links.new(i.outputs[0], c.inputs[0]); g.links.new(c.outputs[0], r.inputs[0]); r.inputs["Radius"].default_value = rad; g.links.new(r.outputs[0], s.inputs[0]); s.inputs["Material"].default_value = mat; g.links.new(s.outputs[0], o_.inputs[0])
    md = o.modifiers.new("hair", "NODES"); md.node_group = g
def fuzz(name, dens, mask, length, seed, rad=2.2e-5, mat=None):
    out, r = surf_pts(name, dens, mask, seed); keys = list(out); n = len(out[keys[0]][0]); L = length * (0.35 + r.gamma(1.6, .45, n)).clip(.3, 3)[:, None]; d1 = r.normal(0, .8, (n, 3)); d2 = r.normal(0, 1.1, (n, 3)); d3 = r.normal(0, 1.2, (n, 3)); lie = r.random(n)[:, None] ** 1.5; V = {}
    for k in keys:
        p, nn = out[k]; a = nn * (.15 + .85 * lie) + d1 * .55; b = nn * (.1 + .5 * lie) + d1 * .4 + d2 * .6 - np.array([0, 0, .25]); c = d2 * .5 + d3 * .6 - np.array([0, 0, .35]) + nn * .1; q0 = p - nn * 3e-4; q1 = q0 + a * L * .4; q2 = q1 + b * L * .33; q3 = q2 + c * L * .27
        V[k] = TR(np.stack([q0, q1, q2, q3], 1).reshape(-1, 3))
    me = bpy.data.meshes.new(name + "_fuzz"); i = np.arange(n) * 4; me.from_pydata(V[keys[0]].tolist(), np.concatenate([np.stack([i + j, i + j + 1], 1) for j in range(3)]).tolist(), []); o = bpy.data.objects.new(name + "_fuzz", me); C.objects.link(o)
    if len(keys) > 1:
        o.shape_key_add(name="Basis")
        for k in keys[1:]: s = o.shape_key_add(name=k); s.data.foreach_set("co", V[k].astype(np.float32).ravel()); s.slider_min = -1; s.slider_max = 2
    gn_hair(o, rad, mat); log("fuzz", name, n); return o
def pills(name, count, mask, seed):
    out, r = surf_pts(name, 1., mask, seed, count)
    keys = list(out); n = len(out["rest"][0]); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); b = bpy.context.object; bv = verts(b); bf = [list(p.vertices) for p in b.data.polygons]; bpy.data.objects.remove(b); R = .00035 + .00055 * r.random(n) ** 2; V = {k: [] for k in keys}; f = []
    for i in range(n):
        q = bv * (1 + .35 * noise(bv + i * 3.1, 2.2, i % 50)[:, None]) * [1 + .5 * r.random(), 1 + .3 * r.random(), .75]; f += [[a + i * len(bv) for a in x] for x in bf]
        for k in keys: V[k].append(TR(q * R[i] + out[k][0][i] + out[k][1][i] * R[i] * .5))
    me = bpy.data.meshes.new(name + "_pills"); me.from_pydata(np.concatenate(V[keys[0]]).tolist(), [], f); me.polygons.foreach_set("use_smooth", [True] * len(f)); me.materials.append(pm.mat); o = bpy.data.objects.new(name + "_pills", me); C.objects.link(o)
    if len(keys) > 1:
        o.shape_key_add(name="Basis")
        for k in keys[1:]: s = o.shape_key_add(name=k); s.data.foreach_set("co", np.concatenate(V[k]).astype(np.float32).ravel()); s.slider_min = -1; s.slider_max = 2
    return o

if WHAT == "chair":
    CL = fabric("chair_cloth", "rough_linen", (.27, .27), (.205, .185, .105), sat=0., pivot=.40, scale=.74, nstr=1.5, rough=.88, sheen=.32, sheen_tint=(.95, .9, .75), worn_tint=(.235, .20, .115), contrast=1.7, slub=1.)
    PIPE = fabric("chair_piping", "rough_linen", (.27, .27), (.185, .163, .092), sat=0., pivot=.40, scale=.74, nstr=1.5, rough=.85, sheen=.25, worn_tint=(.33, .29, .19), contrast=1.7); MATS = [CL, CL, PIPE]
    for s_ in "LR": soft("chair_arm_" + s_, arm_attrs, MATS, lambda st: {"rest": st["rest"], "press": press_shape(st["rest"], 0)}, calm=lambda v: .9 * ss(.50, .59, v[:, 2]))      # flat where the hands lie
    soft("chair_seat", seat_attrs, MATS); soft("chair_back", back_attrs, MATS); soft("chair_backcushion", cb_attrs, MATS)
    # ---- front rail, deck, underside, legs ----
    m = M(); nx, nz = 56, 18; X, Z = np.meshgrid(np.linspace(-.274, .274, nx), np.linspace(0, 1, nz)); z = .130 + .158 * Z; bul = .006 * (1 - (2 * Z - 1) ** 4) * (1 - (X / .274) ** 8); pts = np.stack([X, np.full_like(X, RL["front"] - .006) + bul, z], -1).reshape(-1, 3)
    pts[:, 1] += .0016 * noise(pts * [1, 1, .35], 22, 20) + .0008 * noise(pts, 60, 21); I = m.add(pts).reshape(nz, nx); m.grid(I, np.stack([X, z], -1) + 12., 0, True); J = m.add(np.stack([X[0], np.full(nx, -.3), np.full(nx, .286)], 1)); e = np.stack([I[-1], J]); m.grid(e, np.zeros((2, nx, 2)), 0, True)
    K = m.add(np.stack([X[0], np.full(nx, -.3), np.full(nx, .131)], 1)); m.grid(np.stack([K, I[0]]), np.zeros((2, nx, 2)), 0, True); v = np.concatenate(m.v)
    finish(m, {"rest": v}, [(I[0], False), (I[-1], False)], lambda v: (np.zeros(len(v)), np.clip(.5 * ss(.22, .13, v[:, 2]) * (noise(v, 20, 3) * .5 + .6), 0, 1)), "LIVING_chair_rail", MATS)
    kw = N("chair_leg"); uv = kw.n("Mapping", {0: kw.n("TexCoord").outputs[3], 3: (6, 6, 1.2)}).outputs[0]; g_ = kw.noise(9, 6, .65, uv, dist=1.2); cw = kw.ramp(g_, [(.3, (.075, .034, .016)), (.55, (.15, .07, .032)), (.75, (.21, .105, .05))]); ed = kw.math("MULTIPLY", kw.attr("wear"), kw.rng(kw.noise(140, 3), .4, .6)); cw = kw.mix(ed, cw, (.36, .23, .13))
    kw.surf(kw.n("BsdfPrincipled", {"Base Color": cw, "Roughness": kw.rng(g_, .3, .7, .32, .55), "Coat Weight": .15, "Normal": kw.n("Bump", {"Strength": .25, "Distance": .0006, "Height": g_}).outputs[0]}))
    for i, (L, F, sx, sy) in enumerate(((-.36, .265, -.012, .012), (.36, .265, .012, .012), (-.35, -.44, -.012, -.05), (.35, -.44, .012, -.05))):
        m = M(); zs = np.linspace(.136, 0., 14); k = 20; th = np.linspace(0, 2 * np.pi, k + 1)[:-1]; rows = []
        for z in zs: t = 1 - z / .136; r = (.024 - .0095 * t + .0012 * math.sin(t * 9)) * (.86 if t > .97 else 1.); sq = (np.abs(np.cos(th)) ** 4 + np.abs(np.sin(th)) ** 4) ** (-.25); rows.append(m.add(np.stack([L + sx * t + r * sq * np.cos(th), F + sy * t + r * sq * np.sin(th), np.full(k, z)], 1)))
        I = np.array(rows); I = np.concatenate([I, I[:, :1]], 1); m.grid(I, np.zeros((*I.shape, 2)), 0, True); c = m.add([[L + sx, F + sy, zs[-1]]])[0]
        for j in range(k): m.f.append([int(I[-1, j + 1]), int(I[-1, j]), int(c)]); m.uv.append([(0, 0)] * 3); m.m.append(0)
        o = m.obj(f"LIVING_chair_leg{i}", [kw.mat], C); v = verts(o); attr(o, "wear", np.clip(ss(.05, .0, v[:, 2]) * .8 + (noise(v, 60, i) > .35) * .7, 0, 1)); set_verts(o, TR(v))

    fz = N("chair_fuzz"); fz.surf(fz.n("MixShader", {0: .45, 1: fz.n("BsdfDiffuse", {0: (.34, .30, .19)}), 2: fz.n("BsdfTranslucent", {0: (.42, .37, .24)})}))
    pm = N("chair_pill"); pm.surf(pm.n("BsdfPrincipled", {"Base Color": pm.mix(pm.rng(pm.noise(900, 2), .3, .7), (.19, .17, .10), (.30, .27, .17)), "Roughness": 1., "Sheen Weight": .6, "Sheen Roughness": .5, "Normal": pm.n("Bump", {"Strength": .8, "Distance": .0003, "Height": pm.noise(4000, 2)}).outputs[0]}))
    k_ = .35 if FAST else 1.
    for s_, nm in ((-1, "LIVING_chair_arm_L"), (1, "LIVING_chair_arm_R")):
        fuzz(nm, 330000 * k_, lambda c, n: ss(.40, .56, c[:, 2]) * ss(-.40, -.05, c[:, 1]) * (.35 + .65 * ss(.02, .30, .5 + .5 * noise(c, 25, 3))) * (1 - .75 * arm_attrs(c)[0]), .0021, 30 + s_, mat=fz.mat)
        pills(nm, 420, lambda c, n: ss(.42, .55, c[:, 2]) * ss(-.30, .0, c[:, 1]) * ss(.45, .75, .5 + .5 * noise(c, 18, 8)) * (np.where(c[:, 2] > .59, .5, 1.)), 40 + s_)
    fuzz("LIVING_chair_seat", 170000 * k_, lambda c, n: ss(.36, .42, c[:, 2]) * ss(-.12, .12, c[:, 1]) * (.3 + .7 * ss(.3, .7, .5 + .5 * noise(c, 20, 5))), .0023, 50, mat=fz.mat); pills("LIVING_chair_seat", 380, lambda c, n: ss(.38, .42, c[:, 2]) * ss(-.05, .2, c[:, 1]) * ss(.4, .7, .5 + .5 * noise(c, 15, 9)), 51)
    fuzz("LIVING_chair_backcushion", 70000 * k_, lambda c, n: ss(.5, .85, c[:, 2]), .0025, 52, mat=fz.mat); fuzz("LIVING_chair_back", 50000 * k_, lambda c, n: ss(.85, .95, c[:, 2]), .0025, 53, mat=fz.mat)

else:
    SC = fabric("sofa_cloth", "poly_wool_herringbone", (.27, .276), (.37, .32, .245), sat=0., pivot=.165, scale=.80, nstr=1.2, rough=.92, sheen=.28, worn_tint=(.43, .38, .30), contrast=1.5, slub=.7); SP = fabric("sofa_piping", "poly_wool_herringbone", (.27, .276), (.32, .275, .21), sat=0., pivot=.165, scale=.80, nstr=1.2, rough=.92, sheen=.2, worn_tint=(.46, .41, .33), contrast=1.5); MT = [SC, SC, SP]
    def gen(zt, sd):
        def f(v): n = noise(v, 6, sd) * .5 + .5; n2 = noise(v, 24, sd + 1) * .5 + .5; t = ss(zt - .06, zt, v[:, 2]); return np.clip(t * (.15 + .55 * ss(.4, .8, n)) * n2 * 1.3, 0, 1), np.clip(.45 * ss(.55, .85, n) * n2 + .35 * ss(.25, .10, v[:, 2]) * n, 0, 1)
        return f
    soft("sofa_arm_L", gen(.62, 3), MT); soft("sofa_arm_R", gen(.62, 4), MT); soft("sofa_seat0", gen(.45, 5), MT); soft("sofa_seat1", gen(.45, 6), MT); soft("sofa_back", gen(.84, 7), MT); soft("sofa_bc0", gen(.90, 8), MT); soft("sofa_bc1", gen(.90, 9), MT)
    m = M(); nx, nz = 120, 14; X, Z = np.meshgrid(np.linspace(-.855, .855, nx), np.linspace(0, 1, nz)); z = .085 + .20 * Z; p = np.stack([X, .395 + .007 * (1 - (2 * Z - 1) ** 4) + 0 * X, z], -1).reshape(-1, 3); p[:, 1] += .002 * noise(p * [1, 1, .35], 15, 20); I = m.add(p).reshape(nz, nx); m.grid(I, np.stack([X, z], -1) + 12., 0, True); J = m.add(np.stack([X[0], np.full(nx, -.35), np.full(nx, .284)], 1)); m.grid(np.stack([I[-1], J]), np.zeros((2, nx, 2)), 0, True); K = m.add(np.stack([X[0], np.full(nx, -.35), np.full(nx, .086)], 1)); m.grid(np.stack([K, I[0]]), np.zeros((2, nx, 2)), 0, True); v = np.concatenate(m.v); finish(m, {"rest": v}, [(I[0], False)], gen(.9, 10), "LIVING_sofa_rail", MT)
    kf = plain("sofa_foot", (.018, .013, .010), .45, bump=.3)
    for i, (x, y) in enumerate(((-.93, .36), (.93, .36), (-.93, -.36), (.93, -.36), (0, .33))): m = M(); th = np.linspace(0, 2 * np.pi, 25)[:-1]; I = np.array([m.add(np.stack([x + r_ * np.cos(th), y + r_ * np.sin(th), np.full(24, z)], 1)) for r_, z in ((.028, .09), (.026, .05), (.021, .006), (.018, 0.))]); I = np.concatenate([I, I[:, :1]], 1); m.grid(I, np.zeros((*I.shape, 2)), 0); o = m.obj(f"LIVING_sofa_foot{i}", [kf], C); set_verts(o, TR(verts(o)))
    # scatter cushions: rust linen, cream knit
    zero = lambda v: (np.clip(.4 * ss(.3, .8, noise(v, 9, 3)), 0, 1), np.clip(.35 * ss(.3, .8, noise(v, 6, 4)), 0, 1))
    P0 = fabric("pillow_rust", "rough_linen", (.27, .27), (.33, .115, .035), sat=0., pivot=.40, scale=.9, nstr=1.3, rough=.9, sheen=.3, worn_tint=(.42, .20, .09), contrast=1.6, slub=.7); P1 = fabric("pillow_cream", "knitted_fleece", (.266, .27), (.50, .45, .36), sat=0., pivot=.35, scale=1., nstr=1.6, rough=.95, sheen=.5, contrast=1.3)
    soft("pillow0", zero, [P0, P0, P0], rad=.0036); soft("pillow1", zero, [P1, P1, P1], rad=.0022)
    # plaid throw
    BL = fabric("throw", "wool_boucle", (.315, .39), (.5, .5, .5), sat=1., gain=.80, rough=.97, sheen=.5, nstr=1.6, trans=.10); d = pick("blanket"); o = finish(mesh_of(d), d["states"], [], zero, "LIVING_throw", [BL, BL, BL]); s = o.modifiers.new("t", "SOLIDIFY"); s.thickness = .0028; s.offset = 0; o.modifiers.move(1, 0)
    fr = d["fringe"]; n, k, _ = fr.shape; pts = TR(fr.reshape(-1, 3)).reshape(n, k, 3); r = np.random.default_rng(4); c = np.where(r.random((n, 1)) < .5, [[.50, .46, .40]], [[.030, .028, .030]]); c = np.repeat(np.where(r.random((n // 9 + 1, 1)) < .55, [[.50, .46, .40]], [[.032, .030, .032]]), 9, 0)[:n]; ft = N("throw_fringe"); ft.surf(ft.n("BsdfPrincipled", {"Base Color": ft.n("Attribute", attribute_name="tint").outputs[0], "Roughness": 1., "Sheen Weight": .4})); curves("LIVING_throw_fringe", pts, .00055, ft.mat, c * r.uniform(.8, 1.2, (n, 1)), C)
    tf = N("throw_fuzz"); tf.surf(tf.n("MixShader", {0: .5, 1: tf.n("BsdfDiffuse", {0: (.40, .37, .33)}), 2: tf.n("BsdfTranslucent", {0: (.50, .46, .40)})})); k_ = .35 if FAST else 1.; fuzz("LIVING_throw", 60000 * k_, lambda c, n: 1 + 0 * c[:, 2], .0042, 71, 3.2e-5, tf.mat)
    sf = N("sofa_fuzz"); sf.surf(sf.n("MixShader", {0: .5, 1: sf.n("BsdfDiffuse", {0: (.42, .37, .29)}), 2: sf.n("BsdfTranslucent", {0: (.5, .44, .34)})}))
    for n in ("sofa_seat0", "sofa_seat1", "sofa_bc0", "sofa_bc1", "sofa_arm_R"): fuzz("LIVING_" + n, 24000 * k_, lambda c, n: ss(.38, .46, c[:, 2]) * ss(-.30, .05, c[:, 1] + .5 * c[:, 2] - .1), .0026, 81, 3e-5, sf.mat)
save("LIVING_" + WHAT)
