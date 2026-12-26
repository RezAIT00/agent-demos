"""team rule: a flying drop in frame N+1 must overlap its place in frame N by at least half (measured on screen).
blender -b x.blend --python overlap.py -- f1,f2,.."""
import bpy, sys, numpy as np
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
s = bpy.context.scene; fr = [int(v) for v in sys.argv[sys.argv.index("--")+1].split(",")]; NAMES = ("FR_rush", "FR_shell", "FR_near", "FR_streak")
for g in bpy.data.node_groups:          # landed drops are deleted per frame and that shifts the numbering: keep them, or drops get compared with their neighbours
    for n in g.nodes:
        if n.type == "DELETE_GEOMETRY":
            for l in list(n.inputs["Selection"].links): g.links.remove(l)
            n.inputs["Selection"].default_value = False
bb = {}
def grab(f, R0=None, k0=None):
    global LAST
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); cam = s.camera; R = np.linalg.inv(np.array(cam.matrix_world)); k = 18./cam.data.lens; W_ = np.array(cam.matrix_world); W_[:3, :3] = W_[:3, :3] if R0 is None else R0; R = np.linalg.inv(W_); k = k0 or k; LAST = (W_[:3, :3].copy(), k); out = {}      # a turn of the camera moves the whole picture alike, it does not count
    for it in dg.object_instances:
        if not it.is_instance or not it.parent: continue
        n = it.parent.original.name
        if not n.startswith(NAMES) or it.parent.original.hide_render: continue
        o = it.object; b = bb.get(o.name)
        if b is None: b = bb[o.name] = np.c_[np.array(o.bound_box), np.ones(8)]
        q = (R@np.array(it.matrix_world)@b.T).T; c = q.mean(0); d = -c[2]
        if d < .3 or (-q[:, 2]).min() < .05: continue
        p = np.c_[q[:, 0]/(-q[:, 2]*k*.8)*540, q[:, 1]/(-q[:, 2]*k)*675]; out[(n, tuple(it.persistent_id))] = p
    return out
for f in fr:
    A = grab(f); B = grab(f+1, *LAST); res = {}
    for key in A.keys() & B.keys():
        a, b = A[key], B[key]; ca, cb = a.mean(0), b.mean(0)
        if abs(ca[0]) > 560 or abs(ca[1]) > 700: continue
        v = cb-ca; L = np.linalg.norm(v)
        if L < 1.: continue          # resting or parked
        else: u = v/L; ea, eb = np.ptp(a@u), np.ptp(b@u); ov = 1-L/max((ea+eb)/2, 1e-6)
        size = max(np.ptp(a[:, 0]), np.ptp(a[:, 1])); res.setdefault(key[0], []).append((ov, size))
    for n, v in sorted(res.items()): v = np.array(v); big = v[v[:, 1] > 25]; print("OVER f%d %s: on screen %d, over 25 px %d, of these under half overlap %d (%.0f%%), median overlap %.2f" % (f, n, len(v), len(big), (big[:, 0] < .5).sum() if len(big) else 0, 100*(big[:, 0] < .5).mean() if len(big) else 0, np.median(big[:, 0]) if len(big) else 1))
