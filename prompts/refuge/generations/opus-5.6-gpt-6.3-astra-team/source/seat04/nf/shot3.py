import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import time, nest_fine_add
a = sys.argv[sys.argv.index("--") + 1:]; bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/master/master_C2.blend"); s = bpy.context.scene; r = s.render; c = s.cycles
s.render.engine = "CYCLES"; rc.use_gpu(); c.device = "GPU"; c.samples = 48; c.use_adaptive_sampling = True; c.adaptive_threshold = .05; c.adaptive_min_samples = 4; c.use_denoising = True; c.denoiser = "OPTIX"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
r.use_motion_blur = True; r.motion_blur_shutter = .42; r.use_persistent_data = True; r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100; r.use_compositing = False; r.use_sequencer = False
s.camera = bpy.data.objects["CAM_main"]; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = .24, .80, 0, .56
o = nest_fine_add.add(s)
if "dry" in a:
    for f in (529, 530, 572, 620): s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); print("DRY f%d hide_render %s same matrix as NEST %s" % (f, e.hide_render, np.allclose(np.array(e.matrix_world), np.array(bpy.data.objects["NEST"].evaluated_get(dg).matrix_world))))
    sys.exit(0)
for tag, on in (("after", True),):
    if not on: o.animation_data_clear(); o.hide_render = True
    for f in (700, 701, 702): s.frame_set(f); t = time.time(); rc.render_still(s, r"{{FOLDER}}/seat04/nf/%s_%d.png" % (tag, f)); print("RENDER", tag, f, round(time.time() - t, 1))
