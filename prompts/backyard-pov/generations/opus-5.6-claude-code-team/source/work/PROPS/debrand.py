"""Paint real brand names out of scanned textures (contract: no real logos). Originals are kept in work/PROPS/tex_orig, run again after prep.py.  venv/Scripts/python.exe work/PROPS/debrand.py"""
import cv2,numpy as np,os,shutil,sys
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));T=os.path.join(R,"assets","props_tex");O=os.path.join(R,"work","PROPS","tex_orig")
def rd(n):
    s,b=os.path.join(T,n+".jpg"),os.path.join(O,n+".jpg")
    if not os.path.exists(b):shutil.copy2(s,b)
    return cv2.imread(b)
def wr(n,a):cv2.imwrite(os.path.join(T,n+".jpg"),a,[cv2.IMWRITE_JPEG_QUALITY,94])
def poly(a,p):m=np.zeros(a.shape[:2],np.uint8);cv2.fillPoly(m,[np.array(p,np.int32)],255);return m
def fill(a,m,r=5):
    q=cv2.inpaint(a,m,r,cv2.INPAINT_TELEA);n=np.random.default_rng(1).normal(0,2.2,a.shape[:2]+(1,));k=(m>0)[...,None];return np.where(k,np.clip(q+n,0,255),a).astype(np.uint8)
def strokes(a,p,bright=True,thr=14,k=13,grow=1):
    """only the letters inside the polygon"""
    g=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY);h=cv2.morphologyEx(g,cv2.MORPH_TOPHAT if bright else cv2.MORPH_BLACKHAT,np.ones((k,k),np.uint8));m=((h>thr)*255).astype(np.uint8)&poly(a,p);return cv2.dilate(m,np.ones((2*grow+1,)*2,np.uint8))
a=rd("alarm_col");wr("alarm_col",fill(a,strokes(a,[(211,320),(273,325),(273,340),(211,336)],False,10,11),3))
a=rd("sneaker_col");a=fill(a,poly(a,[(466,411),(485,428),(434,494),(410,483)]),6)
p=[(605,625),(638,628),(613,722),(578,714)];navy=np.median(a[640:700,622:626].reshape(-1,3),0);m=poly(a,[(608,628),(635,631),(611,718),(582,711)]);a=np.where((m>0)[...,None],np.clip(navy+np.random.default_rng(2).normal(0,3,a.shape[:2]+(1,)),0,255),a).astype(np.uint8)
a=fill(a,strokes(a,[(530,882),(614,892),(614,924),(588,926),(530,914)],True,12,13),4);wr("sneaker_col",a)
a=rd("slipper_col");a=fill(a,strokes(a,[(300,660),(345,668),(475,692),(472,732),(340,712),(298,694)],True,16,9),4)
a=fill(a,strokes(a,[(118,866),(158,848),(176,888),(140,908)],False,14,7),3);wr("slipper_col",a)
# remote: decals lost their alpha, the white boxes become body colour with pale lettering; the maker's name goes entirely
a=rd("remote_00").astype(np.float32);w=(a.min(2)>205).astype(np.uint8);w[:740]=0;cs=cv2.findContours(w,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0];st=[(*cv2.boundingRect(q),cv2.contourArea(q)) for q in cs];body=np.array((46,47,48),np.float32);boxes=[]
for x,y,ww,hh,ar in st:
    if ww<16 or hh<16 or ar<.75*ww*hh:continue
    boxes.append((int(x),int(y),int(ww),int(hh)));x0,y0,x1,y1=x-2,y-2,x+ww+2,y+hh+2;c=a[y0:y1,x0:x1];k=np.clip((250-c.min(2))/38,0,1)[...,None]
    e=np.zeros(k.shape[:2]);e[5:-5,5:-5]=1;k=k*e[...,None]
    if 345<x<365 and hh>80:k=k*0
    a[y0:y1,x0:x1]=body+(np.array((178,180,182))-body)*k
print("remote boxes",boxes);wr("remote_00",a.astype(np.uint8))
