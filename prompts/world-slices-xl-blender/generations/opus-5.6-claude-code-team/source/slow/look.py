import sys,torch,cv2,numpy as np
from rife import Rife
P="{{FOLDER}}/renders/frames_png/film_%04d.png"
r=Rife("4.25"); g=lambda i: torch.from_numpy(cv2.imread(P%((i-1)%2221+1))[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); T=[]
for q in sys.argv[4:]:
    q=float(q); i=int(q); t=q-i
    a=g(i); o=a if t==0 else r.between(r.feat(a),r.feat(g(i+1)),t)
    im=(o[0].clamp(0,1)*255).round().byte().permute(1,2,0).cpu().numpy()[:,:,::-1]
    im=cv2.resize(im,(w,w*9//16),interpolation=cv2.INTER_AREA); cv2.putText(im:=im.copy(),f"{q:g}",(8,24),0,.7,(0,0,0),4); cv2.putText(im,f"{q:g}",(8,24),0,.7,(255,255,255),2); T.append(im)
while len(T)%cols: T.append(np.zeros_like(T[0]))
cv2.imwrite(out,np.vstack([np.hstack(T[k:k+cols]) for k in range(0,len(T),cols)]),[1,92])
