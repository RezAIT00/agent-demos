"""Seat 04: moss on other seats' surfaces (static, position baked), and surface height lookups for roots and trees."""
from s4lib import *
import moss, os
from mathutils.bvhtree import BVHTree
R = r"{{FOLDER}}/"
FILES = {"ROBOT": "seat06/out/robot.blend", "CAVITY": "seat02/out/cavity.blend", "WORLD": "seat08/out/world.blend"}
_cache = {}


def seat_tris(cname):
    """[(object name, verts, tris)] of another seat's collection, world space, frame 1. Data is thrown away again."""
    if cname in _cache: return _cache[cname]
    p = R + FILES[cname]; res = []
    if os.path.exists(p):
        keep = {k: set(getattr(bpy.data, k)) for k in ("objects", "collections", "meshes", "curves", "materials", "node_groups", "images", "worlds", "lights", "actions")}
        try:
            with bpy.data.libraries.load(p, link=False) as (src, dst): dst.collections = [cname] if cname in src.collections else []
            for c in dst.collections:
                bpy.context.scene.collection.children.link(c); bpy.context.view_layer.update()
                for o in list(c.all_objects):
                    if o.type in {"MESH", "CURVE", "FONT"} and not o.hide_render:
                        try: V, T, _ = moss.eval_tris([o])
                        except Exception: continue
                        if len(T): res.append((o.name, V, T))
        except Exception as e: print("EXT FAIL", cname, e)
        for k in ("collections", "objects", "meshes", "curves", "materials", "node_groups", "images", "worlds", "lights", "actions"):
            for d in list(getattr(bpy.data, k)):
                if d not in keep[k]: getattr(bpy.data, k).remove(d)
    print("EXT", cname, len(res), "objects"); _cache[cname] = res
    return res


def merged(parts):
    V = []; T = []; o = 0
    for _, v, t in parts: V.append(v); T.append(t + o); o += len(v)
    return (np.concatenate(V), np.concatenate(T)) if V else (None, None)


def height_fn(fallback):
    """surface height near the seedling: soil heap + cavity metal + pelvis"""
    parts = [p for p in seat_tris("WORLD") if p[0].startswith("SOIL")] + [p for p in seat_tris("CAVITY") if not any(k in p[0] for k in ("BOLT", "AMBER", "BURST", "burst"))] + [p for p in seat_tris("ROBOT") if p[0].startswith("PELVIS")]
    V, T = merged(parts)
    if V is None: return fallback
    c = V[T].mean(1); m = (np.abs(c[:, 0] - 0.40) < 0.5) & (np.abs(c[:, 1]) < 0.45); T = T[m]
    if not len(T): return fallback
    bv = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in t) for t in T])
    def fn(x, y):
        hit = bv.ray_cast(Vector((x, y, 0.625)), Vector((0, 0, -1)), 0.5); z = hit[0].z if hit[0] else -9
        return max(z, fallback(x, y) if z < -5 else z)
    return fn


def ground_fn():
    parts = [p for p in seat_tris("WORLD") if p[0].startswith(("GROUND", "HILLS"))]; V, T = merged(parts)
    if V is None: return lambda x, y: 0.0
    bv = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in t) for t in T])
    def fn(x, y):
        h = bv.ray_cast(Vector((x, y, 60)), Vector((0, 0, -1))); return h[0].z if h[0] else 0.0
    return fn


def patch(name, col, ng, srcs, V, T, box, nzmin, spacing, crad, size, birth, cover, rng, freq=6.0, stalks=None, dome=0.006, seed=2.0, focus=None, hole=None):
    if V is None: return
    lo, hi = np.array(box[0]), np.array(box[1]); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; ce = (a + b + c) / 3
    n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); nz = np.abs(n[:, 2]) / np.maximum(ar, 1e-12); big = np.maximum(np.maximum(a, b), c); sm = np.minimum(np.minimum(a, b), c)
    m = np.all((big > lo) & (sm < hi), 1) & (nz > nzmin) & (ar > 1e-10); T = T[m]
    if not len(T): print("PATCH empty", name); return
    area = ar[m].sum() / 2; P, N, I, W = moss.scatter(V, T, int(min(60000, max(500, area / spacing ** 2 * 4))), rng); k = np.all((P > lo) & (P < hi), 1); P, N, I, W = P[k], N[k], I[k], W[k]
    if len(P) < 5: return
    N = np.where(N[:, 2:3] < 0, -N, N); bv = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in t) for t in T])
    vis = np.array([bv.ray_cast(Vector(p) + Vector((0, 0, 0.004)), Vector((0, 0, 1)), 0.5)[0] is None for p in P]); P, N, I, W = P[vis], N[vis], I[vis], W[vis]     # only faces open to the sky
    nzv = moss.fnoise(P, freq, seed)
    if focus: fd = np.linalg.norm(P - np.array(focus[0]), axis=1) / focus[1]; nzv = nzv * 0.7 + 0.75 * (1 - fd)
    if hole: nzv = np.where(np.linalg.norm((P - np.array(hole[0])) * np.array([1.0, 0.55, 0.6]), axis=1) < hole[1] * (1 + 0.4 * nzv), -9.0, nzv)      # bare soil round the seedling
    def bf(p, idx):
        q = nzv[idx]; b = birth[0] + (birth[1] - birth[0]) * np.clip(0.55 - q + 0.25 * rng.random(len(q)), 0, 1); return np.where(q < cover, 9.0, b)
    moss.dress(name, col, ng, None, 1, P, N, I * 0, W, bf, spacing, crad, rng, srcs, None, dome=dome, size=size, stalks=stalks, creep=0.3, dur=0.10, mask=lambda k: np.clip(0.42 + (nzv[k] - cover) * 2.6, 0.4, 1.35))


def build_extras(col, ng, srcs):
    rng = np.random.default_rng(12)
    rob = seat_tris("ROBOT"); cav = seat_tris("CAVITY"); wor = seat_tris("WORLD")
    V, T = merged([p for p in rob if p[0].startswith("SHOULDER")])
    patch("MOSS_static_shoulder", col, ng, srcs, V, T, ((-1.36, -0.40, 1.30), (-0.80, 0.0, 1.55)), 0.55, 0.0065, 0.030, 1.9, (0.72, 0.92), 0.10, rng, 8.0, dome=0.009)
    V, T = merged([p for p in rob if p[0].startswith("RIB")]); patch("MOSS_static_ribs", col, ng, srcs, V, T, ((-0.80, -0.30, 0.30), (-0.05, -0.16, 1.02)), 0.35, 0.0055, 0.018, 1.7, (0.74, 0.94), 0.10, rng, 9.0, dome=0.006)
    V, T = merged([p for p in rob if p[0].startswith(("ARM", "PELVIS"))]); patch("MOSS_static_arm", col, ng, srcs, V, T, ((-1.7, -0.5, 0.02), (1.1, 0.3, 0.60)), 0.55, 0.0065, 0.030, 1.6, (0.72, 0.95), 0.08, rng, 6.0, dome=0.012)
    V, T = merged([p for p in cav if not any(k in p[0] for k in ("HOSE", "CABLE", "BOLT", "AMBER", "CONNECTOR", "TEXT", "DECAL", "decal"))])
    patch("MOSS_static_collar", col, ng, srcs, V, T, ((-0.66, -0.16, 0.90), (-0.28, 0.12, 1.32)), 0.45, 0.0055, 0.022, 1.6, (0.72, 0.94), 0.10, rng, 9.0, dome=0.007)
    patch("MOSS_static_bowl", col, ng, srcs, V, T, ((-0.34, -0.24, 0.36), (0.36, 0.30, 0.64)), 0.55, 0.0050, 0.020, 1.5, (0.72, 0.94), 0.08, rng, 9.0, dome=0.006)
    V2, T2 = merged([p for p in cav if 'flank' in p[0]]); patch('MOSS_static_flank', col, ng, srcs, V2, T2, ((0.22, -0.15, 0.25), (0.78, 0.42, 1.0)), 0.35, 0.0045, 0.018, 1.2, (0.72, 0.94), 0.14, rng, 9.0, dome=0.006)
    heap = [p for p in wor if p[0].startswith("SOIL")]
    if heap: V, T = merged(heap)
    else:
        xs = np.linspace(0.14, 0.72, 30); ys = np.linspace(-0.26, 0.30, 30); import trees; V = np.array([(x, y, trees.heap_z(x, y)) for y in ys for x in xs]); T = np.array([t for j in range(29) for i in range(29) for t in ((j * 30 + i, j * 30 + i + 1, j * 30 + i + 31), (j * 30 + i, j * 30 + i + 31, j * 30 + i + 30))])
    patch("MOSS_static_heap_a", col, ng, srcs, V, T, ((0.18, -0.15, 0.44), (0.47, 0.16, 0.66)), 0.30, 0.0038, 0.015, 1.10, (0.355, 0.50), 0.12, rng, 11.0, dome=0.006, focus=((0.30, 0.02, 0.555), 0.12), hole=(tuple(rc.SEEDLING), 0.050), stalks=(45, lambda p, b: np.maximum(b + 0.03, 0.72)))
    patch("MOSS_static_heap_b", col, ng, srcs, V, T, ((0.20, -0.36, 0.22), (0.75, 0.32, 0.66)), 0.25, 0.0052, 0.020, 1.4, (0.60, 0.92), 0.08, rng, 7.0, dome=0.008)
