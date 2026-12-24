"""cmp.py DIR REF f1,f2  -> error against the reference and low-frequency flicker between frames, in display-ish space"""
import sys, glob, os, numpy as np, cv2, OpenEXR
d, ref, fr = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(",")]
def rd(n, f):
    with OpenEXR.File(f"{d}/{n}_{f:04d}.exr", separate_channels=True) as e:
        c = {k: v.pixels for p in e.parts for k, v in p.channels.items()}
    return np.stack([next(v for k, v in c.items() if "Combined" in k and k.endswith("." + x)) for x in "RGB"], -1).astype(np.float32)
tm = lambda a: np.power(np.clip(a, 0, None) / (np.clip(a, 0, None) + .4), 1 / 2.2)
R = {f: tm(rd(ref, f)) for f in fr}
for n in sorted({os.path.basename(p)[:-9] for p in glob.glob(d + "/*.exr")} - {ref}):
    try: E = [tm(rd(n, f)) - R[f] for f in fr]
    except Exception: continue
    lo = [cv2.GaussianBlur(e, (0, 0), 6) for e in E]
    print(f"{n:16s} err {1000*np.mean([np.sqrt((e**2).mean()) for e in E]):6.2f}  flicker(blotch) {1000*np.mean([np.abs(a-b).mean() for a,b in zip(lo,lo[1:])]):6.3f}  p99 {1000*np.mean([np.percentile(np.abs(a-b),99) for a,b in zip(lo,lo[1:])]):6.2f}")
