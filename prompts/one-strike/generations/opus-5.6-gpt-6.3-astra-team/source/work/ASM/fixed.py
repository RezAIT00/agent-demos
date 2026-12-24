import sys, os, time, threading; sys.path.insert(0, "core")
import shot; from common import *
def go(name, S, **k):
    s = S.scene; shot.settings(S, 16, .5); c = s.cycles; c.use_adaptive_sampling = False
    for a, v in k.items(): setattr(c if hasattr(c, a) else s.render, a, v)
    pk = [0]; stop = threading.Event()
    def w():
        while not stop.wait(.05): pk[0] = max(pk[0], shot.commit_now())
    b = shot.commit_now(); th = threading.Thread(target=w); th.start(); t = time.time(); bpy.ops.render.render(); t = time.time() - t; stop.set(); th.join(); st = shot.Stats(); st.sample()
    print(f"FIXED {name:34s} {t:5.1f}s commit before {b:4.1f} peak {pk[0]:4.1f} after {shot.commit_now():4.1f}  VRAM after {st.peak:.1f}", flush=True)
reset(); S = shot.Shot("S09"); S.scene = bpy.context.scene; camera((0, -3, 1), (0, 0, 1)); S.box("b", (-.5, -.5, 0), (.5, .5, 1))
go("empty, no denoise, no blur", S, use_denoising=False, use_motion_blur=False); go("empty, denoise", S, use_motion_blur=False); go("empty, denoise, blur", S)
bpy.ops.wm.open_mainfile(filepath=P("tmp/stress.blend")); S = shot.Shot("S09"); s = S.scene = bpy.context.scene; s.frame_set(40)
go("stress, no blur, no denoise", S, use_denoising=False, use_motion_blur=False); go("stress, no denoise", S, use_denoising=False)
go("stress, no blur", S, use_motion_blur=False); go("stress, all", S)
for o in s.objects:
    if "haze" in o.name.lower(): o.hide_render = True
go("stress, no haze, all", S)
for o in s.objects:
    if o.name.startswith("ST_drop"): o.hide_render = True
go("stress, no haze, no glass drops", S)
