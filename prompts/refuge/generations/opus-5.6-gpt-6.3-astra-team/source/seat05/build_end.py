"""builds out/light_end.blend from wip/light.py, never touches light.blend"""
import sys, os
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05/wip"]
import bpy, refuge_common as rc, light
s = rc.reset(); light.build_light(s); light.grade(s, haze=False); out = r"{{FOLDER}}/seat05/out/light_end"
bpy.ops.wm.save_as_mainfile(filepath=out + "_tmp.blend", compress=True); os.replace(out + "_tmp.blend", out + ".blend"); print("S5 saved light_end.blend from", light.__file__)
