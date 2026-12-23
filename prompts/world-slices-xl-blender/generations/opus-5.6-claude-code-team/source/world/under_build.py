"""world/under.blend: WS_UNDER_A / WS_UNDER_B (torn rock, roots, drips under one wedge) + material WS_UNDERSIDE_REAL used by the slabs too."""
import math, sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws, water as W
from mathutils import Vector
from ntree import material
ws.fresh()


def img(t, name, kind, vec, blend=.35):
    p = os.path.join(RT, "shared", "tex", name, f"{name}_{kind}.jpg"); im = bpy.data.images.get(os.path.basename(p)) or bpy.data.images.load(p)
    if kind != "diff": im.colorspace_settings.name = "Non-Color"
    o = t.n("TexImage", image=im, projection="BOX", projection_blend=blend); t.l(vec, o.inputs[0]); return o.outputs[0]


def rock():
    m, t = material("WS_UNDERSIDE_REAL"); p = t.n("TexCoord").outputs["Object"]; s = t.sep(p)
    warp = t.v("ADD", p, t.v("SCALE", t.n("TexNoise").outputs[1], 0.))
    a, b = t.v("SCALE", warp, 1 / 31.), t.v("SCALE", warp, 1 / 7.5)
    big = t.noise(p, 1 / 55., 5, .6); mid = t.noise(p, 1 / 9., 4, .6)
    ca = t.mix(t.ramp(big, .42, .58), img(t, "rock_face_03", "diff", a), img(t, "cliff_side", "diff", a)); cb = img(t, "dark_rock", "diff", b)
    col = t.mix(.55, ca, cb); col = t.mix(1., col, t.mix(mid, (.30, .26, .24), (.72, .62, .54)), "MULTIPLY")
    top = t.ramp(s[2], -95., -25.); col = t.mix(t.mul(top, .55), col, (.10, .062, .036))              # earth stains near the soil
    wet = t.mul(t.ramp(t.noise(t.v("MULTIPLY", p, (.12, .12, .012)), 1., 4, .6), .54, .66), .7); col = t.mix(wet, col, t.mix(1., col, (.28, .27, .26), "MULTIPLY"))
    h = t.add(t.mul(img(t, "rock_face_03", "disp", a), 1.6), t.mul(img(t, "dark_rock", "disp", b), .35), t.mul(mid, .5))
    r = t.v("LENGTH", t.xyz(s[0], s[1], 0.))
    hot = t.mul(t.ramp(r, 420., 90.), t.ramp(s[2], -70., -330.))                                     # mantle glow towards the core
    v = t.m("ABSOLUTE", t.m("MULTIPLY_ADD", t.noise(p, 1 / 17., 5, .62, dist=1.2), 2., -1.)); vein = t.mul(t.m("EXPONENT", t.mul(v, -75.)), t.ramp(t.noise(p, 1 / 70., 2), .44, .60))
    pulse = t.noise(p, 1 / 40., 1, w=t.mul(t.time(), .1)); g = t.mul(vein, hot, t.add(.4, pulse))
    t.out(t.bsdf(Base_Color=col, Roughness=t.ramp(wet, 0., .7, .92, .35), Normal=t.bump(h, 1.), Emission_Color=t.mix(t.ramp(g, .2, .75), (1., .13, .01), (1., .50, .13)), Emission_Strength=t.mul(g, 7.)))
    m.cycles.emission_sampling = "NONE"; m.use_fake_user = True
    return m


R = rock(); m2, t = material("WS_ROOT"); p = t.n("TexCoord").outputs["Object"]; n = t.noise(p, 3., 4)
t.out(t.bsdf(Base_Color=t.mix(n, (.050, .030, .018), (.17, .11, .070)), Roughness=.9, Normal=t.bump(t.noise(t.v("MULTIPLY", p, (9., 9., 1.5)), 1., 3), .02)))
dr = bpy.data.collections.new("WS_DRIP"); W.fall("WS_DRIP", dr, (0, 0, 0), 0, 1.6, 150, v0=.3, layers=3, clumps=0, mist=0, to_mist=85, density=.95)
# crystals: clusters of six-sided prisms that grow out of the hot rock round the core
def crystal(L, r, tip):
    a = np.arange(6) * math.pi / 3; ring = np.column_stack([np.cos(a), np.sin(a)]); w = 1 + .16 * (g.random(6) - .5); v = np.vstack([np.column_stack([ring * (r * w * k)[:, None], np.full(6, q)]) for k, q in ((.82, -.12 * L), (1., .25 * L), (.93, L * (1 - tip)))] + [np.array([[g.normal() * r * .15, g.normal() * r * .15, L]])]); j = np.roll(np.arange(6), -1); i = np.arange(6)
    return v, np.vstack([np.stack([i + k, j + k, j + k + 6, i + k + 6], 1) for k in (0, 6)]), np.stack([i + 12, j + 12, np.full(6, 18)], 1)
CR, tn = [], np.array([(.40, .22, .74), (.74, .42, .15), (.72, .74, .80), (.78, .36, .42), (.30, .58, .68)]); mc, t = material("WS_CRYSTAL"); p = t.n("TexCoord").outputs["Object"]; lw_ = t.n("LayerWeight"); lw_.inputs[0].default_value = .5; fc = t.m("SUBTRACT", 1., lw_.outputs["Facing"]); al = t.attr("along"); cl = t.n("Attribute", attribute_name="hue").outputs["Color"]; cloud = t.noise(p, 1.6, 5, .65); inner = t.mul(t.ramp(cloud, .30, .75, .25, 1.), t.m("POWER", fc, .7), t.add(.25, al))
t.out(t.bsdf(Base_Color=t.mix(t.mul(cloud, .5), t.v("SCALE", cl, .16), t.v("SCALE", cl, .62)), Roughness=t.ramp(t.noise(p, 5., 3), .4, .7, .06, .24), IOR=1.75, Coat_Weight=.6, Coat_Roughness=.03, Normal=t.bump(t.noise(t.v("MULTIPLY", p, (2., 2., 14.)), 1., 3), .02), Emission_Color=cl, Emission_Strength=t.mul(inner, .42))); mc.cycles.emission_sampling = "NONE"; g = np.random.default_rng(5)
for k in range(10):
    V, Q3, Q4, AL, HU, n0 = [], [], [], [], [], 0; hue0 = tn[k % 5]
    for i in range(int(g.integers(16, 34))):
        L = float(np.clip(g.lognormal(1.25, .5), 1., 11.)); th = abs(g.normal(0, .42)); a = g.uniform(0, 6.283); d = Vector((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th))); M = np.array(d.to_track_quat("Z", "Y").to_matrix()); v, f4, f3 = crystal(L, L * g.uniform(.07, .14), g.uniform(.12, .28)); off = np.array([g.normal(), g.normal(), 0]) * 1.5
        AL.append(np.clip(v[:, 2] / 11., 0, 1)); HU.append(np.repeat(np.clip(hue0 * g.uniform(.6, 1.15) * g.uniform(.95, 1.05, 3), 0, 1)[None], len(v), 0)); V.append(v @ M.T + off); Q4.append(f4 + n0); Q3.append(f3 + n0); n0 += len(v)
    me = bpy.data.meshes.new(f"WS_CRYSTAL{k}"); me.from_pydata(np.vstack(V).tolist(), [], np.vstack(Q4).tolist() + np.vstack(Q3).tolist()); at = me.attributes.new("along", "FLOAT", "POINT"); at.data.foreach_set("value", np.concatenate(AL).astype(np.float32)); ah = me.attributes.new("hue", "FLOAT_COLOR", "POINT"); ah.data.foreach_set("color", np.column_stack([np.vstack(HU), np.ones(n0)]).astype(np.float32).ravel()); me.materials.append(mc); CR.append(me)
# nests: hanging straw colonies like those of sociable weavers (2-4 m, true size) under the rim, and stick nests with eggs on ledges
def sticks(P, D, L, r):
    """thin three-sided sticks from P along D"""
    D = D / np.linalg.norm(D, axis=1, keepdims=True); u = np.cross(D, g.normal(size=D.shape)); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(D, u); n = len(P); c3 = [(1., 0.), (-.5, .866), (-.5, -.866)]
    v = np.concatenate([P[:, None] + (D * L[:, None] * e)[:, None] + np.stack([(u * x + w * y) * (r * q)[:, None] for x, y in c3], 1) for e, q in ((0., 1.), (1., .45))], 1); i = np.arange(n)[:, None] * 6
    return v.reshape(-1, 3), np.concatenate([i + np.array([[k, (k + 1) % 3, (k + 1) % 3 + 3, k + 3]]) for k in range(3)])
def ball(c, r, zs, n=14, m=9):
    th, ph = np.meshgrid(np.linspace(0, math.pi, m), np.arange(n) * 2 * math.pi / n, indexing="ij"); k = 1 + .18 * np.sin(ph * 3 + c[0]) * np.sin(th * 2); v = np.stack([r * k * np.sin(th) * np.cos(ph) + c[0], r * k * np.sin(th) * np.sin(ph) + c[1], r * zs * np.cos(th) + c[2]], -1).reshape(-1, 3)
    return v, np.array([(a * n + b, (a + 1) * n + b, (a + 1) * n + (b + 1) % n, a * n + (b + 1) % n) for a in range(m - 1) for b in range(n)])
NE, g = [], np.random.default_rng(9); ms, t = material("WS_NEST"); p = t.n("TexCoord").outputs["Object"]; n = t.noise(p, 2.2, 5, .7); t.out(t.bsdf(Base_Color=t.mix(t.ramp(n, .32, .68), (.070, .040, .018), (.56, .39, .17)), Roughness=.95, Normal=t.bump(t.noise(t.v("MULTIPLY", p, (30., 30., 6.)), 1., 3), .03)))
me_, t = material("WS_EGG"); t.out(t.bsdf(Base_Color=(.72, .70, .62), Roughness=.5))
for k in range(4):
    V, F, n0, eggs = [], [], 0, 0
    def put(v, f):
        global n0
        V.append(v); F.append(f + n0); n0 += len(v)
    if k < 2:                                                                                       # straw colony, hangs from z = 0, entrances below
        B = [((g.normal(0, .75), g.normal(0, .75), -.35 - .45 * g.random()), g.uniform(.35, .85)) for _ in range(9)]
        for c_, r in B:
            put(*ball(c_, r * .9, .8)); d = g.normal(size=(1000, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); P = np.array(c_) + d * r * np.array([1, 1, .8]) * .93; put(*sticks(P - d * .06, d * .45 + np.array([0, 0, -.8]) + g.normal(0, .45, (1000, 3)), g.uniform(.2, .75, 1000), g.uniform(.008, .022, 1000)))
    else:                                                                                           # stick nest, a woven ring
        N_ = 620; a = g.uniform(0, 6.283, N_); q = g.normal(0, .5, N_); P = np.column_stack([np.cos(a) * (1 + .22 * q), np.sin(a) * (1 + .22 * q), g.uniform(0, .55, N_)]); D = np.column_stack([-np.sin(a), np.cos(a), g.normal(0, .22, N_)]) + g.normal(0, .35, (N_, 3)); L = g.uniform(.5, 1.5, N_); put(*sticks(P - D / np.linalg.norm(D, axis=1, keepdims=True) * L[:, None] / 2, D, L, g.uniform(.012, .034, N_))); put(*ball((0, 0, .12), .95, .25)); eggs = n0; ef = sum(map(len, F))
        for e in range(3): put(*ball((.22 * math.cos(e * 2.1), .22 * math.sin(e * 2.1), .42), .10, 1.3, 10, 7))
    me = bpy.data.meshes.new(f"WS_NEST{k}"); me.from_pydata(np.vstack(V).tolist(), [], np.vstack(F).tolist()); me.materials.append(ms); me.materials.append(me_)
    if eggs: me.polygons.foreach_set("material_index", (np.arange(len(me.polygons)) >= ef).astype(np.int32))
    NE.append(me)
for tag, seed in (("a", 1), ("b", 2)):
    c = bpy.data.collections.new("WS_UNDER_" + tag.upper()); bpy.context.scene.collection.children.link(c); z = np.load(os.path.join(H, "cache", f"under_{tag}.npz"))
    W._mesh("WS_UNDER_ROCK_" + tag, z["v"], z["f"], c, [R]); W._mesh("WS_UNDER_ROOTS_" + tag, z["rv"], z["rf"], c, [m2]); y = np.load(os.path.join(H, "cache", f"under_tip_{tag}.npz")); W._mesh("WS_UNDER_TIP_" + tag, y["v"], y["f"], c, [R])
    g = np.random.default_rng(seed); v = z["v"]; N = np.empty(len(v) * 3, np.float32); c.objects["WS_UNDER_ROCK_" + tag].data.vertex_normals.foreach_get("vector", N); N = N.reshape(-1, 3); r_ = np.hypot(v[:, 0], v[:, 1]); near = np.flatnonzero((r_ < 430) & (N[:, 2] < .35) & (v[:, 2] < -60)); seats = []
    for i in range(26):                                                                              # pockets of crystals, big ones close to the core
        k = near[g.integers(0, len(near), 60)]; d_ = np.min([np.linalg.norm(v[k] - v[s_], axis=1) for s_ in seats], 0) if seats else np.full(60, 99.); k = k[d_ > 42]                  # apart from each other, one colour per region
        if not len(k): continue
        seats.append(k[np.argmin(r_[k[:6]])]); hue = int(math.floor(math.degrees(math.atan2(*v[seats[-1]][:2])) / 13 + 9) * 2 + math.floor(-v[seats[-1]][2] / 150) + seed) % 5
        for j in range(int(g.integers(2, 6))):
            q = np.flatnonzero(np.linalg.norm(v[near] - v[seats[-1]], axis=1) < 9); i_ = near[q[g.integers(len(q))]]; o = bpy.data.objects.new(f"WS_CRYSTAL_{tag}{i}_{j}", CR[hue + 5 * int(g.integers(2))]); o.location = v[i_] - N[i_] * .4; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector(N[i_].tolist()).to_track_quat("Z", "Y"); o.scale = (float(g.uniform(.6, 1.5) * np.interp(r_[i_], [80, 430], [.85, .4])),) * 3; c.objects.link(o)
    edge = (np.abs(np.degrees(np.arctan2(v[:, 0], v[:, 1]))) > 12) | (r_ > 1000); hang = np.flatnonzero((N[:, 2] < -.55) & (r_ > 480) & (v[:, 2] > -150) & edge); ledge = np.flatnonzero((N[:, 2] > .30) & ((N[:, 0] * v[:, 0] + N[:, 1] * v[:, 1]) / r_ > .25) & (r_ > 1120) & (v[:, 2] < -10)); print("NESTS", tag, len(hang), len(ledge))
    for kind, pool, num in ((0, hang, 34), (2, ledge, 22)):
        for i in range(num if len(pool) else 0):
            hub = v[pool[g.integers(len(pool))]]; q = pool[np.linalg.norm(v[pool] - hub, axis=1) < 11]; q = g.permutation(q)[:int(g.integers(1, 5)) if kind == 0 else 1]
            for j, i_ in enumerate(q): o = bpy.data.objects.new(f"WS_NEST_{tag}{kind}{i}_{j}", NE[kind + int(g.integers(2))]); o.location = v[i_] + np.array([0, 0, .15 if kind == 0 else -.1]); o.rotation_euler = (g.normal(0, .06), g.normal(0, .06), g.uniform(0, 6.28)); o.scale = (float(g.uniform(.8, 1.7)),) * 3; c.objects.link(o)
    for i in range(7):                                                                                # water finds the lowest tips
        k = g.integers(0, len(v), 4000); k = k[np.argmin(v[k, 2] + 300 * np.hypot(v[k, 0], v[k, 1]) / 1200 + g.uniform(0, 120, 4000))]
        e = bpy.data.objects.new(f"WS_DRIP_{tag}{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = dr; e.location = v[k]; e.rotation_euler[2] = g.uniform(0, 6); c.objects.link(e)
for o in [o for o in bpy.data.objects if o.name.startswith(("WS_UNDER_ROCK_", "WS_UNDER_TIP_"))]:          # 2.4 M triangles per rock cost 1.3 GB each in the film; the texture carries the fine relief
    n = len(o.data.polygons); old = o.data; q = bpy.data.objects.new("tmp", old); bpy.context.scene.collection.objects.link(q); d = q.modifiers.new("d", "DECIMATE"); d.ratio = .36 if "ROCK" in o.name else .6; d.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); new = bpy.data.meshes.new_from_object(q.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); bpy.data.objects.remove(q); print("UNDER", o.name, n, "->", len(new.polygons), len(new.materials), flush=True)
    if len(new.polygons) < .2 * n: raise SystemExit("rror: the thinned rock is empty")
    o.data = new; nm = old.name; bpy.data.meshes.remove(old); new.name = nm
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, "under.blend"), compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True)
print("UNDER", os.path.getsize(os.path.join(H, "under.blend")) >> 20, "MB")
