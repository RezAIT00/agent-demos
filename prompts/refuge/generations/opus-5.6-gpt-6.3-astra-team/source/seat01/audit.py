"""SEAT 01 audit of the master.  Run all parts at once:  python seat01/audit.py  (starts 6 Blender processes on the CPU, writes out/audit.md)
One part:  blender -b --factory-startup --enable-autoexec master.blend --python audit.py -- <part> [f0 f1]     parts: clear pops hits time"""
import sys, os, re, json, time, subprocess, math
ROOT = r"{{FOLDER}}"; HERE = ROOT + "/seat01"; TMP = HERE + "/tests/audit"
BLENDER = r"{{BLENDER}}"
BUDGET = {"ROBOT": 500e3, "CAVITY": 450e3, "BIRDS": 650e3, "GROWTH": 950e3, "WORLD": 600e3, "DROP": 60e3}   # birds 450k + nest 200k, trees 700k + moss 250k
try:
    import bpy
    IN_BLENDER = bpy.app.background
except ImportError:
    IN_BLENDER = False

if IN_BLENDER:
    import numpy as np
    from mathutils import Vector, Matrix
    from mathutils.bvhtree import BVHTree
    sys.path.insert(0, HERE); sys.path.insert(0, ROOT + "/common")
    S = bpy.context.scene; CAM = bpy.data.objects["CAM_main"]
    owner = {o.name: c.name for c in S.collection.children for o in c.all_objects}
    base = lambda n: re.sub(r"(\.\d{3,})+$", "", n)

    def dgraph(f):
        S.frame_set(f); return bpy.context.evaluated_depsgraph_get()

    def solids(dg):
        """(root object name, evaluated object, matrix) of everything a render shows, mist cards left out"""
        for i in dg.object_instances:
            o = i.object; root = i.parent if i.is_instance and i.parent else o
            if o.type not in {"MESH", "CURVE", "CURVES"} or not i.show_self or root.name.startswith("MIST_"): continue
            if root.hide_render or (o.type == "MESH" and not len(o.data.polygons)): continue
            yield root.name, o, i.matrix_world.copy(), i.is_instance

    def part_clear(f0, f1):
        rows = {}; block = []; P = {}
        for f in range(f0, f1 + 1, 2):
            S.frame_set(f); P[f] = np.array(CAM.matrix_world.translation)
        fr = sorted(P); chunks = [fr[i:i + 18] for i in range(0, len(fr), 18)]
        for ch in chunks:
            dg = dgraph(ch[len(ch) // 2]); trees = {}
            pts = np.array([P[f] for f in ch]); reach = 0.35; mid = Vector(pts.mean(0)); rad = float(np.linalg.norm(pts - pts.mean(0), axis=1).max()) + 1.2
            for name, o, M, inst in solids(dg):
                if o.type != "MESH": continue
                if inst and (M.translation - mid).length > rad: continue      # small instanced things far from the camera
                A = np.array(M); bb = np.array(o.bound_box) @ A[:3, :3].T + A[:3, 3]; lo, hi = bb.min(0) - reach, bb.max(0) + reach
                near = [k for k in range(len(ch)) if (pts[k] >= lo).all() and (pts[k] <= hi).all()]
                if not near or len(o.data.polygons) > 600000: continue
                k0 = o.data.as_pointer()
                if k0 not in trees:
                    me = o.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co)
                    trees[k0] = BVHTree.FromPolygons(co.reshape(-1, 3).tolist(), [tuple(p.vertices) for p in me.polygons])
                inv = M.inverted_safe()
                for k in near:
                    h = trees[k0].find_nearest(inv @ Vector(pts[k]))
                    if h[0] is None: continue
                    d = ((M @ h[0]) - Vector(pts[k])).length
                    if d < 0.35 and d < rows.get((name, ch[0]), (9, 0))[0]: rows[name, ch[0]] = (d, ch[k])
        out = sorted((d, f, n, owner.get(n, "?")) for (n, _), (d, f) in rows.items())
        # is the subject hidden behind something?
        import refuge_common as rc
        block = []
        for f, nm, p in [(1, "bolt", rc.BOLT_TIP), (15, "drop", rc.BOLT_TIP), (28, "drop", (-.17, -.02, .90)), (32, "impact", rc.IMPACT), (60, "impact", rc.IMPACT), (100, "impact", rc.IMPACT), (181, "lens", (-.55, -.08, 1.72)), (181, "REFUGE", (-1.08, -.355, 1.26)),
                         (230, "sapling", (.38, .02, .70)), (380, "lens", (-.55, -.08, 1.72)), (380, "REFUGE", (-1.08, -.355, 1.26)), (380, "nest", (0, -.09, .69)), (430, "nest", (0, -.09, .69)), (460, "nest", (0, -.09, .69)), (505, "bird A", (-.06, -.06, .77)), (600, "bird A", (-.06, -.06, .77)),
                         (600, "bird B", (.07, 0, .77)), (703, "lamp", rc.AMBER_POS), (712, "lamp", rc.AMBER_POS), (720, "lamp", rc.AMBER_POS)]:
            if not f0 <= f <= f1: continue
            dg = dgraph(f); o0 = CAM.matrix_world.translation.copy(); v = Vector(p) - o0; L = v.length; v.normalize(); o1 = o0; skip = 0
            while skip < 8:
                hit, loc, nor, idx, ob, mx = S.ray_cast(dg, o1, v, distance=max(0.001, L - (o1 - o0).length))
                if hit and (ob.name.startswith("MIST_") or ob.hide_render): o1 = loc + v * 1e-4; skip += 1; continue
                break
            if hit: block.append((f, nm, ob.name, round(L - (loc - o0).length, 3)))
        return {"near": out[:60], "blocked": block}

    def unhidden(dg, name, pts, most=1500):
        """indices of the vertices the camera can see; the object itself, mist cards and things not rendered do not block"""
        cam = CAM.matrix_world.translation.copy(); out = []
        for i in range(0, len(pts), max(1, len(pts) // most)):
            p = Vector([float(x) for x in pts[i]]); d = p - cam; far = d.length - 2e-4; d.normalize(); at = 0.0; free = True
            for _ in range(40):
                if far - at <= 0: break
                hit, loc, nn, ix, ob, mw = S.ray_cast(dg, cam + d * at, d, distance=far - at)
                if not hit: break
                if ob.name != name and not ob.name.startswith("MIST_") and not ob.hide_render: free = False; break
                at = (loc - cam).length + 1e-5
            if free: out.append(i)
        return out

    def part_pops(f0, f1):
        from bpy_extras.object_utils import world_to_camera_view
        J = json.load(open(HERE + "/out/camera.json")); k = J["lens"] / J["sensor_width"]
        prev = {}; hist = {}; inst = {}; big = False
        for f in range(max(1, f0 - 2), min(720, f1 + 2) + 1):
            dg = dgraph(f); V = np.linalg.inv(np.array(CAM.matrix_world)); cnt = {}; seen = set()
            count_inst = not big or f % 6 == 0
            if count_inst:
                for i in dg.object_instances:
                    if i.is_instance and i.parent: cnt[i.parent.name] = cnt.get(i.parent.name, 0) + 1
                big = sum(cnt.values()) > 20000
                for n, c in cnt.items(): inst.setdefault(n, {})[f] = c
            for o in S.objects:
                if o.type not in {"MESH", "CURVE", "CURVES"} or o.name.startswith("MIST_"): continue
                e = o.evaluated_get(dg)
                vis = not e.hide_render and (o.type != "MESH" or (e.data is not None and len(e.data.polygons) > 0))
                bb = np.array(e.bound_box) @ np.array(e.matrix_world)[:3, :3].T + np.array(e.matrix_world)[:3, 3]
                q = bb @ V[:3, :3].T + V[:3, 3]; z = -q[:, 2]
                size = float(np.linalg.norm(bb[6] - bb[0]))
                if (z < 0.02).all() or size > 25: continue
                z = np.maximum(z, 0.05); sx = 1920 * (.5 + k * q[:, 0] / z); sy = 1080 * (.5 - k * q[:, 1] / z * 16 / 9)
                on = sx.max() > 0 and sx.min() < 1920 and sy.max() > 0 and sy.min() < 1080
                nv = len(e.data.vertices) if o.type == "MESH" and e.data else 0
                hist.setdefault(o.name, {})[f] = (vis and size > 1e-6, on, float(max(np.ptp(sx), np.ptp(sy))), bb, float(z.min()), nv)
        ev = []
        for n, h in hist.items():
            for f in range(f0, f1 + 1):
                if f not in h or f - 1 not in h: continue
                a, b = h[f - 1], h[f]
                if a[0] != b[0] and (b if b[0] else a)[1]:
                    px = (b if b[0] else a)[2]
                    if px > 3: ev.append((f, n, "appears" if b[0] else "vanishes", round(px)))
                    continue
                if not (a[0] and b[0] and b[1]) or f + 1 not in h or f - 2 not in h: continue
                scale = 1920 * k / b[4]; d = lambda p, q: float(np.abs(h[p][3] - h[q][3]).max()) * scale
                now, before, after = d(f, f - 1), d(f - 1, f - 2), d(f + 1, f)
                if now > 12 and now > 4 * max(before, after, 1.0): ev.append((f, n, "bounds jump", round(now)))
        # bounding boxes of generated meshes can be stale on the first frame: measure the real vertices for everything that pops
        real = []
        by = {}
        for x in ev:
            if x[2] in ("appears", "vanishes"): by.setdefault(x[0] if x[2] == "appears" else x[0] - 1, []).append(x)
            else: real.append(x)
        for f, xs in sorted(by.items()):
            dg = dgraph(f); V = np.linalg.inv(np.array(CAM.matrix_world))
            for (fe, n, w, px) in xs:
                e = S.objects[n].evaluated_get(dg); me = e.data
                if S.objects[n].type == "MESH":
                    if not len(me.vertices): continue
                    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); M = np.array(e.matrix_world); q = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
                    if px > 12: q = q[unhidden(dg, n, q)]           # size as the camera sees it: what sank below a surface does not count
                    if not len(q): continue
                    q = q @ V[:3, :3].T + V[:3, 3]; z = np.maximum(-q[:, 2], .05); px = max(np.ptp(1920 * k * q[:, 0] / z), np.ptp(1920 * k * q[:, 1] / z))
                if px > 3: real.append((fe, n, w, round(float(px))))
        ev = real
        for n, c in inst.items():
            fs = sorted(c)
            for p, q in zip(fs, fs[1:]):
                if q < f0 or q > f1: continue
                dn = c[q] - c[p]
                if q - p <= 6 and abs(dn) > max(8, 0.12 * max(c[q], c[p])) * (q - p) ** .5: ev.append((q, n, "instances %d -> %d in %d frames" % (c[p], c[q], q - p), abs(dn)))
        return {"events": sorted(ev)}

    def part_hits(f0, f1):
        def group(names):
            return [o for o in S.objects if o.type == "MESH" and names(o)]
        coll = lambda o: owner.get(o.name, "")
        birds = bpy.data.collections.get("BIRDS"); B = {o.name for o in birds.all_objects} if birds else set()

        def rig(o, r):
            p = o
            while p:
                if p.name.startswith(r): return True
                p = p.parent
            return any(m.type == "ARMATURE" and m.object and m.object.name.startswith(r) for m in o.modifiers)
        G = {"bird A": group(lambda o: o.name in B and rig(o, "BIRD_A")), "bird B": group(lambda o: o.name in B and rig(o, "BIRD_B")),
             "nest": group(lambda o: base(o.name).startswith("NEST")), "tuft": group(lambda o: base(o.name).startswith("TUFT")),
             "hoses": group(lambda o: base(o.name) in ("HOSE_main", "HOSE_orange", "CABLE_black")), "lamp": group(lambda o: base(o.name).startswith("AMBER_lamp")),
             "cavity": group(lambda o: coll(o) == "CAVITY" and base(o.name) not in ("HOSE_main", "HOSE_orange", "CABLE_black") and not base(o.name).startswith("AMBER_lamp")),
             "robot": group(lambda o: coll(o) == "ROBOT"), "hero birch": group(lambda o: base(o.name).startswith("BIRCH_hero")), "ground": group(lambda o: coll(o) == "WORLD" and base(o.name).startswith(("SOIL", "GROUND_near")))}
        PAIRS = [("bird A", "bird B"), ("bird A", "nest"), ("bird B", "nest"), ("bird A", "hoses"), ("bird B", "hoses"), ("bird A", "lamp"), ("bird B", "lamp"), ("bird A", "cavity"), ("bird B", "cavity"), ("bird A", "robot"), ("bird B", "robot"),
                 ("bird B", "hero birch"), ("bird A", "hero birch"), ("nest", "hoses"), ("nest", "cavity"), ("nest", "lamp"), ("nest", "robot"), ("hoses", "cavity"), ("hoses", "robot"), ("robot", "cavity")]
        out = []
        for f in (495, 505, 563, 570, 600, 622, 650, 690, 715):
            if not f0 <= f <= f1: continue
            dg = dgraph(f); T = {}
            box = [Vector((-.45, -.35, .45)), Vector((.45, .32, 1.15))]
            for g, obs in G.items():
                vs, ps, tag, n = [], [], [], 0
                for o in obs:
                    e = o.evaluated_get(dg); me = e.data
                    if e.hide_render or not me or not len(me.polygons): continue
                    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); A = np.array(e.matrix_world); co = co.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
                    inside = ((co > np.array(box[0])) & (co < np.array(box[1]))).all(1)
                    if not inside.any(): continue
                    P = [tuple(v + n for v in p.vertices) for p in me.polygons if inside[p.vertices[0]]]
                    vs.append(co); ps += P; tag += [o.name] * len(P); n += len(co)
                if ps: co = np.concatenate(vs); T[g] = (BVHTree.FromPolygons(co.tolist(), ps), co, ps, tag)
            for a, b in PAIRS:
                if a not in T or b not in T or (f not in (505, 600) and not a.startswith("bird")): continue
                ov = T[a][0].overlap(T[b][0])
                if not ov: continue
                who = {}
                for i, j in ov: who[T[a][3][i], T[b][3][j]] = who.get((T[a][3][i], T[b][3][j]), 0) + 1
                deep = 0.0; c = np.mean([T[a][1][T[a][2][i][0]] for i, _ in ov[:4000]], 0)
                for i in {i for i, _ in ov[:6000]}:
                    for v in T[a][2][i]:
                        p = Vector(T[a][1][v]); loc, nor, _, d = T[b][0].find_nearest(p)
                        if loc and (p - loc).dot(nor) < 0: deep = max(deep, d)
                out.append((f, a, b, len(ov), round(deep * 1000, 1), [round(float(x), 3) for x in c], sorted(who.items(), key=lambda x: -x[1])[:3]))
        near = []                                                    # flights: how close to the lens, how large in frame
        J = json.load(open(HERE + "/out/camera.json")); k = J["lens"] / J["sensor_width"]
        for f in range(485, 721, 1 if True else 2):
            if f > 580 and f % 10: continue
            dg = dgraph(f); V = np.linalg.inv(np.array(CAM.matrix_world))
            for g in ("bird A", "bird B"):
                c = []
                for o in G[g]:
                    e = o.evaluated_get(dg); me = e.data
                    if e.hide_render or not me or not len(me.vertices): continue
                    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); c.append(co.reshape(-1, 3) @ np.array(e.matrix_world)[:3, :3].T + np.array(e.matrix_world)[:3, 3])
                if not c: continue
                q = np.concatenate(c) @ V[:3, :3].T + V[:3, 3]; d = float(np.linalg.norm(q, axis=1).min()); q = q[q[:, 2] < -0.02]
                if not len(q): continue
                x = np.clip(.5 + k * q[:, 0] / -q[:, 2], -.5, 1.5); y = np.clip(.5 - k * q[:, 1] / -q[:, 2] * 16 / 9, -.5, 1.5)
                near.append((f, g, round(d, 3), [round(float(v), 2) for v in (x.min(), x.max(), y.min(), y.max())]))
        return {"hits": out, "near": near}

    def part_time(f0, f1):
        import assemble as A
        fr = (3, 32, 45, 85, 150, 181, 230, 300, 303, 310, 345, 380, 381, 430, 500, 566, 600, 622, 650, 701)
        full = [];
        for f in fr:
            t = time.time(); dgraph(f); full.append((round(time.time() - t, 3), f))
        L = bpy.context.view_layer.layer_collection.children; per = {}
        for l in L: l.exclude = True
        for l in L:
            l.exclude = False; dgraph(2); r = []
            for f in fr:
                t = time.time(); dgraph(f); r.append((round(time.time() - t, 3), f))
            per[l.name] = (round(sum(x for x, _ in r) / len(r), 3), max(r)); l.exclude = True
        for l in L: l.exclude = False
        st = A.stats(S, (45, 181, 230, 305, 380, 600)); im = A.image_mb()
        uniq = {}
        for tab in st.values():
            for c, (u, n, t) in tab.items(): w = uniq.setdefault(c, [0, 0, 0]); uniq[c] = [max(w[0], u), max(w[1], n), max(w[2], t)]
        return {"full": [round(sum(x for x, _ in full) / len(full), 3), max(full)], "per": per, "geo": uniq, "images": im[:15], "images_mb": sum(r[0] for r in im), "too_early": A.too_early(S), "drivers": A.missing_drivers(S)[1]}

    a = sys.argv[sys.argv.index("--") + 1:]; t0 = time.time()
    f0, f1 = (int(a[1]), int(a[2])) if len(a) > 2 else (1, 720)
    r = {"clear": part_clear, "pops": part_pops, "hits": part_hits, "time": part_time}[a[0]](f0, f1); r["seconds"] = round(time.time() - t0, 1)
    json.dump(r, open(TMP + "/%s_%d.json" % (a[0], f0), "w"), default=str); print("AUDIT", a[0], f0, f1, r["seconds"], "s", flush=True)

elif __name__ == "__main__":
    os.makedirs(TMP, exist_ok=True); [os.remove(TMP + "/" + x) for x in os.listdir(TMP)]
    t0 = time.time(); master = sys.argv[1] if len(sys.argv) > 1 else ROOT + "/master/master.blend"
    jobs = [("clear", 1, 360), ("clear", 361, 720), ("pops", 1, 240), ("pops", 241, 480), ("pops", 481, 720), ("hits", 1, 720)]
    A0, A1 = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1, 720)           # audit.py <master> f0 f1: only that range
    if (A0, A1) != (1, 720):
        n = max(1, min(4, (A1 - A0 + 1) // 50)); cut = [A0 + (A1 - A0 + 1) * i // n for i in range(n + 1)]
        jobs = [("clear", A0, A1)] + [("pops", cut[i], cut[i + 1] - 1) for i in range(n)] + ([("hits", A0, A1)] if A1 > 485 else [])
    run = lambda j: subprocess.Popen([BLENDER, "-b", "--factory-startup", "-noaudio", "--enable-autoexec", "-t", "4", master, "--python", os.path.abspath(__file__), "--", j[0], str(j[1]), str(j[2])],
                                     stdout=open(TMP + "/%s_%d.log" % j[:2], "w"), stderr=subprocess.STDOUT, creationflags=0x4000)
    P = [run(j) for j in jobs]
    for p in P:
        try: p.wait(timeout=max(5, 240 - (time.time() - t0)))
        except subprocess.TimeoutExpired: p.kill()
    p = run(("time", 1, 720)); p.wait(timeout=200)          # alone, so that the timing means something
    R = {}
    for fn in sorted(os.listdir(TMP)):
        if fn.endswith(".json"): R.setdefault(fn.split("_")[0], []).append(json.load(open(TMP + "/" + fn)))
    L = ["# Audit %s of %s (%.0f s)" % (time.strftime("%H:%M"), master, time.time() - t0)]
    for j in jobs + [("time", 1, 720)]:
        if not os.path.exists(TMP + "/%s_%d.json" % j[:2]): L.append("- PART FAILED: %s, see tests/audit/%s_%d.log" % (j, j[0], j[1]))
    if "clear" in R:
        best = {}
        for d, f, n, c in sorted(x for r in R["clear"] for x in r["near"]): best.setdefault(n, (d, f, n, c))
        L += ["", "## Camera clearance (nearest surface, under 35 cm)"] + ["- %.3f m f%d %s (%s)" % x for x in sorted(best.values())[:16]]
        L += ["", "## Subject hidden behind something"] + ["- f%d %s behind %s, %s m in front" % tuple(x) for r in R["clear"] for x in r["blocked"] if x[3] > 0.02]
    ev = [e for r in R.get("pops", []) for e in r["events"]]; L += ["", "## Jumps between neighbouring frames (%d)" % len(ev)]
    g = {}
    for f, n, w, px in ev:
        key = (re.sub(r"[\d_.]+[a-z]?$", "", n), w.split(" ")[0]); g.setdefault(key, []).append((f, n, w, px))
    for (n, w), v in sorted(g.items(), key=lambda x: -max(y[3] for y in x[1])):
        L.append("- %s %s: %d times; worst %s" % (n, w, len(v), "; ".join("f%d %s %s (%s)" % tuple(x) for x in sorted(v, key=lambda y: -y[3])[:4])))
    if "hits" in R: L += ["", "## Interpenetration (faces crossing, depth mm)"] + ["- f%d %s x %s: %d faces, %.1f mm at %s %s" % tuple(x) for x in R["hits"][0]["hits"]]
    if "hits" in R:
        N = R["hits"][0]["near"]; L += ["", "## Birds: distance to the lens, and box in frame (x0 x1 y0 y1)"]
        for g in ("bird A", "bird B"):
            v = [x for x in N if x[1] == g]
            if v: L.append("- %s nearest %.3f m at f%d. " % (g, *min((x[2], x[0]) for x in v)) + "; ".join("f%d %.2fm %s" % (x[0], x[2], x[3]) for x in v if x[0] in (491, 495, 499, 503, 505, 558, 559, 560, 561, 562, 564, 567, 570, 580, 640, 690, 720)))
            v = [x[0] for x in v if x[0] > 580 and (x[3][0] < 0.02 or x[3][1] > .98 or x[3][2] < .02)]
            if v: L.append("- %s touches the frame edge at %s" % (g, v))
    if "time" in R:
        T = R["time"][0]; L += ["", "## Evaluation time", "- all: average %s s, worst %s" % tuple(T["full"])] + ["- %s: average %s s, worst %s" % (k, *v) for k, v in T["per"].items()]
        L += ["", "## Budgets", "| collection | unique tris (worst frame) | budget | instances | render tris |", "|---|---|---|---|---|"]
        for c, (u, n, t) in sorted(T["geo"].items()): L.append("| %s | %d%s | %s | %d | %d |" % (c, u, " OVER" if u > BUDGET.get(c, 9e9) else "", int(BUDGET[c]) if c in BUDGET else "-", n, t))
        tot = [sum(v[i] for v in T["geo"].values()) for i in range(3)]; L.append("| TOTAL | %d | 3210000 | %d%s | %d |" % (tot[0], tot[1], " OVER 250k" if tot[1] > 250000 else "", tot[2]))
        L += ["", "- images %.0f MB: %s" % (T["images_mb"], [(x[1], round(x[0])) for x in T["images"][:8]]), "- too early: %s" % T["too_early"], "- bad drivers: %s" % T["drivers"][:10]]
    open(HERE + "/out/audit%s.md" % ("" if (A0, A1) == (1, 720) else "_%d_%d" % (A0, A1)), "w", encoding="utf-8").write("\n".join(L) + "\n"); print("\n".join(L))
