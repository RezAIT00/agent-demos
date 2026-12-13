import numpy as np,cv2
def analyze(frame):
 hsv=cv2.cvtColor(frame.astype(np.float32),cv2.COLOR_BGR2HSV)
 mask=(hsv[:,:,1]>=.35)&(hsv[:,:,2]>=64)
 bins=np.bincount(((hsv[:,:,0][mask]/30).astype(np.uint8)%12).ravel(),minlength=12)
 pct=bins/max(mask.sum(),1)
 return int((pct>=.03).sum()),float(hsv[:,:,2].mean()/255),[round(float(p),5) for p in pct],int((bins>=.03*mask.size).sum())
