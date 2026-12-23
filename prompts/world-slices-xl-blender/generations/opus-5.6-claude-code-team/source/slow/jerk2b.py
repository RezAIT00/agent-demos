import numpy as np,json,glob,os
from scipy.ndimage import gaussian_filter1d as G, median_filter
J=[np.load(f"out2/j{k}.npz") for k in range(7)]; r=np.concatenate([j["r"] for j in J]); pos=np.array(json.load(open("timing.json"))["pos"]); n=len(r); step=np.diff(pos)
v=r[:,:-1].reshape(n,84,2)*3      # full-size pixels
nodes=np.array(sorted([float(i) for i in range(1,2223)]+[float(os.path.basename(f)[5:12]) for f in glob.glob("real/film_*.png")]))
k=np.searchsorted(nodes,pos+1e-6)-1; gap=nodes[k+1]-nodes[k]; t=(pos-nodes[k])/gap
vs=np.stack([G(median_filter(v[:,c,a],5),4) for c in range(84) for a in (0,1)],1).reshape(n,84,2)
sp=np.linalg.norm(vs,axis=2); ok=sp>1.5
prog=np.where(ok,(v*vs).sum(2)/np.maximum(sp,1e-3)**2,np.nan)      # 1 = this step is as long as it should be
g=np.nanmedian(prog,axis=1); mag=np.median(sp,axis=1); err=np.abs(g-1)*mag   # px too far / too short at full size
np.savez("out2/jerk.npz",g=g,mag=mag,err=err)
print("step length error: median %.3f  p90 %.3f p99 %.3f"%tuple(np.nanpercentile(np.abs(g-1),[50,90,99])),"| px median %.2f p90 %.2f p99 %.2f"%tuple(np.nanpercentile(err,[50,90,99])))
full=gap[:-1]>.9; t0,t1=t[:-1],t[1:]
print("by place between two rendered frames (gap 1): start t -> step length"); 
for a in np.arange(0,1,.1):
    m=full&(t0>=a)&(t0<a+.1)&(pos[:-1]<1700)&(mag>4); print(f"  {a:.1f}: n {m.sum():4d} step {np.nanmedian(g[m]):.3f} spread {np.nanpercentile(np.abs(g[m]-1),90):.2f}")
m=~full&(mag>4); print("in gaps with real extra frames:",m.sum(),"spread p90",np.nanpercentile(np.abs(g[m]-1),90).round(2))
seg=[("open",1,146),("jp",146,325),("eg",325,488),("is",488,658),("br",658,826),("us",826,1001),("in",1001,1174),("au",1174,1327),("ke",1327,1488),("fold",1488,1775),("end",1775,2222)]
for s,a,b in seg:
    m=(pos[:-1]>=a)&(pos[:-1]<b)&(mag>2); print(f"{s:5s} n {m.sum():4d} speed {np.median(mag[m]):5.1f} px  error p50 {np.nanpercentile(np.abs(g[m]-1),50):.3f} p90 {np.nanpercentile(np.abs(g[m]-1),90):.3f}  px p90 {np.nanpercentile(err[m],90):.2f}")
bad=np.where((np.abs(g-1)>.25)&(err>2.5))[0]; run=[]
for i in bad:
    if run and i-run[-1][1]<=6: run[-1][1]=i; run[-1][2]+=1
    else: run.append([i,i,1])
print(len(bad),"bad steps in",len(run),"places"); print([(round(a/60,2),round(pos[a],1),round(pos[b],1),c) for a,b,c in run])
