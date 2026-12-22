"""numpy-only stand-ins for scipy's CubicSpline and PchipInterpolator (Blender's Python cannot load the project's scipy)"""
import numpy as np
class _H:
    def _set(s, x, y, m): s.x, s.y, s.m = x, y, m
    def __call__(s, t, nu=0):
        t = np.asarray(t, float); i = np.clip(np.searchsorted(s.x, t, "right") - 1, 0, len(s.x) - 2); h = (s.x[i + 1] - s.x[i])[..., None]; u = ((t - s.x[i])[..., None]) / h; a, b, c, d = s.y[i], s.y[i + 1], s.m[i] * h, s.m[i + 1] * h
        if nu == 0: return a * (1 + 2 * u) * (1 - u) ** 2 + c * u * (1 - u) ** 2 + b * u * u * (3 - 2 * u) - d * u * u * (1 - u)
        if nu == 1: return (6 * u * (u - 1) * (a - b) + c * (1 - u) * (1 - 3 * u) + d * u * (3 * u - 2)) / h
        return ((12 * u - 6) * (a - b) + c * (6 * u - 4) + d * (6 * u - 2)) / h ** 2
class CubicSpline(_H):
    def __init__(s, x, y, bc_type="not-a-knot"):
        x, y = np.asarray(x, float), np.asarray(y, float); n = len(x); h = np.diff(x); D = np.diff(y, axis=0) / h[:, None]; A = np.zeros((n, n)); b = np.zeros_like(y); bc = (bc_type, bc_type) if isinstance(bc_type, str) else bc_type
        for i in range(1, n - 1): A[i, i - 1], A[i, i], A[i, i + 1] = h[i], 2 * (h[i - 1] + h[i]), h[i - 1]; b[i] = 3 * (h[i] * D[i - 1] + h[i - 1] * D[i])
        for e, (i, j, k, q) in enumerate(((0, 1, 0, 1), (n - 1, n - 2, n - 2, n - 3))):
            if isinstance(bc[e], str) and bc[e] == "natural" or (bc[e] == "not-a-knot" and n < 4): A[i, i], A[i, j] = 2, 1; b[i] = 3 * D[k]
            elif isinstance(bc[e], str): ha, hb = h[k], h[k - 1 if e else 1]; A[i, i], A[i, j] = hb, ha + hb; b[i] = ((ha + 2 * (ha + hb)) * hb * D[k] + ha ** 2 * D[k - 1 if e else 1]) / (ha + hb)
            else: A[i, i] = 1; b[i] = bc[e][1]
        s._set(x, y, np.linalg.solve(A, b))
class PchipInterpolator(_H):
    def __init__(s, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); h = np.diff(x)[:, None]; D = np.diff(y, axis=0) / h; m = np.zeros_like(y); w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; ok = D[1:] * D[:-1] > 0
        with np.errstate(all="ignore"): v = (w1 + w2) / (w1 / D[:-1] + w2 / D[1:])
        m[1:-1] = np.where(ok, v, 0); s._set(x, y, m)
if __name__ == "__main__":
    import scipy.interpolate as S; r = np.random.default_rng(0); x = np.cumsum(r.uniform(.2, 1, 9)); y = r.normal(0, 1, (9, 3)); t = np.linspace(x[0], x[-1], 500)
    for bc in ("not-a-knot", "natural", ((1, np.ones(3)), "natural"), ("natural", (1, np.ones(3)))): ref = S.CubicSpline(x, y, bc_type=tuple(q if not isinstance(q, str) or q != "natural" else (2, np.zeros(3)) for q in bc) if not isinstance(bc, str) else bc); q = CubicSpline(x, y, bc); print(str(bc)[:40], [float(abs(q(t, k) - ref(t, k)).max()) for k in (0, 1, 2)], float(abs(q(3.3) - ref(3.3)).max()))
    q = PchipInterpolator(x, y); print("pchip inner", float(abs(q(t) - S.PchipInterpolator(x, y)(t))[(t > x[1]) & (t < x[-2])].max()))
