import sys,cv2,numpy as np, os
files=sys.argv[1:]
def img(f):
 a=cv2.imread(f if os.path.isfile(f) else 'work/t%s.png'%f)
 return cv2.resize(a,(224,280),interpolation=cv2.INTER_AREA)
out=[img(f) for f in files]
while len(out)%6:out.append(np.zeros_like(out[0]))
cv2.imwrite('work/look.jpg',np.vstack([np.hstack(out[i:i+6]) for i in range(0,len(out),6)]),[1,95])
