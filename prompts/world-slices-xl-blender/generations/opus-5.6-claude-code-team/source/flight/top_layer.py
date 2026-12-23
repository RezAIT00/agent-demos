"""What lies on top, seen straight from above: the full country against the light copy (world/cache/lod). Finds flat things (lawns, roads, fields) that the thinned ground of the light copy covers. Reads only, processor only.
python tools/ws.py cpu --mem 9 --max 280 -- blender -b --factory-startup -t 2 --python flight/top_layer.py -- in [step=3]    -> prints pairs of materials with their area, flight/work/final/top_<cc>.npz"""
import bpy, sys, os, time, numpy as np
from mathutils import Vector
os.chdir("{{FOLDER}}"); a = sys.argv[sys.argv.index("--") + 1:]; cc = a[0]; A = dict(x.split("=") for x in a[1:]); step = float(A.get("step", 3)); T0 = time.time(); D = bpy.data
half = np.tan(np.radians(22.5)); X, Y = np.meshgrid(np.arange(-490, 490, step), np.arange(90, 1190, step)); ok = (np.abs(X) < Y * half - 3) & (np.hypot(X, Y) < 1190); P = np.column_stack([X[ok], Y[ok]]); out = {}
for tag, p in (("full", f"countries/{cc}/{cc}.blend"), ("light", f"world/cache/lod/{cc}.blend")):
    sc = D.scenes.new(tag); bpy.context.window.scene = sc if bpy.context.window else sc
    with D.libraries.load(os.path.abspath(p), link=False) as (s, d): d.collections = [n for n in (cc + "_MAIN", cc + "_FAR") if n in s.collections]
    for c in d.collections: sc.collection.children.link(c)
    n = 0
    for o in sc.collection.all_objects:
        for m in o.modifiers:
            if m.type == "NODES": m.show_viewport = False
        if o.instance_type != "NONE": o.instance_type = "NONE"
        n += o.type == "MESH"
    vl = sc.view_layers[0]; vl.update(); dg = vl.depsgraph; dg.update(); z = np.full(len(P), np.nan); nm = np.empty(len(P), object); ob = np.empty(len(P), object); down = Vector((0, 0, -1))
    for i, (x, y) in enumerate(P):
        h, loc, _, f, o, _ = sc.ray_cast(dg, Vector((x, y, 900)), down, distance=1000)
        if h:
            z[i] = loc.z; me = o.evaluated_get(dg).data; k = me.polygons[f].material_index if f < len(me.polygons) else 0; mt = me.materials[k] if k < len(me.materials) else None; nm[i] = mt.name.split(".")[0] if mt else "-"; ob[i] = o.name.split(".")[0]
    out[tag] = (z, nm, ob); print(tag, n, "meshes", "%.0f s" % (time.time() - T0), flush=True)
(z0, m0, o0), (z1, m1, o1) = out["full"], out["light"]; same = np.array([a == b for a, b in zip(m0, m1)]); near = np.abs(z0 - z1) < 2.5; bad = ~same & near; ar = step * step
print(f"RESULT {cc}: land measured {len(P) * ar / 1e4:.1f} ha, other surface on top {100 * bad.mean():.1f} % ({bad.sum() * ar / 1e4:.2f} ha)")
Q = {}
for i in np.flatnonzero(bad): Q.setdefault((f"{o0[i]}:{m0[i]}", f"{o1[i]}:{m1[i]}"), []).append(z0[i] - z1[i])
for (a_, b_), v in sorted(Q.items(), key=lambda t: -len(t[1]))[:14]: t = (np.array([f"{o}:{m}" for o, m in zip(o0, m0)]) == a_).sum(); print("  %7.0f m2 of %7.0f  %s  -> covered by  %s   height full minus light %.2f m" % (len(v) * ar, t * ar, a_, b_, np.median(v)))
np.savez_compressed(f"flight/work/final/top_{cc}.npz", P=P, z0=z0, z1=z1, bad=bad, m0=m0.astype(str), m1=m1.astype(str), o0=o0.astype(str), o1=o1.astype(str))
