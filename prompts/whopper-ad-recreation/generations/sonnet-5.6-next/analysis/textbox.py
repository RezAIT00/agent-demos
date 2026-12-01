import numpy as np, json
from PIL import Image
def load(f): return np.asarray(Image.open('frames/f%04d.png'%(f+1)).convert('RGB')).astype(np.float32)
def hexc(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)
res={}
def box(m):
    ys,xs=np.where(m)
    if len(xs)<200: return None
    # robust extents
    cols=np.where(m.sum(0)>=3)[0]; rows=np.where(m.sum(1)>=3)[0]
    return [int(cols.min()),int(rows.min()),int(cols.max())+1,int(rows.max())+1]
for f in range(41,108):
    im=load(f)[:460]
    r,g,b=im[...,0],im[...,1],im[...,2]
    if f<=82:
        if f<=53: ref=[hexc('#fe8730')]; th=38
        else:
            # estimate text colour from a central strip: darkest saturated cluster
            sat=(im.max(2)-im.min(2)); sel=(sat>40)&(g<175)
            ref=[np.median(im[sel],axis=0)]; th=45
    elif f<=95: ref=[hexc('#ffaa00')]; th=45
    else: ref=[hexc('#ff8733')]; th=45
    d=np.min([np.linalg.norm(im-c,axis=2) for c in ref],axis=0)
    m=d<th
    bx=box(m); col=np.median(im[m],axis=0).astype(int) if m.sum()>50 else None
    res[f]=(bx,'#%02x%02x%02x'%tuple(col) if col is not None else None,int(m.sum()))
    print(f,res[f])
json.dump(res,open('textbox.json','w'))
