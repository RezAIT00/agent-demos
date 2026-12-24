"""One GPU slot, many pictures.  q.py gpu -- --python work/SPLIT/job.py -- '{"bake":0,"runs":[{"tag":"a","frames":[36],"scale":0.5,"spp":48,"opt":{},"crop":null}]}'  (or a json file)"""
import sys, json, os, time, runpy; sys.path.insert(0,'core'); sys.path.insert(0,'work/SPLIT')
from common import *
import numpy as np, shot, traceback
J=args()[0]; J=json.load(open(J)) if os.path.exists(J) else json.loads(J)
if J.get("bake") or not os.path.exists(P("work/SPLIT/pano.exr")):
    av=sys.argv; sys.argv=av[:av.index("--")+1]+[str(J.get("bake") or 3072)]; exec(compile(open("work/SPLIT/pano.py").read(),"pano.py","exec"),{"__name__":"pano","__file__":"pano.py"}); sys.argv=av
def blur_plate(rdeg=.62):
    """sharp narrow plate -> lens-blurred (true disc, HDR, slightly brighter rim) placed into a full 360 frame"""
    im=bpy.data.images.load(P("work/SPLIT/plate.exr")); w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); a=np.minimum(a.reshape(h,w,4)[...,:3],60); lu=a.mean(-1,keepdims=True); wm=np.clip((a[...,:1]/(a[...,2:3]+1e-4)-1.3)/1.2,0,1); a=a*(lu/(lu+.12))*(wm*np.array([1.5,1.05,.6])+(1-wm)*np.array([.42,.55,.76]))
    r=rdeg*w/90; n=int(r+2); y,x=np.mgrid[-n:n+1,-n:n+1]; d=np.hypot(x*1.0,y); k=np.clip(r+.5-d,0,1)*(1+.35*np.clip((d-r*.75)/(r*.25),0,1)); k/=k.sum()
    H,W=h+2*n,w+2*n; K=np.zeros((H,W)); K[:2*n+1,:2*n+1]=k; fk=np.fft.rfft2(K); b=np.stack([np.fft.irfft2(np.fft.rfft2(np.pad(a[...,c],n,mode='edge'))*fk,(H,W))[2*n:2*n+h,2*n:2*n+w] for c in range(3)],-1)
    W2,H2=int(w*360/90),int(h*180/56.25); s=2; b=b[:h//s*s,:w//s*s].reshape(h//s,s,w//s,s,3).mean((1,3)); W2//=s; H2//=s; o=np.zeros((H2,W2,4),np.float32); o[...,3]=1; y0=(H2-h//s)//2; x0=(W2-w//s)//2; o[y0:y0+h//s,x0:x0+w//s,:3]=np.maximum(b,0)
    i2=bpy.data.images.new("pb",W2,H2,float_buffer=True); i2.pixels.foreach_set(o.ravel()); i2.filepath_raw=P("work/SPLIT/plate_blur.exr"); i2.file_format='OPEN_EXR'; i2.save(); print("PLATE",W2,H2)
if J.get("bake") or J.get("blur") or not os.path.exists(P("work/SPLIT/plate_blur.exr")): __import__("subprocess").run([shot.PY,P("work/SPLIT/prep.py"),str(J.get("blur") or 1.5)],cwd=P(""))
for R in J.get("runs",[]):
    try:
        S=shot.build("S06",{**R.get("opt",{}),"only":R["frames"]}); s=S.scene; sc=R.get("scale",.5); shot.settings(S,R.get("spp",48),sc,True,not R.get("nodof")); S.finish(); shot.fmt(s,"exr"); s.view_layers[0].use_pass_mist=False; s.view_layers[0].use_pass_z=False; done=[]
        if R.get("crop"):
            x0,y0,x1,y1=R["crop"]; r=s.render; r.use_border=r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,1-y1,1-y0
        R["frames"]=[f for f in R["frames"] if os.path.exists(P(R.get("opt",{}).get("seq","work/SPLIT/m/final"),f"f{f:04d}.npz"))]
        for f in R["frames"]:
            t=time.time(); s.frame_set(f); s.render.filepath=P(f"stills/SPLIT/{R['tag']}_{f:04d}.exr"); done.append(s.render.filepath); bpy.ops.render.render(write_still=True); print("STILL",R["tag"],f,f"{time.time()-t:.1f}s",flush=True)
        G=[e[:-3]+"png" for e in done]; import subprocess; subprocess.run([shot.PY,P("post","grade.py"),"--shot","S06","--frames",",".join(map(str,R["frames"])),"--jobs","2","--in",*done,"--out",*G])
        if not R.get("exr"): [os.remove(e) for e in done]
    except Exception: traceback.print_exc()
