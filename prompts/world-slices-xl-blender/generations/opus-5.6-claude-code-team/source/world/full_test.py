import sys, os, time
sys.path.insert(0, r"{{FOLDER}}\lib")
import numpy as np, wscommon as ws, wedge as wd
c = ws.fresh("jp"); t = time.time()
def h(x, y): return 3 + 6 * wd.fbm(x / 120, y / 120, 6)
p = wd.build_wedge("jp", h, coll=c["MAIN"], attrs={"high": lambda x, y, z: z}, hole_in=lambda r, z: (abs(r - 700) < 9) & (z < -20) & (z > -27))
print("BUILD", round(time.time() - t, 1), {k: len(v.data.polygons) for k, v in p.items()})
print("GATES", ws.gate("jp", "in"), ws.gate("jp", "out"))
ws.save("world/full_test.blend")
