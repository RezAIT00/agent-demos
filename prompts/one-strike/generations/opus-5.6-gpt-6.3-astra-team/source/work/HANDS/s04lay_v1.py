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
def travel(f):
    """metres the sword has left the scabbard at film frame f (4 ms per frame)"""
    f=np.asarray(f,float); creep=.0004*sst(2,9.6,f); pop=.0053*sst(9.8,12.4,f)-.0002*sst(9.8,10.8,f); q=np.maximum(f-12.4,0); jolt=.0007*np.exp(-q/2.4)*np.sin(q*1.55)
    u=np.clip((f-16)/(80-16),0,1); pull=.155*(u*u*(3-2*u)); return creep+pop+jolt+pull
def push(f): return np.clip(np.interp(f,[2,9.8],[0,.0004])*(f<9.8)+(f>=9.8)*(travel(np.minimum(f,16))),0,.0060)
def cam(f):
    s=sst(-6,72,f); tgt=w([-.004,-.014,-.004])+np.array([.004+.024*s,0,.004]); d=nz([.10-.12*s,-1.,.24-.05*s]); dist=.545-.06*s; return tgt+d*dist,tgt,100.
def sword_angle(f): return travel(f)/3.94
