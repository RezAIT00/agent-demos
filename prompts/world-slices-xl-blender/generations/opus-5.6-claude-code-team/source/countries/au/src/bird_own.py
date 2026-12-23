"""own large birds in flight: every flight feather is a blade, wings flap by bending the arm and the hand. Model faces +Y, span about 1.
bird(name, kind, t) -> mesh; t 0..1 = one wing beat from wings-up, None = glide. kinds: vulture (white-backed), condor (Californian), eagle, macaw (scarlet)"""
import sys; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src"]
from a5 import *
SM = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
K = dict(vulture=dict(ch=.165, np_=10, fan=(14, 84), plen=(.165, .205), slot=.52, tail=.125, tfan=34, tw=.030, body=1.0, head=.80, glide=(9, 16)),
         condor=dict(ch=.160, np_=10, fan=(14, 86), plen=(.16, .215), slot=.55, tail=.130, tfan=26, tw=.030, body=1.0, head=.85, glide=(7, 18)),
         eagle=dict(ch=.150, np_=10, fan=(14, 82), plen=(.160, .205), slot=.45, tail=.165, tfan=28, tw=.030, body=.95, head=1.05, glide=(6, 14)),
         macaw=dict(ch=.165, np_=10, fan=(8, 64), plen=(.150, .245), slot=.06, tail=.46, tfan=9, tw=.026, body=1.12, head=1.55, glide=(3, -5)))
PARTS = ("body", "covert", "lining", "flight", "tail", "head", "beak", "leg")
class Acc:
    def __init__(s): s.V, s.F, s.M, s.A, s.n = [], [], [], [], 0
    def grid(s, P, m, u, v, r, flip=False):
        """P (a,b,3), attributes u across -1..1, v along 0..1, r one random number"""
        a, b = P.shape[:2]; i = np.arange(a*b).reshape(a, b) + s.n; q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        s.V.append(P.reshape(-1, 3)); s.F.append(q[:, ::-1] if flip else q); s.M.append(np.full(len(q), m)); s.A.append(np.stack([np.broadcast_to(u, (a, b)).ravel(), np.broadcast_to(v, (a, b)).ravel(), np.full(a*b, r)], 1)); s.n += a*b
def blade(base, ang, L, W, slot, lift, curl, nv=7):
    """one feather in the flat wing: base (s, y, z), ang = degrees outwards from straight back; returns (nv, 3, 3), u, v"""
    v = np.linspace(0, 1, nv); w = W*np.sqrt(np.clip(np.minimum(v/.10 + .35, 1), 0, 1))*np.where(v > .97, .30, 1)*(1 - .22*v); w *= 1 - slot*SM(.42, .62, v); a = math.radians(ang) + curl*v; d = np.stack([np.sin(a), -np.cos(a)], 1); st = np.diff(v, prepend=0)[:, None]*L
    c = np.array(base[:2]) + np.cumsum(d*st, 0); n = np.stack([np.cos(a), np.sin(a)], 1); u = np.array([-1, 0, 1.]); P = np.zeros((nv, 3, 3)); P[..., :2] = c[:, None] + n[:, None]*(w[:, None]*u[None]*.5)[..., None]; P[..., 2] = base[2] + lift*v[:, None]**2*L + .10*w[:, None]*(1 - np.abs(u))[None] - .10*w[:, None]*u[None]
    return P, u[None], v[:, None]
def wing(A, k, g, bend):
    q = K[k]; ch = q["ch"]; S_, Y_ = np.array([.018, .06, .13, .20, .245, .30, .335]), np.array([.060, .070, .066, .088, .098, .086, .070]); le = lambda s: np.interp(s, S_, Y_); bone = lambda s: le(s) - .020
    for i in range(q["np_"]):                                                        # primaries, outermost last, each lies over the next inner one
        f = i/(q["np_"]-1); s = .238 + .094*f; an = q["fan"][0] + (q["fan"][1]-q["fan"][0])*f**1.05; L = q["plen"][0] + (q["plen"][1]-q["plen"][0])*(math.sin(f*2.3)/math.sin(1.95) if q["slot"] > .2 else f**.8); L *= (.90 if f > .99 else 1)*g.uniform(.975, 1.02)
        P, u, v = blade((s, bone(s), -.0010*i), an, L, .042 if q["slot"] > .2 else .038, q["slot"], .16 + .10*f if q["slot"] > .2 else .02, -.10); [A.grid(bend(P, sd), 3, u, v, g.random(), sd < 0) for sd in (1, -1)]
    n2 = 15
    for i in range(n2):                                                              # secondaries and tertials
        f = i/(n2-1); s = .030 + .205*f; L = ch*(1.02 - .10*math.sin(f*3.1))*g.uniform(.975, 1.02)*(1 if k != "macaw" else .92); P, u, v = blade((s, bone(s), .0006*(n2-i)*.4), -4 + 16*f, L, .031, 0, .02, .02, 5); [A.grid(bend(P, sd), 3, u, v, g.random(), sd < 0) for sd in (1, -1)]
    for row, (o, l_, z_, m) in enumerate(((.008, .56, .0050, 24), (-.010, .36, .0080, 26))):   # two rows of coverts that overlap like tiles
        for i in range(m): f = i/(m-1); s = .026 + .300*f; P, u, v = blade((s, bone(s) - o*.5, z_), -3 + 14*f + 44*max(0, f-.70)/.30, ch*l_*(1 - .35*max(0, f-.65)/.35)*g.uniform(.93, 1.07), .0205, 0, -.05, 0, 4); [A.grid(bend(P, sd), 1, u, v, g.random(), sd < 0) for sd in (1, -1)]
    s = np.linspace(.0, .338, 15); c = ch*(.44 - .20*SM(.22, .34, s)); th = .021*(1 - .62*SM(.02, .33, s)); x = np.array([0, .04, .14, .32, .62, 1.0]); up = np.array([0, .34, .62, .72, .46, .10]); lo = np.array([0, -.30, -.42, -.40, -.26, .02])
    for z, m, fl in ((up, 1, False), (lo, 2, True)): P = np.stack([np.repeat(s[:, None], 6, 1), le(np.maximum(s, .018))[:, None] - x[None]*c[:, None], z[None]*th[:, None]], -1); [A.grid(bend(P, sd), m, np.linspace(-1, 1, 6)[None], x[None], .5, fl ^ (sd > 0)) for sd in (1, -1)]
def body(A, k, g, dz):
    q = K[k]; b, h = q["body"], q["head"]; a = np.linspace(0, 2*np.pi, 15)
    rows = [(-.150, .004, .008, .006), (-.120, .000, .026, .016), (-.075, -.006, .046, .036), (-.025, -.012, .056, .050), (.030, -.013, .057, .053), (.075, -.008, .051, .047), (.105, .000, .042, .040)]
    rows += [(.125, .005, .030*h, .031*h), (.140, .008, .021*h, .023*h)] if k in ("vulture", "condor") else [(.125, .006, .031*h, .033*h), (.140, .009, .023*h, .026*h)]
    P = np.array([[(r*math.cos(t)*b, y, dz + z*b + e*math.sin(t)*b) for t in a] for y, z, r, e in rows]); A.grid(P, 0, np.cos(a)[None], np.linspace(0, 1, len(rows))[:, None], .5)
    hd = [(.138, .008, .021, .023), (.150, .011, .0215, .0235), (.163, .013, .0215, .0225), (.176, .012, .0175, .0185), (.186, .009, .011, .0125), (.190, .008, .0095, .011)]; y0 = .138; P = np.array([[(r*h*math.cos(t), y0 + (y-y0)*h, dz + z*b + e*h*math.sin(t)) for t in a] for y, z, r, e in hd]); A.grid(P, 5, np.cos(a)[None], np.linspace(0, 1, len(hd))[:, None], .5)
    hook = [(.189, .008, .0094, .0105), (.199, .008, .0078, .0090), (.208, .004, .0058, .0070), (.214, -.003, .0038, .0050), (.2155, -.010, .0010, .0020)]; P = np.array([[(r*h*math.cos(t), y0 + (y-y0)*h, dz + z*b + e*h*math.sin(t)) for t in a] for y, z, r, e in hook]); A.grid(P, 6, np.cos(a)[None], np.linspace(0, 1, 5)[:, None], .5)
    for sd in (1, -1):                                                               # eyes and folded legs
        t2 = np.linspace(0, np.pi, 5); p2 = np.linspace(0, 2*np.pi, 7); c = np.array([sd*.0185*h, y0 + .030*h, dz + .017*b]); A.grid(c + .0042*h*np.stack([np.outer(np.sin(t2), np.cos(p2)), np.outer(np.sin(t2), np.sin(p2)), np.outer(np.cos(t2), np.ones(7))], -1), 7, 0, 1, .0)
        p = np.linspace(0, 2*np.pi, 7); P = np.array([[(sd*.018 + r*math.cos(t), y, dz + z + r*math.sin(t)) for t in p] for y, z, r in ((-.050, -.050*b, .012), (-.095, -.036*b, .0055), (-.140, -.020*b, .0045), (-.165, -.018*b, .007), (-.180, -.022*b, .001))]); A.grid(P, 7, 0, .3, .5)
    n = 12
    for i in range(n):                                                               # tail
        f = (i + .5)/n*2 - 1; L = q["tail"]*((1 - .16*abs(f)) if k != "macaw" else (1 - .62*abs(f)**.75)); P, u, v = blade((f*.016, -.118, dz + .006 - .0012*abs(f)*6), f*q["tfan"], L, q["tw"]*(1 if k != "macaw" else .85), 0, -.03, 0, 6); A.grid(P, 4, u, v, abs(f))
def bird(name, k, t, mats):
    q = K[k]; A = Acc(); g = np.random.default_rng(len(k)*7); c2, s2 = (0, 0) if t is None else (math.cos(2*math.pi*t), math.sin(2*math.pi*t)); ti, to = q["glide"] if t is None else (6 + 36*c2, 20*max(s2, 0) + 34*min(s2, 0)); fo = 0 if t is None else max(0, -s2); tw = 0 if t is None else .30*s2
    tab = np.linspace(0, .75, 301); th = np.radians(ti*SM(-.01, .05, tab) + to*SM(.16, .46, tab)); X = np.r_[0, np.cumsum(np.cos(th[:-1])*.0025)]; Z = np.r_[0, np.cumsum(np.sin(th[:-1])*.0025)]
    def bend(P, sd):
        s, y, z = P[..., 0], P[..., 1], P[..., 2]; y = y - fo*.42*np.clip(s - .20, 0, None); s = np.where(s > .04, .04 + (s - .04)*(1 - .17*fo), s); z = z + (y - .06)*tw*np.clip(s, 0, None)*1.6; sc = np.clip(s, 0, .75); a = np.interp(sc, tab, th); x = np.interp(sc, tab, X) - np.sin(a)*z + np.minimum(s, 0); return np.stack([sd*x, y, np.interp(sc, tab, Z) + np.cos(a)*z], -1)
    wing(A, k, g, bend); body(A, k, g, -.014 if t is None else -.014 - .016*c2); V, F, M, AT = np.concatenate(A.V), np.concatenate(A.F), np.concatenate(A.M), np.concatenate(A.A)
    o = mesh(name, V, F, None, mats, None, dict(fu=AT[:, 0], fv=AT[:, 1], fr=AT[:, 2]), mi=M); return getattr(o, "data", o)
def mats(k):
    """eight feather and skin materials for one kind"""
    C = dict(vulture=dict(body=(.17, .112, .070), covert=(.175, .115, .072), lining=(.44, .36, .27), flight=(.024, .018, .014), tail=(.022, .017, .013), head=(.075, .062, .055), beak=(.016, .015, .015), nape=(.50, .43, .33)),
             condor=dict(body=(.012, .011, .012), covert=(.014, .013, .014), lining=(.72, .70, .66), flight=(.013, .012, .013), tail=(.012, .011, .012), head=(.52, .20, .09), beak=(.48, .42, .33), nape=(.02, .018, .018)),
             eagle=dict(body=(.055, .032, .017), covert=(.070, .042, .022), lining=(.060, .036, .019), flight=(.030, .019, .012), tail=(.040, .027, .018), head=(.16, .085, .030), beak=(.10, .075, .035), nape=(.24, .135, .045)),
             macaw=dict(body=(.56, .018, .010), covert=(.56, .018, .010), lining=(.52, .03, .012), flight=(.010, .070, .38), tail=(.50, .016, .012), head=(.56, .018, .010), beak=(.62, .56, .46), nape=(.56, .018, .010)))[k]; out = []
    for p in PARTS:
        n = mat(f"sh5_{k}_{p}"); u, v, r = n.attr("fu"), n.attr("fv"), n.attr("fr"); c = C.get(p, (.045, .040, .036)); ro = .62; tr = 0
        if p in ("covert", "flight", "tail"):
            sh = n.ss(n.m("ABSOLUTE", u), .14, .0); ed = n.ss(v, .70, 1.0); col = n.hsv(c, .5, 1, n.add(.74, n.mul(r, .55)))
            if k == "macaw" and p == "covert": col = n.mix(n.ss(v, .42, .60), col, (.66, .40, .02)); col = n.mix(n.ss(v, .84, .92), col, (.02, .22, .16))
            if k == "macaw" and p == "tail": col = n.mix(n.ss(r, .45, .75), col, (.02, .12, .45))
            if k == "vulture" and p == "covert": col = n.mix(n.mul(ed, .55), col, (.42, .33, .23))
            if k == "eagle" and p == "tail": col = n.mix(n.ss(v, .55, .30), col, (.30, .25, .19))
            if k == "condor" and p == "covert": col = n.mix(n.mul(ed, .5), col, (.40, .39, .37))
            col = n.mix(n.mul(sh, .45), col, (.32, .27, .21) if k != "macaw" else (.05, .04, .05)); tr = .16
        elif p == "body": col = n.mix(n.ss(v, .70, .84), c, C["nape"]); f = n.noise(n.obj(), 90, 4, .7); col = n.hsv(col, .5, 1, n.add(.62, n.mul(f, .76)))
        elif p == "head": col = n.mix(n.ss(v, .35, .55), c, (.74, .70, .64)) if k == "macaw" else (n.mix(n.ss(v, .0, .7), C["nape"], c) if k == "eagle" else n.hsv(c, .5, 1, n.add(.6, n.mul(n.noise(n.obj(), 60, 3, .6), .8))))
        elif p == "beak": col = n.mix(n.ss(v, .35, .8), (.55, .36, .05) if k == "eagle" else c, (.012, .012, .013)); ro = .35
        elif p == "lining": col = n.hsv(c, .5, 1, n.add(.6, n.mul(n.noise(n.obj(), 70, 4, .7), .8))); tr = .10
        else: col = n.mix(n.ss(v, .6, .9), c, (.006, .005, .004)); ro = .4
        b = n.bsdf(col, ro, spec=.35); n.out(n.mixs(tr, b, n.shader("BsdfTranslucent", Color=col)) if tr else b); out.append(n.id)
    return out
def poses_own(k, N=12): m = mats(k); return [bird(f"{k}_{i:02d}", k, i/N, m) for i in range(N)] + [bird(f"{k}_{N:02d}", k, None, m)]
if __name__ == "__main__":
    ws.fresh(); sc = bpy.context.scene
    for k in K:
        for i, m in enumerate(poses_own(k)):
            w = max(abs(v.co.x) for v in m.vertices)*2; y = [v.co.y for v in m.vertices]
            if i in (0, 3, 6, 9, 12): print("OWN", k, i, "span", round(w, 3), "length", round(max(y)-min(y), 3), "tris", tris(m)); o = bpy.data.objects.new(f"pv_{k}_{i:02d}", m); sc.collection.objects.link(o)
    ws.save("countries/au/cache/bird_test.blend")
