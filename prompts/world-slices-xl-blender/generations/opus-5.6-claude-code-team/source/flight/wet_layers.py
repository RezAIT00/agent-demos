"""Read only: the land layer of film frames split into channels on a log scale, plus the coverage. -> flight/work/final/wet_layers_<f>.npz (half size)
blender -b --factory-startup --python flight/wet_layers.py -- 1311-1315"""
import sys, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); sys.path.insert(0, R + "/world"); import grade as G
a, b = map(int, sys.argv[sys.argv.index("--") + 1].split("-"))
for f in range(a, b + 1):
    m, s = G.load("renders/frames", f); np.savez_compressed(f"flight/work/final/wet_layers_{f}.npz", rgba=m[0].astype(np.float32), mist=m[1].astype(np.float32).squeeze(), sky=s.astype(np.float32)); print("SAVED", f, m[0].shape, m[1].shape)
