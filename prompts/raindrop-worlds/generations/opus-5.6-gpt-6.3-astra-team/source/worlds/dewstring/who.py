"""what is under a pixel? blender -b file --python who.py -- frame:x,y (0..1, y down) ..."""
import bpy, sys
from mathutils import Vector
s = bpy.context.scene; cam = s.camera
for a in sys.argv[sys.argv.index("--")+1:]:
    f, xy = a.split(":"); x, y = map(float, xy.split(",")); s.frame_set(int(f)); dg = bpy.context.evaluated_depsgraph_get(); M = cam.matrix_world; L = cam.data.lens; d = M.to_3x3() @ Vector(((x-.5)*36*.8/L, (.5-y)*36/L, -1)).normalized(); o = M.translation.copy(); out = []
    for k in range(4):
        h, p, n, i, ob, m = s.ray_cast(dg, o, d)
        if not h: break
        out.append("%s @%.2f" % (ob.name, (p-M.translation).length)); o = p+d*.02
    print("WHO", a, out)
