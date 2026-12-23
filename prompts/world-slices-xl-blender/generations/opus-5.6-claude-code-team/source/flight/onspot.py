"""How well does the film see these people? ws.py cpu -- blender -b countries/is/is.blend --python flight/onspot.py -- cc=is names=rimwalk_walk,...     For every place: closest distance, height in pixels at 1920x1080, seconds in the picture larger than 40 pixels. Ground in between is not tested."""
import bpy, sys, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "flight")); import memguard; memguard.start(); import fl; from mathutils import Quaternion
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); cc = a["cc"]; want = a["names"].split(","); sc = bpy.context.scene
def show(l): l.exclude = l.hide_viewport = False; l.collection.hide_viewport = False; [show(c) for c in l.children]
show(bpy.context.view_layer.layer_collection); FL = fl.load("flight/flight.json"); f0, f1 = fl.ws.SEG[cc]; L = [e for e in FL if f0 - 40 <= e["s"] <= f1 + 40 or 1376 <= e["s"] <= 1640]; sc.frame_set((f0 + f1) // 2); dg = bpy.context.evaluated_depsgraph_get(); G = {}
for i in dg.object_instances:
    n = i.parent.original.name if i.is_instance else i.object.original.name
    if any(w in n for w in want) and "still" not in n and "_far" not in n: G.setdefault(n, []).append(tuple(i.matrix_world.translation))
print("ONSPOT", cc, len(L), "film frames")
for n, p in sorted(G.items()):
    p = np.array(p) + [0, 0, .9]; best = np.zeros(len(p)); near = np.full(len(p), 1e9); secs = np.zeros(len(p)); fb = np.zeros(len(p))
    for e in L:
        M = e.mat(cc).inverted(); c = np.array(M @ e["cam"]); q = M.to_quaternion() @ Quaternion(e["d"]["cam"][3:7]); Q = np.array(q.to_matrix()); v = (p - c) @ Q; z = -v[:, 2]; d = np.linalg.norm(p - c, axis=1); k = e["d"]["cam"][7] / 36; ok = (z > .5) & (np.abs(v[:, 0]) * k < .5 * z) & (np.abs(v[:, 1]) * k < .28125 * z); px = np.where(ok, 1.75 * k * 1920 / np.maximum(z, .5), 0); near = np.minimum(near, np.where(ok, d, 1e9)); fb = np.where(px > best, e["i"], fb); best = np.maximum(best, px); secs += (px > 40) / 30
    o = np.argsort(-best)[:5]; print(f"ONSPOT {cc} {n}: {len(p)} people, {int((best > 40).sum())} get larger than 40 px, {int((best > 100).sum())} larger than 100 px | largest: " + ", ".join(f"{best[j]:.0f} px at film {int(fb[j])} ({near[j]:.0f} m, {secs[j]:.1f} s over 40 px)" for j in o))
