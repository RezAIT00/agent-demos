"""S04 layout shared by the clay preview and the shot. numpy only."""
import numpy as np
nz=lambda a:np.asarray(a,float)/np.linalg.norm(a)
T0=np.array([-1.45,-.25,1.02]); ZS=nz([-.925,.33,-.175]); ROLL=np.radians(26)
def frame():
    out=nz(np.cross([0,0,-1.],np.cross(ZS,[0,0,-1.])));                      # placeholder, replaced below
    away=nz(np.cross([0,0,1.],-ZS)*1.); away=away if away[1]>0 else -away; up=nz(np.cross(-ZS,away)); up=up if up[2]>0 else -up
    c,s=np.cos(ROLL),np.sin(ROLL); X=nz(away*c-up*s); Y=nz(np.cross(ZS,X)); return np.stack([X,Y,ZS],1)
M=frame()
def w(p): return np.asarray(p,float)@M.T+T0
def sst(a,b,x): x=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return x*x*(3-2*x)
N=66
CLICK=10                                                                    # guard pops free over frames 10-12
def travel(f):
    """metres the sword has left the scabbard at film frame f (4 ms per frame): press, held beat, click, heavy pull"""
    f=np.asarray(f,float); creep=.0004*sst(3.5,7,f)
    pop=np.interp(f,[10,10.5,11,11.5,12,12.5,13,13.5,14,15,16,17],[0,.0010,.0037,.0060,.0070,.0069,.0064,.00615,.00622,.0066,.0067,.0067])
    u=np.clip((f-17)/(78-17),0,1); return creep+pop+.152*(u*u*(3-2*u))
def push(f):
    """thumb: hovers, lands on the rim (f3), presses, follows the guard for 5.5 mm, then lets go. negative = lifted off"""
    f=np.asarray(f,float); return np.minimum(travel(np.minimum(f,17)),.0055)-.0021*(1-sst(-2,3.2,f))-.0018*sst(19,34,f)-.0022*sst(30,64,f)
def squash(f): return .12*sst(2.4,3.6,f)+.88*sst(3.4,7.5,f)-.72*sst(10,11.6,f)-.28*sst(13,20,f)
def grab(f): return .55*(1-sst(-3,7.5,f))                                 # right hand still closing: weight of open2
def cam(f):
    s=sst(-6,72,f); tgt=w([-.004,-.014,-.004])+np.array([.004+.024*s,0,.004]); d=nz([.10-.12*s,-1.,.24-.05*s]); dist=.545-.06*s; return tgt+d*dist,tgt,100.
def sword_angle(f): return travel(f)/3.94
