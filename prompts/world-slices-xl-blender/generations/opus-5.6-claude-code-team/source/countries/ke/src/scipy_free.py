import numpy as np
def cr(P, n):
    """catmull-rom through points, n samples"""
    P = np.asarray(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); u = np.linspace(0, len(P)-1-1e-9, n); i = u.astype(int); t = (u-i)[:, None]; a, b, c, d = Q[i], Q[i+1], Q[i+2], Q[i+3]
    return .5*((2*b) + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3)
