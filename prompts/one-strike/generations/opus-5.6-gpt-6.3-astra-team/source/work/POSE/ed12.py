f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('''                if part == "LEGS" and key''','''                if part == "MASK" and key == "B_AFTER": src += [x for x in ("MASK_B_HALF1", "MASK_B_HALF2") if x in names]
                if part == "LEGS" and key''')
sub('if cn.endswith("_HI"): n["hi"] = 1;','if cn.endswith("_HI") or "_HALF" in cn: n["hi"] = cn;')
sub('    bpy.data.collections.remove(lc)\ndef build','''    for k in lc.keys():
        try: c[f"{part}_{k}"] = lc[k]
        except Exception: pass
    bpy.data.collections.remove(lc)
def cloth_rig(c, key, rig, D):
    """second armature whose REST is the pose the cloth was simulated on: cloth follows the shot's small motion through it"""
    cl = [o for o in c.objects if o.get("part") == "CLOTH"]
    if not cl: return
    import mathutils; PW = place_matrix(POSES[key]); src = bpy.data.objects.get("BODY_mesh") or next(o for o in bpy.data.objects if o.name.startswith("BODY_mesh")); me = src.data; n = len(me.vertices)
    names = [g.name for g in src.vertex_groups]; Wt = np.zeros((n, len(names)), np.float32); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = np.c_[co.reshape(-1, 3), np.ones(n)]
    for v in me.vertices:
        for g in v.groups: Wt[v.index, g.group] = g.weight
    Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-6); W4 = np.array(PW); pos = np.zeros((n, 3))
    for i, b in enumerate(names):
        if b in D: pos += Wt[:, i:i + 1] * (co @ (W4 @ np.array(D[b])).T)[:, :3]
    idx = np.arange(0, n, 2); kd = mathutils.kdtree.KDTree(len(idx)); [kd.insert(pos[i], int(i)) for i in idx]; kd.balance()
    ad = bpy.data.armatures.new(f"RIGC_{key}"); ro = bpy.data.objects.new(f"RIGC_{key}", ad); c.objects.link(ro); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ro; bpy.ops.object.mode_set(mode='EDIT')
    for b in names:
        if b in D: e = ad.edit_bones.new(b); e.head = PW @ D[b] @ J[b][0]; e.tail = PW @ D[b] @ J[b][1]
    bpy.ops.object.mode_set(mode='OBJECT'); ro.hide_render = True; ro["cloth_rig"] = 1
    for o in cl:
        m = len(o.data.vertices); q = np.empty(m * 3, np.float32); o.data.vertices.foreach_get("co", q); q = q.reshape(-1, 3); M = np.array(o.matrix_world); q = q @ M[:3, :3].T + M[:3, 3]; key3 = np.round(q / .02).astype(int); _, first, inv = np.unique(key3, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        near = np.zeros((len(first), len(names)))
        for a, i in enumerate(first):
            for _, j, d in kd.find_n(q[i], 6): near[a] += Wt[j] / (d + .02)
        near /= near.sum(1, keepdims=True); full = near[inv]
        for i, b in enumerate(names):
            lev = np.round(full[:, i] * 24).astype(int)
            if b not in D or not lev.any(): continue
            g = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
            for L in np.unique(lev[lev > 0]): g.add(np.nonzero(lev == L)[0].tolist(), L / 24, 'REPLACE')
        md = o.modifiers.new("RIGC", 'ARMATURE'); md.object = ro; o.modifiers.move(len(o.modifiers) - 1, 0)
def apply_cloth(c, key, D, frame_no):
    ro = next((o for o in c.all_objects if o.get("cloth_rig")), None)
    if not ro: return
    P0 = place_matrix(POSES[key]); D0 = solve(POSES[key]) if key not in _D0 else _D0[key]; _D0[key] = D0
    for pb in ro.pose.bones:
        r = pb.bone.matrix_local; l, q, _ = (r.inverted() @ P0 @ D[pb.name] @ D0[pb.name].inverted() @ P0.inverted() @ r).decompose(); pb.rotation_mode = 'QUATERNION'; pb.location = l; pb.rotation_quaternion = q
        pb.keyframe_insert("location", frame=frame_no); pb.keyframe_insert("rotation_quaternion", frame=frame_no)
_D0 = {}
def soft_time(c, pn, t, frame_no):
    """run the baked cloth and mane motion on the shot's real clock (t = seconds since contact / shot start)"""
    ks = c.get("CLOTH_keys_ms"); hd = {"STANCE": .5, "CLASH": .06, "AFTER": 1.2}[pn]
    for o in c.all_objects:
        sk = getattr(o.data, "shape_keys", None) if o.get("part") == "CLOTH" else None
        if sk and not sk.use_relative and len(sk.key_blocks) > 1:
            fr = [k.frame for k in sk.key_blocks]; ms = list(ks) if ks is not None and len(ks) == len(fr) else [i * 110 / (len(fr) - 1) for i in range(len(fr))]
            sk.eval_time = float(np.interp(t * 1000, ms, fr)); sk.keyframe_insert("eval_time", frame=frame_no)
        m = o.modifiers.get("HAIR_motion")
        if m and HAIRLIB(): HAIRLIB().set_time(o, max(0., min(1., t / hd)), frame=frame_no)
_hl = []
def HAIRLIB():
    if not _hl:
        try: sys.path.insert(0, P("work", "HAIR")); import hairlib; _hl.append(hairlib)
        except Exception as e: print("POSE: hairlib", e); _hl.append(None)
    return _hl[0]
def build''')
sub('hang(c, rig, D, pose);','hang(c, rig, D, pose); cloth_rig(c, key, rig, D);')
# body must exist when the cloth rig is made: move body() after it
sub('    body(w, c, rig, None if','    BODYARGS = (w, c, rig, None if')
sub('* ("LEGS" in got))\n','* ("LEGS" in got))\n')
sub('cloth_rig(c, key, rig, D);','cloth_rig(c, key, rig, D); body(*BODYARGS);')
sub("o.name.startswith(\"POSE_body\"): attach","o.name.startswith((\"POSE_body\", \"BODY_\")): attach")
sub('''        if swing and (shot''','''        apply_cloth(c, w + "_" + (base or rig["pose"]), D, f); pn = base or rig["pose"]; t = cam.time(shot, f)[0]
        if shot == "S08": t -= cam.time(shot, cam.event(shot, "contact"))[0]
        elif shot == "S09": t += cam.time("S08", cam.shots()["S08"]["frames"])[0] - cam.time("S08", cam.event("S08", "contact"))[0]
        elif shot == "S05": t -= cam.time(shot, cam.event(shot, "foot_hit"))[0]
        soft_time(c, pn, max(0, t), f)
        if swing and (shot''')
sub('def rig_of(c): return next(o for o in c.all_objects if o.type == \'ARMATURE\')','def rig_of(c): return next(o for o in c.all_objects if o.type == \'ARMATURE\' and "who" in o)')
open(f,'w').write(s)
