"""Builds the BODY collection: armature (one free bone per MHR joint, baked keys), hands, clothes, shoes, head.  Parts are read from *_final.npz.
  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/BODY/build_body.py -- work/BODY/test.blend [--parts hands,clothes,shoes,head]"""
import bpy, sys, os, numpy as np, time; from mathutils import Matrix
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); HERE = ROOT + "/work/BODY"; sys.path.insert(0, HERE); av = sys.argv[sys.argv.index("--") + 1:]; DST = os.path.join(ROOT, av[0]); PARTS = av[av.index("--parts") + 1].split(",") if "--parts" in av else ["hands", "clothes", "shoes", "head"]; t0 = time.time()
for x in list(bpy.data.objects): bpy.data.objects.remove(x)
for x in list(bpy.data.collections): bpy.data.collections.remove(x)
import body_mats as BM
sc = bpy.context.scene; co = bpy.data.collections.new("BODY"); sc.collection.children.link(co); sc.frame_start, sc.frame_end, sc.render.fps = 1, 1800, 30
jz = np.load(HERE + "/joints.npz"); M, T, rest = jz["M"].astype(float), jz["T"].astype(float), jz["rest"]; N = len(M); names = [str(x) for x in np.load(ROOT + "/assets/other/mhr/rig.npz")["joint_names"]]; J = {n: i for i, n in enumerate(names)}; mir = np.array([J[("l_" + n[2:]) if n[:2] == "r_" else ("r_" + n[2:]) if n[:2] == "l_" else n] for n in names])
used = set(); objs = []; FR = np.arange(1, N + 1, dtype=np.float32)
def keys(act, owner, path, i, v, grp=None):
    v = np.asarray(v, np.float32); fc = act.fcurve_ensure_for_datablock(owner, path, index=i, group_name=grp) if grp else act.fcurve_ensure_for_datablock(owner, path, index=i)
    fr = FR
    if np.ptp(v) < 1e-7: fr, v = FR[[0, -1]], v[[0, -1]]
    else:   # drop keys that lie on the straight line between their neighbours
        d = np.abs(v[1:-1] - .5 * (v[:-2] + v[2:])) > 1e-7; k = np.concatenate(([True], d, [True])); k[1:] |= k[:-1] & False; fr, v = FR[k], v[k]
    fc.keyframe_points.add(len(fr)); c = np.empty(2 * len(fr), np.float32); c[0::2] = fr; c[1::2] = v; fc.keyframe_points.foreach_set("co", c); fc.keyframe_points.foreach_set("interpolation", np.full(len(fr), 1, np.int32)); fc.update()
def add_mesh(name, v, polys, mats, W, uvs=None, key=None, val=None, smooth=True):
    """polys: list of (int array k x 3 or k x 4, material index). uvs: dict name -> list of per-corner arrays matching polys (None = zeros). W: csr verts x 127"""
    me = bpy.data.meshes.new("BODY_" + name); nl = sum(p.size for p, _ in polys); nf = sum(len(p) for p, _ in polys); me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel()); me.loops.add(nl); me.loops.foreach_set("vertex_index", np.concatenate([p.ravel() for p, _ in polys]).astype(np.int32)); me.polygons.add(nf)
    ls = []; o = 0
    for p, _ in polys: ls.append(o + np.arange(len(p)) * p.shape[1]); o += p.size
    me.polygons.foreach_set("loop_start", np.concatenate(ls).astype(np.int32)); me.polygons.foreach_set("material_index", np.concatenate([np.full(len(p), m) for p, m in polys]).astype(np.int32)); me.polygons.foreach_set("use_smooth", np.full(nf, smooth)); me.update(calc_edges=True)
    for un, parts in (uvs or {}).items():
        l = me.uv_layers.new(name=un); l.data.foreach_set("uv", np.concatenate([(np.zeros((p.size, 2)) if q is None else np.asarray(q)).reshape(-1, 2) for (p, _), q in zip(polys, parts)]).astype(np.float32).ravel())
    for m in mats: me.materials.append(m)
    if me.validate(verbose=False): print("!! mesh repaired:", name)
    ob = bpy.data.objects.new("BODY_" + name, me); co.objects.link(ob); objs.append(ob); Wc = W.tocsc()
    for j in np.nonzero(np.diff(Wc.indptr))[0]:
        a, b = Wc.indptr[j], Wc.indptr[j + 1]; g = ob.vertex_groups.new(name=names[j]); used.add(int(j)); ix, w = Wc.indices[a:b], Wc.data[a:b]; q = np.round(w * 2048) / 2048; o_ = np.argsort(q); ix, q = ix[o_], q[o_]; u, s = np.unique(q, return_index=True)
        for x, s0, s1 in zip(u, s, np.append(s[1:], len(q))):
            if x > 0: g.add(ix[s0:s1].tolist(), float(x), "REPLACE")
    if key is not None:
        ob.shape_key_add(name="Basis"); base = np.asarray(v, np.float32); kd = me.shape_keys; kd.name = "BODY_" + name; act = bpy.data.actions.new("BODY_" + name + "_keys"); kd.animation_data_create(); kd.animation_data.action = act
        for i, k in enumerate(key):
            sk = ob.shape_key_add(name=f"k{i:02d}", from_mix=False); sk.data.foreach_set("co", (base + k).astype(np.float32).ravel()); sk.slider_min, sk.slider_max = -10, 10; keys(act, kd, f'key_blocks["k{i:02d}"].value', 0, val[:, i])
    m = ob.modifiers.new("BODY_arm", "ARMATURE"); return ob
def prop(ob, name, v):
    ob[name] = float(v[0]); act = ob.animation_data.action if ob.animation_data and ob.animation_data.action else None
    if act is None: act = bpy.data.actions.new(ob.name + "_props"); ob.animation_data_create(); ob.animation_data.action = act
    keys(act, ob, f'["{name}"]', 0, v)
import scipy_free as SF
def rel(a, b): return np.einsum("nji,njk->nik", M[:, a], M[:, b])
def bend(a, b): t = np.trace(rel(a, b), axis1=1, axis2=2); return np.arccos(np.clip((t - 1) / 2, -1, 1))
if "hands" in PARTS:
    z = np.load(HERE + "/hands_final.npz"); X = np.array([-1., 1, 1])
    for s in "rl":
        L = s == "l"; v = z["v"] * (X if L else 1); W = SF.csr(z["Wd"], z["Wi"], z["Wp"], 127, mir if L else None); k = z["key_" + s] * (X.astype(np.float32) if L else 1); tri, nq, hq = z["f"], z["nq"], z["hq"]; uv, nuv = z["uv"], z["nuv"]
        if L: tri, uv, nq, nuv, hq = tri[:, ::-1], uv[:, ::-1], nq[:, ::-1], nuv[:, ::-1], hq[:, ::-1]
        ob = add_mesh("hand_" + s, v, [(tri, 0), (nq, 1), (hq, 2)], [BM.skin(s), BM.nail(), BM.hair()], W, dict(uv=[uv, None, None], nail=[None, nuv, None]), k, z["val_" + s])
        fl = np.mean([bend(J[f"{s}_{f}1"], J[f"{s}_{f}2"]) for f in ("index", "middle", "ring", "pinky")], 0); prop(ob, "flex", np.clip(fl / 1.5, 0, 1)); g_ = lambda k: jz[k] if k in jz.files else np.zeros(N, np.float32); prop(ob, "press", np.maximum(z["hold"], g_("skin_pinch_R")) if s == "r" else z["hold"] * 0); prop(ob, "pale", np.maximum(g_("skin_press_R"), g_("skin_grip_R")) if s == "r" else g_("skin_press_L"))
for part, fn in (("clothes", "clothes_final.npz"), ("shoes", "shoes_final.npz"), ("head", "head_final.npz")):
    if part in PARTS and os.path.exists(f"{HERE}/{fn}"): import build_parts as BP; getattr(BP, part)(np.load(f"{HERE}/{fn}", allow_pickle=False), add_mesh, BM, SF, dict(M=M, T=T, J=J, mir=mir, rest=rest, prop=prop, bend=bend, objs=objs, light_hands="hands" not in PARTS))
# ---------- armature: every joint is a free bone (no parents), rest orientation = world axes, so basis = the joint's world transform about its head
ad = bpy.data.armatures.new("BODY_rig"); rig = bpy.data.objects.new("BODY_rig", ad); co.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="EDIT")
for j in sorted(used): e = ad.edit_bones.new(names[j]); e.head = rest[j]; e.tail = rest[j] + np.array([0, .03, 0]); e.roll = 0
bpy.ops.object.mode_set(mode="OBJECT"); act = bpy.data.actions.new("BODY_body"); rig.animation_data_create(); rig.animation_data.action = act; rig.hide_render = True
def quat(R):
    q = np.empty((len(R), 4)); K = np.empty((len(R), 4, 4)); m = R; K[:, 0, 0] = m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2]; K[:, 1, 1] = m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2]; K[:, 2, 2] = m[:, 1, 1] - m[:, 0, 0] - m[:, 2, 2]; K[:, 3, 3] = m[:, 2, 2] - m[:, 0, 0] - m[:, 1, 1]
    for a, b, x in ((0, 1, m[:, 2, 1] - m[:, 1, 2]), (0, 2, m[:, 0, 2] - m[:, 2, 0]), (0, 3, m[:, 1, 0] - m[:, 0, 1]), (1, 2, m[:, 1, 0] + m[:, 0, 1]), (1, 3, m[:, 0, 2] + m[:, 2, 0]), (2, 3, m[:, 2, 1] + m[:, 1, 2])): K[:, a, b] = K[:, b, a] = x
    w, v = np.linalg.eigh(K); q = v[:, :, -1]; s = np.cumprod(np.concatenate(([1. if q[0, 0] >= 0 else -1.], np.where((q[1:] * q[:-1]).sum(1) < 0, -1., 1.)))); return q * s[:, None]
for j in sorted(used):
    B = np.array(ad.bones[names[j]].matrix_local)[:3, :3]; R = B.T @ M[:, j] @ B; q = quat(R); l = (np.einsum("nij,j->ni", M[:, j], rest[j]) + T[:, j] - rest[j]) @ B; pb = rig.pose.bones[names[j]]; pb.rotation_mode = "QUATERNION"; g = names[j]
    for i in range(4): keys(act, rig, f'pose.bones["{g}"].rotation_quaternion', i, q[:, i], g)
    for i in range(3): keys(act, rig, f'pose.bones["{g}"].location', i, l[:, i], g)
for o in objs:
    for m in o.modifiers:
        if m.type == "ARMATURE": m.object = rig; m.use_deform_preserve_volume = False
if "hands" not in PARTS:
    for o in objs:
        if o.name.startswith(("BODY_hand_", "BODY_sleeves")): o.visible_glossy = False   # never in a reflection (user's no-hands rule); shadow stays complete
print("built", len(objs), "objects,", len(used), "bones", round(time.time() - t0, 1), "s", flush=True)
# ---------- check: Blender's deformation against numpy at three frames
if "hands" in PARTS:
    for fr in (30, 345, 1040):
        sc.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get(); ob = bpy.data.objects["BODY_hand_r"].evaluated_get(dg); me = ob.to_mesh(); q = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", q); q = q.reshape(-1, 3); r = z["v"] + np.tensordot(z["val_r"][fr - 1], z["key_r"], 1); W = SF.csr(z["Wd"], z["Wi"], z["Wp"], 127); e = SF.skin(W, M[fr - 1], T[fr - 1], r); print("frame", fr, "Blender vs numpy max mm", round(float(np.abs(e - q).max() * 1000), 3)); ob.to_mesh_clear()
sc.frame_set(1); bpy.data.orphans_purge(do_recursive=True); tmp = DST.replace(".blend", "_tmp.blend"); bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, relative_remap=True); os.replace(tmp, DST); print("SAVED", DST, round(os.path.getsize(DST) / 2**20, 1), "MB", round(time.time() - t0, 1), "s")
