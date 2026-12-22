"""Scene brightness along the eye path.  python tools/q.py gpu -- blender -b -Y --factory-startup --python work/LIGHT/measure.py -- PART OF [--with AREA=file]
Renders tiny linear stills at separated frames (stills/LIGHT/lum/fNNNN.exr) and 1.2 degree close-ups of the sun's place in the sky (sNNNN.exr) for its visibility. lum.py turns them into core/luminance.json."""
import sys, os, math, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "core"))
import bpy, assemble as A, settings
from mathutils import Vector
av = A.av; k, n = int(av[0]), int(av[1]); sc, cam = A.build(); settings.gpu(sc); settings.apply(sc, "draft", 96); settings.exr(sc); out = os.path.join(A.ROOT, "stills/LIGHT/lum"); os.makedirs(out, exist_ok=True)
sd = Vector(json.load(open(os.path.join(A.ROOT, "work/LIGHT/light.json")))["sun_dir"]); W = sorted(set(list(range(1, 300, 45)) + list(range(300, 520, 14)) + list(range(520, 1500, 45)) + list(range(1500, 1650, 14)) + list(range(1650, 1801, 38))))
S = sorted(set([f for f in W if f > 290 and f < 1660] + list(range(480, 540, 6)) + list(range(630, 1100, 6)))); r = sc.render; e = sc.camera
def show(on):
    for o in bpy.data.objects:
        if o.name.startswith("LIGHT_") and o.type == "MESH": o.hide_render = not on
show(False)
r.resolution_percentage = 100; r.resolution_x, r.resolution_y = 240, 135; sc.cycles.adaptive_threshold = .1
for f in W[k::n]: sc.frame_set(f); r.filepath = os.path.join(out, f"f{f:04d}.exr"); bpy.ops.render.render(write_still=True); print("LUM", f, flush=True)
if "--charts" in av:      # the LIGHT file passed with --with must be work/LIGHT/chart.blend; charts are hidden for the measurements above and below
    import mathutils; show(True); q = os.path.join(A.ROOT, "stills/LIGHT/chart"); os.makedirs(q, exist_ok=True); st = json.load(open(os.path.join(A.ROOT, "work/LIGHT/settings.json")))["charts"]; sc.frame_set(800); keep = (r.resolution_x, r.resolution_y); r.resolution_x, r.resolution_y = 768, 432; sc.cycles.samples = 128; sc.cycles.adaptive_threshold = .03
    import ground
    for nm, (x, y, z, h) in st.items():
        z += ground.z(x, y) if y > 3.6 else 0; a = math.radians(h); A.free_cam(sc, (x - math.sin(a) * 1.75, y + math.cos(a) * 1.75, z + .5, h + 180, -15, 48)); r.filepath = os.path.join(q, nm + ".exr"); bpy.ops.render.render(write_still=True); print("CHART", nm, flush=True)
    show(False)
e.animation_data_clear(); e.data.animation_data_clear(); e.data.dof.use_dof = False; e.data.angle = math.radians(1.2); e.rotation_quaternion = sd.to_track_quat("-Z", "Y"); r.resolution_x = r.resolution_y = 24; sc.cycles.samples = 16; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; r.use_motion_blur = False
for f in S[k::n]: e.location = cam[f - 1][:3]; sc.frame_set(f); r.filepath = os.path.join(out, f"s{f:04d}.exr"); bpy.ops.render.render(write_still=True); print("SUN", f, flush=True)
sys.stdout.flush(); os._exit(0)
