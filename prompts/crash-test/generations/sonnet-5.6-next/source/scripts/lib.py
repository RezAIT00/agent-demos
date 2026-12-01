"""Procedural mesh helpers."""
import math
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion, Euler, geometry, noise

PI = math.pi


def rad(a):
    return a * PI / 180


# ------------------------------------------------------------ collections
def coll(name, parent=None):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


_CUR = [None]


def set_collection(c):
    _CUR[0] = c


def cur():
    return _CUR[0] or bpy.context.scene.collection


def link(o, collection=None):
    (collection or cur()).objects.link(o)
    return o


# ------------------------------------------------------------ basic creation
def obj(name, verts, faces, mat=None, smooth=True, sharp=38, collection=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    me.validate(clean_customdata=False)
    if smooth:
        me.shade_smooth()
        if sharp is not None:
            me.set_sharp_from_angle(angle=rad(sharp))
    if mat is not None:
        me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    link(o, collection)
    return o


def empty(name, loc=(0, 0, 0), collection=None):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    o.empty_display_size = 0.3
    link(o, collection)
    return o


def bm_to_obj(bm, name, mat=None, smooth=True, sharp=38):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        if sharp is not None:
            me.set_sharp_from_angle(angle=rad(sharp))
    if mat is not None:
        me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    link(o)
    return o


def get_verts(o):
    me = o.data
    a = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", a)
    return a.reshape(-1, 3).astype(np.float64)


def set_verts(o, v):
    o.data.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    o.data.update()


def xform(o, M):
    """Bake a 4x4 matrix into mesh data."""
    o.data.transform(M)
    if M.determinant() < 0:
        o.data.flip_normals()
    o.data.update()
    return o


def move(o, d):
    return xform(o, Matrix.Translation(d))


def rot(o, axis, ang, center=(0, 0, 0)):
    C = Vector(center)
    return xform(o, Matrix.Translation(C) @ Matrix.Rotation(ang, 4, axis) @ Matrix.Translation(-C))


def frame_matrix(origin, zdir, xhint=(1, 0, 0)):
    """Matrix mapping local Z to zdir and local X as close as possible to xhint."""
    z = Vector(zdir).normalized()
    x = Vector(xhint)
    x = x - z * x.dot(z)
    if x.length < 1e-6:
        x = Vector((0, 1, 0)) - z * z.y
    x.normalize()
    y = z.cross(x)
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = Vector(origin)
    return M


def place(o, origin, zdir, xhint=(1, 0, 0)):
    return xform(o, frame_matrix(origin, zdir, xhint))


def clone(o, name=None, M=None):
    n = o.copy()
    n.data = o.data.copy()
    n.name = name or o.name + "_c"
    link(n)
    if M is not None:
        xform(n, M)
    return n


def mirror_y(o, name=None):
    n = clone(o, name or o.name + "_R")
    xform(n, Matrix.Scale(-1, 4, (0, 1, 0)))
    return n


def join(name, objs):
    """Merge several mesh objects (identity transforms expected) into one."""
    objs = [o for o in objs if o is not None]
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    for o in objs:
        apply_mods(o)
    verts, faces, fmat, smooth = [], [], [], []
    mats = []
    sharp_edges = []
    base = 0
    for o in objs:
        me = o.data
        M = o.matrix_basis
        v = get_verts(o)
        if M != Matrix.Identity(4):
            m = np.array(M)
            v = v @ m[:3, :3].T + m[:3, 3]
        verts.extend(v.tolist())
        idx = []
        for m_ in me.materials:
            if m_ not in mats:
                mats.append(m_)
            idx.append(mats.index(m_))
        for p in me.polygons:
            faces.append([base + i for i in p.vertices])
            fmat.append(idx[p.material_index] if idx else 0)
            smooth.append(p.use_smooth)
        es = me.attributes.get("sharp_edge")
        if es is not None:
            vals = np.zeros(len(me.edges), bool)
            es.data.foreach_get("value", vals)
            for e, s in zip(me.edges, vals):
                if s:
                    sharp_edges.append((base + e.vertices[0], base + e.vertices[1]))
        base += len(me.vertices)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for m_ in mats:
        me.materials.append(m_)
    me.polygons.foreach_set("material_index", np.array(fmat, np.int32))
    me.polygons.foreach_set("use_smooth", np.array(smooth, bool))
    if sharp_edges:
        s = set(tuple(sorted(e)) for e in sharp_edges)
        a = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
        a.data.foreach_set("value", np.array([tuple(sorted(e.vertices)) in s for e in me.edges], bool))
    me.update()
    n = bpy.data.objects.new(name, me)
    link(n)
    for o in objs:
        d = o.data
        bpy.data.objects.remove(o)
        if d.users == 0:
            bpy.data.meshes.remove(d)
    return n


def bevel(o, width, seg=2, angle=40, harden=False):
    m = o.modifiers.new("bev", "BEVEL")
    m.width = width
    m.segments = seg
    m.limit_method = "ANGLE"
    m.angle_limit = rad(angle)
    m.miter_outer = "MITER_ARC"
    m.use_clamp_overlap = True
    if harden:
        m.harden_normals = True
    return o


def apply_mods(o):
    if not o.modifiers:
        return o
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    old = o.data
    o.modifiers.clear()
    o.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return o


def boolean(o, cutter, op="DIFFERENCE", solver="MANIFOLD", remove=True):
    m = o.modifiers.new("bool", "BOOLEAN")
    m.operation = op
    m.object = cutter
    try:
        m.solver = solver
    except TypeError:
        m.solver = "EXACT"
    try:
        m.material_mode = "TRANSFER"
    except Exception:
        pass
    bpy.context.view_layer.update()
    apply_mods(o)
    if remove:
        d = cutter.data
        bpy.data.objects.remove(cutter)
        if d.users == 0:
            bpy.data.meshes.remove(d)
    return o


# ------------------------------------------------------------ solids of revolution
def lathe(name, profile, seg=48, mat=None, axis="Z", arc=2 * PI, start=0.0, sharp=38, mats=None, closed=False):
    """profile: list of (r, h). mats: optional per-segment material index list."""
    full = abs(arc - 2 * PI) < 1e-6
    na = seg if full else seg + 1
    verts, rows = [], []
    for r, h in profile:
        if r < 1e-6:
            rows.append([len(verts)])
            verts.append((0, 0, h))
        else:
            row = []
            for i in range(na):
                a = start + arc * i / seg
                row.append(len(verts))
                verts.append((r * math.cos(a), r * math.sin(a), h))
            rows.append(row)
    faces, fm = [], []
    pairs = list(zip(range(len(rows) - 1), range(1, len(rows))))
    if closed:
        pairs.append((len(rows) - 1, 0))
    for k, (ia, ib) in enumerate(pairs):
        A, B = rows[ia], rows[ib]
        n = seg
        for i in range(n):
            j = (i + 1) % na
            if len(A) == 1 and len(B) == 1:
                continue
            if len(A) == 1:
                faces.append((A[0], B[i], B[j]))
            elif len(B) == 1:
                faces.append((A[i], B[0], A[j]))
            else:
                faces.append((A[i], B[i], B[j], A[j]))
            fm.append(mats[k] if mats else 0)
    # orient outward
    faces = [tuple(reversed(f)) for f in faces]
    o = obj(name, verts, faces, None, True, sharp)
    if mat is not None:
        if isinstance(mat, (list, tuple)):
            for m_ in mat:
                o.data.materials.append(m_)
            o.data.polygons.foreach_set("material_index", np.array(fm, np.int32))
        else:
            o.data.materials.append(mat)
    fix_normals(o)
    if axis == "X":
        xform(o, Matrix.Rotation(PI / 2, 4, "Y"))
    elif axis == "Y":
        xform(o, Matrix.Rotation(-PI / 2, 4, "X"))
    return o


def fix_normals(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def cyl(name, r, h, seg=32, mat=None, axis="Z", bev=0.0, r2=None, center=True):
    z0, z1 = (-h / 2, h / 2) if center else (0, h)
    r2 = r if r2 is None else r2
    b = min(bev, r * 0.5, r2 * 0.5, h * 0.45)
    if b > 0:
        prof = [(0, z0), (r - b, z0), (r - b * 0.3, z0 + b * 0.3), (r, z0 + b), (r2, z1 - b), (r2 - b * 0.3, z1 - b * 0.3), (r2 - b, z1), (0, z1)]
    else:
        prof = [(0, z0), (r, z0), (r2, z1), (0, z1)]
    return lathe(name, prof, seg, mat, axis)


def ring(name, r_in, r_out, h, seg=40, mat=None, axis="Z", bev=0.0015):
    z0, z1 = -h / 2, h / 2
    b = min(bev, (r_out - r_in) * 0.4, h * 0.4)
    prof = [(r_in, z0 + b), (r_in + b, z0), (r_out - b, z0), (r_out, z0 + b), (r_out, z1 - b), (r_out - b, z1), (r_in + b, z1), (r_in, z1 - b)]
    return lathe(name, prof, seg, mat, axis, closed=True)


def torus(name, R, r, segR=48, segr=12, mat=None, axis="Z", arc=2 * PI):
    prof = [(R + r * math.cos(2 * PI * i / segr), r * math.sin(2 * PI * i / segr)) for i in range(segr)]
    return lathe(name, prof, segR, mat, axis, arc=arc, closed=True, sharp=None)


def sphere(name, r, seg=24, rings=14, mat=None, scale=(1, 1, 1)):
    prof = [(r * math.sin(PI * i / rings), -r * math.cos(PI * i / rings)) for i in range(rings + 1)]
    o = lathe(name, prof, seg, mat, sharp=None)
    if scale != (1, 1, 1):
        xform(o, Matrix.Diagonal((*scale, 1)))
    return o


# ------------------------------------------------------------ boxes
def box(name, size, loc=(0, 0, 0), mat=None, bev=0.004, seg=2, rotm=None):
    sx, sy, sz = [s / 2 for s in size]
    v = [(x, y, z) for x in (-sx, sx) for y in (-sy, sy) for z in (-sz, sz)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = obj(name, v, f, mat, True, 38)
    fix_normals(o)
    if bev > 0:
        bevel(o, min(bev, min(size) * 0.45), seg)
        apply_mods(o)
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=rad(50))
    if rotm is not None:
        xform(o, rotm)
    if tuple(loc) != (0, 0, 0):
        move(o, loc)
    return o


# ------------------------------------------------------------ extruded polygons
def _inside(p, poly):
    x, y = p
    c = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def triangulate2d(outline, holes=()):
    pts = [Vector((float(a), float(b))) for a, b in outline]
    edges = [(i, (i + 1) % len(outline)) for i in range(len(outline))]
    for h in holes:
        s = len(pts)
        pts += [Vector((float(a), float(b))) for a, b in h]
        edges += [(s + i, s + (i + 1) % len(h)) for i in range(len(h))]
    vo, _, fo, *_ = geometry.delaunay_2d_cdt(pts, edges, [], 0, 1e-7)
    tris = []
    for f in fo:
        c = (sum(vo[i].x for i in f) / len(f), sum(vo[i].y for i in f) / len(f))
        if _inside(c, outline) and not any(_inside(c, h) for h in holes):
            tris.append(list(f))
    return [(v.x, v.y) for v in vo], tris


def prism(name, outline, z0, z1, mat=None, bev=0.0, holes=(), seg=2, sharp=38):
    """Extrude a 2D outline (XY) from z0 to z1."""
    vo, tris = triangulate2d(outline, holes)
    n = len(vo)
    verts = [(x, y, z0) for x, y in vo] + [(x, y, z1) for x, y in vo]
    faces = []
    for t in tris:
        a, b, c = t
        area = (vo[b][0] - vo[a][0]) * (vo[c][1] - vo[a][1]) - (vo[c][0] - vo[a][0]) * (vo[b][1] - vo[a][1])
        if area < 0:
            b, c = c, b
        faces.append((a, c, b))
        faces.append((a + n, b + n, c + n))
    # boundary edges -> sides
    count = {}
    for f in faces[1::2]:
        for i in range(3):
            e = (f[i] - n, f[(i + 1) % 3] - n)
            count[e] = count.get(e, 0) + 1
    for (a, b) in count:
        if (b, a) not in count:
            faces.append((a, b, b + n, a + n))
    o = obj(name, verts, faces, mat, True, sharp)
    # merge cap triangles into ngons so bevels stay clean
    bm = bmesh.new()
    bm.from_mesh(o.data)
    flat = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(1.0) < 1e-3]
    bmesh.ops.dissolve_edges(bm, edges=flat, use_verts=False)
    bm.to_mesh(o.data)
    bm.free()
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=rad(sharp))
    if bev > 0:
        bevel(o, bev, seg, 35)
        apply_mods(o)
    return o


def circle_pts(r, n, cx=0, cy=0, phase=0.0):
    return [(cx + r * math.cos(2 * PI * i / n + phase), cy + r * math.sin(2 * PI * i / n + phase)) for i in range(n)]


def rrect(w, h, r, n=6, cx=0, cy=0):
    """Rounded rectangle outline."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    out = []
    for qx, qy, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 3 * PI / 2)):
        for i in range(n + 1):
            a = a0 + (PI / 2) * i / n
            out.append((cx + qx * (w / 2 - r) + r * math.cos(a), cy + qy * (h / 2 - r) + r * math.sin(a)))
    return out


def smooth_closed(pts, n=6):
    """Catmull-Rom on a closed 2D loop."""
    P = np.array(pts, float)
    m = len(P)
    out = []
    for i in range(m):
        p0, p1, p2, p3 = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    return out


# ------------------------------------------------------------ paths and sweeps
def catmull(pts, n=12):
    P = np.array(pts, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return np.array(out)


def resample(path, n):
    path = np.asarray(path, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    s = np.linspace(0, d[-1], n)
    return np.stack([np.interp(s, d, path[:, k]) for k in range(3)], 1)


def path_len(path):
    return float(np.linalg.norm(np.diff(np.asarray(path), axis=0), axis=1).sum())


def sweep(name, path, r, seg=14, mat=None, caps=True, profile=None, up=(0, 0, 1), closed=False, sharp=38):
    """Sweep a circle (radius r, scalar or per-point) or a 2D profile along a path."""
    P = np.asarray(path, float)
    n = len(P)
    R = np.full(n, r) if np.isscalar(r) else np.asarray(r, float)
    T = np.zeros_like(P)
    T[1:-1] = P[2:] - P[:-2]
    T[0] = P[1] - P[0]
    T[-1] = P[-1] - P[-2]
    if closed:
        T[0] = T[-1] = P[1] - P[-2]
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    u = np.array(up, float)
    u = u - T[0] * np.dot(u, T[0])
    if np.linalg.norm(u) < 1e-5:
        u = np.array((1.0, 0, 0)) - T[0] * T[0][0]
    u /= np.linalg.norm(u)
    frames = []
    for i in range(n):
        u = u - T[i] * np.dot(u, T[i])
        u /= np.linalg.norm(u) + 1e-12
        v = np.cross(T[i], u)
        frames.append((u.copy(), v))
    if profile is None:
        profile = [(math.cos(2 * PI * k / seg), math.sin(2 * PI * k / seg)) for k in range(seg)]
        scale = R
    else:
        scale = R
    m = len(profile)
    verts = []
    for i in range(n):
        u, v = frames[i]
        for a, b in profile:
            verts.append(P[i] + (u * a + v * b) * scale[i])
    faces = []
    for i in range(n - 1):
        for k in range(m):
            k2 = (k + 1) % m
            faces.append((i * m + k, i * m + k2, (i + 1) * m + k2, (i + 1) * m + k))
    if caps and not closed:
        faces.append(tuple(reversed(range(m))))
        faces.append(tuple((n - 1) * m + k for k in range(m)))
    o = obj(name, verts, faces, mat, True, sharp)
    fix_normals(o)
    return o


def bellows(name, path, r, ridges, depth, seg=18, mat=None, nsteps=None):
    P = resample(path, nsteps or max(24, ridges * 6))
    s = np.linspace(0, 1, len(P))
    R = r + depth * np.sin(2 * PI * ridges * s) ** 2
    return sweep(name, P, R, seg, mat)


def hollow_tube(name, path, r, wall, seg=16, mat=None):
    P = np.asarray(path, float)
    a = sweep(name, P, r, seg, mat, caps=False)
    b = sweep(name + "_in", P, r - wall, seg, mat, caps=False)
    b.data.flip_normals()
    return join(name, [a, b])


# ------------------------------------------------------------ hardware
def hexbolt(name, hr, hh, sr, sl, mat=None, washer=True):
    parts = [prism(name + "_h", circle_pts(hr, 6), 0.0015 if washer else 0.0, hh, mat, bev=hr * 0.09, seg=1)]
    if washer:
        parts.append(cyl(name + "_w", hr * 1.25, 0.0022, 20, mat, bev=0.0006, center=False))
    parts.append(cyl(name + "_s", sr, sl, 12, mat, bev=sr * 0.25))
    move(parts[-1], (0, 0, -sl / 2))
    parts.append(cyl(name + "_t", hr * 0.42, 0.0015, 16, mat, bev=0.0004))
    move(parts[-1], (0, 0, hh))
    return join(name, parts)


def spring(name, R, wire, turns, length, mat=None, seg=8, per=18):
    n = int(turns * per)
    t = np.linspace(0, 1, n)
    a = 2 * PI * turns * t
    P = np.stack([R * np.cos(a), R * np.sin(a), length * (t - 0.5)], 1)
    return sweep(name, P, wire, seg, mat)


def gear_outline(r_out, r_in, teeth):
    pts = []
    for i in range(teeth):
        a = 2 * PI * i / teeth
        d = 2 * PI / teeth
        for f, rr in ((0.0, r_in), (0.2, r_out), (0.45, r_out), (0.65, r_in)):
            pts.append((rr * math.cos(a + f * d), rr * math.sin(a + f * d)))
    return pts


# ------------------------------------------------------------ convex pieces / fracture
def convex_hull_obj(name, pts, mat=None, smooth=False):
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(tuple(float(c) for c in p))
    bm.verts.ensure_lookup_table()
    res = bmesh.ops.convex_hull(bm, input=bm.verts, use_existing_faces=False)
    junk = [e for e in res.get("geom_interior", []) if isinstance(e, bmesh.types.BMVert)]
    junk += [e for e in res.get("geom_unused", []) if isinstance(e, bmesh.types.BMVert)]
    if junk:
        bmesh.ops.delete(bm, geom=list(set(junk)), context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if mat is not None:
        me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    link(o)
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=rad(30))
    return o


def voronoi_cell_planes(i, seeds, lo, hi):
    """Half-spaces n.x <= d of Voronoi cell i clipped to the box [lo,hi]."""
    N, D = [], []
    for k in range(3):
        n = np.zeros(3)
        n[k] = 1
        N.append(n.copy())
        D.append(hi[k])
        N.append(-n)
        D.append(-lo[k])
    s = seeds[i]
    d = np.linalg.norm(seeds - s, axis=1)
    order = np.argsort(d)[1:28]
    for j in order:
        n = seeds[j] - s
        n /= np.linalg.norm(n)
        N.append(n)
        D.append(float(np.dot(n, (seeds[j] + s) / 2)))
    return np.array(N), np.array(D)


def halfspace_verts(N, D):
    m = len(N)
    from itertools import combinations
    C = np.array(list(combinations(range(m), 3)))
    A = N[C]
    b = D[C]
    det = np.linalg.det(A)
    ok = np.abs(det) > 1e-7
    P = np.linalg.solve(A[ok], b[ok][..., None])[..., 0]
    inside = np.all(P @ N.T <= D + 1e-6, axis=1)
    P = P[inside]
    if len(P) == 0:
        return P
    # dedupe
    key = np.round(P, 5)
    _, idx = np.unique(key, axis=0, return_index=True)
    return P[idx]


def voronoi_cells(seeds, lo, hi):
    seeds = np.asarray(seeds, float)
    out = []
    for i in range(len(seeds)):
        N, D = voronoi_cell_planes(i, seeds, lo, hi)
        P = halfspace_verts(N, D)
        if len(P) >= 4:
            out.append(P)
        else:
            out.append(None)
    return out


def jitter_noise(P, freq, amp, seed=0):
    out = np.array(P, float)
    for i, p in enumerate(P):
        v = Vector((p[0] * freq + seed * 3.1, p[1] * freq - seed * 1.7, p[2] * freq + seed * 0.9))
        out[i] += np.array(noise.noise_vector(v)) * amp
    return out


def subdivide_jagged(o, cuts, freq, amp, seed=0):
    """Subdivide and displace with a position-only field so neighbouring cells stay matched."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(cuts):
        long = [e for e in bm.edges if e.calc_length() > 0.025]
        if not long:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
    for v in bm.verts:
        p = Vector((v.co.x * freq + seed * 3.1, v.co.y * freq - seed * 1.7, v.co.z * freq + seed * 0.9))
        v.co += noise.noise_vector(p) * amp
    bm.to_mesh(o.data)
    bm.free()
    return o


# ------------------------------------------------------------ misc
def centroid(o):
    v = get_verts(o)
    return Vector(((v.min(0) + v.max(0)) / 2).tolist())


def bbox(o):
    v = get_verts(o)
    return v.min(0), v.max(0)


def origin_to_centroid(o):
    """Move mesh so the object origin sits at the bbox centre, keeping its place."""
    c = centroid(o)
    o.data.transform(Matrix.Translation(-c))
    o.matrix_basis = o.matrix_basis @ Matrix.Translation(c)
    return o


def part(o, veh, group, kind, mass=1.0, **kw):
    o["veh"] = veh
    o["group"] = group
    o["kind"] = kind
    o["mass"] = float(mass)
    for k, v in kw.items():
        o[k] = v
    return o


def parent(o, p):
    o.parent = p
    o.matrix_parent_inverse = Matrix.Identity(4)
    return o
