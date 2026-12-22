"""anim.npz -> one clean FK action BODYANIM_body on BODY's rig. No constraints, no drivers.
  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/BODYANIM/bake.py -- work/BODY/rig_v1.blend work/BODYANIM/anim_v1.blend"""
import bpy, sys, os, numpy as np
from mathutils import Matrix, Quaternion
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); a = sys.argv[sys.argv.index("--") + 1:]; src, dst = (os.path.join(ROOT, p) for p in a[:2])
bpy.ops.wm.open_mainfile(filepath=src); rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "rig" in o.name.lower()); bones = rig.data.bones
Z = np.load(os.path.join(ROOT, "work", "BODYANIM", "anim.npz")); names = [str(n) for n in Z["names"]]; Fr, P = Z["F"].astype(float), Z["P"].astype(float); N = Fr.shape[1]; pose = {}
missing = [b.name for b in bones if b.name not in names]; print("bones left at rest:", missing)
def homo(R, p): M = np.zeros((len(R), 4, 4)); M[:, :3, :3] = R; M[:, :3, 3] = p; M[:, 3, 3] = 1; return M
def inv(M): R = np.swapaxes(M[:, :3, :3], 1, 2); return homo(R, -np.einsum("nij,nj->ni", R, M[:, :3, 3]))
rest = {b.name: np.array(b.matrix_local) for b in bones}; act = bpy.data.actions.new("BODYANIM_body"); rig.animation_data_create(); rig.animation_data.action = act; act.use_fake_user = True
order = []; todo = [b for b in bones if b.parent is None]
while todo: b = todo.pop(0); order.append(b); todo += list(b.children)
worst = {}; fr = np.arange(1, N + 1, dtype=np.float32)
def curve(path, i, v, grp):
    fc = act.fcurve_ensure_for_datablock(rig, path, index=i, group_name=grp); fc.keyframe_points.clear(); 
    if np.ptp(v) < 1e-7: fr_, v = fr[[0, -1]], v[[0, -1]]
    else: fr_ = fr
    fc.keyframe_points.add(len(fr_)); co = np.empty(2 * len(fr_), np.float32); co[0::2] = fr_; co[1::2] = v; fc.keyframe_points.foreach_set("co", co); fc.keyframe_points.foreach_set("interpolation", np.full(len(fr_), 1, np.int32)); fc.update()
for b in order:
    par = pose[b.parent.name] if b.parent else np.repeat(np.eye(4)[None], N, 0); rl = np.linalg.inv(rest[b.parent.name]) @ rest[b.name] if b.parent else rest[b.name]; base = par @ rl
    if b.name in names: k = names.index(b.name); M = homo(Fr[k], P[k]); L = inv(base) @ M
    else: L = np.repeat(np.eye(4)[None], N, 0)
    pb = rig.pose.bones[b.name]; pb.rotation_mode = "QUATERNION"; q = np.array([Matrix(m[:3, :3]).to_quaternion()[:] for m in L])
    for i in range(1, N):
        if q[i] @ q[i - 1] < 0: q[i] = -q[i]
    loc = L[:, :3, 3]; g = b.name
    for i in range(4): curve(f'pose.bones["{b.name}"].rotation_quaternion', i, q[:, i], g)
    if b.name == "pelvis":
        for i in range(3): curve(f'pose.bones["{b.name}"].location', i, loc[:, i], g)
        T = L
    else: worst[b.name] = float(np.abs(loc).max()); T = L.copy(); T[:, :3, 3] = 0
    pose[b.name] = base @ T
for k in Z.files:                                             # pressure on the skin, 0..1, custom properties on the rig object: press_L, press_R, grip_R, pinch_R
    if k.startswith("skin_"): rig[k[5:]] = 0.; curve(f'["{k[5:]}"]', 0, Z[k].astype(float), "skin pressure")
w = sorted(worst.items(), key=lambda x: -x[1])[:5]; print("joint gaps closed by FK (m):", [(k, round(v, 6)) for k, v in w]); assert w[0][1] < .0005, "solver chain does not match the rig"
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT"): bpy.data.objects.remove(o)
for x in list(bpy.data.actions):
    if x != act: bpy.data.actions.remove(x)
sc = bpy.context.scene; sc.frame_start, sc.frame_end, sc.render.fps = 1, N, 30; c = bpy.data.collections.get("BODY") or bpy.data.collections.new("BODY")
if c.name not in [x.name for x in sc.collection.children]: sc.collection.children.link(c)
for o in bpy.data.objects:
    if o.name not in c.objects and not any(o.name in x.objects for x in c.children_recursive): c.objects.link(o)
    if o.name in sc.collection.objects: sc.collection.objects.unlink(o)
sc.frame_set(1); dg = bpy.context.evaluated_depsgraph_get()
for f in (1, 330, 1040, 1500):                                # the action must reproduce the solver inside Blender
    sc.frame_set(f); e = max((rig.pose.bones[n].head - __import__("mathutils").Vector(P[k][f - 1])).length for k, n in enumerate(names)); print(f"frame {f}: worst bone position error in Blender {e * 1000:.4f} mm"); assert e < .0008
print("skin pressure:", {k: [round((sc.frame_set(f), rig[k])[1], 2) for f in (20, 118, 335, 1040, 1300)] for k in ("press_L", "press_R", "grip_R", "pinch_R")}); sc.frame_set(1); tmp = dst.replace(".blend", "_tmp.blend"); bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True); os.replace(tmp, dst); print("SAVED", dst, len(act.layers), "layer")
