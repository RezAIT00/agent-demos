"""Small mesh kit for the door. Everything returns (verts, faces) lists in metres; join() makes one object with smooth shading and UVs."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
def frame(axis):
    a = Vector(axis).normalized(); u = a.orthogonal().normalized() if abs(a.z) > .9 else Vector((0, 0, 1)).cross(a).normalized(); return u, a.cross(u), a
def rbox(x0, x1, y0, y1, z0, z1, r=.001, seg=2):
    """box with rounded edges"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    if r > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.6, affect="EDGES", clamp_overlap=True)
    return out(bm)
def out(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.verts.index_update(); v = [tuple(x.co) for x in bm.verts]; f = [[x.index for x in p.verts] for p in bm.faces]; bm.free(); return v, f
def xf(g, M): return [tuple(M @ Vector(v)) for v in g[0]], g[1]
def grid(rings, close_u=True, cap0=False, cap1=False):
    """rings of equal length joined with quads"""
    n = len(rings[0]); v = [tuple(p) for r in rings for p in r]; f = []
    for i in range(len(rings) - 1):
        for j in range(n if close_u else n - 1): k = (j + 1) % n; f.append([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j])
    if cap0: f.append(list(range(n))[::-1])
    if cap1: f.append([(len(rings) - 1) * n + j for j in range(n)])
    return v, f
def fixn(g):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in g[0]]
    for q in g[1]:
        try: bm.faces.new([vs[i] for i in q])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6); return out(bm)
def lathe(prof, axis, at, n=48):
    """prof = [(radius, height along axis), ...]"""
    u, w, a = frame(axis); at = Vector(at); R = []
    for r, h in prof: R.append([at + a * h + (u * math.cos(t) + w * math.sin(t)) * max(r, 1e-6) for t in (2 * math.pi * i / n for i in range(n))])
    return fixn(grid(R, True, True, True))
def extrude(prof, axis, a, b, steps=1):
    """closed 2D profile along x or z.  axis 'x': prof=(y,z); axis 'z': prof=(x,y)"""
    R = []
    for i in range(steps + 1):
        t = a + (b - a) * i / steps; R.append([(t, p, q) if axis == "x" else (p, q, t) for p, q in prof])
    return fixn(grid(R, True, True, True))
def sweep_rect(prof, x0, x1, z0, z1, y, s, closed=True):
    """picture-frame sweep with mitred corners. prof = [(d outward from the opening, h off the face)], s = -1 room side, +1 garden side"""
    c = [(x0, z0, -1, -1), (x0, z1, -1, 1), (x1, z1, 1, 1), (x1, z0, 1, -1)]
    R = [[(x + dx * d, y + s * h, z + dz * d) for d, h in prof] for x, z, dx, dz in c]; return fixn(grid(R + [R[0]], closed))
def path_mitre(prof, pts):
    """three-sided casing: up the left, across, down the right. prof=(d outward, y)"""
    (x0, z0), (x1, z1) = pts
    c = [(x0, z0, -1, 0), (x0, z1, -1, 1), (x1, z1, 1, 1), (x1, z0, 1, 0)]
    return fixn(grid([[(x + dx * d, h, z + dz * d) for d, h in prof] for x, z, dx, dz in c], True, True, True))
def screw(at, axis, r, h, kind="slot", ang=0.0, up=(0, 0, 1)):
    """domed head + the dirt-filled drive recess as a separate part: returns (head, recess)"""
    a = Vector(axis).normalized(); at = Vector(at); u = Vector(up); u = (u - a * u.dot(a)).normalized(); w = a.cross(u)
    head = lathe([(r, -.0004), (r, h * .15), (r * .97, h * .35), (r * .82, h * .72), (r * .5, h * .94), (0, h)], a, at, 28); parts = []
    for k in ((0,) if kind == "slot" else (0, 90)):
        q = math.radians(ang + k); d = u * math.cos(q) + w * math.sin(q); e = a.cross(d); L, W = (r * .93, r * .115) if kind == "slot" else (r * .50, r * .13)
        T = h * (.80 if kind == "slot" else 1.0) + .00006; M = Matrix((d, e, a)).transposed().to_4x4(); M.translation = at
        if kind == "slot":   # follows the dome so it never floats
            R = []
            for i in range(9):
                s = -1 + 2 * i / 8; hh = h * (1 - .88 * abs(s) ** 2.2) + .00005; R.append([(L * s, -W, 0), (L * s, -W, hh), (L * s, W, hh), (L * s, W, 0)])
            parts.append(xf(fixn(grid(R, True, True, True)), M))
        else: parts.append(xf(rbox(-L, L, -W, W, 0, T, 0), M))
    return head, merge(parts)
def merge(gs):
    V, F = [], []
    for v, f in gs: o = len(V); V += v; F += [[i + o for i in q] for q in f]
    return V, F
def loft(path, sizes, power=2.4, n=32, up=(0, 0, 1)):
    """superellipse sections along a path. sizes = [(half width across, half height up)]"""
    P = [Vector(p) for p in path]; R = []; up = Vector(up)
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = t.cross(up).normalized(); u = s.cross(t).normalized(); a, b = sizes[i]; ring = []
        for k in range(n):
            q = 2 * math.pi * k / n; c, d = math.cos(q), math.sin(q); ring.append(p + s * a * math.copysign(abs(c) ** (2 / power), c) + u * b * math.copysign(abs(d) ** (2 / power), d))
        R.append(ring)
    return fixn(grid(R, True, True, True))
def obj(name, g, mat, col, pivot=(0, 0, 0), smooth=35, uv=None, parent=None, attr=None):
    """uv(co, normal) -> (u, v) in closed-door world coordinates. The mesh is stored relative to pivot"""
    me = bpy.data.meshes.new("DOOR_" + name); me.from_pydata([], [], []); V, F = g; px, py, pz = pivot
    me.from_pydata([(x - px, y - py, z - pz) for x, y, z in V], [], F); me.update()
    ms = mat if isinstance(mat, (list, tuple)) else [mat]
    for m in ms: me.materials.append(m)
    if uv:
        L = me.uv_layers.new(name="UVMap"); 
        for p in me.polygons:
            for li in p.loop_indices: v = V[me.loops[li].vertex_index]; L.data[li].uv = uv(v, p.normal)
    if attr:
        for an, fn in attr.items():
            A = me.attributes.new(an, "FLOAT", "POINT"); A.data.foreach_set("value", [fn(v) for v in V])
    o = bpy.data.objects.new("DOOR_" + name, me); col.objects.link(o)
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    if parent: o.parent = parent
    else: o.location = pivot
    return o
