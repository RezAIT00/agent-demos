"""Where the film camera looks at the ground of a country from BELOW (gap between seabed/ground and cut face). Plants, houses and water are ignored. Read only.
blender -b countries/br/br.blend --python flight/edge_gaps.py -- cc=br frames=600-775 [step=3] [grid=6] [out=...]"""
import bpy, sys, os, json, math, numpy as np
from mathutils import Vector, Quaternion
from mathutils.bvhtree import BVHTree
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); cc = A["cc"]; G = int(A.get("grid", 6)); ST = int(A.get("step", 3)); a, b = map(int, A["frames"].split("-")); CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); k = CC.index(cc)
F = json.load(open(R + "/flight/flight.json")); F = F["frames"] if isinstance(F, dict) else F; dg = bpy.context.evaluated_depsgraph_get()
obs = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name.startswith(cc + "_") and any(w in o.name for w in ("face", "terrain", "ground", "rim", "underside"))]; V, P, own, n = [], [], [], 0
for o in obs:
    e = o.evaluated_get(dg); m = e.to_mesh(); v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", v); v = v.reshape(-1, 3) @ np.array(e.matrix_world.to_3x3()).T + np.array(e.matrix_world.translation); V.append(v); q = [tuple(i + n for i in p.vertices) for p in m.polygons]; P += q; own += [o.name] * len(q); n += len(v)
print("meshes:", [(o.name, len(o.data.polygons)) for o in obs]); B = BVHTree.FromPolygons(np.concatenate(V).tolist(), P); tot = {}
for f in range(a, b + 1, ST):
    e = F[f - 1]; g = e["wedges"][k]; W = Quaternion(g[3:7]).to_matrix().to_4x4(); W.translation = Vector(g[:3]); I = W.inverted(); o = I @ Vector(e["cam"][:3]); M = I.to_3x3() @ Quaternion(e["cam"][3:7]).to_matrix(); L = e["cam"][7] / 36 * 1920; hits = []
    for y in range(G // 2, 1080, G):
        for x in range(G // 2, 1920, G):
            d = (M @ Vector(((x - 960) / L, -(y - 540) / L, -1))).normalized(); p, nn, i, t = B.ray_cast(o, d, 2500)
            if p is None or "face" in own[i] or "under" in own[i] or t < 1: continue
            if (nn if nn.z >= 0 else -nn).dot(d) > .05 and abs(nn.z) > .12: hits.append((x, y, p.x, p.y, p.z, t))
    if hits:
        h = np.array(hits); lab = np.arange(len(h)); 
        for _ in range(60):
            old = lab.copy()
            for i in range(len(h)): w = (abs(h[:, 0] - h[i, 0]) <= G * 1.5) & (abs(h[:, 1] - h[i, 1]) <= G * 1.5); lab[i] = lab[w].min()
            if (old == lab).all(): break
        C = sorted(((lab == l).sum(), l) for l in set(lab))[::-1][:6]
        print(f"film {f}: {len(h) * G * G:6d} px in {len(set(lab))} places:", "; ".join(f"{int(c) * G * G} px at ({h[lab == l, 0].mean():.0f},{h[lab == l, 1].mean():.0f}) land ({h[lab == l, 2].mean():.0f},{h[lab == l, 3].mean():.0f},{h[lab == l, 4].mean():.0f}) {h[lab == l, 5].mean():.0f} m" for c, l in C if c * G * G >= 100))
    else: print(f"film {f}: none")
