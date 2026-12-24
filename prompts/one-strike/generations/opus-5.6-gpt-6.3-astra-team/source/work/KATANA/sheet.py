import cv2,sys,numpy as np
o=sys.argv[1]; c=int(sys.argv[2]); T=[cv2.resize(cv2.imread(f if '/' in f else f'stills/KATANA/{f}.png'),(960,540)) for f in sys.argv[3:]]
while len(T)%c: T.append(T[0]*0)
cv2.imwrite(o,np.vstack([np.hstack(T[i:i+c]) for i in range(0,len(T),c)]))
