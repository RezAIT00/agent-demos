import sys,numpy as np,cv2,os; sys.argv=[sys.argv[0]]+sys.argv[1:]
import OpenEXR
def rd(p):
    with OpenEXR.File(p, separate_channels=True) as e: c={k:v.pixels for q in e.parts for k,v in q.channels.items()}
    return np.stack([next(v for k,v in c.items() if "Combined" in k and k.endswith("."+x)) for x in "BGR"],-1).astype(np.float32)
tm=lambda a:np.power(np.clip(a,0,None)/(np.clip(a,0,None)+.4),1/2.2)
out=sys.argv[1]; cv2.imwrite(out,255*np.vstack([np.hstack([tm(rd(p)) for p in row.split(",")]) for row in sys.argv[2:]]))
