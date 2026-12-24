import sys, os, time; sys.path[:0] = ["core", "render", "tools"]
import shot, finalset, qlock; from common import *
a = args(); sid = a[0]; f0 = int(a[1]); bpy.ops.wm.open_mainfile(filepath=P("render/scenes", sid + ".blend")); s = bpy.context.scene; finalset.apply(s, finalset.table(sid)); L = qlock.lease(120)
for f in (f0, f0 + 1, f0 + 2):
    t = time.time(); s.frame_set(f); u = time.time(); print(f"WHERE frame {f} frame_set {u-t:.1f}", flush=True); s.render.filepath = P("tmp/final/where.exr"); bpy.ops.render.render(write_still=False); v = time.time(); bpy.data.images["Render Result"].save_render(s.render.filepath); print(f"WHERE frame {f} render {v-u:.1f} write {time.time()-v:.1f}", flush=True)
qlock.unlease(L)
