"""blender -b --factory-startup --python test_crowds.py -- check | shots=a,b spp=32 res=960x540  : the crowd modules, linked the way a country file links them."""
import bpy, sys, os, math, time
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [os.path.join(ROOT, "lib"), os.path.join(ROOT, "shared")]
import wscommon as ws, people as pp
A = sys.argv[sys.argv.index("--") + 1:]; a = dict(x.split("=", 1) for x in A if "=" in x); sc = ws.fresh() or bpy.context.scene; ws.low_priority(); sc = bpy.context.scene
def ev(o, f):
    sc.frame_set(f); d = bpy.context.evaluated_depsgraph_get(); r = []
    for i in d.object_instances:
        if i.object.type == "MESH" and len(i.object.data.polygons): r.append((i.object.name, len(i.object.data.vertices), len(i.object.data.polygons), [round(v, 2) for v in i.matrix_world.translation], [round(sum(c[k] for c in i.object.bound_box) / 8, 2) for k in range(3)], [x.name for x in i.object.data.attributes]))
    return r
if "check" in A:
    M = pp.modules(); t = time.time(); bad = []
    for n, m in M.items():
        k = "ke" if "ke" in m["kinds"] else list(m["kinds"])[0]
        for v in range(m["kinds"][k]["variants"]):
            obs = [pp.group(n, (10, 20, 1), 30, kind=k, lod=l, v=v) for l in (1, 2)]; T = time.time(); r = ev(None, 100); r2 = ev(None, 117)
            print(n, k, v, [(q[0], q[1], q[2], q[3]) for q in r], "moves" if any(p[4] != q[4] for p, q in zip(r, r2)) else "STILL?", f"{(time.time() - T) / 2:.2f} s a frame", sorted(set(r[0][5]))[:20] if v == 0 else "", flush=True)
            if len(r) != 2 or any(p[1:3] != q[1:3] for p, q in zip(r, r2)): bad.append((n, k, v))
            [bpy.data.objects.remove(o) for o in obs]
    hill = lambda x, y: .15 * x + .8 * math.sin(y * .3); f = pp.group("market", (5, 5, hill(5, 5)), 40, kind="in", lod=1, fit=hill); g = pp.march([(0, 0, 0), (60, 10, 2), (90, 60, 3)], kind="in", n=24); print("fit and march", [(q[0], q[1], q[3], q[4]) for q in ev(None, 900)]); print("BAD", bad, round(time.time() - t, 1), "s")
VIEW = dict(market=(5, -15, 9), queue=(9, -14, 5), match=(-34, -30, 17), stadium=(-60, -70, 40), cricket=(-40, -36, 20), baseball=(-32, -52, 24), beach=(-14, -20, 10), field=(-13, -14, 7), audience=(6, 11, 5), tribune=(4, 9, 4), street=(5, -25, 6), plaza=(-11, -13, 8), cafe=(-9, -11, 5), dance=(-7, -10, 6))
if a.get("shots"):
    sc.render.engine = "CYCLES"; ws.gpu(sc, int(a.get("spp", 32)), tuple(int(v) for v in a.get("res", "960x540").split("x"))); ws.look(sc, az=float(a.get("az", 235)), el=24, sun=4.5, sky=.1, clouds=False)
    if a.get("dev") == "cpu": sc.cycles.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = 8; bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "NONE"
    me = bpy.data.meshes.new("g"); me.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new("g", me); sc.collection.objects.link(g); m = bpy.data.materials.new("g"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.2, .16, .10, 1); m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .95; me.materials.append(m)
    for s in a["shots"].split(","):
        q = s.split(":"); n, k, v, l = q + ["0", "1"][len(q) - 2:]; o = pp.group(n, (0, 0, 0), 0, kind=k, lod=int(l), v=int(v)); p = VIEW[n]; z = float(a.get("near", 1)); c = ws.camera("S", tuple(q * z for q in p), (0, 0 if n not in ("queue", "tribune", "audience") else -3, 1. if n != "tribune" else .5), float(a.get("lens", 28))); sc.camera = c; sc.frame_set(int(a.get("frame", 300)))
        sc.render.filepath = os.path.join(ROOT, "flight", "work", "pv2", f"m_{n}_{k}_{v}_L{l}.png"); t = time.time(); bpy.ops.render.render(write_still=True); print("SHOT", s, round(time.time() - t, 1), flush=True); bpy.data.objects.remove(o); bpy.data.objects.remove(c)
if "speed" in A:                                            # what a frame costs when a country uses many of them, and proof that every module moves
    import numpy as np
    M = pp.modules(); L = int(a.get("lod", 2)); obs = []; i = 0; k = a.get("kind", "in")
    for n, m in M.items():
        if k in m["kinds"]: pts = [(i * 100 + 30 * j, 0, 0) for j in range(9)]; obs.append(pp.groups(n, pts, [0] * 9, kind=k, lod=L)); i += 1
    d = bpy.context.evaluated_depsgraph_get(); sc.frame_set(1); P = {}; T = []
    for f in (50, 51, 52, 57, 58):
        t = time.time(); sc.frame_set(f); d = bpy.context.evaluated_depsgraph_get(); T.append(time.time() - t); seen = {}
        for q in d.object_instances:
            if q.object.type == "MESH" and len(q.object.data.polygons) and q.object.name not in seen: v = np.empty(len(q.object.data.vertices) * 3, np.float32); q.object.data.vertices.foreach_get("co", v); seen[q.object.name] = v
        if f == 50: P = seen
    mv = {n: float(np.abs(seen[n] - P[n]).max()) for n in P}; print("SPEED", k, "L", L, len(P), "unique meshes", sum(len(v) for v in P.values()) // 3, "verts, s per frame", [round(x, 2) for x in T], "least motion in 8 frames (m)", min(mv.items(), key=lambda q: q[1]), "INSTANCES", sum(1 for _ in d.object_instances))
