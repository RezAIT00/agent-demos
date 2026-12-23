"""Maasai enkang: loaf-shaped huts of mud and dung in a ring, thorn fence, calf pen, hearths. centred on 0,0; collection ke_village"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; import mats as MT
MUD, TWIG, DARK, EMBER, WOOD, HIDE = range(6); R = 34.0
def hut(mb, g, x, y, rz, L=5.6, W=3.4, H=1.75):
    c, s = math.cos(rz), math.sin(rz); nu, nv = 56, 18; u = np.linspace(0, 2*np.pi, nu+1); v = np.linspace(0, 1, nv); sq = lambda t, e: np.sign(t)*np.abs(t)**e; se = g.integers(1000)
    prof = np.where(v < .62, 1.0 - .06*v/.62, np.sqrt(np.clip(1 - ((v-.62)/.38)**2, 0, 1))**.8*.94); hz = np.where(v < .62, v/.62*.70, .70 + .30*np.sin(np.clip((v-.62)/.38, 0, 1)*np.pi/2)**.9)*H
    X = sq(np.cos(u), .55)[None]*prof[:, None]*L/2; Y = sq(np.sin(u), .55)[None]*prof[:, None]*W/2; Zz = np.repeat(hz[:, None], nu+1, 1); n = wd.fbm(X*1.3+se, Y*1.3 + Zz*1.1, 4, 5); n[:, -1] = n[:, 0]; k = 1 + .035*n; X, Y = X*k, Y*k; Zz = Zz + .04*n*(v[:, None] > .5)
    V = np.stack([x + X*c - Y*s, y + X*s + Y*c, Zz], -1); mb.grid(V, MUD, np.stack([X + Y, Zz], -1).reshape(-1, 2)); T = lambda p: (x + p[0]*c - p[1]*s, y + p[0]*s + p[1]*c, p[2])
    d = L*.30; pr = [(d-.45, -W/2-.75, 0), (d+.45, -W/2-.75, 0), (d+.45, -W/2+.3, 0), (d-.45, -W/2+.3, 0)]; hh = 1.25                                                        # low porch with a dark doorway
    a = np.linspace(0, np.pi, 9); ring = lambda yy, k: np.array([T((d - .62*k*math.cos(q), yy, .15 + hh*k*math.sin(q)**.6 if 0 < q < np.pi else 0)) for q in a]); mb.grid(np.stack([ring(-W/2-.85, 1), ring(-W/2+.35, 1.12)]), MUD, flip=True); mb.grid(np.stack([ring(-W/2-.85, 1), ring(-W/2-.85, .66)]), MUD, flip=False); mb.poly(ring(-W/2-.60, .70), DARK)
    for _ in range(26): q = g.uniform(0, 6.28); r0 = g.uniform(.2, .9); p = np.array([math.cos(q)*L/2*r0, math.sin(q)*W/2*r0]); a2 = g.uniform(0, 6.28); l = g.uniform(.3, .9); z = H*(1 - .16*r0**4) + .03; mb.tube([T((p[0], p[1], z)), T((p[0]+l*math.cos(a2)*.6, p[1]+l*math.sin(a2)*.4, z + g.uniform(-.02, .05)))], .014, 4, TWIG)
def thorn(mb, g, L=3.2, h=1.5, n=46):
    """a stack of cut acacia branches"""
    for _ in range(n):
        p = np.array([g.uniform(-L/2, L/2), g.normal(0, .38), g.uniform(.05, .5)]); d = np.array([g.normal(0, 1), g.normal(0, .6), g.uniform(.05, .9)]); d /= np.linalg.norm(d); l = g.uniform(.8, 1.9); t = np.linspace(0, 1, 5)[:, None]; X = p + d*l*t + np.cumsum(g.normal(0, .05, (5, 3)), 0); X[:, 2] = np.clip(X[:, 2], .02, h*1.1); mb.tube(X, np.linspace(.022, .006, 5), 5, TWIG)
        for k in range(7): q = X[g.integers(1, 5)]; e = g.normal(size=3); e /= np.linalg.norm(e); l2 = g.uniform(.2, .55); Y = np.array([q, q + e*l2*.5 + [0, 0, .03], q + e*l2]); Y[:, 2] = np.maximum(Y[:, 2], .01); mb.tube(Y, [.009, .006, .002], 3, TWIG); [mb.tube([q + e*l2*f_, q + e*l2*f_ + g.normal(0, .035, 3)], [.004, .001], 3, TWIG) for f_ in g.uniform(.2, 1, 4)]
def build(c):
    n = mat("ke_vi_mud"); p = n.pos(); a = n.noise(p, 1.1, 6, .65); b, bh = MT.tx(n, "brown_mud_dry", p, 1.7, .4); cr_ = n.vor(n.v("ADD", p, n.scale(n.noise(p, 2, 3, color=True), .3)), 3.2, "DISTANCE_TO_EDGE", detail=1.0); st = n.noise(n.scale(p, (24, 24, 5)), 1, 3, .7); c_ = n.mix(1, n.mix(n.ss(a, .3, .7), (.235, .155, .098), (.37, .27, .18)), n.hsv(b, .5, .5, 6.0), "MULTIPLY"); c_ = n.mix(n.mul(n.ss(st, .60, .68), .6), c_, (.36, .28, .16)); ck = n.mul(n.ss(cr_, .016, 0), n.ss(n.noise(p, .9, 3), .45, .6)); c_ = n.mix(n.mul(ck, .7), c_, (.04, .027, .018)); n.out(n.bsdf(c_, .95, normal=n.bump(n.sub(n.add(n.mul(bh, .8), n.mul(st, .55)), n.mul(ck, .7)), .016)))
    simple("ke_vi_twig", (.19, .155, .12), .85, 0, .35, 6); simple("ke_vi_dark", (.008, .006, .005), .9); n = mat("ke_vi_ember"); f = n.noise(n.obj(), 14, 4, .6); n.out(n.bsdf((.02, .015, .012), .9, emit=n.ramp(f, [(.45, (.3, .01, 0)), (.6, (1, .22, .02)), (.75, (1, .6, .2))]), estr=n.mul(n.ss(f, .45, .7), 14))); simple("ke_vi_wood", (.14, .085, .05), .8, 0, .3, 5); simple("ke_vi_hide", (.40, .27, .17), .7, 0, .3, 2)
    M = [bpy.data.materials["ke_vi_"+k] for k in ("mud", "twig", "dark", "ember", "wood", "hide")]; g = np.random.default_rng(4); mb = MB(); H = []
    for i in range(13):
        a = 2*np.pi*(i+.5)/14 + g.normal(0, .03); r = R - 7.5 + g.uniform(-1, 1); x, y = r*math.sin(a), r*math.cos(a); hut(mb, g, x, y, -a + (0 if True else 0) + g.normal(0, .08), g.uniform(4.9, 6.2), g.uniform(3.1, 3.7), g.uniform(1.55, 1.9)); H.append((x, y))
    for x, y in ((-6, 4), (9, -8)):                                        # hearths
        for k in range(7): a = 6.28*k/7; mb.lathe([(0, 0), (.15, .02), (.17, .12), (.09, .2), (0, .21)], 9, DARK, (x + .5*math.cos(a), y + .5*math.sin(a), 0))
        mb.lathe([(0, .10), (.3, .07), (.42, .0)], 14, EMBER, (x, y, 0)); [mb.tube([(x + .7*math.cos(a), y + .7*math.sin(a), .05), (x + .05*math.cos(a), y + .05*math.sin(a), .22)], .045, 7, WOOD) for a in g.uniform(0, 6.28, 6)]
    for x, y in ((14, 10), (16, 7)): mb.tube([(x-1.1, y, 0), (x-1.1, y, 1.3)], .04, 6, WOOD); mb.tube([(x+1.1, y, 0), (x+1.1, y, 1.3)], .04, 6, WOOD); mb.tube([(x-1.2, y, 1.25), (x+1.2, y, 1.25)], .03, 6, WOOD); mb.box((x, y, .75), (1.7, .03, .95), HIDE)
    ob = mb.ob("ke_village_huts", c, M); src = coll("ke_src_thorn"); src.use_fake_user = True
    for i in range(3): m2 = MB(); thorn(m2, np.random.default_rng(20+i)); m2.ob(f"ke_thorn{i}", src, M)
    import a3lib; P_ = []; 
    for rr, gap in ((R, .16), (R - .9, .16), (9.5, .35)):
        k = int(2*np.pi*rr/2.1); a = 2*np.pi*np.arange(k)/k; a = a[np.abs((a - 3.4 + np.pi) % (2*np.pi) - np.pi) > gap*(1 if rr > 20 else 1)]; x0 = 0 if rr > 20 else -2; P_.append(np.stack([x0 + rr*np.sin(a), rr*np.cos(a) - (0 if rr > 20 else 3), a], 1))
    q = np.concatenate(P_); a3lib.scatter("ke_village_fence", c, src, np.c_[q[:, :2], 0*q[:, 0]], -q[:, 2] + g.normal(0, .12, len(q)), g.uniform(.8, 1.15, len(q)), g.integers(0, 3, len(q)))
    for i, (x, y) in enumerate(((-6, 4), (9, -8))): li = bpy.data.objects.new(f"ke_hearth{i}", bpy.data.lights.new(f"ke_hearth{i}", "POINT")); li.data.energy, li.data.color, li.data.shadow_soft_size = 130, (1, .42, .12), .2; li.location = (x, y, .7); c.objects.link(li)
    return ob
if __name__ == "__main__":
    sys.path.append(P("shared")); bpy.ops.wm.read_factory_settings(use_empty=True); c = coll("ke_village", bpy.context.scene.collection); o = build(c); print("VILLAGE tris", tris(o.data), [tris(q.data) for q in bpy.data.collections["ke_src_thorn"].objects]); ws.save("countries/ke/assets/village.blend")
