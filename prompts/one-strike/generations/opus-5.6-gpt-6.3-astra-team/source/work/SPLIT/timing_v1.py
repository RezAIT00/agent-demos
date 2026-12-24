"""S06 clock. All in mm / blade frame. frame -> sim time (in D/U) and where the edge is in the world (drop hangs at P0)."""
import math, numpy as np
D=7.0; CONTACT=24; RATE=.060; N=108
def tlin(f,gap): return gap+(f-CONTACT)*RATE
def simT(f,gap):
    t=tlin(f,gap); a=gap*.55
    return t if t>a else a*math.exp((t-a)/a)
def edge(f): return -(D/2-(f-CONTACT)*RATE*D)                 # edge position along ex relative to the drop centre
def frame_dump(f,gap,dT,nmax):
    """nearest stored dump, and the small shift (mm) that puts it exactly where time says"""
    T=simT(f,gap); n=min(nmax,max(0,int(round(T/dT)))); return n,-(T-n*dT)*D
