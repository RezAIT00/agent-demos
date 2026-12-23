"""copy of countries/jp/work/foldlook.py by agent 2, for all countries. does the finished country look the same when its slice is turned over? blender -b countries/<cc>/<cc>.blend --python foldlook.py -- cc frame...
Every frame is pictured twice in flat light: slice at rest, and slice turned and moved with camera and sun fixed to it. Any difference comes from things that hang on the world instead of the slice."""
import sys, os, json, math; R = r"{{FOLDER}}"; sys.path[:0] = [R + "/lib"]
import bpy, numpy as np, wscommon as ws
from mathutils import Matrix, Quaternion, Vector, Euler
a = sys.argv[sys.argv.index("--") + 1:]; cc = a[0]; sc = bpy.context.scene; ws.low_priority(); W_, H_ = 800, 450
sc.render.engine = "CYCLES"; c = sc.cycles; c.device = "CPU"; c.samples = 16; c.transparent_max_bounces = 24; c.use_denoising = False; c.use_animated_seed = False; c.seed = 1; sc.render.threads_mode = "FIXED"; sc.render.threads = 6; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W_, H_, 100; sc.view_settings.view_transform = "Standard"; sc.render.image_settings.file_format = "PNG"; sc.render.use_motion_blur = False
w = bpy.data.worlds.new("flat"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.35, .35, .35, 1)
for o in list(sc.objects):
    if o.type == "LIGHT" and o.data.type == "SUN": o.hide_render = True
root = bpy.data.collections["WEDGE_" + cc]
for q in bpy.data.collections:
    if q.name == cc + "_FAR": q.hide_render = True
sc.collection.children.unlink(root); e = bpy.data.objects.new("I_test", None); e.instance_type = "COLLECTION"; e.instance_collection = root; sc.collection.objects.link(e)
cam = bpy.data.objects.new("tc", bpy.data.cameras.new("tc")); cam.data.sensor_width = 36.; cam.data.clip_start = .05; cam.data.clip_end = 20000; sc.collection.objects.link(cam); sc.camera = cam; su = bpy.data.objects.new("ts", bpy.data.lights.new("ts", "SUN")); su.data.energy = 2.6; su.data.angle = .01; sc.collection.objects.link(su)
FL = json.load(open(R + "/flight/flight_scene.json")); FL = FL if isinstance(FL, list) else FL["frames"]; Sm = Euler((math.radians(52), 0, math.radians(70))).to_matrix().to_4x4(); fold = Matrix.Translation((420, -300, 650)) @ Euler((2.3, .6, 1.2)).to_matrix().to_4x4()
for f in (int(v) for v in a[1:]):
    k = FL[f - 1]; g = k["wedges"][("jp", "eg", "is", "br", "us", "in", "au", "ke").index(cc)]; Wm = (Matrix.Translation(g[:3]) @ Quaternion(g[3:7]).to_matrix().to_4x4()).inverted(); Cm = Wm @ Matrix.Translation(k["cam"][:3]) @ Quaternion(k["cam"][3:7]).to_matrix().to_4x4(); cam.data.lens = k["cam"][7]; im = []; sc.frame_set(f)
    for nm, M in (("rest", Matrix()), ("fold", Wm.inverted() if "flight" in os.environ.get("POSE", "") else fold)):
        e.matrix_world = M; cam.matrix_world = M @ Cm; su.matrix_world = M @ Sm; p = f"{R}/countries/{cc}/stills/fl_{nm}.png"; sc.render.filepath = p; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(p); x = np.zeros(len(i.pixels), np.float32); i.pixels.foreach_get(x); im.append(x.reshape(H_, W_, 4)[..., :3]); bpy.data.images.remove(i)
    bl = lambda q: q[:H_ // 5 * 5, :W_ // 5 * 5].reshape(H_ // 5, 5, W_ // 5, 5, 3).mean((1, 3)); d = np.abs(bl(im[0]) - bl(im[1])).max(-1); print(f"FOLDLOOK {cc} f{f}: mean {d.mean():.4f}, blocks over .06: {(d > .06).mean():.4f}", flush=True)
    S = np.ones((H_ * 2, W_ * 2, 4), np.float32); S[H_:, :W_, :3], S[H_:, W_:, :3] = im; S[:H_, :W_, :3] = np.clip(np.kron(d, np.ones((5, 5)))[:H_, :W_, None] * 5, 0, 1); S[:H_, W_:, :3] = .5
    o = bpy.data.images.new("sh", W_ * 2, H_ * 2); o.pixels.foreach_set(S.ravel()); o.filepath_raw = f"{R}/countries/{cc}/stills/fl_{os.environ.get('POSE', 'f')}{f}.png"; o.file_format = "PNG"; o.save(); bpy.data.images.remove(o)
