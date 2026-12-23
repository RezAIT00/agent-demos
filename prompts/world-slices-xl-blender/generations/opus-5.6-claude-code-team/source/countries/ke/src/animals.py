"""species library: blender -b --python animals.py -- species   -> countries/ke/assets/an_<species>.blend with collections pose_<species>_<gait>"""
import sys, glob; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; from rig import *
RB = "countries/ke/downloads/rb/"

def hide(name, tex=None, cols=None, dark=1.0, fur=.35, tint=(1, 1, 1), sat=1.0, stripe=False, rough=.72, brindle=False, pied=None, white=False):
    """coat: texture or two-colour mottling, fur grain that follows the rest pose, slight sheen; per-instance shade"""
    n = mat(name); r = n.attrc("rest"); rd = n.rnd(); a = n.noise(r, 3.2, 5, .6); f1 = n.noise(n.scale(r, (90, 22, 60)), 1, 3, .7); f2 = n.noise(r, 26, 4, .6)
    if tex: c = n.img(tex, n.uv("UVMap"))[0]; c = n.hsv(n.mix(1, c, (*tint,), "MULTIPLY"), .5, sat, dark)
    else: c = n.mix(n.ss(a, .3, .7), cols[0], cols[1])
    if stripe:
        s = n.attr("stripe"); w = n.attr("swid"); q = n.m("SINE", n.mul(n.add(s, n.mul(n.sub(n.noise(r, 5.5, 3, .5), .5), .55)), 2*math.pi)); m = n.ss(q, n.sub(w, .16), n.add(w, .16)); c = n.mix(m, (.44, .385, .31), (.018, .015, .013)); c = n.mix(n.attr("dark"), c, (.02, .017, .015))
    else: c = n.mix(n.attr("dark"), c, (.022, .019, .017))
    if pied:                                                      # herd of mixed coats: solid, patched and pale animals
        rs = n.v("ADD", n.scale(r, (2.2, 1.5, 1.7)), n.comb(n.mul(rd, 37), n.mul(rd, 91), 0)); pt = n.noise(rs, 1.0, 2, .45); wn = n.new("ShaderNodeTexWhiteNoise", noise_dimensions="1D"); n.set(wn.inputs["W"], n.mul(rd, 517.3)); base = n.ramp(wn.outputs[0], [(i/len(pied), q) for i, q in enumerate(pied)], "CONSTANT")
        c = n.mix(n.mul(n.ss(pt, .50, .53), n.m("GREATER_THAN", n.m("FRACT", n.mul(rd, 13.7)), .45)), n.mix(n.ss(a, .3, .8), base, n.hsv(base, .5, 1, .7)), (.62, .56, .47)); c = n.mix(n.attr("dark"), c, (.022, .019, .017))
    if brindle: q = n.m("SINE", n.mul(n.add(n.sep(r)[1], n.mul(n.noise(r, 5, 3, .5), .16)), 2*math.pi/.115)); c = n.mix(n.mul(n.mul(n.ss(q, .15, .8), n.attr("brin")), .75), c, (.035, .028, .024))
    if white: c = n.mix(n.attr("white"), c, (.46, .39, .31))
    c = n.hsv(c, n.remap(rd, 0, 1, .49, .51), 1, n.mul(n.remap(rd, 0, 1, .82, 1.15), n.add(.78, n.mul(n.add(f1, f2), .22)))); c = n.mix(n.mul(n.attr("dust"), n.ss(a, .35, .7)), c, (.34, .25, .16))
    return n.out(n.bsdf(c, rough, normal=n.bump(n.add(n.mul(f1, .6), n.mul(f2, .5)), .006*fur/.35), spec=.25, sheen=.06))

def attr(me, name, v):
    v = np.asarray(v, np.float32); a = me.attributes.get(name) or me.attributes.new(name, "FLOAT_VECTOR" if v.ndim == 2 else "FLOAT", "POINT"); a.data.foreach_set("vector" if v.ndim == 2 else "value", v.ravel())

def reshape(Q, fn):
    """moves the rest mesh and the joints with the same function"""
    Q.V = fn(Q.V.copy()); ks = list(Q.J); J = fn(np.array([Q.J[k] for k in ks])); Q.J = dict(zip(ks, J))
    for L in Q.legs.values(): L["toe"] = tuple(fn(np.array([[Q.J[L["b"][3]][0], *L["toe"]]]))[0][1:])
    Q.H = Q.J[Q.legs["HL"]["b"][0]][2]

def grow(Q, parts, mats):
    """adds rigid parts (V, polys, bone, material index) to the skinned mesh"""
    ob = bpy.data.objects.new("t", Q.me); V0, W0 = Q.V, Q.W; vs, fs, ws_, mi, sm = [], [], [], [], []; n = 0
    for v, f, b, m in parts:
        w = np.zeros((len(v), len(Q.names)))
        if isinstance(b, np.ndarray): w[:] = b
        elif isinstance(b, str): w[:, Q.names.index(b)] = 1
        else:
            for k, ww in b.items(): w[:, Q.names.index(k)] = ww
        vs.append(v); fs += [tuple(i + n for i in p) for p in f]; ws_.append(w); mi += [m]*len(f); n += len(v)
    me2 = mesh("parts", np.concatenate(vs), fs, None, mats, np.zeros((n, 2)), None, mi, True); a = bpy.data.objects.new("a", Q.me); b = bpy.data.objects.new("b", me2); sc = bpy.context.scene.collection
    Q.me.vertices.foreach_set("co", V0.astype(np.float32).ravel()); sc.objects.link(a); sc.objects.link(b)
    with bpy.context.temp_override(active_object=a, object=a, selected_objects=[a, b], selected_editable_objects=[a, b]): bpy.ops.object.join()
    Q.me = a.data; bpy.data.objects.remove(a); Q.V = np.concatenate([V0, *vs]); Q.W = np.concatenate([W0, *ws_])

def tube(X, r, sides=8):
    m = MB(); m.tube(X, r, sides); return np.concatenate(m.v), m.f
def blades(root, dirs, L, w, seg=3, droop=.6, seed=0):
    """hair locks: tapered strips"""
    g = np.random.default_rng(seed); V, F = [], []
    for p, d in zip(root, dirs):
        d = d/np.linalg.norm(d); s = np.cross(d, g.normal(size=3)); s /= np.linalg.norm(s); l = L*g.uniform(.6, 1.1); b = len(V)
        for k in range(seg+1): t = k/seg; q = p + d*l*t + np.array([0, 0, -droop*l*t*t]); hw = w*(1-t)**.7*.5 + .001; V += [q - s*hw, q + s*hw]
        F += [(b+2*k, b+2*k+1, b+2*k+3, b+2*k+2) for k in range(seg)]
    return np.array(V), F

def finish(Q, sp, gaits, c):
    attr(Q.me, "rest", Q.V)
    for a in ("dark", "dust"):
        if a not in Q.me.attributes: attr(Q.me, a, np.zeros(len(Q.V)))
    for nm, X in gaits.items(): poses(Q, f"{sp}_{nm}", X, c)
    print(sp, "tris", tris(Q.me), {k: len(v) for k, v in gaits.items()}, "H", round(Q.H, 2))

def tex_of(name, key="color"): return P(glob.glob(P(RB, name, "Textures/*" + key + "*"))[0])
def setmat(Q, m):
    Q.me.materials.clear(); Q.me.materials.append(m); Q.me.polygons.foreach_set("material_index", np.zeros(len(Q.me.polygons), np.int32))

def std(sp, model, c, **kw):
    Q = biped01(model, 1); setmat(Q, hide("ke_" + sp, tex_of(model), **kw)); return Q

def horns(Q, path, r, side=(1, -1)):
    out = []
    for s in side: v, f = tube(np.array(path)*[s, 1, 1], r, 10); out.append((v, f if s > 0 else [p[::-1] for p in f], Q.neck[-1], 1))
    return out

def zebra(c):
    Q = biped01("Horse_Brown_01", 1)
    def fn(v):
        y, z = v[:, 1].copy(), v[:, 2].copy(); v[:, 2] = z*.735; v[:, 1] = y*.76; v[:, 0] *= .84; return v
    reshape(Q, fn); V = Q.V; x, y, z = V.T; h = z/Q.H; print("range", V.min(0), V.max(0))
    # stripe phase: upright bands on the barrel, sweeping into horizontal rings on rump and legs
    hip = Q.J[Q.pre+"L Thigh"]; sh = Q.J[Q.pre+"L UpperArm"]; body = y*10.5 + .8*np.clip(z-.8, 0, 1)
    a = np.arctan2(z - (hip[2]-.10), -(y - hip[1]) + .02); rump = 9*(np.hypot(y-hip[1]-.32, (z-hip[2]-.28)*1.0)); leg = -z*19; k1 = wd.smooth(hip[1]+.28, hip[1]-.02, y); s = body*(1-k1) + (hip[1]*10.5 - (z-hip[2]-.25)*11*1.0 + (y-hip[1])*4)*k1; k2 = wd.smooth(Q.H*.80, Q.H*.62, z); s = s*(1-k2) + (leg + 6)*k2
    hd = Q.W[:, Q.names.index(Q.neck[-1])]; s = s*(1-hd) + hd*((y*.7 - z*.7)*26); attr(Q.me, "stripe", s); attr(Q.me, "swid", .10 + .9*wd.smooth(.5*Q.H, .15*Q.H, z)*0 + .35*wd.smooth(0, -.12, np.abs(x)*0 + z - Q.H*.72)*(np.abs(x) < .1)); m = hd*wd.smooth(.0, .16, np.hypot(y - y[hd > .5].max(), z - z[(hd > .5)][np.argmax(y[hd > .5])]) < .13) if (hd > .5).any() else 0*z
    attr(Q.me, "dark", np.clip(m + wd.smooth(.09, .05, z), 0, 1)); setmat(Q, hide("ke_zebra", cols=((1, 1, 1),)*2, stripe=True, fur=.25))
    # stiff upright mane over the horse's fallen one, tail kept
    n0, n1 = Q.J[Q.neck[0]], Q.J[Q.neck[-1]]
    finish(Q, "zebra", dict(walk=cycle(Q, "walk", 36, tailrest=1.25), gallop=cycle(Q, "gallop", 42, tailrest=1.25), stand=[full(Q, quad_pose(Q, "walk", .2, Q.H, Q.neck, Q.tail, amp=.25, graze=g, tailrest=1.25)) for g in (0, .25, 1.0, 1.15)]), c)

def near_w(Q, P_): 
    from mathutils.kdtree import KDTree
    k = KDTree(len(Q.V)); [k.insert(v, i) for i, v in enumerate(Q.V)]; k.balance(); return np.array([Q.W[k.find(p)[1]] for p in P_])
def crest(Q, y0, y1, n, top=True, wx=.07):
    """points along the upper or lower midline of the body"""
    m = np.abs(Q.V[:, 0]) < wx; V = Q.V[m]; out = []
    for y in np.linspace(y0, y1, n):
        k = np.abs(V[:, 1]-y) < .05
        if k.any(): out.append((0, y, V[k, 2].max() if top else V[k, 2].min()))
    return np.array(out)
def hair(Q, line, per, dirs, L, w, mi, spread=.03, seed=0, droop=.6, seg=3):
    g = np.random.default_rng(seed); r = np.repeat(line, per, 0) + g.normal(size=(len(line)*per, 3))*[spread, .02, .008]; d = np.asarray(dirs)[None] + g.normal(size=r.shape)*[.35, .18, .12] + np.stack([r[:, 0]*8, 0*r[:, 0], 0*r[:, 0]], 1); V, F = blades(r, d, L, w, seg, droop, seed); return V, F, np.repeat(near_w(Q, r), (seg+1)*2, 0), mi
def headtop(Q):
    h = Q.W[:, Q.names.index(Q.neck[-1])] > .5; j = Q.J[Q.neck[-1]]; V = Q.V[h & (np.abs(Q.V[:, 0]) < .08)]; k = np.abs(V[:, 1]-j[1]) < .10; muz = V[np.argmax(V[:, 1] - V[:, 2]*.4)]; return j, V[k, 2].max() if k.any() else j[2]+.1, muz

def horn_mat(name, c0, c1): n = mat(name); r = n.attrc("rest"); n.out(n.bsdf(n.mix(n.noise(r, 40, 3, .6), c0, c1), .42, spec=.5)); return bpy.data.materials[name]
def hair_mat(name, c0, c1): n = mat(name); n.out(n.bsdf(n.mix(n.noise(n.attrc("rest"), 30, 2, .6), c0, c1), .6, spec=.3)); return bpy.data.materials[name]
STAND = lambda Q, **k: [full(Q, quad_pose(Q, "walk", p, Q.H, Q.neck, Q.tail, amp=a, graze=g, **k)) for p, a, g in ((.2, .25, 0), (.7, .2, .35), (.45, .35, 1.0), (.95, .3, 1.15), (.1, .15, -.12))]

def wildebeest(c):
    Q = biped01("Bull_Brown_01", 1); sm = wd.smooth
    def fn(v):
        x, y, z = v.T.copy(); b = sm(.5, .9, z); v[:, 0] = x*(1 - .24*b); v[:, 2] = z + .13*np.exp(-((y-.52)/.30)**2)*sm(.9, 1.3, z) - .11*sm(.1, -.6, y)*sm(.7, 1.15, z) + .10*sm(.35, -.35, y)*sm(1.0, .7, z)*sm(.42, .62, z)
        d = np.clip(y-1.20, 0, None); v[:, 1] = y + .32*d; v[:, 0] *= 1 - .25*sm(0, .2, d); v[:, 2] -= .10*sm(0, .3, d); return v
    reshape(Q, fn); V = Q.V; x, y, z = V.T; j, tz, muz = headtop(Q); print("INFO head", j.round(2), round(tz, 2), muz.round(2), V.min(0).round(2), V.max(0).round(2))
    hd = Q.W[:, Q.names.index(Q.neck[-1])]; attr(Q.me, "dark", np.clip(hd*sm(j[1]-.02, j[1]+.14, y)*.96 + sm(.07, .03, z) + .7*sum(Q.W[:, Q.names.index(t)] for t in Q.tail), 0, 1)); attr(Q.me, "brin", sm(-.35, .15, y)*sm(.62, .85, z)*(1-hd)); setmat(Q, hide("ke_wildebeest", cols=((.060, .047, .040), (.125, .097, .078)), brindle=True, fur=.4))
    ho = [(.045, j[1]-.01, tz-.02), (.13, j[1], tz-.03), (.235, j[1]+.03, tz-.07), (.325, j[1]+.045, tz-.03), (.345, j[1]+.035, tz+.09), (.30, j[1]+.01, tz+.20), (.245, j[1]-.01, tz+.255)]; from scipy_free import cr
    ho = cr(ho, 16); r = np.interp(np.linspace(0, 1, len(ho)), [0, .12, .5, 1], [.052, .043, .027, .006]); P2 = horns(Q, ho, r); n0 = crest(Q, j[1]-.03, .28, 26); n1 = crest(Q, j[1]+.10, .70, 20, False, .09)
    parts = P2 + [hair(Q, n0, 26, (0, -.45, .75), .21, .012, 2, .028, 1, 1.1), hair(Q, n1, 24, (0, -.15, -1), .20, .011, 3, .03, 2, .2)]
    tl = np.array([Q.J[t] for t in Q.tail]); tl = np.repeat(tl[1:], 1, 0); parts.append(hair(Q, np.concatenate([tl + (np.r_[tl[1:], tl[-1:]] - tl)*k for k in (0, .33, .66)]), 16, (0, -.12, -1), .30, .012, 2, .012, 3, .1))
    grow(Q, parts, [Q.me.materials[0], horn_mat("ke_wb_horn", (.05, .043, .036), (.16, .14, .115)), hair_mat("ke_wb_mane", (.012, .010, .009), (.05, .04, .034)), hair_mat("ke_wb_beard", (.12, .098, .075), (.31, .26, .20))])
    kw = dict(headpose=-.30); finish(Q, "wildebeest", dict(gallop=cycle(Q, "gallop", 42, **kw), walk=cycle(Q, "walk", 32, headpose=-.38), stand=STAND(Q, headpose=-.35)), c)

def cattle(c):
    Q = biped01("Cow_Brown_01", 1); sm = wd.smooth
    def fn(v):
        x, y, z = v.T.copy(); v[:, 0] = x*(1 - .16*sm(.5, .9, z)); v[:, 2] = z + .17*np.exp(-((y-.42)/.13)**2)*sm(1.12, 1.32, z)*sm(.12, .03, np.abs(x)) + .12*sm(.75, .62, z)*sm(.45, .6, z)*sm(.2, -.4, y); return v
    reshape(Q, fn); j, tz, muz = headtop(Q); x, y, z = Q.V.T; hd = Q.W[:, Q.names.index(Q.neck[-1])]; attr(Q.me, "dark", np.clip(sm(.06, .02, z) + .8*hd*sm(muz[1]-.10, muz[1]-.02, y), 0, 1))
    setmat(Q, hide("ke_cattle", cols=((.2, .1, .05),)*2, pied=((.21, .085, .038), (.05, .036, .03), (.50, .42, .33), (.30, .17, .085), (.13, .06, .032)))); from scipy_free import cr
    ho = cr([(.05, j[1]-.01, tz-.03), (.13, j[1]+.0, tz+.0), (.22, j[1]+.04, tz+.07), (.245, j[1]+.06, tz+.20), (.20, j[1]+.03, tz+.33)], 14); r = np.interp(np.linspace(0, 1, len(ho)), [0, .5, 1], [.034, .023, .005]); grow(Q, horns(Q, ho, r), [Q.me.materials[0], horn_mat("ke_cat_horn", (.22, .19, .15), (.50, .45, .37))])
    finish(Q, "cattle", dict(walk=cycle(Q, "walk", 36), stand=STAND(Q)), c)

def gazelle(c):
    Q = biped01("Deer_Roe_Tabby_01", 1); sm = wd.smooth; hz = Q.V[:, 2].max(); k = .98/hz
    reshape(Q, lambda v: v*k); x, y, z = Q.V.T; j, tz, muz = headtop(Q); print("INFO head", j.round(2), round(tz, 2), muz.round(2), Q.V.min(0).round(2), Q.V.max(0).round(2), "H", Q.H); ys = Q.J[Q.spine[-1]][1]; yh = Q.J[Q.legs["HL"]["b"][0]][1]; zb = np.interp(y, [yh-.1, ys+.1], [Q.H*.80, Q.H*.78])
    bd = sm(yh-.12, yh, y)*sm(ys+.22, ys+.06, y); attr(Q.me, "white", np.clip(sm(zb, zb-.03, z)*sm(Q.H*.45, Q.H*.6, z), 0, 1)*(1 - Q.W[:, Q.names.index(Q.neck[-1])])); attr(Q.me, "dark", np.clip(bd*np.exp(-((z-zb-.035)/.03)**4)*sm(.0, .03, np.abs(x)-.03) + sm(.03, .015, z), 0, 1)); setmat(Q, hide("ke_gazelle", cols=((.36, .19, .085), (.46, .26, .125)), white=True, fur=.2)); from scipy_free import cr
    ho = cr([(.025, j[1]-.0, tz-.01), (.035, j[1]-.03, tz+.08), (.055, j[1]-.075, tz+.17), (.05, j[1]-.08, tz+.26), (.04, j[1]-.05, tz+.32)], 14); r = np.interp(np.linspace(0, 1, len(ho)), [0, .6, 1], [.016, .011, .003])*(1 + .12*np.sin(np.arange(len(ho))*2.6)); grow(Q, horns(Q, ho, r), [Q.me.materials[0], horn_mat("ke_gaz_horn", (.02, .017, .015), (.08, .07, .055))])
    finish(Q, "gazelle", dict(gallop=cycle(Q, "gallop", 12, amp=1.15), walk=cycle(Q, "walk", 28), stand=STAND(Q)), c)

def kangaroo(c):
    me = static_model("countries/au/downloads/ov/life/580f30f.glb", 1.6, Matrix.Rotation(math.pi, 4, "Z"), 15000); J, B, legs = {}, {}, {}      # joints measured on the grid view, y forward
    def bone(n, a, b, r, sd=0): J[n] = np.array(a, float); B[n] = (a, b, r, sd)
    bone("pelvis", (0, 0, .88), (0, .18, .98), .20); bone("sp1", (0, .22, .98), (0, .42, 1.05), .17); bone("sp2", (0, .45, 1.04), (0, .60, 1.10), .14); bone("neck", (0, .62, 1.12), (0, .72, 1.28), .075); bone("head", (0, .74, 1.34), (0, .95, 1.33), .07)
    for sd, s in (("L", 1), ("R", -1)):
        x = .17*s; bone("ear"+sd, (.07*s, .74, 1.46), (.12*s, .77, 1.58), .03, s); bone("th"+sd, (.13*s, .10, .86), (.20*s, .37, .68), .13, s); bone("sh"+sd, (.20*s, .37, .66), (.20*s, .22, .15), .075, s); bone("ft"+sd, (.21*s, .20, .10), (.21*s, .50, .07), .05, s); bone("to"+sd, (.21*s, .53, .06), (.21*s, .70, .03), .05, s)
        bone("ua"+sd, (.12*s, .52, .95), (.15*s, .48, .80), .055, s); bone("fa"+sd, (.15*s, .49, .79), (.13*s, .62, .73), .04, s); bone("ha"+sd, (.13*s, .62, .72), (.13*s, .58, .62), .04, s); legs["H"+sd] = dict(b=["th"+sd, "sh"+sd, "ft"+sd, "to"+sd], toe=(.70, .02))
    for i, (a, b, r) in enumerate((((0, -.08, .80), (0, -.24, .56), .12), ((0, -.27, .52), (0, -.44, .27), .075), ((0, -.47, .23), (0, -.68, .12), .05), ((0, -.71, .11), (0, -1.0, .07), .035))): bone(f"ta{i}", a, b, r)
    Q = autorig(me, J, B, legs, ["pelvis", "sp1", "sp2"], ["neck", "head"], ["ta0", "ta1", "ta2", "ta3"], .86)
    def hop(t, d=.25, st=1.5, hop=.14):
        X = {}; w = 2*math.pi; q = t/d if t < d else (t-d)/(1-d); bob = -.09*math.sin(math.pi*q) if t < d else hop*4*q*(1-q); pit = .05 - .13*math.cos(w*(t-.02)); Q.body(X, bob, pit*.8 - .10, .04*math.cos(w*(t-.1)))
        if t < d: y = .28 + st*(.5-q); z = .02; can = -.35 - .95*ease(q); pas = -.9*max(q-.7, 0)/.3
        else: y = .28 + st*(-.5 + ease(min(q*1.06, 1))); z = .02 + .30*math.sin(math.pi*min(q*1.05, 1))**.85; can = -1.30 - 1.0*math.sin(math.pi*min(q*1.5, 1))*(q < .667) + (.95+0*q)*ease(np.clip((q-.35)/.65, 0, 1)); pas = can*.75 + .25
        for k in ("HL", "HR"): Q.leg(X, k, (y, z), can, pas, "pelvis")
        Q.child(X, "neck", "sp2", -pit*.8); Q.child(X, "head", "neck", -pit*.4 + .05)
        for sd in "LR": Q.child(X, "ear"+sd, "head", -.15); Q.child(X, "ua"+sd, "sp2", .20*math.sin(w*t) - .15); Q.child(X, "fa"+sd, "ua"+sd, .25 + .15*math.sin(w*t)); Q.child(X, "ha"+sd, "fa"+sd, .2)
        for i in range(4): Q.child(X, f"ta{i}", f"ta{i-1}" if i else "pelvis", (-.50 if i == 0 else -.10) - (.30, .16, .12, .10)[i]*math.cos(w*(t - .02) - i*.55))
        return X
    def idle(g):
        X = {}; Q.body(X, 0, -g*.55, 0)
        for k in ("HL", "HR"): Q.leg(X, k, Q.legs[k]["toe"], 0, 0, "pelvis")
        Q.child(X, "neck", "sp2", -g*.4); Q.child(X, "head", "neck", g*.3)
        for sd in "LR": Q.child(X, "ear"+sd, "head"); Q.child(X, "ua"+sd, "sp2", g*.4); Q.child(X, "fa"+sd, "ua"+sd, 0); Q.child(X, "ha"+sd, "fa"+sd, 0)
        for i in range(4): Q.child(X, f"ta{i}", f"ta{i-1}" if i else "pelvis", g*.55 if i == 0 else 0)
        return X
    V = Q.V; nr = np.empty(len(V)*3, np.float32); Q.me.vertices.foreach_get("normal", nr); nr = nr.reshape(-1, 3); sm = wd.smooth; W = lambda *k: sum(Q.W[:, Q.names.index(q)] for q in k); limb = W("shL", "shR", "ftL", "ftR", "faL", "faR")
    attr(Q.me, "white", np.clip(sm(-.05, -.65, nr[:, 2])*.9*(1-limb) + sm(.35, .9, nr[:, 1])*(V[:, 2] < 1.25)*.6 + limb*.18 + W("ta2", "ta3")*.35, 0, 1)); attr(Q.me, "dark", np.clip(W("toL", "toR")*.9 + W("haL", "haR")*.95 + sm(.955, .985, V[:, 1]) + W("ta3")*sm(-.92, -.98, V[:, 1])*.5, 0, 1)); setmat(Q, hide("au_roo", cols=((.165, .062, .028), (.27, .115, .055)), white=True, fur=.45))
    finish(Q, "kangaroo", dict(hop=[hop(i/45) for i in range(45)], stand=[idle(0), idle(.5), idle(-.35), idle(1.0)]), c)

def giraffe(c):
    me = static_model("countries/ke/downloads/ov/big/2555ca0.glb", 5.0, Matrix.Rotation(-math.pi/2, 4, "Z"), 12000); V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3); k = (V[:, 2] < .5) & (V[:, 1] < -1.45); sb = 1 if V[k, 0].mean() > 0 else -1; k2 = V[:, 2] > 4.2; print("INFO", V.min(0), V.max(0), "back leg side", sb, "head", V[k2].min(0), V[k2].max(0)); J, B, legs = {}, {}, {}
    def bone(n, a, b, r, sd=0): J[n] = np.array(a, float); B[n] = (a, b, r, sd)
    bone("pelvis", (0, -1.05, 2.72), (0, -.75, 2.78), .42); bone("sp1", (0, -.65, 2.75), (0, -.35, 2.85), .45); bone("sp2", (0, -.20, 2.90), (0, .15, 2.95), .45); bone("neck", (0, .25, 3.05), (0, .55, 3.55), .26); bone("neck1", (0, .60, 3.62), (0, .90, 4.15), .19); bone("neck2", (0, .95, 4.2), (0, 1.15, 4.55), .15); bone("head", (0, 1.20, 4.66), (0, 1.65, 4.45), .16)
    for sd, s in (("L", 1), ("R", -1)):
        bk = s == sb; x = .24*s
        hj = ((-1.22, 2.50), (-1.12, 2.02), (-1.57, 1.36), (-1.68, .32), (-1.62, .14)) if bk else ((-1.18, 2.50), (-.98, 2.02), (-1.07, 1.28), (-1.02, .28), (-.88, .08))
        for n, i, r in (("th", 0, .26), ("sh", 1, .14), ("ca", 2, .085), ("pa", 3, .08)): bone(n+sd, (x, *hj[i]), (x, *hj[i+1]), r, s)
        legs["H"+sd] = dict(b=[q+sd for q in ("th", "sh", "ca", "pa")], toe=hj[4], reach=.33 if bk else -.33)
        fj = ((.18, 2.55), (.02, 2.12), (-.08, 1.22), (-.10, .27), (.02, .06))
        for n, i, r in (("ua", 0, .22), ("fa", 1, .13), ("ha", 2, .08), ("fp", 3, .08)): bone(n+sd, (x, *fj[i]), (x, *fj[i+1]), r, s)
        legs["F"+sd] = dict(b=[q+sd for q in ("ua", "fa", "ha", "fp")], toe=fj[4])
    bone("tail", (0, -1.42, 2.72), (0, -1.40, 1.70), .06); Q = autorig(me, J, B, legs, ["pelvis", "sp1", "sp2"], ["neck", "neck1", "neck2", "head"], ["tail"], 2.5); attr(Q.me, "rest", Q.V)
    for m in Q.me.materials: shrink_all(m)
    finish(Q, "giraffe", dict(walk=cycle(Q, "walk", 54), stand=[full(Q, quad_pose(Q, "walk", p, Q.H, Q.neck, Q.tail, amp=.3, headpose=h)) for p, h in ((.2, 0), (.5, .12), (.8, -.45))]), c)

def shrink_all(m, px=1024):
    for nd in (m.node_tree.nodes if m and m.node_tree else []):
        if nd.type == "TEX_IMAGE" and nd.image: shrink(nd.image, px)

def elephant(c):
    objs, acts = load_model("countries/ke/downloads/ov/big/50e17ba.glb"); print("INFO", [(o.name, o.type, tuple(round(v, 2) for v in o.dimensions)) for o in objs if o.type == "MESH"], [(a.name, tuple(a.frame_range)) for a in acts]); sc = bpy.context.scene; f0, f1 = [a.frame_range for a in acts][0]; pc = coll("pose_elephant_walk", c); pc.use_fake_user = True; M = None; keep = lambda o: not o.name.startswith("Icosphere"); N = 40
    for i in range(N):
        sc.frame_set(int(f0 + (f1-f0)*i/N), subframe=(f0 + (f1-f0)*i/N) % 1); me = world_mesh(objs, f"elephant_walk_{i:02d}", keep=keep)
        if M is None: lo, hi = bounds(me); sz = hi - lo; k = 3.1/sz[2]; print("INFO size", sz); M = Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2]))
        me.transform(M)
        if i == 0:                                                   # African ears: larger, seen from the side as a broad fan
            ei = [k for k, m in enumerate(me.materials) if m and "ears" in m.name]; mi0 = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get("material_index", mi0); ev = np.unique([v for p_ in me.polygons if p_.material_index in ei for v in p_.vertices]).astype(int)
        co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        for sg in (1, -1):
            e = ev[co[ev, 0]*sg > 0]; piv = co[e][np.argsort(np.abs(co[e, 0]))[:max(4, len(e)//12)]].mean(0); d = co[e] - piv; d[:, 1] *= 1.55; d[:, 2] *= 1.5; d[:, 0] *= 1.15; co[e] = piv + d
        me.vertices.foreach_set("co", co.ravel())
        if i == 0:
            n = mat("ke_elephant"); p = n.obj(); a = n.noise(p, 1.1, 6, .6); cr1 = n.vor(n.scale(p, (1, 1, 1.6)), 13, "DISTANCE_TO_EDGE", detail=1.5); cr2 = n.vor(p, 34, "DISTANCE_TO_EDGE"); fold = n.wave(n.scale(p, (.5, .5, 1)), 4.5, 6, 4, dir="Z"); h = n.add(n.mul(n.ss(cr1, 0, .10), .6), n.add(n.mul(n.ss(cr2, 0, .10), .3), n.mul(fold, .35))); co = n.mix(n.ss(a, .3, .7), (.205, .165, .135), (.37, .30, .24)); co = n.mix(n.mul(n.ss(h, .50, .05), .5), co, (.075, .06, .05)); n.out(n.bsdf(co, .82, normal=n.bump(h, .02), spec=.25)); names = [m.name if m else "" for m in me.materials]; print("INFO mats", names)
        me.materials.clear() if i else None
        if i == 0: ms = [bpy.data.materials["ke_elephant"] if not any(w in x.lower() for w in ("tusk", "eye", "ivory", "tooth", "nail")) else m for x, m in zip(names, me.materials)]; me.materials.clear()
        for m in ms: me.materials.append(m)
        me.polygons.foreach_set("material_index", mi0)
        o = bpy.data.objects.new(me.name, me); pc.objects.link(o)
    print("elephant tris", tris(me)); purge(objs)

def lion(c):
    """lioness scan (caught in mid stride, spine bent): straightened, rigged, then laid down in three ways; cubs are the same body with a bigger head"""
    C, _ = append("countries/ke/assets/p_lion.blend", ["lion"]); ob = C["lion"].objects[0]; decimate(ob, min(1, 22000/tris(ob.data))); me = ob.data; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3).astype(float)
    a = math.radians(-156.8); V[:, :2] = np.stack([V[:, 0]*math.cos(a) - V[:, 1]*math.sin(a), V[:, 0]*math.sin(a) + V[:, 1]*math.cos(a)], 1); k = (V[:, 2] > .55) & (V[:, 2] < .85); V[:, 0] -= np.median(V[k, 0]); V[:, 1] -= (V[:, 1].min() + V[:, 1].max())/2
    V[:, 0] -= np.interp(V[:, 1], [-.75, -.55, -.2, .25, .5, .8], [-.12, -.12, .03, .165, .09, -.01]); me.vertices.foreach_set("co", V.astype(np.float32).ravel()); me.update(); J, B, legs = {}, {}, {}
    def bone(n, a, b, r, sd=0): J[n] = np.array(a, float); B[n] = (a, b, r, sd)
    bone("pelvis", (0, -.52, .74), (0, -.30, .73), .15); bone("sp1", (0, -.22, .72), (0, 0, .71), .16); bone("sp2", (0, .10, .73), (0, .28, .74), .17); bone("neck", (0, .36, .84), (0, .47, .88), .11); bone("head", (0, .57, .92), (0, .76, .86), .085); bone("jaw", (0, .60, .84), (0, .73, .75), .035)
    HJ = {"L": ((-.55, .72), (-.47, .45), (-.67, .29), (-.60, .06), (-.50, .02)), "R": ((-.55, .72), (-.49, .46), (-.80, .27), (-.77, .05), (-.68, .02))}; FJ = {"L": ((.27, .72), (.16, .50), (.25, .20), (.29, .05), (.38, .02)), "R": ((.24, .72), (.15, .50), (.22, .25), (.235, .12), (.25, .05))}
    for sd, sg in (("L", 1), ("R", -1)):
        for key, T, ns, rr, x in (("H", HJ, ("th", "sh", "ca", "pa"), (.10, .06, .042, .042), .11), ("F", FJ, ("ua", "fa", "ha", "fp"), (.085, .055, .045, .045), .08)):
            for n, i, r in zip(ns, range(4), rr): bone(n+sd, (x*sg, *T[sd][i]), (x*sg, *T[sd][i+1]), r, sg)
            legs[key+sd] = dict(b=[q+sd for q in ns], toe=T[sd][4])
    bone("tail", (-.03, -.66, .78), (-.30, -.52, .36), .05); Q = autorig(me, J, B, legs, ["pelvis", "sp1", "sp2"], ["neck", "head"], ["tail"], .72, 4)
    ang = lambda p, q: math.atan2(q[1]-p[1], q[0]-p[0]); wr = lambda t: (t + math.pi) % (2*math.pi) - math.pi
    def chain(X, sd, key, T, ns, par, want):
        """segments turned to absolute directions (deg), hanging from par"""
        prev = par
        for i, n in enumerate(ns): Q.child(X, n+sd, prev, 0); t = wr(math.radians(want[i]) - ang(T[sd][i], T[sd][i+1])); X[n+sd] = (t, X[n+sd][1], None); prev = n+sd
    def pose(dz, pit, hind, fore, neck=(0, 0), jaw=.42, turn=0.0):
        X = {}; Q.body(X, dz, pit, 0)
        for sd in "LR": chain(X, sd, "H", HJ, ("th", "sh", "ca", "pa"), "pelvis", hind); chain(X, sd, "F", FJ, ("ua", "fa", "ha", "fp"), "sp2", fore)
        Q.child(X, "neck", "sp2", neck[0]); Q.child(X, "head", "neck", neck[1]); E = np.array([[math.cos(turn), -math.sin(turn), 0], [math.sin(turn), math.cos(turn), 0], [0, 0, 1.]]); X["head"] = (X["head"][0], X["head"][1], E); j = Q.J["jaw"] - Q.J["head"]; a = X["head"][0]; R = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]) @ E; X["jaw"] = (a + jaw, X["head"][1] + R @ j, E); Q.child(X, "tail", "pelvis", .35); return X
    floor = lambda v: np.c_[v[:, :2], np.where(v[:, 2] < .035, .035 + (v[:, 2] - .035)*.10, v[:, 2])]; L_ = (-15, -152, 4, 0); F_ = (-112, 3, 0, 0); sph = lambda turn, n0=.22, n1=-.22: floor(Q.skin(pose(-.425, .02, L_, F_, (n0, n1), .42, turn)))
    up = Q.skin(pose(0, 0, (-73, -145, -78, -18), (-116, -76, -74, -10), (.05, -.05), .42)); a = math.radians(86); side = Q.skin(pose(0, 0, (-55, -120, -60, -30), (-85, -70, -60, -40), (.0, -.05), .42)); sv = np.stack([side[:, 0]*math.cos(a) + (side[:, 2]-.62)*math.sin(a), side[:, 1], -side[:, 0]*math.sin(a) + (side[:, 2]-.62)*math.cos(a)], 1); sv[:, 2] -= np.percentile(sv[:, 2], 2.5); sv = floor(sv)
    def cub(v):
        w = wd.smooth(.42, .56, Q.V[:, 1]); piv = np.average(v, axis=0, weights=w*(Q.V[:, 1] < .62) + 1e-9); q = v + (v - piv)*(w*.42)[:, None]; q[:, 2] = np.maximum(q[:, 2], .02); return q*.40
    pc = coll("pose_lion", c); pc.use_fake_user = True
    for i, v in enumerate((sph(0), sph(.75, .30, -.30), sph(-.6, .1, -.2), sv, up, cub(sph(.3)), cub(up), cub(sph(-.7)))):
        m2 = Q.me.copy(); m2.name = f"lion_{i:02d}"; m2.vertices.foreach_set("co", v.astype(np.float32).ravel()); m2.update(); pc.objects.link(bpy.data.objects.new(f"lion_{i:02d}", m2))
    for m in Q.me.materials: shrink_all(m)
    print("lion tris", tris(Q.me))

def horse(c):
    """plain horse, coat colour varies by instance: bay, chestnut, black, grey, dun"""
    Q = biped01("Horse_Brown_01", 1); reshape(Q, lambda v: v*[.86, .84, .86]); V = Q.V; hd = Q.W[:, Q.names.index(Q.neck[-1])]; attr(Q.me, "dark", np.clip(wd.smooth(.10, .05, V[:, 2]) + .55*wd.smooth(.45, .15, V[:, 2]) + .8*sum(Q.W[:, Q.names.index(t)] for t in Q.tail), 0, 1))
    setmat(Q, hide("ke_horse", cols=((.2, .1, .05),)*2, pied=((.150, .060, .026), (.075, .036, .020), (.20, .085, .035), (.030, .022, .018), (.36, .33, .29), (.30, .20, .105)), fur=.2)); finish(Q, "horse", dict(walk=cycle(Q, "walk", 36), gallop=cycle(Q, "gallop", 42), stand=STAND(Q)), c)

def raw_test(sp, model, c):
    Q = std(sp, model, c); finish(Q, sp, dict(walk=cycle(Q, "walk", 12), gallop=cycle(Q, "gallop", 14)), c)

if __name__ == "__main__":
    sp = sys.argv[sys.argv.index("--")+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); root = bpy.context.scene.collection
    for s in sp:
        if s.startswith("raw:"): _, a, b = s.split(":"); raw_test(a, b, root); s = a
        else: globals()[s](root)
    for o in list(bpy.context.scene.collection.objects): bpy.data.objects.remove(o)
    ws.save(f"countries/ke/assets/an_{s}.blend")
