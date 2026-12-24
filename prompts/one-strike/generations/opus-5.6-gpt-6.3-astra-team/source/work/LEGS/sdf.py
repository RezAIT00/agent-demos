"""foot sock SDF (left foot), saved to work/LEGS/foot_sdf.npz"""
import numpy as np, warp as wp
from scipy import ndimage as nd
wp.init()
d=np.load('work/LEGS/body.npz'); v=d['v'].astype(np.float32); t=d['t']
keep=(v[t][:,:,0].min(1)>0.02)&(v[t][:,:,2].max(1)<.62)
t=t[keep]
mesh=wp.Mesh(points=wp.array(v,dtype=wp.vec3,device='cpu'),indices=wp.array(t.flatten(),dtype=int,device='cpu'),support_winding_number=True)
H=.0014; lo=np.array([.115,-.175,-.012]); n=np.array([140,222,226]); hi=lo+H*(n-1); print('hi',hi)
X=np.stack(np.meshgrid(*[lo[i]+H*np.arange(n[i]) for i in range(3)],indexing='ij'),-1).reshape(-1,3).astype(np.float32)
@wp.kernel
def k(m:wp.uint64,p:wp.array(dtype=wp.vec3),o:wp.array(dtype=float)):
    i=wp.tid(); q=wp.mesh_query_point_sign_winding_number(m,p[i],.5)
    o[i]=q.sign*wp.length(wp.mesh_eval_position(m,q.face,q.u,q.v)-p[i])
o=wp.zeros(len(X),dtype=float,device='cpu'); wp.launch(k,len(X),[mesh.id,wp.array(X,dtype=wp.vec3,device='cpu'),o],device='cpu')
S=o.numpy().reshape(n); np.savez('work/LEGS/foot_raw.npz',S=S,lo=lo,H=H)
import cv2
top=np.where((S<0).any(2), (lo[2]+H*(n[2]-1-(S[:,:,::-1]<0).argmax(2))),0); top=np.where(top>.1,.1,top)
img=(top.T[::1]/.1*255).astype(np.uint8); img=cv2.resize(img,None,fx=5,fy=5)
for i in range(0,140,10): cv2.putText(img,f'{lo[0]+H*i:.3f}',(i*5,10),0,.3,255); cv2.line(img,(i*5,0),(i*5,1200),70,1)
for j in range(0,222,10): cv2.putText(img,f'{lo[1]+H*j:.3f}',(0,j*5+4),0,.3,255); cv2.line(img,(0,j*5),(800,j*5),70,1)
cv2.imwrite('work/LEGS/top.png',img)
