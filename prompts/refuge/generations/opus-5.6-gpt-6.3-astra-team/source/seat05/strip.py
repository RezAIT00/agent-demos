"""contact strip and brightness curve from tests/strip. args: tag"""
import sys, glob, re
from PIL import Image, ImageDraw
import numpy as np
tag = sys.argv[1]; F = sorted((int(re.search(r"_(\d+)\.png$", p).group(1)), p) for p in glob.glob("tests/strip/%s_*.png" % tag))
for name, lo, hi, cols in (("end", 690, 720, 6), ("burst", 556, 590, 6)):
    S = [(f, Image.open(p).convert("RGB")) for f, p in F if lo <= f <= hi]
    if not S: continue
    w, h = 320, 180; o = Image.new("RGB", (cols * w, -(-len(S) // cols) * h)); d = ImageDraw.Draw(o)
    for i, (f, im) in enumerate(S): o.paste(im.resize((w, h)), (i % cols * w, i // cols * h)); d.text((i % cols * w + 4, i // cols * h + 2), str(f), fill=(255, 255, 0))
    o.save("tests/%s_strip_%s.png" % (tag, name))
    for f, im in S:
        a = np.asarray(im, float); H, W = a.shape[:2]; box = lambda u0, u1, v0, v1: a[int((1 - v1) * H):int((1 - v0) * H), int(u0 * W):int(u1 * W)].mean((0, 1))
        c = lambda x: "%3d/%3d/%3d" % tuple(x)
        print(f, "all", c(a.mean((0, 1))), "A head", c(box(.25, .45, .45, .7)), "B head", c(box(.6, .75, .45, .7)), "nest", c(box(.35, .65, .1, .3)))
