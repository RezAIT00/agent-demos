p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("look = np.stack([0 * n, 0 * n, loc[:, 2] + 8.5 * pit], 1)","look = np.stack([keys(N, {0: -.55, 58: -.50, 98: 0, 108: 0}, 7), 0 * n, loc[:, 2] + 8.5 * pit], 1)")
r("np.stack([-.07 + .015 * c, .095 - .03 * c], 1)","np.stack([-.07 + .02 * c, .095 - .058 * c], 1)")
r("40 - 9 * c, -7 + 5 * c","36 - 7 * c, -7 + 5 * c")
a=s.index("def s04():"); b=s.index("# ===== S05 STEP")
s=s[:a]+'''RIG_T = V(-1.45, -.25, 1.02)
def rig04():
    """S04 cheat: where the katana frame of saya + left hand stands (HANDS builds the shot on it). Camera sees the thumb on top, the tsuba's face, steel to the right."""
    ro, tw = np.radians(236), np.radians(16); z = V(0, 0, 1); d = V(np.cos(ro), np.sin(ro), 0); dk = nrm(d * np.cos(tw) - z * np.sin(tw)); rk = nrm(-z + dk * (z @ dk)); uk = np.cross(dk, rk)
    dw = nrm(V(-.10, -1, .16)); rw, uw, _ = basis(-dw, 0); ro2 = np.radians(9); rw, uw = rw * np.cos(ro2) + uw * np.sin(ro2), uw * np.cos(ro2) - rw * np.sin(ro2)
    M = np.eye(4); M[:3, :3] = np.array([rw, uw, dw]).T @ np.array([rk, uk, dk]); M[:3, 3] = RIG_T; return M
def s04():
    N = 66; M = rig04(); K = lambda p: M[:3, :3] @ V(*p) + RIG_T; c = lin(N, 0., 1., .25, .25); L = 100.
    P = K((0, 0, .012)) + (K((0, 0, -.012)) - K((0, 0, .012))) * c[:, None]; H = geo(.155, .128, c); az = np.radians(-96 + 17 * (c - .5)); el = np.radians(9 - 3 * c); d = dist(H, L)
    loc = P + np.stack([d * np.cos(az) * np.cos(el), d * np.sin(az) * np.cos(el), d * np.sin(el)], 1); toc = nrm(loc[30] - P[30]); f = smooth(np.clip((np.arange(N + 2) - 14) / 14, 0, 1))
    fp = K((0, 0, .015)) + toc * .040 * (1 - f)[:, None] + toc * .012 * f[:, None]
    shot("S04", "HANDS", N, "STANCE", loc, P, np.stack([.015 - .035 * c, 0 * c], 1), L, 5.0, fp, .004,
         dict(tsuba_click=10, blade_out=16, light_runs=34), dict(rig=M, tsuba=RIG_T, draw_dir=K((0, 0, -1)) - RIG_T),
         "Cheat: points.rig = 4x4 world matrix of the katana frame (saya + left hand). Thumb on top, tsuba face open to the lens, sword slides to screen right. Focus thumb -> steel at the mouth.", seed=44, handloc=.0005, shake=.0014)
'''+s[b:]
r("L0 = V(-2.45, -3.50, .070)","L0 = V(-2.80, -3.30, .080)"); r("T = V(-.55, 0, 0)","T = V(-.38, 0, 0)")
r("fh * .50 + rh * .13 + V(0, 0, .035)","fh * .47 + rh * .125 + V(0, 0, .030)")
open(p,'w').write(s)
p='work/CAM/previz.py'; s=open(p).read()
r("def frozen(who, pose, c):\n    import numpy as np\n","""PARTS = dict(SAYA=[("KATANA", "SAYA_A", ""), ("HANDS", "HANDS_A", "SAYA_L")], DRAWN=[("KATANA", "KATANA_A", ""), ("HANDS", "HANDS_A", "_R_")], HALF=[("MASK", "MASK_B_HALF1", "")])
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
            col = (.30, .22, .16) if "glove" in l else (.2, .2, .24) if "tekko" in l else (.55, .4, .18) if "tsuba" in l else (.85, .9, 1) if "blade" in l else (.75, .55, .2) if "teeth" in l or "tusk" in l else (.55, .07, .05) if nm == "HALF" else (.10, .10, .13)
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
""")
r("for q in a.shots.split(':')[1:]: reset(); cache(*q.split('_'))","for q in a.shots.split(':')[1:]: reset(); cache(*q.split('_')) if '_' in q else cache_part(q)")
r("        for w in \"AB\":\n","        for w in ({'S02': 'A', 'S03': 'B', 'S04': ''}.get(sid, 'AB')):\n")
a=s.index("m = ball(\"mask\", (0, 0, 0), .085"); b=s.index("        for k in range(3):\n            import bmesh")
s=s[:a]+"""m = part("HALF", c); cl = Vector(cam.loc(sid, sp)); yaw = math.atan2(cl.y - L.y, cl.x - L.x) + math.pi / 2; Rz = Quaternion((0, 0, 1), yaw); rest = Rz @ Euler((math.radians(-24), math.radians(38), math.radians(8))).to_quaternion()
        for i in range(N + 2):
            t = (i - sp) / 24; key(m, "location", {i: L + Vector((0, 0, (-6.5 * max(t, -.5) + 4.9 * max(t, -.5) ** 2 if t < 0 else 0)))}); key(m, "rotation_quaternion", {i: Quaternion(Rz @ Vector((1, .2, 0)), -7 * min(t, 0) if t < 0 else 0) @ rest})
"""+s[b:]
r('    if sid == "S05":\n        F = Vector','''    if sid == "S04":
        M = Matrix(PT["rig"]); sa, dr = part("SAYA", c), part("DRAWN", c)
        for i in range(N + 2):
            x = 0 if i < 8 else .006 * min(1, (i - 8) / 3) if i < 16 else .006 + .30 * ((i - 16) / 50) ** 1.7; q = x / 3.94; D = Matrix.Translation((0, 3.9555, 0)) @ Matrix.Rotation(q, 4, 'X') @ Matrix.Translation((0, -3.9555, 0))
            for e, X in ((sa, M), (dr, M @ D)): l, ro, _ = X.decompose(); key(e, "location", {i: l}); key(e, "rotation_quaternion", {i: ro})
    if sid == "S05":\n        F = Vector''')
open(p,'w').write(s)
for p in ('work/CAM/animatic.sh','work/CAM/picks.sh'):
    s=open(p).read(); s=s.replace(" A_DRAW; do"," SAYA DRAWN HALF; do"); open(p,'w').write(s)
