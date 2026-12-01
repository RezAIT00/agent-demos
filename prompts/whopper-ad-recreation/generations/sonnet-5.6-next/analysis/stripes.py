import numpy as np, json, cv2
from PIL import Image
def load(f): return np.asarray(Image.open('frames/f%04d.png'%(f+1)).convert('RGB')).astype(np.float32)
def hexc(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)
def ext(im,col,th=16,roi=None,minarea=300):
    m=(np.linalg.norm(im-hexc(col),axis=2)<th).astype(np.uint8)
    if roi is not None:
        mm=np.zeros_like(m); x0,y0,x1,y1=roi; mm[y0:y1,x0:x1]=m[y0:y1,x0:x1]; m=mm
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(m,8)
    comps=[st[i] for i in range(1,n) if st[i][4]>minarea]
    if not comps: return None
    x0=min(c[0] for c in comps); y0=min(c[1] for c in comps); x1=max(c[0]+c[2] for c in comps); y1=max(c[1]+c[3] for c in comps)
    return [int(x0),int(y0),int(x1),int(y1),int(sum(c[4] for c in comps))]
out={}
rain=['#371a15','#4f2314','#b01d15','#d82301','#ff8733','#ffaa00','#ffc941','#f5ebde']
cols=[(-10,233),(233,473),(473,716),(716,960),(960,1203),(1203,1445),(1445,1685),(1685,1930)]
for f in range(128,143):
    im=load(f); r=[]
    for c,(a,b) in zip(rain,cols):
        r.append(ext(im,c,10,(max(0,a+8),0,min(1920,b-8),1080)))
    out['rain%d'%f]=r
    print(f, [None if e is None else (e[1],e[3]) for e in r])
print('--horizontal wipe')
for f in range(233,248):
    im=load(f); r=[ext(im,c,14,(0,y0,1920,y1)) for c,y0,y1 in [('#4f2314',0,356),('#d82301',364,716),('#f5ebde',724,1080)]]
    out['hw%d'%f]=r
    print(f, [None if e is None else (e[0],e[2]) for e in r])
print('--card road')
for f in range(36,56):
    im=load(f); r=[ext(im,c,22,(300,0,1700,1080)) for c in ['#4f2314','#d82301']]
    out['road%d'%f]=r
    print(f, [None if e is None else (e[0],e[1],e[2],e[3]) for e in r])
json.dump(out,open('stripes.json','w'))
