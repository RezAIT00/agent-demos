"""python work/SLEEVES/sheetf.py SHOT : every graded frame in order, 24 per sheet, tmp/slq/SHOT_f*.jpg"""
import cv2,sys,glob,os,numpy as np
s=sys.argv[1]; im=[]
for f in sorted(glob.glob(f'render/graded/{s}/[0-9]*.png')):
    a=cv2.resize(cv2.imread(f),(480,270),interpolation=cv2.INTER_AREA); a=np.clip(255*(a/255.)**.75,0,255).astype('uint8'); cv2.putText(a,'f'+str(int(os.path.basename(f)[:4])),(6,20),0,.6,(0,255,255),1); im.append(a)
for p in range(0,len(im),24):
    b=im[p:p+24]; b+=[im[0]*0]*(-len(b)%4); cv2.imwrite(f'tmp/slq/{s}_f{p//24}.jpg',np.vstack([np.hstack(b[k:k+4]) for k in range(0,len(b),4)]),[1,88])
