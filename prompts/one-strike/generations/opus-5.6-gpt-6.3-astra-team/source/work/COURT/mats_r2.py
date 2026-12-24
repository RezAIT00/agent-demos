import bpy
from common import P
class NT:
    """tiny node helper"""
    def __init__(s, nt): s.nt = nt
    def n(s, t, props=None, **inp):
        x = s.nt.nodes.new(t)
        for k, v in (props or {}).items(): setattr(x, k, v)
        for k, v in inp.items(): s.set(x, k, v)
        return x
    def sock(s, x, k):
        if k[0] == "i" and k[1:].isdigit(): return x.inputs[int(k[1:])]
        k = k.replace("_", " "); return next(i for i in x.inputs if i.name.lower() == k.lower())
    def set(s, x, k, v):
        i = s.sock(x, k)
        if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, i)
        elif isinstance(v, bpy.types.Node): s.nt.links.new(v.outputs[0], i)
        else: i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and i.type == 'RGBA' else v
    def m(s, op, a, b=0., c=0., clamp=False): return s.n("ShaderNodeMath", dict(operation=op, use_clamp=clamp), i0=a, i1=b, i2=c).outputs[0]
    def noise(s, vec, scale, detail=4., rough=.55): return s.n("ShaderNodeTexNoise", None, Vector=vec, Scale=scale, Detail=detail, Roughness=rough).outputs[0]
    def ramp(s, x, a, b, lo=0., hi=1.): return s.n("ShaderNodeMapRange", dict(interpolation_type='SMOOTHSTEP'), i0=x, i1=a, i2=b, i3=lo, i4=hi).outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.nt.nodes.new("ShaderNodeMix"); x.data_type = 'RGBA'; x.blend_type = mode
        cs = [i for i in x.inputs if i.type == 'RGBA']
        for i, v in ((x.inputs[0], f), (cs[0], a), (cs[1], b)):
            if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, i)
            elif isinstance(v, bpy.types.Node): s.nt.links.new(v.outputs[0], i)
            else: i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v
        return next(o for o in x.outputs if o.type == 'RGBA')
    def attr(s, name): return s.n("ShaderNodeAttribute", dict(attribute_name=name)).outputs["Fac"]
def new(name):
    m = bpy.data.materials.new("COURT_" + name); m.use_nodes = True; m.node_tree.nodes.clear(); t = NT(m.node_tree); out = t.n("ShaderNodeOutputMaterial"); return m, t, out
def img(i, kind):
    import glob
    f = [x for x in glob.glob(P("assets", "ph", i, "textures", "*")) if ("_" + kind) in x][0]; im = bpy.data.images.load(f, check_existing=True); im.colorspace_settings.name = 'sRGB' if kind == 'diff' else 'Non-Color'; return im
def tex(t, i, kind, vec, scale, box=True):
    mp = t.n("ShaderNodeMapping", None, Vector=vec, Scale=(scale,) * 3); x = t.n("ShaderNodeTexImage", dict(image=img(i, kind), projection='BOX' if box else 'FLAT'), Vector=mp)
    if box: x.projection_blend = .25
    return x.outputs[0]
def wet(name, ph, scale, tint=(1, 1, 1), dark=.5, box=True, moss=0., bump=.006, film=.6, rmin=.16, rmax=.5, var=.5, metal=0., sat=.8, extra=None, bump2=0., under=False, gate=False):
    """soaked surface: photo albedo darkened, broken water film as coat, moss and grime where it would sit"""
    m, t, out = new(name); g = t.n("ShaderNodeNewGeometry"); tc = t.n("ShaderNodeTexCoord"); pos = tc.outputs["Object"]; vec = pos if box else tc.outputs["UV"]
    rnd = t.attr("rnd"); oi = t.n("ShaderNodeObjectInfo").outputs["Random"]; off = t.n("ShaderNodeCombineXYZ", None, X=t.m('MULTIPLY', rnd, 7.7), Y=t.m('MULTIPLY', rnd, 3.1), Z=t.m('MULTIPLY', oi, 5.3))
    vec = t.n("ShaderNodeVectorMath", None, i0=vec, i1=off).outputs[0]; n1 = t.noise(pos, 1.7, 5.); n2 = t.noise(vec, 14., 6., .65); n3 = t.noise(pos, .35, 3.)
    c = tex(t, ph, 'diff', vec, scale, box); c = t.n("ShaderNodeHueSaturation", None, Saturation=sat, Value=1., Color=c).outputs[0]; c = t.mix(1., c, tint, 'MULTIPLY')
    br = t.m('MULTIPLY', t.ramp(rnd, 0, 1, 1 - var, 1 + var * .6), t.ramp(n1, .25, .75, .55, 1.25)); br = t.m('MULTIPLY', br, dark)
    c = t.mix(1., c, t.n("ShaderNodeCombineColor", None, i0=br, i1=br, i2=br), 'MULTIPLY')
    h = tex(t, ph, 'disp', vec, scale, box); up = t.n("ShaderNodeSeparateXYZ", None, i0=g.outputs["Normal"]).outputs[2]
    if moss:
        mk = t.m('MULTIPLY', t.ramp(t.m('ADD', t.m('ADD', n1, t.m('MULTIPLY', n2, .55)), t.m('MULTIPLY', up, .35)), 1.15 - moss * .5, 1.3 - moss * .5 + .08), t.ramp(up, -.3, .5))
        mc = t.mix(t.ramp(n2, .3, .7), (.011, .013, .007), (.036, .040, .019)); c = t.mix(mk, c, mc); h = t.m('ADD', h, t.m('MULTIPLY', mk, t.m('MULTIPLY', t.noise(pos, 110., 3.), 1.1)))
    if extra: c = extra(t, c, pos, tc)
    wetm = t.ramp(t.m('ADD', t.noise(pos, 3.1, 5., .6), t.m('MULTIPLY', up, .12)), .42, .62)
    if moss: wetm = t.m('MULTIPLY', wetm, t.m('SUBTRACT', 1., t.m('MULTIPLY', mk, .8)))
    sp = .5; P3 = t.n("ShaderNodeSeparateXYZ", None, i0=g.outputs["Position"]).outputs
    if under:                                  # below the water line there is no wet highlight, only the dark stone itself
        dryl = t.ramp(P3[2], -.004, .001); wetm = t.m('MULTIPLY', dryl, t.m('ADD', .5, t.m('MULTIPLY', wetm, .5))); sp = t.m('MULTIPLY', dryl, .5)
    if gate:                                   # rain reaches the eave edge, the balcony and the feet of the front columns; the rest is sheltered and dull
        stv = t.n("ShaderNodeVectorMath", dict(operation='MULTIPLY'), i0=g.outputs["Position"], i1=(9., 9., .35)).outputs[0]; st = t.ramp(t.noise(stv, 1., 5., .65), .46, .60)
        front = t.ramp(P3[1], 17.6, 16.4); foot = t.m('MULTIPLY', t.ramp(t.m('ADD', P3[2], t.m('MULTIPLY', n2, .9)), 2.3, 1.1), front); edge = t.ramp(P3[1], 15.9, 14.9); high = t.ramp(P3[2], 7.3, 7.9); under2 = t.ramp(P3[2], 9.6, 9.9); high = t.m('MULTIPLY', high, t.m('SUBTRACT', 1., t.m('MULTIPLY', under2, t.ramp(P3[1], 15.4, 16.4))))
        ex = t.m('MAXIMUM', t.m('MAXIMUM', foot, edge), t.m('MAXIMUM', high, t.m('MULTIPLY', t.m('MULTIPLY', st, front), .85))); wetm = t.m('MULTIPLY', t.m('MAXIMUM', wetm, .6), ex); rmax = .82; c = t.mix(ex, t.mix(1., c, (1.55, 1.5, 1.45), 'MULTIPLY'), c)
    ro = t.ramp(h, .2, .8, rmax, rmin + (.42 if gate else .1)); ro = t.m('ADD', t.m('MULTIPLY', ro, t.m('SUBTRACT', 1.15, t.m('MULTIPLY', wetm, .6))), t.m('MULTIPLY', n2, .08))
    b = t.n("ShaderNodeBump", None, Strength=1., Distance=bump, Height=h)
    if bump2: b = t.n("ShaderNodeBump", None, Strength=1., Distance=bump2, Height=t.noise(pos, 9., 5., .6), Normal=b)
    cb = t.n("ShaderNodeBump", None, Strength=.45, Distance=bump, Height=h)
    bs = t.n("ShaderNodeBsdfPrincipled", None, Base_Color=c, Roughness=ro, Metallic=metal, IOR=1.45, Specular_IOR_Level=sp, Normal=b, Coat_Weight=t.m('MULTIPLY', wetm, film), Coat_Roughness=t.ramp(n2, .3, .8, .04, .16), Coat_IOR=1.33, Coat_Normal=cb)
    t.set(out, "Surface", bs); return m
def ripple_group():
    """RAIN's group if core/rain.py has it, else a static stand-in with the same name and sockets"""
    try:
        import rain; g = rain.ripple_group(); print("ripples: RAIN"); return g
    except Exception as e: print("ripples: stub", e)
    g = bpy.data.node_groups.get("RAIN_Ripples")
    if g: return g
    g = bpy.data.node_groups.new("RAIN_Ripples", 'ShaderNodeTree')
    for nm, d in (("Strength", 1.), ("Density", 1.)): g.interface.new_socket(nm, in_out='INPUT', socket_type='NodeSocketFloat').default_value = d
    g.interface.new_socket("Normal", in_out='OUTPUT', socket_type='NodeSocketVector'); g.interface.new_socket("Height", in_out='OUTPUT', socket_type='NodeSocketFloat')
    t = NT(g); i = t.n("NodeGroupInput"); o = t.n("NodeGroupOutput"); tot = None; pos = t.n("ShaderNodeNewGeometry").outputs["Position"]
    for k, sc in enumerate((3.1, 5.3, 8.7)):
        p = t.n("ShaderNodeVectorMath", dict(operation='MULTIPLY_ADD'), i0=pos, i1=(sc, sc, 0.), i2=(k * 7.7, k * 3.3, 0.))
        v = t.n("ShaderNodeTexVoronoi", dict(voronoi_dimensions='2D'), Vector=p, Scale=1., Randomness=.85); d = t.m('DIVIDE', v.outputs["Distance"], sc)
        T = t.n("ShaderNodeSeparateColor", None, i0=v.outputs["Color"]).outputs[0]; x = t.m('SUBTRACT', d, t.m('MULTIPLY', T, .13))
        w = t.m('MULTIPLY', t.m('COSINE', t.m('MULTIPLY', x, 420.)), t.m('EXPONENT', t.m('MULTIPLY', t.m('MULTIPLY', x, x), -3500.))); w = t.m('MULTIPLY', w, t.m('MULTIPLY', t.m('SUBTRACT', 1., T), .0012)); tot = w if tot is None else t.m('ADD', tot, w)
    tot = t.m('MULTIPLY', tot, i.outputs[0]); t.set(o, "Height", tot); t.set(o, "Normal", t.n("ShaderNodeBump", None, Strength=1., Distance=1., Height=tot)); return g
def water(name, grp, refr=True, disp=False):
    """black mirror first, stone second. Roughness grows with distance: many unresolved ripples = a broad soft glint"""
    m, t, out = new(name); g = t.n("ShaderNodeNewGeometry"); r = t.n("ShaderNodeGroup", dict(node_tree=grp)); r.name = "RIPPLES"; dist = t.n("ShaderNodeCameraData").outputs["View Distance"]
    wind = t.m('MULTIPLY', t.noise(t.n("ShaderNodeMapping", None, Vector=g.outputs["Position"], Scale=(1., 2.2, 1.)), 5.5, 3., .5), .0026)
    wind = t.m('ADD', wind, t.m('MULTIPLY', t.noise(g.outputs["Position"], 38., 3., .55), .0005)); b = t.n("ShaderNodeBump", None, Strength=1., Distance=1., Height=wind)
    if disp: m.displacement_method = 'BOTH'; t.set(out, "Displacement", t.n("ShaderNodeDisplacement", None, Height=r.outputs["Height"], Midlevel=0., Scale=1.))
    else: t.set(b, "Normal", r.outputs["Normal"])
    fz = t.n("ShaderNodeFresnel", None, IOR=1.333, Normal=b); gl = t.n("ShaderNodeBsdfGlossy", None, Color=(.97, .985, 1.), Roughness=t.n("ShaderNodeMapRange", None, i0=dist, i1=1.5, i2=16., i3=.02 if disp else .05, i4=.13).outputs[0], Normal=b); tint = (.46, .50, .52)
    tr = t.n("ShaderNodeBsdfRefraction", None, Color=tint, Roughness=0., IOR=1.333, Normal=b) if refr else t.n("ShaderNodeBsdfTransparent", None, Color=tint)
    murk = t.n("ShaderNodeBsdfDiffuse", None, Color=(.020, .024, .026)); body = t.n("ShaderNodeMixShader", None, i0=.10, i1=tr, i2=murk)
    s = t.n("ShaderNodeMixShader", None, i0=fz, i1=body, i2=gl); lp = t.n("ShaderNodeLightPath"); k = t.m('MAXIMUM', lp.outputs["Is Shadow Ray"], lp.outputs["Is Diffuse Ray"])
    t.set(out, "Surface", t.n("ShaderNodeMixShader", None, i0=k, i1=s, i2=t.n("ShaderNodeBsdfTransparent", None, Color=(.52, .56, .58)))); return m
def paper(name, col=(1., .43, .12), power=10., ribs=True):
    """lantern paper lit from inside: h = 0..1 height on the lantern; hot low centre, darker limb, fibres, stains"""
    m, t, out = new(name); tc = t.n("ShaderNodeTexCoord"); h = t.attr("h"); rnd = t.attr("rnd"); p = tc.outputs["Object"]
    lw = t.n("ShaderNodeLayerWeight", None, Blend=.5).outputs["Facing"]; f = t.m('POWER', t.m('SUBTRACT', 1., lw), 1.25)
    x = t.m('SUBTRACT', h, .42); v = t.m('EXPONENT', t.m('MULTIPLY', t.m('MULTIPLY', x, x), -8.5)); fib = t.ramp(t.noise(t.n("ShaderNodeMapping", None, Vector=p, Scale=(1., 1., 5.)), 34., 6., .7), .25, .75, .72, 1.12)
    st = t.ramp(t.noise(p, 3.3, 6., .65), .36, .62, .5, 1.); e = t.m('MULTIPLY', t.m('MULTIPLY', f, v), t.m('MULTIPLY', fib, st)); e = t.m('MULTIPLY', e, t.ramp(rnd, 0, 1, .55, 1.15))
    e = t.m('POWER', t.m('MAXIMUM', e, 0.), 1.35); c = t.mix(t.ramp(e, .05, .85), (1., .15, .012), (1., .40, .085)); bs = t.n("ShaderNodeBsdfPrincipled", None, Base_Color=(.32, .20, .10), Roughness=.35, Emission_Color=c, Emission_Strength=t.m('MULTIPLY', e, power), Coat_Weight=.5, Coat_Roughness=.1); t.set(out, "Surface", bs); return m
def flame(name, power=60.):
    m, t, out = new(name); h = t.attr("h"); c = t.mix(h, (1., .62, .25), (1., .30, .05)); t.set(out, "Surface", t.n("ShaderNodeEmission", None, Color=c, Strength=power)); return m
def cloth(name, col):
    m, t, out = new(name); tc = t.n("ShaderNodeTexCoord"); p = tc.outputs["Object"]; n = t.noise(p, 4., 6., .6); w = t.n("ShaderNodeTexWave", None, Vector=tc.outputs["UV"], Scale=160.)
    c = t.mix(t.ramp(n, .3, .7), tuple(x * .45 for x in col), col); b = t.n("ShaderNodeBump", None, Distance=.0008, Height=w)
    a = t.n("ShaderNodeBsdfPrincipled", None, Base_Color=c, Roughness=t.ramp(n, .3, .7, .55, .3), Normal=b, Coat_Weight=.35, Coat_Roughness=.18); tr = t.n("ShaderNodeBsdfTranslucent", None, Color=c); t.set(out, "Surface", t.n("ShaderNodeMixShader", None, i0=.3, i1=a, i2=tr)); return m
