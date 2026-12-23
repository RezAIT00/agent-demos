import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import g
for f in map(int, sys.argv[2:]):
    (rgba, mist, *_), s = g.grade.load(sys.argv[1], f); a = np.clip(rgba[..., 3], 0, 1); m = np.clip((mist[..., 0] - (1 - a)) / np.maximum(a, 1e-3), 0, 1) * 8000.; m = m[a > .5]
    print(f, "cover %.2f" % (a > .5).mean(), "distance m, 5/25/50/75/95 %:", np.percentile(m, (5, 25, 50, 75, 95)).round(), flush=True)
