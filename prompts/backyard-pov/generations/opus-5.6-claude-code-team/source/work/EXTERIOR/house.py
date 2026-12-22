"""Measurements shared by the texture painters and the Blender build. World metres. No bpy."""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),'core')); import layout as L, numpy as np
X0,X1=L.HOUSE_EXT['x0'],L.HOUSE_EXT['x1']; ZB,EXPO,NC=-.030,.1500,18; ZT=ZB+NC*EXPO      # siding bottom, exposure, courses
MZ0,MZ1=-.06,2.72                                                                        # wall map: x X0..X1, z MZ0..MZ1
def rect(w): return (w['x']-w['w']/2,w['x']+w['w']/2,w['z0'],w['z1'])
WL,WK=rect(L.WIN_LIVING),rect(L.WIN_KITCHEN); CAS=.082
DOORH=(-.516,.516,-1.,2.092)
# holes in the siding: door, then windows incl. most of their casing (casing laps 15 mm over the siding)
HOLES=[DOORH]+[(a-CAS+.015,b+CAS-.015,c-.055,d+CAS-.015) for a,b,c,d in (WL,WK)]
def joints():
    """board ends per course, staggered, from a fixed seed"""
    r=np.random.default_rng(21); out=[]; prev=[]
    for i in range(NC):
        for _ in range(60):
            x=X0+r.uniform(.8,3.4); js=[]
            while x<X1-.5: js.append(x); x+=r.uniform(2.3,3.66)
            ok=all(abs(a-b)>.35 for a in js for b in prev) and all(not(h[0]-.12<a<h[1]+.12 and h[2]<ZB+(i+.5)*EXPO<h[3]) for a in js for h in HOLES)
            if ok: break
        out.append(js); prev=js
    return out
JOINTS=joints()
# wall things
LIGHTX,LIGHTZ=-.83,1.83; BIB=(1.25,.44); OUTLET=(.92,.32); METER=(6.20,1.52); DRYER=(5.40,.36); AC=(-5.35,-4.50,.30,1.15); DSP=[-5.45,7.22]
# what others stand on the slab: (x, y, radius) and the door mat
POTS=[(-.95,.27,.145),(-1.18,.62,.10),(-2.95,3.20,.185),(-2.52,3.33,.115),(-3.32,3.02,.125),(-3.02,2.83,.115)]
BLOCK=POTS+[(.80,.20,.15),(1.02,.27,.15),(2.69,.40,.15),(2.58,.30,.30),(1.62,3.18,.14),(1.80,.50,.26),(3.48,2.82,.25)]; MAT=(-.30,.33,.20,.65)
def blocked(x,y,r=0.): return (MAT[0]-r<x<MAT[1]+r and MAT[2]-r<y<MAT[3]+r) or any((x-a)**2+(y-b)**2<(c+r)**2 for a,b,c in BLOCK)
# roof
EAVE_Y,EAVE_Z,RIDGE_Y,RIDGE_Z=.535,2.905,-4.5,5.0; RX0,RX1=X0-.30,X1+.30; SLOPE=(RIDGE_Z-EAVE_Z)/(EAVE_Y-RIDGE_Y); RL=float(np.hypot(RIDGE_Z-EAVE_Z,EAVE_Y-RIDGE_Y))
VENTS=[(-2.9,.87),(3.6,.86)]; STACK=(1.05,.62); FLUE=(4.75,.72)   # x, distance up the slope as a fraction
