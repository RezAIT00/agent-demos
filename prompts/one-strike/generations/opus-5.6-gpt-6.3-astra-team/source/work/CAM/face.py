import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import sys,numpy as np,cv2; sys.path.insert(0,'post'); cv2.setNumThreads(1)
w=np.float32([.0722,.7152,.2126])
def f(n,p,box):
    a=cv2.resize(cv2.imread(p,1),(960,540),interpolation=cv2.INTER_AREA).astype(np.float32); h,W=540,960; c=a[int(box[1]*h):int(box[3]*h),int(box[0]*W):int(box[2]*W)]@w; F=a@w
    # phone at 30 %: 500 nit panel -> 150 nit white, 5 nit of room light reflected
    L=150*(c/255)**2.2+5*.05*5; p5,p50,p95=np.percentile(L,[5,50,95]); print(f"{n:16s} frame mean {F.mean():5.1f} p95 {np.percentile(F,95):5.1f} | face mean {c.mean():5.1f} p50 {np.percentile(c,50):5.1f} p95 {np.percentile(c,95):5.1f} | phone 30%: face {p5:.1f}/{p50:.1f}/{p95:.1f} nit, contrast p95:p5 {p95/p5:.1f}, share of face under 2 nit {(L<2).mean()*100:.0f}%")
g='render/graded/'
f('S07 f20',g+'S07/0020.png',(.39,.36,.52,.68)); f('S07 f30',g+'S07/0030.png',(.36,.36,.52,.68)); f('S07 f45',g+'S07/0045.png',(.35,.32,.58,.66)); f('S07 f70',g+'S07/0070.png',(.33,.2,.58,.6)); f('S07 f84',g+'S07/0084.png',(.32,.2,.58,.6))
f('S03 f1 (ref)',g+'S03/0001.png',(.41,.25,.72,.72)); f('S08 v6 f40 B','stills/SPARKS/S08_v6_0040.png',(.72,.44,.98,.86)); f('S08 v6 f40 A','stills/SPARKS/S08_v6_0040.png',(.02,.44,.25,.86)); f('S09 f156 A',g+'S09/0156.png',(.38,.5,.5,.75)); f('S06 f108 drop',g+'S06/0108.png',(.31,.08,.47,.34)); f('S10 f96 mask',g+'S10/0096.png',(.65,.5,.9,.93))
S7=[cv2.imread(g+f'S07/{n:04d}.png',1) for n in (11,30,45,84)]+[cv2.imread(g+'S06/0108.png',1),cv2.imread('stills/SPARKS/S08_v6_0040.png',1)]
P=[]
for a in S7:                      # as seen: phone size (~400 px wide) and dim, view boosted equally for all six
    a=cv2.resize(a,(400,225),interpolation=cv2.INTER_AREA); P.append(cv2.resize(a,(800,450),interpolation=cv2.INTER_CUBIC))
cv2.imwrite('tmp/cam/phone.jpg',(np.vstack([np.hstack(P[:3]),np.hstack(P[3:])]).astype(np.float32)*.58).astype(np.uint8),[1,92])      # 30 % light = x .58 in display code
