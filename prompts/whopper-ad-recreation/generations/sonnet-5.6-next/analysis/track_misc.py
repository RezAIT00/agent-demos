import numpy as np, cv2, json
g=lambda f: cv2.imread('frames/f%04d.png'%(f+1),0)
# mayo spatula: template around its top-left shoulder in frame 265
tmpl=g(265)[300:600,300:800]
res={}
for f in range(258,272):
    r=cv2.matchTemplate(cv2.resize(g(f),None,fx=0.25,fy=0.25), cv2.resize(tmpl,None,fx=0.25,fy=0.25), cv2.TM_CCOEFF_NORMED)
    _,mx,_,loc=cv2.minMaxLoc(r)
    res[f]=(loc[0]*4-300, loc[1]*4-300, round(float(mx),2))
print('spatula offsets rel 265:',res)
# VHS rewind: best matching forward frame for every rewound frame
def prep(f):
    im=cv2.resize(g(f),(240,135),interpolation=cv2.INTER_AREA).astype(np.float32)
    im=cv2.GaussianBlur(im,(0,0),1.2)
    m=np.ones_like(im,bool); m[:28,170:]=False
    v=im[m]; v=(v-v.mean())/(v.std()+1e-6); return v
fwd={f:prep(f) for f in list(range(247,304))}
mapping={}
for f in range(304,346):
    v=prep(f); sc={k:float((v*w).mean()) for k,w in fwd.items()}
    top=sorted(sc,key=sc.get,reverse=True)[:3]
    mapping[f]=(top[0],round(sc[top[0]],3),[(k,round(sc[k],3)) for k in top[1:]])
for f,m in mapping.items(): print(f,m)
