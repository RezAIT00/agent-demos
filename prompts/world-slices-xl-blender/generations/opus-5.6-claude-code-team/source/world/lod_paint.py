"""Light copy of a country for every stretch of film where it is far away -> cache/lod/<cc>.blend (collections <cc>_MAIN and <cc>_FAR, same names, about a third of the triangles, nothing under .6 m) and <cc>_SHADE (big shapes only, for lands out of the picture).
python tools/ws.py cpu --mem 10 --max 560 -- python world/lod.py [jp,eg,...]        makes the ones that are older than their country. assemble.py uses a copy only when it is newer than the country.
A mesh stays as it is when its triangles matter to something else: shape keys, modifiers, anything a geometry node tree points at, and meshes linked from shared/."""
import sys, os, subprocess, time
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); OUT = os.environ.get("WS_LOD_OUT") or os.path.join(H, "cache", "lod")
src, dst = lambda c: os.path.join(RT, "countries", c, c + ".blend"), lambda c: os.path.join(OUT, c + ".blend")
TINY, BIG = .6, 18.                                    # metres: smaller things that don't glow are left out of the light copy; larger ones make <cc>_SHADE, all that stays of a land that is out of the picture
fresh = lambda c: os.path.exists(dst(c)) and os.path.getmtime(dst(c)) > os.path.getmtime(src(c))


FAR_OFF, WORST = .5, 2.                               # metres the light surface may be away from the real one: 99.5 % of the surface, and anywhere. At 500 m a pixel of the film is .45 m
SMALL = 60                                             # triangles: loose parts below that (blocks of a pyramid, house blocks, crates) are never thinned


def parts(me, np):
    """Loose part of every vertex and the triangles of every part."""
    n = len(me.vertices); e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get("vertices", e); a, b = e.reshape(-1, 2).T; p = np.arange(n)
    while True:                                                                                    # the smallest number of the neighbours, then jump along the chain
        q = p.copy(); np.minimum.at(q, p[a], p[b]); np.minimum.at(q, p[b], p[a])
        while (q[q] != q).any(): q = q[q]
        if (q == p).all(): break
        p = q
    v = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get("loop_start", v); k = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get("loop_total", k); c = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", c)
    return p, np.bincount(p[c[v]], k - 2, n)


def spots(me, np, n=6000):
    """Points spread evenly over the surface."""
    me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", T); V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3); T = T.reshape(-1, 3); A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    w = np.linalg.norm(np.cross(B - A, C - A), axis=1).astype(np.float64); r = np.random.default_rng(1); i = np.searchsorted(np.cumsum(w), r.random(n) * w.sum()).clip(0, len(w) - 1); u, v = r.random((2, n, 1)); f = u + v > 1; u, v = np.where(f, 1 - u, u), np.where(f, 1 - v, v)
    return A[i] + (B[i] - A[i]) * u + (C[i] - A[i]) * v, V, T


PAINT, OFF = .01, .1                                   # at most 1 % of the surface may read a value from the mesh that is more than a tenth of its range away


def paint(me):
    """Names of the values the materials of a mesh read from it (attributes, vertex colours): the ground is painted that way."""
    S, todo, seen = set(), [m.node_tree for m in me.materials if m and m.node_tree], set()
    while todo:
        t = todo.pop()
        if t.name_full in seen: continue
        seen.add(t.name_full)
        for n in t.nodes:
            if n.type == "ATTRIBUTE" and n.attribute_type == "GEOMETRY": S.add(n.attribute_name)
            elif n.type == "VERTEX_COLOR": S.add(n.layer_name or (me.color_attributes.active_color.name if me.color_attributes.active_color else ""))
            elif n.type == "GROUP" and n.node_tree: todo.append(n.node_tree)
    return sorted(n for n in S if n in me.attributes)


def values(me, name, tri, w, np):
    """The value of one attribute at points given as triangle and weights of its three corners."""
    a = me.attributes[name]; k, f = {"FLOAT": (1, "value"), "INT": (1, "value"), "INT8": (1, "value"), "BOOLEAN": (1, "value"), "FLOAT_COLOR": (4, "color"), "BYTE_COLOR": (4, "color"), "FLOAT_VECTOR": (3, "vector"), "FLOAT2": (2, "vector")}.get(a.data_type, (0, ""))
    if not k or a.domain not in ("POINT", "CORNER", "FACE"): return None
    A = np.empty(len(a.data) * k, bool if a.data_type == "BOOLEAN" else np.int32 if a.data_type.startswith("INT") else np.float32); a.data.foreach_get(f, A); A = A.reshape(-1, k).astype(np.float64); L = me.loop_triangles
    if a.domain == "FACE": q = np.empty(len(L), np.int32); L.foreach_get("polygon_index", q); return A[q[tri]]
    q = np.empty(len(L) * 3, np.int32); L.foreach_get("vertices" if a.domain == "POINT" else "loops", q); return (A[q.reshape(-1, 3)[tri]] * w[:, :, None]).sum(1)


def repaint(me, new, names, np, own, tr, Vn, Tn, n=20000):
    """Share of the surface on which the thinned mesh shows another paint, and by which value: points on the real mesh against the nearest ones on the new mesh."""
    worst = (0., "")
    if not names: return worst
    p, V, T = spots(me, np, n)
    def at(tree, V, T): h = [tree.find_nearest(x) for x in p.tolist()]; i = np.array([x[2] for x in h]); q = np.array([x[0] for x in h]); a, b, c = (V[T[i, j]].astype(np.float64) for j in range(3)); u, v, r = b - a, c - a, q - a; uu, uv, vv, ru, rv = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1), (r * u).sum(1), (r * v).sum(1); d = np.maximum(uu * vv - uv * uv, 1e-18); s, t = ((vv * ru - uv * rv) / d).clip(0, 1), ((uu * rv - uv * ru) / d).clip(0, 1); return i, np.stack([1 - s - t, s, t], 1)
    X, Y = at(own, V, T), at(tr, Vn, Tn)
    for n in names:
        if n not in new.attributes: return 1., n + " lost"
        x, y = values(me, n, *X, np), values(new, n, *Y, np)
        if x is None or y is None: continue
        z = (np.quantile(x, .995, 0) - np.quantile(x, .005, 0)).max()
        if z > 1e-4: worst = max(worst, (float((np.abs(x - y).max(1) > OFF * z).mean()), n))
    return worst


def thin(me, ratio, D, sc):
    """A lighter mesh that is still the same surface, or None. Decimate only knows a number of triangles: to reach it, it lets whole blocks vanish (the pyramids of Egypt became see-through). So small loose parts stay as they are, and the result is measured against the original in both directions."""
    import bpy, numpy as np
    from mathutils.bvhtree import BVHTree
    P, N = parts(me, np); keep = N[P] < SMALL; t = N.sum(); s = N[N < SMALL].sum() / t
    if s > .85: return None, "small parts"
    pt, V, T = spots(me, np); old = None; names = paint(me); size = max((max(o.matrix_world.to_scale()) for o in D.objects if o.data == me), default=1.); lim, top = FAR_OFF / size, WORST / size
    for r in (ratio, .5 * ratio + .25, .5, .72):
        o = D.objects.new("tmp", me); sc.collection.objects.link(o); d = o.modifiers.new("d", "DECIMATE"); d.ratio = s + r * (1 - s); d.use_collapse_triangulate = True
        if keep.any(): g = o.vertex_groups.new(name="ws_lod"); g.add(np.flatnonzero(~keep).tolist(), 1., "REPLACE"); d.vertex_group = "ws_lod"
        dg = bpy.context.evaluated_depsgraph_get(); new = D.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        if keep.any(): o.vertex_groups.remove(g)
        D.objects.remove(o)
        if len(new.polygons) < 50: D.meshes.remove(new); return None, "nothing left"
        if keep.any(): q = D.objects.new("tmp2", new); [q.vertex_groups.remove(x) for x in list(q.vertex_groups) if x.name == "ws_lod"]; D.objects.remove(q)
        back, Vn, Tn = spots(new, np); tr = BVHTree.FromPolygons(Vn.tolist(), Tn.tolist()); old = old or BVHTree.FromPolygons(V.tolist(), T.tolist()); far = np.array([tr.find_nearest(x)[3] for x in pt.tolist()]); out = np.array([old.find_nearest(x)[3] for x in back.tolist()])
        q = max(np.quantile(far, .995), np.quantile(out, .995)); m = max(far.max(), out.max())
        c = (0., "")
        if q <= lim and m <= top:
            c = repaint(me, new, names, np, old, tr, Vn, Tn)
            if c[0] <= PAINT: return new, "%.2f m off, worst %.2f%s%s" % (q * size, m * size, "" if r == ratio else ", thinned to %.2f" % (len(Tn) / t), ", paint %.1f %% %s" % (100 * c[0], c[1]) if names else "")
        D.meshes.remove(new)
    return None, "%.2f m off, worst %.2f%s" % (q * size, m * size, ", other paint on %.1f %%: %s" % (100 * c[0], c[1]) if c[0] else "")


def work(cc):
    import bpy
    t0 = time.time(); D = bpy.data; sc = bpy.context.scene; keep = [D.collections[n] for n in (cc + "_MAIN", cc + "_FAR") if n in D.collections]; todo, seen = list(keep), set()
    objs = set()
    while todo:                                                                                    # everything the two collections show, instanced collections too
        c = todo.pop()
        if c.name_full in seen: continue
        seen.add(c.name_full)
        for o in c.all_objects:
            objs.add(o)
            if o.instance_collection: todo.append(o.instance_collection)
            for m in o.modifiers:
                if m.type == "NODES" and m.node_group:
                    G, gs = [m.node_group], set()
                    while G:
                        g = G.pop()
                        if g.name_full in gs: continue
                        gs.add(g.name_full)
                        for n in g.nodes:
                            if getattr(n, "node_tree", None): G.append(n.node_tree)
                            for i in n.inputs:
                                v = getattr(i, "default_value", None)
                                if isinstance(v, bpy.types.Collection): todo.append(v)
    fixed = set()                                                                                  # meshes whose triangles something depends on
    def ref(v):
        if isinstance(v, bpy.types.Object) and v.type == "MESH" and v.data: fixed.add(v.data.name_full)
    for g in D.node_groups:
        for n in g.nodes:
            for i in n.inputs: ref(getattr(i, "default_value", None)) if g.bl_idname == "GeometryNodeTree" else None
    for o in D.objects:
        for m in o.modifiers:
            for p in m.bl_rna.properties:
                if p.type == "POINTER": ref(getattr(m, p.identifier, None))
            if m.type == "NODES":
                try: [ref(getattr(getattr(m.properties.inputs, k), "value", None)) for k in dir(m.properties.inputs) if k.startswith(("Socket", "Input"))]
                except Exception: pass
        if o.type == "MESH" and o.data and (len(o.modifiers) or o.data.shape_keys): fixed.add(o.data.name_full)
        if o.parent and o.parent_type in ("VERTEX", "VERTEX_3"): ref(o.parent)
        for k in o.constraints: ref(getattr(k, "target", None))
    for s in list(D.scenes)[1:]: D.scenes.remove(s)
    for c in list(sc.collection.children): sc.collection.children.unlink(c)
    for o in list(sc.collection.objects): sc.collection.objects.unlink(o)
    for c in keep: c.use_fake_user = True
    use = {o.data.name_full: o.data for o in objs if o.type == "MESH" and o.data}; tri = lambda m: len(m.loops) - 2 * len(m.polygons); a = sum(tri(m) for m in use.values()); b = 0; big = []; stay = []
    for n, me in use.items():
        t = tri(me)
        if me.library or n in fixed or t < 3000: b += t; big.append((t, n, "shared" if me.library else "fixed" if n in fixed else "small")); continue
        new, how = thin(me, .22 if t > 150000 else .30 if t > 30000 else .45, D, sc)
        if new is None: b += t; big.append((t, n, how)); stay.append((t, n, how)); continue
        me.user_remap(new); nm = me.name; me.name = nm[:55] + "_full"; new.name = nm; b += tri(new); big.append((tri(new), nm, "from %d, %s" % (t, how)))
    # fewer objects: Cycles walks through every one three times per frame. What is under TINY metres and doesn't glow is less than two or three pixels from LOD_M on
    for c in keep: sc.collection.children.link(c)
    memo = {}
    def glows(m):
        def tree(t, d=0): return any((n.type == "EMISSION") or (n.type == "BSDF_PRINCIPLED" and (n.inputs["Emission Strength"].is_linked or n.inputs["Emission Strength"].default_value > 0)) or (n.type == "GROUP" and n.node_tree and d < 6 and tree(n.node_tree, d + 1)) for n in t.nodes)
        if m.name_full not in memo: memo[m.name_full] = bool(m.node_tree and tree(m.node_tree))
        return memo[m.name_full]
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); st = {}; n0 = 0
    for i in dg.object_instances:
        o = i.object; own = not i.is_instance; p = (i.object if own else i.parent).original; q = st.setdefault(p.name_full, [p, 0, 0., 0, False]); n0 += 1                      # maker, instances, largest size, own mesh, glows
        if o.type != "MESH": q[4] |= o.type != "EMPTY"; continue
        if own and not len(o.data.polygons): continue
        z = i.matrix_world.to_scale(); d = max(abs((b - a) * k) for a, b, k in zip(map(min, zip(*o.bound_box)), map(max, zip(*o.bound_box)), z)); q[1] += 1; q[2] = max(q[2], d); q[3] += own; q[4] |= any(m.material and glows(m.material) for m in o.material_slots)
    def moves(o):                                                                              # traffic, crowds, breakers: no use as a shadow, and what changes from frame to frame is read in again every time
        def tree(t, d=0): return any(n.bl_idname == "GeometryNodeInputSceneTime" or (getattr(n, "node_tree", None) and d < 6 and tree(n.node_tree, d + 1)) for n in t.nodes)
        return bool(o.animation_data) or any(m.type != "NODES" or (m.node_group and (m.node_group.animation_data or tree(m.node_group))) for m in o.modifiers) or bool(o.type == "MESH" and o.data.shape_keys)
    par = {o.parent.name_full for o in D.objects if o.parent}; gone = 0; what = []; shade = D.collections.new(cc + "_SHADE"); shade.use_fake_user = True; nsh = 0
    for name, (p, n, d, own, glow) in list(st.items()):
        if n and d < TINY and not glow and name not in par:
            gone += n; what.append((n, name))
            for c in list(p.users_collection): c.objects.unlink(p)
        elif d > BIG and p.type in ("MESH", "EMPTY") and n <= 400 and not moves(p) and name in {o.name_full for c in keep for o in c.all_objects}: shade.objects.link(p); nsh += n
    print("LOD", cc, "objects", n0, "->", n0 - gone, "shadow casters", nsh, "dropped", sorted(what, reverse=True)[:6], flush=True)
    for c in keep: sc.collection.children.unlink(c)
    for i in range(4): bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    os.makedirs(OUT, exist_ok=True); tmp = dst(cc)[:-6] + "_new.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, relative_remap=True); os.replace(tmp, dst(cc))
    print("LOD", cc, "Mtris %.2f -> %.2f" % (a / 1e6, b / 1e6), "meshes", len(use), "file", os.path.getsize(dst(cc)) >> 20, "MB", round(time.time() - t0, 1), "s"); print("LOD  heaviest left", sorted(big, reverse=True)[:9]); print("LOD  left whole, thinning them would open holes", len(stay), sorted(stay, reverse=True)[:30], flush=True)


if __name__ == "__main__":
    if "--work" in sys.argv: work(sys.argv[sys.argv.index("--work") + 1])
    else:
        want = sys.argv[1].split(",") if len(sys.argv) > 1 else CC
        def one(c):
            if fresh(c) and len(sys.argv) < 2: print("LOD", c, "is up to date", flush=True); return
            r = subprocess.run([r"{{BLENDER}}", "-b", "-t", "3", src(c), "--python-exit-code", "1", "--python", os.path.abspath(__file__), "--", "--work", c], capture_output=True, text=True, errors="replace"); print("\n".join(l[:1500] for l in r.stdout.splitlines() + r.stderr.splitlines() if l.startswith("LOD") or "rror" in l or l.startswith("  File")) or f"LOD {c} exit {r.returncode}", flush=True)
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(2) as ex: list(ex.map(one, want))                                  # two at a time, 3 threads each
