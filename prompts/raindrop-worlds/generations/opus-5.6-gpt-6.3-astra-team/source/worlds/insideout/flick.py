"""finds spots that blink: python flick.py dir f0 f1 sheet.jpg. A spot blinks if one frame differs from BOTH neighbours in the same direction (motion does not do that for bright areas)"""
import sys, numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
d, a, b, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; F = list(range(a, b+1))
with ThreadPoolExecutor(6) as ex: I = list(ex.map(lambda f: Image.open("%s/f_%04d.png" % (d, f)).convert("RGB"), F))
S = np.stack([np.asarray(i.convert("L").resize((54, 68), Image.BOX), np.float32) for i in I]); m = S.mean((1, 2)); up = S[1:-1]-np.maximum(S[:-2], S[2:]); dn = np.minimum(S[:-2], S[2:])-S[1:-1]; e = np.maximum(up, dn).clip(0)
print("FLICK mean brightness %.0f..%.0f, biggest step %.1f; one-frame blink of the whole picture %.2f" % (m.min(), m.max(), np.abs(np.diff(m)).max(), np.maximum(m[1:-1]-np.maximum(m[:-2], m[2:]), np.minimum(m[:-2], m[2:])-m[1:-1]).max()))
for k in np.argsort(-e.reshape(len(e), -1).max(1))[:6]: j, i = np.unravel_index(e[k].argmax(), e[k].shape); print("FLICK f%d blink %.0f at x %.2f y %.2f, area over 15: %.2f%%" % (F[k+1], e[k].max(), i/54, j/68, 100*(e[k] > 15).mean()))
w, h = I[0].size; n = 9; T = Image.new("RGB", (n*180, -(-len(F)//n)*225)); [T.paste(i.resize((180, 225), Image.LANCZOS), (k % n*180, k//n*225)) for k, i in enumerate(I)]; T.save(out, quality=90)
