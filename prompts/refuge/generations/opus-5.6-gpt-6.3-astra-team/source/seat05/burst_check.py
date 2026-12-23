"""master_C as it is on disk (opened, never saved): does bird B's shadow on the nest stay steady while its linked burst lights are on?"""
import sys, time
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
import bpy
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/master/master_C.blend")
import refuge_common as rc
s = bpy.context.scene; r = s.render; rc.preview_setup(s, 8, 25); r.use_compositing = False; c = s.cycles
c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; r.use_motion_blur = True; r.motion_blur_shutter = 0.42; s.camera = bpy.data.objects["CAM_main"]; t = time.time()
for f in list(range(563, 582)) + [586, 589]: s.frame_set(f); rc.render_still(s, r"{{FOLDER}}/seat05/tests/strip/mc_%03d.png" % f)
print("S5 END", round(time.time() - t, 1))
