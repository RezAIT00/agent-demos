"""Cut faces for agent 2's countries: painted strata + scanned rock detail + real relief."""
from a2lib import *
from a2np import *
import wedge
Z1, Z0, ZR = 14., -446., -150.
HR0, HR1, HZ0 = 596., 806., -62.
def load_h(path):
    im = bpy.data.images.load(path); im.colorspace_settings.name = "Non-Color"; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, 0].copy(); bpy.data.images.remove(im); return a * 4 - 2
def samp(a, r, z, r0, r1, z1, z0):
    h, w = a.shape; x = np.clip((r - r0) / (r1 - r0) * w - .5, 0, w - 1.001); y = np.clip((z1 - z) / (z1 - z0) * h - .5, 0, h - 1.001); i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j
    return (a[i, j] * (1 - fx) + a[i, j + 1] * fx) * (1 - fy) + (a[i + 1, j] * (1 - fx) + a[i + 1, j + 1] * fx) * fy
def material(cc, side, rocks, box, wet=0., relief=True):
    r0, r1, z1, z0 = box; g = mat(f"{cc}_face_{side}"); u = g.uv(); A = f"countries/{cc}/assets/face_{side}"
    wq = g.noise(u, .9, 5, .62, color=True); wr = g.noise(u, 4.1, 3, .6, color=True); uw_ = u + (wq - (.5, .5, .5)) * .85 + (wr - (.5, .5, .5)) * .22          # ragged edges instead of image steps
    v = g.rot2(uw_, 0, (1 / (r1 - r0), 1 / (z1 - z0), 1), (-r0 / (r1 - r0), -z0 / (z1 - z0), 0)); col = g.img(A + ".jpg", v, ext="EXTEND")
    a, b = g.tex(rocks[0], u, 5.3, rot=.3), g.tex(rocks[1], u, 13., rot=1.9); n = g.noise(u, .11, 5, .6)
    lum = lambda t, m: g.hsv(t["col"], .5, .45, 1. / m); d = g.mix(lum(a, rocks[2]), lum(b, rocks[3]), n.ss(.4, .6)); c = g.mix(col, d, .82, "MULTIPLY"); c = g.hsv(c, .5 if cc == 'jp' else .507, 1.02 if cc == 'jp' else .98, 1.42 if cc == 'jp' else .68)
    nor = g.nmap(g.mix(a["nor"], b["nor"], n.ss(.4, .6)), 1.5); k = g.noise(u, 7., 5, .65)
    if relief: nor = g.bump(g.img(A + "_h2.png", v, True, ext="EXTEND").x, 2.2, .75, nor)
    nor = g.bump(k, .035, .7, nor); w = g.noise(u * (1., .06, 1.), .5, 5, .6).ss(.60, .72) * wet
    if side == "rim" and cc == "jp":                                                   # rock round the magma chamber (r 26, z 50): baked dark, a few dull red cracks right at its wall
        dx, dz = (u.x - 26.) / 48., (u.y - 50.) / 16.; q = (dx * dx + dz * dz) ** .5 + (n - .5) * .5; c = g.mix(c, (.040, .031, .028), q.ln(2.3, 1.05) * .85)
    c = g.mix(c, g.hsv(c, .5, 1.1, .45), w); surf = g.bsdf(c, g.mixf(g.map(k, .3, .7, .78, .98), .22, w), nor, Specular_IOR_Level=.35)
    if side in ("in", "out"):                                                          # mantle: dark rock with glowing veins, stronger towards the core
        z = u.y; R_ = u.x; hot = (z.ln(-170, -420) + R_.ln(330, 60) * z.ln(-60, -260)).min(1.3); w_ = u + (g.noise(u, .045, 5, .6, color=True) - (.5, .5, .5)) * 24.; w_ = w_ * (1., .75, 0.); e1, e2 = g.voro(w_, .042, "DISTANCE_TO_EDGE"), g.voro(w_ + (31., 17., 0.), .13, "DISTANCE_TO_EDGE"); br = g.noise(u, .028, 4, .6).ss(.40, .62)      # cooling cracks between dark plates, not drawn lines
        e = hot * hot * ((e1.ss(.050, .0) ** 2. * 3.4 + e2.ss(.028, .0) ** 2. * 1.3) * (br + .06) + e1.ss(.34, .0) ** 2. * br * .16 + .03)
        em = g.shader("Emission", Color=(1., .17, .018, 1), Strength=e); surf = g.adds(surf, em)
    return g.out(surf)
def displace(ob, H, box, sg, taper=3.):
    """push a wedge face in by the painted relief"""
    me = ob.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); r = np.hypot(co[:, 0], co[:, 1]); s, c = math.sin(HALF), math.cos(HALF); r = sg * co[:, 0] * s + co[:, 1] * c; d = np.empty(n, np.float32); me.attributes["depth"].data.foreach_get("value", d)
    off = (samp(H, r, co[:, 2], *box) - 1.45) * np.clip(d / taper, 0, 1) * np.where(d > 60, 1.8, 1.); h_ = np.maximum.reduce([HR0 + 7 - r, r - HR1 + 7, HZ0 + 6 - co[:, 2]]) + seam_n(r, co[:, 2]); off = off - (.7 * ss(3.3, .4, h_) if sg < 0 else 0.); co[:, 0] = r * sg * s + sg * c * off; co[:, 1] = r * c - s * off; me.vertices.foreach_set("co", co.ravel()); me.update()
def bench(cc, side, a, z, d, box, finds, deep):
    """ledges in metres into the rock (strata.py paints them in step with the beds). None close to openings, the hero patch, corners, top and foot"""
    B = np.load(f"{ROOT}/countries/{cc}/assets/face_{side}_b.npy").astype(np.float32); o = samp(B, a, z, *box); import facefinds as ff
    for F in (finds, deep):
        L_ = [f for f in F or [] if f["side"] == side and f.get("open", True)]
        if L_: o = o * np.clip(ss(2.5, 13., ff.q_of(a, z, L_)), 0, 1)
    if side == "rim": e_, bt = 474. - np.abs(a), wedge.depth(np.full(a.shape, 1200.))
    else: e_, bt = np.minimum(1200. - a, a - 60.), wedge.depth(a)
    if side == "in": o = o * np.maximum(ss(-68, -88, z), np.maximum(ss(HR0 - 4, HR0 - 26, a), ss(HR1 + 4, HR1 + 26, a)))
    return o * ss(2, 22, e_) * ss(1, 20, z + bt)
def ledge(ob, cc, side, box, finds, deep):
    me = ob.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); d = np.empty(n, np.float32); me.attributes["depth"].data.foreach_get("value", d); s, c = math.sin(HALF), math.cos(HALF)
    if side == "rim": R_ = np.hypot(co[:, 0], co[:, 1]); a = np.arctan2(co[:, 0], co[:, 1]); o = bench(cc, side, a * 1200., co[:, 2], d, box, finds, deep); k = (R_ - o) / R_; co[:, 0] *= k; co[:, 1] *= k
    else: sg = -1 if side == "in" else 1; r = sg * co[:, 0] * s + co[:, 1] * c; o = bench(cc, side, r, co[:, 2], d, box, finds, deep); co[:, 0] -= sg * c * o; co[:, 1] += s * o
    me.vertices.foreach_set("co", co.ravel()); me.update(); print(f"[{cc}] ledges {side}: up to {o.max():.1f} m deep, {(o > 2).mean() * 100:.0f} % of the face deeper than 2 m")
def seam_n(r, z): return 1.1 * fbm(np.asarray(r) / 5., np.asarray(z) / 5., 4, 71)
def hero_patch(cc, coll, m, top_r, top_z, hole=None, step=.25):
    """dense entry-face patch with true relief. hole(r, z) -> mask of removed cells"""
    H = load_h(f"{ROOT}/countries/{cc}/assets/face_hero_h.png"); r = np.arange(HR0 + 4, HR1 - 4 + 1e-6, step); T = np.interp(r, top_r, top_z); m_ = int((8 - (HZ0 + 3)) / step); t = np.linspace(0, 1, m_) ** 1.12
    rr = np.repeat(r[:, None], m_, 1); zz = T[:, None] - t[None] * (T[:, None] - (HZ0 + 3)); d = T[:, None] - zz; off = (samp(H, rr, zz, HR0, HR1, Z1, HZ0) - 1.45) * np.clip(d / 1.6, 0, 1); rim = np.minimum.reduce([rr - r[0], r[-1] - rr, zz - zz.min()]); off = off - .8 * ss(.5, 2.9, 3. - rim + seam_n(rr, zz))
    s, c = math.sin(HALF), math.cos(HALF); co = np.stack([-rr * s - c * off, rr * c - s * off, zz], -1).reshape(-1, 3); q = wedge._quads(len(r), m_, True)
    if hole is not None: q = q[~hole(rr.ravel()[q].mean(1), zz.ravel()[q].mean(1))]
    return mesh(f"{cc}_face_hero", co, None, q, np.stack([rr, zz], -1).reshape(-1, 2), {"depth": d.ravel()}, None, [m], coll=coll)
def make(cc, C, height, r, u, attrs, tmat, rocks, hole=None, wet=0., seed=3, finds=None, deep=None):
    bi, br, bh = (60., 1200., Z1, Z0), None, (HR0, HR1, Z1, HZ0); tops = np.load(f"{ROOT}/countries/{cc}/assets/face_tops.npz"); rz = 14 if cc == "eg" else max(14, tops["trim"].max() + 4); br = (-474., 474., float(rz), ZR)
    mats = dict(terrain=tmat, face_in=material(cc, "in", rocks, bi, wet, False), face_out=material(cc, "out", rocks, bi, wet, False), rim=material(cc, "rim", rocks, br, wet, False)); mh = material(cc, "hero", rocks, bh, wet)
    inner = lambda rr, zz: (rr > HR0 + 7) & (rr < HR1 - 7) & (zz > HZ0 + 6)
    P = wedge.build_wedge(cc, height, r, u, C["MAIN"], attrs, mats, seed, hole_in=inner, face_rows=170)
    for k, sg in (("face_in", -1), ("face_out", 1)): displace(P[k], load_h(f"{ROOT}/countries/{cc}/assets/face_{k[5:]}_h.png"), bi, sg)
    for k, p, bx in (("in", "face_in", bi), ("out", "face_out", bi), ("rim", "rim", br)): ledge(P[p], cc, k, bx, finds, deep)
    P["hero"] = hero_patch(cc, C["CUT"], mh, tops["r"], tops["tin"], hole)
    if finds: import facefinds as ff; print(f"[{cc}] openings for finds:", {k: ff.pierce(P[p], k, finds, c) for k, p, c in (("in", "hero", 0), ("out", "face_out", 3), ("rim", "rim", 3))})
    if deep: print(f"[{cc}] openings for deep features:", {k: ff.pierce(P[p], k, deep, 3) for k, p in (("in", "face_in"), ("out", "face_out"), ("rim", "rim"))})
    return P
