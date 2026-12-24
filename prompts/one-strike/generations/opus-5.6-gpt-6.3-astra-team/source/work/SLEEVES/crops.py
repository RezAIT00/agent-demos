# crops.py OUT WxH SHOT:x,y:f1-f2 ...  -> consecutive full-size crops, one row per spec; files are closed at once after reading
import cv2,numpy as np,sys
def rd(p):
    with open(p,'rb') as h: b=h.read()
    return cv2.imdecode(np.frombuffer(b,'uint8'),1)
w,h=map(int,sys.argv[2].split('x')); R=[]
for s in sys.argv[3:]:
    S,xy,fr=s.split(':'); x,y=map(int,xy.split(',')); a,b=map(int,fr.split('-')); r=[]
    for f in range(a,b+1):
        c=rd(f'render/graded/{S}/{f:04d}.png')[y:y+h,x:x+w]; c=np.clip(255*(c/255.)**.75,0,255).astype('uint8'); r.append(cv2.putText(c,f'f{f}',(6,24),0,.8,(0,255,255),2))
    R.append(np.hstack(r))
cv2.imwrite(sys.argv[1],np.vstack(R))
