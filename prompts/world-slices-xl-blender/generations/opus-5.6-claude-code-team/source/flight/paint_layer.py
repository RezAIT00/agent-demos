"""Does the light copy of a country (world/cache/lod) still carry the paint of the ground? Rays straight down onto both versions; at every point the values the material reads from the mesh (attributes and colours) are compared. Reads only, processor only.
python tools/ws.py cpu --mem 9 --max 280 -- blender -b --factory-startup -t 2 --python flight/paint_layer.py -- in [step=4] [lod=world/cache/lod_new]   -> flight/work/final/paint_<cc>.npz and .png (full | light | difference)"""
import bpy, sys, os, time, numpy as np
from mathutils import Vector
from mathutils.interpolate import poly_3d_calc
os.chdir("{{FOLDER}}"); a = sys.argv[sys.argv.index("--") + 1:]; cc = a[0]; A = dict(x.split("=") for x in a[1:]); step = float(A.get("step", 4)); LOD = A.get("lod", "world/cache/lod"); TAG = "" if LOD == "world/cache/lod" else "_" + os.path.basename(LOD); T0 = time.time(); D = bpy.data
half = np.tan(np.radians(22.5)); gx, gy = np.arange(-490, 490, step), np.arange(90, 1190, step); X, Y = np.meshgrid(gx, gy); ok = (np.abs(X) < Y * half - 3) & (np.hypot(X, Y) < 1190); P = np.column_stack([X[ok], Y[ok]]); out = {}
def used(mt, memo={}):
    """names of the mesh attributes a material reads, node groups included"""
    if mt.name in memo: return memo[mt.name]
    S, todo, seen = set(), [mt.node_tree] if mt.node_tree else [], set()
    while todo:
        t = todo.pop()
        if t.name in seen: continue
        seen.add(t.name)
        for n in t.nodes:
            if n.type == "ATTRIBUTE" and n.attribute_type == "GEOMETRY": S.add(n.attribute_name)
            elif n.type == "VERTEX_COLOR": S.add(n.layer_name)
            elif n.type == "GROUP" and n.node_tree: todo.append(n.node_tree)
    memo[mt.name] = S; return S
for tag, p in (("full", f"countries/{cc}/{cc}.blend"), ("light", f"{LOD}/{cc}.blend")):
    sc = D.scenes.new(tag)
    with D.libraries.load(os.path.abspath(p), link=False) as (s, d): d.collections = [n for n in (cc + "_MAIN", cc + "_FAR") if n in s.collections]
    for c in d.collections: sc.collection.children.link(c)
    for o in sc.collection.all_objects:
        for m in o.modifiers:
            if m.type == "NODES": m.show_viewport = False
        if o.instance_type != "NONE": o.instance_type = "NONE"
    vl = sc.view_layers[0]; vl.update(); dg = vl.depsgraph; down = Vector((0, 0, -1)); R = []
    for x, y in P:
        h, loc, _, f, o, _ = sc.ray_cast(dg, Vector((x, y, 900)), down, distance=1000)
        if not h: R.append(None); continue
        ev = o.evaluated_get(dg); me = ev.data
        if f >= len(me.polygons): R.append(None); continue
        q = me.polygons[f]; mt = me.materials[q.material_index] if q.material_index < len(me.materials) else None; v = {}
        if mt:
            w = None
            for n in used(mt):
                at = me.attributes.get(n)
                if at is None or at.data_type not in {"FLOAT", "FLOAT_COLOR", "BYTE_COLOR", "FLOAT_VECTOR"} or at.domain not in {"POINT", "CORNER"}: continue
                if w is None: M = o.matrix_world; w = poly_3d_calc([M @ me.vertices[i].co for i in q.vertices], loc)
                ix = q.vertices if at.domain == "POINT" else q.loop_indices; e = at.data
                g = [np.atleast_1d(np.array(e[i].value if at.data_type == "FLOAT" else (e[i].vector if at.data_type == "FLOAT_VECTOR" else e[i].color), float))[:3] for i in ix]; v[n] = sum(k * u for k, u in zip(w, g))
        R.append((o.name.split(".")[0], mt.name.split(".")[0] if mt else "-", loc.z, v))
    out[tag] = R; print(tag, "%.0f s" % (time.time() - T0), flush=True)
S, img = {}, np.zeros((3,) + X.shape + (3,), np.float32); I = np.argwhere(ok); bad = np.zeros(len(P))
for i, (f, l) in enumerate(zip(out["full"], out["light"])):
    if not f or not l or f[1] != l[1] or abs(f[2] - l[2]) > 2.5: continue
    for n in f[3]:
        k = (f[0], f[1], n); s = S.setdefault(k, [0, 0, 0., 0]); s[0] += 1
        if n not in l[3]: s[3] += 1; bad[i] = 1; continue
        dv = float(np.abs(f[3][n] - l[3][n]).max()); s[2] += dv; s[1] += dv > .25; bad[i] = max(bad[i], min(dv, 1) if dv > .25 else 0)
ar = step * step; print(f"RESULT {cc}: {len(P) * ar / 1e4:.1f} ha, paint clearly different (> .25) on {bad.astype(bool).mean() * 100:.1f} %")
for k, (n, b, s, mi) in sorted(S.items(), key=lambda t: -(t[1][1] + t[1][3]))[:12]: print("  %-22s %-20s %-14s %7.0f m2, > .25 off on %5.1f %%, missing on %5.1f %%, mean %.3f" % (*k, n * ar, 100 * b / n, 100 * mi / n, s / n))
np.savez_compressed(f"flight/work/final/paint_{cc}{TAG}.npz", P=P, bad=bad, step=step)
