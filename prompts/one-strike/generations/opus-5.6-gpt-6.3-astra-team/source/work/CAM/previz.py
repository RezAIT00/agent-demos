"""grey animatic: q.py gpu -- --python work/CAM/previz.py -- S01,S02 [--step 1] [--frames 1,40] [--out dir]   (workbench-like flat EEVEE-free render)"""
import sys, os; sys.path.insert(0, 'core')
from common import *
import numpy as np, argparse, cam, samurai, importlib.util
p = argparse.ArgumentParser(); p.add_argument("shots"); p.add_argument("--step", type=int, default=1); p.add_argument("--frames"); p.add_argument("--out", default="tmp/cam"); p.add_argument("--range"); p.add_argument("--final", action="store_true")
a = p.parse_args(args()); SH = cam.shots()
def mat(n, c):
    m = bpy.data.materials.get(n) or bpy.data.materials.new(n); m.diffuse_color = (*c, 1); return m
def mesh(n, v, f, m, c):
    me = bpy.data.meshes.new(n); me.from_pydata(v, [], f); o = bpy.data.objects.new(n, me); me.materials.append(m); c.objects.link(o); return o
def box(n, lo, hi, m, c):
    v = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    return mesh(n, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, c)
def ball(n, loc, r, m, c, sc=(1, 1, 1)):
    import bmesh; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=24, v_segments=14, radius=r); me = bpy.data.meshes.new(n); b.to_mesh(me); b.free()
    for q in me.polygons: q.use_smooth = True
    o = bpy.data.objects.new(n, me); me.materials.append(m); c.objects.link(o); o.location = loc; o.scale = sc; return o
def key(o, path, d):
    for f, v in d.items(): setattr(o, path, v); o.keyframe_insert(path, frame=f)
def linear():
    for ac in bpy.data.actions:
        for l in ac.layers:
            for st in l.strips:
                for cb in st.channelbags:
                    for fc in cb.fcurves:
                        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
def env(c):
    w = mat("water", (.10, .13, .17)); w.diffuse_color = (.07, .10, .14, .55); st = mat("stone", (.20, .22, .25)); wood = mat("wood", (.22, .14, .10)); glow = mat("glow", (1, .62, .25)); tr = mat("tree", (.07, .10, .10))
    global WATER; WATER = coll("WATER"); box("floor", (-40, -40, -.002), (40, 40, 0), w, WATER)
    for x in (2.2, 5.6, 8.6):
        for q in (-x, x): box("post", (q - .28, 17, .78), (q + .28, 17.6, 6.2), wood, c)
    box("plat", (-10, 15.4, 0), (10, 23, .78), st, c); box("beam", (-9.5, 16.9, 4.6), (9.5, 17.5, 5.4), wood, c); box("eave", (-11, 14.2, 6), (11, 15, 6.4), tr, c); box("roof", (-9.5, 15.5, 6.4), (9.5, 20, 11), wood, c); box("eave2", (-12, 15, 11), (12, 24, 13), tr, c); box("back", (-9, 23, 0), (9, 23.2, 6), tr, c)
    ball("biglan", (0, 17, 3.15), 1, glow, c, (.62, .62, .85))
    for x in (3.2, 4.6, 6.5, 7.7):
        for q in (-x, x): ball("lan", (q, 16.6, 3.4), 1, glow, c, (.2, .2, .3))
    for y in (2.6, 6.4, 10.2, -4.4, -8.6, -12.8):
        for x in (-5.7, 5.7): box("lb", (x - .16, y - .16, 0), (x + .16, y + .16, 1.35), st, c); box("lg", (x - .15, y - .15, 1.35), (x + .15, y + .15, 1.68), glow, c); box("lr", (x - .36, y - .36, 1.68), (x + .36, y + .36, 1.85), st, c)
    box("hall", (-13.4, -22, 0), (-.6, -18.6, 5), wood, c); box("shoji", (-12, -18.6, .8), (-2, -18.55, 2.6), glow, c)
    for y in (-22, 22): box("wall", (-22, y - .2, 0), (22, y + .2, 2.1), st, c)
    for x in (-22, 22): box("wall", (x - .2, -22, 0), (x + .2, 22, 2.1), st, c)
    import random; r = random.Random(3)
    for i in range(70):
        an = r.uniform(0, 6.283); d = r.uniform(28, 38); x, y = d * math.cos(an), d * math.sin(an); h = r.uniform(12, 24)
        mesh("tree", [(x - 2.4, y, 0), (x + 2.4, y, 0), (x, y - 2.4, 0), (x, y + 2.4, 0), (x, y, h)], [(0, 1, 4), (2, 3, 4)], tr, c)
def mirror(cols):
    for q in cols:
        e = bpy.data.objects.new("MIR", None); e.instance_type = 'COLLECTION'; e.instance_collection = q; e.scale = (1, 1, -1); WATER.objects.link(e)
def fighter(who, pose, c, sid):
    co = samurai.load(who, pose)
    try: samurai.animate(co, sid)
    except Exception as e: print("no animate", e)
    dark, main = (mat("Am", (.09, .10, .13)), mat("Ab", (.17, .19, .24))) if who == "A" else (mat("Bm", (.45, .05, .04)), mat("Bb", (.50, .16, .13)))
    steel = mat("steel", (.85, .9, 1)); gold = mat("gold", (.9, .65, .2)); horn = mat("horn", (.05, .04, .04)); hair = mat("hair", (.85, .84, .8))
    for o in co.all_objects:
        if o.type == 'MESH':
            nm = o.name.lower(); m = steel if ("blade" in nm or "sword" in nm or "katana" in nm) else main
            if len(co.all_objects) < 25 or not o.data.materials: o.data.materials.clear(); o.data.materials.append(m)
    if any(k in o.name.upper() for o in co.all_objects for k in ("KABUTO",)): return co
    # stand-in helmet, crest/horns, mane on the head bone direction from anchors
    A = json.load(open(P("core", "anchors.json")))[f"{who}_{pose}"]; e, h, f = (Vector(A[k]) for k in ("eyes", "helmet_top", "face"))
    up = (e - f); up = (h - f).normalized(); fx = 1 if (who == "A") == (pose != "AFTER" or True) else -1
    fw = Vector((1, 0, 0)) if who == "A" else Vector((-1, 0, 0)); sd = up.cross(fw).normalized(); fw = sd.cross(up).normalized()
    M = Matrix((sd, fw, up)).transposed().to_4x4(); M.translation = e
    def add(o): o.matrix_world = M @ o.matrix_world; return o
    b = ball("helm", (0, 0, 0), 1, dark, c); b.matrix_world = M @ Matrix.Translation((0, -.10, .10)) @ Matrix.Diagonal((.125, .145, .11, 1))
    def quadm(n, v, m): 
        o = mesh(n, [M @ Vector(x) for x in v], [tuple(range(len(v)))], m, c); return o
    quadm("shik", [(-.24, -.14, -.08), (.24, -.14, -.08), (.15, -.20, .08), (-.15, -.20, .08)], dark); quadm("shL", [(-.24, -.14, -.08), (-.22, .02, -.06), (-.13, .0, .08), (-.15, -.2, .08)], dark); quadm("shR", [(.24, -.14, -.08), (.22, .02, -.06), (.13, .0, .08), (.15, -.2, .08)], dark)
    if who == "A":
        for s in (-1, 1):
            pts = [(0, .05, .12), (s * .07, .05, .17), (s * .11, .05, .27), (s * .115, .05, .40), (s * .095, .05, .28), (s * .045, .05, .20), (0, .05, .17)]; quadm("crest", pts, gold)
    else:
        for s in (-1, 1):
            pts = [(s * .10, .0, .10), (s * .22, .0, .13), (s * .30, .01, .24), (s * .29, .02, .40), (s * .25, .02, .27), (s * .18, .0, .19), (s * .09, .0, .15)]; quadm("horn", pts, horn)
        quadm("mane", [(-.13, -.12, .15), (.13, -.12, .15), (.23, -.22, -.42), (-.23, -.22, -.42)], hair)
        for s in (-1, 1): quadm("maneS", [(s * .12, -.10, .15), (s * .15, 0, .08), (s * .2, -.02, -.35), (s * .23, -.2, -.42)], hair)
    return co
def fz_colour(n, who):
    l = n.lower()
    for ks, c in ((("blade", "steel", "ha_"), (.8, .85, .95)), (("gold", "brass", "crest"), (.85, .6, .2)), (("hair", "mane", "yak"), (.85, .84, .8)), (("horn",), (.10, .08, .07)), (("lace", "lacing", "odoshi", "cord"), (.16, .19, .34) if who == "A" else (.62, .60, .55)),
                  (("cloth", "hakama", "silk", "linen"), (.10, .11, .14) if who == "A" else (.20, .10, .09)), (("mask", "face", "somen", "oni"), (.24, .25, .29) if who == "A" else (.60, .08, .06)), (("iron",), (.20, .20, .22))):
        if any(k in l for k in ks): return c
    return (.15, .16, .20) if who == "A" else (.45, .10, .08)
def cache(who, pose):
    """publish/SAM -> light static copy (vertex clustering), tmp/cam/cache/*.npz, rebuilt only when the file changed"""
    import numpy as np, time as T
    real = "STANCE" if pose == "DRAW" else pose; hide = "kusazuri_|sode|haidate|tail|splints.R|elbow.R|upperplates.R|cloth.R|lacing.R|mail.R|links.R|stitch.R|seam.R|robe|trousers|suneate" if pose == "DRAW" else "POSE_body|narrow"; src = P("publish", f"SAM_{who}_{real}.blend"); fn = P("tmp/cam/cache", f"{who}_{pose}.npz"); os.makedirs(os.path.dirname(fn), exist_ok=True)
    if os.path.exists(fn) and os.path.getmtime(fn) >= os.path.getmtime(src): return fn
    c = coll("LIVE"); 
    for k in range(6):
        try: co = fighter(who, real, c, None); break
        except OSError: T.sleep(2)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); buckets = {}; todo = {}
    import re; full_ = sum(o.name.startswith(('LEGS', 'CLOTH')) for o in co.all_objects) > 6; names = {o.name for o in list(co.all_objects) + list(c.objects) if not o.hide_render and not (re.search(hide, o.name) and (full_ or pose == 'DRAW'))}
    for i in dg.object_instances:
        o = i.object.original; root = i.parent.original if i.is_instance and i.parent else o
        if root.name in names and o.type in ('MESH', 'CURVE') and o.name in bpy.data.objects: todo.setdefault(o.name, []).append(np.array(i.matrix_world))
    for nm, mats in todo.items():
        ob = bpy.data.objects[nm]; oe = ob.evaluated_get(dg); me = oe.to_mesh(); n = len(me.vertices)
        if n and len(me.polygons):
            v = np.empty(n * 3, 'f'); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
            m = next((x for x in ob.data.materials if x), None); k = (m.name if m else "none") + "|" + nm
            for M in mats:
                w = v @ M[:3, :3].T + M[:3, 3]; g = .0022 if any(q in nm.upper() for q in ("MASK", "KATANA", "HANDS")) else .0045
                q = np.round(w / g).astype(np.int64); h = (q[:, 0] + 4000) * 100000000 + (q[:, 1] + 4000) * 10000 + q[:, 2] + 100; _, first, inv = np.unique(h, return_index=True, return_inverse=True)
                tt = inv.reshape(-1)[t]; tt = tt[(tt[:, 0] != tt[:, 1]) & (tt[:, 1] != tt[:, 2]) & (tt[:, 0] != tt[:, 2])]
                if len(tt): b = buckets.setdefault(fz_colour(k, who), [[], [], 0]); b[0].append(w[first].astype('f')); b[1].append(tt.astype('i') + b[2]); b[2] += len(first)
        oe.to_mesh_clear()
    d = {}
    for i, (col, (vs, ts, n)) in enumerate(buckets.items()): d[f"c{i}"] = np.array(col); d[f"v{i}"] = np.concatenate(vs); d[f"t{i}"] = np.concatenate(ts)
    np.savez(fn[:-4] + "_tmp.npz", **d); os.replace(fn[:-4] + "_tmp.npz", fn); print("CACHED", who, pose, sum(b[2] for b in buckets.values()), "verts"); return fn
PARTS = dict(SAYA=[("KATANA", "SAYA_A", ""), ("HANDS", "HANDS_A", "SAYA_L")], DRAWN=[("KATANA", "KATANA_A", ""), ("HANDS", "HANDS_A", "_R_")], HALF=[("MASK", "MASK_B_HALF1", "")], BLADE=[("KATANA", "KATANA_A", "")], MASKB=[("MASK", "MASK_B", "")])
def cache_part(nm):
    import numpy as np
    srcs = [P("publish", f + ".blend") for f, _, _ in PARTS[nm]]; fn = P("tmp/cam/cache", f"X_{nm}.npz"); os.makedirs(os.path.dirname(fn), exist_ok=True)
    if os.path.exists(fn) and os.path.getmtime(fn) >= max(map(os.path.getmtime, srcs)): return
    b = {}
    for (f, cn, flt) in PARTS[nm]:
        co = append_collection(f"publish/{f}.blend", cn); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        for o in co.all_objects:
            if o.type != 'MESH' or flt not in o.name or o.name.startswith("MASK_B_HALF2"): continue
            e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); v = np.empty(n * 3, 'f'); me.vertices.foreach_get("co", v); M = np.array(o.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
            me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get("vertices", t); l = o.name.lower()
            col = (.30, .22, .16) if "glove" in l else (.2, .2, .24) if "tekko" in l else (.55, .4, .18) if "tsuba" in l else (.85, .9, 1) if "blade" in l else (.75, .55, .2) if "teeth" in l or "tusk" in l else (.55, .07, .05) if nm in ("HALF", "MASKB") else (.10, .10, .13)
            x = b.setdefault(col, [[], [], 0]); x[0].append(v); x[1].append(t.reshape(-1, 3) + x[2]); x[2] += n; e.to_mesh_clear()
    d = {}; ce = 0
    if nm == "HALF": al = np.concatenate([np.concatenate(x[0]) for x in b.values()]); ce = (al.min(0) + al.max(0)) / 2; print("HALF size", al.max(0) - al.min(0), "centre", ce)
    for i, (col, (vs, ts, n)) in enumerate(b.items()): d[f"c{i}"] = np.array(col); d[f"v{i}"] = (np.concatenate(vs) - ce).astype('f'); d[f"t{i}"] = np.concatenate(ts)
    np.savez(fn, **d); print("CACHED", nm)
def part(nm, c):
    e = bpy.data.objects.new("E_" + nm, None); c.objects.link(e); co = frozen("X", nm, c)
    for o in co.objects:
        if o.parent is None and o.name.startswith("FZ"): o.parent = e
    co.name = "FZ_done"; e.rotation_mode = 'QUATERNION'; return e
def frozen(who, pose, c):
    import numpy as np
    d = np.load(P("tmp/cam/cache", f"{who}_{pose}.npz")); out = coll(f"FZ_{who}")
    for i in range(sum(k[0] == "c" for k in d.files)):
        v, t = d[f"v{i}"], d[f"t{i}"].ravel(); me = bpy.data.meshes.new("FZ"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(len(t)); me.loops.foreach_set("vertex_index", t)
        me.polygons.add(len(t) // 3); me.polygons.foreach_set("loop_start", np.arange(0, len(t), 3, dtype='i')); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(mat(f"FZ{who}{pose}{i}", tuple(float(x) for x in d[f"c{i}"]))); out.objects.link(bpy.data.objects.new("FZ", me))
    return out
def rainy(c, sid, n, N):
    """a few hundred drops falling with the shot's own clock, streaked by the shutter; big ones near the camera path"""
    import random; r = random.Random(5); m = mat("rain", (.75, .85, 1)); D = cam.data(sid)["f"]; big = sid in ("S09",)
    t0 = cam.time(sid, 1)[0]; parts = []
    for i in range(n):
        x, y = r.uniform(-7, 7), r.uniform(-8, 12); z = r.uniform(0, 7); parts.append((x, y, z, .012 if not big else .006))
    if big:
        for i in range(260):
            e = D[r.randint(1, N)]; L = Vector(e["loc"]); q = Quaternion(e["quat"]); d = r.uniform(.25, 1.6); w = 36 / e["lens"] * d
            pnt = L + q @ Vector((r.uniform(-.8, .8) * w, r.uniform(-.5, .5) * w, -d)); parts.append((*pnt, .0035))
        for i in range(1500):
            an = r.uniform(0, 6.283); d = r.uniform(.6, 4) ; parts.append((d * math.cos(an), d * math.sin(an), r.uniform(.05, 2.6), .004))
    v, f = [], []
    for x, y, z, s in parts:
        k = len(v); v += [(x - s, y, z), (x + s, y, z), (x, y - s, z), (x, y + s, z), (x, y, z - s), (x, y, z + s)]
        f += [(k + a_, k + b_, k + c_) for a_, b_, c_ in ((0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5))]
    o = mesh("rain", v, f, m, c)
    if big:
        for i in (0, N + 1): o.location = (0, 0, -9 * (cam.time(sid, i)[0])); o.keyframe_insert("location", frame=i)
    else:
        # streaks: stretch by the shutter, loop over 7 m by jumping copies
        o2 = o.copy(); c.objects.link(o2)
        for i in range(0, N + 2):
            t, dt = cam.time(sid, i); z = -(9 * t) % 7
            for ob, k in ((o, 0), (o2, -7)): ob.location = (0, 0, z + k); ob.keyframe_insert("location", frame=i)
    return o
def props(sid, c, N):
    drop = mat("dropm", (.55, .8, 1)); steel = mat("steel", (.85, .9, 1)); red = mat("Bm", (.45, .05, .04)); spark = mat("spark", (1, .8, .4)); E = SH[sid]["events"]; PT = SH[sid]["points"]
    if sid == "S01":
        o = ball("drop", (0, 0, 0), .004, drop, c, (1, 1, .93)); [key(o, "location", {i: cam.track(sid, "drop", i)}) for i in range(N + 2)]
        # the two inside it
        for s, m in ((-1, mat("Am", (.09, .10, .13))), (1, red)):
            q = ball("in", (0, 0, 0), .0005, m, c, (1.0, .3, 2.2)); [key(q, "location", {i: Vector(cam.track(sid, "drop", i)) + Vector((-s * .0016, -.0040, .0003))}) for i in range(N + 2)]
    if sid == "S06":
        sys.path.insert(0, P("work/SPLIT")); import rig; oo = lambda k, d: d; Rn = rig.frame_R(oo); T = Vector(PT["split"]); hit = E["drop_cut_through"]; nn = Vector(Rn[:, 2]); ed = Vector(Rn[:, 0])
        pr = [(0, 0), (-21, 3.4), (-31, 2.2), (-32, 0), (-31, -2.2), (-21, -3.4)]; v = [Vector(Rn @ np.array([x, y, z])) * .001 for y in (-110, 330) for x, z in pr]
        o = mesh("blade", v, [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(0, 1, 2, 3, 4, 5), (6, 7, 8, 9, 10, 11)], steel, c)
        for i in range(N + 2): key(o, "location", {i: T + Vector(rig.edge_pos(i, oo, Rn)) * .001})
        d = ball("drop", T, .0035, drop, c); key(d, "scale", {hit: (1, 1, 1), hit + 1: (0, 0, 0)})
        for s in (-1, 1):
            h = ball("half", T, .0028, drop, c); key(h, "scale", {hit: (0, 0, 0), hit + 1: (1, 1, 1), N: (1.5, 1.5, .8)}); key(h, "location", {hit + 1: T + nn * s * .0024 + ed * .001, N: T + nn * s * .0095 + ed * .014})
    if sid == "S07":
        T = math.radians(9.3); M = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_4x4(); Rm = Matrix.Rotation(-math.radians(4), 4, 'Y') @ Matrix.Rotation(-T, 4, 'X') @ M; C = Vector((0, 0, 1.42))
        ji = Vector((-.0024, -.0005 + 3.94 - math.sqrt(3.94 ** 2 - .16), .40)); B = Matrix.Translation(C - (Rm @ ji)) @ Rm; e = part("BLADE", c); l, ro, _ = B.decompose(); e.location = l; e.rotation_quaternion = ro
        for o in e.children:
            for m in o.data.materials: m.diffuse_color = (*m.diffuse_color[:3], .40)
        # what the steel mirrors = the mask standing behind it on the straight view axis, left-right swapped
        f = part("MASKB", c); D = json.load(open(P("core/cams/S07.json")))["f"]
        for i in range(N + 2):
            q = Quaternion(D[i]["quat"]); v = q @ Vector((0, 0, -1)); u = min(1, max(0, (i + 30) / 114)); u = u * u * (3 - 2 * u); d = .13 + 1.7 * (.5 / 1.7) ** u; Q = (-v).to_track_quat('-Y', 'Z'); S_ = Matrix.Diagonal((-1, 1, 1, 1))
            f.scale = (-1, 1, 1); key(f, "rotation_quaternion", {i: Q}); key(f, "location", {i: Vector(D[i]["loc"]) + v * d - Q @ Vector((0, -.115, 1.60))})
    if sid == "S08" or sid == "S09":
        import random; r = random.Random(8); C = Vector(PT["cross"]); T0 = 0 if sid == "S08" else cam.time("S08", SH["S08"]["frames"])[0] - cam.time("S08", cam.event("S08", "contact"))[0]
        tc = cam.time("S08", cam.event("S08", "contact"))[0] if sid == "S08" else -T0
        for k in range(110):
            d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(.4, .8))).normalized() * r.uniform(2, 13); o = ball("sp", (0, 0, 0), .0045, spark, c)
            for i in range(0, N + 2, 1 if sid == "S08" else 12):
                t = cam.time(sid, i)[0] - tc; key(o, "location", {i: C + d * max(0, t) * (1 / (1 + 6 * max(0, t)))}); key(o, "scale", {i: (1, 1, 1) if t > 0 else (0, 0, 0)})
        if sid == "S08":
            o = ball("flash", C, .05, spark, c)
            for i in range(N + 2): t = i - E["contact"]; k = 0 if t < 0 else math.exp(-t / 9) * 1.4; key(o, "scale", {i: (k, k, k)})
    if sid == "S04":
        sys.path.insert(0, P("work/HANDS")); import s04lay; M = Matrix(PT["rig"]); sa, dr = part("SAYA", c), part("DRAWN", c)
        for i in range(N + 2):
            x = float(s04lay.travel(i)); q = x / 3.94; D = Matrix.Translation((0, 3.9555, 0)) @ Matrix.Rotation(q, 4, 'X') @ Matrix.Translation((0, -3.9555, 0))
            for e, X in ((sa, M), (dr, M @ D)): l, ro, _ = X.decompose(); key(e, "location", {i: l}); key(e, "rotation_quaternion", {i: ro})
    if sid == "S05":
        F = Vector(PT["foot"]); hit = E["foot_hit"]; th = cam.time(sid, hit)[0]; import random; r = random.Random(4)
        for k in range(170):
            an = r.uniform(0, 6.283); el = r.uniform(.7, 1.2); sp = r.uniform(1.2, 3.4); d = Vector((math.cos(an) * math.cos(el), math.sin(an) * math.cos(el), math.sin(el))) * sp; o = ball("s", (0, 0, 0), r.uniform(.003, .011), drop, c)
            for i in range(0, N + 2, 3):
                t = max(0, cam.time(sid, i)[0] - th); key(o, "location", {i: F + Vector((math.cos(an) * .06, math.sin(an) * .05, 0)) + d * t + Vector((0, 0, -4.9 * t * t))})
    if sid == "S10":
        L = Vector(PT["mask_land"]); sp = E["mask_splash"]; m = part("HALF", c); cl = Vector(cam.loc(sid, sp)); yaw = math.atan2(cl.y - L.y, cl.x - L.x) + math.pi / 2; Rz = Quaternion((0, 0, 1), yaw); rest = Rz @ Euler((math.radians(-24), math.radians(38), math.radians(8))).to_quaternion()
        for i in range(N + 2):
            pass
        for q_ in json.load(open(P("work/LEGS/fall.json")))["keys"]: f_, lo, qu = q_[0], q_[1:4], q_[4:8]; key(m, "location", {f_: lo}); key(m, "rotation_quaternion", {f_: qu})
        for k in range(3):
            import bmesh; b = bmesh.new(); bmesh.ops.create_circle(b, segments=64, radius=1); me = bpy.data.meshes.new("rg"); b.to_mesh(me); b.free()
            v = [(math.cos(x) * q, math.sin(x) * q, 0) for q in (1, .94) for x in [j * 6.2832 / 64 for j in range(64)]]; o = mesh("ring", v, [(j, (j + 1) % 64, 64 + (j + 1) % 64, 64 + j) for j in range(64)], drop, c); o.location = L * Vector((1, 1, 0)).length * 0 + Vector((L.x, L.y, .003 + k * .001))
            key(o, "scale", {sp + k * 5: (.001, .001, 1), sp + k * 5 + 45: (1.5, 1.5, 1)})
def step_anim(co, sid, N):
    """S05: A's body drops in with the foot"""
    e = bpy.data.objects.new("mv", None); bpy.context.scene.collection.objects.link(e); hit = SH[sid]["events"]["foot_hit"]
    for o in co.all_objects:
        if o.parent is None: o.parent = e
    key(e, "location", {0: (-.32, 0, .20), hit: (0, 0, 0)})
if a.shots.startswith('cache'):
    for q in a.shots.split(':')[1:]: reset(); cache(*q.split('_')) if '_' in q else cache_part(q)
    sys.exit()
s = bpy.context.scene
for sid in a.shots.split(","):
    reset(); s = bpy.context.scene; N = SH[sid]["frames"]; c = coll("PRE"); env(c); pose = SH[sid]["pose"]
    if pose:
        for w in ({'S02': 'A', 'S03': 'B', 'S04': ''}.get(sid, 'AB')):
            co = frozen(w, "DRAW" if sid == "S04" and w == "A" else pose, c)
            if sid == "S08":
                e = bpy.data.objects.new("shove", None); s.collection.objects.link(e)
                for o in co.objects: o.parent = e
                for i in range(N + 2): u = min(1, i / 10); key(e, "location", {i: ((-.12 if w == "A" else .12) * (1 - u), 0, 0)})   # blades meet exactly at contact, as samurai.animate does
            if sid == "S05" and w == "A": step_anim(co, sid, N)
    props(sid, c, N)
    if sid not in ("S06", "S07"): rainy(c, sid, 900 if sid != "S10" else 1500, N)
    if sid in ('S01', 'S05', 'S09', 'S10'): mirror([c] + [bpy.data.collections[x] for x in ('FZ_A', 'FZ_B') if x in bpy.data.collections])
    linear(); cam.apply(sid)
    s.render.engine = 'BLENDER_WORKBENCH'; sh = s.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.show_shadows = True; s.display.shadow_focus = .3
    sh.background_type = 'VIEWPORT'; sh.background_color = (.13, .17, .23); sh.use_dof = True; s.display.render_aa = '8'
    s.view_settings.view_transform = 'Standard'; s.render.resolution_x, s.render.resolution_y = 640, 360; s.render.resolution_percentage = 100
    s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 90
    fr = [int(x) for x in a.frames.split(",")] if a.frames else (range(int(a.range.split('-')[0]), min(N, int(a.range.split('-')[1])) + 1, a.step) if a.range else range(1, N + 1, a.step)); os.makedirs(P(a.out), exist_ok=True); import time as T; t0 = T.time()
    for f in fr: s.frame_set(f); s.render.filepath = P(a.out, f"{sid}_{f:04d}.jpg"); bpy.ops.render.render(write_still=True)
    print("PREVIZ", sid, len(list(fr)), "frames", round(T.time() - t0, 1), "s", flush=True)
