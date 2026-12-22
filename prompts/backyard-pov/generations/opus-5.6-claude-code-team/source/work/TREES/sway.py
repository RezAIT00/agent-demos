"""numpy twin of the TREES_SWAY node group. T = frame/30 (Scene Time), returns (n,3) offsets in metres"""
import numpy as np, os, sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),"core")); import wind
def sway(T,p,w,ph):
    T=np.atleast_1d(np.asarray(T,float)); t=T-1/30; out=np.zeros((len(T),3)); x,y=np.full(len(T),float(p[0])),np.full(len(T),float(p[1]))
    for i,(lag,f,lean,osc) in enumerate(((-.8,.36,1.0,.34),(-.3,.78,.75,.50),(0.,1.65,.55,.75))):
        s=wind.at(t+lag,x,y); vx,vy=wind.vec(t+lag,x,y); fr=(ph[i]*(.30/6.283)+.85)*(f*6.283); l=s**.6*lean; o=s*osc; a=np.sin(T*fr+ph[i])*o; c=np.sin(T*fr*.83+ph[i]*1.7)*o*.7; z=np.sin(T*fr*1.21+ph[i]*2.3)*o*.8-s**1.6*lean*.25
        out+=np.stack([vx*l+a*wind.DIR[0]-c*wind.DIR[1],vy*l+a*wind.DIR[1]+c*wind.DIR[0],z],1)*w[i]
    return out
