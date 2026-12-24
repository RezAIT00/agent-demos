"""python work/SLEEVES/derain.py SHOT : temporal median (5 frames) hides rain; reports where the still picture changes suddenly"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import cv2,sys,glob,numpy as np
s=sys.argv[1]; F=sorted(glob.glob(f'render/graded/{s}/[0-9]*.png')); I=np.stack([cv2.resize(cv2.imread(f),(640,360),interpolation=cv2.INTER_AREA) for f in F])
n=len(I); M=np.stack([np.median(I[max(0,i-2):i+3],0) for i in range(n)]).astype('f'); n0=int(os.path.basename(F[0])[:4])
G=M.mean((1,2,3)); D=np.abs(np.diff(M,axis=0)).mean(3)
for i,d in enumerate(D):
    b=cv2.resize(d,(32,18),interpolation=cv2.INTER_AREA); y,x=np.unravel_index(b.argmax(),b.shape); print(n0+i+1,'mean',round(float(G[i+1]),1),'step',round(float(G[i+1]-G[i]),2),'max block',round(float(b.max()),1),'at',round((x+.5)/32,2),round((y+.5)/18,2))
np.save(f'tmp/slq/{s}_med.npy',M[::1].astype('uint8'))
