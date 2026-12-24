"""Renders one picture of a file of this folder, in the way the film was rendered. Blender 5.2, no window needed:

    blender -b SH050.blend -P render_one.py -- 1130            picture 1130 at full size, to pictures/SH050_1130.png
    blender -b SH050.blend -P render_one.py -- 1130 25         the same at 25 percent size
    blender -b SH050.blend -P render_one.py -- 1130 25 D:/out  into another folder
"""
import sys
from pathlib import Path

import bpy

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
scene = bpy.context.scene
frame = int(args[0]) if args else scene.frame_current
scene.render.resolution_percentage = int(args[1]) if len(args) > 1 else 100
if len(args) > 2:
    scene.render.filepath = str(Path(args[2]) / f"{Path(bpy.data.filepath).stem}_####")

prefs = bpy.context.preferences.addons["cycles"].preferences         # a fresh Blender renders on the processor until a card is chosen
for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
    except TypeError:                                                # not on this computer
        continue
    if any(d.type == kind for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == kind
        print("rendering with", kind)
        break
else:
    scene.cycles.device, scene.cycles.denoising_use_gpu = "CPU", False
    print("no graphics card found, rendering on the processor: this takes minutes")

scene.frame_set(frame)                                               # first the frame: Blender reads the exposure time once, at the start of a render
scene.frame_start = scene.frame_end = frame
bpy.ops.render.render(animation=True)
