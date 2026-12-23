"""python shared/a3_pathcheck.py is|br : speed, clearance over the bare terrain, turn rate, edge crossing. No Blender."""
import sys, os, numpy as np, math
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); cc = sys.argv[1]
sys.path[:0] = [os.path.join(R, "countries", cc), os.path.join(R, "shared"), os.path.join(R, "lib")]
import types
for m in ('bpy', 'mathutils', 'bmesh'):                       # the terrain is plain numpy, Blender is only imported by its helpers
    k = types.ModuleType(m); k.Vector = k.Matrix = k.Quaternion = k.Euler = k.noise = None; sys.modules.setdefault(m, k)
import path as PT, terrain as T, a3path as P
q, pos, vel, d, le, ro = PT.path()
z = T.height(pos[:, 0], pos[:, 1]); sp = np.linalg.norm(vel, axis=1); t = math.tan(math.radians(22.5))
e = pos[:, 1] * math.sin(math.radians(22.5)) - np.abs(pos[:, 0]) * math.cos(math.radians(22.5))
turn = np.r_[0, np.degrees(np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1)))] * 30
for i in range(0, len(q), 3 if len(sys.argv) > 2 else 6):
    print(f"f{int(q[i])} v{sp[i]:4.0f} turn{turn[i]:4.0f}/s pos {pos[i][0]:6.0f} {pos[i][1]:5.0f} {pos[i][2]:6.1f} ground {z[i]:6.1f} above {pos[i][2]-z[i]:6.1f} edge {e[i]:6.1f} roll {ro[i]:5.1f}")
