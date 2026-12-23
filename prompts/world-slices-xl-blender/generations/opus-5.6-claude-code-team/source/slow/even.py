"""python even.py a file.npz ...: step length by place between two real pictures, for test parts that start at picture a"""
import sys,json,glob,os,numpy as np
from scipy.ndimage import gaussian_filter1d as G,median_filter
P=np.array(json.load(open("timing.json"))["pos"]); a=int(sys.argv[1])
for f in sys.argv[2:]:
    r=np.load(f)["r"]; n=len(r); pos=P[a:a+n+1]; v=r[:,:-1].reshape(n,84,2)*3; t0=pos[:-1]%1
    vs=np.stack([G(median_filter(v[:,c,x],5),4) for c in range(84) for x in (0,1)],1).reshape(n,84,2); sp=np.linalg.norm(vs,axis=2); pr=np.where(sp>1.5,(v*vs).sum(2)/np.maximum(sp,1e-3)**2,np.nan); g=np.nanmedian(pr,axis=1); mag=np.median(sp,axis=1); m=(mag>3)&np.isfinite(g); e=np.abs(g-1)
    print(f"{os.path.basename(f):16s} steps {m.sum()} speed {np.median(mag[m]):.1f} px | error p50 {np.median(e[m]):.3f} p90 {np.percentile(e[m],90):.3f} px p90 {np.percentile((e*mag)[m],90):.2f} | bad {int(((e>.25)&(e*mag>2.5)).sum())} | by place "+" ".join(f"{np.median(g[m&(t0>=x)&(t0<x+.2)]):.2f}" for x in (0,.2,.4,.6,.8)))
