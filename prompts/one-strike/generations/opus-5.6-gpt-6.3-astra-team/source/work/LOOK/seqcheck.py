"""seqcheck.py SHOT : graded PNG sequence: missing frames, flicker (mean level jumps), clipping, sheet"""
import sys,glob,os,cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor as T
s=sys.argv[1]; F=sorted(glob.glob(f'render/graded/{s}/*.png')); n=[int(os.path.basename(f)[:4]) for f in F]
def one(f): i=cv2.imread(f,cv2.IMREAD_REDUCED_COLOR_2); return cv2.resize(i,(480,270),interpolation=cv2.INTER_AREA),i.mean(),np.percentile(i.max(2),1),(i.min(2)>250).mean()*100
with T(3) as p: R=list(p.map(one,F))
m=np.array([r[1] for r in R]); print(s,len(F),'frames, missing',sorted(set(range(n[0],n[-1]+1))-set(n))[:30],'mean %.1f..%.1f'%(m.min(),m.max()),'black',min(r[2] for r in R),max(r[2] for r in R),'clip max %.3f'%max(r[3] for r in R))
if len(m)>4:
    d=np.abs(m[2:]-2*m[1:-1]+m[:-2]); k=np.argsort(-d)[:5]; print('  flicker (2nd difference of mean): median %.3f, worst'%np.median(d),[(n[i+1],round(float(d[i]),2)) for i in k])
k=np.linspace(0,len(F)-1,min(12,len(F))).round().astype(int); t=[cv2.putText(R[i][0].copy(),str(n[i]),(8,22),0,.6,(255,255,255),1) for i in k]
while len(t)%4: t.append(t[0]*0)
cv2.imwrite(f'stills/LOOK/seq_{s}.png',np.vstack([np.hstack(t[i:i+4]) for i in range(0,len(t),4)]))
