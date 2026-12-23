"""Steam, blown sand and dust as soft animated cards (no volumes). cards(name, coll, centres, w, h, yaw, col, dens, speed, scale, rise)"""
from a2lib import *
def material(name, col, dens=.6, speed=.12, scale=1., rise=True, glow=0., cut=(.44, .74)):
    """uv 0..1 on every card. rise: noise scrolls up (steam), else along u (wind)"""
    g = mat(name); u = g.uv(); r = g.attr("rnd"); f = g.n("ShaderNodeValue"); f.outputs[0].default_value = 0; d = f.outputs[0].driver_add("default_value").driver; d.type = "SCRIPTED"; d.expression = "frame/30"; T = S(g, f.outputs[0]) * speed
    x, y = u.x, u.y; q = g.xyz(x * (2.1 * scale if rise else 1.3 * scale) - (T * 0 if rise else T), y * (1.5 * scale if rise else 2.6 * scale) - (T if rise else T * 0), r * 57.3); w = g.noise(q, 1.0, 3, .5, color=False); n = g.noise(q + g.xyz(w * .55, w * .45, 0), 2.0, 6, .58, .35)
    ex = (x * (1 - x) * 4) ** .9; ey = (y.ss(0., .10) * y.ss(1., .30)) if rise else (y.ss(0., .05) * y.ss(1., .12)); a = (n.ss(*cut) * ex * ey * dens).min(.95); a = a * g.map(r, 0, 1, .55, 1.15)
    body = g.mixs(g.shader("BsdfDiffuse", Color=(*col, 1)), g.shader("BsdfTranslucent", Color=(*col, 1)), .5)
    if glow: body = g.adds(body, g.shader("Emission", Color=(*col, 1), Strength=glow))
    m = g.out(g.mixs(g.shader("BsdfTransparent", Color=(1, 1, 1, 1)), body, a)); return m
def cards(name, coll, P, w, h, yaw, m, rng, curl=.18, base=True, lean=0.):
    """P (n,3) base centre (or centre) of each card; yaw = direction of the card's width, radians from +X"""
    n = len(P); w, h, yaw = (np.broadcast_to(np.asarray(v, float), (n,)) for v in (w, h, yaw)); b = Build(); s, t = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 6), indexing="ij")
    for i in range(n):
        ph = rng.random() * 6.28; X = (s - .5) * w[i]; Y = curl * h[i] * (np.sin(s * 5 + ph) * .35 * (t + .2) + .5 * t * t * math.sin(ph)); Z = (t - (0 if base else .5)) * h[i]; X = X + lean * Z; c, k = math.cos(yaw[i]), math.sin(yaw[i]); b.grid(np.stack([P[i][0] + c * X - k * Y, P[i][1] + k * X + c * Y, P[i][2] + Z], -1), 0, np.stack([s, t], -1), rnd=rng.random())
    o = b.out(name, [m], coll); o.visible_shadow = False; o.visible_diffuse = False; return o
def grains(name, coll, box0, box1, drift, n, size, m, rng, cyc=(20, 45)):
    """grains blown through a box: start uniformly between box0 and box1 (n,3 arrays or corners), travel `drift` while alive, exact 1800 loop"""
    P = rng.uniform(box0, box1, (n, 3)) if np.ndim(box0) == 1 else box0; me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co", P.astype(np.float32).ravel())
    for nm, v in (("ph", rng.random(n)), ("sp", rng.integers(*cyc, n).astype(float)), ("q", rng.random(n))): me.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))
    o = bpy.data.objects.new(name, me); coll.objects.link(o); ng = bpy.data.node_groups.new(name + "_GN", "GeometryNodeTree"); ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N, K = ng.nodes, ng.links; gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    def at(nm): a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = "FLOAT"; a.inputs[0].default_value = nm; return a.outputs[0]
    def M(op, a, b=None):
        x = N.new("ShaderNodeMath"); x.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, "links"): K.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    fr = M("MULTIPLY", N.new("GeometryNodeInputSceneTime").outputs["Frame"], 1 / 1800); f = M("FRACT", M("ADD", M("MULTIPLY", fr, at("sp")), at("ph"))); q = at("q"); cx = N.new("ShaderNodeCombineXYZ"); arc = M("MULTIPLY", M("SINE", M("MULTIPLY", f, 3.1416)), M("MULTIPLY", q, drift[3] if len(drift) > 3 else 1.))
    for i in range(2): K.new(M("MULTIPLY", f, drift[i]), cx.inputs[i])
    K.new(M("ADD", M("MULTIPLY", f, drift[2]), arc), cx.inputs[2]); m2p = N.new("GeometryNodeMeshToPoints"); K.new(gi.outputs[0], m2p.inputs[0]); s = N.new("GeometryNodeSetPosition"); K.new(m2p.outputs[0], s.inputs[0]); K.new(cx.outputs[0], s.inputs["Offset"]); ic = N.new("GeometryNodeMeshIcoSphere"); ic.inputs["Radius"].default_value = size; ic.inputs["Subdivisions"].default_value = 1; sm = N.new("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value = m; K.new(ic.outputs[0], sm.inputs[0])
    ip = N.new("GeometryNodeInstanceOnPoints"); K.new(s.outputs[0], ip.inputs["Points"]); K.new(sm.outputs[0], ip.inputs["Instance"]); K.new(M("MULTIPLY", M("ADD", M("MULTIPLY", q, 1.2), .4), M("SINE", M("MULTIPLY", f, 3.1416))), ip.inputs["Scale"]); K.new(ip.outputs[0], go.inputs[0]); md = o.modifiers.new("grains", "NODES"); md.node_group = ng; return o
