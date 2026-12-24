import sys,numpy as np,cv2; sys.path.insert(0,'work/ASM'); import OpenEXR
def ch(p):
    with OpenEXR.File(p, separate_channels=True) as e: return [str(q.name()) for q in e.parts],{k:v.pixels.copy() for q in e.parts for k,v in q.channels.items()}
(pa,a),(pb,b)=ch("tmp/dry/S04/0048.exr"),ch("tmp/desp/0048.exr"); print(pa==pb,pa,list(a)==list(b),[k for k in a if not np.array_equal(a[k],b[k])],[str(b[k].dtype) for k in b][:3])
g=lambda c:np.stack([next(v for k,v in c.items() if "Combined" in k and k.endswith("."+x)) for x in "BGR"],-1).astype(np.float32); A,B=g(a),g(b)
tm=lambda a:np.power(np.clip(a,0,None)/(np.clip(a,0,None)+.4),1/2.2); c=(A!=B).any(-1).astype(np.uint8)
cv2.imwrite("tmp/desp/cmp.png",(255*np.vstack([np.hstack([tm(x)[y:y+360,z:z+740] for x in(A,B)]) for y,z in((520,680),(100,200))])).astype(np.uint8)); cv2.imwrite("tmp/desp/mask.jpg",cv2.resize(255*cv2.dilate(c,np.ones((5,5),np.uint8)),(960,540),interpolation=cv2.INTER_AREA))
