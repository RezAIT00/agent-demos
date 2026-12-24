p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('''F = list(range(0, n + 2)); tr =''','''F = frames_(n, clock, slow); tr =''')
r('def apply(objects,','''def frames_(n, clock, slow):
    """bake every 2nd frame when time is slow"""
    k = (n + 1) / 24 / max(1e-9, clock(n + 1) - clock(0)) if clock else slow
    return list(range(0, n + 2)) if k < 5 else list(range(0, n + 3, 2))

KX = 9
def runner_faces(M):
    i, j = [q.ravel() for q in np.meshgrid(np.arange(M - 1), np.arange(KX - 1), indexing='ij')]; a = i * KX + j
    return np.concatenate([np.stack([a, a + 1, a + KX + 1], 1), np.stack([a, a + KX + 1, a + KX], 1)])
def smooth_path(pts, ns):
    for _ in range(2): pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4; ns[1:-1] = (ns[:-2] + 2 * ns[1:-1] + ns[2:]) / 4
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); ns = unit(ns); return s, ns, unit(np.cross(unit(np.gradient(pts, axis=0)), ns))
def runner(path, H, w, hh, Lt, M, hw, seedn, gain=None, pinch=1.):
    """vertices of one running thread per frame; H = how far the head has come (metres along the path); gain = size per frame"""
    pts, ns, B, s = path; X = np.sin(np.linspace(-1, 1, KX) * np.pi / 2); H = np.asarray(H, float)[:, None]; e = np.linspace(0, 1, M)[None] ** 1.7; g = np.ones_like(H) if gain is None else np.asarray(gain, float)[:, None]
    lt = np.minimum(Lt, H + 1e-6); u = e * lt; q = H - u; ip = lambda A: np.stack([np.interp(q, s, A[:, a]) for a in range(3)], -1); C, Nn, Bb = ip(pts), unit(ip(ns)), unit(ip(B)); w = w * g; hh = hh * g; w0 = float(np.max(w)) if w.size else 1e-3
    a = w * hw; fr = np.sqrt(np.clip(1 - ((np.minimum(u, a) - a) / a) ** 2, 0, 1)); nz = .5 + .5 * np.sin(q / w0 * .55 + seedn) * np.sin(q / w0 * .23 + 2 * seedn); bulb = np.exp(-((u - a) / (2.4 * a)) ** 2 * (u > a)); f = u / lt
    pin = 1 - pinch * sstep(.25, .8, f) * sstep(.45, .75, .5 + .5 * np.sin(q / w0 * 1.15 + 5 * seedn + 1.5 * np.sin(q / w0 * .31))); body = (.5 + .45 * nz) * pin          # the tail breaks into beads
    ww = w * fr * (body + (hw - body) * bulb) * sstep(1, .75, f) + 1e-7; zz = hh * fr * (.5 + .3 * nz + 1.0 * bulb) * pin * sstep(1, .7, f); sk = w * .12
    V = (C - Nn * sk[..., None])[:, :, None] + Bb[:, :, None] * (X[None, None, :, None] * ww[..., None, None]) + Nn[:, :, None] * ((1 - X ** 2)[None, None, :, None] ** .75 * (zz + sk)[..., None, None])
    return V.reshape(len(H), -1, 3)

def apply(objects,''')
a=s.index("    KX = 9; X = np.sin("); b=s.index("    # hanging drops: swell")
s=s[:a]+'''    T_ = np.array([tr(f) for f in F]); steel = list(KINDS).index("steel")
    for pts, ns, end, g, kd in paths:
        s, ns, B = smooth_path(pts, ns); L = s[-1]; th = tab[kd, 0]; w = wmm * rng.lognormal(0, .3) * .5; hh = w * math.tan(math.radians(th) / 2); run = rng.random() < (.85 if kd == steel else .6)
        per = max(.35 * slow, 1.1) / max(slow, 1e-3); v0 = rng.uniform(.03, .14) * speed * run; H0 = L * rng.uniform(.15 if kd == steel else .25, .95 if run else 1.0); phs = rng.uniform(0, 1)
        fine = np.linspace(T_[0], T_[-1], 400); go = sstep(.25, .6, .5 + .5 * np.sin(2 * np.pi * (fine / per + phs))); H = np.interp(T_, fine, H0 + np.concatenate([[0], np.cumsum(v0 * go[1:] * np.diff(fine))])).clip(0, L * .999)
        Lt = min(L, rng.uniform(.015, .07) * (wmm / .002)); hw = rng.uniform(1.25, 1.75)
        if kd == steel and rng.random() < .6: Lt = min(L, w * rng.uniform(5, 12)); hw *= 1.15          # crawling bead with a short tail
        M = int(np.clip(Lt / (w * .5), 24, 90)); put(g, runner((pts, ns, B, s), H, w, hh, Lt, M, hw, rng.uniform(0, 99)), runner_faces(M)); keep = (s >= H[0] - Lt) & (s <= H[-1] + w); tracks.append((pts[keep], w * 1.5))
'''+s[b:]
r("tab[k[q], 0]))","k[q]))")
r('path = os.path.join(ROOT, "cache", "wet", f"{tag or \'x\'}_{seed}_{g}_{os.getpid()}.pc2")','path = os.path.join(ROOT, "cache", "wet", f"{tag or \'x\'}_{seed}_{g}_{os.getpid()}.pc2")')
r('fr[mid])','fr[len(fr) // 2])')
# hero drop
a=s.index("def wet(S, objs, **k):")
s=s[:a]+'''def pendant(R, q, TS=15, SG=18):
    """hanging drop, q 0..1 = dimple .. full pendant with a neck; origin at the attachment, hangs along -Z. (vertices, length)"""
    tt = np.linspace(0, 1, TS); ph = np.arange(SG) / SG * 2 * np.pi; L = R * (.7 + 1.75 * q); k = .35 + 1.5 * q; pr = np.sin(np.pi * tt ** (1 / (1 + .55 * q))) ** .85 * tt ** (k * .45); pr = pr / pr.max(); r = R * (.62 + .38 * q) * pr + R * .75 * (1 - .55 * q) * (1 - tt) ** 2.2; r[-1] = 0
    return np.stack([np.outer(r, np.cos(ph)), np.outer(r, np.sin(ph)), np.outer(-L * tt + R * .3, np.ones(SG))], 2).reshape(-1, 3), L
def rev_faces(TS=15, SG=18):
    i, j = [q.ravel() for q in np.meshgrid(np.arange(TS - 1), np.arange(SG), indexing='ij')]; a, b = i * SG + j, i * SG + (j + 1) % SG; return np.concatenate([np.stack([a, b, b + SG], 1), np.stack([a, b + SG, a + SG], 1)])

def hero(S, objs, start, f0, f1, mm=3., drop=None, tail_mm=25, parent=None):
    """One directed drop: S = shot, start = world point on (or near) the surface at frame f0. It runs down the steepest way, reaches the lowest edge at f1, swells and hangs;
    drop = frame where it lets go (None = keeps hanging). parent = object it rides on (default: first mesh). Call at the end of build() or it is deferred like wet()."""
    def go():
        sc = S.scene; sc.frame_set(int(f0)); dg = bpy.context.evaluated_depsgraph_get(); V, Fc, k = [], [], 0; ob = [o for o in (S.objs(objs)) if o.type == 'MESH' and not o.name.startswith("WET_")]
        for o in ob:
            e = o.evaluated_get(dg); me = e.data; me.calc_loop_triangles(); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); M = np.array(e.matrix_world)
            V.append(co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]); Fc.append(t.reshape(-1, 3) + k); k += len(me.vertices)
        T = np.concatenate(V)[np.concatenate(Fc)]; T = T[np.linalg.norm(T.mean(1) - np.array(start), axis=1) < .15]; bvh = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True)
        h = bvh.find_nearest(Vector(start)); p, nr = h[0], h[1].normalized(); st = mm * .00012; pts, ns = [p.copy()], [nr.copy()]; dv = Vector((0, 0, -1)); vel = None
        for _ in range(900):
            d = dv - nr * dv.dot(nr)
            if d.length < .05: break
            d.normalize(); vel = d if vel is None else (vel * .7 + d * .3).normalized(); a = p + vel * st; h = bvh.find_nearest(a, st * 3)
            if h[0] is None or (h[0] - p).length < st * .15 or h[0].z > p.z + st * .3: break
            nn = h[1] if h[1].dot(nr) > 0 else -h[1]; p = h[0]; nr = (nr * .7 + nn * .3).normalized(); pts.append(p.copy()); ns.append(nr.copy())
        if len(pts) < 5: say("hero: no way down from", tuple(start)); return
        pts, ns = np.array(pts), np.array(ns); s, ns, B = smooth_path(pts, ns); L = s[-1]; F = list(range(0, S.n + 2)); x = np.clip((np.array(F) - f0) / max(1, f1 - f0), 0, 1); x = x + .06 * np.sin(x * 4 * np.pi) * (x < 1); H = L * (.02 + .979 * np.clip(x, 0, 1)); w = mm * .0005; R = mm * .00055
        on = sstep(f1 - 3, f1 + 5, np.array(F, float)); V = runner((pts, ns, B, s), H, w, w * .85, min(L, tail_mm / 1000), 80, 1.45, 3.3, 1 - .75 * on); clock = _clock(S) or (lambda f: f / 24 / S.slow); hang = []; ball = []; at = pts[-1] - ns[-1] * R * .35
        tt = np.linspace(0, np.pi, 15); ph = np.arange(18) / 18 * 2 * np.pi
        for i, f in enumerate(F):
            q = float(sstep(f1, f1 + 26, f)); gone = drop is not None and f >= drop; v, l = pendant(R * (float(on[i]) if not gone else .5), q if not gone else 0); hang.append(v + at + (0 if on[i] > 0 else ns[-1] * -.004))
            t = clock(f) - clock(drop) if gone else 0; r = R * .95 if gone else 0; ball.append(np.stack([np.outer(np.sin(tt), np.cos(ph)) * r, np.outer(np.sin(tt), np.sin(ph)) * r, np.outer(np.cos(tt), np.ones(18)) * r], 2).reshape(-1, 3) + at + np.array([0, 0, -R * 1.7 - 4.905 * t * t]))
        so = Soup(); fr = []
        for v, fc in ((V, runner_faces(80)), (hang, rev_faces()), (ball, rev_faces())): so.f.append(fc + so.n); so.n += len(v[0])
        fr = [np.concatenate([V[i], hang[i], ball[i]]) for i in range(len(F))]; c = bpy.data.collections.new("WET_hero"); sc.collection.children.link(c); o = so.obj("WET_hero", c, fr[int(f1)]); path = os.path.join(ROOT, "cache", "wet", f"{S.id}_hero{len(bpy.data.collections)}_{os.getpid()}.pc2")
        pc2(path, list(zip(F, fr))); md = o.modifiers.new("bake", 'MESH_CACHE'); md.cache_format = 'PC2'; md.filepath = path; par = parent or ob[0]; o.parent = par; o.matrix_parent_inverse = par.evaluated_get(dg).matrix_world.inverted(); say(f"hero drop: {L*1000:.0f} mm way, ends at", np.round(pts[-1], 4).tolist())
    old = getattr(S, "finish", None)
    def fin():
        if old: old()
        f = S.scene.frame_current; go(); S.scene.frame_set(f)
    S.finish = fin

'''+s[a:]
open(p,'w',encoding='utf-8').write(s)
