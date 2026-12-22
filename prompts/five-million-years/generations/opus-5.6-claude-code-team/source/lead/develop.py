"""EXR frames -> graded PNGs next to them, and a sheet. Blender's python.exe lead/develop.py renders/<folder> [sheet.jpg cols width]"""
import os, sys, glob; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import grade as G, numpy as np
d = sys.argv[1]; ims = []
for p in sorted(glob.glob(os.path.join(d, "*.exr"))):
    if "_part_" in p: continue
    b = os.path.basename(p)[:-4]; t = float(b[2:]) if b.startswith("t_") else 12.0
    G.save(p[:-4] + ".png", G.develop(G.load(p), t)); print(b)
