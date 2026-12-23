import time,torch,cv2,numpy as np,sys
from rife import Rife
def rd(i): return torch.from_numpy(cv2.imread(f"{{FOLDER}}/renders/frames_png/film_{i:04d}.png")[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
for v in ("4.25","4.26"):
    r=Rife(v); print(v,"missing",r.missing.missing_keys[:3],"unexpected",r.missing.unexpected_keys[:3])
    # honest quality test: rebuild frame i from i-1 and i+1 (a gap twice as wide as in real use)
    for i in (60,200,400,560,730,900,1040,1144,1240,1400,1600,1800,1950,2100,2190):
        A=r.feat(rd(i-1));B=r.feat(rd(i+1));C=rd(i);o=r.between(A,B,.5)
        mse=((o-C)**2).mean().item(); mix=(((rd(i-1)+rd(i+1))/2-C)**2).mean().item()
        print(f"  {i}: PSNR {-10*np.log10(mse):.1f} dB (plain mixing {-10*np.log10(mix):.1f})")
    torch.cuda.synchronize(); t=time.time()
    for k in range(40): r.between(A,B,(k+1)/41)
    torch.cuda.synchronize(); print("  s per picture",(time.time()-t)/40)
