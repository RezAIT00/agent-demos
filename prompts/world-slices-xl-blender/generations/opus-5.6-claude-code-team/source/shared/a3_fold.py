"""Does the country look the same when its slice is turned over (fold)? Along your own <cc>_cam, on the GPU, two pictures per frame: at rest, and turned and moved together with camera and sun.
python tools/ws.py gpu --max 400 -- blender -b countries/is/is.blend --python shared/a3_fold.py -- 455 535 ...   -> stills/fl_f####.png (rest, turned, difference x5) and one line per frame.  Idea and layout from countries/jp/work/foldlook.py"""
import sys, os, math; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [R + "/lib"]
import bpy, numpy as np, wscommon as ws
from mathutils import Matrix, Euler
W, H = 800, 450; fr = [int(v) for v in sys.argv[sys.argv.index("--") + 1:]]; cc = os.path.basename(bpy.data.filepath)[:2]; sc = bpy.context.scene; ws.low_priority(); ws.gpu(sc, 48, (W, H))
c = sc.cycles; c.use_denoising = False; c.use_animated_seed = False; c.seed = 1; sc.view_settings.view_transform = "Standard"; sc.render.use_motion_blur = False; sc.render.image_settings.file_format = "PNG"
w = bpy.data.worlds.new("flat"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.35, .35, .35, 1)
for o in list(sc.objects):
    if o.type == "LIGHT" and o.data.type == "SUN": o.hide_render = True
root = bpy.data.collections["WEDGE_" + cc]; src = bpy.data.objects[cc + "_cam"]
for q in bpy.data.collections:
    if q.name == cc + "_FAR": q.hide_render = True
sc.collection.children.unlink(root); e = bpy.data.objects.new("I_test", None); e.instance_type = "COLLECTION"; e.instance_collection = root; sc.collection.objects.link(e)
if src.name not in sc.objects: sc.collection.objects.link(src)
cam = bpy.data.objects.new("tc", src.data.copy()); cam.data.animation_data_clear(); cam.data.dof.use_dof = False; sc.collection.objects.link(cam); sc.camera = cam; su = bpy.data.objects.new("ts", bpy.data.lights.new("ts", "SUN")); su.data.energy = 2.6; su.data.angle = .01; sc.collection.objects.link(su)
Sm = Euler((math.radians(52), 0, math.radians(70))).to_matrix().to_4x4(); fold = Matrix.Translation((420, -300, 650)) @ Euler((2.3, .6, 1.2)).to_matrix().to_4x4()
for f in fr:
    sc.frame_set(f); Cm = src.matrix_world.copy(); cam.data.lens = src.data.lens; im = []
    for nm, M in (("rest", Matrix()), ("fold", fold)):
        e.matrix_world = M; cam.matrix_world = M @ Cm; su.matrix_world = M @ Sm; p = f"{R}/countries/{cc}/stills/fl_{nm}.png"; sc.render.filepath = p; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(p); x = np.zeros(len(i.pixels), np.float32); i.pixels.foreach_get(x); im.append(x.reshape(H, W, 4)[..., :3]); bpy.data.images.remove(i)
    bl = lambda q: q[:H // 5 * 5, :W // 5 * 5].reshape(H // 5, 5, W // 5, 5, 3).mean((1, 3)); d = np.abs(bl(im[0]) - bl(im[1])).max(-1); print(f"FOLDLOOK {cc} f{f}: mean {d.mean():.4f}, blocks over .06: {(d > .06).mean():.4f}", flush=True)
    S = np.ones((H * 2, W * 2, 4), np.float32); S[H:, :W, :3], S[H:, W:, :3] = im; S[:H, :W, :3] = np.clip(np.kron(d, np.ones((5, 5)))[:H, :W, None] * 5, 0, 1); S[:H, W:, :3] = .5
    o = bpy.data.images.new("sh", W * 2, H * 2); o.pixels.foreach_set(S.ravel()); o.filepath_raw = f"{R}/countries/{cc}/stills/fl_f{f}.png"; o.file_format = "PNG"; o.save(); bpy.data.images.remove(o)
