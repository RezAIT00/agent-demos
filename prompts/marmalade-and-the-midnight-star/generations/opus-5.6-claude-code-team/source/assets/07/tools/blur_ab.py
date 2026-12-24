"""Does it show that far effects are no longer motion-blurred themselves?  python tools/bl.py --gpu --bg assets/07/tools/blur_ab.py -- SH010 300
Renders one frame at full size with the final preset twice: as it is, and with motion blur on every effect. Writes build/07/ab_<shot>_<frame>_{now,all}.png and prints the times."""
import sys
import time

import bpy

from core import render

sid, f = sys.argv[1], int(sys.argv[2])
root = str(render.__file__).replace("\\", "/").rsplit("/core/", 1)[0]
bpy.ops.wm.open_mainfile(filepath=f"{root}/build/shots/{sid}.blend", load_ui=False)
s = bpy.context.scene
render.setup(s, "final")
s.cycles.use_animated_seed = False                                # the same noise in both
s.render.use_persistent_data = False                              # a kept scene does not notice that the switch was turned
s.render.image_settings.file_format = "PNG"
s.frame_set(f)
fx = [o for o in s.objects if o.name.startswith("FX_") and not o.cycles.use_motion_blur and not o.hide_render]
print("[film] not blurred themselves:", ", ".join(o.name for o in fx))
for tag, on in (("now", False), ("all", True)):
    for o in fx:
        o.cycles.use_motion_blur = on
        o.update_tag()
    s.frame_set(f)
    t = time.time()
    s.render.filepath = f"{root}/build/07/ab_{sid}_{f}_{tag}.png"
    bpy.ops.render.render(write_still=True)
    print(f"[film] {sid} f{f} {tag}: {time.time() - t:.1f} s")
