"""-- S02 frames name[:k=v;k=v] ...  Final conditions from render/final.json, GPU alone (lease after loading). s/frame = second and later frames."""
import sys, os, time, json; sys.path[:0] = ["core", "render", "tools"]
import shot, finalset, qlock; from common import *
a = args(); sid = a[0]; frames = [int(x) for x in a[1].split(",")]; bpy.ops.wm.open_mainfile(filepath=P("render/scenes", sid + ".blend")); s = bpy.context.scene; S = shot.Shot(sid); S.scene = s; out = P("tmp/final"); os.makedirs(out, exist_ok=True)
t0 = time.time(); L = qlock.lease(120) if os.environ.get("FIN_ALONE") else []; print(f"FIN lease after {time.time()-t0:.0f}s, alone={len(L) == qlock.slots('gpu')-1}", flush=True); t0 = time.time()
for v in a[2:]:
    if time.time() - t0 > 200: print("FIN out of time before", v); break
    n, _, kv = v.partition(":"); ex = {"haze": 1}
    for x in filter(None, kv.split(";")):
        k, w = x.split("=")
        try: ex[k] = json.loads(w)
        except Exception: ex[k] = w
    T = finalset.table(sid, ex); finalset.apply(s, T); ts = []
    for f in frames: s.frame_set(f); s.render.filepath = f"{out}/{sid}_{n}_{f:04d}.exr"; t = time.time(); bpy.ops.render.render(write_still=True); ts.append(time.time() - t)
    s.cycles.samples = 1; s.frame_set(frames[-1] - 1); t = time.time(); bpy.ops.render.render(); y = time.time() - t; r = ts[1:] or ts
    print(f"FIN {sid} {n:10s} first {ts[0]:5.1f} next {sum(r)/len(r):5.1f} s/frame, 1-sample frame {y:4.1f}", flush=True)
st = shot.Stats(); st.sample(); print(f"FIN {sid} VRAM {st.peak:.1f} GB, RAM peak {st.ram():.1f}, commit peak {st.ram(1):.1f} GB, lease {time.time()-t0:.0f}s"); qlock.unlease(L)
