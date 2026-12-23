"""SEAT 01: both birds on every frame against nest, hoses, cavity, robot, birch; feet on the rim; nest against its hose; distance to the lens.
python seat01/birds.py <master.blend> <f0> <f1> [step]     no GPU, 4 processes, writes out/birds_<f0>_<f1>.md"""
import sys, os, json, time, subprocess
ROOT = r"{{FOLDER}}"; HERE = ROOT + "/seat01"; TMP = HERE + "/tests/birds"
BLENDER = r"{{BLENDER}}"
try:
    import bpy; INB = bpy.app.background
except ImportError: INB = False
if INB:
    import numpy as np
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    S = bpy.context.scene; CAM = bpy.data.objects["CAM_main"]
    own = {o.name: c.name for c in S.collection.children for o in c.all_objects}
    HOSE = ("HOSE_main", "HOSE_orange", "CABLE_black")
    def geo(o, dg, faces=True):
        e = o.evaluated_get(dg); me = e.data
        if e.hide_render or not me or not len(me.polygons): return None
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); A = np.array(e.matrix_world); co = co.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
        if not faces: return co, None
        return co, [tuple(p.vertices) for p in me.polygons]
    M = [o for o in S.objects if o.type == "MESH"]
    bird = lambda b: [o for o in M if o.name.startswith("BIRD_%s_" % b)]
    TG = {"nest": [o for o in M if o.name.startswith("NEST")], "lamp": [o for o in M if o.name.startswith("AMBER_lamp")], "birch": [o for o in M if o.name == "BIRCH_hero"]}
    for h in HOSE: TG[h] = [o for o in M if o.name == h]
    TG["cavity"] = [o for o in M if own.get(o.name) == "CAVITY" and o.name not in HOSE and not o.name.startswith("AMBER_lamp")]
    TG["robot"] = [o for o in M if own.get(o.name) == "ROBOT"]
    cache = {}; lo, hi = np.array((-.45, -.6, .45)), np.array((.45, .32, 1.2))
    def target(t, dg, f):
        if t in ("cavity", "robot", "birch", "lamp") and t in cache: return cache[t]      # do not move here
        vs, ps, n = [], [], 0
        for o in TG[t]:
            g = geo(o, dg)
            if not g: continue
            ins = ((g[0] > lo) & (g[0] < hi)).all(1)
            if not ins.any(): continue
            ps += [tuple(v + n for v in p) for p in g[1] if ins[p[0]]]; vs.append(g[0]); n += len(g[0])
        r = None
        if ps: co = np.concatenate(vs); r = (BVHTree.FromPolygons(co.tolist(), ps), co.min(0) if t in ("nest",) + HOSE else lo, co.max(0) if t in ("nest",) + HOSE else hi, co)
        cache[t] = r; return r
    a = sys.argv[sys.argv.index("--") + 1:]; out = []
    for f in range(int(a[0]), int(a[1]) + 1, int(a[2])):
        S.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); r = {"f": f}; V = np.linalg.inv(np.array(CAM.matrix_world))
        G = {b: [(o.name, geo(o, dg)) for o in bird(b)] for b in "AB"}; F = {n: g[1] for v in G.values() for n, g in v if g}; G = {b: [(n, g[0]) for n, g in v if g] for b, v in G.items()}
        for b, parts in G.items():
            if not parts: continue
            al = np.concatenate([c for _, c in parts]); q = al @ V[:3, :3].T + V[:3, 3]; r["lens" + b] = round(float(np.linalg.norm(q, axis=1).min()), 4)
            if al[:, 1].min() > .4 or al[:, 1].max() < -.6: continue
            for t in TG:
                T = target(t, dg, f)
                if not T or (al.max(0) < T[1] - .002).any() or (al.min(0) > T[2] + .002).any(): continue
                for n, c in parts:
                    near = ((c > T[1] - .001) & (c < T[2] + .001)).all(1)
                    pf = [q for q in F[n] if near[q[0]]]
                    if not pf: continue
                    ov = T[0].overlap(BVHTree.FromPolygons(c.tolist(), pf))         # surfaces must really cross
                    if not ov: continue
                    lim = .003 if t == "nest" else .04                              # twigs are 1-2 mm thick
                    c = c[::2]; c = c[((c > T[1] - .001) & (c < T[2] + .001)).all(1)]; cnt = 0; dm = 0.0
                    for p in c:
                        v = Vector(p.tolist()); loc, nor, _, d = T[0].find_nearest(v, lim)
                        if loc and (v - loc).dot(nor) < 0: cnt += 1; dm = max(dm, d)
                    if dm > .0015: r.setdefault("in", []).append((b, n, t, len({j for _, j in ov}), round(dm * 1000, 1)))
            feet = [c for n, c in parts if "claw" in n.lower() or "toe" in n.lower() or "tarsi" in n.lower()]; T = target("nest", dg, f)
            if feet and T: r["feet" + b] = round(min((T[0].find_nearest(Vector(p.tolist()))[3] for p in np.concatenate(feet)[::2]), default=9) * 1000, 2)
        nT, hT = target("nest", dg, f), target("HOSE_main", dg, f)
        if nT and hT:
            c = nT[3][nT[3][:, 2] < nT[3][:, 2].min() + .03][::9]; ds = []
            for p in c:
                v = Vector(p.tolist()); loc, nor, _, d = hT[0].find_nearest(v); ds.append(d if (v - loc).dot(nor) > 0 else -d)
            r["nest_hose"] = round(min(ds) * 1000, 2); r["nest_z"] = round(float(nT[3][:, 2].mean()) * 1000, 3); r["cen"] = [round(float(x) * 1000, 2) for x in nT[3].mean(0)]
        out.append(r)
    json.dump(out, open(TMP + "/%s.json" % a[0], "w")); print("BIRDS part", a[:2], "ok")
elif __name__ == "__main__":
    os.makedirs(TMP, exist_ok=True); [os.remove(TMP + "/" + x) for x in os.listdir(TMP)]; t0 = time.time()
    m, f0, f1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); st = int(sys.argv[4]) if len(sys.argv) > 4 else 1; n = 8 if f1 - f0 > 60 else 4; cut = [f0 + (f1 - f0 + 1) * i // n for i in range(n + 1)]
    P = [subprocess.Popen([BLENDER, "-b", "--factory-startup", "-noaudio", "--enable-autoexec", "-t", "2", m, "--python", os.path.abspath(__file__), "--", str(cut[i]), str(cut[i + 1] - 1), str(st)], stdout=open(TMP + "/%d.log" % cut[i], "w"), stderr=subprocess.STDOUT, creationflags=0x4000) for i in range(n)]
    [p.wait() for p in P]; R = []
    for c in cut[:-1]:
        fn = TMP + "/%d.json" % c
        if os.path.exists(fn): R += json.load(open(fn))
        else: print("PART FAILED", c)
    R.sort(key=lambda r: r["f"]); L = ["# Birds f%d-%d of %s, %s, %d frames, %.0f s" % (f0, f1, m, time.strftime("%H:%M"), len(R), time.time() - t0)]; g = {}
    for r in R:
        for b, n_, t, c, d in r.get("in", []): g.setdefault((b, n_, t), []).append((r["f"], d, c))
    L.append("## Deeper than 1.5 mm inside something"); 
    for k, v in sorted(g.items(), key=lambda x: -max(y[1] for y in x[1])): w = max(v, key=lambda y: y[1]); L.append("- %s in %s: %d frames (f%d-%d), worst %.1f mm at f%d, %d faces cross" % (k[1], k[2], len(v), v[0][0], v[-1][0], w[1], w[0], w[2]))
    if not g: L.append("- none")
    for b in "AB":
        v = [(r["lens" + b], r["f"]) for r in R if "lens" + b in r]; w = [(r["feet" + b], r["f"]) for r in R if "feet" + b in r]
        if v: L.append("- bird %s nearest to the lens %.3f m at f%d" % (b, *min(v)))
        if w: L.append("- bird %s feet to nest in mm: %s" % (b, " ".join("f%d %.1f" % (f, d) for d, f in w if d > .6 )) + " | frames in contact (under 0.6): %d of %d" % (sum(d <= .6 for d, _ in w), len(w)))
    v = [(r["nest_hose"], r["f"]) for r in R if "nest_hose" in r]
    if v: L.append("- nest against its hose (minus = pressed in) mm: lowest %.1f at f%d, highest %.1f at f%d" % (*min(v), *max(v)))
    c = {r["f"]: r["cen"] for r in R if "cen" in r}
    if c: b0 = c[min(c)]; L.append("- nest movement from f%d, mm (z): " % min(c) + " ".join("f%d %.1f" % (f, x[2] - b0[2]) for f, x in sorted(c.items()) if f in (500, 505, 506, 507, 508, 509, 510, 512, 516, 521, 540, 570, 571, 572, 573, 574, 575, 577, 581, 587, 600, 660, 720)))
    j = [(max(abs(p - q) for p, q in zip(c[f], c[f - st])), f) for f in c if f - st in c]
    if j: L.append("- largest nest step between frames %.2f mm at f%d" % max(j))
    open(HERE + "/out/birds_%d_%d.md" % (f0, f1), "w").write("\n".join(L) + "\n"); print("\n".join(L))
