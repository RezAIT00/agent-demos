"""follows points on TREES' wood through the wind: offset from rest per frame -> work/LIFE/anchors.npz.   -- file.blend"""
import bpy, sys, os, json, time, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); f = os.path.join(R, sys.argv[sys.argv.index("--") + 1]); PT = json.load(open(R + "/work/TREES/points.json")); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30
with bpy.data.libraries.load(f, link=True) as (a, d): d.collections = ["TREES"]
sc.collection.children.link(d.collections[0]); c = d.collections[0]; print("objects", [(o.name, o.type, len(o.data.vertices) if o.type == "MESH" else 0, [m.type for m in o.modifiers]) for o in c.all_objects][:14])
W = {"perch": (PT["perch"]["point"], [(500, 610)]), "hop_from": (PT["hop_from"]["point"], [(715, 875)]), "hop_to": (PT["hop_to"]["point"], [(870, 955)]), "silk_a": (PT["spider_thread"][0], [(640, 725), (945, 1110)]), "silk_b": (PT["spider_thread"][1], [(640, 725), (945, 1110)])}
PJ = R + "/work/LIFE/perches.json"          # twigs picked by los.py + pick.py win over TREES' own three
if os.path.exists(PJ):
    for k, q in json.load(open(PJ)).items(): W[k] = (q["rest"], W[k][1])
TJ = R + "/work/LIFE/twigs.json"
if os.path.exists(TJ):
    tj = json.load(open(TJ))
    for k, w in dict(leaf_first=[(440, 520)], leaf_g1=[(690, 830)], leaf_g2=[(690, 790)], leaf_g3=[(690, 860)], leaf_gaze=[(690, 910)]).items(): W[k] = (tj[k], w)
best = {}
for o in c.all_objects:
    if o.type != "MESH" or len(o.data.vertices) < 5000 or not any(k in o.name.lower() for k in ("wood", "hero", "bark", "trunk", "branch")): continue
    v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); M = np.array(o.matrix_world); v = v @ M[:3, :3].T + M[:3, 3]
    for k, (p, _) in W.items():
        d_ = np.linalg.norm(v - np.array(p), axis=1); i = int(d_.argmin())
        if k not in best or d_[i] < best[k][0]: best[k] = (float(d_[i]), o, i, v[i])
print({k: (round(b[0], 4), b[1].name) for k, b in best.items()}); use = {b[1] for b in best.values()}; root = sc.collection; c_keep = bpy.data.collections.new("k"); root.children.link(c_keep); [c_keep.objects.link(o) for o in use]; root.children.unlink(c)
out = {k: np.full((1801, 3), np.nan) for k in W}; t0 = time.time(); fr = sorted({q for _, w in W.values() for a_, b_ in w for q in range(a_, b_, 2)})
for q in fr:
    sc.frame_set(q); dg = bpy.context.evaluated_depsgraph_get(); ev = {}
    for o in use: e = o.evaluated_get(dg); me = e.data; ev[o] = (me, np.array(e.matrix_world), len(me.vertices) == len(o.data.vertices))
    for k, (_, o, i, v0) in best.items():
        me, M, same = ev[o]
        if same: out[k][q] = M[:3, :3] @ np.array(me.vertices[i].co) + M[:3, 3] - v0
    if q == fr[4]: print("per frame %.3f s" % ((time.time() - t0) / 5), "same topology", [x[2] for x in ev.values()], flush=True)
for k in out:
    a_ = out[k]; ok = np.nonzero(~np.isnan(a_[:, 0]))[0]
    if len(ok): out[k] = np.stack([np.interp(np.arange(1801), ok, a_[ok, j]) for j in range(3)], 1); print(k, "max move %.1f cm" % (np.linalg.norm(a_[ok], axis=1).max() * 100), "mean", (a_[ok].mean(0) * 100).round(1))
    else: out[k] = np.zeros((1801, 3)); print(k, "NOT TRACKED")
np.savez(R + "/work/LIFE/anchors.npz", **out); print("done %.0f s" % (time.time() - t0))
