"""old against new, same frame numbers: python pdiff.py olddir newdir out.jpg f1 f2 ... -> share of changed pixels plus a 3x crop pair of the most changed spot"""
import sys, numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
a, b, out, F = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
def one(f):
    A, B = (Image.open("%s/f_%04d.png" % (d, int(f))).convert("RGB") for d in (a, b)); x, y = np.asarray(A, float), np.asarray(B, float); d = np.abs(x-y).max(2); h, w = d.shape; s = 45; q = d[:h//s*s, :w//s*s].reshape(h//s, s, w//s, s).mean((1, 3)); j, i = np.unravel_index(q.argmax(), q.shape)
    sm = lambda z: np.asarray(z.resize((216, 270), Image.LANCZOS), float); ds = np.abs(sm(A)-sm(B)).max(2); X = max(0, min(w-180, i*s-67)); Y = max(0, min(h-180, j*s-67)); c = [z.crop((X, Y, X+180, Y+180)).resize((540, 540), Image.LANCZOS) for z in (A, B)]
    print("DIFF %s mean %.2f  over 12: %.2f%%  over 40: %.2f%%  | at 216 px: mean %.2f worst %.0f, over 12: %.2f%% | worst spot x %d y %d" % (f, d.mean(), 100*(d > 12).mean(), 100*(d > 40).mean(), ds.mean(), ds.max(), 100*(ds > 12).mean(), X, Y), flush=True); return c
with ThreadPoolExecutor(4) as ex: R = list(ex.map(one, F))
W = Image.new("RGB", (540*len(F), 1080)); [W.paste(c, (540*k, 540*r)) for k, p in enumerate(R) for r, c in enumerate(p)]; W.save(out, quality=92)
