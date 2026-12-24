import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np,cv2 as cv
cv.setNumThreads(1);cv.ocl.setUseOpenCL(False)
from pathlib import Path
out=Path('work/SOUND/finalcheck')
out.mkdir(exist_ok=True)
def read(s,f):
 im=cv.imread(f'render/graded/S{s:02}/{f:04}.png',cv.IMREAD_COLOR)
 return im
def sheet(name,seq,cols=4,w=340,h=191,crop=None):
 img=np.zeros((h*((len(seq)+cols-1)//cols),w*cols,3),np.uint8)
 for j,(s,f) in enumerate(seq):
  im=read(s,f)
  if crop:
   x,y,r,b=crop;im=im[y:b,x:r]
  a=cv.resize(im,(w,h),interpolation=cv.INTER_AREA)
  for col,weight in [((0,0,0),3),((10,250,255),1)]:
   cv.putText(a,f'{s:02} / {f}',(4,18),cv.FONT_HERSHEY_SIMPLEX,.53,col,weight,cv.LINE_AA)
  x=j%cols*w;y=j//cols*h;img[y:y+h,x:x+w]=a
 cv.imwrite(str(out/(name+'.jpg')),img,[cv.IMWRITE_JPEG_QUALITY,95])
if __name__=='__main__':
 print(read(8,10).shape)
 sheet('clash',[(8,f) for f in [5,7,8,9,10,11,12,13,14,15,16,18,24,28,32,40,52,60,63,64]]+[(9,f) for f in [1,2,4,7]])
 sheet('land',[(10,f) for f in [41,44,45,46,48,49,50,52,53,54,55,56,57,58,59,60,62,64,65,66,67,68,69,70,71,72,78,96]])
 sheet('first',[(1,f) for f in [60,63,64,65,66,67,68,69,70,71,72,73,74,75,77,80]]+[(5,f) for f in range(3,11)])

