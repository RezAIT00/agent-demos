"""chkplates.py [since HH:MM]: are all 45 plates new, full size, free of white discs and jumps? + sheet tests/plates.jpg"""
import os, sys, time, numpy as np
from PIL import Image, ImageDraw
P = "{{FOLDER}}/plates/kaleido/"; since = sys.argv[1] if len(sys.argv) > 1 else "00:00"; bad = []; S = {}; W = Image.new("RGB", (9*200, 5*250))
for i, n in enumerate(range(1216, 1261)):
    f = P+"p_%d.png" % n; e = P+"p_%d.exr" % n
    if not (os.path.exists(f) and os.path.exists(e)): bad.append((n, "missing")); continue
    for q in (f, e):
        t = time.strftime("%H:%M", time.localtime(os.path.getmtime(q)))
        if t < since: bad.append((n, "old "+t+q[-4:]))
    im = Image.open(f).convert("RGB")
    if im.size != (1080, 1350): bad.append((n, im.size))
    a = np.asarray(im).astype(np.float32); w = int((a.min(2) > 250).sum()); S[n] = a[::10, ::10]
    if w > 400: bad.append((n, "white px %d" % w))
    k = im.resize((200, 250)); ImageDraw.Draw(k).text((3, 3), str(n), fill="white"); W.paste(k, (i%9*200, i//9*250))
d = {n: float(abs(S[n]-S[n-1]).mean()) for n in S if n-1 in S}; print("change per frame: min %.1f max %.1f at %s" % (min(d.values()), max(d.values()), max(d, key=d.get))); W.save("tests/plates.jpg", quality=90); print("PROBLEMS" if bad else "all 45 ok", bad[:20])
