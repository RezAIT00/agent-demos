import numpy as np, os
from PIL import Image
prev=None; rows=[]
for i in range(722):
    im=np.asarray(Image.open('analysis/frames/f%04d.png'%(i+1)).convert('RGB').resize((320,180),Image.BILINEAR),dtype=np.float32)
    if prev is not None:
        d=np.abs(im-prev).mean()
        # histogram distance
        h1=np.histogramdd(im.reshape(-1,3),bins=8,range=[(0,256)]*3)[0]; h2=np.histogramdd(prev.reshape(-1,3),bins=8,range=[(0,256)]*3)[0]
        hd=np.abs(h1-h2).sum()/(2*320*180)
        rows.append((i,d,hd))
    prev=im
np.save('analysis/framediff.npy',np.array(rows))
big=[(i,round(d,1),round(h,2)) for i,d,h in rows if d>18 or h>0.35]
print(len(big)); print(big)
