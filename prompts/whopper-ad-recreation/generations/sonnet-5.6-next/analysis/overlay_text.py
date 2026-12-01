import sys, numpy as np
exec(open('fit_text.py').read().split('for f in [')[0])
from PIL import Image
f=int(sys.argv[1]); sx,sy,tx,ty=map(float,sys.argv[2:6])
im=load(f).astype(np.uint8).copy()
for p in P:
    q=(p*[sx,sy]+[tx,ty]).astype(np.int32)
    cv2.polylines(im,[q],True,(0,255,255),2)
Image.fromarray(im).save('crops/ov.png')
