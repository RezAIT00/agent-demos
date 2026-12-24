"""COURT: the first 1.5 m of water in front of a low lens (S05, S10).
  after S.env():            fl = near.prepare(S)          fine sheet with true ripple displacement + needles, petals, foam; returns the floating objects
  for your own water mesh:  near.meniscus(obj)            water climbs the stone corners and floating bits (call before adding modifiers)
Everything is static or follows the shader clock of RAIN, so any frame alone is right."""
import bpy, math, sys, os
import numpy as np
from mathutils import kdtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
#        lens xy        view dir     keep clear: (x, y, r)                                            finest cell  growth
SHOTS = {"S10": ((-3.15, -3.25), (.69, .70), [(-2.51, -3.0, .20), (-2.65, -2.99, .20), (-2.80, -2.94, .12)], .0030, .016),
         "S05": ((-.06, -.67), (-.33, .94), [(-.275, -.14, .36)], .0019, .015)}
_pts = []                                    # contact points: (x, y, height of the climb)

def axis(c, d, lim, s0, gr, reach):
    """grid lines: s0 apart from just behind the lens to `reach` ahead, then growing"""
    a, b = (c - .10, c + reach * max(d, .25)) if d > 0 else (c + reach * min(d, -.25), c + .10); mid = np.arange(a, b, s0)
    def grow(x, sg, g):
        o = []; s = s0
        while abs(x) < lim: s = min(s * (1 + g), 1.2); x += sg * s; o.append(x)
        o[-1] = sg * lim; return o
    fw, bw = (gr, .09) if d > 0 else (.09, gr); return np.array(grow(a, -1, bw if d > 0 else gr if d < 0 else .05)[::-1] + list(mid) + grow(b, 1, fw if d > 0 else .09))

def sheet(o, x, y):
    n, m = len(x), len(y); X, Y = np.meshgrid(x, y, indexing='ij'); co = np.stack([X, Y, 0 * X], -1).reshape(-1, 3).astype(np.float32); I = np.arange(n * m).reshape(n, m)
    F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); me = bpy.data.meshes.new(o.name + "_near"); me.vertices.add(n * m); me.vertices.foreach_set("co", co.ravel())
    me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); o.data = me; return len(F)

def shoreline(box):
    """points where the stones cut the water surface z = 0"""
    out = []
    for nm in ("COURT_flags_near",):
        o = bpy.data.objects.get(nm)
        if not o: continue
        me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); q = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", q)
        q = q[:len(q) // 4 * 4].reshape(-1, 4); z = v[q][:, :, 2]; cut = (z.min(1) < 0) & (z.max(1) > 0); c = v[q[cut]]; ok = (c[:, 0, 0] > box[0]) & (c[:, 0, 0] < box[1]) & (c[:, 0, 1] > box[2]) & (c[:, 0, 1] < box[3])
        for f in c[ok]:
            p = [f[i, :2] + (f[(i + 1) % 4, :2] - f[i, :2]) * (f[i, 2] / (f[i, 2] - f[(i + 1) % 4, 2])) for i in range(4) if (f[i, 2] > 0) != (f[(i + 1) % 4, 2] > 0)]
            if len(p) >= 2: k = max(2, int(np.hypot(*(p[1] - p[0])) / .0015)); out += [tuple(p[0] + (p[1] - p[0]) * t) for t in np.linspace(0, 1, k)]
    return out

def meniscus(o, height=.0024, cap=.0031):
    if not _pts: return 0
    kd = kdtree.KDTree(len(_pts)); [kd.insert((x, y, 0), i) for i, (x, y, h) in enumerate(_pts)]; kd.balance(); P = np.array(_pts); me = o.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); off = np.array(o.location)
    w = co + off; near = np.zeros(n, bool); cell = .02; keys = set(map(tuple, np.unique(np.floor(P[:, :2] / cell).astype(int), axis=0))); keys = {(a + i, b + j) for a, b in keys for i in (-1, 0, 1) for j in (-1, 0, 1)}
    K = np.floor(w[:, :2] / cell).astype(np.int64); code = K[:, 0] * 100003 + K[:, 1]; near = np.isin(code, np.array([a * 100003 + b for a, b in keys])); idx = np.nonzero(near)[0]
    for i in idx: _, j, d = kd.find((float(w[i, 0]), float(w[i, 1]), 0)); co[i, 2] += _pts[j][2] * math.exp(-d / cap)
    me.vertices.foreach_set("co", co.ravel()); me.update(); return len(idx)

def _mesh(name, V, F, mat, S, rnd=None):
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist() if hasattr(F, 'tolist') else F); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); me.materials.append(mat)
    if rnd is not None: me.attributes.new("rnd", 'FLOAT', 'POINT').data.foreach_set("value", np.asarray(rnd, np.float32))
    o = bpy.data.objects.new(name, me); S.scene.collection.objects.link(o); o["wet"] = "none"; o["nolod"] = 1; return o

def mats_():
    import mats
    m, t, out = mats.new("needle"); r = t.attr("rnd"); n = t.noise(t.n("ShaderNodeTexCoord").outputs["Object"], 420., 3.); c = t.mix(t.ramp(r, .1, .9), (.050, .020, .007), (.030, .034, .010)); c = t.mix(t.ramp(n, .4, .7), c, (.012, .007, .004))
    t.set(out, "Surface", t.n("ShaderNodeBsdfPrincipled", None, Base_Color=c, Roughness=.38, Coat_Weight=.9, Coat_Roughness=.05, Coat_IOR=1.33))
    p, t, out = mats.new("petal"); r = t.attr("rnd"); n = t.noise(t.n("ShaderNodeTexCoord").outputs["Object"], 260., 4.); c = t.mix(t.ramp(r, .3, .7), (.22, .035, .012), (.38, .27, .22)); c = t.mix(t.ramp(n, .45, .75), c, (.05, .016, .008))
    a = t.n("ShaderNodeBsdfPrincipled", None, Base_Color=c, Roughness=.4, Coat_Weight=.9, Coat_Roughness=.05, Coat_IOR=1.33); t.set(out, "Surface", t.n("ShaderNodeMixShader", None, i0=.35, i1=a, i2=t.n("ShaderNodeBsdfTranslucent", None, Color=c)))
    b, t, out = mats.new("bubble"); f = t.n("ShaderNodeFresnel", None, IOR=1.33); f = t.m('MINIMUM', t.m('MULTIPLY', f, 1.9), 1.); t.set(out, "Surface", t.n("ShaderNodeMixShader", None, i0=f, i1=t.n("ShaderNodeBsdfTransparent", None, Color=(.97, .98, 1.)), i2=t.n("ShaderNodeBsdfGlossy", None, Color=(1., 1., 1.), Roughness=.015))); return m, p, b

def floaties(S, lens, d, clear, seed):
    r = np.random.default_rng(seed); c0 = np.array(lens); d = np.array(d) / np.hypot(*d); s = np.array([-d[1], d[0]]); Mn, Mp, Mb = mats_(); V, F, R = [], [], []; PV, PF, PR = [], [], []; BV, BF = [], []
    dry = np.array(shoreline((lens[0] - 3, lens[0] + 3, lens[1] - 3, lens[1] + 3)) or [(99., 99.)])
    def spot(a, b, w=.5):
        for _ in range(200):
            t = a + (b - a) * r.random() ** 1.3; p = c0 + d * t + s * t * r.uniform(-w, w)
            if all(np.hypot(*(p - q[:2])) > q[2] for q in np.array(clear)) and np.min(np.hypot(*(dry - p).T)) > .03: return p
        return c0 + d * b
    def needle(p, a, L, w, bend, col, z=.0004, roll=0.):
        u = np.linspace(0, 1, 9); th = np.linspace(0, 2 * np.pi, 7)[:-1]; an = a + bend * u; x = np.stack([p[0] + np.cumsum(np.cos(an)) * L / 9, p[1] + np.cumsum(np.sin(an)) * L / 9, z + .10 * L * np.sin(np.pi * u) * roll], -1); rad = w * (1 - u ** 3) * (.55 + .45 * np.minimum(1, u * 6)) + 5e-5; nn = np.stack([-np.sin(an), np.cos(an), 0 * an], -1); k = sum(len(q) for q in V)
        V.append((x[:, None] + nn[:, None] * (np.cos(th)[None] * rad[:, None])[..., None] + np.array([0, 0, 1.]) * (np.sin(th)[None] * rad[:, None] * .7)[..., None]).reshape(-1, 3)); F.extend([(k + i * 6 + j, k + i * 6 + (j + 1) % 6, k + (i + 1) * 6 + (j + 1) % 6, k + (i + 1) * 6 + j) for i in range(8) for j in range(6)]); R.append(np.full(54, col)); _pts.extend([(q[0], q[1], .0007) for q in x[::1]]); return x
    for _ in range(26): needle(spot(.16, 1.7), r.uniform(0, 6.28), r.uniform(.009, .022), r.uniform(.00035, .0006), r.normal(0, .5), r.random())
    for _ in range(4):                                           # cedar sprigs: a stem with awl needles all round it
        p = spot(.40, 1.5, .42); a = r.uniform(0, 6.28); col = r.random(); st = needle(p, a, r.uniform(.045, .08), .0009, r.normal(0, .5), col, .0010); 
        for i in range(1, 9):
            for sg in (-1, 1):
                for q in range(3): dd = st[i] - st[i - 1]; aa = math.atan2(dd[1], dd[0]); needle(st[i, :2] - dd[:2] * q / 3, aa + sg * r.uniform(.45, .85), r.uniform(.007, .013) * (1.15 - i * .05), .00045, -sg * .5, (col + r.normal(0, .12)) % 1, .0011, r.uniform(0, 1.2))
    for _ in range(5):                                           # torn petals and leaf bits, edges curled up
        p = spot(.34, 1.6, .45); L = r.uniform(.007, .014); a0 = r.uniform(0, 6.28); k = sum(len(q) for q in PV); th = np.linspace(0, 2 * np.pi, 25)[:-1]; out = (1 - .30 * np.abs(np.cos(th / 2)) ** 6) * (1 + .08 * np.sin(th * 5 + a0) + .05 * np.sin(th * 11)); col = r.random(); rows = [np.array([[p[0], p[1], .0006]])]
        for q in (.35, .7, 1.): x, y = L * q * out * np.cos(th), .68 * L * q * out * np.sin(th); rows.append(np.stack([p[0] + x * math.cos(a0) - y * math.sin(a0), p[1] + x * math.sin(a0) + y * math.cos(a0), .0005 + L * .32 * q ** 3 * np.clip(np.sin(th + a0) + .3, 0, 1)], -1))
        PV.append(np.concatenate(rows)); PR.append(np.full(73, col)); PF.extend([(k, k + 1 + j, k + 1 + (j + 1) % 24) for j in range(24)]); PF.extend([(k + 1 + i * 24 + j, k + 25 + i * 24 + j, k + 25 + i * 24 + (j + 1) % 24, k + 1 + i * 24 + (j + 1) % 24) for i in range(2) for j in range(24)]); _pts.extend([(q[0], q[1], .0009) for q in rows[-1][::2]])
    def bubble(p, a):                                            # thin half-shell sitting on the water
        k = sum(len(q) for q in BV); ph = np.linspace(0, 1.52, 9); th = np.linspace(0, 2 * np.pi, 21)[:-1]; x = np.sin(ph)[:, None] * np.cos(th); y = np.sin(ph)[:, None] * np.sin(th); z = np.cos(ph)[:, None] * np.ones(20)
        BV.append((np.stack([x, y, z * .86], -1) * a + np.array([p[0], p[1], .0001])).reshape(-1, 3)); BF.extend([(k + i * 20 + j, k + (i + 1) * 20 + j, k + (i + 1) * 20 + (j + 1) % 20, k + i * 20 + (j + 1) % 20) for i in range(8) for j in range(20)]); _pts.extend([(p[0] + a * math.cos(t), p[1] + a * math.sin(t), .0006) for t in np.linspace(0, 6.28, max(6, int(a * 6.28 / .0012)))])
    rafts = [spot(.22, 1.3, .45) for _ in range(9)]; rafts += [dry[i] + r.normal(0, .012, 2) for i in r.integers(0, len(dry), 4)] if len(dry) > 9 else []
    for p in rafts:
        placed = []
        for _ in range(int(r.integers(5, 26))):
            a = min(.0042, r.lognormal(-6.6, .5)); 
            for _t in range(14):
                q = p + r.normal(0, .0035 + .0011 * len(placed) ** .5, 2)
                if all(np.hypot(*(q - w)) > (a + b) * .93 for w, b in placed): placed.append((q, a)); bubble(q, a); break
    for _ in range(26): bubble(spot(.18, 1.6), min(.004, r.lognormal(-6.7, .45)))
    o = [_mesh("COURT_needles", np.concatenate(V), F, Mn, S, np.concatenate(R)), _mesh("COURT_petals", np.concatenate(PV), PF, Mp, S, np.concatenate(PR)), _mesh("COURT_foam", np.concatenate(BV), BF, Mb, S)]; o[2]["water"] = 1; o[2].visible_shadow = False; return o

def prepare(S, shot=None, bits=True):
    import time; t0 = time.time(); sid = shot or S.id; lens, d, clear, s0, gr = SHOTS[sid]; o = bpy.data.objects["COURT_WATER"]; _pts.clear(); lim = 22.3
    m = bpy.data.materials.get("COURT_water_near")
    if m is None:
        with bpy.data.libraries.load(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "publish", "COURT.blend")) as (a, b): b.materials = ["COURT_water_near"]
        m = b.materials[0]
    n = sheet(o, axis(lens[0], d[0], lim, s0, gr, .55), axis(lens[1], d[1], lim, s0, gr, .55)); o.data.materials.append(m); o["nolod"] = 1
    _pts.extend([(x, y, .0024) for x, y in shoreline((lens[0] - 3, lens[0] + 3, lens[1] - 3, lens[1] + 3))]); k = len(_pts); fl = floaties(S, lens, d, clear, 77 if sid == "S10" else 78) if bits else []
    q = meniscus(o); print(f"COURT near {sid}: {n} faces, {k} shore points, {q} meniscus verts, {time.time() - t0:.1f}s"); return fl
