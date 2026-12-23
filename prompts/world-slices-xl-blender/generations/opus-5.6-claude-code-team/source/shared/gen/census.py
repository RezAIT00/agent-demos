"""What stands where? ws.py cpu -- blender -b countries/<cc>/<cc>.blend --python shared/gen/census.py -- <cc> [frame]
Counts objects Cycles sees and unique triangles for MAIN+FAR and NEAR+CUT, heads of people / vehicles / animals (joined crowd, traffic and herd modules counted by what is in them), and checks the 40 m rule:
-> countries/<cc>/stills/census.png (top view, colour per kind, red squares = 40 m patches with nothing in them) and a list of the empty patches."""
import bpy, sys, os, re, math, numpy as np
a = sys.argv[sys.argv.index("--") + 1:]; cc = a[0]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); H = math.radians(22.5)
sc = bpy.context.scene; sc.frame_set(int(a[1]) if len(a) > 1 else 151 + 150 * ["jp", "eg", "is", "br", "us", "in", "au", "ke"].index(cc) + 75); dg = bpy.context.evaluated_depsgraph_get()
KIND = [("people", r"ppl_|crd_|people|crowd|farmer|_visitor", (60, 60, 255)), ("vehicle", r"car_|_car\b|traffic|lt_|gondola|bus|coach|truck|van\b|train|boat|fel_|felucca|ship|tram|gondola|kei|cart", (255, 0, 255)), ("animal", r"herd_|march_|camel|donkey|caravan|cow|buffalo|goat|sheep|horse|bird|flock|pose_|heron|koi_|dog|egret|gull|crow", (0, 160, 255)),
        ("plant", r"tree|clump|palm|cedar|cherry|bamboo|shrub|grass|rice|crop|reed|tea|bund|meadow|petal|leaf|bush|desert_|juniper|acacia|flower|skirt|scrub|veg", (60, 170, 60)), ("ground", r"terrain|ground|face|river|water|lake|stream|fall|mantle|wedge|core|pool|mist|street|road|sand|grain|plume|steam|burst|WS_", None)]
def kind(n):
    for k, r, _ in KIND:
        if re.search(r, n, re.I): return k
    return "built"
import json; CR = json.load(open(f"{ROOT}/shared/crowds.json")); HEAD = dict(people={}, vehicle={}, animal={})
def heads(o, k, L):
    """how many people, cars or animals one object stands for"""
    n = o.name; m = re.match(r"crd_([a-z]+)_", n)
    if n.startswith("crd_") and m and m[1] in CR: q = list(CR[m[1]]["kinds"].values())[0]["people"]; return "people", sum(q) / len(q)
    if n.startswith("crd_march"): return "people", len(o.original.data.vertices)
    if o.modifiers and o.modifiers[0].type == "NODES" and o.modifiers[0].node_group and o.modifiers[0].node_group.name.startswith("A4_Traffic") and "lamps" not in n: return "vehicle", len(o.original.data.vertices)
    m = re.search(r"(?:herd|march)_([a-z]+)", n, re.I)
    if m: return "animal", {"cattle": 16, "gazelle": 18, "horse": 12, "zebra": 14, "wildebeest": 14, "elephant": 7, "giraffe": 6}.get(m[1].lower(), 12)
    return k, 1
near = set()
for c in (f"{cc}_NEAR", f"{cc}_CUT"):
    c = bpy.data.collections.get(c)
    if c: near |= {o.name for o in c.all_objects}
P = {"MAIN": {}, "NEAR": {}}; T = {"MAIN": {}, "NEAR": {}}; pts, boxes, seen = [], [], {}
for i in dg.object_instances:
    o = i.object
    if o.type != "MESH": continue
    top = (i.parent or o).name if i.is_instance else o.name; L = "NEAR" if top in near else "MAIN"; me = o.data; k = kind(o.name); P[L][k] = P[L].get(k, 0) + 1; key = (me.name_full, len(me.vertices)); s = seen.get(key); hk, hn = heads(o, k, L)
    if hk in HEAD: HEAD[hk][L] = HEAD[hk].get(L, 0) + hn
    if s is None: nt = sum(max(0, 1) for _ in ()) or (len(me.loops) - 2 * len(me.polygons)); bb = np.array([tuple(v) for v in o.bound_box]); s = seen[key] = (nt, bb)
    if key not in T[L]: T[L][key] = s[0]
    if k == "ground": continue
    M = np.array(i.matrix_world); b = s[1]; c = b @ M[:2, :3].T + M[:2, 3]; lo, hi = c.min(0), c.max(0)
    if (hi - lo).max() < 45: boxes.append((*lo, *hi, k))
    elif s[0]:                                                                      # big joined meshes: their own points
        if (hi - lo).min() > 650 and "underside" in o.name: print("ignored, covers the whole wedge:", o.name); continue
        q = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", q); q = q.reshape(-1, 3)[::max(1, len(me.vertices) // 60000)]; pts.append((q @ M[:2, :3].T + M[:2, 3], k))
for L in ("MAIN", "NEAR"): print(f"CENSUS {cc} {L}: {sum(P[L].values())} objects, {sum(T[L].values()) / 1e6:.2f} M unique tris |", ", ".join(f"{k} {n}" for k, n in sorted(P[L].items(), key=lambda q: -q[1])))
print(f"CENSUS {cc} heads:", " | ".join(f"{k}: " + ", ".join(f"{L} {int(n)}" for L, n in v.items()) for k, v in HEAD.items()))
import colorsys
S = 1.0; W, Hh = 1000, 1200; im = np.full((Hh, W, 3), 34, np.uint8); occ = np.zeros((Hh, W), bool); col = {k: c for k, _, c in KIND}; col["built"] = (235, 235, 235); order = dict(plant=0, built=1, animal=2, vehicle=3, people=4)
X, Y = np.meshgrid(np.arange(W) - 500 + .5, Hh - np.arange(Hh) - .5); inside = (np.abs(X) < Y * math.tan(H)) & (np.hypot(X, Y) < 1200) & (np.hypot(X, Y) > 60); im[inside] = (70, 84, 96)
for x0, y0, x1, y1, k in sorted(boxes, key=lambda b: order[b[4]]):
    m = .5 if k in ("people", "animal", "vehicle") else 0; r0, r1, c0, c1 = int(Hh - y1 - m), int(Hh - y0 + m) + 1, int(x0 + 500 - m), int(x1 + 500 + m) + 1
    if r1 <= 0 or c1 <= 0 or r0 >= Hh or c0 >= W: continue
    im[max(r0, 0):r1, max(c0, 0):c1] = col[k]; occ[max(r0, 0):r1, max(c0, 0):c1] = True
for q, k in pts:
    c, r = (q[:, 0] + 500).astype(int), (Hh - q[:, 1]).astype(int); m = (c >= 0) & (c < W) & (r >= 0) & (r < Hh); im[r[m], c[m]] = col[k]; occ[r[m], c[m]] = True
im[~inside] = im[~inside] // 4; I = np.zeros((Hh + 1, W + 1)); I[1:, 1:] = (occ & inside).cumsum(0).cumsum(1); J = np.zeros((Hh + 1, W + 1)); J[1:, 1:] = inside.cumsum(0).cumsum(1); E = []
for r in range(0, Hh - 39, 20):
    for c in range(0, W - 39, 20):
        n = J[r + 40, c + 40] - J[r, c + 40] - J[r + 40, c] + J[r, c]; f = I[r + 40, c + 40] - I[r, c + 40] - I[r + 40, c] + I[r, c]
        if n > 1200 and f < .012 * n: E.append((c - 500 + 20, Hh - r - 20)); im[r + 1:r + 39, [c + 1, c + 38]] = (0, 0, 255); im[[r + 1, r + 38], c + 1:c + 39] = (0, 0, 255)
out = f"{ROOT}/countries/{cc}/stills/census.png"
try: import cv2; cv2.imwrite(out, im)
except ImportError:
    g = bpy.data.images.new("census", W, Hh); f = np.ones((Hh, W, 4), np.float32); f[..., :3] = im[::-1, :, ::-1] / 255; g.pixels.foreach_set(f.ravel()); g.filepath_raw = out; g.file_format = "PNG"; g.save()
print(f"CENSUS {cc}: {len(E)} empty 40 m patches (20 m steps), centres:", E[:60])
