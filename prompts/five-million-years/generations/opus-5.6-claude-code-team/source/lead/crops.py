"""Consecutive final frames, one crop at 100 % (or zoomed): python.exe lead/crops.py folder out.png t0 n x y w h cols zoom"""
import sys, os, glob; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np
d, out, t0, n, x, y, w, h, cols, z = sys.argv[1], sys.argv[2], float(sys.argv[3]), *map(int, sys.argv[4:11]); f = sorted((float(os.path.basename(p)[2:-4]), p) for p in glob.glob(d + "/t_*.exr")); f = [a for a in f if a[0] >= t0 - 1e-4][:n]
I = [G.develop(G.load(p), t)[y:y + h, x:x + w].repeat(z, 0).repeat(z, 1) for t, p in f]
for a in I: a[:, -2:] = 0; a[-2:] = 0
while len(I) % cols: I.append(I[-1] * 0)
G.save(out, np.concatenate([np.concatenate(I[i:i + cols], 1) for i in range(0, len(I), cols)], 0)); print([round(t, 3) for t, _ in f])
