"""blender -b master.blend --python preview.py -- <outdir> <percent> <samples> <frames: 8,45,... or a:b:step> [+ outdir percent samples frames ...] [blur]
Cycles previews, any number of groups in one launch. Groups with a:b:step are numbered b_0000.. for ffmpeg."""
import bpy, sys, os, time
sys.path.insert(0, r"{{FOLDER}}/common"); import refuge_common as rc
a = sys.argv[sys.argv.index("--") + 1:]
_o = r"{{FOLDER}}/seat01/tests/next_turn.txt"          # newer frame list for a ticket that is already waiting (used once)
if os.path.exists(_o): a = open(_o).read().split("|"); os.remove(_o); print("PREVIEW list replaced:", a)
blur = "blur" in a; a = [x for x in a if x != "blur"]
s = bpy.context.scene; vt, lk = s.view_settings.view_transform, s.view_settings.look
rc.preview_setup(s, samples=16, percent=50); s.view_settings.look = lk if lk != "None" else "AgX - Medium High Contrast"
s.render.use_persistent_data = True; s.render.use_motion_blur = blur; s.render.motion_blur_shutter = 0.42; s.render.image_settings.file_format = "PNG"
s.cycles.use_auto_tile = False; print("view", vt, lk, "exposure", s.view_settings.exposure, "world", s.world and s.world.name)
g = []
for x in a + ["+"]:
    if x != "+": g.append(x); continue
    out, pct, spp, fr = g[0], int(g[1]), int(g[2]), g[3]; seq = ":" in fr; os.makedirs(out, exist_ok=True); g = []
    frames = list(range(*[int(v) + (i == 1) for i, v in enumerate(fr.split(":"))])) if seq else [int(v) for v in fr.split(",")]
    s.render.resolution_percentage = pct; s.cycles.samples = spp
    for i, f in enumerate(frames):
        t = time.time(); s.frame_set(f); s.render.filepath = "%s/%s.png" % (out, "b_%04d" % i if seq else "f%03d" % f); bpy.ops.render.render(write_still=True); print("PREVIEW f%d %.1f s" % (f, time.time() - t), flush=True)
print("PREVIEW DONE", flush=True)
