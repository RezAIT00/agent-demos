"""quick look at the near water through the real cameras, without fighters:  -- TAG S10:48,96 S05:27"""
import sys; sys.path[:0] = ['core', 'work/COURT', 'work/SPLASH']
from common import *; import look, near, time
a = args(); tag = a[0]
for it in a[1:]:
    sid, fr = it.split(":"); s = reset(); append_collection("publish/COURT.blend", "COURT"); s = setup_render(w=1920, h=1080, spp=64, bounces=12); s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = (.25, .8, 0, .30)
    class S: id = sid; scene = s
    fl = near.prepare(S); d = json.load(open(P("core", "cams", sid + ".json")))["f"]
    for f in map(int, fr.split(",")):
        q = d[f]; c = camera(q["loc"], (0, 0, 0), q["lens"], q["fstop"], q["focus"]); c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = q["quat"]; s.frame_set(f); look.apply(s, sid); t = time.time(); render(f"stills/COURT/{tag}_{sid}_{f}.png"); print("TIME", sid, f, round(time.time() - t, 1)); bpy.data.objects.remove(c)
