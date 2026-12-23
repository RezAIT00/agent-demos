import sys, numpy as np
from PIL import Image, ImageDraw
d = np.load(sys.argv[1]); cols = int(sys.argv[3]); W = int(sys.argv[4]) if len(sys.argv) > 4 else 480; H = W * 9 // 16; fr = d["fr"]; rows = -(-len(fr) // cols); S = Image.new("RGB", (cols * (W + 3), rows * (H + 3)), (60, 60, 60))
for i, f in enumerate(fr):
    im = Image.new("RGB", (W * 2, H * 2), (22, 26, 30)); dr = ImageDraw.Draw(im)
    for p, c in zip((d["p%d" % i] * (W * 2, H * 2)).tolist(), d["c%d" % i].tolist()): dr.polygon([tuple(p[0]), tuple(p[1]), tuple(p[2])], fill=tuple(c))
    im = im.resize((W, H), Image.BILINEAR); ImageDraw.Draw(im).text((5, 4), "%g" % f, fill=(255, 255, 255)); S.paste(im, ((i % cols) * (W + 3), (i // cols) * (H + 3)))
S.save(sys.argv[2])
