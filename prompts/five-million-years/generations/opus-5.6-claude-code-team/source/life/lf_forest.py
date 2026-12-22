"""The forest: every plant has one fixed place, one fixed kind, turn and size. Each frame only decides how grown it is, how high its ground stands
and whether the camera can possibly see it. Instances of ~50 prototypes through geometry nodes on a point cloud."""
import bpy, math, os, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
for p in (os.path.join(ROOT, "shared"), os.path.join(ROOT, "land"), HERE):
    if p not in sys.path: sys.path.insert(0, p)
import timeline as TL, plants
F = {}
SPAN = 2900.0
f4 = np.float32

# ---------------------------------------------------------------- where everything stands (once, from the seed only)
def jitter(step, seed, jit=.46, R=SPAN):
    n = int(2 * R / step); r = np.random.default_rng(seed); a = (np.arange(n) + .5) * step - R; x, y = np.meshgrid(a, a)
    x = x + (np.arange(n)[:, None] % 2) * step * .5; k = n * n
    return (x.ravel() + r.uniform(-jit, jit, k) * step).astype(f4), (y.ravel() + r.uniform(-jit, jit, k) * step).astype(f4)

class Map:
    """bilinear lookups at fixed places: indices and weights are worked out once for each map size"""
    def __init__(s, x, y, ext=4096.): s.x, s.y, s.ext, s.c = x, y, ext, {}
    def sel(s, k): return Map(s.x[k], s.y[k], s.ext)
    def __call__(s, g):
        n = g.shape[0]
        if n not in s.c:
            c = n / (2 * s.ext); u = np.clip((s.x + s.ext) * c - .5, 0, n - 1.001); v = np.clip((s.y + s.ext) * c - .5, 0, n - 1.001); i = u.astype("i4"); j = v.astype("i4"); fu = u - i; fv = v - j
            s.c[n] = (j * n + i, [((1 - fu) * (1 - fv)).astype(f4), (fu * (1 - fv)).astype(f4), ((1 - fu) * fv).astype(f4), (fu * fv).astype(f4)])
        o, w = s.c[n]; r = g.ravel(); return r[o] * w[0] + r[o + 1] * w[1] + r[o + n] * w[2] + r[o + n + 1] * w[3]

def vnoise(x, y, scale, seed):
    """smooth value noise 0..1"""
    r = np.random.default_rng(seed); g = r.uniform(size=(256, 256)).astype(f4); u = x / scale + 1000.3; v = y / scale + 1000.7; i = np.floor(u).astype(int); j = np.floor(v).astype(int); a = u - i; b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b)
    q = lambda p, o: g[p & 255, o & 255]
    return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b).astype(f4)

def ss(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)

def place(LAND):
    lib = plants.library(); names, first = [], {}
    for g, ms in lib.items(): first[g] = (len(names), len(ms)); names += [(g, m) for m in ms]
    X, Y, K, S, U, C = [], [], [], [], [], []      # C: class 0 forest tree, 1 scrub on grass, 2 palm
    keys = [t for t in (7.6, 8.2, 8.8, 9.4, 10, 11, 12.5, 14, 15, 16, 17, 18, 19, 20, 22, 24)]
    cache = {(l, t): LAND.grid(l, t).copy() for t in keys for l in ("height", "forest", "grass")}
    h125 = cache[("height", 12.5)]; gy, gx = np.gradient(h125, 4.0); slope = np.hypot(gx, gy); from scipy_free import blur; lap = blur(h125, 24) - h125
    flow = LAND.grid("flow", 12.5)
    def add(x, y, cls, seed, rule):
        m = Map(x, y); best = np.zeros(len(x), f4)
        for t in keys: h = m(cache[("height", t)]); g = m(cache[("forest", t)]) if cls != 1 else np.maximum(m(cache[("grass", t)]), .7 * m(cache[("forest", t)])); best = np.maximum(best, g * (h > .3))
        r = np.random.default_rng(seed); u = r.uniform(.03, 1, len(x)).astype(f4); keep = best > u * .92; x, y, u = x[keep], y[keep], u[keep]; m = m.sel(keep); r2 = np.random.default_rng(seed + 1)
        k, s = rule(x, y, m, r2); X.append(x); Y.append(y); K.append(k); S.append(s.astype(f4)); U.append(u); C.append(np.full(len(x), cls, "i1"))
    def pick(r, g, n): a, c = first[g]; return a + r.integers(0, c, n)
    def big(x, y, m, r):
        n = len(x); sl = m(slope); wet = m(flow); val = m(lap); el = m(h125); a = vnoise(x, y, 210, 1); b = vnoise(x, y, 85, 2); c = r.uniform(size=n); k = pick(r, "canopy", n); base = first["canopy"][0]
        # canopy kinds come in loose groves
        gro = (vnoise(x, y, 130, 3) * 1.6 + vnoise(x, y, 45, 4) * .9 + r.uniform(0, .8, n)) * 4.2; k = np.where(c < .72, base + (gro.astype(int) % 12), k)
        def put(mask, g): k[mask] = pick(r, g, int(mask.sum()))
        put((val > 4) & (c < .20 + .55 * (b > .55)) & (wet > .42), "kukui"); put((sl > .8) & (r.uniform(size=n) < .22 * (a > .5)), "iron"); put((el < 45) & (r.uniform(size=n) < .10), "iron")
        put(r.uniform(size=n) < .0015 + .02 * (vnoise(x, y, 60, 6) > .84), "flower"); put(r.uniform(size=n) < .0035, "snag"); put((r.uniform(size=n) < .055 + .10 * (b > .6)) & (el < 420), "fern")
        put((el < 14) & (r.uniform(size=n) < .55), "palm"); put((el < 60) & (el >= 14) & (r.uniform(size=n) < .10), "palm")
        s = np.exp(r.normal(0, .26, n)) * (.84 + .34 * vnoise(x, y, 120, 41)) * (.84 + .42 * ss(0, 14, val)) * (1 - .30 * ss(.7, 1.6, sl)) * (1 - .32 * ss(350, 650, el)); return k, np.clip(s, .45, 1.85)
    def giants(x, y, m, r): n = len(x); k = np.where(r.uniform(size=n) < .5, pick(r, "umbrella", n), pick(r, "giant", n)); return k, np.exp(r.normal(-.05, .16, n)) * (1 - .3 * ss(300, 600, m(h125)))
    def small(x, y, m, r):
        n = len(x); k = pick(r, "small", n); q = r.uniform(size=n) < .12 + .25 * (vnoise(x, y, 50, 9) > .62); k[q] = pick(r, "fern", int(q.sum())); return k, np.exp(r.normal(-.02, .26, n))
    def scrub(x, y, m, r):
        n = len(x); k = first["scrub"][0] + ((vnoise(x, y, 95, 12) * 5.5 + r.uniform(0, 1.6, n)).astype(int) % first["scrub"][1]); q = r.uniform(size=n) < .075; k[q] = pick(r, "small", int(q.sum())); q = r.uniform(size=n) < .05; k[q] = pick(r, "fern", int(q.sum()))
        return k, np.exp(r.normal(-.12, .30, n)) * (1 - .25 * ss(1, 2, m(slope)))
    add(*jitter(7.4, 11), 0, 21, big); add(*jitter(33, 12), 0, 22, giants); add(*jitter(4.6, 13), 0, 23, small); add(*jitter(5.0, 14), 1, 24, scrub)
    F["npalm0"] = sum(len(a) for a in X); x, y = jitter(5.4, 15); m = Map(x, y); grow, T, keep = palm_life(LAND, m, first); x, y = x[keep], y[keep]; r = np.random.default_rng(25)
    X.append(x); Y.append(y); kk = pick(r, "palm", len(x)); q = r.uniform(size=len(x)) < .20 + .45 * (vnoise(x, y, 38, 26) > .55); kk[q] = pick(r, "small", int(q.sum())); K.append(kk); S.append((np.exp(r.normal(-.10, .19, len(x))) * np.where(q, .62, 1)).astype(f4)); U.append(r.uniform(size=len(x)).astype(f4)); C.append(np.full(len(x), 2, "i1")); F["palm"] = (T, grow[:, keep])
    return names, *[np.concatenate(a) for a in (X, Y, K, S, U, C)]

def palm_life(LAND, m, first):
    """palms on beaches and reef islets: they need ground that stays just above the sea. A slow memory keeps them from flickering while the shore moves."""
    T = np.arange(8.5, 24.01, .25); g = np.zeros((len(T), len(m.x)), "u1"); s = np.zeros(len(m.x), f4); r = np.random.default_rng(77); u = r.uniform(.05, 1, len(m.x)).astype(f4); clump = None
    for i, t in enumerate(T):
        h = m(LAND.grid("height", t)); sa = m(LAND.grid("sand", t)) if t > 9 else 0; ok = (h > 1.0 - .95 * float(ss(15.5, 16.5, t))) & (h < 6.5) & (sa > .25)      # on the new islets they start as soon as the sand is dry
        s = np.clip(s + np.where(ok, .25 / (1.3 - .5 * float(ss(15.5, 16.5, t))), -.25 / .5), 0, 1); s = np.where(h < .35, np.minimum(s, np.clip((h + .25) / .6, 0, 1)), s); g[i] = (s * 255).astype("u1")
    keep = g.max(0) > 60; keep &= u < .78; return g, T, keep

# ---------------------------------------------------------------- how grown each plant is, 10 times a second, smoothed in time so that none ever pops
def life_table(LAND, x, y, u, c, pal, n0):
    m = Map(x, y); T = np.arange(7.4, 24.05, .1); G = np.zeros((len(T), len(x)), "u1"); Tp, pg = pal
    for i, t in enumerate(T):
        fo = m(LAND.grid("forest", t)); gr = m(LAND.grid("grass", t)); z = m(LAND.grid("height", t)); den = np.where(c == 1, np.maximum(gr, .55 * fo), fo); g = ss(0., .22, den - u * .92 + .02) * ss(.1, 1.2, z)
        q = np.clip((t - Tp[0]) / (Tp[1] - Tp[0]), 0, len(Tp) - 1.001); a = int(q); g[n0:] = ss(0, 1, (pg[a] * (1 - (q - a)) + pg[a + 1] * (q - a)) / 255.) if t > Tp[0] else 0; G[i] = (g * 255 + .5).astype("u1")
    w = np.array([1, 2, 3, 2, 1], f4) / 9; P = np.pad(G, ((2, 2), (0, 0)), mode="edge"); S = np.zeros_like(G)
    for i in range(len(T)): S[i] = (sum(w[j] * P[i + j] for j in range(5)) + .5).astype("u1")
    return T, S

# ---------------------------------------------------------------- Blender side
MARK = b"# ---------------------------------------------------------------- Blender" + b" side"
def load(LAND):
    """placement and life table, kept on disk until Land's maps or the planting rules change (two slots, because a render may hold one open)"""
    import choreo, hashlib
    tag = choreo._tag() + hashlib.md5(open(os.path.join(HERE, "lf_forest.py"), "rb").read().replace(b"\r", b"").split(MARK)[0] + open(os.path.join(HERE, "plants.py"), "rb").read()).hexdigest()[:8]
    slots = [os.path.join(HERE, "cache", n) for n in ("forest.npz", "forest_1.npz")]; lib = plants.library(); names = [(g, m) for g, ms in lib.items() for m in ms]
    for f in slots:
        if not os.path.exists(f): continue
        with np.load(f) as d:
            if str(d["tag"]) == tag: F["npalm0"] = int(d["n0"]); return names, *[d[k] for k in ("x", "y", "k", "s", "u", "c", "T", "S")]
    names, x, y, k, s, u, c = place(LAND); T, S = life_table(LAND, x, y, u, c, F["palm"], F["npalm0"]); ok = S.max(0) > 12; F["npalm0"] = int(ok[:F["npalm0"]].sum()); x, y, k, s, u, c, S = x[ok], y[ok], k[ok], s[ok], u[ok], c[ok], S[:, ok]
    tmp = os.path.join(HERE, "cache", f"forest_tmp_{os.getpid()}.npz"); os.makedirs(os.path.dirname(tmp), exist_ok=True); np.savez(tmp, tag=tag, n0=F["npalm0"], x=x, y=y, k=k, s=s, u=u, c=c, T=T, S=S)
    for f in sorted(slots, key=lambda q: os.path.getmtime(q) if os.path.exists(q) else 0):       # the older slot first
        try: os.replace(tmp, f); break
        except PermissionError: continue
    return names, x, y, k, s, u, c, T, S
def grown(t, z):
    T, S = F["T"], F["S"]; i = np.clip((t - T[0]) / .1, 0, len(T) - 1.001); a = int(i); w = f4(i - a); g = (S[a] * (1 - w) + S[a + 1] * w) * f4(1 / 255.)
    return g * np.clip((z + .6) / 1.4, 0, 1)            # the sea takes them from the shoreline up

def material():
    m = bpy.data.materials.new("LF leaves")
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    at = N("ShaderNodeAttribute"); at.attribute_name = "col"; oi = N("ShaderNodeObjectInfo"); sx = N("ShaderNodeSeparateXYZ"); L(oi.outputs["Location"], sx.inputs[0]); cx = N("ShaderNodeCombineXYZ"); L(sx.outputs[0], cx.inputs[0]); L(sx.outputs[1], cx.inputs[1])
    wn = N("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "2D"; L(cx.outputs[0], wn.inputs["Vector"]); sc = N("ShaderNodeSeparateColor"); L(wn.outputs["Color"], sc.inputs[0])
    no = N("ShaderNodeTexNoise"); no.noise_dimensions = "2D"; no.inputs["Scale"].default_value = .0065; no.inputs["Detail"].default_value = 3; L(cx.outputs[0], no.inputs["Vector"])
    def mr(s, a, b, lo=0., hi=1.):
        n = N("ShaderNodeMapRange"); L(s, n.inputs[0]); n.inputs[1].default_value = lo; n.inputs[2].default_value = hi; n.inputs[3].default_value = a; n.inputs[4].default_value = b; return n.outputs[0]
    def ma(op, a, b):
        n = N("ShaderNodeMath"); n.operation = op
        for q, v in zip(n.inputs, (a, b)):
            if isinstance(v, (int, float)): q.default_value = v
            else: L(v, q)
        return n.outputs[0]
    hs = N("ShaderNodeHueSaturation"); L(at.outputs["Color"], hs.inputs["Color"]); L(ma("ADD", mr(sc.outputs[0], -.022, .020), mr(no.outputs[0], .470, .503, .3, .7)), hs.inputs["Hue"]); L(mr(sc.outputs[1], .72, 1.02), hs.inputs["Saturation"]); L(ma("MULTIPLY", mr(sc.outputs[2], .92, 1.52), mr(no.outputs[0], 1.36, .98, .3, .7)), hs.inputs["Value"]); val = hs.inputs["Value"].links[0].from_socket
    # salt kills the lowest trees while the land sinks
    dy = N("ShaderNodeValue"); dy.name = "dying"; dy.outputs[0].default_value = 0; low = mr(sx.outputs[2], 1, 0, 1.0, 7.0); mx = N("ShaderNodeMix"); mx.data_type = "RGBA"; vl = N("ShaderNodeVectorMath"); vl.operation = "LENGTH"; L(cx.outputs[0], vl.inputs[0]); far = mr(vl.outputs["Value"], 0, 1, 1450., 1650.)      # 1 on the reef islets: they are new, nothing dies there
    L(ma("MULTIPLY", val, ma("ADD", 1, ma("MULTIPLY", far, .30))), hs.inputs["Value"])                      # and the palms stand in open light over white sand
    L(ma("MULTIPLY", ma("MULTIPLY", dy.outputs[0], low), ma("SUBTRACT", 1, far)), mx.inputs[0]); L(hs.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.085, .062, .042, 1); col = mx.outputs[2]
    df = N("ShaderNodeBsdfDiffuse"); L(col, df.inputs[0]); tr = N("ShaderNodeBsdfTranslucent"); gm = N("ShaderNodeMix"); gm.data_type = "RGBA"; gm.blend_type = "MULTIPLY"; gm.inputs[0].default_value = 1; L(col, gm.inputs[6]); gm.inputs[7].default_value = (1.25, 1.35, .7, 1); L(gm.outputs[2], tr.inputs[0])
    ms = N("ShaderNodeMixShader"); ms.inputs[0].default_value = .28; L(df.outputs[0], ms.inputs[1]); L(tr.outputs[0], ms.inputs[2]); o = N("ShaderNodeOutputMaterial"); L(ms.outputs[0], o.inputs[0]); F["mat"] = m; return m

def build(scene, col, quality):
    import api as LAND
    F["land"] = LAND; t0 = time.time(); names, x, y, k, s, u, c, T, S = load(LAND); F.update(x=x, y=y, k=k.astype("i4"), s=s, u=u, c=c, T=T, S=S, m=Map(x, y)); r = np.random.default_rng(31); F["rot"] = r.uniform(0, 2 * math.pi, len(x)).astype(f4); F["lean"] = r.normal(0, .045, (len(x), 2)).astype(f4); F["ph"] = r.uniform(0, 6.28, len(x)).astype(f4)
    H = np.array([m["v"][:, 2].max() for _, m in names]); F["top"] = H.astype(f4)
    print(f"  forest: {len(x)} plants ({(c == 0).sum()} forest, {(c == 1).sum()} scrub, {(c == 2).sum()} islet palms), {len(names)} prototypes, {time.time() - t0:.1f} s", flush=True)
    pc = bpy.data.collections.new("Life forest"); col.children.link(pc); lib = bpy.data.collections.new("Life plants"); mat = material()     # lib stays unlinked: instances only
    for i, (g, m) in enumerate(names):
        me = bpy.data.meshes.new(f"LFp{i:03d}"); nv, nf = len(m["v"]), len(m["f"]); me.vertices.add(nv); me.vertices.foreach_set("co", m["v"].ravel()); me.loops.add(nf * 3); me.loops.foreach_set("vertex_index", m["f"].ravel()); me.polygons.add(nf); me.polygons.foreach_set("loop_start", np.arange(nf, dtype="i4") * 3); me.update(calc_edges=True)
        a = me.attributes.new("col", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.concatenate([m["c"], np.ones((nv, 1), f4)], 1).ravel()); me.materials.append(mat); lib.objects.link(bpy.data.objects.new(f"LFp{i:03d}", me))
    d = bpy.data.pointclouds.new("LF forest"); d.resize(1); ob = bpy.data.objects.new("LF forest", d); pc.objects.link(ob); F["ob"] = ob
    for n, ty in (("lf_s", "FLOAT"), ("lf_r", "FLOAT_VECTOR"), ("lf_i", "INT")): d.attributes.new(n, ty, "POINT")
    g = bpy.data.node_groups.new("LF forest", "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = g.nodes; gi = n.new("NodeGroupInput"); go = n.new("NodeGroupOutput"); ip = n.new("GeometryNodeInstanceOnPoints"); ci = n.new("GeometryNodeCollectionInfo"); ci.inputs[0].default_value = lib; ci.inputs[1].default_value = True; ci.inputs[2].default_value = True
    def attr(nm, ty): q = n.new("GeometryNodeInputNamedAttribute"); q.data_type = ty; q.inputs[0].default_value = nm; return q.outputs[0]
    L = g.links.new; L(gi.outputs[0], ip.inputs["Points"]); L(ci.outputs[0], ip.inputs["Instance"]); ip.inputs["Pick Instance"].default_value = True; L(attr("lf_i", "INT"), ip.inputs["Instance Index"]); L(attr("lf_r", "FLOAT_VECTOR"), ip.inputs["Rotation"]); L(attr("lf_s", "FLOAT"), ip.inputs["Scale"]); L(ip.outputs[0], go.inputs[0])
    md = ob.modifiers.new("LF", "NODES"); md.node_group = g

def see(P, z, t, H):
    """which points can be on screen: inside the frame (with a margin) and not behind a ridge"""
    p, q, f = TL.camera(t); fw = (q - p) / np.linalg.norm(q - p); rt = np.cross(fw, [0, 0, 1.]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw); s = f / 18.; asp = TL.RES[1] / TL.RES[0]
    def proj(x, y, z):
        a, b, c = x - f4(p[0]), y - f4(p[1]), z - f4(p[2]); d = a * f4(fw[0]) + b * f4(fw[1]) + c * f4(fw[2]); d = np.maximum(d, 1.); u = (a * f4(rt[0]) + b * f4(rt[1])) / d * f4(s * asp); v = (a * f4(up[0]) + b * f4(up[1]) + c * f4(up[2])) / d * f4(s); return u, v, d
    x, y = P; u, v, d = proj(x, y, z); ok = (np.abs(u) < 1.12) & (v < 1.12) & (v > -1.25) & (d > 5)
    # coarse depth picture of the ground alone
    G = H[::2, ::2]; n = G.shape[0]; a = (-4096 + (np.arange(n) * 2 + .5) * 4).astype(f4); gx, gy = np.meshgrid(a, a); land = G > -5; ug, vg, dg = proj(gx[land], gy[land], G[land]); W, HH = 240, 300; i = ((ug * .5 + .5) * W).astype(int); j = ((.5 - vg * .5) * HH).astype(int); k = (i >= 0) & (i < W) & (j >= 0) & (j < HH); D = np.full(W * HH, 1e9, f4); np.minimum.at(D, j[k] * W + i[k], dg[k]); D = D.reshape(HH, W)
    M = D.copy()
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1): M = np.maximum(M, np.roll(D, (dy, dx), (0, 1)))
    ut, vt, dt = proj(x, y, z + 16.); i = np.clip(((ut * .5 + .5) * W).astype(int), 0, W - 1); j = np.clip(((.5 - vt * .5) * HH).astype(int), 0, HH - 1)
    return ok & ~(dt > M[j, i] + 60.)

def update(scene, t, quality):
    ob = F["ob"]
    if t < 7.3: ob.hide_render = True; return
    LAND = F["land"]; H = LAND.grid("height", t); z = LAND.ground(F["x"], F["y"], t).astype(f4); g = grown(t, z)
    k = g > .04; k[k] &= see((F["x"][k], F["y"][k]), z[k], t, H); k = np.flatnonzero(k); n = len(k); ob.hide_render = n == 0
    if n == 0: return
    d = ob.data
    if len(d.points) != n: d.resize(n)
    x, y = F["x"][k], F["y"][k]; s = F["s"][k] * (.25 + .75 * g[k]); w = TL.wind(t); wa = math.atan2(w[1], w[0]); q = (x * math.cos(wa) + y * math.sin(wa)) / 95. - t * .85
    gust = (.5 + .5 * np.sin(q + 1.3 * np.sin(q * .37 + y / 240.))) ** 2; sw = .012 + .045 * gust + .016 * np.sin(t * (2.1 + .5 * np.sin(F["ph"][k] * 7)) + F["ph"][k]); sw = np.where(F["k"][k] < 0, 0, sw)
    R = np.empty((n, 3), f4); R[:, 0] = F["lean"][k, 0] - sw * math.sin(wa); R[:, 1] = F["lean"][k, 1] + sw * math.cos(wa); R[:, 2] = F["rot"][k]
    d.attributes["position"].data.foreach_set("vector", np.stack([x, y, z[k] - .15], 1).astype(f4).ravel()); d.attributes["lf_s"].data.foreach_set("value", s.astype(f4)); d.attributes["lf_r"].data.foreach_set("vector", R.ravel()); d.attributes["lf_i"].data.foreach_set("value", F["k"][k]); d.update_tag()
    F["mat"].node_tree.nodes["dying"].outputs[0].default_value = float(TL.smootherstep(14.8, 15.6, t) * (1 - TL.smootherstep(18.8, 19.8, t))) * .75; F["n"] = n
    print(f"  forest: {n} plants on screen", flush=True)
