import numpy as np, sys, cv2
d=np.load(f'work/LEGS/geo_{sys.argv[1]}.npz'); COL=np.array([(.45,.45,.5),(.9,.6,.4),(.9,.6,.4),(.4,.8,1),(.9,.6,.45),(.3,.45,.7),(.7,.5,.4),(.8,.6,.6),(.6,.6,.6),(1,1,1.)])
def view(tag,az,el,ctr,S,W=640,H=640):
    v,t,k=d[tag+'v'],d[tag+'t'],d[tag+'k']; az,el=np.radians([az,el]); fw=np.array([np.cos(el)*np.sin(az),-np.cos(el)*np.cos(az),np.sin(el)]); r=np.array([np.cos(az),np.sin(az),0]); u=np.cross(fw,r); u=u if u[2]>0 else -u
    Z=np.full((H,W),-9.); C=np.zeros((H,W,3)); a=v[t]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; n*=np.sign(n@fw)[:,None]; sh=np.clip(n@(-.5*r+.5*u+.7*fw),0,1)*.85+.08
    for w in ((1/3,)*3,(.7,.15,.15),(.15,.7,.15),(.15,.15,.7),(.45,.45,.1),(.1,.45,.45),(.45,.1,.45)):
        p=(a*np.array(w)[None,:,None]).sum(1)-ctr; x=(p@r*S+W/2).astype(int); y=(H/2-p@u*S).astype(int); z=p@fw; ok=np.flatnonzero((x>=0)&(x<W)&(y>=0)&(y<H)); o=ok[np.argsort(z[ok])]; b=z[o]>Z[y[o],x[o]]; o=o[b]; Z[y[o],x[o]]=z[o]; C[y[o],x[o]]=sh[o,None]*COL[k[o]]
    return (np.clip(C,0,1)**.7*255).astype(np.uint8)
cv2.imwrite(sys.argv[2],np.vstack([np.hstack([view('r',20,8,[0,0,.5],600),view('r',-70,8,[0,0,.5],600),view('r',15,10,[.16,0,.47],1700)]),np.hstack([view('b',55,12,[0,-.1,.45],600),view('b',65,10,[.19,0,.08],2400),view('b',10,15,[-.15,-.25,.6],1100)])]))
