"""shared bits of window's scripts: low priority, gpu, quick test settings"""
import os, sys, time
if sys.platform == "win32":
    import ctypes; k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "shared")]
import bpy
def argv(): return sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
def gpu(s):
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.refresh_devices() if hasattr(p, "refresh_devices") else p.get_devices()
    for d in p.devices: d.use = d.type == "OPTIX"
    s.render.engine = "CYCLES"; s.cycles.device = "GPU"; print("RENDER DEVICE:", s.cycles.device, [d.name for d in p.devices if d.use], flush=True)
def quick(s, pct=40, spp=24, ev=0.):
    gpu(s); r = s.render; c = s.cycles; r.resolution_x, r.resolution_y = 1080, 1350; r.resolution_percentage = pct; r.fps = 30; r.threads_mode = "FIXED"; r.threads = 8
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_use_gpu = True
    c.max_bounces = 12; c.transmission_bounces = 10; c.glossy_bounces = 5; c.transparent_max_bounces = 16; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.blur_glossy = 0
    c.pixel_filter_type = "BLACKMAN_HARRIS"; c.filter_width = 1.1; r.use_persistent_data = True; r.use_motion_blur = False
    v = s.view_settings; v.view_transform = "AgX"; v.look = "AgX - Medium High Contrast"; v.exposure = ev; r.image_settings.file_format = "PNG"
def frames(s, fs, out, tag="f"):
    os.makedirs(out, exist_ok=True)
    for f in fs:
        t = time.time(); s.frame_set(f); s.render.filepath = os.path.join(out, "%s_%04d.png" % (tag, f)); bpy.ops.render.render(write_still=True); print("FRAME", f, "%.1fs" % (time.time()-t), flush=True)
def parse(a):
    r = []
    for p in a.split(","):
        q = p.split("-"); r += [int(p)] if len(q) == 1 else list(range(int(q[0]), int(q[1].split("x")[0])+1, int(q[1].split("x")[1]) if "x" in q[1] else 1))
    return r
