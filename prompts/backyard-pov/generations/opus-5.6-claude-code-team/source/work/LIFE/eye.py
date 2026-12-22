"""camera helper: project world points through core/camera.json. no bpy."""
import os, sys, json, numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, R + "/core"); import layout as L
C = np.array(json.load(open(R + "/core/camera.json"))["data"], float)
def rot(q): w, x, y, z = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y)], [2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x)], [2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]])
def row(f): f = float(np.clip(f, 1, len(C))); i = min(int(f) - 1, len(C) - 2); k = f - 1 - i; a, b = C[i], C[i + 1].copy(); b[3:7] *= 1 if a[3:7] @ b[3:7] > 0 else -1; r = a * (1 - k) + b * k; r[3:7] /= np.linalg.norm(r[3:7]); return r
def proj(f, p):
    """-> px x, px y (1920x1080, origin top left), distance along the view, pixels per metre there. x is nan behind the eye"""
    r = row(f); v = rot(r[3:7]).T @ (np.asarray(p, float) - r[:3]); d = -v[2]; k = 960 / np.tan(np.radians(r[7]) / 2)
    return (960 + k * v[0] / d, 540 - k * v[1] / d, d, k / d) if d > .01 else (float("nan"), float("nan"), d, 0)
def unproj(f, px, py, d):
    """world point at pixel px,py, d metres along the view"""
    r = row(f); k = 960 / np.tan(np.radians(r[7]) / 2); return r[:3] + rot(r[3:7]) @ np.array([(px - 960) / k * d, (540 - py) / k * d, -d])
def seen(f, p, m=0): x, y, d, s = proj(f, p); return d > .01 and -m < x < 1920 + m and -m < y < 1080 + m
def spans(p, m=0):
    """list of (first frame, last frame, px size of 1 cm at the middle) while p is inside the picture"""
    o, a = [], None
    for f in range(1, 1802):
        s = f <= 1800 and seen(f, p, m)
        if s and a is None: a = f
        if not s and a: o.append((a, f - 1, round(proj((a + f - 1) / 2, p)[3] / 100, 2))); a = None
    return o
if __name__ == "__main__":
    P = dict(tree_low=(-1.75, 8.35, 1.48), feeder_wish=(1.5, 10, 1.4), lawn_bird=(.6, 9.5, -.1), lawn_l=(-1.8, 8.5, -.1), fence_rear=(1, 17, 1.65), fence_r=(8, 10, 1.65), shed=(6.3, 14.9, 2.2), bed_left=(-6.9, 9, .5), hero_mid=(-3.4, 9.6, 5), sky=(6, 40, 45), tree2=(2.6, 14.7, 3.5), patio_tab=(2.5, 2.1, .6), roof=(3, .4, 2.8))
    for n, p in P.items(): print(n, p, [(f"{(a-1)/30:.1f}-{(b-1)/30:.1f}s", s) for a, b, s in spans(p)])
