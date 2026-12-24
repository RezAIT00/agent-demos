p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)==1,a; s=s.replace(a,b)
R("    out += flash(coll, Ts, S, power, glow, tag); return S, out","    out += flash(coll, Ts, S, power, glow, tag)\n    ch = chips(coll, Ts, S, glow, tag); return S, out + ([ch] if ch else [])")
i=s.index("def contact():")
s=s[:i]+'''def chip_mat():
    m = bpy.data.materials.get("SPARKS_Chip")
    if m: return m
    m = bpy.data.materials.new("SPARKS_Chip"); nt = _nodes(m); nt.nodes.clear(); a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_type = 'INSTANCER'; a.attribute_name = "glow"; b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (.30, .29, .28, 1); b.inputs["Metallic"].default_value = 1; b.inputs["Roughness"].default_value = .38; nt.links.new(a.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(b.outputs[0], o.inputs[0]); m.cycles.emission_sampling = 'NONE'; return m
def chip_group():
    g = bpy.data.node_groups.get("SPARKS_Chips")
    if g: return g
    r = np.random.default_rng(3); me = bpy.data.meshes.new("SPARKS_chip"); a = np.sort(r.uniform(0, 6.28, 9)); q = r.uniform(.45, 1.1, 9)      # a torn sliver, thicker on one side
    V = [(math.cos(x) * k * 1.0, math.sin(x) * k * .45, z * (.10 + .10 * math.cos(x)) + .12 * math.cos(x * 2)) for z in (-1, 1) for x, k in zip(a, q)]; me.from_pydata(V, [], [tuple(range(8, -1, -1)), tuple(range(9, 18))] + [(i, (i + 1) % 9, 9 + (i + 1) % 9, 9 + i) for i in range(9)]); me.materials.append(chip_mat())
    ob = bpy.data.objects.new("SPARKS_chip", me)
    g = _group("SPARKS_Chips"); N, L = g.nodes.new, g.links.new; i = N("NodeGroupInput"); o = N("NodeGroupOutput"); sel, df = _this_frame(g, i.outputs[0])
    vm = N("ShaderNodeVectorMath"); vm.operation = 'SCALE'; L(_attr(g, "vel", 'FLOAT_VECTOR'), vm.inputs[0]); L(df, vm.inputs["Scale"]); sp = N("GeometryNodeSetPosition"); L(sel, sp.inputs[0]); L(vm.outputs[0], sp.inputs["Offset"])
    oi = N("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = ob; er = N("FunctionNodeEulerToRotation"); L(_attr(g, "rot", 'FLOAT_VECTOR'), er.inputs[0])
    io = N("GeometryNodeInstanceOnPoints"); L(sp.outputs[0], io.inputs["Points"]); L(oi.outputs["Geometry"], io.inputs["Instance"]); L(er.outputs[0], io.inputs["Rotation"]); L(_attr(g, "size", 'FLOAT'), io.inputs["Scale"]); L(io.outputs[0], o.inputs[0]); return g
def chips(coll, Ts, S, glow, tag, count=46):
    """slivers of steel torn out of the two edges: tumbling, red hot, going dark"""
    r = np.random.default_rng(S["seed"] + 21); n, u, h = S["basis"]; O = S["origin"]; K = count; fr = sorted(Ts)
    D = r.normal(0, 1, (K, 3)); D -= (D @ n)[:, None] * n * .3; D += u * .5; D /= np.linalg.norm(D, axis=1)[:, None]; v0 = D * np.clip(r.lognormal(math.log(4.2), .5, K), 1.2, 14)[:, None]
    tb = S["beat"] + r.exponential(.0018, K); late = r.random(K) < .3; tb[late] += r.uniform(.004, .03, late.sum()); sz = np.clip(r.lognormal(math.log(.00055), .5, K), .0003, .0018); w = r.normal(0, 1, (K, 3)) * r.uniform(60, 420, K)[:, None]; r0 = r.uniform(0, 6.28, (K, 3))
    T0 = r.uniform(1450, 2050, K); tc = .035 * (sz / .0006) ** 1.1 * r.uniform(.6, 1.6, K); td = .35 * (sz / .0006); V, VE, RO, SZ, GL, FR = [], [], [], [], [], []
    for k, f in enumerate(fr):
        a = Ts[f] - tb; m = a > 0
        if not m.any(): continue
        kk = td * (1 - np.exp(-np.maximum(a, 0) / td)); x = O + v0 * kk[:, None] - np.outer(.5 * np.maximum(a, 0) ** 2 * G, (0, 0, 1)); dT = (Ts[fr[min(k + 1, len(fr) - 1)]] - Ts[fr[max(k - 1, 0)]]) / 2
        T = 500 + (T0 - 500) * np.exp(-np.maximum(a, 0) / tc); rgb, lum = blackbody(T); m &= x[:, 2] > 0
        V.append(x[m]); VE.append((v0 * np.exp(-np.maximum(a, 0) / td)[:, None] * dT)[m]); RO.append((r0 + w * np.maximum(a, 0)[:, None])[m]); SZ.append(sz[m]); GL.append((rgb * (lum ** .8 * 26 * glow)[:, None])[m]); FR.append(np.full(m.sum(), f))
    if not V: return None
    V, VE, RO, SZ, GL, FR = map(np.concatenate, (V, VE, RO, SZ, GL, FR))
    o = _mesh("SPARKS_Chips" + tag, V, None, dict(frame=('FLOAT', 'value', FR), size=('FLOAT', 'value', SZ), vel=('FLOAT_VECTOR', 'vector', VE), rot=('FLOAT_VECTOR', 'vector', RO), glow=('FLOAT_COLOR', 'color', np.concatenate([GL, np.ones((len(GL), 1))], 1))), coll); return _gn(o, chip_group())

'''+s[i:]
open(p,'w',encoding='utf-8').write(s)
