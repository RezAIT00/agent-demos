import cv2,sys,numpy as np
o=sys.argv[1]; n=int(sys.argv[2]); t=[cv2.imread('stills/CUIRASS/'+f+'.png') for f in sys.argv[3:]]; s=min(i.shape[0] for i in t); t=[cv2.resize(i,(s,s),interpolation=cv2.INTER_AREA) for i in t]
while len(t)%n: t.append(t[0]*0)
cv2.imwrite('work/CUIRASS/'+o,np.vstack([np.hstack(t[i:i+n]) for i in range(0,len(t),n)]))
