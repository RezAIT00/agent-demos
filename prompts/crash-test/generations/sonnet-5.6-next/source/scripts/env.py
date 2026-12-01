"""Indoor crash-test hall: floor, walls, roof steel, lamps, barrier blocks and props."""
import math, random
import numpy as np
import bpy
from mathutils import Vector, Matrix, noise

from common import *
import lib as L
from mats import M

PI = math.pi
X0, X1 = -24.0, max(BARRIER_S, BARRIER_T) + 17.0
HW = 12.5
HH = 8.6

BAR_H = 1.75
BAR_D = 1.30
BAR_W = 4.30
FRAC_DEPTH = 0.46


def area_light(name, loc, rot, size_x, size_y, power, color=(1, 1, 1), spread=PI):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = size_x, size_y
    d.energy = power
    d.color = color
    d.spread = spread
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = rot
    L.link(o)
    return o


def look_rot(src, dst):
    v = Vector(dst) - Vector(src)
    return v.to_track_quat("-Z", "Y").to_euler()


# ---------------------------------------------------------------- shell
def build_floor():
    xs = [X0 - 2, X1 + 2]
    o = L.obj("floor", [(xs[0], -HW - 1, 0), (xs[1], -HW - 1, 0), (xs[1], HW + 1, 0), (xs[0], HW + 1, 0)], [(0, 1, 2, 3)], M("floor"), False)
    return o


def corrugated(name, length, height, pitch, depth, mat):
    """Wall sheet in the XZ plane, ribs running vertically."""
    n = int(length / pitch)
    prof = []
    for i in range(n):
        x = i * pitch
        prof += [(x, 0), (x + pitch * 0.35, 0), (x + pitch * 0.45, depth), (x + pitch * 0.85, depth), (x + pitch * 0.95, 0)]
    prof.append((n * pitch, 0))
    verts = [(x - length / 2, d, 0) for x, d in prof] + [(x - length / 2, d, height) for x, d in prof]
    m = len(prof)
    faces = [(i, i + 1, i + 1 + m, i + m) for i in range(m - 1)]
    return L.obj(name, verts, faces, mat, False)


def ibeam(name, p0, p1, h=0.22, w=0.14, t=0.016, mat=None):
    p0, p1 = Vector(p0), Vector(p1)
    ln = (p1 - p0).length
    a, b, c = w / 2, h / 2, t / 2
    outline = [(-a, -b), (a, -b), (a, -b + t), (c, -b + t), (c, b - t), (a, b - t), (a, b), (-a, b), (-a, b - t), (-c, b - t), (-c, -b + t), (-a, -b + t)]
    o = L.prism(name, outline, 0, ln, mat or M("truss"))
    d = (p1 - p0).normalized()
    hint = (0, 1, 0) if abs(d.y) < 0.9 else (1, 0, 0)
    L.place(o, p0, d, hint)
    return o


def build_walls():
    lenx = X1 - X0
    cx = (X0 + X1) / 2
    parts = []
    for s in (1, -1):
        w = corrugated("wall_side%d" % s, lenx, HH, 0.36, 0.05, M("wall"))
        if s > 0:
            L.xform(w, Matrix.Translation((cx, HW, 0)) @ Matrix.Rotation(PI, 4, "Z"))
        else:
            L.move(w, (cx, -HW, 0))
        # lighter dado along the bottom
        d = L.box("dado%d" % s, (lenx, 0.12, 1.15), (cx, s * (HW - 0.07), 0.575), M("wall_light"), 0.01)
        L.box("dado_stripe%d" % s, (lenx, 0.02, 0.1), (cx, s * (HW - 0.14), 1.2), M("safety_yellow"), 0.003)
        beams = []
        x = X0 + 3
        while x < X1:
            beams.append(ibeam("col", (x, s * (HW - 0.18), 0), (x, s * (HW - 0.18), HH), 0.24, 0.18))
            x += 6.0
        for z in (3.1, 6.0):
            beams.append(ibeam("girt", (X0, s * (HW - 0.16), z), (X1, s * (HW - 0.16), z), 0.14, 0.08))
        L.join("wall_steel%d" % s, beams)
    for x, nm in ((X0, "end_a"), (X1, "end_b")):
        w = corrugated(nm, 2 * HW, HH, 0.36, 0.05, M("wall"))
        L.xform(w, Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(PI / 2 if x < 0 else -PI / 2, 4, "Z"))
        beams = [ibeam("ec", (x + (0.2 if x < 0 else -0.2), y, 0), (x + (0.2 if x < 0 else -0.2), y, HH), 0.24, 0.18) for y in (-9, -4.8, 4.8, 9)]
        beams.append(ibeam("eg", (x + (0.2 if x < 0 else -0.2), -HW, 3.4), (x + (0.2 if x < 0 else -0.2), HW, 3.4), 0.16, 0.1))
        L.join(nm + "_steel", beams)
    # big roller door behind the start line
    slats = []
    for i in range(26):
        slats.append(L.box("slat", (0.07, 7.6, 0.17), (X0 + 0.13, 0, 0.11 + i * 0.178), M("equip_grey"), 0.02, 2))
    L.join("roller_door", slats)
    for y in (-4.0, 4.0):
        L.box("door_post", (0.3, 0.3, 5.0), (X0 + 0.2, y, 2.5), M("safety_yellow"), 0.02)
    L.box("door_head", (0.3, 8.3, 0.4), (X0 + 0.2, 0, 4.85), M("safety_black"), 0.02)
    # control-room windows glowing warmly along one wall
    for bx in (BARRIER_S - 12, 18.0):
        L.box("ctrl_frame", (7.4, 0.12, 1.55), (bx, HW - 0.2, 3.95), M("frame_black"), 0.02)
        for k in range(5):
            L.box("ctrl_pane", (1.3, 0.02, 1.28), (bx - 2.8 + k * 1.4, HW - 0.27, 3.95), M("window_warm"), 0.0)
        L.box("ctrl_sill", (7.5, 0.35, 0.1), (bx, HW - 0.32, 3.12), M("equip_grey"), 0.02)


def build_roof():
    L.obj("ceiling", [(X0, -HW, HH + 0.5), (X1, -HW, HH + 0.5), (X1, HW, HH + 0.5), (X0, HW, HH + 0.5)], [(3, 2, 1, 0)], M("wall"), False)
    truss = []
    x = X0 + 3
    while x < X1:
        truss.append(ibeam("tb", (x, -HW, HH - 0.75), (x, HW, HH - 0.75), 0.18, 0.12))
        truss.append(ibeam("tt", (x, -HW, HH + 0.2), (x, HW, HH + 0.2), 0.18, 0.12))
        n = 12
        for i in range(n):
            ya = -HW + 2 * HW * i / n
            yb = -HW + 2 * HW * (i + 1) / n
            z0, z1 = (HH - 0.75, HH + 0.2) if i % 2 == 0 else (HH + 0.2, HH - 0.75)
            truss.append(L.sweep("diag", [(x, ya, z0), (x, yb, z1)], 0.035, 6, M("truss")))
            truss.append(L.sweep("vert", [(x, ya, HH - 0.75), (x, ya, HH + 0.2)], 0.03, 6, M("truss")))
        x += 6.0
    for y in (-8.6, -3.2, 3.2, 8.6):
        truss.append(ibeam("purlin", (X0, y, HH + 0.34), (X1, y, HH + 0.34), 0.16, 0.09))
    L.join("roof_truss", truss)
    # services
    for y, r in ((-10.4, 0.28), (10.4, 0.28)):
        L.sweep("duct", [(X0, y, HH - 1.35), (X1, y, HH - 1.35)], r, 20, M("satin_chrome"))
        x = X0 + 2
        while x < X1:
            L.torus("duct_band", r + 0.008, 0.014, 24, 8, M("steel_dark"), "X").location = (x, y, HH - 1.35)
            x += 2.0
    for y in (-HW + 0.55, HW - 0.55):
        L.box("tray", (X1 - X0, 0.3, 0.05), ((X0 + X1) / 2, y, 4.9), M("steel_dark"), 0.008)


def build_lights():
    housings = []
    lamps = []
    x = X0 + 6.0
    i = 0
    while x < X1 - 3:
        for y in (-5.7, -1.55, 1.55, 5.7):
            outer = abs(y) > 3
            sx, sy = 2.1, 0.34
            housings.append(L.box("lamp_house", (sx + 0.16, sy + 0.16, 0.11), (x, y, HH - 0.86), M("equip_grey"), 0.02))
            lamps.append(L.box("lamp_face", (sx, sy, 0.02), (x, y, HH - 0.925), M("ceil_lamp"), 0.0))
            for k in (-0.8, 0.8):
                housings.append(L.sweep("hang", [(x + k, y, HH - 0.8), (x + k, y, HH - 0.62)], 0.012, 6, M("steel_dark")))
        x += 4.8
        i += 1
    L.join("lamp_housings", housings)
    lf = L.join("lamp_faces", lamps)
    lf.visible_diffuse = False
    lf.visible_shadow = False
    # the real illumination: fewer, larger area lamps just under the visible fixtures
    x = X0 + 6.0
    while x < X1 - 2:
        for y, p in ((-4.4, 300.0), (0.0, 190.0), (4.4, 300.0)):
            a = area_light("ceil_area", (x, y, HH - 1.0), (0, 0, 0), 3.4, 1.1, p, (0.94, 0.97, 1.0))
            a.visible_camera = False
            a.visible_glossy = False
        x += 7.2
    # soft wall-wash so the hall reads in depth
    x = X0 + 5
    while x < X1:
        for s in (1, -1):
            a = area_light("wash", (x, s * (HW - 1.6), 5.4), look_rot((x, s * (HW - 1.6), 5.4), (x, s * HW, 2.4)), 1.6, 0.25, 36.0, (1.0, 0.93, 0.84))
            a.visible_camera = False
        x += 12.0


def lamp_bank(name, pos, aim, power, color=(1, 0.97, 0.93), w=0.85, h=0.62):
    """Free-standing high-speed-filming lamp on a wheeled stand."""
    pos = Vector(pos)
    d = (Vector(aim) - pos).normalized()
    M_ = L.frame_matrix(pos, d, d.orthogonal())
    side = d.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(d).normalized()
    R = Matrix((side, up, d)).transposed().to_4x4()
    R.translation = pos
    parts = [L.box("body", (w + 0.08, h + 0.08, 0.16), (0, 0, -0.1), M("frame_black"), 0.03)]
    L.xform(parts[0], R)
    face = []
    for i in range(6):
        for j in range(4):
            c = L.cyl("led", 0.052, 0.02, 16, M("soft_lamp"), bev=0.006)
            L.move(c, (-w / 2 + (i + 0.5) * w / 6, -h / 2 + (j + 0.5) * h / 4, 0.0))
            face.append(c)
    f = L.join(name + "_leds", face)
    L.xform(f, R)
    f.visible_diffuse = False
    base = (pos.x, pos.y, 0.0)
    parts.append(L.sweep("pole", [(pos.x, pos.y, 0.1), (pos.x, pos.y, pos.z - 0.12)], 0.032, 10, M("satin_chrome")))
    for k in range(3):
        a = 2 * PI * k / 3 + 0.4
        parts.append(L.sweep("leg", [(pos.x, pos.y, 0.42), (pos.x + 0.42 * math.cos(a), pos.y + 0.42 * math.sin(a), 0.06)], 0.022, 8, M("frame_black")))
        wh = L.cyl("castor", 0.05, 0.035, 14, M("rubber"), "Y", 0.008)
        L.move(wh, (pos.x + 0.43 * math.cos(a), pos.y + 0.43 * math.sin(a), 0.05))
        parts.append(wh)
    L.join(name, parts)
    a = area_light(name + "_L", pos + d * 0.06, look_rot(pos, aim), w, h, power, color)
    a.visible_camera = False


def hs_camera(name, pos, aim):
    pos = Vector(pos)
    d = (Vector(aim) - pos).normalized()
    side = d.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(d).normalized()
    R = Matrix((side, up, d)).transposed().to_4x4()
    R.translation = pos
    body = [L.box("cb", (0.16, 0.17, 0.26), (0, 0, -0.1), M("plastic_blue"), 0.018),
            L.cyl("lens", 0.058, 0.13, 28, M("frame_black"), bev=0.006),
            L.ring("lensring", 0.046, 0.064, 0.02, 28, M("satin_chrome")),
            L.cyl("lensglass", 0.045, 0.012, 28, M("plastic_gloss"), bev=0.004),
            L.box("top", (0.1, 0.035, 0.12), (0, 0.105, -0.11), M("frame_black"), 0.008),
            L.sphere("led", 0.009, 10, 6, M("lamp_red"))]
    L.move(body[1], (0, 0, 0.09))
    L.move(body[2], (0, 0, 0.158))
    L.move(body[3], (0, 0, 0.155))
    L.move(body[5], (0.055, 0.09, -0.02))
    for b in body:
        L.xform(b, R)
    legs = []
    for k in range(3):
        a = 2 * PI * k / 3 + 0.9
        legs.append(L.sweep("tleg", [(pos.x, pos.y, pos.z - 0.2), (pos.x + 0.36 * math.cos(a), pos.y + 0.36 * math.sin(a), 0.01)], 0.017, 8, M("frame_black")))
    legs.append(L.sweep("tcol", [(pos.x, pos.y, pos.z - 0.32), (pos.x, pos.y, pos.z - 0.09)], 0.025, 10, M("satin_chrome")))
    L.join(name, body + legs)


def strip_softbox(name, x, y, z, aim_y, length=3.0, power=70.0, color=(0.97, 0.98, 1.0)):
    """Long low lamp bar beside the track: the reflections that make paint read as paint."""
    d = (Vector((x, aim_y, 0.7)) - Vector((x, y, z))).normalized()
    side = Vector((1, 0, 0))
    up = d.cross(side).normalized()
    R = Matrix((side, up, d)).transposed().to_4x4()
    R.translation = Vector((x, y, z))
    house = L.box(name + "_h", (length + 0.08, 0.30, 0.09), (0, 0, -0.05), M("frame_black"), 0.025)
    L.xform(house, R)
    face = L.box(name + "_f", (length, 0.22, 0.012), (0, 0, 0.002), M("soft_lamp"), 0.0)
    L.xform(face, R)
    face.visible_diffuse = False
    face.visible_shadow = False
    legs = [L.sweep("sleg", [(x + k, y + (0.06 if y > 0 else -0.06), 0.02), (x + k, y + (0.06 if y > 0 else -0.06), z - 0.1)], 0.028, 8, M("satin_chrome")) for k in (-length * 0.38, length * 0.38)]
    legs += [L.box("sfoot", (0.08, 0.7, 0.03), (x + k, y, 0.018), M("frame_black"), 0.008) for k in (-length * 0.38, length * 0.38)]
    L.join(name + "_stand", legs)
    a = area_light(name + "_L", Vector((x, y, z)) + d * 0.03, look_rot((x, y, z), (x, aim_y, 0.7)), length, 0.24, power, color)
    a.visible_camera = False
    a.visible_glossy = False


def softbox(name, loc, aim, sx, sy, power, color=(1.0, 0.97, 0.94)):
    a = area_light(name, loc, look_rot(loc, aim), sx, sy, power, color)
    a.visible_camera = False
    return a


def build_studio_lights():
    k = 0
    for s in (1, -1):
        x = -3.0
        while x < max(BARRIER_S, BARRIER_T) - 15:
            strip_softbox("strip%d" % k, x, s * 7.55, 2.15, s * 1.0, 3.6, 62.0)
            x += 11.5
            k += 1
    softbox("key_start", (2.8, 1.2, 4.6), (-2.0, 0.0, 0.6), 4.2, 2.4, 190.0)
    softbox("rim_start", (-9.0, -0.5, 4.2), (-2.5, 0.0, 0.9), 5.0, 1.0, 150.0, (0.82, 0.89, 1.0))
    for i, (bx, ly) in enumerate(((BARRIER_S, LANE_S), (BARRIER_T, LANE_T))):
        s = 1 if ly > 0 else -1
        softbox("key_top%d" % i, (bx - 2.0, ly + s * 0.7, 4.7), (bx - 1.7, ly, 0.6), 3.0, 2.0, 170.0)
        softbox("key_side%d" % i, (bx - 3.4, ly + s * 4.4, 3.2), (bx - 1.6, ly, 0.7), 1.8, 1.2, 80.0, (1.0, 0.93, 0.84))
        softbox("fill_cam%d" % i, (bx - 3.9, ly - 3.3, 3.9), (bx - 1.4, ly, 0.75), 2.8, 1.9, 72.0 if i == 0 else 105.0, (0.92, 0.96, 1.0))


def build_props():
    for bx, ly in ((BARRIER_S, LANE_S), (BARRIER_T, LANE_T)):
        s = 1 if ly > 0 else -1
        lamp_bank("bank_hi_%d" % s, (bx - 1.2, ly + s * 5.9, 3.1), (bx - 1.6, ly, 0.6), 230.0)
        lamp_bank("bank_back_%d" % s, (bx + 3.6, ly + s * 3.6, 2.7), (bx - 1.0, ly, 0.8), 260.0, (0.86, 0.92, 1.0))
        lamp_bank("bank_far_%d" % s, (bx - 9.5, ly + s * 5.6, 2.5), (bx - 1.5, ly, 0.6), 170.0)
        hs_camera("hscam_a_%d" % s, (bx - 4.8, ly + s * 6.6, 1.15), (bx - 1.5, ly, 0.7))
        hs_camera("hscam_b_%d" % s, (bx + 2.2, ly + s * 4.9, 1.55), (bx - 1.2, ly, 0.7))
    # guard rails down both sides
    for s in (1, -1):
        posts = []
        x = -12.0
        while x < max(BARRIER_S, BARRIER_T) - 14:
            posts.append(L.box("post", (0.09, 0.09, 1.0), (x, s * 7.1, 0.5), M("safety_yellow"), 0.012))
            posts.append(L.box("foot", (0.2, 0.2, 0.025), (x, s * 7.1, 0.013), M("safety_black"), 0.005))
            for z in (0.62, 0.98):
                posts.append(L.sweep("rail", [(x, s * 7.1, z), (x + 3.0, s * 7.1, z)], 0.032, 10, M("safety_yellow")))
            x += 3.0
        L.join("guard_rail%d" % s, posts)
    # slim striped measurement poles close to the track: strong parallax for speed
    poles = []
    x = 6.0
    while x < max(BARRIER_S, BARRIER_T) - 12:
        for y in (LANE_S + 3.35, LANE_T - 3.35):
            for k in range(6):
                poles.append(L.cyl("seg", 0.035, 0.16, 12, M("safety_yellow" if k % 2 == 0 else "safety_black"), bev=0.004))
                L.move(poles[-1], (x, y, 0.1 + 0.16 * k))
            poles.append(L.cyl("pfoot", 0.1, 0.03, 16, M("safety_black"), bev=0.006))
            L.move(poles[-1], (x, y, 0.015))
        x += 5.0
    L.join("track_poles", poles)
    # distance numbers painted on the floor
    for d in range(20, 100, 20):
        for ly in (LANE_S + 3.0, LANE_T - 3.0):
            cu = bpy.data.curves.new("num", "FONT")
            cu.body = str(int(d))
            cu.size = 0.75
            cu.align_x = "CENTER"
            cu.align_y = "CENTER"
            cu.offset = 0.006               # Blender's built-in font, emboldened like floor paint
            o = bpy.data.objects.new("floor_num", cu)
            L.link(o)
            o.location = (max(BARRIER_S, BARRIER_T) - d, ly, 0.0025)
            o.rotation_euler = (0, 0, -PI / 2 if ly > 0 else PI / 2)
            o.data.materials.append(M("paint_floor_white"))
    # benches / carts / cabinets along the walls near the impact zone
    random.seed(11)
    for i in range(14):
        s = 1 if i % 2 == 0 else -1
        x = random.uniform(BARRIER_S - 30, BARRIER_S + 9)
        y = s * random.uniform(9.6, 11.4)
        w, d, h = random.uniform(0.7, 1.6), random.uniform(0.5, 0.8), random.uniform(0.8, 1.7)
        m = M(random.choice(["equip_grey", "plastic_blue", "equip_grey", "safety_yellow"]))
        L.box("cab", (w, d, h), (x, y, h / 2 + 0.08), m, 0.025)
        for k in range(int(h / 0.28)):
            L.box("drawer", (w * 0.9, 0.012, 0.015), (x, y - s * (d / 2 + 0.006), 0.26 + k * 0.28), M("satin_chrome"), 0.003)
        for dx in (-w / 2 + 0.08, w / 2 - 0.08):
            L.cyl("cast", 0.05, 0.04, 12, M("rubber"), "Y", 0.01).location = (x + dx, y, 0.05)


# ---------------------------------------------------------------- barrier
def _set_attrs(o, rest, front):
    me = o.data
    a = me.attributes.get("rest") or me.attributes.new("rest", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", np.asarray(rest, np.float32).ravel())
    b = me.attributes.get("front") or me.attributes.new("front", "FLOAT", "FACE")
    b.data.foreach_set("value", np.asarray(front, np.float32))


def _jitter_field(p, bx):
    v = Vector((p[0] * 9.0, p[1] * 9.0, p[2] * 9.0))
    a = np.array(noise.noise_vector(v)) * 0.016
    v2 = Vector((p[0] * 23.0 + 3, p[1] * 23.0, p[2] * 23.0))
    a += np.array(noise.noise_vector(v2)) * 0.007
    if abs(p[0] - bx) < 1e-4:
        a[0] = 0.0
    if p[2] < 1e-4:
        a[2] = 0.0
    if abs(p[2] - BAR_H) < 1e-4:
        a[2] = 0.0
    return a


def block_piece(name, lo, hi, mat, bx, broken_faces=(), cell=0.0, jitter=False):
    """Axis box in world space. broken_faces: subset of {'-x','+x','-y','+y','-z','+z'} using fracture material."""
    import bmesh
    lo, hi = np.array(lo, float), np.array(hi, float)
    size = hi - lo
    o = L.box(name, tuple(size), tuple((lo + hi) / 2), None, 0.0)
    me = o.data
    me.materials.append(mat)
    me.materials.append(M("concrete_broken"))
    bm = bmesh.new()
    bm.from_mesh(me)
    if jitter:
        for _ in range(7):
            long = [e for e in bm.edges if e.calc_length() > 0.07]
            if not long:
                break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    fronts, mi = [], []
    names = {(-1, 0, 0): "-x", (1, 0, 0): "+x", (0, -1, 0): "-y", (0, 1, 0): "+y", (0, 0, -1): "-z", (0, 0, 1): "+z"}
    for f in bm.faces:
        n = f.normal
        key = tuple(int(round(c)) for c in n)
        broken = names.get(key) in broken_faces
        f.material_index = 1 if broken else 0
        f.smooth = False
    rest = [tuple(v.co) for v in bm.verts]
    broken_verts = set()
    for f in bm.faces:
        if f.material_index == 1:
            broken_verts.update(v.index for v in f.verts)
    bm.verts.index_update()
    if jitter:
        for v in bm.verts:
            if any(f.material_index == 1 for f in v.link_faces):
                v.co += Vector(_jitter_field(v.co, bx).tolist())
    bm.to_mesh(me)
    bm.free()
    front = [1.0 if (p.normal.x < -0.9 and abs(p.center.x - bx) < 0.02) else 0.0 for p in me.polygons]
    _set_attrs(o, rest, front)
    return o


def fracture_cells(name, bx, ly, n_seeds, seed=3):
    """Voronoi fracture of the front slab of the truck barrier. Returns list of cell objects."""
    import bmesh
    rng = np.random.default_rng(seed)
    lo = np.array([bx, ly - FRAC_HALF, 0.0])
    hi = np.array([bx + FRAC_DEPTH, ly + FRAC_HALF, BAR_H])
    seeds = []
    while len(seeds) < n_seeds:
        p = rng.uniform(lo, hi)
        d = math.hypot((p[1] - ly) / 1.25, (p[2] - 0.95) / 0.85) + (p[0] - bx) * 0.7
        if rng.random() < 0.18 + 0.82 * math.exp(-d * d * 1.3):
            if all(np.linalg.norm(p - q) > 0.095 for q in seeds):
                seeds.append(p)
    seeds = np.array(seeds)
    cells = L.voronoi_cells(seeds, lo, hi)
    out = []
    for i, P in enumerate(cells):
        if P is None or len(P) < 4:
            continue
        o = L.convex_hull_obj("%s_%03d" % (name, i), P, M("barrier_t"))
        me = o.data
        me.materials.append(M("concrete_broken"))
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.dissolve_limit(bm, angle_limit=0.01, verts=bm.verts, edges=bm.edges)
        for f in bm.faces:
            c = [v.co for v in f.verts]
            on_front = all(abs(v.x - bx) < 1e-4 for v in c)
            on_top = all(abs(v.z - BAR_H) < 1e-4 for v in c)
            f.material_index = 0 if (on_front or on_top) else 1
        bmesh.ops.triangulate(bm, faces=bm.faces)
        for _ in range(6):
            long = [e for e in bm.edges if e.calc_length() > 0.055]
            if not long:
                break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
            bmesh.ops.triangulate(bm, faces=bm.faces)
        rest = [tuple(v.co) for v in bm.verts]
        hull_pts = np.array(P)
        for v in bm.verts:
            v.co += Vector(_jitter_field(v.co, bx).tolist())
        for f in bm.faces:
            f.smooth = False
        bm.to_mesh(me)
        bm.free()
        front = [1.0 if (p.material_index == 0 and p.normal.x < -0.9) else 0.0 for p in me.polygons]
        _set_attrs(o, rest, front)
        vol = _hull_volume(o)
        c = hull_pts.mean(0)
        o["cell_c"] = [float(x) for x in c]
        L.part(o, "barrier", "cell", "concrete", max(0.2, vol * 2300))
        L.origin_to_centroid(o)
        out.append(o)
    return out


def _hull_volume(o):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    v = abs(bm.calc_volume(signed=True))
    bm.free()
    return v


def build_barrier():
    cs = L.coll("barrier")
    L.set_collection(cs)
    for bx, ly, key, half in ((BARRIER_S, LANE_S, "barrier_s", BAR_HALF_S), (BARRIER_T, LANE_T, "barrier_t", BAR_HALF_T)):
        mat = M(key)
        y0, y1 = ly - half, ly + half
        if key == "barrier_s":
            o = block_piece("barrier_s_block", (bx, y0, 0), (bx + BAR_D, y1, BAR_H), mat, bx)
            L.bevel(o, 0.025, 2, 50)
        else:
            # intact version shown until the hit
            block_piece("barrier_t_intact", (bx, ly - FRAC_HALF, 0), (bx + FRAC_DEPTH, ly + FRAC_HALF, BAR_H), mat, bx)
            for nm, lo, hi, br in (("barrier_t_back", (bx + FRAC_DEPTH, y0, 0), (bx + BAR_D, y1, BAR_H), ("-x",)),
                                   ("barrier_t_left", (bx, ly + FRAC_HALF, 0), (bx + FRAC_DEPTH, y1, BAR_H), ("-y",)),
                                   ("barrier_t_right", (bx, y0, 0), (bx + FRAC_DEPTH, ly - FRAC_HALF, BAR_H), ("+y",))):
                block_piece(nm, lo, hi, mat, bx, br, jitter=True)
        # steel edge angles, lifting eyes, anchor plates
        steel = []
        for yy in (y0 + 0.012, y1 - 0.012):
            steel.append(L.box("edge", (0.09, 0.05, BAR_H + 0.01), (bx + 0.075, yy, BAR_H / 2), M("steel_dark"), 0.008))
        for sg in (-1, 1):
            steel.append(L.torus("eye", 0.07, 0.016, 24, 10, M("steel_dark"), "Y"))
            L.move(steel[-1], (bx + 0.75, ly + sg * (half - 0.3), BAR_H + 0.055))
            yy = ly + sg * (half - 0.105)
            for zz in (0.30, 1.20):
                steel.append(L.box("plate", (0.012, 0.15, 0.17), (bx - 0.004, yy, zz), M("steel_dark"), 0.003))
                for dy in (-0.045, 0.045):
                    for dz in (-0.052, 0.052):
                        b = L.hexbolt("anchor", 0.021, 0.017, 0.011, 0.02, M("zinc"))
                        L.place(b, (bx - 0.011, yy + dy, zz + dz), (-1, 0, 0), (0, 1, 0))
                        steel.append(b)
        # buttresses behind
        for yy in (ly - half + 0.3, ly, ly + half - 0.3):
            tri = L.prism("buttress", [(0, 0), (1.6, 0), (0, 1.45)], -0.07, 0.07, M("truss"), 0.012)
            L.xform(tri, Matrix.Translation((bx + BAR_D, yy, 0.0)) @ Matrix.Rotation(PI / 2, 4, "X"))
            steel.append(tri)
        L.join(key + "_steel", steel)
    cf = L.coll("barrier_cells")
    L.set_collection(cf)
    cells = fracture_cells("cell", BARRIER_T, LANE_T, 165)
    L.set_collection(cs)
    return cells


def build_haze():
    t = bpy.data.materials.new("haze")
    t.use_nodes = True
    nt = t.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vs = nt.nodes.new("ShaderNodeVolumePrincipled")
    vs.inputs["Color"].default_value = (0.86, 0.9, 0.96, 1)
    vs.inputs["Density"].default_value = 0.0027
    vs.inputs["Anisotropy"].default_value = 0.35
    nt.links.new(vs.outputs[0], out.inputs["Volume"])
    # the base sits below the floor: a face coplanar with the floor turns patches of it black
    o = L.box("haze_volume", (X1 - X0 - 0.3, 2 * HW - 0.3, HH + 0.7), ((X0 + X1) / 2, 0, (HH + 0.7) / 2 - 0.45), t, 0.0)
    return o


def build_world():
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.02, 0.023, 0.028, 1)
    bg.inputs[1].default_value = 1.0


def build_env():
    c = L.coll("env")
    L.set_collection(c)
    build_floor()
    build_walls()
    build_roof()
    build_lights()
    build_studio_lights()
    build_props()
    cells = build_barrier()
    L.set_collection(c)
    build_haze()
    build_world()
    return cells
