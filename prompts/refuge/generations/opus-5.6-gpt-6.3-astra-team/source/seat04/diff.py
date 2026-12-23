import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
I = []
for f in range(380, 386):
    im = bpy.data.images.load(r"{{FOLDER}}/seat04/tests/wc_%d.png" % f); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); I.append(a.reshape(h, w, 4)[..., :3].mean(2))
I = np.stack(I); print("STEP mean abs diff", [round(float(np.abs(I[i + 1] - I[i]).mean()), 4) for i in range(5)], "2-frame", [round(float(np.abs(I[i + 2] - I[i]).mean()), 4) for i in range(4)])
fl = np.abs(I[1:-1] - 0.5 * (I[:-2] + I[2:])); print("STEP flicker (deviation from the average of neighbours) mean %.4f p99 %.4f" % (fl.mean(), np.quantile(fl, 0.99)))
