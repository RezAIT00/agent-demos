"""despeckle.py IN.exr OUT.exr ...  (ASM) removes lone bright render dots (1-2 px) that stand on a SMOOTH surface; glints on textured or wet surfaces stay. Rewrites only the Combined channels, all others are copied."""
import sys,os,numpy as np,cv2,OpenEXR
def fix(src,dst):
    e=OpenEXR.File(src,separate_channels=True); C={k:v.pixels for q in e.parts for k,v in q.channels.items()}
    ks={k[-1]:k for k in C if "Combined" in k and k[-1] in "RGB"}; a=np.stack([C[ks[x]] for x in "RGB"],-1).astype(np.float32)
    l=a.mean(-1); m=cv2.medianBlur(l,5); hot=(l>1.35*m+.02).astype(np.uint8)
    # smooth surroundings: in a 9x9 window nearly everything lies close to the local median
    near=(np.abs(l-m)<.12*m+.01).astype(np.float32); flat=cv2.blur(near,(11,11))>.86
    k,lab,st,_=cv2.connectedComponentsWithStats(hot,connectivity=8); small=st[:,4]<=5; small[0]=False; mask=small[lab]&flat
    mask=cv2.dilate(mask.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)&(l>1.08*m)
    for i,x in enumerate("RGB"): p=C[ks[x]]; md=cv2.medianBlur(a[...,i],5); p[mask]=md[mask].astype(p.dtype)
    t=dst+".tmp.exr"; e.write(t); e.close() if hasattr(e,'close') else None; os.replace(t,dst); return int(mask.sum())
if __name__=="__main__":
    a=sys.argv[1:]
    for s,d in zip(a[::2],a[1::2]): print(os.path.basename(s),"pixels repaired",fix(s,d))
