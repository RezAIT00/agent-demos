"""python seq.py simdir outdir frames|all  -> outdir/f0001.npz (v mm in blade frame, f)"""
import sys,os,glob,json,numpy as np; sys.path.insert(0,'work/SPLIT')
from mesh import mesh_dump,simdata; from timing import *
d,out,fr=sys.argv[1:4]; os.makedirs(out,exist_ok=True); M=json.load(open(d+"/meta.json")); nm=len(glob.glob(d+"/phi_*"))-1; dT=M["every"]*M["U"]/M["D"]
last=None
for f in (range(1,N+1) if fr=="all" else map(int,fr.split(","))):
    n,sh=frame_dump(f,M["gap"],dT,nm)
    for k in range(30):
        if n==last: break
        try: V,F=mesh_dump(d,n,D); last=n
        except (MemoryError,RuntimeError) as e:
            print("retry",f,type(e).__name__,flush=True); import time,gc; gc.collect(); time.sleep(2)
    assert n==last,f"frame {f} failed"
    W=V.copy(); W[:,0]+=sh; np.savez(f"{out}/f{f:04d}.npz",v=W,f=F)
print("seq",out,len(F))
json.dump({k:M[k] for k in("half","niku","D")},open(out+"/blade.json","w"))
