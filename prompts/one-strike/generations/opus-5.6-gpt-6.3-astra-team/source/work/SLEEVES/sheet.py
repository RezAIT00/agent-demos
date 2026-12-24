"""python work/SLEEVES/sheet.py NAME DIR STEP : contact sheets tmp/slq/NAME_c*.jpg, brightened for looking"""
import cv2,sys,glob,numpy as np
s,d,st=sys.argv[1],sys.argv[2],int(sys.argv[3]); F=sorted(glob.glob(d+'/[0-9]*.png')); w=384; im=[]
for i,f in enumerate(F):
    a=cv2.imread(f); a=cv2.resize(a,(w,int(w*a.shape[0]/a.shape[1])),interpolation=cv2.INTER_AREA)
    a=np.clip(255*(a/255.)**.7,0,255).astype('uint8'); cv2.putText(a,f'f{1+i*st}',(6,18),0,.55,(0,255,255),1); im.append(a)
for p in range(0,len(im),20):
    b=im[p:p+20]; b+=[np.zeros_like(b[0])]*(20-len(b))
    cv2.imwrite(f'tmp/slq/{s}_c{p//20}.jpg',np.vstack([np.hstack(b[r*4:r*4+4]) for r in range(5)]),[1,88])
