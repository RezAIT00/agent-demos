"""Camera path helper (numpy only). build(P, V, L, f0) -> list of keys. P: control points between the gates, V: relative speed knots (t 0..1, m/s), L: look keys (t, (x,y,z)) """
import numpy as np,math
from scipy.interpolate import CubicSpline,PchipInterpolator
H=math.radians(22.5);ORD=["jp","eg","is","br","us","in","au","ke"];GZ=dict(jp=45.,eg=-32.,br=-28.,us=15.,au=15.,ke=-30.);GZ['is']=15.;GZ['in']=-32.
def gate(cc,side):
    s=-1. if side=='in' else 1.;z=GZ[cc] if side=='in' else GZ[ORD[(ORD.index(cc)+1)%8]];o=np.array([s*math.cos(H),-math.sin(H),0])
    return np.array([s*math.sin(H)*700,math.cos(H)*700,0])+o*150*math.sin(H)+[0,0,z],o*(1 if s>0 else -1)
def path(cc,P,V,f0,n=150):
    a,ha=gate(cc,'in');b,hb=gate(cc,'out');P=np.vstack([a,a+ha*14,np.asarray(P,float),b-hb*10,b]);q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1)**.5)]   # centripetal
    h0=ha*np.linalg.norm(P[1]-P[0])/(q[1]-q[0]);h1=hb*np.linalg.norm(P[-1]-P[-2])/(q[-1]-q[-2]);cs=CubicSpline(q,P,bc_type=((1,h0),(1,h1)))
    u=np.linspace(0,q[-1],6000);X=cs(u);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))];Ltot=s[-1]
    t=np.linspace(0,1,3001);kt=np.array([v[0] for v in V]);kv=np.array([v[1] for v in V],float);T=n/30
    def prof(k): return PchipInterpolator(kt,np.r_[120,kv[1:-1]*k if len(kv)>2 else [],120])(t)
    free=np.array([len(v)>2 for v in V])            # knots marked with a third value stay fixed
    def prof(k): return PchipInterpolator(kt,np.where(free,kv,kv*k))(t)
    lo,hi=.2,6
    for _ in range(60):
        k=(lo+hi)/2;d=np.trapezoid(prof(k),t)*T
        lo,hi=(k,hi) if d<Ltot else (lo,k)
    v=prof(k);S=np.r_[0,np.cumsum((v[1:]+v[:-1])/2*np.diff(t))*T];S*=Ltot/S[-1];tf=np.arange(n+1)/n;sf=np.interp(tf,t,S);uf=np.interp(sf,s,u);return cs(uf),np.interp(tf,t,v),Ltot,k
def looks(L,n=150):
    t=[l[0] for l in L];return CubicSpline(t,np.array([l[1] for l in L],float),bc_type='natural')(np.arange(n+1)/n)
def smooth_dir(pos,look,sig=3):
    from scipy.ndimage import gaussian_filter1d as g
    d=look-pos;d/=np.linalg.norm(d,axis=1,keepdims=True);d=g(d,sig,axis=0,mode='nearest');return d/np.linalg.norm(d,axis=1,keepdims=True)
def bank(pos,mx=22,g=.055):
    from scipy.ndimage import gaussian_filter1d as gg
    v=np.gradient(pos,axis=0)*30;a=np.gradient(v,axis=0)*30;sp=np.linalg.norm(v[:,:2],axis=1);lat=(v[:,0]*a[:,1]-v[:,1]*a[:,0])/np.maximum(sp,1);r=gg(mx*np.tanh(lat*g/mx*1.0),5,mode='nearest');n=len(r);w=np.clip(np.minimum(np.arange(n),n-1-np.arange(n))/12,0,1);return r*w   # + = left turn
