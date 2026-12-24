import sys,numpy as np; sys.path.insert(0,'work/SPLIT')
import OpenEXR
from PIL import Image
def exr(p):
    c=OpenEXR.File(p).channels(); k=[x for x in("RGB","RGBA","Combined.RGB","Combined.RGBA") if x in c]
    return (c[k[0]].pixels[...,:3] if k else np.stack([c[x].pixels for x in "RGB"],-1)).astype(np.float32)
a=exr('work/SPLIT/pano.exr'); print(a.shape)
h,w=a.shape[:2]
for lat0,lat1 in((90,45),(45,20),(20,5),(5,-10),(-10,-30),(-30,-90)):
    s=a[int((90-lat0)/180*h):int((90-lat1)/180*h), int(w*.36):int(w*.64)]; print(lat0,lat1,'mean',s.mean((0,1)).round(4),'p95',np.percentile(s,95).round(3))
c=a[int(h*.12):int(h*.88),int(w*.25):int(w*.75)][::1]; k=1
Image.fromarray((np.clip(c*1.6,0,1)**(1/2.2)*255).astype(np.uint8)).resize((1500,int(1500*c.shape[0]/c.shape[1])),3).save('work/SPLIT/pano_c.png')
