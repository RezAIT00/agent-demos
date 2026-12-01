# fit a zoom (s, tx, ty) mapping reference frame to each target frame by maximising correlation on blurred images
import numpy as np, cv2, sys
from scipy.optimize import minimize
def g(f, k=9):
    im=cv2.imread('frames/f%04d.png'%(f+1),0).astype(np.float32); im=cv2.resize(im,(480,270),interpolation=cv2.INTER_AREA); return cv2.GaussianBlur(im,(0,0),2.0)
ref=int(sys.argv[1]); targets=[int(v) for v in sys.argv[2].split(',')]
A=g(ref)
prev=[1.0,0.0,0.0]
for f in targets:
    B=g(f)
    def loss(p):
        s,tx,ty=p
        M=np.float32([[s,0,tx/4],[0,s,ty/4]])
        W=cv2.warpAffine(A,M,(480,270),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        a=W-W.mean(); b=B-B.mean()
        return -float((a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum()+1e-6))
    best=None
    for ds in [1.0,1.1,1.25,1.45]:
        s0=prev[0]*ds; x0=[s0, 960-(960-prev[1])*ds if ds!=1 else prev[1], 420-(420-prev[2])*ds if ds!=1 else prev[2]]
        r=minimize(loss,x0,method='Nelder-Mead',options={'maxiter':600,'xatol':0.002,'initial_simplex':[x0,[x0[0]*1.08,x0[1]-70,x0[2]-30],[x0[0],x0[1]+40,x0[2]],[x0[0],x0[1],x0[2]+40]]})
        if best is None or r.fun<best.fun: best=r
    prev=list(best.x)
    print(f, 'corr',round(-best.fun,3), [round(float(v),3) for v in best.x])
