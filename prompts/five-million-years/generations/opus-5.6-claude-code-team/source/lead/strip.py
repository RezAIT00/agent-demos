"""a row of graded crops from an EXR sequence: python.exe lead/strip.py folder out.png x0 x1 y0 y1 cols zoom t0 t1 n"""
import sys, os, glob; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np
d, out = sys.argv[1:3]; x0, x1, y0, y1 = map(float, sys.argv[3:7]); cols, z = int(sys.argv[7]), int(sys.argv[8]); a, b, n = float(sys.argv[9]), float(sys.argv[10]), int(sys.argv[11])
f = sorted(glob.glob(d + "/t_*.exr")); T = np.array([float(os.path.basename(p)[2:-4]) for p in f]); ims = []
for t in np.linspace(a, b, n):
    i = int(np.abs(T - t).argmin()); im = G.develop(G.load(f[i]), T[i]); H, W = im.shape[:2]
    im = im[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)].repeat(z, 0).repeat(z, 1); im[:, -2:] = 0; im[-2:] = 0; ims.append(im)
while len(ims) % cols: ims.append(ims[-1] * 0)
G.save(out, np.concatenate([np.concatenate(ims[i:i + cols], 1) for i in range(0, len(ims), cols)], 0)); print(out)
