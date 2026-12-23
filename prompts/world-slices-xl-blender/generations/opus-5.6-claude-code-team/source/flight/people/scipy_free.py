import numpy as np
def _k(s):
    r = max(1, int(3 * s)); x = np.arange(-r, r + 1); k = np.exp(-x * x / 2 / s / s); return k / k.sum(), r
def smooth2(a, su, sv, wrap=False):
    k, r = _k(su); p = np.pad(a, ((r, r), (0, 0)), "edge"); a = sum(k[i] * p[i:i + a.shape[0]] for i in range(2 * r + 1))
    k, r = _k(sv); p = np.pad(a, ((0, 0), (r, r)), "wrap" if wrap else "edge"); return sum(k[i] * p[:, i:i + a.shape[1]] for i in range(2 * r + 1))
