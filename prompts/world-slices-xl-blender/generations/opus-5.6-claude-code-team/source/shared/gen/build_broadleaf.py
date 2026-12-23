"""blender -b --python shared/gen/build_broadleaf.py  -> shared/broadleaf.blend, shared/cherry.blend, shared/shrubs.blend"""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
from a2lib import *
import wscommon as ws
from veg_mats import *

def tree_mesh(name, spec, lod, bk, lf):
    z = np.load(f"{H}/cache/{spec}.npz"); g = lambda k: z[f"{k}{lod}"]
    bv, lv = g("bark_v"), g("leaf_v"); nb = len(bv)
    return dict(co=np.vstack([bv, lv]), q=g("bark_f"), t=g("leaf_f") + nb, uv=np.vstack([g("bark_uv"), np.zeros((len(lv), 2))]),
                lt=np.r_[np.zeros(nb), g("leaf_t")], ld=np.r_[np.zeros(nb), g("leaf_d")], bk=bk, lf=lf)

def emit(name, d, mats, coll):
    return mesh(name, d["co"], d["t"], d["q"], d["uv"], {"leaf_t": d["lt"], "leaf_d": d["ld"]}, None, mats, d.get("tm", 1), d.get("qm", 0), True, coll)

def coll(name):
    c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); return c

def join(parts, rng):
    """parts: list of (dict, x, y, rz, s, mat offset)"""
    out = {k: [] for k in ("co", "t", "q", "uv", "lt", "ld", "tm", "qm")}; n = 0
    for d, x, y, a, s, mo in parts:
        c, k = np.cos(a) * s, np.sin(a) * s
        out["co"].append(d["co"] @ np.array([[c, k, 0], [-k, c, 0], [0, 0, s]]) + [x, y, 0]); out["t"].append(d["t"] + n); out["q"].append(d["q"] + n)
        for i in ("uv", "lt", "ld"): out[i].append(d[i])
        out["tm"].append(np.full(len(d["t"]), mo + 1)); out["qm"].append(np.full(len(d["q"]), mo)); n += len(d["co"])
    return {k: (np.vstack(v) if v[0].ndim == 2 else np.concatenate(v)) for k, v in out.items()}

def clump(name, menu, n, rad, rng, mats, mind=.62, under=None):
    """menu: list of (dict, crown radius, weight, mat offset). poisson-ish packing, crowns interlock like real woods"""
    P, parts, w = [], [], np.array([m[2] for m in menu], float); w /= w.sum()
    for _ in range(4000):
        if len(parts) >= n: break
        i = rng.choice(len(menu), p=w); a, r = rng.random() * 6.283, rad * rng.random() ** .5; x, y = np.cos(a) * r, np.sin(a) * r; s = rng.uniform(.72, 1.18); cr = menu[i][1] * s
        if all((x - p[0]) ** 2 + (y - p[1]) ** 2 > (mind * (cr + p[2])) ** 2 for p in P):
            P.append((x, y, cr)); parts.append((menu[i][0], x, y, rng.random() * 6.283, s, menu[i][3]))
    if under:
        for _ in range(under[2]):
            a, r = rng.random() * 6.283, rad * rng.uniform(.2, 1.12); parts.append((under[0], np.cos(a) * r, np.sin(a) * r, rng.random() * 6.283, rng.uniform(.8, 1.7), under[1]))
    ob = emit(name, join(parts, rng), mats, coll(name)); print(f"{name}: {len(parts)} trees, {len(ob.data.loops) - 2 * len(ob.data.polygons)} tris, r={max(np.hypot(p[0], p[1]) + p[2] for p in P):.0f} m", flush=True)
    return ob

def report(names):
    for c in names:
        for o in bpy.data.collections[c].objects: print(c, "tris", len(o.data.loops) - 2 * len(o.data.polygons), "size", [round(v, 1) for v in o.dimensions], flush=True)

which = (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["broadleaf", "cherry", "shrubs"]) if __name__ == "__main__" else []
if "broadleaf" in which:
    ws.fresh(); rng = np.random.default_rng(3)
    b1, b2 = bark("A2_bark_zelkova", "japanese_zelkova_bark", 1.2, (.8, .76, .7), .5), bark("A2_bark_willow", "bark_willow", 1.2, (.75, .7, .62), .3)
    L = [leaf("A2_leaf_oak", (.030, .056, .013), (.100, .150, .032), (.21, .31, .04)), leaf("A2_leaf_maple", (.040, .070, .015), (.140, .190, .040), (.28, .36, .04)),
         leaf("A2_leaf_camphor", (.022, .045, .013), (.070, .118, .027), (.15, .24, .03), rough=.34), leaf("A2_leaf_olive", (.036, .050, .020), (.110, .130, .052), (.17, .21, .05))]
    mats = [b1, L[0], b1, L[1], b2, L[2], b2, L[3]]
    kinds = [("oak", 0, 6.6), ("maple", 2, 4.6), ("camphor", 4, 7.2), ("slim", 6, 3.1), ("young", 2, 2.2)]
    names = []
    for nm, mo, cr in kinds:
        for lod, tag in ((0, "HERO"), (1, "MID"), (2, "FAR")):
            d = tree_mesh(nm, nm, lod, 0, 0); c = coll(f"TREE_{nm}_{tag}"); names.append(c.name); emit(c.name, d, mats[mo:mo + 2], c)
    D = {nm: (tree_mesh(nm, nm, 2, 0, 0), cr, mo) for nm, mo, cr in kinds}
    m = lambda **w: [(D[k][0], D[k][1], v, D[k][2]) for k, v in w.items()]
    for nm, menu, n, r in (("TREE_CLUMP_MIXED_A", m(oak=3, maple=3, slim=2, young=2), 14, 14), ("TREE_CLUMP_MIXED_B", m(oak=2, camphor=2, slim=2, young=3), 14, 14.5),
                           ("TREE_CLUMP_DARK_A", m(camphor=4, oak=1, young=1), 11, 14), ("TREE_CLUMP_LIGHT_A", m(maple=4, slim=3, young=3), 15, 12), ("TREE_CLUMP_OLIVE_A", m(slim=5, young=2, oak=1), 16, 12)):
        clump(nm, menu, n, r, rng, mats, under=(tree_mesh("shrubC", "shrubC", 2, 0, 0), 4, 16)); names.append(nm)
    report(names); ws.save("shared/broadleaf.blend")
if "cherry" in which:
    ws.fresh(); rng = np.random.default_rng(8)
    b = bark("A2_bark_sakura", "sakura_bark", .9, (.62, .55, .52), .25)
    A = [blossom("A2_sakura_pale", (.80, .62, .66), (.88, .78, .79)), blossom("A2_sakura_pink", (.70, .40, .48), (.84, .62, .67))]
    mats = [b, A[0], b, A[1]]; names = []; D = {}
    for nm, mo, cr in (("cherryA", 0, 5.0), ("cherryB", 0, 5.6), ("cherryC", 2, 3.2)):
        for lod, tag in ((0, "HERO"), (1, "MID"), (2, "FAR")):
            d = tree_mesh(nm, nm, lod, 0, 0); c = coll(f"TREE_{nm}_{tag}"); names.append(c.name); emit(c.name, d, mats[mo:mo + 2], c); D[nm] = (d, cr, mo)
    m = lambda **w: [(D[k][0], D[k][1], v, D[k][2]) for k, v in w.items()]
    clump("TREE_CLUMP_CHERRY_A", m(cherryA=3, cherryB=2, cherryC=2), 11, 13, rng, mats); clump("TREE_CLUMP_CHERRY_B", m(cherryA=2, cherryB=1, cherryC=4), 12, 12, rng, mats)
    report(names); ws.save("shared/cherry.blend")
if "shrubs" in which:
    ws.fresh(); rng = np.random.default_rng(12)
    b = bark("A2_bark_shrub", "bark_willow", .4, (.6, .52, .45))
    L = [leaf("A2_leaf_box", (.022, .040, .012), (.070, .105, .024), (.14, .22, .03)), leaf("A2_leaf_bush", (.036, .058, .014), (.115, .150, .034), (.22, .29, .04)),
         leaf("A2_leaf_laurel", (.018, .036, .012), (.055, .090, .024), (.12, .19, .03), rough=.3), leaf("A2_leaf_dry", (.060, .066, .028), (.165, .160, .070), (.24, .24, .07))]
    mats = [b, L[0], b, L[1], b, L[2], b, L[3]]; names = []; D = {}
    for nm, mo, cr in (("shrubA", 0, 1.25), ("shrubB", 2, 1.), ("shrubC", 4, 1.6), ("shrubD", 6, .6)):
        for lod, tag in ((0, "HERO"), (1, "MID"), (2, "FAR")):
            d = tree_mesh(nm, nm, lod, 0, 0); c = coll(f"SHRUB_{nm[-1]}_{tag}"); names.append(c.name); emit(c.name, d, mats[mo:mo + 2], c); D[nm] = (d, cr, mo)
    m = lambda **w: [(D[k][0], D[k][1], v, D[k][2]) for k, v in w.items()]
    for nm, menu, n, r in (("SHRUB_CLUMP_GREEN_A", m(shrubA=3, shrubB=3, shrubC=2), 18, 5), ("SHRUB_CLUMP_GREEN_B", m(shrubB=4, shrubC=1, shrubD=3), 20, 4.5), ("SHRUB_CLUMP_DRY_A", m(shrubD=5, shrubB=1), 18, 4)):
        clump(nm, menu, n, r, rng, mats, .55); names.append(nm)
    report(names); ws.save("shared/shrubs.blend")
