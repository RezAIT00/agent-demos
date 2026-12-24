"""set + backdrop only through real cameras:  -- TAG S09:1,40,84 S01:108"""
import sys; sys.path[:0] = ['core', 'work/COURT']
from common import *; import look, time
a = args(); tag = a[0]; s = reset(); append_collection("publish/COURT.blend", "COURT"); append_collection("publish/BACKDROP.blend", "BACKDROP"); s = setup_render(w=960, h=540, spp=32)
for it in a[1:]:
    sid, fr = it.split(":"); d = json.load(open(P("core", "cams", sid + ".json")))["f"]; s.frame_start, s.frame_end = 1, len(d) - 2
    for f in map(int, fr.split(",")):
        q = d[f]; c = camera(q["loc"], (0, 0, 0), q["lens"], q["fstop"], q["focus"]); c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = q["quat"]; s.frame_set(f); look.apply(s, sid, over={"orbit": False}); t = time.time(); render(f"stills/COURT/{tag}_{sid}_{f}.png"); print("TIME", sid, f, round(time.time() - t, 1)); bpy.data.objects.remove(c)
