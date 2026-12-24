import sys; sys.path.insert(0,'post'); import grade as G,cv2,numpy as np
V=[dict(exposure=.25),dict(exposure=.55,contrast=1.40),dict(exposure=.55,shade=.8,shade_knee=.06),dict(exposure=.45,contrast=1.45,shade=.7,shade_knee=.05)]
rows=[]
for f in (11,15,25,45,80,84):
    a,m=G.read(f'render/frames/S07/{f:04d}.exr'); r=[]
    for e in V:
        o=G.grade(a,m,'S07',f,e); L=o.max(2); r.append(cv2.resize(o,(480,270),interpolation=cv2.INTER_AREA)); print(f,e,'mean %.0f p1 %.0f p10 %.0f p99.9 %.0f clip %.3f'%(o.mean(),np.percentile(L,1),np.percentile(L,10),np.percentile(L,99.9),(o.min(2)>250).mean()*100))
    rows.append(np.hstack(r))
cv2.imwrite('stills/LOOK/_peek.png',np.vstack(rows))
