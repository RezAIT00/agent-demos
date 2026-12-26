"""KALEIDO timeline: camera, roll, mirrors, blooms. Pure python, frame-driven."""
import numpy as np
from math import *
F0, F1 = 1210, 1480
FR = np.arange(F0, F1+1)
SLAM = (1261, 1276, 1291); BEAT = (1306, 1321, 1336, 1351, 1366); GRAND = 1381; OPEN = 1426; X_OUT = 1471
R = 34.                 # axis height above the canal
EPS = .05               # lens is this far from the mirrors' hinge line
def ss(x, a=0., b=1.): t = min(1, max(0, (x-a)/(b-a))); return t*t*(3-2*t)
def _speed(f):
    if f <= 1264: return .9
    if f < 1306: return .9+.5*ss(f, 1264, 1300)
    if f < 1381: p = ((f-1306) % 15)/15; return 1.75*(1+.5*cos(2*pi*p))
    if f < 1426: return .75+.98*ss(f, 1392, 1424)+1.2*(1-ss(f, 1381, 1390))
    return 78/45
V = np.array([_speed(f) for f in FR]); k = np.exp(-.5*(np.arange(-5, 6)/2.)**2); k /= k.sum()
S = np.convolve(np.pad(V, 5, mode="edge"), k, "valid"); m = np.array([ss(f, 1414, 1424) for f in FR]); S = S*(1-m)+V*m
Y = np.concatenate([[0], np.cumsum(S[:-1])]); Y -= Y[1261-F0]
def y(f): return float(np.interp(f, FR, Y))
YC = y(1426)+150.                              # city plane (eye's spec: height 150 at 1426, 72 at 1471)
def h(f): return YC-y(f)
def roll(f): return radians(90)*ss(f, 1291, 1440)
GD = 47.                                       # a gate blooms this far ahead of the lens
GY = [y(b)+GD for b in BEAT]
Y_END = y(1381)+32.                            # open end of the mirror tube
def slam(f, hit, dur):
    """0 -> 1 falling faster and faster, hits at `hit`, one small bounce"""
    if f <= hit-dur: return 0.
    if f <= hit: return ((f-hit+dur)/dur)**2.4
    t = f-hit; return 1-.035*exp(-t/2.2)*abs(sin(t*1.05))
def leaf(f):
    """fold angle of the two leaves below the horizon: 0 = one flat ceiling, 60 deg = six cities"""
    return radians(60)*slam(f, SLAM[1], 12)
def ceil_h(f): return 215*(1-slam(f, SLAM[0], 30)) if f < SLAM[0] else 2.2*exp(-(f-SLAM[0])/1.6)*abs(sin((f-SLAM[0])*1.25))
def bloom(f, b, over=1.6, up=7.):
    t = min(1, max(0, (f-b+4)/up)); t -= 1; return t*t*((over+1)*t+over)+1
def lake(f): return 20*ss(f, 1410, 1428)       # black circle, world radius on the city plane
def wave(f):
    """radius where my mandala ends and the eye's plate begins (world units on the city plane)"""
    if f < 1430: return 20.*ss(f, 1410, 1428)
    return 20+62*ss(f, 1430, 1468)**1.25
if __name__ == "__main__":
    for f in (1216, 1246, 1261, 1276, 1291, 1306, 1321, 1336, 1351, 1366, 1381, 1400, 1426, 1440, 1451, 1461, 1467, 1471): print(f, "y %.1f v %.2f h %.1f roll %.0f lake %.1f wave %.1f px %.0f" % (y(f), S[f-F0], h(f), degrees(roll(f)), lake(f), wave(f), 900*wave(f)/h(f)))
    print("YC", YC, "Y_END", Y_END, "GY", GY)
