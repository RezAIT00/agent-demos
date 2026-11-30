import time, sys
from core import *
import otter as O
t0=time.time()
img=np.zeros((H,W,3),np.float32)+np.array([0.10,0.2,0.25],np.float32)
p=O.pose(x=520,y=540,s=520)
O.render_otter(img,p)
print('pose1',time.time()-t0)
p2=O.pose(x=1500,y=560,s=1000,yaw=25,pitch=5,roll=-6,nk=-40,hd=-30,sp1=160,sp2=170,fn_u=100,fn_l=120)
O.render_otter(img,p2)
print('pose2',time.time()-t0)
cv2.imwrite('../work/t_ot.png',cv2.cvtColor(u8(img),cv2.COLOR_RGB2BGR))
