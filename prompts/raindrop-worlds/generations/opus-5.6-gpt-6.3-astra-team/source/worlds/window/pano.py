"""360 degree view from a world's camera: pano.py <world.blend> <frame> <out name> [width] [spp] ; image centre = camera forward"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import ramgate; ramgate.enter(); import look
a = argv(); bl, f, name = a[0], int(a[1]), a[2]; W = int(a[3]) if len(a) > 3 else 4096; spp = int(a[4]) if len(a) > 4 else 48
bpy.ops.wm.open_mainfile(filepath=bl); s = bpy.context.scene; quick(s, 100, spp); s.frame_set(f); c = s.camera; m = c.matrix_world.copy()
for o in s.objects:
    if o.name.startswith("PORTAL_"): o.hide_render = True; o.animation_data_clear()
cd = bpy.data.cameras.new("PANO"); o = bpy.data.objects.new("PANO", cd); s.collection.objects.link(o); o.matrix_world = m.normalized(); s.camera = o; cd.type = "PANO"; cd.panorama_type = "EQUIRECTANGULAR"; cd.clip_start = c.data.clip_start; cd.clip_end = c.data.clip_end
s.render.resolution_x, s.render.resolution_y = W, W//2; im = s.render.image_settings; im.file_format = "OPEN_EXR"; im.color_depth = "16"; im.color_mode = "RGB"; s.render.filepath = os.path.join(HERE, "pano", name+".exr"); t = time.time(); bpy.ops.render.render(write_still=True)
im.file_format = "PNG"; im.color_depth = "8"; bpy.data.images["Render Result"].save_render(os.path.join(HERE, "pano", name+".png")); print("FRAME pano", name, "%.1fs" % (time.time()-t))
