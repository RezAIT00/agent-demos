import numpy as np,json,math
from scipy import ndimage as nd
C='countries/us/cache/';Z=np.load(C+'height.npy');S=lambda x,y:nd.map_coordinates(Z,[np.asarray(y)/.5,(np.asarray(x)+520)/.5],order=1,mode='constant',cval=-300)
P=np.load(C+'river.npy');P=P if P[0,1]<P[-1,1] else P[::-1];a=math.radians(260);d=np.array([math.sin(a),math.cos(a)]);T=math.tan(math.radians(32));sg=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
t=np.arange(4,420,4.)
for i in range(0,len(P),12):
    x,y=P[i]
    if not(560<y<860): continue
    h=S(x+d[0]*t,y+d[1]*t);ex=h-(-146.5+T*t);k=ex>0
    print('s%4.0f (%4.0f,%4.0f)'%(sg[i],x,y),'lit' if not k.any() else 'max over %.0f at %.0f m (z %.0f), blocked %d-%d m at (%.0f,%.0f)'%(ex.max(),t[ex.argmax()],h[ex.argmax()],t[k][0],t[k][-1],x+d[0]*t[ex.argmax()],y+d[1]*t[ex.argmax()]))
import json as J
for t_ in J.load(open(C+'trail.json')): q=np.array(t_);print('trail',q[::12].round(0).tolist())
cam=J.load(open(C+'cam.json'));print([(c['f'],[round(v) for v in c['pos']]) for c in cam[14::4]])
