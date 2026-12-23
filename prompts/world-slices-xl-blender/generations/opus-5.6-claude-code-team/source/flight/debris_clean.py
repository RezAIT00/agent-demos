"""Hides the pieces of the slice debris that the simulation threw up over the lands (they should fall into the gap). Only their size in WS_SLICE_cut_pos (alpha) becomes 0, nothing else changes.
blender -b world/slice.blend --factory-startup --python flight/debris_clean.py -- out=<absolute path.blend> [h=0]"""
import bpy, sys, numpy as np
A = dict(a.split("=", 1) for a in sys.argv[sys.argv.index("--") + 1:]); im = bpy.data.images["WS_SLICE_cut_pos"]; h = float(A.get("h", 0))
p = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(im.size[1], im.size[0], 4); q = p.copy()
bad = np.where(((p[..., 2] > h) & (p[..., 3] > 0)).any(1))[0]; q[bad, :, 3] = 0.; im.pixels.foreach_set(q.ravel()); im.update(); im.pack()
bpy.ops.wm.save_as_mainfile(filepath=A["out"], compress=True, copy=True); print("CLEAN", len(bad), "pieces hidden:", ",".join(map(str, bad)))
