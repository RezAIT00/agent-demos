"""soft copies of the panoramas (5 and 14 degrees), so tiny or defocused drops need no luck to find a lamp. q.py cpu -- --python work/BACKDROP/lod.py"""
import bpy,os,glob,numpy as np
T=os.path.join(os.path.dirname(os.path.abspath(__file__)),"tex")
def dirs(w,h):
    u=(np.arange(w)+.5)/w; v=(np.arange(h)+.5)/h; az=-(u-.5)*2*np.pi; el=(v-.5)*np.pi; A,E=np.meshgrid(az,el); return np.stack([np.cos(E)*np.cos(A),np.cos(E)*np.sin(A),np.sin(E)],-1).reshape(-1,3).astype(np.float32),np.cos(E).ravel().astype(np.float32)
s=bpy.context.scene; im=s.render.image_settings; im.media_type='IMAGE'; im.file_format='OPEN_EXR'; im.color_mode='RGB'; im.color_depth='16'
sw,sh=192,96; sd,wt=dirs(sw,sh); K={}
for nm,sig,(w,h) in(("a",5,(256,128)),("b",14,(96,48))):
    d,_=dirs(w,h); k=1/np.radians(sig)**2; M=np.exp((d@sd.T-1)*k)*wt; K[nm]=(M/M.sum(1,keepdims=True),w,h)
for p in sorted(glob.glob(T+"/pano_???.exr")):
    I=bpy.data.images.load(p); W,H=I.size; a=np.empty(W*H*4,np.float32); I.pixels.foreach_get(a); a=np.minimum(a.reshape(H,W,4)[...,:3],16.); a=a.reshape(sh,H//sh,sw,W//sw,3).mean((1,3)).reshape(-1,3)
    for nm,(M,w,h) in K.items():
        o=np.ones((h*w,4),np.float32); o[:,:3]=M@a; J=bpy.data.images.new("t",w,h,float_buffer=True,alpha=False); J.colorspace_settings.name=I.colorspace_settings.name; J.pixels.foreach_set(o.ravel()); J.update(); J.save_render(p.replace(".exr",f"{nm}.exr"),scene=s)
        C=bpy.data.images.load(p.replace(".exr",f"{nm}.exr")); b=np.empty(w*h*4,np.float32); C.pixels.foreach_get(b); print("LOD",os.path.basename(p),nm,"err",float(np.abs(b.reshape(-1,4)[:,:3]-o[:,:3]).max()),"max",float(o[:,:3].max()),"mean",float(a.mean()),float(o[:,:3].mean()))
