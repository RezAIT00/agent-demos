# python strip.py out.jpg cols width from to [from to ...]: rendered pictures only (finished frames + real extra frames)
import sys,glob,os,cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
out,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); R=[float(x) for x in sys.argv[4:]]
D={float(os.path.basename(f)[5:12]):f for f in glob.glob("real/film_*.png")}; D.update({float(i):"../renders/frames_png/film_%04d.png"%i for i in range(1,2222)})
K=[k for k in sorted(D) if any(a<=k<=b for a,b in zip(R[::2],R[1::2]))]
def one(k):
    im=cv2.resize(cv2.imread(D[k]),(w,w*9//16),interpolation=cv2.INTER_AREA).copy(); t=f"{k:g}"+("" if k==int(k) else " REAL")
    cv2.putText(im,t,(6,20),0,.6,(0,0,0),4); cv2.putText(im,t,(6,20),0,.6,(255,255,255),2); return im
with ThreadPoolExecutor(8) as ex: T=list(ex.map(one,K))
while len(T)%c: T.append(np.zeros_like(T[0]))
cv2.imwrite(out,np.vstack([np.hstack(T[i:i+c]) for i in range(0,len(T),c)]),[1,88]); print(len(K),K)
