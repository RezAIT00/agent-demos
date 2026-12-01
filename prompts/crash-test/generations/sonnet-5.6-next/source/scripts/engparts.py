"""Generic engine hardware shared by the petrol V8 and the diesel straight six."""
import math
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix

import lib as L
from mats import M

PI = math.pi


def align(o, origin, axis, hint=(1, 0, 0)):
    """Place an object built along local +Z so that +Z points along `axis` at `origin`."""
    return L.place(o, origin, axis, hint)


def piston(name, R, h_up, h_dn, bowl=False, mat="alu_machined", dark="alu_dark"):
    """Built along +Z with the wrist pin on the local X axis at the origin."""
    top = h_up
    prof = [(0, top - (R * 0.30 if bowl else R * 0.05))]
    if bowl:
        prof += [(R * 0.16, top - R * 0.16), (R * 0.38, top - R * 0.30), (R * 0.55, top - R * 0.27), (R * 0.64, top - R * 0.08), (R * 0.66, top)]
    else:
        prof += [(R * 0.55, top - R * 0.03), (R * 0.66, top)]
    prof += [(R * 0.97, top), (R, top - 0.0035)]
    z = top - h_up * 0.28
    for i in range(3):
        g = 0.0042 if i < 2 else 0.0062
        prof += [(R, z), (R - 0.0048, z - 0.0002), (R - 0.0048, z - g), (R - 0.0012, z - g - 0.0002), (R - 0.0012, z - g + 0.0016), (R - 0.001, z - g), (R, z - g - 0.0018)]
        z -= h_up * 0.19
    prof += [(R, z), (R - 0.0008, -h_dn + 0.004), (R - 0.004, -h_dn), (R - 0.009, -h_dn), (R - 0.010, -h_dn + 0.01), (R - 0.011, top - h_up * 0.75), (0, top - h_up * 0.72)]
    body = L.lathe(name, prof, 56, M(mat), sharp=32)
    # rings
    parts = [body]
    z = top - h_up * 0.28
    for i in range(3):
        g = 0.0042 if i < 2 else 0.0062
        parts.append(L.ring("pring", R - 0.004, R + 0.0006, g * 0.72, 56, M("steel_dark" if i < 2 else "steel"), bev=0.0006))
        L.move(parts[-1], (0, 0, z - g / 2))
        z -= h_up * 0.19
    # coated thrust faces and pin bosses
    for s in (-1, 1):
        sk = L.lathe("skirt", [(R + 0.0004, -h_dn + 0.008), (R + 0.0004, -h_dn * 0.05)], 14, M(dark), arc=1.5, start=s * PI / 2 - 0.75)
        parts.append(sk)
        boss = L.ring("pinboss", R * 0.21, R * 0.36, 0.007, 28, M(dark), "X")
        L.move(boss, (s * (R - 0.0015), 0, 0))
        parts.append(boss)
    return L.join(name, parts)


def wrist_pin(name, r, ln):
    return L.ring(name, r * 0.55, r, ln, 28, M("steel"), "X", 0.0015)


def conrod(name, length, r_big, r_small, thick, mat="steel_oily"):
    """Built in the YZ plane: big end at the origin, small end at +Z*length. Crank axis along X."""
    bo, so = r_big * 1.42, r_small * 1.55
    pts = []
    n = 22
    a0 = math.asin(min(0.95, so * 0.72 / so))
    for i in range(n + 1):
        a = -0.62 + (PI + 1.24) * i / n
        pts.append((so * math.cos(a), length + so * math.sin(a)))
    pts.append((-so * 0.60, length - so * 1.25))
    pts.append((-bo * 0.46, bo * 1.28))
    for i in range(n + 1):
        a = PI * 0.74 + (PI * 1.52) * i / n
        pts.append((bo * math.cos(a), bo * math.sin(a)))
    pts.append((bo * 0.46, bo * 1.28))
    pts.append((so * 0.60, length - so * 1.25))
    holes = [L.circle_pts(r_big, 30, 0, 0), L.circle_pts(r_small, 22, 0, length)]
    o = L.prism(name, pts, -thick * 0.30, thick * 0.30, M(mat), 0.0022, holes=holes, seg=2)
    parts = [o]
    # I-beam flanges
    for s in (-1, 1):
        fl = L.sweep("flange", [(s * bo * 0.40, bo * 1.12, 0), (s * so * 0.55, length - so * 1.18, 0)], 0.0042, 8, M(mat), profile=[(-1.0, -0.8), (1.0, -0.8), (1.0, 0.8), (-1.0, 0.8)])
        L.xform(fl, Matrix.Scale(thick / 0.0085, 4, (0, 0, 1)))
        parts.append(fl)
    for c, ri, ro in ((0.0, r_big, bo), (length, r_small, so)):
        rg = L.ring("end", ri, ro * 0.985, thick, 36, M(mat), "Z", 0.0016)
        L.move(rg, (0, c, 0))
        parts.append(rg)
    bearing = L.ring("shell", r_big * 0.90, r_big * 1.02, thick * 1.02, 36, M("copper"), "Z", 0.0006)
    parts.append(bearing)
    bush = L.ring("bush", r_small * 0.85, r_small * 1.03, thick * 1.02, 24, M("brass"), "Z", 0.0006)
    L.move(bush, (0, length, 0))
    parts.append(bush)
    for s in (-1, 1):
        b = L.hexbolt("rodbolt", r_big * 0.26, r_big * 0.34, r_big * 0.15, r_big * 0.7, M("steel_dark"), washer=False)
        L.xform(b, Matrix.Rotation(PI / 2, 4, "X"))
        L.move(b, (s * bo * 0.80, -bo * 0.62, 0))
        parts.append(b)
    j = L.join(name, parts)
    # prism plane XY(length along +Y) -> YZ plane with length along +Z, thickness along X
    L.xform(j, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    return j


def crankshaft(name, mains_x, pins, r_main, r_pin, cw_r, web_t, nose=0.07, tail=0.04):
    """pins: list of (x, phi, throw) with phi measured from +Z toward +Y. Axis along X at the origin."""
    parts = []

    def jour(x0, x1, r, y=0.0, z=0.0, m="steel_oily"):
        c = L.cyl("journal", r, abs(x1 - x0), 30, M(m), "X", 0.003)
        L.move(c, ((x0 + x1) / 2, y, z))
        return c

    for i, x in enumerate(mains_x):
        parts.append(jour(x - 0.016, x + 0.016, r_main, m="steel"))
    for k, (x, phi, throw) in enumerate(pins):
        py, pz = throw * math.sin(phi), throw * math.cos(phi)
        span = 0.036
        parts.append(jour(x - span / 2, x + span / 2, r_pin, py, pz, "steel"))
        for s in (-1, 1):
            xw = x + s * (span / 2 + web_t / 2)
            # web: hub, arm to the pin and a fan-shaped counterweight opposite
            pts = []
            for i in range(9):
                a = -PI / 2 + PI * i / 8
                pts.append((r_pin * 1.25 * math.sin(a), throw + r_pin * 1.25 * math.cos(a)))
            pts += [(r_main * 1.5, 0.0)]
            for i in range(17):
                a = PI * 0.5 + 1.02 - 2.04 * i / 16 + PI / 2
                a = PI - 1.05 + 2.10 * i / 16
                pts.append((cw_r * math.sin(a), cw_r * math.cos(a)))
            pts += [(-r_main * 1.5, 0.0)]
            w = L.prism("web", pts, -web_t / 2, web_t / 2, M("steel_dark"), 0.0035, seg=2)
            # local XY -> (Y, Z) with thickness along X, then rotate to phi
            L.xform(w, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
            L.rot(w, "X", -phi)
            L.move(w, (xw, 0, 0))
            parts.append(w)
        for xa, xb in ((x - span / 2 - web_t - 0.004, x - span / 2), (x + span / 2, x + span / 2 + web_t + 0.004)):
            pass
    xs = sorted(mains_x)
    parts.append(jour(xs[0] - 0.016, xs[-1] + 0.016, r_main * 0.62, m="steel_dark"))
    parts.append(jour(xs[-1] + 0.016, xs[-1] + 0.016 + nose, r_main * 0.55, m="steel"))
    parts.append(jour(xs[0] - 0.016 - tail, xs[0] - 0.016, r_main * 1.35, m="steel_dark"))
    return L.join(name, parts)


def egg(rb, lift, n=28):
    pts = []
    for i in range(n):
        a = 2 * PI * i / n
        c = max(0.0, math.cos(a))
        r = rb + lift * c ** 4
        pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


def camshaft(name, x0, x1, lobe_x, phases, r=0.011, lobe=0.016, lift=0.008, sprocket=0.045, mat="steel_oily"):
    parts = [L.cyl("camrod", r, x1 - x0, 20, M(mat), "X", 0.002)]
    L.move(parts[0], ((x0 + x1) / 2, 0, 0))
    for x, ph in zip(lobe_x, phases):
        o = L.prism("lobe", egg(lobe, lift), -0.0075, 0.0075, M("steel"), 0.0018, seg=1)
        L.xform(o, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        L.rot(o, "X", ph)
        L.move(o, (x, 0, 0))
        parts.append(o)
    if sprocket:
        sp = L.prism("sprk", L.gear_outline(sprocket, sprocket * 0.88, 30), -0.006, 0.006, M("steel_dark"),
                     holes=[L.circle_pts(sprocket * 0.24, 12, sprocket * 0.52 * math.cos(a), sprocket * 0.52 * math.sin(a)) for a in (0, 2.094, 4.189)])
        L.xform(sp, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        L.move(sp, (x1 + 0.004, 0, 0))
        parts.append(sp)
    return L.join(name, parts)


def valve(name, r_head, length):
    """Built along +Z with the face at z=0."""
    prof = [(0, -0.002), (r_head * 0.92, -0.002), (r_head, 0.0), (r_head, 0.0025), (r_head * 0.5, 0.0085), (r_head * 0.26, 0.017), (r_head * 0.20, 0.028),
            (r_head * 0.20, length - 0.006), (r_head * 0.14, length - 0.005), (r_head * 0.14, length - 0.003), (r_head * 0.2, length - 0.002), (r_head * 0.2, length), (0, length)]
    return L.lathe(name, prof, 22, M("steel"))


def valve_spring(name, R, wire, length):
    s = L.spring(name, R, wire, 5.0, length, M("steel_dark"), 6, 14)
    cap = L.ring("retainer", R * 0.45, R * 1.22, 0.004, 20, M("alu_machined"))
    L.move(cap, (0, 0, length / 2 + 0.002))
    return L.join(name, [s, cap])


def spark_plug(name):
    prof = [(0, -0.04), (0.0035, -0.04), (0.0035, -0.032), (0.0072, -0.031), (0.0072, -0.012), (0.0095, -0.011), (0.0095, -0.007), (0, -0.007)]
    thread = L.lathe("thr", prof, 18, M("zinc"))
    parts = [thread]
    for i in range(8):
        parts.append(L.torus("t", 0.0072, 0.0007, 18, 6, M("zinc")))
        L.move(parts[-1], (0, 0, -0.030 + i * 0.0024))
    hx = L.prism("hx", L.circle_pts(0.012, 6), -0.007, 0.004, M("zinc"), 0.001)
    parts.append(hx)
    ins = [(0.0078, 0.004), (0.0078, 0.012), (0.0062, 0.014)]
    z = 0.014
    for i in range(4):
        ins += [(0.0068, z + 0.002), (0.0055, z + 0.004), (0.0055, z + 0.006)]
        z += 0.006
    ins += [(0.0045, z + 0.004), (0, z + 0.004)]
    parts.append(L.lathe("ins", [(0, 0.004)] + ins, 18, M("ceramic")))
    parts.append(L.cyl("term", 0.0038, 0.012, 12, M("satin_chrome"), bev=0.001))
    L.move(parts[-1], (0, 0, z + 0.01))
    j = L.join(name, parts)
    return j


def pulley(name, R, width=0.032, grooves=5, spokes=6, mat="steel_dark", damper=False):
    """Axis along +X, centred."""
    h = width / 2
    prof = [(R * 0.22, -h * 0.9), (R * 0.82, -h), (R * 0.98, -h)]
    y = -h
    step = width / (grooves + 0.5)
    prof.append((R, -h + step * 0.2))
    for i in range(grooves):
        a = -h + step * (i + 0.35)
        prof += [(R, a), (R - 0.0045, a + step * 0.32), (R, a + step * 0.66)]
    prof += [(R, h - step * 0.2), (R * 0.98, h), (R * 0.82, h), (R * 0.76, h * 0.35), (R * 0.36, h * 0.35), (R * 0.32, h), (R * 0.12, h), (R * 0.12, -h * 0.9)]
    o = L.lathe(name, prof, 48, M(mat), "Z", closed=True)
    parts = [o]
    if damper:
        parts.append(L.ring("elast", R * 0.60, R * 0.68, width * 0.8, 40, M("rubber")))
        parts.append(L.ring("face", R * 0.70, R * 0.80, 0.006, 40, M("steel")))
        L.move(parts[-1], (0, 0, h * 0.8))
    for i in range(spokes):
        a = 2 * PI * i / spokes
        hole = L.cyl("lh", R * 0.11, 0.003, 14, M("mesh_black"))
        L.move(hole, (R * 0.55 * math.cos(a), R * 0.55 * math.sin(a), h * 0.36 + 0.001))
        parts.append(hole)
    bolt = L.hexbolt("pbolt", R * 0.15, 0.012, R * 0.08, 0.02, M("zinc"))
    L.move(bolt, (0, 0, h))
    parts.append(bolt)
    j = L.join(name, parts)
    L.xform(j, Matrix.Rotation(PI / 2, 4, "Y"))
    return j


def belt_path(circles, n_arc=24):
    """circles: list of (y, z, r, s) in order, s=+1 wraps counter-clockwise, -1 for back-side idlers."""
    m = len(circles)
    tans = []
    for i in range(m):
        y1, z1, r1, s1 = circles[i]
        y2, z2, r2, s2 = circles[(i + 1) % m]
        c1, c2 = np.array((y1, z1)), np.array((y2, z2))
        d = c2 - c1
        dist = np.linalg.norm(d)
        base = math.atan2(d[1], d[0])
        # signed radii formulation: tangent line with normal n so that n.(p - c) = s*r
        rr = s1 * r1 - s2 * r2
        off = math.acos(max(-1, min(1, rr / dist)))
        a = base - off
        n = np.array((math.cos(a), math.sin(a)))
        tans.append((c1 + n * s1 * r1, c2 + n * s2 * r2))
    pts = []
    for i in range(m):
        y, z, r, s = circles[i]
        pin = tans[i - 1][1]
        pout = tans[i][0]
        a0 = math.atan2(pin[1] - z, pin[0] - y)
        a1 = math.atan2(pout[1] - z, pout[0] - y)
        da = (a1 - a0) % (2 * PI) if s > 0 else -((a0 - a1) % (2 * PI))
        if abs(da) > 2 * PI - 0.25:
            da = 0
        for k in range(n_arc + 1):
            a = a0 + da * k / n_arc
            pts.append((y + r * math.cos(a), z + r * math.sin(a)))
        p0, p1 = tans[i]
        ln = np.linalg.norm(p1 - p0)
        for k in range(1, max(2, int(ln / 0.012))):
            p = p0 + (p1 - p0) * k / max(2, int(ln / 0.012))
            pts.append((p[0], p[1]))
    return np.array(pts)


def serpentine(prefix, x, circles, width=0.028, segs=6, thick=0.0065):
    p2 = belt_path(circles)
    P = np.stack([np.full(len(p2), x), p2[:, 0], p2[:, 1]], 1)
    keep = [0]
    for i in range(1, len(P)):
        if np.linalg.norm(P[i] - P[keep[-1]]) > 0.004:
            keep.append(i)
    P = P[keep]
    P = np.vstack([P, P[:1]])
    P = L.resample(P, int(L.path_len(P) / 0.008))
    out = []
    n = len(P)
    hw, ht = width / 2, thick / 2
    prof = [(-hw, -ht)]
    for i in range(6):
        a = -hw + width * (i + 0.5) / 6
        prof += [(a - 0.0016, -ht), (a, -ht - 0.0028), (a + 0.0016, -ht)]
    prof += [(hw, -ht), (hw, ht), (-hw, ht)]
    for g in range(segs):
        seg = P[g * (n - 1) // segs: (g + 1) * (n - 1) // segs + 1]
        o = L.sweep("%s_belt_%d" % (prefix, g), seg, 1.0, len(prof), M("belt"), True, profile=prof, up=(1, 0, 0))
        out.append(o)
    return out


def hose(prefix, path, r, pieces=3, mat="hose", clamp=True, ridges=0):
    P = L.resample(L.catmull(path, 14), 90)
    out = []
    n = len(P)
    for g in range(pieces):
        seg = P[g * (n - 1) // pieces: (g + 1) * (n - 1) // pieces + 1]
        if ridges:
            o = L.bellows("%s_%d" % (prefix, g), seg, r, ridges, r * 0.12, 22, M(mat))
        else:
            o = L.sweep("%s_%d" % (prefix, g), seg, r, 18, M(mat), True)
        out.append(o)
    clamps = []
    if clamp:
        for k, i in enumerate((2, n - 3)):
            d = P[min(i + 1, n - 1)] - P[i - 1]
            c = L.ring("%s_clamp%d" % (prefix, k), r * 0.99, r * 1.16, 0.014, 32, M("satin_chrome"))
            align(c, P[i], d)
            scr = L.cyl("scr", 0.006, 0.022, 10, M("zinc"), bev=0.0015)
            side = Vector(d.tolist()).orthogonal().normalized()
            align(scr, Vector(P[i].tolist()) + side * r * 1.2, d.tolist())
            clamps.append(L.join("%s_clamp%d" % (prefix, k), [c, scr]))
    return out, clamps


def corrugated_fins(name, y0, y1, z0, z1, x, depth, pitch, mat, jag=0.0, seed=0, jag_side=0):
    """One zigzag fin strip between two flat tubes."""
    rng = np.random.default_rng(seed)
    n = int((y1 - y0) / pitch) * 2 + 1
    ys = np.linspace(y0, y1, n)
    zs = np.where(np.arange(n) % 2 == 0, z0, z1)
    verts = [(x - depth / 2, y, z) for y, z in zip(ys, zs)] + [(x + depth / 2, y, z) for y, z in zip(ys, zs)]
    faces = [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)]
    return L.obj(name, verts, faces, M(mat), False)


def radiator_half(name, x, y0, y1, z0, z1, depth, rows, fin_mat, tube_mat="alu_machined", jag_side=0, pitch=0.0085, seed=1):
    """Core half with real tubes and fins. jag_side = -1/+1 makes that y end torn."""
    rng = np.random.default_rng(seed)
    parts = []
    dz = (z1 - z0) / rows
    for i in range(rows + 1):
        a, b = y0, y1
        j = rng.uniform(0.0, 0.035)
        if jag_side < 0:
            a = y0 + j
        elif jag_side > 0:
            b = y1 - j
        z = z0 + i * dz
        t = L.box("tube", (depth, b - a, 0.0032), (x, (a + b) / 2, z), M(tube_mat), 0.001, 1)
        parts.append(t)
        if i < rows:
            parts.append(corrugated_fins("fin", a, b, z + 0.0018, z + dz - 0.0018, x, depth * 0.92, pitch, fin_mat))
    return L.join(name, parts)


def fan_blade(name, R_hub, R_tip, pitch=0.55, chord0=0.045, chord1=0.085, sweep_a=0.35, mat="plastic_black"):
    """Blade in the YZ plane (axis X), pointing along +Z."""
    nr, nc = 12, 8
    verts = []
    for side in (0, 1):
        for i in range(nr + 1):
            f = i / nr
            r = R_hub + (R_tip - R_hub) * f
            ch = chord0 + (chord1 - chord0) * math.sin(f * PI * 0.62)
            ang = sweep_a * f * f
            tw = pitch * (1 - 0.35 * f)
            for k in range(nc + 1):
                g = k / nc - 0.5
                th = ang + g * ch / r
                camber = 0.006 * (1 - (2 * g) ** 2)
                xx = math.sin(tw) * g * ch + camber + (0.0017 if side else -0.0017) * (1 - (2 * g) ** 6 * 0.7)
                verts.append((xx, r * math.sin(th), r * math.cos(th)))
    faces = []
    w = nc + 1
    base2 = (nr + 1) * w
    for i in range(nr):
        for k in range(nc):
            a = i * w + k
            faces.append((a, a + 1, a + w + 1, a + w))
            faces.append((base2 + a, base2 + a + w, base2 + a + w + 1, base2 + a + 1))
    for i in range(nr):
        for k in (0, nc):
            a = i * w + k
            faces.append((a, a + w, base2 + a + w, base2 + a))
    for k in range(nc):
        for i in (0, nr):
            a = i * w + k
            faces.append((a, base2 + a, base2 + a + 1, a + 1))
    o = L.obj(name, verts, faces, M(mat), True, 55)
    L.fix_normals(o)
    return o


def fracture_solid(solid, name, seeds, lo, hi, frac_mat, jag_amp=0.006, jag_freq=22.0, seed=0, min_faces=8):
    """Cut a manifold solid into jagged Voronoi chunks (the original object is consumed)."""
    seeds = np.asarray(seeds, float)
    cells = L.voronoi_cells(seeds, lo, hi)
    out = []
    for i, P in enumerate(cells):
        if P is None:
            continue
        cell = L.convex_hull_obj("cell", P, M(frac_mat))
        L.subdivide_jagged(cell, 4, jag_freq, jag_amp, seed)
        L.fix_normals(cell)
        piece = L.clone(solid, "%s_%02d" % (name, len(out)))
        L.boolean(piece, cell, "INTERSECT", "MANIFOLD")
        if len(piece.data.polygons) < min_faces:
            bpy.data.objects.remove(piece)
            continue
        piece.data.shade_smooth()
        piece.data.set_sharp_from_angle(angle=math.radians(32))
        out.append(piece)
    bpy.data.objects.remove(solid)
    return out


def finned_housing(name, r, ln, nfin, fin_r, mat="alu_cast"):
    parts = [L.cyl(name, r, ln, 36, M(mat), "X", 0.012)]
    for i in range(nfin):
        f = L.ring("hfin", r - 0.004, fin_r, 0.0045, 36, M(mat), "X", 0.001)
        L.move(f, (-ln * 0.36 + ln * 0.72 * i / max(1, nfin - 1), 0, 0))
        parts.append(f)
    return L.join(name, parts)


def alternator(name, r=0.068, ln=0.11):
    """Axis along X, pulley end +X (pulley itself is separate)."""
    parts = []
    for x0, x1, rr in ((-ln / 2, -ln * 0.22, r), (ln * 0.22, ln / 2, r)):
        c = L.cyl("altend", rr, x1 - x0, 40, M("alu_cast"), "X", 0.012)
        L.move(c, ((x0 + x1) / 2, 0, 0))
        parts.append(c)
    core = L.cyl("stator", r * 0.93, ln * 0.46, 40, M("steel_dark"), "X", 0.003)
    parts.append(core)
    for k in range(22):
        a = 2 * PI * k / 22
        lam = L.box("slot", (ln * 0.34, 0.007, 0.006), (0, 0, r * 0.94), M("copper"), 0.002, 1)
        L.rot(lam, "X", a)
        parts.append(lam)
    for s in (-1, 1):
        for k in range(14):
            a = 2 * PI * k / 14
            v = L.box("vent", (0.003, 0.009, r * 0.38), (s * (ln / 2 + 0.0012), 0, r * 0.62), M("mesh_black"), 0.001, 1)
            L.rot(v, "X", a)
            parts.append(v)
        tor = L.torus("wind", r * 0.68, 0.008, 36, 8, M("copper"), "X")
        L.move(tor, (s * ln * 0.30, 0, 0))
        parts.append(tor)
    for a in (0.9, -0.9, PI):
        ear = L.box("ear", (ln * 0.8, 0.02, 0.028), (0, 0, r + 0.008), M("alu_cast"), 0.006)
        L.rot(ear, "X", a)
        parts.append(ear)
    return L.join(name, parts)


def bolt_at(name, pos, axis, r=0.0095, mat="zinc", long=0.03):
    b = L.hexbolt(name, r, r * 0.85, r * 0.55, long, M(mat))
    align(b, pos, axis, (1, 0, 0) if abs(axis[0]) < 0.9 else (0, 1, 0))
    return b
