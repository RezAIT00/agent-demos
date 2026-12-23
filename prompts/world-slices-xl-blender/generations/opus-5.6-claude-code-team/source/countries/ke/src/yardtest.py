"""dry run of the tea yard lines of fill.py on the finished file (nothing is saved), and a picture of it. -- [cpu shot]"""
import sys, re; R = r"{{FOLDER}}"; sys.path[:0] = [R + "/countries/ke/src", R + "/lib"]; sys.path.append(R + "/shared")
from kit import *; import base as B, fill as FI
G = B.load_geo("ke"); Z = lambda x, y: np.asarray(G.height(np.asarray(x, float), np.asarray(y, float))); MAIN = bpy.data.collections["ke_MAIN"]; seg = G.seg_dist; grid = FI.grid; tq = (206, 1022); step = lambda s: None
PC = {"ke_teafactory": bpy.data.collections["ke_teafactory"]}; s = open(R + "/countries/ke/src/fill.py", encoding="utf8").read(); i = s.index("    gq = np.random.default_rng(771)"); j = s.index('step("tea")', i); import textwrap; exec(textwrap.dedent(s[i:j]))
z0 = Z(np.array(have)[:, 0], np.array(have)[:, 1]); print("PLOTS", [(round(a), round(b), round(float(c), 1)) for (a, b), c in zip(have, z0)], "closest to a wall", round(float(fd(vx, vy).min()), 1), "objects", len(vx) + len(x))
