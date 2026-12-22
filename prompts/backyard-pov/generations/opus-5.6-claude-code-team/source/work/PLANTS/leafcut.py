"""Scanned leaf atlases -> tight opaque leaf cut-outs (2D outline meshes + UV) and clean, colour-bled 1K/2K atlases. python work/PLANTS/leafcut.py"""
import cv2, numpy as np, os, sys, pickle, concurrent.futures as cf
from scipy.spatial import Delaunay
from scipy.ndimage import distance_transform_edt
SRC='assets/other/acg/%s/'; DST='assets/PLANTS/'
# set: (key, up direction of the tip in the image, out size, hi pts, lo pts, min area fraction, synthetic holes per leaf variant list, (gain rgb), saturation)
S={ 'LeafSet001':('rose','up',1024,44,16,.004,[0,0,0,1]), 'LeafSet002':('box','up',1024,96,34,.004,[0]), 'LeafSet004':('lilac','up',1024,34,14,.004,[0,0,1]),
 'LeafSet011':('dead','up',1024,40,16,.004,[0]), 'LeafSet013':('budd','up',1024,28,12,.002,[0]), 'LeafSet014':('hydr','up',1024,44,16,.004,[0,0,1]),
 'LeafSet015':('purp','up',1024,36,14,.012,[0,0,1]), 'LeafSet017':('ivy','up',2048,48,20,.004,[0]), 'LeafSet018':('hosta','up',2048,60,24,.01,[0,1,3,7]),
 'LeafSet020':('dand','up',1024,40,18,.002,[0]), 'LeafSet022':('laur','up',2048,30,12,.004,[0]), 'LeafSet023':('lila2','right',1024,30,14,.004,[0,1]),
 'LeafSet024':('vibu','up',2048,34,14,.004,[0,0,1]), 'LeafSet025':('gera','up',2048,110,52,.004,[0]), 'LeafSet026':('dock','right',1024,70,30,.003,[0]),
 'LeafSet029':('ivyy','right',1024,36,16,.003,[0]), 'LeafSet030':('oakd','left',1024,60,26,.001,[0]), 'LeafSet008':('yell','right',1024,36,14,.003,[0]), 'FlowerSet001':('daisy','up',1024,80,40,.004,[0]),
 'Foliage002':('plume','up',1024,120,50,.001,[0]),}
UP={'up':(0,-1),'down':(0,1),'left':(-1,0),'right':(1,0)}
def rd(k,w,flag=cv2.IMREAD_COLOR):
    d=SRC%k; f=[x for x in os.listdir(d) if w in x]; return cv2.imread(d+f[0],flag) if f else None
def tri(mask,cnts,n,axis,rng):
    """mask uint8 crop-size full image, cnts list of contours (outer first, then holes)"""
    pts=[]
    per=cv2.arcLength(cnts[0],True)
    lo,hi=0.0002*per,0.08*per
    for _ in range(18):
        m=(lo+hi)/2; a=cv2.approxPolyDP(cnts[0],m,True)
        if len(a)>n: lo=m
        else: hi=m
    out=cv2.approxPolyDP(cnts[0],hi,True)[:,0].astype(float)
    P=[]; step=per/n*1.25
    for a,b in zip(out,np.roll(out,-1,0)):
        k=max(1,int(np.ceil(np.linalg.norm(b-a)/(step*1.5)))); P+= [a+(b-a)*i/k for i in range(k)]
    P=np.array(P); ho=[cv2.approxPolyDP(h,1.2,True)[:,0].astype(float) for h in cnts[1:]]
    ho=[h if len(h)>=4 else None for h in ho]; ho=[h[::max(1,len(h)//9)] for h in ho if h is not None]
    x0,y0=out.min(0); x1,y1=out.max(0); s=np.sqrt(cv2.contourArea(cnts[0])/max(4,n*.42)); dt=cv2.distanceTransform(mask,cv2.DIST_L2,3)
    g=[]
    for j,y in enumerate(np.arange(y0,y1,s*.9)):
        for x in np.arange(x0+(j%2)*s/2,x1,s):
            if dt[min(int(y),mask.shape[0]-1),min(int(x),mask.shape[1]-1)]>s*.42: g.append((x,y))
    b,t=axis; mid=[b+(t-b)*f for f in np.linspace(.04,.96,max(4 if n>11 else 3,n//7))]; mid=[m for m in mid if dt[int(m[1]),int(m[0])]>1.5]
    g=[q for q in g if not mid or min(np.linalg.norm(np.array(q)-m) for m in mid)>s*.5]
    A=np.concatenate([P]+ho+([np.array(g)] if g else [])+([np.array(mid)] if mid else [])); A=np.unique(np.round(A,2),axis=0)
    T=Delaunay(A).simplices; keep=[]
    big=cv2.dilate(mask,np.ones((3,3),np.uint8))
    for q in T:
        v=A[q]; c=v.mean(0); sm=[c]+[(v[i]*.46+v[(i+1)%3]*.46+v[(i+2)%3]*.08) for i in range(3)]
        ins=[big[int(np.clip(p[1],0,mask.shape[0]-1)),int(np.clip(p[0],0,mask.shape[1]-1))]>0 for p in sm]
        ar=abs(np.cross(v[1]-v[0],v[2]-v[0]))
        if ins[0] and sum(ins)>=3 and ar>.5: keep.append(q)
    T=np.array(keep); u=np.unique(T); r=np.full(len(A),-1); r[u]=np.arange(len(u)); return A[u],r[T]
def one(k):
    key,up,size,nh,nl,mina,holes=S[k]; rng=np.random.default_rng(abs(hash(key))%999 if 0 else sum(map(ord,key)))
    c=rd(k,'Color'); o=rd(k,'Opacity',cv2.IMREAD_GRAYSCALE); nm=rd(k,'NormalGL')
    if c is None: return key,None
    W0=c.shape[1]; sc=size/W0
    if c.shape[0]!=c.shape[1]: pass
    H,W=c.shape[:2]; o=cv2.resize(o,(W,H)); m=(o>110).astype(np.uint8)
    core=cv2.erode(m,np.ones((3,3),np.uint8),iterations=2 if W>=2048 else 1); m=core if key not in('plume',) else m
    n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8); leaves=[]
    for i in range(1,n):
        if st[i,4]<mina*W*W: continue
        q=(lab==i).astype(np.uint8)
        if key not in('box','plume','dand','daisy'):   # cut the petiole off, stems are built as geometry
            r=max(3,int(np.sqrt(st[i,4])*(.035 if key in('gera','oakd') else .055)))|1; q=cv2.morphologyEx(q,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(r,r)))
            _n,_l,_s,_=cv2.connectedComponentsWithStats(q,connectivity=4); q=(_l==1+np.argmax(_s[1:,4])).astype(np.uint8)
        ys,xs=np.nonzero(q); u=np.array(UP[up],float); pr=xs*u[0]+ys*u[1]
        p=np.stack([xs,ys],1).astype(float); a,b=np.percentile(pr,.15),np.percentile(pr,99.85); base=p[pr<=a].mean(0); tip=p[pr>=b].mean(0); cen=p.mean(0)
        for hv,nholes in enumerate(holes):
            mk=q.copy(); L=np.linalg.norm(tip-base)
            for _ in range(nholes):
                for _t in range(30):
                    z=p[rng.integers(len(p))]; f=(z-base)@(tip-base)/L**2
                    if .15<f<.9: break
                rr=L*rng.uniform(.015,.045); ang=np.linspace(0,2*np.pi,14,endpoint=False); rad=rr*rng.uniform(.6,1.25,14); el=rng.uniform(.5,1); th=rng.uniform(0,3.14)
                e=np.stack([np.cos(ang)*rad,np.sin(ang)*rad*el],1)@np.array([[np.cos(th),np.sin(th)],[-np.sin(th),np.cos(th)]]); cv2.fillPoly(mk,[(z+e).astype(np.int32)],0)
            if nholes: nn,l2,s2,_=cv2.connectedComponentsWithStats(mk); mk=(l2==1+np.argmax(s2[1:,4])).astype(np.uint8)
            cs,hi_=cv2.findContours(mk,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); out=max((x for x,h in zip(cs,hi_[0]) if h[3]<0),key=cv2.contourArea); inn=[x for x,h in zip(cs,hi_[0]) if h[3]>=0 and cv2.contourArea(x)>(W/1024*6)**2]
            r={}
            for lod,nn in(('hi',nh),('lo',nl),('xs',max(6,int(nl*.42)))):
                A,T=tri(mk,[out]+(inn if (lod=='hi' or nholes) else []),nn,(base,tip),rng)
                ax=(tip-base)/L; sd=np.array([-ax[1],ax[0]])   # image y is down -> sd = right-hand side when tip up
                xy=np.stack([(A-base)@sd/L,(A-base)@ax/L],1); uv=np.stack([(A[:,0]+.5)/W,1-(A[:,1]+.5)/H],1)
                v=xy[T]; ar=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]); T[ar<0]=T[ar<0][:,::-1]
                r[lod]=(xy.astype(np.float32),uv.astype(np.float32),T.astype(np.int32))
            leaves.append(r)
    # atlas: bleed leaf colour outwards, save jpg
    idx=distance_transform_edt(m==0,return_distances=False,return_indices=True); cb=c[idx[0],idx[1]]; nb=nm[idx[0],idx[1]]
    hh=int(size*H/W)
    cv2.imwrite(DST+f'PLANTS_{key}_col.jpg',cv2.resize(cb,(size,hh),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,93])
    cv2.imwrite(DST+f'PLANTS_{key}_nor.jpg',cv2.resize(nb,(1024,1024*H//W),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,95])
    px=c[m>0][::97].astype(float)/255; lin=np.where(px<=.04045,px/12.92,((px+.055)/1.055)**2.4).mean(0)[::-1]
    return key,leaves,lin
if __name__=='__main__':
    os.makedirs(DST,exist_ok=True); D={}
    with cf.ProcessPoolExecutor(8) as ex:
        for r in ex.map(one,[k for k in S if os.path.isdir(SRC%k)]):
            if r[1] is None: continue
            D[r[0]]=dict(leaves=r[1],lin=r[2]); print(r[0],len(r[1]),'tris hi',int(np.mean([len(l['hi'][2]) for l in r[1]])),'lo',int(np.mean([len(l['lo'][2]) for l in r[1]])),'mean lin rgb',np.round(r[2],3))
    pickle.dump(D,open('work/PLANTS/leaves.pkl','wb'))
    # check picture
    s=300; W=10; tiles=[]
    for k,v in D.items():
        a=cv2.imread(DST+f'PLANTS_{k}_col.jpg')
        for l in v['leaves'][:4]:
            for lod in('hi','lo'):
                xy,uv,T=l[lod]; im=np.full((s,s,3),60,np.uint8); f=(s-20)/max(np.ptp(xy[:,0]),np.ptp(xy[:,1])); q=np.stack([(xy[:,0]-xy[:,0].min())*f+10,s-10-(xy[:,1]-xy[:,1].min())*f],1)
                for t in T:
                    c=uv[t].mean(0); col=a[int(np.clip((1-c[1])*a.shape[0],0,a.shape[0]-1)),int(np.clip(c[0]*a.shape[1],0,a.shape[1]-1))].tolist(); cv2.fillPoly(im,[q[t].astype(np.int32)],col); cv2.polylines(im,[q[t].astype(np.int32)],True,(0,0,0),1)
                cv2.putText(im,k+lod,(4,14),0,.45,(255,255,255),1); tiles.append(im)
    while len(tiles)%W: tiles.append(np.zeros((s,s,3),np.uint8))
    cv2.imwrite('work/PLANTS/cut.jpg',cv2.resize(np.vstack([np.hstack(tiles[i:i+W]) for i in range(0,len(tiles),W)]),None,fx=.62,fy=.62,interpolation=cv2.INTER_AREA))
