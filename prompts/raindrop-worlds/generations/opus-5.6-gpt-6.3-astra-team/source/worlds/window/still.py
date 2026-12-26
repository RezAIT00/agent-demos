"""square 1024 stills from the other worlds for the drops: still.py world:frame,frame world:frame ...  -> stills/<world>_<frame>.exr"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import ramgate; ramgate.enter(); import look
for job in argv():
    w, fs = job.split(":"); w, _, b = w.partition("@"); bl = os.path.join(ROOT, "worlds", w, (b or w)+".blend"); t = time.time()
    try: bpy.ops.wm.open_mainfile(filepath=bl)
    except Exception as e: print("ERROR", w, e); continue
    s = bpy.context.scene; quick(s, 100, 40); s.render.resolution_x = s.render.resolution_y = 1536; im = s.render.image_settings
    for f in parse(fs):
        s.frame_set(f); im.file_format = "OPEN_EXR"; im.color_depth = "16"; im.color_mode = "RGB"; s.render.filepath = os.path.join(HERE, "stills", "%s_%d.exr" % (w, f)); bpy.ops.render.render(write_still=True)
        im.file_format = "PNG"; im.color_depth = "8"; s.view_settings.exposure = look.exposure(w, f); bpy.data.images["Render Result"].save_render(os.path.join(HERE, "stills", "%s_%d.png" % (w, f)))
    print("FRAME stills", w, fs, "%.0fs" % (time.time()-t), flush=True)
