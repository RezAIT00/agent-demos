"""The stamp of A's front foot in S05, shared by the fluid sim and the rig. Local frame: toe -Y, final sole on the stone."""
import math
CX,CY=-.275,-.140          # world position of the local origin (toe -> +X)
VZ,FWD,PITCH,Z0,DEPTH,GAP=3.4,.8,11.,.012,.03,.0012
CONTACT=.003               # sim time of film frame 7
def pose(t,vz=VZ,fwd=FWD,pitch=PITCH,z0=Z0,zend=-DEPTH+GAP):
    """sim time (s) -> forward offset from the final place (m, + = already past), sole height z, toe-up pitch (deg)"""
    d=z0-zend;t1=.7*d/vz;t2=t1+.6*d/vz
    if t<t1:z=z0-vz*t
    elif t<t2:u=(t-t1)/(t2-t1);z=z0-vz*t1-.3*d*(2*u-u*u)
    else:z=zend
    tt=min(t,t2);x=fwd*(tt-.5*max(0,tt-t1)**2/(t2-t1))-fwd*(t1+.5*(t2-t1))
    s=max(0,min(1,t/(t2*.92)));return x,z,pitch*(1-s*s*(3-2*s))
