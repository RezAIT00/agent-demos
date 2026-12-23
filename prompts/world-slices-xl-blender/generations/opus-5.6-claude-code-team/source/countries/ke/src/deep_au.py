"""Australia's rooms in the deep rock: opal mine with shaft and lift, drowned limestone cave with divers, bed of giant marsupials, sea reptiles turned to opal, show cave, gold reef, sea grotto"""
from deep import *
OPAL = [(0, (.10, .32, .62)), (.22, (.05, .62, .52)), (.42, (.25, .75, .22)), (.60, (.95, .55, .08)), (.78, (.90, .14, .10)), (1, (.55, .16, .72))]
def opal(name="deep_opal", sc=1.3, potch=.45, e=.30):
    """play of colour that shifts with the angle, set in milky potch"""
    n = mat(name); p = n.obj(); v = n.vor(n.v("ADD", p, n.scale(n.noise(p, .7*sc, 3, color=True), 1.1/sc)), sc, out="Color"); a, b, _ = n.sep(v); lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; ph = n.m("FRACT", n.add(n.mul(a, 1.7), n.mul(lw.outputs[1], 1.6))); c = n.ramp(ph, OPAL); k = n.ss(n.add(n.noise(p, .30*sc, 4, .6), n.mul(n.sub(b, .5), .35)), potch-.04, potch+.10); c = n.mix(k, (.62, .58, .54), c)
    return n.out(n.bsdf(c, .16, normal=n.bump(n.noise(p, 1.5*sc, 4), .10), spec=.6, coat=.6, emit=c, estr=n.mul(n.mul(k, n.add(.35, n.mul(b, .9))), e)))
def ribbons(sec, c, seed=0, kind="opalclay", n=1500):
    """two or three uneven seams of opal lenses that follow the bed"""
    yield
    g = np.random.default_rng(seed+5); bpy.data.materials.get("deep_opal") or opal(); k = sec.kinds.index(kind); t, b = sec.span[k]; ok = ~np.isnan(t); S, T, B_ = sec.s[ok], t[ok], b[ok]
    if not len(S): return
    th = np.linspace(0, 2*PI, 9)[:-1]; ring = np.stack([np.cos(th), np.sin(th)], 1); V, F, U = [], [], 0; fc = [(0, 1+j, 1+(j+1) % 8) for j in range(8)] + [(1+j, 9+j, 9+(j+1) % 8, 1+(j+1) % 8) for j in range(8)]
    for _ in range(n):
        a = g.uniform(S[0]+3, S[-1]-3); hi, lo = float(np.interp(a, S, T)), float(np.interp(a, S, B_)); q = g.integers(3)
        if hi - lo < 1.6 or nz(a/30, q*5.1, 3, seed+q) < -.12 or any(f(a, .5*(hi+lo)) for f in sec.keep) or lo < sec.bottom(a)[0] + 3: continue
        z = lo + (hi-lo)*((.24, .52, .80)[q] + .09*float(nz(a/14, q*3., 3, seed+9))) + g.normal(0, .22); o = float(sec.surf(a, z)[0]); l, h = g.gamma(2.2, .62)+.5, g.uniform(.22, .62); r_ = 1 + g.normal(0, .14, 8); sl = float(np.interp(a+4, S, lo*0+T) - np.interp(a-4, S, T))/8
        x, y = np.r_[0, ring[:, 0]*l*.72*r_, ring[:, 0]*l*r_], np.r_[0, ring[:, 1]*h*.72*r_, ring[:, 1]*h*r_]; oo = np.r_[.42, np.full(8, .34), np.full(8, -.5)]; V.append(sec.w(a+x, z+y+sl*x, np.minimum(o+oo, -.12))); F += [tuple(i+U for i in f) for f in fc]; U += 17
    if V:
        ob = mesh(f"{sec.cc}_deep_opal_{sec.side}", np.concatenate(V), F, c, [bpy.data.materials["deep_opal"]], None, None, smooth=False); fix_side(ob, sec); print("OPAL", sec.side, len(V))
def fix_side(ob, sec):
    """flat sheets on the wall look outward"""
    me = ob.data; N = np.empty(len(me.polygons)*3, np.float32); me.polygons.foreach_get("normal", N); C = np.empty(len(me.polygons)*3, np.float32); me.polygons.foreach_get("center", C); C, N = C.reshape(-1, 3), N.reshape(-1, 3); a, _, _ = sec.un(C); D = np.stack([np.sin(a/RR), np.cos(a/RR), 0*a], 1) if sec.rim else np.repeat(sec.NR[None], len(C), 0)
    if ((N*D).sum(1)).mean() < 0: me.flip_normals()
def mine(sec, c, nm, a0, z0, ra, rz, D=34., seed=1, sr=None, top=0.):
    """opal field from below: headframe, shaft with a lift cage and lamps, a hall cut along the seam with props, rails, carts and people, smaller drives above"""
    sr = a0 if sr is None else sr; lv = z0 - rz*.55; zt = z0 + rz*.55; dr = [(sr - 40, -62, 30, 5.5), (sr + 44, -94, 34, 6)]; sec.holes.append(cave_hole(a0, z0, ra, rz, seed)); [sec.holes.append(cave_hole(a, z, r1, r2, seed+15+10*i)) for i, (a, z, r1, r2) in enumerate(dr)]
    q = np.arange(top - 3., zt - 4, -2.); sec.pock.append(band(np.stack([np.full(len(q), sr), q, np.full(len(q), 3.6)], 1), 8.5, seed, 2.2)); [sec.pock.append(band(np.stack([np.linspace(sr, a, 30), np.full(30, z), np.full(30, 1.4)], 1), 8., seed, 2.)) for a, z, _, _ in dr]
    sec.keep += [lambda a, z: abs(a-a0) < ra+8 and abs(z-z0) < rz+9, lambda a, z: abs(a-sr) < 9 and z > z0] + [lambda a, z, a1=a, z1=z, r1=r1: abs(a-a1) < r1+6 and abs(z-z1) < 12 for a, z, r1, _ in dr]; yield
    g = np.random.default_rng(seed); W = sec.w; rockmat("deep_mine", (.44, .27, .16), (.70, .58, .45), size=7., band_=.8); bpy.data.materials.get("deep_opal") or opal(); A = cave(sec, f"{sec.cc}_{nm}_wall", c, "deep_mine", a0, z0, ra, rz, D, lambda t: 1.0 + .05*math.sin(t*PI) - .25*t**2, lv, seed); mb = MB(); rooms = [(a0, z0, ra, rz, lv, D)]
    for i, (a, z, r1, r2) in enumerate(dr): cave(sec, f"{sec.cc}_{nm}_drive{i}", c, "deep_mine", a, z, r1, r2, 16, lambda t: 1 - .15*t, z - r2*.6, seed+15+10*i, nt=16, rough=.7, arms=[]); rooms.append((a, z, r1, r2, z - r2*.6, 16.))
    for a, z, r1, r2, fl, dp in rooms:                                                                                        # props and caps, rails, carts, lamps
        for o in (-dp*.24, -dp*.52):
            for x in np.arange(-r1*.74, r1*.75, 6.4):
                ax = a + x + g.normal(0, .3); h = np.interp(abs(x)/r1, [0, .75], [r2*1.40, r2*1.05]); mb.tube(W(ax, [fl-.3, fl+h], o), .22 if r1 > 40 else .16, 7, 0); mb.beam(W(ax-2.4, fl+h, o), W(ax+2.4, fl+h, o), .42, .40, 0)
        o = -dp*.36; [mb.tube(W([a-r1*.8, a+r1*.8], fl+.22, o+s_), .06, 5, 1) for s_ in (-.55, .55)]; [mb.beam(W(x, fl+.10, o-.9), W(x, fl+.10, o+.9), .26, .14, 0) for x in np.arange(a-r1*.8, a+r1*.8, 1.3)]
        for i in range(int(r1/9)):
            x = a + g.uniform(-.7, .7)*r1; M_ = np.array(sec.M(x, fl+.95, o)); mb.box((0, 0, 0), (2.2, 1.1, 1.3), 3, M=M_); mb.box((0, .62, 0), (2.0, .35, 1.1), 5 if i % 2 else 4, M=M_); [mb.tube(W(x+dx, fl+.38, [o-.62, o+.62]), .27, 9, 1) for dx in (-.65, .65)]
        for x in np.arange(-r1*.72, r1*.73, 7.5): mb.lathe([(0, -.36), (.36, 0), (0, .36)], 8, 2, W(a+x, fl + r2*.98, -dp*.24+.5)); mb.tube(W(a+x, [fl+r2*.98+.3, fl+r2*1.3], -dp*.24+.5), .03, 4, 1)
        for i in range(int(r1/5)): person(sec, f"{sec.cc}_{nm}_p{int(a)}_{i}", "au", ("work", "stand", "walk", "stoop", "talk")[i % 5], i, a + g.uniform(-.7, .7)*r1, fl+.06, -dp*g.uniform(.12, .5), g.uniform(-90, 90), c)
        for i in range(int(r1*.8)): s = g.gamma(2, .35)+.2; x, o_ = a + g.uniform(-.8, .8)*r1, -dp*g.uniform(.05, .7); mb.lathe([(0, -.5*s), (.7*s, -.2*s), (.85*s, .1*s), (.45*s, .5*s), (0, .6*s)], 7, 4 if i % 5 else 5, W(x, fl+.15*s, o_), smooth=False)
        lamp_n = 4 if r1 > 40 else 1; [lamp(c, f"{sec.cc}_{nm}_l{int(a)}_{i}", W(a + r1*(.0 if lamp_n == 1 else -.66+.44*i), fl + r2*1.0, -dp*.26), 8200*(r1*r2/2400 if lamp_n > 1 else .30), (1, .74, .44), .8) for i in range(lamp_n)]
    # seams that run through the back wall of the hall
    U = A[8:-3]; V, F, u0 = [], [], 0; th = np.linspace(0, 2*PI, 9)[:-1]
    for _ in range(900):
        i, j = g.integers(U.shape[0]), g.integers(U.shape[1]); p = U[i, j]; y = (p[1]-z0)/rz; wv = .16*float(nz(p[0]/18, p[2]/18, 3, seed))
        if min(abs(y - .42 - wv), abs(y + .02 - wv), abs(y + .30 - wv)) > .055: continue
        l, h = g.gamma(2, .55)+.4, g.uniform(.2, .5); q = np.stack([np.cos(th)*l, np.sin(th)*h], 1)*(1+g.normal(0, .15, (8, 1))); ce = np.array([a0, p[1], -D*.45]) - p; ce /= np.linalg.norm(ce); tx_ = np.cross([0, 1, 0], ce); tx_ /= np.linalg.norm(tx_); P_ = p + ce*.35 + np.outer(q[:, 0], tx_) + np.outer(q[:, 1], [0, 1, 0]); P0 = p + ce*.62; V.append(W(*np.vstack([P0[None], P_, P_ - ce*1.]).T)); F += [tuple(k+u0 for k in f) for f in [(0, 1+j, 1+(j+1) % 8) for j in range(8)] + [(1+j, 9+j, 9+(j+1) % 8, 1+(j+1) % 8) for j in range(8)]]; u0 += 17
    if V: mesh(f"{sec.cc}_{nm}_seam", np.concatenate(V), F, c, [bpy.data.materials["deep_opal"]], smooth=False)
    # shaft: frame, guides, ladder, ropes, cage with people, counterweight, lamps
    so = -5.; zz = np.arange(top - 2, zt - 1, -6.); [mb.tube(W(sr+dx, [top+1, lv], so+do), .16, 6, 1) for dx in (-3.2, 3.2) for do in (-1.8, 1.8)]; [mb.beam(W(sr-3.2, z, so+do), W(sr+3.2, z, so+do), .30, .30, 0) for z in zz for do in (-1.8, 1.8)]; [mb.beam(W(sr+dx, z, so-1.8), W(sr+dx, z, so+1.8), .30, .30, 0) for z in zz for dx in (-3.2, 0, 3.2)]
    [mb.lathe([(0, -.34), (.34, 0), (0, .34)], 8, 2, W(sr+3.0*(1 if i % 2 else -1), z-1.2, so+2.0)) for i, z in enumerate(zz)]; [mb.tube(W(sr+2.3+dx, [top, lv], so+1.3), .05, 5, 1) for dx in (-.25, .25)]; [mb.tube(W([sr+2.05, sr+2.55], z, so+1.3), .035, 4, 1) for z in np.arange(top, lv, -.9)]
    for x, z, w in ((sr-1.6, top - (top-lv)*.44, 2.6), (sr+1.0, top - (top-lv)*.70, 1.5)):
        mb.tube(W(x, [z+3.0, top+16], so), .06, 5, 1); M_ = np.array(sec.M(x, z, so)); [mb.box((0, y, 0), (w, .18, 2.4), 3, M=M_) for y in (-1.4, 1.5)]; [mb.box((dx, 0, do), (.12, 2.9, .12), 3, M=M_) for dx in (-w/2, w/2) for do in (-1.1, 1.1)]
        if w > 2: [person(sec, f"{sec.cc}_{nm}_c{i}", "au", "stand", i*3, x-.7+.7*i, z-1.3, so+.3, 180, c) for i in range(3)]; mb.lathe([(0, -.3), (.3, 0), (0, .3)], 8, 2, W(x, z+1.1, so+.9)); lamp(c, f"{sec.cc}_{nm}_cage", W(x, z+1, so+1.4), 1500, r=.4)
        else: mb.box((0, 0, 0), (w, 2.6, 1.6), 1, M=M_)
    [lamp(c, f"{sec.cc}_{nm}_s{i}", W(sr, z, so+3.2), 1500, (1, .76, .46), .6) for i, z in enumerate((top-18, top-52, top-88, top-122)) if z > zt]
    for dx in (-3.6, 3.6): [mb.beam(W(sr+dx, top-.5, so+do), W(sr+dx*.35, top+17, so+do*.35), .34, .34, 1) for do in (-2.6, 2.6)]; [mb.beam(W(sr+dx*(1-.65*k), top+17*k, so-2.6*(1-.65*k)), W(sr+dx*(1-.65*k), top+17*k, so+2.6*(1-.65*k)), .2, .2, 1) for k in (.33, .66, .98)]
    for k in (.33, .66, .98): [mb.beam(W(sr-3.6*(1-.65*k), top+17*k, so+s_*(1-.65*k)*2.6), W(sr+3.6*(1-.65*k), top+17*k, so+s_*(1-.65*k)*2.6), .2, .2, 1) for s_ in (-1, 1)]
    a_ = np.linspace(0, 2*PI, 25); [(mb.tube(W(sr+dx+1.5*np.cos(a_), top+17+1.5*np.sin(a_), so), .13, 6, 3), [mb.tube(W([sr+dx, sr+dx+1.5*math.cos(q)], [top+17, top+17+1.5*math.sin(q)], so), .05, 4, 3) for q in a_[::3]]) for dx in (-1.0, 1.0)]; mb_ob(f"{sec.cc}_{nm}_works", mb, c, ["deep_wood", "deep_steel", "deep_bulb", "deep_yellow", "deep_mine", "deep_opal"])
def flooded(sec, c, nm, a0, z0, ra, rz, D=38., seed=2):
    """karst hall that has filled with water: divers with strong lamps, guide lines, stone icicles from the dry time, an air dome with a boat"""
    sec.holes.append(cave_hole(a0, z0, ra, rz, seed)); sec.keep.append(lambda a, z: abs(a-a0) < ra+9 and abs(z-z0) < rz+12); yield
    g = np.random.default_rng(seed); W = sec.w; lv = z0 + rz*.40; fl = z0 - rz*.70; m = "deep_karst"; fog = ((.004, .105, .125), 2., D*1.05, .86); rockmat(m, (.30, .29, .24), (.66, .63, .54), size=8., fog=fog); A = cave(sec, f"{sec.cc}_{nm}_wall", c, m, a0, z0, ra, rz, D, lambda t: 1.0 + .14*math.sin(t*PI) - .34*t**3, fl, seed)
    n = mat("deep_karst2"); p = n.obj(); a, b = n.noise(p, .4, 6, .65), n.noise(p, 2.4, 5, .6); cc_ = n.mix(n.ss(a, .35, .65), (.34, .33, .27), (.74, .72, .62)); n.out(n.bsdf(n.mix(.42, cc_, fog[0]), .6, normal=n.bump(n.add(a, n.mul(b, .4)), .3))); drip(sec, f"{sec.cc}_{nm}_drip", c, "deep_karst2", A, g, 420, rz*.42, fl, .85, -5)
    # the water: a clear front sheet up to the level, and the level itself
    th = np.linspace(0, 2*PI, 260, endpoint=False); x, y = outl(th, ra, rz, seed, 1.2); z = np.minimum(z0+y, lv); n = mat("deep_pane"); p = n.obj(); lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .22; gl = n.new("ShaderNodeBsdfGlossy"); n.set(gl.inputs["Roughness"], .04); n.set(gl.inputs["Color"], (.8, .95, 1)); n.set(gl.inputs["Normal"], n.bump(n.noise(p, .35, 4), .25, .6)); n.out(n.mixs(n.m("MINIMUM", n.mul(lw.outputs[0], .8), .5), n.shader("BsdfTransparent", Color=(.62, .90, .94)), gl.outputs[0]))
    o = mesh(f"{sec.cc}_{nm}_pane", W(a0+x, z, -3.4), [tuple(range(len(th)))], c, [bpy.data.materials["deep_pane"]]); o.visible_shadow = False; lakemat("deep_karstlake", (.004, .06, .07), (.04, .42, .42), .5); q = np.arange(a0-ra*1.2, a0+ra*1.2, 1.4); sheet_(sec, f"{sec.cc}_{nm}_level", c, "deep_karstlake", q, np.arange(-D*1.02, -3.5, 1.4), lv, dict(lit=lambda a, o: np.exp(-((a-a0-ra*.2)**2/500 + (o+14)**2/90))*.8 + .12))
    # divers in life size with beams long enough to be seen from another country
    have = {o.name: o for o in bpy.data.collections if o.name.startswith("dv_diver") and not o.library}; DV = list(have.values()) or list(append("countries/au/assets/dive.blend", ("dv_diver0", "dv_diver1", "dv_diver2"))[0].values()); [setattr(q, "use_fake_user", True) for q in DV]; n = mat("deep_beam"); k = n.attr("tint"); lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; n.out(n.adds(n.shader("BsdfTransparent"), n.shader("Emission", Color=(.86, 1., .93), Strength=n.mul(n.mul(n.m("POWER", k, 1.7), n.m("POWER", n.sub(1, lw.outputs[1]), 1.8)), 1.5)))); n.id.cycles.emission_sampling = "NONE"
    for i, (x, y, o_, dx, dy, do) in enumerate(((-.42, .02, .34, .9, -.12, -.35), (.08, -.22, .28, .85, .16, -.42), (.47, .10, .40, -.92, -.22, -.28), (-.05, .18, .55, -.7, -.35, -.5))):
        p0 = np.array([a0 + x*ra, z0 + y*rz, -D*o_]); d = np.array([dx, dy, do]); d /= np.linalg.norm(d); w0, w1 = W(*p0), W(*(p0 + d)); dw = Vector(w1 - w0).normalized(); e = inst(f"{sec.cc}_{nm}_dv{i}", DV[i % len(DV)], c, w0, (0, 0, 0), 1.7); e.rotation_mode = "QUATERNION"; e.rotation_quaternion = dw.to_track_quat("Y", "Z")
        L = 34. - 5*i; u = np.linspace(0, 1, 14); th = np.linspace(0, 2*PI, 21); s1 = np.cross(np.array(dw), [0, 0, 1.]); s1 /= np.linalg.norm(s1); s2 = np.cross(s1, np.array(dw)); r = .15 + 4.6*u; st = w0 + np.array(dw)*1.6; V = st + np.array(dw)*(u*L)[:, None, None] + (r[:, None]*np.cos(th))[..., None]*s1 + (r[:, None]*np.sin(th))[..., None]*s2; o = mesh(f"{sec.cc}_{nm}_beam{i}", V.reshape(-1, 3), wd._quads(14, 21), c, [bpy.data.materials["deep_beam"]], None, dict(tint=np.repeat(1-u, 21))); o.visible_shadow = False; lamp(c, f"{sec.cc}_{nm}_spot{i}", st, 60000, (.88, 1., .94), .25, "SPOT", np.array(dw), .36)
    mb = MB(); q = np.linspace(0, 1, 60); mb.tube(W(a0 - ra*.72 + ra*1.45*q, z0 - rz*.25 + rz*.22*np.sin(q*7) - 1.0*np.abs(np.sin(q*22)), -D*.42 - 4*np.sin(q*5)), .07, 5, 4); bx, bo = a0 + ra*.20, -14.; hull = [W(bx + np.array([-3.4, -2.6, 0, 2.4, 3.0]), lv + np.array([.75, .1, -.1, .1, .5]), bo + s_*np.array([.1, .9, 1.1, .95, .8])) for s_ in (-1, 1)]; mb.grid(np.stack([hull[0], (hull[0]+hull[1])/2 - [0, 0, .35], hull[1]]), 3); mb.lathe([(0, -.4), (.4, 0), (0, .4)], 9, 2, W(bx+2.6, lv+2.6, bo)); mb.tube(W(bx+2.6, [lv+.2, lv+2.3], bo), .05, 5, 1)
    for i in range(14): x = a0 - ra*.6 + ra*1.2*i/13; mb.lathe([(0, -.22), (.22, 0), (0, .22)], 7, 2, W(x, z0 - rz*.25 + rz*.22*math.sin(i/13*7) + .3, -D*.42 - 4*math.sin(i/13*5)))
    mb_ob(f"{sec.cc}_{nm}_gear", mb, c, ["deep_wood", "deep_steel", "deep_bulb", "deep_yellow", "deep_rope"]); [person(sec, f"{sec.cc}_{nm}_b{i}", "au", "sit" if i else "stand", i, bx-1.6+1.4*i, lv+.25, bo, 90, c) for i in range(3)]
    lamp(c, f"{sec.cc}_{nm}_l0", W(bx, lv + rz*.30, bo), 9000, (1, .80, .54), 1.); [lamp(c, f"{sec.cc}_{nm}_f{i}", W(a0+ra*x, z0-rz*.1, -D*.5), 16000, (.30, .90, .95), 6.) for i, x in enumerate((-.6, 0., .6))]
def k_ammo(B):
    """coiled shell, about 2 units across"""
    t = np.linspace(0, 1, 90); r = 1.0*np.exp(-1.9*(1-t))*1.0; a = t*2*PI*3.2; B.tube(np.c_[r*np.cos(a), r*np.sin(a), .08 + .10*r], .30*r*(1 + .10*np.sin(a*11)), 9)
KIND["ammo"] = k_ammo
def features(sec, c):
    sd = sec.side
    if sd == "in": return [mine(sec, c, "deep_opalmine", 306, -164, 78, 18, 34, 11), flooded(sec, c, "deep_sump", 566, -266, 82, 31, 38, 32),
        bonebed(sec, c, "deep_mega", 862, -194, 70, 22, [("beast", -.42, .08, 5.0, .06, 1, dict(tusk=.5, big=.72)), ("beast", .40, .02, 3.6, -.10, -1, dict(big=.62, tail=2.6, claws=.35)), ("beast", .02, -.22, 1.9, .3, 1, dict(big=.66, tail=2.4, claws=.3)), ("beast", .74, -.25, 1.7, .1, -1, dict(big=.5))], 43, "au"),
        ribbons(sec, c, 3), small_caves(sec, c, [(470, -120, 14, 8, 0), (706, -182, 15, 8, (.25, .75, .62)), (160, -236, 13, 15, 0), (404, -330, 17, 11, (.93, .80, .55)), (1010, -152, 13, 8, 0), (690, -300, 12, 9, 0)], 360), boulders(sec, c, 4, ("conglomerate",))]
    if sd == "out": return [lake(sec, c, "deep_show", 420, -266, 82, 31, 40, 13, cols=((.42, .33, .22), (.80, .72, .56))), bonebed(sec, c, "deep_sea", 806, -170, 72, 21, [("sea", -.36, .12, 6.2, .08, 1), ("sea", .48, -.02, 4.0, 3.3, 1), ("ammo", .10, -.30, 2.6, 0, 1), ("ammo", -.72, -.30, 1.8, 0, 1), ("ammo", .30, .48, 1.5, 0, 1), ("ammo", .80, .30, 1.7, 0, -1)], 24, "au", mat_="deep_opalbone"),
        crystals(sec, c, "deep_gold", 206, -372, 62, 25, 30, 41, (.92, .86, .72), 420, big=4.), ribbons(sec, c, 4), small_caves(sec, c, [(600, -128, 14, 8, 0), (980, -160, 13, 8, (.93, .55, .12)), (640, -262, 15, 9, 0), (250, -140, 12, 8, 0)], 460), boulders(sec, c, 5, ("conglomerate",))]
    return [lake(sec, c, "deep_grotto", -262, -76, 66, 23, 34, 14, spill=False, cols=((.30, .24, .16), (.64, .54, .38))), bonebed(sec, c, "deep_reef", 20, -82, 60, 17, [("sea", -.15, .05, 5.0, .05, 1), ("ammo", .60, .1, 2.8, 0, 1), ("ammo", .82, -.3, 1.6, 0, 1), ("ammo", -.78, .2, 1.9, 0, -1)], 21, "au", D=13., mat_="deep_opalbone"),
        crystals(sec, c, "deep_opalhall", 304, -84, 60, 19, 28, 32, (.40, .78, .66), 380, big=3.6), ribbons(sec, c, 6, n=700), small_caves(sec, c, [(160, -80, 12, 7, 0), (-120, -84, 12, 7, 0), (410, -74, 11, 7, 0)], 560), boulders(sec, c, 6, ("conglomerate",))]
