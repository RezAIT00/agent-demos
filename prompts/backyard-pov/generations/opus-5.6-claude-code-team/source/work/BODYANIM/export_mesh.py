"""BODY's rig .blend -> work/BODYANIM/body_mesh.npz (rest vertices, triangles, skin weights, material index, rest bone matrices). Run through tools/q.py cpu."""
import bpy, sys, os, json, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); src = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, src)); rig = next(o for o in bpy.data.objects if o.type == "ARMATURE"); print("RIG", rig.name, rig.matrix_world, len(rig.data.bones)); bones = [b.name for b in rig.data.bones]
out = dict(bones=np.array(bones), rest=np.array([np.array(b.matrix_local) for b in rig.data.bones]), parent=np.array([bones.index(b.parent.name) if b.parent else -1 for b in rig.data.bones])); V, F, W, O, n0 = [], [], [], [], 0; names = []
for o in bpy.data.objects:
    if o.type != "MESH": continue
    arm = [m for m in o.modifiers if m.type == "ARMATURE"]; print("MESH", o.name, len(o.data.vertices), "arm" if arm else "-", [m.type for m in o.modifiers], "hidden" if o.hide_render else "", [m.name if m else None for m in o.data.materials])
    if not arm: continue
    me = o.data; M = np.array(rig.matrix_world.inverted() @ o.matrix_world); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    me.calc_loop_triangles(); f = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("vertices", f); w = np.zeros((len(v), len(bones)), np.float32); gi = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}
    for q in me.vertices:
        for g in q.groups:
            if g.group in gi: w[q.index, gi[g.group]] = g.weight
    s = w.sum(1, keepdims=True); print("   unweighted", int((s < 1e-4).sum())); w = w / np.maximum(s, 1e-6); V.append(v); F.append(f.reshape(-1, 3) + n0); W.append(w); O.append(np.full(len(v), len(names))); names.append(o.name); n0 += len(v)
np.savez_compressed(os.path.join(ROOT, "work", "BODYANIM", "body_mesh.npz"), V=np.concatenate(V).astype(np.float32), F=np.concatenate(F), W=np.concatenate(W), O=np.concatenate(O), objects=np.array(names), **out); print("SAVED", n0)
for a in bpy.data.actions: print("ACTION", a.name, a.frame_range[:])
