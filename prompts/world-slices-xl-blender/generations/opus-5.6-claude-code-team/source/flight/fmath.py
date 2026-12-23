"""Rig maths of lib/wscommon.py in plain numpy, plus spline helpers. No bpy."""
import numpy as np, math
CODES = ["jp", "eg", "is", "br", "us", "in", "au", "ke"]
R, R_IN, HALF = 1200., 60., math.radians(22.5); HINGE = R * math.cos(HALF); GAP = 150.; GATE_R = 700.
GATE_Z = dict(jp=45., eg=-32., br=-28., us=15., au=15., ke=-30., **{"is": 15., "in": -32.}); SEG = {c: (151 + 150 * i, 300 + 150 * i) for i, c in enumerate(CODES)}
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def wedge(cc, gap=0., fold=0., lift=0.):
    """fold in degrees -> (R, t) with world = R @ local + t"""
    k = CODES.index(cc); A = rz(-math.radians(45 * k)); B = rx(math.radians(fold)); return A @ B, A @ (np.array([0, gap + HINGE, lift]) + B @ np.array([0, -HINGE, 0]))
def gate(cc, side):
    s = -1. if side == "in" else 1.; z = GATE_Z[cc] if side == "in" else GATE_Z[CODES[(CODES.index(cc) + 1) % 8]]
    al = np.array([s * math.sin(HALF), math.cos(HALF), 0]); out = np.array([s * math.cos(HALF), -math.sin(HALF), 0])
    return al * GATE_R + out * (GAP * math.sin(HALF)) + [0, 0, z], out * (1. if side == "out" else -1.)
def ease(x): x = np.clip(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10)
def ss(a, b, x): return ease((np.asarray(x, float) - a) / (b - a))
def az(a, r=1., z=0.): a = math.radians(a); return np.array([r * math.sin(a), r * math.cos(a), z])
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def gauss(a, s, closed=False):
    if s <= 0: return a
    r = int(4 * s) + 1; k = np.exp(-np.arange(-r, r + 1) ** 2 / 2 / s / s); k /= k.sum(); a = np.asarray(a, float)
    if closed: p = np.concatenate([a[-r:], a, a[:r]])
    else: p = np.concatenate([2 * a[:1] - a[r:0:-1], a, 2 * a[-1:] - a[-2:-r - 2:-1]])     # odd reflection keeps the end point and slope
    return sum(k[i] * p[i:i + len(a)] for i in range(2 * r + 1))
def quat(F, U):
    """Blender camera quaternions (w, x, y, z): looks along F, up U. (n,3) arrays, sign-continuous."""
    z = -unit(F); x = unit(np.cross(U, z)); y = np.cross(z, x); M = np.stack([x, y, z], -1); q = np.empty((len(F), 4))
    for i, m in enumerate(M):
        t = np.trace(m)
        if t > 0: s = math.sqrt(t + 1) * 2; v = (s / 4, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s)
        else:
            a = int(np.argmax(np.diag(m))); b, c = (a + 1) % 3, (a + 2) % 3; s = math.sqrt(max(1e-12, 1 + m[a, a] - m[b, b] - m[c, c])) * 2; v = [0] * 4; v[0] = (m[c, b] - m[b, c]) / s; v[1 + a] = s / 4; v[1 + b] = (m[b, a] + m[a, b]) / s; v[1 + c] = (m[c, a] + m[a, c]) / s
        q[i] = v
        if i and q[i] @ q[i - 1] < 0: q[i] = -q[i]
    return q
