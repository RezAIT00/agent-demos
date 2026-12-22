"""Render settings for the film, one place for stills and for the final. ASM owns this file. Every number here was measured, see work/ASM/bench.md."""
import bpy
LOOK = dict(   # light transport: identical for stills and final, so what you see is what the film gets
    use_light_tree=True, caustics_reflective=False, caustics_refractive=False, blur_glossy=1.0,
    max_bounces=10, diffuse_bounces=5, glossy_bounces=4, transmission_bounces=8, transparent_max_bounces=32, volume_bounces=0,
    sample_clamp_direct=0.0, sample_clamp_indirect=10.0, light_sampling_threshold=0.01,
    use_adaptive_sampling=True, use_denoising=True, denoiser="OPENIMAGEDENOISE", denoising_use_gpu=True,
    denoising_input_passes="RGB_ALBEDO_NORMAL", denoising_prefilter="ACCURATE", denoising_quality="HIGH",
    pixel_filter_type="BLACKMAN_HARRIS", filter_width=1.5, use_auto_tile=False)
QUALITY = dict(  # samples, adaptive threshold, adaptive minimum
    draft=(48, .05, 16), still=(128, .02, 32), final=(192, .02, 48))

def gpu(sc):
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.refresh_devices()
    for d in p.devices: d.use = d.type == "OPTIX"
    sc.render.engine = "CYCLES"; sc.cycles.device = "GPU"; print("RENDER DEVICE:", sc.cycles.device, [d.name for d in p.devices if d.use])

def apply(sc, quality="draft", spp=None, blur=True):
    sc.render.engine = "CYCLES"; c = sc.cycles
    for k, v in LOOK.items(): setattr(c, k, v)
    n, th, mn = QUALITY[quality]; c.samples = spp or n; c.adaptive_threshold = th; c.adaptive_min_samples = min(mn, c.samples)
    c.seed = 0; c.use_animated_seed = True
    r = sc.render; r.use_motion_blur = blur; r.motion_blur_shutter = .5; r.motion_blur_position = "CENTER"   # 180 degree shutter, centred on the frame
    r.use_persistent_data = True; r.use_compositing = False; r.use_sequencer = False; r.hair_type = "STRAND"
    sc.cycles_curves.shape = "RIBBONS"; sc.cycles_curves.subdivisions = 2
    r.use_texture_cache = False   # see bench.md

def exr(sc, layers=False):
    """hand-over format agreed with VISION: denoised Combined, scene-linear Rec.709, half float, no exposure or view transform baked in. layers=True adds the noisy image and the denoiser's albedo/normal"""
    i = sc.render.image_settings; vl = sc.view_layers[0]; vl.cycles.denoising_store_passes = layers
    if layers: i.media_type = "MULTI_LAYER_IMAGE"; i.file_format = "OPEN_EXR_MULTILAYER"
    else: i.media_type = "IMAGE"; i.file_format = "OPEN_EXR"
    i.color_mode = "RGB" if not layers else i.color_mode; i.color_depth = "16"; i.exr_codec = "DWAA"; i.quality = 95
    sc.render.film_transparent = False; sc.render.dither_intensity = 0

class Clock:
    """splits a still into scene sync and path tracing, and catches the memory numbers Cycles prints"""
    def __init__(s): s.t0 = s.t1 = None; s.mem = s.last = ""; bpy.app.handlers.render_stats.append(s.stat); bpy.app.handlers.render_pre.append(s.pre)
    def pre(s, *a):
        import time; s.t0 = time.time(); s.t1 = None; s.steps = []
    def stat(s, x, *a):
        import time
        if not isinstance(x, str) or s.t0 is None: return
        k = x.split("|")[-1].strip().split(" ")[0:3]; k = " ".join(k)
        if "Mem" in x: s.mem = x[x.index("Mem"):].split("|")[0].strip()
        if not s.steps or s.steps[-1][1] != k: s.steps.append((round(time.time() - s.t0, 2), k))
        if s.t1 is None and "Sample" in x: s.t1 = time.time()
        s.last = x
    def report(s):
        import time; n = time.time(); a = (s.t1 or n) - s.t0; return dict(sync=round(a, 1), trace=round(n - s.t0 - a, 1), mem=s.mem)
