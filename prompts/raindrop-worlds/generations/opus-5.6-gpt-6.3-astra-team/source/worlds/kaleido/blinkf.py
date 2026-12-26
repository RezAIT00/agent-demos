"""blinkf.py <dir>: director's flicker measure (jumps and jumps straight back) over my test frames, per 15 frames; plus the 6 worst single frames"""
import sys, glob, os, numpy as np
from PIL import Image
F=sorted(glob.glob(sys.argv[1]+"/f_*.png")); N=[int(os.path.basename(f)[2:6]) for f in F]; G=[np.asarray(Image.open(f).convert("L")).astype(np.float32) for f in F]
B={N[i+1]:np.minimum(abs(G[i+1]-G[i]),abs(G[i+1]-G[i+2]))*(np.sign(G[i+1]-G[i])==np.sign(G[i+1]-G[i+2])) for i in range(len(G)-2)}
for s in range(N[0],N[-1]-14,15):
    q=np.mean([B[k] for k in range(s,s+15) if k in B],0); print("%d-%d %.1f / %.1f%%"%(s,s+14,q.mean(),(q>40).mean()*100),end="   ")
w=sorted(B,key=lambda k:-(B[k]>60).mean())[:6]; print("\nworst single frames",[(k,"%.1f%%"%((B[k]>60).mean()*100)) for k in w])
