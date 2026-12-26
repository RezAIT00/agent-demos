import sys, numpy as np
from PIL import Image
F=[1384,1385,1386,1387,1388,1389,1390]
for d in sys.argv[1:]:
    G=[np.asarray(Image.open(f"{d}/f_{f}.png").convert("L").resize((270,337),Image.BOX)).astype(float) for f in F]; r=[]
    for i in range(len(G)-2): a=np.minimum(abs(G[i+1]-G[i]),abs(G[i+1]-G[i+2]))*(np.sign(G[i+1]-G[i])==np.sign(G[i+1]-G[i+2])); r.append(float(round((a>40).mean()*100,1)))
    print(d,"strong flicker % at 1385..1389",r)
