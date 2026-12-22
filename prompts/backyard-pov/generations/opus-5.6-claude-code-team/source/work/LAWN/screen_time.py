"""Where on the lawn does the eye land, how near, how big is a pixel there. Writes work/LAWN/lod.npz (min distance / max px-per-mm per 0.25 m cell)."""
import sys,os,json,math,numpy as np
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));sys.path.insert(0,R+"/core");import layout as L,ground
j=json.load(open(R+"/core/camera.json"));d=np.array(j["data"],float);print(j.get("version"),d.shape)
xs=np.arange(-8,8.01,.25);ys=np.arange(0,17.01,.25);X,Y=np.meshgrid(xs,ys);P=np.stack([X,Y,ground.z(X,Y)+.04],-1).reshape(-1,3)
best=np.full(len(P),1e9);cnt=np.zeros(len(P))
for f in range(0,1800,5):
    r=d[f];w,x,y,z=r[3:7]
    M=np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
    q=(P-r[:3])@M; dep=-q[:,2]; t=math.tan(math.radians(r[7])/2)
    v=(dep>.05)&(np.abs(q[:,0])<dep*t*1.03)&(np.abs(q[:,1])<dep*t*9/16*1.03)
    dist=np.linalg.norm(q,axis=1); best=np.where(v,np.minimum(best,dist),best); cnt+=v*5/30
B=best.reshape(X.shape);C=cnt.reshape(X.shape)
np.savez(R+"/work/LAWN/lod.npz",x=xs,y=ys,best=B,sec=C)
print("nearest visible distance per metre cell (rows y 16..0, cols x -8..8)")
for yy in range(16,-1,-1): print(f"{yy:2d}",*[f"{min(99,B[yy*4:yy*4+4,xx*4:xx*4+4].min()):5.1f}" for xx in range(16)])
for a,b in ((0,1.8),(1.8,2.5),(2.5,4),(4,7),(7,99)): print(a,b,"m2:",((B>=a)&(B<b)).sum()/16)
