"""orthographic side/top views of static scans with a metre grid, to mark joints. blender -b --python side.py -- out.png height target_tris file.glb [skip_name ...]"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
out, H, T, f = sys.argv[sys.argv.index("--")+1:][:4]; H, T = float(H), int(T); bpy.ops.wm.read_factory_settings(use_empty=True); objs, _ = load_model(f); print("OBJ", [(o.name, o.type, len(o.data.vertices)) for o in objs if o.type == "MESH"][:12])
me = world_mesh(objs, "raw"); purge(objs); lo, hi = bounds(me); k = H/(hi[2]-lo[2]); me.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2]))); ob = bpy.data.objects.new("raw", me); bpy.context.scene.collection.objects.link(ob)
n = tris(me)
if n > T: decimate(ob, T/n)
lo, hi = bounds(ob.data); print("BOUNDS", lo.round(2), hi.round(2), tris(ob.data)); sc = bpy.context.scene; ws.gpu(sc, 16, (900, 700)); ws.look(sc, el=50, az=300); L = max(hi-lo)*1.08
for i, (p, r) in enumerate((((50, 0, L*.36), (math.pi/2, 0, math.pi/2)), ((0, 0, 50), (0, 0, math.pi/2)), ((0, -50, L*.36), (math.pi/2, 0, 0)))):
    cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = L; c = bpy.data.objects.new("c", cd); c.location, c.rotation_euler = p, r; sc.collection.objects.link(c); sc.camera = c; sc.render.filepath = out.replace(".png", f"_{i}.png"); bpy.ops.render.render(write_still=True)
print("SCALE", L); bpy.ops.wm.save_as_mainfile(filepath=out.replace(".png", ".blend"), compress=True)
