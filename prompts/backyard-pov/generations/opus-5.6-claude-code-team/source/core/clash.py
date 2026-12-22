"""Geometry checks on the ASSEMBLED scene, no GPU. ASM owns this file.
  python tools/q.py cpu -- blender -b -Y --factory-startup --python core/clash.py -- --areas PROPS [--with PROPS=work/PROPS/test.blend]     what floats: objects connected to neither house nor ground
  ... -- --path [--areas LIVING]      what comes closer than 0.30 m to the eye path (slower, evaluates the film every 30 frames)
A run that ends early says NOT TESTED; only 'n objects tested' without that line is a real result. Report: board/check/CLASH.txt or CLASH_PATH.txt"""
import bpy, sys, os, math, time, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "core")); import assemble as A
from mathutils import Vector
t0 = time.time(); LEAVE = {"LAWN"}   # grass is tested against the soil only
PATH = "--path" in A.av; ask = (A.opt("areas") or "").split(","); A.skip = list(A.skip) + [a for a in (["HORIZON", "LIFE"] if PATH else ["HORIZON", "LIFE", "TREES", "BODY", "LAWN", "LIGHT"]) if a not in ask]; sc, cam = A.build(grey=True); vl = bpy.context.view_layer; out = []
def say(t): out.append(t); print(t.encode("ascii", "replace").decode(), flush=True)
own = {}
for c in sc.collection.children:
    for o in c.all_objects: own[o.name_full] = c.name
def area(o): return own.get(o.name_full) or (o.library and os.path.basename(o.library.filepath)[:-6]) or "grey"
for c in sc.collection.children:
    if c.name in LEAVE:
        for o in c.all_objects:
            for m in o.modifiers:
                if m.type == "NODES": m.show_viewport = False
if PATH:
    dirs = [Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))) for b in (-.9, -.35, 0, .35, .9) for a in [i * math.pi / 6 for i in range(12)]]
    hits = {}
    for f in range(1, len(cam) + 1, 30):
        sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); e = Vector(cam[f - 1][:3])
        for d in dirs:
            ok, p, n, i, o, m = sc.ray_cast(dg, e, d, distance=.30)
            if ok and area(o) not in ("BODY", "LIFE") and (not A.opt("areas") or area(o) in A.opt("areas").split(",")):
                k = f"{area(o)}:{o.name}"; r = (p - e).length
                if k not in hits or r < hits[k][0]: hits[k] = (r, f)
    say(f"EYE PATH closer than 0.30 m ({time.time() - t0:.0f}s):"); [say(f"  {k} {r * 100:.0f} cm at f{f}") for k, (r, f) in sorted(hits.items(), key=lambda x: x[1][0])[:30]] if hits else say("  nothing")
else:
    import numpy as np; from mathutils.bvhtree import BVHTree
    sc.frame_set(1); dg = bpy.context.evaluated_depsgraph_get(); anchor = ("SHELL", "EXTERIOR", "grey"); want = [a for a in ask if a] or [a for a in A.AREAS if a not in ("LAWN", "LIGHT", "LIFE", "HORIZON", "BODY", "TREES")]; NEAR = .005
    T = []   # every mesh object in world space: name, area, vertices, box
    for o in [o for o in sc.objects if o.type == "MESH" and not o.hide_render and o.visible_get()]:
        me = o.evaluated_get(dg).data; n = len(me.vertices)
        if not n: continue
        v = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", v); M = np.array(o.evaluated_get(dg).matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; T.append((o, area(o), v, v.min(0), v.max(0)))
    soft = set()   # rug pile, fringe: hair curves, tested by their points
    for o in [o for o in sc.objects if o.type == "CURVES" and not o.hide_render and o.visible_get()]:
        ev = o.evaluated_get(dg); n = len(ev.data.points)
        if n: v = np.empty(n * 3, np.float32); ev.data.points.foreach_get("position", v); M = np.array(ev.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; soft.add(len(T)); T.append((o, area(o), v, v.min(0), v.max(0)))
    lo = np.array([t[3] for t in T]) - NEAR; hi = np.array([t[4] for t in T]) + NEAR; par = list(range(len(T) + 1)); FIX = len(T); bvh = {}; t1 = time.time(); cut = 0
    def root(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    def tree(i):
        if i not in bvh: me = T[i][0].evaluated_get(dg).data; me.calc_loop_triangles(); f = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", f); bvh[i] = BVHTree.FromPolygons(T[i][2].tolist(), f.reshape(-1, 3).tolist(), all_triangles=True)
        return bvh[i]
    for i, (o, ar, v, l, h) in enumerate(T):
        if ar in anchor: par[root(i)] = FIX
        elif l[1] > .05:
            q = v[np.argsort(v[:, 2])[:40]]; g = np.array([A.ground.z(float(x), float(y)) for x, y in q[:, :2]])
            if (q[:, 2] < g + .015).any(): par[root(i)] = FIX   # stands on or in the turf
    def touch(i, j):
        """closest distance between the two surfaces under NEAR, tested with the points of each that lie inside the other one's box"""
        if i in soft and j in soft: return True
        for a, b in ((i, j), (j, i)):
            if b in soft: continue
            v = T[a][2]; m = ((v >= lo[b]) & (v <= hi[b])).all(1); q = v[m]
            if len(q) > 400: q = q[np.linspace(0, len(q) - 1, 400).astype(int)]
            if len(q) and any(tree(b).find_nearest(Vector(p), NEAR)[0] is not None for p in q.tolist()): return True
        return False if i in soft or j in soft else bool(tree(i).overlap(tree(j)))
    pairs = []
    for i in range(len(T)):
        if T[i][1] in anchor: continue
        for j in np.nonzero(((lo <= hi[i]) & (hi >= lo[i])).all(1))[0].tolist():
            if j != i and (T[j][1] in anchor or j > i): pairs.append((len(T[i][2]) + len(T[j][2]), i, j))
    for _, i, j in sorted(pairs):   # cheap pairs first; most are already connected when their turn comes
        if root(i) == root(j): continue
        if time.time() - t1 > 200: cut += 1; continue
        if touch(i, j): par[root(i)] = root(j) if root(j) == FIX or root(i) != FIX else par[root(i)]; par[root(j)] = root(i) if root(i) != root(j) else par[root(j)]
    isl = collections.defaultdict(list)
    for i, t in enumerate(T):
        if t[1] in want and root(i) != root(FIX): isl[root(i)].append(i)
    say(f"FLOATING: {len(isl)} groups connected to neither house nor ground ({sum(t[1] in want for t in T)} objects of {' '.join(want)} tested, {len(pairs)} close pairs):")
    if cut: say(f"  !! NOT TESTED, ran out of time: {cut} pairs. This is NOT a clean result, run again with --areas for one area")
    for g in sorted(isl.values(), key=lambda g: min(T[i][3][2] for i in g))[:60]:
        i = min(g, key=lambda i: T[i][3][2]); v = T[i][2][T[i][2][:, 2].argmin()]; say(f"  {T[i][1]}:{T[i][0].name} ({len(g)} objects) lowest point {v[0]:.2f},{v[1]:.2f},{v[2]:.3f}" + (f", {(v[2] - A.ground.z(float(v[0]), float(v[1]))) * 100:.1f} cm above the soil" if v[1] > 3.6 else ""))
os.makedirs(os.path.join(ROOT, "board", "check"), exist_ok=True); open(os.path.join(ROOT, "board", "check", "CLASH_PATH.txt" if PATH else "CLASH.txt"), "w", encoding="utf-8").write(time.strftime("%H:%M\n") + "\n".join(out)); say(f"({time.time() - t0:.0f}s)"); sys.stdout.flush(); os._exit(0)
