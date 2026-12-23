"""scans that are placed as they are: decimated, scaled, 1k textures. blender -b --python prep.py -- name ...  -> countries/ke/assets/p_<name>.blend with collection <name>"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; from animals import shrink_all; from rig import static_model
KE, AU = "countries/ke/downloads/ov/", "countries/au/downloads/ov/"; I = Matrix.Identity(4); rz = lambda d: Matrix.Rotation(math.radians(d), 4, "Z")
T = dict(  # file, height (m), rotation, triangles
 wreck=(AU+"boats/b93140a.glb", 6.5, I, 70000), skull=(KE+"misc/d645e45.glb", .22, I, 60000), skel=(KE+"misc/5f28b52.glb", 1.7, I, 97000), croc=(KE+"misc/49c9823.glb", .55, I, 16000), vulture=(KE+"misc/e08e8cc.glb", .85, I, 14000), vulture2=(KE+"misc/4005811.glb", .85, I, 14000),
 termite=(KE+"misc/1479964.glb", 2.6, I, 16000), roadtrain=(AU+"boats/192518f.glb", 4.0, I, 90000), cockatoo=(AU+"life/18fca4e.glb", .48, I, 12000), hippo=(KE+"big/e324426.glb", 1.5, I, 12000), lion=(KE+"big/84d56e6.glb", 1.05, I, 40000))
if __name__ == "__main__":
    for nm in sys.argv[sys.argv.index("--")+1:]:
        bpy.ops.wm.read_factory_settings(use_empty=True); f, h, M, n = T[nm]; me = static_model(f, h, M, n); c = coll(nm, bpy.context.scene.collection); o = bpy.data.objects.new(nm, me); c.objects.link(o); [shrink_all(m, 2048 if nm in ("skull", "wreck") else 1024) for m in me.materials]
        lo, hi = bounds(me); print("PREP tris", nm, tris(me), "size", (hi-lo).round(2), "mats", [m.name for m in me.materials if m][:6]); ws.save(f"countries/ke/assets/p_{nm}.blend")
        sc = bpy.context.scene; L = max(hi-lo)*1.15
        for i, (p, r) in enumerate((((50, 0, (hi[2])/2), (math.pi/2, 0, math.pi/2)), ((0, 0, 50), (0, 0, math.pi/2)))): cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = L; q = bpy.data.objects.new(f"PC{i}", cd); q.location, q.rotation_euler = p, r; sc.collection.objects.link(q)
        bpy.ops.wm.save_as_mainfile(filepath=P(f"countries/ke/assets/raw/pp_{nm}.blend"), compress=False)
