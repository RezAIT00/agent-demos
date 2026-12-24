"""Inside Blender: pictures of one asset on the neutral set (places are shown under the night sky instead). Called by still.py --asset."""
import json
import math
import runpy
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

from core import anim, assets, registry, render, rig_core

aid, quality, views, size, samples, out, controls, posefile, poseframe, standin = sys.argv[1:11]
a = registry.get(aid)
size, out = int(size), Path(out)
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=int(samples))
sc.render.resolution_x = sc.render.resolution_y = size
sc.view_settings.look = "None"
grade = Path(assets.ROOT) / "lib" / "grade.py"
root_col = sc.collection
place = a.kind in ("env", "sky", "set")
stage = assets.load("ENV_sky" if place and aid != "SET_lookdev" else "SET_lookdev", "mid", root_col) if aid not in ("ENV_sky", "SET_lookdev") else None
ld = assets.load(aid, quality, None if a.kind == "lamps" else root_col, force_standin=standin == "1")
print(f"[film] {aid}: {ld.source}")
root = ld.root
if a.kind == "lamps":
    e = bpy.data.objects.new("CTRL_PRP_lamp_01", None)
    e.instance_type, e.instance_collection, e["on"] = "COLLECTION", ld.collection, 1.0
    root_col.objects.link(e)
    root.location, root = (0, 0, 0), e
if not place:
    root.location = (0, 0, 0)
for spec, v in json.loads(controls).items():
    name, prop = spec.rsplit(".", 1)
    ob = bpy.data.objects.get(f"CTRL_{name}") or bpy.data.objects.get(name)
    if ob is None or prop not in ob:
        raise SystemExit(f"--set {spec}: no control CTRL_{name} with a property '{prop}'")
    ob[prop] = float(v)
    ob.update_tag()
if a.is_character and posefile == "-":
    anim.look(root, 1, (0, -4 * a.height, 0.8 * a.height), head=0.0)
if posefile != "-":
    runpy.run_path(posefile)["pose"](root, int(poseframe))
sc.frame_set(int(poseframe))
bpy.context.view_layer.update()


def bounds(col_objects):
    dg = bpy.context.evaluated_depsgraph_get()
    names = {o.name for o in col_objects}
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    n = 0
    for inst in dg.object_instances:
        src = inst.parent.original if inst.is_instance and inst.parent else inst.object.original
        if src.name not in names or inst.object.type not in {"MESH", "CURVE", "CURVES", "FONT", "SURFACE", "META"} or inst.object.hide_render:
            continue
        for c in inst.object.bound_box:
            p = inst.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, p)), Vector(map(max, hi, p))
        n += 1
    if not n:
        raise SystemExit(f"{aid} has nothing visible in it")
    return lo, hi


lo, hi = bounds([root] if a.kind == "lamps" else ld.collection.all_objects)
c, dims = (lo + hi) / 2, hi - lo
big = max(dims)
print(f"[film] {aid}: {dims.x:.3f} x {dims.y:.3f} x {dims.z:.3f} m, lowest point Z = {lo.z:.3f}")
turn = None
if not place:
    turn = bpy.data.objects.new("TURN", None)
    root_col.objects.link(turn)
    s = max(big, 0.02) / 1.35
    if stage:                                                    # the set grows with the subject; light power goes with the square of the distance
        stage.root.scale = (s, s, s)
        stage.root.location = (0, 0, min(lo.z, 0.0) if a.is_character else lo.z)
        for o in stage.collection.all_objects:
            if o.type == "LIGHT":
                o.data.energy *= s * s
    root.parent = turn
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
root_col.objects.link(cam)
sc.camera = cam
cam.data.lens, cam.data.sensor_width = (35 if place else 70), 36
cam.data.clip_start, cam.data.clip_end = max(0.001, big * 0.005), max(100.0, big * 30)
half = math.atan(18 / cam.data.lens)
info = rig_core.info(root) if a.is_character else {}


def shoot(name, i, target, radius, az=0.0, el=6.0):
    """az: how far the subject is turned (props, characters) or the camera goes round (places). 0 = seen from the front."""
    d = radius / math.sin(half) * 1.04
    ang = math.radians(az)
    e = math.radians(el)
    if turn:
        turn.matrix_world = Matrix.Rotation(-ang, 4, "Z")
        t = turn.matrix_world @ Vector(target)
        p = t + Vector((0, -math.cos(e), math.sin(e))) * d
    else:
        t = Vector(target)
        p = t + Vector((math.sin(ang) * math.cos(e), -math.cos(ang) * math.cos(e), math.sin(e))) * d
    cam.matrix_world = Matrix.Translation(p) @ (t - p).to_track_quat("-Z", "Y").to_matrix().to_4x4()
    sc.render.filepath = str(out / f"{i:02d}_{name}.png")
    bpy.ops.render.render(write_still=True)


R = max(0.5 * big * 1.06, 0.5 * math.sqrt(dims.x ** 2 + dims.y ** 2 + dims.z ** 2) * 0.86)
if place:
    R = 0.5 * big * 1.08
    if aid not in ("ENV_sky", "SET_lookdev", "SET_windowsill"):    # moonlight and a weak front light, so that shapes can be judged
        for nm, e, rgb, rot in (("moon", 2.6, (0.62, 0.76, 1.0), (50, 0, 150)), ("front", 0.9, (1.0, 0.88, 0.74), (55, 0, -25))):
            l = bpy.data.lights.new(nm, "SUN")
            l.energy, l.color, l.angle = e, rgb, 0.05
            o = bpy.data.objects.new(nm, l)
            o.rotation_euler = [math.radians(v) for v in rot]
            root_col.objects.link(o)
head = Vector(info["head_centre"]) if "head_centre" in info else None
if a.is_character and head is None:
    head = root.data.bones["head"].head_local.lerp(root.data.bones["head"].tail_local, 0.5)
hr = max(info.get("head_radii", [0.14 * a.height])) if a.is_character else 0
VIEWS = {"front": (0, 6), "34": (35, 8), "side": (90, 6), "back": (180, 6), "34back": (145, 10), "top": (0, 80), "low": (20, -8)}
if views == "faces":
    if not a.is_character:
        raise SystemExit("--faces is for characters")
    from core.rig_core import FACE_KEYS
    both = []
    for k in FACE_KEYS:
        k = k.split(".")[0]
        if k not in both:
            both.append(k)
    sets = [("neutral", {})] + [(k, {k: 1}) for k in both] + [("wink", {"blink.L": 1, "smile": 0.7}), ("smile+blink", {"smile": 1, "blink": 1}), ("grin+squint", {"grin": 1, "squint": 0.7}),
            ("scared", {"wide": 1, "mouth_o": 0.8, "pupil_small": 1, "brow_up": 1}), ("sad", {"brow_sad": 1, "frown": 1, "pupil_big": 1}), ("sneeze", {"squint": 1, "nose_scrunch": 1, "mouth_open": 1})]
    fm = anim.face_meshes(root)
    for i, (name, vals) in enumerate(sets):
        hit = set()
        for o in fm:
            for kb in o.data.shape_keys.key_blocks[1:]:
                v = vals.get(kb.name, vals.get(kb.name.split(".")[0], 0.0))
                kb.value = v
                if v:
                    hit.add(kb.name.split(".")[0])
        miss = {k.split(".")[0] for k in vals} - hit
        shoot(name + (" MISSING" if miss else ""), i, head, hr * 1.55, 12, 2)
else:
    for i, v in enumerate(views.split(",")):
        v = v.strip()
        if v == "face":
            if head is None:
                raise SystemExit("the view 'face' is for characters")
            shoot("face", i, head, hr * 1.5, 20, 3)
        elif v in VIEWS:
            az, el = VIEWS[v]
            shoot(v, i, c, R, az, el if not place else max(el, 14))
        else:
            raise SystemExit(f"unknown view '{v}': {', '.join(VIEWS)}, face")
