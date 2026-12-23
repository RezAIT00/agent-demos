"""world/env.blend: cloud sea (three nested volumes), sky with real cirrus, light bounced up from the clouds.
python tools/ws.py cpu -- blender -b --factory-startup --python world/env_build.py"""
import sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(os.path.dirname(H), "lib")]
import bpy, numpy as np, wscommon as ws, envlib
ws.fresh(); sc = bpy.context.scene
c = bpy.data.collections.new("WS_ENV"); sc.collection.children.link(c)
for ring in ("near", "mid", "far"):
    v = bpy.data.volumes.new("WS_CLOUD_" + ring); v.filepath = os.path.join(H, "cache", f"clouds_{ring}.vdb")
    v.materials.append(envlib.cloud_material(ring))
    o = bpy.data.objects.new("WS_CLOUD_" + ring, v); c.objects.link(o)
    o.visible_diffuse = o.visible_glossy = False
# towers standing out of the sea and small puffs drifting under and beside the disc
g = np.random.default_rng(21); mt = {k: envlib.cloud_material(k) for k in ("tower", "puff")}; put = []
def volume(kind, k):
    v = bpy.data.volumes.new(f"WS_CLOUD_{kind}{k}"); v.filepath = os.path.join(H, "cache", f"clouds_{kind}{k}.vdb"); v.materials.append(mt[kind]); return v
VT, VP = [volume("tower", k) for k in range(3)], [volume("puff", k) for k in range(3)]
for i in range(11):                                                                       # one per 33 degrees, near and far in turn, never in a ring
    a = math.radians(i * 32.7 + g.uniform(-11, 11)); r = (4300, 7600, 5600, 10500)[i % 4] * g.uniform(.9, 1.12); s = float(np.clip(r / 6200, .75, 1.6) * g.uniform(.8, 1.15)); put.append((VT[int(g.integers(3))], (r * math.sin(a), r * math.cos(a), -930 + 930 * s - 40), s, s * g.uniform(.8, 1.1)))
for i in range(30):
    a, r = g.uniform(0, 6.283), float(np.sqrt(g.uniform(500 ** 2, 2900 ** 2))); s = float(g.uniform(.6, 1.7)); put.append((VP[int(g.integers(3))], (r * math.sin(a), r * math.cos(a), float(g.uniform(-690, -330)) + (0 if r < 1700 else g.uniform(0, 170))), s, s))
for i, (v, l, s, sz) in enumerate(put): o = bpy.data.objects.new(f"WS_CLOUD_X{i}", v); o.location = l; o.scale = (s, s, sz); o.rotation_euler[2] = g.uniform(0, 6.283); c.objects.link(o); o.visible_diffuse = o.visible_glossy = False
# what bounce rays see instead of the volumes: a flat glowing sea, no noise and no cost
me = bpy.data.meshes.new("WS_BOUNCE"); s = 90000
me.from_pydata([(-s, -s, -1000), (s, -s, -1000), (s, s, -1000), (-s, s, -1000)], [], [(0, 1, 2, 3)])
m = bpy.data.materials.new("WS_BOUNCE"); m.use_nodes = True; t = envlib.NT(m.node_tree)
out, em = t.n("OutputMaterial"), t.n("Emission", name="WS_BOUNCE_EM"); em.inputs[0].default_value = (.62, .55, .56, 1); em.inputs[1].default_value = .55
m.cycles.emission_sampling = "NONE"; t.l(em.outputs[0], out.inputs[0]); me.materials.append(m)
o = bpy.data.objects.new("WS_BOUNCE", me); c.objects.link(o)
o.visible_camera = o.visible_shadow = o.visible_transmission = o.visible_volume_scatter = False
w = envlib.build_world(); sc.world = w
im = bpy.data.images.load(os.path.join(H, "cache", "cirrus.png")); im.colorspace_settings.name = "Non-Color"; w.node_tree.nodes["WS_CIRRUS"].image = im
im = bpy.data.images.load(os.path.join(H, "cache", "nightsky.png")); im.colorspace_settings.name = "Non-Color"; w.node_tree.nodes["WS_NIGHTSKY"].image = im
w.cycles.sampling_method, w.cycles.sample_map_resolution = "MANUAL", 512
envlib.set_sky(w, 285, 14, .07)
bpy.ops.wm.save_as_mainfile(filepath=envlib.BLEND, compress=True)
bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True)
print("ENV", os.path.getsize(envlib.BLEND) >> 10, "KB")
