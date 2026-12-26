"""pairs.py <name> f,f,f : 64 against 128 samples, numbers and 2x crops at the place where they differ most (left 64, right 128)"""
import sys, os, numpy as np
from PIL import Image, ImageDraw
n = sys.argv[1]; F = [int(x) for x in sys.argv[2].split(",")]; W = Image.new("RGB", (1610, 810*len(F))); d = ImageDraw.Draw(W)
for i, f in enumerate(F):
    A, B = (Image.open("tests/%s_%d/f_%04d.png" % (n, k, f)).convert("RGB") for k in (64, 128)); a, b = (np.asarray(q).astype(np.int16) for q in (A, B)); D = np.abs(a-b).max(2); H, w = D.shape; s = 100
    G = D[:H//s*s, :w//s*s].reshape(H//s, s, w//s, s).mean((1, 3)); y, x = np.unravel_index(G.argmax(), G.shape); x0 = int(np.clip(x*s-150, 0, w-400)); y0 = int(np.clip(y*s-150, 0, H-400))
    print("PAIR %d: mean %.2f, >10 levels %.2f%%, >30 levels %.3f%%, brightness %.2f / %.2f, worst place x %d y %d (mean %.1f)" % (f, np.abs(a-b).mean(), (D > 10).mean()*100, (D > 30).mean()*100, a.mean(), b.mean(), x*s, y*s, G.max()))
    for k, im in enumerate((A, B)): W.paste(im.crop((x0, y0, x0+400, y0+400)).resize((800, 800), Image.LANCZOS), (810*k, 810*i)); d.text((810*k+6, 810*i+6), "%d  %d samples" % (f, (64, 128)[k]), fill=(255, 255, 0))
W.save("tests/%s_pairs_64_128.png" % n)
