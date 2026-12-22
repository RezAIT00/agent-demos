"""textures -> assets/trees : leaf colour with bleed (no black fringe), 4K + 2K, normals, autumn + birch sheets"""
import cv2,numpy as np,os
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); O=os.path.join(R,"assets","trees"); os.makedirs(O,exist_ok=True)
def bleed(c,m):
    m=cv2.erode((m>200).astype(np.uint8),np.ones((5,5),np.uint8)); out=c.astype(np.float32)*m[...,None]; w=m.astype(np.float32); acc=out.copy(); aw=w.copy()
    for s in (3,9,27,81):
        b=cv2.GaussianBlur(out,(0,0),s); bw=cv2.GaussianBlur(w,(0,0),s); f=bw>1e-3; miss=(aw==0)&f; acc[miss]=(b[miss]/bw[miss][:,None]); aw[miss]=1
    acc[aw==0]=c[m>0].mean(0); return acc.clip(0,255).astype(np.uint8)
def go(s,v,name,sizes,normal=None):
    p=os.path.join(R,"assets","other",s,f"{s}_{v}_"); c=cv2.imread(p+"Color.jpg"); m=cv2.imread(p+"Opacity.jpg",0); b=bleed(c,m)
    for z in sizes: cv2.imwrite(os.path.join(O,f"{name}_{z//1024}k.jpg"),b if b.shape[1]==z else cv2.resize(b,(z,z*b.shape[0]//b.shape[1]),interpolation=cv2.INTER_AREA),[1,92])
    if normal:
        n=cv2.imread(p+"NormalGL.jpg"); n[m<200]=(255,128,128); cv2.imwrite(os.path.join(O,f"{name}_nor_{normal//1024}k.jpg"),cv2.resize(n,(normal,normal*n.shape[0]//n.shape[1]),interpolation=cv2.INTER_AREA) if n.shape[1]!=normal else n,[1,93])
go("LeafSet010","4K-JPG","maple",(4096,2048),4096); go("LeafSet027","2K-JPG","maple_autumn",(2048,)); go("LeafSet024","2K-JPG","birch",(1024,))
for f in sorted(os.listdir(O)): print(f,os.path.getsize(os.path.join(O,f))//1000,"kB")
# transmission map: in transmitted light veins are DARKER than the blade (refs maple_backlit_sky.jpg, inat 13). grey, mean of the blade = 0.5
def trans(src,name,sizes,k=2.2):
    b=cv2.imread(os.path.join(O,src)).astype(np.float32)/255; l=np.log(np.maximum(((b+.055)/1.055)**2.4@np.array([.07,.72,.21],np.float32),.01)); s=b.shape[1]/4096
    lo=cv2.GaussianBlur(l,(0,0),34*s); fine=cv2.GaussianBlur(l,(0,0),1.1*s)-cv2.GaussianBlur(l,(0,0),9*s); mid=cv2.GaussianBlur(l,(0,0),3*s)-lo
    t=np.exp(.45*(lo-lo.mean())-k*np.clip(mid-.05,0,.45)-1.0*np.clip(fine,-.12,.3)); t=np.clip(t/np.median(t)*.5,0,1)
    for z in sizes: cv2.imwrite(os.path.join(O,f"{name}_{z//1024}k.jpg"),(cv2.resize(t,(z,z*t.shape[0]//t.shape[1]),interpolation=cv2.INTER_AREA)*255).astype(np.uint8),[1,92])
trans("maple_4k.jpg","maple_trans",(4096,2048)); trans("birch_1k.jpg","birch_trans",(1024,))
