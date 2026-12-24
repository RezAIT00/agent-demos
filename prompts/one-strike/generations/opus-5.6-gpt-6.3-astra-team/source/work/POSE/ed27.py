p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a[:70]); s=s.replace(a,b)
r('if getattr(o.data, "shape_keys", None): n.data = o.data.copy()','if getattr(o.data, "shape_keys", None) or part == "CLOTH": n.data = o.data.copy()      # cloth gets new weights, they live in the mesh')
r('key3 = np.round(q / .02).astype(int)','key3 = np.round(q / .008).astype(int); loose = any(x in o.name for x in ("tail", "sash", "fray"))')
r('''        for a, i in enumerate(first):
            for _, j, d in kd.find_n(q[i], 6): near[a] += Wt[j] / (d + .02)
''','''        if loose: near[:, names.index("pelvis")] = 1.0          # the torn tail / sash hangs from the belt only
        else:
            for a, i in enumerate(first):
                h = kd.find_n(q[i], 8); near[a] = (1 / (np.array([x[2] for x in h]) + .02)) @ Wt[[x[1] for x in h]]
''')
r('lev = np.round(full[:, i] * 24).astype(int)','lev = np.round(full[:, i] * 200).astype(int)')
r("L / 24, 'REPLACE'","L / 200, 'REPLACE'")
r('def soft_time(','''FOLLOW = {0: ("L", .6), 1: ("L", .8), 2: ("L", .4), 5: ("R", .4), 6: ("R", .95)}
def follow_thigh(c, D, D0, frame_no):
    """the laid skirt panels turn with the thigh under them when a shot moves the hips"""
    for o in c.all_objects:
        i = o.name.split("kusazuri_")[-1][:1] if "kusazuri_" in o.name else ""
        if not i.isdigit() or int(i) not in FOLLOW or o.get("hang_axis") is None: continue
        sd, k = FOLLOW[int(i)]; ax = Vector(o["hang_axis"]); pv = Vector(o["pivot"]); rel = lambda X: (X["pelvis"].inverted() @ X["thigh." + sd]).to_3x3(); q = (rel(D) @ rel(D0).inverted()).to_quaternion()
        if q.w < 0: q.negate()
        th = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(ax), q.w) * k
        if "laid_base" not in o: o["laid_base"] = [x for r_ in o.matrix_basis for x in r_]
        b = list(o["laid_base"]); B = Matrix([b[j:j + 4] for j in range(0, 16, 4)]); o.rotation_mode = 'QUATERNION'; o.matrix_basis = Matrix.Translation(pv) @ Matrix.Rotation(th, 4, ax) @ Matrix.Translation(-pv) @ B
        o.keyframe_insert("location", frame=frame_no); o.keyframe_insert("rotation_quaternion", frame=frame_no)
def soft_time(''')
r('''D, f); pn = base or rig["pose"]; t = cam.time(shot, f)[0]''','''D, f); pn = base or rig["pose"]; t = cam.time(shot, f)[0]
        follow_thigh(c, D, _D0.get(w + "_" + pn) or solve(POSES[w + "_" + pn]), f)''')
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
