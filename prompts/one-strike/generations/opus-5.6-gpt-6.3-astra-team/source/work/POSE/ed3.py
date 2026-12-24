f='core/samurai.py'; s=open(f).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
sub('import bpy, os, sys, math, json, copy','import bpy, os, sys, math, json, copy, time as _time\nimport numpy as np')
sub('d=(-.80, .30, -.42), e=(-.35, 0, .9))','d=(-.84, .36, -.33), e=(-.30, 0, .92))')
sub('pole = V(pole) if pole else (W - fd * l2) - (S + W) / 2','natural = (W - fd * l2) - (S + W) / 2; ax = (W - S).normalized(); natural -= ax * natural.dot(ax)\n        if pole: q = V(pole); q -= ax * q.dot(ax); pole = natural.normalized() * .55 + q.normalized() * .6\n        else: pole = natural')
# clash offsets for animation
sub('p, d, e = clash_sword(pose["clash"], pose.get("contact", CONTACT)); r = i.to_3x3()','''p, d, e = clash_sword(pose["clash"], pose.get("contact", CONTACT)); r = i.to_3x3()
        p = p + e * pose.get("sword_in", 0) + Vector(pose.get("sword_off", (0, 0, 0))); q = Matrix.Rotation(pose.get("sword_back", 0), 3, d.cross(e)) ; d, e = q.transposed() @ d, q.transposed() @ e''')
sub('else: w = pose["sword"]; D["sword"] = sword_matrix(V(w["p"]), V(w["d"]), V(w["e"]))','else: w = pose["sword"]; D["sword"] = Matrix.Translation(V(pose.get("sword_shift", (0, 0, 0)))) @ sword_matrix(V(w["p"]), V(w["d"]), V(w["e"]))')
sub('''m = D["saya"]; gp = Vector((.05, .02, .045)); gd = Vector((-.55, -.35, -.75))''','''m = D["saya"]; gg = g.get("SAYA_L", dict(p=(.05, .02, .045), d=(-.55, -.35, -.75))); gp = Vector(gg["p"]); gd = Vector(gg["d"])''')
sub('if k in g and isinstance(v, dict)','if isinstance(v, dict) and ("wrist" in v or "p" in v)')
sub('d=v.get("forearm_dir", v.get("d")))','d=v.get("forearm_dir", v.get("d")), **{a: b for a, b in v.items() if a.startswith("hand")})')
# armature modifier: reuse the part's own
sub('''        for m in [m for m in o.modifiers if m.type == 'ARMATURE']: o.modifiers.remove(m)
''','')
sub('''        m = o.modifiers.new("RIG", 'ARMATURE'); m.object = rig; o.modifiers.move(len(o.modifiers) - 1, 0); return''','''        own = [m for m in o.modifiers if m.type == 'ARMATURE']
        for m in own: m.object = rig
        if not own: m = o.modifiers.new("RIG", 'ARMATURE'); m.object = rig; m.use_deform_preserve_volume = True; o.modifiers.move(len(o.modifiers) - 1, 0)
        return''')
sub('''    pose = POSES[key]; rig.matrix_world''','''    pose = POSES[key]; hs = {"R", "SAYA_L"} if pose["hands"] == "draw" else {"R", "L"}
    for o in list(c.objects):
        if o.get("hand") and str(o["hand"]) not in hs and not (part_is_px(o)): bpy.data.objects.remove(o)
    rig.matrix_world''')
sub('def build(key, out=True):','def part_is_px(o): return o.name.startswith("POSE_px")\ndef build(key, out=True):')
sub('D = solve(pose, rep); apply(rig, D);','D = solve(pose, rep); apply(rig, D); hang(c, rig, D, pose);')
sub('''            r = build(k); f =''','''            r = build(k); save_json(k, r)
        if any("CLASH" in k for k in keys):
            I = Matrix.Identity(4); m = {w: place_matrix(POSES[w + "_CLASH"]) @ solve(POSES[w + "_CLASH"])["sword"] for w in "AB"}
            json.dump(dict(contact=list(CONTACT["p"]), normal_A_to_B=list(Vector(CONTACT["n"]).normalized()), **{w: [list(r) for r in m[w]] for w in "AB"}), open(P("core", "clash.json"), "w"))
''' + '#CUT ')
import re
i=s.index('#CUT '); s=s[:i].rstrip()+'\n'
sub('SKIP = set()\n','''SKIP = set()
def save_json(k, r):
    f = P("core", "anchors.json"); lk = f + ".lock"
    for _ in range(200):
        try: h = os.open(lk, os.O_CREAT | os.O_EXCL); break
        except OSError: _time.sleep(.05)
    else: h = None
    try:
        d = json.load(open(f)) if os.path.exists(f) else {}; d[k] = r; json.dump(d, open(f, "w"), indent=1)
    finally:
        if h is not None: os.close(h); os.remove(lk)

# ------------------------------------------------------------------ hanging pieces: gravity + body collision about obj["pivot"]
# capsules in rest space: bone, a, b, radius a, radius b  (body + under-robe + plates that sit under the hanging piece)
def capsules():
    C = [("pelvis", (0, 0, .90), (0, 0, 1.04), .150, .150), ("spine", (0, 0, 1.04), (0, 0, 1.22), .150, .160)]
    for s, x in (("L", 1), ("R", -1)):
        t, tt, _ = J["thigh." + s]; k, kt, _ = J["shin." + s]; u, ut, _ = J["upperarm." + s]; f, ft, _ = J["forearm." + s]
        C += [("thigh." + s, t, tt, .112, .082), ("shin." + s, k, kt, .080, .062), ("upperarm." + s, u + (ut - u) * .05, ut, .085, .062), ("forearm." + s, f, ft, .062, .048)]
    return C
def hang(c, rig, D, pose, frame_no=None, sway=None, cache={}):
    """rotate every rigid piece that has a pivot so that it hangs, pushed out by the limbs under it"""
    caps = [(b, np.array(D[b] @ Vector(a)), np.array(D[b] @ Vector(e)), ra, rb) for b, a, e, ra, rb in capsules()]
    for o in c.all_objects:
        if o.get("pivot") is None or o.parent_type != 'BONE' or o.get("noswing"): continue
        b = o.parent_bone; B = np.array(D[b]); pv = np.array(list(o["pivot"])); k = o.name_full
        if k not in cache:
            base = [list(r) for r in o.matrix_basis]; me = o.data; n = len(me.vertices) if o.type == 'MESH' else 0
            if n: a = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3)
            else: a = np.array([list(v) for v in o.bound_box])
            a = a @ np.array(base)[:3, :3].T + np.array(base)[:3, 3]; step = max(1, len(a) // 160); a = a[::step]; q = a - a.mean(0); _, _, vt = np.linalg.svd(q, full_matrices=False)
            hd = a.mean(0) - pv; hd /= max(1e-6, np.linalg.norm(hd)); nrm = vt[2]; ax = o.get("axis"); ax = np.array(list(ax)) if ax is not None else np.cross(hd, nrm); cache[k] = (Matrix(base), a - pv, hd, ax / max(1e-6, np.linalg.norm(ax)), max(np.linalg.norm(a - pv, axis=1)))
        base, pts, hd, ax, size = cache[k]; free = bool(o.get("free")) or "tassel" in o.name.lower() or "cord" in o.name.lower(); R = np.eye(3); Bi = B[:3, :3]; P0 = Bi @ pv + B[:3, 3]; ang = 0.0; skip = {"clav": ("spine",)}.get(b.split(".")[0], ())
        lim = math.radians(o.get("limit", 95)); down = np.array((0, 0, -1.0)); dang = .5; best = 0.0
        def state(R):
            w = (pts @ R.T) @ Bi.T + P0; dep = np.zeros(len(w)); 
            for cb, a, e, ra, rb in caps:
                if cb == b and cb not in ("pelvis",) or cb in skip: continue
                ab = e - a; t = np.clip(((w - a) @ ab) / (ab @ ab), 0, 1); cl = a + t[:, None] * ab; r = ra + (rb - ra) * t; dep = np.maximum(dep, r - np.linalg.norm(w - cl, axis=1))
            return w, dep
        near = np.linalg.norm(pts, axis=1) > size * .3
        def cost(th):
            Rt = np.array(Matrix.Rotation(th, 3, Vector(ax))); w, dep = state(Rt); g = (Bi @ Rt @ hd) @ down; return -g + 60 * float((dep[near] ** 2).mean() ** .5) + .02 * th * th, Rt
        if free: q = Vector(Bi @ hd).rotation_difference(Vector(down)); Rb = Matrix(Bi).transposed() @ q.to_matrix() @ Matrix(Bi); R = np.array(Rb)
        else:
            ts = np.linspace(-lim, lim, 41); cs = [cost(t)[0] for t in ts]; t0 = ts[int(np.argmin(cs))]
            ts = np.linspace(t0 - lim / 20, t0 + lim / 20, 13); cs = [cost(t)[0] for t in ts]; t0 = ts[int(np.argmin(cs))]
            if sway: t0 += sway(o, k)
            R = cost(t0)[1]
        M = Matrix.Translation(Vector(pv)) @ Matrix(R).to_4x4() @ Matrix.Translation(-Vector(pv)) @ base; o.rotation_mode = 'QUATERNION'; o.matrix_basis = M
        if frame_no is not None: o.keyframe_insert("location", frame=frame_no); o.keyframe_insert("rotation_quaternion", frame=frame_no)

# ------------------------------------------------------------------ motion per shot (pure function of the frame, baked to one linear key per frame)
def _n(T, seed, *fs): return sum(math.sin(2 * math.pi * f * T + seed * (1.7 + i * 2.3)) / (1 + i * .6) for i, f in enumerate(fs)) / len(fs)
def _s(x): x = max(0., min(1., x)); return x * x * (3 - 2 * x)
def _add(p, k, d): p[k] = tuple(a + b for a, b in zip(p[k], d))
def pose_at(w, shot, f, base=None, cam=None):
    """the pose dict of fighter w ('A'/'B') at film frame f of a shot"""
    if cam is None: import cam
    info = cam.shots()[shot]; ev = info.get("events", {}); N = info["frames"]; T, dt = cam.time(shot, f); u = (f - 1) / max(1, N - 1)
    key = w + "_" + (base or info.get("pose") or ("AFTER" if shot == "S10" else "CLASH" if shot in ("S05", "S08", "S09") else "STANCE")); p = copy.deepcopy(POSES[key]); sd = 1.0 if w == "A" else 2.0
    if shot in ("S01", "S02", "S03", "S04", "S07"):        # held breath: coil down a few mm, chest swells, a slow lean in
        b = math.sin(2 * math.pi * (f / 24) / 4.2 + sd); _add(p, "pelvis", (.010 * u, 0, -.010 * u)); _add(p, "chest", (0, 1.0 * u - .7 * b, 0)); _add(p, "head", (.8 * u * (1 if w == "A" else -1), 1.6 * u + .3 * b, .5 * _n(f / 24, sd, .21, .37)))
        _add(p, "spine", (0, .5 * b, 0))
        if "sword" in p and not p.get("sheathed"): p["sword"]["p"] = tuple(a + d for a, d in zip(p["sword"]["p"], (.010 * u, 0, -.010 * u + .004 * b)))
    if shot == "S04" and w == "A":
        a, b = ev.get("tsuba_click", 10), ev.get("blade_out", 16); x = max(0, f - b) / max(1, N - b); p["drawn"] = .011 * _s((f - a) / 4) + .34 * x ** 1.7; k = _s(x)
        sy = p["saya"]; sy["p"] = tuple(m + d for m, d in zip(sy["p"], (-.030 * k, .010 * k, -.004 * k))); _add(p, "pelvis_r", (6 * k, 0, 0)); _add(p, "chest", (-3 * k, 1 * k, 0))
    if shot == "S05" and w == "A":                         # the step: the front foot stamps down, the hips arrive behind it
        T0 = cam.time(shot, ev.get("foot_hit", 7))[0]; t = T - T0; F, L, y, h = p["footR"]
        if t < 0: p["footR"] = (F + 2.2 * t, L, y, -10 * min(1, -t / .02)); p["liftR"] = -t * 3.4
        back = .15 * math.exp(-t / .07) if t > 0 else .15 - 2.1 * t; back = min(back, .24)
        _add(p, "pelvis", (-back, 0, .16 * back - .012 * math.sin(min(1, max(0, t) / .05) * math.pi))); p["sword_off"] = (-back * .9, 0, .25 * back); p["sword_back"] = .9 * min(1, back / .2)
    if shot in ("S08", "S09"):
        cb = cam.time("S08", cam.event("S08", "contact"))[0]; t = T - cb if shot == "S08" else cam.time("S08", cam.shots()["S08"]["frames"])[0] - cb + T; e = p["clash"]
        if t < 0: p["sword_in"] = -7.0 * -t * .5; p["sword_back"] = 1.15 * (1 - math.exp(t / .045)) * 1.3; _add(p, "pelvis", (-2.0 * -t - .035, 0, .03 * min(1, -t / .03))); _add(p, "chest", (0, -8 * min(1, -t / .03), 0))
        else:
            sh = math.exp(-t / .016); p["sword_in"] = 0; o = .0045 * sh * math.sin(2 * math.pi * 62 * t); n = Vector(CONTACT["n"]).normalized(); p["sword_off"] = tuple(n * o + Vector((0, 0, .0008 * _n(t, 3, 7.3, 11.9))) * (1 - sh))
            pr = math.exp(-t / .030); _add(p, "pelvis", (-.035 * pr + .0015 * _n(t, sd, 5, 8.3), 0, -.012 * (1 - pr))); _add(p, "chest", (0, 2.5 * math.sin(min(1, t / .04) * math.pi) * pr + .25 * _n(t, sd, 9.1, 13.7), 0)); _add(p, "head", (0, 5 * math.sin(min(1, t / .05) * math.pi) * math.exp(-t / .04) + .3 * _n(t, sd + 1, 8.2, 12.1), .2 * _n(t, sd, 7.7)))
    if shot == "S10":
        br = math.sin(2 * math.pi * T / (2.3 if w == "A" else 1.9) + sd)
        if w == "A": g = math.exp(-T / .28); _add(p, "pelvis", (.045 * -g, 0, .012 * g + .002 * br)); _add(p, "chest", (0, -1.2 * br - 3 * g, 0)); _add(p, "head", (0, .8 * br, 0)); p["sword_shift"] = (-.05 * g, 0, .003 * br + .02 * g)
        else:
            k = _s(T / 3.6); m = _s((T - 1.6) / 2.2); sw = math.sin(2 * math.pi * T / 3.1); _add(p, "pelvis", (.012 * sw + .02 * m, .008 * sw, -.018 * k + .002 * br)); _add(p, "chest", (0, 1.6 * br + 5 * m, 1.2 * sw)); _add(p, "head", (0, 7 * m + .8 * br, 3 * m))
            q = p["sword"]; d = Vector(q["d"]); q["d"] = tuple((d + Vector((-.10 * k, .02 * sw, -.30 * k))).normalized()); q["e"] = (q["d"][2], 0, -q["d"][0]); p["sword_shift"] = (-.02 * k, 0, -.07 * k)
    return p
def animate(c, shot, base=None, frames=None, swing=True):
    """bake the motion of a loaded SAM collection for a shot: one linear key per frame, 0..N+1"""
    import cam
    rig = rig_of(c); w = rig["who"]; N = cam.shots()[shot]["frames"]; pr = bpy.context.preferences.edit; old = pr.keyframe_new_interpolation_type; pr.keyframe_new_interpolation_type = 'LINEAR'
    for f in (frames or range(0, N + 2)):
        p = pose_at(w, shot, f, base or rig["pose"], cam); D = solve(p); apply(rig, D, f); sway = None
        if shot in ("S08", "S09", "S10"):
            T = cam.time(shot, f)[0]
            sway = (lambda o, k, T=T: .045 * math.sin(2 * math.pi * 1.3 * T + hash_(k)) * math.exp(-T / 1.4)) if shot == "S10" else None
        if swing and (shot in ("S05", "S10") or f == 0): hang(c, rig, D, p, f if shot in ("S05", "S10") else None, sway)
    pr.keyframe_new_interpolation_type = old; return c
def hash_(s): return sum(ord(ch) * (i + 1) for i, ch in enumerate(s)) % 628 / 100
''')
open(f,'w').write(s)
