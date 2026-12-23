"""Light copy of a country for flight previews: coloured surface points with normals. ws.py cpu -- blender -b countries/jp/jp.blend --python flight/bake_proxy.py -- cc=jp
-> flight/work/proxy/jp.npz (p, n, c, e) in wedge space. Only what is always on (MAIN, CUT) and bigger than 2.5 m."""
import bpy, sys, os, numpy as np, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import memguard; memguard.start(gb=14, free_gb=5)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib")); import wscommon as ws
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); cc = a["cc"]; ws.low_priority(); t0 = time.time(); sc = bpy.context.scene; rng = np.random.default_rng(0)
near = bpy.data.collections.get(cc + "_NEAR")
def off(lc):
    if near and lc.collection == near: lc.exclude = True
    for c in lc.children: off(c)
off(sc.view_layers[0].layer_collection); sc.frame_set(1500); dg = bpy.context.evaluated_depsgraph_get()
IMG = {}
def avg(img):
    if img.name not in IMG:
        try:
            w, h = img.size
            if w * h == 0: raise ValueError
            c = img.copy(); c.scale(16, 16); px = np.empty(1024, np.float32); c.pixels.foreach_get(px); px = px.reshape(-1, 4); al = px[:, 3:] + 1e-4; v = (px[:, :3] * al).sum(0) / al.sum(); bpy.data.images.remove(c); IMG[img.name] = v ** 2.2 if img.colorspace_settings.name == "sRGB" else v
        except Exception: IMG[img.name] = None
    return IMG[img.name]
def walk(sock, depth=0):
    """rough mean colour behind a colour socket"""
    if depth > 9: return None
    if not sock.is_linked: v = sock.default_value; return np.array(v[:3]) if hasattr(v, "__len__") else np.array([v] * 3)
    n = sock.links[0].from_node
    if n.type == "TEX_IMAGE" and n.image: return avg(n.image)
    if n.type == "VALTORGB": e = [np.array(x.color[:3]) for x in n.color_ramp.elements]; return np.mean(e, 0)
    if n.type in ("RGB",): return np.array(n.outputs[0].default_value[:3])
    r = []
    for s in n.inputs:
        if s.type == "RGBA" and (s.is_linked or n.type in ("MIX", "MIX_RGB")):
            v = walk(s, depth + 1)
            if v is not None: r.append(v)
    return np.mean(r, 0) if r else None
MAT = {}
def mat(m):
    if m is None: return np.array([.3, .3, .3]), 0.
    if m.name not in MAT:
        c, e = None, 0.
        try:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED" and c is None: c = walk(n.inputs["Base Color"]); st = n.inputs["Emission Strength"]; e = max(e, 0. if st.is_linked else st.default_value)
                if n.type == "BSDF_DIFFUSE" and c is None: c = walk(n.inputs["Color"])
        except Exception: pass
        nm = m.name.lower()
        if any(w in nm for w in ("sea", "water", "river", "pool", "lagoon", "yamuna")): c = np.array([.02, .10, .14])
        MAT[m.name] = (np.clip(np.array([.25, .24, .2]) if c is None else c, .005, .95), float(e))
    return MAT[m.name]
cache = {}; P, N, C, E = [], [], [], []; names = {}
for i in dg.object_instances:
    o = i.object
    if o.type != "MESH" or o.name.startswith("WS_"): continue
    if any(w in o.name.lower() for w in ("petal", "mist", "spray", "dust", "bubble", "insect", "shaft", "caust", "snow", "volume", "steam", "god", "wisp", "plume")): continue
    me = o.data; nv = len(me.vertices)
    if not nv: continue
    M = np.array(i.matrix_world); key = (o.name, me.name_full, nv)
    if key not in cache:
        b = np.array([tuple(x) for x in o.bound_box]); cache[key] = [np.ptp(b, 0), None]
    sz = cache[key][0] * np.linalg.norm(M[:3, :3], axis=0)
    if not np.isfinite(sz).all() or sz.max() < 2.5: continue
    e = cache[key]
    if e[1] is False: continue
    if e[1] is None:
        if not len(me.polygons): e[1] = False; continue                      # only edges or points
        me.calc_loop_triangles(); v = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); nt = len(me.loop_triangles); t = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3); mi = np.empty(nt, np.int32); me.loop_triangles.foreach_get("material_index", mi)
        q = v[t]; cr = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); ar = np.linalg.norm(cr, axis=1) / 2; ok = np.isfinite(ar) & (ar > 0); q, cr, ar, mi = q[ok], cr[ok], ar[ok], mi[ok]
        if not len(ar): e[1] = False; continue
        ms = [mat(s.material) for s in o.material_slots] or [mat(None)]; mc = np.array([m[0] for m in ms]); em = np.array([m[1] for m in ms]); mi = np.clip(mi, 0, len(ms) - 1)
        # a fixed pool of surface points per mesh, drawn once, reused by every instance
        A = ar.sum(); thin = .1 if any(w in o.name for w in ('underside', 'face_', '_rim', 'UNDER')) else 1.; npool = int(min(max(64, A * 1.3 * thin), 1.6e6)); w = rng.choice(len(ar), npool, p=ar / A); r1, r2 = np.sqrt(rng.random(npool)), rng.random(npool); pp = q[w, 0] * (1 - r1)[:, None] + q[w, 1] * (r1 * (1 - r2))[:, None] + q[w, 2] * (r1 * r2)[:, None]
        A *= thin; e[1] = (pp.astype(np.float32), (cr[w] / (2 * ar[w][:, None])).astype(np.float32), mc[mi[w]].astype(np.float32), em[mi[w]].astype(np.float32), A)
    pp, nn, ccx, ee, A = e[1]; s = np.abs(np.linalg.det(M[:3, :3])) ** (1 / 3); want = min(A * s * s, 1.1 * 2 * (sz[0] * sz[1] + sz[1] * sz[2] + sz[0] * sz[2])); k = int(np.clip(want * 1.3, 6, len(pp))); j = slice(None) if k >= len(pp) else slice((o0 := int(rng.integers(0, len(pp) - k + 1))), o0 + k)
    P.append((pp[j] @ M[:3, :3].T + M[:3, 3]).astype(np.float32)); n = nn[j] @ np.linalg.inv(M[:3, :3]); N.append((n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).astype(np.float32)); C.append(ccx[j]); E.append(ee[j]); names[o.name.split(".")[0]] = names.get(o.name.split(".")[0], 0) + k
P, N, C, E = map(np.concatenate, (P, N, C, E)); ok = np.isfinite(P).all(1) & (np.abs(P) < 2500).all(1); P, N, C, E = P[ok], N[ok], C[ok], E[ok]
if len(P) > 1800000: j = rng.choice(len(P), 1800000, replace=False); P, N, C, E = P[j], N[j], C[j], E[j]
os.makedirs(os.path.join(ROOT, "flight/work/proxy"), exist_ok=True); np.savez(os.path.join(ROOT, "flight/work/proxy", cc + ".npz"), p=P, n=N, c=(np.clip(C, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), e=E)
print("PROXY", cc, len(P), "points, z", P[:, 2].min().round(), P[:, 2].max().round(), "| most points:", sorted(names.items(), key=lambda x: -x[1])[:14], round(time.time() - t0, 1), "s, peak", round(memguard.peak(), 1), "GB", flush=True)
