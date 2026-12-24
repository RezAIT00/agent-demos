# consecutive-frame check of the farm frames: brightness jumps, missing data, black/NaN frames
import sys,glob,numpy as np; sys.argv=sys.argv
sys.path.insert(0,'work/ASM'); import OpenEXR
from concurrent.futures import ThreadPoolExecutor
def rd(p):
    with OpenEXR.File(p, separate_channels=True) as e: c={k:v.pixels for q in e.parts for k,v in q.channels.items()}
    a=np.stack([next(v for k,v in c.items() if "Combined" in k and k.endswith("."+x)) for x in "BGR"],-1).astype(np.float32)[::3,::3]; return np.isnan(a).sum(), np.power(np.clip(np.nan_to_num(a),0,None)/(np.clip(np.nan_to_num(a),0,None)+.4),1/2.2)
F=sorted(glob.glob(f"render/frames/{sys.argv[1]}/????.exr")); R=list(ThreadPoolExecutor(6).map(rd,F)); n=[int(f[-8:-4]) for f in F]
m=np.array([r[1].mean() for r in R]); d=np.array([np.abs(b[1]-a[1]).mean() if y==x+1 else np.nan for a,b,x,y in zip(R,R[1:],n,n[1:])])
print(len(F),"frames, NaN pixels",sum(r[0] for r in R),"mean level min/max %.3f %.3f"%(m.min(),m.max())); md=np.nanmedian(d); print("median step %.4f; biggest:"%md,[(n[i],n[i+1],round(float(d[i]),4)) for i in np.argsort(-np.nan_to_num(d))[:8]])
