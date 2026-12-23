"""Flat colour map of a country seen from straight above (no light). ws.py gpu -- blender -b countries/jp/jp.blend --python flight/bake_top.py -- cc=jp -> flight/work/proxy/jp_top.png, 1 px = 1 m, x -520..520, y 40..1240"""
import bpy, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib")); import wscommon as ws
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); cc = a["cc"]; sc = bpy.context.scene; near = bpy.data.collections.get(cc + "_NEAR")
def off(lc):
    if near and lc.collection == near: lc.exclude = True
    for c in lc.children: off(c)
vl = sc.view_layers[0]; off(vl.layer_collection); sc.frame_set(1500); ws.gpu(sc, 8, (1040, 1200), .1)
cd = bpy.data.cameras.new("TOP"); cd.type = "ORTHO"; cd.ortho_scale = 1200; cd.clip_end = 3000; c = bpy.data.objects.new("TOP", cd); sc.collection.objects.link(c); c.location = (0, 640, 1500); sc.camera = c
sc.render.use_motion_blur = False; sc.render.use_compositing = False; sc.render.use_sequencer = False; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.cycles.transparent_max_bounces = 8
m = bpy.data.materials
vl.use_pass_diffuse_color = True; sc.render.image_settings.media_type = "MULTI_LAYER_IMAGE"; sc.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"; sc.render.image_settings.color_depth = "16"
sc.render.filepath = os.path.join(ROOT, "flight/work/proxy", cc + "_top.exr"); bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(sc.render.filepath) if False else None; print("TOP", cc, flush=True)
