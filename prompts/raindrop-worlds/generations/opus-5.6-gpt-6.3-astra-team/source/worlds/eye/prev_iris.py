import numpy as np, sys
from PIL import Image
import ey_iris as I
h,c,m=I.maps(); nt,nq=h.shape
P=float(sys.argv[1]) if len(sys.argv)>1 else 9; N=1400; ax=np.linspace(-62,62,N); X,Y=np.meshgrid(ax,ax[::-1]); r=np.hypot(X,Y); th=np.arctan2(Y,X)%(2*np.pi); q=(r-P)/(60.6-P)
i=(th/(2*np.pi)*nt).astype(int)%nt; j=np.clip((q*(nq-1)).astype(int),0,nq-1); C=c[i,j]; H=h[i,j]+I.base_z(np.clip(q,0,1))
gy,gx=np.gradient(H,ax[1]-ax[0]); L=np.clip(.75-.5*gx*.6+.5*gy*.6,0.1,2.2)[...,None]
C=np.where(((q>=0)&(q<=1))[...,None],C*L,0); Image.fromarray((np.clip(C*1.3,0,1)**(1/2.2)*255).astype(np.uint8)).save('tests/iris_prev.png')
