"""fast thickness preview (front view from -Y) : prev.py dir out frames..."""
import numpy as np,cv2,sys,json
d,out,*fr=sys.argv[1:]; T=[]
for f in fr:
    z=np.load(f'{d}/p{int(f):03d}.npz');x=z['x'];r=[]
    for ax in (0,1):
        s=1100;u=((x[:,ax]+.4)*s).astype(int);w=((.42-x[:,2])*s).astype(int);W,H=int(.8*s),int(.46*s);ok=(u>=0)&(u<W)&(w>=0)&(w<H)
        im=np.bincount(w[ok]*W+u[ok],minlength=W*H).reshape(H,W).astype(np.float32); im=255*(1-np.exp(-im/2.5)); r.append(im.astype(np.uint8))
    T.append(np.vstack(r))
c=cv2.resize(np.hstack(T),None,fx=2200/np.hstack(T).shape[1],fy=2200/np.hstack(T).shape[1],interpolation=cv2.INTER_AREA); cv2.imwrite(out,c)
