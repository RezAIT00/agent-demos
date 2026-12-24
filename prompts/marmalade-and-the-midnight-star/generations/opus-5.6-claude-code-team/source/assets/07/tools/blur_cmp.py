"""python assets/07/tools/blur_cmp.py SH010 300 x0,y0,x1,y1 out.jpg : the pictures of blur_ab.py, one crop above the other (now, all blurred, difference x4), and numbers."""
import sys

import numpy as np
from PIL import Image

sid, f, box, out = sys.argv[1:5]
a, b = (Image.open(f"build/07/ab_{sid}_{f}_{t}.png").convert("RGB") for t in ("now", "all"))
d = np.abs(np.asarray(a, float) - np.asarray(b, float))
print(f"{sid} f{f}: mean difference {d.mean():.2f} of 255, pixels that differ by more than 12: {(d.max(2) > 12).mean() * 100:.2f} %, mean level {np.asarray(a).mean():.2f} / {np.asarray(b).mean():.2f}")
c = [int(v) for v in box.split(",")]
D = Image.fromarray(np.clip(d * 4, 0, 255).astype("uint8"))
w, h = c[2] - c[0], c[3] - c[1]
s = Image.new("RGB", (w, 3 * h))
for i, m in enumerate((a, b, D)):
    s.paste(m.crop(c), (0, i * h))
s.save(out, quality=93)
