"""Assembles each vehicle: a ground 'root' empty, a sprung 'body' empty and four (or six) wheel hubs."""
import math, os
import bpy
from mathutils import Matrix, Vector

from common import *
import lib as L
import sedan as SD
import wheels as WH

PI = math.pi


def _rig(prefix, nose, lane):
    c = L.coll(prefix + "_rig")
    root = L.empty(prefix + "_root", (-nose, lane, 0), c)
    body = L.empty(prefix + "_body", (0, 0, 0), c)
    L.parent(body, root)
    return root, body


def _cab_light(prefix, body, loc, sx, sy, power):
    d = bpy.data.lights.new(prefix + "_cablight", "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = sx, sy
    d.energy = power
    d.color = (1.0, 0.92, 0.82)
    o = bpy.data.objects.new(prefix + "_cablight", d)
    o.location = loc
    o.visible_camera = False
    o.visible_glossy = False
    L.link(o)
    L.parent(o, body)


def _adopt(objs, body):
    for o in objs:
        if o.parent is None:
            L.parent(o, body)


def _wheel(prefix, hubname, parts, pos, side, root, body, radius, group):
    """side +1 = left (outer face +Y), -1 = right."""
    c = L.coll(prefix + "_wheels")
    hub = L.empty("%s_hub_%s" % (prefix, hubname), pos, c)
    hub["veh"] = prefix
    hub["radius"] = radius
    L.parent(hub, root)
    spin = L.empty("%s_spin_%s" % (prefix, hubname), (0, 0, 0), c)
    L.parent(spin, hub)
    R = Matrix.Identity(4) if side > 0 else Matrix.Rotation(PI, 4, "Z")
    out = {}
    for key, o in parts.items():
        L.xform(o, R)
        L.part(o, prefix, group, "wheelpart", {"tire": 14, "rim": 12, "disc": 9, "caliper": 5}[key], deform="none", wheel=hubname, role=key)
        L.parent(o, spin if key != "caliper" else hub)
        out[key] = o
    return hub, spin


def make_sedan(engine=True):
    col = L.coll("sedan")
    L.set_collection(col)
    root, body = _rig("sedan", SEDAN_NOSE, LANE_S)
    b = SD.SedanBuilder()
    b.build()
    if engine and os.path.exists(os.path.join(SCRIPTS, "v8.py")):
        import v8
        v8.V8Builder().build()
    _adopt([o for o in col.objects if o.get("veh") == "sedan"], body)
    _cab_light("sedan", body, (-0.35, 0.0, 1.30), 0.9, 0.7, 4.0)
    for name, x, side in (("fl", SD.AXF, 1), ("fr", SD.AXF, -1), ("rl", SD.AXR, 1), ("rr", SD.AXR, -1)):
        parts = WH.wheel_sedan("sedan_w%s" % name)
        _wheel("sedan", name, parts, (x, side * 0.800, SD.WZ), side, root, body, SD.WZ, "wheel_" + name)
    return root


def make_truck(engine=True):
    import truck as TK
    col = L.coll("truck")
    L.set_collection(col)
    root, body = _rig("truck", TRUCK_NOSE, LANE_T)
    b = TK.TruckBuilder()
    b.build()
    if engine and os.path.exists(os.path.join(SCRIPTS, "diesel.py")):
        import diesel
        diesel.DieselBuilder().build()
    _adopt([o for o in col.objects if o.get("veh") == "truck"], body)
    _cab_light("truck", body, (0.35, 0.0, 1.95), 1.1, 1.2, 6.0)
    for name, x, y, side, dish in (("fl", TK.AXF, 0.935, 1, 1.0), ("fr", TK.AXF, 0.935, -1, 1.0),
                                   ("rlo", TK.AXR, 1.085, 1, -0.9), ("rli", TK.AXR, 0.795, 1, 1.0),
                                   ("rro", TK.AXR, 1.085, -1, -0.9), ("rri", TK.AXR, 0.795, -1, 1.0)):
        parts = WH.wheel_truck("truck_w%s" % name, dish)
        if name in ("rli", "rri", "rlo", "rro"):
            for k in ("disc", "caliper"):
                if name.endswith("o"):
                    d = parts.pop(k)
                    bpy.data.objects.remove(d)
        _wheel("truck", name, parts, (x, side * y, TK.WZ), side, root, body, TK.WZ, "wheel_" + name)
    return root
