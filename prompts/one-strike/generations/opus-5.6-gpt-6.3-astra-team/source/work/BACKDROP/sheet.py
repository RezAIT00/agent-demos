import cv2,sys,numpy as np
o=sys.argv[1]; n=int(sys.argv[2]); w=int(sys.argv[3]); I=[cv2.imread(f) for f in sys.argv[4:]]; I=[cv2.resize(i,(w,int(w*i.shape[0]/i.shape[1])),interpolation=cv2.INTER_AREA) for i in I]
while len(I)%n: I.append(np.zeros_like(I[0]))
cv2.imwrite(o,np.vstack([np.hstack(I[k:k+n]) for k in range(0,len(I),n)]))
