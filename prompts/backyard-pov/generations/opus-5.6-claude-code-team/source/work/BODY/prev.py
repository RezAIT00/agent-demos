"""Quick CPU clay preview (painter's algorithm, lambert) so shape checks need no GPU slot. img(v,f,az,el,...) -> BGR array. v in any unit, Z up."""
import numpy as np, cv2
def img(v,f,az=0,el=0,size=520,center=None,span=None,col=(150,175,205),light=(-.4,-.5,.8),smooth=True,vc=None,bg=60,ss=2):
    v=np.asarray(v,float); a,e=np.radians([az,el]); d=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]); r=np.array([np.cos(a),np.sin(a),0]); u=np.cross(d,r)*1.0; u=np.cross(d,r); 
    S=size*ss; q=np.stack((v@r,v@u,v@d),1); used=np.unique(f)
    c=(q[used].min(0)+q[used].max(0))/2 if center is None else np.array([np.dot(center,r),np.dot(center,u),0]); sp=span or (q[used].max(0)-q[used].min(0))[:2].max()*1.06
    p=np.stack(((q[:,0]-c[0])/sp*S+S/2,S/2-(q[:,1]-c[1])/sp*S),1)
    n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); fn=n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
    if smooth:
        vn=np.zeros_like(v)
        for k in range(3): np.add.at(vn,f[:,k],n)
        vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12; sn=vn[f].mean(1); sn/=np.linalg.norm(sn,axis=1,keepdims=True)+1e-12
    else: sn=fn
    L=np.array(light,float); L=L[0]*r-L[1]*d*1.0+L[2]*u; L/=np.linalg.norm(L); sh=np.clip(sn@L,0,1)*.85+.12+.08*np.clip(sn@d,0,1)
    vis=(fn@d)>0; idx=np.nonzero(vis)[0]; idx=idx[np.argsort(q[f[idx],2].mean(1))]
    base=np.asarray(col,float) if vc is None else vc[f].mean(1)
    im=np.full((S,S,3),bg,np.uint8); pi=np.round(p*16).astype(np.int32); C=np.clip(sh[:,None]*base,0,255)
    lo=p[f].min(1); hi=p[f].max(1); ok=(hi[:,0]>0)&(hi[:,1]>0)&(lo[:,0]<S)&(lo[:,1]<S)
    for t in idx:
        if ok[t]: cv2.fillConvexPoly(im,pi[f[t]],C[t].tolist(),cv2.LINE_8,4)
    return cv2.resize(im,(size,size),interpolation=cv2.INTER_AREA)
def sheet(ims,cols,path,labels=None):
    h,w=ims[0].shape[:2]; rows=-(-len(ims)//cols); s=np.zeros((rows*h,cols*w,3),np.uint8)
    for i,m in enumerate(ims):
        y,x=i//cols*h,i%cols*w; s[y:y+h,x:x+w]=m
        if labels: cv2.putText(s,labels[i],(x+6,y+18),cv2.FONT_HERSHEY_SIMPLEX,.5,(255,255,255),1,cv2.LINE_AA)
    cv2.imwrite(path,s,[1,88])
