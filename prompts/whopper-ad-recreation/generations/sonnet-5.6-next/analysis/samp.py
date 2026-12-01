import sys, numpy as np
from PIL import Image
f=int(sys.argv[1]); im=np.asarray(Image.open('frames/f%04d.png'%(f+1)).convert('RGB')).astype(int)
for s in sys.argv[2:]:
    x,y=map(int,s.split(',')); p=np.median(im[max(0,y-3):y+4,max(0,x-3):x+4].reshape(-1,3),axis=0).astype(int)
    print('%s #%02x%02x%02x'%(s,*p))
