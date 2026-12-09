# hue-bin / brightness rule from the brief
import numpy as np
def metrics(rgb):
    a = rgb.astype(np.float32) / 255.0
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.zeros_like(mx)
    nz = d > 1e-6
    i = nz & (mx == r); h[i] = ((g - b)[i] / d[i]) % 6
    i = nz & (mx == g) & (mx != r); h[i] = (b - r)[i] / d[i] + 2
    i = nz & (mx == b) & (mx != r) & (mx != g); h[i] = (r - g)[i] / d[i] + 4
    h = h * 60.0
    sel = (s >= 0.35) & (mx >= 0.25)
    hist = np.bincount((h[sel] // 30).astype(int) % 12, minlength=12) / mx.size
    return int((hist >= 0.03).sum()), float(mx.mean()), hist
