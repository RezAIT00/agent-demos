"""Fast EEVEE preview. ws.py gpu -- blender -b flight/work/blockout.blend --python flight/preview.py -- flight=flight/flight.json out=flight/work/pv start=1 end=1800 step=1 res=640x360 part=0/2"""
import bpy, sys, os, json, math, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib"))
import wscommon as ws
from mathutils import Matrix, Quaternion, Vector
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); ws.low_priority(); sc = bpy.context.scene
FL = json.load(open(os.path.join(ROOT, a.get("flight", "flight/flight.json")))); out = os.path.join(ROOT, a["out"]); os.makedirs(out, exist_ok=True)
fr = [int(x) for x in a["frames"].split(",")] if a.get("frames") else list(range(int(a.get("start", 1)), int(a.get("end", 1800)) + 1, int(a.get("step", 1)))); i, n = map(int, a.get("part", "0/1").split("/")); fr = fr[i * len(fr) // n:(i + 1) * len(fr) // n]
w, h = map(int, a.get("res", "640x360").split("x")); r = sc.render; r.engine = "BLENDER_EEVEE"; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; sc.eevee.taa_render_samples = int(a.get("spp", 8)); r.image_settings.file_format = "JPEG"; r.image_settings.quality = 90
r.use_motion_blur = False; cam, sun, core, lgt = (bpy.data.objects[k] for k in ("FLY", "WS_SUN", "CORE", "CORE_L")); cam.data.clip_end = 60000; cam.data.clip_start = 1.; sc.camera = cam
rig = {c: bpy.data.objects["RIG_" + c] for c in ws.CODES}; bg = next(x for x in sc.world.node_tree.nodes if x.type == "BACKGROUND"); sky = next(x for x in sc.world.node_tree.nodes if x.type == "TEX_SKY"); bg.inputs[1].default_value = .10; t0 = time.time()
sun.data.use_shadow = True
def pose(d):
    for k, c in enumerate(ws.CODES): rig[c].matrix_world = ws.wedge_matrix(c, d["gap"], math.radians(d["folds"][k]), d["lift"])
    x = d["cam"]; cam.location = x[:3]; cam.rotation_quaternion = Quaternion(x[3:7]); cam.data.lens = x[7]; core.location = d["core_pos"]; core.scale = (d["core_scale"],) * 3; lgt.data.energy = 5e7 * d["core_power"]
    A, e = math.radians(d["sun_az"]), math.radians(d["sun_el"]); v = Vector((math.sin(A) * math.cos(e), math.cos(A) * math.cos(e), math.sin(e))); sun.rotation_quaternion = v.to_track_quat("Z", "Y"); sun.data.energy = d["sun"]; sc.view_settings.exposure = d["exposure"] + 6 * d["white"] ** 2
for f in fr:
    p = os.path.join(out, f"{f:04d}.jpg")
    pose(FL[f - 1]); r.filepath = p; bpy.ops.render.render(write_still=True)
print("PREVIEW", len(fr), "frames", round(time.time() - t0, 1), "s", flush=True)
