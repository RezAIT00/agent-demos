"""python stripsheet.py new_dir old_dir : sheet of new frames 1-58 + 60-134 (every 2nd), loop pair, and per-frame change against the old version"""
import sys, os, numpy as np; from PIL import Image
n, o = sys.argv[1:3]; P = lambda d, f: "%s/f_%04d.png" % (d, f); F = list(range(1, 59, 3))+list(range(60, 136, 3)); L = lambda p: Image.open(p).convert("RGB").resize((216, 270), Image.BOX)
s = Image.new("RGB", (12*216, 4*270))
for i, f in enumerate(F[:48]): s.paste(L(P(n, f)), ((i % 12)*216, i//12*270))
s.save("tests/strip.jpg", quality=92); A = lambda p: np.asarray(L(p)).astype(np.float32)
print("change against the published version:", " ".join("%d:%.1f" % (f, abs(A(P(n, f))-A(P(o, f))).mean()) for f in F if os.path.exists(P(o, f))))
q = [1795, 1796, 1797, 1798, 1799, 1800, 1]; print("loop steps:", " ".join("%d>%d:%.1f" % (a, b, abs(A(P(n, a))-A(P(n, b))).mean()) for a, b in zip(q, q[1:])), "| 1>4: %.1f" % abs(A(P(n, 1))-A(P(n, 4))).mean())
