"""Inside Blender: arm reach, squat and head turn on Marmalade's rig, measured and shown in one picture. argv: out.png"""
import math
import sys

import bpy
from mathutils import Vector

from core import anim, assets, meshkit, render, rig_core

out = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=24)
assets.load("SET_lookdev", "mid", sc.collection)
rigs = []
for i in range(5):
    r = assets.load("CHR_marmalade", "mid", sc.collection).root
    r.name = f"rig{i}"
    r["film_root"] = ""
    for c in list(r.children_recursive):
        c.name = f"{i}_{c.name}"
    bpy.data.collections["CHR_marmalade"].name = f"fig{i}"
    r.location = (1.12 * (i - 2), 0, 0)
    rigs.append(r)
rest, reach, squat, turn, both = rigs
bpy.context.view_layer.update()
ball_mat = meshkit.simple_material("ball", "#E0A020", rough=0.3)


def ball(p):
    kit = meshkit.Kit("ball")
    kit.mats.append(ball_mat)
    kit.ellipsoid("b", p, (0.04,) * 3, 0)
    kit.object(f"ball{len(bpy.data.objects)}", sc.collection)


def at(rig, bone, tail=False):
    e = rig.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return e.matrix_world @ (e.pose.bones[bone].tail if tail else e.pose.bones[bone].head)


bad = []
# reach: his left hand to a point in front of him, high and to the side
goal = Vector((reach.location.x + 0.24, -0.27, 0.80))
anim.ik(reach, "hand.L", 1, 1)
anim.at_world(reach, "ik_hand.L", 1, goal)
ball(goal)
# squat: hips down 9 cm, feet stay
foot0 = {s: at(squat, f"foot.{s}") for s in "LR"}
anim.move_world(squat, "hips", 1, (0, 0.02, -0.09))
anim.pose(squat, 1, {"spine_01": (18, 0, 0), "head": (-14, 0, 0)})
# head turn: eyes and head to a point on his right and up
eye = Vector((turn.location.x - 1.0, -0.9, 1.35))
anim.look(turn, 1, eye, eyes=1.0, head=0.8)
# all together, with a face
anim.move_world(both, "hips", 1, (0.03, 0, -0.06))
anim.ik(both, "hand.R", 1, 1)
anim.at_world(both, "ik_hand.R", 1, (both.location.x - 0.25, -0.24, 0.72))
anim.look(both, 1, (both.location.x - 0.25, -0.30, 0.72), head=0.5)
anim.face(both, 1, smile=0.9, brow_up=0.8)
ball((both.location.x - 0.25, -0.27, 0.78))
sc.frame_set(1)
bpy.context.view_layer.update()

e_reach = (at(reach, "hand.L") - goal).length
if e_reach > 0.01:
    bad.append(f"the hand misses its target by {100 * e_reach:.1f} cm")
foot = max((at(squat, f"foot.{s}") - foot0[s]).length for s in "LR")
if foot > 0.002:
    bad.append(f"feet move {100 * foot:.1f} cm in the squat")
knee = min((at(squat, "thigh.L").y + at(squat, "foot.L").y) / 2 - at(squat, f"shin.{s}").y for s in "LR")
if knee < 0.02:
    bad.append("knees do not bend forward")
elbow = at(reach, "forearm.L")
mid = (at(reach, "upper_arm.L") + at(reach, "hand.L")) / 2
if elbow.y - mid.y < -0.005:
    bad.append("the elbow bends the wrong way")
ev = turn.evaluated_get(bpy.context.evaluated_depsgraph_get())
gaze = (ev.matrix_world.to_3x3() @ (ev.pose.bones["eye.L"].tail - ev.pose.bones["eye.L"].head)).normalized()
off = math.degrees(gaze.angle((eye - at(turn, "eye.L")).normalized()))
if off > 6:
    bad.append(f"the eye looks {off:.0f} degrees past its target")
err, who = rig_core.rest_error(rest)
if err > 0.0005:
    bad.append(f"rest pose is off by {1000 * err:.1f} mm at {who}")
print(f"[film] hand to target {1000 * e_reach:.1f} mm, feet in the squat {1000 * foot:.2f} mm, knees {100 * knee:.0f} cm forward, gaze {off:.1f} degrees off")

for o in bpy.data.objects:
    if o.name.startswith("SET_lookdev") and o.parent is None:
        o.scale = (1.7, 1.7, 1.7)
        for c in o.children_recursive:
            if c.type == "LIGHT":
                c.data.energy *= 2.6
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.resolution_x, sc.render.resolution_y = 2000, 620
cam.data.lens = 60
cam.location = (-3.4, -9.3, 1.5)
cam.rotation_euler = (Vector((0, 0, 0.70)) - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
if bad:
    raise SystemExit("; ".join(bad))
