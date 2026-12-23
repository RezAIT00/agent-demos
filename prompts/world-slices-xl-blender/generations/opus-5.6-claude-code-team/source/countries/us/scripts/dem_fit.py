"""resample DEM into wedge space for a fit. dem_fit.py <fit index> -> dem_wedge_<i>.npy (1 m grid x -520..520, y 0..1220) + preview"""
import sys,json,math,subprocess,numpy as np,os
from scipy import ndimage as nd
from PIL import Image,ImageDraw
T='countries/us/downloads/terrain/';i=int(sys.argv[1]);F=json.load(open(T+'fit.json'))[i];_,_,_,k,mir,fw,s0,th,tx,ty=F
I=json.load(open(T+'gc12.npy.json'));m=I['mpp']
X,Y=np.meshgrid(np.arange(-520,521.),np.arange(0,1221.));c,s=math.cos(th),math.sin(th)
def to_en(x,y):  # inverse of Y=(X-mx)R^T+mw ; X = R^T (Y-t)
    u,v=x-tx,y-ty;a=c*u+s*v;b=-s*u+c*v;return a*k*mir,b*k
E_,N_=to_en(X,Y);px,py=E_/m+I['x0'],-N_/m+I['y0']   # z12 global pixels
f=4;n=2**14*256;lon=lambda x:x*f/n*360-180;lat=lambda y:math.degrees(math.atan(math.sinh(math.pi*(1-2*y*f/n))))
b=(lat(py.max()),lat(py.min()),lon(px.min()),lon(px.max()));print('bbox',b)
fn=T+f'gc14_{i}.npy'
if not os.path.exists(fn): subprocess.check_call([sys.executable,'-I','countries/us/scripts/dem.py',fn,'14',*map(str,b)])
D=np.load(fn);J=json.load(open(fn+'.json'));Z=nd.map_coordinates(D,[py*f-J['y0'],px*f-J['x0']],order=3,mode='nearest').astype(np.float32);np.save(T+f'dem_wedge_{i}.npy',Z);print('z',Z.min(),Z.max(),'px in wedge m',J['mpp']/k)
gy,gx=np.gradient(Z/9.6);sh=np.clip((gx*.7+gy*-.3+.6)/np.sqrt(1+gx**2+gy**2),0,1);h=(Z-Z.min())/(Z.max()-Z.min());rgb=np.stack([sh*(.4+.6*h),sh*(.45+.35*h),sh*(.6-.1*h)],-1)
R=np.hypot(X,Y);A=np.abs(np.arctan2(X,Y));o=(R<1200)&(R>60)&(A<math.radians(22.5));rgb[~o]*=.45
im=Image.fromarray((rgb[::-1]*255).astype(np.uint8));im.save(T+f'fit_{i}.png')
