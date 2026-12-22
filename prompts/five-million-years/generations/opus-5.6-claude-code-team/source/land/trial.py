"""One quick variant to the breath: trial.py name dx key=value ...   -> work/<name>.png + .npy"""
import sys, ctypes, numpy as np, os
os.environ.setdefault("NUMBA_NUM_THREADS","3")
import sim, peek
from PIL import Image
ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
name, dx = sys.argv[1], float(sys.argv[2]); p = dict(sim.P)
for kv in sys.argv[3:]:
    k, v = kv.split("="); p[k] = type(sim.P[k])(float(v))
r = sim.Run(p, dx)
# straight to the finished cone

K = np.concatenate([[6.0], np.arange(6.5, 12.6, .25)])
r.go(12.5, lambda k, t, s: None, K)
np.save(f"work/{name}.npy", r.h)
Image.fromarray(np.concatenate([peek.view(r.h, dx, 12.5, W=600), peek.view(r.h, dx, 12.5, {k: getattr(r, k) for k in ("age", "grass", "forest", "sand", "lava", "reef")}, W=600)], 1)).save(f"work/{name}.png")
