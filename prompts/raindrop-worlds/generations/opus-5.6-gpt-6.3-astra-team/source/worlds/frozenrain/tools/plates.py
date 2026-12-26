"""all 45 plates: there, full size, newer than the published blend, exr too, no odd jump between neighbours"""
import os, numpy as np
from PIL import Image
D = "{{FOLDER}}/plates/frozenrain/"; T = os.path.getmtime("{{FOLDER}}/worlds/frozenrain/frozenrain.blend"); bad = []; I = []
for f in range(916, 961):
    p = D+"p_%04d.png" % f; e = p[:-4]+".exr"
    if not (os.path.exists(p) and os.path.exists(e)): bad.append((f, "missing")); continue
    im = Image.open(p); im.load()
    if im.size != (1080, 1350): bad.append((f, im.size))
    if min(os.path.getmtime(p), os.path.getmtime(e)) < T: bad.append((f, "older than the blend"))
    if os.path.getsize(e) < 1e6: bad.append((f, "exr small"))
    I.append(np.asarray(im.convert("RGB").resize((216, 270), Image.BOX), float))
d = [float(np.abs(a-b).mean()) for a, b in zip(I, I[1:])]; m = [float(x.mean()) for x in I]
print("PLATES", len(I), "of 45, problems:", bad or "none", "| step to next frame: median %.2f, largest %.2f at %d" % (np.median(d), max(d), 917+int(np.argmax(d))), "| brightness %.1f to %.1f" % (min(m), max(m)))
W = Image.new("RGB", (216*8, 270)); [W.paste(Image.fromarray(I[i].astype("uint8")), (216*k, 0)) for k, i in enumerate((0, 6, 12, 18, 25, 32, 38, 44)) if i < len(I)]; W.save("{{FOLDER}}/worlds/frozenrain/tests/plates.jpg", quality=92)
