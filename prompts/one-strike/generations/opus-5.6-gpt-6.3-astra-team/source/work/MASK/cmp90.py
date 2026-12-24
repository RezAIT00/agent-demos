import OpenEXR,numpy as np
from PIL import Image
def rd(p):
    c=OpenEXR.File(p).channels(); k=[n for n in c if 'Combined' in n]; 
    if not k: k=list(c)
    if len(k)==1: a=np.array(c[k[0]].pixels)
    else: a=np.stack([np.array(c[next(n for n in k if n.endswith('.'+q))].pixels) for q in 'RGB'],-1)
    return a[...,:3].astype('f4')
a=rd('render/frames/S01/0090.exr'); b=rd('work/MASK/ft/out/0090.exr'); print(a.shape,b.shape); a=a[:1080,:1920].reshape(540,2,960,2,3).mean((1,3))
d=np.abs(a-b).mean(-1); bx=np.zeros_like(d,bool)
for x0,y0,x1,y1 in ((1462,475,1505,584),(1368,154,1433,347)): bx[y0//2-4:y1//2+4,x0//2-4:x1//2+4]=True
from numpy import median
print('mean abs diff inside pill boxes',d[bx].mean(),'outside',d[~bx].mean(),'99.9% outside',np.quantile(d[~bx],.999))
t=lambda v:Image.fromarray((np.clip(v*2.5/(1+v*1.5),0,1)**(1/2.2)*255).astype('u1'))
W=Image.new('RGB',(1920,1080)); W.paste(t(a),(0,0)); W.paste(t(b),(960,0)); W.paste(t(np.repeat(d[...,None],3,-1)*4),(0,540)); W.paste(t(b).crop((600,30,880,340)).resize((488,540)),(960,540)); W.paste(t(a).crop((600,30,880,340)).resize((470,540)),(1450,540)); W.save('stills/MASK/S01_pills_test90.jpg',quality=92)
