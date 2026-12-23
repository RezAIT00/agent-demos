"""the drowned world: steamer wreck in two halves, kelp, reef, fish, sharks, turtle, rays, divers. all modelled here from scratch, no downloads
blender -b --python dive.py            -> assets/dive.blend (modules)
place(G, CUT, NEAR, MAIN, Z)           puts them behind the two water faces, called by build.py"""
import sys; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src"]; sys.path.append(r"{{FOLDER}}\shared")
from a5 import *; H = ws.HALF; TAU = 2*math.pi
# ------------------------------------------------------------------ materials: sun net of the surface falls on everything under water
def caust(n, k=1.0):
    p = n.pos(); x, y, z = n.sep(p); fr = n.new("ShaderNodeValue"); d = fr.outputs[0].driver_add("default_value").driver; d.expression = "frame*0.0104719755"; q = n.comb(n.add(x, n.mul(z, .55)), n.add(y, n.mul(z, -.35)), n.mul(n.m("SINE", fr.outputs[0]), 1.6)); q = n.v("ADD", q, n.comb(n.mul(n.m("COSINE", fr.outputs[0]), 1.6), 0, 0))
    a = n.m("ABSOLUTE", n.sub(n.noise(q, .42, 2, .5, .8), .5)); b = n.m("ABSOLUTE", n.sub(n.noise(q, .95, 1, .5, .6), .5)); net = n.add(n.mul(n.ss(a, .11, 0), .8), n.mul(n.ss(b, .10, 0), .45)); nz = n.sep(n.nrm())[2]; return n.mul(n.mul(n.add(.10, n.m("POWER", net, 1.5)), n.mul(n.ss(nz, -.35, .7), n.m("EXPONENT", n.mul(z, 1/15.)))), k)
def uw(n, c, rough=.7, k=.55, **kw): return n.bsdf(c, rough, emit=n.mix(1, c, (.62, 1.0, .92), "MULTIPLY"), estr=n.mul(caust(n), k), **kw)
def growth(n, c, p, lo=.50, sc=1.0):
    """sponges, coralline crust and turf over any surface, thicker on top"""
    nz = n.sep(n.nrm())[2]; a, b, v = n.noise(p, .9*sc, 6, .65), n.noise(p, 5*sc, 4, .7), n.vor(p, 2.6*sc, out="Color"); f = n.ss(n.add(a, n.mul(nz, .10)), lo, lo+.10); h = n.sep(v)[0]; g = n.ramp(h, [(0, (.10, .13, .030)), (.30, (.24, .20, .055)), (.5, (.40, .12, .17)), (.66, (.55, .24, .045)), (.80, (.30, .16, .33)), (.9, (.62, .50, .34)), (1, (.12, .22, .10))], "CONSTANT"); g = n.mix(n.ss(b, .35, .7), n.hsv(g, .5, 1, .45), g); return n.mix(f, c, g), n.add(n.mul(f, .6), n.mul(b, .5)), b
def mats():
    M = {}
    n = mat("au_dv_iron"); p = n.obj(); x, y, z = n.sep(p); a, b = n.noise(p, 1.1, 7, .7), n.noise(p, 9, 5, .7); c = n.ramp(n.add(n.mul(a, .7), n.mul(b, .3)), [(.3, (.045, .022, .014)), (.46, (.16, .062, .026)), (.58, (.30, .12, .040)), (.72, (.12, .075, .055))]); seam = n.m("MINIMUM", n.m("ABSOLUTE", n.sub(n.m("FRACT", n.m("DIVIDE", y, 2.1)), .5)), n.m("ABSOLUTE", n.sub(n.m("FRACT", n.m("DIVIDE", z, 1.05)), .5))); c, h, _ = growth(n, c, p, .52); riv = n.ss(n.vor(n.v("MULTIPLY", p, (1, 1, 1)), 7.0, rand=0.0), .16, .10); M["iron"] = n.out(uw(n, c, .85, normal=n.bump(n.add(n.add(h, n.mul(n.ss(seam, .012, 0), .5)), n.mul(riv, .25)), .05), spec=.2)); M["iron"].use_backface_culling = False
    n = mat("au_dv_wood"); p = n.obj(); x, y, z = n.sep(p); g = n.noise(n.v("MULTIPLY", p, (9, .9, 9)), 1.4, 5, .7); c = n.mix(g, (.055, .040, .026), (.20, .155, .095)); c, h, _ = growth(n, c, p, .55); M["wood"] = n.out(uw(n, c, .9, normal=n.bump(n.add(g, h), .03), spec=.1))
    n = mat("au_dv_reef"); p = n.pos(); a = n.noise(p, .5, 7, .7); c = n.mix(a, (.085, .070, .050), (.27, .23, .165)); c, h, b = growth(n, c, p, .40, .8); M["reef"] = n.out(uw(n, c, .95, normal=n.bump(n.add(h, a), .12), spec=.1))
    n = mat("au_dv_kelp"); t = n.attr("tint"); h = n.attr("h"); r = n.rnd(); c = n.ramp(n.add(n.mul(t, .75), n.mul(r, .25)), [(0, (.075, .060, .010)), (.45, (.20, .145, .018)), (.8, (.34, .235, .028)), (1, (.42, .33, .06))]); M["kelp"] = n.out(n.mixs(.45, uw(n, c, .45, .5, spec=.4), n.shader("BsdfTranslucent", Color=n.hsv(c, .5, 1.05, 1.8))))
    n = mat("au_dv_sponge"); p = n.obj(); a = n.noise(p, 12, 4, .7); h = n.attr("tint"); c = n.ramp(h, [(0, (.50, .19, .05)), (.2, (.55, .37, .10)), (.4, (.36, .08, .09)), (.6, (.30, .19, .33)), (.8, (.56, .47, .35)), (1, (.48, .12, .07))], "CONSTANT"); M["sponge"] = n.out(uw(n, n.mix(a, n.hsv(c, .5, 1, .6), c), .9, .8, normal=n.bump(a, .02), sss=.15, sssr=.05))
    n = mat("au_dv_urchin"); M["urchin"] = n.out(uw(n, (.022, .014, .030), .35, .4, spec=.5))
    n = mat("au_dv_eye"); M["eye"] = n.out(n.bsdf((.008, .008, .010), .05, spec=.8)); n = mat("au_dv_pale"); M["pale"] = n.out(uw(n, (.75, .72, .62), .5, .5)); n = mat("au_dv_brass"); M["brass"] = n.out(uw(n, n.mix(n.noise(n.obj(), 6, 5, .7), (.10, .18, .12), (.46, .30, .10)), .5, metal=.6))
    def fish(key, f, rough=.32, spec=.6, metal=0., sc=105):
        n = mat("au_dv_"+key); t, z, fin, ray_ = n.attr("fy"), n.attr("fz"), n.attr("fin"), n.attr("ray"); c = f(n, t, z); r = n.attrc("rest"); bd = n.sub(1, fin); m1 = lambda x, w: n.ss(n.m("ABSOLUTE", x), w, w*.3)
        gill = n.mul(m1(n.sub(t, n.sub(.215, n.mul(n.mul(z, z), .055))), .0075), n.ss(n.m("ABSOLUTE", z), .86, .70)) if key not in ("shark", "dolphin") else n.mul(n.mul(n.ss(n.m("SINE", n.mul(t, 420)), .3, .9), n.mul(n.ss(t, .20, .205), n.ss(t, .275, .27))), n.ss(n.m("ABSOLUTE", n.add(z, .15)), .45, .35)) if key == "shark" else 0.
        mouth = n.mul(m1(n.add(n.add(z, .30), n.mul(t, 2.2)), .05), n.ss(t, .062, .05)); dk = n.mul(bd, n.m("MAXIMUM", gill, mouth)); c = n.mix(n.mul(dk, .8), c, (.02, .02, .022)); ry = n.ss(n.m("SINE", n.mul(ray_, 88)), -.2, .7); c = c if key in ("shark", "dolphin") else n.mix(n.mul(fin, n.mul(ry, .40)), c, n.hsv(c, .5, .85, .45))
        c = n.hsv(c, .5, 1, n.add(.82, n.mul(n.noise(r, 13, 4, .65), .36))); sk = n.vor(n.v("MULTIPLY", r, (1, 1, 1.25)), sc, "DISTANCE_TO_EDGE", .35); nr = n.bump(n.add(n.mul(n.mul(bd, n.ss(sk, 0, .12)), 1. if key not in ("shark", "dolphin") else .0), n.mul(n.mul(fin, ry), 2.2 if key not in ("shark", "dolphin") else 0.)), .0008); M[key] = n.out(uw(n, c, rough, .5, spec=spec, metal=metal, normal=nr))
    fish("scad", lambda n, t, z: n.mix(n.mul(n.ss(t, .80, .92), .8), n.mix(n.ss(z, .15, .55), (.62, .68, .70), (.10, .22, .20)), (.62, .52, .06)), .22, .8, .35)
    fish("mado", lambda n, t, z: n.mix(n.ss(t, .84, .92), n.mix(n.ss(n.m("SINE", n.mul(n.add(z, n.mul(t, .25)), 14.5)), -.1, .35), (.72, .70, .52), (.15, .085, .035)), (.80, .55, .04)))
    fish("groper", lambda n, t, z: n.mix(n.ss(n.noise(n.attrc("rest"), 26, 3, .6), .5, .62), (.012, .11, .42), (.03, .26, .62)), .3)
    fish("snapper", lambda n, t, z: n.mix(n.mul(n.ss(n.vor(n.attrc("rest"), 34), .26, .16), n.ss(z, -.1, .3)), n.mix(n.ss(z, -.4, .5), (.78, .66, .62), (.62, .20, .17)), (.12, .45, .85)))
    fish("shark", lambda n, t, z: n.mix(n.mul(n.ss(n.noise(n.attrc("rest"), 9, 3, .6), .60, .68), .35), n.mix(n.ss(z, -.35, .15), (.60, .56, .50), (.150, .125, .100)), (.07, .045, .035)), .5, .35)
    fish("dolphin", lambda n, t, z: n.mix(n.ss(z, -.45, .3), (.46, .47, .48), (.075, .090, .110)), .42, .5)
    n = mat("au_dv_shell"); p = n.attrc("rest"); v = n.vor(p, 5.2, "DISTANCE_TO_EDGE", .55); w = n.noise(n.v("MULTIPLY", p, (1, .6, 1)), 14, 4, .7); c = n.mix(n.ss(w, .4, .62), (.085, .050, .018), (.34, .23, .075)); c = n.mix(n.ss(v, .035, .010), c, (.62, .52, .26)); M["shell"] = n.out(uw(n, c, .35, .6, spec=.5, normal=n.bump(n.ss(v, 0, .04), .01)))
    n = mat("au_dv_skin"); p = n.attrc("rest"); v = n.vor(p, 22, "DISTANCE_TO_EDGE", .9); c = n.mix(n.ss(v, .09, .03), (.075, .080, .040), (.62, .58, .36)); M["skin"] = n.out(uw(n, c, .5, .6))
    n = mat("au_dv_ray"); p = n.attrc("rest"); u = n.sep(n.nrm())[2]; s = n.ss(n.vor(p, 9.5, rand=.75), .22, .15); c = n.mix(s, (.030, .040, .055), (.70, .74, .74)); M["ray"] = n.out(uw(n, n.mix(n.ss(u, -.1, -.4), c, (.72, .72, .68)), .4, .55))
    M["suit"] = (lambda n: n.out(uw(n, n.mix(n.noise(n.obj(), 5, 4, .6), (.012, .013, .015), (.030, .032, .036)), .6, .35)))(mat("au_dv_suit"))
    for k, c in (("bcd", (.62, .06, .03)), ("tank", (.72, .56, .05)), ("fin", (.04, .30, .62))): n = mat("au_dv_"+k); M[k] = n.out(uw(n, c, .45, .6))
    n = mat("au_dv_lamp"); M["lamp"] = n.out(n.bsdf((1, 1, 1), .4, emit=(1, .93, .78), estr=60)); M["lamp"].cycles.emission_sampling = "NONE"
    n = mat("au_dv_bubble"); fr = n.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.33; M["bubble"] = n.out(n.mixs(n.add(.12, n.mul(fr.outputs[0], .9)), n.shader("BsdfTransparent", Color=(.93, 1, 1)), n.bsdf((.8, .95, 1), .08, emit=(.6, .95, 1), estr=.5)))
    n = mat("au_dv_beam"); g = n.attr("tint"); f = n.new("ShaderNodeLayerWeight"); f.inputs[0].default_value = .5; e = n.new("ShaderNodeEmission"); n.set(e.inputs[0], (1, .95, .80)); n.set(e.inputs[1], n.mul(n.mul(n.m("POWER", g, 2.4), n.m("POWER", n.sub(1, f.outputs[1]), 2.4)), .34)); M["beam"] = n.out(n.adds(n.shader("BsdfTransparent"), e.outputs[0])); M["beam"].cycles.emission_sampling = "NONE"
    return M
# ------------------------------------------------------------------ creatures
def poses(name, N, make): c = coll(name); c.use_fake_user = True; [make(c, i, i/N) for i in range(N)]; return c
def fish(name, M, key, top, bot, wid, amp=.10, N=12, fork=.55, tail=.20, dors=(.30, .78, .5), anal=(.55, .78, .4), pec=.16, vert=False, extra=None, seg=16, eye=.022):
    """body of rings along +Y (nose at +.5), length 1, that swims by a wave which grows towards the tail"""
    t = np.linspace(0, 1, seg); T = np.linspace(0, 1, len(top)); up, dn, wi = [np.interp(t, T, q) for q in (top, bot, wid)]; ts = .80; a = np.linspace(0, TAU, 13)[:-1]
    def one(c, i, ph):
        V, F, mi, fy, fz, fn, fr_, k = [], [], [], [], [], [], [], 0; bend = lambda q: amp*(.12 + np.clip(q, 0, 1.3)**1.8)*np.sin(TAU*(ph - q*.85))
        def put(P_, faces, m, ty, tz, fin=0., ray_=0.): nonlocal k; fn.append(np.full(len(P_), fin)); fr_.append(np.broadcast_to(ray_, len(P_))*1.); q = .5 - P_[:, 1]; w = bend(q); P_ = P_.copy(); P_[:, 2 if vert else 0] += w; V.append(P_); F.extend([tuple(int(v)+k for v in f) for f in faces]); mi.extend([m]*len(faces)); fy.append(ty); fz.append(tz); k += len(P_)
        y = .5 - t*ts; hn = np.array([.12, .45, .72, .90]); u_ = lambda q: np.r_[q[0]*hn, q]; yn = np.r_[.5 + 1.1*up[0]*np.sqrt(1-hn**2), y]; uu, dd, ww, sg_ = u_(up), u_(dn), u_(wi), seg+4; rg = np.stack([ww[:, None]*np.cos(a)[None], np.repeat(yn[:, None], 12, 1), np.where(np.sin(a)[None] > 0, uu[:, None], dd[:, None])*np.sin(a)[None]], -1); f = [(r_*12+j, r_*12+(j+1) % 12, (r_+1)*12+(j+1) % 12, (r_+1)*12+j) for r_ in range(sg_-1) for j in range(12)] + [tuple(range(12))[::-1], tuple(range((sg_-1)*12, sg_*12))]; put(rg.reshape(-1, 3), f, 0, np.repeat(np.r_[0*hn, t], 12)*ts, np.tile(np.sin(a), sg_))
        def fan(P0, P1, m=4, thin=.004):                                   # fin between two edge lines, two sided thin wedge
            u = np.linspace(0, 1, m)[:, None, None]; g = P0[None]*(1-u) + P1[None]*u; n_ = P0.shape[0]; q = [(i_*n_+j, i_*n_+j+1, (i_+1)*n_+j+1, (i_+1)*n_+j) for i_ in range(m-1) for j in range(n_-1)]; g = g.reshape(-1, 3); put(g, q, 0, .5-g[:, 1], np.full(len(g), .3), 1., np.tile(np.linspace(0, 1, n_), m))
        yt = .5 - ts; h0 = .5*(up[-1]+dn[-1]); s = np.linspace(-1, 1, 9); L = tail*(fork + (1-fork)*np.abs(s)**1.3); span = extra["span"] if extra else (tail*.95, tail*.95); zt = np.where(s > 0, s*span[0], s*span[1]); R0, R1 = np.stack([0*s, np.full(9, yt+.02), s*h0], 1), np.stack([0*s, yt - L, zt], 1)
        if extra and "up" in extra: R1[s > 0, 1] -= extra["up"]*s[s > 0]
        if vert: R0, R1 = R0[:, [2, 1, 0]], R1[:, [2, 1, 0]]
        fan(R0, R1)
        for (a0, a1, hh), sg, pr in ((dors, 1, up), (anal, -1, dn)):
            if hh <= 0: continue
            q = np.linspace(a0, a1, 7); b = np.interp(q/ts, t, pr)*.96; hq = .72*hh*max(top)*np.sin(np.linspace(.35, 1, 7)*np.pi)**.6*(1 + .10*np.cos(np.arange(7)*np.pi)); fan(np.stack([0*q, .5-q, sg*b], 1), np.stack([0*q, .5-q-.05-.05*np.linspace(1, 0, 7), sg*(b+hq)], 1), 3)
        for fx in (extra or {}).get("fins", ()): q = np.array(fx, float); fan(q[0], q[1], 3)
        w = float(np.interp(.30/ts, t, wi)); fl = .35*math.sin(TAU*ph*2)
        for sg in (1, -1): q = np.linspace(0, 1, 5); fan(np.stack([np.full(5, sg*w*.9), .24-.05*q, -.02-.02*q], 1), np.stack([sg*(w + pec*(.75+.2*q)), .24-.04-pec*(.5+.35*q), -.05-.05*q+.03*fl], 1), 3)
        for sg in (1, -1): e = np.array([sg*float(np.interp(.075/ts, t, wi))*.92, .425, .25*float(np.interp(.075/ts, t, up))]); th, pz = np.meshgrid(np.linspace(0, TAU, 9)[:-1], np.linspace(.1, np.pi-.1, 5)); q = e + eye*np.stack([.6*np.sin(pz)*np.cos(th), np.sin(pz)*np.sin(th), np.cos(pz)], -1).reshape(-1, 3); put(q, [(r_*8+j, r_*8+(j+1) % 8, (r_+1)*8+(j+1) % 8, (r_+1)*8+j) for r_ in range(4) for j in range(8)], 1, np.full(40, .1), np.zeros(40))
        V_ = np.concatenate(V); rest = V_.copy(); return mesh(f"{name}_{i:02d}", V_, F, c, [M[key], M["eye"]], None, dict(fy=np.concatenate(fy), fz=np.concatenate(fz), fin=np.concatenate(fn), ray=np.concatenate(fr_), rest=rest), mi)
    return poses("dv_"+name, N, one)
def turtle(M, N=24):
    def one(c, i, ph):
        mb = MB(); th = np.linspace(0, TAU, 33); r = np.linspace(0, 1, 10); R_ = lambda q: 1 + .06*np.cos(q) - .05*np.cos(3*q); X = r[:, None]*np.sin(th)[None]*.40*R_(th)[None]; Y = r[:, None]*np.cos(th)[None]*.50*R_(th)[None]; Zt = .20*(1-r[:, None]**2.4)*(1+.10*np.cos(np.abs(X)*30)*0) + .015*np.cos(X*22)*(1-r[:, None]**2) + 0*th[None]; mb.grid(np.stack([X, Y, Zt], -1), 0, flip=False); mb.grid(np.stack([X*.99, Y*.99, -.075*(1-r[:, None]**3) + 0*th[None]], -1), 2, flip=True); s = math.sin(TAU*ph); s2 = math.cos(TAU*ph)
        for sg in (1, -1):
            u = np.linspace(0, 1, 11)[:, None]; v = np.linspace(0, 1, 5)[None]; L = .62; W = .20*(1-u**2.6)**.5*(.8+.4*u) + .015; ax = .30 + .75*u*L; sweep = -.42*u**1.7 - .10*s2*u; X = sg*(ax + 0*v); Y = .30 + sweep + W*(.5-v); Z_ = u**1.25*L*(.62*s) - .10*u*s2*(v-.5)*2 + 0*v - .02; q = np.stack([X, Y, Z_], -1); mb.grid(q + [0, 0, .012], 1); mb.grid(q - [0, 0, .012], 1, flip=True)
            u = np.linspace(0, 1, 7)[:, None]; W = .13*(1-u**2.2)**.5 + .01; q = np.stack([sg*(.20 + .22*u + 0*v), -.40 - .22*u + W*(.5-v), .05*s2*u + 0*v - .02], -1); mb.grid(q + [0, 0, .01], 1); mb.grid(q - [0, 0, .01], 1, flip=True)
        y = np.linspace(.42, .80, 10); rr = np.array([.075, .080, .082, .088, .100, .108, .102, .085, .055, .012]); mb.tube(np.stack([0*y, y, .03 + .03*np.sin((y-.42)*4) + .012*s], 1), rr, 12, 1); [mb.lathe([(0, -.016), (.016, 0), (0, .016)], 8, 3, (sg*.082, .70, .065)) for sg in (1, -1)]; mb.tube(np.array([(0, -.48, -.01), (0, -.58, -.015), (0, -.66, -.02)]), [.03, .02, .004], 6, 1); o = mb.ob(f"turtle_{i:02d}", c, [M["shell"], M["skin"], M["pale"], M["eye"]]); v = np.concatenate(mb.v); o.data.attributes.new("rest", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.astype(np.float32).ravel())
    return poses("dv_turtle", N, one)
def ray(M, N=24):
    """spotted eagle ray, wings beat"""
    def one(c, i, ph):
        mb = MB(); u = np.linspace(-1, 1, 41); v = np.linspace(0, 1, 13); U, Vv = np.meshgrid(u, v, indexing="ij"); A = np.abs(U); lead = .42 - .50*A**1.25 + .06*np.cos(A*np.pi)*(A < .5); trail = -.36 + .10*A - .30*np.maximum(A-.55, 0)**1.0 + .10*np.sin(A*np.pi); trail = np.minimum(trail, lead-.01); Y = lead + (trail-lead)*Vv; body = np.exp(-(A/.17)**2); th = (.105*body + .022*(1-A)**.7)*np.sin(np.pi*np.clip(Vv, 0, 1))**.6; w = .42*A**1.6*np.sin(TAU*(ph - A*.16 - (.42-Y)*.10)); X = U*(1 - .10*np.abs(np.sin(TAU*ph))*A)
        rest = []; 
        for sg in (1, -1): q = np.stack([X, Y, w + sg*th], -1); mb.grid(q, 0, flip=sg < 0); rest.append(np.stack([U, Y, 0*U], -1).reshape(-1, 3))
        k = len(np.concatenate(mb.v)); mb.lathe([(0, 0)], 3, 0) if False else None; y = np.linspace(.36, .54, 6); mb.tube(np.stack([0*y, y, -.01+0*y], 1), [.10, .098, .09, .075, .05, .012], 12, 0); s = np.linspace(0, 1, 16); mb.tube(np.stack([.05*np.sin(TAU*(ph - s))*s, -.30 - 1.25*s, .04*np.sin(TAU*(ph - s) + 1)*s], 1), .016*(1-s)+.002, 6, 0); [mb.lathe([(0, -.018), (.018, 0), (0, .018)], 8, 1, (sg*.092, .43, .02)) for sg in (1, -1)]; o = mb.ob(f"ray_{i:02d}", c, [M["ray"], M["eye"]]); V = np.concatenate(mb.v); R = V.copy(); R[:k] = np.concatenate(rest); o.data.attributes.new("rest", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", R.astype(np.float32).ravel())
    return poses("dv_ray", N, one)
# ------------------------------------------------------------------ plants and reef
def sway(name, amp, per, ph):
    """bends a plant with the surge; per divides 1800 frames"""
    G = GN(name); co = G.out(G.n("GeometryNodeInputPosition")); sx = G.n("ShaderNodeSeparateXYZ", Vector=co); z = sx.outputs[2]; fr = G.out(G.n("GeometryNodeInputSceneTime"), "Frame"); w = G.m("MULTIPLY", fr, TAU/per); a = G.m("SINE", G.m("ADD", G.m("SUBTRACT", w, G.m("MULTIPLY", z, .28)), ph)); b = G.m("SINE", G.m("ADD", G.m("SUBTRACT", G.m("MULTIPLY", w, 2.0), G.m("MULTIPLY", z, .7)), ph*2.3)); q = G.m("MULTIPLY", G.m("POWER", G.m("MAXIMUM", G.m("DIVIDE", z, 10.), 0.), 1.4), amp); off = G.n("ShaderNodeCombineXYZ", X=G.m("MULTIPLY", q, G.m("ADD", a, G.m("MULTIPLY", b, .22))), Y=G.m("MULTIPLY", q, G.m("ADD", G.m("MULTIPLY", b, .4), .3))); G.t.links.new(G.out(G.n("GeometryNodeSetPosition", Geometry=G.i.outputs["Geometry"], Offset=off.outputs[0])), G.o.inputs[0]); return G.t
def kelp(M):
    c = coll("dv_kelp"); c.use_fake_user = True; g = np.random.default_rng(3)
    for i in range(6):
        V, F, T, k = [], [], [], 0; hh = (13, 11, 9.5, 12, 8, 6.5)[i]; mb = MB()
        for s in range(7):
            a = g.uniform(0, TAU); x0 = np.array([math.cos(a), math.sin(a)])*g.uniform(.05, .5); lean = g.normal(0, .06, 2); L = hh*g.uniform(.7, 1); t = np.linspace(0, 1, 26); wob = .22*np.stack([np.sin(t*9+a), np.cos(t*7+a*2)], 1)*t[:, None]; X = np.c_[x0 + lean*L*t[:, None] + wob, L*t]; mb.tube(X, .014, 4); m = int(L/.21)
            for j in range(m):
                q = (j+.6)/m*.98; b = np.array([np.interp(q, t, X[:, d]) for d in range(3)]); az = j*2.4 + g.normal(0, .4); d = np.array([math.cos(az), math.sin(az)]); l = g.uniform(.45, .85)*(1 - .35*(q < .15)); w = l*.13; u = np.linspace(0, 1, 7); dr = np.stack([d[0]*l*(u**.9), d[1]*l*(u**.9), l*(.42*u - .55*u**2 + .03*np.sin(u*13+j))], 1); sd = np.array([-d[1], d[0], 0]); wu = w*np.sin(np.clip(u*1.05+.05, 0, 1)*np.pi)**.7; ru = .30*w*np.sin(u*19 + j); V.append(np.stack([b + dr + sd*wu[:, None] + np.c_[0*u, 0*u, ru], b + dr + np.c_[0*u, 0*u, -.25*wu], b + dr - sd*wu[:, None] - np.c_[0*u, 0*u, ru]], 1).reshape(-1, 3)); F += [(k+r*3+e, k+r*3+e+1, k+(r+1)*3+e+1, k+(r+1)*3+e) for r in range(6) for e in range(2)]; T.append(np.full(21, np.clip(q*.55 + g.uniform(0, .45), 0, 1))); k += 21
        Vs, n0 = np.concatenate(mb.v), k; F += [tuple(int(v)+n0 for v in f) for f in mb.f]; V_ = np.concatenate(V + [Vs]); o = mesh(f"kelp_{i}", V_, F, c, [M["kelp"]], None, dict(tint=np.r_[np.concatenate(T), np.full(len(Vs), .3)], h=V_[:, 2]/hh)); md = o.modifiers.new("sway", "NODES"); md.node_group = sway(f"AU_SWAY{i}", .95, (180, 225, 200, 150, 180, 120)[i], i*1.1)
    c2 = coll("dv_weed"); c2.use_fake_user = True                            # golden kelp: short stalk, ruffled straps
    for i in range(4):
        V, F, T, k = [], [], [], 0
        for s in range(5):
            x0 = g.normal(0, .28, 2); h = g.uniform(.5, 1.1)
            for j in range(13):
                az = g.uniform(0, TAU); d = np.array([math.cos(az), math.sin(az)]); l = g.uniform(.5, .95); u = np.linspace(0, 1, 9); w = g.uniform(.035, .06); zc = h*(1 if j else 0) + l*(.45*u - .95*u**2); P_ = np.c_[x0 + d*(l*u*.8)[:, None], zc]; sd = np.array([-d[1], d[0], 0]); wu = w*(np.sin(np.clip(u+.08, 0, 1)*np.pi)**.5 + .1); ru = .5*w*np.sin(u*24+j); V.append(np.stack([P_ + sd*wu[:, None] + np.c_[0*u, 0*u, ru], P_ - sd*wu[:, None] - np.c_[0*u, 0*u, ru]], 1).reshape(-1, 3)); F += [(k+r*2, k+r*2+1, k+r*2+3, k+r*2+2) for r in range(8)]; T.append(np.full(18, g.random())); k += 18
            q = np.array([[x0[0]+.02*math.cos(a), x0[1]+.02*math.sin(a), z] for z in (-.1, h) for a in np.linspace(0, TAU, 6)[:-1]]); V.append(q); F += [(k+a, k+(a+1) % 5, k+5+(a+1) % 5, k+5+a) for a in range(5)]; T.append(np.full(10, .2)); k += 10
        V_ = np.concatenate(V); o = mesh(f"weed_{i}", V_, F, c2, [M["kelp"]], None, dict(tint=np.concatenate(T), h=V_[:, 2])); md = o.modifiers.new("sway", "NODES"); md.node_group = sway(f"AU_SWAYW{i}", 6.0, (120, 150, 100, 90)[i], i*1.7)
    return c, c2
def blob(mb, c, r, g, mi=0, sub=(10, 7), rough=.25):
    th, pz = np.meshgrid(np.linspace(0, TAU, sub[0]+1), np.linspace(.02, np.pi-.02, sub[1])); d = np.stack([np.sin(pz)*np.cos(th), np.sin(pz)*np.sin(th), np.cos(pz)], -1); s = g.uniform(0, 99); k = 1 + rough*wd.fbm(d[..., 0]*2+s, d[..., 1]*2 + d[..., 2]*1.7, 3, 7); mb.grid(np.asarray(c) + d*k[..., None]*np.asarray(r), mi)
def reefs(M):
    c = coll("dv_reef"); c.use_fake_user = True; g = np.random.default_rng(8)
    for i in range(6):
        mb = MB(); tint = []; R = 2.0; n0 = 0; add = lambda v: tint.append(np.full(sum(map(len, mb.v)) - sum(map(len, tint)), v)); th, pz = np.meshgrid(np.linspace(0, TAU, 65), np.linspace(.02, np.pi*.62, 34)); d = np.stack([np.sin(pz)*np.cos(th), np.sin(pz)*np.sin(th), np.cos(pz)], -1); s = i*13.7; f = lambda e: wd.fbm((d[..., 0]+d[..., 2]*.7)*e+s, (d[..., 1]-d[..., 2]*.6)*e, 4, 70+i); k = 1 + .55*f(1.3) + .30*np.abs(f(3.1)) + .10*f(8); k[:, -1] = k[:, 0]; P_ = d*k[..., None]*np.array([R*g.uniform(.9, 1.4), R*g.uniform(.8, 1.1), R*g.uniform(.55, .9)]); mb.grid(P_, 0); add(0.)
        nr = np.cross(np.gradient(P_, axis=1), np.gradient(P_, axis=0)); nr /= np.linalg.norm(nr, axis=-1, keepdims=True)+1e-9; sg = np.sign((nr*d).sum(-1, keepdims=True)); nr *= sg; pick_ = lambda: (g.integers(3, 27), g.integers(0, 64))
        for _ in range(15):                                                    # finger and vase sponges
            a, b = pick_(); p, q = P_[a, b], nr[a, b]*.6 + [0, 0, .7]; q /= np.linalg.norm(q); col = g.integers(0, 6)/5.*.999
            for _ in range(g.integers(3, 8)): u = q + g.normal(0, .28, 3); u /= np.linalg.norm(u); h = g.uniform(.18, .55); r_ = h*g.uniform(.12, .2); e = np.linspace(0, 1, 6); mb.tube(p + g.normal(0, .06, 3) + u*(e*h)[:, None], r_*np.array([.7, .9, 1, 1.05, 1.0, .72]), 8, 1); add(col)
        for _ in range(7):                                                     # sea fans
            a, b = pick_(); p, q = P_[a, b], nr[a, b]*.5 + [0, 0, .8]; q /= np.linalg.norm(q); sd = np.cross(q, g.normal(size=3)); sd /= np.linalg.norm(sd); S = g.uniform(.5, 1.0); col = g.choice([.999*.4, .999*1, .999*.8, .1])
            def br(p0, ang, L, w, dep):
                p1 = p0 + (q*math.cos(ang) + sd*math.sin(ang))*L; mb.tube(np.array([p0, (p0+p1)/2 + g.normal(0, L*.04, 3), p1]), [w, w*.9, w*.75], 4, 1)
                if dep: [br(p0 + (p1-p0)*t_, ang + s_*g.uniform(.35, .7), L*g.uniform(.62, .85), w*.72, dep-1) for t_, s_ in ((1, 1), (1, -1), (.55, g.choice([-1, 1])))]
            br(p, 0, S*.34, .016*S+.004, 4); add(col)
        for _ in range(9):                                                     # urchins
            a, b = pick_(); p = P_[a, b] + nr[a, b]*.05; blob(mb, p, (.07,)*3, g, 2, (8, 5), 0)
            for _ in range(46): u = g.normal(size=3); u /= np.linalg.norm(u); u = u if u @ nr[a, b] > -.3 else -u; mb.tube(np.array([p, p + u*g.uniform(.16, .27)]), [.006, .001], 3, 2, False)
            add(0.)
        for _ in range(26): a, b = pick_(); blob(mb, P_[a, b], np.array([1, 1, .6])*g.uniform(.06, .24), g, 1, (9, 6), .5); add(g.integers(0, 6)/5.*.999)
        o = mb.ob(f"reef_{i}", c, [M["reef"], M["sponge"], M["urchin"]]); o.data.attributes.new("tint", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(tint).astype(np.float32))
    return c
# ------------------------------------------------------------------ the wreck: iron coastal steamer, 40 m, built 1890, broken in two
LW, BW, DW = 40.0, 7.4, 4.9
def form(s, u):
    """hull surface. s 0 stern .. 1 bow, u 0 keel .. 1 deck edge -> half breadth, height"""
    e = np.clip((s-.70)/.30, 0, 1); a = np.clip((.20-s)/.20, 0, 1); f = (1 - e**2.1)*(1 - .72*a**2.2); full = .20 + .55*e + .55*a; g = np.clip(u, 0, 1)**(full); flare = 1 + .16*e*np.clip(u-.6, 0, 1); b = BW/2*f*g*flare; b = np.where(a > 0, BW/2*(f*g*(1-a*(1-u)**.5*.75)), b); z = DW*u*(1 + .28*e**2 + .16*a**2) + .0*s; return np.maximum(b, .05), z
def pt(s, u, sg=1, ins=0.): b, z = form(s, u); return np.stack([sg*np.maximum(b-ins, .02), (s-.5)*LW + 1.2*np.clip((s-.93)/.07, 0, 1)*np.clip(u, 0, 1.3), z], -1)
def half(name, s0, s1, brk, M, g):
    """one half of the ship. brk = the end where it tore apart"""
    c = coll(name); c.use_fake_user = True; mb = MB(); n_ = int((s1-s0)*LW/.22); S = np.linspace(s0, s1, n_); U = np.linspace(0, 1, 27); SS, UU = np.meshgrid(S, U, indexing="ij"); db = np.abs(SS-brk)*LW; ny = wd.fbm(SS*LW/2.2, UU*4.2, 4, 21); fine = wd.fbm(SS*LW/.7, UU*14, 3, 22); keep = db > 1.7 + 2.6*ny + 2.4*UU**2; hole = (ny + .35*fine + .30*np.clip(UU-.45, 0, 1) > .30) & (UU < .985); keep &= ~hole
    for sg in (1, -1):
        for ins, fl in ((0., sg < 0), (.045, sg > 0)):                      # plating with thickness: two skins, rims closed by the ribs behind
            P_ = pt(SS, UU + .0, sg, ins); P_[..., 0] += sg*.05*wd.fbm(SS*LW/1.6, UU*3 + sg*9, 3, 23); V = P_.reshape(-1, 3); m = U.size; q = np.array([(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(n_-1) for j in range(m-1)]); ok = keep.ravel()[q].sum(1) >= 3; q = q[ok]; q = q if fl else q[:, ::-1]; us = np.unique(q); re = np.zeros(len(V), int); re[us] = np.arange(len(us)); mb.raw(V[us], [tuple(f) for f in re[q]], 0, None, True)
        for s in np.arange(math.ceil(s0*LW/.62)*.62, s1*LW, .62):           # ribs
            q = s/LW; d = abs(q-brk)*LW; top = np.clip(1.0 - (d < 2.2)*g.uniform(.05, .55), .3, 1); u = np.linspace(.0, top, 12); X = pt(np.full(12, q), u, sg, .13); X[-1] += g.normal(0, .06, 3); [mb.beam(X[i], X[i+1], .055, .15, 0, up=(0, 1, 0)) for i in range(11)]
        for u in (.38, .68): q = np.linspace(s0+.01, s1-.01, 60); X = pt(q, np.full(60, u), sg, .19); [mb.beam(X[i], X[i+1], .16, .05) for i in range(59)]
        q = np.linspace(s0+.005, s1-.005, 70); X = pt(q, np.full(70, 1.0), sg, -.03); [mb.beam(X[i], X[i+1], .10, .13) for i in range(69)]; ps = np.arange(s0*LW+.6, s1*LW-.4, 1.35)       # rail
        for s in ps:
            if g.random() < .72: a = pt(np.array([s/LW]), np.array([1.]), sg, .06)[0]; h = g.uniform(.5, 1.05); mb.tube(np.array([a, a + [g.normal(0, .10), g.normal(0, .06), h]]), .026, 5)
        for k_ in range(3): i0 = g.integers(0, max(1, len(ps)-7)); Q = ps[i0:i0+6]/LW; X = pt(Q, np.full(len(Q), 1.), sg, .06) + [0, 0, .95-.05*k_]; X[:, 2] -= .3*np.sin(np.linspace(0, np.pi, len(Q)))*g.random(); mb.tube(X, .02, 5) if len(Q) > 2 else None
    ks = np.linspace(s0, s1, 40); K = np.stack([0*ks, (ks-.5)*LW, 0*ks-.08], 1); mb.tube(K, .16, 6)
    for s in np.arange(math.ceil(s0*LW/.62)*.62, s1*LW, 1.24):              # deck beams and planks, many gone
        q = s/LW; b, z = form(np.array([q]), np.array([.985])); b, z = float(b[0]), float(z[0]); y = (q-.5)*LW
        if abs(q-brk)*LW > .8 and g.random() < .9 and b > .5: mb.beam((-b+.1, y, z-.05), (b-.1, y, z-.05), .09, .17)
    hat = [(.34, .10), (.66, .11)]
    for i in range(int(BW/.17)):
        x = -BW/2 + .085 + i*.17; s = s0*LW
        while s < s1*LW-.4:
            L = g.uniform(1.8, 4.2); a, b_ = s/LW, min((s+L)/LW, s1); mid = (a+b_)/2; bb, zz = form(np.array([a, b_]), np.array([.99, .99])); inh = any(abs(mid-h) < w/2 and abs(x) < 1.5 for h, w in hat); rot = wd.fbm(np.array([mid*LW/3.5]), np.array([x/1.6]), 3, 31)[0] > .10 or abs(mid-brk)*LW < 1.2 + g.random()*3
            if abs(x) < bb.min()-.08 and not inh and not rot: mb.box((x, ((a+b_)/2-.5)*LW, zz.mean()+.07 + g.uniform(-.015, .015)), (.155, L-.05, .055), 1, 0)
            s += L
    for h, w in hat:
        if s0+.03 < h < s1-.03: z = float(form(np.array([h]), np.array([1.]))[1][0]); [mb.box(((sg*1.5, 0)[ax] , (h-.5)*LW + (0, sg*w*LW/2)[ax], z+.32), ((.08, w*LW, .62), (3.0, .08, .62))[ax]) for ax in (0, 1) for sg in (-1, 1)]; [mb.box((g.uniform(-.9, .9), (h-.5)*LW + g.uniform(-1.4, 1.4), z+.66), (.30, 2.9, .06), 1, g.uniform(1.2, 1.9)) for _ in range(5)]
    zd = lambda q: float(form(np.array([q]), np.array([1.]))[1][0])
    def spar(p0, p1, r0, r1, mi=1, k=8): e = np.linspace(0, 1, 9)[:, None]; mb.tube(np.array(p0)*(1-e) + np.array(p1)*e, r0 + (r1-r0)*e[:, 0], k, mi)
    if s1 > .9:                                                              # bow: stem, anchors, windlass, foremast with crow's nest and shrouds
        y = (.74-.5)*LW; z = zd(.74); spar((0, y, z-3.5), (.25, y-.3, z+8.6), .19, .13); spar((-2.6, y-.1, z+5.6), (2.7, y-.4, z+5.2), .09, .06); mb.lathe([(.12, -.05), (.52, 0), (.56, .75), (.52, .77), (.48, .05)], 14, 0, (.2, y-.25, z+6.4)); spar((.1, y+.2, z+.9), (1.3, y-6.0, z+3.2), .12, .08)
        for sg in (1, -1):
            for e in (-1.2, -.4, .5): b = pt(np.array([.74+e/LW]), np.array([1.]), sg)[0]; spar(b, (.2, y-.25, z+6.2), .018, .014, 0, 4)
            for h in np.arange(.8, 5.4, .42): a_, b_ = [np.array(pt(np.array([.74+e/LW]), np.array([1.]), sg)[0])*(1-h/6.3) + np.array((.2, y-.25, z+6.2))*(h/6.3) for e in (-1.2, .5)]; spar(a_, b_, .010, .010, 1, 4) if g.random() < .75 else None
        y = (.90-.5)*LW; z = zd(.9); mb.tube(np.array([(-.9, y, z+.55), (.9, y, z+.55)]), .22, 12); [mb.lathe([(.34, -.06), (.34, .06)], 14, 0, (0, 0, 0)) for _ in ()]; [mb.box((sg*.95, y, z+.35), (.16, .55, .8)) for sg in (1, -1)]
        for sg in (1, -1): b = pt(np.array([.95]), np.array([.72]), sg)[0] + [sg*.16, 0, 0]; mb.tube(np.array([b + [0, 0, .5], b - [0, 0, .9]]), .07, 6); e = np.linspace(-1, 1, 9); mb.tube(np.stack([b[0] + 0*e + sg*.03, b[1] + e*.55, b[2]-.9 + .30*e**2], 1), .07*(1.2-np.abs(e)*.7), 6); e = np.linspace(0, 1, 40)[:, None]; ch = (b + [0, 0, .5])*(1-e) + np.array([sg*(b[0]*sg+1.5), b[1]+3, -.1])*e; ch[:, 2] = np.maximum(b[2] + .5 - 7*e[:, 0], -.05); [mb.box(ch[i], (.05 if i % 2 else .13, .12, .05), 0, .4) for i in range(40)]
    if s0 < .1:                                                              # stern: deckhouse frame, funnel fallen, engine, boiler seen from the break, screw and rudder
        y0, y1 = (.10-.5)*LW, (.27-.5)*LW; z = zd(.2); w = 2.1; hh = 2.25
        for y in np.linspace(y0, y1, 6): [mb.box((sg*w, y, z+hh/2), (.09, .09, hh)) for sg in (1, -1)]; mb.box((0, y, z+hh), (2*w+.1, .10, .12))
        for sg in (1, -1):
            mb.box((sg*w, (y0+y1)/2, z+hh), (.10, y1-y0, .12)); [mb.box((sg*w, y, z+.45), (.04, 1.15, .9)) for y in np.linspace(y0+.68, y1-.68, 5) if g.random() < .8]
            for y in np.linspace(y0+.68, y1-.68, 5):
                if g.random() < .6: a = np.linspace(0, TAU, 17); mb.tube(np.stack([0*a + sg*(w+.02), y+.24*np.cos(a), z+1.35+.24*np.sin(a)], 1), .035, 5, 3); mb.box((sg*w, y+.45, z+1.4), (.04, .22, 1.0))
        for x in np.arange(-w, w, .2): s_ = g.random(); mb.box((x+.1, (y0+y1)/2 - (1-s_)*1.5, z+hh+.08), (.18, (y1-y0)*(.25+.75*s_), .05), 1) if g.random() < .7 else None
        e = np.linspace(0, 1, 9); mb.tube(np.stack([.9+3.0*e, (.31-.5)*LW + 1.0*e, z+.7 - .9*e**2], 1), .62 - .0*e, 18, 0, False); mb.tube(np.stack([.9+3.0*e, (.31-.5)*LW + 1.0*e, z+.7 - .9*e**2], 1), .56 - .0*e, 18, 0, False)
        yb = (.36-.5)*LW; a = np.linspace(0, TAU, 33); 
        for r_, y_ in ((1.55, 0),): e = np.linspace(-1.7, 1.7, 9); mb.grid(np.stack([np.stack([r_*np.cos(a), 0*a + yb + q, 2.0 + r_*np.sin(a)], 1) for q in e]), 0); [mb.grid(np.stack([np.stack([k*r_*np.cos(a), 0*a + yb + q*(1+.03*(1-k)), 2.0 + k*r_*np.sin(a)], 1) for k in (0.01, .5, 1)]), 0, flip=q > 0) for q in (-1.7, 1.7)]; [mb.tube(np.stack([(r_+.02)*np.cos(a), 0*a + yb + q, 2.0+(r_+.02)*np.sin(a)], 1), .05, 5) for q in (-1.6, -.55, .55, 1.6)]
        for x, zz in ((-.75, 1.35), (.75, 1.35), (0, 1.15)): mb.tube(np.array([(x, yb+1.72, zz), (x, yb+1.92, zz)]), .42, 16); mb.tube(np.array([(x, yb+1.9, zz), (x, yb+1.97, zz)]), .30, 14, 3)
        [mb.tube(np.array([(x, yb+1.70, zz), (x, yb+1.78, zz)]), .055, 6) for x in np.arange(-1.05, 1.06, .21) for zz in np.arange(2.1, 3.2, .21) if x*x + (zz-2.0)**2 < 1.75]
        ye = (.22-.5)*LW; [mb.lathe([(0, 1.5), (r_, 1.5), (r_, 3.0), (r_+.08, 3.02), (r_+.08, 3.12), (0, 3.14)], 16, 0, (0, ye + q, 0)) for q, r_ in ((-1.5, .34), (-.4, .48), (.95, .66))]; [mb.box((sg*.45, ye+q, .9), (.12, .14, 1.4)) for sg in (1, -1) for q in (-1.9, -.9, .3, 1.5)]; mb.tube(np.array([(0, ye-6.0, .75), (0, ye+2.2, .75)]), .13, 8, 3)
        ys = -.5*LW - .35; zz = 1.25; mb.tube(np.array([(0, ys-.35, zz), (0, ys+.5, zz)]), [.10, .26], 10, 3)
        for k in range(4): a0 = k*TAU/4 + .4; u = np.linspace(.1, 1.05, 7)[:, None]; v = np.linspace(-1, 1, 5)[None]; wv = .36*np.sin(np.clip(u, 0, 1)*2.9)**.7; an = a0 + v*wv/np.maximum(u, .25)*.8; q = np.stack([u*np.cos(an), 0*an + ys + .25*v*wv, zz + u*np.sin(an)], -1); mb.grid(q, 3); mb.grid(q + [0, -.03, 0], 3, flip=True)
        mb.box((0, ys-.95, 1.7), (.12, .95, 2.9)); mb.tube(np.array([(0, ys-.5, .2), (0, ys-.5, 4.6)]), .09, 8); zz = zd(.03); a = np.linspace(0, TAU, 25); mb.tube(np.stack([.55*np.cos(a), 0*a + (.055-.5)*LW, zz+1.0+.55*np.sin(a)], 1), .035, 6, 1); [mb.beam((0, (.055-.5)*LW, zz+1.0), (.72*math.cos(k*TAU/8), (.055-.5)*LW, zz+1.0+.72*math.sin(k*TAU/8)), .035, None, 1) for k in range(8)]; mb.box((0, (.05-.5)*LW, zz+.5), (.18, .25, 1.0), 1)
    Vh = np.concatenate(mb.v); k = len(Vh)
    for _ in range(230):                                                     # sponges and weed tufts that live on her
        v = Vh[g.integers(k)]
        if v[2] < .8: continue
        r_ = g.uniform(.05, .20)*(1 + (g.random() < .08)); blob(mb, v + [0, 0, .02], (r_, r_, r_*g.uniform(.5, 1.3)), g, 2, (7, 5), .5)
    m0 = sum(map(len, mb.v)); o = mb.ob("au_"+name, c, [M["iron"], M["wood"], M["sponge"], M["brass"]]); t = np.zeros(m0, np.float32); t[k:] = np.repeat(g.integers(0, 6, (m0-k)//40 + 1)/5.*.999, 40)[:m0-k]; o.data.attributes.new("tint", "FLOAT", "POINT").data.foreach_set("value", t); print(name, "tris", tris(o.data)); return c
def debris(M, g):
    c = coll("dv_debris"); c.use_fake_user = True; mb = MB()
    for _ in range(26): a, r_ = g.uniform(0, TAU), 7*g.random()**.6; x, y = r_*math.cos(a), r_*math.sin(a); k = g.random(); MM = Matrix.Translation((x, y, g.uniform(-.05, .15))) @ Matrix.Rotation(g.uniform(0, 6), 4, "Z") @ Matrix.Rotation(g.normal(0, .35), 4, "X"); mb.box((0, 0, 0), (g.uniform(.5, 1.6), g.uniform(.6, 2.2), .05) if k < .45 else (.16, g.uniform(1, 3), .06), 0 if k < .45 else 1, 0, MM)
    for _ in range(9): a, r_ = g.uniform(0, TAU), 6*g.random()**.6; e = np.linspace(0, 1, 7); p = np.array([r_*math.cos(a), r_*math.sin(a), .22]); d = np.array([math.cos(a*3), math.sin(a*3), .1]); mb.tube(p + d*(e*.85)[:, None], .27*(1 - 1.0*(e-.5)**2), 14, 1); [mb.tube(p + d*(np.array([q, q+.05])*.85)[:, None], .27*(1-(q-.5)**2)+.012, 14, 0) for q in (.08, .3, .65, .87)]
    for _ in range(26): a, r_ = g.uniform(0, TAU), 6.5*g.random()**.6; x, y = r_*math.cos(a), r_*math.sin(a); mb.lathe([(0, 0), (.13, .01), (.17, .035), (.165, .045), (.12, .02), (0, .015)], 14, 2, (x, y, .02)) if g.random() < .45 else mb.lathe([(0, 0), (.045, 0), (.05, .02), (.05, .17), (.018, .23), (.018, .30), (0, .30)], 9, 3, (x, y, .0))
    for q in ((1.5, -1, .3), (-2.4, 2.0, .2)): e = np.linspace(0, 1, 5); mb.tube(np.array(q) + np.array([.9, .4, .12])*(e*2)[:, None], [.20, .17, .15, .13, .16], 12, 0)
    mb.ob("au_dv_debris", c, [M["iron"], M["wood"], M["pale"], M["brass"]]); return c
def diver(M):
    """prone swimmer facing +Y. body, two kicking legs as own objects, lamp with beam"""
    out = []; e2 = lambda mb, X, r, mi, k=12, fx=1.0: mb.tube(X, r, k, mi)
    for i in range(3):
        c = coll(f"dv_diver{i}"); c.use_fake_user = True; mb = MB(); e2(mb, np.array([(0, -.10, 0), (0, .02, .005), (0, .18, .01), (0, .34, .02), (0, .46, .02), (0, .54, .03), (0, .60, .045)]), [.145, .150, .145, .165, .17, .12, .065], 0, 14); th, pz = np.meshgrid(np.linspace(0, TAU, 17), np.linspace(.02, np.pi-.02, 11)); mb.grid(np.array([0, .725, .075]) + np.stack([.095*np.sin(pz)*np.cos(th), .118*np.cos(pz), .115*np.sin(pz)*np.sin(th)], -1), 0); mb.box((0, .80, .045), (.165, .10, .085), 4); mb.box((0, .838, .045), (.145, .03, .065), 5); mb.tube(np.array([(-.04, .80, -.03), (.04, .80, -.03)]), .035, 8, 5)
        e2(mb, np.array([(0, .08, .015), (0, .20, .02), (0, .44, .03), (0, .50, .03)]), [.165, .172, .190, .15], 1, 14); mb.tube(np.array([(0, -.06, .245), (0, -.04, .25), (0, .46, .26), (0, .52, .262), (0, .57, .263)]), [.05, .092, .092, .07, .03], 14, 2); mb.tube(np.array([(0, .57, .265), (0, .62, .265)]), .035, 8, 5); a = np.linspace(0, 1, 9)[:, None]; mb.tube(np.array([0, .60, .26])*(1-a) + np.array([.05, .80, -.03])*a + np.stack([.17*np.sin(a[:, 0]*np.pi), 0*a[:, 0], .05*np.sin(a[:, 0]*np.pi)], 1), .013, 6, 5)
        la, ra = ([(-.17, .44, .02), (-.27, .62, -.08), (-.16, .90, -.10)], [(.17, .44, .02), (.33, .36, -.06), (.30, .14, -.12)]) if i != 1 else ([(-.17, .44, .02), (-.27, .60, -.10), (-.10, .82, -.05)], [(.17, .44, .02), (.27, .60, -.10), (.10, .82, -.05)])
        for A in (la, ra): A = np.array(A); u = np.linspace(0, 1, 9)[:, None]; X = np.where(u < .5, A[0]*(1-2*u) + A[1]*2*u, A[1]*(2-2*u) + A[2]*(2*u-1)); mb.tube(X, [.068, .062, .055, .05, .052, .048, .042, .036, .03], 9, 0); blob(mb, A[2] + (A[2]-A[1])*.18, (.045, .055, .035), np.random.default_rng(1), 5, (8, 6), .1)
        if i == 1: mb.box((0, .88, -.05), (.20, .10, .14), 5); mb.tube(np.array([(0, .92, -.05), (0, 1.0, -.05)]), .055, 12, 5)
        lp = np.array([-.16, 1.0, -.10]) if i != 1 else np.array([.28, .92, .06]); mb.tube(np.array([lp - [0, .12, 0], lp + [0, .05, 0]]), .035, 10, 5); mb.tube(np.array([lp + [0, .05, 0], lp + [0, .056, 0]]), .032, 10, 6); mb.ob(f"au_diver{i}_body", c, [M["suit"], M["bcd"], M["tank"], M["fin"], M["suit"], M["urchin"], M["lamp"]])
        for sg in (1, -1):
            lg = MB(); lg.tube(np.array([(0, .04, 0), (0, -.12, -.005), (0, -.40, -.02), (0, -.46, -.03), (0, -.62, -.01), (0, -.86, .03), (0, -.94, .02)]), [.082, .085, .062, .060, .058, .040, .036], 10, 0); u = np.linspace(0, 1, 8)[:, None]; v = np.linspace(-1, 1, 6)[None]; q = np.stack([v*(.055+.06*u), -.90 - .62*u + 0*v, .0 - .10*u**1.5 + .012*np.cos(v*np.pi)], -1); lg.grid(q, 1); lg.grid(q - [0, 0, .012], 1, flip=True); o = lg.ob(f"au_diver{i}_leg{sg}", c, [M["suit"], M["fin"]]); o.location = (sg*.085, -.10, 0); d = o.driver_add("rotation_euler", 0).driver; d.expression = f"0.05{'+' if sg > 0 else '-'}0.30*sin(frame*{TAU/50:.7f}+{i*1.3:.2f})"
        L_ = bpy.data.lights.new(f"au_diver{i}_spot", "SPOT"); L_.energy = 900; L_.spot_size = .62; L_.spot_blend = .6; L_.shadow_soft_size = .03; L_.color = (1, .92, .76); s = bpy.data.objects.new(f"au_diver{i}_spot", L_); s.location = lp + [0, .08, 0]; s.rotation_euler = (math.radians(90-14), 0, 0); c.objects.link(s)
        bm = MB(); u = np.linspace(0, 1, 12); a = np.linspace(0, TAU, 25); bm.grid(np.stack([np.stack([(.04 + 1.45*q)*np.cos(a), 0*a + 6*q, (.04+1.45*q)*np.sin(a) - 1.45*q], 1) for q in u]) + lp + [0, .06, 0]); o = bm.ob(f"au_diver{i}_beam", c, [M["beam"]]); o.data.attributes.new("tint", "FLOAT", "POINT").data.foreach_set("value", np.repeat(1-u, 25).astype(np.float32)); o.visible_shadow = False
        g = np.random.default_rng(i); bb = MB()
        for k in range(110): z = 9*g.random(); r_ = (.012 + .035*g.random()**2)*(1 + z*.12); blob(bb, (g.normal(0, .05+.05*z), .80 + g.normal(0, .05+.05*z), .1 + z), (r_*1.25, r_*1.25, r_), g, 0, (8, 5), .15)
        o = bb.ob(f"au_diver{i}_bub", c, [M["bubble"]]); o.visible_shadow = False; d = o.driver_add("location", 2).driver; d.expression = f"0.55*((frame+{i*17})%30)/30.0"; out.append(c)
    return out
def jelly(M=None, N=40):
    """jelly blubber, second version: smooth bell with ribs, eight long arms edged with fine frills, a veil of thin threads"""
    n = mat("au_jelly2"); p = n.attrc("rest"); k = n.attr("part"); r = n.v("LENGTH", n.v("MULTIPLY", p, (1, 1, 0))); a = n.noise(p, 16, 4, .6); lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .30; rim = lw.outputs[1]; ang = n.m("ARCTAN2", n.sep(p)[1], n.sep(p)[0]); rib = n.mul(n.ss(n.m("COSINE", n.mul(ang, 32)), .55, 1), n.ss(r, .12, .42)); col = n.mix(n.ss(r, .08, .5), (.92, .55, .30), (.52, .66, .90)); col = n.mix(n.mul(rib, .55), col, (.98, .86, .70)); col = n.mix(n.mul(n.rnd(), .55), col, (.96, .46, .40)); col = n.mix(k, col, n.mix(a, (.98, .78, .60), (.80, .50, .62)))
    e = n.bsdf(col, .22, emit=col, estr=n.add(.06, n.mul(rim, .42)), spec=.5); tl = n.shader("BsdfTranslucent", Color=col); n.out(n.mixs(n.add(n.add(.16, n.mul(rim, .62)), n.mul(n.add(k, rib), .22)), n.shader("BsdfTransparent", Color=(.90, .96, .99)), n.mixs(.5, e, tl))); m = bpy.data.materials["au_jelly2"]
    def one(c, i, t):
        s = (1 - math.cos(TAU*t**.7))/2; mb = MB(); th = np.linspace(0, TAU, 65); ph = np.linspace(.02, 1, 20); R0 = .5*(1 - .25*s); hh = .32*(1 + .30*s); mk = []
        for k_, dz, fl in ((1, 0, False), (.90, -.018, True)): rr = R0*np.sin(ph*1.74)**.82*k_; zz = hh*np.cos(ph*1.74)*k_ + dz; lob = 1 + .045*np.cos(th*16)[None]*ph[:, None]**7; zl = -.030*np.maximum(np.cos(th*16), 0)[None]*ph[:, None]**9; mb.grid(np.stack([rr[:, None]*np.cos(th)[None]*lob, rr[:, None]*np.sin(th)[None]*lob, zz[:, None] + zl], -1), flip=fl)
        mk.append(sum(map(len, mb.v)))
        for k_ in range(8):
            q = TAU*k_/8 + .2; L = np.linspace(0, 1, 30); LL = .95 + .35*math.sin(k_*2.3); w_ = np.sin(TAU*(t - L*.8) + k_*.7); rad = .12*(1-.45*L) + .10*w_*L + .05*s*L; tw = q + .55*L*math.sin(k_) + .12*np.cos(TAU*(t - L*.6) + k_)*L; C = np.stack([rad*np.cos(tw), rad*np.sin(tw), .08 - LL*L*(1 + .08*s)], 1); mb.tube(C, .020*(1-L)**.7 + .003, 6); od = np.stack([np.cos(tw), np.sin(tw), 0*L], 1); sd = np.stack([-np.sin(tw), np.cos(tw), 0*L], 1)
            for d_, o_ in ((od, 0.), (sd, 2.), (-sd, 4.)): wf = .062*(1-L)**.5*(.6+.4*np.sin(L*8+k_)) + .004; fr = np.sin(L*58 + o_ + k_)*.020*(1-.5*L); up = np.cross(d_, [0, 0, 1.0]); mb.grid(np.stack([C, C + d_*(wf*.55)[:, None] + up*(fr*.5)[:, None], C + d_*wf[:, None] + up*fr[:, None] + np.c_[0*L, 0*L, .012*np.cos(L*58+o_)]], 1))
        for k_ in range(32): q = TAU*k_/32; L = np.linspace(0, 1, 9); re = R0*.97; l = .28 + .22*abs(math.sin(k_*5.1)); w_ = np.sin(TAU*(t - L*.7) + k_)*.035*L; mb.tube(np.stack([(re + w_)*np.cos(q), (re + w_)*np.sin(q), hh*math.cos(1.74) - l*L], 1), .0030*(1-L)+.0008, 3, 0, False)
        o = mb.ob(f"jelly_{i:02d}", c, [m]); v = np.concatenate(mb.v); o.data.attributes.new("rest", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.astype(np.float32).ravel()); pr = np.zeros(len(v), np.float32); pr[mk[0]:] = 1; o.data.attributes.new("part", "FLOAT", "POINT").data.foreach_set("value", pr); o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), bool))
    return poses("pose_jelly2", N, one)
def make():
    bpy.ops.wm.read_factory_settings(use_empty=True); M = mats(); g = np.random.default_rng(17); C = []
    C.append(fish("scad", M, "scad", (.012, .055, .075, .082, .07, .045, .014, .012), (.012, .05, .072, .08, .07, .045, .014, .012), (.01, .035, .046, .048, .042, .028, .010, .006)))
    C.append(fish("mado", M, "mado", (.012, .09, .15, .165, .14, .08, .035, .03), (.012, .08, .13, .15, .13, .08, .035, .03), (.01, .04, .055, .055, .048, .03, .014, .008), .08, tail=.17, fork=.75))
    C.append(fish("groper", M, "groper", (.03, .11, .155, .165, .15, .10, .06, .055), (.03, .10, .14, .15, .14, .10, .06, .055), (.02, .065, .085, .088, .078, .05, .025, .014), .06, tail=.15, fork=.95, dors=(.26, .76, .38)))
    C.append(fish("snapper", M, "snapper", (.02, .12, .18, .175, .14, .085, .035, .03), (.015, .07, .11, .125, .115, .075, .035, .03), (.01, .05, .065, .065, .055, .034, .014, .008), .07, tail=.19, fork=.5))
    C.append(fish("shark", M, "shark", (.012, .055, .078, .088, .085, .06, .035, .022, .018), (.008, .050, .070, .078, .070, .050, .032, .022, .018), (.012, .058, .074, .076, .064, .045, .028, .016, .010), .13, 24, .35, .13, (.44, .53, .95), (.64, .70, .42), .17, extra=dict(span=(.17, .06), up=.12, fins=[(np.c_[np.zeros(5), .5-np.linspace(.62, .69, 5), np.full(5, .042)], np.c_[np.zeros(5), .5-np.linspace(.68, .72, 5), np.linspace(.085, .055, 5)])]), seg=26, eye=.007))
    C.append(fish("dolphin", M, "dolphin", (.014, .020, .062, .085, .095, .085, .055, .028, .016), (.012, .016, .050, .075, .080, .070, .045, .025, .014), (.012, .018, .060, .082, .086, .074, .044, .020, .012), .09, 24, .55, .10, (.42, .56, .85), (.6, .7, 0), .15, vert=True, seg=26, eye=.008, extra=dict(span=(.12, .12))))
    C += [turtle(M), ray(M), *kelp(M), reefs(M), half("dv_bow", .56, 1.0, .56, M, g), half("dv_stern", 0.0, .44, .44, M, g), debris(M, g), *diver(M), jelly()]
    for c in C: print(c.name, "tris", sum(tris(o.data) for o in c.objects if o.type == "MESH"), len(c.objects))
    bpy.data.orphans_purge(do_recursive=True) if hasattr(bpy.data, "orphans_purge") else None; bpy.ops.wm.save_as_mainfile(filepath=P("countries/au/assets/dive.blend"), compress=True)
# ------------------------------------------------------------------ placing
def place(G, CUT, MAIN, coarse=False):
    names = ["dv_scad", "dv_mado", "dv_groper", "dv_snapper", "dv_shark", "dv_dolphin", "dv_turtle", "dv_ray", "dv_kelp", "dv_weed", "dv_reef", "dv_bow", "dv_stern", "dv_debris", "dv_diver0", "dv_diver1", "dv_diver2", "pose_jelly2"]; A, _ = append("countries/au/assets/dive.blend", names)
    for c in A.values(): c.use_fake_user = True
    import a3lib; g = np.random.default_rng(44); f = frames(); w = TAU*(f-1)/1800; c = np.load(P("countries/au/assets/cam.npy")); path = c[(c[:, 0] >= 1181) & (c[:, 0] <= 1193), 1:4]
    fr = lambda sd: (np.array([sd*math.sin(H), math.cos(H)]), np.array([-sd*math.cos(H), math.sin(H)])); XY = lambda sd, r, d: fr(sd)[0]*np.asarray(r)[..., None] + fr(sd)[1]*np.asarray(d)[..., None]; Zb = lambda q: np.asarray(G.height(q[..., 0].ravel(), q[..., 1].ravel())).reshape(q.shape[:-1]); yw = lambda sd, a: -sd*H + a          # yaw of a thing whose local +Y should run along the face
    def field(nm, src, sd, n, r, d, ok, s, k, dz=0., dmin=1.0, tilt=0.):
        out = []
        for _ in range(n*30):
            q = (g.uniform(*r), g.uniform(*d))
            if ok(*q) and all((q[0]-o[0])**2 + (q[1]-o[1])**2 > dmin**2 for o in out): out.append(q)
            if len(out) >= n: break
        out = np.array(out); xy = XY(sd, out[:, 0], out[:, 1]); yw_, sc_, kd_ = g.uniform(0, TAU, len(out)), g.uniform(*s, len(out)), g.integers(0, k, len(out)); sc_ = np.minimum(sc_, np.maximum(-Zb(xy) - 1.4, .8)/np.array([13, 11, 9.5, 12, 8, 6.5])[kd_]) if "kelp" in nm else sc_; a3lib.scatter(nm, CUT, src, np.c_[xy, Zb(xy) + dz], yw_, sc_, kd_, None if not tilt else g.normal(0, tilt, (len(out), 2))); print("DIVE", nm, len(out))
    free = lambda m: lambda r, d: abs(r - (700.5 + .42*max(d, 0)*.62)) > m if d < 26 else True   # the lane of the camera
    field("au_dv_reefs_out", A["dv_reef"], 1, 70, (664, 748), (.9, 34), lambda r, d: free(3.6)(r, d) or d < 0, (.5, 1.25), 6, -.35, 2.7, .12); field("au_dv_reefs_in", A["dv_reef"], -1, 95, (742, 888), (.9, 32), lambda r, d: g.random() < (.9 if r < 790 else .5), (.5, 1.5), 6, -.4, 3.2, .12)
    kd = lambda r, d: Zb(XY(1, np.array(r), np.array(d))) < -6.0; ki = lambda r, d: Zb(XY(-1, np.array(r), np.array(d))) < -6.5
    field("au_dv_kelp_out", A["dv_kelp"], 1, 95, (672, 742), (1.6, 36), lambda r, d: free(5.2)(r, d) and kd(r, d), (.62, .95), 3, -.1, 1.5); field("au_dv_kelp_in", A["dv_kelp"], -1, 120, (752, 880), (3.0, 34), lambda r, d: ki(r, d) and (wd.fbm(np.array([r/13.]), np.array([d/13.]), 3, 5)[0] > .02), (.7, 1.45), 6, -.1, 1.7)
    field("au_dv_weed_out", A["dv_weed"], 1, 260, (660, 745), (.6, 36), lambda r, d: d > 0, (.7, 1.5), 4, -.05, .8); field("au_dv_weed_in", A["dv_weed"], -1, 330, (736, 885), (.6, 30), lambda r, d: True, (.7, 1.7), 4, -.05, .8)
    # wreck: camera flies out through the gap between the halves; a second hull of the same class lies at the entry face
    def ship(nm, src, sd, r, d, z, yaw, rx=0., ry=0., s=1.): q = XY(sd, np.array(r), np.array(d)); return inst(nm, A[src], CUT, (*q, z), (rx, ry, yw(sd, yaw)), s)
    b = lambda sd, r, d: float(Zb(XY(sd, np.array(r), np.array(d)))); bow = b(1, 712, 6.5)
    ship("au_wreck_bow", "dv_bow", 1, 701.8, 6.6, bow - 1.0, -.06, .16, .16, .92); ship("au_wreck_stern", "dv_stern", 1, 702.2, 7.2, b(1, 690, 6.) - 2.3, .05, -.40, -.20, .80); ship("au_dv_debris_o", "dv_debris", 1, 701, 7, b(1, 701, 7) - .1, .5, .20)
    for k_, (r_, d_, z_, e_) in enumerate(((708, 3.0, bow + 6.5, 2600), (694, 3.2, b(1, 690, 6.) + 7.5, 1500))): l_ = bpy.data.lights.new(f"au_dv_flood{k_}", "POINT"); l_.energy, l_.color, l_.shadow_soft_size = e_, (.80, 1., .92), .8; o_ = bpy.data.objects.new(l_.name, l_); CUT.objects.link(o_); q_ = XY(1, np.array(float(r_)), np.array(d_)); o_.location = (*q_, z_); o_.visible_camera = False          # work lights over the wreck
    zi = b(-1, 805, 9); ship("au_wreck2_bow", "dv_bow", -1, 807, 9.5, zi - .7, .10, .03, -.22, 1.12); ship("au_wreck2_stern", "dv_stern", -1, 797, 10.5, zi - .3, -.14, .10, .28, 1.12); ship("au_dv_debris_i", "dv_debris", -1, 801, 6.5, b(-1, 801, 6.5) - .1, 0., 0, 0, 1.2)
    # creatures: closed paths in face coordinates (r along the face, d inwards, z)
    def loop(sd, r0, d0, z0, a, b_, dz, k, ph): t = k*w + ph; return np.concatenate([XY(sd, r0 + a*np.cos(t), d0 + b_*np.sin(t)), (z0 + dz*np.sin(2*t + ph))[:, None]], 1)
    def part(pos, m=2.6):
        """the shoal opens for the camera"""
        k = np.exp(-((f - 1187)/26.)**2); i = np.where(k > .02)[0]
        for q in path: d = pos[:, i] - q; L = np.linalg.norm(d, axis=-1, keepdims=True); pos[:, i] += d/np.maximum(L, .05)*np.maximum(m*k[i][None, :, None] - L, 0)
        return pos
    def school(nm, src, N, sd, r0, d0, z0, a, b_, dz, laps, sg, size, poses_, beat, seed, spread_=(1, 1, 1), cl=False):
        q = np.random.default_rng(seed); lag = q.normal(0, .16, N)*sg; off = q.normal(0, 1, (N, 3))*spread_; pos = np.stack([loop(sd, r0, d0, z0, a, b_, dz, laps*sg, seed + lag[i]) + off[i]*(1 + .25*np.sin(w*q.integers(2, 6) + q.uniform(0, 6)))[:, None] for i in range(N)])
        zb = Zb(pos[:, ::20, :2]); lo = np.repeat(zb, 20, 1)[:, :NS] + .7; lo = np.stack([np.convolve(np.pad(l, 15, "edge"), np.ones(31)/31, "valid") for l in lo]); pos[..., 2] = np.clip(pos[..., 2], lo, np.maximum(lo, -.7)); al, inw = fr(sd); dd = pos[..., :2] @ inw; pos[..., :2] += np.maximum(.8 - dd, 0)[..., None]*inw
        if cl: pos = part(pos)
        v = np.gradient(pos, axis=1); pt_ = np.arctan2(v[..., 2], np.hypot(v[..., 0], v[..., 1])); sp = np.linalg.norm(v, axis=-1).mean()/STEP*30; print("SCHOOL", nm, N, "m/s", round(float(sp), 2)); cyc = np.round(beat*60)*poses_; return herd(nm, A[src], CUT, pos, heading(pos), cyc*(f-1)[None]/1800 + q.uniform(0, poses_, (N, 1)), 0, poses_, q.uniform(.8, 1.2, N)*size, np.clip(pt_, -.7, .7))
    n_ = .5 if coarse else 1.
    school("au_sch_scad_o", "dv_scad", int(340*n_), 1, 703, 12, -8.5, 15, 8, 1.6, 7, 1, .42, 12, 2.4, 1, (2.0, 2.0, 1.1), True); school("au_sch_mado_o", "dv_mado", int(130*n_), 1, 690, 9, -10, 7, 5, .8, 4, -1, .30, 12, 1.8, 2, (1.6, 1.6, 1.0), True); school("au_sch_scad2_o", "dv_scad", int(260*n_), 1, 722, 15, -9, 14, 9, 2, 6, -1, .38, 12, 2.4, 3, (1.8, 1.8, 1.2), True)
    school("au_snapper_o", "dv_snapper", 22, 1, 708, 8, -13, 12, 5, 1, 4, 1, .75, 12, 1.2, 4, (2.2, 1.6, 1.0), True); school("au_groper_o", "dv_groper", 5, 1, 694, 6, -12.5, 6, 4, 1, 2, 1, 1.05, 12, .7, 5, (1.6, 1.2, .8), True); school("au_shark_o", "dv_shark", 3, 1, 710, 13, -13.5, 15, 8, 1.2, 4, 1, 2.7, 24, .5, 6, (2.5, 1.5, 1.5), True)
    school("au_sch_scad_i", "dv_scad", int(420*n_), -1, 800, 10, -13, 28, 7, 3, 4, 1, .5, 12, 2.2, 7, (2.6, 2.0, 1.8)); school("au_sch_mado_i", "dv_mado", int(200*n_), -1, 768, 8, -9, 12, 5, 1.5, 3, -1, .36, 12, 1.8, 8, (2.4, 1.6, 1.2)); school("au_snapper_i", "dv_snapper", 34, -1, 802, 7, -19, 14, 4, 1.5, 3, 1, .85, 12, 1.1, 9, (3, 1.4, 1.2)); school("au_groper_i", "dv_groper", 8, -1, 780, 6, -13, 10, 4, 1, 1, 1, 1.2, 12, .7, 10, (2, 1.2, 1)); school("au_shark_i", "dv_shark", 6, -1, 815, 11, -17, 26, 7, 2, 2, -1, 2.9, 24, .5, 11, (3, 1.5, 2.0)); school("au_dolphin_i", "dv_dolphin", 5, -1, 830, 10, -5.5, 34, 7, 2.2, 5, 1, 2.6, 24, 1.0, 12, (2.2, 1.6, 1.0))
    def lone(nm, src, sd, r, d, z, sz, N, beat, v, hd, f0, seed):
        """one animal that crosses the point (r, d, z) at frame f0 on a wide closed loop"""
        t = TAU*(f - f0)/1800; k = max(1, round(v*60/(TAU*9))); a = v*60/(TAU*k); al, inw = fr(sd); u = al*math.cos(hd) + inw*math.sin(hd); q = np.array([-u[1], u[0]]); q = q if q @ inw > 0 else -q; p0 = XY(sd, np.array(r), np.array(d)); xy = p0 + u*(a*np.sin(k*t))[:, None] + q*(a*(1-np.cos(k*t))*.8)[:, None]; pos = np.c_[xy, z + .8*np.sin(t*2)][None]; h = heading(pos); return herd(nm, A[src], CUT, pos, h, np.round(beat*60)*N*(f-1)[None]/1800, 0, N, sz, .10*np.cos(t*2)[None], np.clip(-np.gradient(h, axis=1)*14, -.5, .5))
    lone("au_turtle_o", "dv_turtle", 1, 709.5, 9.5, -7.4, 1.25, 24, .5, .75, .5, 1186, 1); lone("au_ray_o", "dv_ray", 1, 695.0, 8.0, -9.8, 1.15, 24, .5, 1.0, 2.4, 1186, 2); lone("au_turtle_i", "dv_turtle", -1, 772, 5, -6.5, 1.3, 24, .5, .75, .2, 1052, 3); lone("au_ray_i", "dv_ray", -1, 792, 6, -11, 1.4, 24, .5, 1.1, 2.8, 1050, 4); lone("au_ray2_i", "dv_ray", -1, 760, 5, -7.5, 1.1, 24, .5, 1.0, .3, 1060, 5)
    def dv(nm, i, sd, r, d, z, yaw, rx, f0=0): q = XY(sd, np.array(r), np.array(d)); e = inst(nm, A[f"dv_diver{i}"], CUT, (*q, z), (rx, 0, yw(sd, yaw)), 1.12); dr = e.driver_add("location", 2).driver; dr.expression = f"{z}+0.12*sin(frame*0.0314159+{r % 7:.1f})"; return e
    dv("au_diver_a", 0, 1, 711.6, 11.5, -10.2, .9 + math.pi*.5, -.35); dv("au_diver_b", 2, 1, 692.6, 9.0, -9.6, -1.2, -.35); dv("au_diver_c", 1, 1, 706.8, 3.2, -8.4, 2.2, -.45); dv("au_diver_d", 0, -1, 796, 3.6, -14.5, -.7, -.4); dv("au_diver_e", 2, -1, 811, 7.6, -12.0, 1.1, -.55); dv("au_diver_f", 1, -1, 803, 2.6, -10.5, .2, -.6); return A
if __name__ == "__main__" and "dive.py" in " ".join(sys.argv): make()
