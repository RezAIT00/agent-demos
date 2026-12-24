"""09. 03's test with one more condition: a point only counts as inside if the grid of the head at rest (assets/09/head_sdf.npz) agrees to 20 mm. Without it a finger 13 cm in front of an eye or the open mouth counted
as 139 mm inside, because the nearest skin is a rim that looks the other way.  python tools/bl.py assets/09/tools/arms.py -- SH080 [step] [quality] [another hero.py] [first-last]
Prints every frame that is deeper than 8 mm ("[each] 615pL:13" = paw.L 13 mm, s = sleeve) and a line with the worst.
Every `step` frames: how deep lies the deepest point of sleeve or paw under the skin of the head (ears, hat, whiskers do not count)."""
import importlib.util, os, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from core import assets, cues, shots
sid, stp, q, mine = sys.argv[1], int((sys.argv[2:] + ["3"])[0]), (sys.argv[3:] + ["proxy"])[0], (sys.argv[4:] + [""])[0]
span = [int(v) for v in (sys.argv[5:] + [""])[0].split("-") if v]                                    # "2401-2433": only these frames
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
S0 = shots.shot(sid)
S = shots.Shot(S0.id, S0.first, S0.last, S0.title, S0.act, [f"{n}:{q}" for n in ("CHR_marmalade", "PRP_handlantern", "PRP_pole")], S0.set, [], S0.part)
S.folder = S0.folder
sc.render.fps = 24
sc.frame_start, sc.frame_end = S.first, S.last
objs = assets.load_all(S, sc)
sc.frame_set(S.first)
cues.begin(S.id)
p = Path("shots") / S.folder / "hero.py"
if mine:
    p = Path(mine)                                                 # another version of hero.py, for trying things out
sys.path.insert(0, str(p.parent.resolve()))
spec = importlib.util.spec_from_file_location("hero", p.resolve()); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
m.apply(S, sc, objs)
rig = objs["CHR_marmalade"]
part = lambda n: next(o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(f"CHR_marmalade_{n}") and (o.parent == rig or o.find_armature() == rig))
head, coat, body = part("head"), part("coat"), part("body")
me = head.data
ear = np.empty(len(me.vertices), "f"); me.attributes["ear_t"].data.foreach_get("value", ear)
skin = [i for i, mt in enumerate(me.materials) if mt.name.split(".")[0].endswith("_fur") or "MAT_fur" in mt.name]
polys = [tuple(p.vertices) for p in me.polygons if p.material_index in skin and ear[p.vertices[0]] < .5]
def arm(ob, side):
    g = {v.index for v in ob.vertex_groups if v.name.endswith(f".{side}") and v.name.split("_")[0].split(".")[0] in ("forearm", "hand", "finger", "thumb", "upper")}
    return [v.index for v in ob.data.vertices if sum(e.weight for e in v.groups if e.group in g) > .85]
A = {(n, s): arm(o, s) for n, o in (("sleeve", coat), ("paw", body)) for s in "LR"}
def pts(ob, dg):
    e = ob.evaluated_get(dg); d = e.data; x = np.empty(len(d.vertices) * 3, "f"); d.vertices.foreach_get("co", x)
    M = np.array(e.matrix_world); return x.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
Z = np.load("assets/09/head_sdf.npz")
def rest(X, f):
    B = np.array(rig.data.bones["head"].matrix_local) @ np.linalg.inv(np.array(rig.matrix_world @ rig.pose.bones["head"].matrix))
    i = np.clip(np.rint((X @ B[:3, :3].T + B[:3, 3] - Z["lo"]) / float(Z["step"])).astype(int), 0, np.array(Z["d"].shape) - 1)
    return Z["d"][i[:, 0], i[:, 1], i[:, 2]]
rows = []
for f in range(span[0] if span else S.first, (span[1] if span else S.last) + 1, stp):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    H = pts(head, dg); T = BVHTree.FromPolygons(H.tolist(), polys)
    c, r = H[ear < .5].mean(0), .40
    P = {"sleeve": pts(coat, dg), "paw": pts(body, dg)}
    w = (0, "", "")
    for (n, s), idx in A.items():
        X = P[n][idx]; X = X[np.linalg.norm(X - c, axis=1) < r]; X = X[rest(X, f) < .02] if len(X) else X
        for x in X[::2]:
            co, no, _, d = T.find_nearest(x.tolist(), .15)
            if co is not None and (np.array(co) - x) @ np.array(no) > 0 and d > w[0] and d < .14: w = (d, n, s)
    rows.append((f, *w))
bad = [r for r in rows if r[1] > .008]
print("[each] " + " ".join(f"{f}{n[0]}{s}:{d*1000:.0f}" for f, d, n, s in rows if d > .008))
print(f"[film] {sid}: {len(rows)} frames, {len(bad)} with an arm more than 8 mm inside the head; worst " + (", ".join(f"f{f} {d * 1000:.0f} mm {n}.{s}" for f, d, n, s in sorted(bad, key=lambda r: -r[1])[:8]) or "none"))
