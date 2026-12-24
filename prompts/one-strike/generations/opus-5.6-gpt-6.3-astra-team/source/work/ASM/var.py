# var.py SID frames name:k=v;k=v ...  small quality test on render/dry/SID.blend, cropped so it is quick. crop = x0,y0,x1,y1 in 0..1 from the env CROP
import sys,os,time,json; sys.path[:0]=["core","render","tools"]
import bpy,finalset; a=sys.argv[sys.argv.index("--")+1:]; sid=a[0]; s=bpy.context.scene; R=os.path.abspath(".")
for v in a[2:]:
    n,_,kv=v.partition(":"); ex={k:json.loads(w) for k,w in (x.split("=") for x in filter(None,kv.split(";")))}; finalset.apply(s,finalset.table(sid,ex)); r=s.render
    if os.environ.get("CROP"): x0,y0,x1,y1=map(float,os.environ["CROP"].split(",")); r.use_border=r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,1-y1,1-y0
    for f in map(int,a[1].split(",")): t=time.time(); s.frame_set(f); r.filepath=os.path.join(R,"tmp","dry",sid,f"{n}_{f:04d}.exr"); bpy.ops.render.render(write_still=True); print(f"VAR {sid} {n} {f} {time.time()-t:.1f}s",flush=True)
