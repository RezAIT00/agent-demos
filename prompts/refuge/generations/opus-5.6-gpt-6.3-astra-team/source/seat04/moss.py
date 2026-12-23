"""Seat 04: moss. build_moss(col) makes MOSS_main / MOSS_orange / MOSS_cable / MOSS_static_* + stalks."""
from s4lib import *
import os
GA = math.radians(137.508)


# ------------------------------------------------------------------ shoots
def leaf(mb, p, d, side, nrm, L, W, h0, h1, rnd, curl=0.25, fold=0.35):
    """lanceolate leaf: base point, two rows of 3, tip. d along, side across, nrm up face"""
    def row(t, w):
        c = p + d * (L * t) - nrm * (L * curl * t * t)
        k = nrm * (w * fold)
        hh = h0 + (h1 - h0) * t
        return [mb.vert(c - side * w + k, hh=hh, rnd=rnd), mb.vert(c, hh=hh * 0.86, rnd=rnd), mb.vert(c + side * w + k, hh=hh, rnd=rnd)]
    b = mb.vert(p, hh=h0 * 0.8, rnd=rnd)
    r1 = row(0.28, W * 0.5); r2 = row(0.66, W * 0.36)
    t = mb.vert(p + d * L - nrm * (L * curl), hh=h1, rnd=rnd)
    mb.face(b, r1[1], r1[0]); mb.face(b, r1[2], r1[1])
    mb.face(r1[0], r1[1], r2[1], r2[0]); mb.face(r1[1], r1[2], r2[2], r2[1])
    mb.face(r2[0], r2[1], t); mb.face(r2[1], r2[2], t)


def tube_simple(mb, pts, radii, sides, ats):
    prev = None
    for i, (p, r) in enumerate(zip(pts, radii)):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
        a, b = frame_from(d, Vector((0.13, 1, 0.07)))
        ring = [mb.vert(p + (a * math.cos(2 * math.pi * k / sides) + b * math.sin(2 * math.pi * k / sides)) * r, **ats[i]) for k in range(sides)]
        if prev:
            for k in range(sides):
                k2 = (k + 1) % sides
                mb.face(prev[k], prev[k2], ring[k2], ring[k])
        prev = ring
    c = mb.vert(pts[-1], **ats[-1])
    for k in range(sides): mb.face(prev[k], prev[(k + 1) % sides], c)


def shoot_star(rng, H, n, L, W, spread):
    """upright leafy shoot, open star at the top"""
    mb = MB(); bend = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0)) * 0.22
    def ax(t): return Vector((0, 0, H * t)) + bend * (H * t * t)
    pts = [ax(t) for t in (0, 0.35, 0.7, 0.97)]
    tube_simple(mb, pts, [0.00022, 0.0002, 0.00017, 0.0001], 3, [dict(hh=0.02 + 0.3 * t, rnd=0.5) for t in (0, 0.35, 0.7, 1)])
    ph = rng.uniform(0, 6.28)
    for i in range(n):
        t = 0.10 + 0.90 * (i / (n - 1)) ** 0.75
        a = ph + i * GA
        el = math.radians(spread * (1 - t) ** 0.55 + 14 + rng.uniform(-9, 9))       # angle away from the stem
        out = Vector((math.cos(a), math.sin(a), 0)); up = Vector((bend.x * t, bend.y * t, 1)).normalized()
        d = (up * math.cos(el) + out * math.sin(el)).normalized()
        side = d.cross(up).normalized() if d.cross(up).length > 1e-4 else Vector((1, 0, 0))
        nr = side.cross(d).normalized()
        if nr.z < 0: nr = -nr
        l = L * (0.62 + 0.55 * math.sin(math.pi * min(1, t * 0.9 + 0.1))) * rng.uniform(0.85, 1.15)
        leaf(mb, ax(t), d, side, nr, l, W * rng.uniform(0.85, 1.15), 0.06 + 0.62 * t, 0.30 + 0.70 * t, rng.random(), curl=rng.uniform(0.10, 0.42))
    return mb


def shoot_frond(rng, Len, nb):
    """creeping feathery branch along +X, rising at the tip"""
    mb = MB(); w = rng.uniform(-0.35, 0.35)
    def ax(t): return Vector((Len * t, Len * w * t * t, 0.0009 + Len * (0.10 * t + 0.26 * t * t)))
    ts = [i / 6 for i in range(7)]
    tube_simple(mb, [ax(t) for t in ts], [0.0002 * (1.1 - 0.6 * t) for t in ts], 3, [dict(hh=0.15 + 0.4 * t, rnd=0.5) for t in ts])
    n = 30
    for i in range(n):                                  # leaves on main axis
        t = 0.05 + 0.95 * i / (n - 1); a = i * GA
        T = (ax(min(1, t + 0.02)) - ax(t - 0.02)).normalized(); s1, s2 = frame_from(T)
        o = s1 * math.cos(a) + s2 * math.sin(a); d = (T * 0.75 + o * 0.7).normalized(); sd = T.cross(o).normalized()
        leaf(mb, ax(t), d, sd, sd.cross(d) if sd.cross(d).z > 0 else -sd.cross(d), 0.0015 * rng.uniform(0.8, 1.2), 0.0007, 0.1 + 0.4 * t, 0.45 + 0.5 * t, rng.random())
    for j in range(nb):                                 # side branchlets
        t = 0.12 + 0.75 * j / nb; sgn = 1 if j % 2 else -1
        T = (ax(t + 0.02) - ax(t - 0.02)).normalized(); sd = Vector((0, 0, 1)).cross(T).normalized() * sgn
        D = (T * 0.65 + sd * 0.9 + Vector((0, 0, rng.uniform(0.05, 0.4)))).normalized(); bl = Len * 0.42 * (1 - t * 0.72) * rng.uniform(0.8, 1.15)
        s1, s2 = frame_from(D); m = 9
        for i in range(m):
            u = (i + 0.5) / m; a = i * GA; o = s1 * math.cos(a) + s2 * math.sin(a)
            d = (D * 0.8 + o * 0.65).normalized(); q = D.cross(o).normalized(); nr = q.cross(d)
            leaf(mb, ax(t) + D * (bl * u), d, q, nr if nr.z > 0 else -nr, 0.0013 * rng.uniform(0.8, 1.2), 0.0006, 0.2 + 0.3 * u, 0.5 + 0.45 * u, rng.random())
    return mb


def stalk(rng, H):
    mb = MB(); lx, ly = rng.uniform(-0.16, 0.16), rng.uniform(-0.16, 0.16); hook = rng.uniform(0.5, 1.6); a = rng.uniform(0, 6.28)
    pts = []; ats = []; rad = []
    for i in range(9):
        t = i / 8; pts.append(Vector((lx * H * t * t, ly * H * t * t, H * t))); rad.append(0.00020 - 0.00006 * t); ats.append(dict(hh=0.45 * t, rnd=0.5))
    p = pts[-1].copy(); d = (pts[-1] - pts[-2]).normalized(); out = Vector((math.cos(a), math.sin(a), 0))
    for i in range(4):                                  # little neck bend
        d = (d + out * 0.26 * hook - Vector((0, 0, 0.12 * hook))).normalized(); p = p + d * 0.0004; pts.append(p.copy()); rad.append(0.00016); ats.append(dict(hh=0.47, rnd=0.5))
    cl = 0.0030 * rng.uniform(0.85, 1.15)               # capsule with a pointed lid
    prof = [(0.0, 0.0002), (0.08, 0.00042), (0.25, 0.00068), (0.5, 0.00078), (0.68, 0.00072), (0.74, 0.00060), (0.76, 0.00066), (0.86, 0.00036), (1.0, 0.00006)]
    for t, r in prof:
        pts.append(p + d * (cl * t + 0.0001)); rad.append(r); ats.append(dict(hh=0.55 + 0.45 * t, rnd=0.5))
    tube_simple(mb, pts, rad, 7, ats)
    return mb


# ------------------------------------------------------------------ materials
def moss_material():
    m, g = new_mat("S4_moss")
    out = g.n("ShaderNodeOutputMaterial")
    hh = sh_attr(g, "hh").outputs["Fac"]; rnd = sh_attr(g, "rnd").outputs["Fac"]
    tint = sh_attr(g, "tint", "INSTANCER").outputs["Fac"]; dry = sh_attr(g, "dry", "INSTANCER").outputs["Fac"]; dep = sh_attr(g, "depth", "INSTANCER").outputs["Fac"]
    h2 = g.m("MULTIPLY", hh, g.add(0.35, g.mul(dep, 0.65)))
    c1 = ramp(g, h2, [(0.0, (0.0015, 0.004, 0.001)), (0.22, (0.016, 0.060, 0.004)), (0.48, (0.09, 0.27, 0.012)), (0.78, (0.22, 0.52, 0.026)), (1.0, (0.42, 0.72, 0.09))])
    c2 = ramp(g, h2, [(0.0, (0.002, 0.004, 0.001)), (0.22, (0.024, 0.060, 0.004)), (0.48, (0.15, 0.27, 0.012)), (0.78, (0.36, 0.52, 0.035)), (1.0, (0.60, 0.74, 0.14))])
    c = mixc(g, g.m("ADD", g.mul(tint, 0.65), g.mul(rnd, 0.3), clamp=True), c1, c2)
    ol = ramp(g, h2, [(0.0, (0.004, 0.004, 0.001)), (0.3, (0.030, 0.034, 0.006)), (0.6, (0.12, 0.125, 0.018)), (1.0, (0.36, 0.34, 0.07))])
    br = ramp(g, h2, [(0.0, (0.005, 0.003, 0.001)), (0.3, (0.035, 0.018, 0.007)), (0.65, (0.16, 0.080, 0.025)), (1.0, (0.40, 0.26, 0.10))])
    c = mixc(g, g.smooth(dry, 0.0, 0.5), c, ol); c = mixc(g, g.smooth(dry, 0.5, 1.0), c, br)
    p = g.n("ShaderNodeBsdfPrincipled"); g.set(p.inputs["Base Color"], c); p.inputs["Roughness"].default_value = 0.42
    p.inputs["Specular IOR Level"].default_value = 0.35
    tr = g.n("ShaderNodeBsdfTranslucent"); g.set(tr.inputs["Color"], mixc(g, 1.0, c, (1.25, 1.2, 0.5), "MULTIPLY"))
    mx = g.n("ShaderNodeMixShader"); g.set(mx.inputs[0], g.mul(g.smooth(h2, 0.2, 0.8), 0.5))
    g.t.links.new(p.outputs[0], mx.inputs[1]); g.t.links.new(tr.outputs[0], mx.inputs[2]); g.t.links.new(mx.outputs[0], out.inputs[0])
    s, g = new_mat("S4_stalk")
    out = g.n("ShaderNodeOutputMaterial"); hh = sh_attr(g, "hh").outputs["Fac"]
    c = ramp(g, hh, [(0.0, (0.10, 0.10, 0.012)), (0.12, (0.22, 0.045, 0.012)), (0.45, (0.42, 0.085, 0.022)), (0.56, (0.30, 0.16, 0.02)), (0.78, (0.42, 0.20, 0.03)), (0.84, (0.36, 0.05, 0.015)), (1.0, (0.55, 0.16, 0.04))])
    p = g.n("ShaderNodeBsdfPrincipled"); g.set(p.inputs["Base Color"], c); p.inputs["Roughness"].default_value = 0.32
    p.inputs["Subsurface Weight"].default_value = 0.0
    g.t.links.new(p.outputs[0], out.inputs[0])
    return m, s


# ------------------------------------------------------------------ growth node group
def moss_group():
    ng = bpy.data.node_groups.new("S4_moss_grow", "GeometryNodeTree"); g = G(None, tree=ng); ng.is_modifier = True
    g.sock("Geometry", "OUTPUT", "NodeSocketGeometry")
    g.sock("Geometry", "INPUT", "NodeSocketGeometry"); g.sock("Growth"); g.sock("Hose", kind="NodeSocketObject"); g.sock("Src", kind="NodeSocketCollection")
    g.sock("Verts", kind="NodeSocketInt", default=0)
    gi = g.n("NodeGroupInput").outputs; go = g.n("NodeGroupOutput")
    gr = gi["Growth"]
    oi = g.n("GeometryNodeObjectInfo", transform_space="RELATIVE"); g.set(oi.inputs["Object"], gi["Hose"]); hose = oi.outputs["Geometry"]
    ds = g.n("GeometryNodeAttributeDomainSize", component="MESH"); g.set(ds.inputs[0], hose)
    same = g.n("FunctionNodeCompare", data_type="INT", operation="EQUAL")
    ia = [i for i in same.inputs if i.type == "INT"]; g.set(ia[0], ds.outputs["Point Count"]); g.set(ia[1], gi["Verts"])
    pos = g.n("GeometryNodeInputPosition").outputs[0]
    P = []
    for k in ("i0", "i1", "i2"):
        si = g.n("GeometryNodeSampleIndex", data_type="FLOAT_VECTOR", domain="POINT"); g.set(si.inputs["Geometry"], hose)
        g.set(si.inputs["Value"], pos); g.set(si.inputs["Index"], g.attr(k, "INT")); P.append(si.outputs[0])
    w = g.sep(g.attr("w", "FLOAT_VECTOR"))
    live = g.vsum(g.vscale(P[0], w[0]), g.vscale(P[1], w[1]), g.vscale(P[2], w[2]))
    nl = g.v("NORMALIZE", g.v("CROSS_PRODUCT", g.v("SUBTRACT", P[1], P[0]), g.v("SUBTRACT", P[2], P[0])))
    p = g.switch(same.outputs[0], pos, live, "VECTOR"); n = g.switch(same.outputs[0], g.attr("nrm", "FLOAT_VECTOR"), nl, "VECTOR")
    b = g.attr("birth"); dur = g.attr("dur")
    k = g.smooth(gr, b, g.add(b, dur))
    k = g.mul(k, g.smooth(gr, b, g.add(b, 0.45), 0.80, 1.0, "LINEAR"))
    k = g.mul(k, g.smooth(gr, 1.0, 1.02, 1.0, 1.07, "LINEAR"))
    size = g.mul(k, g.attr("size"))
    base = g.vadd(p, g.vscale(n, g.mul(g.attr("lift"), k)))
    geo = g.setpos(gi["Geometry"], base)
    zdir = g.vadd(n, g.attr("lean", "FLOAT_VECTOR"))
    al = g.n("FunctionNodeAlignRotationToVector", axis="Z"); g.set(al.inputs["Vector"], zdir)
    aa = g.n("FunctionNodeAxisAngleToRotation"); g.set(aa.inputs["Axis"], (0, 0, 1)); g.set(aa.inputs["Angle"], g.add(g.attr("spin"), g.mul(k, 0.9)))
    rr = g.n("FunctionNodeRotateRotation", rotation_space="LOCAL"); g.set(rr.inputs[0], al.outputs[0]); g.set(rr.inputs[1], aa.outputs[0])
    ci = g.n("GeometryNodeCollectionInfo", transform_space="ORIGINAL"); g.set(ci.inputs["Collection"], gi["Src"])
    ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    ip = g.n("GeometryNodeInstanceOnPoints"); g.set(ip.inputs["Points"], geo); g.set(ip.inputs["Selection"], g.cmp("GREATER_THAN", k, 0.004))
    g.set(ip.inputs["Instance"], ci.outputs[0]); ip.inputs["Pick Instance"].default_value = True; g.set(ip.inputs["Instance Index"], g.attr("var", "INT"))
    g.set(ip.inputs["Rotation"], rr.outputs[0]); g.set(ip.inputs["Scale"], g.xyz(size, size, size))
    old = g.store(ip.outputs[0], "dry", g.mul(g.attr("dry"), g.smooth(gr, 0.45, 0.95, 0.12, 1.0)), dom="INSTANCE")     # fresh green at first, olive and brown tufts with the years
    g.t.links.new(old, go.inputs[0])
    return ng


# ------------------------------------------------------------------ surface sampling
def load_ext(blend, names):
    """append objects from another seat as refuge_ext stand-ins"""
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        dst.objects = [n for n in names if n in src.objects]
    out = {}
    for o in dst.objects:
        if o is None: continue
        o["refuge_ext"] = True; out[o.name.split(".")[0]] = o
    return out


def eval_tris(obs):
    """world-space rest triangles of evaluated meshes -> verts, tri index, object id"""
    dg = bpy.context.evaluated_depsgraph_get(); V = []; T = []; off = 0; nv = []
    for o in obs:
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles()
        v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
        M = np.array(e.matrix_world); v = v @ M[:3, :3].T + M[:3, 3]
        t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
        V.append(v); T.append(t + off); off += len(v); nv.append(len(v)); e.to_mesh_clear()
    return np.concatenate(V), np.concatenate(T), nv


def scatter(V, T, n, rng):
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    cr = np.cross(b - a, c - a); ar = np.linalg.norm(cr, axis=1); N = cr / np.maximum(ar, 1e-12)[:, None]
    f = rng.choice(len(T), n, p=ar / ar.sum())
    r1 = np.sqrt(rng.random(n)); r2 = rng.random(n); w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
    P = a[f] * w[:, :1] + b[f] * w[:, 1:2] + c[f] * w[:, 2:3]
    return P, N[f], T[f], w


def centreline(pts):
    o = rc.tube("S4_tmp", [Vector(p) for p in pts], 0.0); me = o.to_mesh(); v = np.array([x.co[:] for x in me.vertices]); o.to_mesh_clear()
    bpy.data.objects.remove(o)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(v, axis=0), axis=1))]
    u = np.linspace(0, d[-1], 400)
    return np.stack([np.interp(u, d, v[:, i]) for i in range(3)], 1), u


def hose_coords(P, C, S):
    """arc length s and angle theta (0 = top, + = camera side) of points around a centreline"""
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    z = np.array([0, 0, 1.0]); U = z - T * T[:, 2:3]; U /= np.linalg.norm(U, axis=1)[:, None]; W = np.cross(T, U)
    i = np.empty(len(P), int)
    for k in range(0, len(P), 4000): i[k:k + 4000] = np.argmin(((P[k:k + 4000, None] - C[None]) ** 2).sum(2), axis=1)
    r = P - C[i]
    return S[i], np.arctan2((r * W[i]).sum(1), (r * U[i]).sum(1)), i


def poisson_pick(P, rad, order):
    """greedy thinning with per-point radius (kd-tree: every kept point removes its neighbours)"""
    from mathutils.kdtree import KDTree
    n = len(P); kd = KDTree(n)
    for i, p in enumerate(P.tolist()): kd.insert(p, i)
    kd.balance(); alive = np.ones(n, bool); keep = []; rmax = float(rad.max()); R_ = rad.tolist(); Pl = P.tolist()
    for i in order.tolist():
        if not alive[i]: continue
        keep.append(i); ri = R_[i]
        for _, j, d in kd.find_range(Pl[i], 0.5 * (ri + rmax)):
            if d < 0.5 * (ri + R_[j]): alive[j] = False
    return np.array(keep, int)


def fnoise(P, freq, seed):
    return np.array([noise.noise(Vector((p[0] * freq + seed, p[1] * freq - seed, p[2] * freq + seed * 0.37))) for p in P])


def dress(name, col, ng, hose, nverts, P, N, I, W, birth_c, dens_rad, cush_rad, rng, srcs, mats, dome=0.0045, size=1.0, stalks=None, creep=0.25, dur=0.06, mask=None, jit=0.022):
    """turn surface samples into cushions of shoots. birth_c(P) gives the birth of a cushion centre (>=2 = never)."""
    n = len(P); order = rng.permutation(n)
    crad = cush_rad * rng.uniform(0.65, 1.35, n)
    cen = poisson_pick(P, crad, order)
    cb = birth_c(P[cen], cen) ; ok = cb < 1.5; cen = cen[ok]; cb = cb[ok]
    if len(cen) == 0: return None
    keep = poisson_pick(P, np.full(n, dens_rad) * rng.uniform(0.75, 1.25, n), rng.permutation(n))
    mk = mask(keep) if mask else np.ones(len(keep)); keep = keep[mk > 0.02]; mk = mk[mk > 0.02]
    D = np.sqrt(((P[keep, None] - P[cen][None]) ** 2).sum(2)); j = np.argmin(D, 1); dist = D[np.arange(len(keep)), j]
    R = crad[cen][j] * 0.72; q = dist / R
    lim = 1.15 + 0.35 * rng.random(len(keep)); ok = q < lim; keep, j, q, dist, mk = keep[ok], j[ok], q[ok], dist[ok], mk[ok]
    m = len(keep); qc = np.clip(q, 0, 1); domef = np.sqrt(np.clip(1 - (0.92 * qc) ** 2, 0, 1))
    out = (P[keep] - P[cen][j]); out = out / np.maximum(np.linalg.norm(out, axis=1), 1e-6)[:, None]
    csz = rng.uniform(0.72, 1.25, len(cen))[j]
    birth = cb[j] + jit * q + rng.uniform(0, jit, m); birth = np.maximum(birth, 0.0)
    fr = rng.random(m); isfr = (fr < creep * (0.35 + 0.65 * qc)); ns, nf = srcs["nstar"], srcs["nfrond"]
    var = np.where(isfr, ns + rng.integers(0, nf, m), rng.integers(0, ns, m))
    lean = out * (0.75 * qc)[:, None] + rng.normal(0, 0.16, (m, 3)) + np.array([0, 0, 0.28])
    u_ = rng.random(len(cen)); late_ = np.clip((cb - 0.06) / 0.1, 0, 1); dryc = (np.where(u_ < 0.17, rng.uniform(0.68, 1.0, len(cen)), np.where(u_ < 0.58, rng.uniform(0.18, 0.55, len(cen)), 0.0)))[j]
    at = dict(dry=np.clip(dryc + rng.normal(0, 0.05, m) * (dryc > 0), 0, 1), i0=I[keep, 0], i1=I[keep, 1], i2=I[keep, 2], w=W[keep], nrm=N[keep], birth=birth, dur=np.full(m, dur) * rng.uniform(0.8, 1.3, m),
              size=np.minimum(mk * csz * (0.62 + 0.5 * domef) * rng.uniform(0.8, 1.2, m), 1.45) * size, lift=mk * dome * csz * size * domef - 0.0006, lean=lean, spin=rng.uniform(0, 6.283, m), var=var,
              tint=np.clip(rng.uniform(-0.15, 1.15, len(cen))[j] * 0.85 + rng.uniform(-0.1, 0.25, m), 0, 1), depth=np.clip((0.42 + 0.6 * domef) * rng.uniform(0.72, 1.12, len(cen))[j], 0, 1), id=np.arange(m))
    o = bpy.data.objects.new(name, points_mesh(name, P[keep], at)); col.objects.link(o)
    add_mod(o, ng, Hose=hose, Src=srcs["shoots"], Verts=nverts)
    res = [o]
    if stalks:
        cnt, bfun = stalks
        cand = np.where((domef > 0.45))[0]; bb = bfun(P[keep][cand], birth[cand]); cand = cand[bb < 1.5]; bb = bb[bb < 1.5]
        if len(cand):
            # stalks stand in small groups
            grp = rng.permutation(len(cen))[: max(3, cnt // 7)]; wgt = np.where(np.isin(j[cand], grp), 1.0, 0.03); wgt /= wgt.sum()
            pick = rng.choice(len(cand), min(cnt, len(cand)), replace=False, p=wgt); c = cand[pick]; ms = len(c)
            at2 = {k: v[c] for k, v in at.items()}
            at2.update(birth=np.maximum(bb[pick], birth[c] + 0.02), dur=rng.uniform(0.045, 0.075, ms), size=rng.uniform(1.35, 2.05, ms), var=rng.integers(0, srcs["nstalk"], ms),
                       lean=out[c] * 0.12 + rng.normal(0, 0.10, (ms, 3)) + np.array([0, 0, 0.75]), lift=np.full(ms, 0.001), id=np.arange(ms))
            o2 = bpy.data.objects.new(name + "_stalks", points_mesh(name + "_stalks", P[keep][c], at2)); col.objects.link(o2)
            add_mod(o2, ng, Hose=hose, Src=srcs["stalks"], Verts=nverts); res.append(o2)
    print("MOSS", name, m, "shoots", len(cen), "cushions")
    return res


def sources():
    mm, ms = moss_material(); rng = random.Random(4); obs = []
    spec = [(0.0070, 34, 0.0027, 0.00095, 62), (0.0082, 38, 0.0030, 0.00100, 70), (0.0062, 30, 0.0025, 0.00100, 58), (0.0052, 28, 0.0023, 0.00095, 55),
            (0.0044, 26, 0.0021, 0.00085, 60), (0.0090, 40, 0.0029, 0.00090, 74), (0.0058, 32, 0.0031, 0.00080, 80)]
    for i, s in enumerate(spec): obs.append(shoot_star(rng, *s).obj("S4_shoot_%02d" % i, [mm]))
    ns = len(obs)
    for i in range(3): obs.append(shoot_frond(rng, 0.010 + 0.0018 * i, 8 + i).obj("S4_shoot_%02d" % (ns + i), [mm]))
    st = [stalk(rng, h).obj("S4_stalk_%02d" % i, [ms]) for i, h in enumerate((0.015, 0.018, 0.021, 0.0165))]
    return dict(shoots=src_collection("S4_SRC_shoots", obs), stalks=src_collection("S4_SRC_stalks", st), nstar=ns, nfrond=3, nstalk=len(st))


def standin_hose(name, pts, r, col):
    o = rc.tube(name + "_c", [Vector(p) for p in pts], r); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o); q = bpy.data.objects.new(name, me); q["refuge_ext"] = True; col.objects.link(q); me.materials.append(rc.placeholder_material("X_dark", (0.03, 0.032, 0.035), 0.3))
    return q


_cs = np.array([0.0, .160, .1789, .198, .225, .262, .300, .335, .362, 1.0]); _ct = np.array([-2., -1., 1., 19., 41., 50., 46., 54., 57., 57.])


def crack_theta(s):
    """crack angle along the main hose, same table as seat 2 (seat02/s2_params.py), radians"""
    try:
        sys.path.append(r"{{FOLDER}}/seat02"); import s2_params as q
        return np.radians(q.crack_theta(s))
    except Exception as e:
        print("crack fallback", e); return np.radians(np.interp(s, _cs, _ct))


def cover_mask(score, sel, share, soft):
    """keep only the best `share` of the surface samples in sel; returns 0..1 (0 = bare, small at patch edges)"""
    thr = np.quantile(score[sel], 1 - share); k = np.clip((score - thr) / soft, 0, 1)
    return np.where(score > thr, 0.45 + 0.70 * k ** 0.8, 0.0)


def build_moss(col, ext):
    """ext: dict of hose objects by contract name"""
    rng = np.random.default_rng(7); srcs = sources(); ng = moss_group(); mats = None
    # --- main hose
    C, S = centreline(rc.HOSE_MAIN); imp = np.array(rc.IMPACT)
    s0, th0, _ = hose_coords(imp[None], C, S); s0, th0 = float(s0[0]), float(th0[0]); print("impact s", s0, "theta", math.degrees(th0), "len", S[-1])
    V, T, nv = eval_tris([ext["HOSE_main"]]); P, N, I, W = scatter(V, T, 90000, rng); s, th, _ = hose_coords(P, C, S)
    ck = crack_theta(s)
    down = ([0, 0.006, 0.02, 0.04, 0.085, 0.155, 0.25, 0.36, 0.49, 0.60, 0.9], [0.0, 0.012, 0.045, 0.085, 0.13, 0.19, 0.25, 0.30, 0.355, 0.40, 0.45])
    up = ([0, 0.006, 0.02, 0.04, 0.08, 0.13, 0.3], [0.0, 0.015, 0.06, 0.12, 0.21, 0.30, 0.42])

    lat_ = np.abs(np.angle(np.exp(1j * (th - ck)))) * rc.HOSE_MAIN_R; ina = np.interp(s, [0.15, 0.17, 0.36, 0.40], [0, 1, 1, 0])
    sag = np.exp(-((s - 0.52) / 0.05) ** 2) + np.exp(-((s - 0.80) / 0.07) ** 2)            # hollows: right of the nest, where it dives into the soil
    score = 0.85 * np.exp(-(lat_ / 0.013) ** 2) * ina + 0.55 * np.cos(th - 0.15) + 0.95 * fnoise(P, 17, 6.6) + 0.45 * fnoise(P, 48, 1.9) + 1.1 * np.exp(-((s - s0 - 0.012) / 0.042) ** 2) + 0.55 * sag
    cov = cover_mask(score, (np.degrees(th) > -70) & (np.degrees(th) < 130), 0.50, 0.55); cov = cov * np.clip(1.0 + 1.15 * fnoise(P, 27, 12.4) + 0.4 * fnoise(P, 60, 5.7), 0.45, 1.5); print("cover main", (cov > 0).mean())

    def birth_main(p, idx):
        ds = s[idx] - s0; lat = np.abs(np.angle(np.exp(1j * (th[idx] - ck[idx])))) * rc.HOSE_MAIN_R
        nz = fnoise(p, 38, 3.1); n2 = fnoise(p, 14, 9.7)
        d = np.sqrt(ds ** 2 + (lat * 1.5) ** 2) * (1 + 0.45 * nz) + 0.4 * lat * (np.abs(ds) > 0.03)
        b = np.where(ds > 0, np.interp(d, *down), np.interp(d, *up))
        edge = np.radians(118) + 0.5 * n2                 # underside stays bare
        a = np.abs(th[idx] - 0.25); b = np.where(a > edge, 9.0, b)
        b = np.where(cov[idx] <= 0, 9.0, b)
        x = p[:, 0]                                        # nest seat: thin, only the camera-side flank and later
        seat = (np.abs(x) < 0.085) & (np.abs(th[idx]) < 1.0); b = np.where(seat, 9.0, b)
        return b
    nzs = fnoise(P, 55, 4.4)

    def text_mask(k):                                      # shoots stop above FLEX EP / CR and get short at the border
        lim = 57 + 9 * nzs[k]; deg = np.degrees(th[k]); ins = np.interp(s[k], [0.120, 0.134, 0.262, 0.285, 0.31], [0, 1, 1, 0.55, 0])
        m = np.clip((lim - deg) / 14 + 0.25, 0, 1); m = np.where(deg > 128 + 8 * nzs[k], 1.0, m); return np.clip(1 - ins * (1 - m), 0, 1) * cov[k]
    stalk_b = lambda p, b: np.where((np.abs(p[:, 0]) > 0.085), np.maximum(0.105 + 0.055 * rng.random(len(b)), b + 0.015), 9.0)
    dress("MOSS_main", col, ng, ext["HOSE_main"], nv[0], P, N, I, W, birth_main, 0.0019, 0.0120, rng, srcs, mats, size=1.12, dome=0.0055, stalks=(130, stalk_b), mask=text_mask)
    # first sprouts right in the crack
    m = np.where(np.abs(np.angle(np.exp(1j * (th - ck)))) * rc.HOSE_MAIN_R < 0.0016)[0]; m = m[(s[m] - s0 < 0.18) & (s[m] - s0 > -0.02)]
    dress("MOSS_crack", col, ng, ext["HOSE_main"], nv[0], P[m], N[m], I[m], W[m],
          lambda p, idx: np.interp(np.abs(s[m][idx] - s0) * (1 + 0.5 * fnoise(p, 90, 1.3)), [0, 0.004, 0.012, 0.03, 0.06, 0.11, 0.18], [-0.022, -0.016, 0.004, 0.042, 0.09, 0.16, 0.22]),
          0.0010, 0.004, rng, srcs, mats, dome=0.001, size=0.85, creep=0.1, dur=0.05, jit=0.007)
    # --- orange hose: jumps over at about f100
    C2, S2 = centreline(rc.HOSE_ORANGE); V, T, nv2 = eval_tris([ext["HOSE_orange"]]); P2, N2, I2, W2 = scatter(V, T, 60000, rng); s2, th2, _ = hose_coords(P2, C2, S2)
    j0 = float(hose_coords(np.array([[-0.235, -0.055, 0.730]]), C2, S2)[0][0])

    sc2 = 0.55 * np.cos(th2 + 0.2) + 1.0 * fnoise(P2, 15, 3.3) + 0.4 * fnoise(P2, 45, 8.8) + 1.2 * np.exp(-((s2 - j0 - 0.015) / 0.035) ** 2) + 0.7 * np.exp(-((s2 - S2[-1]) / 0.09) ** 2)
    cov2 = cover_mask(sc2, np.abs(th2) < 2.0, 0.27, 0.5)

    def birth_or(p, idx):
        ds = s2[idx] - j0; nz = fnoise(p, 40, 5.5); d = np.abs(ds) * (1 + 0.5 * nz) + 0.25 * np.abs(th2[idx]) * rc.HOSE_ORANGE_R
        b = np.where(ds > 0, np.interp(d, [0, 0.03, 0.10, 0.25, 0.45], [0.185, 0.215, 0.27, 0.335, 0.40]), np.interp(d, [0, 0.03, 0.10, 0.2, 0.3], [0.185, 0.23, 0.30, 0.36, 0.42]))
        return np.where((np.abs(th2[idx]) > 1.9) | (cov2[idx] <= 0), 9.0, b)
    dress("MOSS_orange", col, ng, ext["HOSE_orange"], nv2[0], P2, N2, I2, W2, birth_or, 0.0021, 0.010, rng, srcs, mats, dome=0.003, size=0.9, mask=lambda k: cov2[k],
          stalks=(70, lambda p, b: np.maximum(0.215 + 0.06 * rng.random(len(b)), b + 0.02)))
    # --- black cable, only with the forest and a little before
    if ext.get("CABLE_black"):
        C3, S3 = centreline(rc.CABLE_BLACK); V, T, nv3 = eval_tris([ext["CABLE_black"]]); P3, N3, I3, W3 = scatter(V, T, 20000, rng); s3, th3, _ = hose_coords(P3, C3, S3)

        def birth_cb(p, idx):
            n2 = fnoise(p, 12, 7.2); b = np.interp(s3[idx], [0, 0.3, 0.8], [0.9, 0.42, 0.36]) + 0.05 * n2
            return np.where((np.abs(th3[idx]) > 1.7) | (n2 > -0.12), 9.0, b)
        dress("MOSS_cable", col, ng, ext["CABLE_black"], nv3[0], P3, N3, I3, W3, birth_cb, 0.003, 0.010, rng, srcs, mats, dome=0.002, size=0.8)
    return ng, srcs
