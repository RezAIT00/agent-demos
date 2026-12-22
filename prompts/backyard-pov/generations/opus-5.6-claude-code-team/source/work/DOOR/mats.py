"""Door materials. All textures are 8-bit data maps in assets/DOOR (Non-Color)."""
import bpy
def srgb(r, g, b): f = lambda c: (c / 255 / 12.92) if c / 255 <= .04045 else ((c / 255 + .055) / 1.055) ** 2.4; return (f(r), f(g), f(b), 1)
class T:
    """thin node-tree helper"""
    def __init__(s, name, base):
        s.m = bpy.data.materials.new("DOOR_" + name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.base = base; s.o = s.n("OutputMaterial"); s._uv = None
    def n(s, k, **kw):
        x = s.t.nodes.new("ShaderNode" + k)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def put(s, sock, v):
        if v is None: return
        if isinstance(v, (int, float, tuple)): sock.default_value = v if not (isinstance(v, tuple) and len(v) == 4 and sock.type == "VECTOR") else v[:3]
        else: s.t.links.new(v, sock)
    def mth(s, op, a, b=None, c=None, clamp=False):
        x = s.n("Math", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): s.put(x.inputs[i], v)
        return x.outputs[0]
    def step(s, v, a, b, lo=0., hi=1.):
        x = s.n("MapRange", interpolation_type="SMOOTHSTEP"); s.put(x.inputs[0], v); x.inputs[1].default_value = a; x.inputs[2].default_value = b; x.inputs[3].default_value = lo; x.inputs[4].default_value = hi; return x.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        x = s.n("Mix", data_type="RGBA", blend_type=mode); s.put(x.inputs[0], f); s.put(x.inputs[6], a); s.put(x.inputs[7], b); return x.outputs[2]
    def uv(s, scale=(1, 1, 1), src="UV"):
        c = s.n("TexCoord"); p = s.n("Mapping"); s.t.links.new(c.outputs[src], p.inputs[0]); p.inputs["Scale"].default_value = scale; return p.outputs[0]
    def noise(s, vec, scale=1., detail=3., rough=.55, dist=0.):
        x = s.n("TexNoise"); s.put(x.inputs["Vector"], vec); x.inputs["Scale"].default_value = scale; x.inputs["Detail"].default_value = detail; x.inputs["Roughness"].default_value = rough; x.inputs["Distortion"].default_value = dist; return x.outputs["Fac"] if "Fac" in x.outputs else x.outputs[0]
    def img(s, f, vec=None, ext="EXTEND"):
        x = s.n("TexImage", extension=ext, interpolation="Cubic" if "glass" not in f else "Linear"); i = bpy.data.images.get("DOOR_" + f) or bpy.data.images.load(bpy.path.abspath(s.base + f)); i.name = "DOOR_" + f; i.colorspace_settings.name = "Non-Color"; x.image = i
        if vec is not None: s.put(x.inputs[0], vec)
        p = s.n("SeparateColor"); s.t.links.new(x.outputs[0], p.inputs[0]); return p.outputs[0], p.outputs[1], p.outputs[2]
    def attr(s, a): return s.n("Attribute", attribute_name=a).outputs["Fac"]
    def bump(s, h, dist=1., strength=1., nrm=None):
        x = s.n("Bump"); x.inputs["Strength"].default_value = strength; x.inputs["Distance"].default_value = dist; s.put(x.inputs["Height"], h); s.put(x.inputs["Normal"], nrm); return x.outputs[0]
    def bsdf(s, color, rough, metal=0., nrm=None, spec=.5, **kw):
        x = s.n("BsdfPrincipled"); s.put(x.inputs["Base Color"], color); s.put(x.inputs["Roughness"], rough); s.put(x.inputs["Metallic"], metal); s.put(x.inputs["Normal"], nrm); s.put(x.inputs["Specular IOR Level"], spec)
        for k, v in kw.items(): s.put(x.inputs[k.replace("_", " ")], v)
        return x.outputs[0]
    def mixs(s, f, a, b): x = s.n("MixShader"); s.put(x.inputs[0], f); s.t.links.new(a, x.inputs[1]); s.t.links.new(b, x.inputs[2]); return x.outputs[0]
    def done(s, sh): s.t.links.new(sh, s.o.inputs[0]); return s.m

def paint(name, base, image, size, col, old, primer=(200, 196, 184), wood=(122, 88, 56), rough=.40, grime=(.36, .27, .18, 1), gk=1., brush=1.6e-5, rails=None, chalk=0., yellow=.25):
    """brushed house paint over older coats. size = metres covered by the 0..1 UV; image channels: chips, grime, scratches"""
    t = T(name, base); R, G, B = t.img(image, t.uv()); M = t.uv((*size, 1)); w, h = size
    big = t.noise(M, 3.1, 3); mid = t.noise(M, 38, 4); fine = t.noise(M, 620, 2)
    v = t.noise(t.uv((w * 760, h * 9, 1)), 1, 3, .6)                       # brush marks along the stiles
    if rails:
        s = t.n("SeparateXYZ"); t.put(s.inputs[0], M); xx = t.mth("ABSOLUTE", t.mth("SUBTRACT", s.outputs[0], w / 2)); z = s.outputs[1]
        rail = t.mth("MULTIPLY", t.mth("LESS_THAN", xx, rails[0]), t.mth("MAXIMUM", t.mth("LESS_THAN", z, rails[1]), t.mth("GREATER_THAN", z, rails[2])))
        hz = t.noise(t.uv((w * 9, h * 760, 1)), 1, 3, .6); v = t.mth("ADD", t.mth("MULTIPLY", v, t.mth("SUBTRACT", 1., rail)), t.mth("MULTIPLY", hz, rail))
    c = srgb(*col); c = t.mix(t.mth("MULTIPLY", t.step(big, .35, .7), yellow), c, tuple(x * y for x, y in zip(c, (.93, .86, .70, 1)))); c = t.mix(t.mth("MULTIPLY", t.step(mid, .4, .75), .10), c, (.55, .5, .42, 1), "MULTIPLY")
    if chalk: c = t.mix(t.mth("MULTIPLY", t.step(t.mth('ADD', t.mth('MULTIPLY', t.noise(t.uv((w * 48, h * 3, 1)), 1, 4, .55), .45), t.mth('MULTIPLY', t.noise(M, 2.2, 4), .55)), .38, .68), chalk), c, srgb(190, 196, 190))
    c = t.mix(t.step(R, .10, .17), c, srgb(*old)); c = t.mix(t.step(R, .46, .54), c, srgb(*primer))
    wd = t.mix(t.noise(t.uv((w * 260, h * 14, 1)), 1, 4), srgb(*wood), tuple(x * .45 for x in srgb(*wood)[:3]) + (1,)); c = t.mix(t.step(R, .78, .88), c, wd)
    g = t.mth("MULTIPLY", G, gk, clamp=True); c = t.mix(g, c, t.mix(1., c, grime, "MULTIPLY")); c = t.mix(t.mth("MULTIPLY", B, .75), c, (.10, .075, .05, 1))
    r = t.mth("ADD", rough - .07, t.mth("MULTIPLY", mid, .16)); r = t.mth("ADD", r, t.mth("MULTIPLY", t.step(R, .1, .5), .28)); r = t.mth("ADD", r, t.mth("MULTIPLY", g, .12), clamp=True)
    H = t.mth("MULTIPLY", v, brush); H = t.mth("ADD", H, t.mth("MULTIPLY", fine, brush * .55)); H = t.mth("ADD", H, t.mth("MULTIPLY", big, 6e-4)); H = t.mth("ADD", H, t.mth("MULTIPLY", mid, 5e-5)); H = t.mth("SUBTRACT", H, t.mth("MULTIPLY", R, 2.6e-4)); H = t.mth("SUBTRACT", H, t.mth("MULTIPLY", B, 1.6e-4))
    return t.done(t.bsdf(c, r, 0., t.bump(H), .5))

def plated(name, base, wearable=True, dull=0.):
    """satin nickel worn to brass, greasy fingerprints, dirt in the corners. uses vertex attributes wear, dirt"""
    t = T(name, base); O = t.uv((1, 1, 1), "Object"); n1 = t.noise(O, 95, 5, .62); n2 = t.noise(O, 420, 3); n3 = t.noise(t.uv((60, 60, 900), "Object"), 1, 2); blot = t.noise(O, 48, 4, .7, 1.2)
    w = t.step(t.mth("ADD", t.mth("MULTIPLY", t.attr("wear"), .62), t.mth("MULTIPLY", n1, .75)), .72, 1.02) if wearable else 0.
    c = t.mix(n1, (.57, .52, .455, 1), (.68, .63, .565, 1)); c = t.mix(w, c, (.66, .515, .325, 1)); smear = t.step(blot, .44, .66)
    c = t.mix(t.mth("MULTIPLY", smear, .20 + dull * .3), c, (.42, .37, .31, 1)); d = t.step(t.mth("ADD", t.attr("dirt"), t.mth("MULTIPLY", n2, .35)), .62, 1.05); c = t.mix(d, c, (.045, .034, .024, 1))
    r = t.mth("ADD", .20 + dull * .15, t.mth("MULTIPLY", smear, .20)); r = t.mth("ADD", r, t.mth("MULTIPLY", n2, .08)); r = t.mth("SUBTRACT", r, t.mth("MULTIPLY", w, .05)); r = t.mth("ADD", r, t.mth("MULTIPLY", d, .4), clamp=True)
    H = t.mth("ADD", t.mth("MULTIPLY", n3, 2.0e-6), t.mth("MULTIPLY", n1, 1.6e-5)); return t.done(t.bsdf(c, r, t.mth("SUBTRACT", 1., t.mth("MULTIPLY", d, .85)), t.bump(H)))

def brass(name, base):
    t = T(name, base); O = t.uv((1, 1, 1), "Object"); n = t.noise(O, 130, 5, .65); s = t.step(t.noise(t.uv((90, 1400, 90), "Object"), 1, 3), .52, .7)
    c = t.mix(n, (.50, .34, .15, 1), (.30, .19, .085, 1)); c = t.mix(t.mth("MULTIPLY", s, .7), c, (.80, .62, .36, 1)); return t.done(t.bsdf(c, t.mth("ADD", .24, t.mth("MULTIPLY", n, .25)), .95, t.bump(t.mth("MULTIPLY", s, 1.5e-5))))

def hinge(name, base, col):
    """brass butt hinge that has been painted over twice and rubbed bare where it turns. attribute rub"""
    t = T(name, base); O = t.uv((1, 1, 1), "Object"); n = t.noise(O, 160, 5, .65); m = t.step(t.mth("ADD", n, t.mth("MULTIPLY", t.attr("rub"), .20)), .66, .73)
    met = t.bsdf(t.mix(n, (.34, .265, .165, 1), (.15, .115, .07, 1)), t.mth("ADD", .25, t.mth("MULTIPLY", n, .3)), .95); c = srgb(*col); c = t.mix(t.step(t.noise(O, 40, 4), .5, .8), c, (.55, .45, .33, 1), "MULTIPLY")
    H = t.mth("SUBTRACT", t.mth("MULTIPLY", n, 1.2e-4), t.mth("MULTIPLY", m, 2.2e-4)); return t.done(t.mixs(m, t.bsdf(c, .38, 0., t.bump(H)), met))

def alu(name, base):
    """old mill-finish aluminium: oxidised, scratched across by shoes, black dirt packed in the grooves. attribute groove"""
    t = T(name, base); O = t.uv((1, 1, 1), "Object"); n = t.noise(O, 42, 6, .62); f = t.noise(O, 700, 3); s1 = t.step(t.noise(t.uv((1500, 26, 26), "Object"), 1, 3, .7), .60, .74); s2 = t.step(t.noise(t.uv((60, 900, 60), "Object"), 1, 2, .6, .4), .66, .78)
    s = t.mth("MAXIMUM", s1, t.mth("MULTIPLY", s2, .7)); tone = t.mix(n, (.30, .285, .26, 1), (.50, .485, .455, 1)); tone = t.mix(t.mth("MULTIPLY", s, .6), tone, (.72, .71, .68, 1))
    d = t.step(t.mth("ADD", t.mth("MULTIPLY", t.attr("groove"), .66), t.mth("ADD", t.mth("MULTIPLY", n, .62), t.mth("MULTIPLY", f, .22))), .62, .92); dirt = t.mix(f, (.055, .040, .028, 1), (.17, .13, .09, 1))
    r = t.mth("SUBTRACT", t.mth("ADD", .40, t.mth("MULTIPLY", n, .26)), t.mth("MULTIPLY", s, .12)); H = t.mth("ADD", t.mth("MULTIPLY", s, -2.2e-5), t.mth("MULTIPLY", f, t.mth("MULTIPLY", d, 2.5e-4)))
    nb = t.bump(H); return t.done(t.mixs(d, t.bsdf(tone, r, .92, nb), t.bsdf(dirt, .9, 0., nb, .2)))

def plain(name, base, a, b, rough, scale=60, bumpy=1e-4, metal=0., dust=0., spec=.5):
    t = T(name, base); O = t.uv((1, 1, 1), "Object"); n = t.noise(O, scale, 5, .62); c = t.mix(n, a, b)
    if dust: c = t.mix(t.mth("MULTIPLY", t.step(t.noise(O, scale * .4, 5, .7), .38, .72), dust), c, (.30, .26, .20, 1))
    return t.done(t.bsdf(c, t.mth("ADD", rough - .08, t.mth("MULTIPLY", n, .16)), metal, t.bump(t.mth("MULTIPLY", n, bumpy)), spec))

def glass(name, base, image, k, haze=.002, shadow=.94):
    """SHELL's agreed thin-sheet recipe with the door's own dirt: transparent + dirt that scatters sunlight forward, sharp Schlick mirror on top, sun passes as a (dirt-dimmed) transparent shadow"""
    t = T(name, base); R, G, B = t.img(image, t.uv()); lw = t.n("LayerWeight"); lw.inputs[0].default_value = .5; f = lw.outputs["Facing"]; cos = t.mth("SUBTRACT", 1., f)
    cov = t.mth("ADD", t.mth("MULTIPLY", t.mth("POWER", R, 1.35), k), haze); cov = t.mth("MINIMUM", t.mth("DIVIDE", cov, t.mth("MAXIMUM", cos, .2)), .7)
    r = t.mth("MULTIPLY_ADD", t.mth("POWER", f, 5.), .958, .042); r2 = t.mth("DIVIDE", t.mth("MULTIPLY", r, 2.), t.mth("ADD", r, 1.))
    tr = t.n("BsdfTransparent"); tr.inputs[0].default_value = (.968, .982, .972, 1); df = t.n("BsdfDiffuse"); df.inputs[0].default_value = (.60, .57, .52, 1); tl = t.n("BsdfTranslucent"); tl.inputs[0].default_value = (.80, .77, .70, 1)
    a = t.mixs(cov, tr.outputs[0], t.mixs(.68, df.outputs[0], tl.outputs[0])); gl = t.n("BsdfGlossy"); t.put(gl.inputs["Roughness"], t.mth("MULTIPLY", G, .22)); t.put(gl.inputs["Normal"], t.bump(t.mth("MULTIPLY", t.noise(t.uv((.56, 1.6, 1)), 3.5, 1), 2.2e-4)))
    b = t.mixs(r2, a, gl.outputs[0]); st = t.n("BsdfTransparent"); q = t.mth("MULTIPLY", shadow, t.mth("SUBTRACT", 1., t.mth("MULTIPLY", cov, .8))); cc = t.n("CombineColor"); [t.put(cc.inputs[i], q) for i in range(3)]; t.put(st.inputs[0], cc.outputs[0])
    return t.done(t.mixs(t.n("LightPath").outputs["Is Shadow Ray"], b, st.outputs[0]))
