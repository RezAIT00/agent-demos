"""camera strings for multi.py that stand in front of the deep rooms. python deepshots.py ke|au [dist factor]"""
import math, sys
H = math.radians(22.5); cc = sys.argv[1]; k = float(sys.argv[2]) if len(sys.argv) > 2 else 1.
L = dict(ke=[("in", "bed", 262, -128, 68), ("in", "lake", 474, -200, 84), ("in", "tube", 716, -114, 22), ("in", "geode", 268, -322, 66), ("in", "magma", 1000, -112, 95), ("out", "kitum", 806, -138, 72), ("out", "hell", 372, -302, 78), ("out", "shore", 566, -126, 64), ("rim", "grotto", 4, -74, 62), ("rim", "ameth", 276, -72, 60), ("rim", "magma2", -216, -80, 95)],
         au=[("in", "mine", 306, -110, 100), ("in", "sump", 566, -266, 82), ("in", "mega", 862, -194, 70), ("out", "show", 420, -266, 82), ("out", "sea", 806, -170, 72), ("out", "gold", 206, -372, 62), ("rim", "grotto", -262, -76, 66), ("rim", "reef", 20, -82, 60), ("rim", "ohall", 304, -84, 60)])[cc]
def w(sd, a, z, o):
    if sd == "rim": t = a/1200; return (1200+o)*math.sin(t), (1200+o)*math.cos(t), z
    sg = -1 if sd == "in" else 1; return a*sg*math.sin(H) + o*sg*math.cos(H), a*math.cos(H) - o*math.sin(H), z
out = []
for sd, nm, a, z, r in L: d = r*1.75*k; p, q = w(sd, a - r*.25, z + r*.22, d), w(sd, a, z, -6); out.append(f"d_{nm}:{p[0]:.0f},{p[1]:.0f},{p[2]:.0f}:{q[0]:.0f},{q[1]:.0f},{q[2]:.0f}:24:{1300 if cc == 'ke' else 1140}:{dict(rim='20,34', out='70,28').get(sd, '290,34')}")
print(" ".join(out))
