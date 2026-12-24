"""10. Who stands where in the picture, from the last track (build/10/track_SH###.json, written by every assembly), without Blender: plan.py SH110 OUT.jpg COLS frames [grid]
grid: prints the ground in the picture: dots every metre with x,y, to find free places."""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
shot, out, cols, fr = sys.argv[1], sys.argv[2], int(sys.argv[3]), [int(x) for x in sys.argv[4].split(",")]
grid = len(sys.argv) > 5
d = json.load(open(f"build/10/track_{shot}.json")); W, H = 960, 402
T = Image.new("RGB", (cols * W, -(-len(fr) // cols) * H))
PAL = [(230, 90, 120), (90, 200, 190), (240, 200, 80), (120, 170, 240), (180, 120, 220), (150, 210, 110), (240, 150, 190), (110, 130, 220)]
for n, f in enumerate(fr):
    i = f - d["first"]; M = np.array(d["cam"][i]).reshape(-1, 4); R, P, L = M[:3, :3], M[:3, 3], d["lens"][i]
    def proj(p):
        q = R.T @ (np.asarray(p, float) - P); z = -q[2]; k = L / 36 * W / max(z, 1e-3); return W / 2 + q[0] * k, H / 2 - q[1] * k, z, k
    S = Image.new("RGB", (W, H), (58, 66, 92)); D = ImageDraw.Draw(S)
    if grid:
        for x in range(-24, 25):
            for y in range(-46, 25):
                u, v, z, k = proj((x, y, 0))
                if .6 < z < 45 and 0 < u < W and 0 < v < H:
                    D.point((u, v), fill=(200, 200, 215))
                    if z < 24 and x % 2 == 0 and y % 2 == 0: D.text((u, v), f"{x},{y}", fill=(120, 130, 165))
    for t in np.arange(0, 6.3, .05):
        u, v, z, k = proj((7.4 * np.cos(t), 7.4 * np.sin(t), 0))
        if z > .5: D.point((u, v), fill=(90, 220, 120))
    who = []
    for k, v in d["who"].items():
        if f in v["hidden"]: continue
        h = np.array(v["head"][i]); fo = np.array(v["foot"][i]).reshape(-1, 3).mean(0); who.append((proj(h)[2], k, h, fo, v["h"], v["w"]))
    big = 0
    for z, k, h, fo, hh, w in sorted(who, key=lambda t: -t[0]):
        if not .5 < z < 150: continue
        x, y, _, s = proj(h); fx, fy, _, _ = proj(fo); r = .19 * hh * s; ww = w * .62 * s; c = (255, 150, 40) if "marma" in k else PAL[sum(map(ord, k)) % 8]
        if -50 < x < W + 50 and -50 < y < H + 50: big = max(big, hh * s)
        D.polygon([(x - ww * .6, y + r * .6), (x + ww * .6, y + r * .6), (fx + ww, fy), (fx - ww, fy)], fill=c); D.ellipse((x - r, y - r, x + r, y + r), fill=tuple(min(255, a + 35) for a in c), outline=(25, 25, 30))
        if hh * s > 30: D.text((x - 12, y - r - 11), k.replace("CRD_", "").replace("CHR_", ""), fill="white")
    D.rectangle((0, 0, 190, 14), fill="black"); D.text((3, 1), f"f{f}  lens {P.round(1).tolist()}  tallest {big:.0f}px", fill=(255, 220, 0)); T.paste(S, (n % cols * W, n // cols * H))
T.save(out, quality=88); print(T.size)
