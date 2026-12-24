import sys,cv2,numpy as np; sys.path.insert(0,"work/ASM")
import OpenEXR
def rd(p):
    with OpenEXR.File(p, separate_channels=True) as e: c={k:v.pixels for q in e.parts for k,v in q.channels.items()}
    return np.stack([next(v for k,v in c.items() if "Combined" in k and k.endswith("."+x)) for x in "BGR"],-1).astype(np.float32)
tm=lambda a:np.power(np.clip(a,0,None)/(np.clip(a,0,None)+.4),1/2.2)
out,x,y,w,h=sys.argv[1],*map(int,sys.argv[2:6]); I=[rd(p) for p in sys.argv[6:]]; b=tm(I[0])
for p,i in zip(sys.argv[6:],I): d=np.abs(tm(i)-b); print(p.split("/")[-1],"mean diff %.4f  p99 %.3f  mean level %.4f"%(d.mean(),np.quantile(d,.99),tm(i).mean()))
cv2.imwrite(out,(255*np.hstack([tm(i)[y:y+h,x:x+w] for i in I])).clip(0,255).astype(np.uint8))
