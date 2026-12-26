"""the night city: layout per slab, buildings, street"""
import bpy, numpy as np, math
import fr_motion as M, fr_nodes as N
ROAD, CURB, FRONTX = 13.5, 13.5, 21.0        # half road width, facade line
def layout():
    """list of building slots: slab, side, row, y0 (local), width along the avenue, depth, height"""
    r = np.random.default_rng(41); out = []
    for k in range(M.NS):
        s = M.SLABS[k]; arc = 200 < s < 438; tall = (k % 2 == 0) if s < 320 else (k % 2 == 1)
        for side in (-1, 1):
            for row in range(3):
                x0 = FRONTX+row*27+ (0 if row == 0 else 3)
                if s < -60: H = r.uniform(120, 190) if row == 0 else r.uniform(90, 200)
                elif arc: H = r.uniform(19, 30) if row == 0 else r.uniform(22, 34)
                elif tall: H = (r.uniform(92, 104) if s > 320 else r.uniform(78, 92) if s > 70 else r.uniform(58, 76))*(1 if row == 0 else r.uniform(.8, 1.02))
                else: H = r.uniform(26, 42) if row == 0 else r.uniform(28, 50)
                w = r.uniform(20.5, 23) if (tall or s < -60) else r.uniform(21, 25)
                if arc: w = 20
                out.append(dict(slab=k, side=side, row=row, x=x0+r.uniform(0, 1.2)*(row > 0), y=(M.L-w)/2+r.uniform(-1, 1)*(row > 0), W=w, D=r.uniform(20, 24), H=H, tall=tall, seed=int(r.integers(1e6)), hue=r.random()))
    return out
class MB:
    """mesh collector: quads with material index and a random colour per face"""
    def __init__(s): s.v, s.f, s.m, s.c, s.n = [], [], [], [], 0
    def quads(s, P, mat, col=None):
        P = np.asarray(P, float).reshape(-1, 4, 3); k = len(P); s.v.append(P.reshape(-1, 3)); s.f.append(np.arange(4*k).reshape(-1, 4)+s.n); s.n += 4*k
        s.m.append(np.full(k, mat) if np.isscalar(mat) else np.asarray(mat)); s.c.append(np.zeros((k, 4)) if col is None else np.asarray(col, float).reshape(-1, 4))
    def box(s, lo, hi, mat, col=None):
        (a, b, c), (d, e, f) = lo, hi
        s.quads([[(a,b,c),(d,b,c),(d,b,f),(a,b,f)], [(d,b,c),(d,e,c),(d,e,f),(d,b,f)], [(d,e,c),(a,e,c),(a,e,f),(d,e,f)], [(a,e,c),(a,b,c),(a,b,f),(a,e,f)], [(a,b,f),(d,b,f),(d,e,f),(a,e,f)], [(a,e,c),(d,e,c),(d,b,c),(a,b,c)]], mat, None if col is None else np.tile(col, (6, 1)))
    def mesh(s, name, mats):
        v = np.concatenate(s.v); f = np.concatenate(s.f); me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype("f4").ravel())
        me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype("i4").ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 4, dtype="i4"))
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set("material_index", np.concatenate(s.m).astype("i4")); a = me.attributes.new("rnd", "FLOAT_COLOR", "FACE"); a.data.foreach_set("color", np.concatenate(s.c).astype("f4").ravel()); me.update(); me.validate(); return me
def grey_mats():
    w, t, o = N.material("FR_g_wall"); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.10, .11, .13, 1), "Roughness": .45}, 0))
    g, t, o = N.material("FR_g_win"); a = t.n("ShaderNodeAttribute", attribute_name="rnd"); oi = t.n("ShaderNodeObjectInfo"); sp = t.n("ShaderNodeSeparateColor", {0: a.outputs[0]}).outputs
    lit = t.m("FRACT", t.m("ADD", sp[0], t.m("MULTIPLY", oi.outputs["Random"], 7.3))); on = t.m("LESS_THAN", lit, .42); col = t.ramp(sp[1], [(0, (1, 1, 1)), (.6, (.8, .8, .8)), (1, (.5, .5, .5))]); col = t.mix(1., oi.outputs["Color"], col, "RGBA", "MULTIPLY")
    t.set(o, 0, t.n("ShaderNodeEmission", {0: col, 1: t.m("MULTIPLY", on, t.rng(sp[2], 0, 1, .6, 5))}, 0))
    ne, t, o = N.material("FR_g_neon"); oi = t.n("ShaderNodeObjectInfo"); col = oi.outputs["Color"]; t.set(o, 0, t.n("ShaderNodeEmission", {0: col, 1: 14.}, 0))
    gr, t, o = N.material("FR_g_road"); tc = t.n("ShaderNodeNewGeometry").outputs["Position"]; tc = t.n("ShaderNodeTexCoord").outputs["Object"]; nz = t.n("ShaderNodeTexNoise", {"Vector": tc, "Scale": .22, "Detail": 3.}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.03, .033, .04, 1), "Roughness": t.rng(nz, .45, .56, .03, .3), "IOR": 1.45}, 0))
    li, t, o = N.material("FR_g_line"); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.6, .6, .55, 1), "Roughness": .25}, 0))
    return [w, g, ne, gr, li]
def grey_tower(W, D, H, seed, tall):
    """origin: facade centre at street level, facade looks to -X (street), body in +X"""
    r = np.random.default_rng(seed); b = MB(); fh = 3.7; tiers = [(0, H, 0)] if H < 50 else [(0, H*.62, 0), (H*.62, H*.86, 2.4), (H*.86, H, 5.)]
    for z0, z1, ins in tiers:
        b.box((ins, -W/2+ins, z0), (D-ins, W/2-ins, z1), 0)
        n = int((z1-z0-1)/fh); w = W-2*ins; d = D-2*ins
        for ax in range(4):
            Lw = w if ax % 2 == 0 else d; m = int(Lw/2.6); u = (np.arange(m)+.5)/m*Lw-Lw/2; z = z0+1+np.arange(n)*fh; U, Z = np.meshgrid(u, z); U = U.ravel(); Z = Z.ravel(); hw = .8; e = .04
            if ax == 0: P = np.stack([np.stack([np.full_like(U, ins-e), U+a, Z+c], -1) for a, c in ((hw, 0), (-hw, 0), (-hw, 2.1), (hw, 2.1))], 1)
            elif ax == 2: P = np.stack([np.stack([np.full_like(U, D-ins+e), U+a, Z+c], -1) for a, c in ((-hw, 0), (hw, 0), (hw, 2.1), (-hw, 2.1))], 1)
            elif ax == 1: P = np.stack([np.stack([U+D/2+a, np.full_like(U, -W/2+ins-e), Z+c], -1) for a, c in ((-hw, 0), (hw, 0), (hw, 2.1), (-hw, 2.1))], 1)
            else: P = np.stack([np.stack([U+D/2+a, np.full_like(U, W/2-ins+e), Z+c], -1) for a, c in ((hw, 0), (-hw, 0), (-hw, 2.1), (hw, 2.1))], 1)
            b.quads(P, 1, r.random((len(U), 4)))
    return b
def build_grey(s, E, coll, obj, log):
    mats = grey_mats(); c = coll("FR_city"); r = np.random.default_rng(3); nb = 0
    for q in layout():
        me = grey_tower(q["W"], q["D"], q["H"], q["seed"], q["tall"]).mesh("FR_gt", mats); o = obj("FR_bld", me, c, E[q["slab"]], (q["side"]*q["x"], q["y"]+q["W"]/2, 0), (0, 0, 0 if q["side"] > 0 else math.pi)); nb += 1; far = M.SLABS[q['slab']] > 300; o.color = (1, .47, .12, 1) if far else (.42, .82, 1, 1)
        if q["row"] == 0 and r.random() < .8:    # neon blade sign
            b = MB(); h = r.uniform(6, 14); b.box((-2.6, -.15, 0), (-.5, .15, h), 2); sg = obj("FR_neon", b.mesh("FR_ns", mats), c, o, (0, r.uniform(-7, 7), r.uniform(4, 14))); sg.color = [(1, .03, .3, 1), (1, .3, .02, 1), (1, .12, .05, 1)][r.integers(3)] if far else [(.02, .8, 1, 1), (.9, .04, .9, 1), (.1, .3, 1, 1)][r.integers(3)]
    for k in range(M.NS):
        b = MB(); b.box((-104, 0, -6), (104, M.L, 0), 3); b.box((-FRONTX, 0, 0), (-ROAD, M.L, .16), 0); b.box((ROAD, 0, 0), (FRONTX, M.L, .16), 0)
        for y in (2, 8.5, 15, 21.5): b.box((-.09, y, 0), (.09, y+3, .012), 4)
        obj("FR_gnd", b.mesh("FR_gnd", mats), c, E[k])
        if M.SLABS[k] > 190:                                  # frozen long-exposure light trails: they draw the curl of the wave
            for j in range(10):
                x = (1.6+j*1.15)*(1 if j % 2 else -1); b = MB(); h = .5+.12*(j % 3); b.box((x-.05, 0, h), (x+.05, M.L, h+.07), 2); o = obj("FR_trail", b.mesh("FR_trail", mats), c, E[k]); o.color = (1, .03, .02, 1) if x > 0 else (1, .72, .42, 1)
    log("grey city", nb)

# =================================================================== the real city
CROSS = (7, 13, 19, 25, 30, 35)
def mats():
    import fr_mats as X
    tr = X.solid("trim", (.30, .29, .27), .42); tr2 = X.solid("trimdark", (.07, .075, .085), .35); st = X.wall("stone", "concrete_tile_facade", 3.2, (.80, .76, .70), (.22, .6), .5); fr = X.solid("frame", (.045, .05, .055), .32, .6); fw = X.solid("framew", (.33, .32, .29), .4); gl = X.glass(); rm = X.room(); dm = X.solid("dmetal", (.035, .037, .042), .38, .7); sh = X.room_shop(); la = X.glow("lamp", (1, .80, .55), 5.); lc_ = X.glow("lampcool", (.42, .80, 1), 4.5); lh_ = X.glow("lamphot", (1, .36, .07), 5.); rf = X.solid("roof", (.035, .036, .04), .22); ne = X.neon()
    base = lambda w, t=tr, f=fr: [w, t, f, gl, rm, dm, sh, la, rf, ne]
    B = dict(red=X.wall("red", "red_brick", 2.0, (.75, .62, .60)), dark=X.wall("dark", "dark_brick_wall", 2.0, (.95, .9, .9)), brown=X.wall("brown", "brown_brick_02", 2.0, (.8, .7, .62)), painted=X.wall("painted", "painted_brick", 2.2, (.55, .60, .62)), white=X.wall("white", "white_bricks", 2.0, (.5, .5, .5)), conc=X.wall("conc", "concrete_wall_008", 3.5, (.55, .57, .60)), tile=X.wall("tile", "rectangular_facade_tiles", 3., (.52, .52, .54)), stone=st, plaster=X.wall("plaster", "worn_plaster_wall", 3., (.5, .5, .48)))
    return base, B, dict(lsoft=X.glow("lampsoft", (1, .42, .14), 1.5), lcool=lc_, lhot=lh_, trim=tr, dark=tr2, stone=st, framew=fw, dmetal=dm, neon=ne, lamp=la, glass=gl, room=rm, roof=rf, shop=sh, sred=X.glow("sred", (1, .03, .02), 7.), sgrn=X.glow("sgrn", (.05, 1, .5), 6.), trailr=X.trail("trailr", (1, .025, .015), 3., -34.), trailw=X.trail("trailw", (1, .62, .30), 2.8, 34.))
def library(log):
    """name -> dict(mesh, W, D, H, anchors). NT near tall, NL near low, FT/FL far, AR arc, SU super"""
    from fr_build import building
    base, B, X = mats(); lib = {}
    D3 = [(.62, 0.), (.84, 2.2), (1., 4.4)]; D2 = [(.72, 0.), (1., 2.6)]
    spec = [("NT", "curtain", 23, 22, 90, "conc", "dark", None), ("NT", "deco", 22.5, 22, 86, "stone", "stone", D3), ("NT", "ribbon", 23, 22, 78, "tile", "trim", None), ("NT", "balcony", 22, 21, 80, "conc", "stone", None), ("NT", "deco", 22, 22, 74, "dark", "trim", D2),
        ("NL", "brick", 24, 20, 27, "red", "trim", None), ("NL", "brick", 23, 20, 34, "dark", "stone", None), ("NL", "brick", 24.5, 20, 30, "painted", "trim", None), ("NL", "ribbon", 24, 20, 36, "tile", "trim", None), ("NL", "balcony", 23, 20, 32, "plaster", "trim", None), ("NL", "brick", 23.5, 20, 38, "brown", "trim", None),
        ("FT", "deco", 23, 22, 104, "brown", "stone", D3), ("FT", "curtain", 22.5, 22, 98, "conc", "dark", None), ("FT", "deco", 22.5, 22, 100, "stone", "stone", D2), ("FT", "balcony", 22, 21, 95, "red", "trim", None), ("FT", "brick", 22.5, 21, 93, "dark", "stone", D2),
        ("FL", "brick", 24, 20, 30, "red", "stone", None), ("FL", "deco", 24, 20, 40, "stone", "stone", None), ("FL", "brick", 24, 20, 35, "brown", "trim", None), ("FL", "balcony", 23, 20, 38, "plaster", "trim", None),
        ("AR", "brick", 21, 20, 22, "red", "stone", None), ("AR", "deco", 21, 20, 27, "stone", "stone", None), ("AR", "brick", 21, 20, 25, "brown", "trim", None),
        ("SU", "curtain", 23.5, 23, 168, "conc", "dark", D2), ("SU", "deco", 23.5, 23, 182, "stone", "stone", D3), ("SU", "ribbon", 23.5, 23, 142, "tile", "trim", None), ("SU", "balcony", 23, 22, 130, "conc", "trim", None)]
    tot = 0
    for i, (g, sty, W, D, H, w, t, tiers) in enumerate(spec):
        m, an, top = building(sty, W, D, H, 100+i, True, tiers, mast=.035 if g == "FT" else .10); slots = base(B[w], X.get(t, X["trim"]), X["framew"] if sty == "brick" and i % 2 else X["dmetal"]); slots[2] = X["framew"] if sty == "brick" and i % 2 else slots[2]
        slots[7] = X["lsoft"] if g == "SU" or (g == "NT" and sty == "balcony") else X["lcool"] if g == "NT" else X["lhot"] if g == "FT" else slots[7]
        me = m.mesh("FR_%s_%d" % (g, i), slots); tot += len(me.polygons); lib.setdefault(g, []).append(dict(me=me, W=W, D=D, H=top, sty=sty, an=an))
    log("building library", len(spec), "quads %.2fM" % (tot/1e6)); return lib, base(B["conc"]), X, B
def street(s, E, coll, obj, log, X):
    import fr_mats as FM; from fr_build import Mesh; rd, pv, pt = FM.road("road"), FM.road("pave"), FM.paint(); cr = FM.wall("crust", "concrete_layers", 4., (.6, .55, .5)); c = coll("FR_street"); mm = [rd, pv, pt, cr, X["dmetal"], X["dark"]]; L = M.L; F = FRONTX
    for k in range(M.NS):
        g = Mesh(); s0 = M.SLABS[k]; cross = k in CROSS
        def flat(x0, x1, y0, y1, z, mat, nx=1): xs = np.linspace(x0, x1, nx+1); P = [[(a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z)] for a, b in zip(xs, xs[1:])]; uv = [[(a, s0+y0), (b, s0+y0), (b, s0+y1), (a, s0+y1)] for a, b in zip(xs, xs[1:])]; g.raw(P, mat, None, uv)
        flat(-ROAD, ROAD, 0, L, 0, 0)
        for sd in (-1, 1):
            if cross:
                flat(*sorted((sd*ROAD, sd*104)), 5, 21, 0, 0)
                for y0, y1 in ((0, 5), (21, L)): flat(*sorted((sd*ROAD, sd*104)), y0, y1, .16, 1); a, b = sorted((sd*ROAD, sd*(ROAD+.3))); g.box((a, y0, -.2), (b, y1, .175), 5); a, b = sorted((sd*ROAD, sd*104)); yy = 5 if y0 == 0 else 21; g.box((a, yy-.15, -.2), (b, yy+.15, .17), 5)
            else: flat(*sorted((sd*ROAD, sd*104)), 0, L, .16, 1); a, b = sorted((sd*ROAD, sd*(ROAD+.3))); g.box((a, 0, -.2), (b, L, .175), 5)
        # markings: worn paint a hair above the asphalt
        if cross:
            for yy in (.8, 22.0): [flat(x, x+.55, yy, yy+3.2, .004, 2) for x in np.arange(-ROAD+.6, ROAD-.6, 1.15)]
        else:
            for x in (-.22, .10): flat(x, x+.12, 0, L, .004, 2)
            for x in (-ROAD/2-.06, ROAD/2-.06): [flat(x, x+.12, y, y+3., .004, 2) for y in (1.5, 8, 14.5, 21)]
        # finger joint between the slabs: this is where the street bends
        if s0 > 100: g.box((-104, -.10, -1.2), (104, .10, -.02), 4); [g.box((x, -.24, -.02), (x+.16, .24, .012), 4) for x in np.arange(-ROAD, ROAD, .32)]
        g.box((-104, .02, -7), (104, L-.02, -.03), 3); o = obj("FR_ground_%02d" % k, g.mesh("FR_ground_%02d" % k, mm), c, E[k])
    log("street")
def tail_cut(E, coll, obj, X, log):
    """the torn edge of the avenue: girders, pipes, a lit subway tunnel, hanging cables"""
    from fr_build import Mesh; from fr_neon import sweep; r = np.random.default_rng(9); g = Mesh(); L = M.L; D_, W_, T_, LL, S_ = 5, 0, 1, 7, 6
    for x in np.arange(-100, 101, 5.): g.box((x-.25, L-3, -5.6), (x+.25, L+r.uniform(.3, 1.8), -5.3), D_); g.box((x-.06, L-3, -5.3), (x+.06, L+r.uniform(.2, 1.4), -4.3), D_); g.box((x-.25, L-3, -4.3), (x+.25, L+r.uniform(.3, 1.6), -4.0), D_)
    for i in range(46): x, z, R = r.uniform(-60, 60), r.uniform(-3.4, -.9), r.choice([.08, .16, .3, .5]); g.raw(sweep([(x, L-2, z), (x, L, z), (x, L+r.uniform(.5, 3.5), z-r.uniform(0, .4))], R, False, 12), r.choice([D_, T_]))
    for i in range(320): x, z = r.uniform(-70, 70), r.uniform(-1.3, -.2); a = r.normal(size=2)*.5; g.raw(sweep([(x, L-1, z), (x, L, z), (x+a[0]*.5, L+.6, z+a[1]*.2), (x+a[0]*1.3, L+r.uniform(.8, 2.2), z-abs(a[1]))], .022, False, 5), D_)
    for i in range(60): x = r.uniform(-40, 40); q = r.uniform(2, 9); g.raw(sweep([(x+.2*math.sin(j), L+q*.35*math.sin(j/8*2.2), -1-q*j/8) for j in range(9)], .05, False, 6), D_)
    for x in (-9, 9):
        g.box((x-3.4, L-9, -6.9), (x+3.4, L-8.8, -2.2), S_); [g.box((x-3.4, L-9+j*1.5, -2.35), (x+3.4, L-8.5+j*1.5, -2.2), LL) for j in range(6)]
    return g
HEROB = {(14, -1, 0): 3, (14, 1, 0): 1, (16, -1, 0): 0, (16, 1, 0): 4, (18, -1, 0): 2, (18, 1, 0): 1, (15, -1, 0): 0, (15, 1, 0): 4, (17, -1, 0): 2, (17, 1, 0): 5, (12, -1, 0): 4, (12, 1, 0): 1}   # who stands next to the camera
def full(s, E, coll, obj, log):
    import fr_neon as Z; from fr_build import Mesh
    lib, slots, X, B = library(log); c = coll("FR_city"); r = np.random.default_rng(8); street(s, E, coll, obj, log, X); q = layout(); use = {}; signs = {}; nb = ns = 0; lamps = []
    blades = {}
    for nm, pal in (("N", Z.COOL), ("F", Z.HOT)): blades[nm] = [(g.mesh("FR_blade_%s%d" % (nm, i), slots), H, col) for i, (g, H, col) in enumerate(Z.blade(20+i+(50 if nm == "F" else 0), pal, [1.7, 2.2, 2.7, 1.9, 2.3, 3.0, 1.6][i], [5, 4, 4, 6, 3, 3, 7][i]) for i in range(7))]
    flats = {nm: [(g.mesh("FR_flat_%s%d" % (nm, i), slots), col) for i, (g, col) in enumerate(Z.flat_sign(80+i+(9 if nm == "F" else 0), pal, [4.2, 3.4, 5.][i]) for i in range(3))] for nm, pal in (("N", Z.COOL), ("F", Z.HOT))}
    cans = {nm: [(g.mesh("FR_can_%s%d" % (nm, i), slots), col) for i, (g, col) in enumerate(Z.canopy(60+i+(5 if nm == "F" else 0), pal, [9, 6.][i]) for i in range(2))] for nm, pal in (("N", Z.COOL), ("F", Z.HOT))}
    esc = {n: Z.fire_escape(n, 3.35).mesh("FR_escape%d" % n, slots) for n in (4, 5, 6, 8)}
    lp = Z.lamp_post().mesh("FR_lamppost", slots); sg, heads = Z.signal(); red, grn = X["sred"], X["sgrn"]; D = Mesh(); [D.raw(Z.disc((x, -.17, (5.55 if x < -1 else 3.3)+.18+2*.37), .13), 7) for x in heads]; sigm = sg.mesh("FR_signal", slots); sl = list(slots); sl[7] = red; sigr = D.mesh("FR_sigred", sl)
    tail = tail_cut(E, coll, obj, X, log).mesh("FR_tail", [B["conc"]]+slots[1:]); obj("FR_tail", tail, c, E[-1])
    from mathutils import Matrix
    for b in q:
        k = b["slab"]; s0 = M.SLABS[k]; far = s0 > 300; arc = 205 < s0 < 440
        if k in CROSS: continue
        g = "SU" if s0 < -60 else "AR" if arc else ("FT" if b["tall"] else "FL") if far else ("NT" if b["tall"] else "NL"); L_ = lib[g]; n = use.get((g, b["side"], b["row"]), int(r.integers(9))); use[(g, b["side"], b["row"])] = n+1; it = L_[HEROB.get((k, b["side"], b["row"]), n) % len(L_)]
        x = FRONTX+b["row"]*27.5; rot = 0 if b["side"] > 0 else math.pi; o = obj("FR_b%02d_%d%s" % (k, b["row"], "r" if rot == 0 else "l"), it["me"], c, E[k], (b["side"]*x, M.L/2, .16), (0, 0, rot)); nb += 1; o["sty"], o["W"], o["H"] = it["sty"], it["W"], it["H"]
        o.color = (1. if far else 0., 0, 0, {"curtain": .56, "ribbon": .54}.get(it["sty"], .48)+r.uniform(-.06, .08)+(.10 if far else 0))
        if b["row"]: continue
        nm = "F" if far else "N"; side = b["side"]; flip = 1 if side > 0 else -1; wx = lambda lx, ly: (side*FRONTX+flip*lx, M.L/2+flip*ly)    # building local -> slab local
        if not arc:
            for j in range(int(r.integers(2, 5))):
                bm, H, col = blades[nm][int(r.integers(7))]; ly = r.uniform(-9.5, 9.5); z = r.uniform(5.8, 9 if j == 0 else max(10, min(it["H"]*.5, 34))); 
                if z+H > it["H"]-3: continue
                so = obj("FR_sign", bm, c, E[k], (*wx(0, ly), z), (0, 0, rot)); ns += 1; p = wx(-1.8, ly); lamps.append((k, (p[0], p[1]-1.6, z+H/2), col, 1000+H*170, H*.7, (math.radians(90), 0, 0)))
        if g == "SU":                                                # tall neon high up on the towers we fall between
            for j in range(4):
                bm, H, col = blades[nm][int(r.integers(7))]; z = 38+j*(it["H"]-70)/4+r.uniform(-6, 6); ly = r.uniform(-9, 9); obj("FR_sign", bm, c, E[k], (*wx(0, ly), z), (0, 0, rot), (2.1, 2.1, 2.1)); p = wx(-4.5, ly); lamps.append((k, (p[0], p[1]-3., z+H), col, 9000, H*1.6, (math.radians(90), 0, 0))); lamps.append((k, (p[0], p[1]+3., z+H), col, 9000, H*1.6, (math.radians(-90), 0, 0)))
        if r.random() < .30 and not arc: fm, col = flats[nm][int(r.integers(3))]; z = r.uniform(16, max(17, min(it["H"]-8, 46))); obj("FR_round", fm, c, E[k], (*wx(0, r.uniform(-4, 4)), z), (0, 0, rot)); p = wx(-3.5, 0); lamps.append((k, (*p, z), col, 700, 5, (0, math.radians(90)*flip, 0)))
        if r.random() < .5: cm, col = cans[nm][int(r.integers(2))]; ly = r.uniform(-5, 5); obj("FR_canopy", cm, c, E[k], (*wx(0, ly), 4.1), (0, 0, rot)); p = wx(-2.2, ly); lamps.append((k, (*p, 3.9), tuple(.5*a+.5*b for a, b in zip(col, (1, .8, .55))), 260, 2.5, (0, 0, 0)))
        if it["sty"] == "brick": n = [z for z in (4, 5, 6, 8) if z*3.35+5 < it["H"]-1]; n and obj("FR_fe", esc[n[-1]], c, E[k], (*wx(0, r.uniform(-5, 5)), 5.1+3.35+.16), (0, 0, rot))
    for y, z, i in ((9.5, 3.2, 1), (15.5, 5.2, 4), (21.5, 6.6, 2), (25.2, 9.2, 0)):          # signs we climb past on the left
        bm, H, col = blades["N"][i]; obj("FR_sign", bm, c, E[12], (-FRONTX, y, z), (0, 0, math.pi)); lamps.append((12, (-FRONTX+1.8, y-1.6, z+H/2), col, 500+H*60, H*.7, (math.radians(90), 0, 0)))
    # street lamps, signals
    for k in range(M.NS):
        for sd in (-1, 1):
            if (k+(sd > 0)) % 2 == 0: obj("FR_lp", lp, c, E[k], (sd*(ROAD+.9), 4.5, .16), (0, 0, 0 if sd > 0 else math.pi)); far = M.SLABS[k] > 300; lamps.append((k, (sd*(ROAD-2.7), 4.5, 9.5), (1, .55, .22) if far else (.72, .88, 1.), 3600 if M.SLABS[k] < -20 else 1500, -1, (0, 0, 0)))
        if k in CROSS:
            for sd, y in ((1, 24.5), (-1, 24.5)): obj("FR_sg", sigm, c, E[k], (sd*(ROAD+.8), y, .16), (0, 0, 0)).scale[0] = sd; obj("FR_sr", sigr, c, E[k], (sd*(ROAD+.8), y, .16), (0, 0, 0)).scale[0] = sd
            for sd in (-1, 1): lamps.append((k, (sd*46, 13, 12), (1., .25, .5) if M.SLABS[k] > 300 else (.15, .6, 1), 9000, 14, (0, math.radians(75)*sd, 0)))
    # shop light on the wet pavement
    rs = np.random.default_rng(15)
    for k in range(M.NS):
        if k in CROSS or not -60 < M.SLABS[k] < 130: continue
        for sd in (-1, 1): ld = bpy.data.lights.new("FR_shopl", "AREA"); ld.shape = "RECTANGLE"; ld.size, ld.size_y = 20, 2.0; ld.energy = 2600; ld.color = [(1, .50, .18), (.10, .62, 1), (1, .62, .30), (.95, .10, .42), (.15, .9, .7)][int(rs.integers(5))]; lo = obj("FR_shopl", ld, c, E[k], (sd*(FRONTX-.15), 13, 2.5), (0, sd*math.radians(52), 0)); ld.size, ld.size_y = 2.0, 20; lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    # wires across the street with bulbs
    W = Mesh()
    for i in range(3):
        y, z0, z1 = r.uniform(2, 24), r.uniform(9, 16), r.uniform(9, 16); x = np.linspace(-FRONTX, FRONTX, 25); z = z0+(z1-z0)*(x/FRONTX/2+.5)-1.6*(1-(x/FRONTX)**2); W.raw(Z.sweep(np.c_[x, np.full(25, y)+r.uniform(-2, 2)*x/FRONTX, z], .016, False, 5), 5)
    wm = W.mesh("FR_wires", slots)
    for k in [k for k in range(M.NS) if k not in (10, 11, 13)]: obj("FR_wire", wm, c, E[k], (0, 0, 0), (0, 0, 0)).scale[0] = 1 if k % 2 else -1
    # frozen light trails of the far district (and under the fall)
    ts = [X["dmetal"]]*8+[X["trailr"], X["trailw"]]; rt = np.random.default_rng(4); lanes = [(j, (1 if j % 2 else -1), rt.uniform(-.2, .2), rt.uniform(.45, 1.), rt.uniform(.05, .09), rt.uniform(0, 1), rt.uniform(0, 1)) for j in range(8)]; tms = {}
    for kind in ("mid", "start", "end"):
        T = Mesh()
        for j, sd, dx, h, rr, e0, e1 in lanes:
            y0, y1 = (e0*20, M.L) if kind == "start" else (0, 6+e1*20) if kind == "end" else (0, M.L); y = np.linspace(y0, y1, 14); x = sd*(1.9+(j//2)*2.75)+dx+.10*np.sin(y*2*math.pi/M.L+j); T.raw(Z.sweep(np.c_[x, y, np.full(14, h)], rr, False, 6), 8 if sd > 0 else 9)
        tms[kind] = T.mesh("FR_trails_"+kind, ts)
    on = [k for k in range(M.NS) if M.SLABS[k] > 175]
    for k in on: obj("FR_trail", tms["mid" if (k-1 in on or k == 0) and (k+1 in on or k == M.NS-1) else "start" if k+1 in on else "end"], c, E[k]); bpy.data.objects[-1]; q_ = c.objects[-1]; q_.color = (M.SLABS[k]/1000., 0, 0, 1); N.key_path(q_, "hide_render", M.FR, (M.FR > 1158).astype(float))
    # the rest of the city: skyline on both sides that never moves
    rb = np.random.default_rng(12); pool = lib["SU"]+lib["NT"]+lib["FT"]; nbk = 0
    for i in range(150):
        sd = rb.choice([-1, 1]); x = sd*(128+300*rb.random()**1.5); y = rb.uniform(-230, 900); it = pool[int(rb.integers(len(pool)))]; o = obj("FR_back", it["me"], c, None, (x, y, rb.uniform(-25, 0)), (0, 0, rb.choice([0, math.pi/2, math.pi, -math.pi/2]))); o.scale = (1, 1, rb.uniform(.7, 1.25)); o.color = (float(rb.random() < .45), 0, 0, rb.uniform(.4, .6)); nbk += 1
    for y in np.arange(-150, 800, 95):
        for sd in (-1, 1): ld = bpy.data.lights.new("FR_side", "AREA"); ld.size = 60; ld.energy = 90000; ld.color = [(1, .30, .12), (.15, .5, 1), (.8, .1, .6)][int(rb.integers(3))]; lo = obj("FR_side", ld, c, None, (sd*(150+rb.uniform(0, 60)), y, 2), (math.pi, 0, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    # wet ground and traffic beyond the avenue: it never folds
    G = Mesh(); q4 = lambda x0, x1: [(x0, -500, -.05), (x1, -500, -.05), (x1, 1200, -.05), (x0, 1200, -.05)]
    for sd in (-1, 1): a, b = sorted((sd*103.9, sd*900)); G.raw([q4(a, b)], 0, None, [[(a, -500), (b, -500), (b, 1200), (a, 1200)]])
    obj("FR_outer", G.mesh("FR_outer", [bpy.data.materials["FR_road"]]), c)
    for y0 in (39., -117.):
        for sd in (-1, 1):
            for i in range(20): o = obj("FR_xtrail", tms["mid"], c, None, (sd*(24+26*i), y0, .0), (0, 0, -sd*math.pi/2), (.58, 1, 1)); o.color = (26*i/1000., 0, 0, 1)
    import fr_cars; fr_cars.cars(E, coll, obj, log)
    import fr_props; fr_props.props(E, coll, obj, slots, q, log)
    # things that cross the canyon while we fall: glass bridges, and a neon hoop we dive through
    from fr_build import skybridge
    P = lambda f: M.CAM_POS[M.IX(f)]
    for f, dy, sd in ((960, 10.5, 3), (970, -11.5, 4)):
        o = obj("FR_bridge", skybridge(43., sd).mesh("FR_bridge%d" % sd, slots), c, None, (0, P(f)[1]+dy, P(f)[2])); o.color = (float(sd in (1, 4)), 0, 0, 1.)
        ld = bpy.data.lights.new("FR_brl", "AREA"); ld.shape = "RECTANGLE"; ld.size = 40; ld.size_y = 5; ld.energy = 9000; ld.color = (1, .55, .25) if sd in (1, 4) else (.4, .8, 1); lo = obj("FR_brl", ld, c, None, (0, P(f)[1]+dy, P(f)[2]-1.2)); ld.energy = 26000; lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    f = 975; F = M.CAM_FWD[M.IX(f)]; g = Mesh(); t = np.linspace(0, 2*np.pi, 97)[:-1]; ax = np.array([1., 0, 0]); ay = np.cross(F, ax); ay /= np.linalg.norm(ay); C0 = P(f); ring = lambda R, z: C0+R*(np.cos(t)[:, None]*ax+np.sin(t)[:, None]*ay)+z*F
    # one fat neon tube, white-hot along its crest, fading evenly to pink: a smooth mesh, no faces to see. Narrow rings jump from frame to frame when we dive through
    RT, rt = 6.6, .80; nrm = F/np.linalg.norm(F); NR, NP = 288, 72; th = np.arange(NR)/NR*2*np.pi; ph = np.arange(NP)/NP*2*np.pi; TH, PH = np.meshgrid(th, ph, indexing="ij"); rad_ = (np.cos(TH)[..., None]*ax+np.sin(TH)[..., None]*ay)
    V = (C0+rad_*(RT+rt*np.cos(PH))[..., None]-nrm*(rt*np.sin(PH))[..., None]).reshape(-1, 3); fc = [(a_*NP+b_, a_*NP+(b_+1) % NP, ((a_+1) % NR)*NP+(b_+1) % NP, ((a_+1) % NR)*NP+b_) for a_ in range(NR) for b_ in range(NP)]
    hm = bpy.data.meshes.new("FR_hooptube"); hm.from_pydata(V.tolist(), [], fc); hm.shade_smooth(); hm.materials.append(slots[9]); h = np.clip(np.sin(PH), 0, 1).reshape(-1, 1)**9; cl = np.array([[1., .035, .38]])*(1-h)+np.array([[1., .80, .88]])*h; hm.attributes.new("rnd", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[cl, np.full(len(cl), .38)].astype("f4").ravel()); obj("FR_hooptube", hm, c)
    for i in range(16): a = i/16*2*np.pi; d = np.cos(a)*ax+np.sin(a)*ay; g.raw(Z.sweep(np.array([C0+d*(RT-.92)+nrm*.1, C0+d*(RT-.7)-nrm*.80, C0+d*RT-nrm*.95, C0+d*(RT+.7)-nrm*.80, C0+d*(RT+.92)+nrm*.1]), .10, False, 6), 5)       # steel clamps round the tube
    for sx in (-1, 1):
        for sz in (-1, 1): e = C0+ax*sx*5.4+ay*sz*4.6; g.raw(Z.sweep([e, (e+np.array([sx*21, e[1], e[2]+7]))/2*np.array([1, 0, 1])+np.array([0, e[1], -.4]), np.array([sx*21., e[1], e[2]+7])], .035, False, 5), 5)
    obj("FR_hoop", g.mesh("FR_hoop", slots), c); ld = bpy.data.lights.new("FR_hoopl", "AREA"); ld.shape = "DISK"; ld.size = 13; ld.energy = 7000; ld.color = (1, .12, .62); from mathutils import Vector
    lo = obj("FR_hoopl", ld, c, None, C0+F*1.2, Vector(-F).to_track_quat("Z", "Y").to_euler()); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    # facade floodlights: strips at the foot of every tall tower, they draw the teeth
    for b in q:
        k = b["slab"]; s0 = M.SLABS[k]
        if b["row"] or k in CROSS or not b["tall"] or s0 < 0 or 205 < s0 < 440: continue
        far = s0 > 300
        for z, en in ((6, 9000), (40, 7000)): ld = bpy.data.lights.new("FR_flood", "AREA"); ld.shape = "RECTANGLE"; ld.size = 18; ld.size_y = 1.2; ld.energy = en*(1.5 if far else 1.); ld.color = [(1, .50, .20), (1, .10, .45), (.08, .70, .95)][(k//2+(b["side"] < 0)) % 3] if far else [(.35, .75, 1), (.55, .45, 1), (.25, .9, .95)][k % 3]; lo = obj("FR_flood", ld, lc if False else c, E[k], (b["side"]*(FRONTX-3.2), 13, z), (math.pi, b["side"]*.36, math.pi/2)); lo.rotation_euler = (0, math.pi-b["side"]*.30, 0); ld.size, ld.size_y = 1.2, 18; lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    for b in q:
        k = b["slab"]; s0 = M.SLABS[k]
        if b["row"] or k in CROSS or not b["tall"] or s0 < 40 or 205 < s0 < 440: continue
        far = s0 > 300; en = 30000 if far else 24000; ld = bpy.data.lights.new("FR_face", "AREA"); ld.shape = "RECTANGLE"; ld.size, ld.size_y = 18, 1.5; ld.energy = en; ld.color = [(1, .46, .16), (1, .06, .40), (.04, .66, .90)][(k//2+(b["side"] > 0)) % 3] if far else (.30, .68, 1)
        yb = M.L+5 if far else -5.; lo = obj("FR_face", ld, c, E[k], (b["side"]*(FRONTX+11), yb, 24 if not far else 34), (math.pi-(.28 if not far else -.28), 0, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
        if far: ld = bpy.data.lights.new("FR_roof", "AREA"); ld.size = 16; ld.energy = 5200; ld.color = (1, .42, .12); lo = obj("FR_roof", ld, c, E[k], (b["side"]*(FRONTX+11), 13, 118), (0, 0, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    # the big balcony tower on the left stands closest while the city locks (1118-1168): signs across the gap throw pink from below and teal from above on it
    from mathutils import Vector as V_
    on = M.ss(M.FR.astype(float), 1092, 1114)
    for p, tgt, col, en, sx, sy in (((-(FRONTX+7), -11, 22), (-(FRONTX+11), 0, 44), (1, .05, .36), 95000, 16, 4), ((-(FRONTX+15), -12, 84), (-(FRONTX+11), 0, 62), (.02, .62, .80), 80000, 16, 4), ((-(FRONTX-13), 13, 70), (-FRONTX, 13, 52), (1, .06, .42), 60000, 4, 18)):
        ld = bpy.data.lights.new("FR_tower", "AREA"); ld.shape = "RECTANGLE"; ld.size, ld.size_y = sx, sy; ld.color = col; N.key_path(ld, "energy", M.FR, en*on)
        lo = obj("FR_tower", ld, c, E[14], p); lo.rotation_euler = (V_(tgt)-V_(p)).to_track_quat("-Z", "Y").to_euler(); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    # real lamps
    lc = coll("FR_lamps"); n = 0
    for k, p, col, en, size, rot in lamps:
        if size < 0: ld = bpy.data.lights.new("FR_spot", "SPOT"); ld.spot_size = 2.1; ld.spot_blend = .7; ld.shadow_soft_size = .18
        else: ld = bpy.data.lights.new("FR_area", "AREA"); ld.shape = "SQUARE"; ld.size = max(1., abs(size)); ld.spread = math.pi
        ld.color = col; ld.energy = en*(5 if size < 0 else 4.); lo = obj("FR_l", ld, lc, E[k], p, rot); lo.visible_camera = False; lo.visible_glossy = size < 0 and False; lo.visible_transmission = False; n += 1
    # the street itself glows: light from shops and signs rises along the facades and fades with height
    calm = 1-.62*M.ss(M.FR.astype(float), 1164, 1182)          # when time runs backward the street sinks into the dark and the bright drops and the ball lead the eye
    for k in range(M.NS):
        far = M.SLABS[k] > 300; ld = bpy.data.lights.new("FR_up", "AREA"); ld.shape = "RECTANGLE"; ld.size = 34; ld.size_y = 22; ld.energy = 34000 if far else (30000 if M.SLABS[k] < -20 else 24000); ld.color = [(1, .42, .12), (1, .22, .16), (1, .50, .18)][k % 3] if far else [(.12, .55, 1), (.55, .12, 1), (.05, .75, .95), (.95, .08, .55)][k % 4]
        N.key_path(ld, "energy", M.FR, ld.energy*calm)
        lo = obj("FR_up", ld, lc, E[k], (0, 13, 1.2), (math.pi, 0, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
        ld = bpy.data.lights.new("FR_dn", "AREA"); ld.shape = "RECTANGLE"; ld.size = 30; ld.size_y = 20; ld.energy = 5500 if far else (19000 if M.SLABS[k] < -30 else 4200 if M.SLABS[k] < 60 else 9000); ld.color = [(1, .30, .06), (1, .04, .34), (.03, .55, .80)][k % 3] if far else [(.12, .60, 1), (1, .12, .50), (.36, .20, 1), (.10, .74, .80)][k % 4]; ld.spread = 2.2
        N.key_path(ld, "energy", M.FR, ld.energy*calm)
        lo = obj("FR_dn", ld, lc, E[k], (0, 13, 15), (0, 0, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    log("buildings", nb, "signs", ns, "lamps", n)
def wave_water(s, E, coll, obj, log):
    import fr_water as FW
    c = coll("FR_wavewater"); r = np.random.default_rng(6); mat = bpy.data.materials.get("FR_ptwater") or FW.pt_water(); mm = []
    for i in range(5):
        n = 900; z = .2+17*r.random(n)**2.2; P = np.c_[r.uniform(-21, 21, n), r.uniform(0, M.L, n), z]; me = FW.points_mesh("FR_wd%d" % i, P, dict(rad=np.exp(r.normal(np.log(.05), .6, n)).clip(.015, .22))); me.materials.append(mat); mm.append(me)
    g, t, gi, go = N.geogroup("FR_wd_gn"); fr = t.n("GeometryNodeInputSceneTime").outputs["Frame"]; rad = t.m("MULTIPLY", t.n("GeometryNodeInputNamedAttribute", {0: "rad"}, data_type="FLOAT").outputs[0], t.m("MULTIPLY", t.rng(fr, 1060, 1090), t.rng(fr, 1165, 1185, 1., 0.)))
    t.link(t.n("GeometryNodeSetMaterial", {0: t.n("GeometryNodeMeshToPoints", {0: gi.outputs[0], "Radius": rad}).outputs[0], "Material": mat}).outputs[0], go.inputs[0])
    for k in range(M.NS):
        if M.SLABS[k] >= 230: o = obj("FR_wd", mm[k % 5], c, E[k]); N.add_mod(o, g); N.key_path(o, "hide_render", M.FR, ((M.FR < 1060) | (M.FR > 1185)).astype(float))
def build(s, E, coll, obj, GREY, log):
    if GREY: build_grey(s, E, coll, obj, log)
    else: full(s, E, coll, obj, log); wave_water(s, E, coll, obj, log)
