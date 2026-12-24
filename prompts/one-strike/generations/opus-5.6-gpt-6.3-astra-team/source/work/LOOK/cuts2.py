"""real cuts: last frame of A next to first frame of B from the film folder"""
import glob,cv2,numpy as np,os
S=[f'S{i:02d}' for i in range(1,11)]; g={s:sorted(glob.glob(f'render/graded/{s}/0*.png')) for s in S}; R=[]
for a,b in zip(S,S[1:]):
    if g[a] and g[b]:
        t=[cv2.imread(g[a][-1]),cv2.imread(g[b][0])]; q=[(round(i.mean()),int(np.percentile(i.max(2),2)),int(np.percentile(i.max(2),99.5)),(i.reshape(-1,3).mean(0)[::-1]/max(i.mean(),1)).round(2).tolist()) for i in t]
        print(a,os.path.basename(g[a][-1])[:4],q[0],'>',b,os.path.basename(g[b][0])[:4],q[1]); R.append(np.hstack([cv2.resize(i,(480,270),interpolation=cv2.INTER_AREA) for i in t]))
while len(R)%2: R.append(R[0]*0)
cv2.imwrite('stills/LOOK/cuts.png',np.vstack([np.hstack(R[i:i+2]) for i in range(0,len(R),2)]))
