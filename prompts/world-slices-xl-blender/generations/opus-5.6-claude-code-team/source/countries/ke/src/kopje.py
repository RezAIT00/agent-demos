"""granite kopjes: piles of rounded, split boulders with fig bushes between them. collection kopje_a..c (unit: metres, about 40 m across, 15 m high)"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; import mats as MT
def ico(n):
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=n, radius=1.0); bm.verts.ensure_lookup_table(); V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return V, F
I5, I4, I3 = ico(6), ico(5), ico(4)
def boulder(g, c, s, rz, tilt, seed, big):
    V, F = I5 if big > 9.5 else I4 if big > 3.2 else I3; e = .50; W = np.sign(V)*np.abs(V)**e; W /= np.max(np.abs(W), axis=1).max()/1.0; W = W/np.linalg.norm(W, axis=1, keepdims=True)*(.45*np.linalg.norm(V, axis=1, keepdims=True) + .55*np.linalg.norm(W, axis=1, keepdims=True)); P_ = W*np.array(s)
    q = P_/max(big, 1)*3.0; n1 = wd.fbm(q[:, 0] + seed, q[:, 1] + .7*q[:, 2], 5, seed) + wd.fbm(q[:, 1] - seed, q[:, 2]*1.3, 4, seed+3); d = V/np.linalg.norm(V, axis=1, keepdims=True); k = 1 + .10*n1; ck = np.abs(wd.fbm(q[:, 0]*.55 + seed, q[:, 2]*.55 + q[:, 1]*.3, 3, seed+7)); k = k - .13*np.exp(-(ck/.03)**2)                       # split along a joint
    sl = np.sin(n1*7 + q[:, 2]*2.2); k = k + .012*np.sign(sl)*np.minimum(np.abs(sl)*3, 1)               # onion skin flakes
    P_ = P_*k[:, None]; M = (Matrix.Rotation(rz, 3, "Z") @ Matrix.Rotation(tilt[0], 3, "X") @ Matrix.Rotation(tilt[1], 3, "Y")); return P_ @ np.array(M).T + c, F
def build(name, seed, c, R=20, H=15, n=46):
    g = np.random.default_rng(seed); V, F, k = [], [], 0; tops = []
    def add(p, s, rz, t): nonlocal k; v, f = boulder(g, np.array(p), s, rz, t, int(g.integers(900)), max(s)); V.append(v); F.append(f + k); k += len(v); tops.append((p[0], p[1], p[2] + s[2]))
    base = [((-.10, .0), (.62, .46), .52), ((.42, .16), (.40, .34), .44), ((-.50, -.18), (.36, .34), .34), ((.12, -.38), (.44, .26), .30), ((-.28, .42), (.38, .26), .36)]
    for i, ((x, y), (a, b), h) in enumerate(base): add((x*R, y*R, H*h*.18), (a*R, b*R, H*h), g.uniform(-.5, .5) + (seed % 3), (g.normal(0, .06), g.normal(0, .06)))        # whalebacks
    for i, (x, y, s, z) in enumerate(((-.22, .06, .22, .60), (.10, -.10, .17, .56), (.38, .14, .20, .50), (-.52, -.12, .17, .38), (-.02, .16, .15, .60), (.54, .22, .12, .42), (.16, -.42, .16, .32), (-.36, .44, .15, .38))):          # perched blocks, some split in two
        t = (g.normal(0, .14), g.normal(0, .14)); q = g.uniform(0, 3); sz = (s*R*g.uniform(.9, 1.25), s*R*g.uniform(.7, 1.0), s*R*g.uniform(.55, .85)); add((x*R, y*R, z*H*.70 + sz[2]*.35), sz, q, t)
        if i % 2 == 0: add((x*R + math.cos(q)*sz[0]*1.35, y*R + math.sin(q)*sz[0]*1.35, z*H*.70 + sz[2]*.1), (sz[0]*.55, sz[1]*.8, sz[2]*.8), q + .15, (t[0]+.12, t[1]-.2))
    top_i = int(seed) % 3; add(((-.24, .12, .40)[top_i]*R, (.06, -.08, .14)[top_i]*R, H*.74), (R*.13, R*.10, R*.10), 1.0, (.12, .08))
    for i in range(n*2): a = g.uniform(0, 6.28); r = R*(.45 + .85*g.random()**.8); s = R*g.uniform(.02, .11)*(1.35 - r/R*.75); add((r*math.cos(a), r*math.sin(a)*.9, H*.22*max(0, 1 - r/R) + s*.2), (s*g.uniform(.8, 1.6), s*g.uniform(.7, 1.2), s*g.uniform(.5, .9)), g.uniform(0, 3), tuple(g.normal(0, .25, 2)))
    V = np.concatenate(V); F = np.concatenate(F); keep = (V[F][:, :, 2].max(1) > -.6); return mesh(name, V, F[keep], c, [bpy.data.materials["ke_granite"]])
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); n = mat("ke_granite"); p = n.pos(); nz = n.sep(n.nrm())[2]; z = n.sep(p)[2]; a, ah = MT.tx(n, "cliff_side", p, 7, .3); g1 = n.noise(p, .25, 6, .62); g2 = n.noise(p, 2.6, 6, .7); st = n.noise(n.scale(p, (.9, .9, .06)), 1, 5, .62)
    col = n.mix(n.ss(g1, .32, .66), (.215, .150, .115), (.42, .315, .25)); col = n.mix(n.mul(n.ss(st, .54, .68), n.ss(nz, .75, .2)), col, (.060, .052, .048)); col = n.mix(n.mul(n.ss(g2, .60, .70), n.ss(nz, .1, .6)), col, (.42, .37, .20)); col = n.mix(n.mul(n.ss(g2, .36, .28), .6), col, (.10, .105, .075)); d = n.remap(n.bw(a), .05, .35, .72, 1.18); col = n.mix(1, col, n.comb(d, d, d), "MULTIPLY"); jo = n.vor(n.v("ADD", n.scale(p, (1, 1, 1.7)), n.scale(n.noise(p, .35, 4, color=True), 5.0)), .16, "DISTANCE_TO_EDGE", detail=1.0); jk = n.mul(n.ss(jo, .020, 0), n.ss(n.noise(p, .12, 3), .40, .55)); col = n.mix(n.mul(jk, .85), col, (.030, .024, .020)); li_ = n.vor(n.v("ADD", p, n.scale(n.noise(p, 3, 3, color=True), .5)), 1.9); lc = n.sep(n.vor(p, 1.9, out="Color"))[0]; lm = n.mul(n.mul(n.ss(li_, .34, .22), n.ss(lc, .55, .62)), n.ss(n.noise(p, .22, 3), .48, .60)); col = n.mix(n.mul(lm, .8), col, n.mix(n.ss(lc, .75, .80), (.44, .44, .33), (.52, .23, .045))); g3 = n.noise(p, 14, 5, .72); fl_ = n.noise(n.v("ADD", n.scale(p, (.7, .7, 2.4)), n.scale(n.noise(p, .8, 3, color=True), 1.2)), .9, 3, .5); fl_ = n.m("FRACT", n.mul(fl_, 5)); col = n.hsv(col, .5, 1, n.remap(g3, .3, .7, .80, 1.18)); n.out(n.bsdf(col, .92, normal=n.bump(n.sub(n.add(n.add(n.mul(ah, 1.8), n.mul(g2, .8)), n.add(n.mul(g3, .22), n.mul(n.ss(fl_, 0, .22), .35))), n.mul(jk, 1.6)), .11), spec=.2))
    r = bpy.context.scene.collection
    for i, k in enumerate("abc"): c = coll(f"kopje_{k}", r); o = build(f"kopje_{k}_m", 11+i*7, c, 20, (15, 17, 12)[i], (46, 38, 54)[i]); tot = tris(o.data); o2 = bpy.data.objects.new(f"kopje_{k}_l", o.data.copy()); c2 = coll(f"kopje_{k}_far", r); c2.objects.link(o2); decimate(o2, 26000/tot); print("KOPJE", k, tot, tris(o2.data), [round(v, 1) for v in o.dimensions])
    ws.save("countries/ke/assets/kopje.blend")
