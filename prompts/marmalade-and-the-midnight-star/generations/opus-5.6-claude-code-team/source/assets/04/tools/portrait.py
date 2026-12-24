"""Portraits by lantern light: a warm key from the left, a blue evening behind. One GPU job for all.
    python tools/bl.py --gpu assets/04/tools/portrait.py -- out.png mid[+] ID:yaw[:zoom[:drop]],ID:yaw ... [size] [samples] [neutral] [star]
Fifth word of a picture: the face, for example ID:20:1.5:0:blink=1/smile=0.35, with gaze=40 (eyes to the side), down=15 and tilt=20 (head) in degrees. "build=ID" builds that one from build/04_next first, in the same job (one turn in the queue instead of two).
mid+ = my trial builds. zoom 1 = head and shoulders, 2 = twice as close. drop = so many head heights lower, for clothes. neutral = white light instead of warm, to judge colours."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

from core import assets, render

out, q, who = sys.argv[1:4]
S = int(sys.argv[4]) if len(sys.argv) > 4 else 640
n = int(sys.argv[5]) if len(sys.argv) > 5 else 48
warm = "neutral" not in sys.argv
star = "star" in sys.argv                                                       # a big gold light behind the head, almost nothing in front: what do ears and hair let through?
mine, q = q.endswith("+"), q.rstrip("+")
for b in [x[6:] for x in sys.argv if x.startswith("build=")][:1]:
    import runpy
    keep, sys.argv = sys.argv, ["_try_one.py", b, q, str(assets.ROOT / "build" / "04_try" / f"{b}__{q}.blend")]
    runpy.run_path(str(assets.ROOT / "assets/04/tools/_try_one.py"))
    sys.argv = keep
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=n)
if "cpu" in sys.argv:                                                           # without --gpu, when the queue for the graphics card is long
    sc.cycles.device = "CPU"
sc.render.resolution_x = sc.render.resolution_y = S
sc.render.resolution_percentage = 100
w = bpy.data.worlds.new("w")
sc.world = w
bg = next(x for x in w.node_tree.nodes if x.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = ((0.05, 0.09, 0.20, 1), 1.0) if warm else ((0.5, 0.52, 0.56, 1), 0.7)
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera, cam.data.lens = cam, 85


def lamp(color, watts, size):
    d = bpy.data.lights.new("L", "AREA")
    d.color, d.energy, d.size = color, watts, size
    o = bpy.data.objects.new("L", d)
    sc.collection.objects.link(o)
    return o


key = lamp((1.0, 0.62, 0.30) if warm else (1, 0.96, 0.92), 1, 1)
rim = lamp((0.35, 0.55, 1.0) if warm else (0.9, 0.95, 1), 1, 1)
real = assets.pick


def pick(aid, quality):
    t = assets.ROOT / "build" / next((x[4:] for x in sys.argv if x.startswith("dir=")), "04_try") / f"{aid}__{quality}.blend"      # dir=04_old: builds from another folder of build/
    return (t, quality) if mine and t.exists() else real(aid, quality)


assets.pick = pick
who = [(x.split(":") + ["1", "0", ""][len(x.split(":")) - 2:])[:5] for x in who.split(",")]
sheet = np.zeros((S, S * len(who), 4), "f")
tmp = str(assets.ROOT / "renders" / "stills" / f"_04_portrait{abs(hash(out)) % 9999}.png")
for i, (aid, yaw, zoom, drop, face) in enumerate(who):
    aid = aid.replace("penguin_a", "penguin_A").replace("penguin_b", "penguin_B").replace("penguin_c", "penguin_C")
    try:
        rig = assets.load(aid, q, sc.collection).root
    except Exception as e:                                                          # one missing build must not lose the whole sheet
        print("[film] NOT SHOWN, left black:", aid, repr(e)[:200])
        continue
    faces = dict(x.split("=") for x in face.split("/") if x)
    for names, axis, word in ((("eye.L", "eye.R"), "Z", "gaze"), (("eye.L", "eye.R"), "X", "down"), (("head",), "Y", "tilt")):          # degrees; always test lids with these: a head that looks straight ahead hides what a turned eye does
        if word in faces:
            for n_ in names:
                pb, R = rig.pose.bones[n_], Matrix.Rotation(math.radians(float(faces[word])), 3, axis)
                for con in pb.constraints:                                     # the eyes follow look_target and would undo the turn
                    con.mute = True
                B = pb.bone.matrix_local.to_3x3()
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = (B.inverted() @ R @ B).to_quaternion() @ pb.rotation_quaternion
    for o in rig.children_recursive:
        if o.type == "MESH" and o.data.shape_keys:
            for k, v in [x.split("=") for x in face.split("/") if x]:
                for n_ in (k, f"{k}.L", f"{k}.R"):
                    if n_ in o.data.shape_keys.key_blocks:
                        for m_ in (n_, "lid_" + n_) if float(v) < 0 else ():       # 10's joy and sorrow lift the lids with a little negative brow_down
                            if m_ in o.data.shape_keys.key_blocks:
                                o.data.shape_keys.key_blocks[m_].slider_min = -1
                        o.data.shape_keys.key_blocks[n_].value = float(v)
    b = rig.data.bones["head"]
    k = (b.tail_local - b.head_local).length
    at, wide = (b.head_local + b.tail_local) / 2 + Vector((0, 0, (0.10 - float(drop)) * k)), 2.3 * k / float(zoom)
    y = math.radians(float(yaw))
    v = Vector((math.sin(y), -math.cos(y), 0.10)).normalized()
    cam.location, cam.rotation_euler = at + v * wide * 85 / 36, (-v).to_track_quat("-Z", "Y").to_euler()
    side = Vector((math.cos(y), math.sin(y), 0))
    for o, d, e in ((key, v * 2.2 - side * 1.9 + Vector((0, 0, 1.3)), 95 if warm else 70), (rim, -v * 2.4 + side * 1.8 + Vector((0, 0, 1.6)), 90 if warm else 50)):
        o.location, o.rotation_euler = at + d * k * 1.4, (-d).to_track_quat("-Z", "Y").to_euler()
        o.data.energy, o.data.size = e * k * k * 1.6, 1.1 * k
    if star:
        key.data.energy *= 0.10
        rim.data.color, rim.data.energy = (1.0, 0.72, 0.34), rim.data.energy * 3.0
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(tmp)
    px = np.empty(S * S * 4, "f")
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    sheet[:, i * S:(i + 1) * S] = px.reshape(S, S, 4)
    for o in [rig, *rig.children_recursive]:
        bpy.data.objects.remove(o)
im = bpy.data.images.new("o", sheet.shape[1], sheet.shape[0])
im.pixels.foreach_set(sheet.ravel())
im.filepath_raw, im.file_format = str((assets.ROOT / out).resolve()), "PNG"
im.save()
Path(tmp).unlink()
print("[film] ->", im.filepath_raw)
