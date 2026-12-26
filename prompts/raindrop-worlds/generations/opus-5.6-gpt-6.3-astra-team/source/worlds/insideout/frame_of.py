"""how big an object is in the picture: blender -b x.blend --python frame_of.py -- NAME f0 f1 step"""
import bpy, sys, numpy as np
from bpy_extras.object_utils import world_to_camera_view as w2c
n, a, b, st = sys.argv[-4], *map(int, sys.argv[-3:]); s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = 1080, 1350
for f in range(a, b+1, st):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); o = bpy.data.objects[n].evaluated_get(dg); me = o.to_mesh(); V = np.array([w2c(s, s.camera, o.matrix_world @ v.co) for v in list(me.vertices)[::9]]); k = V[:, 2] > .05; W = V[k]; d = min((o.matrix_world @ v.co-s.camera.matrix_world.translation).length for v in list(me.vertices)[::9])
    if len(W): i = (W[:, 0] > 0) & (W[:, 0] < 1) & (W[:, 1] > 0) & (W[:, 1] < 1); print("BOX %d x %.2f..%.2f y %.2f..%.2f in picture %.0f%% nearest %.1f m" % (f, W[:, 0].min(), W[:, 0].max(), W[:, 1].min(), W[:, 1].max(), 100*i.mean(), d))
    else: print("BOX", f, "behind")
