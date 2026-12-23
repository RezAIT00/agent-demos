"""Film 2023-2037: the camera is inside the core's glow sphere (WS_CORE_CORONA, radius 103.5 units). Its front and back halves each add half of the glow, inside only the back half is left: the halo loses a third of its light in one step (2022/2023).
The value depends on the line of sight alone, so front half = back half. This renders the sphere by itself (nothing hides it), with the film's camera and shutter, on the processor. Changes nothing in world/.
blender -b --factory-startup -t 6 --python flight/glow_half.py -- frames=2023-2037 [spp=32] [part=0/1]   -> flight/work/glow/half/half_XXXX.exr"""
import bpy, sys, os, json; R = "{{FOLDER}}"; a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); p, q = map(int, a["frames"].split("-")); i0, n = map(int, a.get("part", "0/1").split("/")); F = {e["f"]: e for e in json.load(open(R + "/renders/frames/flight.json"))}
with bpy.data.libraries.load(R + "/world/core.blend", link=False) as (s, d): d.objects = ["WS_CORE_CORONA"]
for o in list(bpy.context.scene.collection.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; c = d.objects[0]; c.parent = None; sc.collection.objects.link(c); m = c.data.materials[0]; T = m.node_tree; w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = 0.
clocks = [x for x in T.nodes if x.label == "TIME" or x.name.startswith("TIME")]; print("clocks", len(clocks), "drivers", [(v.data_path, v.driver.expression) for v in (T.animation_data.drivers if T.animation_data else [])]); T.animation_data_clear(); print("HEAT", T.nodes["HEAT"].outputs[0].default_value, "| own transform", c.location[:], c.scale[:], c.rotation_euler[:])
cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd); sc.collection.objects.link(cam); sc.camera = cam; cam.rotation_mode = "QUATERNION"; cd.sensor_width = 36; cd.clip_start, cd.clip_end = .15, 250000
r = sc.render; r.engine = "CYCLES"; y = sc.cycles; y.device = "CPU"; y.samples = int(a.get("spp", 32)); y.use_denoising = False; y.use_adaptive_sampling = False; y.max_bounces = 0; y.transparent_max_bounces = 8; r.resolution_x, r.resolution_y, r.resolution_percentage = 1920, 1080, 100; r.film_transparent = True; r.use_motion_blur = True; s_ = r.image_settings
if hasattr(s_, "media_type"): s_.media_type = "IMAGE"
s_.file_format = "OPEN_EXR"; s_.color_mode = "RGBA"; s_.color_depth = "32"
for f in range(p, q + 1)[i0::n]:
    e = F[f]; heat = min(1., max(0., (e["core_power"] - 1) / 1.3)); T.nodes["HEAT"].outputs[0].default_value = heat; c.location = e["core_pos"]; c.scale = [e["core_scale"]] * 3; cam.animation_data_clear(); cd.animation_data_clear(); last = None
    for t in clocks: t.outputs[0].default_value = e["scene_frame"] / 30.
    for k in (-1, 0, 1):
        v = F[f + k]["cam"]; z = v[3:7]; z = [-x for x in z] if last and sum(x * y_ for x, y_ in zip(z, last)) < 0 else z; last = z; cam.location = v[:3]; cam.rotation_quaternion = z; cd.lens = v[7]; cam.keyframe_insert("location", frame=10 + k); cam.keyframe_insert("rotation_quaternion", frame=10 + k); cd.keyframe_insert("lens", frame=10 + k)
    r.motion_blur_shutter = max(1e-5, e["shutter"]); y.seed = f; sc.frame_set(10); r.filepath = f"{R}/flight/work/glow/half/half_{f:04d}.exr"; bpy.ops.render.render(write_still=True); print("HALF", f, flush=True)
