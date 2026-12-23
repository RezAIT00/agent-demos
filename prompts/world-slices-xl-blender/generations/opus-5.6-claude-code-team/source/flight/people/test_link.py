"""Links the pack the way a country does (inside WEDGE_xx, then instanced and tilted like the assembly) and renders two frames."""
import bpy, sys, os, random, math, time
ROOT = r"{{FOLDER}}"; sys.path[:0] = [ROOT + r"\lib", ROOT + r"\shared"]
import wscommon as ws, people as pp
c = ws.fresh("br"); ws.save("flight/work/plink.blend"); r = random.Random(3); t = time.time()
gz = lambda x, y: .15 * math.sin(x / 3) * math.cos(y / 4)
pts = [(r.uniform(-14, 14), r.uniform(4, 45)) for _ in range(70)]; pts = [(x, y, gz(x, y)) for x, y in pts]; cam = [(0, -3, 3.2), (0, 60, 3.2)]
k = {"br": {"stand": 3, "talk": 2, "wave": 1, "dance": 1}, "in": {"stand": 3, "talk": 2}, "ke": {"stand": 3, "talk": 2, "jump": 2}}
kind = sys.argv[-1]; o = pp.crowd(pts, None, kind, 5, k.get(kind, {"stand": 1, "photo": 1} if "photo" in pp.kinds()[kind] else {"stand": 1}), coll=c["NEAR"], camera=cam)
o += pp.walkers([[(-16, y, 0), (0, y + 3, 0), (16, y, 0)] for y in range(6, 50, 3)], kind, 9, coll=c["NEAR"], camera=cam, at_frame=100, ground=gz, many=2)
print("PEOPLE", [(x.name, len(x.data.vertices)) for x in o], round(time.time() - t, 2))
import numpy as np
n = 80; X = [(-40 + i, j) for i in range(n) for j in range(n)]; me = bpy.data.meshes.new("br_g"); me.from_pydata([(x, y, gz(x, y)) for x, y in X], [], [(i * n + j, i * n + n + j, i * n + n + j + 1, i * n + j + 1) for i in range(n - 1) for j in range(n - 1)]); g = bpy.data.objects.new("br_g", me); c["MAIN"].objects.link(g)
m = bpy.data.materials.new("g"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.35, .28, .18, 1); me.materials.append(m)
root = bpy.data.collections["WEDGE_br"]; bpy.context.scene.collection.children.unlink(root); e = bpy.data.objects.new("RIG", None); e.instance_type = "COLLECTION"; e.instance_collection = root; bpy.context.scene.collection.objects.link(e)
sc = bpy.context.scene; ws.gpu(sc, 48, (1280, 720)); ws.look(sc); sc.camera = ws.camera("C", (0, -3, 3.2), (0, 12, .9), 24)
for f in (100, 106):
    t = time.time(); sc.frame_set(f); t1 = time.time() - t; sc.render.filepath = f"{ROOT}/flight/work/link_{kind}_{f}.png"; bpy.ops.render.render(write_still=True); print("PEOPLE frame", f, "eval", round(t1, 2), "render", round(time.time() - t, 2))
ws.save("flight/work/plink.blend")
