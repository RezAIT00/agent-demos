import sys,cv2,numpy as np
out=sys.argv[1]; n=int(sys.argv[2]); ims=[cv2.imread(p) for p in sys.argv[3:]]
h=min(i.shape[0] for i in ims); ims=[cv2.resize(i,(int(i.shape[1]*h/i.shape[0]),h)) for i in ims]
rows=[np.hstack(ims[i:i+n]) for i in range(0,len(ims),n)]; w=max(r.shape[1] for r in rows)
rows=[np.pad(r,((0,0),(0,w-r.shape[1]),(0,0))) for r in rows]; cv2.imwrite(out,np.vstack(rows))
