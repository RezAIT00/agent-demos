"""White seabirds. Near ones: modelled birds with bending wings, flying past below the camera at the breath. Far ones: the same bird, small, in loose flocks."""
import bpy, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
for p in (os.path.join(ROOT, "shared"), HERE):
    if p not in sys.path: sys.path.insert(0, p)
import timeline as TL
B = {}
# ---------------------------------------------------------------- the bird: +X forward, +Y left, Z up, metres. White-tailed tropicbird / white tern build.
NS, NC = 22, 9        # wing stations, chord points
def wing_rest(span=.47):
    """leading/trailing edge of the left wing, flat: s = 0 body .. 1 tip"""
    s = np.linspace(0, 1, NS); y = s * span
    le = np.interp(s, [0, .18, .42, .60, .80, 1], [.070, .098, .118, .085, .000, -.150]); ch = np.interp(s, [0, .12, .42, .62, .82, .94, 1], [.150, .158, .132, .112, .080, .042, .004])
    return s, y, le, ch
def pose(phase, amp, glide, span=.47):
    """left wing surface (NS, NC, 3): inner wing beats, the hand lags behind and folds on the way up"""
    s, y, le, ch = wing_rest(span); a = 1 - glide; beat = math.sin(phase); lag = math.sin(phase - 1.05)
    dih = .10 * glide + a * amp * beat; hand = -.10 * glide + a * (amp * 1.05 * lag - amp * beat * .15); fold = a * .38 * max(0, math.cos(phase)) ** 1.0 + .10 * glide
    ds = span / (NS - 1); ang = dih + hand * np.clip((s - .36) / .25, 0, 1); sw = -fold * np.clip((s - .36) / .2, 0, 1) + .12 * a * max(0, math.cos(phase)) * np.clip(1 - s / .36, 0, 1)
    P = np.zeros((NS, 3)); 
    for i in range(1, NS): P[i] = P[i - 1] + ds * np.array([math.sin(sw[i]), math.cos(sw[i]) * math.cos(ang[i]), math.cos(sw[i]) * math.sin(ang[i])])
    c = np.linspace(0, 1, NC); W = np.zeros((NS, NC, 3)); tw = a * .30 * math.cos(phase) * s
    for i in range(NS):
        cam = .075 * np.sin(np.pi * c ** .7) * ch[i] + .006 * (1 - c) ** 2; x = le[i] - c * ch[i]; W[i, :, 0] = P[i, 0] + x; W[i, :, 1] = P[i, 1] - cam * math.sin(ang[i]); W[i, :, 2] = P[i, 2] + cam * math.cos(ang[i]) - c * ch[i] * tw[i]
    # separate primaries: the trailing edge of the hand is notched
    n = np.where((np.arange(NS) % 2 == 1) & (s > .5), 1, 0); W[:, -1, 0] += n * ch * .16
    return W
def body():
    x = np.array([.215, .185, .160, .135, .10, .05, -.02, -.09, -.15, -.20, -.235]); r = np.array([.002, .008, .024, .031, .034, .047, .052, .043, .028, .015, .008]); z = np.array([.012, .013, .018, .020, .014, .004, 0, .002, .006, .010, .012]); k = 10; V, F = [], []
    for a, b, c in zip(x, r, z):
        for q in range(k): V.append((a, b * math.cos(q * 2 * math.pi / k) * .95, c + b * math.sin(q * 2 * math.pi / k)))
    for i in range(len(x) - 1):
        for q in range(k): a = i * k + q; b = i * k + (q + 1) % k; F.append((a, b, b + k, a + k))
    return np.array(V), F
def topology():
    V, F = body(); nb = len(V); C = [(.80, .80, .78)] * nb
    for i in range(nb):
        if V[i, 0] > .166: C[i] = (.30, .16, .03)       # bill
        elif .138 < V[i, 0] < .165 and abs(V[i, 1]) > .015 and V[i, 2] > .018: C[i] = (.02, .02, .02)      # eye stripe
    G = []; base = nb
    for side in (1, -1):
        for i in range(NS - 1):
            for j in range(NC - 1): a = base + i * NC + j; q = (a, a + 1, a + NC + 1, a + NC); G.append(q if side > 0 else q[::-1])
        base += NS * NC
        s = np.linspace(0, 1, NS)
        for i in range(NS):
            for j in range(NC): dark = (.60 < s[i] < .97 and j < 3); C.append((.05, .05, .055) if dark else (.80, .80, .79) if j < NC - 2 else (.72, .72, .72))
    # tail: a fan and two long streamers
    t0 = base; T = [(-.20, .012, .010), (-.20, -.012, .010), (-.30, .045, .008), (-.33, .018, .010), (-.33, -.018, .010), (-.30, -.045, .008), (-.33, .006, .011), (-.33, -.006, .011), (-.66, .012, -.012), (-.62, -.014, -.010)]
    TF = [(t0, t0 + 2, t0 + 3), (t0, t0 + 3, t0 + 4, t0 + 1), (t0 + 1, t0 + 4, t0 + 5), (t0 + 6, t0 + 8, t0 + 7), (t0 + 7, t0 + 9, t0 + 6)]; C += [(.80, .80, .79)] * 10
    return V, np.array(T), F + G + TF, np.array(C)
BODY, TAIL, FACES, COLS = topology()
def bird(phase, amp, glide):
    W = pose(phase, amp, glide); R = W.copy(); R[..., 1] *= -1; W = W.reshape(-1, 3) + [0, .030, .022]; R = R.reshape(-1, 3) + [0, -.030, .022]; heave = -.022 * (1 - glide) * math.sin(phase - .5); return np.concatenate([BODY, W, R, TAIL]) + [0, 0, heave]

# ---------------------------------------------------------------- flight
def _cam(t):
    p, q, f = TL.camera(t); fw = (q - p) / np.linalg.norm(q - p); rt = np.cross(fw, [0, 0, 1.]); rt /= np.linalg.norm(rt); return p, fw, rt, np.cross(rt, fw), f
def _near():
    """birds that cross the picture. Each flies its own straight, slightly curving line at its own real speed; the line is laid so that it passes the lens at the wanted time and place."""
    r = np.random.default_rng(1859); L = []
    # t of passing, picture x, y (-1..1), distance m, heading relative to the view (deg, 0 = away, 90 = to the right), speed m/s
    for T, u, v, d, h, sp in [(11.55, .35, -.30, 60, 62, 13), (11.75, .55, -.42, 74, 66, 13.5), (12.05, .10, -.46, 52, 58, 12.5), (12.35, -.30, -.22, 88, 70, 13), (12.55, -.42, -.52, 44, 55, 12.5), (12.75, -.10, -.36, 70, 64, 13.5), (13.0, -.62, -.34, 96, 72, 13), (13.4, .42, -.58, 58, 50, 12),
                          (13.7, .20, -.40, 105, 65, 13), (14.0, -.2, -.50, 82, 60, 13), (11.2, -.45, -.50, 90, 60, 13)]:
        L.append(dict(T=T, u=u, v=v, d=d, h=h, sp=sp, ph=r.uniform(0, 6.28), f=r.uniform(2.9, 3.5), amp=r.uniform(.62, .80), g0=r.uniform(0, 5), climb=r.uniform(-.6, .8), turn=r.uniform(-.07, .07), size=r.uniform(.95, 1.12)))
    return L
def _far():
    """loose flocks wheeling over the shore, the reef and the lagoon"""
    r = np.random.default_rng(77); L = []
    for (x, y, z, n, rad, t0, t1) in [(-1500, -1300, 150, 26, 170, 9.5, 16.5), (-700, -1750, 110, 30, 200, 10, 17), (300, -1950, 90, 22, 170, 11, 18.5), (-1050, -900, 330, 14, 140, 10.5, 16), (-600, -2400, 70, 26, 210, 16, 24.1), (1500, -2150, 60, 22, 190, 17, 24.1), (-2100, -900, 60, 22, 190, 17.5, 24.1)]:
        for _ in range(n): L.append(dict(c=(x + r.normal(0, rad * .4), y + r.normal(0, rad * .4), z + r.normal(0, 26)), R=r.uniform(.3, 1.0) * rad, w=r.choice([-1, 1]) * 1.0, sp=r.uniform(9, 13), a=r.uniform(0, 6.28), ph=r.uniform(0, 6.28), f=r.uniform(2.6, 3.4), g0=r.uniform(0, 6), t0=t0, t1=t1, e=r.uniform(.5, 1), k=r.uniform(0, 3.14)))
    return L
NEAR, FAR = _near(), _far()
def _glide(t, g0):      # beats for a while, then holds the wings still
    x = ((t + g0) % 3.4) / 3.4; return float(TL.smoothstep(.55, .66, x) * (1 - TL.smoothstep(.90, .99, x)))
def _frame(P, vel, bank):
    f = vel / np.linalg.norm(vel); l = np.cross([0, 0, 1.], f); l /= np.linalg.norm(l); u = np.cross(f, l); c, s = math.cos(bank), math.sin(bank); l2 = l * c + u * s; u2 = u * c - l * s; return np.stack([f, l2, u2], 0), P
def states(t):
    """[(position, rows forward/left/up, scale, phase, amplitude, glide)] of every bird at t"""
    S = []
    for b in NEAR:
        if abs(t - b["T"]) > 4.5: continue
        p, fw, rt, up, f = _cam(b["T"]); s = 18. / f; d = b["d"]; X = p + d * (fw + rt * b["u"] * s * .8 + up * b["v"] * s); h = math.radians(b["h"]); fl = np.array([fw[0], fw[1], 0]); fl /= np.linalg.norm(fl); D = fl * math.cos(h) + np.array([rt[0], rt[1], 0]) * math.sin(h)
        q = t - b["T"]; tu = b["turn"] * q; D2 = np.array([D[0] * math.cos(tu) - D[1] * math.sin(tu), D[0] * math.sin(tu) + D[1] * math.cos(tu), 0])
        # the birds ride with the camera's own slow drift, or a 200 m/s camera would tear past them
        cp = _cam(t)[0] - p; P = X + cp + D2 * b["sp"] * q + np.array([0, 0, b["climb"] * q]); g = _glide(t, b["g0"]); P[2] += .35 * math.sin(t * 1.1 + b["ph"]); vel = D2 * b["sp"] + np.array([0, 0, b["climb"] + .35 * 1.1 * math.cos(t * 1.1 + b["ph"])]); M, P = _frame(P, vel, -b["turn"] * 2.5 + .12 * math.sin(t * .9 + b["ph"]))
        S.append((P, M, b["size"], b["ph"] + 2 * math.pi * b["f"] * t, b["amp"], g))
    for b in FAR:
        if not (b["t0"] < t < b["t1"]): continue
        om = b["w"] * b["sp"] / b["R"]; a = b["a"] + om * t; e = b["e"]; x, y = b["R"] * math.cos(a), b["R"] * e * math.sin(a); c, s = math.cos(b["k"]), math.sin(b["k"]); vx, vy = -b["R"] * math.sin(a) * om, b["R"] * e * math.cos(a) * om
        P = np.array(b["c"]) + [x * c - y * s, x * s + y * c, 8 * math.sin(a * 2 + b["ph"])]; v = np.array([vx * c - vy * s, vx * s + vy * c, 0.3 * math.cos(a)]); v = v if np.linalg.norm(v) > .5 else np.array([1., 0, 0]); M, P = _frame(P, v, b["w"] * .35); fade = float(TL.smoothstep(b["t0"], b["t0"] + .8, t) * (1 - TL.smoothstep(b["t1"] - .8, b["t1"], t))) if b["t1"] < 24 else float(TL.smoothstep(b["t0"], b["t0"] + .8, t))
        S.append((P, M, 1.35 * fade, b["ph"] + 2 * math.pi * b["f"] * t, .7, _glide(t, b["g0"])))
    return S

def build(scene, col, quality):
    c = bpy.data.collections.new("Life birds"); col.children.link(c); m = bpy.data.materials.new("LF bird")
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; nt.nodes.clear(); a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "col"; d = nt.nodes.new("ShaderNodeBsdfDiffuse"); t = nt.nodes.new("ShaderNodeBsdfTranslucent"); x = nt.nodes.new("ShaderNodeMixShader"); o = nt.nodes.new("ShaderNodeOutputMaterial"); L = nt.links.new
    x.inputs[0].default_value = .30; L(a.outputs["Color"], d.inputs[0]); L(a.outputs["Color"], t.inputs[0]); L(d.outputs[0], x.inputs[1]); L(t.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0]); B["n"] = len(NEAR) + len(FAR); nv = len(COLS)
    B["mat"] = m; me = bpy.data.meshes.new("LF birds"); B["ob"] = bpy.data.objects.new("LF birds", me); c.objects.link(B["ob"]); B["count"] = -1

def _mesh(n):
    me = B["ob"].data; me.clear_geometry(); nv = len(COLS); F, st, tot = [], [], []; k = 0
    for q in FACES: st.append(k); tot.append(len(q)); F += list(q); k += len(q)
    F = np.array(F); st = np.array(st); me.vertices.add(nv * n); me.loops.add(k * n); me.loops.foreach_set("vertex_index", (F[None] + np.arange(n)[:, None] * nv).ravel().astype("i4")); me.polygons.add(len(st) * n); me.polygons.foreach_set("loop_start", (st[None] + np.arange(n)[:, None] * k).ravel().astype("i4")); a = me.attributes.get("col") or me.attributes.new("col", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.tile(np.concatenate([COLS, np.ones((nv, 1))], 1), (n, 1)).astype("f4").ravel()); me.polygons.foreach_set("use_smooth", np.ones(len(st) * n, bool)); 
    if not me.materials: me.materials.append(B["mat"])
    me.update(calc_edges=True); B["count"] = n
def update(scene, t, quality):
    S = states(t); ob = B["ob"]; ob.hide_render = not S
    if not S: return
    if len(S) != B["count"]: _mesh(len(S))
    V = np.concatenate([(bird(ph, am, g) * sc) @ M + P for P, M, sc, ph, am, g in S]); ob.data.vertices.foreach_set("co", V.astype("f4").ravel()); ob.data.update()
