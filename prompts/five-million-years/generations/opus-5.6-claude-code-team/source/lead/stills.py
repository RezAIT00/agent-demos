"""full-quality PNG stills from the final frames, and the two last-and-first pictures side by side: python.exe lead/stills.py"""
import sys, os; L = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(L); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np
P = lambda i: os.path.join(R, "renders", "final", "t_%07.4f.exr" % (i / 60))
for n, i in (("01_birth_00.0s", 0), ("02_lava_05.5s", 330), ("03_breath_12.5s", 750), ("04_sinking_16.5s", 990), ("05_next_island_23.1s", 1386)):
    G.save(os.path.join(R, "stills", n + ".png"), G.develop(G.load(P(i)), i / 60)); print(n)
G.save(os.path.join(R, "renders", "loop.png"), np.concatenate([G.develop(G.load(P(1439)), 1439 / 60), G.develop(G.load(P(0)), 0.0)], 1)[::2, ::2])
