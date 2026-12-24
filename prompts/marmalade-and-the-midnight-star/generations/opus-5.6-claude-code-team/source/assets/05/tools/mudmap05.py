"""Where is the brown of tools/look_check.py? Paints it red over a grey copy and counts it by region: ground, houses left and right, middle.   python assets/05/tools/mudmap05.py picture.png out.png"""
import sys

import numpy as np
from PIL import Image

import colorsys  # noqa: F401
im = Image.open(sys.argv[1]).convert("RGB")
c = np.asarray(im, np.float32) / 255
hsv = np.asarray(im.convert("HSV"), np.float32) / 255
h, s, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
warm = (h < 52) | (h > 345)
mud = warm & (v < 0.55) & (v > 0.06) & (s > 0.2)
H, W = mud.shape
yy, xx = np.mgrid[0:H, 0:W] / np.array([H, W]).reshape(2, 1, 1)
ground = yy > 0.62 + 0.9 * np.maximum(0, np.abs(xx - 0.5) - 0.12)
for n, m in (("ground", ground), ("left", ~ground & (xx < 0.4)), ("middle", ~ground & (abs(xx - 0.5) <= 0.1)), ("right", ~ground & (xx > 0.6))):
    q = mud & m
    print(f"{n:7} {100 * q.sum() / mud.size:5.1f} % of the picture; median hue {np.median(h[q]):.0f}, sat {np.median(s[q]):.2f}, value {np.median(v[q]):.2f}")
o = np.repeat(c.mean(2, keepdims=True), 3, 2) * 0.8
o[mud] = o[mud] * 0.4 + np.array([1, 0.1, 0.1]) * 0.6
Image.fromarray((np.vstack([c, o]).clip(0, 1) * 255).astype("uint8")).save(sys.argv[2])
