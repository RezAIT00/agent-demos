"""the upper Mount Kenya: boulder fields, giant groundsels, hut and tent camp on the flattest shoulder, climbers on the trail. all own geometry"""
from kit import *; import people as pp, mats as MT
def blocks(hid, g):
    n = mat("ke_alp_rock"); p = n.obj(); r = n.rnd(); a, b = n.noise(p, .7, 6, .65), n.noise(p, 5, 5, .7); c = n.mix(a, (.070, .064, .058), (.215, .200, .180)); c = n.mix(n.mul(n.ss(b, .55, .66), .6), c, (.30, .29, .20)); c = n.hsv(c, .5, 1, n.add(.75, n.mul(r, .5))); up = n.sep(n.nrm())[2]; hz = n.sep(n.pos())[2]; sn = n.mul(n.ss(n.add(up, n.mul(n.sub(b, .5), .5)), .72, .88), n.ss(n.add(hz, n.mul(a, 30)), 128, 146)); n.out(n.bsdf(n.mix(sn, c, (.80, .83, .87)), .92, normal=n.bump(n.add(a, b), .06), spec=.2))
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0); V0 = np.array([v.co[:] for v in bm.verts]); F0 = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
    for i in range(5):
        V, F, k = [], [], 0
        for j in range(24): s = .22 + 1.5*g.random()**3; W = np.sign(V0)*np.abs(V0)**.45; W = W*[s*g.uniform(.8, 1.5), s*g.uniform(.7, 1.1), s*g.uniform(.5, 1.0)]; W = W*(1 + .20*wd.fbm(V0[:, 0]*1.4 + j, V0[:, 1]*1.4 + V0[:, 2], 4, j + 70))[:, None]; R = np.array(Matrix.Rotation(g.uniform(0, 6.28), 3, "Z") @ Matrix.Rotation(g.normal(0, .35), 3, "X")); q = g.uniform(0, 6.28); d = 4.2*g.random()**.7; V.append(W @ R.T + [d*math.cos(q), d*math.sin(q), s*.15]); F.append(F0 + k); k += len(V0)
        mesh(f"ke_alpblock{i}", np.concatenate(V), np.concatenate(F), hid, [bpy.data.materials["ke_alp_rock"]])
def groundsel(hid, g):
    """Dendrosenecio: candelabra trunk with a skirt of dead leaves and a rosette on every arm"""
    n = mat("ke_alp_leaf"); t = n.attr("tint"); n.out(n.bsdf(n.mix(n.mul(t, n.add(.7, n.mul(n.rnd(), .3))), (.085, .060, .036), (.150, .215, .085)), .7)); n = mat("ke_alp_bark"); n.out(n.bsdf(n.mix(n.noise(n.obj(), 9, 4, .7), (.040, .030, .022), (.120, .092, .066)), .95))
    for i in range(4):
        mb = MB(); H = g.uniform(1.7, 3.2); arms = [np.array([[0, 0, -.2], [0, 0, H*.5], [g.normal(0, .08), g.normal(0, .08), H]])]
        for q in range(int(g.integers(2, 5))): a, h = q*2.2 + g.uniform(-.4, .4), H*g.uniform(.35, .55); arms.append(np.array([[0, 0, h], [.45*math.cos(a), .45*math.sin(a), h + .35], [.62*math.cos(a), .62*math.sin(a), h + g.uniform(.8, 1.4)]]))
        for A in arms: mb.tube(A, np.linspace(.15 if A is arms[0] else .10, .085, len(A)), 7, 1)
        m0 = sum(map(len, mb.v)); tint = []
        for A in arms:
            T = A[-1]
            for (nl, el0, el1, L, w, dz, tv) in ((30, .15, 1.25, .46, .075, .02, 1.0), (34, -1.25, -.2, .40, .06, -.06, .0)):
                for q in range(nl): a, el = q*2.4 + g.uniform(-.2, .2), g.uniform(el0, el1); d = np.array([math.cos(a)*math.cos(el), math.sin(a)*math.cos(el), math.sin(el)]); s = np.array([-math.sin(a), math.cos(a), 0]); b = T + [0, 0, dz - (0 if tv else g.uniform(0, .45))]; mb.raw([b - s*w*.35, b + s*w*.35, b + d*L*.6 + s*w*.5, b + d*L + [0, 0, -.05], b + d*L*.6 - s*w*.5], [(0, 1, 2, 4), (4, 2, 3)], 0, smooth=False); tint += [tv*g.uniform(.6, 1)]*5
        o = mb.ob(f"ke_groundsel{i}", hid, [bpy.data.materials["ke_alp_leaf"], bpy.data.materials["ke_alp_bark"]]); t = np.zeros(len(o.data.vertices), np.float32); t[m0:m0+len(tint)] = tint; o.data.attributes.new("tint", "FLOAT", "POINT").data.foreach_set("value", t)
def camp(c):
    simple("ke_alp_tent_a", (.62, .20, .02), .5); simple("ke_alp_tent_b", (.58, .44, .03), .5); simple("ke_alp_tent_c", (.05, .20, .36), .5); simple("ke_alp_tin", (.30, .31, .32), .4, .6); simple("ke_alp_wood", (.13, .075, .04), .8); M = [bpy.data.materials[k] for k in ("ke_alp_tent_a", "ke_alp_tent_b", "ke_alp_tent_c", "ke_alp_tin", "ke_alp_wood", "ke_alp_rock")]; tents = []
    for i in range(3):
        k = coll(f"ke_alp_tent{i}"); k.use_fake_user = True; mb = MB(); u, v = np.meshgrid(np.linspace(0, 2*math.pi, 25), np.linspace(0, math.pi/2, 9)); r = 1 + .035*np.cos(u*4)**2; mb.grid(np.stack([1.25*r*np.cos(v)*np.cos(u), 1.55*r*np.cos(v)*np.sin(u), 1.25*np.sin(v)**.9], -1), i, flip=True)
        for a in (.785, 2.356): q = np.linspace(-math.pi/2, math.pi/2, 17); mb.tube(np.stack([1.27*np.sin(q)*math.cos(a)*1.02, 1.57*np.sin(q)*math.sin(a)*1.02, 1.28*np.cos(q)**.9], 1), .014, 4, 3)
        mb.grid(np.stack([np.stack([np.linspace(-.42, .42, 5), np.full(5, 1.36 + .22*w), np.full(5, .75*(1-w)) + .02], 1) for w in np.linspace(0, 1, 4)]), 4); mb.ob(f"ke_alp_tent{i}_m", k, M); tents.append(k)
    h = coll("ke_alp_hut"); h.use_fake_user = True; mb = MB(); mb.box((0, 0, 1.2), (8.4, 5.2, 3.0), 5)
    for s in (-1, 1): mb.grid(np.array([[(-4.6, s*3.0, 2.45), (4.6, s*3.0, 2.45)], [(-4.6, 0, 4.2), (4.6, 0, 4.2)]]), 3, flip=s < 0); mb.raw([(s*4.2, -2.6, 2.7), (s*4.2, 2.6, 2.7), (s*4.2, 0, 4.1)], [(0, 1, 2)], 5)
    [mb.box((x, -2.62, 1.55), (1.0, .08, .9), 4) for x in (-2.6, 2.6)]; mb.box((0, -2.63, 1.15), (.95, .08, 2.0), 4); mb.box((3.0, 1.0, 4.2), (.5, .5, 1.5), 5); mb.tube([(-5.4, -2.5, 0), (-5.4, -2.5, 5.5)], .04, 6, 4); mb.grid(np.array([[(-5.4, -2.5, 5.4), (-4.0, -2.4, 5.35)], [(-5.4, -2.5, 4.6), (-4.0, -2.45, 4.5)]]), 0); mb.ob("ke_alp_hut_m", h, M); return tents, h
def cliffs(MAIN, G):
    """the steep parts as real rock (mountrock.py) and four small glaciers in their gullies"""
    q = np.load(P("countries/ke/assets/mount2.npz")); n = mat("ke_mrock"); p = n.obj(); x, y, z = n.sep(p); up = n.sep(n.nrm())[2]; cav = n.attr("cav"); c1, h1 = MT.tx(n, "cliff_side", p, 17, .35); c2, h2 = MT.tx(n, "dark_rock_02", p, 4.2, .35); a, b, d, f = n.noise(p, .028, 5, .6), n.noise(p, .21, 6, .66), n.noise(p, 1.3, 5, .66), n.noise(p, 6., 4, .65)
    c = n.ramp(n.add(n.mul(a, .5), n.mul(b, .5)), [(.32, (.060, .056, .054)), (.45, (.125, .115, .105)), (.56, (.205, .185, .165)), (.70, (.285, .255, .220))]); g = n.add(n.mul(n.add(n.mul(n.bw(c1), 2.1), n.mul(n.bw(c2), 3.2)), .75), .24); c = n.mix(1, c, n.comb(g, g, g), "MULTIPLY"); c = n.hsv(c, .5, 1, n.remap(f, .3, .7, .74, 1.28))
    c = n.mix(n.mul(n.ss(n.add(b, n.mul(n.sub(a, .5), .8)), .54, .66), .55), c, (.235, .135, .075)); st = n.mul(n.ss(n.noise(n.scale(p, (.42, .42, .035)), 1, 5, .65), .54, .66), n.ss(up, .55, .15)); c = n.mix(n.mul(st, .62), c, (.030, .029, .030)); li = n.mul(n.ss(d, .56, .66), n.ss(b, .42, .56)); c = n.mix(n.mul(li, .55), c, n.mix(n.ss(f, .4, .6), (.30, .29, .20), (.36, .24, .07)))
    c = n.mix(n.mul(cav, .72), c, (.022, .020, .020)); gr = n.mul(n.ss(n.add(up, n.mul(n.sub(d, .5), .5)), .62, .80), n.ss(n.add(z, n.mul(n.sub(b, .5), 40)), 118, 92)); c = n.mix(gr, c, n.mix(n.ss(d, .4, .6), (.060, .066, .022), (.150, .120, .042))); de = n.mul(n.ss(up, .55, .78), .7); c = n.mix(n.mul(de, n.sub(1, gr)), c, (.20, .175, .15))
    sn = n.mul(n.ss(n.add(n.add(up, n.mul(n.sub(d, .5), .55)), n.mul(n.sub(b, .5), .9)), .70, .84), n.ss(n.add(z, n.mul(n.sub(a, .5), 60)), 128, 152)); c = n.mix(sn, c, (.80, .83, .88)); h = n.add(n.add(n.mul(h1, 2.4), n.mul(h2, .75)), n.add(n.mul(d, .5), n.mul(f, .12))); n.out(n.bsdf(c, n.mixf(n.mul(st, .7), .92, .45), normal=n.bump(n.mixf(sn, h, n.mul(d, .3)), .34, 1.), spec=.3))
    n = mat("ke_ice"); p = n.obj(); cre = n.attr("cre"); a, b = n.noise(p, .12, 5, .6), n.noise(p, .9, 6, .7); c = n.mix(n.ss(a, .42, .62), (.74, .81, .88), (.52, .66, .78)); c = n.mix(n.ss(cre, .1, .8), c, (.055, .235, .36)); c = n.mix(n.mul(n.ss(n.noise(n.scale(p, (1, 1, .5)), .35, 6, .7), .58, .68), .6), c, (.24, .21, .18)); n.out(n.bsdf(c, n.mixf(n.ss(a, .4, .6), .75, .32), normal=n.bump(n.add(b, n.mul(a, 2)), .25), spec=.45, sss=.12, sssr=(.35, .6, .9)))
    def up_(V): V = np.array(V, np.float32); b_ = np.asarray(G.height(V[:, 0].astype(float), V[:, 1].astype(float))) - G.mount(V[:, 0], V[:, 1])[0]; b_ = np.clip(b_, 0, 9); V[:, 2] += b_; print("  rock lifted with the plain under it", round(float(b_.min()), 1), round(float(b_.mean()), 1), round(float(b_.max()), 1)); return V          # the height field adds the plain (3-8 m) to the mountain, the rock has to follow
    o = mesh("ke_mount_rock", up_(q["rv"]), q["rf"], MAIN, [bpy.data.materials["ke_mrock"]], None, dict(cav=q["rc"])); o.data.set_sharp_from_angle(angle=math.radians(38)); i = mesh("ke_mount_ice", up_(q["iv"]), q["if_"], MAIN, [bpy.data.materials["ke_ice"]], None, dict(cre=q["ic"])); print("CLIFFS", tris(o.data), "ice", tris(i.data))
def build(cols, G, Z, PL):
    cliffs(cols["MAIN"], G)
    MAIN = cols["MAIN"]; g = np.random.default_rng(404); hb, hg = coll("ke_src_alpblocks"), coll("ke_src_groundsel"); hb.use_fake_user = hg.use_fake_user = True; blocks(hb, g); groundsel(hg, g); gr = lambda x, y, e=3.0: np.hypot((Z(x+e, y) - Z(x-e, y))/(2*e), (Z(x, y+e) - Z(x, y-e))/(2*e)); mt = lambda x, y: G.mount(x, y)[1]; box = (-370, -20, 930, 1185); cx, cy = G.BENCH[0] - 1.0, G.BENCH[1] - 3.0
    x, y = spread(g, 9000, box, lambda x, y: (mt(x, y) > .5) & (Z(x, y) > 62) & (np.max([np.abs(Z(x + 5.5*math.cos(t), y + 5.5*math.sin(t)) - Z(x, y)) for t in np.linspace(0, 5.5, 8)], 0) < 5.0) & (wd.fbm(x/22, y/22, 3, 411) > -.12) & (G.mount_map("ice", x, y) < .2) & (G.mount_map("rock", x, y) < .55) & (np.hypot(x-cx, y-cy) > 23) & (edge(x, y) > 14) & (np.hypot(x, y) < 1186), 6.2, 4); scat("ke_alp_blocks", MAIN, hb, x, y, Z(x, y) - .35, g, (.5, 1.5), 5, tilt=.12); nb = len(x)
    x, y = spread(g, 5000, box, lambda x, y: (mt(x, y) > .4) & (Z(x, y) > 46) & (Z(x, y) < 108) & (gr(x, y) < 1.35) & (np.hypot(x-cx, y-cy) > 6) & (wd.fbm(x/26, y/26, 3, 412) > .0) & (G.mount_map("ice", x, y) < .2) & ((G.mount_map("rock", x, y) < .4) | (gr(x, y) < .55)) & (edge(x, y) > 14) & (np.hypot(x, y) < 1186), 3.6, 4); x, y = x[:520], y[:520]; scat("ke_alp_groundsels", MAIN, hg, x, y, Z(x, y) - .05, g, (.7, 1.5), 4); ng = len(x)
    # scree: fans of broken rock below every wall
    rk = lambda x, y: G.mount_map("rock", x, y); near = lambda x, y, r: np.max([rk(x + r*math.cos(t), y + r*math.sin(t)) for t in np.linspace(0, 5.5, 8)], 0); x, y = spread(g, 30000, box, lambda x, y: (rk(x, y) < .25) & (Z(x, y) > 14) & (G.mount_map("ice", x, y) < .3) & (near(x, y, 9.) > .6) & (np.hypot(x-cx, y-cy) > 24) & (wd.fbm(x/15, y/15, 3, 415) > -.25) & (edge(x, y) > 14) & (np.hypot(x, y) < 1186), 1.9, 4); x, y = x[:2600], y[:2600]; scat("ke_alp_scree", MAIN, hb, x, y, Z(x, y) - .12, g, (.10, .46), 5, tilt=.25); print("SCREE", len(x))
    tents, hut = camp(None); f = lambda a, b: float(np.asarray(Z(a, b)))
    lo = lambda a, b, r: min(f(a + r*math.cos(t), b + r*math.sin(t)) for t in np.linspace(0, 6.28, 9)); inst("ke_alp_hut_i", hut, MAIN, (cx, cy, lo(cx, cy, 4) + .5), (0, 0, .5)); k = 0
    for q in range(60):
        a, d = q*2.4, 7.5 + q*.35; px, py = cx + d*math.cos(a), cy + d*math.sin(a)
        if float(gr(px, py, 2.)) < .45 and k < 11: inst(f"ke_alp_tent_{k}", tents[k % 3], MAIN, (px, py, lo(px, py, 1.3) + .08), (0, 0, g.uniform(0, 6.28)), 1.15); k += 1
    pt = [(cx + g.uniform(-11, 11), cy + g.uniform(-11, 11)) for _ in range(26)]; pp.crowd([(a, b, f(a, b)) for a, b in pt if math.hypot(a-cx, b-cy) > 5], None, kind="ke_safari", seed=61, action={"stand": 3, "talk": 3, "photo": 2}, coll=MAIN, camera="countries/ke/handoff.json", name="ke_alp_people")
    to = lambda u, v: (G.BENCH[0] + .41*u + .91*v, G.BENCH[1] + .91*u - .41*v); W = [[to(-23, 5), to(-12, 7.5), to(-3, 6), to(8, 8), to(22, 5)], [to(-20, -4), to(-9, -8), to(6, -9), to(19, -5)]]
    for j, w in enumerate(W): pp.walkers([[(a, b, f(a, b)) for a, b in w]], kind="ke_safari", seed=62 + j, coll=MAIN, camera="countries/ke/handoff.json", many=9, name=f"ke_alp_climb{j}", ground=f)
    # the bare heights: debris and tussock on every ledge, roped climbers on the ribs, a cairn with a cross on the top
    fl_ = lambda x, y, e: np.max([np.abs(Z(x + e*math.cos(t), y + e*math.sin(t)) - Z(x, y)) for t in np.linspace(0, 5.5, 8)], 0)
    x, y = spread(g, 14000, (-300, -90, 985, 1150), lambda x, y: (Z(x, y) > 84) & (fl_(x, y, 1.5) < 1.25) & (np.hypot(x-cx, y-cy) > 22), 3.4, 5); x, y = x[:900], y[:900]; scat("ke_alp_ledges", MAIN, hb, x, y, Z(x, y) - .12, g, (.14, .40), 5, tilt=.2); nl = len(x)
    x, y = spread(g, 14000, (-300, -90, 985, 1150), lambda x, y: (Z(x, y) > 84) & (fl_(x, y, 1.5) < 2.1) & (np.hypot(x-cx, y-cy) > 22), 4.2, 5); x, y = x[:420], y[:420]; scat("ke_alp_ledges2", MAIN, hb, x, y, Z(x, y) - .34, g, (.12, .28), 5, tilt=.3); nl += len(x)          # steeper ground: smaller stones, set deeper
    x, y = spread(g, 9000, (-300, -90, 985, 1150), lambda x, y: (Z(x, y) > 80) & (Z(x, y) < 150) & (fl_(x, y, 1.2) < 1.1) & (G.mount_map("ice", x, y) < .1) & (G.mount_map("ice", x+3, y) < .1) & (G.mount_map("ice", x-3, y) < .1) & (np.hypot(x-cx, y-cy) > 16), 3.0, 4); x, y = x[:260], y[:260]; scat("ke_alp_tussock", MAIN, hg, x, y, Z(x, y) - .05, g, (.45, 1.0), 4)
    X_, Y_ = np.meshgrid(np.arange(-290, -100, 1.5), np.arange(990, 1146, 1.5), indexing="ij"); X_, Y_ = X_.ravel(), Y_.ravel(); h_ = Z(X_, Y_); ok_ = (h_ > 98) & (fl_(X_, Y_, 1.0) < 1.5); q_ = np.stack([X_[ok_], Y_[ok_], h_[ok_]], 1); par = []
    for tr in range(400):
        if len(par) >= 12 or not len(q_): break
        c = q_[g.integers(len(q_))]
        if any(np.hypot(*(c[:2]-p_[0][:2])) < 24 for p_ in par): continue
        nb_ = q_[np.hypot(q_[:, 0]-c[0], q_[:, 1]-c[1]) < 9]; nb_ = nb_[g.permutation(len(nb_))]; team = [c]
        for n_ in nb_:
            if len(team) < 4 and min(np.hypot(*(n_[:2]-t_[:2])) for t_ in team) > 1.6: team.append(n_)
        if len(team) >= 3: par.append(np.array(sorted(team, key=lambda t_: t_[2])))
    if par: pp.crowd([tuple(t_) for p_ in par for t_ in p_], None, kind="ke_safari", seed=77, action={"stand": 3, "photo": 1}, coll=MAIN, camera="countries/ke/handoff.json", name="ke_alp_ropes")
    mb = MB(); simple("ke_alp_rope", (.55, .10, .03), .7)
    for p_ in par:
        for a_, b_ in zip(p_[:-1], p_[1:]): t_ = np.linspace(0, 1, 9)[:, None]; r_ = a_*(1-t_) + b_*t_; r_[:, 2] = np.maximum(r_[:, 2] + 1.0 - .5*np.sin(t_[:, 0]*math.pi), Z(r_[:, 0], r_[:, 1]) + .1); mb.tube(r_, .035, 5, 0)
    k_ = int(np.argmax(h_)); tp = (X_[k_], Y_[k_], h_[k_])
    for i in range(26): r_ = .9*(1 - i/30); a_ = i*2.4; mb.box((tp[0] + r_*math.cos(a_)*.7, tp[1] + r_*math.sin(a_)*.7, tp[2] - .2 + i*.065), (.5, .4, .24), 1)
    mb.beam((tp[0], tp[1], tp[2]), (tp[0], tp[1], tp[2] + 3.4), .12, .12, 2); mb.beam((tp[0] - .8, tp[1], tp[2] + 2.6), (tp[0] + .8, tp[1], tp[2] + 2.6), .12, .12, 2); mb.ob("ke_alp_summit", MAIN, [bpy.data.materials[m_] for m_ in ("ke_alp_rope", "ke_alp_rock", "ke_alp_wood")]); print("SUMMIT", [round(float(v)) for v in tp], "ledge stones", nl, "rope teams", len(par))
    sl = gr(np.array([cx]), np.array([cy]))
    PL["Climbers' camp and hut on Mount Kenya"] = (cx, cy); print("ALPINE blocks", nb, "groundsels", ng, "camp", (round(cx), round(cy), round(f(cx, cy))), "slope", round(float(sl[0]), 2), "tents", k)
