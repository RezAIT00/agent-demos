"""terrain + faces + water for one country. blender -b --python base.py -- au|ke [coarse]"""
import sys, os, importlib.util, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from a5 import *; import mats
def load_geo(cc):
    sp = importlib.util.spec_from_file_location("geo_" + cc, P(f"countries/{cc}/src/geo.py")); g = importlib.util.module_from_spec(sp); sp.loader.exec_module(g); return g

def face_patch(cc, G, r0, r1, z1, side, coll_, m, step=.32, amp=1.2, seed=0, dig=None):
    """fine, truly displaced piece of the entry face around the secret; its border meets the coarse face exactly"""
    r = np.arange(r0, r1 + .01, step); bur = getattr(G, 'BUR', None) if step < .5 else None; r = np.unique(np.round(np.r_[r, np.arange(bur[0]-12 if cc == 'ke' else bur[0]-4, bur[0]+8, .07)], 3)) if bur and side == 'in' else r; sg = -1 if side == "in" else 1; H = ws.HALF; top = G.height(r*sg*np.sin(H), r*np.cos(H)); nz = int((-z1 + 4)/step); t = np.linspace(0, 1, nz)**1.25; t = np.unique(np.round(np.r_[t, np.arange(0, 10.5 if cc == 'ke' else 5.2, .07)/(-z1 + 3)], 5)) if bur and side == 'in' else t; nz = len(t)
    fz = top[:, None] + (z1 - top)[:, None]*t[None]; fr = np.repeat(r[:, None], nz, 1); dep = top[:, None] - fz; w = np.clip(np.minimum(np.minimum(fr-r0, r1-fr), fz-z1)/5, 0, 1); w = w*w*(3-2*w)*np.clip(dep/1.2, 0, 1)
    base = -amp*(.5 + .5*wd.fbm(fr/9, fz/5, 6, seed+5+(0 if sg < 0 else -1)))*np.clip(dep/3, 0, 1)
    led = wd.fbm(fr*.02, fz*1.1 + 1.5*wd.fbm(fr/12, fz/9, 3, 5), 5, 31)                                    # beds stand proud or weather back
    fine = -.55*np.clip(led, -1, 1) - .5*wd.fbm(fr/2.6, fz/1.7, 5, 32) - .16*wd.fbm(fr/.7, fz/.6, 3, 33); ck = np.abs(wd.fbm(fr/6, fz/9, 4, 34)); fine = fine - .5*wd.smooth(.07, .0, ck)*np.clip(dep/2, 0, 1)
    cut = np.minimum(base + w*(fine - .35), .0); nrm = np.array([sg*np.cos(H), -np.sin(H)])
    if dig: dd, k_ = dig(fr, fz); cut = cut*(1-.85*k_) - dd                      # hand-dug pocket
    X = fr*sg*np.sin(H) + nrm[0]*cut; Y = fr*np.cos(H) + nrm[1]*cut
    return wd._mesh(f"{cc}_face_patch_{side}", np.stack([X, Y, fz], -1).reshape(-1, 3), wd._quads(len(r), nz, sg < 0), coll_, m, np.stack([fr, fz], -1).reshape(-1, 2), {"depth": dep}), (r, fz, cut)

def water_body(name, G, coll_, m, level, region, step=(4.0, 1/150), wob=.0, under=.6):
    """closed prism over the cells whose bed lies below the water level"""
    r, u = wd.axis(ws.R_IN + 40, ws.R - .15, step[0]), wd.axis(-1, 1, step[1]); rr, uu = np.meshgrid(r, u, indexing="ij"); a = uu*(ws.HALF - .00012); x, y = rr*np.sin(a), rr*np.cos(a); z = G.height(x, y); wet = (z < level + .35) & region(x, y)
    c = wet[:-1, :-1] | wet[1:, :-1] | wet[:-1, 1:] | wet[1:, 1:]; nr, nc = z.shape; top = np.stack([x, y, np.full_like(z, level) + wob*wd.fbm(x/18, y/18, 3, 77)], -1).reshape(-1, 3); bot = np.stack([x, y, np.minimum(z, level) - under], -1).reshape(-1, 3); N = nr*nc; F = []
    i, j = np.where(c); q = i*nc + j; F.append(np.stack([q, q+nc, q+nc+1, q+1], 1)[:, ::-1]); F.append(np.stack([q, q+nc, q+nc+1, q+1], 1) + N)
    pad = np.pad(c, 1); 
    for di, dj, e0, e1 in ((-1, 0, 0, 1), (1, 0, nc+1, nc), (0, -1, nc, 0), (0, 1, 1, nc+1)):
        ex = c & ~pad[1+di:1+di+c.shape[0], 1+dj:1+dj+c.shape[1]]; i, j = np.where(ex); q = i*nc + j; F.append(np.stack([q+e0, q+e1, q+e1+N, q+e0+N], 1))
    ob = mesh(name, np.concatenate([top, bot]), np.concatenate(F), coll_, [m], smooth=False)
    import bmesh; bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); return ob

def base(cc, cols, coarse=False, water=False):
    G = load_geo(cc); t = time.time(); k = 2.6 if coarse else 1.0
    names = ["land", "city", "rock", "beach", "north", "road", "sea", "edge", "kata", "salt", "creek", "opal", "vine", "tar", "reef", "flute", "cave"] if cc == "au" else ["wet", "bare", "worn", "hill", "river", "edge", "mount", "snowy", "lake", "green", "tar", "tea", "burn"]; memo = {}
    def H(x, y): z, a = G.height(x, y, True); memo.update(a); return z - G.mount_map("sink", x, y) if cc == "ke" else z          # the cut rock of the mountain stands in front of the height field
    A = {n: (lambda x, y, z, n=n: memo[n]) for n in names if n not in ("land", "edge")}; ff = mats.au_face if cc == "au" else mats.ke_face; F = ff("in"); M = dict(terrain=mats.au_terrain() if cc == "au" else mats.ke_terrain(), face_in=F, face_out=ff("out"), rim=ff("rim"))
    r0, r1, z1 = 600.0, 800.0, -62.0
    dense = [(560, 830, .75)] if not coarse else None
    parts = wd.build_wedge(cc, H, r=np.unique(np.r_[wd.axis(60, 1200, 1.9*k, dense), r0, r1]), u=wd.axis(-1, 1, k/335), coll=cols["MAIN"], attrs=A, mats=M, seed=7, hole_in=lambda r, z: (r > r0) & (r < r1) & (z > z1), face_rows=180 if not coarse else 90)
    patch, info = face_patch(cc, G, r0, r1, z1 - 3, "in", cols["CUT"], F, .32 if not coarse else .8, seed=7, dig=getattr(G, "dig", None))
    if "FAR" in cols:                                                      # back wall behind the opening, so nothing gapes from far away: same rock, 4.5 m further in
        bk, _ = face_patch(cc, G, r0, r1, z1 - 3, "in", cols["MAIN"], F, 1.6, seed=7); bk.name = f"{cc}_face_back"; bk.location = (math.cos(ws.HALF)*9, math.sin(ws.HALF)*9, -.6); cv, _ = face_patch(cc, G, r0, r1, z1 - 3, "in", cols["FAR"], F, 1.6, seed=7); cv.name = f"{cc}_face_cover"          # FAR: the opening is shut flush, seen from far there is no hole
    gx, gy = np.arange(-470, 471, 2.0), np.arange(560, 861, 2.0); XX, YY = np.meshgrid(gx, gy, indexing="ij"); np.savez_compressed(P(f"countries/{cc}/assets/ground.npz"), x=gx, y=gy, z=G.height(XX, YY))
    if not water: pass
    elif cc == "au": water_body("au_sea", G, cols["MAIN"], mats.water("au_sea", (.0075, .026, .026), (.80, .30, .26), .13, wave=1.0), 0.0, lambda x, y: y > 560)
    else: water_body("ke_river", G, cols["MAIN"], mats.water("ke_river", (.062, .046, .028), (.50, .66, .84), 1.6, wave=.55, surf=(.8, .8, .8)), G.WZ, lambda x, y: True, (2.0, 1/300))
    print("BASE", cc, round(time.time()-t, 1), "s", {k: tris(v.data) for k, v in parts.items()}, "patch", tris(patch.data), flush=True); return G, parts, info

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--")+1:]; cols = ws.fresh(a[0]); base(a[0], cols, "coarse" in a); ws.save(f"countries/{a[0]}/assets/base_{a[0]}.blend")
