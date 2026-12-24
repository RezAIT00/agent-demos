p='work/SPLASH/sheet.py';s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a);s=s.replace(a,b)
r("NL=150;","NL=230;");r("ND=1500;","ND=2600;")
r("    np.savez('work/SPLASH/mist05.npz',p=np.r_[x,X_].astype(np.float32),v=np.r_[v,v2].astype(np.float32),b=np.r_[b,11+rg.uniform(-2,14,m)].astype(np.float32),r=np.r_[r,rg.uniform(.0006,.0021,m)].astype(np.float32),w=rg.uniform(0,6.28,len(x)+m)",
"""    # three rim drops that come really close past the lens around film f42, f46, f50 (CAM): (depth, right, up) in the camera, radius, arrival film frame
    cam_=np.array([.207,-.557,.064]);fw=np.array([-.303,.934,.19]);rt_=np.array([.951,.309,0]);up_=np.array([-.06,.18,.98]);BG=[(.13,-.058,.026,.0048,42),(.115,.047,.034,.0040,46),(.10,-.018,-.026,.0056,50),(.17,.09,-.02,.0030,38)]
    tb=np.array([cam_+fw*d_+rt_*x_+up_*u_ for d_,x_,u_,_,_ in BG]);bb=np.array([q[4]-4. for q in BG]);bl=np.array([8.,9.,10.,8.]);Tb=(bb-bl)*.001;xb=np.c_[np.array([.10,.13,.09,.14]),np.array([-.10,-.09,-.11,-.08]),np.array([.03,.03,.02,.03])];vb=(tb-xb)/Tb[:,None];vb[:,2]+=4.905*Tb
    X_=np.r_[X_,xb];v2=np.r_[v2,vb];m+=4
    np.savez('work/SPLASH/mist05.npz',p=np.r_[x,X_].astype(np.float32),v=np.r_[v,v2].astype(np.float32),b=np.r_[b,11+rg.uniform(-2,14,m-4),bl].astype(np.float32),r=np.r_[r,rg.uniform(.0006,.0021,m-4),[q[3] for q in BG]].astype(np.float32),w=rg.uniform(0,6.28,len(x)+m)""")
open(p,'w').write(s)
