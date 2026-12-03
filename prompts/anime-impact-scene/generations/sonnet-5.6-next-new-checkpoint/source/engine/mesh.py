"""Procedural meshes. Every mesh is a (V,6) float32 triangle soup: position, normal."""
import math
import numpy as np
from scipy.spatial import ConvexHull
from .core import norm


def _flat(tris, center=None):
    """tris (T,3,3) -> soup with outward flat normals."""
    a, b, c = tris[:, 0], tris[:, 1], tris[:, 2]
    n = np.cross(b - a, c - a)
    if center is None:
        center = tris.reshape(-1, 3).mean(0)
    mid = (a + b + c) / 3
    flip = np.einsum('ij,ij->i', n, mid - center) < 0
    tris = tris.copy()
    tris[flip] = tris[flip][:, [0, 2, 1]]
    n[flip] *= -1
    n = norm(n)
    out = np.zeros((len(tris), 3, 6), 'f4')
    out[:, :, :3] = tris
    out[:, :, 3:] = n[:, None, :]
    return out.reshape(-1, 6)


def rock(seed, npts=16, squash=1.0):
    """Faceted boulder inside a unit cube [-0.5,0.5]."""
    rng = np.random.default_rng(seed)
    d = norm(rng.normal(size=(npts, 3)))
    r = rng.uniform(0.62, 1.0, size=(npts, 1))
    p = d * r
    p = np.clip(p * 1.25, -1, 1) * 0.5
    p[:, 1] *= squash
    hull = ConvexHull(p)
    return _flat(p[hull.simplices], np.zeros(3))


def box():
    p = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], float)
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    tris = []
    for f in faces:
        tris.append(p[[f[0], f[1], f[2]]])
        tris.append(p[[f[0], f[2], f[3]]])
    return _flat(np.array(tris), np.zeros(3))


def rounded_box(r=0.18, n=5):
    """Smooth rounded cube in [-0.5,0.5]."""
    soup = []
    inner = 0.5 - r
    lin = np.concatenate([np.linspace(-0.5, -inner, n), np.linspace(inner, 0.5, n)])
    for axis in range(3):
        for side in (-0.5, 0.5):
            u_ax, v_ax = [a for a in range(3) if a != axis]
            grid = np.zeros((len(lin), len(lin), 6))
            for i, u in enumerate(lin):
                for j, v in enumerate(lin):
                    p = np.zeros(3)
                    p[axis] = side
                    p[u_ax] = u
                    p[v_ax] = v
                    q = np.clip(p, -inner, inner)
                    nn = norm(p - q)
                    grid[i, j, :3] = q + nn * r
                    grid[i, j, 3:] = nn
            for i in range(len(lin) - 1):
                for j in range(len(lin) - 1):
                    a, b, c, d = grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]
                    soup += [a, b, c, a, c, d]
    return np.array(soup, 'f4')


def sphere(nu=24, nv=16):
    def pt(i, j):
        th = 2 * math.pi * i / nu
        ph = math.pi * j / nv
        p = np.array([math.sin(ph) * math.cos(th), math.cos(ph), math.sin(ph) * math.sin(th)])
        return np.concatenate([p * 0.5, p])
    soup = []
    for i in range(nu):
        for j in range(nv):
            a, b, c, d = pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)
            soup += [a, b, c, a, c, d]
    return np.array(soup, 'f4')


def cylinder(n=16, r0=0.5, r1=0.5):
    """y from 0 to 1."""
    soup = []
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        c0, s0, c1, s1 = math.cos(a0), math.sin(a0), math.cos(a1), math.sin(a1)
        slope = r0 - r1
        n0 = norm([c0, slope, s0])
        n1 = norm([c1, slope, s1])
        A = [c0 * r0, 0, s0 * r0, *n0]
        B = [c1 * r0, 0, s1 * r0, *n1]
        C = [c1 * r1, 1, s1 * r1, *n1]
        D = [c0 * r1, 1, s0 * r1, *n0]
        soup += [A, B, C, A, C, D]
        if r1 > 0:
            soup += [[0, 1, 0, 0, 1, 0], D, C]
        if r0 > 0:
            soup += [[0, 0, 0, 0, -1, 0], B, A]
    return np.array(soup, 'f4')


def tube(points, radii, n=14, cap=True, squash=None):
    """Smooth lofted tube through points (parallel transport). squash: (K,2) cross-section scale."""
    P = np.asarray(points, float)
    K = len(P)
    R = np.broadcast_to(np.asarray(radii, float), (K,))
    if squash is None:
        squash = np.ones((K, 2))
    squash = np.broadcast_to(np.asarray(squash, float), (K, 2))
    T = np.zeros_like(P)
    T[1:-1] = P[2:] - P[:-2]
    T[0] = P[1] - P[0]
    T[-1] = P[-1] - P[-2]
    T = norm(T)
    ref = np.array([0.0, 0.0, 1.0])
    if abs(np.dot(ref, T[0])) > 0.9:
        ref = np.array([1.0, 0.0, 0.0])
    X = norm(np.cross(T[0], ref))
    rings = []
    for k in range(K):
        X = norm(X - T[k] * np.dot(X, T[k]))
        Z = np.cross(T[k], X)
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        sx, sz = squash[k]
        off = np.outer(np.cos(a) * sx, X) + np.outer(np.sin(a) * sz, Z)
        nrm = norm(np.outer(np.cos(a) / max(sx, 1e-3), X) + np.outer(np.sin(a) / max(sz, 1e-3), Z))
        rings.append(np.concatenate([P[k] + off * R[k], nrm], axis=1))
    soup = []
    for k in range(K - 1):
        for i in range(n):
            j = (i + 1) % n
            a, b, c, d = rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]
            soup += [a, b, c, a, c, d]
    if cap:
        for k, sgn in ((0, -1), (K - 1, 1)):
            # rounded cap
            if R[k] < 1e-4:
                continue
            tip = P[k] + T[k] * sgn * R[k] * 0.45 * min(squash[k])
            tipv = np.concatenate([tip, T[k] * sgn])
            for i in range(n):
                j = (i + 1) % n
                a, b = rings[k][i], rings[k][j]
                soup += [tipv, a, b]
    return np.array(soup, 'f4')


def ribbon(points, side, widths):
    """Cloth strip. points (K,3), side (K,3) unit width direction, widths (K,)."""
    P = np.asarray(points, float)
    S = np.asarray(side, float)
    W = np.asarray(widths, float)[:, None]
    L = P - S * W * 0.5
    Rr = P + S * W * 0.5
    T = np.gradient(P, axis=0)
    N = norm(np.cross(T, S))
    soup = []
    for k in range(len(P) - 1):
        a = np.concatenate([L[k], N[k]])
        b = np.concatenate([Rr[k], N[k]])
        c = np.concatenate([Rr[k + 1], N[k + 1]])
        d = np.concatenate([L[k + 1], N[k + 1]])
        soup += [a, b, c, a, c, d]
    return np.array(soup, 'f4')


def merge(*meshes):
    return np.concatenate(meshes, axis=0).astype('f4')


def transform(m, R=None, t=(0, 0, 0), s=(1, 1, 1)):
    """Bake a transform into a mesh copy."""
    if R is None:
        R = np.eye(3)
    s = np.broadcast_to(np.asarray(s, float), (3,))
    out = m.copy()
    out[:, :3] = (m[:, :3] * s) @ R.T + np.asarray(t)
    out[:, 3:] = norm((m[:, 3:] / s) @ R.T)
    return out
