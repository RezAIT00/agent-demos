"""Water for every country. Owner: agent 1.   sys.path needs shared/ and lib/.   Wedge-local metres, Z up.

MATERIALS  (all animated by the frame, no keys needed, cheap: no refraction, no caustic noise)
  sea(name, deep, shallow, clear=3.0, chop=1.0, foam=1.0, wind=30)      ocean, harbour. Uses attributes `depth`, `crest`, `foam` if they exist
  river(name, color, speed=1.5, clear=.6, chop=.5, foam=1.0)            needs a UV map in metres: U along the flow, V across. `foam` 0..1 = rapids
  pool(name, color, clear=1.2, ripple=.25)                              paddies, garden ponds, reflecting pool: near mirror
  foam_mask attributes: write `foam` 0..1 per vertex around rocks, hulls and falls and the foam forms there by itself

MESHES
  sheet(name, xs, ys, level, bed, coll, mat)        water grid over a bed; bed(x, y) -> z. Drops dry cells, writes `depth`. Hero area: 0.4-0.8 m cells
  waves(ob, height=.5, length=18, heading=30)       real Gerstner waves (geometry nodes, loops over 1800 frames), dies out in shallow water, writes `crest`
  aquarium(name, coll, side, r0, r1, level, bed)    cut-face water column: glass wall, blue-green volume, moving light shafts, caustic light on
                                                    whatever you put inside, drifting particles. bed(r) -> z along the cut. Cut the wedge's face open there
                                                    with hole_in/hole_out, put reef and fish 1-30 m behind the glass, and give the sea sheet above it visible_shadow=False
  wake(name, coll, length, beam, speed)             boat wake; boat at the origin heading +Y. Parent it to the boat, z a few cm above the water
  fall(name, coll, p0, heading, width, height)      waterfall: tearing curtain, falling clumps, mist. heading = degrees clockwise from +Y the water leaves in
"""
import math, sys, os
import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
from ntree import NT, material
HALF = math.radians(22.5)


# ------------------------------------------------------------------ shading parts
def _dist_fade(t, d0):
    """1 near the camera, 0 far away: small ripples become roughness with distance instead of sparkle."""
    return t.m("DIVIDE", 1., t.m("ADD", 1., t.m("DIVIDE", t.n("CameraData").outputs["View Distance"], d0)))


def _ripples(t, p, time, scales, wind=30., amp=.012, sharp=True):
    """Sum of wind ripples in metres of height. Each layer runs downwind at its own phase speed."""
    a = math.radians(wind); h = None
    for i, L in enumerate(scales):
        c = 1.25 * math.sqrt(L)
        b = a + (.5, -.35, .15, -.7)[i % 4]
        q = t.v("ADD", p, t.xyz(t.mul(time, -c * math.sin(b)), t.mul(time, -c * math.cos(b)), t.mul(time, .12)))
        r = t.n("VectorRotate", rotation_type="Z_AXIS"); t.l(q, r.inputs["Vector"]); r.inputs["Angle"].default_value = b
        q = t.v("MULTIPLY", r.outputs[0], (.55, 1., 1.))                   # crests longer than they are deep
        n = t.noise(q, 1 / L, 1.5, .5, dist=.35)
        if sharp: n = t.m("SUBTRACT", 1., t.m("ABSOLUTE", t.m("MULTIPLY_ADD", n, 2., -1.)))
        n = t.mul(n, L * amp)
        h = n if h is None else t.add(h, n)
    return h


def _foam(t, p, mask, time, size=1.):
    """Lacy foam that opens into holes as the mask falls. Returns 0..1 cover."""
    w = t.v("ADD", p, t.v("SCALE", t.n("TexNoise").outputs[1], 0.))
    nz = t.n("TexNoise"); t.set(nz.inputs["Vector"], p); nz.inputs["Scale"].default_value = .9 / size; nz.inputs["Detail"].default_value = 3
    w = t.v("ADD", t.v("ADD", p, t.v("SCALE", nz.outputs[1], 1.3 * size)), t.xyz(0., 0., t.mul(time, .22 * size)))
    big = t.voro(w, .55 / size, "DISTANCE_TO_EDGE"); small = t.voro(w, 2.3 / size, "DISTANCE_TO_EDGE")
    lace = t.m("MAXIMUM", t.ramp(big, .0, .22, 1., 0.), t.mul(t.ramp(small, .0, .2, 1., 0.), .8))
    grain = t.noise(w, 7. / size, 3, .65)
    pat = t.add(t.mul(lace, .62), t.mul(grain, .38))
    lo = t.m("SUBTRACT", 1., t.m("MULTIPLY", mask, 1.05))
    return t.mul(t.ramp(pat, lo, t.m("ADD", lo, .22)), t.ramp(mask, .01, .12))


def _finish(t, p, h, body, rough, foam, bump_dist=1.):
    nor = t.bump(t.add(h, t.mul(foam, .025)), bump_dist)
    fr = t.n("Fresnel"); fr.inputs["IOR"].default_value = 1.333; t.l(nor, fr.inputs["Normal"])
    gl = t.n("BsdfGlossy"); t.set(gl.inputs["Roughness"], rough); t.l(nor, gl.inputs["Normal"]); gl.inputs["Color"].default_value = (1, 1, 1, 1)
    w = t.mixs(fr.outputs[0], body, gl.outputs[0])
    fm = t.n("BsdfDiffuse"); fm.inputs["Color"].default_value = (.80, .82, .82, 1); t.l(nor, fm.inputs["Normal"])
    return t.mixs(foam, w, fm.outputs[0])


def _body(t, deep, shallow, clear, depth):
    """Colour coming up out of the water. Shallow water is see-through, tinted by how deep it is."""
    k = t.m("SUBTRACT", 1., t.m("EXPONENT", t.m("DIVIDE", depth, -clear)))
    col = t.mix(t.ramp(depth, clear * .5, clear * 4.5), shallow, deep)
    df = t.n("BsdfDiffuse"); t.l(col, df.inputs["Color"])
    tr = t.n("BsdfTransparent"); t.l(t.mix(t.ramp(depth, 0., clear * 1.5), (.97, .99, .98), (.45, .78, .74)), tr.inputs["Color"])
    return t.mixs(k, tr.outputs[0], df.outputs[0])


def _attr_or(t, name, default):
    """Geometry attribute, or a default when the mesh does not carry it (alpha of a missing attribute is 0)."""
    a = t.n("Attribute", attribute_name=name)
    return t.m("ADD", t.mul(a.outputs["Fac"], a.outputs["Alpha"]), t.mul(t.m("SUBTRACT", 1., a.outputs["Alpha"]), default))


def sea(name, deep=(.004, .028, .040), shallow=(.030, .17, .17), clear=3.0, chop=1.0, foam=1.0, wind=30.0, wash=True):
    m, t = material(name); time = t.time(); p = t.n("TexCoord").outputs["Object"]
    depth = _attr_or(t, "depth", 60.)
    fade = _dist_fade(t, 260.)
    h = t.add(t.mul(_ripples(t, p, time, (7.5, 2.6), wind, .016 * chop), t.m("POWER", fade, .35)), t.mul(_ripples(t, p, time, (.9, .33), wind, .020 * chop), fade))
    gust = t.noise(t.v("ADD", t.v("MULTIPLY", p, (1., .45, 1.)), t.xyz(t.mul(time, -4.), 0., 0.)), 1 / 170., 3, .55)      # cat's paws: patches of rough and slick water
    h = t.mul(h, t.ramp(gust, .34, .64, .35, 1.15))
    crest = t.mul(t.ramp(t.attr("crest"), .55, 1.05), foam)
    mask = t.add(t.attr("foam"), t.mul(crest, .75))
    if wash:                                                                   # thin wash lines that run up the shore
        n = t.noise(p, 1 / 9., 2)
        ph = t.m("SINE", t.add(t.mul(depth, 3.2), t.mul(time, 2 * math.pi / 6), t.mul(n, 7.)))
        sh = t.add(t.mul(t.ramp(ph, .35, 1.), t.m("EXPONENT", t.mul(depth, -.9))), t.mul(t.m("EXPONENT", t.mul(depth, -5.)), .9))
        mask = t.add(mask, t.mul(sh, .85 * foam))
    f = _foam(t, p, t.m("MINIMUM", mask, 1.), time)
    rough = t.add(t.mul(t.m("SUBTRACT", 1., fade), .16), t.ramp(gust, .34, .64, .02, .055))
    lift = t.mix(t.mul(t.ramp(t.attr("crest"), .1, .9), .5), deep, shallow)      # light through the thin crests
    t.out(_finish(t, p, h, _body(t, lift, shallow, clear, depth), rough, f))
    return m


def river(name, color=(.030, .050, .032), shallow=None, speed=1.5, clear=.6, chop=.5, foam=1.0):
    shallow = shallow or tuple(min(1, c * 1.9 + .012) for c in color)
    m, t = material(name); time = t.time(); uv = t.n("UVMap").outputs[0]; p = t.n("TexCoord").outputs["Object"]
    depth = _attr_or(t, "depth", 4.)
    rapid = t.m("MINIMUM", t.attr("foam"), 1.)
    bank = t.noise(p, 1 / 14., 2)
    adv = lambda k: t.v("ADD", uv, t.xyz(t.mul(time, -speed * k), 0., t.mul(time, .1 * speed)))
    fade = _dist_fade(t, 170.)
    boil = t.noise(t.v("MULTIPLY", adv(.8), (.45, 1., 1.)), 1 / 4.2, 2, .5, dist=1.4)      # upwellings and shear lines
    rip = t.noise(t.v("MULTIPLY", adv(1.), (.55, 1., 1.)), 1 / .7, 2, .55, dist=.6)
    fine = t.noise(t.v("ADD", p, t.xyz(t.mul(time, .5), 0., t.mul(time, .35))), 1 / .22, 1)
    big = t.noise(t.v("MULTIPLY", adv(.35), (.8, 1., 1.)), 1 / 2.6, 2, .5, dist=.8)
    h = t.add(t.mul(boil, .10 * chop), t.mul(rip, .035 * chop), t.mul(fine, t.mul(fade, .006 * chop)), t.mul(big, t.mul(rapid, .55)))
    mask = t.add(t.mul(rapid, t.ramp(big, .36, .62, .35, 1.)), t.mul(t.m("EXPONENT", t.mul(depth, -9.)), .5 * foam), t.mul(t.ramp(t.mul(boil, bank), .36, .5), .22 * foam))
    f = _foam(t, adv(.9), t.m("MINIMUM", mask, 1.), time, .8)
    t.out(_finish(t, p, h, _body(t, color, shallow, clear, depth), t.add(.03, t.mul(t.m("SUBTRACT", 1., fade), .12)), f))
    return m


def pool(name, color=(.020, .030, .022), shallow=None, clear=1.2, ripple=.25):
    shallow = shallow or tuple(min(1, c * 1.6 + .01) for c in color)
    m, t = material(name); time = t.time(); p = t.n("TexCoord").outputs["Object"]
    depth = _attr_or(t, "depth", 1.5)
    gust = t.ramp(t.noise(t.v("ADD", p, t.xyz(t.mul(time, .9), t.mul(time, .4), 0.)), 1 / 22., 3), .46, .66)      # breeze patches cross a still mirror
    h = t.mul(_ripples(t, p, time, (.8, .3), 60., .010 * ripple), t.m("ADD", .12, gust))
    h = t.add(h, t.mul(t.noise(t.v("ADD", p, t.xyz(0., 0., t.mul(time, .1))), 1 / 3.5, 1), .006 * ripple))
    f = t.val("NO_FOAM", 0.)
    t.out(_finish(t, p, h, _body(t, color, shallow, clear, depth), t.add(.004, t.mul(gust, .03 * ripple)), f))
    return m


# ------------------------------------------------------------------ meshes
def _mesh(name, co, faces, coll, mats=(), attrs=None, uv=None):
    me = bpy.data.meshes.new(name); co, faces = np.asarray(co, np.float32), np.asarray(faces, np.int32)
    me.vertices.add(len(co)); me.vertices.foreach_set("co", co.ravel())
    n = faces.shape[1]
    me.loops.add(faces.size); me.loops.foreach_set("vertex_index", faces.ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set("loop_start", np.arange(0, faces.size, n, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    if uv is not None: me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32)[faces.ravel()].ravel())
    for k, v in (attrs or {}).items(): me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(v, np.float32).ravel())
    me.update(calc_edges=True)
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def _grid(nr, nc):
    i = np.arange((nr - 1) * nc).reshape(nr - 1, nc)[:, :-1].ravel()
    return np.stack([i, i + nc, i + nc + 1, i + 1], 1)


def sheet(name, xs, ys, level, bed, coll, mat, mask=None, foam=None, uv=None):
    """xs, ys: 1D axes. bed(x, y) -> z or None for deep water everywhere. mask(x, y) -> bool keeps cells. foam(x, y) -> 0..1. uv(x, y) -> (u, v)."""
    X, Y = np.meshgrid(xs, ys, indexing="ij"); x, y = X.ravel(), Y.ravel()
    d = np.full(x.shape, 60.) if bed is None else level - np.asarray(bed(x, y), float)
    q = _grid(len(xs), len(ys))
    k = d[q].max(1) > -.05
    if mask is not None: k &= np.asarray(mask(x, y), bool)[q].any(1)
    q = q[k]; used = np.unique(q); re = np.zeros(len(x), np.int64); re[used] = np.arange(len(used)); q = re[q]
    x, y, d = x[used], y[used], np.clip(d[used], 0, 200)
    at = dict(depth=d)
    if foam is not None: at["foam"] = np.clip(foam(x, y), 0, 1)
    return _mesh(name, np.stack([x, y, np.full(len(x), level)], 1), q, coll, [mat], at, np.stack(uv(x, y), 1) if uv else np.stack([y, x], 1))


def _gn(name):
    g = bpy.data.node_groups.get(name)
    if g: return g, True
    g = bpy.data.node_groups.new(name, "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    return g, False


def _sock(g, name, kind, default):
    s = g.interface.new_socket(name, in_out="INPUT", socket_type=kind); s.default_value = default
    return s


def _mod(ob, g, **kw):
    m = ob.modifiers.new(g.name, "NODES"); m.node_group = g
    for it in g.interface.items_tree:
        if getattr(it, "in_out", "") == "INPUT" and it.name in kw: getattr(m.properties.inputs, it.identifier).value = kw[it.name]
    return m


def waves(ob, height=.5, length=18., heading=30., chop=.8, spread=50., count=22, seed=0):
    """height = crest to trough of the big waves, length = longest wavelength (m). Every period divides 60 s, so it loops."""
    g, old = _gn("WS_WAVES")
    if not old:
        for n, k, d in (("height", "NodeSocketFloat", .5), ("length", "NodeSocketFloat", 18.), ("heading", "NodeSocketFloat", 30.), ("chop", "NodeSocketFloat", .8),
                        ("spread", "NodeSocketFloat", 50.), ("count", "NodeSocketInt", 22), ("seed", "NodeSocketInt", 0)): _sock(g, n, k, d)
        g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        t = NT(g); i = t.n("NodeGroupInput").outputs; o = t.n("NodeGroupOutput")
        time = t.n("GeometryNodeInputSceneTime").outputs["Seconds"]
        pos = t.sep(t.n("GeometryNodeInputPosition").outputs[0])
        dep = t.n("GeometryNodeInputNamedAttribute", data_type="FLOAT"); dep.inputs["Name"].default_value = "depth"
        depth = t.m("ADD", t.mul(dep.outputs[0], dep.outputs["Exists"]), t.mul(t.m("SUBTRACT", 1., dep.outputs["Exists"]), 100.))
        a, b = t.n("GeometryNodeRepeatInput"), t.n("GeometryNodeRepeatOutput"); a.pair_with_output(b)
        b.repeat_items.clear(); b.repeat_items.new("VECTOR", "off"); b.repeat_items.new("FLOAT", "crest")
        t.l(i["count"], a.inputs["Iterations"])
        k = a.outputs["Iteration"]
        def rnd(j):
            r = t.n("FunctionNodeRandomValue", data_type="FLOAT"); t.l(k, r.inputs["ID"]); t.set(r.inputs["Seed"], t.m("ADD", i["seed"], float(j))); return r.outputs["Value"]
        L = t.mul(i["length"], t.m("POWER", 2., t.mul(t.add(k, t.mul(rnd(1), .8)), -.24)))
        wn = t.m("DIVIDE", 2 * math.pi, L)
        w0 = 2 * math.pi / 60
        om = t.mul(t.m("ROUND", t.m("DIVIDE", t.m("SQRT", t.mul(wn, 9.81)), w0)), w0)
        ang = t.m("RADIANS", t.add(i["heading"], t.mul(t.m("SUBTRACT", rnd(2), .5), i["spread"], 2.)))
        dx, dy = t.m("SINE", ang), t.m("COSINE", ang)
        amp = t.mul(i["height"], .17, t.m("POWER", t.m("DIVIDE", L, i["length"]), 1.05))
        amp = t.mul(amp, t.m("MINIMUM", 1., t.m("DIVIDE", depth, t.mul(L, .22))))
        th = t.add(t.mul(wn, t.add(t.mul(pos[0], dx), t.mul(pos[1], dy))), t.mul(om, time, -1.), t.mul(rnd(3), 6.2832))
        c, s = t.m("COSINE", th), t.m("SINE", th)
        q = t.mul(amp, i["chop"], s, -1.)
        t.l(t.v("ADD", a.outputs["off"], t.xyz(t.mul(dx, q), t.mul(dy, q), t.mul(amp, c))), b.inputs["off"])
        t.l(t.add(a.outputs["crest"], t.mul(wn, amp, c)), b.inputs["crest"])
        sp = t.n("GeometryNodeSetPosition"); t.l(i["Geometry"], sp.inputs["Geometry"]); t.l(b.outputs["off"], sp.inputs["Offset"])
        st = t.n("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="POINT"); st.inputs["Name"].default_value = "crest"
        t.l(sp.outputs[0], st.inputs["Geometry"]); t.l(t.m("DIVIDE", b.outputs["crest"], t.m("MAXIMUM", t.mul(t.m("DIVIDE", i["height"], i["length"]), 7.), .01)), st.inputs["Value"])
        t.l(st.outputs[0], o.inputs[0])
    return _mod(ob, g, height=float(height), length=float(length), heading=float(heading), chop=float(chop), spread=float(spread), count=int(count), seed=int(seed))


# ------------------------------------------------------------------ aquarium section
def _shafts(t, p, time, level, sun=(-.55, .35)):
    """Caustic net at the surface, carried down along the refracted sun. Same function lights the reef and paints the shafts."""
    s = t.sep(p); dz = t.m("SUBTRACT", level, s[2])
    q = t.xyz(t.m("SUBTRACT", s[0], t.mul(dz, sun[0])), t.m("SUBTRACT", s[1], t.mul(dz, sun[1])), t.mul(time, .55))
    a = t.noise(q, 1 / 3.4, 2, .5, dist=.9); b = t.noise(t.v("MULTIPLY", q, (1., 1., -1.3)), 1 / 1.5, 1, .5, dist=.7)
    r = lambda n, w: t.ramp(t.m("ABSOLUTE", t.m("SUBTRACT", n, .5)), 0., w, 1., 0.)
    return t.add(t.mul(r(a, .13), .7), t.mul(r(b, .12), .4)), dz


def aquarium(name, coll, side, r0, r1, level, bed, thick=45., inset=.35, step=3., clear=20., top=(.050, .27, .27), deep=(.003, .040, .062), glow=1.0, particles=2500, seed=0):
    """side -1 = entry face, +1 = exit face. Returns dict(body, light, snow)."""
    r = np.arange(r0, r1 + step * .5, step); zb = np.asarray(bed(r), float); zb = np.minimum(zb, level - .3)
    along = np.array([side * math.sin(HALF), math.cos(HALF)]); inw = np.array([-side * math.cos(HALF), math.sin(HALF)])
    n = len(r); f = along[None] * r[:, None] + inw[None] * inset; b = f + inw[None] * thick
    rows = [np.column_stack([f, np.full(n, level)]), np.column_stack([f, zb]), np.column_stack([b, zb]), np.column_stack([b, np.full(n, level)])]
    co = np.vstack(rows); q, mi = [], []
    for a in range(4):
        i = np.arange(n - 1); c = (a + 1) % 4
        q.append(np.stack([a * n + i, a * n + i + 1, c * n + i + 1, c * n + i], 1)); mi += [(0, 1, 2, 1)[a]] * (n - 1)
    q.append(np.array([[0, n, 2 * n, 3 * n], [n - 1, 4 * n - 1, 3 * n - 1, 2 * n - 1]])); mi += [2, 2]
    q = np.vstack(q)
    if side > 0: q = q[:, ::-1]
    def vol(t):
        p = t.n("TexCoord").outputs["Object"]; time = t.time()
        sh, dz = _shafts(t, p, time, level)
        k = t.m("EXPONENT", t.mul(dz, -1 / 12.))
        col = t.mix(t.ramp(dz, 0., 42., mode="LINEAR"), top, deep)
        em = t.n("Emission"); t.l(col, em.inputs[0])
        t.l(t.mul(t.add(.20, t.mul(t.m("POWER", sh, 1.6), t.ramp(dz, 0., 34., 1., .15), 2.6)), t.add(.22, t.mul(k, .75)), glow * .95 / clear), em.inputs[1])
        ab = t.n("VolumeAbsorption"); ab.inputs["Color"].default_value = (.12, .62, .66, 1); ab.inputs["Density"].default_value = 1.6 / clear
        return t.adds(em.outputs[0], ab.outputs[0])
    m1, t = material(name + "_glass"); v = vol(t); p = t.n("TexCoord").outputs["Object"]
    nor = t.bump(t.noise(p, .5, 2), .05)                                      # the cut surface of the water is not quite flat
    fr = t.n("Fresnel"); fr.inputs["IOR"].default_value = 1.15; t.l(nor, fr.inputs["Normal"])
    gl = t.n("BsdfGlossy"); gl.inputs["Roughness"].default_value = .06; gl.inputs["Color"].default_value = (.6, .6, .6, 1); t.l(nor, gl.inputs["Normal"])
    t.out(t.mixs(fr.outputs[0], t.n("BsdfTransparent").outputs[0], gl.outputs[0]), v)
    m2, t = material(name + "_inside"); v = vol(t); t.out(t.n("BsdfTransparent").outputs[0], v)
    m2b, t = material(name + "_far"); v = vol(t); z = t.sep(t.n("TexCoord").outputs["Object"])[2]      # the water behind the box goes on: opaque blue-green
    em = t.n("Emission"); t.l(t.mix(t.ramp(t.m("SUBTRACT", level, z), 0., 40., mode="LINEAR"), tuple(v_ * .9 for v_ in top), deep), em.inputs[0]); em.inputs[1].default_value = .30 * glow
    t.out(em.outputs[0], v); m2b.cycles.emission_sampling = "NONE"
    for m in (m1, m2, m2b): m.cycles.volume_step_rate = .35
    body = _mesh(name + "_body", co, q, coll, [m1, m2, m2b]); body.data.polygons.foreach_set("material_index", mi); body.data.polygons.foreach_set("use_smooth", np.zeros(len(q), bool))
    # caustic gobo: an unseen sheet under the surface that turns the sun into a moving net of light on reef and fish
    m3, t = material(name + "_gobo"); p = t.n("TexCoord").outputs["Object"]; sh, _ = _shafts(t, p, t.time(), level)
    tr = t.n("BsdfTransparent"); t.l(t.mix(t.m("MINIMUM", t.add(t.mul(sh, 1.2), .22), 1.), (0., 0., 0.), (.75, 1., .96)), tr.inputs[0]); t.out(tr.outputs[0])
    e = 40.
    c = [f[0] - along * e - inw * 2, f[-1] + along * e - inw * 2, b[-1] + along * e + inw * e, b[0] - along * e + inw * e]
    gob = _mesh(name + "_gobo", [(*v, level - .06) for v in c], [(0, 1, 2, 3)], coll, [m3])
    gob.visible_camera = gob.visible_diffuse = gob.visible_glossy = gob.visible_transmission = gob.visible_volume_scatter = False
    out = dict(body=body, light=gob)
    if particles:                                                             # marine snow, tiny and slow
        g = np.random.default_rng(seed); u = g.uniform(0, 1, (particles, 4)); i = u[:, 0] * (n - 1); i0 = i.astype(int); w = i - i0
        rr = r[i0] * (1 - w) + r[np.minimum(i0 + 1, n - 1)] * w; zz = zb[i0]
        d = .3 + (thick * .5) * u[:, 1] ** 1.7; P = along[None] * rr[:, None] + inw[None] * (inset + d)[:, None]
        z = zz + (level - zz) * u[:, 2]; s = (.006 + .016 * u[:, 3] ** 3)[:, None]
        T = np.array([(1, 0, -.6), (-.5, .87, -.6), (-.5, -.87, -.6), (0, 0, 1.)])
        C = (np.column_stack([P, z])[:, None] + T[None] * s[:, None]).reshape(-1, 3)
        F = (np.arange(particles)[:, None, None] * 4 + np.array([(0, 2, 1), (0, 1, 3), (1, 2, 3), (2, 0, 3)])[None]).reshape(-1, 3)
        m4, t = material(name + "_snow"); t.out(t.bsdf(Base_Color=(.7, .75, .68), Roughness=.9, Emission_Color=(.3, .6, .55), Emission_Strength=.25))
        sn = _mesh(name + "_snow", C, F, coll, [m4]); sn.visible_shadow = False
        dr = sn.driver_add("location", 2).driver; dr.expression = "0.35*sin(frame*0.0104719755)"
        out["snow"] = sn
    return out


# ------------------------------------------------------------------ wake
def wake(name, coll, length=60., beam=3., speed=6., strength=1.):
    ny, nx = 90, 41; v = np.linspace(0, 1, ny) ** 1.4 * length; u = np.linspace(-1, 1, nx)
    V, U = np.meshgrid(v, u, indexing="ij"); half = beam * .55 + V * .36 + .4
    x, y = U * half, -V
    m, t = material(name); time = t.time(); uv = t.sep(t.n("UVMap").outputs[0]); dist, lat = uv[1], uv[0]
    p = t.xyz(lat, t.add(t.mul(dist, -1.), t.mul(time, speed)), 0.)               # foam stays put in the water while the boat moves on
    al = t.m("ABSOLUTE", lat); n = t.noise(p, .35, 3)
    core = t.mul(t.ramp(al, t.add(beam * .35, t.mul(dist, .055)), t.add(beam * .15, t.mul(dist, .02)), 0., 1.), t.m("EXPONENT", t.mul(dist, -2.4 / length)))
    arm = t.m("SUBTRACT", al, t.add(beam * .42, t.mul(dist, .30)))
    vee = t.mul(t.m("EXPONENT", t.mul(t.m("POWER", t.m("DIVIDE", arm, t.add(.25, t.mul(dist, .035))), 2.), -1.)), t.m("EXPONENT", t.mul(dist, -3.2 / length)),
                t.ramp(t.m("SINE", t.add(t.mul(dist, 2.1), t.mul(al, 1.4))), -.6, .8, .25, 1.))
    mask = t.mul(t.add(t.mul(core, t.add(.45, n)), t.mul(vee, .8)), strength, t.ramp(dist, length, length * .7))
    f = _foam(t, p, t.m("MINIMUM", mask, 1.), time, .7)
    df = t.n("BsdfDiffuse"); df.inputs[0].default_value = (.80, .82, .82, 1); t.l(t.bump(f, .05), df.inputs["Normal"])
    t.out(t.mixs(f, t.n("BsdfTransparent").outputs[0], df.outputs[0]))
    ob = _mesh(name, np.stack([x, y, 0 * x], -1).reshape(-1, 3), _grid(ny, nx)[:, ::-1], coll, [m], uv=np.stack([x, V], -1).reshape(-1, 2)); ob.visible_shadow = False
    return ob


# ------------------------------------------------------------------ waterfall
def _drop(t, v0, vt=38.):
    """Distance fallen and out after t seconds, with air drag."""
    return vt * vt / 9.81 * np.log(np.cosh(9.81 * t / vt)), v0 * (1 - np.exp(-t * .55)) / .55


def _water_white(t, alpha, nor=None):
    """Aerated water and mist scatter light to every side: shaded towards the viewer and the sky, front and back, never by the shape of the ball."""
    n = t.n("NewGeometry").outputs["Incoming"]; up = t.xyz(-.55, .15, .8)
    sh = None
    for d, w in ((n, .5), (up, .5)):
        df, tl = t.n("BsdfDiffuse"), t.n("BsdfTranslucent")
        for q in (df, tl): q.inputs[0].default_value = (.95 * w * 1.15, .97 * w * 1.15, 1. * w * 1.15, 1); t.l(d, q.inputs["Normal"])
        x = t.adds(df.outputs[0], tl.outputs[0]); sh = x if sh is None else t.adds(sh, x)
    return t.mixs(alpha, t.n("BsdfTransparent").outputs[0], sh)


def fall(name, coll, p0, heading=0., width=12., height=60., v0=2.5, layers=4, clumps=9000, mist=110, to_mist=0., density=1., seed=0, spread=.28, strands=0.):
    """p0 = middle of the lip. spread: how much wider it gets per 100 m. strands 0-1: breaks a wide fall into ropes with gaps. to_mist: metres of drop after which the water has torn into mist (0 = it reaches the bottom solid).
    Rim falls: height 500, to_mist 260."""
    g = np.random.default_rng(seed); a = math.radians(heading); fw, rt = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
    ts = np.linspace(0, 12, 4000); T = float(np.interp(height, _drop(ts, v0)[0], ts)); out = []
    def place(u, s, tt, spread):
        dz, dx = _drop(tt, v0); w = u * width * .5 * (1 + spread * dz / 100.)
        return np.stack([p0[0] + rt[0] * w + fw[0] * (dx + s), p0[1] + rt[1] * w + fw[1] * (dx + s), p0[2] - dz], -1)
    nt, nu = max(24, int(height / 3)), max(14, int(width / 1.2))
    tm = to_mist or height * 3.
    for k in range(layers):                                                    # curtains: streaks speed up because V is time, not metres
        V, U = np.meshgrid(np.linspace(0, 1, nt) * T, np.linspace(-1, 1, nu), indexing="ij")
        ph = g.uniform(0, 6.28, 3); wob = .35 * np.sin(U * 5 + ph[0]) + .25 * np.sin(U * 13 + ph[1]) + .15 * np.sin(U * 29 + ph[2])
        co = place(U, wob * (1 + V) + (k - layers / 2) * .7 * (1 + V), V, spread + spread * .43 * k)
        m, t = material(f"{name}_curtain{k}"); time = t.time(); uv = t.sep(t.n("UVMap").outputs[0])
        q = t.xyz(uv[0], t.m("SUBTRACT", uv[1], time), 7.3 * k)
        drop = t.attr("drop")
        s1 = t.noise(t.v("MULTIPLY", q, (.8, .55, 1.)), 1., 4, .62, dist=.5); s2 = t.noise(t.v("MULTIPLY", q, (3.2, 1.5, 1.)), 1., 3, .6, dist=.4)
        n = t.add(t.mul(s1, .6), t.mul(s2, .4))
        th = t.add(t.ramp(drop, 0., height * .5, .30, .46), t.ramp(drop, tm * .35, tm, 0., .36), (-.05, .0, .05, .08)[k % 4] - (density - 1) * .1)
        if strands: th = t.add(th, t.mul(t.m("SUBTRACT", t.noise(t.v("MULTIPLY", q, (.085, .10, 1.)), 1., 3, .6), .47), strands * 1.5, t.ramp(drop, 0., 25., .25, 1.)))
        edge = t.ramp(t.m("ABSOLUTE", t.attr("u")), .72, 1., 1., 0.)
        al = t.mul(t.ramp(n, th, t.add(th, t.ramp(drop, 0., tm, .16, .3))), edge, t.ramp(drop, tm * .55, tm * 1.05, .96, 0.))
        t.out(_water_white(t, al))
        dz = _drop(V, v0)[0]
        ob = _mesh(f"{name}_curtain{k}", co.reshape(-1, 3), _grid(nt, nu), coll, [m], dict(drop=dz, u=U), np.stack([U * width * .5 + 31 * k, V], -1).reshape(-1, 2)); out.append(ob)
    def flock(tag, count, kind, period, t_hi):
        """Points that live on the ballistic path. Geometry nodes, exact 60 s loop."""
        pts = np.column_stack([g.uniform(-1, 1, count), g.uniform(0, 1, count), g.uniform(0, 1, count)])
        ob = _mesh(f"{name}_{tag}", pts, np.zeros((0, 4), np.int32), coll, attrs=dict(ra=pts[:, 0], rb=pts[:, 1], rc=pts[:, 2]))
        G, old = _gn(f"WS_FALL_{name}_{tag}"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        t = NT(G); i, o = t.n("NodeGroupInput").outputs, t.n("NodeGroupOutput"); s = []
        for q in ("ra", "rb", "rc"):                                           # stored, because the points move before the instances are made
            r = t.n("GeometryNodeInputNamedAttribute", data_type="FLOAT"); r.inputs["Name"].default_value = q; s.append(r.outputs[0])
        sec = t.n("GeometryNodeInputSceneTime").outputs["Seconds"]
        life = t.mul(t.m("FRACT", t.add(t.m("DIVIDE", sec, period), s[1])), t_hi)
        vt = 38.; ch = t.m("COSH", t.mul(life, 9.81 / vt)); dz = t.mul(t.m("LOGARITHM", ch, math.e), vt * vt / 9.81); vz = t.mul(t.m("TANH", t.mul(life, 9.81 / vt)), vt)
        dx = t.mul(t.m("SUBTRACT", 1., t.m("EXPONENT", t.mul(life, -.55))), v0 / .55)
        return ob, G, t, i, o, s, life, dz, vz, dx
    def finish(ob, G, t, i, o, pos, rot, scl, mesh_node, mat):
        sp = t.n("GeometryNodeSetPosition"); t.l(i["Geometry"], sp.inputs["Geometry"]); t.l(pos, sp.inputs["Position"])
        ip = t.n("GeometryNodeInstanceOnPoints"); t.l(sp.outputs[0], ip.inputs["Points"]); t.l(mesh_node.outputs[0], ip.inputs["Instance"]); t.l(scl, ip.inputs["Scale"])
        if rot is not None: t.l(rot, ip.inputs["Rotation"])
        sm = t.n("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value = mat; t.l(ip.outputs[0], sm.inputs[0]); t.l(sm.outputs[0], o.inputs[0]); _mod(ob, G); out.append(ob)
    per = 60 / max(1, round(60 / T))
    if clumps:                                                                 # torn water: comets with a head and a tail
        ob, G, t, i, o, s, life, dz, vz, dx = flock("clumps", clumps, "c", per, T)
        w = t.mul(s[0], width * .5, t.add(1., t.mul(dz, .0034))); sw = t.mul(t.m("SUBTRACT", s[2], .5), t.add(1.2, t.mul(dz, .06)))
        pos = t.xyz(t.add(p0[0], t.mul(w, rt[0]), t.mul(t.add(dx, sw), fw[0])), t.add(p0[1], t.mul(w, rt[1]), t.mul(t.add(dx, sw), fw[1])), t.m("SUBTRACT", p0[2], dz))
        r = t.mul(t.add(.045, t.mul(t.m("POWER", t.m("FRACT", t.mul(s[2], 7.31)), 4.), .20)), t.add(1., t.mul(dz, .012))); fade = t.ramp(dz, tm * .7, tm, 1., 0.)
        ic = t.n("GeometryNodeMeshIcoSphere"); ic.inputs["Subdivisions"].default_value = 2
        mt, q = material(f"{name}_clump"); nn = q.noise(q.n("TexCoord").outputs["Object"], 2.2, 2); fc = q.n("LayerWeight"); fc.inputs[0].default_value = .5
        q.out(_water_white(q, q.mul(q.m("POWER", q.m("SUBTRACT", 1., fc.outputs["Facing"]), 1.6), q.ramp(nn, .34, .62, .15, .85))))
        finish(ob, G, t, i, o, pos, None, t.v("SCALE", t.xyz(r, r, t.mul(r, t.add(1.5, t.mul(vz, .32)))), fade), ic, mt)
    if mist:                                                                   # soft puffs: opacity falls off towards the rim of each ball, so there are no cards to spot
        life_t = 6.; ob, G, t, i, o, s, life, dz, vz, dx = flock("mist", mist, "m", life_t, 1.)
        if to_mist:                                                            # high fall: mist peels off all the way down and drifts away
            dd = t.add(to_mist * .30, t.mul(s[2], (height - to_mist * .30))); base = t.m("SUBTRACT", p0[2], t.add(dd, t.mul(life, 40.)))
            out_ = t.add(v0 * 1.7, t.mul(life, 16.), t.mul(dd, .02)); rad = t.mul(t.add(width * .30, t.mul(dd, .055)), t.add(.6, life))
        else:
            base = t.add(p0[2] - height + 1., t.mul(life, height * .13), t.mul(s[2], height * .05)); out_ = t.add(_drop(np.array(T), v0)[1] * 1., t.mul(life, t.add(4., t.mul(s[2], width * .7))), -2.)
            rad = t.mul(t.add(2., width * .24), t.add(.45, t.mul(life, 1.5)))
        w = t.mul(s[0], width * .62, t.add(1., t.mul(life, .5)))
        pos = t.xyz(t.add(p0[0], t.mul(w, rt[0]), t.mul(out_, fw[0])), t.add(p0[1], t.mul(w, rt[1]), t.mul(out_, fw[1])), base)
        sa = t.n("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="INSTANCE")
        env = t.mul(t.ramp(life, 0., .25), t.ramp(life, 1., .45, 0., 1.))
        ic = t.n("GeometryNodeMeshIcoSphere"); ic.inputs["Subdivisions"].default_value = 4
        mt, q = material(f"{name}_mist"); lw = q.n("LayerWeight"); lw.inputs[0].default_value = .5
        core = q.m("POWER", q.m("SUBTRACT", 1., lw.outputs["Facing"]), 2.2); oi = q.n("ObjectInfo").outputs["Random"]
        nn = q.noise(q.v("ADD", q.n("TexCoord").outputs["Object"], q.xyz(q.mul(oi, 40.), q.mul(oi, 17.), q.mul(q.time(), -.12))), 1.5, 4, .6)
        a_ = q.mul(core, q.ramp(nn, .34, .72), q.n("Attribute", attribute_name="puff", attribute_type="INSTANCER").outputs["Fac"], .26 * density)
        q.out(_water_white(q, a_))
        sp = t.n("GeometryNodeSetPosition"); t.l(i["Geometry"], sp.inputs["Geometry"]); t.l(pos, sp.inputs["Position"])
        cp = t.n("GeometryNodeCaptureAttribute", domain="POINT")
        cp.capture_items.new("FLOAT", "env"); t.l(i["Geometry"], cp.inputs["Geometry"]); t.l(env, cp.inputs["env"]); t.l(cp.outputs["Geometry"], sp.inputs["Geometry"])
        ip = t.n("GeometryNodeInstanceOnPoints"); t.l(sp.outputs[0], ip.inputs["Points"]); t.l(ic.outputs[0], ip.inputs["Instance"]); t.l(t.xyz(rad, rad, t.mul(rad, .8)), ip.inputs["Scale"])
        sa.inputs["Name"].default_value = "puff"; t.l(ip.outputs[0], sa.inputs["Geometry"]); t.l(cp.outputs["env"], sa.inputs["Value"])
        sm = t.n("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value = mt; t.l(sa.outputs[0], sm.inputs[0]); t.l(sm.outputs[0], o.inputs[0]); _mod(ob, G); ob.visible_shadow = False; out.append(ob)
    return out
