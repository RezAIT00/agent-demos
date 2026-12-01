"""Wheels, tyres, brake discs and calipers. Built around the origin with the axle along +Y (outer face +Y)."""
import math
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix

import lib as L
from mats import M

PI = math.pi
TO_Y = Matrix.Rotation(-PI / 2, 4, "X")   # lathe axis Z -> +Y


def _lathe_y(name, prof, seg, mat, closed=False, sharp=40):
    o = L.lathe(name, prof, seg, mat, "Z", closed=closed, sharp=sharp)
    L.xform(o, TO_Y)
    return o


def tire(name, R, Rr, w, seg=420, truck=False):
    h = w / 2
    sw = R - Rr
    prof = []
    # inner bead -> inner sidewall
    prof += [(Rr - 0.004, -h + 0.035), (Rr + 0.012, -h + 0.022), (Rr + sw * 0.22, -h + 0.006), (Rr + sw * 0.48, -h - 0.004),
             (Rr + sw * 0.70, -h + 0.004), (R - 0.028, -h + 0.016), (R - 0.010, -h + 0.030)]
    # tread with circumferential grooves
    grooves = (-0.30, -0.10, 0.10, 0.30) if not truck else (-0.27, 0.0, 0.27)
    ys = [-h + 0.045]
    for g in grooves:
        gy = g * w
        gw = 0.0075 if not truck else 0.010
        prof_pts = [(gy - gw - 0.003, 0), (gy - gw, -0.010), (gy + gw, -0.010), (gy + gw + 0.003, 0)]
        ys.extend(prof_pts)
    tread = [(R - 0.001, -h + 0.045)]
    for item in ys[1:]:
        tread.append((R + item[1] - 0.0, item[0]))
    tread.append((R - 0.001, h - 0.045))
    full = []
    prev = -h + 0.045
    for r, y in tread:
        # fill the flats between grooves so lateral sipes have geometry to bite into
        n = int(max(0, (y - prev)) / 0.012)
        for k in range(1, n):
            full.append((full[-1][0] if full else R - 0.001, prev + (y - prev) * k / n))
        full.append((r, y))
        prev = y
    prof += full
    # outer shoulder and sidewall with moulded ribs
    prof += [(R - 0.010, h - 0.030), (R - 0.028, h - 0.016), (Rr + sw * 0.72, h - 0.004), (Rr + sw * 0.665, h + 0.001),
             (Rr + sw * 0.650, h + 0.0065), (Rr + sw * 0.628, h + 0.0065), (Rr + sw * 0.612, h + 0.002), (Rr + sw * 0.46, h + 0.0045),
             (Rr + sw * 0.31, h + 0.001), (Rr + sw * 0.295, h + 0.0062), (Rr + sw * 0.265, h + 0.0062), (Rr + sw * 0.25, h - 0.002),
             (Rr + 0.014, h - 0.020), (Rr - 0.004, h - 0.034)]
    o = _lathe_y(name, prof, seg, M("tire"), sharp=32)
    v = L.get_verts(o)
    r = np.hypot(v[:, 0], v[:, 2])
    th = np.arctan2(v[:, 2], v[:, 0])
    y = v[:, 1]
    # directional lateral sipes on the tread blocks
    pitch = 74 if not truck else 52
    phase = th * pitch / (2 * PI) + np.abs(y) / w * 1.1
    cut = (r > R - 0.004) & (np.mod(phase, 1.0) < (0.17 if not truck else 0.24)) & (np.abs(y) > w * 0.05)
    rr = np.where(cut, r - (0.0065 if not truck else 0.010), r)
    # sidewall "lettering": blocks of small raised bars, no brand text
    side = (y > h - 0.002) & (r > Rr + sw * 0.35) & (r < Rr + sw * 0.58)
    blocks = ((np.mod(th * 3 / (2 * PI), 1.0) < 0.42) & (np.mod(th * 150 / (2 * PI), 1.0) < 0.55))
    y = np.where(side & blocks, y + 0.0024, y)
    scale = rr / np.maximum(r, 1e-6)
    v[:, 0] *= scale
    v[:, 2] *= scale
    v[:, 1] = y
    L.set_verts(o, v)
    return o


def rim_sport(name, Rr, w):
    """19-inch five twin-spoke alloy with machined faces."""
    h = w / 2
    barrel = [(Rr - 0.045, -h + 0.02), (Rr - 0.012, -h + 0.02), (Rr + 0.014, -h + 0.012), (Rr + 0.014, -h + 0.026), (Rr - 0.004, -h + 0.034),
              (Rr - 0.020, -h + 0.07), (Rr - 0.028, 0.02), (Rr - 0.012, h - 0.058), (Rr - 0.006, h - 0.036), (Rr + 0.014, h - 0.028),
              (Rr + 0.014, h - 0.014), (Rr + 0.001, h - 0.008), (Rr - 0.017, h - 0.012), (Rr - 0.028, h - 0.036), (Rr - 0.044, -0.0), (Rr - 0.045, -h + 0.02)]
    parts = [_lathe_y(name + "_barrel", barrel, 96, M("rim_sedan"))]
    face_y = h - 0.030
    spokes = []
    for k in range(5):
        base = 2 * PI * k / 5
        for s in (-1, 1):
            pts = [(0.058, s * 0.004), (0.062, s * 0.030), (0.115, s * 0.031), (0.170, s * 0.043), (Rr - 0.022, s * 0.066),
                   (Rr - 0.021, s * 0.036), (0.168, s * 0.020), (0.112, s * 0.006), (0.080, s * 0.002)]
            if s < 0:
                pts = pts[::-1]
            o = L.prism("spk", pts, -0.019, 0.019, M("rim_sedan"), bev=0.0058, seg=2, sharp=35)
            v = L.get_verts(o)
            rr = np.hypot(v[:, 0], v[:, 1])
            v[:, 2] += -0.034 * np.clip(1 - (rr - 0.055) / (Rr - 0.075), 0, 1) ** 1.6
            L.set_verts(o, v)
            L.rot(o, "Z", base)
            spokes.append(o)
    sp = L.join(name + "_spokes", spokes)
    sp.data.materials.append(M("rim_face"))
    for p in sp.data.polygons:
        if p.normal.z > 0.90:
            p.material_index = len(sp.data.materials) - 1
    # lathe axis is Z; spoke plane XY -> rotate to XZ facing +Y
    L.xform(sp, Matrix.Translation((0, face_y, 0)) @ TO_Y)
    parts.append(sp)
    hub = _lathe_y(name + "_hub", [(0, -0.07), (0.09, -0.07), (0.086, -0.02), (0.079, 0.010), (0.045, 0.016), (0.040, 0.008), (0, 0.008)], 48, M("rim_sedan"))
    L.move(hub, (0, face_y - 0.034, 0))
    parts.append(hub)
    cap = _lathe_y("cap", [(0, 0), (0.030, 0), (0.028, 0.010), (0.016, 0.015), (0, 0.016)], 32, M("satin_chrome"))
    L.move(cap, (0, face_y - 0.026, 0))
    parts.append(cap)
    for k in range(5):
        a = 2 * PI * (k + 0.5) / 5
        n = L.hexbolt("lug", 0.0115, 0.017, 0.006, 0.01, M("steel_dark"), washer=False)
        L.xform(n, TO_Y)
        L.move(n, (0.060 * math.cos(a), face_y - 0.026, 0.060 * math.sin(a)))
        parts.append(n)
    valve = L.cyl("valve", 0.0055, 0.035, 10, M("rubber"), "Y", 0.0015)
    L.move(valve, ((Rr - 0.026) * math.cos(1.0), h - 0.03, (Rr - 0.026) * math.sin(1.0)))
    parts.append(valve)
    well = _lathe_y("well", [(0, -0.075), (Rr - 0.04, -0.075), (Rr - 0.04, -0.062), (0, -0.062)], 48, M("mesh_black"))
    parts.append(well)
    return L.join(name, parts)


def rim_truck(name, Rr, w, dish=1.0):
    """Forged commercial wheel: dished disc with eight oval hand holes. dish>0 hub sits inboard (front), <0 outboard."""
    h = w / 2
    barrel = [(Rr - 0.040, -h + 0.02), (Rr - 0.008, -h + 0.02), (Rr + 0.018, -h + 0.012), (Rr + 0.018, -h + 0.030), (Rr - 0.004, -h + 0.04),
              (Rr - 0.024, 0.0), (Rr - 0.004, h - 0.040), (Rr + 0.018, h - 0.030), (Rr + 0.018, h - 0.012), (Rr - 0.002, h - 0.006),
              (Rr - 0.020, h - 0.018), (Rr - 0.042, 0.0), (Rr - 0.040, -h + 0.02)]
    parts = [_lathe_y(name + "_barrel", barrel, 80, M("rim_truck"))]
    face = h - 0.045
    holes = []
    for k in range(8):
        a = 2 * PI * k / 8
        pts = []
        for i in range(20):
            t = 2 * PI * i / 20
            u, v = 0.030 * math.cos(t), 0.044 * math.sin(t)
            r = Rr - 0.083 + u
            pts.append((r * math.cos(a) - v * math.sin(a), r * math.sin(a) + v * math.cos(a)))
        holes.append(pts)
    disc = L.prism("disc", L.circle_pts(Rr - 0.018, 96), -0.011, 0.011, M("rim_truck"), bev=0.006, holes=holes, seg=2)
    v = L.get_verts(disc)
    rr = np.hypot(v[:, 0], v[:, 1])
    v[:, 2] += -dish * 0.050 * np.clip(1 - (rr - 0.10) / (Rr - 0.14), 0, 1) ** 1.3
    L.set_verts(disc, v)
    L.xform(disc, Matrix.Translation((0, face, 0)) @ TO_Y)
    parts.append(disc)
    hy = face - dish * 0.05
    hub = _lathe_y("hubt", [(0, -0.03), (0.115, -0.03), (0.112, 0.016), (0.075, 0.022), (0.068, 0.060), (0.058, 0.095 if dish > 0 else 0.07),
                            (0.030, 0.108 if dish > 0 else 0.08), (0, 0.11 if dish > 0 else 0.082)], 48, M("satin_chrome"))
    L.move(hub, (0, hy, 0))
    parts.append(hub)
    for k in range(8):
        a = 2 * PI * (k + 0.5) / 8
        n = L.hexbolt("lug", 0.0155, 0.026, 0.008, 0.012, M("chrome"), washer=True)
        L.xform(n, TO_Y)
        L.move(n, (0.093 * math.cos(a), hy + 0.014, 0.093 * math.sin(a)))
        parts.append(n)
        s = _lathe_y("stud", [(0, 0), (0.0075, 0), (0.0075, 0.022), (0.004, 0.026), (0, 0.026)], 10, M("zinc"))
        L.move(s, (0.093 * math.cos(a), hy + 0.038, 0.093 * math.sin(a)))
        parts.append(s)
    return L.join(name, parts)


def brake_disc(name, R, thick=0.032):
    parts = []
    for y in (-thick / 2 + 0.0045, thick / 2 - 0.0045):
        d = _lathe_y("face", [(R * 0.50, -0.0045), (R - 0.002, -0.0045), (R, -0.0025), (R, 0.0025), (R - 0.002, 0.0045), (R * 0.50, 0.0045)], 80, M("rotor"), closed=True)
        L.move(d, (0, y, 0))
        parts.append(d)
    for k in range(34):
        a = 2 * PI * k / 34
        v = L.box("vane", (R * 0.42, thick - 0.016, 0.007), (0, 0, 0), M("cast_iron"), 0.0)
        L.move(v, (R * 0.755, 0, 0))
        L.rot(v, "Y", a)
        parts.append(v)
    for k in range(36):
        a = 2 * PI * k / 36
        r = R * (0.66 + 0.13 * (k % 3))
        for s in (-1, 1):
            hole = L.cyl("hole", 0.0062, 0.0012, 10, M("mesh_black"), "Y")
            L.move(hole, (r * math.cos(a), s * (thick / 2 + 0.0002), r * math.sin(a)))
            parts.append(hole)
    hat = _lathe_y("hat", [(0, 0.004), (R * 0.30, 0.004), (R * 0.31, 0.040), (R * 0.46, 0.040), (R * 0.47, 0.0), (R * 0.51, 0.0), (R * 0.50, 0.012),
                           (R * 0.49, 0.052), (R * 0.30, 0.056), (0, 0.056)], 64, M("steel_dark"))
    parts.append(hat)
    return L.join(name, parts)


def caliper(name, R, mat="caliper", ang0=0.35, span=1.15):
    n = 18
    outer = [(R * 1.07 * math.cos(ang0 + span * i / n), R * 1.07 * math.sin(ang0 + span * i / n)) for i in range(n + 1)]
    inner = [(R * 0.63 * math.cos(ang0 + span * i / n), R * 0.63 * math.sin(ang0 + span * i / n)) for i in range(n, -1, -1)]
    body = L.prism("calbody", outer + inner, -0.036, 0.042, M(mat), bev=0.014, seg=3, sharp=40)
    L.xform(body, Matrix.Rotation(PI / 2, 4, "X"))
    parts = [body]
    for f in (0.28, 0.72):
        a = ang0 + span * f
        p = _lathe_y("piston", [(0, 0), (0.030, 0), (0.029, 0.010), (0.022, 0.014), (0, 0.014)], 32, M(mat))
        L.move(p, (R * 0.84 * math.cos(a), 0.034, R * 0.84 * math.sin(a)))
        parts.append(p)
        b = L.hexbolt("calbolt", 0.009, 0.012, 0.005, 0.01, M("zinc"))
        L.xform(b, TO_Y)
        L.move(b, (R * 0.98 * math.cos(a + 0.18), 0.044, R * 0.98 * math.sin(a + 0.18)))
        parts.append(b)
    line = L.sweep("brakeline", [(R * 0.9 * math.cos(ang0), -0.03, R * 0.9 * math.sin(ang0)), (R * 0.7 * math.cos(ang0 - 0.3), -0.07, R * 0.7 * math.sin(ang0 - 0.3)),
                                 (R * 0.35 * math.cos(ang0 - 0.2), -0.11, R * 0.35 * math.sin(ang0 - 0.2))], 0.006, 8, M("steel"))
    parts.append(line)
    return L.join(name, parts)


def wheel_sedan(prefix):
    """Returns dict: spin (tyre+rim), disc, caliper."""
    t = tire(prefix + "_tire", 0.345, 0.246, 0.262)
    r = rim_sport(prefix + "_rim", 0.246, 0.255)
    d = brake_disc(prefix + "_disc", 0.188)
    L.move(d, (0, -0.045, 0))
    c = caliper(prefix + "_caliper", 0.188, "caliper", 2.2 - 0.6, 1.1)
    L.move(c, (0, -0.045, 0))
    return dict(tire=t, rim=r, disc=d, caliper=c)


def wheel_truck(prefix, dish=1.0):
    t = tire(prefix + "_tire", 0.432, 0.262, 0.262, truck=True)
    r = rim_truck(prefix + "_rim", 0.262, 0.255, dish)
    d = brake_disc(prefix + "_disc", 0.200, 0.042)
    L.move(d, (0, -0.10, 0))
    c = caliper(prefix + "_caliper", 0.200, "caliper_dark", 1.6, 1.15)
    L.move(c, (0, -0.10, 0))
    return dict(tire=t, rim=r, disc=d, caliper=c)
