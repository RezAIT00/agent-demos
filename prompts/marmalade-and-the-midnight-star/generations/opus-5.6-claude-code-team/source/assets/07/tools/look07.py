"""07's quick look at props from any side. Inside Blender (gpu job):
    python tools/bl.py --gpu assets/07/tools/look07.py -- out.png WxH samples '{"load": [["PRP_x", "mid", [x,y,z], yaw]], "set": {"PRP_x.prop": v}, "shots": [[eye], [target], lens], ..., "frame": 1, "back": "sky"}'
Several cameras give a strip out_0.png, out_1.png ..."""
import json
import math
import sys

import bpy
from pathlib import Path

from mathutils import Vector

from core import assets, render

ROOT = Path(__file__).resolve().parents[3]
out, size, samples, spec = sys.argv[1], sys.argv[2], int(sys.argv[3]), json.loads(open(sys.argv[4], encoding="utf-8").read())
out = Path(out) if Path(out).is_absolute() else ROOT / out            # Blender reads a bare relative path from the drive root
if ROOT not in out.resolve().parents:
    raise SystemExit(f"{out} is outside the film folder")
out = str(out)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=samples)
sc.render.resolution_x, sc.render.resolution_y = (int(v) for v in size.split("x"))
if spec.get("sky", True):
    assets.load("ENV_sky", "mid", sc.collection)
for aid, q, loc, yaw in spec["load"]:
    ld = assets.load(aid, q, sc.collection)
    ld.root.location, ld.root.rotation_euler = loc, (0, 0, math.radians(yaw))
    print(f"[film] {aid}: {ld.source}")
for k, v in spec.get("set", {}).items():
    n, p = k.rsplit(".", 1)
    o = bpy.data.objects.get(f"CTRL_{n}") or bpy.data.objects[n]
    o[p] = float(v)
    o.update_tag()
for i, (e, rgb, rot) in enumerate(spec.get("suns", [[1.2, [0.62, 0.76, 1.0], [50, 0, 150]], [0.5, [1.0, 0.88, 0.74], [55, 0, -25]]])):
    l = bpy.data.lights.new(f"sun{i}", "SUN")
    l.energy, l.color, l.angle = e, rgb, 0.05
    o = bpy.data.objects.new(l.name, l)
    o.rotation_euler = [math.radians(v) for v in rot]
    sc.collection.objects.link(o)
if spec.get("ground"):
    from lib import mat_lib
    me = bpy.data.meshes.new("ground")
    z, s = spec["ground"], 60
    cx, cy = spec["shots"][0][1][:2]
    me.from_pydata([(cx - s, cy - s, z), (cx + s, cy - s, z), (cx + s, cy + s, z), (cx - s, cy + s, z)], [], [(0, 1, 2, 3)])
    me.materials.append(mat_lib.get("snow_ground"))
    sc.collection.objects.link(bpy.data.objects.new("ground", me))
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.clip_start = 0.005
sc.frame_set(spec.get("frame", 1))
for i, (eye, target, lens) in enumerate(spec["shots"]):
    cam.data.lens = lens
    cam.location = eye
    cam.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = out.replace(".png", f"_{i}.png")
    bpy.ops.render.render(write_still=True)
