p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)>=1,a; s=s.replace(a,b)
R("beat=.0028","beat=.0042"); R("count=2600","count=3400"); R("lum ** .62","lum ** .95"); R("gain=r.lognormal(0, .45, M)","gain=r.lognormal(0, .8, M)")
R("late = r.random(N) < .22; birth[late] = beat + r.uniform(.001, .030, late.sum())","late = r.random(N) < .34; birth[late] = beat + .055 * r.random(late.sum()) ** 1.4")
s=s.rstrip()+'''

# ------------------------------------------------------------------ water blown off the blades
def drop_mat():
    m = bpy.data.materials.get("SPARKS_Water")
    if m: return m
    m = bpy.data.materials.new("SPARKS_Water"); nt = _nodes(m); nt.nodes.clear(); g = nt.nodes.new("ShaderNodeBsdfGlass"); g.inputs["IOR"].default_value = 1.33; g.inputs["Roughness"].default_value = 0
    # light must reach things behind the spray: shadow rays pass
    t = nt.nodes.new("ShaderNodeBsdfTransparent"); lp = nt.nodes.new("ShaderNodeLightPath"); mx = nt.nodes.new("ShaderNodeMixShader"); nt.links.new(lp.outputs["Is Shadow Ray"], mx.inputs[0]); nt.links.new(g.outputs[0], mx.inputs[1]); nt.links.new(t.outputs[0], mx.inputs[2])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0]); return m
def drop_group():
    g = bpy.data.node_groups.get("SPARKS_Drops")
    if g: return g
    g = _group("SPARKS_Drops"); N, L = g.nodes.new, g.links.new; i = N("NodeGroupInput"); o = N("NodeGroupOutput"); sel, df = _this_frame(g, i.outputs[0])
    vm = N("ShaderNodeVectorMath"); vm.operation = 'SCALE'; L(_attr(g, "vel", 'FLOAT_VECTOR'), vm.inputs[0]); L(df, vm.inputs["Scale"]); sp = N("GeometryNodeSetPosition"); L(sel, sp.inputs[0]); L(vm.outputs[0], sp.inputs["Offset"])
    ic = N("GeometryNodeMeshIcoSphere"); ic.inputs["Radius"].default_value = 1; ic.inputs["Subdivisions"].default_value = 3; ss = N("GeometryNodeSetShadeSmooth"); L(ic.outputs[0], ss.inputs[0]); sm = N("GeometryNodeSetMaterial"); L(ss.outputs[0], sm.inputs[0]); sm.inputs["Material"].default_value = drop_mat()
    al = N("FunctionNodeAlignRotationToVector"); al.axis = 'Z'; L(_attr(g, "vel", 'FLOAT_VECTOR'), al.inputs["Vector"])
    io = N("GeometryNodeInstanceOnPoints"); L(sp.outputs[0], io.inputs["Points"]); L(sm.outputs[0], io.inputs["Instance"]); L(al.outputs[0], io.inputs["Rotation"]); L(_attr(g, "size", 'FLOAT_VECTOR'), io.inputs["Scale"]); L(io.outputs[0], o.inputs[0]); return g

def blade_frames():
    """tsuba, blade direction, edge direction, tip for A and B in CLASH (from POSE's anchors)"""
    A = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "anchors.json"))); out = []
    for w in "AB":
        a = A[w + "_CLASH"]; p, t, e = [np.array(a[k], float) for k in ("tsuba", "tip", "edge_dir")]; z = t - p; L = np.linalg.norm(z); z /= L; e -= z * e.dot(z); e /= np.linalg.norm(e); out.append((p, z, e, L))
    return out

def blow_build(coll, t_of_frame, frames, blades, origin=ORIGIN, seed=SEED + 3, beads=620, mist=5200, wave=260., tag=""):
    """blades: [(tsuba, dir, edge, length)]. The blow runs along the steel at `wave` m/s; each bead lets go as it passes, stretches, tears and the
    crumbs open into a ring round each blade. Before contact the beads sit on the steel (WET owns the resting beads; these start 1.5 ms before release)."""
    r = np.random.default_rng(seed); O = np.array(origin); P, U, R0, TB, TAU, OSC = [], [], [], [], [], []
    for b, (p, z, e, L) in enumerate(blades):
        x = np.cross(z, e); n = beads + mist; ism = np.arange(n) >= beads
        s = r.uniform(.03, .985, n) * L; s[ism] = np.where(r.random(mist) < .55, np.clip(np.linalg.norm(O - p) + r.normal(0, .11, mist), .02, L * .98), s[ism])
        w = r.uniform(-.012, .012, n); side = r.choice([-1, 1], n); q = p + z * s[:, None] + e * w[:, None] + x * (side * .0045)[:, None]
        # uneven: water sat in rows and patches
        patch = .5 + .5 * np.sin(s * 95 + b) * np.sin(s * 41 + 2 * b); keep = r.random(n) < .30 + .70 * patch; q, s, w, side, ism = q[keep], s[keep], w[keep], side[keep], ism[keep]; n = len(q)
        dist = np.abs(s - np.linalg.norm(O - p)); near = np.exp(-dist / .16)
        # opens as a flat ring across the blade: mostly off the flats, thrown forward over the edge and back over the spine
        a = r.normal(0, .55, n); d = x * (side * np.cos(a))[:, None] + e * np.sin(a)[:, None] + z * (np.sign(s - np.linalg.norm(O - p)) * r.uniform(.0, .45, n))[:, None] + r.normal(0, .10, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        v = np.where(ism, r.lognormal(math.log(4.6), .42, n), r.lognormal(math.log(2.1), .38, n)) * (.42 + .95 * near)
        P.append(q); U.append(d * v[:, None]); R0.append(np.where(ism, np.clip(r.lognormal(math.log(.00016), .5, n), 6e-5, 6e-4), np.clip(r.lognormal(math.log(.00062), .40, n), 2.5e-4, 1.5e-3)))
        TB.append(dist / wave + r.exponential(.0006, n) + ism * r.exponential(.0012, n)); OSC.append(r.uniform(0, 6.28, n))
    P, U, R0, TB, OSC = map(np.concatenate, (P, U, R0, TB, OSC)); TAU = np.clip(.045 * (R0 / 1.6e-4) ** 1.25, .008, .9); W = np.array([.5, 0, 0])
    V, SZ, VEL, FR = [], [], [], []
    def at(t):
        a = np.maximum(t - TB, 0)[:, None]; T = TAU[:, None]; k = T * (1 - np.exp(-a / T)); return P + (U - W) * k + W * a - np.array([0, 0, G]) * (T * (a - k))
    for f in frames:
        t = t_of_frame(f); m = TB < t
        if not m.any(): continue
        x = at(t)[m]; vel = (at(t_of_frame(f + .5) if f < max(frames) else t) - at(t_of_frame(f - .5) if f > min(frames) else t))[m]; a = (t - TB)[m]; R = R0[m]
        # just torn off: long ligaments; then they ring between cigar and pancake and settle to balls
        om = np.sqrt(8 * .072 / (1000 * R ** 3)); A = 1.1 * np.exp(-a / .0035) + .30 * np.exp(-a / (.012 + R * 20)) * np.cos(om * a + OSC[m]); st = np.clip(1 + A, .62, 2.6)
        ok = x[:, 2] > .002; V.append(x[ok]); VEL.append(vel[ok]); SZ.append(np.stack([R / np.sqrt(st), R / np.sqrt(st), R * st], 1)[ok]); FR.append(np.full(ok.sum(), f))
    if not V: return None
    V, SZ, VEL, FR = map(np.concatenate, (V, SZ, VEL, FR)); o = _mesh("SPARKS_Blowoff" + tag, V, None, dict(frame=('FLOAT', 'value', FR), size=('FLOAT_VECTOR', 'vector', SZ), vel=('FLOAT_VECTOR', 'vector', VEL)), coll)
    print(f"SPARKS blow-off {len(P)} drops"); return _gn(o, drop_group())
def blowoff(S, **k):
    c = bpy.data.collections.get("SPARKS_WATER") or bpy.data.collections.new("SPARKS_WATER")
    if c.name not in S.scene.collection.children: S.scene.collection.children.link(c)
    return blow_build(c, clock(S.id), range(0, S.n + 2), blade_frames(), origin=contact()[0], **k)
'''
open(p,'w',encoding='utf-8').write(s)
