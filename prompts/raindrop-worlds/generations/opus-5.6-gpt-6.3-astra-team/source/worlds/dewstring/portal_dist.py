# copy of the timing part of shared/portal.py (no bpy)
import math
HX, HY = .6, .75
def _ease(x): x = min(1, max(0, x)); return x*x*(3-2*x)
_COV = [(-60, .06), (-45, .12), (-32, .24), (-20, .45), (-12, .80), (-8, 1.12), (-4, 1.75), (-1, 2.6)]
def coverage(f, X):
    """diameter of the drop / frame width (contract: .12 at X-45, .45 at X-20, everything from X-4)"""
    t = f-X; P = _COV
    if t <= P[0][0]: return P[0][1]*math.exp((t-P[0][0])*.045)
    if t >= P[-1][0]: return P[-1][1]
    i = max(k for k in range(len(P)) if P[k][0] <= t); L = [(a, math.log(b)) for a, b in P]
    def slope(k):
        if k == 0: return (L[1][1]-L[0][1])/(L[1][0]-L[0][0])
        if k == len(L)-1: return (L[-1][1]-L[-2][1])/(L[-1][0]-L[-2][0])
        return (L[k+1][1]-L[k-1][1])/(L[k+1][0]-L[k-1][0])
    a, b = L[i], L[i+1]; h = b[0]-a[0]; u = (t-a[0])/h; m0, m1 = slope(i)*h, slope(i+1)*h
    return math.exp((2*u**3-3*u*u+1)*a[1]+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*b[1]+(u**3-u*u)*m1)
def distance(f, X, radius):
    """camera to drop centre so that the drop has its contract size at frame f (works for f < X-45 too)"""
    t = coverage(f, X)*HX; return radius*math.sqrt(1+1/(t*t))
