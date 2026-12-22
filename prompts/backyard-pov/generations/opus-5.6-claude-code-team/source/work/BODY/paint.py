"""Bakes the right-hand skin maps (own UVs): colour (sRGB), height, masks. Back = Touch Grass photo (CC BY 4.0 MiracleMiles), palm = Boys palm (CC0 Jiajitan), broad colour = scan (CC-BY SKANY), delit.
usage: paint.py SIZE"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from hand_common import *; import scipy.sparse as sp, cv2, time
from scipy.interpolate import RBFInterpolator; from scipy.ndimage import map_coordinates
t0=time.time(); S=int(sys.argv[1]) if len(sys.argv)>1 else 2048; ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT=ROOT+"/assets/other/body_tex"; os.makedirs(OUT,exist_ok=True); C=ROOT+"/assets/other/commons_hands/"
z=np.load(os.path.join(os.path.dirname(HR),"hand_detail.npz")); h=Hand(); J=h.J; v,f,uv,posed,nsd,bed=z["v"],z["f"],z["uv"].astype(float),z["posed"],z["nailsd"],z["bed"]; W=sp.csr_matrix((z["Wd"],z["Wi"],z["Wp"]),shape=(len(v),len(J))); w=lambda *a: np.asarray(W[:,[J["r_"+x] for x in a]].sum(1)).ravel()
n=nrm(posed,f); e=edges(f); e0=edges(h.f); back=n[:,2]<0     # scan pose, z toward the palm viewer
P2=np.stack((-posed[:,0],posed[:,1]),1)*10                    # mm, seen from the back: fingers right, thumb up
PP=np.stack((posed[:,0],posed[:,1]),1)*10                     # mm, seen from the palm: fingers left, thumb up
# ---------- texel -> triangle map
def raster(uv,S):
    T=np.full((S,S),-1,np.int32); B=np.zeros((S,S,2),np.float32); p=np.stack((uv[...,0]*S-.5,(1-uv[...,1])*S-.5),-1); lo=np.floor(p.min(1)-1).astype(int); hi=np.ceil(p.max(1)+1).astype(int); wh=hi-lo+1; area=wh[:,0]*wh[:,1]; o=np.argsort(area); i0=0
    while i0<len(o):
        i1=min(len(o),i0+int(np.searchsorted(np.cumsum(area[o[i0:]]),3e6))+1); k=o[i0:i1]; a=area[k]; r=np.repeat(np.arange(len(k)),a); q=np.arange(a.sum())-np.repeat(np.cumsum(a)-a,a); x=lo[k][r,0]+q%wh[k][r,0]; y=lo[k][r,1]+q//wh[k][r,0]; A,Bb,Cc=p[k][:,0],p[k][:,1],p[k][:,2]; d=((Bb-A)[:,0]*(Cc-A)[:,1]-(Bb-A)[:,1]*(Cc-A)[:,0])[r]; dx=x-A[r,0]; dy=y-A[r,1]
        b1=(dx*(Cc-A)[r,1]-dy*(Cc-A)[r,0])/d; b2=(-dx*(Bb-A)[r,1]+dy*(Bb-A)[r,0])/d; m=1.2/np.sqrt(np.abs(d)+1e-9); ok=(b1>=-m)&(b2>=-m)&(b1+b2<=1+m)&(x>=0)&(y>=0)&(x<S)&(y<S); ins=(b1>=0)&(b2>=0)&(b1+b2<=1)
        for pas in(ok&~ins,ok&ins): T[y[pas],x[pas]]=k[r[pas]]; B[y[pas],x[pas]]=np.stack((b1[pas],b2[pas]),1)
        i0=i1
    return T,B
T,B=raster(uv,S); Y,X=np.nonzero(T>=0); tri=T[Y,X]; b=np.clip(np.concatenate((1-B[Y,X].sum(1,keepdims=True),B[Y,X]),1),0,1); b/=b.sum(1,keepdims=True); fv=f[tri]; V=lambda a: np.einsum('ij,ij...->i...',b,a[fv]); print('raster',len(Y),round(time.time()-t0,1),'s',flush=True)
# ---------- sections of the fingers in 2D (mm)
def ring(P,side,a,b_,fr=.5):   # row across the finger where the weight passes from bone a to bone b
    wa,wb=w(a),w(b_); k=(np.abs(wa-wb)<.35)&(wa+wb>.75); c=P[k].mean(0); return c
def axis(P,p,q): d=q-p; return d/np.linalg.norm(d)
def lat(P,fing,c,d):   # half widths on both sides of point c, perpendicular to d. returns (left,right): left = +90deg from d
    k=np.abs((P-c)@d)<.7; k&=fing; s=(P[k]-c)@np.array([-d[1],d[0]]); return c+np.array([-d[1],d[0]])*s.max(),c+np.array([-d[1],d[0]])*s.min()
def rows(P,name):   # list of (point L, C, R) at mid-proximal, PIP, DIP, then nail base, tip
    F=[f"{name}{i}" for i in(1,2,3)]+[f"{name}_null"]; fg=w(*F)>.6; c1=ring(P,0,"wrist" if name!="thumb" else "thumb1",F[0] if name!="thumb" else "thumb2"); c2=ring(P,0,F[0] if name!="thumb" else "thumb2",F[1] if name!="thumb" else "thumb3"); 
    if name=="thumb": c3=None
    else: c3=ring(P,0,F[1],F[2])
    last=c3 if c3 is not None else c2; far=P[fg]; tip=far[np.argmax((far-last)@axis(P,c1,last))]; out=dict(c1=c1,c2=c2,c3=c3,tip=tip); d12=axis(P,c1,c2); mid=(c1+c2)/2; ml,mr=lat(P,fg,mid,d12); d2=axis(P,c2,c3 if c3 is not None else tip); 
    pl,pr=lat(P,fg,c2,(d12+d2)/np.linalg.norm(d12+d2)); out.update(mid=(ml,(ml+mr)/2,mr),pip=(pl,(pl+pr)/2,pr))
    if c3 is not None: d3=axis(P,c3,tip); q=lat(P,fg,c3,d3); out["dip"]=(q[0],(q[0]+q[1])/2,q[1])
    dl=axis(P,last,tip); q=lat(P,fg,last+(tip-last)*.62,dl); out["dst"]=(q[0],(q[0]+q[1])/2,q[1]); return out
RB={k:rows(P2,k) for k in FN}; RP={k:rows(PP,k) for k in FN}
nb={k:None for k in FN}
for k in FN:   # nail base (cuticle centre) seen from the back
    q=(z[f"nf_{k}_c"]-z[f"nf_{k}_ay"]*float(z[f"nf_{k}_L"])*.5e-3); nb[k]=P2[np.argmin(np.linalg.norm(v-q,axis=1))]
# ---------- source photos
def load(p,mirror):
    from PIL import Image,ImageOps; a=np.asarray(ImageOps.exif_transpose(Image.open(p)).convert("RGB")).astype(np.float32)/255.; return a[:,::-1] if mirror else a
G=load(C+"Touch_Grass_0.jpg",True); GW=G.shape[1]; M_=lambda pts: np.array([(GW-1-x,y) for x,y in pts],float)      # mirrored: left hand -> right hand
SH=np.zeros(G.shape[:2],np.uint8)   # thin grass shadows and blades crossing the hand: inpaint
for l_ in ([(1880,1815),(1985,1915)],[(1835,1880),(1950,1925),(2065,2000)],[(1835,1890),(1880,1950),(1925,2025)],[(1640,1995),(1730,2005),(1835,2032)],[(1690,1095),(1740,1062),(1800,1042),(1885,1055)],[(1780,1035),(1840,1100),(1890,1130)],[(1950,915),(1935,1030),(1905,1200)],[(1390,2280),(1470,2370),(1640,2445)]): cv2.polylines(SH,[M_(l_).astype(np.int32)],False,255,26)
G=cv2.inpaint((G*255).astype(np.uint8),SH,9,cv2.INPAINT_TELEA).astype(np.float32)/255.
r,g,bl=G[...,0],G[...,1],G[...,2]; skin=((r>g*1.12)&(r>.30)&(bl>g*.62)).astype(np.uint8); skin=cv2.morphologyEx(skin,cv2.MORPH_OPEN,np.ones((9,9))); skin=cv2.erode(cv2.morphologyEx(skin,cv2.MORPH_CLOSE,np.ones((15,15))),np.ones((23,23))).astype(np.float32)
def band(img,mask,sig):
    L=np.log(np.clip(img,.02,1)); bl_=lambda a: cv2.GaussianBlur(a,(0,0),sig); m=bl_(mask)+1e-4; return (L-np.dstack([bl_(L[...,i]*mask)/m for i in range(3)]))*mask[...,None]
DG=band(G,skin,17); Pm=load(C+"Boys_palm_0.jpg",True); PW=Pm.shape[1]; pm=cv2.erode((Pm.sum(2)>.6).astype(np.uint8),np.ones((41,41))).astype(np.float32); DP=band(Pm,pm,20); Q_=lambda pts: np.array([(PW-1-x*4.727,y*4.727) for x,y in pts],float); print('photos',round(time.time()-t0,1),flush=True)
# photo landmarks. order in each row: ulnar side, centre, radial side (as seen in the left-hand photo: left to right)
src=dict(index=dict(mid=[(1450,1290),(1545,1385),(1650,1490)],pip=[(1597,1147),(1680,1228),(1783,1333)],dip=[(1765,990),(1835,1060),(1910,1135)],nb=(1912,985),tip=(1960,876)),
 middle=dict(mid=[(1190,1125),(1300,1205),(1425,1290)],pip=[(1303,953),(1385,1015),(1478,1083)],dip=[(1441,795),(1512,848),(1599,910)],nb=(1590,755),tip=(1622,647)),
 thumb=dict(mid=[(1612,1995),(1700,2140),(1766,2252)],pip=[(1795,1893),(1880,2030),(1940,2110)],nb=(2005,1940),tip=(2150,1900)))
c1s=dict(index=(1390,1560),middle=(1120,1430),thumb=(1540,2240))
def tps(dst,s): return RBFInterpolator(np.array(dst),np.array(s),kernel="thin_plate_spline",smoothing=.5)
def finger_map(name,sname,flip):
    R=RB[name]; s=src[sname]; d=[];q=[]
    for k in("mid","pip","dip"):
        if k in R and k in s:   # back view: finger axis to the right; left(+90deg, up in y-up) = radial (thumb side) for the fingers, for the thumb it is the outer side
            tr=R[k]; sr=s[k] if name!="thumb" else s[k]; tr=(tr[2],tr[1],tr[0])  # -> ulnar, centre, radial
            if flip: sr=sr[::-1]
            d+=list(tr); q+=list(sr)
    d+=[nb[name],R["tip"],R["c1"]]; q+=[s["nb"],s["tip"],c1s[sname]]
    return tps(d,M_(q) if not flip else M_(q))
src['thumb_i']=dict(mid=[tuple((np.array(a)+np.array(b_))/2) for a,b_ in zip(src['index']['pip'],src['index']['dip'])],pip=src['index']['dip'],nb=src['index']['nb'],tip=src['index']['tip']); c1s['thumb_i']=src['index']['pip'][1]
FM=dict(index=finger_map("index","index",False),middle=finger_map("middle","middle",False),ring=finger_map("ring","index",True),pinky=finger_map("pinky","middle",True),thumb=finger_map("thumb","thumb_i",False))
hi=z["posed"]; wc=P2[w("wrist_twist","wrist")>.5]; mc={k:RB[k]["c1"] for k in FN}
wristline=np.array([-0.0,0]); W0=P2[(np.abs(w("wrist")-w("wrist_twist"))<.35)&(w("wrist")+w("wrist_twist")>.8)]; wcen=W0.mean(0); ha=axis(P2,wcen,mc["middle"]); hs=np.array([-ha[1],ha[0]]); hw=(np.abs((P2-wcen)@ha)<2); s_=(P2[hw]-wcen)@hs; wl,wr=wcen+hs*s_.max(),wcen+hs*s_.min()
midh=(wcen+mc["middle"])/2; k=np.abs((P2-midh)@ha)<1.5; k&=w("wrist")>.5; s_=(P2[k]-midh)@hs; ul=midh+hs*s_.min()
webs=[]
for a_,b_ in(("index","middle"),("middle","ring"),("ring","pinky")): m=np.minimum(w(a_+"1"),w(b_+"1")); kk=np.nonzero(m>.5*m.max())[0]; webs.append(P2[kk][np.argmax(P2[kk]@ha)])
dors=tps([mc["index"],mc["middle"],mc["ring"],mc["pinky"],mc["thumb"],wcen,wl,wr,ul]+webs,M_([(1390,1560),(1120,1430),(850,1370),(610,1385),(1540,2240),(800,2380),(1290,2470),(330,2250),(335,1730),(1345,1395),(1040,1300),(770,1300)]))
# ---------- sample
def samp(img,xy): return np.stack([map_coordinates(img[...,i],[xy[:,1],xy[:,0]],order=1,mode="nearest") for i in range(img.shape[2])],1) if img.ndim==3 else map_coordinates(img,[xy[:,1],xy[:,0]],order=1,mode="constant")
fw={k:w(f"{k}1",f"{k}2",f"{k}3",f"{k}_null") if k!="thumb" else w("thumb2","thumb3","thumb_null")+.5*w("thumb1") for k in FN}; nz=V(-n[:,2]); D=np.zeros((len(Y),3)); Wt=np.zeros(len(Y))
def add(D,Wt,vm,weight,img,msk):
    k=np.nonzero(weight>.002)[0]; xy=np.einsum('ij,ijk->ik',b[k],vm[fv[k]]); q=samp(img,xy); mm=samp(msk,xy); D[k]+=q*(weight[k]*mm)[:,None]; Wt[k]+=weight[k]*mm
sm=lambda x,a,b__: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b__-a),0,1))
facing=sm(nz,.50,.86)*V(sm((P2-wcen)@ha,-14.,4.)); fsum=np.clip(sum(fw.values()),0,1)
for k in FN: add(D,Wt,FM[k](P2),V(sm(fw[k],.45,.9))*facing,DG,skin)
add(D,Wt,dors(P2),V(1-sm(fsum,.35,.8))*facing,DG,skin)
# palm: one warp for the palm, one per finger. thumbnail coordinates of the picture
ps=dict(index=dict(mid=[(807,232),(832,226),(857,220)],pip=[(805,195),(829,188),(852,180)],dip=[(795,133),(816,129),(836,124)],tip=(810,54)),middle=dict(mid=[(904,215),(931,215),(956,214)],pip=[(907,165),(935,165),(960,165)],dip=[(916,79),(940,79),(963,78)],tip=(941,20)),
 ring=dict(mid=[(985,242),(1010,248),(1035,252)],pip=[(990,197),(1015,203),(1040,208)],dip=[(1015,118),(1040,124),(1063,130)],tip=(1048,59)),pinky=dict(mid=[(1062,290),(1082,305),(1101,320)],pip=[(1088,260),(1106,275),(1123,290)],dip=[(1136,206),(1152,220),(1168,233)],tip=(1183,180)),
 thumb=dict(mid=[(682,440),(722,425),(760,400)],pip=[(655,388),(695,376),(727,358)],tip=(653,302)))
pc1=dict(index=(838,300),middle=(925,300),ring=(990,318),pinky=(1045,365),thumb=(745,470)); off=lambda p:(p[0]-600,p[1]); DPw=np.zeros(len(Y)); Dp=np.zeros((len(Y),3))
def pal(name):
    R=RP[name]; s=ps[name]; d=[];q=[]
    for k in("mid","pip","dip"):
        if k in R and k in s: tr=R[k]; d+=[tr[1]]; q+=[off(s[k][1])]; d+=[tr[0],tr[2]]; q+=([off(s[k][0]),off(s[k][2])])   # palm view: axis to the left, +90deg = down = ulnar?
    d+=[R["tip"],R["c1"]]; q+=[off(s["tip"]),off(pc1[name])]; return d,q
def orient(name):   # make sure left/right agree: radial side in the palm view is up (+y)
    d,q=pal(name); R=RP[name]; o=[]
    for k in("mid","pip","dip"):
        if k in R and k in ps[name]:
            tr=R[k]; s=ps[name][k]; ulnar,radial=(tr[0],tr[2]) if tr[0][1]<tr[2][1] else (tr[2],tr[0]); s=[off(x) for x in s]
            if name=="thumb": A,Bq=(tr[0],tr[2]) if tr[0][0]>tr[2][0] else (tr[2],tr[0]); o+=[(A,s[0]),(tr[1],s[1]),(Bq,s[2])]
            else: o+=[(radial,s[0]),(tr[1],s[1]),(ulnar,s[2])]
    o+=[(R["tip"],off(ps[name]["tip"])),(R["c1"],off(pc1[name]))]; return tps([x[0] for x in o],Q_([x[1] for x in o]))
facp=sm(-nz,.45,.80)
for k in FN: add(Dp,DPw,orient(k)(PP),V(sm(fw[k],.45,.9))*facp,DP,pm)
mcp={k:RP[k]["c1"] for k in FN}; tr=lambda p: np.array([-p[0],p[1]]); wp=[tr(x) for x in webs]
o=[(mcp[k],off(pc1[k])) for k in FN]+[(wp[0],off((880,262))),(wp[1],off((960,265))),(wp[2],off((1045,308))),(tr(wcen),off((925,620))),(tr(wl),off((832,612))),(tr(wr),off((1020,608))),(tr(ul),off((1068,500)))]
add(Dp,DPw,tps([x[0] for x in o],Q_([x[1] for x in o]))(PP),V(1-sm(fsum,.35,.8))*facp,DP,pm); print('projected',round(time.time()-t0,1),flush=True)
# ---------- broad colour from the scan, light removed
col=np.clip(z["col"],.02,1); lin=np.where(col<.04045,col/12.92,((col+.055)/1.055)**2.4); L=np.log(lin@[.2126,.7152,.0722]); ch=np.log(lin)-L[:,None]; palmw=sm(n[:,2],-.35,.35); hand_s=(P2-wcen)@ha; okw=np.clip((hand_s-9)/10,0,1)*np.clip((z["edgef"]-.2)/.5,0,1); ok=okw>.02
eb=e; Ls=smooth(L,eb,160,.6); big=L-Ls; big=np.clip(big,-.35,.35); chs=smooth(ch,eb,14,.6); vb=np.stack([np.where(ok,1.,0)]*1,1); 
def wmean(x,m): return (x*m[:,None]).sum(0)/m.sum()
mb,mp=(1-palmw)*ok*(nsd>0),palmw*ok; dch=chs-(wmean(chs,mb)[None]*(1-palmw[:,None])+wmean(chs,mp)[None]*palmw[:,None]); dch=np.where(ok[:,None],np.clip(dch,-.3,.3),0); HB=np.array([.30,-.62,-.30]); HB/=np.linalg.norm(HB); amt=np.clip((dch@HB),-.22,.30)*okw; dch=smooth(amt,eb,10)[:,None]*np.array([.10,-.62,-.42]); big=smooth(big*okw,eb,6)
s2l=lambda c: (lambda x: np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4))(np.array(c)/255.)
Tb,Tp,Tt,Tk=s2l((206,160,139)),s2l((217,170,153)),s2l((219,144,133)),s2l((200,131,118)); jt=lambda a,b_: np.clip(4*w(a)*w(b_)/(w(a)+w(b_)+1e-6)**2,0,1)*np.clip((w(a)+w(b_)-.4)/.3,0,1)
kn=np.maximum.reduce([jt("wrist",f"{k}1")*.75 for k in FN[1:]]+[jt(f"{k}1",f"{k}2") for k in FN[1:]]+[jt(f"{k}2",f"{k}3")*.6 for k in FN[1:]]+[jt("thumb2","thumb3")]); kn=smooth(kn,e,8)*(1-palmw)
tipm=np.zeros(len(v))
for k in FN: l=h.loc(k,v); tipm=np.maximum(tipm,sm(l[:,1],h.fr[k]["tip"]*1000-17,h.fr[k]["tip"]*1000-5)*(fw[k]>.6))
tipm=smooth(tipm,e,6); base=np.exp(np.log(Tb)[None]*(1-palmw[:,None])+np.log(Tp)[None]*palmw[:,None]); lb=np.log(base)+(np.log(Tk)-np.log(Tb))[None]*(kn*.75)[:,None]+(np.log(Tt)-np.log(Tp))[None]*(tipm*.7)[:,None]+dch*.17+big[:,None]*.06
fold=np.exp(-np.clip(nsd,0,9)/1.1)*(nsd<8); lb+=fold[:,None]*np.array([-.03,-.16,-.17])                                  # redder nail folds
lb=smooth(lb,e,3); cav=np.einsum('ij,ij->i',smooth(v,e,6)-v,nrm(v,f))*1000; cav=np.clip(cav,-.25,.25)
A=V(lb); D/=np.maximum(Wt,1e-3)[:,None]; D*=sm(Wt,.0,.6)[:,None]; Dp/=np.maximum(DPw,1e-3)[:,None]; Dp*=sm(DPw,0,.6)[:,None]
# detail: keep luminance mostly, damp glints (sun specks in the photo) and grass shadows
lum=lambda d: d@np.array([.25,.6,.15]); soft=lambda x,a: a*np.tanh(x/a); dl=lum(D); dl=np.where(dl>0,.45*dl,dl); pl=lum(Dp); ns=np.zeros((S,S),np.float32); rng=np.random.default_rng(1)
g_=lambda s: cv2.GaussianBlur(rng.normal(size=(S,S)).astype(np.float32),(0,0),s*S/4096)*s*S/4096*3.5; micro=(g_(2.2)*.5+g_(5)*.5)[Y,X]; blot=(g_(60)*.6+g_(150)*.4)[Y,X]; lf=lambda s,k: (lambda q:q/(q.std()+1e-9))(cv2.resize(cv2.GaussianBlur(np.random.default_rng(k).normal(size=(S//8,S//8)).astype(np.float32),(0,0),s*S/4096/8),(S,S),interpolation=cv2.INTER_CUBIC))[Y,X]; red_=lf(52,11)*.55+lf(20,12)*.45+lf(130,13)*.5; yel_=lf(170,14)
A+=np.clip(soft(dl,.30),-.4,.2)[:,None]*np.array([.42,.62,.68])+soft(pl,.35)[:,None]*np.array([.55,.95,1.0])*.8+(micro*.030)[:,None]+(blot*.045)[:,None]*np.array([.5,1,1.])+np.clip(red_,-1.6,2.2)[:,None]*np.array([.004,-.062,-.050])+np.clip(yel_,-2,2)[:,None]*np.array([-.012,-.012,-.050])+V(np.maximum(cav,0))[:,None]*np.array([-.5,-.9,-1.])*.9
from skin_detail import detail
Dh,Dc=detail(h,v,nrm(v,f),V,V(v)*1000,W,J,FN,np.maximum(sm(Wt,.0,.6),.7*sm(DPw,0,.6)),V(nsd)); A+=Dc; print('relief',round(time.time()-t0,1),flush=True)
nail=V(bed); A=A*(1-nail[:,None])+np.log(s2l((214,140,132)))*nail[:,None]
rgb=np.clip(np.exp(A),.01,.92); srgb=np.where(rgb<.0031308,rgb*12.92,1.055*rgb**(1/2.4)-.055)
hgt=np.clip(soft(dl,.25),-.35,.15)*.9+soft(pl,.3)*.7+micro*.02+Dh; hgt*=(1-nail)
def out(vals,ch,fill,name,bits=8):
    im=np.zeros((S,S,ch),np.float32); m=np.zeros((S,S),np.float32); im[Y,X]=vals.reshape(len(Y),ch); m[Y,X]=1
    a,c=im*m[...,None],m
    for _ in range(4): a2=cv2.blur(a,(9,9)).reshape(S,S,ch); c2=cv2.blur(c,(9,9)); g=(m==0)&(c2>0); im[g]=(a2/np.maximum(c2,1e-6)[...,None])[g]; a=np.where((c2>0)[...,None],im,0); c=(c2>0).astype(np.float32); m=np.maximum(m,g)
    im[m==0]=fill; mx=255 if bits==8 else 65535; q=np.clip(im*mx+.5,0,mx).astype(np.uint8 if bits==8 else np.uint16); cv2.imwrite(f"{OUT}/{name}",q[...,::-1] if ch==3 else q[...,0])
out(srgb,3,np.array([.8,.6,.5]),"BODY_hand_col.png"); out(hgt*.5+.5,1,.5,"BODY_hand_h.png",16)
out(np.stack((V(kn),V(tipm),V(palmw)),1),3,0,"BODY_hand_mask.png")
print('saved',S,round(time.time()-t0,1),'s mean back sRGB',(srgb[(nz>.5)&(nail<.1)].mean(0)*255).round(),'palm',(srgb[nz<-.5].mean(0)*255).round(),'detail std',dl[Wt>.5].std().round(3),pl[DPw>.5].std().round(3))
i=cv2.imread(OUT+"/BODY_hand_col.png"); q=cv2.imread(OUT+"/BODY_hand_h.png",0); cv2.imwrite(ROOT+"/stills/BODY/research/tex.jpg",np.concatenate((cv2.resize(i,(1200,1200),interpolation=3),cv2.cvtColor(cv2.resize(q,(1200,1200),interpolation=3),8)),1))
