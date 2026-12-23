"""the deep half of the cut faces as real rock: relief carved from the painted section (strata.py), basalt columns in the two flows that have them,
and the big finds that read from 600 m. Everything stays behind the cut plane, because the neighbouring slice touches it when the world is closed.
order: Sec(...) per face -> features register pockets and holes -> carve() -> features build themselves on the carved surface (first half / second half of a generator)"""
import sys; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src"]; sys.path.append(r"{{FOLDER}}\shared")
from kit import *; import people as pp, mats as MT, water as wt
from mathutils.bvhtree import BVHTree
HF, RR, PI = ws.HALF, ws.R, math.pi; UP = np.array([0, 0, 1.])
ss = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1)); nz = lambda x, y, o=4, s=0: wd.fbm(np.asarray(x, float), np.asarray(y, float), o, s)
class Sec:
    """one cut face. a = metres along it (radius, or arc on the rim), z up, o = metres out of the plane (negative = into the rock)"""
    def __init__(s, cc, side):
        s.cc, s.side, s.rim = cc, side, side == "rim"; sg = -1 if side == "in" else 1; s.sg = sg; s.AL, s.NR = np.array([sg*math.sin(HF), math.cos(HF), 0]), np.array([sg*math.cos(HF), -math.sin(HF), 0]); q = np.load(P(f"countries/{cc}/assets/deep_{side}.npz"))
        s.h, s.mask, s.ext, s.span, s.s, s.kinds = q["hb"].astype(np.float32), q["mask"]/255., q["ext"], q["span"], q["s"], [str(k) for k in q["kinds"]]; s.pock, s.holes, s.keep = [], [], []; s.bv = None
    def w(s, a, z, o):
        a, z, o = np.broadcast_arrays(*[np.asarray(v, float) for v in (a, z, o)])
        if s.rim: t = a/RR; return np.stack([(RR+o)*np.sin(t), (RR+o)*np.cos(t), z], -1)
        return s.AL*a[..., None] + UP*z[..., None] + s.NR*o[..., None]
    def un(s, X):
        if s.rim: return np.arctan2(X[:, 0], X[:, 1])*RR, X[:, 2], np.hypot(X[:, 0], X[:, 1]) - RR
        return X @ s.AL, X[:, 2], X @ s.NR
    def n(s, a): return np.array([math.sin(a/RR), math.cos(a/RR), 0]) if s.rim else s.NR
    def t(s, a): return np.array([math.cos(a/RR), -math.sin(a/RR), 0]) if s.rim else s.AL
    def M(s, a, z, o): O, A, N = s.w(a, z, o), s.t(a), s.n(a); return Matrix(((A[0], UP[0], N[0], O[0]), (A[1], UP[1], N[1], O[1]), (A[2], UP[2], N[2], O[2]), (0, 0, 0, 1)))
    def yaw(s, a, into=True): N = s.n(a)*(-1 if into else 1); return math.degrees(math.atan2(N[0], N[1]))
    def px(s, m, a, z):
        nz_, nx = m.shape; a0, a1, z0, z1 = s.ext; u, v = np.clip((a-a0)/(a1-a0)*nx - .5, 0, nx-1.001), np.clip((z0-z)/(z0-z1)*nz_ - .5, 0, nz_-1.001); i, j = u.astype(int), v.astype(int); f, g = u-i, v-j
        return (m[j, i]*(1-f) + m[j, i+1]*f)*(1-g) + (m[j+1, i]*(1-f) + m[j+1, i+1]*f)*g
    def bed(s, kind, a, k=0):
        """top and bottom of the k-th bed of a kind at a"""
        j = [i for i, q in enumerate(s.kinds) if q == kind][k]; t, b = s.span[j]; ok = ~np.isnan(t); return np.interp(a, s.s[ok], t[ok]), np.interp(a, s.s[ok], b[ok])
    def bottom(s, a): return -wd.depth(np.full_like(np.atleast_1d(np.asarray(a, float)), RR) if s.rim else np.atleast_1d(np.asarray(a, float)))
    def carve(s, ob):
        me = ob.data; X = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", X); X = X.reshape(-1, 3).astype(float); a, z, o = s.un(X); d = -s.px(s.h, a, z)*s.px(s.mask, a, z); 
        for f in s.pock: d = f(a, z, d)
        e0, e1 = (np.minimum(a+471.2, 471.2-a),)*2 if s.rim else (a-60, 1200-a); fade = ss(e0, 0, 12)*ss(e1, 0, 12)*ss(z - s.bottom(a), 1, 14)
        if s.side == "in": fade = fade*(1 - ss(a, 588, 600)*ss(a, 812, 800)*ss(z, -80, -67))                # the near patch joins here
        s.fade = fade; d = d*fade; Y = s.w(a, z, np.minimum(o, 0)*(1 - .6*s.px(s.mask, a, z)) - d); me.vertices.foreach_set("co", Y.astype(np.float32).ravel())
        if s.holes:
            import bmesh; bm = bmesh.new(); bm.from_mesh(me); c = np.array([f.calc_center_median() for f in bm.faces]); ca, cz, _ = s.un(c); k = np.zeros(len(c), bool); [k.__ior__(h(ca, cz)) for h in s.holes]; bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(k)[0]], context="FACES"); bm.to_mesh(me); bm.free()
        me.update(); v = [tuple(q) for q in Y]; s.bv = BVHTree.FromPolygons(v, [tuple(p.vertices) for p in me.polygons]) if not s.holes else BVHTree.FromPolygons([tuple(q.co) for q in me.vertices], [tuple(p.vertices) for p in me.polygons]); print("CARVED", ob.name, "depth", round(float(d.mean()), 2), round(float(d.max()), 1), flush=True)
    def surf(s, a, z, miss=-3.):
        """where the rock is"""
        a, z = np.broadcast_arrays(np.atleast_1d(np.asarray(a, float)), np.atleast_1d(np.asarray(z, float))); W = s.w(a, z, 12.).reshape(-1, 3); r = np.full(len(W), miss)
        for i, (p, q) in enumerate(zip(W, a.ravel())):
            h = s.bv.ray_cast(Vector(p), Vector(-s.n(q)), 60.); r[i] = 12.-h[3] if h[0] is not None else miss
        return r.reshape(a.shape)
SHAPE = {1: [(-1, -.35), (-.93, .12), (-.70, .30), (-.62, .74), (-.36, .92), (-.20, .52), (.08, .60), (.22, 1.0), (.50, .82), (.60, .38), (.88, .52), (1, .12), (.90, -.42), (.52, -.60), (.10, -.95), (-.30, -.74), (-.66, -.90)],
 2: [(-1, .20), (-.80, .62), (-.45, .50), (-.25, .95), (.10, .78), (.35, .98), (.62, .55), (.95, .60), (1, .05), (.78, -.35), (.55, -.92), (.15, -.70), (-.25, -1), (-.60, -.62), (-.92, -.55)],
 3: [(-1, -.10), (-.86, .48), (-.55, .42), (-.40, .88), (-.05, 1), (.18, .62), (.46, .70), (.70, 1), (.92, .46), (.82, .10), (1, -.30), (.70, -.80), (.30, -.62), (-.10, -.98), (-.52, -.72), (-.80, -.80)],
 4: [(-.95, .05), (-1, .55), (-.62, .80), (-.35, .48), (0, .70), (.30, 1), (.58, .66), (.66, .25), (1, .30), (.96, -.30), (.60, -.55), (.35, -1), (-.10, -.80), (-.45, -.95), (-.70, -.45)]}
def rho(ph, seed=0, p=2.4, rag=.12):
    """outline in unit space, by hand (seed % 10 in SHAPE) or a plain rounded one, always ragged"""
    k = seed % 10
    if k in SHAPE: q = np.array(SHAPE[k]); an = np.arctan2(q[:, 1], q[:, 0]); o = np.argsort(an); r = np.interp(np.asarray(ph), an[o], np.hypot(*q.T)[o], period=2*PI)
    else: r = (np.abs(np.cos(ph))**p + np.abs(np.sin(ph))**p)**(-1/p)
    return r*(1 + rag*nz(np.cos(ph)*2.3+9+seed, np.sin(ph)*2.3+4, 4, seed) + rag*.6*nz(np.cos(ph)*8+seed, np.sin(ph)*8, 4, seed+1))
def outl(ph, ra, rz, seed, k=0., p=2.4, rag=.12):
    """outline in metres round 0, pushed out by k metres"""
    r = rho(ph, seed, p, rag); n = np.stack([np.cos(ph)/ra, np.sin(ph)/rz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return ra*r*np.cos(ph) + k*n[..., 0], rz*r*np.sin(ph) + k*n[..., 1]
def inside_(a, z, a0, z0, ra, rz, seed, p=2.4, rag=.12): return np.hypot((a-a0)/ra, (z-z0)/rz)/rho(np.arctan2((z-z0)/rz, (a-a0)/ra), seed, p, rag)
def pocket(a0, z0, ra, rz, D, seed=0, rough=.9, p=2.6, rag=.12, soft=.09):
    """ledge cut back D metres into the rock"""
    def f(a, z, d): w = ss(inside_(a, z, a0, z0, ra, rz, seed, p, rag), 1+soft, 1-soft*.4); return d*(1-w) + (D + rough*nz(a/6, z/5, 4, seed+3))*w
    return f
def band(path, D, seed=0, w=6.):
    """groove along a path of (a, z, half width)"""
    p = np.asarray(path, float)
    def f(a, z, d):
        k = (a > p[:, 0].min()-40) & (a < p[:, 0].max()+40) & (z > p[:, 1].min()-40) & (z < p[:, 1].max()+40); q = np.full(len(a), 9.)
        if k.any(): dd = np.hypot(a[k][:, None]-p[None, :, 0], z[k][:, None]-p[None, :, 1]) - p[None, :, 2]; q[k] = dd.min(1)/w
        t = ss(q, 1.0, .1); return d*(1-t) + (np.maximum(D, .5*d) + .6*nz(a/5, z/5, 3, seed))*t
    return f
def mb_ob(nm, mb, c, ms): return mb.ob(nm, c, [bpy.data.materials[m] for m in ms])
def lamp(c, nm, p, e, col=(1, .72, .42), r=.6, ty="POINT", d=None, ang=None, vis=False):
    l = bpy.data.lights.new(nm, ty); l.energy, l.color, l.shadow_soft_size = e, col, r; o = bpy.data.objects.new(nm, l); o.location = p; c.objects.link(o); o.visible_glossy = vis
    if d is not None: o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector(d).to_track_quat("-Z", "Y")
    if ang and ty == "SPOT": l.spot_size, l.spot_blend = ang, .5
    return o
def person(sec, nm, kind, act, i, a, z, o, turn=0, c=None, lod="1", sc=1.):
    ks = pp.META["kinds"][kind]; q = ks.get(act, ks["stand"])[lod]; ids = sorted({v[4:].rsplit("_", 3)[0] for v in q})
    try: return pp.place(ids[i % len(ids)], act if act in ks else "stand", tuple(sec.w(a, z, o)), sec.yaw(a) + turn, int(lod), c, scale=sc, name=nm)
    except Exception as ex: print("PERSON", nm, ex)
# ---------------------------------------------------------------- materials
_mat0 = mat
def mat(name):
    """a second room with the same material must not throw the first one's away (it would turn white): the double is built on a scrap material"""
    if not bpy.data.materials.get(name): return _mat0(name)
    n = _mat0("deep_scrap"); return n
def rockmat(name, a, b, dark=(.030, .022, .018), tex="rock_face_03", wet=0., size=9., band_=.5, fog=None, tint_attr=False):
    """broken rock without any stretch: box projection in slice space, beds as faint bands, soot and damp"""
    n = mat(name); p = n.obj(); x, y, z = n.sep(p); c1, h1 = MT.tx(n, tex, p, size, box=.35); big, mid, fin = n.noise(p, .045, 5, .6), n.noise(p, .33, 6, .65), n.noise(p, 2.1, 5, .65)
    lay = n.noise(n.comb(n.mul(x, .01), n.mul(y, .01), n.add(n.mul(z, .55), n.mul(big, 5))), 1, 5, .65); c = n.mix(n.ss(n.add(n.mul(lay, band_), n.mul(mid, 1-band_)), .36, .64), a, b); g = n.add(n.mul(n.bw(c1), 4.6), .22); c = n.mix(1, c, n.comb(g, g, g), "MULTIPLY"); c = n.hsv(c, .5, 1, n.remap(fin, .3, .7, .72, 1.3))
    cr = n.vor(n.v("ADD", p, n.scale(n.noise(p, .6, 4, color=True), 1.6)), .32, "DISTANCE_TO_EDGE"); ck = n.mul(n.ss(cr, .045, 0), n.ss(big, .42, .56)); c = n.mix(n.mul(ck, .75), c, dark)
    if tint_attr: t = n.attr("tint"); c = n.hsv(c, n.remap(t, 0, 1, .49, .51), n.remap(t, 0, 1, .75, 1.15), n.remap(n.m("FRACT", n.mul(t, 7.7)), 0, 1, .62, 1.38))
    h = n.add(n.add(n.mul(h1, 1.0), n.mul(mid, 1.4)), n.sub(n.mul(fin, .35), n.mul(ck, .9))); r = .9
    if wet: s = n.mul(n.ss(n.noise(n.scale(p, (.5, .5, .06)), 1, 4), .45, .62), wet); c = n.hsv(c, .5, 1.1, n.remap(s, 0, 1, 1, .5)); r = n.mixf(s, .85, .16)
    if fog: c = n.mix(n.mul(n.ss(n.attr("od"), fog[1], fog[2]), fog[3]), c, fog[0])
    return n.out(n.bsdf(c, r, normal=n.bump(h, .45, 1.), spec=.35))
def basalt(name="deep_basalt"):
    n = mat(name); p = n.obj(); x, y, z = n.sep(p); t = n.attr("tint"); t2 = n.m("FRACT", n.mul(t, 9.13)); a, b, f = n.noise(p, .035, 4, .6), n.noise(p, .5, 6, .66), n.noise(p, 3.2, 4, .65); c = n.mix(n.add(n.mul(t, .55), n.mul(b, .45)), (.034, .033, .036), (.135, .125, .115)); chis = n.noise(n.comb(n.mul(t, 60), 0, n.mul(z, 1.5)), 1, 4, .7)
    c = n.mix(n.mul(n.ss(n.add(b, n.mul(n.sub(a, .5), 1.2)), .54, .68), .8), c, (.25, .125, .058)); c = n.mix(n.mul(n.ss(n.noise(n.scale(p, (.45, .45, .035)), 1, 5, .65), .56, .70), .6), c, (.33, .28, .21)); up = n.ss(n.sep(n.nrm())[2], .55, .85); c = n.mix(n.mul(up, .85), c, n.mix(n.ss(f, .4, .6), (.30, .25, .18), (.16, .175, .09)))
    c = n.hsv(c, .5, 1, n.mul(n.remap(f, .3, .7, .78, 1.22), n.remap(chis, .3, .7, .72, 1.25))); return n.out(n.bsdf(c, .86, normal=n.bump(n.add(n.mul(chis, 1.5), n.add(n.mul(b, 1.1), n.mul(f, .45))), .22, 1.), spec=.35))
def magma(name="deep_magma", power=3.4):
    """slow melt under a broken crust: rafts of every size, seams that open and close, dull red where the crust is thick"""
    n = mat(name); p = n.obj(); hot = n.attr("hot"); w1 = n.v("ADD", p, n.scale(n.noise(p, .11, 5, color=True), 13.)); w2 = n.v("ADD", w1, n.scale(n.noise(p, .55, 4, color=True), 2.6)); a, b, f = n.noise(p, .06, 5, .6), n.noise(p, .9, 6, .7), n.noise(w1, .22, 5, .62)
    wd_ = n.add(.12, n.mul(n.ss(a, .36, .66), 1.5)); e1 = n.m("DIVIDE", n.vor(w2, .075, "DISTANCE_TO_EDGE"), wd_); e2 = n.m("DIVIDE", n.vor(w2, .24, "DISTANCE_TO_EDGE"), wd_); seam = n.m("MAXIMUM", n.ss(e1, .13, 0), n.mul(n.mul(n.ss(e2, .10, 0), n.ss(f, .46, .60)), .7)); pool = n.ss(n.add(n.mul(a, .6), n.mul(f, .4)), .57, .68)
    q = n.mul(hot, n.m("MAXIMUM", n.mul(seam, .85), n.mul(pool, n.remap(b, .3, .7, .45, 1.)))); q = n.mul(q, n.remap(b, .3, .7, .62, 1.15)); col = n.ramp(q, [(0, (.08, .003, .0)), (.25, (.50, .022, .001)), (.55, (1, .11, .006)), (.85, (1, .27, .025)), (1, (1, .52, .12))]); c = n.mix(n.ss(b, .35, .65), (.016, .012, .011), (.080, .050, .040))
    n.out(n.bsdf(c, .8, normal=n.bump(n.sub(n.mul(b, 1.), n.mul(seam, 1.3)), .5), emit=col, estr=n.mul(n.ss(q, .03, 1.0), power))); n.id.cycles.emission_sampling = "NONE"; return n.id
def glow(name, col, e): n = mat(name); n.out(n.shader("Emission", Color=col, Strength=e)); n.id.cycles.emission_sampling = "NONE"; return n.id
def bone(name="deep_bone", a=(.44, .33, .22), b=(.82, .72, .55)): n = mat(name); p = n.obj(); q = n.noise(p, .9, 6, .7); f = n.noise(p, 5, 4, .7); n.out(n.bsdf(n.hsv(n.mix(n.ss(q, .34, .66), a, b), .5, 1, n.remap(f, .3, .7, .75, 1.18)), .72, normal=n.bump(n.add(q, n.mul(f, .3)), .16), spec=.3)); return n.id
def lakemat(name, deep=(.004, .055, .062), shal=(.03, .36, .34), e=.55):
    n = mat(name); p = n.obj(); g = n.attr("lit"); r = n.add(n.mul(n.noise(n.scale(p, (1, .8, 1)), .5, 4, .6), 1.), n.mul(n.noise(p, 2.4, 3), .2)); c = n.mix(g, deep, shal); return n.out(n.bsdf(c, .045, normal=n.bump(r, .10), spec=.5, emit=c, estr=n.mul(g, e)))
def crystal(name="deep_crystal", col=(.93, .86, .74)):
    n = mat(name); p = n.obj(); a = n.noise(n.scale(p, (.4, .4, .4)), 1, 5, .6); lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .35; f = lw.outputs[1]; c = n.mix(n.ss(a, .35, .65), tuple(v*.55 for v in col), col); return n.out(n.bsdf(c, .16, normal=n.bump(a, .15), spec=.6, sss=.35, sssr=(1.2, .8, .5), emit=c, estr=n.mul(n.add(n.mul(f, .22), .05), 1.0)))
def base_mats():
    simple("deep_wood", (.27, .165, .085), .85, 0, .3, 2.2, .03); simple("deep_steel", (.30, .30, .30), .42, .7, .2, 3); simple("deep_yellow", (.75, .42, .035), .5, .1, .2, 3); simple("deep_rope", (.42, .33, .20), .9, 0, .2, 5); simple("deep_dark", (.018, .015, .014), .95, 0, .3, 2); glow("deep_bulb", (1, .74, .42), 26.); glow("deep_white", (.80, .92, 1.), 14.); simple("deep_cloth", (.72, .69, .60), .9, 0, .15, 1.5); simple("deep_red", (.52, .06, .035), .6, 0, .2, 2)
# ---------------------------------------------------------------- basalt columns
def columns(sec, coll_, seed=0, every=1):
    """a colonnade of real broken prisms in every column flow; its ragged upper third stays as painted rock"""
    ids = [k for k, q in enumerate(sec.kinds) if q == "columns"]; zones = []
    for j, k in enumerate(ids):
        t, b = sec.span[k]; ok = ~np.isnan(t)
        if ok.sum() < 60: continue
        S = sec.s[ok]; T, B_ = [np.convolve(np.pad(q[ok], 20, "edge"), np.ones(41)/41, "valid") for q in (t, b)]; th = T-B_; zones.append((S, B_, T - .36*th))
    def f(a, z, d):
        for S, lo, hi in zones: l, h = np.interp(a, S, lo), np.interp(a, S, hi); w = ss(z, l-.5, l+1.5)*ss(z, h+1., h-1.)*ss(h-l, 4, 8); d = d*(1-w) + 8.6*w
        return d
    sec.pock.insert(0, f); yield
    g = np.random.default_rng(seed + 5); p = 3.35; Q = []
    for iz, (S, lo, hi) in enumerate(zones):
        for j in range(3):
            for a in np.arange(S[0]+3, S[-1]-3, p*every) + (j % 2)*p/2:
                l, h = float(np.interp(a, S, lo)), float(np.interp(a, S, hi)); l = max(l, float(sec.bottom(a)[0]) + 1.); H = h-l
                if H < 5 or any(k(a, .5*(l+h)) for k in sec.keep) or (sec.side == "in" and 590 < a < 810 and h > -82) or (not sec.rim and not 74 < a < 1186) or (sec.rim and abs(a) > 455): continue
                e = (.34, .78, 1.2)[j] + .62*float(nz(a/24, j*3.1, 3, seed+iz)) + .22*float(nz(a/6.5, j*7.7, 2, seed+iz+4)) + g.normal(0, .06); top = l + H*min(max(e, .08), 1.) + (1.2 if e >= 1 else 0); bot = l - .8
                if g.random() < .10 and j == 0: bot = l + H*g.uniform(.1, .35)
                if top - bot < 2: continue
                sl = float(np.interp(a+12, S, lo) - np.interp(a-12, S, lo))/24; tn, z0 = g.random(), bot; R = p/math.sqrt(3)*g.uniform(.93, 1.0); jr = g.normal(0, .055, 6); yw = g.normal(0, .05); oc = -2.05 - j*p*.866 + g.normal(0, .12)
                while z0 < top - .5: z1 = min(top, z0 + g.uniform(4.5, 10.)); z1 = top if top - z1 < 2 else z1; Q.append((a - sl*(z0-l), a - sl*(z1-l), oc + g.normal(0, .05), z0, z1 + (g.normal(0, .12) if z1 >= top else 0), R*g.uniform(.975, 1.), yw, tn, sl, *jr)); z0 = z1
    if not Q: return
    Q = np.array(Q); th = np.arange(6)*PI/3 + PI/6; T = th[None] + Q[:, 6:7]; R = Q[:, 5:6]*(1 + Q[:, 9:15]); ca, co = R*np.cos(T), R*np.sin(T); o = np.minimum(Q[:, 2:3] + co, -.12); lo = sec.w(Q[:, 0:1] + ca, Q[:, 3:4] + Q[:, 8:9]*ca, o); hi = sec.w(Q[:, 1:2] + ca, Q[:, 4:5] + Q[:, 8:9]*ca, o); V = np.concatenate([lo, hi], 1); N = len(Q); i = np.arange(6); k = (i+1) % 6
    F = np.concatenate([np.stack([i, k, k+6, i+6], 1), [[6, 7, 8, 9], [6, 9, 10, 11], [3, 2, 1, 0], [5, 4, 3, 0]]]); F = F if sec.sg > 0 and not sec.rim else F[:, ::-1]; F = (F[None] + 12*np.arange(N)[:, None, None]).reshape(-1, 4); ob = mesh(f"{sec.cc}_deep_columns_{sec.side}", V.reshape(-1, 3), F, coll_, [bpy.data.materials.get("deep_basalt") or basalt()], None, dict(tint=np.repeat(Q[:, 7], 12)), smooth=False); print("COLUMNS", sec.side, N, tris(ob.data), flush=True)
# ---------------------------------------------------------------- caves
def cave(sec, name, c, m, a0, z0, ra, rz, D, prof, floor=None, seed=0, nth=None, nt=36, rough=1.7, bend=(0, 0), p=2.4, end=True, arms=None):
    """opening with a rocky lip that runs D metres into the slab, with side passages (angle, depth 0..1, width, metres). returns the wall as (a, z, o) rings"""
    nth = nth or int(np.clip((ra+rz)*2.9, 90, 330)); g = np.random.default_rng(seed+77); th = np.linspace(0, 2*PI, nth, endpoint=False); X0, Z0 = outl(th, ra, rz, seed, 0, p); X1, Z1 = outl(th, ra, rz, seed, 1., p); nx, nz_ = X1-X0, Z1-Z0; C, Q = np.cos(th), np.sin(th); S = np.r_[0, np.cumsum(np.hypot(np.diff(X0), np.diff(Z0)))]; rings = []
    if arms is None: arms = [(q, g.uniform(.45, .8), g.uniform(.13, .24), min(rz, ra)*g.uniform(.45, .95)) for q in ((.25, 2.6, 3.6, 1.25) if ra > 30 else ())]
    for k, o_ in ((6.5, -1.6), (4.2, .10), (2.2, .75), (.7, .55), (-.1, -.9)):
        k_ = k*(1 + .35*nz(S/9, S*0+seed, 3, seed+8)); a, z = a0 + X0 + k_*nx, z0 + Z0 + k_*nz_; o = np.minimum(sec.surf(a, z) + o_ + (.9*nz(a/2.6, z/2.6, 4, seed+2) if k < 6 else 0), -.12); rings.append(np.stack([a, z, o], 1))
    os_ = rings[-1][:, 2]
    for t in np.linspace(0, 1, nt)[1:]:
        s = prof(t); d = rough*(1.4*nz(S/9, S*0 + t*D/8 + seed, 5, seed+4) + .55*nz(S/2.6, S*0 + t*D/2.4, 3, seed+5))*min(1, t*8)*(.4 + .6*s)
        for q, t0, w, l in arms: d = d + l*np.exp(-(((th-q+PI) % (2*PI) - PI)/w)**2 - ((t-t0)/.13)**2)
        a, z = a0 + X0*s + nx*d + bend[0]*t*t, z0 + Z0*s + nz_*d + bend[1]*t*t
        if floor is not None: fl = floor + .35*nz(a/3, t*D/3, 4, seed+6); k = z < fl; z = np.where(k, fl + .10*(z-fl), z)
        rings.append(np.stack([a, z, os_*(1-t) + t*os_.mean() - D*t], 1))
    if end: q = rings[-1]; m_ = q.mean(0); [rings.append(m_ + (q-m_)*k - [0, 0, D*.03*(1-k)]) for k in (.6, .25, .02)]
    A = np.stack(rings); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=2).mean(1))]; n0, n1 = A.shape[:2]; i, j = np.meshgrid(np.arange(n0-1), np.arange(n1), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (j+1) % n1; F = np.stack([i*n1+j, i*n1+k, (i+1)*n1+k, (i+1)*n1+j], 1); W = sec.w(A[..., 0], A[..., 1], A[..., 2]).reshape(-1, 3)
    q = F[(6*n1 + n1//4)]; nn = np.cross(W[q[1]]-W[q[0]], W[q[3]]-W[q[0]]); F = F if nn @ (sec.w(a0, z0, -D*.2) - W[q[0]]) > 0 else F[:, ::-1]; mesh(name, W, F, c, [bpy.data.materials[m]], np.stack([np.tile(S, n0), np.repeat(L, n1)], 1), dict(od=np.maximum(-A[..., 2], 0).ravel())); return A
def cave_hole(a0, z0, ra, rz, seed, p=2.4):
    def f(a, z): x, y = outl(np.arctan2((z-z0)/rz, (a-a0)/ra), ra, rz, seed, 1.7, p); return np.hypot(a-a0, z-z0) < np.hypot(x, y)
    return f
def drip(sec, name, c, m, A, g, n, L=5., floor=None, r=.5, o_max=-3.):
    """stalactites from the ceiling, stalagmites and a few joined pillars below"""
    mb = MB(); up = A[6:-3]; K = up.shape[1]
    for _ in range(n):
        i, j = g.integers(up.shape[0]), g.integers(int(K*.07), int(K*.43)); a, z, o = up[i, j]
        if o > o_max: continue
        l = L*g.gamma(2.2, .42)*(.5 + .8*float(nz(a/7, o/7, 2, 5)+.5)); rr = r*g.uniform(.5, 1.35)*(.5 + l/L*.7); t = np.linspace(0, 1, 7); bt = z - l; fl = floor if floor is not None else -1e9
        if bt < fl + 1.5 and floor is not None: q = np.linspace(0, 1, 9); mb.tube(sec.w(a + .15*np.sin(q*7), z + .6 - (z+.6-fl+.4)*q, o), rr*(.55 + 1.6*(2*q-1)**2)*(1+.15*np.sin(q*31)), 8, 0); continue
        mb.tube(sec.w(a + g.normal(0, .06)*t*l*.2, z + .5 - (l+.5)*t, o), rr*((1-t)**.8 + .04)*(1 + .12*np.sin(t*23+a)), 7, 0)
        if floor is not None and g.random() < .5: h = l*g.uniform(.25, .75); mb.tube(sec.w(a + g.normal(0, .3), fl - .4 + (h+.4)*t, o), rr*1.5*((1-t)**.6 + .10), 7, 0)
    if mb.v: mb_ob(name, mb, c, [m])
def sheet_(sec, name, c, m, a, o, level, attrs=None):
    A_, O_ = np.meshgrid(a, o, indexing="ij"); V = sec.w(A_, np.full_like(A_, level), O_).reshape(-1, 3); q = wd._quads(len(a), len(o)); up = np.cross(V[q[0][1]]-V[q[0][0]], V[q[0][3]]-V[q[0][0]])[2]; return mesh(name, V, q if up > 0 else q[:, ::-1], c, [bpy.data.materials[m]], np.stack([A_, O_], -1).reshape(-1, 2), {k: f(A_, O_).ravel() for k, f in (attrs or {}).items()})
def stream(sec, name, c, a0, lv, seed):
    """the overflow: a thin veil that clings to the rock, splits, breaks up on ledges and gets lost in spray"""
    n = mat("deep_stream"); u, v, _ = n.sep(n.uv()); fr = n.new("ShaderNodeValue"); d_ = fr.outputs[0].driver_add("default_value").driver; d_.expression = "(frame/30)*7.0"; q = n.comb(n.mul(u, 2.6), n.mul(n.add(v, fr.outputs[0]), .13), 0); a, b = n.noise(q, 1, 6, .72), n.noise(n.comb(n.mul(u, .9), n.mul(n.add(v, n.mul(fr.outputs[0], .8)), .045), 4), 1, 4, .6); e = n.attr("ed"); al = n.mul(n.mul(n.ss(n.add(n.mul(a, .62), n.mul(b, .38)), .44, .62), n.ss(e, 0, .55)), n.remap(v, 0, 150, .85, .22)); n.out(n.mixs(al, n.shader("BsdfTransparent"), n.mixs(.45, n.bsdf((.56, .66, .66), .30, spec=.5), n.shader("BsdfTranslucent", Color=(.60, .72, .72)))))
    zz = np.arange(lv + .25, float(sec.bottom(a0)[0]) + 4, -1.1); V, F, U, E = [], [], [], []
    for k, (off, w0, z1) in enumerate(((0., 1.5, 0.), (1.7, .7, .18), (-1.5, .6, .34))):
        z = zz[int(len(zz)*z1):]; t = np.arange(len(z))*1.1; ax = a0 + off*ss(t, 0, 14) + 2.5*np.sin(z/23) + 1.3*nz(z/9., k*4.1 + 0*z, 3, seed); wd_ = w0*(1 + .9*nz(z/6., k*3.3 + 0*z, 3, seed+2))*(1 + t/70); b0 = len(V)*0 + sum(len(q_) for q_ in V); x = np.linspace(-1, 1, 5); A_ = ax[:, None] + wd_[:, None]*x; Z_ = np.repeat(z[:, None], 5, 1); O_ = np.minimum(np.stack([sec.surf(A_[:, i], Z_[:, i]) for i in range(5)], 1) + .28, -.03); V.append(sec.w(A_, Z_, O_).reshape(-1, 3)); F.append(wd._quads(len(z), 5) + b0); U.append(np.stack([A_ - a0, np.repeat(t[:, None], 5, 1)], -1).reshape(-1, 2)); E.append(np.tile(1 - np.abs(x), len(z)))
    ob = mesh(name, np.concatenate(V), np.concatenate(F), c, [bpy.data.materials["deep_stream"]], np.concatenate(U), dict(ed=np.concatenate(E))); ob.visible_shadow = False; return ob
def lake(sec, c, nm, a0, z0, ra, rz, D=42., seed=0, spill=True, cols=((.30, .22, .15), (.62, .53, .40))):
    """an underground lake: lit from below, stone icicles, a raft with explorers, a stream that runs over the lip and down the cliff"""
    lv = z0 - rz*.40; hol = cave_hole(a0, z0, ra, rz, seed); sec.holes.append(hol); sec.keep.append(lambda a, z: abs(a-a0) < ra+9 and abs(z-z0) < rz+12); sa = a0 - ra*.36; zz = np.arange(lv, float(sec.bottom(sa)[0]) + 10, -3.) if spill else None
    if spill: sec.pock.append(band(np.stack([sa + 2.5*np.sin(zz/23), zz, np.full(len(zz), 3.)], 1), 6.0, seed, 5.))
    yield
    g = np.random.default_rng(seed); rockmat(f"deep_cave_{nm}", *cols, wet=.9, size=8.); lakemat(f"deep_lake_{nm}"); A = cave(sec, f"{sec.cc}_{nm}_wall", c, f"deep_cave_{nm}", a0, z0, ra, rz, D, lambda t: 1.0 + .16*math.sin(t*PI) - .42*t**3, lv - 3.0, seed); drip(sec, f"{sec.cc}_{nm}_drip", c, f"deep_cave_{nm}", A, g, int(260 + ra*4), rz*.36, lv - .5, .8, -4)
    L_ = [(a0 + ra*x, -D*y) for x, y in ((-.55, .34), (.12, .55), (.62, .30), (-.10, .20))]; lit = lambda a, o: np.clip(sum(np.exp(-((a-x)**2 + (o-y)**2)/190.) for x, y in L_) + .10, 0, 1); a = np.arange(a0-ra*1.25, a0+ra*1.25, 1.2); o = np.arange(-D*1.02, -3.4, 1.2); sheet_(sec, f"{sec.cc}_{nm}_water", c, f"deep_lake_{nm}", a, o, lv, dict(lit=lit))
    for i, (x, y) in enumerate(L_[:3]): lamp(c, f"{sec.cc}_{nm}_l{i}", sec.w(x, lv + rz*.62, y), 11000*(ra*rz/1000.), (1, .70, .40) if i != 1 else (.55, .92, 1.), 1.6)
    mb = MB(); W = sec.w; ra_, ro = a0 + ra*.12, -D*.26
    for i in range(9): mb.tube(W([ra_-4, ra_+4], lv+.25, ro - 2 + i*.5), .24, 7, 0)
    [mb.beam(W(ra_+x, lv+.55, ro-2.2), W(ra_+x, lv+.55, ro+2.2), .35, .12, 0) for x in (-3.2, 0, 3.2)]; mb.tube(W(ra_-3.4, [lv+.4, lv+4.6], ro), .09, 6, 0); mb.tube(W(ra_+3.6, [lv+.4, lv+3.4], ro+1), .07, 6, 1); mb.lathe([(0, -.35), (.36, 0), (0, .35)], 10, 2, W(ra_-3.4, lv+4.8, ro)); mb.lathe([(0, -.3), (.3, 0), (0, .3)], 10, 2, W(ra_+3.6, lv+3.6, ro+1))
    for i in range(16):                                                                                                      # string of lamps along the back shore, wooden landing on the right
        x = a0 - ra*.8 + ra*1.6*i/15; mb.tube(W(x, [lv-.4, lv+3.1], -D*.60), .07, 5, 0); mb.lathe([(0, -.26), (.26, 0), (0, .26)], 8, 2, W(x, lv+3.2, -D*.60))
    q = np.linspace(0, 1, 61); mb.tube(W(a0 - ra*.8 + ra*1.6*q, lv + 3.0 - .55*np.abs(np.sin(q*15*PI)), -D*.60), .035, 4, 3); jx = a0 + ra*.66
    [mb.beam(W(jx + i*.55, lv+.8, -7), W(jx + i*.55, lv+.8, -15), .48, .10, 0) for i in range(12)]; [mb.tube(W(jx+x, [lv-2, lv+2.0], y), .13, 6, 0) for x in (0, 3, 6) for y in (-7.4, -11, -14.6)]; mb_ob(f"{sec.cc}_{nm}_raft", mb, c, ["deep_wood", "deep_steel", "deep_bulb", "deep_rope"])
    for i, (x, o_, ac, tu) in enumerate(((-1.5, .3, "stand", 150), (1.2, -.6, "photo", 200), (2.4, .7, "stand", 120))): person(sec, f"{sec.cc}_{nm}_p{i}", "ke_safari" if sec.cc == "ke" else "team", ac, i*3, ra_+x, lv+.62, ro+o_, tu, c)
    for i in range(6): person(sec, f"{sec.cc}_{nm}_q{i}", "ke_safari" if sec.cc == "ke" else "team", ("stand", "photo", "talk")[i % 3], i*2+1, jx + .4 + i*1.05, lv+.86, -8.5 - (i*2.7) % 5, 60*i, c)
    if spill: stream(sec, f"{sec.cc}_{nm}_spill", c, sa, lv, seed)
def tube(sec, c, nm, a0, z0, ra, rz, D=70., seed=3, bend=(0, 0)):
    """an empty lava tube; far inside the roof has fallen in and daylight stands in the dust"""
    sec.holes.append(cave_hole(a0, z0, ra, rz, seed, 2.1)); sec.keep.append(lambda a, z: abs(a-a0) < ra+8 and abs(z-z0) < rz+12); yield
    g = np.random.default_rng(seed); rockmat("deep_tube", (.060, .048, .044), (.21, .135, .095), wet=.35, size=6., band_=.8); fl = z0 - rz*.60; A = cave(sec, f"{sec.cc}_{nm}_wall", c, "deep_tube", a0, z0, ra, rz, D, lambda t: 1 - .10*math.sin(t*9) - .16*t, fl, seed, 100, 44, .7, bend, 2.1, end=False); drip(sec, f"{sec.cc}_{nm}_drip", c, "deep_tube", A, g, 160, 1.5, None, .22, -3)
    glow("deep_day", (.80, .91, 1.), 2.6); e = sec.w(a0 + bend[0], z0 + bend[1], -D + 1.); q = A[-1]; m_ = q.mean(0); mesh(f"{sec.cc}_{nm}_day", sec.w(*(m_ + (q-m_)*1.02).T), [tuple(range(len(q)))[::(1 if sec.sg > 0 else -1)]], c, [bpy.data.materials["deep_day"]]); ed = sec.n(a0)
    l = lamp(c, f"{sec.cc}_{nm}_sky", sec.w(a0 + bend[0]*.94, z0 + bend[1] + rz*.1, -D*.93), 4200, (.80, .91, 1.), 1., "AREA", ed); l.data.shape, l.data.size = "DISK", ra*1.3; l.visible_camera = False
    n = mat("deep_ray"); n.out(n.mixs(n.mul(n.ss(n.attr("k"), 0, 1), .30), n.shader("BsdfTransparent"), n.shader("Emission", Color=(.80, .91, 1.), Strength=1.1))); n.id.cycles.emission_sampling = "NONE"; V, K_, F = [], [], []                          # two shafts of light through the fallen roof
    for i, (x, o_, w_) in enumerate(((-ra*.25, -D*.80, 2.6), (ra*.22, -D*.72, 1.7))): b = len(V); V += [*sec.w([a0+x-w_*.5, a0+x+w_*.5, a0+x+w_*1.3+1.5, a0+x-w_*.9+1.5], [z0+rz, z0+rz, fl, fl], o_)]; K_ += [1, 1, .25, .25]; F.append((b, b+1, b+2, b+3))
    mesh(f"{sec.cc}_{nm}_rays", V, F, c, [bpy.data.materials["deep_ray"]], None, dict(k=np.array(K_))); mb = MB()
    for i in range(130): o_ = -g.uniform(2, D*.97); far = -o_ > D*.7; s = g.uniform(.25, 1.0)*(2.2 if far else 1); x = g.uniform(-.75, .75)*ra; mb.lathe([(0, -.5*s), (.7*s, -.2*s), (.85*s, .1*s), (.45*s, .55*s), (0, .62*s)], 7, 0, sec.w(a0+x + bend[0]*(o_/D)**2, fl + .2*s, o_), smooth=False)
    mb_ob(f"{sec.cc}_{nm}_blocks", mb, c, ["deep_tube"]); mb = MB()
    for i in range(7): x, o_ = (-.45, .1, .5, -.2, .35, -.5, .2)[i]*ra, -6. - 4.2*i; person(sec, f"{sec.cc}_{nm}_p{i}", "ke_safari", ("walk", "stand", "photo")[i % 3], i*3, a0+x, fl+.15, o_, g.uniform(-40, 40), c)
    [(mb.tube(sec.w(a0 + s_*ra*.72, [fl, fl+2.6], -4 - 8.*i), .07, 5, 0), mb.lathe([(0, -.28), (.28, 0), (0, .28)], 8, 1, sec.w(a0 + s_*ra*.72, fl+2.7, -4 - 8.*i))) for i in range(6) for s_ in (-1, 1)]; mb_ob(f"{sec.cc}_{nm}_lamps", mb, c, ["deep_steel", "deep_bulb"]); lamp(c, f"{sec.cc}_{nm}_l0", sec.w(a0, z0 + rz*.3, -9), 2600, r=1.)
def crystals(sec, c, nm, a0, z0, ra, rz, D=26., seed=5, col=(.93, .86, .74), n=None, light=1., big=4.4):
    """a hollow full of giant gypsum beams"""
    sec.holes.append(cave_hole(a0, z0, ra, rz, seed)); sec.keep.append(lambda a, z: abs(a-a0) < ra+9 and abs(z-z0) < rz+12); yield
    g = np.random.default_rng(seed); rockmat("deep_geode", (.17, .075, .05), (.36, .18, .11), wet=.3, size=6.) if not bpy.data.materials.get("deep_geode") else None; mc = "deep_crystal_%d" % int(col[1]*100); bpy.data.materials.get(mc) or crystal(mc, col); A = cave(sec, f"{sec.cc}_{nm}_wall", c, "deep_geode", a0, z0, ra, rz, D, lambda t: 1.0 + .18*math.sin(t*PI) - .35*t**3, None, seed); mb = MB(); U = A[6:-2].reshape(-1, 3); ce = np.array([a0, z0, -D*.45])
    for i in range(n or 210):
        p = U[g.integers(len(U))]; d = ce - p + g.normal(0, 1, 3)*(ra*.55, rz*.6, D*.35); d /= np.linalg.norm(d); l = g.gamma(2.4, 1.)*(big if i < (n or 210)*.3 else big*.3); l = min(l, 1.7*np.linalg.norm(ce-p)); r = l*g.uniform(.035, .07) + .06; t = np.array([-.10, .0, .5, .90, 1.]); q = p + d*l*t[:, None]
        if q[:, 2].max() > -1.4: continue
        mb.tube(sec.w(q[:, 0], q[:, 1], q[:, 2]), r*np.array([1, 1, .96, .9, .06]), 6, 0, smooth=False)
    mb_ob(f"{sec.cc}_{nm}_beams", mb, c, [mc])
    if not light: return
    [lamp(c, f"{sec.cc}_{nm}_l{i}", sec.w(a0 + ra*x, z0 + rz*y, -D*o), 12000*max(ra*rz/1000., .5), col, 1.) for i, (x, y, o, col) in enumerate(((-.4, -.35, .30, (1, .74, .46)), (.45, -.1, .45, (1, .86, .70)), (.0, .5, .7, (.62, .80, 1.))))]; fl = z0 - rz*.72
    for i in range(4): person(sec, f"{sec.cc}_{nm}_p{i}", "team", ("stand", "photo")[i % 2], i, a0 + (-.35, -.2, .25, .4)[i]*ra, fl, -4.5 - i, 50*i, c)
# ---------------------------------------------------------------- magma
def spline(P_, step=1.2):
    p = np.asarray(P_, float); p = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); O_ = []
    for i in range(1, len(p)-2): t = np.linspace(0, 1, max(3, int(np.linalg.norm(p[i+1, :2]-p[i, :2])/step)), endpoint=False)[:, None]; a, b, c, d = p[i-1:i+3]; O_.append(.5*(2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3))
    return np.vstack(O_ + [p[-2:-1]])
def feeder(sec, c, nm, ch, veins, seed=0, light=1.):
    """magma chamber (a, z, ra, rz) with pipes, sills and dykes = lists of (a, z, half width): baked walls stand proud, the melt glows between them"""
    g = np.random.default_rng(seed); VV = [spline(v) for v in veins]; [v.__setitem__((slice(None), 2), np.maximum(v[:, 2]*(1 + .35*nz(np.arange(len(v))/9, i*3.3, 3, seed)), .25)) for i, v in enumerate(VV)]; [sec.pock.append(band(v, 4.2, seed+i, 5.)) for i, v in enumerate(VV)]
    if ch: sec.pock.append(pocket(ch[0], ch[1], ch[2]*1.10, ch[3]*1.16, 7.5, seed, 1.0))
    for v in VV: q = v[::4]; sec.keep.append(lambda a, z, q=q: bool((np.hypot(a-q[:, 0], (z-q[:, 1])*.5) < q[:, 2] + 5).any()))
    yield
    if not bpy.data.materials.get("deep_magma"): magma(); rockmat("deep_baked", (.040, .024, .020), (.15, .065, .042), size=5.)
    J = np.array([-1.7, -1.32, -1.12, -1.0, -.86, -.6, -.3, 0, .3, .6, .86, 1., 1.12, 1.32, 1.7]); PO = np.array([-1.6, .4, 1.5, 1.2, -.5, -.6, -.35, -.25, -.35, -.6, -.5, 1.2, 1.5, .4, -1.6]); HO = np.clip(1.05 - np.abs(J)**2*.75, 0, 1)
    for i, v in enumerate(VV):
        T = np.gradient(v[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([-T[:, 1], T[:, 0]], 1); w = v[:, 2:3]*J[None] + np.sign(J)[None]*np.clip(np.abs(J)-1, 0, 9)[None]*1.6; a = v[:, 0:1] + N[:, 0:1]*w; z = v[:, 1:2] + N[:, 1:2]*w; so = np.median(sec.surf(a[:, 4:11:3], z[:, 4:11:3]), 1); so = np.convolve(np.pad(so, 6, "edge"), np.ones(13)/13, "valid"); o = so[:, None] + .7 + PO[None]*np.clip(v[:, 2:3]*.5, .35, 1.1); se = sec.surf(a[:, [0, -1]], z[:, [0, -1]]) - .9; o[:, 0], o[:, -1] = se[:, 0], se[:, 1]; o = np.minimum(o + .35*nz(a/2.2, z/2.2, 4, seed+3), -.15)
        k = np.linspace(0, 1, len(v)); hot = HO[None]*np.interp(k, [0, .75, 1], [1, .85, .25])[:, None]; W = sec.w(a, z, o); nr, nc = a.shape; q = wd._quads(nr, nc); nn = np.cross(W.reshape(-1, 3)[q[7, 1]] - W.reshape(-1, 3)[q[7, 0]], W.reshape(-1, 3)[q[7, 3]] - W.reshape(-1, 3)[q[7, 0]]); q = q if nn @ sec.n(v[0, 0]) > 0 else q[:, ::-1]; col = q.min(1) % nc
        mesh(f"{sec.cc}_{nm}_vein{i}", W.reshape(-1, 3), q, c, [bpy.data.materials["deep_magma"], bpy.data.materials["deep_baked"]], np.stack([a, z], -1).reshape(-1, 2), dict(hot=hot.ravel()), ((col < 4) | (col > nc-6)).astype(int))
    if ch:
        a0, z0, ra, rz = ch; th = np.linspace(0, 2*PI, 150, endpoint=False); X_, Z_ = outl(th, ra, rz, seed); K = np.array([.02, .2, .4, .6, .8, .92, .97, 1., 1.04, 1.09, 1.16]); PO = np.array([0, 0, 0, -.1, -.3, -.5, -.3, 1.3, 1.9, 1.0, -1.6]); HO = np.array([1, 1, .98, .92, .78, .6, .45, .2, 0, 0, 0]); a = a0 + X_[None]*K[:, None]; z = z0 + Z_[None]*K[:, None]; o = -6.4 + PO[:, None] + .7*nz(a/5, z/4, 4, seed+7); o[-1] = sec.surf(a[-1], z[-1]) - 1.2; o = np.minimum(o, -.2)
        W = sec.w(a, z, o).reshape(-1, 3); n0, n1 = a.shape; i, j = np.meshgrid(np.arange(n0-1), np.arange(n1), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (j+1) % n1; q = np.stack([i*n1+j, i*n1+k, (i+1)*n1+k, (i+1)*n1+j], 1); nn = np.cross(W[q[300, 1]]-W[q[300, 0]], W[q[300, 3]]-W[q[300, 0]]); q = q if nn @ sec.n(a0) > 0 else q[:, ::-1]; mesh(f"{sec.cc}_{nm}_chamber", W, q, c, [bpy.data.materials["deep_magma"], bpy.data.materials["deep_baked"]], np.stack([a, z], -1).reshape(-1, 2), dict(hot=np.repeat(HO, n1)), (i >= 6).astype(int))
        mb = MB()                                                                                                            # rafts of crust that float in the melt
        for _ in range(26): t = g.uniform(0, 2*PI); r = g.uniform(.1, .8); s = g.uniform(1.5, 5.); x, y = a0 + ra*r*math.cos(t), z0 + rz*r*math.sin(t); mb.lathe([(0, .5), (.55*s, .42), (.95*s, .1), (s, -.5)], 9, 0, (0, 0, 0), smooth=False); v = mb.v[-1]; v[:, :2] *= [1, g.uniform(.35, .7)]; v[:, :2] += [x, y]; mb.v[-1] = sec.w(v[:, 0], v[:, 1], -6.3 + v[:, 2])
        mb_ob(f"{sec.cc}_{nm}_rafts", mb, c, ["deep_baked"]); [lamp(c, f"{sec.cc}_{nm}_g{i}", sec.w(a0 + x*ra, z0 + y*rz, -1.5), 9000*light, (1, .26, .05), 5.) for i, (x, y) in enumerate(((-.8, .5), (0, .8), (.8, .4), (0, -.85)))]
# ---------------------------------------------------------------- bones
class Bones:
    """tubes laid on a ledge: local x along the wall, y up, h = height above the ledge"""
    def __init__(s, sec, a0, z0, sc=1., rot=0., mir=1, up=.0): s.sec, s.mb, s.a0, s.z0, s.sc, s.c, s.q, s.mir = sec, MB(), a0, z0, sc, math.cos(rot), math.sin(rot), mir; s.up = up
    def W(s, X):
        X = np.asarray(X, float); a = s.a0 + s.mir*s.sc*(X[:, 0]*s.c - X[:, 1]*s.q); z = s.z0 + s.sc*(X[:, 0]*s.q + X[:, 1]*s.c); o = s.sec.surf(a, z); o = np.full(len(a), np.median(o)) if len(a) > 2 else o; return s.sec.w(a, z, np.minimum(o + s.up + s.sc*X[:, 2], -.15))
    def tube(s, X, r, k=8, m=0): s.mb.tube(s.W(X), np.asarray(r, float)*s.sc, k, m)
    def long(s, a, b, r, h=.3):
        t = np.linspace(0, 1, 9); a, b = np.asarray(a, float), np.asarray(b, float); s.tube(np.c_[a + (b-a)*t[:, None], h + .1*np.sin(t*3)], r*np.array([1.5, 1.35, .95, .78, .72, .78, .95, 1.4, 1.55]), 9)
    def spine(s, X, Y, r, up=2.2, h=.25, k=9):
        l = np.gradient(X), np.gradient(Y); L = np.hypot(*l); tx, ty = l[0]/L, l[1]/L
        for i in range(len(X)):
            w, R = L[i]*.38, r[i]; s.tube([(X[i]-tx[i]*w, Y[i]-ty[i]*w, h), (X[i], Y[i], h), (X[i]+tx[i]*w, Y[i]+ty[i]*w, h)], [R, R*.72, R], k); s.tube([(X[i]-ty[i]*R*.6, Y[i]+tx[i]*R*.6, h+.05), (X[i]-ty[i]*R*up - tx[i]*R*.5, Y[i]+tx[i]*R*up - ty[i]*R*.5, h+.05)], [R*.38, R*.2], 5)
def fossil_ground(sec, c, nm, a0, z0, ra, rz, seed, kind, D, n_l=7):
    """boards, ladders, lamps and people along the foot of an open fossil bed"""
    g = np.random.default_rng(seed); mb = MB(); W = sec.w; fl = z0 - rz*.62 + 1.1; o0, o1 = -D*.62, -D*.62 + 3.2; x0, x1 = a0 - ra*.72, a0 + ra*.72
    for i in range(int((x1-x0)/.62)): mb.beam(W(x0 + i*.62, fl, o0), W(x0 + i*.62, fl + g.normal(0, .02), o1), .54, .09, 0)
    for x in np.arange(x0, x1, 4.2): mb.tube(W(x, [fl, fl+1.15], o1-.1), .05, 5, 1); mb.tube(W(x, [fl-.1, fl-2.6], [o1-.2, o0-.6]), .09, 5, 0)
    [mb.tube(W([x0, x1], fl + h, o1-.1), .035, 5, 1) for h in (.6, 1.12)]
    for i in range(n_l):
        x = x0 + (x1-x0)*(i+.5)/n_l; mb.tube(W(x, [fl, fl+4.4], o1-.3), .06, 5, 1); mb.box((0, 0, 0), (1.1, .7, .3), 2, M=np.array(sec.M(x, fl+4.6, o1-.4))); 
        if i % 2 == 0: lamp(c, f"{sec.cc}_{nm}_l{i}", W(x, fl + 5.2, o1 + .1), 5200*max(1., rz/14), (1, .80, .55), .8)
    for x, h in ((a0 - ra*.45, rz*.95), (a0 + ra*.52, rz*.75)):                                                               # towers of poles and boards
        [mb.tube(W(x+dx, [fl, fl+h], o1-1.2+do), .05, 5, 1) for dx in (-1.3, 1.3) for do in (-.9, .9)]; [mb.beam(W(x-1.4, fl+q, o1-1.2), W(x+1.4, fl+q, o1-1.2), 1.7, .08, 0, up=(0, 0, 1)) for q in np.arange(2.4, h+.1, 2.4)]; [mb.tube(W([x-1.3, x+1.3], [fl+q, fl+q+2.4], o1-.3), .035, 4, 1) for q in np.arange(0, h-2, 2.4)]; person(sec, f"{sec.cc}_{nm}_t{int(x)}", kind, "work", int(x), x, fl + 2.4*int(h/2.4)+.05, o1-1.2, 10, c)
    for i in range(12): person(sec, f"{sec.cc}_{nm}_p{i}", kind, ("work", "stand", "photo", "walk", "work", "talk")[i % 6], i, g.uniform(x0+1, x1-1), fl+.06, g.uniform(o0+.5, o1-.7), g.uniform(-60, 60), c)
    [mb.box(W(g.uniform(x0, x1), fl+.35, g.uniform(o0+.3, o1-.6)), (g.uniform(.5, 1.1),)*2 + (.6,), int(g.choice([0, 3])), g.uniform(0, 3)) for _ in range(22)]; mb_ob(f"{sec.cc}_{nm}_gear", mb, c, ["deep_wood", "deep_steel", "deep_white", "deep_cloth"])
def k_saur(B):
    """long-necked dinosaur, 28 units long"""
    t = np.linspace(0, 1, 78); X = -14 + 28*t; Y = 2.0*np.exp(-((X+1.2)/4.6)**2) + 1.15*np.sin((X+14)*.42)*np.exp(-((X+11)/4.5)**2) + np.where(X > 3, .068*np.abs(X-3)**1.75, 0); r = np.interp(X, [-14, -9, -4, -2, 2, 4, 9, 13.5], [.045, .12, .32, .40, .40, .30, .20, .13]); B.spine(X[:-2], Y[:-2], r[:-2], 2.0, .30, 10); yb = lambda x: float(np.interp(x, X, Y))
    for i, x in enumerate(np.linspace(-1.5, 3.3, 13)):
        l = 2.55*math.sin((i+2.6)/16.5*PI)**.6; q = np.linspace(0, 1, 9); [B.tube(np.c_[x - .22*q*(i-5)/5 - .5*q*q + dx, yb(x) - .22 - l*q, .32 + .34*np.sin(q*PI*.95)*(1 if dx == 0 else .4)], np.linspace(.10, .055, 9), 7) for dx in (0, .22)]
    for (hx, hy), kn, fo in (((-2.5, 1.35), (-1.9, -.85), (-2.7, -2.7)), ((-3.0, 1.35), (-4.0, -.55), (-4.6, -2.45)), ((3.4, .75), (2.9, -1.05), (3.7, -2.55)), ((4.0, .85), (5.0, -.65), (5.4, -2.35))): B.long((hx, hy), kn, .20, .42); B.long((kn[0], kn[1]-.12), fo, .145, .36); B.long((kn[0]+.22, kn[1]-.12), (fo[0]+.2, fo[1]), .08, .33); [B.tube([(fo[0]+.12*k_-.25, fo[1]-.12, .3), (fo[0]+.16*k_-.28, fo[1]-.62, .25)], [.085, .06], 6) for k_ in range(5)]
    q = np.linspace(0, 1, 10); B.tube(np.c_[-3.3 + 1.7*q, 1.75 + .35*np.sin(q*PI), .4 + 0*q], [.18, .32, .42, .46, .46, .44, .38, .30, .22, .12], 10); B.tube(np.c_[3.0 + 1.0*q, 2.05 - 1.55*q, .42 + 0*q], [.10, .16, .20, .22, .24, .26, .28, .30, .30, .2], 9)
    hx, hy = X[-3], Y[-3]; B.tube(np.c_[hx + 1.25*q, hy + .10 - .34*q, .36 + 0*q], [.16, .27, .31, .28, .24, .21, .20, .19, .16, .07], 12); B.tube(np.c_[hx + .15 + 1.0*q, hy - .28 - .36*q, .32 + 0*q], np.linspace(.10, .06, 10), 7); B.tube([(hx+.42, hy+.10, .60), (hx+.44, hy+.10, .68)], [.10, .085], 10, 1)
def k_croc(B):
    """giant crocodile seen from above, 10 units long"""
    t = np.linspace(0, 1, 56); X = 2.6 - 7.6*t; Y = .55*np.sin(t*5.2 + .4) - .25; r = np.interp(t, [0, .1, .4, .55, 1], [.15, .17, .20, .16, .03]); B.spine(X, Y, r, 1.2, .16, 8); q = np.linspace(0, 1, 8)
    for i in range(5, 25): l = 1.0*math.sin((i-3)/23*PI)**.6; [B.tube(np.c_[X[i] - .25*q, Y[i] + sg*(.16 + l*q), .16 + .22*np.sin(q*PI*.8)], np.linspace(.055, .03, 8), 6) for sg in (1, -1)]
    for i, sg, a in ((6, 1, .5), (7, -1, .3), (26, 1, -.5), (27, -1, -.4)): b = np.array([X[i], Y[i] + sg*.2]); k_ = b + (a*.9, sg*1.0); f_ = k_ + (-a*1.3 - .3, sg*.8); B.long(b, k_, .085, .2); B.long(k_, f_, .07, .16); [B.tube([(f_[0], f_[1], .12), (f_[0] + .35*math.cos(v), f_[1] + sg*.35*math.sin(v), .1)], [.045, .02], 5) for v in (.2, .7, 1.2, 1.7)]
    q = np.linspace(0, 1, 14); hw = np.interp(q, [0, .15, .32, .6, .9, 1], [.22, .56, .50, .24, .22, .12]); hx, hy = X[0], Y[0]
    for sg in (1, -1): B.tube(np.c_[hx + .1 + 2.3*q, hy + sg*hw*.72, .2 + 0*q], np.interp(q, [0, .3, 1], [.13, .15, .08]), 8); [B.tube([(hx + .8 + 1.45*k/11, hy + sg*(np.interp((.7+1.45*k/11)/2.3, q, hw)*.72 + .06), .2), (hx + .8 + 1.45*k/11, hy + sg*(np.interp((.7+1.45*k/11)/2.3, q, hw)*.72 + .25), .16)], [.045, .008], 5) for k in range(12)]
    B.tube(np.c_[hx + .1 + 2.3*q, hy + 0*q, .26 + 0*q], np.interp(q, [0, .2, .5, 1], [.20, .30, .17, .10]), 9); [B.tube([(hx+.75, hy + sg*.24, .5), (hx+.77, hy + sg*.24, .56)], [.11, .09], 9, 1) for sg in (1, -1)]
def k_beast(B, tusk=0., big=.55, tail=1.6, claws=0.):
    """heavy four-footed mammal on its side, about 6 units long"""
    X = np.linspace(-2.6-tail*.4, 2.2, 40); Y = .62 + .28*np.sin((X+1.6)*1.0) - .5*np.clip(-X-1.7, 0, 9)**1.2; r = np.interp(X, [-3.4, -1.8, 0, 2.2], [.035, .13, .15, .12]); B.spine(X, Y, r, 2.2, .16, 9); q = np.linspace(0, 1, 9); yb = lambda x: float(np.interp(x, X, Y))
    for i, x in enumerate(np.linspace(-.9, 1.6, 14)): l = 1.5*math.sin((i+2.2)/16.5*PI)**.55; [B.tube(np.c_[x - .18*q - .22*q*q + dx, yb(x) - .1 - l*q, .16 + .26*np.sin(q*PI*.95)*(1 if dx == 0 else .4)], np.linspace(.062, .034, 9), 6) for dx in (0, .12)]
    for (hx, hy), kn, fo in (((-1.75, .55), (-1.25, -.65), (-1.75, -1.75)), ((-2.0, .55), (-2.45, -.55), (-2.75, -1.6)), ((1.55, .45), (1.15, -.75), (1.45, -1.80)), ((1.85, .5), (2.35, -.60), (2.55, -1.65))):
        B.long((hx, hy), kn, .125, .22); B.long((kn[0], kn[1]-.06), fo, .095, .19); [B.tube([(fo[0]+.10*k_-.2, fo[1]-.05, .16), (fo[0]+.13*k_-.18, fo[1]-.34-claws, .12)], [.055, .012 if claws else .04], 6) for k_ in range(4)]
    B.tube(np.c_[-2.15 + .75*q, .75 + .16*np.sin(q*PI), .22 + 0*q], [.10, .20, .27, .29, .28, .25, .20, .14, .07], 9); B.tube(np.c_[1.45 + .45*q, 1.0 - .85*q, .24 + 0*q], [.06, .11, .14, .16, .17, .18, .18, .17, .1], 8); q = np.linspace(0, 1, 12); k = big/.55; hx, hy = 2.3, yb(2.2)
    B.tube(np.c_[hx + 1.45*k*q, hy + .05 - .42*k*q*q, .22 + 0*q], k*np.interp(q, [0, .2, .45, .7, .9, 1], [.16, .36, .40, .29, .24, .12]), 14); B.tube(np.c_[hx + .25*k + 1.1*k*q, hy - .50*k - .20*k*q, .2 + 0*q], k*np.interp(q, [0, .3, 1], [.17, .13, .09]), 9); B.tube([(hx + .72*k, hy + .10*k, .50*k+.05), (hx + .74*k, hy + .10*k, .56*k+.05)], [.10*k, .085*k], 10, 1)
    if tusk: [B.tube(np.c_[hx + 1.25*k + tusk*(q - .3*q*q), hy - .35*k - sg*.12 - tusk*.55*np.sin(q*1.9), .3 + .15*sg + 0*q], np.linspace(.12, .015, 12)*k, 9) for sg in (-1, 1)]
def k_sea(B, neck=1.):
    """long-necked sea reptile with four paddles, about 11 units"""
    t = np.linspace(0, 1, 74); X = -4.7 + 9.2*t; Y = .30*np.sin(t*7.2 + .5) + .25*np.clip(t-.6, 0, 1)*np.sin(t*14); r = np.interp(t, [0, .2, .38, .55, .66, .98, 1], [.03, .11, .17, .17, .12, .06, .05]); B.spine(X, Y, r, 1.6, .12, 8); q = np.linspace(0, 1, 7)
    for i in range(20, 42): l = .95*math.sin((i-18)/26*PI)**.6; [B.tube(np.c_[X[i] - .18*q, Y[i] + sg*(.10 + l*q), .12 + .12*np.sin(q*2.8)], np.linspace(.045, .02, 7), 6) for sg in (1, -1)]
    for i, sg, a0 in ((22, 1, 2.35), (24, -1, -2.25), (41, 1, 1.95), (39, -1, -1.9)):
        b = np.array([X[i], Y[i] + sg*.22]); d = np.array([math.cos(a0), math.sin(a0)]); n = np.array([-d[1], d[0]]); B.long(b, b + d*.6, .11, .15)
        for u in range(12): wd_ = .19*math.sin((u+3.0)/15.5*PI)**.8; [B.tube([(*(b + d*(.70+.13*u) + n*wd_*(k-2)*.8), .1), (*(b + d*(.78+.13*u) + n*wd_*(k-2)*.8), .1)], [.055, .045], 5) for k in range(5)]
    q = np.linspace(0, 1, 9); hx, hy = X[-1], Y[-1]; B.tube(np.c_[hx + .75*q, hy - .03*q, .12 + 0*q], np.interp(q, [0, .25, .5, 1], [.07, .17, .14, .03]), 12); B.tube(np.c_[hx + .1 + .62*q, hy - .16 - .05*q, .1 + 0*q], np.linspace(.07, .03, 9), 7)
KIND = dict(saur=k_saur, croc=k_croc, beast=k_beast, sea=k_sea)
def bonebed(sec, c, nm, a0, z0, ra, rz, items, seed=0, kind="ke_safari", D=15., mat_="deep_bone", loose=150, step_=True):
    """a quarry wall opened over a whole bed: animals = (kind, x, y, metres per unit, turn, mirror, options)"""
    sec.holes.append(cave_hole(a0, z0, ra, rz, seed)); sec.keep.append(lambda a, z: abs(a-a0) < ra+8 and abs(z-z0) < rz+8); yield
    g = np.random.default_rng(seed); wm = f"deep_quarry_{nm}"; q = sec.kinds[int(np.nanargmin([abs(np.interp(a0, sec.s, np.nan_to_num(t[0]+t[1], nan=9e3))/2 - z0) for t in sec.span]))]; pal = dict(massive=((.17, .15, .12), (.36, .32, .25)), lake=((.33, .27, .19), (.55, .47, .36)), sandstone=((.36, .20, .10), (.62, .42, .24))).get(q, ((.21, .13, .085), (.42, .29, .19))); rockmat(wm, *pal, size=7.); print("  bone bed", nm, "in", q)
    A = cave(sec, f"{sec.cc}_{nm}_wall", c, wm, a0, z0, ra, rz, D, lambda t: 1 - .13*t, z0 - rz*.62, seed, end=False, arms=[], rough=1.1); q = A[-1]; X = np.linspace(q[:, 0].min(), q[:, 0].max(), int(ra*1.5)); Zg = np.linspace(z0 - rz*1.05, q[:, 1].max(), int(rz*2.2)); GX, GZ = np.meshgrid(X, Zg, indexing="ij"); back = lambda a, z: -D - .8 + 1.1*nz(a/9, z/6, 4, seed+20) + .5*nz(a/2.4, z/1.9, 4, seed+21) + 3.2*np.clip((z0 + rz*.1 - z)/rz, 0, 1)**1.5 - .9*np.round(2.2*nz(a/60, z/5.5, 2, seed+22))/2.2
    W = sec.w(GX, GZ, back(GX, GZ)).reshape(-1, 3); f = wd._quads(len(X), len(Zg)); nn = np.cross(W[f[9, 1]]-W[f[9, 0]], W[f[9, 3]]-W[f[9, 0]]); mesh(f"{sec.cc}_{nm}_back", W, f if nn @ sec.n(a0) > 0 else f[:, ::-1], c, [bpy.data.materials[wm]], np.stack([GX, GZ], -1).reshape(-1, 2)); old = sec.surf; sec.surf = lambda a, z, miss=-3.: back(np.asarray(a, float), np.asarray(z, float))
    if not bpy.data.materials.get(mat_):
        if "opal" in mat_: import deep_au; deep_au.opal(mat_, .9, .30, .34)
        else: bone(mat_)
    for i, (k, x, y, sc, rot, mir, *kw) in enumerate(items): B = Bones(sec, a0 + x*ra, z0 + y*rz, sc, rot, mir, .10); KIND[k](B, **(kw[0] if kw else {})); mb_ob(f"{sec.cc}_{nm}_{k}{i}", B.mb, c, [mat_, "deep_dark"])
    B = Bones(sec, a0, z0, 1., 0, 1, .08)
    for i in range(loose):
        u, v = g.uniform(-.92, .92)*ra, g.uniform(-.55, .86)*rz
        if inside_(a0+u, z0+v, a0, z0, ra, rz, seed) > .84: continue
        th = g.normal(0, .7); l = g.gamma(2, .75) + .4; B.long((u - l*math.cos(th), v - l*math.sin(th)), (u + l*math.cos(th), v + l*math.sin(th)), .05 + .06*l, .10) if i % 4 else B.tube([(u, v, .05), (u + .5, v + .1, .25)], [.46, .38], 9)
    mb_ob(f"{sec.cc}_{nm}_more", B.mb, c, [mat_]); fossil_ground(sec, c, nm, a0, z0, ra, rz, seed, kind, D); sec.surf = old
# ---------------------------------------------------------------- more rooms
def herdcave(sec, c, nm, a0, z0, ra, rz, D=40., seed=3):
    """Kitum cave on Mount Elgon: elephants walk far into the mountain and break salt from the walls with their tusks"""
    sec.holes.append(cave_hole(a0, z0, ra, rz, seed)); sec.keep.append(lambda a, z: abs(a-a0) < ra+9 and abs(z-z0) < rz+12); yield
    g = np.random.default_rng(seed); fl = z0 - rz*.56; m = f"deep_salt_{nm}"; rockmat(m, (.27, .19, .13), (.60, .52, .43), wet=.25, size=8., band_=.75); A = cave(sec, f"{sec.cc}_{nm}_wall", c, m, a0, z0, ra, rz, D, lambda t: 1.0 + .10*math.sin(t*PI) - .36*t**3, fl, seed); drip(sec, f"{sec.cc}_{nm}_drip", c, m, A, g, 150, rz*.18, None, .6, -5); mb = MB()
    for i in range(170): o = -g.uniform(3, D*.9); s = g.gamma(2, .55); x = g.uniform(-.8, .8)*ra; mb.lathe([(0, -.5*s), (.7*s, -.2*s), (.85*s, .1*s), (.45*s, .55*s), (0, .62*s)], 7, 0, sec.w(a0+x, fl+.2*s, o), smooth=False)
    for i in range(5): x, o = (-.62, -.25, .12, .46, .70)[i]*ra, -D*(.42, .62, .40, .60, .44)[i]; q = np.linspace(0, 1, 9); mb.tube(sec.w(a0+x+.8*np.sin(q*4+i), fl-1 + (rz*1.35)*q, o), (2.1 + .7*(i % 2))*(.72 + 1.3*(2*q-1)**2), 11, 0)                    # pillars that were left standing
    mb_ob(f"{sec.cc}_{nm}_blocks", mb, c, [m])
    EL = elephants()
    for i in range(17): x, o, h = g.uniform(-.74, .74)*ra, -D*g.uniform(.14, .62), g.uniform(0, 360) if i % 3 else -20.; e = EL[i % len(EL)]; inst(f"{sec.cc}_{nm}_el{i}", e, c, sec.w(a0+x, fl+.2, o), (0, 0, math.radians(h)), (1.35, 1.2, .75, 1.3, 1.1, .6)[i % 6])
    [lamp(c, f"{sec.cc}_{nm}_l{i}", sec.w(a0 + ra*x, z0 + rz*y, -D*o), 9500*(ra*rz/1000.), col, 1.4) for i, (x, y, o, col) in enumerate(((-.55, .1, .34, (1, .68, .36)), (.10, .25, .55, (1, .80, .56)), (.62, .05, .32, (1, .66, .34)), (.0, -.1, .12, (.9, .85, .8))))]
    mb = MB()
    for i in range(12): x = a0 - ra*.8 + ra*1.6*i/11; mb.tube(sec.w(x, [fl, fl+3.4], -4.2), .08, 5, 0); mb.lathe([(0, -.34), (.34, 0), (0, .34)], 8, 1, sec.w(x, fl+3.6, -4.2)); person(sec, f"{sec.cc}_{nm}_p{i}", "ke_safari", ("photo", "stand", "talk")[i % 3], i, x+1.4, fl+.1, -3.6, 0, c)
    [mb.tube(sec.w([a0-ra*.8, a0+ra*.8], fl+h, -4.2), .05, 5, 2) for h in (.6, 1.2)]; mb_ob(f"{sec.cc}_{nm}_rail", mb, c, ["deep_steel", "deep_bulb", "deep_rope"])
def elephants():
    ob = [o for o in bpy.data.objects if o.name.replace("ke_", "").startswith("elephant_walk_") and not o.library]
    if not ob: C, _ = append("countries/ke/assets/an_elephant.blend", ("pose_elephant_walk",)); ob = [o for q in C.values() for o in q.objects]; [setattr(q, "use_fake_user", True) for q in C.values()]
    ob = sorted(ob, key=lambda o: o.name); out = []
    for i in (0, len(ob)//3, 2*len(ob)//3): q = bpy.data.collections.new(f"deep_el{i}"); q.use_fake_user = True; q.objects.link(ob[i]); out.append(q)
    print("  elephants:", len(ob), [round(v, 2) for v in ob[0].dimensions]); return out
def lavalake(sec, c, nm, a0, z0, ra, rz, D=40., seed=2):
    """a hall in the old basement with a lake of melt, falls of lava from side pipes, a frozen shore"""
    sec.holes.append(cave_hole(a0, z0, ra, rz, seed)); sec.keep.append(lambda a, z: abs(a-a0) < ra+9 and abs(z-z0) < rz+12); yield
    g = np.random.default_rng(seed); lv = z0 - rz*.46; m = f"deep_hot_{nm}"; rockmat(m, (.045, .030, .026), (.20, .10, .065), size=8.); bpy.data.materials.get("deep_magma") or magma(); A = cave(sec, f"{sec.cc}_{nm}_wall", c, m, a0, z0, ra, rz, D, lambda t: 1.0 + .14*math.sin(t*PI) - .4*t**3, lv - 3, seed); drip(sec, f"{sec.cc}_{nm}_drip", c, m, A, g, 260, rz*.25, None, .7, -4)
    a, o = np.arange(a0-ra*1.25, a0+ra*1.25, 1.6), np.arange(-D*1.02, -3.6, 1.6); sheet_(sec, f"{sec.cc}_{nm}_melt", c, "deep_magma", a, o, lv, dict(hot=lambda a, o: np.clip(.80 + .5*nz(a/16, o/12, 3, seed), .25, 1))); mb = MB()
    for i in range(70): s = g.gamma(2, 1.1)+.8; x, y = a0 + ra*g.uniform(-.85, .85), -D*g.uniform(.12, .9); mb.lathe([(0, .3), (.6*s, .28), (.95*s, .1), (s, -.4)], 8, 0, (0, 0, 0), smooth=False); v = mb.v[-1]; mb.v[-1] = sec.w(x + v[:, 0], lv + v[:, 2], y + v[:, 1]*.7)
    mb_ob(f"{sec.cc}_{nm}_crust", mb, c, [m]); mb = MB(); V, H_ = [], []
    for i, (x, y) in enumerate(((-.52, -D*.70), (.34, -D*.80), (.72, -D*.55))):                                              # lava falls
        t = np.linspace(0, 1, 26); w = (2.6, 3.6, 1.8)[i]; u = np.linspace(-1, 1, 7); a_ = a0 + ra*x + (w*(1 + .5*t[:, None]))*u[None] + .6*nz(t[:, None]*6, u[None]*2, 3, i); z_ = np.repeat((lv - .5 + rz*1.05*(1-t))[:, None], 7, 1); o_ = y + 3.4*np.sqrt(t[:, None]) + .8*(1-u[None]**2); mesh(f"{sec.cc}_{nm}_fall{i}", sec.w(a_, z_, o_).reshape(-1, 3), wd._quads(26, 7), c, [bpy.data.materials["deep_magma"]], None, dict(hot=np.repeat((1.05 - .45*u**2)[None], 26, 0).ravel()))
    [lamp(c, f"{sec.cc}_{nm}_g{i}", sec.w(a0 + x*ra, lv + 4, -D*y), 8000*(ra*rz/1000.), (1, .30, .07), 5.) for i, (x, y) in enumerate(((-.55, .4), (0, .6), (.55, .35)))]
def small_caves(sec, c, spots, seed=60):
    """hollows and geodes between the big rooms: (a, z, ra, rz, crystals 0/1)"""
    for i, (a, z, ra, rz, k) in enumerate(spots): sec.holes.append(cave_hole(a, z, ra, rz, seed+i*10+5)); sec.keep.append(lambda q, y, a=a, z=z, ra=ra, rz=rz: abs(q-a) < ra+6 and abs(y-z) < rz+8)
    yield
    g = np.random.default_rng(seed); m = "deep_hollow"; bpy.data.materials.get(m) or rockmat(m, (.13, .09, .07), (.33, .25, .19), wet=.5, size=6.)
    for i, (a, z, ra, rz, k) in enumerate(spots):
        s_ = seed+i*10+5; A = cave(sec, f"{sec.cc}_{sec.side}_hol{i}", c, m, a, z, ra, rz, 9 + ra*.7, lambda t: 1 + .1*math.sin(t*PI) - .5*t**2, None, s_, nt=16, rough=1.); drip(sec, f"{sec.cc}_{sec.side}_hold{i}", c, m, A, g, 24, rz*.4, None, .3, -2)
        if k:
            mc = "deep_crystal_%d" % (int(k[1]*100)); bpy.data.materials.get(mc) or crystal(mc, k); mb = MB(); U = A[6:-2].reshape(-1, 3); ce = np.array([a, z, -5.])
            for _ in range(70): p = U[g.integers(len(U))]; d = ce - p + g.normal(0, 1.5, 3); d /= np.linalg.norm(d); l = g.gamma(2, .6)+.5; t = np.array([-.1, 0, .6, .88, 1]); q = p + d*l*t[:, None]; mb.tube(sec.w(q[:, 0], q[:, 1], np.minimum(q[:, 2], -.4)), l*.12*np.array([1, 1, .95, .85, .05]), 6, 0, smooth=False)
            mb_ob(f"{sec.cc}_{sec.side}_holc{i}", mb, c, [mc]); lamp(c, f"{sec.cc}_{sec.side}_holl{i}", sec.w(a, z, -4.5), 1800*(ra/8)**2, (1, .82, .6), .5)
def boulders(sec, c, seed=0, kinds=("rubble", "conglomerate"), n=520):
    """real blocks that stand out of the rubble and river-gravel beds"""
    yield
    g = np.random.default_rng(seed+90); V, F, T, U = [], [], [], 0; th = np.linspace(0, 2*PI, 9)[:-1]; ph = np.linspace(0, PI, 6)[1:-1]; ns = 2 + 8*4; fc = [(0, 2+j, 2+(j+1) % 8, 2+(j+1) % 8) for j in range(8)] + [(2+8*i+j, 2+8*(i+1)+j, 2+8*(i+1)+(j+1) % 8, 2+8*i+(j+1) % 8) for i in range(3) for j in range(8)] + [(1, 2+24+(j+1) % 8, 2+24+j, 2+24+j) for j in range(8)]
    for k in [i for i, q in enumerate(sec.kinds) if q in kinds]:
        t, b = sec.span[k]; ok = ~np.isnan(t); S, T_, B_ = sec.s[ok], t[ok], b[ok]; 
        if not len(S): continue
        for _ in range(n):
            a = g.uniform(S[0]+4, S[-1]-4); hi, lo = float(np.interp(a, S, T_)), float(np.interp(a, S, B_)); lo = max(lo, float(sec.bottom(a)[0]) + 3)
            if hi - lo < 3 or (sec.side == "in" and 590 < a < 810 and hi > -80): continue
            s = min(g.gamma(2.2, .62) + .5, (hi-lo)*.42); z = g.uniform(lo+s*.6, hi-s*.5)
            if any(q(a, z) for q in sec.keep): continue
            o = float(sec.surf(a, z, -99)[0]); 
            if o < -20: continue
            D = np.concatenate([[[0, 0, 1], [0, 0, -1]], np.stack([np.sin(ph)[:, None]*np.cos(th), np.sin(ph)[:, None]*np.sin(th), np.repeat(np.cos(ph)[:, None], 8, 1)], -1).reshape(-1, 3)]); D = np.sign(D)*np.abs(D)**g.uniform(.65, .95); R_ = np.array(Matrix.Rotation(g.uniform(0, 6.28), 3, Vector(g.normal(size=3)).normalized())); q = (D*(1 + g.normal(0, .09, (ns, 1)))*(1.25, .8, .95)) @ R_.T*s; q[:, 1] *= .78; V.append(sec.w(a + q[:, 0], z + q[:, 1], np.minimum(o - s*g.uniform(.05, .35) + q[:, 2], -.12))); F.append(np.array(fc) + U); T.append(np.full(ns, g.random())); U += ns
    if V:
        bpy.data.materials.get("deep_boulder") or rockmat("deep_boulder", (.15, .10, .075), (.40, .30, .22), size=4., tint_attr=True); F = np.concatenate(F); mesh(f"{sec.cc}_deep_boulders_{sec.side}", np.concatenate(V), [tuple(dict.fromkeys(f)) for f in F.tolist()], c, [bpy.data.materials["deep_boulder"]], None, dict(tint=np.concatenate(T)), smooth=False); print("BOULDERS", sec.side, len(V), flush=True)
# ---------------------------------------------------------------- put together
def features(cc, sec, c):
    if (cc, sec.side) == ("ke", "in"): return [
        bonebed(sec, c, "deep_bed", 262, -128, 68, 23, [("saur", -.02, .02, 3.1, .02, 1), ("beast", -.62, -.10, 3.0, .3, -1, dict(tusk=1.6)), ("croc", .66, -.20, 2.2, -.35, 1), ("beast", .30, -.38, 1.9, -.2, 1, dict(tusk=0, big=.4))], 21),
        lake(sec, c, "deep_lake", 474, -200, 84, 33, 40, 11), tube(sec, c, "deep_tube", 716, -114, 19, 15, 74, 6, (7, 0)), crystals(sec, c, "deep_geode", 268, -322, 66, 32, 34, 23, n=420, big=6.4),
        feeder(sec, c, "deep_magma", (985, -141, 72, 20), [[(1000, -128, 11), (1012, -106, 8), (1028, -82, 6.4), (1036, -58, 5.6), (1047, -34, 5), (1052, -13, 3.4)], [(1030, -80, 3.8), (1066, -76, 3), (1100, -79, 2.2), (1150, -72, .7)], [(1014, -106, 3.6), (985, -98, 3), (952, -101, 2.5), (905, -92, 1.8), (862, -96, .6)], [(930, -138, 3.6), (905, -122, 2.2), (892, -90, 1.6), (897, -60, .6)], [(1046, -36, 2), (1070, -26, 1.4), (1092, -12, .5)]], 4),
        small_caves(sec, c, [(664, -232, 15, 9, 0), (752, -128, 9, 7, 0), (616, -296, 17, 10, (.55, .36, .78)), (842, -206, 14, 8, 0), (112, -216, 13, 15, 0), (140, -392, 16, 12, (.45, .70, .62)), (560, -128, 12, 7, 0)]), boulders(sec, c, 1)]
    if (cc, sec.side) == ("ke", "out"): return [herdcave(sec, c, "deep_kitum", 806, -138, 72, 24, 40, 33), lavalake(sec, c, "deep_hell", 372, -302, 78, 35, 40, 12), bonebed(sec, c, "deep_shore", 566, -126, 64, 19, [("croc", -.42, .10, 5.4, .12, 1), ("croc", .42, .05, 4.2, 3.4, 1), ("beast", .02, -.10, 2.6, .1, -1, dict(tusk=1.2))], 41),
        tube(sec, c, "deep_tube2", 1010, -104, 15, 12, 66, 16, (-5, 0)), small_caves(sec, c, [(250, -150, 15, 9, 0), (640, -262, 18, 10, (.93, .80, .55)), (930, -180, 12, 7, 0), (150, -300, 14, 17, 0)], 160), boulders(sec, c, 2)]
    if (cc, sec.side) == ("ke", "rim"): return [feeder(sec, c, "deep_magma2", (-216, -93, 74, 14), [[(-212, -86, 7), (-206, -66, 5.4), (-214, -42, 4.6), (-208, -18, 3)], [(-208, -66, 2.6), (-172, -61, 1.9), (-128, -66, .6)], [(-270, -92, 3), (-320, -84, 2), (-372, -90, .6)]], 13, .8),
        lake(sec, c, "deep_grotto", 4, -74, 62, 25, 34, 14, spill=False, cols=((.12, .10, .085), (.34, .27, .20))), crystals(sec, c, "deep_ameth", 276, -72, 60, 22, 30, 22, (.56, .34, .80), 380, big=4.6), small_caves(sec, c, [(150, -86, 12, 7, 0), (398, -70, 13, 8, 0), (-402, -62, 12, 8, 0)], 260), boulders(sec, c, 3)]
    import deep_au; return deep_au.features(sec, c)
def build(cc, parts, cols, step=print, coarse=False):
    c = cols["MAIN"]; base_mats(); basalt(); out = {}
    for side in ("in", "out", "rim"):
        s = Sec(cc, side); fs = features(cc, s, c) + [columns(s, c, 7)]; [next(f) for f in fs]; ob = parts["rim" if side == "rim" else "face_"+side]; s.carve(ob)
        for f in fs:
            for _ in f: pass
        out[side] = s; step(f"deep {side}")
    return out
