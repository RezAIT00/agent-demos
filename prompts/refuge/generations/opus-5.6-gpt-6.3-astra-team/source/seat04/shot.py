"""shot.py frames percent samples tag=x : renders tests/m.blend (own copy of the master) with the film's engine settings"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import time
a = [q for q in sys.argv[sys.argv.index("--") + 1:] if q != "--"]; jobs = a[0].split(","); pc, sm = int(a[1]), int(a[2]); tag = next((q[4:] for q in a if q.startswith("tag=")), "s")
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat04/tests/m.blend"); s = bpy.context.scene
s.render.engine = "CYCLES"; rc.use_gpu(); c = s.cycles; c.device = "GPU"; c.samples = sm; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05; c.use_denoising = True; c.denoiser = "OPTIX"
c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
s.render.use_motion_blur = "nomb" not in a; s.render.motion_blur_shutter = 0.42; s.render.use_persistent_data = True; s.render.resolution_percentage = pc; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
s.camera = bpy.data.objects.get("CAM_main") or s.camera
r = s.render
JF = r'{{FOLDER}}/seat04/tests/jobs.txt'
if __import__('os').path.exists(JF): jobs = open(JF).read().strip().split(',')
if 'dry' in a: print('DRY', jobs, pc, sm, tag, s.camera.name); sys.exit(0)
for j in jobs:
    p = j.split(":"); f = int(p[0]); s.frame_set(f); r.use_border = r.use_crop_to_border = len(p) > 1; r.resolution_percentage = 100 if len(p) > 1 else pc
    if len(p) > 1: r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, p[1].split("/"))
    t = time.time(); rc.render_still(s, r"{{FOLDER}}/seat04/tests/%s_%03d%s.png" % (tag, f, "c" if len(p) > 1 else "")); print("RENDER", j, round(time.time() - t, 1))
