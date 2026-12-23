"""share of river and walls seen by the camera (f 785-862) that the sun reaches, per sun direction. system python"""
import numpy as np,json,math,sys
from scipy import ndimage as nd
C='countries/us/cache/';Z=np.load(C+(sys.argv[1] if len(sys.argv)>1 else 'height.npy'));H=.5;S=lambda x,y:nd.map_coordinates(Z,[y/H,(x+520)/H],order=1,mode='constant',cval=-300)
cam=json.load(open(C+'cam.json'));gy,gx=np.gradient(nd.gaussian_filter(Z,1.5),H)
rng=np.random.default_rng(1);X=[];F=[]
for c in cam:
    if not 785<=c['f']<=864: continue
    p=np.array(c['pos']);l=np.array(c['look'])-p;l/=np.linalg.norm(l);r=np.cross(l,[0,0,1]);r/=np.linalg.norm(r);u=np.cross(r,l);n=500;a,b=rng.uniform(-.9,.9,n),rng.uniform(-.506,.506,n);d=l+a[:,None]*r+b[:,None]*u;d/=np.linalg.norm(d,axis=1,keepdims=True)
    t=np.full(n,np.nan);tt=2.
    while tt<420:
        q=p+d*tt;h=(q[:,2]<S(q[:,0],q[:,1]))&np.isnan(t);t[h]=tt;tt*=1.02
    k=~np.isnan(t);X.append(p+d[k]*t[k,None]*.985);F.append(np.full(k.sum(),c['f']))
X=np.concatenate(X);F=np.concatenate(F);wat=X[:,2]<-145.6
def lit(az,el,P=X):
    a=math.radians(az);s=np.array([math.sin(a)*math.cos(math.radians(el)),math.cos(a)*math.cos(math.radians(el)),math.sin(math.radians(el))]);ok=np.ones(len(P),bool)
    for t in np.geomspace(1.5,420,70): q=P+s*t;ok&=q[:,2]+.4>S(q[:,0],q[:,1])
    return ok
print('points',len(X),'water',wat.sum())
for el in(24,28,32):
    for az in(260,265,270,280,290,300,310): o=lit(az,el);print(f'az {az} el {el}: all {o.mean():.2f} water {o[wat].mean():.2f} | by frame',' '.join('%d:%.2f'%(f,o[(F>=f)&(F<f+10)].mean()) for f in range(785,864,10)))
