"""quick software view of a foot npz: python soft.py N out.png ax ay az  (view dir from azimuth, elevation) """
import numpy as np, sys, cv2
d=np.load(f'work/LEGS/geo/foot{sys.argv[1]}.npz'); S=1500.
def view(az,el,straw=True):
    az,el=np.radians([az,el]); fw=np.array([np.cos(el)*np.sin(az),-np.cos(el)*np.cos(az),np.sin(el)]); r=np.array([np.cos(az),np.sin(az),0]); u=np.cross(fw,r)*1.; u=np.cross(fw,r); 
    if u[2]<0: u=-u
    Z=np.full((620,560),-9.); C=np.zeros((620,560,3)); L=np.array([-.5,.45,.75]); L/=np.linalg.norm(L)
    for k,(v,f,col) in enumerate([(d['tv'],d['tf'],(1,.75,.6)),(d['s_v'],d['s_f'][:,:3],(.5,.8,1)),(d['t_v'],d['t_f'][:,:3],(1,1,1))]):
        if k==1 and not straw: continue
        a=v[f]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; n*=np.sign(n@fw)[:,None]
        sh=np.clip(n@(r*L[0]+u*L[1]+fw*L[2]),0,1)*.9+.08
        for w in ((1/3,)*3,(.6,.2,.2),(.2,.6,.2),(.2,.2,.6)):
            p=(a*np.array(w)[None,:,None]).sum(1)-[.2,-.01,.09]; x=(p@r*S+280).astype(int); y=(310-p@u*S).astype(int); z=p@fw; ok=(x>=0)&(x<560)&(y>=0)&(y<620); o=np.argsort(z[ok]); X,Y,ZZ=x[ok][o],y[ok][o],z[ok][o]; b=ZZ>Z[Y,X]; Z[Y[b],X[b]]=ZZ[b]; C[Y[b],X[b]]=(sh[ok][o][b])[:,None]*np.array(col)
    return (np.clip(C,0,1)**.7*255).astype(np.uint8)
cv2.imwrite(sys.argv[2],np.hstack([view(-25,25),view(-75,15),view(-25,25,False),view(60,20)]))
