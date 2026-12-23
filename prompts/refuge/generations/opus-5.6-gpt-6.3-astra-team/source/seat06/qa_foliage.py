"""CPU inspection of second differences on small registered foliage patches."""
from qa_frames import *
from qa_views import read

def areas(f):
    # Boundaries follow the camera. Avoid the arm, the moving front leaf and the stump.
    key=np.array([366,391,410,420,430,434])
    def t(values):return int(np.interp(f,key,values))
    return {
       "left leaves":(22,24,t([365,365,290,195,140,123]),t([430,430,318,202,123,100])),
       "right leaves":(t([1360,1340,1520,1640,1710,1740]),24,1888,t([425,425,390,340,275,235])),
       "left grass":(23,835,t([250,254,195,120,75,72]),1056),
       "centre grass":(t([505,500,425,330,210,164]),t([912,904,907,911,937,947]),t([694,696,628,520,388,336]),1057)
    }

def patches(b,points):
    # Each centre has a 16x16 patch. Recover native-pixel changes and the
    # response on an area large enough to flicker when seen at viewing size.
    yy,xx=np.mgrid[-8:8,-8:8].astype(np.int32)
    y=points[:,0,None]+yy.ravel()
    x=points[:,1,None]+xx.ravel()
    return y,x,b.y[y,x].astype(np.float32)

def track(b,a,points,y,x,target):
    vec,med=motion(b,a)
    gy,gx=points[:,0]//b.tile,points[:,1]//b.tile
    parity=np.arange(len(points))
    best=np.full(len(points),1.e6)
    flow=np.zeros(points.shape,dtype=np.int32)
    r=64
    ref=np.pad(a.y,r,mode='edge').astype(np.float32)
    for v in (vec[gy,gx],med[gy,gx]):
        for k in (2,1):
            cand=v.copy() if k==2 else flow.copy()
            for dy in (-k,0,k):
                for dx in (-k,0,k):
                    loc=cand+[dy,dx]
                    q=ref[y+loc[:,0,None]+r,x+loc[:,1,None]+r]
                    err=np.mean(np.minimum(abs(q-target),28),axis=1)
                    sel=err<best
                    flow[sel]=loc[sel]
                    best[sel]=err[sel]
    # Subpixel refinement from the local linearised brightness constraint.
    u=y+flow[:,0,None]+r
    v=x+flow[:,1,None]+r
    zero=ref[u,v]
    j=np.stack([(ref[u+1,v]-ref[u-1,v])*.5,(ref[u,v+1]-ref[u,v-1])*.5],axis=2)
    reg=np.eye(2,dtype=np.float32)*30
    jt=j.transpose(0,2,1)
    delta=np.linalg.solve(jt@j+reg,jt@(target-zero)[:,:,None]).clip(-.75,.75)[:,:,0]
    dy,dx=delta[:,0,None],delta[:,1,None]
    fy,fx=np.abs(dy),np.abs(dx)
    iy,ix=np.sign(dy).astype(np.int32),np.sign(dx).astype(np.int32)
    warped=(zero*(1-fy)+ref[u+iy,v]*fy)*(1-fx)+(ref[u,v+ix]*(1-fy)+ref[u+iy,v+ix]*fy)*fx
    return warped,flow+delta,best

def measure(a,b,c,f):
    regions=areas(f)
    pts=[]
    labels=[]
    for k,(l,t,r,bottom) in regions.items():
        grid=np.mgrid[t+8:bottom-7:22,l+8:r-7:22].reshape(2,-1).T
        pts.append(grid)
        labels+=[k]*len(grid)
    ids=np.array(labels)
    pts=np.vstack(pts).astype(np.int32)
    y,x,raw=patches(b,pts)
    prev,left,e1=track(b,a,pts,y,x,raw)
    after,right,e2=track(b,c,pts,y,x,raw)
    valid=(np.maximum(e1,e2)<14)&(np.linalg.norm(left+right,axis=1)<3)
    def reversal(A,B,C):
        return np.maximum(0,np.maximum(B-np.maximum(A,C),np.minimum(A,C)-B))
    def pool(X):
        return X.reshape(len(pts),4,4,4,4).mean(axis=(2,4)).reshape(len(pts),-1)
    single=reversal(prev,raw,after)
    pooled=reversal(*map(pool,(prev,raw,after)))
    results={}
    for k in regions:
        mask=(ids==k)&valid
        base=dict(tested=int((ids==k).sum()),kept=int(mask.sum()))
        if not mask.any():results[k]=base;continue
        err=pooled.mean(axis=1)
        i=int(np.argmax(np.where(mask,err,-1)))
        results[k]=dict(**base,pixel=round(float(single[mask].mean()),3),
                      coarse=round(float(pooled[mask].mean()),3),p99=round(float(np.percentile(pooled[mask],99)),3),
                      bright_area=round(float((pooled[mask]>12).mean())*100,4),f=f,
                      x=int(pts[i,1]),y=int(pts[i,0]),score=round(float(err[i]),3),
                      flow=[np.rint(v[i]).astype(int).tolist() for v in (left,right)])
    return results

def main():
    low_priority()
    path=HERE/'qa/wide'
    frames={}
    a,b=[Frame(read("beauty",f)) for f in (365,366)] if (ROOT/"frames/beauty/0365.png").exists() else (None,Frame(read("beauty",366)))
    for f in range(366,435):
        c=Frame(read("beauty",f+1))
        if a is not None:frames[f]=measure(a,b,c,f)
        a,b=b,c
    atomic_json(path/'foliage.json',frames)
    for key in areas(390):
        valid=[r[key] for r in frames.values() if 'pixel' in r[key]]
        print(key, len(valid))
        for p in ["pixel","coarse","p99","bright_area","score"]:
            print(p,"med / max / f",round(float(np.median([r[p] for r in valid])),3),max((r[p],r['f']) for r in valid))
        print("crops",sorted([(r["score"],r["f"],r["x"],r["y"]) for r in valid],reverse=True)[:5])
    print(clock())
if __name__=="__main__":main()
