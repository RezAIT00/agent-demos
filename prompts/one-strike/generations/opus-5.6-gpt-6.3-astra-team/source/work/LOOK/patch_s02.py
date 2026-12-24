"""S02: two one-frame flashes. Region rebuilt from the two neighbours (aligned, averaged, linear light), graded with the frame's own number (own grain). Run AFTER every re-grade of S02. EXRs stay untouched."""
import sys; sys.path.insert(0,'post'); import grade as G,cv2,numpy as np
J={17:('box',(1290,1920,230,1080),70),68:('oval',(1212,576,118,200),28),30:('oval',(1133,1020,75,150),12)}
if len(sys.argv)>2: J={int(sys.argv[1]):J[int(sys.argv[1])]}      # patch_s02.py FRAME OLD_EXR
lg=lambda a:cv2.GaussianBlur(np.log(a.max(-1)+.004),(0,0),3).astype(np.float32)
out=[]
for f,(k,q,fe) in J.items():
    A={n:G.read(sys.argv[2] if n==f and len(sys.argv)>2 else f'render/frames/S02/{n:04d}.exr') for n in (f-1,f,f+1)}; a,m=A[f]; H,W=a.shape[:2]; M=np.zeros((H,W),np.float32)
    if k=='box': M[q[2]:q[3],q[0]:q[1]]=1; M=np.pad(M,200,'edge'); M=cv2.GaussianBlur(M,(0,0),fe)[200:-200,200:-200]
    else: cv2.ellipse(M,q[:2],q[2:],0,0,360,1,-1); M=cv2.GaussianBlur(M,(0,0),fe)
    keep=(M<.02).astype(np.uint8); S=[]; s=.5; T=cv2.resize(lg(a),None,fx=s,fy=s)
    for n in (f-1,f+1):
        w=np.eye(2,3,dtype=np.float32); cc,w=cv2.findTransformECC(T,cv2.resize(lg(A[n][0]),None,fx=s,fy=s),w,cv2.MOTION_AFFINE,(3,120,1e-6),cv2.resize(keep,(W//2,H//2),interpolation=cv2.INTER_NEAREST),5); w[:,2]/=s
        S.append(cv2.warpAffine(A[n][0],w,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)); print(f,n,'ecc %.4f'%cc,w.round(4).tolist())
    r=(S[0]+S[1])/2; o=G.grade((a*(1-M[...,None])+r*M[...,None]).astype(np.float32),m,'S02',f); p=f'render/graded/S02/{f:04d}.png'; old=cv2.imread(p); cv2.imwrite(p,o,[cv2.IMWRITE_PNG_COMPRESSION,2]); out.append(np.hstack([cv2.resize(x,(960,540),interpolation=cv2.INTER_AREA) for x in (old,o)]))
cv2.imwrite('stills/LOOK/_peek.png',np.vstack(out))
