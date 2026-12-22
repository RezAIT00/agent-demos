"""Garden shed. Gable front (-Y) with plank door + padlock, left wall (sunlit) with dusty window, roll-felt roof with leaves, gutter into a blue drum, tools leaning, junk behind."""
from yl import *
from fence import iron
S = L.SHED; X0, X1 = S["x"] - S["w"] / 2, S["x"] + S["w"] / 2; Y0, Y1 = S["y"] - S["d"] / 2, S["y"] + S["d"] / 2
def simple(name, col, rough=.6, bump=None, metal=0.0, nscale=20, var=.35, dirt=(.06, .05, .035), dirt_k=.4, dscale=5, **kw):
    g = G(name); p = g.obj(); n = g.noise(p, nscale, 6, .6); c = g.mix(col, tuple(x * (1 - var) for x in col), n); c = g.mix(c, dirt, g.mul(g.step(g.noise(p, dscale, 8, .68), .45, .72), dirt_k))
    return g.done(c, g.add(rough - .1, g.mul(n, .2)), g.bump(n, bump) if bump else None, Metallic=metal, **kw)
def felt():
    g = G("roof_felt"); uv = g.obj(); c = g.img(tex("bitumen", "diffuse"), g.scl(uv, .25), box=.2); nz = g.noise(uv, 260, 3); big = g.noise(uv, 2.3, 6, .6); c = g.mix((.085, .082, .078), (.15, .145, .135), big); c = g.mix(c, g.mix((.02, .02, .02), (.30, .29, .27), g.step(nz, .35, .7)), .35)
    moss = g.mul(g.step(g.noise(uv, 3.6, 7, .68), .53, .66), g.step(g.noise(uv, 40, 4), .3, .6)); c = g.mix(c, (.055, .075, .018), g.mul(moss, .85)); c = g.mix(c, (.19, .165, .12), g.mul(g.step(g.noise(g.scl(uv, (1.2, 9, 9)), 1.0, 5), .55, .8), .35))
    return g.done(c, .93, g.bump(g.add(g.mul(nz, .4), g.mul(moss, 3.0)), .0025), Specular_IOR_Level=.3)
def dusty_glass():
    """clear old pane: mirrors the sky, dirt only in the corners, along the bottom bead and as faint run lines"""
    g = G("dusty_glass"); p = g.obj(); q = g.sep(p); u = g.math("ABSOLUTE", g.sub(g.math("ABSOLUTE", g.sub(q[1], .01)), .20)); ex = g.step(u, .145, .20); lo = g.step(q[2], -.12, -.275); up_ = g.step(q[2], .20, .275); n = g.noise(p, 16, 7, .7)
    d = g.mul(g.math("MAXIMUM", g.mul(ex, .7), g.math("MAXIMUM", lo, g.mul(up_, .6))), g.step(n, .28, .66)); run = g.mul(g.step(g.noise(g.scl(p, (60, 60, 1.6)), 1.0, 3), .60, .74), g.step(g.noise(p, 5, 3), .4, .6)); spk = g.step(g.voro(p, 70), .13, .07); d = g.math("ADD", g.math("ADD", g.mul(d, .62), g.mul(run, .16)), g.add(.035, g.mul(spk, .10)), clamp=True)
    di = g.new("ShaderNodeBsdfDiffuse", {0: (.17, .15, .115, 1)}); tr = g.new("ShaderNodeBsdfTransparent", {0: (.74, .79, .76, 1)}); gl = g.new("ShaderNodeBsdfGlossy", {0: (1, 1, 1, 1), 1: .035}); g.set(gl.inputs["Normal"], g.bump(g.noise(p, 3.4, 2), .005)); fr = g.new("ShaderNodeFresnel", {0: 1.5})
    a = g.new("ShaderNodeMixShader", {0: d, 1: tr.outputs[0], 2: di.outputs[0]}); b = g.new("ShaderNodeMixShader", {0: g.mul(g.math("MULTIPLY_ADD", fr.outputs[0], 1.7, .02), g.sub(1.0, d)), 1: a.outputs[0], 2: gl.outputs[0]}); g.l.new(b.outputs[0], g.out.inputs[0]); return g.m
def leafmat():
    g = G("dead_leaf"); rnd = g.new("ShaderNodeObjectInfo").outputs["Random"]; at = g.attr("tone", "Alpha"); c = g.new("ShaderNodeValToRGB", {0: at}); e = c.color_ramp.elements; e[0].color = (.030, .018, .010, 1); e[1].color = (.36, .27, .15, 1)
    for p, q in ((.28, (.060, .034, .018, 1)), (.5, (.12, .068, .030, 1)), (.68, (.20, .115, .048, 1)), (.82, (.27, .19, .085, 1)), (.90, (.15, .15, .045, 1))): e.new(p).color = q
    return g.done(g.mix(c.outputs[0], (.05, .03, .015), g.mul(g.noise(g.obj(), 60, 4), .5)), .7)
_lm = {}
def leaves(name, pts, col, r, size=(.035, .075)):
    """scatter of curled dead leaves (merged mesh) at pts [(x,y,z,nx,ny,nz)]"""
    b = Buf()
    for p in pts:
        s = r.uniform(*size); n = np.array(p[3:], float) + r.normal(0, .28, 3); n /= np.linalg.norm(n); a = np.cross(n, r.normal(0, 1, 3)); a /= np.linalg.norm(a); q = np.cross(n, a); t = np.linspace(0, 1, 6); w = np.array([.05, .55, .95, .85, .45, .02]) * s * .33; cu, cv = r.uniform(-.5, 1.4), r.uniform(-.2, .9); rows = []
        for ti, wi in zip(t, w): u = np.array((-1, 0, 1.0)); rows.append(np.array(p[:3]) + n * .004 + a * (ti - .5) * s + q * (u * wi)[:, None] * 1.0 + n * ((np.abs(u) * wi * cv) + s * .35 * cu * (ti - .5) ** 2)[:, None])
        b.loft(np.stack(rows), None, None, (1, 0, 0, r.random()), None, 0, False, False)
    if "m" not in _lm: _lm["m"] = leafmat()
    return b.obj(name, [_lm["m"]], col, recalc=False)

def build(col):
    r = R(61); c = bpy.data.collections.new("YARD_shed"); col.children.link(c); g0 = float(np.mean([gz(x, y) for x in (X0, X1) for y in (Y0, Y1)])); FL = g0 + .09; EH, RH = FL + 1.72, FL + 2.21   # eave / ridge
    slope = (RH - EH) / (S["w"] / 2); SC = ["blue_painted_planks", "green_rough_planks"]; mats = [wood("blue_painted_planks", "paint"), wood("old_planks_02", "plain"), wood("wood_planks_grey", "plain")]; b = Buf(); up = np.array((0, 0, 1.0))
    tn = lambda dk=0.0, ch=.5: (float(np.clip(r.normal(1.02 - dk, .07), .6, 1.3)), float(np.clip(r.normal(ch, .15), 0, 1)), 0, r.random())
    # bearers + blocks
    for x in (X0 + .12, S["x"], X1 - .12): board(b, (x + .045, Y0 - .02, g0 + .045), np.stack([(0, 0, 1), (1, 0, 0), (0, 1, 0)], 1), S["d"] + .04, .09, .09, "wood_planks_grey", r, 2, (.6, .4, 0, r.random()))
    # window opening on left wall; door on the front gable
    WY0, WY1, WZ0, WZ1 = 14.72, 15.52, FL + .88, FL + 1.42; DX0, DX1, DZ1 = 6.18, 6.98, FL + 1.70
    def lap(o, ax, out, length, z0, ztop, cuts=(), dk=0.0, ch=.5):
        """horizontal lap boards along ax from o; ztop(s)-> list of (s0,s1) allowed span at height z"""
        z = z0; i = 0
        while z < 9:
            h = r.uniform(.128, .136); sp = ztop(z + h * .05)
            if not sp: break
            spans = [sp]
            for a, e, ca, ce in cuts:
                if ca - .02 < z + h / 2 < ce + .01: spans = [q for s0, s1 in spans for q in ((s0, min(s1, a)), (max(s0, e), s1)) if q[1] - q[0] > .03]
            for s0, s1 in spans:
                t = r.normal(0, .0022); Lx = s1 - s0; lean = np.array(up) + np.array(out) * -.085; lean /= np.linalg.norm(lean)
                board(b, o + ax * s0 + np.array(out) * (.018 + abs(r.normal(0, .0015))) + up * (z + h / 2 - .006 + t), np.stack([lean, -np.array(out), ax], 1), Lx, h + .016, .013, "blue_painted_planks", r, 0, tn(dk, ch), cup=r.normal(0, .0015), bow=r.normal(0, .003), nz=10, rag=.0025, end_rag=.003, vscale=1.5)
            z += h; i += 1
    ex, ey = np.array((1.0, 0, 0)), np.array((0, 1.0, 0)); full = lambda ln: (lambda z: (0, ln) if z < EH else None)
    def clip(k0):   # gable boards are cut along the roof line
        for q in b.v[k0:]: q[:, 2] = np.minimum(q[:, 2], RH - np.abs(q[:, 0] - S["x"]) * slope - .010)
    gable = lambda z: (0, S["w"]) if z < EH else ((lambda q: (q, S["w"] - q) if S["w"] - 2 * q > .08 else None)((z - EH) / slope))
    lap(np.array((X0, Y0, 0)), ey, (-1, 0, 0), S["d"], FL - .02, full(S["d"]), [(WY0 - Y0, WY1 - Y0, WZ0, WZ1)], 0, .75)
    k0 = len(b.v); lap(np.array((X0, Y0, 0)), ex, (0, -1, 0), S["w"], FL - .02, gable, [(DX0 - X0, DX1 - X0, FL - .1, DZ1)], .06, .3); clip(k0)
    lap(np.array((X1, Y0, 0)), ey, (1, 0, 0), S["d"], FL - .02, full(S["d"]), (), .1, .2); k0 = len(b.v); lap(np.array((X0, Y1, 0)), ex, (0, 1, 0), S["w"], FL - .02, gable, (), .1, .3); clip(k0)
    # dark liner inside so no light leaks, with floor
    li = Buf(); q = .012
    for a, e in (((X0 + q, Y0 + q), (X1 - q, Y0 + q)), ((X1 - q, Y0 + q), (X1 - q, Y1 - q)), ((X1 - q, Y1 - q), (X0 + q, Y1 - q))): li.loft([[(*a, FL), (*e, FL)], [(*a, EH), (*e, EH)]], caps=False, closed=False)
    for z0, z1, y0, y1 in ((FL, WZ0, Y0 + q, Y1 - q), (WZ1, EH, Y0 + q, Y1 - q), (WZ0, WZ1, Y0 + q, WY0), (WZ0, WZ1, WY1, Y1 - q)): li.loft([[(X0 + q, y0, z0), (X0 + q, y1, z0)], [(X0 + q, y0, z1), (X0 + q, y1, z1)]], caps=False, closed=False)
    li.loft([[(X0, Y0, FL), (X1, Y0, FL)], [(X0, Y1, FL), (X1, Y1, FL)]], caps=False, closed=False); li.obj("shed_liner", [simple("shed_inside", (.13, .10, .07), .8)], c, recalc=False)
    # corner trims, fascia, bargeboards: once white, now cream and peeling
    trim = simple("shed_trim", (.40, .39, .34), .65, .0012, nscale=70, var=.25, dirt=(.10, .085, .06), dirt_k=.75, dscale=4); T = Buf()
    for x, y, sx, sy in ((X0, Y0, -1, -1), (X0, Y1, -1, 1), (X1, Y0, 1, -1)):
        box(T, (x + sx * .030, y - sy * .022, (FL + EH) / 2 - .02), (.016, .058, EH - FL), rot(0, 0, 0), bev=.003, r=r, seg=6); box(T, (x - sx * .016, y + sy * .032, (FL + EH) / 2 - .02), (.075, .016, EH - FL), bev=.003, r=r, seg=6)
    for sy, y in ((-1, Y0 - .10), (1, Y1 + .06)):
        for sx in (-1, 1): v = np.array((sx * -1.0 * (S["w"] / 2 + .09), 0, RH - EH + .09 * slope)); l = np.linalg.norm(v); v /= l; a = np.array((S["x"] + sx * (S["w"] / 2 + .09), y, EH - .09 * slope + .0)); Z = np.cross(ey, v); box(T, a + v * l / 2 - up * .02, (.10, .018, l + r.uniform(-.02, .01)), np.stack([Z, ey, v], 1), bev=.003, r=r, seg=8)
    box(T, (X0 - .085, S["y"], EH - .055), (.018, S["d"] + .2, .10), bev=.003, r=r)
    # window frame + bars
    for (y, z, sy, sz) in (((WY0 + WY1) / 2, WZ0 - .015, WY1 - WY0 + .10, .035), ((WY0 + WY1) / 2, WZ1 + .02, WY1 - WY0 + .08, .045), (WY0 - .015, (WZ0 + WZ1) / 2, .045, WZ1 - WZ0 + .03), (WY1 + .015, (WZ0 + WZ1) / 2, .045, WZ1 - WZ0 + .03), ((WY0 + WY1) / 2 + .01, (WZ0 + WZ1) / 2, .022, WZ1 - WZ0)): box(T, (X0 - .020 - (.012 if z < WZ0 else 0), y, z), (.05 if z > WZ0 else .075, sy, sz), bev=.003, r=r)
    # door frame
    for x, z, sx, sz in ((DX0 - .02, (FL + DZ1) / 2, .055, DZ1 - FL + .05), (DX1 + .02, (FL + DZ1) / 2, .055, DZ1 - FL + .05), ((DX0 + DX1) / 2, DZ1 + .03, DX1 - DX0 + .10, .06)): box(T, (x, Y0 - .030, z), (sx, .02, sz), bev=.003, r=r, seg=6)
    T.obj("shed_trim", [trim], c, (S["x"], S["y"], FL))
    # door of 6 vertical boards, sagging on its hinges, plus threshold gap
    n = 6; w = (DX1 - DX0 - .012) / n
    for i in range(n): board(b, (DX0 + .006 + w * (i + .5), Y0 - .020 - abs(r.normal(0, .0012)), FL + .015 + (n - i) * .0018 + r.normal(0, .002)), np.stack([(1, 0, 0), (0, 1, 0), (0, 0, 1)], 1), DZ1 - FL - .028, w - .003, .016, "blue_painted_planks", r, 0, tn(.16 if i == 2 else .06, .25), cup=r.normal(0, .001), nz=10, rag=.002, end_rag=.004)
    b.obj("shed_boards", mats, c)
    H = Buf()   # T hinges, hasp, padlock shackle + body
    for z in (FL + .28, FL + 1.44): tube(H, [(DX1 - .005 - t, Y0 - .038, z + t * .004) for t in np.linspace(0, .36, 7)], np.linspace(.026, .009, 7), 8, sq=np.full(7, .14)); box(H, (DX1 + .022, Y0 - .042, z), (.045, .006, .16), bev=.002)
    hz = FL + .95; box(H, (DX0 + .02, Y0 - .044, hz), (.15, .005, .034), bev=.002); H.obj("shed_iron", [iron()], c)
    pk = Buf(); tube(pk, [(DX0 - .008 + .014 * math.cos(a), Y0 - .053, hz - .012 + .022 * math.sin(a)) for a in np.linspace(-.3, math.pi + .3, 14)], .0035, 8); pk.obj("padlock_shackle", [simple("steel_dull", (.42, .41, .39), .35, metal=.95)], c)
    pb = Buf(); box(pb, (DX0 - .008, Y0 - .053, hz - .040), (.042, .017, .038), rot(0, 4, 0), bev=.004); pb.obj("padlock_body", [simple("brass_tarnished", (.34, .23, .09), .42, metal=.9, nscale=90, dirt=(.05, .04, .02), dirt_k=.7)], c)
    # glass + a few silhouettes on the sill inside + cobweb-grey rag curtain
    gb = Buf(); gb.loft([[(X0 - .012, WY0, WZ0), (X0 - .012, WY1, WZ0)], [(X0 - .012, WY0, WZ1), (X0 - .012, WY1, WZ1)]], caps=False, closed=False); gb.obj("shed_glass", [dusty_glass()], c, (X0, (WY0 + WY1) / 2, (WZ0 + WZ1) / 2), recalc=False)
    sh = Buf(); box(sh, (X0 + .105, (WY0 + WY1) / 2, WZ0 - .03), (.19, 1.0, .02))
    for y, rr, hh in ((14.80, .038, .11), (14.90, .05, .13), (15.03, .03, .20), (15.30, .055, .12), (15.42, .04, .17)): lathe(sh, [(rr, 0), (rr, hh * .75), (rr * (.5 if hh > .16 else 1), hh * .85), (rr * (.45 if hh > .16 else 1), hh)], (X0 + .11 + r.uniform(-.02, .03), y, WZ0 - .02), n=16, caps=True)
    sh.obj("shed_sill_tins", [simple("tins", (.22, .16, .11), .5, nscale=6, var=.7)], c)
    # roof: 3 overlapping felt strips per side, running along Y, sagging between rafters, edges folded and one corner lifting
    fm = felt(); ro = Buf(); ys = np.linspace(Y0 - .115, Y1 + .085, 44); W = S["w"] / 2 + .115
    for sx in (-1, 1):
        nrm = np.array((sx * math.sin(math.atan(slope)), 0, math.cos(math.atan(slope)))); dn = np.array((sx * math.cos(math.atan(slope)), 0, -math.sin(math.atan(slope)))); top = np.array((S["x"], 0, RH + .018)); full_l = W / math.cos(math.atan(slope))
        for k in range(3):
            a, e = [(.0, .52), (.44, .95), (.87, full_l)][k]; uu = np.linspace(a, e + .0, 9); rows = []
            for j, u in enumerate(uu):
                lift = .0035 * (2 - k) + .002; ed = wob(r, ys * 2, .004) if j == 8 else 0; sagz = -.010 * np.abs(np.sin((ys - ys[0]) * math.pi / .62)) * np.sin(u / full_l * math.pi) + .0035 * np.sin(ys * 11 + u * 9 + k) + r.normal(0, .0008, len(ys)); extra = np.zeros(len(ys))
                if k == 2 and sx < 0: extra = .05 * np.clip((u - (full_l - .28)) / .28, 0, 1) ** 2 * np.clip((ys[0] + .42 - ys) / .42, 0, 1) ** 1.5
                rows.append(top + dn * (u + ed)[..., None] * np.ones((len(ys), 1)) if np.ndim(ed) else top + dn * u * np.ones((len(ys), 1))); rows[-1] = rows[-1] + ey * ys[:, None] + nrm * (lift + sagz + extra)[:, None]
            if k == 2: q = rows[-1].copy(); q[:, 2] -= .045; q[:, 0] += sx * -.004; rows.append(q)
            if k == 0: q = rows[0].copy(); q = q + np.array((-sx * .07, 0, -.022)); rows.insert(0, q)
            P = np.stack(rows); ro.loft(P, None, None, (1, 0, 0, .5), None, 0, False, False)
            for ye, sg in ((0, -1), (-1, 1)):   # turned-down gable edge
                e1 = P[:, ye]; e2 = e1 + np.array((0, sg * .004, -.05)); ro.loft(np.stack([e1, e2]), None, None, (1, 0, 0, .5), None, 0, False, False)
        dk = Buf()
    ro.obj("shed_roof", [fm], c, (S["x"], S["y"], RH), recalc=False)
    # leaves on the roof: caught against laps and in the gutter
    pts = []
    th = math.atan(slope); on = lambda sx, u, y, h=0.0: (S["x"] + sx * u * math.cos(th) + sx * h * math.sin(th), min(max(y, Y0 - .08), Y1 + .05), RH + .028 - u * math.sin(th) + h * math.cos(th), sx * math.sin(th), 0, math.cos(th))
    for sx, u0, y0, n_, su, sy in ((-1, .56, 15.45, 38, .05, .22), (-1, .98, 14.95, 46, .06, .28), (-1, 1.00, 15.65, 34, .07, .16), (-1, .55, 14.55, 13, .035, .14), (1, .56, 15.2, 20, .05, .3), (1, .99, 14.6, 22, .05, .3)):   # drifts behind the laps
        for _ in range(n_): du = -abs(r.normal(0, su)) ; pts.append(on(sx, u0 + du, y0 + r.normal(0, sy), abs(r.normal(0, .012)) * (du > -su)))
    pts += [on(-1 if r.random() < .7 else 1, r.uniform(.05, 1.2), r.uniform(Y0, Y1)) for _ in range(17)]; tw = Buf()
    for sx, u, y, l, a in ((-1, .50, 15.2, .34, .5), (-1, .93, 14.7, .22, 1.2), (-1, .30, 14.9, .16, 2.2), (-1, .96, 15.5, .27, .2)): p0 = np.array(on(sx, u, y, .004)[:3]); p1 = np.array(on(sx, u + l * math.sin(a) * .4, y + l * math.cos(a), .012)[:3]); tube(tw, smooth_path([p0, (p0 + p1) / 2 + r.normal(0, .008, 3) + (0, 0, .004), p1], 10), np.linspace(.0035, .0015, 10), 6)
    tw.obj("roof_twigs", [simple("twig", (.10, .075, .05), .9)], c)
    gx, gz_ = X0 - .145, EH - .115; pts += [(gx + r.normal(0, .015), r.uniform(Y0, Y1), gz_ + .018 + r.uniform(0, .02), 0, 0, 1) for _ in range(30)] + [(gx + r.normal(0, .016), y0 + r.normal(0, .10), gz_ + .012 + r.uniform(0, .035), 0, 0, 1) for y0 in (14.35, 15.1, 15.7) for _ in range(22)]; leaves("shed_leaves", pts, c, r)
    # half-round plastic gutter, slightly falling, bracketed, downpipe elbow into the drum
    gt = Buf(); ys2 = np.linspace(Y0 - .13, Y1 + .06, 12); th = np.linspace(math.pi, 2 * math.pi, 11); rows = [[(gx + rr * math.cos(a), y, gz_ + rr * math.sin(a) + (y - Y0) * .010 + .004 * math.sin(y * 5)) for rr, tt in ((.052, th), (.0485, th[::-1])) for a in tt] for y in ys2]; gt.loft(rows)
    for y in (Y0 + .15, Y0 + 1.0, Y1 - .1): box(gt, (gx + .02, y, gz_ - .035), (.10, .022, .06), bev=.004)
    DX, DY = 4.80, 14.18; gt_path = smooth_path([(gx, Y0 + .10, gz_ - .03), (gx, Y0 + .10, gz_ - .14), (gx - .03, Y0 + .12, gz_ - .26), (DX + .06, DY - .03, gz_ - .42), (DX + .03, DY, gz_ - .55), (DX + .03, DY, FL + .80)], 40); tube(gt, gt_path, .031, 14)
    gt.obj("shed_gutter", [simple("pvc_black", (.030, .031, .032), .42, nscale=8, var=.3, dirt=(.10, .09, .07), dirt_k=.6)], c)
    # blue drum as water butt on two blocks; the lid is off-centre
    bl = Buf(); 
    for dx, dy in ((-.13, .02), (.13, -.02)): box(bl, (DX + dx, DY + dy, gz(DX, DY) + .075), (.19, .40, .19), rot(r.normal(0, 1), r.normal(0, 1), r.uniform(-6, 6)), bev=.006, r=r)
    conc = G("concrete_old"); p = conc.obj(); cc = conc.img(tex("concrete_moss", "diffuse"), conc.scl(p, .9), box=.3); conc.done(conc.mix(cc, (.36, .345, .31), .35), .9, conc.bump(conc.noise(p, 90, 6), .002)); bl.obj("butt_blocks", [conc.m], c)
    d = weather(ph_model("Barrel_02", "1k", c), "drum", sat=.72, val=.95, fade=(.42, .52, .62), fade_k=.6, dirt=(.10, .10, .06), dirt_k=.55, low=.35, low_k=.8, rough_add=.18); s = .88 / d.dimensions.z; place(d, DX, DY, gz(DX, DY) + .168, 20, (.8, -1.2), s, name="water_butt"); print("drum", tuple(d.dimensions))
    # leaning on the sunlit wall: spade, garden rake (modelled), old lengths of timber; stacked clay pots on the grass
    sp = weather(ph_model("rusted_spade_01", "1k", c), "spade", fade_k=.3); print("spade", tuple(sp.dimensions), [tuple(v) for v in (sp.bound_box[0], sp.bound_box[6])]); sp["fix"] = 1; zmin = min(v[2] for v in sp.bound_box); place(sp, 4.80, 14.62, gz(4.8, 14.62) - zmin * 1.0 - .03, 84, (3, 11.5), 1, name="spade")
    rk = Buf(); rb = np.array((4.72, 15.70, gz(4.72, 15.7) + .02)); rt = np.array((X0 - .035, 15.60, FL + 1.52)); v = rt - rb; l = np.linalg.norm(v); v /= l; tube(rk, [rb + v * t + ey * .010 * math.sin(t * 2.4) for t in np.linspace(0, l, 14)], np.linspace(.0145, .0135, 14), 10, mat=0); sd = np.cross(v, (1, 0, 0)); sd /= np.linalg.norm(sd); tube(rk, [rb + sd * t for t in np.linspace(-.19, .19, 8)], .008, 8, mat=1); nn = np.cross(sd, v)
    # rake head is UP in real life against a wall: flip so tines are at the top
    for t in np.linspace(-.18, .18, 14): tube(rk, [rb + sd * t, rb + sd * t - nn * .035 - v * .01, rb + sd * t - nn * .068 - v * .028], [.004, .0036, .002], 6, mat=1)
    rk.obj("rake", [wood("brown_planks_03", "plain"), iron()], c)
    tb = Buf()   # offcuts tucked between shed and rear fence, ends sticking out on the left
    for i in range(7): z = gz(5.2, 16.2) + .03 + .045 * i + r.uniform(0, .01); a = np.array((4.55 + r.uniform(-.25, .35), 16.12 + r.normal(0, .08), z)); v = np.array((1, r.normal(0, .05), r.normal(0.0, .006))); v /= np.linalg.norm(v); board(tb, a, np.stack([np.cross((0, 0, 1), v), (0, 0, -1), v], 1), r.uniform(1.9, 2.8), r.uniform(.09, .20), r.uniform(.022, .042), ["old_planks_02", "wood_planks_grey", "weathered_planks"][i % 3], r, i % 3, (r.uniform(.8, 1.1), .5, .5 if i == 4 else 0, r.random()), nz=8, end_rag=.002, twist=r.normal(0, .02), bow=r.normal(0, .008))
    for i in range(3): a = np.array((4.90 + i * .13 + r.normal(0, .02), 16.52 + i * .03, gz(5, 16.3) - .02)); v = np.array((.10 + r.normal(0, .02), .24, 1.0)); v /= np.linalg.norm(v); board(tb, a, np.stack([np.cross((0, 1, 0), v), (0, 1, 0), v], 1), r.uniform(1.75, 2.15), r.uniform(.10, .15), .025, "weathered_planks", r, 2, (r.uniform(.8, 1.1), .4, 0, r.random()), nz=8, crack=.2)
    tb.obj("junk_timber", [wood("old_planks_02", "plain"), wood("wood_planks_grey", "plain"), wood("weathered_planks", "plain")], c)
    pot = weather(ph_model("planter_pot_clay", "1k", c), "pot", val=1.0, fade=(.62, .55, .47), fade_k=.35, dirt=(.10, .11, .06), dirt_k=.55, rough_add=.1); print("pot", tuple(pot.dimensions)); h = pot.dimensions.z; z = gz(5.55, 13.72)
    place(pot, 5.52, 13.70, z, 20, (1.5, -2), .75, .015, "pot_a"); hh = h * .75
    place(dup(pot, "pot_b", c), 5.522, 13.703, z + hh * .20, 130, (3, 1), .74); place(dup(pot, "pot_c", c), 5.53, 13.698, z + hh * .42, 250, (-2, 4), .72); place(dup(pot, "pot_d", c), 5.24, 13.52, z + .10, 75, (97, 12), .60, .02)
    # stepping block in front of the door
    st = Buf(); box(st, (6.58, Y0 - .28, gz(6.58, Y0 - .28) + .015), (.72, .36, .10), rot(1.2, -.8, 2), bev=.012, r=r); st.obj("shed_step", [conc.m], c)
    print("ROOF ridge", (S["x"], Y0 - .1, RH + .02), (S["x"], Y1 + .07, RH + .02), "eave z", EH, "floor", FL)
