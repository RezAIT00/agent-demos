import torch,cv2,numpy as np,time
from rife import Rife,sharpness as S
P="{{FOLDER}}/renders/frames_png/film_%04d.png"
r=Rife("4.25"); g=lambda i: torch.from_numpy(cv2.imread(P%i)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
sm=lambda x: torch.nn.functional.avg_pool2d(x.mean(1,keepdim=True),4)*255
T=time.time();n=0
for i in (347,560,740,1240,1400,1431,1435,1607,1614,1684,1688,1711,1950):
    a,b=g(i),g(i+1); A,B=r.feat(a),r.feat(b); sa,sb=S(a),S(b)
    seq=[a]+[r.best(A,B,t,sa,sb) for t in (.25,.5,.75)]+[b]; n+=3
    print(i,"quarter steps",[round((sm(seq[k])-sm(seq[k+1])).abs().mean().item(),2) for k in range(4)],"sharpness",[round(S(x)/((1-k/4)*sa+k/4*sb),3) for k,x in enumerate(seq)])
print((time.time()-T)/n)
# honest test again: rebuild the middle frame from its neighbours, old way against new way
for i in (60,200,400,560,730,900,1240,1400,1600,1800,1950,2100):
    a,c,b=g(i-1),g(i),g(i+1); A,B=r.feat(a),r.feat(b); p=lambda o:round(-10*np.log10(((o-c)**2).mean().item()),2); print(i,p(r.between(A,B,.5)),p(r.best(A,B,.5,S(a),S(b))),end=" | ")
