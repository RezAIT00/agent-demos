"""Bead 6: the desert town under a moon as big as the sky. Raking gold light, knife-edged dunes, a sandstone arch we fly through, the real sunrise coming out from behind the moon's limb."""
from ds_kit import *
MD, MR = unit(A([-.44, .86, .30])), radians(41.)                             # direction and angular radius of the moon (seen from the middle of the bead)
def craters(nt, p):
    """height of the moon's ground, sharp rims"""
    h = noise(nt, p, 1.6, 6, .6)*.55+noise(nt, p, 16., 6, .72)*.085      # rolling ground + rock and dust
    for sc, k, ofs in ((1.7, 1.0, 0.), (3.6, .62, 7.), (8., .34, 13.), (18., .17, 21.)):
        vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": vm(nt, "ADD", p, (ofs, ofs*.7, 1.)), "Scale": sc, "Randomness": 1.}); d = out(vo, "Distance"); s = bw(nt, vo.outputs["Color"]); wd = out(node(nt, "ShaderNodeTexVoronoi", {"Vector": vm(nt, "ADD", p, (ofs, ofs*.7, 1.)), "Scale": sc, "Randomness": 1.}, feature="DISTANCE_TO_EDGE"), "Distance").step(.0, .10); R_ = s*.34+.10; q = d/R_; bowl = (q*q).min(1)-1; rim = ((q-1).abs()*-5.5).exp()*.42; h = (bowl*(1-q.step(.92, 1.06))*.75+rim)*k*(s*.6+.3)*.5*wd+h
    return h
def sky(nt, n, f):
    x, y, z = xyz(nt, n); q = vm(nt, "ADD", vm(nt, "MULTIPLY", n, (1.2, 1.2, 4.6)), vec(nt, f*.0025, 0., 0.)); w = noise(nt, q, 1.6, 7, .6, .7)
    base = ramp(nt, z*.62+y*-.12+.5, [(0, (.95, .16, .03)), (.30, (1.15, .30, .05)), (.48, (1.0, .42, .12)), (.62, (.42, .36, .34)), (.78, (.05, .26, .42)), (1, (.012, .085, .26))]); base = mix(nt, w.step(.50, .72)*.75, base, mix(nt, z.step(-.3, .8), (1.5, .50, .12), (1.15, .42, .36)))
    X = unit(np.cross(A([0, 0, 1.]), MD)); Y = np.cross(MD, X); ca = dot(nt, n, tuple(MD)); u, v = dot(nt, n, tuple(X)), dot(nt, n, tuple(Y)); k = 1/float(np.sin(MR)); u, v = u*k, v*k; rr = u*u+v*v; r = rr.sqrt(); wz = (1-rr).max(0).sqrt(); front = ca.gt(0)
    ro = f*.0016; cs, sn = ro.cos(), ro.sin(); sp = vec(nt, u*cs-wz*sn, v, u*sn+wz*cs); L = A([-.62, .30, .72]); L = L/np.linalg.norm(L); e = .010; h0 = craters(nt, sp); h1 = craters(nt, vm(nt, "ADD", sp, tuple(e*A([-.90, .43, .0])))); sl = (h0-h1)/e
    lam = (u*float(L[0])+v*float(L[1])+wz*float(L[2])); sh = (lam+sl*.150).max(0); mare = noise(nt, sp, 1.15, 5, .55, .4).step(.44, .60); alb = mix(nt, mare, (1., .74, .46), (.52, .27, .16)); alb = mix(nt, noise(nt, sp, 7., 5, .7).step(.45, .8)*.5, alb, (1.1, .95, .78)); mo = vm(nt, "SCALE", alb, sh*1.22+.035); mo = mix(nt, 1., mo, mix(nt, 1., (1., .42, .14), grey(nt, ((r.step(.80, 1.))*(sl*.55+1).max(.1)*.17)), "MULTIPLY"), "ADD")
    m = (1-r.step(.9965, 1.0005))*front; gl = ((r-1).max(0)*-3.2).exp()*ca.step(0., .55)*.62; base = mix(nt, 1., base, mix(nt, 1., (1., .55, .22), grey(nt, gl), "MULTIPLY"), "ADD"); return mix(nt, m, base, mo)
def palm(m, seed, H):
    from ds_p_lagoon import palm as lp
    return lp(m, seed, H)
WALL = [(.86, .52, .28), (.92, .66, .42), (.80, .42, .22), (.95, .78, .58), (.74, .36, .20)]
def win(m, p0, d, w, h, lit=1.3, arch=True, fr=(.16, .07, .04)):
    """a window or door on a wall: centre bottom p0, outward d (xy)"""
    d = A([d[0], d[1], 0.]); s = A([-d[1], d[0], 0.]); p0 = A(p0, float); t = np.linspace(0, pi, 9) if arch else A([0, pi])
    for q, mt, o in ((1.32, WOOD, .02), (1., GLOW, .045)): W = w*q/2; ring = [p0+d*o+s*W-Z*(q-1)*w*.3, *(p0+d*o+s*W*cos(a)+Z*(h-w/2*(1 if arch else 0)+W*(sin(a) if arch else 0)) for a in t), p0+d*o-s*W-Z*(q-1)*w*.3]; m.tris([(ring[0], ring[j], ring[j+1]) for j in range(1, len(ring)-1)], np.zeros((3, 2)), mt, col=fr if mt == WOOD else (1., .40, .07), lit=lit if mt == GLOW else 0)
    for x in (-.17, .17): pipe(m, A([p0+d*.06+s*x*w, p0+d*.06+s*x*w+Z*h*.9]), .025, WOOD, 4, col=fr)
def adobe(m, seed, kind):
    g = np.random.default_rng(seed); col = WALL[seed % 5]; blue = [(.03, .24, .38), (.55, .10, .05), (.03, .34, .34)][seed % 3]
    def block(x, y, w, d, z0, h, c_):
        b = .06*h; V = [(x+sx*(w/2-(b if zz else 0)), y+sy*(d/2-(b if zz else 0)), z0+zz*h) for zz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]; m.hexa(V, SAND, col=c_); w2, d2 = w-2*b, d-2*b; e = .16
        for (x0, x1, y0, y1) in ((x-w2/2-.05, x+w2/2+.05, y-d2/2-.05, y-d2/2+e), (x-w2/2-.05, x+w2/2+.05, y+d2/2-e, y+d2/2+.05), (x-w2/2-.05, x-w2/2+e, y-d2/2, y+d2/2), (x+w2/2-e, x+w2/2+.05, y-d2/2, y+d2/2)): box(m, x0, x1, y0, y1, z0+h-.02, z0+h+.45, SAND, col=c_)
        for sx in (-1, 1):
            for sy in (-1, 1): box(m, x+sx*w2/2-.18, x+sx*w2/2+.18, y+sy*d2/2-.18, y+sy*d2/2+.18, z0+h, z0+h+.95, SAND, col=c_)
        for s_, n_ in (((0, -1), w), ((0, 1), w), ((1, 0), d), ((-1, 0), d)):
            for q in np.arange(-n_/2+.7, n_/2-.5, 1.1): px, py = (x+q, y+s_[1]*d/2*.93) if s_[0] == 0 else (x+s_[0]*w/2*.93, y+q); pipe(m, A([(px, py, z0+h*.86), (px+s_[0]*.55, py+s_[1]*.55, z0+h*.86)]), .07, WOOD, 6, col=(.28, .15, .08))
            for q in np.arange(-n_/2+1.0, n_/2-.8, 1.75):
                if g.random() < .72: hh = g.uniform(1.0, 1.4); zz = z0+(.05 if g.random() < .25 and z0 < 1 else h*.36); fr_ = (zz-z0)/h; px, py = (x+q, y+s_[1]*(d/2-b*fr_)) if s_[0] == 0 else (x+s_[0]*(w/2-b*fr_), y+q); win(m, (px, py, zz), s_, .62, hh+(.5 if zz < z0+.1 else 0), g.choice([.9, 1.4, .25]), True, blue)
    if kind == 0:
        w, d = g.uniform(5.5, 7.5), g.uniform(5, 6.5); block(0, 0, w, d, -.6, 4.2, col); block(g.uniform(-.8, .8), .5, w*.62, d*.62, 3.6, 3., tuple(q*1.06 for q in col)); 
        if g.random() < .6: block(w*.12, .4, w*.32, d*.3, 6.6, 2.2, col)
    elif kind == 1:
        w = g.uniform(5., 6.2); block(0, 0, w, w, -.6, 4.4, col); r = w*.40; lathe(m, [(r*1.05, 3.8), (r*1.05, 4.9), (r, 4.9)], SAND, sides=28, col=col); lathe(m, [(r*(sin(q)**.85 if q > 0 else .001), 4.9+r*1.15*cos(q)) for q in np.linspace(pi/2, 0.001, 14)], TILE if seed % 2 else GOLD, sides=32, col=blue, smooth=True); lathe(m, [(.05, 4.9+r*1.15), (.16, 5.2+r*1.15), (.03, 5.5+r*1.15), (.10, 5.75+r*1.15), (.01, 6.5+r*1.15)], GOLD, sides=8)
        for q in range(8): a = q*pi/4; win(m, (cos(a)*r*1.05, sin(a)*r*1.05, 4.0), (cos(a), sin(a)), .4, .8, 1.3, True, blue)
    else:
        r = 1.25; H = g.uniform(13, 17); lathe(m, [(r*1.3, -.6), (r*1.18, H*.3), (r, H*.62), (r*1.55, H*.655), (r*1.6, H*.69), (r*.78, H*.69), (r*.74, H*.86), (r*1.05, H*.875), (r*1.05, H*.89)], SAND, sides=20, col=col); lathe(m, [(r*.98*(sin(q)**.8 if q > 0 else .001), H*.89+r*1.5*cos(q)) for q in np.linspace(pi/2, .001, 12)], TILE, sides=24, col=blue, smooth=True); lathe(m, [(.1, H*.89+r*1.5), (.16, H*.89+r*1.7), (.02, H*.89+r*2.4)], GOLD, sides=8)
        for q in range(8): a = q*pi/4; win(m, (cos(a)*r*.77, sin(a)*r*.77, H*.71), (cos(a), sin(a)), .36, H*.11, 1.5, True, blue); pipe(m, A([(cos(a)*r*1.55, sin(a)*r*1.55, H*.69), (cos(a)*r*1.55, sin(a)*r*1.55, H*.725)]), .05, SAND, 5, col=col)
        for q in range(5): a = q*1.9; z = H*(.1+.1*q); win(m, (cos(a)*r*1.17, sin(a)*r*1.17, z), (cos(a), sin(a)), .4, .9, 1.4, True, blue)
def rock_mat():
    m, nt = new_mat("DS_K6_rock"); ge = node(nt, "ShaderNodeNewGeometry"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); x, y, z = xyz(nt, oc); hh = vm(nt, "LENGTH", oc, o=1); wv = noise(nt, oc, .55, 3); lay = noise(nt, vec(nt, wv*1.2, 0., hh*3.4+wv*2.2), 1., 6, .7); col = ramp(nt, lay, [(0, (.30, .07, .025)), (.35, (.62, .19, .06)), (.5, (.86, .42, .17)), (.62, (.55, .15, .05)), (.8, (.92, .54, .26)), (1, (.70, .28, .10))]); r2 = bw(nt, tex(nt, "rock_face_03", "diff", vm(nt, "SCALE", oc, .28), True)); col = mix(nt, 1., col, grey(nt, r2.step(.03, .45, .45, 1.25)), "MULTIPLY"); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col, "Roughness": .85}); put(nt, bump(nt, lay*.8+r2*.7+noise(nt, oc, 5., 6, .65)*.5, .10, .9), b.inputs["Normal"]); finish(nt, b); return m
def arch_mesh(ctrl, rad, seed, n=150, s=56):
    t = np.linspace(0, 1, len(ctrl)); c_ = P.spline(t, A(ctrl, float), np.linspace(0, 1, n)); V, F, u = tube(c_, np.interp(np.linspace(0, 1, n), t, rad), s); nrm = V-np.repeat(c_, s, 0); ln = np.linalg.norm(nrm, axis=1)[:, None]; nrm = nrm/ln; hh = np.linalg.norm(V, axis=1); led = np.sin(hh*4.2+2*fbm(unit_rows(V), 1.5, 3, seed))*.10+np.sin(hh*9.7+1)*.045; d = fbm(V*.11, 2.4, 5, seed)*1.05+led; return V+nrm*(d[:, None]*np.minimum(ln, 1.1)), F
def unit_rows(V): return V/np.linalg.norm(V, axis=1)[:, None]
def build(i, c, path):
    rnd = np.random.default_rng(66); B_ = Ball(i, c, path); K = kit_mats("K6", 1.8); k = .23
    m, nt = new_mat("DS_K6_sand"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); lk = out(node(nt, "ShaderNodeAttribute", attribute_name="lake"), "Fac"); x, y, z = xyz(nt, oc); wr = noise(nt, oc, .9, 3); rip = ((x*3.1+y*9.+z*4.+wr*11).sin()*.5+.5); n1 = noise(nt, oc, 1.1, 5); col = mix(nt, n1.step(.3, .7), (.80, .33, .095), (.92, .48, .17)); col = mix(nt, noise(nt, oc, 45., 2).step(.4, .8)*.25, col, (.55, .20, .06)); w = lk.step(.48, .53); col = mix(nt, lk.step(.25, .48)*(1-w)*.8, col, (.12, .22, .04)); col = mix(nt, w, col, (.0, .20, .22))
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col}); put(nt, .85-w*.82, b.inputs["Roughness"]); put(nt, bump(nt, rip*(1-w)*.55+noise(nt, oc, 60., 2)*(1-w)*.10+noise(nt, oc, 3., 3)*w*.12, .05, .9), b.inputs["Normal"]); finish(nt, b)
    V, F = ico(8); q = V+fbm(V, 1.6, 3, 41)[:, None]*.25; ph = q[:, 0]*3.2+q[:, 1]*7.5+q[:, 2]*4.4; s = (ph/(2*pi)) % 1; dune = np.where(s < .72, (s/.72)**1.5, ((1-s)/.28)**.9); amp = np.clip(fbm(V, 1.8, 3, 43)*1.2+.62, .12, 1.); lc = unit(A([.34, -.35, .87])); la = np.arccos(np.clip(V @ lc, -1, 1))+fbm(V, 3.5, 3, 5)*.08; lake = 1-np.clip((la-.13)/.14, 0, 1); lake = np.where(la < .13, 1, lake*.9); town = np.exp(-(np.arccos(np.clip(V @ unit(A([-.28, .12, .95])), -1, 1))/.42)**4); h = dune*amp*1.05*(1-np.clip(lake*1.6, 0, 1))*(1-town*.85)+fbm(V, 1.2, 3, 47)*.25*(1-lake)-.05*lake
    B_.add("DS_6_sand", mesh("DS_6_sand", V*(RP+h)[:, None], F, [m], True, link=False, lake=lake)); B_.taken += [(lc, 1.55)]
    rk = rock_mat(); cl = lambda V_: float(np.min([np.min(np.linalg.norm(V_-p, axis=1)) for p in B_.cam]))
    for nm, ctrl, rad, sd in (("arch", [(-4.6, 4.2, 5.2), (-5.0, 6.6, 9.8), (-3.6, 9.2, 15.2), (1.6, 11.6, 18.6), (7.4, 10.6, 16.4), (9.8, 7.6, 10.6), (9.0, 4.4, 4.6)], [2.5, 1.7, 1.25, 1.15, 1.35, 1.9, 2.8], 51), ("arch2", [(-7.4, -4.2, 2.6), (-9.6, -5.0, 4.2), (-10.8, -4.0, 7.0), (-9.6, -1.6, 9.0), (-7.0, .4, 8.4), (-5.2, 1.0, 6.0)], [1.4, .9, .65, .62, .8, 1.4], 52)):
        V_, F_ = arch_mesh(ctrl, rad, sd); print("DES", nm, "clear %.2f" % cl(V_)); o = B_.add("DS_6_"+nm, mesh("DS_6_"+nm, V_, F_, [rk], True, link=False))
    for n, H_, r in (((.86, -.05, .5), 8., 1.6), ((-.9, -.30, .25), 9., 1.7), ((.75, -.62, -.1), 7., 1.9), ((-.35, -.85, -.35), 6., 1.8), ((.5, .3, -.8), 9., 2.)):
        n = unit(A(n)); u1 = unit(np.cross(n, A([.2, 1., .3]))); V_, F_ = arch_mesh([n*(RP-1.5), n*(RP+H_*.2)+u1*.3, n*(RP+H_*.45)-u1*.2, n*(RP+H_*.6)+u1*.1], [r*1.5, r*1.1, r*.8, r*.55], int(H_*10+r*7), 70, 40); B_.add("DS_6_stack%d" % int(H_*10+r), mesh("DS_6_stack", V_, F_, [rk], True, link=False)); B_.taken.append((n, r*1.2))
    mk = lambda nm, fn, sd=1: (lambda mb: (fn(mb), to_mesh(mb, nm, K)[0])[1])(MB(sd)); H = [(mk("DS_6_house%d" % q, lambda mb: adobe(mb, q, 0), q), 4.1, 9., (k*.9, k*1.15), 3.) for q in range(5)]+[(mk("DS_6_dome%d" % q, lambda mb: adobe(mb, 10+q, 1), q), 3.6, 9., (k*.95, k*1.35), 1.6) for q in range(4)]; TW = [mk("DS_6_tower%d" % q, lambda mb: adobe(mb, 20+q, 2), q) for q in range(3)]
    for q, (n, kk) in enumerate([((-.30, .10, .95), 1.35), ((-.52, .32, .80), 1.1), ((-.10, .42, .90), 1.0), ((-.62, -.25, .74), .95), ((.62, .35, .70), 1.0), ((-.2, -.95, .1), 1.1), ((.8, -.5, .35), 1.)]):
        if B_.clear(A(n), .5, 17*k*kk, .4): B_.put(TW[q % 3], n, q*1., k*kk, .05, .55)
        else: print("DES tower dropped", q)
    tn = unit(A([-.28, .12, .95])); a = B_.scatter(rnd, 46, H, pad=.70, gap=1., sink=.05, bias=lambda d: d @ tn > .70); b_ = B_.scatter(rnd, 58, H, pad=.80, gap=.9, sink=.05)
    pl = [(mk("DS_6_palm%d" % q, lambda mb: palm(mb, 30+q, H_), q), 1.0, H_*1.25, (k*.85, k*1.2), 1.) for q, H_ in enumerate((8., 10., 7.))]; d_ = B_.scatter(rnd, 26, pl, pad=.55, gap=1.1, sink=.04, bias=lambda d: .80 < d @ lc < .985); e_ = B_.scatter(rnd, 34, pl, pad=.6, gap=1.1, sink=.04); print("DES houses", a, b_, "palms", d_, e_)
    # birds against the moon, sand in the wind
    bm = MB(1); bm.tris([A([(0, .5, 0), (0, -.35, 0), (-1.5, -.25, .42)]), A([(0, .5, 0), (1.5, -.25, .42), (0, -.35, 0)]), A([(-.10, -.3, 0), (.10, -.3, 0), (0, -.9, 0)])], np.zeros((3, 2)), DARK, col=(.25, .12, .08)); swarm("DS_6_birds", B_, to_mesh(bm, "DS_6_bird", K)[0], 260, lambda r, n: (r.uniform(12.5, 22, n), r.uniform(6, 16, n)), unit(A([-.2, .5, .85])), .02, rnd, scale=(.10, .19), tumble=0., clear=1.4)
    gm = MB(1); S_, SF = ico(2); gm.add(S_, SF, np.zeros((3, 2)), GLOW, col=(1., .52, .18), lit=.8); swarm("DS_6_dust", B_, to_mesh(gm, "DS_6_grain", K)[0], 4200, lambda r, n: (9.6+np.abs(r.normal(0, 1, n))*3.5, r.uniform(-9, 14, n)), unit(A([.3, -.2, .9])), .05, rnd, scale=(.008, .022), clear=.7)
    lamp("SUN", "DS_sun_6", c, 5.2, (1., .60, .28), direction=(.86, -.10, .30), angle=.7, i=i, recv=c); lamp("SUN", "DS_moon_6", c, 1.0, (1., .72, .45), direction=tuple(MD), angle=30., i=i, recv=c); lamp("SUN", "DS_sky_6", c, .9, (.22, .50, 1.), direction=(-.3, -.6, .75), angle=60., i=i, recv=c)
SKY, HALO = sky, (1.1, .50, .16)
