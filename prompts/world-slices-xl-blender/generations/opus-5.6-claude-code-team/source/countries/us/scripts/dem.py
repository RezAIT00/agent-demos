"""terrarium tiles -> npy mosaic. dem.py out.npy zoom lat0 lat1 lon0 lon1"""
import sys,io,math,json,urllib.request,concurrent.futures as cf,numpy as np
from PIL import Image
out,z=sys.argv[1],int(sys.argv[2]);la0,la1,lo0,lo1=map(float,sys.argv[3:7]);n=2**z
X=lambda lo:(lo+180)/360*n
Y=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
x0,x1,y0,y1=int(X(lo0)),int(X(lo1)),int(Y(la1)),int(Y(la0));M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
def g(t):
    x,y=t
    for _ in range(4):
        try:
            a=np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',headers={'User-Agent':'python'}),timeout=30).read())).convert('RGB'),np.float32);return x,y,a[...,0]*256+a[...,1]+a[...,2]/256-32768
        except Exception as e: er=e
    print('fail',t,er);return x,y,np.zeros((256,256),np.float32)
with cf.ThreadPoolExecutor(24) as ex:
    for x,y,a in ex.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): M[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
np.save(out,M);lat=(la0+la1)/2;mpp=40075016.7/n/256*math.cos(math.radians(lat));json.dump(dict(x0=x0*256,y0=y0*256,z=z,mpp=mpp),open(out+'.json','w'));print(M.shape,M.min(),M.max(),'m/px',mpp)
