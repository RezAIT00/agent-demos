"""10. Neighbours who move in step: correlation of the up and down of two heads less than 1.7 m apart, over windows of 48 frames (track files of the last assemble).
    python assets/10/tools/together.py SH050 SH110 ...      prints pairs over 0.8; carried people and couples are together on purpose"""
import json, sys, itertools
import numpy as np
for shot in sys.argv[1:]:
    d = json.load(open(f"build/10/track_{shot}.json")); W = d["who"]; f0 = d["first"]
    Z = {k: np.array(v["head"]) for k, v in W.items()}
    hp = lambda z: z - np.convolve(np.pad(z, 12, mode="edge"), np.ones(25) / 25, "valid")
    out = []
    for a, b in itertools.combinations(W, 2):
        A, B = Z[a], Z[b]
        if len(A) < 48 or len(A) != len(B): continue
        za, zb = hp(A[:, 2]), hp(B[:, 2]); dist = np.linalg.norm(A[:, :2] - B[:, :2], axis=1); best = (0, 0)
        for i in range(0, len(A) - 47, 12):
            s = slice(i, i + 48)
            if dist[s].mean() > 1.7 or za[s].std() < 0.006 or zb[s].std() < 0.006: continue
            c = np.corrcoef(za[s], zb[s])[0, 1]
            if c > best[0]: best = (c, i)
        if best[0] > 0.8: out.append((best[0], f"{a}+{b} {best[0]:.2f} f{f0 + best[1]}"))
    print(shot, "|", "  ".join(t for _, t in sorted(out, reverse=True)) or "nobody")
