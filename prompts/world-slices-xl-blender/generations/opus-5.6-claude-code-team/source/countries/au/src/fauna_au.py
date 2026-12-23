"""emus (own model), a camel string for the beach (Microsoft Rocketbox camel, MIT, walk cycle by agent 2) and the sand that a landing kangaroo throws up.
blender -b --python countries/au/src/fauna_au.py -> countries/au/assets/fauna.blend : pose_emu_walk (16), pose_emu_stand (3), pose_camel (16), pose_puff (45)
place(...) puts them into the country"""
import sys, math, numpy as np; R0 = r"{{FOLDER}}"; sys.path[:0] = [R0 + r"\countries\ke\src", R0 + r"\countries\au\src"]
from a5 import *
TAU = 2*math.pi; STRIDE = 1.27; CSTRIDE = 1.42
def cat(P, n):
    P = np.asarray(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); u = np.linspace(0, len(P)-1-1e-6, n); i = u.astype(int); t = (u-i)[:, None]; a, b, c, d = Q[i], Q[i+1], Q[i+2], Q[i+3]; return .5*(2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3)
def ellp(c, r, rx, u, v): p = np.stack([r[0]*np.sin(v)*np.cos(u), r[1]*np.sin(v)*np.sin(u), r[2]*np.cos(v)], -1); ca, sa = math.cos(rx), math.sin(rx); return np.stack([p[..., 0], p[..., 1]*ca - p[..., 2]*sa, p[..., 1]*sa + p[..., 2]*ca], -1) + np.array(c, float)
def emu_mats():
    n = mat("au_emu_feather"); t, u = n.attr("tint"), n.attr("along"); c = n.mix(t, (.022, .016, .012), (.105, .074, .050)); c = n.mix(n.mul(n.ss(u, .45, 1.0), .8), c, (.190, .140, .095)); n.out(n.bsdf(c, .72, spec=.25)); simple("au_emu_body", (.040, .030, .024), .9)
    n = mat("au_emu_skin"); z = n.sep(n.obj())[2]; x = n.m("ABSOLUTE", n.sep(n.obj())[0]); st = n.noise(n.v("MULTIPLY", n.obj(), (1, 1, .22)), 70, 3, .6); bl = n.mul(n.ss(x, .016, .030), n.mul(n.ss(z, 1.30, 1.42), n.ss(z, 1.70, 1.60))); c = n.mix(n.mul(bl, n.ss(st, .62, .46)), n.mix(st, (.014, .012, .011), (.052, .043, .036)), (.045, .085, .115)); n.out(n.bsdf(c, .8, normal=n.bump(st, .006))); n = mat("au_emu_leg"); n.out(n.bsdf(n.mix(n.noise(n.obj(), 40, 3, .6), (.050, .043, .036), (.125, .105, .085)), .75)); simple("au_emu_eye", (.10, .028, .008), .06); simple("au_emu_beak", (.018, .017, .016), .35)
    return [bpy.data.materials["au_emu_"+k] for k in ("feather", "body", "skin", "leg", "eye", "beak")]
def emu(c, name, M, ph=None, neck="up", seed=4):
    g = np.random.default_rng(seed); mb = MB(); bob = 0 if ph is None else .014*math.sin(2*TAU*ph); B = np.array([0, 0, bob]); parts = [((0, -.10, 1.04), (.235, .43, .25), .10), ((0, .20, 1.10), (.165, .25, .19), -.25), ((0, -.42, .99), (.15, .24, .19), .55)]
    U, V_ = np.meshgrid(np.linspace(0, TAU, 21), np.linspace(.02, math.pi-.02, 11)); [mb.grid(ellp(np.array(p)+B, np.array(r)*.93, rx, U, V_), 1) for p, r, rx in parts]
    fw = 0 if ph is None else .035*math.sin(2*TAU*ph + .8)
    N = {"up": [(0, .30, 1.12), (0, .43, 1.22), (0, .47, 1.40), (0, .50, 1.56), (0, .545+fw, 1.685)], "side": [(0, .30, 1.12), (.02, .43, 1.22), (.03, .46, 1.40), (.05, .47, 1.55), (.085, .49, 1.67)], "down": [(0, .30, 1.08), (0, .47, 1.05), (0, .62, .82), (0, .70, .50), (0, .755, .235)]}[neck]; X = cat(np.array(N) + B*(neck != "down"), 22); rn = np.interp(np.linspace(0, 1, 22), [0, .25, .6, 1], [.115, .068, .044, .036]); mb.tube(X, rn, 12, 2)
    hd = {"up": (0, 1, -.10), "side": (.80, .60, -.08), "down": (0, .50, -.87)}[neck]; hd = np.array(hd)/np.linalg.norm(hd); H = X[-1] + hd*.045 + (0, 0, .012); sd = np.cross(hd, (0, 0, 1)); sd /= np.linalg.norm(sd); up = np.cross(sd, hd); fr = lambda a, b, c_: H + sd*a + hd*b + up*c_
    for (a, b, c_), r in (((0, 0, .004), (.036, .062, .040)), ((0, .045, -.004), (.026, .040, .026))): p = ellp((0, 0, 0), r, 0, U[::2], V_[::2]); mb.grid(H + (sd*a + hd*b + up*c_) + p[..., :1]*sd + p[..., 1:2]*hd + p[..., 2:]*up, 2)
    mb.tube(cat([fr(0, .065, -.004), fr(0, .105, -.008), fr(0, .150, -.022)], 6), np.array([.020, .018, .015, .012, .008, .003]), 8, 5); [mb.grid(ellp(fr(s*.031, .022, .012), (.009, .009, .009), 0, U[::2], V_[::2]), 4) for s in (-1, 1)]
    for s, p0 in ((1, 0.), (-1, .5)):                                                      # legs: hidden thigh, tibia, joint that points backwards, foot with three toes
        if ph is None: fy, fz, ta = (.05 if s > 0 else -.07), 0., 0.
        else:
            q = (ph + p0) % 1; w = (q-.6)/.4; fy, fz, ta = (.38 - .76*q/.6, 0., 0.) if q < .6 else (-.38 + .76*(w*w*(3-2*w)), .24*math.sin(math.pi*w)**1.2, -.9*math.sin(math.pi*w)); ta += -.6*max(0, (q-.48)/.12) if .48 < q < .6 else 0
        hp = np.array([s*.095, -.02, .93]) + B; ft = np.array([s*.075, fy, fz + .055]); d = ft - hp; L = min(np.linalg.norm(d), .989); a = math.acos(min(1, L/2/.495)); e = d/np.linalg.norm(d); bk = np.array([0, -1, 0]) - e*(-e[1]); bk /= np.linalg.norm(bk); kn = hp + (e*math.cos(a) + bk*math.sin(a))*.495
        mb.tube(cat([hp + (0, 0, .05), hp*.55+kn*.45, kn], 9), np.array([.085, .080, .070, .058, .046, .036, .028, .024, .026]), 9, 3); mb.tube(cat([kn, kn*.5+ft*.5, ft], 7), np.array([.027, .021, .018, .017, .017, .019, .024]), 8, 3)
        for x, l in ((0, .165), (-.45, .12), (.45, .12)): t1 = ft + np.array([math.sin(x)*l, math.cos(x)*l*math.cos(ta), -.040 + math.sin(ta)*l*.9]); mb.tube(cat([ft + (0, 0, -.018), ft*.5+t1*.5 + (0, 0, .004), t1], 5), np.array([.020, .017, .015, .012, .004]), 6, 3)
    mb_n = sum(map(len, mb.v)); k = 1900; w = np.array([.50, .24, .26]); which = g.choice(3, k, p=w); P, N_ = np.zeros((k, 3)), np.zeros((k, 3))          # long loose double feathers that hang from the back
    for i, (p, r, rx) in enumerate(parts): m = which == i; u, v = g.uniform(0, TAU, m.sum()), np.arccos(g.uniform(-.72, 1, m.sum())); P[m] = ellp(np.array(p)+B, r, rx, u, v); q = ellp((0, 0, 0), 1/np.array(r), rx, u, v); N_[m] = q/np.linalg.norm(q, axis=1, keepdims=True)
    f0 = np.array([0, -.62, -.70]) + np.stack([np.sign(P[:, 0])*.35, 0*P[:, 0], 0*P[:, 0]], 1); T = f0 - N_*(f0*N_).sum(1, keepdims=True); T /= np.linalg.norm(T, axis=1, keepdims=True); T = T + g.normal(0, .13, T.shape) + N_*.10; Lf = g.uniform(.15, .31, k)*(1 + .3*(P[:, 1] < -.3)); W = np.cross(T, N_); W /= np.linalg.norm(W, axis=1, keepdims=True); w0 = g.uniform(.006, .012, k); S = []
    for j, (q, ww) in enumerate(((0, .8), (.35, 1.), (.7, .8), (1, .15))): c0 = P + T*(Lf*q)[:, None] + np.array([0, 0, -1])*(Lf*.45*q*q)[:, None]; S += [c0 - W*(w0*ww)[:, None], c0 + W*(w0*ww)[:, None]]
    V = np.stack(S, 1).reshape(-1, 3); b0 = np.arange(k)[:, None]*8; F = np.concatenate([b0 + [2*j, 2*j+1, 2*j+3, 2*j+2] for j in range(3)]); mb.raw(V, F, 0, smooth=True); o = mb.ob(name, c, M); n = len(o.data.vertices); t, al = np.zeros(n, np.float32), np.zeros(n, np.float32); t[-k*8:] = np.repeat(g.random(k), 8); al[-k*8:] = np.tile(np.repeat([0, .35, .7, 1], 2), k)
    for nm, v in (("tint", t), ("along", al)): o.data.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", v)
    return o
def camel(c):
    D = np.load(R0 + r"\countries\eg\assets\animals.npz"); co, q, t = D["camel_co"]*np.array([-1, -1, 1]), D["camel_q"], D["camel_t"]; uv = np.r_[D["camel_uvt"], D["camel_uvq"]]
    n = mat("au_camel"); E = R0 + r"\countries\au\assets" + "\\"; im = n.img(E + "camel_col.jpg")[0]; r = n.rnd(); k = n.hsv(im, .5, .95, n.add(.80, n.mul(r, .45))); n.out(n.bsdf(k, .88, normal=n.bump(n.noise(n.obj(), 38, 4, .7), .012), spec=.25)); cl = mat("au_camel_cloth"); y = cl.sep(cl.obj())[1]; cl.out(cl.bsdf(cl.ramp(cl.m("FRACT", cl.mul(y, 3.1)), [(0, (.235, .040, .028)), (.44, (.34, .235, .085)), (.50, (.235, .040, .028)), (.62, (.045, .055, .095)), (.72, (.235, .040, .028)), (.94, (.36, .31, .22))], "CONSTANT"), .9)); simple("au_camel_wood", (.17, .095, .05), .7); simple("au_camel_rope", (.40, .30, .18), .9); M = [bpy.data.materials[k] for k in ("au_camel", "au_camel_cloth", "au_camel_wood", "au_camel_rope")]; bobs = []
    for i in range(16):
        v = co[i]; mb = MB(); f = [tuple(x) for x in t] + [tuple(x) for x in q]; mb.raw(v, f, 0, smooth=True); top = lambda y: v[(np.abs(v[:, 1]-y) < .14) & (np.abs(v[:, 0]) < .14), 2].max(); bob = float(top(-.02)); bobs.append(bob)
        xs = np.linspace(-1, 1, 15); ys = np.linspace(-.60, .52, 9); G = np.stack([np.stack([np.sin(xs*1.45)*.40*(1 + .05*np.sin(xs*9 + y*7)), np.full(15, y), top(y) + .03 - (1-np.cos(xs*1.45))*.70 - .18*np.abs(xs)**3], 1) for y in ys]); mb.grid(G, 1)
        for s in (-1, 1):
            for y in (-.42, .34): mb.beam((s*.30, y, bob-.42), (-s*.07, y, bob+.24), .04, .05, 2)
            mb.beam((s*.25, -.50, bob-.22), (s*.25, .44, bob-.22), .045, .045, 2); mb.tube(cat([(s*.29, .05, bob-.12), (s*.42, .16, bob-.45), (s*.40, .20, bob-.70)], 6), .012, 5, 3); mb.beam((s*.33, .20, bob-.72), (s*.47, .20, bob-.72), .05, .02, 2)
        mb.box((0, -.03, bob+.08), (.40, .62, .12), 1); hd = v[v[:, 1] > v[:, 1].max()-.10].mean(0); X = cat([hd + (0, -.10, .02), hd*.6 + np.array([0, .10, .4*bob-.42]), (0, .42, bob-.05)], 12); mb.tube(X, .010, 4, 3); o = mb.ob(f"pose_camel_{i:02d}", c, M); lay = o.data.uv_layers.get("UVMap") or o.data.uv_layers.new(name="UVMap"); a = np.zeros(len(o.data.loops)*2, np.float32); lay.data.foreach_get("uv", a); a[:len(uv)*2] = uv.ravel(); lay.data.foreach_set("uv", a)
    c["bob"] = bobs
def puffs(c, N=45, seed=2):
    g = np.random.default_rng(seed); n = mat("au_puff_dust"); a = n.attr("al"); fc = n.new("ShaderNodeLayerWeight"); fc.inputs[0].default_value = .5; f = n.sub(1, fc.outputs[1]); q = n.mul(n.mul(a, n.m("POWER", f, 1.7)), n.ss(n.noise(n.pos(), 5.5, 4, .65), .30, .72)); q = n.mul(q, n.sub(1, n.geo()["Backfacing"])); n.out(n.mixs(q, n.shader("BsdfTransparent"), n.adds(n.shader("BsdfDiffuse", Color=(.40, .24, .135)), n.shader("BsdfTranslucent", Color=(.34, .20, .11))))); gr = mat("au_puff_sand"); gr.out(gr.bsdf(gr.mix(gr.rnd(), (.30, .125, .050), (.46, .24, .115)), .9)); M = [bpy.data.materials["au_puff_dust"], bpy.data.materials["au_puff_sand"]]
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); sv = np.array([v.co[:] for v in bm.verts]); sf = np.array([[v.index for v in f_.verts] for f_ in bm.faces if f_.calc_center_median().z > -.12]); bm.free(); K = 110; push = g.random(K) < .62; t0 = np.where(push, .11 + g.uniform(0, .04, K), g.uniform(0, .02, K)); an_ = g.uniform(0, TAU, K); sp = np.where(push, g.uniform(.7, 3.6, K), g.uniform(.4, 1.6, K)); vy = np.where(push, -np.abs(np.cos(an_*.35))*sp, np.sin(an_)*sp); vx = np.where(push, g.normal(0, .45, K), np.cos(an_)*sp); vz = np.where(push, g.uniform(.5, 2.7, K), g.uniform(.5, 1.6, K)); p0 = np.stack([g.choice([-.12, .12], K) + g.normal(0, .03, K), g.uniform(-.14, .08, K), 0*an_ + .01], 1); s = g.uniform(.0025, .0085, K)
    tet = np.array([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)])*.75; tf = np.array([(0, 1, 2), (0, 3, 1), (0, 2, 3), (1, 3, 2)]); B = [(g.uniform(-.16, .16), g.uniform(-.25, .05), g.uniform(.0, .13), g.uniform(.34, .60), g.uniform(-.60, -.1), g.uniform(.04, .16), g.uniform(0, 9, 3)) for _ in range(2)]          # few shells: a ray that meets more than 12 to 24 see-through faces turns black
    for i in range(N):
        t = (i-3)/30.; nm = f"pose_puff_{i:02d}"
        if i < 3 or i > 40: mesh(nm, np.array([(0, 0, -3), (.001, 0, -3), (0, .001, -3)]), [(0, 1, 2)], c, M); continue
        q = np.clip(t - t0, 0, None); P = p0 + np.stack([vx*q*(1-.25*q), vy*q*(1-.25*q), vz*q - 4.9*q*q], 1); P[:, 2] = np.maximum(P[:, 2], .004); fade = np.clip((38-i)/12, 0, 1)*(t > t0); V = (P[:, None] + tet[None]*(s*fade)[:, None, None]).reshape(-1, 3); F = [tuple(x) for x in (tf[None] + 4*np.arange(K)[:, None, None]).reshape(-1, 3)]; al = [np.zeros(len(V))]; mi = [1]*len(F); k0 = len(V); Vs = [V]
        for x, y, tb, r, dv, up, ph in B:
            a_ = t - tb
            if a_ <= .01 or i > 33: continue
            e = 1-math.exp(-3.2*a_); R_ = .05 + r*e; ns = 1 + .22*np.sin(sv @ np.array([3.1, 2.3, 1.7]) + ph[0]) + .16*np.sin(sv @ np.array([-2.2, 4.6, 3.9]) + ph[1]); W = sv*ns[:, None]*np.array([1, 1.25, .62])*R_ + np.array([x*(1+e), y + dv*e, .03 + up*e]); Vs.append(W); F += [tuple(int(v)+k0 for v in f_) for f_ in sf]; mi += [0]*len(sf); al.append(np.clip(W[:, 2]/.11, 0, 1)*.72*min(1, a_/.05)*math.exp(-2.1*a_)*min(1, (34-i)/8)); k0 += len(sv)
        o = mesh(nm, np.concatenate(Vs), F, c, M, None, dict(al=np.concatenate(al).astype(np.float32)), mi); o.visible_shadow = False; o.data.polygons.foreach_set("use_smooth", np.array(mi) == 0)
def dust_light():
    """dust scatters light all through: shade the puffs as if they faced the sky, paler and thinner, so no side turns into a brown lump"""
    m = bpy.data.materials["au_puff_dust"]; t = m.node_tree; up = t.nodes.new("ShaderNodeCombineXYZ"); up.inputs[2].default_value = 1.
    for q in list(t.nodes):
        if q.type == "BSDF_DIFFUSE": q.inputs["Color"].default_value = (.62, .37, .21, 1); t.links.new(up.outputs[0], q.inputs["Normal"])
        elif q.type == "BSDF_TRANSLUCENT": q.inputs["Color"].default_value = (.30, .17, .09, 1)
        elif q.type == "MIX_SHADER" and q.inputs[0].links: s = q.inputs[0].links[0].from_socket; k = t.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = .95; t.links.new(s, k.inputs[0]); t.links.new(k.outputs[0], q.inputs[0])
def place(cols, Z, g, A_roo_src, pos, ph, N15, scale, step):
    """pos (n, NS, 3), ph (n, NS) of the hopping mob -> three puffs per animal that take turns, each stands where the feet came down"""
    A, _ = append("countries/au/assets/fauna.blend", ["pose_emu_walk", "pose_emu_stand", "pose_camel", "pose_puff"]); MAIN, NEAR = cols["MAIN"], cols["NEAR"]; dust_light(); f = frames(); n = len(pos); P_, Y_, H_ = [], [], []; ph0 = ph[:, 0]; hd = heading(pos)
    for j in range(3):
        pp = (ph + 9 - 45*j)/3.; k = np.floor(pp/45. + 1e-6); fl = (135*k + 45*j - ph0[:, None])*1800./N15; u = (fl % 1800)/STEP; i0 = np.minimum(u.astype(int), NS-2); w = (u - i0)[..., None]; r_ = np.arange(n)[:, None]; b = pos[r_, i0]*(1-w) + pos[r_, i0+1]*w; y = hd[r_, i0]; b = b + np.stack([-np.sin(y), np.cos(y), 0*y], -1)*(.93*scale)[:, None, None]; b[..., 2] = Z(b[..., 0], b[..., 1]); P_.append(b); Y_.append(y); H_.append(pp)
    herd("au_roo_dust", A["pose_puff"], NEAR, np.concatenate(P_), np.concatenate(Y_), np.concatenate(H_), 0, 45, np.tile(scale, 3)*1.15)
    return A
def walkers(name, src, coll_, Z, pts, N, gap, laps, stride, poses, g, sc=(.95, 1.08), off=.0, s0=0.):
    """animals one behind the other on a closed course; whole number of steps, so frame 1801 = frame 1"""
    from kit import loop_course, off_course
    at, L = loop_course(pts); f = frames(); s = s0 + gap*np.arange(N)[:, None]*(1 if np.isscalar(gap) else 1) + g.uniform(-.25, .25, (N, 1))*gap + laps*L*(f-1)[None]/1800; xy = off_course(at, s, np.repeat(g.uniform(-off, off, N)[:, None], NS, 1), L); pos = np.dstack([xy, Z(xy[..., 0], xy[..., 1])]); sc_ = g.uniform(*sc, N); cyc = np.round(laps*L/(stride*sc_.mean()))*poses; phase = cyc*(f-1)[None]/1800 + g.uniform(0, poses, (N, 1)); herd(name, src, coll_, pos, heading(pos), phase, 0, poses, sc_); print("WALK", name, N, "course", round(L), "m, speed", round(laps*L/60, 2)); return pos, phase, sc_
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene.collection; C = {k: coll(k, S) for k in ("pose_emu_walk", "pose_emu_stand", "pose_camel", "pose_puff")}; M = emu_mats()
    [emu(C["pose_emu_walk"], f"pose_emu_walk_{i:02d}", M, i/16) for i in range(16)]; [emu(C["pose_emu_stand"], f"pose_emu_stand_{i}", M, None, k, 5+i) for i, k in enumerate(("up", "down", "side"))]; camel(C["pose_camel"]); puffs(C["pose_puff"])
    for k, c in C.items(): print("FAUNA", k, len(c.objects), "tris", sum(tris(o.data) for o in c.objects))
    ws.save("countries/au/assets/fauna.blend")
