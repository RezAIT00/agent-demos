r"""my test renderer (until shared\run.py exists): blender -b file.blend --python tools/rt.py -- --frames 961,1000 | --range 961 1260 3  --pct 25 --spp 16 --out dir [--crop x0 y0 x1 y1]"""
import sys, os, time, argparse
if sys.platform == "win32":
    import ctypes; k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter()
import bpy, subprocess
p = argparse.ArgumentParser(); p.add_argument("--frames"); p.add_argument("--range", nargs=3, type=int); p.add_argument("--pct", type=int, default=25); p.add_argument("--spp", type=int, default=16); p.add_argument("--out"); p.add_argument("--ev", type=float, default=.6); p.add_argument("--crop", nargs=4, type=float); p.add_argument("--bounces", type=int, default=8); p.add_argument("--prefix", default="f_"); p.add_argument("--hide", default="")
a = p.parse_args(sys.argv[sys.argv.index("--")+1:]); s = bpy.context.scene; c = bpy.context.preferences.addons["cycles"].preferences; c.compute_device_type = "OPTIX"; c.refresh_devices() if hasattr(c, "refresh_devices") else c.get_devices()
for d in c.devices: d.use = d.type == "OPTIX"
s.render.engine = "CYCLES"; s.cycles.device = "GPU"; print("RENDER DEVICE:", s.cycles.device, [d.name for d in c.devices if d.use], flush=True)
y = s.cycles; y.samples = a.spp; y.use_adaptive_sampling = True; y.adaptive_threshold = .02; y.use_denoising = True; y.denoiser = "OPENIMAGEDENOISE"; y.denoising_prefilter = "ACCURATE"; y.denoising_input_passes = "RGB_ALBEDO_NORMAL"; y.denoising_use_gpu = True
y.max_bounces = a.bounces; y.diffuse_bounces = 2; y.glossy_bounces = 4; y.transmission_bounces = a.bounces; y.transparent_max_bounces = 16; y.volume_bounces = 0; y.caustics_reflective = y.caustics_refractive = False; y.blur_glossy = .5; y.sample_clamp_indirect = 4; y.use_light_tree = True; y.pixel_filter_type = "BLACKMAN_HARRIS"; y.filter_width = 1.1
r = s.render; r.use_persistent_data = True; r.threads_mode = "FIXED"; r.threads = 8; r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1350, a.pct; r.use_motion_blur = False
v = s.view_settings; s.display_settings.display_device = "sRGB"; v.view_transform = "AgX"; v.look = "AgX - Medium High Contrast"; v.exposure = a.ev; r.image_settings.file_format = "PNG"
if a.crop: r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = a.crop
for h in [h for h in a.hide.split(",") if h]:
    for o in s.objects:
        if o.name.startswith(h): o.animation_data_clear(); o.hide_render = True
a.out = os.path.join(r"{{FOLDER}}\worlds\frozenrain", a.out); os.makedirs(a.out, exist_ok=True); fr = [int(x) for x in a.frames.split(",")] if a.frames else range(a.range[0], a.range[1]+1, a.range[2])
for f in fr:
    t = time.time(); s.frame_set(f); t1 = time.time(); r.filepath = os.path.join(a.out, "%s%04d.png" % (a.prefix, f)); bpy.ops.render.render(write_still=True); print("FRAME %d eval %.1fs total %.1fs" % (f, t1-t, time.time()-t), flush=True)
try: print("GPU MEM MB", subprocess.check_output(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader"]).decode().strip())
except Exception: pass
