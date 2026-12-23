"""quick look at the town pieces: blender -b countries/ke/assets/town.blend --python towntest.py -- out"""
import bpy, math, sys
from mathutils import Vector
s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.threads_mode = "FIXED"; s.render.threads = 6; s.render.resolution_x, s.render.resolution_y = 960, 540; s.view_settings.view_transform = "AgX"
at = dict(ke_mosque=(0, 0, 0), ke_shops_a=(60, 0, 0), ke_shops_d=(60, 14, math.pi), ke_yards_a=(110, 0, 0))
for c in list(s.collection.children):
    if c.name not in at: s.collection.children.unlink(c); continue
    x, y, r = at[c.name]
    for o in c.objects: o.location = (x, y, 0); o.rotation_euler = (0, 0, r)
bpy.ops.mesh.primitive_plane_add(size=600); m = bpy.data.materials.new("g"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (.30, .15, .085, 1); bpy.context.object.data.materials.append(m)
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.45, .62, .95, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .7
l = bpy.data.lights.new("s", "SUN"); l.energy = 4; l.angle = .01; l.color = (1, .9, .75); o = bpy.data.objects.new("s", l); s.collection.objects.link(o); o.rotation_euler = (math.radians(52), 0, math.radians(150))
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 32
for nm, p, q in (("mosque", (24, 34, 11), (0, 2, 6.5)), ("mosque2", (3, 22, 3.2), (3, 0, 6)), ("backs", (62, -19, 6.5), (60, 0, 2.6)), ("backs2", (53, -11, 2.6), (62, -1, 2.6)), ("yard", (124, -15, 9), (109, 0, 1))):
    cam.location = p; cam.rotation_euler = (Vector(q)-Vector(p)).to_track_quat("-Z", "Y").to_euler(); s.render.filepath = f"{sys.argv[-1]}/town_{nm}.png"; bpy.ops.render.render(write_still=True); print("SHOT", nm, flush=True)
