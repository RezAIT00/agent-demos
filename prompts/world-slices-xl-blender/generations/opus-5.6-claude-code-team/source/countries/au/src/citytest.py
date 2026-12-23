"""blender -b countries/au/assets/city.blend --python citytest.py -- outdir"""
import bpy, math, sys
from mathutils import Vector
s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.threads_mode = "FIXED"; s.render.threads = 6; s.render.resolution_x, s.render.resolution_y = 960, 540; s.view_settings.view_transform = "AgX"
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; n = w.node_tree.nodes["Background"]; n.inputs[0].default_value = (.42, .58, .9, 1); n.inputs[1].default_value = .5
l = bpy.data.lights.new("s", "SUN"); l.energy = 4; l.angle = .01; l.color = (1, .9, .75); o = bpy.data.objects.new("s", l); s.collection.objects.link(o); d = Vector((math.sin(math.radians(300))*math.cos(math.radians(28)), math.cos(math.radians(300))*math.cos(math.radians(28)), math.sin(math.radians(28)))); o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 28; cam.data.clip_end = 5000
for nm, p, q in (("north", (120, 760, 60), (30, 520, 60)), ("roofs", (-90, 640, 230), (45, 505, 90)), ("west", (-230, 520, 80), (20, 510, 60)), ("low", (60, 420, 12), (75, 500, 20))):
    cam.location = p; cam.rotation_euler = (Vector(q)-Vector(p)).to_track_quat("-Z", "Y").to_euler(); s.render.filepath = f"{sys.argv[-1]}/city_{nm}.png"; bpy.ops.render.render(write_still=True); print("SHOT", nm, flush=True)
