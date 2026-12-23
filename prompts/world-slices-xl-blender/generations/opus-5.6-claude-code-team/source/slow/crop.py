import torch,cv2,numpy as np
from rife import Rife,sharpness as S
P="{{FOLDER}}/renders/frames_png/film_%04d.png"
r=Rife("4.25"); g=lambda i: torch.from_numpy(cv2.imread(P%i)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
rows=[]
for i,x,y in ((740,700,300),(1247,900,300),(560,600,300)):
    a,b=g(i),g(i+1); o=r.best(r.feat(a),r.feat(b),.5,S(a),S(b)); im=lambda t:(t[0]*255).round().byte().permute(1,2,0).cpu().numpy()[y:y+520,x:x+920,::-1]
    rows.append(np.hstack([im(a),im(o)]))
cv2.imwrite("../status/slow_crop.jpg",np.vstack(rows),[1,93])
