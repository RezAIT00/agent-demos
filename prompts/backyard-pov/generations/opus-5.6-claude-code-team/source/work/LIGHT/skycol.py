import numpy as np, OpenImageIO as oiio, json
J=json.load(open("work/LIGHT/light.json")); a=oiio.ImageBuf(J["tex"]).get_pixels(oiio.FLOAT)[...,:3]; H=a.shape[0]-4; W=a.shape[1]
def s(y,e,r=2):
    j=int(4+(90-e)/92*H); i=int((.5-y/360)*W); d=int(r/92*H); p=a[max(0,j-d):j+d,np.arange(i-d,i+d)%W].reshape(-1,3); q=np.median(p,0); return q
for y,e in ((-112,45),(-80,40),(-140,40),(80,40),(10,45),(-46,12),(-112,12),(-172,12),(35,48),(20,38)): q=s(y,e); print(y,e,np.round(q,2),"r:g:b",np.round(q/q[1],2))
Y=a@np.array([.2126,.7152,.0722],np.float32); print("max",Y.max(),"p99.9",np.percentile(Y,99.9),"cloud p95",np.percentile(Y,95)); m=Y>np.percentile(Y,93); print("cloud colour",np.round(np.median(a[m],0)/np.median(a[m][:,1]),3))
