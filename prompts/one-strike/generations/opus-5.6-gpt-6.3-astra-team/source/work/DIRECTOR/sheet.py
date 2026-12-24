import cv2,sys,numpy as np
out,cols,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); ims=[]
for f in sys.argv[5:]:
    i=cv2.imread(f); c=np.zeros((H,W,3),np.uint8)
    if i is not None:
        s=min(W/i.shape[1],H/i.shape[0]); i=cv2.resize(i,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); i=i[:H,:W]; c[:i.shape[0],:i.shape[1]]=i
    cv2.putText(c,f.replace('stills/',''),(6,H-8),0,.5,(0,255,255),1); ims.append(c)
while len(ims)%cols: ims.append(np.zeros((H,W,3),np.uint8))
cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]),[cv2.IMWRITE_JPEG_QUALITY,88])
