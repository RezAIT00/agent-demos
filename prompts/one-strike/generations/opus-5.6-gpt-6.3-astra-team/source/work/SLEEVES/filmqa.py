# filmqa.py FILM : every film frame against the graded frame that should be there and its neighbours; also doubled frames and all 9 cuts as a sheet
import cv2,numpy as np,sys
from concurrent.futures import ThreadPoolExecutor as T
cv2.setNumThreads(1)
P=[('S01',1,108),('S02',1,72),('S03',1,66),('S04',1,56),('S05',1,54),('S06',1,108),('S07',11,84),('S08',1,64),('S09',1,156),('S10',1,96)]
E=[(s,f) for s,a,b in P for f in range(a,b+1)]
def sm(a): return cv2.resize(a,(480,270),interpolation=cv2.INTER_AREA).astype('f')
def g(x):
    with open(f'render/graded/{x[0]}/{x[1]:04d}.png','rb') as h: return sm(cv2.imdecode(np.frombuffer(h.read(),'uint8'),1))
with T(3) as p: G=list(p.map(g,E))
c=cv2.VideoCapture(sys.argv[1]); print('header',c.get(3),c.get(4),c.get(5),c.get(7)); F=[]; cut={}; n=0
st=np.cumsum([0]+[b-a+1 for s,a,b in P])
while True:
    ok,a=c.read()
    if not ok: break
    n+=1; F.append(sm(a))
    if any(abs(n-(k+.5))<2 for k in st[1:]): cut[n]=cv2.resize(a,(480,270),interpolation=cv2.INTER_AREA)
print('decoded',n,'expected',len(E),'+ 24 black'); bad=[]; D=[]
for i,x in enumerate(E):
    if i>=n: bad.append((i+1,x,'missing')); continue
    d={j:float(np.abs(F[i]-G[j]).mean()) for j in range(max(0,i-2),min(len(E),i+3))}; D.append(d[i]); b=min(d,key=d.get)
    if b!=i and d[b]<d[i]*.98: bad.append((i+1,x,'looks like',E[b],round(d[i],2),round(d[b],2)))
    if i and np.abs(F[i]-F[i-1]).mean()<.25*np.abs(G[i]-G[i-1]).mean(): bad.append((i+1,x,'doubled?'))
D=np.array(D); print('difference to graded: median',round(float(np.median(D)),2),'worst',[(int(i)+1,E[i],round(float(D[i]),2)) for i in np.argsort(-D)[:8]])
print('PROBLEMS',bad or 'none'); print('black end: max level',[round(float(f.max()),1) for f in F[len(E):]][:30])
R=[]
for k in st[1:]:
    r=[]
    for m in range(k-1,k+3):
        q=cut.get(m,np.zeros((270,480,3),'uint8')).copy(); lab=E[m-1] if m<=len(E) else ('black',m); cv2.putText(q,f'{m} {lab[0]} f{lab[1]}',(6,22),0,.6,(0,255,255),2); r.append(q)
    R.append(np.hstack(r))
cv2.imwrite('tmp/slq/film_cuts.jpg',np.vstack(R))
