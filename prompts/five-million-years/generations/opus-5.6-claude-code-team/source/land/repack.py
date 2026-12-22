"""Turn the live plain set into the packed form (same numbers, checked frame by frame), then switch meta.json to it."""
import json, os, sys, time, numpy as np, landpack as P
D="maps/"; M=json.load(open(D+"meta.json")); t=time.time()
for nm,m in M["layers"].items():
    if m["file"].endswith(".bin"): continue
    a=np.load(D+m["file"],mmap_mode="r"); f=m["file"][:-4]+".bin"; w=P.Writer(D+f,a.dtype,a.shape[1],a.shape[2])
    for k in range(len(a)): w.add(np.asarray(a[k]))
    w.close(); r=P.Reader(D+f); bad=sum(not np.array_equal(r[k],a[k]) for k in range(len(a))); assert bad==0 and r.shape==a.shape,(nm,bad)
    m["file"]=f; print(nm,a.shape,"all frames exact",round(os.path.getsize(D+f)/1e6),"MB",round(time.time()-t),"s",flush=True)
json.dump(M,open(D+"meta.tmp","w")); os.replace(D+"meta.tmp",D+"meta.json"); print("switched")
