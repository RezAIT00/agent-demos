"""India layout in wedge-local metres, shared by the build and the camera path (numpy only)"""
import numpy as np,math,in_plan as PL
H=math.radians(22.5);AZ=math.radians(58);a=np.array([math.sin(AZ),math.cos(AZ)]);p=np.array([math.cos(AZ),-math.sin(AZ)]);G=np.array([-154.,701.]);T=G+235*a
RT=math.atan2(-a[0]*-1,-a[1])                       # rotation that turns a building's front (+Y) towards the gateway
E0=700*np.array([-math.sin(H),math.cos(H)]);m=np.array([math.cos(H),math.sin(H)]);e=np.array([-math.sin(H),math.cos(H)])   # stepwell: middle of the edge, inward, along the edge
WD,WW,WH=26.,22.,27.3                                 # stepwell inset, half width, depth
RIM=.8;GZ=1.5;WL=1.30;TZ=2.7;RL=-4.6                  # stepwell rim, garden, pool water, terrace, river level
RK=np.array([(-20,1225),(10,1130),(45,1060),(85,1003),(154,893),(185,858),(235,843),(285,880),(325,965),(358,1060),(398,1160),(420,1215)],float);RHW=48.
def sq(x,y): return (x-G[0])*a[0]+(y-G[1])*a[1],(x-G[0])*p[0]+(y-G[1])*p[1]
def xy(s,q): return G[0]+s*a[0]+q*p[0],G[1]+s*a[1]+q*p[1]
def well(x,y): return (x-E0[0])*m[0]+(y-E0[1])*m[1],(x-E0[0])*e[0]+(y-E0[1])*e[1]        # inset, along
C0=E0+m*24;SB=(G-C0)/np.linalg.norm(G-C0);SN=np.array([SB[1],-SB[0]]);SLEN=float(np.linalg.norm(G-C0))   # bazaar street
def st(x,y): return (x-C0[0])*SB[0]+(y-C0[1])*SB[1],(x-C0[0])*SN[0]+(y-C0[1])*SN[1]
def edge(x,y): r=np.hypot(x,y);return r*np.sin(np.clip(H-np.abs(np.arctan2(x,y)),0,1.5))
def riv():
    t=np.r_[0,np.cumsum(np.hypot(*np.diff(RK,axis=0).T)**.5)];q=np.linspace(0,t[-1],700);mm=np.gradient(RK,t,axis=0);i=np.clip(np.searchsorted(t,q)-1,0,len(t)-2);h=(t[i+1]-t[i])[:,None];u=(q-t[i])[:,None]/h
    return (2*u**3-3*u**2+1)*RK[i]+(u**3-2*u**2+u)*h*mm[i]+(-2*u**3+3*u**2)*RK[i+1]+(u**3-u**2)*h*mm[i+1]
RP=riv()
def rdist(x,y):
    x,y=np.asarray(x,float),np.asarray(y,float);o=np.full(x.shape,1e9);X,Y=x.ravel(),y.ravel();d=o.ravel()
    for k in range(0,len(RP),4): np.minimum(d,np.hypot(X-RP[k,0],Y-RP[k,1]),out=d)
    return d.reshape(x.shape)
def smooth(a_,b_,x): t=np.clip((x-a_)/(b_-a_),0,1);return t*t*(3-2*t)
def height(x,y,fbm):
    x,y=np.asarray(x,float),np.asarray(y,float);r=np.hypot(x,y);s,q=sq(x,y);d=rdist(x,y);ed=edge(x,y)
    z=1.0+.7*fbm(x/70,y/70,4,3)+.18*fbm(x/11,y/11,4,4)
    z=z+smooth(20,70,ed)*(1.1*fbm(x/60,y/60,3,8)*(r<560));z=PL.shape(x,y,z,fbm)
    z=z+(-.0)*r;fl=1-smooth(0,16,np.maximum(np.maximum(-46-s,s-300),np.abs(q)-168));z=z*(1-fl)+(GZ-.12)*fl                    # palace grounds
    w,l=well(x,y);fl=1-smooth(4,18,np.maximum(np.maximum(-w,w-WD),np.abs(l)-WW));z=z*(1-fl)+(RIM-.10)*fl
    t,n=st(x,y);fl=1-smooth(8,30,np.maximum(np.maximum(-t,t-SLEN),np.abs(n)-8));z=z*(1-fl)+(1.0)*fl
    bank=smooth(RHW-6,RHW+20,d);bed=RL-2.2*smooth(RHW+2,RHW-22,d)+.5*fbm(x/9,y/9,3,12);sb=fbm(x/46,y/46,3,17);sh=smooth(-.02,.24,sb)*smooth(6,24,d);bed=bed*(1-sh)+(RL-.32+.10*fbm(x/7,y/7,3,18))*sh+.85*smooth(.22,.36,sb)*smooth(22,34,d);z=np.where(d<RHW+20,bed*(1-bank)+z*bank,z)
    return z
