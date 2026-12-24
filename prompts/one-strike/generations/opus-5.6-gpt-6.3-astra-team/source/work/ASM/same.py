import OpenEXR,numpy as np,sys
def r(p):
    with OpenEXR.File(p,separate_channels=True) as e: return {k:np.asarray(v.pixels,np.float32) for q in e.parts for k,v in q.channels.items()}
a,b=r(sys.argv[1]),r(sys.argv[2])
for k in a: d=np.abs(a[k]-b[k]); print(f"{k:28s} max {np.nanmax(d):.5f} mean {np.nanmean(d):.7f} (signal {np.nanmean(np.abs(a[k])):.3f})")
