import sys,os,glob;sys.path.insert(0,'post');import numpy as np
from PIL import Image
import OpenEXR
def rd(p):
    with OpenEXR.File(p) as f:
        q=f.parts[0].channels;k=[x for x in q if 'ombined' in x or x in('RGB','RGBA')][0];return np.array(q[k].pixels)[...,:3]
T=['old','rev3'];S=[]
for t in T:
    p=f'tmp/splash/flame_{t}.exr'
    if not os.path.exists(p): continue
    a=rd(p);m=a.mean(-1);print(f'{t:11s} {a.shape} px>1: {(m>1).sum():5d} = {100*(m>1).mean():5.2f}%  p50 {np.median(m):.3f} p90 {np.percentile(m,90):.3f} p99 {np.percentile(m,99):.3f} max {m.max():.2f}')
    S.append(Image.fromarray((np.clip(a/(a+.6)*1.3,0,1)**.45*255).astype('u1')).resize((a.shape[1]*4,a.shape[0]*4),0))
if S:
    W=sum(i.width+6 for i in S);o=Image.new('RGB',(W,S[0].height));x=0
    for i in S:o.paste(i,(x,0));x+=i.width+6
    o.save('stills/SPLASH/flame_test.png')
