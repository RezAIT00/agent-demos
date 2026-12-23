"""what hangs out over the void: blender -b cc.blend --python overhang.py -- cc [frame ...]
lists every object or instance group of MAIN, FAR, NEAR whose vertices lie outside the wedge (side > .6 m past a radial face, or r > 1201), with the reach and the place"""
import bpy, sys, numpy as np, math, collections, time
a = sys.argv[sys.argv.index("--")+1:]; cc = a[0]; fr = [int(q) for q in a[1:]] or [1]; H = math.radians(22.5); sc = bpy.context.scene; t0 = time.time()
for c in bpy.data.collections:
    if c.library is None and c.name.startswith(cc + "_"): c.hide_viewport = c.hide_render = False
cache = {}
def pts(o):
    k = o.data.as_pointer()
    if k not in cache:
        me = o.data; n = len(me.vertices); q = np.empty(n*3, np.float32); me.vertices.foreach_get("co", q); cache[k] = q.reshape(-1, 3)[::max(1, n//20000)]
    return cache[k]
for f in fr:
    sc.frame_set(f); cache.clear(); dg = bpy.context.evaluated_depsgraph_get(); R = {}
    for i in dg.object_instances:
        o = i.object
        if o.type != "MESH" or not len(o.data.vertices): continue
        M = np.array(i.matrix_world); c = M[:3, 3]; ext = max(o.dimensions)*1.5 + 1; r = math.hypot(c[0], c[1])
        if i.is_instance and c[1]*math.sin(H) - abs(c[0])*math.cos(H) > ext and r + ext < 1200: continue
        p = pts(o); w = p @ M[:3, :3].T + c; sd = w[:, 1]*math.sin(H) - np.abs(w[:, 0])*math.cos(H); rr = np.hypot(w[:, 0], w[:, 1]); out = np.maximum(-sd - .6, rr - 1201)
        k = int(np.argmax(out))
        if out[k] <= 0: continue
        nm = (i.parent.original.name + " > " if i.is_instance and i.parent else "") + o.name; e = R.setdefault(nm.split(" > ")[0], [0, 0, None, set()]); e[0] += 1; e[3].add(o.name)
        if out[k] > e[1]: e[1] = float(out[k]); e[2] = [round(float(v)) for v in w[k]]
    print(f"OVERHANG {cc} f{f}: {len(R)} objects, {time.time()-t0:.0f}s")
    for nm, e in sorted(R.items(), key=lambda q: -q[1][1])[:45]: print(f"  {e[1]:7.1f} m  x{e[0]:<4d} {nm}  at {e[2]}  {sorted(e[3])[:2]}")
