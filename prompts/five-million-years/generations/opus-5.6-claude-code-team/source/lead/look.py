"""A few final frames side by side at a chosen share of full size: python.exe lead/look.py folder out.png scale t t t ..."""
import sys, os; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np
d, out, k = sys.argv[1], sys.argv[2], int(sys.argv[3]); I = []
for a in sys.argv[4:]:
    t = round(float(a) * 60) / 60; x = G.develop(G.load(d + "/t_%07.4f.exr" % t), t); h, w = x.shape[0] // k * k, x.shape[1] // k * k
    I.append(x[:h, :w].reshape(h // k, k, w // k, k, 3).mean((1, 3)))
G.save(out, np.concatenate(I, 1))
