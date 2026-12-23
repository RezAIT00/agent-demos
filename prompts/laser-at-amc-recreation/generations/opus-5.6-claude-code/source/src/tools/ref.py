"""Reference contact sheets (looking and measuring only).
usage: ref.py out.jpg cols width src frame[,frame..]   src: a | b | ab  (frame = film frame @24fps, same as main-ref time*24)"""
import cv2,sys,numpy as np
out,cols,w,src=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
fr=[]
for p in sys.argv[5].split(','):
    if '-' in p:
        r=p.split(':'); a,b=map(int,r[0].split('-')); fr+=list(range(a,b+1,int(r[1]) if len(r)>1 else 1))
    else: fr.append(int(p))
T=[]
for f in fr:
    for s in src:
        im=cv2.imread(f'work/ref/a/{f:05d}.jpg') if s=='a' else cv2.imread(f'work/ref/b/{f+110:05d}.jpg')
        im=cv2.resize(im,(w,int(w*(544/1280 if s=="a" else 510/1280))),interpolation=cv2.INTER_AREA)
        if s=='b': im=cv2.copyMakeBorder(im,0,int(w*544/1280)-im.shape[0],0,0,cv2.BORDER_CONSTANT)
        cv2.putText(im,f'{f}{s} {f/24:.2f}',(4,14),0,.45,(0,0,0),3); cv2.putText(im,f'{f}{s} {f/24:.2f}',(4,14),0,.45,(0,255,255),1)
        T.append(im)
while len(T)%cols: T.append(np.zeros_like(T[0]))
cv2.imwrite(out,np.vstack([np.hstack(T[i:i+cols]) for i in range(0,len(T),cols)]),[1,90])
