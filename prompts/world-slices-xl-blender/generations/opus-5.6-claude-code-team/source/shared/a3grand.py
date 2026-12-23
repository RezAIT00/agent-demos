"""Caverns 100 to 200 m wide for the deep cut faces (CONTRACT point 11), for is and br.
c = Big(F, u, z, hw, hh, parts, floor, deep, wall, MAIN, CUT, seed, lamps)      u = metres along the face, z = height of the local zero
    parts: ("o", x, z, rx, rz) chambers, ("l", x0, z0, x1, z1, r0, r1) passages, melted together with rough walls; floor = [(x, z), ...] or None; deep = (at the lip, at the back)
    lamps: (x, y, z, power, (r, g, b)): their light is baked into the walls (attribute gl), so it costs no samples and shows at 600 m and at night
The shell lies in MAIN and closes the face for good. c.pts() gives places on floor, ceiling and walls, c.scatter() puts copies there, c.lake(), c.fall(), c.kit() fill it.
Local axes as in a3faces: x = to the right for someone who looks at the face, y = into the rock, z = up."""
import os, math, numpy as np, bpy
import a3lib as A, a3kit as K, a3finds as D, wedge
import wscommon as ws
from a3geo import fbm, smooth as sm, frame_value
_m, _p = {}, {}
DIM = dict(lime=.52, spar=.42, salt=.46, sinter=.62, ice=.52, sand=.62, art=.85, ameth=.90, jungle=1.0)          # pale rock takes less of the lamp light, or it looks like paper
GAIN = .20                                              # how strong the lamps of all caverns are
ART = (0, 0, 100, 25)                                   # where the paintings lie on the wall: middle u, foot z, width, height


def sdf(parts, seed, rough=1.0, k=6.0, warp=9.0, low=1.0, box=None):
    def f(X, Z):
        d = None; X, Z = np.asarray(X, float), np.asarray(Z, float); b = warp; X, Z = X + b * fbm(Z / (2.6 * b + 2) + seed, X / (4.5 * b + 2), 3, seed + 11), Z + .62 * b * fbm(X / (2.8 * b + 2) - seed, Z / (5 * b + 2), 3, seed + 12)          # crooked, no ovals
        for p in parts:
            if p[0] == "o": _, x, z, a, b = p; e = (np.hypot((X - x) / a, np.where(Z < z, (Z - z) / (b * low), (Z - z) / b)) - 1) * min(a, b)
            else: _, x0, z0, x1, z1, r0, r1 = p; q = np.array((x1 - x0, z1 - z0), float); t = np.clip(((X - x0) * q[0] + (Z - z0) * q[1]) / max(q @ q, 1e-6), 0, 1); e = np.hypot(X - x0 - t * q[0], Z - z0 - t * q[1]) - (r0 + (r1 - r0) * t)
            if d is None: d = e
            else: h = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = d * (1 - h) + e * h - k * h * (1 - h)
        if box: d = np.maximum(d, np.maximum(np.abs(X) - .93 * box[0], (Z - .93 * box[1]) * 1.0))          # no straight cut where a chamber reaches the edge of its patch
        return d + rough * (4.6 * fbm(X / 19 + seed, Z / 15, 4, seed) + 1.9 * fbm(X / 6.0 + seed, Z / 4.6, 4, seed + 1))
    return f


def glmul(n, c, kind="GEOMETRY", name="gl"):
    """the baked lamp light on a colour"""
    return n.mix(1.0, c, n.attr(name, kind).outputs["Color"], "MULTIPLY")


def finish(n, m, cc, c, rough, h=None, dist=.3, inst=False, coat=0.0, extra=None, shade=None, dim=1.0):
    p = n("BsdfPrincipled", Base_Color=c, Roughness=rough)
    if h is not None: n.put(p, "Normal", n("Bump", Strength=.9, Distance=dist, Height=h).outputs[0])
    if coat: n.put(p, "Coat Weight", coat); n.put(p, "Coat Roughness", .08)
    e = glmul(n, c if shade is None else n.mix(1.0, c, shade, "MULTIPLY"), "INSTANCER" if inst else "GEOMETRY", "i_gl" if inst else "gl"); n.put(p, "Emission Color", e if extra is None else n.mix(1.0, e, extra, "ADD")); n.put(p, "Emission Strength", n.m("ADD", .62 * dim, n.m("MULTIPLY", A.night_value(n, cc), 1.0 * dim))); m.cycles.emission_sampling = "NONE"; A.out(n, p); return m


def wall(cc, th):
    """rock inside a cavern"""
    if (cc, th) in _m: return _m[cc, th]
    m, n = A.material(f"{cc}_big_{th}"); co = n("TexCoord").outputs["Object"]; f = n.noise(co, .33, 7, .72).outputs[0]; f2 = n.noise(co, 1.5, 6, .72).outputs[0]; z = n("SeparateXYZ", Vector=co).outputs[2]; nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]; ed = n.attr("ed").outputs[2]
    dr = n.noise(n("Mapping", Vector=n.mix(.12, co, n.noise(co, .2, 4).outputs[1]), Scale=(.75, .75, .055)).outputs[0], 1.0, 6, .66).outputs[0]; h = n.m("ADD", n.m("MULTIPLY", f, 1.2), n.m("MULTIPLY", f2, .5)); ro, co_, ex = .8, 0.0, None
    bd = n.m("ADD", z, n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .018, 5, .6).outputs[0], .5), 60.0), n.m("MULTIPLY", n.m("SUBTRACT", f, .5), 2.4))); bn = lambda s_: n("TexNoise", {"noise_dimensions": "1D"}, W=bd, Scale=s_, Detail=5, Roughness=.72).outputs[0]
    if th == "ice":
        v = n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=n.mix(.2, co, n.noise(co, .5, 4).outputs[1]), Scale=.42, Smoothness=.6).outputs[0]; c = n.ramp(n.m("ADD", n.m("MULTIPLY", v, .55), n.m("MULTIPLY", f, .5)), [(.25, (.38, .58, .68)), (.45, (.13, .42, .58)), (.62, (.030, .23, .42)), (.85, (.006, .085, .22))]); c = n.mix(n.rng(bn(.20), .60, .68, 0, .85), c, (.05, .055, .06)); h = n.m("ADD", n.m("MULTIPLY", v, 1.6), n.m("MULTIPLY", f2, .2)); ro, co_ = .16, .6
    elif th == "basalt":
        v = n("TexVoronoi", Vector=n("Mapping", Vector=n.mix(.03, co, n.noise(co, .15, 3).outputs[1]), Scale=(.62, .62, .030)).outputs[0], Scale=1.0); g = n("SeparateColor", Color=v.outputs[1]).outputs[0]; c = n.ramp(g, [(0, (.030, .029, .031)), (.5, (.062, .057, .054)), (1, (.105, .092, .080))]); c = n.mix(n.rng(f, .54, .66, 0, .8), c, (.150, .062, .026)); c = n.mix(n.m("MULTIPLY", n.rng(nz, .3, .8), n.rng(f2, .42, .56)), c, (.10, .115, .030)); h = n.m("ADD", n.m("MULTIPLY", g, 1.6), n.m("MULTIPLY", f2, .6)); ro = .62
    elif th == "lime":
        c = n.ramp(dr, [(.30, (.21, .125, .060)), (.42, (.42, .28, .16)), (.54, (.60, .48, .33)), (.66, (.70, .62, .48)), (.78, (.33, .19, .095))]); h = n.m("ADD", n.m("MULTIPLY", dr, 2.6), n.m("MULTIPLY", f2, .35)); ro, co_ = .42, .25
    elif th == "sinter":
        c = n.ramp(bn(.42), [(.30, (.52, .49, .43)), (.42, (.55, .33, .14)), (.50, (.62, .57, .48)), (.58, (.50, .19, .055)), (.66, (.60, .44, .25)), (.78, (.26, .29, .23))]); c = n.mix(n.rng(dr, .50, .66, 0, .75), c, (.82, .80, .74)); h = n.m("ADD", n.m("MULTIPLY", dr, 1.8), n.m("MULTIPLY", f2, .5)); ro, co_ = .35, .3
    elif th in ("ameth", "spar", "emer", "topaz"):
        v = n("TexVoronoi", Vector=n.mix(.10, co, n.noise(co, .9, 4).outputs[1]), Scale=.62); g = n("SeparateColor", Color=v.outputs[1]); C1, C2, C3 = dict(ameth=((.10, .018, .22), (.30, .10, .52), (.62, .46, .74)), spar=((.16, .34, .36), (.40, .56, .54), (.66, .52, .34)), emer=((.008, .13, .055), (.02, .30, .13), (.30, .52, .38)), topaz=((.40, .11, .012), (.72, .32, .05), (.86, .66, .36)))[th]
        c = n.mix(n.rng(v.outputs[0], .15, .75), n.mix(g.outputs[0], C2, C3), C1); a_ = n.m("ADD", ed, n.m("MULTIPLY", n.m("SUBTRACT", f, .5), 4.0)); rim = n.ramp(n.rng(a_, 0, 5.4), [(0, (.12, .16, .11)), (.22, (.30, .34, .27)), (.34, (.62, .60, .55)), (.46, (.22, .30, .36)), (.60, (.74, .72, .68)), (.74, (.44, .36, .40)), (.88, C3)]); c = n.mix(n.rng(a_, 4.4, 5.6), rim, c); h = n.m("ADD", n.m("MULTIPLY", v.outputs[0], n.m("MULTIPLY", n.rng(a_, 4, 6), -2.2)), n.m("MULTIPLY", f2, .3)); ro, co_ = .14, .8
    elif th == "earth":
        c = n.ramp(bn(.26), [(.28, (.30, .095, .035)), (.42, (.46, .19, .070)), (.52, (.58, .33, .14)), (.60, (.24, .075, .032)), (.72, (.50, .30, .17))]); pk = n.noise(n("Mapping", Vector=co, Rotation=(0, .5, .3), Scale=(2.2, 2.2, .35)).outputs[0], 1.0, 4, .6).outputs[0]; c = n.mix(1.0, c, n.ramp(pk, [(.35, (.55, .5, .46)), (.55, (1.05, 1.05, 1.05))]), "MULTIPLY"); q = n.rng(n.noise(n("Mapping", Vector=co, Rotation=(0, .8, 0), Scale=(.05, .05, .5)).outputs[0], 1.0, 6, .7, 1.5).outputs[0], .60, .64); c = n.mix(q, c, n.mix(n.rng(f2, .55, .62), (.70, .66, .58), (.86, .52, .10))); h = n.m("ADD", h, n.m("MULTIPLY", pk, .5)); ro = .9
    elif th == "sand":                                                                                                                                                                         # pale desert sandstone, cross bedded
        x_ = n("SeparateXYZ", Vector=co); q = n.m("ADD", z, n.m("ADD", n.m("MULTIPLY", x_.outputs[0], .30), n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .05, 4).outputs[0], .5), 26.0))); cb = n("TexNoise", {"noise_dimensions": "1D"}, W=q, Scale=1.3, Detail=5, Roughness=.7).outputs[0]
        c = n.ramp(bn(.20), [(.30, (.42, .26, .13)), (.42, (.66, .48, .29)), (.52, (.76, .62, .43)), (.60, (.50, .27, .13)), (.72, (.72, .60, .44))]); c = n.mix(1.0, c, n.ramp(cb, [(.34, (.62, .56, .52)), (.50, (1, 1, 1)), (.66, (1.12, 1.08, 1.0))]), "MULTIPLY"); h = n.m("ADD", n.m("MULTIPLY", cb, 1.5), n.m("MULTIPLY", f2, .7)); ro = .88
    elif th == "jungle":                                                                                                                                                                       # wet limestone under moss, ferns and seeping water
        c = n.ramp(dr, [(.30, (.13, .12, .10)), (.44, (.30, .27, .22)), (.56, (.48, .44, .36)), (.68, (.36, .28, .19)), (.78, (.16, .15, .12))]); mo = n.m("MULTIPLY", n.rng(n.m("ADD", f, n.m("MULTIPLY", nz, .16)), .44, .56), n.rng(f2, .34, .48)); c = n.mix(n.m("MULTIPLY", mo, .92), c, n.ramp(f2, [(.36, (.018, .050, .010)), (.52, (.060, .135, .020)), (.66, (.155, .235, .040))])); h = n.m("ADD", n.m("MULTIPLY", dr, 1.8), n.m("ADD", n.m("MULTIPLY", f2, .5), n.m("MULTIPLY", mo, .5))); ro, co_ = .6, .15
    elif th == "art":                                                                                                                                                                          # red shelter with paintings
        c = n.ramp(bn(.22), [(.28, (.44, .20, .100)), (.42, (.62, .34, .18)), (.54, (.72, .48, .29)), (.64, (.46, .21, .11)), (.74, (.66, .42, .25))]); c = n.mix(n.rng(dr, .58, .72, 0, .6), c, (.16, .10, .075)); uv = n("SeparateXYZ", Vector=n("UVMap").outputs[0]); im = bpy.data.images.load(os.path.join(ws.ROOT if hasattr(ws, "ROOT") else A.ROOT, "countries", cc, "tex", "a3_rockart.png"), check_existing=True); im.colorspace_settings.name = "Non-Color"
        ta = n("TexImage", {"image": im, "extension": "CLIP"}, Vector=n("CombineXYZ", X=n.m("ADD", n.m("DIVIDE", uv.outputs[0], ART[2]), .5 - ART[0] / ART[2]), Y=n.m("DIVIDE", n.m("SUBTRACT", uv.outputs[1], ART[1]), ART[3])).outputs[0]).outputs[0]; ta = n("SeparateColor", Color=ta); h = n.m("ADD", n.m("MULTIPLY", f, .8), n.m("MULTIPLY", f2, .5)); ro = .85
        for i, p_ in enumerate(((.26, .028, .012), (.88, .84, .76), (.80, .46, .06))): c = n.mix(n.m("MULTIPLY", ta.outputs[i], n.rng(f2, .30, .42, .55, .97)), c, p_)
    elif th == "salt":
        c = n.ramp(bn(.30), [(.26, (.80, .78, .75)), (.38, (.74, .44, .36)), (.46, (.86, .84, .80)), (.55, (.52, .20, .13)), (.61, (.84, .76, .70)), (.70, (.34, .33, .33)), (.78, (.88, .86, .84))]); h = n.m("ADD", n.m("MULTIPLY", bn(.30), 1.6), n.m("MULTIPLY", f2, .5)); ro, co_ = .30, .5
    elif th == "sea":
        c = n.ramp(f, [(.30, (.022, .030, .030)), (.48, (.060, .064, .058)), (.62, (.100, .096, .080)), (.74, (.045, .060, .050))]); sp = n("TexVoronoi", Vector=n.mix(.3, co, n.noise(co, .7, 4).outputs[1]), Scale=.55); g = n("SeparateColor", Color=sp.outputs[1]).outputs[0]; c = n.mix(n.m("MULTIPLY", n.rng(sp.outputs[0], .55, .30), n.rng(f2, .44, .54)), c, n.ramp(g, [(0, (.42, .10, .05)), (.25, (.50, .28, .05)), (.45, (.20, .26, .06)), (.62, (.46, .14, .26)), (.8, (.10, .26, .22))], "CONSTANT")); ro, co_ = .35, .5
    else:                                                                                                                                                                                      # magma: scorched rock, glowing cracks near the melt
        c = n.ramp(f, [(.30, (.020, .015, .014)), (.50, (.052, .036, .030)), (.62, (.115, .046, .026)), (.76, (.060, .050, .046))]); ck = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.25, co, n.noise(co, .4, 5).outputs[1]), Scale=.17).outputs[0]; ex = n.mix(n.m("MULTIPLY", n.rng(ck, .035, .0), n.rng(n.noise(co, .06, 4).outputs[0], .46, .58)), (0, 0, 0), (1.1, .13, .006)); ro = .75
    _m[cc, th] = finish(n, m, cc, c, ro, h, .55, False, co_, ex, n.ramp(n.m("ADD", n.m("MULTIPLY", f, .6), n.m("MULTIPLY", f2, .4)), [(.34, (.16, .16, .19)), (.50, (.72, .72, .74)), (.62, (1.25, 1.22, 1.16))]), DIM.get(th, 1.0)); return m


def liquid(cc, th):
    if (cc, "liq", th) in _m: return _m[cc, "liq", th]
    m, n = A.material(f"{cc}_bigliq_{th}"); co = n("TexCoord").outputs["Object"]; t = n.m("DIVIDE", frame_value(n), 30.0); mv = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", t, .25), Y=n.m("MULTIPLY", t, .16), Z=n.m("MULTIPLY", t, .1)).outputs[0]).outputs[0]
    if th == "lava":
        e = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.20, mv, n.noise(mv, .35, 5).outputs[1]), Scale=.21).outputs[0]; q = n.noise(mv, .10, 6, .66).outputs[0]; k = n.m("MULTIPLY", n.rng(e, .02, .16), n.rng(q, .40, .56)); c = n.ramp(n.m("SUBTRACT", 1.0, k), [(.05, (.012, .002, .001)), (.4, (.24, .008, .0)), (.7, (.80, .042, .001)), (.93, (1, .115, .004)), (1, (1, .27, .02))]); p = n("BsdfPrincipled", Base_Color=(.02, .017, .017), Roughness=.6); n.put(p, "Emission Color", c); n.put(p, "Emission Strength", 1.25)
    else:
        c1, c2, g = dict(blue=((.004, .075, .16), (.03, .34, .46), .42), milk=((.06, .33, .40), (.38, .68, .68), .30), green=((.006, .10, .075), (.05, .42, .28), .36), neon=((.0, .24, .30), (.03, .72, .70), .60), dark=((.004, .016, .020), (.02, .07, .08), .16))[th]; q = n.noise(mv, .11, 5, .62).outputs[0]; c = n.mix(n.rng(q, .34, .66), c1, c2); w = n.m("ADD", n.noise(mv, .9, 4, .6).outputs[0], n.m("MULTIPLY", n.noise(mv, 3.3, 3, .6).outputs[0], .3)); p = n("BsdfPrincipled", Base_Color=c, Roughness=.05, IOR=1.33, Normal=n("Bump", Strength=.35, Distance=.10, Height=w).outputs[0]); lo_ = n.rng(n.m("ABSOLUTE", n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]), .25, .75, .22, 1.0); c = n.mix(1.0, c, n("CombineColor", Red=lo_, Green=n.m("ADD", n.m("MULTIPLY", lo_, .8), .2), Blue=n.m("ADD", n.m("MULTIPLY", lo_, .7), .3)).outputs[0], "MULTIPLY"); n.put(p, "Emission Color", c); n.put(p, "Emission Strength", n.m("ADD", g, n.m("MULTIPLY", A.night_value(n, cc), g * .8)))
    m.cycles.emission_sampling = "NONE"; A.out(n, p); _m[cc, "liq", th] = m; return m


def stuff(cc, th):
    """material of the copies: colour by instance, light from the baked lamps"""
    if (cc, "st", th) in _m: return _m[cc, "st", th]
    m, n = A.material(f"{cc}_bigst_{th}"); co = n("TexCoord").outputs["Object"]; r = n("ObjectInfo").outputs["Random"]; f = n.noise(n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", r, 50.0), Y=0.0, Z=0.0).outputs[0]).outputs[0], 3.0, 5, .7).outputs[0]; z = n("SeparateXYZ", Vector=co).outputs[2]
    R = dict(lime=[(0, (.70, .58, .42)), (.35, (.80, .72, .58)), (.7, (.58, .42, .26)), (1, (.84, .79, .70))], ice=[(0, (.26, .55, .68)), (.5, (.44, .68, .77)), (1, (.08, .33, .50))], ameth=[(0, (.13, .022, .30)), (.5, (.30, .09, .54)), (1, (.55, .34, .74))], spar=[(0, (.40, .60, .62)), (.4, (.70, .72, .66)), (.7, (.66, .47, .25)), (1, (.50, .30, .13))], emer=[(0, (.008, .20, .075)), (.6, (.03, .40, .17)), (1, (.25, .60, .40))], topaz=[(0, (.62, .20, .015)), (.6, (.86, .42, .06)), (1, (.92, .70, .38))], salt=[(0, (.86, .84, .82)), (.6, (.86, .60, .54)), (1, (.92, .91, .90))], basalt=[(0, (.032, .030, .031)), (.6, (.075, .066, .060)), (1, (.12, .10, .085))], sand=[(0, (.60, .42, .24)), (.5, (.74, .58, .38)), (1, (.46, .27, .14))], jungle=[(0, (.30, .27, .20)), (.4, (.14, .20, .06)), (.7, (.42, .38, .30)), (1, (.10, .17, .04))], sea=[(0, (.42, .10, .05)), (.3, (.52, .30, .06)), (.55, (.46, .14, .28)), (.8, (.12, .30, .24)), (1, (.60, .56, .46))])[th]
    c = n.mix(1.0, n.ramp(r, R), n.ramp(f, [(.32, (.55, .52, .50)), (.60, (1.12, 1.12, 1.12))]), "MULTIPLY"); gem = th in ("ameth", "spar", "emer", "topaz", "ice", "salt")
    if gem: c = n.mix(n.rng(z, .85, .10, 0, .75), c, n.mix(.5, c, (.62, .60, .60)))
    _m[cc, "st", th] = finish(n, m, cc, c, .08 if gem else .5, None if gem else f, .05, True, .9 if gem else .2, None, n.ramp(n.m("ADD", z, n.m("MULTIPLY", n.m("SUBTRACT", r, .5), .5)), [(0, (.12, .11, .16)), (.45, (.50, .50, .54)), (.95, (1.35, 1.32, 1.28))]), DIM.get(th, 1.0)); return m


def protos(cc, kind, th):
    """unit shapes, 1 m high, foot at the origin"""
    if (cc, kind, th) in _p: return _p[cc, kind, th]
    c = bpy.data.collections.new(f"{cc}_src_big_{kind}_{th}"); c.use_fake_user = True; g = np.random.default_rng(len(_p) + 5); m = stuff(cc, th)
    for i in range(4):
        k = K.Kit()
        if kind == "drip":                                                                       # stalagmite / stalactite / icicle bundle
            for j in range(1 if i < 2 else 3): z = np.linspace(0, 1, 11) * (1 if j == 0 else g.uniform(.35, .7)); r = .15 * (1 - z / z[-1])**.72 * (1 + .22 * np.sin(z * 23 + i) * (1 - z / z[-1])) + .004; k.lathe(list(zip(r, z)), 0, (0, 0) if j == 0 else tuple(g.normal(0, .12, 2)), 10, smooth=True)
        elif kind == "pillar": z = np.linspace(0, 1, 13); r = .10 + .11 * np.abs(z * 2 - 1)**2.2 + .015 * np.sin(z * 31 + i * 2); k.lathe(list(zip(r, z)), 0, (0, 0), 12, smooth=True)
        elif kind == "gem":
            for j in range([1, 3, 6, 9][i]): a = g.uniform(0, 6.28); t = 0 if j == 0 else g.uniform(.25, .85); l = 1.0 if j == 0 else g.uniform(.35, .85); D.crystal(k, (math.cos(a) * .06 * (j > 0), math.sin(a) * .06 * (j > 0), -.04), (math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)), l, l * g.uniform(.085, .15), 0, g.random())
        elif kind == "column":                                                                   # a clump of basalt columns
            for j in range(7): a = j * 1.047; x, y = (0, 0) if j == 6 else (math.cos(a) * .185, math.sin(a) * .185); hh = g.uniform(.72, 1); t = np.arange(7) * 1.047 + .52; V = np.array([[x + math.cos(q) * .104, y + math.sin(q) * .104, z_] for z_ in (0, hh) for q in t]); k.add(V, np.array([[q, q + 1, q + 8, q + 7] for q in range(6)]), 0, False); k.add(V[7:13], np.array([[0, 1, 2, 3], [0, 3, 4, 5]]), 0, False)
        elif kind == "cube":
            for j in range([1, 2, 4, 5][i]): s = 1.0 if j == 0 else g.uniform(.3, .7); x, y = (0, 0) if j == 0 else g.normal(0, .5, 2); k.at((x, y, 0), g.uniform(0, 1.5)); k.box(-s * .5, s * .5, -s * .5, s * .5, -.1, s, 0)
            k.at()
        k.build(f"{cc}_big_{kind}_{th}_{i}", [m], c)
    _p[cc, kind, th] = c; return c


class Big:
    def __init__(s, F, u, z, hw, hh, parts, wallth, MAIN, CUT, seed, floor=None, deep=(7, 34), lamps=(), rough=1.0, sub=.85, amb=(.02, .02, .022), name="big"):
        s.F, s.u, s.z0, s.cc, s.hw, s.hh, s.seed, s.MAIN, s.CUT, s.name, s.lamps = F, u, z, F.cc, hw, hh, seed, MAIN, CUT, name, list(lamps); f = sdf(parts, seed * 7 + 3, rough * min(1.0, .35 + hw / 90), min(6.0, hw * .16), min(10.0, .13 * hw), 1.9 if floor is not None else 1.0, (hw, hh)); s.f = f
        if floor is not None: fx, fz = np.array(floor, float).T; s.fl = lambda X: np.interp(X, fx, fz) + .55 * fbm(np.asarray(X) / 8 + seed, 0 * np.asarray(X), 4, seed + 60)
        else: s.fl = None
        d_ = (lambda X, Z: np.maximum(f(X, Z), (s.fl(X) - Z) * .95)) if s.fl else f; rad = min(26.0, hh * .42)
        def dp(X, Z): q = np.clip(-f(X, Z) / rad, 0, 1); return deep[0] + (deep[1] - deep[0]) * q**.62 * (.86 + .5 * fbm(X / 24 + seed, Z / 20, 3, seed + 61)) + 1.4 * fbm(X / 3.6, Z / 3.0, 4, seed + 62) + 2.2 * np.maximum(fbm(X / 9, Z / 60, 3, seed + 63), 0)
        n0 = F.n; k, _ = F.pocket(u, z, hw, hh, dp, MAIN, seed=seed, shape=lambda X, Z: 1 + d_(X, Z) / 1.25, sub=sub, rough=.8, mat=wall(F.cc, wallth), m=1.03, twin=False); ob = bpy.data.objects[f"{F.cc}_pocket_{F.side}_{F.n}"]; ob.name = ob.data.name = f"{F.cc}_big_{name}"; s.ob, s.k0 = ob, k
        me = ob.data; nv = len(me.vertices); q = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", q); q = q.reshape(-1, 3).astype(float); no = np.empty(nv * 3, np.float32); me.vertices.foreach_get("normal", no); no = no.reshape(-1, 3).astype(float)
        (ox, oy), s.an = F.frame(u); s.o = (ox, oy); c, w = math.cos(s.an), math.sin(s.an); rot = lambda v: np.stack([v[:, 0] * c + v[:, 1] * w, -v[:, 0] * w + v[:, 1] * c, v[:, 2]], 1); s.P = rot(q - [ox, oy, z]); s.N = rot(no)
        if s.N[:, 1].mean() > 0: s.N = -s.N
        s.y0 = s.P[:, 1] - s.front(s.P[:, 0]); s.ins = -d_(s.P[:, 0], s.P[:, 2]); me.attributes.new("ed", "FLOAT", "POINT").data.foreach_set("value", s.ins.astype(np.float32)); s.amb = np.array(amb); ym = np.percentile(s.y0, 97) + 1e-6; sh = (.25 + .75 * np.clip(s.y0 / 6.0, 0, 1)) * (.45 + .55 * np.clip(s.ins / 6.0, 0, 1)) * (1 - .55 * np.clip((s.y0 / ym - .55) / .45, 0, 1)) * np.clip(.72 + 1.5 * fbm(s.P[:, 0] / 13 + seed, s.P[:, 2] / 11, 4, seed + 70), .22, 1.25); me.attributes.new("gl", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[s.light(s.P, s.N) * sh[:, None], np.ones(nv)].astype(np.float32).ravel()); s.g = np.random.default_rng(seed + 500)
    def front(s, x): x = np.asarray(x, float); return ws.R - np.sqrt(np.maximum(ws.R**2 - x**2, 1)) if s.F.side == "rim" else 0 * x
    def light(s, P, N=None):
        L = np.repeat(s.amb[None], len(P), 0)
        for x, y, z, pw, col in s.lamps:
            d = np.array([x, y + float(s.front(x)), z]) - P; r2 = (d * d).sum(1); l = np.ones(len(P)) * .6 if N is None else .22 + .78 * np.clip((d * N).sum(1) / np.sqrt(r2 + 1e-6), 0, 1); L = L + (1.9 * pw * l / (r2 + 10) * np.exp(-np.sqrt(r2) / 21))[:, None] * np.array(col)          # pools of light, dark between them
        L = L * GAIN; return 1.5 * L / (1 + .55 * L.max(1, keepdims=True))
    def w(s, p): p = np.asarray(p, float); c, q = math.cos(s.an), math.sin(s.an); y = p[..., 1] + s.front(p[..., 0]); return np.stack([s.o[0] + p[..., 0] * c - y * q, s.o[1] + p[..., 0] * q + y * c, s.z0 + p[..., 2]], -1)
    def kit(s, x=0.0, z=0.0, y=0.0): k = K.Kit(); return k.at(tuple(s.w([x, y, z])), s.an)
    def pts(s, kind, n, ymin=1.5, xr=None, zr=None, gap=0.0):
        """n places (local, y counted from the cut) on "floor", "roof", "wall" or "all", and their normals"""
        nz = s.N[:, 2]; ok = (s.ins > .8) & (s.y0 > ymin) & dict(floor=nz > .55, roof=nz < -.35, wall=np.abs(nz) < .45, all=nz < 9)[kind]
        if xr: ok &= (s.P[:, 0] > xr[0]) & (s.P[:, 0] < xr[1])
        if zr: ok &= (s.P[:, 2] > zr[0]) & (s.P[:, 2] < zr[1])
        i = np.flatnonzero(ok)
        if not len(i): return np.zeros((0, 3)), np.zeros((0, 3))
        i = i[s.g.integers(0, len(i), n * (3 if gap else 1))]; p = np.c_[s.P[i, 0], s.y0[i], s.P[i, 2]]
        if kind == "floor" and s.fl: q = s.g.random(len(i)); y1 = s.back(p[:, 0], p[:, 2] + 1.0); p = np.c_[p[:, 0] + s.g.uniform(-.4, .4, len(i)), 1.2 + q * np.maximum(y1 - 2.2, .1), p[:, 2]]; p[:, 2] = s.fl(p[:, 0])
        if gap: j = K.poisson(p[:, 0], p[:, 1] + p[:, 2] * (kind == "wall"), gap, None, n); i, p = i[j], p[j]
        return p, s.N[i]
    def back(s, x, z):
        """how far the hollow reaches into the rock at (x, z)"""
        if not hasattr(s, "_b"): from a3geo import Raster; X = np.arange(-s.hw, s.hw + .6, 1.0); Z = np.arange(0, s.hh + .6, 1.0); i = np.clip(np.round(s.P[:, 0] + s.hw).astype(int), 0, len(X) - 1); j = np.clip(np.round(s.P[:, 2]).astype(int), 0, len(Z) - 1); q = np.zeros((len(X), len(Z))); np.maximum.at(q, (i, j), s.y0 * (s.ins > 0)); s._b = q
        i = np.clip(np.round(np.asarray(x) + s.hw).astype(int), 0, s._b.shape[0] - 1); j = np.clip(np.round(np.asarray(z)).astype(int), 0, s._b.shape[1] - 1); return s._b[i, j]
    def roof(s, x, y):
        """height of the ceiling above (x, y)"""
        s.back(0, 0); i = np.clip(np.round(np.asarray(x) + s.hw).astype(int), 0, s._b.shape[0] - 1); q = s._b[i] >= np.asarray(y)[:, None]; return np.where(q.any(1), q.shape[1] - 1 - np.argmax(q[:, ::-1], 1), 0).astype(float)
    def scatter(s, nm, kind, th, p, h, wd=None, n=None, up=True, coll=None):
        """copies at p (local), h high, wd wide (factor on the unit shape), along the normals n or upright (up=False: hanging)"""
        if not len(p): return
        h = np.asarray(h, float) * np.ones(len(p)); wd = h if wd is None else np.asarray(wd, float) * np.ones(len(p)); p = np.array(p, float); rw = dict(drip=.20, pillar=.25, gem=.18, column=.30, cube=.88)[kind] * wd; p[:, 1] = np.maximum(p[:, 1], rw + (.09 * h if n is None else 0 * h) + .15)          # nothing leans out of the cut
        if n is not None: h = np.minimum(h, np.maximum((p[:, 1] - .1) / np.maximum(-n[:, 1] + .25, .05), .3))
        c, q = math.cos(s.an), math.sin(s.an); r = s.g.uniform(0, 6.28, len(p))
        if n is None: tilt = np.c_[np.full(len(p), 0 if up else math.pi) + s.g.normal(0, .05, len(p)), s.g.normal(0, .05, len(p))]; yaw = r
        else: n = n + s.g.normal(0, .28, n.shape); n = n / np.linalg.norm(n, axis=1, keepdims=True); W_ = np.c_[n[:, 0] * c - n[:, 1] * q, n[:, 0] * q + n[:, 1] * c, n[:, 2]]; tilt = np.c_[0 * r, np.arccos(np.clip(W_[:, 2], -1, 1))]; yaw = np.arctan2(W_[:, 1], W_[:, 0])
        o = A.scatter(f"{s.cc}_big_{s.name}_{nm}", coll or s.MAIN, protos(s.cc, kind, th), s.w(p), yaw, np.c_[wd, wd, h], s.g.integers(0, 4, len(p)), tilt); L = s.light(np.c_[p[:, 0], p[:, 1] + s.front(p[:, 0]), p[:, 2]] + (0 if n is None else n * h[:, None] * .5)); o.data.attributes.new("i_gl", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[L, np.ones(len(p))].astype(np.float32).ravel()); return o
    def drips(s, th, n_roof, n_floor, lmax=14.0, pillars=0):
        p, _ = s.pts("roof", n_roof); s.scatter("hang", "drip", th, p + [0, 0, .5], np.minimum(1.0 + lmax * s.g.random(len(p))**2.6, .75 * p[:, 2] + 1), .8 + 4.2 * s.g.random(len(p))**1.8, up=False) if len(p) else None; p, _ = s.pts("floor", n_floor)
        if len(p): s.scatter("stand", "drip", th, p - [0, 0, .3], .8 + lmax * .62 * s.g.random(len(p))**2.2, 1.0 + 5 * s.g.random(len(p))**1.8)
        if pillars and len(p := s.pts("floor", pillars * 4, 5, gap=7.0)[0]): h = s.roof(p[:, 0], p[:, 1]); k = h > p[:, 2] + 6; p, h = p[k][:pillars], h[k][:pillars]; s.scatter("pillar", "pillar", th, p - [0, 0, 1], h - p[:, 2] + 3, s.g.uniform(6, 15, len(p)))
    def lake(s, z, th, x0=None, x1=None):
        """liquid up to height z, cut off flat in the plane of the face like the sea"""
        X = np.arange(-s.hw if x0 is None else x0, (s.hw if x1 is None else x1) + .1, 1.0); f = s.f(X, 0 * X + z + .4) < -.3; f &= (s.fl(X) < z - .05) if s.fl else True; yb = s.back(X, 0 * X + z + 1.2) + 1.0; yb = np.maximum(yb, 3.0); zb = s.fl(X) - .3 if s.fl else 0 * X + z - 3; V, Q = [], []
        for i in range(len(X)): V += [(X[i], .25, zb[i]), (X[i], .25, z), (X[i], yb[i] * .5, z), (X[i], yb[i], z)]
        for i in range(len(X) - 1):
            if f[i] and f[i + 1]: Q += [[4 * i + j, 4 * i + 4 + j, 4 * i + 5 + j, 4 * i + 1 + j] for j in range(3)]
        if not Q: print("no lake at", s.name, z); return
        wedge._mesh(f"{s.cc}_big_{s.name}_lake{int(z)}", s.w(np.array(V)), np.array(Q), s.MAIN, liquid(s.cc, th), smooth_shade=False)
    def fall(s, x, y, z1, z0, wd, th, nm=0):
        """a rope of lava or water down the back wall"""
        t = np.linspace(0, 1, 40); a = np.linspace(-1, 1, 7); T, A_ = np.meshgrid(t, a, indexing="ij"); w_ = wd * (.55 + .45 * T**.5) * (1 + .3 * fbm(T * 6 + nm, A_ * .4, 3, s.seed + 90)); X = x + A_ * w_ + 1.2 * fbm(T * 2.2, 0 * T + nm, 3, s.seed + 91); Y = y - 2.4 * np.sqrt(T) + .9 * A_**2 + .5 * fbm(T * 9, A_ * 2, 3, s.seed + 92); wedge._mesh(f"{s.cc}_big_{s.name}_fall{nm}", s.w(np.stack([X, Y, z1 + (z0 - z1) * T], -1).reshape(-1, 3)), wedge._quads(40, 7, True), s.MAIN, liquid(s.cc, th))
    def lanterns(s, k=None, r=.42):
        """a visible lamp for every baked warm one that stands within reach"""
        k = k or s.kit(); [D.ell(k, (x, y + float(s.front(x)), z), (r, r, r * 1.2), D.LAMP, .3, 10, 7) for x, y, z, pw, c in s.lamps if c[0] > c[2] * 1.3 and pw < 900 and z >= 0]; return k
    def folk(s, nm, p, act="stand", seed=1, kind=None, lod=1, look=(0, -1)):
        import people as pp
        W = s.w(np.asarray(p, float)); c, q = math.cos(s.an), math.sin(s.an); pp.crowd([tuple(v) for v in W], [(look[0] * c - look[1] * q, look[0] * q + look[1] * c)] * len(W), kind=kind or s.cc, seed=seed, action=act, lod=lod, coll=s.CUT, name=f"{s.cc}_find_folk_{s.name}_{nm}")
    def done(s, k, nm="gear"): return k.build(f"{s.cc}_find_{s.name}_{nm}", D.mats(s.cc), s.CUT)


def mid(F, u, z, hw, hh, th, MAIN, CUT, seed, col, liq=None, kind=None, st=None, folk=0):
    """a cave of 15 to 40 m between the big ones: crooked chambers and dead ends, never the same outline twice"""
    g = np.random.default_rng(seed); s = g.choice([-1, 1]); q = g.uniform(.75, 1.2, 8)
    ty = int(g.integers(0, 3))
    if ty == 0: parts = [("l", s * -.80 * hw, hh * g.uniform(.22, .40), s * -.1 * hw, hh * g.uniform(.38, .55), .14 * hh, .34 * hh), ("l", s * -.1 * hw, .46 * hh, s * .62 * hw, hh * g.uniform(.22, .36), .34 * hh, .19 * hh), ("l", s * .55 * hw, .30 * hh, s * .95 * hw, .14 * hh, .15 * hh, .05 * hh)]          # a gallery that dips to one side
    elif ty == 1: parts = [("l", s * -.30 * hw, .16 * hh, s * -.05 * hw, .62 * hh, .20 * hh, .30 * hh), ("l", s * -.05 * hw, .62 * hh, s * .24 * hw, .95 * hh, .26 * hh, .06 * hh), ("o", s * .12 * hw, .24 * hh, .52 * hw * q[0], .20 * hh * q[1])]          # a tall gash over a low hall
    else: parts = [("o", s * -.18 * hw, .46 * hh, .50 * hw * q[0], .36 * hh * q[1]), ("o", s * .46 * hw, .34 * hh, .30 * hw * q[2], .24 * hh * q[3]), ("l", s * -.5 * hw, .4 * hh, s * -.93 * hw, hh * g.uniform(.2, .75), .13 * hh, .04 * hh), ("l", s * .5 * hw, .45 * hh, s * g.uniform(.55, .92) * hw, hh * g.uniform(.7, .93), .11 * hh, .03 * hh)][:int(g.integers(2, 5))]
    if ty == 2 and g.random() < .5: parts.append(("l", s * -.1 * hw, .7 * hh, s * g.uniform(-.4, .2) * hw, .97 * hh, .10 * hh, .03 * hh))
    lo = .06 * hh; c = Big(F, u, z, hw, hh, parts, th, MAIN, CUT, seed, [(-hw, hh * g.uniform(.02, .16)), (-.62 * hw, hh * g.uniform(.05, .16)), (-.34 * hw, lo), (.40 * hw, lo), (.60 * hw, hh * g.uniform(.05, .15)), (hw, hh * g.uniform(.02, .16))], (3.0, 6 + .36 * hw), [(s * -.18 * hw, 3.2, .58 * hh, .55 * hw * hw + 60, col), (s * .48 * hw, 2.6, .36 * hh, .20 * hw * hw + 40, (1, .58, .26))], sub=.62, amb=(.03, .03, .032), name=f"mid{F.side}{int(abs(u))}{'m' if u < 0 else ''}_{int(-z)}")
    if liq: c.lake(lo + .10 * hh, liq)
    if kind == "gem": p, n = c.pts("all", int(hw * 11), .8); h = .35 + .16 * hw * c.g.random(len(p))**2.2; c.scatter("gems", "gem", st, p, h, h * 1.2, n)
    elif kind == "drip": c.drips(st, int(hw * 6), 0 if liq else int(hw * 2.5), .42 * hh)
    elif kind == "column": p, _ = c.pts("floor", int(hw * 2.4), 1.2, gap=1.7); c.scatter("cols", "column", st, p - [0, 0, .5], c.g.uniform(.1, .45, len(p)) * hh, c.g.uniform(3, 5, len(p))); p, _ = c.pts("roof", int(hw * 3), .8); c.scatter("teeth", "column", st, p + [0, 0, .5], c.g.uniform(.08, .3, len(p)) * hh, c.g.uniform(2.5, 5, len(p)), up=False)
    elif kind == "cube": p, n = c.pts("all", int(hw * 7), .8); h = .3 + .12 * hw * c.g.random(len(p))**2.2; c.scatter("cubes", "cube", st, p, h, h, n)
    k = c.lanterns(None, .30); c.done(k)
    if folk: x = np.linspace(.42, .62, folk) * hw * s; c.folk("few", [(v, 1.8 + .5 * (i % 2), float(c.fl(np.array([v]))[0]) + .05) for i, v in enumerate(x)], {"stand": 2, "photo": 1}, seed)
    return c


def mids(cc, L, MAIN, CUT, seed=300):
    """L = [(F, u, z, hw, hh, theme, colour, liquid, kind, copies, people)]"""
    import traceback
    bad = []
    for i, (F, u, z, hw, hh, th, col, liq, kind, st, folk) in enumerate(L):
        try: mid(F, u, z, hw, hh, th, MAIN, CUT, seed + i, col, liq, kind, st, folk)
        except Exception as e: bad.append((F.side, u, z)); print("MID", F.side, u, z, e); isinstance(e, ValueError) or traceback.print_exc()
    print(f"[{cc}] middle caves", len(L) - len(bad), "of", len(L), bad or ""); return [f"mid {b}" for b in bad]
