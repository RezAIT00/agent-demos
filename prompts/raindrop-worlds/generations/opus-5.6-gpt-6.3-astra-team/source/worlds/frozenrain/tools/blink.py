"""director's blink measure on any row of neighbouring frames: python tools/blink.py <pattern with %04d> a b [map.jpg]"""
import sys, numpy as np
from PIL import Image
pat, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); G = [np.asarray(Image.open(pat % i).convert("L").resize((432, 540), Image.LANCZOS)).astype(np.float32) for i in range(a, b+1)]
B = [np.minimum(np.abs(G[i+1]-G[i]), np.abs(G[i+1]-G[i+2]))*(np.sign(G[i+1]-G[i]) == np.sign(G[i+1]-G[i+2])) for i in range(len(G)-2)]; q = np.mean(B, 0)
print("BLINK %d-%d mean %.1f, of brightness %.2f, strongly blinking %.1f%%" % (a, b, q.mean(), q.mean()/np.mean([g.mean() for g in G]), (q > 40).mean()*100))
if len(sys.argv) > 4: Image.fromarray(np.hstack([G[len(G)//2], np.clip(q*4, 0, 255)]).astype("uint8")).save(sys.argv[4])
