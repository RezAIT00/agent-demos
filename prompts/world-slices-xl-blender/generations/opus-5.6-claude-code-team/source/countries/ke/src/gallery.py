"""lays the collections of module files out on a floor for a look. blender -b --python gallery.py -- out.blend cols pitch file:name,name,... file:..."""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
a = sys.argv[sys.argv.index("--")+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene.collection; n, p = int(a[1]), float(a[2]); i = 0
for f in a[3:]:
    path, names = f.split(":"); C = append(path, names.split(","))[0]
    for k in names.split(","): x, y = (i % n)*p, -(i//n)*p; inst(f"g_{k}", C[k], sc, (x, y, 0)); C[k].use_fake_user = True; print("GAL", k, x, y); i += 1
simple("g_floor", (.22, .20, .17), .9); mb = MB(); mb.box(((n-1)*p/2, -(i//n)*p/2, -12.5), (n*p+400, (i//n+1)*p+400, 1)); mb.ob("g_floor", sc, [bpy.data.materials["g_floor"]]); ws.save(a[0])
