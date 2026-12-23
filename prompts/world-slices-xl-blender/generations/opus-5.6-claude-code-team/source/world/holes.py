"""Empty openings: holes in the rim or in a cut face behind which nothing is loaded while CUT is off -> cache/holes.json.
python tools/ws.py cpu --mem 9 --max 600 -- <python with numpy> world/holes.py [jp,eg,...]     shoots rays at the rim and at both cut faces of MAIN + FAR (only countries that changed)
python world/holes.py --list                                                      which of them the film camera sees while CUT is off, per country with film frames
assemble.py prints the same for the frames it is about to render."""
import sys, os, json, math, subprocess, time
try: import numpy as np
except ImportError: sys.exit("run this with a Python that has numpy")
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); OUT = os.path.join(H, "cache", "holes.json"); sys.path[:0] = [H, os.path.join(RT, "lib")]
A = math.pi / 8; STEP = 2.; src = lambda c: os.path.join(RT, "countries", c, c + ".blend")
load = lambda: json.load(open(OUT)) if os.path.exists(OUT) else {}


def grid(face):
    """Points on a face in land space, the direction into the land, and the metres along the face."""
    z = np.arange(6., -112., -STEP)
    if face == "rim": u = np.arange(-1200 * A + 6, 1200 * A - 6, STEP); a = u / 1200; n = np.stack([np.sin(a), np.cos(a)], -1); p = n * 1200
    else: u = np.arange(130., 1190., STEP); s = 1 if face == "out" else -1; p = np.stack([s * math.sin(A) * u, math.cos(A) * u], -1); n = np.repeat([[s * math.cos(A), -math.sin(A)]], len(u), 0)
    return u, z, p, n


def work(cc):
    import bpy
    from mathutils import Vector
    from collections import deque
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; R = []
    with bpy.data.libraries.load(src(cc), link=True) as (a, b): b.collections = [c for c in a.collections if c in (cc + "_MAIN", cc + "_FAR")]
    for c in b.collections: e = bpy.data.objects.new("i", None); e.instance_type = "COLLECTION"; e.instance_collection = c; sc.collection.objects.link(e)
    # only what stands within 20 m of the planes goes into a search tree of its own: thousands of times quicker than rays through the whole country
    from mathutils.bvhtree import BVHTree
    G = {f: [[], [], 0] for f in ("in", "out", "rim")}; GR = {f: grid(f) for f in G}; SP = {f: np.full((len(g[1]), len(g[0])), 99., np.float32) for f, g in GR.items()}; ns = 0; M_ = {}; ca, sa = math.cos(A), math.sin(A)
    slab = lambda v, r: (v[:, 2] < 12 + r) & (v[:, 2] > -120 - r)
    NF = dict(out=lambda v, r: slab(v, r) & (np.abs(v[:, 0] * ca - v[:, 1] * sa) < 20 + r), rim=lambda v, r: slab(v, r) & (np.abs(np.hypot(v[:, 0], v[:, 1]) - 1200) < 20 + r))
    NF["in"] = lambda v, r: slab(v, r) & (np.abs(v[:, 0] * ca + v[:, 1] * sa) < 20 + r)
    for it in bpy.context.evaluated_depsgraph_get().object_instances:
        o = it.object
        if o.type != "MESH" or not o.data or not len(o.data.polygons): continue
        q = o.data.as_pointer()
        if q not in M_:
            me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); v = v.reshape(-1, 3); M_[q] = v, t.reshape(-1, 3), np.linalg.norm(v, axis=1).max()
        v, t, rad = M_[q]; W = np.array(it.matrix_world); sc_ = np.linalg.norm(W[:3, :3], axis=0).max()
        fs = [f for f in NF if rad * sc_ >= 60 or NF[f](W[None, :3, 3], rad * sc_)[0]]
        if not fs: continue
        w = (v @ W[:3, :3].T + W[:3, 3]).astype(np.float32)
        for f in fs:
            k = NF[f](w, 0.)[t].any(1)
            if not k.any(): continue
            tk = t[k]; T3 = w[tk]; small = np.ptp(T3, axis=1).max(1) < 1.; c3 = T3[small].mean(1)                  # triangles under 1 m go straight into the 2 m grid: no search tree for 270 million leaves
            if len(c3):
                u, z, pp, nn = GR[f]
                if f == "rim": uu, dd = np.arctan2(c3[:, 0], c3[:, 1]) * 1200, 1200 - np.hypot(c3[:, 0], c3[:, 1])
                else: s_ = 1 if f == "out" else -1; uu, dd = c3[:, 0] * s_ * sa + c3[:, 1] * ca, c3[:, 1] * sa - c3[:, 0] * s_ * ca
                i_, j_ = np.rint((uu - u[0]) / STEP).astype(int), np.rint((z[0] - c3[:, 2]) / STEP).astype(int); g_ = (i_ >= 0) & (i_ < len(u)) & (j_ >= 0) & (j_ < len(z)) & (dd > -14) & (dd < 34); np.minimum.at(SP[f], (j_[g_], i_[g_]), dd[g_]); ns += len(c3)
            tk = tk[~small]
            if len(tk): u_, inv = np.unique(tk, return_inverse=True); g = G[f]; g[0].append(w[u_]); g[1].append((inv.reshape(-1, 3) + g[2]).astype(np.int32)); g[2] += len(u_)
    M_.clear(); print("HOLES", cc, "triangles near the faces", {f: sum(map(len, g[1])) for f, g in G.items()}, "and", ns, "small ones", round(time.time() - t0, 1), "s", flush=True)
    for face in ("in", "out", "rim"):
        VT, FT, _ = G.pop(face)
        if not VT: VT, FT = [np.array([[0, 0, 999.], [0, 1, 999.], [1, 0, 999.]])], [np.array([[0, 1, 2]])]
        tree = BVHTree.FromPolygons(np.vstack(VT).tolist(), np.vstack(FT).tolist(), all_triangles=True); del VT, FT
        u, z, p, n = grid(face); D = np.full((len(z), len(u)), 99.); back = 14.
        for i in range(len(u)):
            d = Vector((-n[i, 0], -n[i, 1], 0)); ox, oy = p[i] + n[i] * back
            for j in range(len(z)):
                h = tree.ray_cast((ox, oy, z[j]), d, back + 34)
                if h[0] is not None: D[j, i] = h[3] - back
        D = np.minimum(D, SP[face])
        base = np.full_like(D, 0.)                                                              # the wall around: faces are not flat, so depth counts against the neighbourhood
        for i in range(len(u)): w = D[:, max(0, i - 14):i + 15]; base[:, i] = np.median(np.where(w > 50, np.nan, w), 1) if (w < 50).any() else 0
        base = np.nan_to_num(np.minimum(base, 4.)); hole = D - base > 3.; air = np.zeros_like(hole); q = deque((0, i) for i in range(len(u)) if hole[0, i])                                                        # open air above low ground is no hole
        while q:
            j, i = q.popleft()
            if air[j, i]: continue
            air[j, i] = True
            for a_, b_ in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= a_ < len(z) and 0 <= b_ < len(u) and hole[a_, b_] and not air[a_, b_]: q.append((a_, b_))
        hole &= ~air; seen = np.zeros_like(hole)
        for j0, i0 in np.argwhere(hole):
            if seen[j0, i0]: continue
            q, C = deque([(j0, i0)]), []; seen[j0, i0] = True
            while q:
                j, i = q.popleft(); C.append((j, i))
                for a_ in (j - 1, j, j + 1):
                    for b_ in (i - 1, i, i + 1):
                        if 0 <= a_ < len(z) and 0 <= b_ < len(u) and hole[a_, b_] and not seen[a_, b_]: seen[a_, b_] = True; q.append((a_, b_))
            C = np.array(C); zz, uu = z[C[:, 0]], u[C[:, 1]]; bottom = zz.min() <= z[-1] + .1
            if len(C) < 3 or bottom: continue                                                    # under 12 m2, or simply the end of the slab
            k = len(u[u <= uu.mean()]) - 1; dep = D[C[:, 0], C[:, 1]]; R.append(dict(face=face, along=round(float(uu.mean())), z=round(float(zz.mean())), w=round(float(np.ptp(uu) + STEP)), h=round(float(np.ptp(zz) + STEP)), depth=round(float(np.median(dep))), pos=[round(float(v), 1) for v in (*p[k], zz.mean())], n=[round(float(v), 3) for v in n[k]]))
    json.dump(R, open(os.path.join(H, "cache", f"holes_{cc}.json"), "w")); print("HOLES", cc, len(R), "openings without content", round(time.time() - t0, 1), "s", flush=True)


def visible(F, st, frames, px=4.):
    """[(cc, hole, [film frames])]: openings wider than px pixels (1080p) that look at the camera while CUT is off. Hills in front are not taken into account."""
    import detail
    out = []; HO = load()
    for k, cc in enumerate(CC):
        B = HO.get(cc, {}).get("holes") or []
        if not B: continue
        P, N, S = np.array([b["pos"] for b in B]), np.array([[*b["n"], 0.] for b in B]), np.array([min(b["w"], b["h"]) for b in B], float); cutf = np.array([b["face"] != "rim" for b in B]); hit = [[] for _ in B]
        for f in frames:
            e = F[f - 1]
            if st[cc]["CUT"][f - 1] or e.get("white", 0) > .5: continue
            M, o = detail.wedge(e, k); c = np.array(e["cam"], float); W = P @ M.T + o - c[:3]; d = np.linalg.norm(W, axis=1); w, x, y, z = c[3:7] / np.linalg.norm(c[3:7]); Q = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]]); V = W @ Q; D = np.maximum(-V[:, 2], 1e-3); t = 18. / c[7]
            face = -((N @ M.T) * W).sum(1) / d; ok = (V[:, 2] < 0) & (np.abs(V[:, 0]) < t * D) & (np.abs(V[:, 1]) < t * D * 9 / 16) & (face > .05) & (S * face * 960 / (t * D) > px) & ~(cutf & (e["gap"] < 4) & (e["fold"] < 1))
            for i in np.flatnonzero(ok): hit[i].append(f)
        out += [(cc, b, h) for b, h in zip(B, hit) if h]
    return out


def runs(v): v = sorted(v); r = [[v[0], v[0]]]; [r[-1].__setitem__(1, x) if x - r[-1][1] <= 3 else r.append([x, x]) for x in v[1:]]; return ", ".join(f"{a}-{b}" if a != b else str(a) for a, b in r)


def report(F, st, frames, full=False):
    v = visible(F, st, frames)
    for cc in CC:
        q = [(b, h) for c, b, h in v if c == cc]
        E = [x for x in q if x[0]["depth"] > 20]; N = [x for x in q if x[0]["depth"] <= 20]                 # nothing behind it at all / a niche with a back wall, which is fine unless that wall is black
        if E: print(f"EMPTY OPENINGS {cc}: {len(E)} in view without CUT, film frames {runs({f for _, h in E for f in h})}", flush=True)
        if N: print(f"niches with a back wall {cc}: {len(N)} in view without CUT, film frames {runs({f for _, h in N for f in h})}", flush=True)
        for b, h in (sorted(E, key=lambda x: -x[0]["w"] * x[0]["h"]) + sorted(N, key=lambda x: -x[0]["w"] * x[0]["h"]) if full else []): print(f"    {'EMPTY' if b['depth'] > 20 else 'niche'} {b['face']:>3} face, {'arc' if b['face'] == 'rim' else 'r'} {b['along']:5d} m, z {b['z']:4d}, {b['w']} x {b['h']} m{'' if b['depth'] > 20 else ', ' + str(b['depth']) + ' m deep'}, frames {runs(h)}")
    HO = load(); done = [c for c in CC if c in HO]
    if not any(b["depth"] > 20 for _, b, _ in v): print("EMPTY OPENINGS none in view, measured:", ",".join(done) or "NOTHING MEASURED YET, run world/holes.py", flush=True)


if __name__ == "__main__":
    if "--work" in sys.argv: work(sys.argv[sys.argv.index("--work") + 1])
    elif "--list" in sys.argv: import detail; F = json.load(open(os.path.join(RT, "flight", "flight.json"))); F = F["frames"] if isinstance(F, dict) else F; report(F, detail.states(F)[0], [e["f"] for e in F], True)
    else:
        HO = load()
        for c in sys.argv[1].split(",") if len(sys.argv) > 1 else CC:
            mt = os.path.getmtime(src(c))
            if HO.get(c, {}).get("src") == mt and len(sys.argv) < 2: continue
            r = subprocess.run([r"{{BLENDER}}", "-b", "-t", "4", "--factory-startup", "--python-exit-code", "1", "--python", os.path.abspath(__file__), "--", "--work", c], capture_output=True, text=True, errors="replace"); print("\n".join(l[:300] for l in (r.stdout + r.stderr).splitlines() if l.startswith(("HOLES", "  File")) or "rror" in l), flush=True)
            if r.returncode == 0: HO = load(); HO[c] = dict(src=mt, holes=json.load(open(os.path.join(H, "cache", f"holes_{c}.json")))); json.dump(HO, open(OUT, "w"))
