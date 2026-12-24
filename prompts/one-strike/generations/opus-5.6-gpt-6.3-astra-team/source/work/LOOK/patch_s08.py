"""S08 repairs f1-24, all in linear light before the grade. Run after every normal grade of S08. EXRs untouched, only these 24 PNGs are written.
  python work/LOOK/patch_s08.py [--out render/graded/S08] [--no45] [--no7] [--frames 1-9]      (--no45/--no7: new EXRs without the lens drop / the oval)
f4,5 lens drop smear, background from f3 | f7 white oval on A's blade | f10-24 red mirror on A's blade | f1-9 faces lifted | f11 level between f10 and f12"""
import sys; sys.path.insert(0,'post'); import os,argparse,grade as G,cv2,numpy as np
z=argparse.ArgumentParser(); z.add_argument('--out',default='render/graded/S08'); z.add_argument('--no45',action='store_true'); z.add_argument('--no7',action='store_true'); z.add_argument('--frames',default='1-24'); z.add_argument('--lift',type=float,default=1.0); z=z.parse_args(); os.makedirs(z.out,exist_ok=True)
def rd(n): p=f'render/frames/S08/{n:04d}.exr'; a,m=G.read(p); return a,m,G.DEPTH[p].copy()
s_=lambda x,a,b:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1)); GB=lambda a,s:cv2.GaussianBlur(a,(0,0),s); L=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP
A={n:rd(n) for n in (3,6)}; H,W=A[3][0].shape[:2]; yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
if not (z.no45 and z.no7):      # camera drift f3 -> f6 on the background between the blades
    lg=lambda a:GB(np.log(a.max(-1)+.004),4).astype(np.float32); X=(700,1110); bm=np.zeros((H//2,W//2),np.uint8); bm[20:500,X[0]//2:X[1]//2]=1; w=np.eye(2,3,dtype=np.float32)
    cc,w=cv2.findTransformECC(cv2.resize(lg(A[6][0]),(W//2,H//2)),cv2.resize(lg(A[3][0]),(W//2,H//2)),w,cv2.MOTION_TRANSLATION,(3,200,1e-6),bm,5); w[:,2]*=2; print('drift f3>f6 px',w[:,2],'ecc',round(cc,4))
def drop(a,m,d,f):              # f4, f5
    x0,x1,y0,y1={4:(580,1185,0,1080),5:(625,1215,690,1080)}[f]; M=np.zeros((H,W),np.float32); M[y0:y1,x0:x1]=1; M=GB(np.pad(M,90,'edge'),18)[90:-90,90:-90]
    if f==4: e=np.interp(yy[:,0],[0,200,400,600,760,870,900],[475,480,499,509,534,548,600]).astype(np.float32)[:,None]; M=np.maximum(M,s_(xx,e,e+14)*(1-s_(xx,700,800)))      # the blue door too, up to the edge of A's blade
    t=w.copy(); t[:,2]*=(f-3)/3
    q=[cv2.warpAffine(s,t,(W,H),flags=i|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE) for s,i in zip(A[3],(cv2.INTER_LINEAR,cv2.INTER_LINEAR,cv2.INTER_NEAREST))]
    return a*(1-M[...,None])+q[0]*M[...,None],(m*(1-M)+q[1]*M).astype(np.float32),np.where(M>.5,q[2],d).astype(np.float32)
def oval(a):                    # f7: background from f6, blade grey carried along the blade from just above and just below the oval
    SL,YT,YB=.21,150,336; t=w.copy(); t[:,2]/=3; bg=GB(cv2.warpAffine(A[6][0],t,(W,H),flags=L,borderMode=cv2.BORDER_REPLICATE),2); res=GB(a,1.5)-bg
    along=lambda y0:sum(cv2.remap(res,xx+SL*(yy-(y0+k)),np.full((H,W),y0+k,np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for k in range(-12,13,4))/7
    u=np.clip((yy-YT)/(YB-YT),0,1)[...,None]; fill=bg+along(YT)*(1-u)+along(YB)*u; M=np.zeros((H,W),np.float32); cv2.ellipse(M,((753,243),(104,186),11),1,-1); M=GB(M,6)[...,None]; return a*(1-M)+fill*M
def red(a,f):                   # f10-24: only RED pixels (not orange, not sparks) in the strip of A's blade lose their colour, brightness stays
    k={22:.75,23:.5,24:.25}.get(f,1.); st=s_(xx,1100-.49*yy,1108-.49*yy)*(1-s_(xx,1160-.44*yy,1172-.44*yy))*(1-s_(yy,385,410)); b=GB(a,1.2)+1e-5; r,g,bl=b[...,0],b[...,1],b[...,2]
    q=s_((r-g)/r,.22,.42)*(1-s_((g-bl)/r,.10,.20))*(1-s_(g,.25,.5)); M=(GB((q*st).astype(np.float32),1.5)*k)[...,None]; return a*(1-M*.85)+(a@np.float32([.32,.52,.16]))[...,None]*np.float32([.94,1,1.08])*M*.85
def lift(a,d,f):                # f1-9: shadow side of both masks under the brims; rims and true black stay
    near=GB((d<4.6).astype(np.float32),3); u=(f-1)/8; yA,yB=440+70*u,480+40*u
    M=near*(s_(yy,yA-15,yA+45)*(1-s_(xx,190+60*u,270+60*u))+s_(yy,yB-15,yB+45)*s_(xx,1700-150*u,1760-150*u))*(1-s_(yy,800,1000)); Y=GB(a.max(-1),3)
    return a*(2**(z.lift*M/(1+(Y/.06)**2)))[...,None]
def level(a,d):                 # f11: the spark lamps drop out for one frame; soft light ratio to the middle of f10 and f12, on the fighters only, sparks and blades left alone
    p,q=rd(10)[0],rd(12)[0]; c=lambda x:GB(np.minimum(x,.5),11)+2e-4; R=np.clip((c(p)+c(q))/2/c(a),.8,5); K=(1-np.exp(-(((xx-945)/300)**2+((yy-420)/330)**2)**2))*GB((d<4.6).astype(np.float32),1.5); return a*(1+(R-1)*K[...,None])
res={}
fa_,fb_=map(int,z.frames.split('-'))
for f in range(fa_,fb_+1):
    a,m,d=rd(f); o0=G.grade(a,m,'S08',f,None,d) if f in (1,4,7,9,11) else None
    if f in (4,5) and not z.no45: a,m,d=drop(a,m,d,f)
    if f==7 and not z.no7: a=oval(a)
    if f>=10: a=red(a,f)
    if f==11: a=level(a,d)
    if f<=9: a=lift(a,d,f)
    o=G.grade(a.astype(np.float32),m,'S08',f,None,d); t=f'{z.out}/{f:04d}.tmp.png'; cv2.imwrite(t,o,[cv2.IMWRITE_PNG_COMPRESSION,2]); os.replace(t,t.replace('.tmp','')); res[f]=(o0,o)
    fa=lambda i:(i[540:820,20:180].mean().round(1),i[540:820,1700:1880].mean().round(1)); print(f,'mean',o.mean().round(1),'faces A,B',fa(o),'before',fa(o0) if o0 is not None else '')
S=lambda i:np.hstack([i[380:920,0:430],i[380:920,1490:1920]])
if {1,7,9}<=set(res): cv2.imwrite('stills/LOOK/S08_lift.png',np.vstack([np.hstack([S(res[f][j]) for f in (1,7,9)]) for j in (0,1)]))
h=lambda i:cv2.resize(i,(960,540),interpolation=cv2.INTER_AREA)
if {10,11,12}<=set(res): cv2.imwrite('stills/LOOK/S08_f11.png',np.vstack([np.hstack([h(res[10][1]),h(res[12][1])]),np.hstack([h(res[11][0]),h(res[11][1])])]))
