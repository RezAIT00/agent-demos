import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

from core import render

JOBS = json.loads(Path(sys.argv[1]).read_text())
sc = bpy.context.scene
for _o in bpy.data.objects:                                    # Workbench shows every fur in Marmalade's orange: only he keeps it, the others show the colour under their fur
    if _o.type == "CURVES" and _o.name.startswith(("CRD_", "CHR_")) and "marmalade" not in _o.name:
        _o.hide_render = True
render.solid(sc, 100)
FILM = sc.camera
cam = bpy.data.objects.new("LOOK10", bpy.data.cameras.new("LOOK10"))
sc.collection.objects.link(cam)
cam.data.clip_start = 0.02
v3 = lambda s: Vector([float(x) for x in s.split(",")])


def body(rig):
    ev = rig.evaluated_get(bpy.context.evaluated_depsgraph_get())
    if rig.type != "ARMATURE":
        return ev.matrix_world.translation.copy(), Vector((0, -1, 0)), 0.5
    h = rig.get("film_height", 1.0)
    pb = ev.pose.bones
    m = ev.matrix_world
    c = m @ ((pb["hips"].head + pb["head"].head) / 2)
    f = m.to_3x3() @ Vector((0, -1, 0))
    f.z = 0
    return c, f.normalized() if f.length > 1e-3 else Vector((0, -1, 0)), h


for m in list(sc.timeline_markers):
    sc.timeline_markers.remove(m)
for J in JOBS:
    sc.render.resolution_x, sc.render.resolution_y = J["width"], int(J["width"] * J["aspect"])
    cam.data.lens = J["lens"]
    sc.camera = FILM if J["cam"] and not J.get("zoom") else cam
    keep = None
    for f in J["frames"]:
        sc.frame_set(f)
        if J["who"]:
            rig = bpy.data.objects.get(J["who"]) or next(o for o in bpy.data.objects if o.get("film_root") == J["who"])
            if keep is None and J["fixed"]:
                sc.frame_set(J["frames"][len(J["frames"]) // 2])
                keep = body(rig)
                sc.frame_set(f)
            c, d, h = keep or body(rig)
            a = math.radians(J["deg"])
            q = Vector((d.x * math.cos(a) - d.y * math.sin(a), d.x * math.sin(a) + d.y * math.cos(a), 0))
            eye, at = c + q * J["dist"] * h + Vector((0, 0, (J["up"] - 0.55) * h)), c
            if J["at"]:
                at = c + v3(J["at"])
        elif J.get("zoom"):                                                  # the eye of the film camera with a very long lens: exactly what the picture will show of him, only bigger
            rig = bpy.data.objects.get(J["zoom"]) or next(o for o in bpy.data.objects if o.get("film_root") == J["zoom"])
            m, pb, h = rig.matrix_world, rig.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones, rig.get("film_height", 1.0)
            face = m @ pb["head"].tail
            at = face.lerp(m @ pb["hips"].head, J["low"])
            eye = FILM.matrix_world.translation.copy()
            cam.data.lens = 36.0 * (at - eye).length / (J["span"] * h) * (1.0 if J["aspect"] <= 1 else J["aspect"])
            cam.data.sensor_fit = "HORIZONTAL"
        elif J["eye"]:
            eye, at = v3(J["eye"]), v3(J["at"])
        if J.get("zoom") or not J["cam"]:
            cam.location = eye
            cam.rotation_euler = (at - eye).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(Path(J["tmp"]) / f"{J['i']}_{f:04d}.jpg")
        bpy.ops.render.render(write_still=True)
