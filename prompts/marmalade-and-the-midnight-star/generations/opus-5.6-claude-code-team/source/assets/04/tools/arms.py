"""The arm test, obligatory for every character since 22 Dec: one row for each animal, from the left:
arms hanging from the front; lifted 90 and 150 degrees from the front; both again from the side (three quarters); elbows bent hard from the front, and from the side.
    python tools/bl.py --label arms assets/04/tools/arms.py -- out.png mid[+] ID,ID,... [size] [dir=folder of build/] [fur]
On the processor, without hair unless `fur` is given: it shows the shape of the cloth, not its beauty. The shoulder bones stay still, which is harder than in a real shot."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

from core import assets, render

out, q, ids = sys.argv[1:4]
S = int(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4].isdigit() else 330
mine, q = q.endswith("+"), q.rstrip("+")
sub = next((x[4:] for x in sys.argv if x.startswith("dir=")), "04_try")
POSES = [(0, 0, 0), (90, 0, 0), (150, 0, 0), (90, 0, 65), (150, 0, 65), (70, 110, 0), (60, 125, 50)]       # lift, elbow, camera
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=10)
sc.cycles.device = "CPU"
sc.render.resolution_x = sc.render.resolution_y = S
sc.render.resolution_percentage = 100
w = bpy.data.worlds.new("w")
sc.world = w
bg = next(x for x in w.node_tree.nodes if x.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.62, 0.66, 0.72, 1), 0.55
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera, cam.data.lens = cam, 85
sun = bpy.data.objects.new("S", bpy.data.lights.new("S", "SUN"))
sun.data.energy, sun.data.angle, sun.rotation_euler = 2.6, 0.15, (math.radians(48), 0, math.radians(-38))
sc.collection.objects.link(sun)
ids = [x.replace("penguin_a", "penguin_A") for x in ids.split(",")]
sheet = np.zeros((S * len(ids), S * len(POSES), 4), "f")
tmp = str(assets.ROOT / "renders" / "stills" / f"_04_arms{abs(hash(out)) % 9999}.png")


def turn(rig, name, axis, deg):
    """Turn a bone about an axis of the world, given in the rest pose; a parent's turn comes on top."""
    pb = rig.pose.bones.get(name)
    if pb is None:
        return
    B = pb.bone.matrix_local.to_3x3()
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = (B.inverted() @ Matrix.Rotation(math.radians(deg), 3, axis) @ B).to_quaternion()


for row, aid in enumerate(ids):
    t = assets.ROOT / "build" / sub / f"{aid}__{q}.blend"
    real = assets.pick
    if mine and t.exists():
        assets.pick = lambda a, b: (t, b)
    try:
        rig = assets.load(aid, q, sc.collection).root
    except Exception as e:
        print("[film] NOT SHOWN, left black:", aid, repr(e)[:200])
        continue
    finally:
        assets.pick = real
    for o in rig.children_recursive:
        if o.type in ("CURVES", "CURVE") and "fur" not in sys.argv:
            o.hide_render = True
    for pb in rig.pose.bones:
        for con in pb.constraints:
            con.mute = True
    top = max(b.tail_local.z for b in rig.data.bones if b.name == "head") * 1.12
    for col, (up, bend, yaw) in enumerate(POSES):
        for s, x in (("L", 1), ("R", -1)):
            b, f = rig.data.bones.get(f"upper_arm.{s}"), rig.data.bones.get(f"forearm.{s}")
            if b is None:
                continue
            d = b.tail_local - b.head_local
            now = math.degrees(math.atan2(x * d.x, -d.z))
            turn(rig, b.name, Vector((0, 1, 0)), -x * (up - now) if up else 0)
            if f is not None:
                turn(rig, f.name, (f.tail_local - f.head_local).normalized().cross(Vector((0, -1, 0))).normalized(), bend)
        y = math.radians(yaw)
        v = Vector((math.sin(y), -math.cos(y), 0.12)).normalized()
        wide = top * 1.55
        cam.location, cam.rotation_euler = Vector((0, 0, top * 0.56)) + v * wide * 85 / 36, (-v).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(tmp)
        px = np.empty(S * S * 4, "f")
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        r = len(ids) - 1 - row
        sheet[r * S:(r + 1) * S, col * S:(col + 1) * S] = px.reshape(S, S, 4)
    for o in [rig, *rig.children_recursive]:
        bpy.data.objects.remove(o)
im = bpy.data.images.new("o", sheet.shape[1], sheet.shape[0])
im.pixels.foreach_set(sheet.ravel())
im.filepath_raw, im.file_format = str((assets.ROOT / out).resolve()), "PNG"
im.save()
Path(tmp).unlink()
print("[film] ->", im.filepath_raw)
