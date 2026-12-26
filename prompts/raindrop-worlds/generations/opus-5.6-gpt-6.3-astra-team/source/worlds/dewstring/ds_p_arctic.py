"""Bead 4: arctic night. Snow-buried chalets with lit windows, spires of glowing ice, and curtains of northern light that stand on the planet and tower over it."""
from ds_kit import *
def chalets(names, glow=2.6):
    prj = XM; mats = XV.make_materials(prj); bpy.data.node_groups["village_glow"].nodes["glow"].outputs[0].default_value = glow; o = []
    for n in names:
        m = XV.chalet(n, **XV.SPECS[n]); me, nt = to_mesh(m, "DS_4_chalet_"+n, mats); a = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3); o.append(dict(me=me, r=float(np.percentile(np.abs(a[:, :2]), 96)), h=float(a[:, 2].max()))); print("ARC chalet", n, nt, o[-1]["r"], o[-1]["h"])
    return o, mats
def fir(m, seed, H, snow_i):
    rnd = np.random.default_rng(seed); pipe(m, A([(0, 0, -.5), (0, 0, H*.5), (0, 0, H)]), [H*.022, H*.013, .01], BARK, 8, col=(.16, .11, .08)); C_, N_, L_ = [], [], []; S_, SF = ico(2)
    z = H*.07
    while z < H*.985:
        R_ = (H-z)*.36*rnd.uniform(.86, 1.1)+.06; n = max(5, int(5+R_*3.0)); a0 = rnd.uniform(0, 6.28)
        for k in range(n):
            a = a0+k*2*pi/n+rnd.normal(0, .1); L = R_*rnd.uniform(.82, 1.12); t = np.linspace(0, 1, 6); dr = -.42*L*t**1.5+.10*L*t**4; P_ = np.stack([cos(a)*L*t, sin(a)*L*t, z+dr], 1); q = max(8, int(L*26)); u = rnd.uniform(.12, 1.02, q)**.75; b = np.stack([cos(a)*L*u, sin(a)*L*u, z-.42*L*u**1.5+.10*L*u**4], 1); s = rnd.choice([-1, 1], q); w = .20*L*(1.15-u)+.07; b[:, 0] += -sin(a)*s*w*rnd.uniform(.2, 1, q); b[:, 1] += cos(a)*s*w*rnd.uniform(.2, 1, q); C_.append(b); N_.append(np.tile([cos(a)*.5, sin(a)*.5, .8], (q, 1))+rnd.normal(0, .25, (q, 3)))
            if rnd.random() < .85:                                             # snow lies on the branch
                e = rnd.uniform(.5, .8); V = S_*A([L*.40, L*.19+.04, .055+.05*L])*rnd.uniform(.85, 1.15); V[:, 2] = np.maximum(V[:, 2], -.02); V = V @ rz(a).T; rr = V[:, 0]*cos(a)+V[:, 1]*sin(a); V[:, 2] += -.42*L*np.clip((rr+L*e)/L, 0, 1.2)**1.5+.06; V[:, :2] += A([cos(a), sin(a)])*L*e; V[:, 2] += z; m.add(V, SF, np.zeros((3, 2)), snow_i, smooth=True)
        z += H*.047*rnd.uniform(.8, 1.2)
    C_, N_ = np.concatenate(C_), np.concatenate(N_); leaves(m, C_, N_, H*.045*rnd.uniform(.7, 1.3, len(C_)), H*.012, [(.018, .055, .040), (.03, .075, .05), (.012, .04, .032)], rnd, droop=.3)
def crystal(m, L, r, mat, seed, col=(1, 1, 1)):
    g = np.random.default_rng(seed); n = 6; a = np.arange(n)*2*pi/n+g.normal(0, .13, n); rr = r*g.uniform(.8, 1.15, n); tp = L*g.uniform(.66, .86, n); ax = A([g.normal(0, r*.25), g.normal(0, r*.25), L]); V = np.concatenate([np.c_[rr*np.cos(a), rr*np.sin(a), 0*a-L*.12], np.c_[rr*.80*np.cos(a), rr*.80*np.sin(a), tp], [ax]]); F4 = A([(k, (k+1) % n, n+(k+1) % n, n+k) for k in range(n)]); F3 = A([(n+k, n+(k+1) % n, 2*n) for k in range(n)]); m.add(V, F4, np.zeros((4, 2)), mat, col=col); nv = len(V); m.F.append((F3+m.nv-nv, np.zeros((n, 3, 2), np.float32), mat, np.full(n, .5, np.float32), np.ones((n, 3), np.float32), np.ones((n, 3), np.float32), False))
def ice_mat():
    m, nt = new_mat("DS_K4_ice"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); x, y, z = xyz(nt, oc); cr = noise(nt, vm(nt, "MULTIPLY", oc, (1.2, 1.2, .35)), 1.5, 6, .7); ve = 1-(noise(nt, oc, .9, 3)-.5).abs().step(0, .02); fr = node(nt, "ShaderNodeFresnel", {"IOR": 1.31}); lw = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .4}), "Facing")
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": mix(nt, cr.step(.4, .7), (.10, .42, .62), (.70, .92, 1.)), "Roughness": .08, "IOR": 1.31, "Coat Weight": .6}); put(nt, bump(nt, cr*.6+ve*.3, .10, .7), b.inputs["Normal"]); put(nt, mix(nt, lw, (.02, .55, .75), (.10, 1., .72)), b.inputs["Emission Color"]); put(nt, (z*-.12+1.0).max(.05)*(cr*.7+.25)*.85+ve*.5, b.inputs["Emission Strength"]); finish(nt, b); return m
def aurora_mat(name, seed, ca, cb, cc, k):
    """standing light: bright hem, long rays that fade out upward. uv: u along the curtain (units), v 0..1 up"""
    m, nt = new_mat(name); uv = E(nt, node(nt, "ShaderNodeUVMap", uv_map="UVMap").outputs[0]); u, v, _ = xyz(nt, uv); f = fval(nt)
    n1 = noise(nt, vec(nt, u*.16+f*.010+seed*9, f*.012, 0.), 1., 3); rays = noise(nt, vec(nt, u*1.9+f*.045+seed*3, v*.22, f*.02), 1., 4, .7); fine = noise(nt, vec(nt, u*7.5-f*.07, v*.12, seed*1.), 1., 2)
    top = (n1.step(.25, .8)*.65+.35)*(rays*.8+.5); a = v.step(0., .035)*(1-(v/top.max(.05)).step(.05, 1.))**1.6*(rays.step(.30, .72)*1.1+.12)*(fine*.7+.6)*n1.step(.22, .50); hem = ((v-.03)*-26).exp()*v.step(0, .03)*1.6
    col = ramp(nt, v, [(0, ca), (.16, ca), (.42, cb), (.8, cc), (1, cc)]); near = out(node(nt, "ShaderNodeCameraData"), "View Distance").step(4., 13.); em = node(nt, "ShaderNodeEmission", {0: col, 1: (a+hem*rays*n1.step(.22, .5))*k*near}); tr = node(nt, "ShaderNodeBsdfTransparent"); ad = node(nt, "ShaderNodeAddShader"); nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); finish(nt, ad); return m
def curtain(name, ball, pts, Hh, mat, folds=.55, seed=0):
    """pts: polyline (local) of the hem; stands along the local up = radial"""
    t = np.linspace(0, 1, len(pts)); q = np.linspace(0, 1, 900); X = P.spline(t, pts, q); T = np.gradient(X, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; up = X/np.linalg.norm(X, axis=1)[:, None]; sd = np.cross(T, up); s = np.cumsum(np.r_[0, np.linalg.norm(np.diff(X, axis=0), axis=1)]); w = folds*(np.sin(s*.9+seed)+.5*np.sin(s*2.1+seed*2)+.10*np.sin(s*4.1)); X = X+sd*w[:, None]; X = X/np.linalg.norm(X, axis=1)[:, None]*np.linalg.norm(X, axis=1)[:, None]; up = X/np.linalg.norm(X, axis=1)[:, None]
    v = np.linspace(0, 1, 7); m = MB(1); lean = sd*(.12*np.sin(s*.5+seed))[:, None]; G = np.stack([X+(up+lean)*(Hh*h_) for h_ in v]); uv = np.stack(np.broadcast_arrays(s[None], v[:, None]), -1); m.grid(G, 0, uv=uv, smooth=True); me = to_mesh(m, name, [mat])[0]; o = ball.add(name, me); o.visible_shadow = False; o.visible_diffuse = False; return o
def sky(nt, n, f):
    x, y, z = xyz(nt, n); base = ramp(nt, z*.5+y*.2+.5, [(0, (.002, .012, .016)), (.5, (.003, .030, .034)), (1, (.002, .006, .020))]); s = 0
    for sc, th, k in ((62., .055, 5.), (125., .05, 1.8)):
        vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": n, "Scale": sc}); c_ = bw(nt, vo.outputs["Color"]); s = (1-out(vo, "Distance").step(th*.4, th*1.6))*c_.step(.45, .9)*k+s
    base = mix(nt, 1., base, grey(nt, s), "ADD")
    # the corona: rays that all run to one point high over the horizon
    ax = unit(A([.12, .62, .78])); u_ = unit(np.cross(ax, A([1., 0, 0]))); w_ = np.cross(ax, u_); ca, a_, b_ = dot(nt, n, tuple(ax)), dot(nt, n, tuple(u_)), dot(nt, n, tuple(w_)); th = ca.min(1).max(-1)._m("ARCCOSINE"); rr = (a_*a_+b_*b_).max(1e-6).sqrt(); cx, cy = a_/rr, b_/rr
    ray = noise(nt, vec(nt, cx*7., cy*7., th*.55+f*.012), 1., 4, .72); big = noise(nt, vec(nt, cx*1.5+f*.006, cy*1.5, th*1.7-f*.010), 1., 3, .5, .6); k = ray.step(.34, .78)*big.step(.44, .70)*th.step(.02, .30)*(1-th.step(1.0, 1.9)); col = ramp(nt, th, [(0, (.55, .015, .42)), (.30, (.26, .02, .70)), (.55, (.0, .42, .46)), (.85, (.012, .95, .22)), (1, (.01, .7, .14))])
    return mix(nt, 1., base, vm(nt, "SCALE", col, k*.95), "ADD")
def post(m, SN):
    """a lantern on a snowy post"""
    pipe(m, A([(0, 0, -.3), (0, 0, 1.)]), .05, WOOD, 8, col=(.32, .20, .12)); pipe(m, A([(0, 0, .92), (.30, 0, .98)]), .032, WOOD, 6, col=(.32, .20, .12)); lathe(m, [(.0, .60), (.09, .60), (.125, .66), (.125, .84), (.08, .90), (0, .90)], GLOW, (.27, 0, 0), 12, col=(1., .46, .09), lit=1.15, smooth=True); lathe(m, [(.15, .885), (.13, .93), (.05, .985), (0, .99)][::-1], DARK, (.27, 0, 0), 12, col=(.3, .2, .12)); lathe(m, [(.15, .56), (.15, .60), (0, .605)], DARK, (.27, 0, 0), 12, col=(.3, .2, .12))
    lathe(m, [(.085, .98), (.10, 1.03), (.07, 1.09), (0, 1.11)], SN, (0, 0, 0), 12, smooth=True)
def snowman(m, SN):
    for z, r in ((.34, .42), (.95, .30), (1.40, .205)): V, F = ico(3); m.add(V*r*A([1, 1, .94])+A([0, 0, z]), F, np.zeros((3, 2)), SN, smooth=True)
    pipe(m, A([(0, -.19, 1.40), (0, -.50, 1.37)]), [.045, .006], CLOTH, 8, col=(1., .30, .02)); V, F = ico(1)
    for x, y, z, r in ((-.075, -.185, 1.47, .028), (.075, -.185, 1.47, .028), (0, -.30, 1.02, .032), (0, -.31, .90, .032), (0, -.40, .52, .034)): m.add(V*r+A([x, y, z]), F, np.zeros((3, 2)), DARK, col=(.08, .08, .08))
    a = np.linspace(0, 2*pi, 22); pipe(m, np.stack([.20*np.cos(a), .20*np.sin(a), 1.20+.015*np.sin(a*2)], 1), .062, CLOTH, 8, col=(.85, .04, .05)); pipe(m, A([(.12, -.20, 1.2), (.16, -.30, 1.02), (.17, -.33, .78)]), [.05, .06, .065], CLOTH, 8, col=(.85, .04, .05))
    lathe(m, [(0, 1.92), (.14, 1.92), (.145, 1.90), (.14, 1.58), (.25, 1.57), (.25, 1.54), (0, 1.54)][::-1], DARK, (0, 0, 0), 18, col=(.25, .06, .30)); 
    for s_ in (-1, 1): pipe(m, A([(s_*.26, 0, 1.0), (s_*.52, -.05, 1.18), (s_*.70, -.02, 1.42)]), [.022, .018, .012], WOOD, 6, col=(.25, .16, .10))
def hgt(V):
    """snow terrain: height, lake mask. The sleigh lane (plane x = 0) is smooth"""
    a = np.arccos(np.clip(V @ unit(A([.05, -.62, .80])), -1, 1))+fbm(V, 3, 3, 2)*.09; lk = 1-np.clip((a-.36)/.05, 0, 1); a2 = np.arccos(np.clip(V @ unit(A([-.05, .80, .62])), -1, 1))+fbm(V, 3, 3, 5)*.1; lk = np.maximum(lk, 1-np.clip((a2-.30)/.05, 0, 1)); return (fbm(V, 1.6, 5, 8)*.36+.12)*(1-lk)-.05*lk, lk
def build(i, c, path):
    rnd = np.random.default_rng(44); B_ = Ball(i, c, path); K = kit_mats("K4", 6.); k = .27; H, xm = chalets(("alma", "berta", "dora", "frieda", "hanna")); snow = xm[XV.SNOW]; K = K+[snow]; SN = len(K)-1
    m, nt = new_mat("DS_K4_snow"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); lake = out(node(nt, "ShaderNodeAttribute", attribute_name="lake"), "Fac"); n1 = noise(nt, oc, 2.2, 6, .6); cr = 1-(noise(nt, oc, .75, 4, .6, .8)-.5).abs().step(0, .012); cr2 = 1-(noise(nt, oc, 1.9, 4, .6, .5)-.5).abs().step(0, .010); ic = mix(nt, noise(nt, oc, .8, 4).step(.35, .7), (.008, .07, .10), (.03, .24, .30)); ic = mix(nt, (cr+cr2*.6).min(1)*.8, ic, (.65, .9, .95)); w = lake.step(.45, .55); X_, Y_, Z_ = xyz(nt, oc); xw = X_+(noise(nt, oc, .55, 2)-.5)*.9; top_ = (Z_-1.).step(0, 1.5); rut = (1-(xw.abs()-.19).abs().step(.025, .060))*(1-w)*top_; lane = (1-xw.abs().step(.30, .46))*(1-w)*top_; crk = (1-(noise(nt, oc, 1.05, 5, .62, 1.0)-.5).abs().step(.002, .011))*xw.abs().step(.9, 1.7)*(1-w)*noise(nt, oc, .5, 2).step(.44, .56)
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": mix(nt, w, mix(nt, rut.max(lane*.35), mix(nt, n1.step(.3, .7), (.80, .88, .98), (.95, .97, 1.)), (.36, .52, .74)), ic), "Subsurface Weight": 0.}); put(nt, .62-w*.57, b.inputs["Roughness"]); put(nt, vec(nt, crk*.02, crk*.85, crk*1.), b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.5; put(nt, bump(nt, rut*-1.1+lane*noise(nt, oc, 9., 3)*.7-crk*.8+n1*(1-w)*1.2+noise(nt, oc, 22., 3)*(1-w)*.25+cr*w*-.2, .06, .8), b.inputs["Normal"]); finish(nt, b)
    V, F = ico(7); h, lk = hgt(V); B_.add("DS_4_snow", mesh("DS_4_snow", V*(RP+h)[:, None], F, [m], True, link=False, lake=lk)); B_.taken += [(unit(A([.05, -.62, .80])), 2.5), (unit(A([-.05, .80, .62])), 2.0)]
    im = ice_mat(); spires = []
    for q, (H_, n) in enumerate([(26, 9), (19, 7), (14, 6)]):
        mb = MB(q+3); 
        for j in range(n): g = rnd; L = H_*(1 if j == 0 else g.uniform(.25, .7)); n0 = len(mb.V); crystal(mb, L, L*g.uniform(.055, .085)+.12, 0, q*20+j); t_ = 0 if j == 0 else g.uniform(.15, .55); az = g.uniform(0, 6.28); shift(mb, n0, rz(az) @ np.asarray(Matrix.Rotation(t_, 3, "X")) @ rz(-az*.5), (0 if j == 0 else cos(az+1.57)*-1.2, 0 if j == 0 else sin(az+1.57)*-1.2, 0))
        spires.append(to_mesh(mb, "DS_4_spire%d" % q, [im])[0])
    for q, (n, kk) in enumerate([((-.52, -.10, .85), .34), ((.56, .22, .80), .33), ((.44, -.62, .62), .22), ((-.62, -.62, .30), .28), ((-.42, .62, .66), .32), ((.92, -.2, .25), .32), ((-.95, .1, .1), .34), ((.2, -.75, -.65), .3), ((-.3, .1, -.95), .3), ((.55, .8, .2), .3)]): B_.put(spires[q % 3], n, q*1.3, kk, .1, 1.0)
    firs = [(lambda mb: (fir(mb, 70+q, H_, SN), to_mesh(mb, "DS_4_fir%d" % q, K)[0])[1])(MB(q)) for q, H_ in enumerate((9., 12., 7.))]
    lampm = (lambda mb: (post(mb, SN), to_mesh(mb, "DS_4_post", K)[0])[1])(MB(5)); sm = (lambda mb: (snowman(mb, SN), to_mesh(mb, "DS_4_snowman", K)[0])[1])(MB(6)); gh = lambda n: RP+float(hgt(unit(n)[None])[0][0]); nl = 0
    lkm = lambda n: hgt(unit(n)[None])[1][0] > .3
    for ph in np.arange(8, 176, 4.6):
        for sd in (-1, 1):
            n = P.skim(ph+(2.3 if sd > 0 else 0), 1., sd*.082)
            if not lkm(n) and B_.clear(n, .1, 1.1, .75): B_.put(lampm, n, pi if sd > 0 else 0, .62, 0, None, r0=gh(n)); nl += 1
    for ph, sd in ((52, .15), (74, -.16), (86, .15), (103, -.14)):
        n = P.skim(ph, 1., sd)
        if not lkm(n) and B_.clear(n, .3, 1.3, .8): B_.put(sm, n, rnd.uniform(-.5, .5), .62, .03, .45, r0=gh(n))
    nc = 0
    for q, (ph, sd) in enumerate([(58, -1), (66, 1), (76, -1), (84, 1), (95, -1), (102, 1), (114, -1), (122, 1)]):
        h_ = H[q % len(H)]; kk = k*.86; ok = False
        for x_ in np.arange(.20, .46, .02):
            n = P.skim(ph, 1., sd*x_)
            if B_.free(n, h_["r"]*kk, .85) and B_.clear(n, h_["r"]*kk*.8, h_["h"]*kk, .75): B_.put(h_["me"], n, -pi/2*sd+rnd.uniform(-.2, .2), kk, .02, h_["r"]*kk, r0=gh(n)); nc += 1; break
    print("ARC lane: posts", nl, "cabins", nc)
    a = B_.scatter(rnd, 30, [(q["me"], q["r"], q["h"], (k*.92, k*1.08), 1.) for q in H], pad=.74, sink=-.01); b_ = B_.scatter(rnd, 95, [(t, 1.6, 11., (k*.8, k*1.3), 1.) for t in firs], pad=.62, gap=1.2); print("ARC chalets", a, "firs", b_)
    am = [aurora_mat("DS_K4_aur%d" % q, q+1, ca, cb, cc, kk) for q, (ca, cb, cc, kk) in enumerate([((.015, 1., .20), (0., .55, .40), (.30, .02, .72), .95), ((.03, 1., .16), (0., .42, .40), (.50, .02, .42), .75), ((.01, .80, .42), (.02, .22, .80), (.55, .02, .50), .85)])]
    curtain("DS_4_aur_a", B_, A([(-19, -13, 5), (-13, -5, 9.5), (-8, 2, 12.5), (-1, 6.5, 13.5), (6, 4, 12.8), (11, -2, 9.5), (17, -8, 4)], float), 16., am[0], .7, 1); curtain("DS_4_aur_b", B_, A([(-22, 8, 3), (-15, 12, 8), (-7, 15, 11), (2, 16, 11.5), (10, 14, 9.5), (18, 9, 5), (23, 0, 0)], float), 15., am[1], .9, 2); curtain("DS_4_aur_c", B_, A([(20, -16, 0), (15, -10, 8), (12, 0, 12), (13, 10, 12), (18, 19, 6)], float), 13., am[2], .6, 3)
    fl = MB(1); S_, SF = ico(2); fl.add(S_, SF, np.zeros((3, 2)), PLASTER, col=(.95, .97, 1.)); swarm("DS_4_flakes", B_, to_mesh(fl, "DS_4_flake", K)[0], 6000, lambda r, n: (11+np.abs(r.normal(0, 1, n))*8, r.uniform(-14, 20, n)), unit(A([.1, .3, .9])), .007, rnd, scale=(.012, .035), clear=.7)
    lamp("SUN", "DS_sun_4", c, .75, (.55, .78, 1.), direction=(-.55, -.45, .6), angle=1.2, i=i, recv=c); lamp("SUN", "DS_aur_4", c, 1.5, (.12, 1., .50), direction=(.05, .45, .9), angle=60., i=i, recv=c)
    for q, n in enumerate([(-.10, .02, 1.), (.11, .25, .97), (-.3, .1, .95), (-.10, .48, .88), (.3, .3, .9)]): lamp("POINT", "DS_win_4_%d" % q, c, 30., (1., .50, .18), loc=unit(n)*10.3, radius=.2, i=i, recv=c)
SKY, HALO = sky, (.02, .20, .15)
