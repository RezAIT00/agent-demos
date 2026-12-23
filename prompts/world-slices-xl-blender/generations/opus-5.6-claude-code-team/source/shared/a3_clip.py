"""Low-res preview of a country's own flight. python tools/ws.py gpu --max 470 -- blender -b countries/is/is.blend --python shared/a3_clip.py -- 451 600 [step=2] [res=640x360] [spp=12] [exp=.4]
-> countries/<cc>/stills/clip/####.jpg, frames that are already newer than the .blend are skipped, so a run that was cut short can go on; then ffmpeg makes <cc>_path.mp4"""
import sys, os, time, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import bpy, wscommon as ws
a = sys.argv[sys.argv.index("--") + 1:]; kw = dict(s.split("=") for s in a if "=" in s); f0, f1 = (int(s) for s in a if "=" not in s); st = int(kw.get("step", 2)); cc = os.path.basename(bpy.data.filepath)[:2]; sc = bpy.context.scene
ws.low_priority(); ws.gpu(sc, int(kw.get("spp", 12)), tuple(int(v) for v in kw.get("res", "640x360").split("x"))); sn = json.load(open(os.path.join(ws.ROOT, "countries", cc, "handoff.json"), encoding="utf-8"))["sun"]; ws.look(sc, az=float(sn["az"]), el=float(sn["el"]), exposure=float(kw.get("exp", .4)))
for c in bpy.data.collections:
    if not c.library and c.name == cc + "_FAR": c.hide_render = True
sc.render.use_motion_blur = False; sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 92; sc.camera = bpy.data.objects[cc + "_cam"]; out = os.path.join(ws.ROOT, "countries", cc, "stills", "clip"); os.makedirs(out, exist_ok=True); t0 = time.time(); n = 0; born = os.path.getmtime(bpy.data.filepath)
for f in range(f0, f1 + 1, st):
    p = os.path.join(out, f"{f:04d}.jpg")
    if os.path.exists(p) and os.path.getmtime(p) > born: continue
    if time.time() - t0 > float(kw.get("max", 420)): print("CLIP stopped before", f); break
    sc.frame_set(f); sc.render.filepath = p; bpy.ops.render.render(write_still=True); n += 1
print(f"CLIP {cc} {n} frames in {time.time() - t0:.0f}s", flush=True)
