"""several passes/frames of S01 in one Blender.  args: PASS:frames[:scale[:k=v,...]] ..."""
import sys, os, subprocess, json; sys.path.insert(0,'core'); import shot; from common import *
D=os.environ.get("PDIR","lo"); os.makedirs(P("render/plates/S01",D),exist_ok=True)
for j in args():
    q=j.split(":"); mode=q[0]; fr=[int(x) for x in q[1].split(",")] if "-" not in q[1] else list(range(*[int(x) for x in q[1].split("-")])); sc=float(q[2]) if len(q)>2 else .5; opt=dict(mode=mode, plates="render/plates/S01/"+D)
    for kv in (q[3].split(",") if len(q)>3 else []): k,v=kv.split("="); opt[k]=json.loads(v)
    tag=q[4] if len(q)>4 else mode; S=shot.build("S01",opt); shot.settings(S,int(os.environ.get('SPP','40')),sc)
    if hasattr(S,"finish"): S.finish()
    for f in fr:
        if mode=="plate" and "keep" in opt and os.path.exists(P(f"render/plates/S01/{D}/S01_plate_{f:04d}.exr")): continue
        S.scene.frame_set(f); shot.fmt(S.scene,"exr"); e=P(f"render/plates/S01/{D}/S01_plate_{f:04d}.exr") if mode=="plate" else P(f"tmp/S01_{tag}_{f:04d}.exr"); S.scene.render.filepath=e; import time; t_=time.time(); bpy.ops.render.render(write_still=True); print("TIME",mode,f,round(time.time()-t_,1),flush=True)
        o=P(f"stills/RAIN/S01_{tag}_{f:04d}.png"); subprocess.run([shot.PY,P("post","grade.py"),"--shot","S01","--frames",str(f),"--in",e,"--out",o]); print("STILL",o,flush=True)
