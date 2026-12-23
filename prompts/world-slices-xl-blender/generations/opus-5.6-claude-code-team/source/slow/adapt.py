"""Measured correction: where is the in-between picture on the way from A to B, and what t brings it to the right place?"""
import cv2,numpy as np
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
gray=lambda x: cv2.resize((x[0].mean(0).clamp(0,1).cpu().numpy()*255).astype(np.uint8),(960,540),interpolation=cv2.INTER_AREA)
def full(ga,gb):
    f=D.calc(ga,gb,None); m=np.linalg.norm(f,axis=2); b=D.calc(gb,ga,None); H,W=m.shape; y,x=np.mgrid[0:H,0:W].astype(np.float32)
    back=cv2.remap(b,x+f[...,0],y+f[...,1],cv2.INTER_LINEAR); ok=(m>max(1.5,np.median(m)*.5))&(np.linalg.norm(f+back,axis=2)<.1*m+1)      # only places where the motion is sure (there and back agree)
    return f,m,ok
def way(ga,go,F):
    f,m,ok=F
    if ok.mean()<.05: return None
    e=D.calc(ga,go,None); s=((e*f).sum(2)/np.maximum(m,1e-3)**2)[ok]; return float(np.median(s))
