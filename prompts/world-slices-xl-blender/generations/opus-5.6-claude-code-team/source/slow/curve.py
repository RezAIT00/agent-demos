"""Timing of the slow version. rate = film frames of the fast film per 1/30 s. Writes slow/timing.json: for each 60 fps picture the position in the fast film (1..2222, 2222 = 1)."""
import json,numpy as np
from scipy.ndimage import gaussian_filter1d as G, maximum_filter1d as MX
N=2221; r=np.array(sum([json.load(open(f"slow/scan_{c}.json")) for c in "abc"],[]))
med,p90=r[:,3].copy(),r[:,4].copy()
d=json.load(open("renders/frames/flight.json")); C=np.array([e["cam"] for e in d]); Q=C[:,3:7]/np.linalg.norm(C[:,3:7],axis=1,keepdims=True)
w=np.degrees(2*np.arccos(np.clip(np.abs((np.roll(Q,-1,0)*Q).sum(1)),0,1)))*30
sf=np.array([e["scene_frame"] for e in d])
for x in (med,p90): x[2036:2047]=np.interp(np.arange(2036,2047),[2035,2047],[x[2035],x[2047]])
w[2036:2047]=0
M=np.sqrt(np.clip(med,1,None)*np.clip(p90,1,None))                 # how fast the picture runs, px per fast frame
D=np.maximum(M/38.,w/36.)                                          # 1 = what a calm eye still follows
D=G(MX(D,5,mode="wrap"),7,mode="wrap")
rate=np.clip(.80*np.clip(D,.25,None)**-.68,.40,.86)
f=np.arange(1,N+1)
# the ending and the slice keep their tempo: music (chord on the eclipse, hit on the slam, onset on the slice) stays locked
keep=np.interp(f,[0,34,60,1700,1770,N+1],[1,1,0,0,1,1])
fold=np.interp(f,[1470,1530,1760],[0,1,1]); rate=rate*(1-fold)+np.clip(rate,.60,.88)*fold
rate=np.exp(G(np.log(rate),9,mode="wrap")); rate=rate**(1-keep)
rate=np.exp(G(np.log(rate),4,mode="wrap"))
# time of each fast frame
t=np.concatenate([[0],np.cumsum(1/rate)])/30; T=t[-1]; n=2*int(round(T*30)); 
pos=np.interp(np.arange(n)*T/n,t,np.arange(1,N+2)); json.dump(dict(fps=60,n=n,sec=n/60,pos=[round(float(p),4) for p in pos]),open("slow/timing.json","w"))
tt=lambda a:float(np.interp(a,np.arange(1,N+2),t))
seg=[("open",1,146),("jp",146,325),("eg",325,488),("is",488,658),("br",658,826),("us",826,1001),("in",1001,1174),("au",1174,1327),("ke",1327,1488),("fold",1488,1775),("end",1775,2222)]
for nme,a,b in seg:
    s=slice(a-1,b-1); print(f"{nme:5s} {(b-a)/30:5.1f} s -> {tt(b)-tt(a):5.1f} s  x{(tt(b)-tt(a))*30/(b-a):.2f} | rate {rate[s].min():.2f}-{rate[s].max():.2f} | picture px/s p90 {np.percentile(M[s],90)*30:5.0f} -> {np.percentile(M[s]*rate[s],90)*30:5.0f} | turn deg/s p90 {np.percentile(w[s],90):3.0f} -> {np.percentile(w[s]*rate[s],90):3.0f}, max {w[s].max():3.0f} -> {(w[s]*rate[s]).max():3.0f}")
print("total",T,n,"eclipse->slam",tt(2173)-tt(1775),"slam->slice",T-tt(2173)+tt(31), "fast",(2173-1775)/30,(2221-2173+31)/30, "max rate change per 1/30 s",np.abs(np.diff(np.log(rate))*rate[1:]).max())
print("step per picture",np.diff(pos).min(),np.diff(pos).max())
