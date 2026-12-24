"""numpy only: pano.exr -> pano_t.exr (what leaves the water: lifted, hazy, lanterns held), plate.exr -> plate_blur.exr. python prep.py [blur_deg] [gain]"""
import sys,numpy as np,OpenEXR,cv2
def rd(p):
    c=OpenEXR.File(p).channels(); k=[x for x in("RGB","RGBA","Combined.RGB","Combined.RGBA") if x in c]
    return (c[k[0]].pixels[...,:3] if k else np.stack([c[x].pixels for x in "RGB"],-1)).astype(np.float32)
def wr(p,a): OpenEXR.File({"compression":OpenEXR.ZIP_COMPRESSION,"type":OpenEXR.scanlineimage},{"RGB":np.ascontiguousarray(a.astype(np.float32))}).write(p)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def main(blur=1.5,gain=5.):
    a=np.minimum(rd('work/SPLIT/pano.exr'),40); h,w=a.shape[:2]; lat=(90-(np.arange(h)+.5)/h*180)[:,None,None]; lon=((np.arange(w)+.5)/w*360-180)[None,:,None]
    lu=a.mean(-1,keepdims=True); fly=lu>4*cv2.medianBlur(lu[...,0].astype(np.float32),5)[...,None]+.05; a=np.where(fly&(lat<-12),cv2.GaussianBlur(a,(0,0),4),a)            # splash speckles on the ground
    g=a*gain; gl=g.mean(-1,keepdims=True); g=np.where(lat<0,gl*.35*np.array([.62,.85,1.2])+g*.65,g)                                         # wet ground: colder
    haze=ss(-32,-2,lat)*ss(62,14,lat); H=haze*(np.exp(-(lon/30)**2)*np.array([.30,.125,.035])+(1-np.exp(-(lon/38)**2))*np.array([.05,.105,.21])); H=H+ss(20,70,lat)*np.array([.03,.06,.115])
    M=OpenEXR.File('work/SPLIT/bmask.exr').channels(); M=(M['RGBA'].pixels[...,3:4] if 'RGBA' in M else M['A'].pixels[...,None]).astype(np.float32); M=np.clip(M,0,1)      # B: red silhouette against the glow
    bl=a.mean(-1,keepdims=True)*gain; Bc=bl*.55*np.array([1.0,.16,.10])+a*gain*.30+np.array([.035,.004,.003])
    g=(g+H)*(1-M)+Bc*M; m=g.max(-1,keepdims=True); g=g/(1+m*.16); wr('work/SPLIT/pano_t.exr',g)
    st=np.minimum(rd('work/SPLIT/pano.exr'),40); up=ss(20,47,lat)*ss(88,60,lat)*np.exp(-((lon+10)/42)**2); lowr=np.exp(-((lon-6)/20)**2-((lat-3)/9)**2)                      # what the two faces mirror: one cold and one warm clean gradient
    wr('work/SPLIT/pano_s.exr',st*np.where(np.abs(lon)<60,.8,1.)+up*np.array([.26,.345,.47])*.55+lowr*np.array([.42,.27,.15])*.55)
    a=np.minimum(rd('work/SPLIT/plate.exr'),60); h,w=a.shape[:2]; lu=a.mean(-1,keepdims=True); wm=np.clip((a[...,:1]/(a[...,2:3]+1e-4)-1.3)/1.2,0,1); a=a*(lu/(lu+.12))*(wm*np.array([1.25,1.12,.75])+(1-wm)*np.array([.42,.55,.76]))
    # amber lantern light on the wet stones behind the opening frames (they look 14 deg down): big soft orbs
    a=a*np.where(((.5-(np.arange(h)+.5)/h)*56.25<-3)[:,None,None],.45,1.)
    lo2=((np.arange(w)+.5)/w-.5)*90; la2=(.5-(np.arange(h)+.5)/h)*56.25; X,Y=np.meshgrid(lo2,la2)
    for x,y,r,q in ((-4.6,-10.4,2.1,.62),(-2.2,-19.0,1.4,.30),(12.6,-11.6,2.3,.62),(8.6,-19.2,1.2,.30),(-7.5,-16.8,1.3,.34),(13.2,-17.0,1.7,.42),(6.4,-7.6,1.2,.40)):
        D=np.hypot(X-x,(Y-y)*.94)/r; a=a+(ss(1.12,.80,D)*(.72+.28*ss(.3,1.,D))*q)[...,None]*np.array([1.5,.47,.075])*.52
    R=blur*w/90; n=int(R+2); y,x=np.mgrid[-n:n+1,-n:n+1]; d=np.hypot(x,y); K=np.clip(R+.5-d,0,1)*(1+.3*np.clip((d-R*.75)/(R*.25),0,1)); K/=K.sum()
    q=cv2.filter2D(a.astype(np.float32),-1,K,borderType=cv2.BORDER_REPLICATE); q=q[:h//2*2,:w//2*2].reshape(h//2,2,w//2,2,3).mean((1,3)); W2,H2=int(w*4)//2,int(h*180/56.25)//2; o=np.zeros((H2,W2,3),np.float32); y0,x0=(H2-h//2)//2,(W2-w//2)//2; o[y0:y0+h//2,x0:x0+w//2]=q; wr('work/SPLIT/plate_blur.exr',o)
if __name__=="__main__": main(*[float(x) for x in sys.argv[1:]])
