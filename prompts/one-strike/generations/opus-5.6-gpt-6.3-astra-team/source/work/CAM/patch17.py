import re
p='work/CAM/shots.py'; s=open(p,encoding='utf8').read()
a=s.index('def s04():'); b=s.index('# ===== S05 STEP')
s=s[:a]+'''def s04():
    """HANDS' own camera, converted (work/HANDS/s04lay.py + the focus pull in shots/S04.py)"""
    Y = other("work/HANDS/s04lay.py"); N = 66; fs = np.arange(N + 2); c = [Y.cam(f) for f in fs]; loc = np.array([x[0] for x in c]); tgt = np.array([x[1] for x in c])
    sh = np.exp(-np.maximum(fs - 10.5, 0) / 4) * (fs > 10) * .00035; loc = loc + np.stack([np.sin(fs * 2.1), 0 * fs, np.sin(fs * 2.9 + 1)], 1) * sh[:, None]
    k = Y.sst(17, 33, fs)[:, None]; fp = Y.w([-.014, -.036, .012]) * (1 - k) + Y.w([-.004, 0, -.008]) * k; M = np.eye(4); M[:3, :3] = Y.M; M[:3, 3] = Y.T0
    shot("S04", "HANDS", N, "STANCE", loc, tgt, (0, 0), c[0][2], 7.1, fp, .004,
         dict(tsuba_click=10, blade_out=16, light_runs=34), dict(rig=M, tsuba=Y.T0, draw_dir=-Y.M[:, 2]), "HANDS' camera (converted from work/HANDS/s04lay.py). points.rig = 4x4 world matrix of the katana frame.", seed=44, handloc=0, shake=0)
'''+s[b:]
a=s.index('def s06():'); b=s.index('# ===== S07 STEEL')
s=s[:a]+'''def s06():
    """SPLIT's own camera, converted (work/SPLIT/rig.py, mm around the drop). The time curve in core/cams/S06.json is kept as it is."""
    rig = other("work/SPLIT/rig.py"); o = lambda k, d: d; N = 108; R_ = rig.frame_R(o); c = [rig.cam_at(f, o, R_) for f in range(N + 2)]; W = lambda j: np.array([x[j] for x in c], float) * .001 + DROP6
    dt = np.array([e["dt"] for e in json.load(open(os.path.join(R, "core/cams/S06.json")))["f"]])
    shot("S06", "SPLIT", N, None, W(0), W(1), (0, 0), [x[3] for x in c], [x[4] for x in c], np.array([x[2] for x in c]) * .001, dt,
         dict(blade_enters=6, blade_touches_drop=24, drop_cut_through=41, sheets_tear=60, halves_free=95), dict(split=DROP6, blade_to_guard=R_[:, 1], edge_dir=R_[:, 0]),
         "SPLIT's camera (converted from work/SPLIT/rig.py). Drop 7 mm. Blade rises from below left, edge towards the lens.", seed=66, handloc=0, shake=0)
'''+s[b:]
h='''def other(p):
    """load another owner's plain-numpy layout module"""
    import importlib.util; p = os.path.join(R, p); d = os.path.dirname(p); sys.path.insert(0, d)
    try: m = importlib.util.module_from_spec(q := importlib.util.spec_from_file_location("o_" + os.path.basename(p)[:-3], p)); q.loader.exec_module(m); return m
    finally: sys.path.remove(d)
'''
s=s.replace('# ===== S01 THE DROP =====',h+'# ===== S01 THE DROP =====',1)
s=re.sub(r'\bwrite\(\)','write(())',s); open(p,'w',encoding='utf8').write(s)
p='work/CAM/previz.py'; s=open(p,encoding='utf8').read()
a=s.index('    if sid in ("S06",):'); b=s.index('    if sid == "S07":',a)
s=s[:a]+'''    if sid == "S06":
        sys.path.insert(0, P("work/SPLIT")); import rig; oo = lambda k, d: d; Rn = rig.frame_R(oo); T = Vector(PT["split"]); hit = E["drop_cut_through"]; nn = Vector(Rn[:, 2]); ed = Vector(Rn[:, 0])
        pr = [(0, 0), (-21, 3.4), (-31, 2.2), (-32, 0), (-31, -2.2), (-21, -3.4)]; v = [Vector(Rn @ np.array([x, y, z])) * .001 for y in (-110, 330) for x, z in pr]
        o = mesh("blade", v, [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(0, 1, 2, 3, 4, 5), (6, 7, 8, 9, 10, 11)], steel, c)
        for i in range(N + 2): key(o, "location", {i: T + Vector(rig.edge_pos(i, oo, Rn)) * .001})
        d = ball("drop", T, .0035, drop, c); key(d, "scale", {hit: (1, 1, 1), hit + 1: (0, 0, 0)})
        for s in (-1, 1):
            h = ball("half", T, .0028, drop, c); key(h, "scale", {hit: (0, 0, 0), hit + 1: (1, 1, 1), N: (1.5, 1.5, .8)}); key(h, "location", {hit + 1: T + nn * s * .0024 + ed * .001, N: T + nn * s * .0095 + ed * .014})
'''+s[b:]
s=s.replace("M = Matrix(PT[\"rig\"]); sa, dr","sys.path.insert(0, P(\"work/HANDS\")); import s04lay; M = Matrix(PT[\"rig\"]); sa, dr",1)
a=s.index("            x = 0 if i < 8 else .006"); b=s.index("q = x / 3.94",a); s=s[:a]+"            x = float(s04lay.travel(i)); "+s[b:]
open(p,'w',encoding='utf8').write(s)
