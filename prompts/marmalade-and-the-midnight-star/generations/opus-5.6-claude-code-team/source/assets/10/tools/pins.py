"""10. Who stands where in the picture, drawn as pins without the graphics card (2 s): from the track file of the last assemble (build/10/track_SHOT.json).
    python assets/10/tools/pins.py SH120 OUT.jpg COLS 2209-2496:12     round heads, coats as wide as the shoulders, warm = near, blue = far; a light rim = the face is turned to the lens"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
shot, out, cols, rng = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
d = json.load(open(f"build/10/track_{shot}.json")); f0 = d["first"]
FR = []
for p in rng.split(","):
    a, _, st = p.partition(":"); lo, _, hi = a.partition("-"); FR += range(int(lo), int(hi or lo) + 1, int(st or 1))
W, H = 720, 302
T = Image.new("RGB", (cols * W, -(-len(FR) // cols) * H))
for n, f in enumerate(FR):
    i = f - f0; M = np.array(d["cam"][i]).reshape(-1, 4); R, P, L = M[:3, :3], M[:3, 3], d["lens"][i]
    def proj(p):
        q = R.T @ (np.asarray(p, float) - P); z = max(-q[2], 1e-3); k = L / 36 * W / z
        return W / 2 + q[0] * k, H / 2 - q[1] * k, -q[2], k
    S = Image.new("RGB", (W, H), (58, 66, 92)); D = ImageDraw.Draw(S)
    hz = proj(P + 400 * np.array([-R[0, 2], -R[1, 2], -P[2] / 400]))[1]
    D.rectangle((0, hz, W, H), fill=(150, 152, 165))
    who = []
    for k, v in d["who"].items():
        if i >= len(v["head"]) or i in v.get("hidden", []) or f in v.get("hidden", []): continue
        h = np.array(v["head"][i], float); x, y, z, s = proj(h)
        if 0.5 < z < 45 and -80 < x < W + 80: who.append((z, k, v, h, x, y, s))
    for z, k, v, h, x, y, s in sorted(who, key=lambda t: -t[0]):
        t = np.clip((z - 3) / 14, 0, 1); c = tuple(int(a + (b - a) * t) for a, b in zip((214, 120, 60), (96, 110, 150)))
        foot = np.array(v["foot"][i], float).reshape(-1, 3).mean(0) if np.size(v["foot"][i]) % 3 == 0 else np.array((h[0], h[1], h[2] - .8 * v["h"]))
        fx, fy, _, _ = proj((foot[0], foot[1], foot[2])); w = max(1.5, v["w"] * 0.62 * s); r = 0.17 * v["h"] * s
        if k.startswith("CHR_"): c = (60, 150, 80) if "marm" in k else (200, 60, 70)
        D.polygon([(x - w * .55, y + r * .6), (x + w * .55, y + r * .6), (fx + w * .9, fy - .12 * v["h"] * s), (fx - w * .9, fy - .12 * v["h"] * s)], fill=c)
        D.line((fx - w * .4, fy - .12 * v["h"] * s, fx - w * .4, fy), fill=(40, 36, 40), width=max(1, int(w * .3))); D.line((fx + w * .4, fy - .12 * v["h"] * s, fx + w * .4, fy), fill=(40, 36, 40), width=max(1, int(w * .3)))
        D.ellipse((x - r, y - r, x + r, y + r), fill=tuple(min(255, a + 28) for a in c), outline=(30, 28, 34))
    D.rectangle((0, 0, 50, 14), fill="black"); D.text((3, 1), f"f{f}", fill=(255, 220, 0)); D.text((W - 60, 1), f"{sum(1 for t in who if t[0] < 12 and 0 < t[4] < W)} < 12 m", fill="white")
    T.paste(S, (n % cols * W, n // cols * H))
T.save(out, quality=88); print(out, T.size)
