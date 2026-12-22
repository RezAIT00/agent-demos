"""Atlas for the hoodie: left half front sheet, right half back sheet, 2 px per mm. R = height (seams, ribs, pocket), G = tone (fade, pills, a stain), B = rib mask"""
import sys,os,math,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import cv2,hoodie_shape as H
S=2048;W=1.06;R=np.random.default_rng(5);px=lambda x,z,b=0:(int(((x+.53)/W+b)*S),int((.365-z)/W*S));r,_=H.outline();out=[]
yy,xx=np.mgrid[0:S,0:S];X=xx/S*W-.53;Z=.365-yy/S*W;a=math.radians(66)
def noise(s,seed):q=np.random.default_rng(seed).normal(0,1,(max(2,S//s),)*2).astype("f");return cv2.resize(q,(S,S),interpolation=cv2.INTER_CUBIC)
def seam(h,t,pts,w=7,st=9):
    P=np.array([px(*p) for p in pts],np.int32);m=np.zeros((S,S),np.float32);cv2.polylines(m,[P],False,1.,w,cv2.LINE_AA);g=np.zeros((S,S),np.float32);cv2.polylines(g,[P],False,1.,3,cv2.LINE_AA);wd=cv2.GaussianBlur(m,(0,0),7);h+=wd*46-g*70;t-=g*.20+wd*.10
    for off in (-st,st):                                                          # twin needle stitching beside the seam
        for p,q in zip(P[:-1],P[1:]):
            d=q-p;L=np.hypot(*d);n=np.array([-d[1],d[0]])/max(L,1)*off
            for k in np.arange(0,L,7):
                u=p+n+d*k/max(L,1);v=u+d/max(L,1)*4;cv2.line(h,tuple(int(c) for c in u),tuple(int(c) for c in v),165.,1);cv2.line(t,tuple(int(c) for c in u),tuple(int(c) for c in v),1.07,1)
for side in (0,1):
    h=np.full((S,S),128.,np.float32)+noise(6,side)*5+noise(40,3+side)*7;t=np.full((S,S),1.,np.float32)+noise(200,7+side)*.035+noise(30,9+side)*.02;b=np.zeros((S,S),np.float32)
    # ribs: hem runs vertical, cuffs run along the sleeve
    hem=(Z<-.617)&(np.abs(X)<.29);b[hem]=1;u=X
    for s in (1,-1):
        l=(s*X-.265)*math.cos(a)-(Z+.055)*math.sin(a);w=-(s*X-.265)*math.sin(a)-(Z+.055)*math.cos(a);cf=(l>.556)&(l<.65)&(w>-.02)&(w<.13);b[cf]=1;u=np.where(cf,w,u)
    h+=b*(np.abs(np.sin(u*math.pi/.0036))*70-45);t-=b*(1-np.abs(np.sin(u*math.pi/.0036)))*.16
    for s in (1,-1):
        seam(h,t,[(s*.262,-.055),(s*.248,-.13),(s*.252,-.22),(s*.288,-.315)]);seam(h,t,[(s*.10,0),(s*.265,-.055)],5);P=lambda l,w:(s*(.265+math.cos(a)*l-math.sin(a)*w),-.055-math.sin(a)*l-math.cos(a)*w);seam(h,t,[P(.555,.0),P(.555,.13)],5)
    seam(h,t,[(-.29,-.616),(.29,-.616)],5)
    if side==0:
        seam(h,t,[(-.10,0),(-.05,-.045),(0,-.062),(.05,-.045),(.10,0)]);p=np.zeros((S,S),np.float32);cv2.fillPoly(p,[np.array([px(*q) for q in H.POCKET],np.int32)],1.);h+=cv2.GaussianBlur(p,(0,0),3)*40;seam(h,t,H.POCKET+H.POCKET[:1],3,6);t-=cv2.GaussianBlur(p,(0,0),30)*.05
        for q in ((.165,-.52),(.105,-.40),(-.165,-.52),(-.105,-.40)):t-=np.exp(-((X-q[0])**2+(Z-q[1])**2)/.018**2)*.10                                                          # hands go in here: greyer
        t-=np.exp(-(((X-.06)/.022)**2+((Z+.23)/.015)**2)**2)*.12                                                                                                              # old coffee drip
    else:seam(h,t,[(-.10,0),(0,-.012),(.10,0)]);seam(h,t,[(0,.0),(0,.35)],5)
    f=np.array(H.FACE);f=np.vstack([f,f[:1]])
    if side==0:c=f.mean(0);seam(h,t,[tuple(c+(q-c)*1.14) for q in f],4,4)
    for _ in range(900):
        x,y=R.integers(0,S,2);cv2.circle(h,(int(x),int(y)),int(R.integers(1,3)),float(R.uniform(165,215)),-1);cv2.circle(t,(int(x),int(y)),1,float(R.uniform(.9,1.12)),-1)       # pilling
    out.append(np.dstack([b*255,np.clip(t*170,0,255),np.clip(h,0,255)]))
T=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),"assets","props_tex");A=np.hstack(out).astype(np.uint8);cv2.imwrite(os.path.join(T,"hoodie_atlas.jpg"),A,[cv2.IMWRITE_JPEG_QUALITY,93]);cv2.imwrite(os.path.join(T,"..","..","stills","PROPS","t","hoodie_atlas.jpg"),cv2.resize(A,(1800,900),interpolation=cv2.INTER_AREA));print("ATLAS",A.shape)
