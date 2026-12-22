"""One-off: turns the first horizon table (baked over time along an older sun path) into the table over sun height that
skymodel.py reads. Same Blender sky, same settings; bake_horizon.py makes the same thing from scratch on a quiet PC."""
import numpy as np,sys; sys.path.insert(0,'shared'); import timeline as T
z=np.load('lead/cache/horizon.npz'); t=z['t']; h=z['h']; irr=z['irr']
tr=T.Track([(0,-96.5),(2.5,-93.2),(4.2,-89.5),(6.5,-77),(9.0,-58),(11.2,-39.5),(14.2,-24),(17.0,6),(19.5,46),(21.5,72),(23.0,83.0),(24.0,86.6)],sigma=.7)
def sd(H,lat=12,dec=-15):
    a=np.radians(H); lat,dec=np.radians(lat),np.radians(dec)
    d=np.array([-np.cos(dec)*np.sin(a),np.sin(dec)*np.cos(lat)-np.cos(dec)*np.cos(a)*np.sin(lat),np.sin(dec)*np.sin(lat)+np.cos(dec)*np.cos(a)*np.cos(lat)])
    return np.degrees(np.arcsin(d[2])),np.degrees(np.arctan2(d[1],d[0]))%360
E=[];H=[];I=[]
for i in range(len(t)):
    if t[i]>15: continue
    e,a=sd(tr(t[i])); x=np.arange(360.)
    e+=np.interp(e,[-9.3,-6.1,-3.0,2.2,12,40],[1.6,2.1,3.0,3.8,3.0,0])       # measured: anchor.npz (sun at -4, 0, 6 degrees)
    r=np.stack([np.interp((x+a)%360,np.arange(361.),np.append(h[i][:,c],h[i][0,c])) for c in range(3)],1)
    r=0.5*(r+np.roll(r[::-1],1,0))                      # the sky is symmetric about the sun
    E.append(e);H.append(r);I.append(irr[i])
o=np.argsort(E); E,H,I=np.array(E)[o],np.array(H)[o],np.array(I)[o]
G=np.array([-7.6,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,8,10,12,15,18,22,27,33,40,48,55,59.])
lg=lambda a:np.exp(np.stack([np.interp(G,E,np.log(a.reshape(len(E),-1)[:,k]+1e-7)) for k in range(a.reshape(len(E),-1).shape[1])],1)).reshape(len(G),*a.shape[1:]).astype(np.float32)
np.savez('lead/cache/horizon_el.npz',el=G,h=lg(H),irr=lg(I)); print(E[:5],E[-3:])
