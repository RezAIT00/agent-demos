"""The one place for final render settings (ASM). render/final.json: base + per shot. Shutter, film exposure, focus and lights stay as the shot saved them."""
import bpy, os, json
def table(sid, extra=None):
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "final.json"), encoding="utf-8")); return {**d["base"], **d.get(sid, {}), **(extra or {})}
def apply(s, t):
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.render.engine = 'CYCLES'; c = s.cycles; r = s.render; c.device = 'GPU'; c.use_adaptive_sampling = True; c.use_light_tree = True; c.use_denoising = True; c.caustics_reflective = c.caustics_refractive = False
    c.use_animated_seed = True; c.seed = 11; r.use_persistent_data = True; r.use_motion_blur = True; r.motion_blur_position = 'CENTER'; r.use_simplify = False; r.use_border = False; r.use_compositing = False; r.use_sequencer = False
    r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, int(t.get("percent", 100)); vl = s.view_layers[0]; vl.use_pass_z = vl.use_pass_mist = True; vl.material_override = None
    for k, v in t.items():
        if k in ("percent", "haze") or k.startswith("_"): continue
        setattr(c if hasattr(c, k) else r, k, v)
    for o in s.objects:
        if o.name.startswith("LOOK_Haze") and "haze" in t: o.hide_render = not t["haze"]
    im = r.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'ZIP'
