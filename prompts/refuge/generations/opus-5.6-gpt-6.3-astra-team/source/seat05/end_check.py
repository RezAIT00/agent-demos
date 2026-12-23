"""renders out of end_master.blend exactly as saved: f720 at 50%, then small motion frames"""
import sys, time
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
import bpy
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat05/tests/m/end_master.blend")
import refuge_common as rc, light
s = bpy.context.scene; r = s.render; rc.preview_setup(s, 24, 50); light.bloom(s); c = s.cycles
c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; r.use_motion_blur = True; r.motion_blur_shutter = 0.42; s.camera = bpy.data.objects["CAM_main"]
t = time.time(); T = r"{{FOLDER}}/seat05/tests/"
for f in (720, 712, 707, 703, 699): s.frame_set(f); rc.render_still(s, T + "e5_%03d.png" % f)
r.resolution_percentage = 25; c.samples = 8; r.use_compositing = False
for f in (693, 694, 700, 701, 702, 704, 706, 709, 716, 720): s.frame_set(f); rc.render_still(s, T + "strip/e5_%03d.png" % f)
print("S5 END", round(time.time() - t, 1))
