"""Materials for BODY. Textures in assets/other/body_tex."""
import bpy, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); TEX = ROOT + "/assets/other/body_tex/"
class NT:
    def __init__(s, name):
        s.m = bpy.data.materials.new("BODY_" + name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new("ShaderNodeOutputMaterial")
    def n(s, k, **kw):
        x = s.t.nodes.new("ShaderNode" + k); ins = kw.pop("i", {})
        for a, v in kw.items(): setattr(x, a, v)
        for a, v in ins.items():
            q = x.inputs[a]
            if hasattr(v, "is_output"): s.t.links.new(v, q)
            else: q.default_value = v
        return x
    def tex(s, f, uv, srgb=True, interp="Cubic"):
        im = bpy.data.images.get("BODY_" + f) or bpy.data.images.load(f if os.path.isabs(f) else TEX + f); im.name = "BODY_" + os.path.basename(f); im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"; return s.n("TexImage", image=im, interpolation=interp, i=dict(Vector=uv))
    def uv(s, name): return s.n("UVMap", uv_map=name).outputs[0]
    def math(s, op, a, b=0., c=0., clamp=False): x = s.n("Math", operation=op, use_clamp=clamp, i={0: a, 1: b, 2: c}); return x.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        x = s.n("Mix", data_type="RGBA", blend_type=mode); g = lambda v: v if hasattr(v, "is_output") else (*v, 1) if len(v) == 3 else v
        for k, v in ((0, f), (6, g(a)), (7, g(b))):
            if hasattr(v, "is_output"): s.t.links.new(v, x.inputs[k])
            else: x.inputs[k].default_value = v
        return x.outputs[2]
    def ramp(s, v, a, b, lo=0., hi=1.): return s.n("MapRange", interpolation_type="SMOOTHSTEP", i={"Value": v, "From Min": a, "From Max": b, "To Min": lo, "To Max": hi}).outputs[0]
    def sep(s, c): return s.n("SeparateColor", i={0: c}).outputs
    def scale(s, v, k): return s.n("Mapping", i={"Vector": v, "Scale": k if hasattr(k, "__len__") else (k, k, k)}).outputs[0]
    def done(s, bsdf, disp=None): s.t.links.new(bsdf, s.out.inputs[0]); return s.m
_c = {}
def once(f):
    def g(*a):
        if (f.__name__, a) not in _c: _c[(f.__name__, a)] = f(*a)
        return _c[(f.__name__, a)]
    return g
@once
def skin(side):
    t = NT("skin_" + side); uv = t.uv("uv"); c = t.tex("BODY_hand_col.png", uv).outputs[0]; m = t.sep(t.tex("BODY_hand_mask.png", uv, False, "Linear").outputs[0]); h = t.tex("BODY_hand_h.png", uv, False).outputs[0]; flex = t.n("Attribute", attribute_type="OBJECT", attribute_name="flex").outputs[2]
    # skin stretched over bent knuckles: paler, smoother; relaxed: redder and creased
    kn, tip, palm = m[0], m[1], m[2]; tight = t.math("MULTIPLY", kn, t.ramp(flex, .25, .8)); c = t.mix(t.math("MULTIPLY", tight, .30), c, (.72, .47, .36))
    pale = t.n("Attribute", attribute_type="OBJECT", attribute_name="pale").outputs[2]; pin = t.n("Attribute", attribute_type="OBJECT", attribute_name="press").outputs[2]; c = t.mix(t.math("MULTIPLY", t.math("ADD", t.math("MULTIPLY", kn, .45), t.math("MULTIPLY", tip, .35)), pale), c, (.78, .55, .42)); c = t.mix(t.math("MULTIPLY", t.math("MULTIPLY", tip, pin), .30), c, (.80, .50, .40)); big = t.n("TexNoise", i={"Vector": uv, "Scale": 26., "Detail": 3., "Roughness": .6}).outputs[0]; c = t.mix(t.ramp(big, .42, .72, 0, .10), c, (.62, .25, .20)); hs = t.n("HueSaturation", i={"Saturation": .96 if side == "r" else .99, "Value": .92 if side == "r" else .90, "Color": c}).outputs[0]
    lines = t.n("TexVoronoi", feature="DISTANCE_TO_EDGE", i={"Vector": t.n("VectorMath", operation="ADD", i={0: uv, 1: t.n("VectorMath", operation="SCALE", i={0: t.n("TexNoise", i={"Vector": uv, "Scale": 300., "Detail": 1.}).outputs[1], "Scale": .0016}).outputs[0]}).outputs[0], "Scale": 620.}).outputs[0]; cells = t.ramp(lines, 0., .22)
    fade = t.math("SUBTRACT", 1., t.math("MULTIPLY", tight, .75)); hh = t.math("MULTIPLY", t.math("SUBTRACT", h, .5), fade); H = t.math("ADD", t.math("MULTIPLY", hh, 1.0), t.math("MULTIPLY", cells, .045)); fine = t.n("TexNoise", i={"Vector": uv, "Scale": 900., "Detail": 2.}).outputs[0]; H = t.math("ADD", H, t.math("MULTIPLY", fine, .03))
    b = t.n("Bump", i={"Strength": 1., "Distance": .00135, "Height": H}).outputs[0]
    ro = t.math("ADD", .43, t.math("MULTIPLY", t.math("SUBTRACT", big, .5), .50)); ro = t.math("SUBTRACT", ro, t.math("MULTIPLY", hh, .22)); ro = t.math("ADD", ro, t.math("MULTIPLY", t.math("SUBTRACT", fine, .5), .34)); ro = t.math("SUBTRACT", ro, t.math("MULTIPLY", tight, .08)); ro = t.math("ADD", ro, t.math("MULTIPLY", palm, .05))
    p = t.n("BsdfPrincipled", subsurface_method="RANDOM_WALK_SKIN", i={"Base Color": hs, "Roughness": ro, "IOR": 1.4, "Subsurface Weight": 1., "Subsurface Radius": (1., .36, .19), "Subsurface Scale": .0013, "Subsurface Anisotropy": .0, "Normal": b, "Specular IOR Level": .5}); return t.done(p.outputs[0])
@once
def nail():
    t = NT("nail"); uv = t.uv("nail"); s = t.n("SeparateXYZ", i={0: uv}).outputs; x, y = t.math("MODULO", s[0], 2.), s[1]; pinch = t.math("MULTIPLY", t.math("LESS_THAN", s[0], 3.5), t.n("Attribute", attribute_type="OBJECT", attribute_name="press").outputs[2]); dx = t.math("SUBTRACT", x, .5); d2 = t.math("MULTIPLY", dx, dx)
    ny = t.math("ADD", y, t.math("MULTIPLY", t.n("TexNoise", i={"Vector": uv, "Scale": 9.}).outputs[0], .02)); lun = t.ramp(t.math("ADD", ny, t.math("MULTIPLY", d2, 1.1)), .16, .22, 1, 0); free = t.ramp(t.math("SUBTRACT", ny, t.math("MULTIPLY", d2, -.22)), .945, .965)
    c = t.mix(t.math("MULTIPLY", lun, .55), (.66, .33, .27), (.78, .55, .47)); c = t.mix(t.ramp(y, .76, .92, 0, .25), c, (.72, .43, .35)); c = t.mix(t.math("MULTIPLY", free, .75), c, (.62, .50, .40)); dirt = t.n("TexNoise", i={"Vector": t.scale(uv, (9, 3, 1)), "Scale": 2.}).outputs[0]; c = t.mix(t.math("MULTIPLY", t.math("MULTIPLY", free, t.ramp(dirt, .5, .7)), .35), c, (.25, .17, .11))
    c = t.mix(t.math("MULTIPLY", pinch, t.ramp(y, .45, .75, 0, .34)), c, (.76, .53, .43)); c = t.mix(t.math("MULTIPLY", pinch, t.ramp(y, .16, .50, .30, 0)), c, (.62, .20, .17)); pl = t.n("Attribute", attribute_type="OBJECT", attribute_name="pale").outputs[2]; c = t.mix(t.math("MULTIPLY", pl, t.ramp(y, .40, .66, 0, .5)), c, (.80, .62, .50)); rid = t.n("TexNoise", i={"Vector": t.scale(uv, (34, 1.2, 1)), "Scale": 1., "Detail": 3.}).outputs[0]; b = t.n("Bump", i={"Strength": .5, "Distance": .00012, "Height": rid}).outputs[0]; ro = t.math("ADD", .30, t.math("MULTIPLY", t.n("TexNoise", i={"Vector": uv, "Scale": 6., "Detail": 4.}).outputs[0], .16))
    p = t.n("BsdfPrincipled", subsurface_method="RANDOM_WALK", i={"Base Color": c, "Roughness": ro, "IOR": 1.5, "Subsurface Weight": 1., "Subsurface Radius": (1., .4, .25), "Subsurface Scale": .0012, "Normal": b}); return t.done(p.outputs[0])
@once
def hair():
    t = NT("hair"); p = t.n("BsdfPrincipled", i={"Base Color": (.10, .055, .030, 1), "Roughness": .42, "IOR": 1.5}); return t.done(p.outputs[0])
PH = ROOT + "/assets/ph/"
@once
def denim():
    t = NT("denim"); uv = t.uv("uv"); c = t.tex("BODY_jeans_col.jpg", uv).outputs[0]; h = t.tex("BODY_jeans_h.png", uv, False).outputs[0]; w = t.scale(uv, 1.28 / .2729); d = t.tex(PH + "denim_fabric_04/denim_fabric_04_Diffuse_2k.jpg", w, True, "Linear").outputs[0]; wd = t.tex(PH + "denim_fabric_04/denim_fabric_04_Displacement_2k.png", w, False, "Linear").outputs[0]
    lum = t.n("RGBToBW", i={0: d}).outputs[0]; k = t.math("DIVIDE", lum, .135); k = t.math("ADD", .10, t.math("MULTIPLY", k, .90)); c = t.n("VectorMath", operation="SCALE", i={0: c, "Scale": k}).outputs[0]; sl = t.n("TexNoise", i={"Vector": t.scale(uv, (330., 7., 1.)), "Scale": 1., "Detail": 3., "Roughness": .6}).outputs[0]; s2 = t.n("TexNoise", i={"Vector": t.scale(uv, (9., 300., 1.)), "Scale": 1., "Detail": 2.}).outputs[0]; bl = t.n("TexNoise", i={"Vector": uv, "Scale": 13., "Detail": 5., "Roughness": .62}).outputs[0]
    g = t.math("ADD", .52, t.math("ADD", t.math("MULTIPLY", sl, .55), t.math("MULTIPLY", s2, .20))); g = t.math("MULTIPLY", g, t.ramp(bl, .30, .72, .86, 1.14)); c = t.n("VectorMath", operation="SCALE", i={0: c, "Scale": g}).outputs[0]; c = t.n("HueSaturation", i={"Hue": .488, "Saturation": .76, "Value": .94, "Color": c}).outputs[0]
    hm = t.n("SeparateXYZ", i={0: t.n("TexCoord").outputs["Generated"]}).outputs[2]; gr = t.math("MULTIPLY", t.ramp(hm, .012, .11, 1, 0), t.ramp(bl, .40, .66, .10, .55)); c = t.mix(gr, c, (.17, .145, .11)); back = t.n("NewGeometry").outputs["Backfacing"]; c = t.mix(back, c, (.33, .40, .47))
    H = t.math("ADD", t.math("MULTIPLY", h, .004), t.math("MULTIPLY", wd, .0005)); b = t.n("Bump", i={"Strength": 1., "Distance": 1., "Height": H}).outputs[0]
    p = t.n("BsdfPrincipled", i={"Base Color": c, "Roughness": .82, "Specular IOR Level": .25, "Sheen Weight": .18, "Sheen Roughness": .45, "Sheen Tint": (.75, .85, 1., 1), "Normal": b}); return t.done(p.outputs[0])
@once
def jersey():
    t = NT("jersey"); uv = t.uv("uv"); aux = t.n("SeparateXYZ", i={0: t.uv("aux")}).outputs; rib, dj = aux[0], aux[1]; w = t.scale(uv, (1 / .2906, 1 / .2762, 1)); d = t.tex(PH + "jersey_melange/jersey_melange_Diffuse_2k.jpg", w, True, "Linear").outputs[0]; wd = t.tex(PH + "jersey_melange/jersey_melange_Displacement_2k.png", w, False, "Linear").outputs[0]
    lum = t.n("RGBToBW", i={0: d}).outputs[0]; c = t.n("ValToRGB", i={0: lum}); e = c.color_ramp.elements; e[0].position, e[0].color = .10, (.112, .108, .103, 1); e[1].position, e[1].color = .55, (.44, .425, .40, 1); c = c.outputs[0]; wear = t.n("TexNoise", i={"Vector": uv, "Scale": 14., "Detail": 4.}).outputs[0]; c = t.mix(t.ramp(wear, .45, .75, 0, .18), c, (.34, .33, .31))
    x = t.n("SeparateXYZ", i={0: uv}).outputs[0]; r = t.math("SINE", t.math("MULTIPLY", x, 6.28318 / .0033)); rr = t.math("MULTIPLY", t.math("ADD", t.math("MULTIPLY", r, .5), .5), rib); c = t.mix(t.math("MULTIPLY", rib, t.ramp(r, -1, .2, .42, 0)), c, (.095, .091, .087))
    ad = t.math("ABSOLUTE", dj); seam = t.ramp(ad, .0006, .0022, 1, 0); c = t.mix(t.math("MULTIPLY", seam, .5), c, (.10, .10, .10)); fz = t.n("TexNoise", i={"Vector": uv, "Scale": 700., "Detail": 3.}).outputs[0]
    H = t.math("ADD", t.math("MULTIPLY", wd, .0007), t.math("MULTIPLY", rr, .0009)); H = t.math("ADD", H, t.math("MULTIPLY", fz, .00035)); H = t.math("SUBTRACT", H, t.math("MULTIPLY", seam, .0012)); b = t.n("Bump", i={"Strength": .9, "Distance": 1., "Height": H}).outputs[0]
    p = t.n("BsdfPrincipled", i={"Base Color": c, "Roughness": .9, "Specular IOR Level": .2, "Sheen Weight": .35, "Sheen Roughness": .5, "Normal": b}); return t.done(p.outputs[0])
@once
def shoe(side):
    t = NT("shoe_" + side); uv = t.uv("uv"); c = t.tex("BODY_shoe_col.png", uv, True, "Linear").outputs[0]; a, z = t.uv("rest"), t.n("SeparateXYZ", i={0: t.uv("restz")}).outputs[0]; s = t.sep(c); blue = t.ramp(t.math("SUBTRACT", s[2], s[0]), .0, .03); c = t.mix(blue, t.n("VectorMath", operation="SCALE", i={0: c, "Scale": 1.35}).outputs[0], t.n("VectorMath", operation="MULTIPLY_ADD", i={0: c, 1: (1.42, 1.22, .98), 2: (.007, .008, .009)}).outputs[0])
    off = t.n("VectorMath", operation="ADD", i={0: a, 1: (3.1, 1.7, 0) if side == "r" else (0, 0, 0)}).outputs[0]; n1 = t.n("TexNoise", i={"Vector": off, "Scale": 38., "Detail": 6., "Roughness": .65}).outputs[0]; low = t.ramp(z, .022, .062, 1, 0); d = t.math("MULTIPLY", t.ramp(t.math("ADD", n1, t.math("MULTIPLY", low, .16)), .50, .72), t.math("ADD", .28, t.math("MULTIPLY", low, .45))); c = t.mix(d, c, (.20, .160, .110)); du = t.n("TexNoise", i={"Vector": off, "Scale": 95., "Detail": 5., "Roughness": .7}).outputs[0]; c = t.mix(t.math("MULTIPLY", t.ramp(du, .40, .76, .03, .21), blue), c, (.23, .205, .17)); se = t.math("MULTIPLY", t.math("SUBTRACT", 1., blue), t.ramp(du, .40, .66, .12, .72)); c = t.mix(se, c, (.21, .17, .115))
    g = t.n("TexNoise", i={"Vector": off, "Scale": 21., "Detail": 3.}).outputs[0]; c = t.mix(t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(g, .56, .70), low), .35), c, (.10, .125, .035)); f = t.n("TexNoise", i={"Vector": off, "Scale": 900., "Detail": 2.}).outputs[0]; b = t.n("Bump", i={"Strength": .6, "Distance": .0006, "Height": f}).outputs[0]
    p = t.n("BsdfPrincipled", i={"Base Color": c, "Roughness": .78, "Specular IOR Level": .3, "Sheen Weight": t.math("MULTIPLY", blue, .15), "Normal": b}); return t.done(p.outputs[0])
@once
def sock(): t = NT("sock"); p = t.n("BsdfPrincipled", i={"Base Color": (.055, .057, .065, 1), "Roughness": .95, "Sheen Weight": .3}); return t.done(p.outputs[0])
@once
def plain_skin(): t = NT("skin_plain"); p = t.n("BsdfPrincipled", i={"Base Color": (.55, .32, .22, 1), "Roughness": .5, "Subsurface Weight": .3, "Subsurface Radius": (1., .36, .19), "Subsurface Scale": .003}); return t.done(p.outputs[0])
@once
def head_hair(): t = NT("head_hair"); p = t.n("BsdfPrincipled", i={"Base Color": (.045, .028, .018, 1), "Roughness": .55}); return t.done(p.outputs[0])
@once
def undershirt(): t = NT("undershirt"); p = t.n("BsdfPrincipled", i={"Base Color": (.16, .16, .165, 1), "Roughness": .95}); return t.done(p.outputs[0])
