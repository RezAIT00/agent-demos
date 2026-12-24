p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
i=s.index("    # jets: sparks leave"); j=s.index("    d = np.clip(r.lognormal(math.log(0.86e-4)")
s=s[:i]+'''    # jets: the two edges slide over each other, so nearly everything leaves in two fans along the blades (46 and 134 deg in the edge plane),
    # one much stronger than the other, plus a sideways spit towards the camera; bare gaps between them
    ja = np.array([139, 131, 149, 121, 41, 49, 30, 183, 171, 317, 224, 88, 352, 262.]); jw = np.array([3.4, 2.3, 1.5, .55, 1.9, 1.2, .6, 1.0, .6, .42, .50, .12, .28, .10]); J = len(ja)
    ja = ja + r.normal(0, 2.5, J); jn = r.normal(0, .16, J); jw = jw * r.uniform(.8, 1.25, J); js = np.array([1.25, 1.05, .8, 1.3, 1.15, .85, 1.0, 1.35, .9, 1.0, .8, .9, 1.2, .8]); jspr = r.uniform(.030, .085, J)
    SUB = 6; sa = r.normal(0, 1.5, (J, SUB)); se = r.normal(0, 1.5, (J, SUB)); sw = r.dirichlet(np.full(SUB, .7), J)                 # inside a jet: a few tight strands, unevenly filled
    pt = np.array([0, .0026, .0061, .0105, .0165, .0245, .034, .044]); pw = np.array([.20, .24, .17, .12, .10, .08, .05, .04])       # the edges stick and slip: the shower comes in kicks
    N = count; j = r.choice(J, N, p=jw / jw.sum()); wide = r.random(N) < .11; k = np.minimum((r.random(N)[:, None] > np.cumsum(sw, 1)[j]).sum(1), SUB - 1)
    a = np.radians(ja[j]) + (sa[j, k] + r.normal(0, .55, N)) * jspr[j]; el = jn[j] + (se[j, k] + r.normal(0, .55, N)) * jspr[j]
    D = (np.cos(a)[:, None] * h + np.sin(a)[:, None] * u) * np.cos(el)[:, None] + np.sin(el)[:, None] * n
    W = r.normal(0, 1, (N, 3)); W += (W @ n)[:, None] * n * .25; W += u * .25; W /= np.linalg.norm(W, axis=1)[:, None]; D[wide] = W[wide]
'''+s[j:]
R("v = np.clip(r.lognormal(math.log(9.5), .62, N), 1.2, 46)","v = np.clip(r.lognormal(math.log(8.5), .80, N), .8, 48)")
i=s.index("    birth = jb[j] + r.exponential"); j_=s.index("    first = np.arange(N) < 16")
s=s[:i]+'''    pulse = r.choice(len(pt), N, p=pw / pw.sum()); birth = beat + pt[pulse] + r.exponential(.0007 + pt[pulse] * .06, N); late = pulse > 1
'''+s[j_:]
R("    P0 = O + r.normal(0, 1, (N, 3)) * .0012","""    if near is not None:                                                                        # a few heavy grains fly at the lens
        q = np.arange(N) >= N - 16; m = q.sum(); L = np.array(near, float) - O; dist = np.linalg.norm(L); side = np.cross(L, u); side /= np.linalg.norm(side)
        off = side * r.uniform(-.15, .15, m)[:, None] + u * r.uniform(-.085, .085, m)[:, None]; T = L * r.uniform(.45, .86, m)[:, None] + off; D[q] = T / np.linalg.norm(T, axis=1)[:, None]
        d[q] = r.uniform(2.2e-4, 4.2e-4, m); birth[q] = beat + r.uniform(0, .012, m); v[q] = np.linalg.norm(T, axis=1) / r.uniform(.022, .048, m)
    P0 = O + r.normal(0, 1, (N, 3)) * .0012""")
R("wind=(.5, 0, 0), speed=1.0):","wind=(.5, 0, 0), speed=1.0, near=None, fall=3.5):")
R("- np.array([0, 0, G]) + wob * (wa","- np.array([0, 0, G * fall]) + wob * (wa")
R("lights=9, tag=\"\", speed=1.0):","lights=9, tag=\"\", speed=1.0, near=None):"); R("colliders, speed=speed); V, R,","colliders, speed=speed, near=near); V, R,")
R("count=4600","count=3000",3)
R("    k.setdefault(\"origin\", o)","""    if "near" not in k:
        try: k["near"] = _cam.loc("S08", 40)
        except Exception: pass
    k.setdefault("origin", o)""")
R("""            if o.name.startswith("SPARKS_L"): o.light_linking.receiver_collection = x
""","""            if o.name.startswith("SPARKS_L"): o.light_linking.receiver_collection = x
    # the faces get a second helping from the crossing point: wrinkles, brows, teeth
    fc = [o for o in S.scene.objects if o.type == 'MESH' and any(q in o.name.upper() for q in ("MASK", "KABUTO"))]
    if fc and face:
        x = bpy.data.collections.new("SPARKS_FACES"); [x.objects.link(o) for o in fc]; l = bpy.data.lights.new("SPARKS_Face", 'POINT'); l.shadow_soft_size = .02; l.color = (1, .60, .27)
        fo = bpy.data.objects.new("SPARKS_Face", l); c.objects.link(fo); fo.location = o0; fo.visible_camera = False; fo.light_linking.receiver_collection = x; P = k.get("power", 1.0)
        for f in range(0, S.n + 2): l.energy = 30. * face * P * face_curve(T(f)); l.keyframe_insert("energy", frame=f)
        _linear(l); r[1].append(fo)
""")
R("def add(S, colliders=None, **k):","""def face_curve(T, beat=.0042):
    s = T - beat; return 0. if s < 0 else (1 - math.exp(-s / .0012)) * (.45 * math.exp(-s / .006) + .55 * math.exp(-s / .060))
def add(S, colliders=None, face=1.0, **k):""")
R("T = clock(S.id); o, n = contact(); w =","T = clock(S.id); o, n = contact(); o0 = o; w =")
open(p,'w',encoding='utf-8').write(s)
