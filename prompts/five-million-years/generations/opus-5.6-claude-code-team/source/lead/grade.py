"""Scene-linear EXR -> display picture. Runs in Blender's own python (no Blender):
   python.exe lead/grade.py in.exr out.png [--look X] [--ev 0.6] ...   or import grade; grade.develop(rgb, t)"""
import os, sys, argparse
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))
import PyOpenColorIO as ocio, OpenImageIO as oiio
CFG=os.path.normpath(os.path.join(os.path.dirname(sys.executable),"..","..","datafiles","colormanagement","config.ocio"))
if not os.path.exists(CFG):
    CFG=os.path.join(os.environ.get("BLENDER_DIR",""),"5.2","datafiles","colormanagement","config.ocio")
_c=None; _p={}
def proc(view="AgX",look="AgX - Medium High Contrast"):
    global _c
    if _c is None: _c=ocio.Config.CreateFromFile(CFG)
    k=(view,look)
    if k not in _p:
        d=ocio.LegacyViewingPipeline()
        v=ocio.DisplayViewTransform(src="Linear Rec.709",display="sRGB",view=view); d.setDisplayViewTransform(v)
        if look and look!="None": d.setLooksOverrideEnabled(True); d.setLooksOverride(look)
        _p[k]=d.getProcessor(_c).getDefaultCPUProcessor()
    return _p[k]
def load(p):
    b=oiio.ImageBuf(p); return b.get_pixels(oiio.FLOAT)[...,:3].copy()
def save(p,a,bits=8):
    a=np.clip(a,0,1); m=255 if bits==8 else 65535
    r=np.random.default_rng(1).random(a.shape,np.float32)-0.5 if bits==8 else 0
    q=np.clip(a*m+0.5+r*0.5,0,m).astype(np.uint8 if bits==8 else np.uint16)
    o=oiio.ImageOutput.create(p); o.open(p,oiio.ImageSpec(a.shape[1],a.shape[0],3,oiio.UINT8 if bits==8 else oiio.UINT16)); o.write_image(q); o.close()
def apply(rgb,ev=0.6,view="AgX",look="AgX - Medium High Contrast",sat=1.0,gain=(1,1,1)):
    x=(rgb*np.array(gain,np.float32)*2**ev).astype(np.float32)
    if sat!=1: l=(x@np.array([.2126,.7152,.0722],np.float32))[...,None]; x=np.maximum(l+(x-l)*sat,0)
    x=np.ascontiguousarray(x); proc(view,look).applyRGB(x); return x
def dither8(x,t=0.0):
    r=np.random.default_rng(int(t*1000)+7).random(x.shape,np.float32)-0.5
    return np.clip(x*255+0.5+r*0.8,0,255).astype(np.uint8)
def glare(x):
    """what a clean lens does round things far brighter than white: 2 % of the light lands a little beside its place"""
    sys.path.insert(0,os.path.join(HERE,"pylib"))
    from scipy.ndimage import gaussian_filter as G, zoom
    H=x.shape[0]; hi=np.maximum(x-1.0,0.0)
    if hi.max()<=0.5: return x
    h,w=H//4*4,x.shape[1]//4*4
    lo=hi[:h,:w].reshape(h//4,4,w//4,4,3).mean((1,3)); lo=np.pad(lo,((0,1),(0,1),(0,0)),mode="edge")
    out=x+0.010*G(hi,(H*0.0045,H*0.0045,0),truncate=3)
    b=0.007*G(lo,(H*0.020/4,H*0.020/4,0),truncate=3)+0.004*G(lo,(H*0.075/4,H*0.075/4,0),truncate=3)
    up=zoom(b,(4,4,1),order=1)[:H,:x.shape[1]]; out[:up.shape[0],:up.shape[1]]+=up
    return out
def develop(rgb,t):
    """the film's one grade: AgX with a photographic contrast; the iris is open a little wider before dawn"""
    u=min(max((t-1.5)/3.0,0.0),1.0); u=u*u*(3-2*u)
    return apply(glare(rgb),ev=0.72+0.28*(1-u),look="AgX - High Contrast",sat=1.25)
if __name__=="__main__":
    c=ocio.Config.CreateFromFile(CFG); print([l.getName() for l in c.getLooks()]); print(list(c.getViews("sRGB")))
