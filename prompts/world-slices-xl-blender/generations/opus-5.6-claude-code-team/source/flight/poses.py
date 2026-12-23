"""Where the eight wedges are. plain(k, gap, th, lift) = lib's wedge_matrix. free(k, r, z, th, phi): pivot point (0, YC) of the land at radius r and height z, tilted th degrees, spun phi degrees in its own plane.
SHELL: eight 45 degree slices are exactly the side faces of a square antiprism. Four hang tip down, the four between them tip up, the edges meet and the world is closed all round."""
import numpy as np
HINGE = 1200 * np.cos(np.pi / 8); YC = 700.; ARM = HINGE - YC
def _x(t): c, s = np.cos(t), np.sin(t); return np.array([[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1.]])
def _z(t): c, s = np.cos(t), np.sin(t); return np.array([[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]])
def _t(x, y, z): m = np.eye(4); m[:3, 3] = x, y, z; return m
def free(k, r, z, th, phi=0., slide=0.): return _z(-np.radians(45. * k)) @ _t(slide, r, z) @ _x(np.radians(th)) @ _z(np.radians(phi)) @ _t(0, -YC, 0)
def hinge(gap, th, lift=0.): a = np.radians(th); return gap + HINGE - ARM * np.cos(a), lift - ARM * np.sin(a)      # (r, z) of the pivot for a plain rim fold
def plain(k, gap, th, lift=0.): r, z = hinge(gap, th, lift); return free(k, r, z, th)
A_ = 1200 * np.sin(np.pi / 8); TILT = np.degrees(np.arcsin((A_ * np.sqrt(2) - A_) / HINGE)); HALF_H = HINGE * np.cos(np.radians(TILT)) / 2      # base half length = inner radius at the base (square), tilt of the faces, half height
def shell(k, tip_up, zc, g=24.):
    """(r, z, th, phi) in the closed world. g: how far every slice stays outside the exact solid, the seam is .83 g wide"""
    s = np.sin(np.radians(TILT)); r = A_ + g + ARM * s; dz = HALF_H - ARM * np.cos(np.radians(TILT)); return (r, zc - dz, 90 - TILT, 180.) if tip_up else (r, zc + dz, 90 + TILT, 0.)
if __name__ == "__main__":
    print("tilt", round(TILT, 2), "half height", round(HALF_H, 1), "inner radius", round(A_, 1), "to", round(A_ * 2 ** .5, 1)); import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fmath as fm
    for k, cc in enumerate(fm.CODES): A, t = fm.wedge(cc, 33., 71.); M = plain(k, 33., 71.); assert np.allclose(M[:3, :3], A) and np.allclose(M[:3, 3], t)
    # edges of neighbours in the shell: distance between matching side edges
    for k in range(8):
        a, b = [free(q % 8, *shell(q % 8, (q % 2) == 0, 0., 0.)) for q in (k, k + 1)]; E = lambda M, s, y: (M @ np.array([s * y * np.tan(np.pi / 8), y, 0, 1]))[:3]
        y = np.linspace(100, 1100, 5); pa = np.array([E(a, 1 if k % 2 else -1, q) for q in y]); pb = np.array([E(b, 1 if k % 2 else -1, q) for q in np.linspace(0, 1108.66, 400)]); print(k, "edge gap at g=0:", np.round([np.linalg.norm(pb - q, axis=1).min() for q in pa], 1))
