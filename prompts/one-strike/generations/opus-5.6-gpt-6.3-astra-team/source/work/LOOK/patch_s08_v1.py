"""S08 f4, f5: a drop at the lens smears the background between the blades. Background rebuilt from f3 (clean there), moved by the camera drift measured f3 -> f6. Run after every re-grade of S08. EXRs untouched."""
import sys; sys.path.insert(0,'post'); import grade as G,cv2,numpy as np
def rd(n): p=f'render/frames/S08/{n:04d}.exr'; a,m=G.read(p); return a,m,G.DEPTH[p].copy()
lg=lambda a:cv2.GaussianBlur(np.log(a.max(-1)+.004),(0,0),4).astype(np.float32); A={n:rd(n) for n in (3,4,5,6)}; H,W=A[3][0].shape[:2]
X=(700,1110); bm=np.zeros((H//2,W//2),np.uint8); bm[20:500,X[0]//2:X[1]//2]=1; w=np.eye(2,3,dtype=np.float32)
cc,w=cv2.findTransformECC(cv2.resize(lg(A[6][0]),(W//2,H//2)),cv2.resize(lg(A[3][0]),(W//2,H//2)),w,cv2.MOTION_TRANSLATION,(3,200,1e-6),bm,5); w[:,2]*=2; print('drift f3>f6 px',w[:,2],'ecc',round(cc,4)); out=[]
for f,(x0,x1,y0,y1) in {4:(580,1185,0,1080),5:(625,1215,690,1080)}.items():
    a,m,d=A[f]; M=np.zeros((H,W),np.float32); M[y0:y1,x0:x1]=1; M=cv2.GaussianBlur(np.pad(M,90,'edge'),(0,0),18)[90:-90,90:-90]; t=w.copy(); t[:,2]*=(f-3)/3
    q=[cv2.warpAffine(s,t,(W,H),flags=i|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE) for s,i in zip(A[3],(cv2.INTER_LINEAR,cv2.INTER_LINEAR,cv2.INTER_NEAREST))]
    o=G.grade((a*(1-M[...,None])+q[0]*M[...,None]).astype(np.float32),(m*(1-M)+q[1]*M).astype(np.float32),'S08',f,None,np.where(M>.5,q[2],d).astype(np.float32)); p=f'render/graded/S08/{f:04d}.png'; old=cv2.imread(p); cv2.imwrite(p,o,[cv2.IMWRITE_PNG_COMPRESSION,2]); out+= [np.hstack([cv2.resize(i,(960,540),interpolation=cv2.INTER_AREA) for i in (old,o)])]
cv2.imwrite('stills/LOOK/_peek.png',np.vstack(out))
# ---- f7: a mirror image (white oval) on A's blade. Background from f6 (free there), blade grey carried along the blade from just above and just below the oval
cv2.imwrite('work/LOOK/s08_a.png',np.vstack(out)); sheet=[]; SH={}
L=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP
def put(a,m,d,f):
    o=G.grade(a.astype(np.float32),m,'S08',f,None,d); p=f'render/graded/S08/{f:04d}.png'; e=f'render/frames/S08/{f:04d}.exr'; b=G.grade(rd(f)[0],m,'S08',f,None,d); SH[f]=(b,o); cv2.imwrite(p,o,[cv2.IMWRITE_PNG_COMPRESSION,2])
a,m,d=rd(7); t=w.copy(); t[:,2]/=3; bg=cv2.warpAffine(A[6][0],t,(W,H),flags=L,borderMode=cv2.BORDER_REPLICATE); bg=cv2.GaussianBlur(bg,(0,0),2); res=cv2.GaussianBlur(a,(0,0),1.5)-bg
SL,YT,YB=.21,150,336; yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def along(y0):          # blade light on row y0 (mean of +-12 px along the blade), carried along the blade to every row
    r=0
    for k in range(-12,13,4): r=r+cv2.remap(res,xx+SL*(yy-(y0+k)),np.full((H,W),y0+k,np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    return r/7
u=np.clip((yy-YT)/(YB-YT),0,1)[...,None]; fill=bg+along(YT)*(1-u)+along(YB)*u
M=np.zeros((H,W),np.float32); cv2.ellipse(M,((753,243),(104,186),11),1,-1); M=cv2.GaussianBlur(M,(0,0),6)[...,None]; put(a*(1-M)+fill*M,m,d,7)
# ---- f10-24: the red armour mirrored in A's blade must not read as blood: only RED pixels (not orange, not sparks) inside the strip of the blade lose their colour, brightness stays
s_=lambda x,a,b:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
for f in range(10,25):
    a,m,d=rd(f); k={22:.75,23:.5,24:.25}.get(f,1.); st=s_(xx,1100-.49*yy,1108-.49*yy)*(1-s_(xx,1160-.44*yy,1172-.44*yy))*(1-s_(yy,385,410)); b=cv2.GaussianBlur(a,(0,0),1.2)+1e-5; r,g,bl=b[...,0],b[...,1],b[...,2]
    red=s_((r-g)/r,.22,.42)*(1-s_((g-bl)/r,.10,.20))*(1-s_(g,.25,.5)); Mr=(cv2.GaussianBlur((red*st).astype(np.float32),(0,0),1.5)*k)[...,None]
    Y=(a@np.float32([.32,.52,.16]))[...,None]; put(a*(1-Mr*.85)+Y*np.float32([.94,1,1.08])*Mr*.85,m,d,f)
c=lambda i,x0,x1,y1:i[0:y1,x0:x1]
cv2.imwrite('stills/LOOK/S08_patch_f7.png',np.hstack([c(SH[7][0],480,1000,620),c(SH[7][1],480,1000,620)]))
cv2.imwrite('stills/LOOK/S08_patch.png',np.vstack([np.hstack([c(SH[f][j],880,1200,420) for f in q]) for q in ((10,12,13,14,15),(16,17,18,19,20)) for j in (0,1)]))
