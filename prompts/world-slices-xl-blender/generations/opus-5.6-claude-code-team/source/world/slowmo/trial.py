"""<blender python> world/slowmo/trial.py <position> <out.png> [wet] [tame] [line:x0,y0,x1,y1]     grades one position with other water settings, for comparing"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import g, entries as E, numpy as np
G, C = g.grade, g.grade.clean_wet; p = float(sys.argv[1]); i = E.ident(p); o = sys.argv[3:]
if "wet" in o: G.WET.add(i)
if "tame" in o: C.FRAMES.add(i)
for q in o:
    if q.startswith("line:"): v = [float(x) for x in q[5:].split(",")]; C.LINE[i] = ((v[0], v[1]), (v[2], v[3]))
m, s = G.load(os.path.join(g.RT, "slow", "exr"), i); print(sys.argv[2], "coverage", round(float(m[0][..., 3].mean()), 3)); G.write(sys.argv[2], G.finish(m, s, E.at(E.whole(), p)))
