"""mo.py <dir> : change per frame, change over 15 frames, symmetry, brightness; strip of every 3rd frame in <dir>_s1.jpg ..."""
import sys, os, glob, numpy as np
from PIL import Image, ImageDraw
from concurrent.futures import ThreadPoolExecutor as E
d = sys.argv[1]; F = sorted(glob.glob(d+"/f_*.png")); N = [int(os.path.basename(f)[2:6]) for f in F]
with E(6) as ex: I = list(ex.map(lambda f: Image.open(f).convert("RGB"), F))
S = {n: np.asarray(i.resize((108, 135), Image.BOX)).astype(np.float32) for n, i in zip(N, I)}
d1 = {n: abs(S[n]-S[n-1]).mean() for n in N if n-1 in S}
for a in range((N[0]//15)*15+1, N[-1]+1, 15):
    q = [n for n in range(a, a+15) if n in d1]
    if not q: continue
    v = [d1[n] for n in q]; h = [abs(S[n]-S[n+15]).mean() for n in q if n+15 in S]; sy = np.mean([abs(S[n]-S[n][::-1, ::-1]).mean() for n in q]); lum = [S[n].mean() for n in q]
    print("%d-%d  per frame %.1f (min %.1f max %.1f)  over 15f %.0f  point symmetry off %.1f  lum %.0f (min %.0f)" % (a, a+14, np.mean(v), min(v), max(v), np.mean(h) if h else 0, sy, np.mean(lum), min(lum)))
K = sorted(d1); J = [(round(float(d1[n]/(np.median([d1[k] for k in K if 0 < abs(k-n) < 5])+.1)), 1), n) for n in K]; print("jumps", [(n, r) for r, n in sorted(J, reverse=True)[:14] if r > 1.9])
w = 200; h = 250; P = [n for n in N if n % 3 == 0]; C = 10
for p in range(0, len(P), 50):
    T = P[p:p+50]; Z = Image.new("RGB", (C*w, -(-len(T)//C)*h))
    for i, n in enumerate(T): im = I[N.index(n)].resize((w, h), Image.LANCZOS); ImageDraw.Draw(im).text((3, 2), str(n), fill=(255, 255, 255)); Z.paste(im, (i%C*w, i//C*h))
    Z.save("%s_s%d.jpg" % (d, p//50+1), quality=90); print("strip", "%s_s%d.jpg" % (d, p//50+1), T[0], T[-1])
