"""cover.py SH030 f0 f1 : who stands between the lens and Marmalade, and how much of his width is covered (0-1), from the track file. Body = upright box, width share of the height."""
import sys, json
sys.path.insert(0, '.'); sys.path.insert(0, 'assets/10/tools')
import numpy as np
import see10
from lib import hero_path as hp
shot = sys.argv[1]; f0, f1 = int(sys.argv[2]), int(sys.argv[3])
d, inv, lens = see10.load(shot)
i = np.arange(f0, f1 + 1) - d["first"]
def box(head, foot, h, w):
    hx, hy, z = see10.project(inv, lens, head); fx, fy, _ = see10.project(inv, lens, foot)
    hw = 0.5 * w * h * lens / np.maximum(z, .1) / 36
    return 0.5 * (hx + fx) - hw, 0.5 * (hx + fx) + hw, z, fy, hy
F = np.arange(d["first"], d["last"] + 1)
mh = np.array([hp.head(f, shot) for f in F]); mf = np.array([hp.at(f, shot).pos for f in F])
ml, mr, mz, mfy, mhy = box(mh, mf, 1.05, 0.62)
cov = {}
for k, v in d["who"].items():
    if "marmalade" in k: continue
    l, r, z, fy, hy = box(np.array(v["head"]), np.array(v["foot"]), v["h"], 0.62)
    o = np.clip(np.minimum(r, mr) - np.maximum(l, ml), 0, None) / (mr - ml)
    up = np.clip((hy - mfy) / np.maximum(mhy - mfy, 1e-3), 0, 1)
    c = np.where((z < mz - 0.1) & (z > 0.3), o * up, 0)
    if c[i].max() > 0.05: cov[k] = c
print("frame  x of him left-right | cover")
for f in range(f0, f1 + 1, 4):
    j = f - d["first"]
    print(f, f"{ml[j]:.2f}-{mr[j]:.2f}", " ".join(f"{k[4:]} {c[j]:.2f}" for k, c in cov.items() if c[j] > 0.03), "TAP" if any(abs(f - t) <= 12 for t in (641, 689, 737, 785)) else "")
print("-- Hazel and Bramble: x left-right, metres nearer to the lens than he is")
for f in range(f0, f1 + 1, 8):
    j = f - d["first"]; t = []
    for k in ("CHR_hazel", "CHR_bramble"):
        v = d["who"].get(k)
        if v:
            l, r, z, fy, hy = box(np.array(v["head"]), np.array(v["foot"]), v["h"], 0.62)
            t.append(f"{k[4:]} {l[j]:.2f}-{r[j]:.2f} near {mz[j]-z[j]:+.1f}")
    print(f, f"him {ml[j]:.2f}-{mr[j]:.2f} z {mz[j]:.1f} |", " | ".join(t))
