"""cars that hold up near the lens: lofted bodies (fr_carshape) with painted maps for glass, gaps, arches and lamps; real wheels, wells, seats. One mesh and one body material per kind"""
import bpy, numpy as np, math, os
import fr_motion as M, fr_nodes as N, fr_carshape as C
from fr_carshape import S, UW, UH, Y0
BODY, TRIM, TYRE, RIM, SEAT, SIGN, PLATE, SCREEN = range(8)
def image(kind, q):
    n = "FR_car_%s_%s" % (kind, q); i = bpy.data.images.get(n)
    if i: return i
    i = bpy.data.images.load(os.path.join(r"{{FOLDER}}\worlds\frozenrain\tex", "car_%s_%s.png" % (kind, q))); i.name = n; i.colorspace_settings.name = "Non-Color"; i.alpha_mode = "CHANNEL_PACKED"; i.pack(); return i
def beads(t, p):
    """rain on the clear coat: domes of many sizes and a few runs"""
    H = None
    for sc, r in ((38., .34), (85., .36)):
        v = t.n("ShaderNodeTexVoronoi", {"Vector": p, "Scale": sc, "Randomness": 1.}, voronoi_dimensions="3D"); q = t.sep(v.outputs["Color"]); R = t.m("MULTIPLY", t.rng(q[0], .35, 1., 0., 1.), r); x = t.m("DIVIDE", v.outputs["Distance"], t.m("MAXIMUM", R, .001)); h = t.m("MULTIPLY", t.m("SQRT", t.m("MAXIMUM", t.m("SUBTRACT", 1., t.m("MULTIPLY", x, x)), 0.)), t.m("DIVIDE", R, sc*1.7)); H = h if H is None else t.m("MAXIMUM", H, h)
    return H
def body_mat(kind):
    m, t, o = N.material("FR_carbody_"+kind); uv = t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; ia = t.n("ShaderNodeTexImage", {"Vector": uv}, image=image(kind, "a"), extension="CLIP"); ib = t.n("ShaderNodeTexImage", {"Vector": uv}, image=image(kind, "b"), extension="CLIP"); a = t.n("ShaderNodeSeparateColor", {0: ia.outputs[0]}).outputs; b = t.n("ShaderNodeSeparateColor", {0: ib.outputs[0]}).outputs
    gl, tr, gp = a[0], a[1], a[2]; hd, tl, gw = b[0], b[1], b[2]; p = t.n("ShaderNodeTexCoord").outputs["Object"]; bd = beads(t, p); nb = t.n("ShaderNodeBump", {"Strength": 1., "Distance": 1., "Height": bd}).outputs[0]; ng = t.n("ShaderNodeBump", {"Strength": .8, "Distance": .004, "Height": t.m("SUBTRACT", 1., gp)}).outputs[0]
    fl = t.n("ShaderNodeTexNoise", {"Vector": p, "Scale": 900., "Detail": 0.}).outputs[0]; col = t.n("ShaderNodeObjectInfo").outputs["Color"]; cv = t.mix(t.m("MULTIPLY", gp, .93), col, (.002, .002, .002, 1), "RGBA")
    paint = t.n("ShaderNodeBsdfPrincipled", {"Base Color": cv, "Metallic": .45, "Roughness": t.rng(fl, .3, .7, .24, .40), "Coat Weight": t.m("SUBTRACT", 1., t.m("MULTIPLY", gp, .9)), "Coat Roughness": .0, "Coat IOR": 1.5, "Normal": ng, "Coat Normal": nb}).outputs[0]
    trim = t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.010, .010, .011, 1), "Roughness": .38, "Coat Weight": .5, "Coat Roughness": .06, "Normal": ng, "Coat Normal": nb}).outputs[0]
    fz = t.n("ShaderNodeFresnel", {"IOR": 1.55, "Normal": nb}).outputs[0]; glo = t.n("ShaderNodeBsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": .0, "Normal": nb}).outputs[0]; glass = t.n("ShaderNodeMixShader", {0: t.m("MINIMUM", t.m("MULTIPLY", fz, 1.6), 1.), 1: t.n("ShaderNodeBsdfTransparent", {0: (.34, .37, .38, 1)}).outputs[0], 2: glo}).outputs[0]
    # lamps: dark housing with facets, glowing elements, clear lens on top
    fac = t.n("ShaderNodeTexVoronoi", {"Vector": t.v("MULTIPLY", p, (1., .3, 1.)), "Scale": 46.}, voronoi_dimensions="3D").outputs["Distance"]
    hs = t.n("ShaderNodeEmission", {0: (1, .93, .82, 1), 1: t.m("ADD", t.m("MULTIPLY", gw, 15.), t.rng(fac, .1, .6, .28, .02))}).outputs[0]; ts = t.n("ShaderNodeEmission", {0: (1, .018, .010, 1), 1: t.m("ADD", t.m("MULTIPLY", gw, 8.5), t.rng(fac, .1, .6, .75, .18))}).outputs[0]
    lamp = lambda e: t.n("ShaderNodeMixShader", {0: t.m("MINIMUM", t.m("MULTIPLY", fz, 1.3), 1.), 1: e, 2: glo}).outputs[0]; mix = lambda f, x, y: t.n("ShaderNodeMixShader", {0: f, 1: x, 2: y}).outputs[0]
    sh = mix(tl, mix(hd, mix(gl, mix(tr, paint, trim), glass), lamp(hs)), lamp(ts)); inner = t.n("ShaderNodeBsdfDiffuse", {0: (.006, .006, .007, 1)}).outputs[0]; bk = t.n("ShaderNodeNewGeometry").outputs["Backfacing"]
    solid = mix(bk, sh, mix(gl, inner, t.n("ShaderNodeBsdfTransparent", {0: (.6, .62, .63, 1)}).outputs[0])); t.set(o, 0, mix(ia.outputs[1], t.n("ShaderNodeBsdfTransparent").outputs[0], solid)); return m
def mats():
    import fr_mats as X
    def P(name, **k): m, t, o = N.material(name); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {a.replace("_", " "): v for a, v in k.items()}, 0)); return m
    ty, t, o = N.material("FR_cartyre"); p = t.n("ShaderNodeTexCoord").outputs["Object"]; bd = t.n("ShaderNodeBump", {"Strength": .6, "Distance": 1., "Height": beads(t, p)}).outputs[0]; t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.011, .011, .012, 1), "Roughness": .55, "Coat Weight": .5, "Coat Roughness": .12, "Coat Normal": bd}, 0))
    return [P("FR_cartrim2", Base_Color=(.010, .010, .011, 1), Roughness=.42, Coat_Weight=.4, Coat_Roughness=.08), ty, P("FR_carrim2", Base_Color=(.33, .34, .36, 1), Metallic=1., Roughness=.24, Coat_Weight=1., Coat_Roughness=.03), P("FR_carseat", Base_Color=(.016, .014, .013, 1), Roughness=.6), X.glow("carsign", (1, .66, .24), 3.2), P("FR_carplate", Base_Color=(.055, .058, .060, 1), Roughness=.35, Coat_Weight=1.), X.glow("carscreen", (.10, .55, .9), 1.5)]
class B:
    def __init__(s): s.V = []; s.F = []; s.m = []; s.n = 0
    def add(s, V, F, m): s.V.append(np.asarray(V, float)); s.F += [tuple(int(i)+s.n for i in f) for f in F]; s.m += [m]*len(F); s.n += len(V)
    def grid(s, G, m, cu=False, cv=False, flip=False):
        a, b = G.shape[:2]; F = [];
        for i in range(a if cu else a-1):
            for j in range(b if cv else b-1): q = (i*b+j, i*b+(j+1) % b, ((i+1) % a)*b+(j+1) % b, ((i+1) % a)*b+j); F.append(q[::-1] if flip else q)
        s.add(G.reshape(-1, 3), F, m)
    def pill(s, c, h, m, r=.03, rot=0., k=5):
        """box with round edges, turned about x"""
        c, h = np.array(c, float), np.array(h, float); r = min(r, *(h*.98)); u = np.linspace(0, np.pi/2, k); a = np.concatenate([u+i*np.pi/2 for i in range(4)]); sx = np.where(np.cos(a+1e-6) > 0, 1, -1)*0+np.repeat([1, -1, -1, 1], k); sy = np.repeat([1, 1, -1, -1], k); L = np.r_[-1*np.ones(0), np.linspace(-np.pi/2, 0, k), np.linspace(0, np.pi/2, k)]; sz = np.repeat([-1, 1], k); G = np.zeros((2*k+2, 4*k, 3))
        for i, (e, z) in enumerate(zip(L, sz)): G[i+1] = np.stack([sx*(h[0]-r)+r*np.cos(e)*np.cos(a), sy*(h[1]-r)+r*np.cos(e)*np.sin(a), np.full(4*k, z*(h[2]-r)+r*np.sin(e))], 1)
        G[0] = np.array([0, 0, -h[2]]); G[-1] = np.array([0, 0, h[2]]); cs, sn = math.cos(rot), math.sin(rot); G = np.stack([G[..., 0], G[..., 1]*cs-G[..., 2]*sn, G[..., 1]*sn+G[..., 2]*cs], -1)+c; s.grid(G, m, cv=True)
    def turn(s, prof, x, y, z, sg, m, n=56):
        """profile (radius, x outward) turned about the wheel axis"""
        a = np.arange(n)/n*2*np.pi; G = np.stack([np.stack([np.full(n, x+sg*o), y+r*np.cos(a), z+r*np.sin(a)], 1) for r, o in prof]); s.grid(G, m, cv=True, flip=sg < 0)
def wheel(b, x, y, R, sg, W=.215):
    """x = outer face"""
    r = R*.665; b.turn([(r-.004, -.012), (r+.006, .0), (R*.80, .010), (R*.90, .008), (R*.965, -.006), (R*.992, -.026), (R, -.05), (R, -.10), (R*.985, -.105), (R*.985, -.113), (R, -.118), (R, -W+.03), (R*.97, -W+.006), (R*.85, -W), (r, -W)], x, y, R, sg, TYRE)
    b.turn([(r+.002, -.010), (r-.006, .002), (r-.018, .0), (r-.026, -.014), (r-.030, -.09), (r-.034, -.17)], x, y, R, sg, RIM); b.turn([(r*.80, -.105), (r*.80, -.095), (r*.32, -.095), (.0, -.095)], x, y, R, sg, RIM, 40); b.turn([(r-.03, -.125), (.0, -.125)], x, y, R, sg, TRIM, 40)
    for i in range(5):
        for d in (-.125, .125):          # five pairs of spokes, dished
            a0 = i*2*np.pi/5+.3; a1 = a0+d; q = np.linspace(0, 1, 7); G = []
            for u in q:
                rr = .050+(r-.024-.050)*u; an = a0+(a1-a0)*u**.8+0*u; w = .017+.007*(1-u); o = -.028+.020*u**1.5; c_ = np.array([math.cos(an), math.sin(an)]); tn = np.array([-c_[1], c_[0]]); ring = [(w, -.045), (w, -.008), (w*.55, 0.), (-w*.55, 0.), (-w, -.008), (-w, -.045)]; G.append([(x+sg*(o+k), y+rr*c_[0]+h*tn[0], R+rr*c_[1]+h*tn[1]) for h, k in ring])
            b.grid(np.array(G), RIM, cv=True, flip=sg > 0)
    b.turn([(.062, -.050), (.062, -.022), (.052, -.012), (.0, -.010)], x, y, R, sg, RIM, 32)
def car(kind, taxi=False):
    c = C.K[kind]; st = C.stations(kind); P = np.array([C.section(kind, y) for y in st]); a, k = P.shape[:2]; W, R, L2 = c["W"], c["R"], c["L"]/2
    # a lip round the arches
    for wy in c["wy"]:
        d = np.hypot(st[:, None]-wy, P[..., 1]-R); P[..., 0] += .016*np.exp(-((d-(R+.062))/.045)**2)*(P[..., 0] > W*.80)
    G = np.concatenate([np.stack([P[..., 0], np.repeat(st[:, None], k, 1), P[..., 1]], -1), np.stack([-P[:, -2:0:-1, 0], np.repeat(st[:, None], k-2, 1), P[:, -2:0:-1, 1]], -1)], 1); r = G.shape[1]; b = B(); b.grid(G, BODY, cv=True)
    nb = len(b.F); fl = np.array(b.F); V = b.V[0]; Q = V[fl]; nr = np.cross(Q[:, 2]-Q[:, 0], Q[:, 3]-Q[:, 1]); nr /= np.linalg.norm(nr, axis=1)[:, None]+1e-12
    if nr[(np.abs(Q[:, :, 0].mean(1)) > W*.8)][:, 0]@np.sign(Q[:, :, 0].mean(1)[np.abs(Q[:, :, 0].mean(1)) > W*.8]) < 0: b.F = [f[::-1] for f in b.F]; fl = fl[:, ::-1]; Q = V[fl]; nr = -nr
    x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]; end = np.abs(nr[:, 1]) > np.maximum(np.abs(nr[:, 0]), np.abs(nr[:, 2])*1.05); up = ~end & (np.abs(nr[:, 2]) > np.abs(nr[:, 0])*1.12); fz = y.mean(1) > 0; uv = np.empty((nb, 4, 2)); u, v = y+Y0, z.copy(); u = np.where(up[:, None], y+Y0, u); v = np.where(up[:, None], 2.1+np.abs(x), v); u = np.where((end & fz)[:, None], np.abs(x), u); u = np.where((end & ~fz)[:, None], 1.05+np.abs(x), u); v = np.where(end[:, None], 3.1+z, v); low = up & (nr[:, 2] < 0); u[low] = Y0; v[low] = .02
    uv[..., 0] = u*S/UW; uv[..., 1] = 1-v*S/UH
    for sg in (-1, 1):
        for wy in c["wy"]:
            wheel(b, sg*(W-.012), wy, R, sg); th = np.linspace(-.25, np.pi+.25, 22); G2 = np.stack([np.stack([np.full(22, sg*X), wy+(R+.07)*np.cos(th), R+(R+.07)*np.sin(th)], 1) for X in (W-.03, .42)]); b.grid(G2, TRIM); G3 = np.stack([G2[1], np.tile([[sg*.42, wy, R]], (22, 1))]); b.grid(G3, TRIM)
        zb = lambda q: float(C.curve(c["belt"], q)); ym = c["dlo"][1]-(.20 if kind != "van" else .32); b.pill((sg*(W+.095), ym, zb(ym)+.115), (.098, .055, .068), BODY, .045); b.pill((sg*(W+.095), ym-.050, zb(ym)+.115), (.082, .006, .054), RIM, .005); b.pill((sg*(W+.0), ym+.01, zb(ym)+.055), (.05, .022, .018), TRIM, .015)
        for hy in ((-.10, -.95) if kind != "van" else (.62, )): b.pill((sg*(W*.982), hy, zb(hy)-.135), (.016, .095, .014), BODY, .012)
    cy = c["cowl"][0]; zb0 = zb(.0); yb = -L2+.45 if kind != "van" else .05; zf = c["z0"]+.05
    b.pill((0, (cy+yb)/2, zf), (W*.86, (cy-yb)/2, .04), TRIM, .03); b.pill((0, cy-.28, zb0-.10), (W*.84, .26, .11), SEAT, .08); b.pill((.0, cy-.50, zb0-.02), (.15, .012, .075), SCREEN, .01)
    if kind == "sedan": b.pill((0, -1.45, zb0-.03), (W*.80, .32, .04), SEAT, .03)
    rows = [(.10, 2)]+([(-.85, 3)] if kind != "van" else [])
    if kind == "van": rows = [(.72, 2)]
    for ry, nseat in rows:
        for sx in ((-.38, .38) if nseat == 2 else (-.42, .0, .42)): b.pill((sx, ry, zf+.30), (.235 if nseat == 2 else .20, .25, .09), SEAT, .07); b.pill((sx, ry-.30, zf+.62), (.225 if nseat == 2 else .19, .065, .31), SEAT, .06, .20); b.pill((sx, ry-.385, zf+1.01), (.125, .045, .085), SEAT, .04, .16)
    a_ = np.arange(28)/28*2*np.pi; e = np.arange(8)/8*2*np.pi; sw = np.array([[((.175+.014*math.cos(q))*math.cos(p), .014*math.sin(q), (.175+.014*math.cos(q))*math.sin(p)) for q in e] for p in a_]); cs, sn = math.cos(.42), math.sin(.42); sw = np.stack([sw[..., 0]+.38, sw[..., 1]*cs+sw[..., 2]*sn+cy-.62, -sw[..., 1]*sn+sw[..., 2]*cs+zb0+.02], -1); b.grid(sw, TRIM, cu=True, cv=True)
    ztop = float(C.curve(c["top"], -.3))
    if taxi: b.pill((0, -.12, ztop+.105), (.33, .075, .075), SIGN, .05); b.pill((0, -.12, ztop+.022), (.36, .095, .016), TRIM, .012)
    elif kind != "van": b.pill((0, c["top"][2][0]+.35, float(C.curve(c["top"], c["top"][2][0]+.35))+.035), (.016, .075, .035), TRIM, .014)
    for q, s_ in ((L2+.006, 1), (-L2-.004, -1)): b.pill((0, q, c["z0"]+.23 if s_ > 0 else .60 if kind != "van" else .66), (.235, .009, .056), PLATE, .008)
    for wx in (-.30, .34):          # wipers lie on the glass
        q = np.linspace(0, 1, 8); X = wx+.52*q-.1; Yw = cy-.02-.05*q; Zw = np.array([float(np.interp(yy, st, P[:, -1, 1])) for yy in Yw])+.018-.02*(np.abs(X)/W)**2; g = np.stack([np.stack([X, Yw+d, Zw+h], 1) for d, h in ((-.009, 0), (-.006, .012), (.006, .012), (.009, 0))], 1); b.grid(g, TRIM)
    me = bpy.data.meshes.new("FR_car_"+kind+("t" if taxi else "")); me.from_pydata(np.concatenate(b.V).tolist(), [], b.F); me.polygons.foreach_set("material_index", np.array(b.m, "i4")); me.polygons.foreach_set("use_smooth", np.ones(len(b.F), bool)); ul = me.uv_layers.new(name="UVMap"); U = np.zeros((len(me.loops), 2), "f4"); U[:] = (Y0*S/UW, 1-(.75)*S/UH); U[:nb*4] = uv.reshape(-1, 2); ul.data.foreach_set("uv", U.ravel()); me.update()
    me.set_sharp_from_angle(angle=math.radians(50)); return me
def library():
    mm = mats(); out = {}
    for k, tx in (("sedan", False), ("suv", False), ("hatch", False), ("van", False), ("sedan", True)):
        me = car(k, tx); [me.materials.append(m) for m in [bpy.data.materials.get("FR_carbody_"+k) or body_mat(k)]+mm]; out[k+("t" if tx else "")] = me
    print("FR cars:", {k: len(v.polygons) for k, v in out.items()}); return out
