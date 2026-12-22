"""Rays straight down on arm tops and seat, compared with plan.py: what the hands and thighs were posed on.   blender -b -Y ... --python contact.py -- [file.blend]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
f = next((a for a in sys.argv[sys.argv.index("--") + 1:] if a.endswith(".blend")), os.path.join(PARTS, "chair.blend")) if "--" in sys.argv else os.path.join(PARTS, "chair.blend")
bpy.ops.wm.open_mainfile(filepath=f); dg = bpy.context.evaluated_depsgraph_get()
def probe(name, Ls, Fs, fn):
    o = next(o for o in bpy.data.objects if o.name == name); [setattr(k, "value", 0.) for k in (o.data.shape_keys.key_blocks[1:] if o.data.shape_keys and not o.data.shape_keys.animation_data else [])]; dg.update(); e = o.evaluated_get(dg); d = []; W_ = []
    for L in Ls:
        for F in Fs:
            x, y = plan.chair(L, F)[:2]; hit, p, *_ = e.ray_cast((x, y, 1.2), (0, 0, -1)); d.append((p.z - fn(L, F)) * 1000) if hit else None; W_.append((L, F)) if hit else None
    d = np.array(d); q = np.argsort(-np.abs(d))[:8]; print("  worst:", [(round(float(W_[i][0]), 3), round(float(W_[i][1]), 3), round(float(d[i]), 1)) for i in q]); print(f"CONTACT {name}: {len(d)} rays, mean {d.mean():+.1f} mm, rms {np.sqrt((d ** 2).mean()):.1f}, range {d.min():+.1f}..{d.max():+.1f}", flush=True)
for s, n in ((-1, "L"), (1, "R")): print("hand area (flat top, edge radius left out):"); probe("LIVING_chair_arm_" + n, s * np.linspace(.312, .385, 8), np.linspace(-.05, .285, 18), plan.arm_top); print("rounded shoulders:"); probe("LIVING_chair_arm_" + n, s * np.array([.285, .29, .295, .402, .407, .412]), np.linspace(-.35, .29, 24), plan.arm_top)
probe("LIVING_chair_seat", np.linspace(-.22, .22, 11), np.linspace(-.15, .28, 14), lambda L, F: plan.seat_top(L, F, 0.))
