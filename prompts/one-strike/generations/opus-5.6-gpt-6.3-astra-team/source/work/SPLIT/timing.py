"""S06 clock. mm / blade frame. frame -> sim time (D/U) and edge position. Speed of the cut: RATE diameters per frame, easing up to RATE2 for the last third (time wakes up)."""
import math, json, os
D=7.0; CONTACT=24; RATE=.060; N=108
RATE2,FA,FB=(.060,66,95)
_p=os.path.join(os.path.dirname(os.path.abspath(__file__)),"clock.json")
if os.path.exists(_p): globals().update(json.load(open(_p)))       # {"RATE2":.12,...}
def _r(f):
    u=min(1,max(0,(f-FA)/(FB-FA))); return RATE+(RATE2-RATE)*u*u*(3-2*u)
def X(f):
    """diameters the edge has moved since first contact (negative before)"""
    if f<=FA: return (f-CONTACT)*RATE
    n=64; h=(f-FA)/n; return (FA-CONTACT)*RATE+h*sum(_r(FA+(i+.5)*h) for i in range(n))
def tlin(f,gap): return gap+X(f)
def simT(f,gap):
    t=tlin(f,gap); a=gap*.55
    return t if t>a else a*math.exp((t-a)/a)
def edge(f): return -D/2+X(f)*D                               # along the cut direction, from the drop centre
def frame_dump(f,gap,dT,nmax):
    """fractional dump number (mesh.py blends the two neighbours), no shift: water that sticks to the steel must not jitter"""
    return min(float(nmax),max(0.,simT(f,gap)/dT)),0.
def water_x(f,gap=.25):
    """where the water rig (blade frame of the sim) sits along the cut: puts the free drop at rest in the world until the edge touches it"""
    return edge(f)+(simT(f,gap)-tlin(f,gap))*D
