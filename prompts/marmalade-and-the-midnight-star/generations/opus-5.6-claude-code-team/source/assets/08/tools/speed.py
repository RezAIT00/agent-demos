"""08. Speed, acceleration and turn of a camera per shot, no Blender.  python assets/08/tools/speed.py SH130 [step]"""
import sys
import numpy as np
sys.path[:0] = [".", "assets/08/tools"]
from plot import load                                              # noqa: E402
sid, step = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 8
m = load(sid)
m = m.move() if hasattr(m, "move") else m
P, A = np.asarray(m.pos, float), np.asarray(m.aim, float)
v = np.gradient(P, axis=0) * 24
a = np.linalg.norm(np.gradient(v, axis=0) * 24, axis=1)
d = (A - P) / np.linalg.norm(A - P, axis=1)[:, None]
t = np.degrees(np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1))) * 24
s = np.linalg.norm(v, axis=1)
print(f"{sid} speed max {s.max():.1f} m/s, acceleration max {a.max():.1f} m/s2 at f{m.first + a.argmax()}, turn max {t.max():.0f} deg/s at f{m.first + t.argmax()}")
for i in range(0, len(t), step):
    print(f"  f{m.first + i}  {s[i]:5.1f} m/s  {a[i]:5.1f} m/s2  {t[i]:4.0f} deg/s")
