"""world/around.blend: islets, balloons, airliner with contrail, water over the rims, vines and roots of ivy. Placed by assemble.py (around.py finds the spots, rimwater.json says where the sea ends at a rim).
python tools/ws.py cpu -- blender -b --factory-startup --python world/around_build.py"""
import sys, os, json, math, time
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws, water as W, around, wedge as wd
from ntree import material
T0 = time.time(); ws.fresh(); sc = bpy.context.scene; g = np.random.default_rng(77); HALF = ws.HALF; z = np.load(os.path.join(H, "cache", "islets.npz"))


def coll(name): c = bpy.data.collections.new(name); sc.collection.children.link(c); c.use_fake_user = True; return c


def lib(f, names):
    with bpy.data.libraries.load(os.path.join(RT, "shared", f), link=True) as (a, b): miss = [n for n in names if n not in a.collections]; b.collections = [n for n in names if n in a.collections]
    if miss: print("MISSING", f, miss)
    return [c for c in b.collections if c]


def inst(c, to, loc, rot=0., s=1., parent=None): e = bpy.data.objects.new("i_" + c.name, None); e.instance_type = "COLLECTION"; e.instance_collection = c; e.location = loc; e.rotation_euler[2] = rot; e.scale = (s,) * 3 if np.isscalar(s) else s; e.parent = parent; to.objects.link(e); return e


def img(t, name, kind, vec, blend=.35):
    p = os.path.join(RT, "shared", "tex", name, f"{name}_{kind}.jpg"); im = bpy.data.images.get(os.path.basename(p)) or bpy.data.images.load(p)
    if kind != "diff": im.colorspace_settings.name = "Non-Color"
    o = t.n("TexImage", image=im, projection="BOX", projection_blend=blend); t.l(vec, o.inputs[0]); return o.outputs[0]


def lathe(prof, n=24):
    """[(r, z)] -> verts, quads"""
    p = np.array(prof, float); a = np.arange(n) * 2 * np.pi / n; v = np.stack([p[:, None, 0] * np.cos(a), p[:, None, 0] * np.sin(a), np.repeat(p[:, 1:2], n, 1)], -1).reshape(-1, 3); i = np.arange((len(p) - 1) * n).reshape(-1, n); j = np.roll(i, -1, 1); return v, np.stack([i.ravel(), j.ravel(), (j + n).ravel(), (i + n).ravel()], 1)


def join(parts):
    V, F, n = [], [], 0
    for v, f in parts: V.append(v); F.append(f + n); n += len(v)
    return np.vstack(V), np.vstack(F)


def box(c, s): v = np.array([(x, y, q) for x in (-.5, .5) for y in (-.5, .5) for q in (-.5, .5)]) * s + c; return v, np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])


def smooth(ob): ob.data.polygons.foreach_set("use_smooth", np.ones(len(ob.data.polygons), bool)); return ob


# --- islets ---------------------------------------------------------------------------------------------
def ground(name, turf, dry, tint):
    """Torn rock with soil under the edge and turf, moss or sand on whatever faces up. Object space is metres."""
    m, t = material("WS_ISLET_" + name); p = t.n("TexCoord").outputs["Object"]; vt = t.n("VectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT"); t.l(t.n("NewGeometry").outputs["Normal"], vt.inputs[0]); nz = t.sep(vt.outputs[0])[2]; hz = t.sep(p)[2]
    a, b = t.v("SCALE", p, 1 / 21.), t.v("SCALE", p, 1 / 5.5); big = t.noise(p, 1 / 19., 5, .6); mid = t.noise(p, 1 / 3.2, 5, .62)
    rk = t.mix(.5, img(t, "rock_face_03", "diff", a), img(t, "dark_rock", "diff", b)); rk = t.mix(1., rk, t.mix(mid, tuple(.62 * c for c in tint), tuple(1.5 * c for c in tint)), "MULTIPLY")
    bed = t.noise(t.v("MULTIPLY", p, (.03, .03, .9)), 1., 4, .6); rk = t.mix(t.mul(t.ramp(bed, .5, .68), .5), rk, t.mix(1., rk, (.45, .40, .38), "MULTIPLY"))
    soil = t.mul(t.ramp(hz, -4.5, -.8), t.ramp(nz, .75, .2)); rk = t.mix(t.mul(soil, .8), rk, t.mix(mid, (.055, .034, .020), (.17, .105, .062)))
    gr = t.mix(1., img(t, turf, "diff", t.v("SCALE", p, 1 / 6.)), t.mix(big, dry[0], dry[1]), "MULTIPLY"); up = t.ramp(t.add(nz, t.mul(t.m("SUBTRACT", mid, .5), .5), t.mul(t.m("SUBTRACT", big, .5), .35)), .52, .74); up = t.mul(up, t.ramp(hz, -9., -3.))
    h = t.add(t.mul(img(t, "rock_face_03", "disp", a), 1.1), t.mul(img(t, "dark_rock", "disp", b), .3), t.mul(mid, .35)); t.out(t.bsdf(Base_Color=t.mix(up, rk, gr), Roughness=.93, Normal=t.bump(h, .8))); return m


G_ = dict(green=ground("green", "forest_ground_04", ((.75, 1.0, .42), (1.25, 1.35, .70)), (1., .92, .84)), moss=ground("moss", "aerial_grass_rock", ((.80, 1.05, .40), (1.45, 1.45, .62)), (.52, .52, .55)),
          sand=ground("sand", "aerial_sand", ((.95, .80, .60), (1.25, 1.08, .85)), (1.35, 1.05, .74)), red=ground("red", "red_sand", ((.85, .70, .60), (1.2, 1.0, .85)), (1.45, .78, .52)), savanna=ground("savanna", "dry_ground_01", ((1.05, .95, .55), (1.45, 1.2, .70)), (1.15, .82, .62)))
A = lib("jp_trees.blend", ["TREE_cedar_A_MID", "TREE_cedar_B_MID", "TREE_cedar_C_MID"]); CH = lib("cherry.blend", ["TREE_cherryA_MID", "TREE_cherryB_MID"]); BL = lib("broadleaf.blend", ["TREE_oak_MID", "TREE_camphor_MID", "TREE_slim_MID", "TREE_young_MID"]); AK = lib("trees_au_ke.blend", ["acacia_a_far", "acacia_b_far", "acacia_c_far", "acacia_e_far"]); GU = lib("trees_au_ke.blend", ["gum_b_far", "gum_d_far", "acacia_e_far"]); PA = lib("datepalm.blend", ["PALM_date_A_MID", "PALM_date_C_MID", "PALM_date_D_MID"]); JU = lib("desert_plants.blend", ["juniper_a", "juniper_b", "shrub_sage_a"]); CA = lib("tropical_canopy.blend", ["WS_CANOPY"])
CA = [c for c in (CA[0].children if CA else [])] or BL
SPEC = dict(br0=(0, "green", CA, 11, 9., 1.), is0=(3, "moss", [], 0, 9, 1.), jp0=(1, "green", A + A + CH, 30, 5.2, .85), us0=(3, "red", JU, 26, 5., 1.1), ke0=(4, "savanna", AK, 9, 10., .9), au0=(5, "red", GU, 12, 7., .85), in0=(2, "green", BL, 13, 7., .85), eg0=(4, "sand", PA, 9, 6., .8), sea0=(6, "moss", [], 0, 9, 1.), is1=(5, "moss", [], 0, 9, 1.), jp1=(0, "green", CH, 5, 4.6, .8), br1=(2, "green", BL[:2] + CA[:1], 8, 6., .7), ke1=(6, "savanna", AK[:1], 1, 5., .95), us1=(1, "red", JU, 8, 4., 1.), au1=(4, "red", GU[:2], 2, 6., .8), in1=(0, "green", BL[1:2], 1, 5., .8), br2=(5, "green", CA + BL, 7, 7., .75), is2=(3, "moss", BL[3:], 3, 6., .7))
SZ = dict(around.ISLETS); W.H = H
wood, t = material("WS_ISLET_WOOD"); t.out(t.bsdf(Base_Color=(.30, .035, .015), Roughness=.6)); stone, t = material("WS_ISLET_STONE"); p = t.n("TexCoord").outputs["Object"]; q = t.noise(p, 1.3, 5, .6); t.out(t.bsdf(Base_Color=t.mix(q, (.30, .22, .14), (.62, .49, .34)), Roughness=.9, Normal=t.bump(q, .12)))
wall, t = material("WS_ISLET_WHITE"); p = t.n("TexCoord").outputs["Object"]; s = t.sep(p); band = t.m("GREATER_THAN", t.m("SINE", t.mul(s[2], 1.05)), 0.); q = t.noise(p, 2., 4); t.out(t.bsdf(Base_Color=t.mix(band, t.mix(q, (.62, .60, .56), (.80, .79, .76)), (.42, .035, .025)), Roughness=.55))
lamp, t = material("WS_ISLET_LAMP"); e_ = t.n("Emission"); e_.inputs[0].default_value = (1., .74, .40, 1); e_.inputs[1].default_value = 14.; t.out(e_.outputs[0]); lamp.cycles.emission_sampling = "NONE"
for nm, (k, gm, trees, n, gapm, ts) in SPEC.items():
    R = SZ[nm]; c = coll("WS_ISLET_" + nm); v = z[f"v{k}"].astype(float) * R; v[:, 2] *= .82; a = g.uniform(0, 6.283); v[:, :2] = v[:, :2] @ np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]) * (1, g.uniform(.72, 1.)); ob = W._mesh("WS_ISLET_ROCK_" + nm, v, z["f"], c, [G_[gm]])
    w = z[f"c{k}"].astype(float) * R; w[:, 2] *= .82; W._mesh("WS_ISLET_CRUMBS_" + nm, w, z[f"cf{k}"], c, [G_[gm]]); N = np.empty(len(v) * 3, np.float32); ob.data.vertex_normals.foreach_get("vector", N); N = N.reshape(-1, 3); r = np.hypot(v[:, 0], v[:, 1]); top = np.flatnonzero((N[:, 2] > .86) & (v[:, 2] > -.07 * R)); put = []
    for i in g.permutation(top):
        if len(put) >= n: break
        if r[i] < R * .86 and all(np.hypot(*(v[i, :2] - q[:2])) > gapm * g.uniform(.6, 1.3) for q in put): put.append(v[i]); inst(trees[g.integers(len(trees))], c, v[i] - (0, 0, .25), g.uniform(0, 6.28), ts * g.uniform(.7, 1.2))
    if nm in ("br0", "is0", "us0", "in0", "is1", "br2", "sea0"):                                                           # a stream leaves over the edge and is mist before it reaches anything
        for j in range(2 if R > 60 else 1):
            an = g.uniform(0, 6.283); d = np.array([math.sin(an), math.cos(an)]); e = np.flatnonzero((v[:, 2] > -.12 * R) & (v[:, :2] @ d > 0)); i = e[np.argmax(v[e, :2] @ d - 2.5 * np.abs(v[e, :2] @ [d[1], -d[0]]))]; W.fall(f"WS_IF_{nm}{j}", c, tuple(v[i] + (*(-d * .6), .25)), math.degrees(an), R * g.uniform(.05, .10), R * 3.2, v0=1.8, layers=4, clumps=0, mist=0, to_mist=R * 2.1, density=.55, seed=int(g.integers(99)))
    mid = v[top[np.argmin(r[top])]]
    if nm == "jp1": P = [box((x, 0, 2.2), (.38, .38, 4.6)) for x in (-1.9, 1.9)] + [box((0, 0, 4.6), (6., .5, .42)), box((0, 0, 3.6), (4.6, .3, .3))]; o = W._mesh("WS_TORII", *join(P), c, [wood]); o.location = mid + (1, 1, -.1); o.scale = (1.5,) * 3
    if nm in ("eg0", "in1"): P = [join([lathe([(0, 0), (1.0, 0), (1.0, .5), (.72, .7), (.62, hh - .6), (.9, hh - .1), (.9, hh), (0, hh)], 14)]) for hh in ((7, 7, 3.2, 6.1, 1.9, 7) if nm == "eg0" else (4, 4, 4, 4))]; [setattr(o_, "location", mid + (((j % 3) * 4.2 - 4, (j // 3) * 5.5 - 2.5, -.4) if nm == "eg0" else ((j % 2) * 4 - 2, (j // 2) * 4 - 2, -.4))) for j, q_ in enumerate(P) for o_ in [smooth(W._mesh(f"WS_COLUMN{j}", *q_, c, [stone]))]]
    if nm == "eg0": o = W._mesh("WS_LINTEL", *box((0, 0, 0), (5.4, 1.5, 1.)), c, [stone]); o.location = mid + (-1.9, -2.5, 7.1)
    if nm == "in1": o = W._mesh("WS_PAVILION", *join([box((0, 0, 0), (6, 6, .5)), lathe([(0, 3.6), (.12, 3.2), (.5, 2.7), (2.3, 1.4), (2.6, .7), (2.3, .25)], 20)]), c, [stone]); o.location = mid + (0, 0, 3.85)
    if nm == "sea0": o = smooth(W._mesh("WS_LIGHTHOUSE", *join([lathe([(0, 0), (2.7, 0), (2.5, 1), (1.7, 14), (2.3, 14.1), (2.3, 14.5), (1.2, 14.5)], 28), lathe([(1.5, 16.6), (1.0, 17.5), (0, 18.)], 20)]), c, [wall])); o.location = mid - (0, 0, .5); o = W._mesh("WS_LIGHTHOUSE_LAMP", *lathe([(1.15, 14.5), (1.25, 15.5), (1.15, 16.6)], 16), c, [lamp]); o.location = mid - (0, 0, .5)
print("ISLETS", round(time.time() - T0, 1), flush=True)

# --- balloons -------------------------------------------------------------------------------------------
PAL = [((.72, .10, .03), (.95, .62, .12)), ((.04, .14, .36), (.90, .86, .76)), ((.85, .42, .05), (.50, .03, .04)), ((.05, .28, .22), (.92, .70, .20)), ((.80, .78, .72), (.62, .06, .05)), ((.24, .05, .26), (.95, .45, .22))]
u = np.linspace(0, 1, 34); prof = [(0, 21.8)] + [(max(.0, 8.4 * math.sin(math.pi * min(1, .02 + .98 * a) ** .82) * (1 if a < .5 else 1) ** 1 + 1.75 * a ** 6), 21.8 - 19.3 * (a ** 1.08)) for a in u]; bv, bf = lathe(prof, 96); an = np.arctan2(bv[:, 1], bv[:, 0]); lob = 1 + .022 * np.abs(np.sin(an * 12)) * np.sin(np.clip((bv[:, 2] - 2) / 20, 0, 1) * np.pi); bv[:, :2] *= lob[:, None]
wk, t = material("WS_BALLOON_BASKET"); p = t.n("TexCoord").outputs["Object"]; t.out(t.bsdf(Base_Color=t.mix(t.noise(t.v("MULTIPLY", p, (5, 5, 22)), 1., 3), (.10, .055, .025), (.34, .20, .10)), Roughness=.8))
fl, t = material("WS_BALLOON_FLAME"); e_ = t.n("Emission"); e_.inputs[0].default_value = (1., .55, .18, 1); t.l(t.mul(t.ramp(t.noise(t.xyz(t.n("ObjectInfo").outputs["Random"], 0., 0.), 40., 1, w=t.mul(t.time(), .5)), .48, .56), 60.), e_.inputs[1]); t.out(e_.outputs[0]); fl.cycles.emission_sampling = "NONE"
for k, (c1, c2) in enumerate(PAL):
    c = coll(f"WS_BALLOON{k}"); m, t = material(f"WS_BALLOON{k}"); p = t.sep(t.n("TexCoord").outputs["Object"]); th = t.m("DIVIDE", t.m("ARCTAN2", p[1], p[0]), 2 * math.pi / 24); hh = t.m("DIVIDE", p[2], 22.)
    pat = (t.m("PINGPONG", t.m("FLOOR", t.add(th, 24.)), 1.), t.m("PINGPONG", t.m("FLOOR", t.add(t.mul(hh, 9.), 0.)), 1.), t.m("PINGPONG", t.m("FLOOR", t.add(th, t.mul(hh, 12.), 24.)), 1.))[k % 3]; bn = t.mul(t.ramp(hh, .60, .605), t.ramp(hh, .72, .725, 1., 0.)); colr = t.mix(bn, t.mix(pat, c1, c2), t.mix(pat, c2, c1)); df, tl = t.n("BsdfDiffuse"), t.n("BsdfTranslucent"); [t.l(colr, q.inputs[0]) for q in (df, tl)]; seam = t.m("ABSOLUTE", t.m("SUBTRACT", t.m("FRACT", t.add(th, 24.)), .5)); em = t.n("Emission"); t.l(colr, em.inputs[0]); t.l(t.mul(t.ramp(hh, 1., .1), .10), em.inputs[1]); t.out(t.adds(t.mixs(.42, df.outputs[0], tl.outputs[0]), em.outputs[0])); m.cycles.emission_sampling = "NONE"
    smooth(W._mesh(f"WS_BALLOON_SKIN{k}", bv, bf, c, [m])); P = [box((0, 0, -3.1), (1.6, 1.3, 1.15))] + [box((sx * .95, sy * .85, -.3), (.05, .05, 5.4)) for sx in (-1, 1) for sy in (-1, 1)] + [box((sx * .35, 0, -2.0), (.34, .3, 1.1)) for sx in (-1, 1)]; W._mesh(f"WS_BALLOON_BASKET{k}", *join(P), c, [wk]); W._mesh(f"WS_BALLOON_FLAME{k}", *lathe([(0, -.9), (.22, -.6), (.30, .1), (0, 1.3)], 10), c, [fl])

# --- airliner with contrail -------------------------------------------------------------------------------
c = coll("WS_AIRLINER"); al, t = material("WS_AIR_SKIN"); t.out(t.bsdf(Base_Color=(.80, .81, .83), Roughness=.25, Metallic=.15)); fus = lathe([(0, -34), (.7, -32), (1.7, -26), (2.9, -15), (3., 0), (3., 20), (2.6, 26), (1.4, 30), (0, 31.5)], 20); fv = fus[0][:, [0, 2, 1]]
def wing(root, tip, cr, ct, th): (x0, y0, z0), (x1, y1, z1) = root, tip; v = np.array([(x0, y0 + cr / 2, z0), (x0, y0, z0 + th), (x0, y0 - cr / 2, z0), (x0, y0, z0 - th), (x1, y1 + ct / 2, z1), (x1, y1, z1 + th / 3), (x1, y1 - ct / 2, z1), (x1, y1, z1 - th / 3)]); return v, np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]])
P = [(fv, fus[1])] + [wing((s * 2, 2, -1), (s * 30, -13, 2), 11, 2.6, .7) for s in (-1, 1)] + [wing((s * 1, -28, 1), (s * 11, -34, 2), 5, 1.8, .3) for s in (-1, 1)] + [wing((0, -26, 2), (0, -34, 12), 7, 2.6, .35)] + [(lathe([(0, 4), (1.3, 3), (1.5, 0), (1., -3), (0, -3.2)], 14)[0][:, [0, 2, 1]] + (s * 10, 2, -2.6), lathe([(0, 4), (1.3, 3), (1.5, 0), (1., -3), (0, -3.2)], 14)[1]) for s in (-1, 1)]; smooth(W._mesh("WS_AIRLINER", *join(P), c, [al]))
m, t = material("WS_CONTRAIL"); uv = t.sep(t.n("UVMap").outputs[0]); q = t.xyz(t.mul(uv[0], .006), t.mul(uv[1], 1.4), 0.); nn = t.noise(q, 1., 5, .62, dist=.6); w = t.m("ABSOLUTE", uv[1]); al_ = t.mul(t.ramp(t.add(w, t.mul(t.m("SUBTRACT", nn, .5), .9)), .85, .15, 0., 1.), t.ramp(uv[0], 40., 140.), t.ramp(uv[0], 5200., 1200., 0., 1.), .75); em = t.n("Emission"); em.inputs[0].default_value = (1., .80, .58, 1); t.l(t.mul(t.n("Attribute", attribute_name="day", attribute_type="INSTANCER").outputs["Fac"], 1.15), em.inputs[1]); t.out(t.mixs(al_, t.n("BsdfTransparent").outputs[0], em.outputs[0])); m.cycles.emission_sampling = "NONE"
y = np.linspace(40, 5200, 90); u = np.linspace(-1, 1, 5)
for s in (-1, 1):
    Y, U = np.meshgrid(y, u, indexing="ij"); wd_ = 1.6 + .0085 * Y; V = np.stack([s * (10 - 6 * np.clip(Y / 900, 0, 1)) + U * wd_, -Y, -2.6 - .002 * Y + 0 * U], -1).reshape(-1, 3); o = W._mesh(f"WS_CONTRAIL{s}", V, W._grid(90, 5), c, [m], uv=np.stack([Y, U], -1).reshape(-1, 2)); o.visible_shadow = False
print("AIR", round(time.time() - T0, 1), flush=True)

# --- the rims: water, vines ---------------------------------------------------------------------------------
ivy, t = material("WS_IVY"); rnd = t.attr("tone"); c1 = t.mix(rnd, (.030, .060, .012), (.10, .16, .032)); df, tl = t.n("BsdfDiffuse"), t.n("BsdfTranslucent"); t.l(c1, df.inputs[0]); t.l(t.mix(.5, c1, (.20, .28, .03)), tl.inputs[0]); t.out(t.mixs(.38, df.outputs[0], tl.outputs[0])); bark, t = material("WS_IVY_STEM"); t.out(t.bsdf(Base_Color=(.085, .055, .032), Roughness=.9))
CUR = []
for k in range(4):                                                                        # curtains of hanging ivy, 11 m wide
    c = coll(f"WS_VINES{k}"); SV, SF, LV, tone, n0 = [], [], [], [], 0
    for i in range(30):
        x0 = g.normal(0, 2.9); L = float(np.clip(g.lognormal(2.25, .55), 3, 34)) * (1 - .05 * abs(x0)); n = int(6 + L); s = np.linspace(0, 1, n); w = np.cumsum(g.normal(size=(n, 2)) * .10, 0); w -= w[0]; p = np.column_stack([x0 + w[:, 0], .35 + 1.0 * np.sin(np.minimum(s * 4, 1.57)) + np.abs(w[:, 1]) * .6, 1.2 - L * s + .8 * np.sin(np.minimum(s * 9, 3.14)) * (s < .35)]); r = .05 * (1 - s) + .012
        d1 = np.array([(1, 0, 0), (-.5, .866, 0), (-.5, -.866, 0)]); SV.append((p[:, None] + r[:, None, None] * d1[None]).reshape(-1, 3)); a = np.arange((n - 1) * 3).reshape(-1, 3); b = np.roll(a, -1, 1); SF.append(np.stack([a.ravel(), b.ravel(), (b + 3).ravel(), (a + 3).ravel()], 1) + n0); n0 += n * 3
        m_ = int(L * 13); tt = g.random(m_) ** .8; q = np.stack([np.interp(tt, s, p[:, j]) for j in range(3)], 1) + g.normal(size=(m_, 3)) * (.24, .16, .14); size = g.uniform(.10, .24, m_) * (1.15 - .5 * tt); a_ = np.column_stack([g.normal(size=m_), g.normal(size=m_) * .5, -np.abs(g.normal(1, .4, m_))]); a_ /= np.linalg.norm(a_, axis=1)[:, None]; b_ = np.cross(a_, np.column_stack([g.normal(size=m_) * .5, np.ones(m_), g.normal(size=m_) * .5])); b_ /= np.linalg.norm(b_, axis=1)[:, None]; S = size[:, None]
        LV.append(np.stack([q, q + a_ * S * .9 + b_ * S * .75, q + a_ * S * 2.1, q + a_ * S * .9 - b_ * S * .75], 1).reshape(-1, 3)); tone.append(np.repeat(np.clip(g.normal(.45, .22, m_), 0, 1), 4))
    LV = np.vstack(LV); W._mesh(f"WS_VINE_LEAF{k}", LV, np.arange(len(LV)).reshape(-1, 4), c, [ivy], attrs=dict(tone=np.concatenate(tone))); W._mesh(f"WS_VINE_STEM{k}", np.vstack(SV), np.vstack(SF), c, [bark]); CUR.append(c)
RW = json.load(open(os.path.join(H, "cache", "rimwater.json"))); green = dict(jp=26, br=30, **{"in": 24}, au=12, ke=12, us=0, eg=0, **{"is": 6})
dark, t = material("WS_CAVE"); t.out(t.bsdf(Base_Color=(.006, .005, .004), Roughness=1.)); ch = np.load(os.path.join(H, "cache", "chunks.npz")); lip = [W._mesh(f"WS_LIP{i}", ch["v"][i], ch["f"], None, [G_["moss"]]).data for i in range(6)]
for cc in ws.CODES:
    cf, cv = coll("WS_RIMFALL_" + cc), coll("WS_RIMVINE_" + cc); sea = [w for w in RW[cc]["water"] if w["name"] in (cc + "_sea", "us_river")]; spots = []
    for w in sea:
        if cc == "us": spots.append(((w["u0"] + w["u1"]) / 2, w["z"] + .5, 46.)); continue
        for q, wi in ((.16, 34.), (.47, 78.), (.80, 26.)): spots.append((w["u0"] * (1 - q) + w["u1"] * q, w["z"] + .25, wi))
    if cc != "ke" and len(sea) == 0: spots += [(float(g.uniform(-.75, -.2)), -float(g.uniform(16, 30)), 9.)] + ([(float(g.uniform(.2, .75)), -float(g.uniform(24, 45)), 5.5)] if cc != "jp" else [])
    if cc == "ke": spots.append((-.55, -26., 7.))
    for j, (u, zz, wi) in enumerate(spots):
        a = u * HALF; d = np.array([math.sin(a), math.cos(a)]); s = np.array([d[1], -d[0]]); cave = zz < -10 and cc != "us"; r0 = 1201.6 if cave else 1200.4
        W.fall(f"WS_RF_{cc}{j}", cf, (d[0] * r0, d[1] * r0, zz), math.degrees(a), wi, 430., v0=4.8 if not cave else 2.6, layers=4, clumps=0, mist=0, to_mist=(260 if cc == "us" else 320) if wi > 20 else 240, density=(.62 if cc == "us" else .82) if wi > 20 else .6, seed=int(g.integers(999)), spread=(.10 if cc == "us" else .05) if wi > 20 else .12, strands=(.9 if cc == "us" else .65) if wi > 20 else .25)
        if cave:
            v, f = lathe([(0, 0), (.6, .03), (.9, .02), (1., 0)], 20); o = W._mesh(f"WS_CAVE_{cc}{j}", v, f, cf, [dark]); o.location = (d[0] * 1201.2, d[1] * 1201.2, zz + wi * .22); o.rotation_euler = (math.pi / 2, 0, -a + math.pi); o.scale = (wi * .62, wi * .36, 1)
        for i in range(int(5 + wi * .16)):                                                    # broken ledge at the lip
            x = g.uniform(-.62, .62) * wi; sz = g.uniform(.05, .16) * min(wi, 24) + .7; o = bpy.data.objects.new(f"WS_LIPROCK_{cc}{j}_{i}", lip[g.integers(6)]); o.scale = (sz, sz, sz * .7); o.rotation_euler = g.uniform(0, 6, 3); zq = zz - sz * .62 - .2 + (wi * .45 if cave and g.random() < .4 else 0); o.location = (d[0] * (1200.2) + s[0] * x, d[1] * (1200.2) + s[1] * x, zq); cf.objects.link(o)
    rim = RW[cc]["rim"]
    for i in range(green[cc]):
        u = g.uniform(-.96, .96); h = np.interp((u + 1) * 20, range(41), [0 if x is None else x for x in rim]) if rim else 0.; h = min(h, 12.) - g.uniform(.5, 6.) if g.random() < .7 else -g.uniform(12, 70); a = u * HALF
        if any(abs(u - q[0]) * HALF * 1200 < q[2] * .6 + 6 for q in spots): continue
        e = inst(CUR[g.integers(4)], cv, (math.sin(a) * 1200.3, math.cos(a) * 1200.3, h), -a, g.uniform(.8, 1.9)); e.scale[0] *= g.choice((-1, 1))
sc.collection.children.unlink(bpy.data.collections["WS_VINES0"]); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, "around.blend"), compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True)
print("AROUND", os.path.getsize(os.path.join(H, "around.blend")) >> 20, "MB", round(time.time() - T0, 1), "s", {c.name: len(c.all_objects) for c in bpy.data.collections if c.name.startswith(("WS_RIM", "WS_ISLET_"))}, flush=True)
