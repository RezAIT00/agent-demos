import sys,os,time; sys.path[:0]=["core","render","tools"]
import bpy,finalset,shot; a=sys.argv[sys.argv.index("--")+1:]; sid=a[0]; s=bpy.context.scene; R=os.path.abspath("."); finalset.apply(s,finalset.table(sid)); st=shot.Stats(); os.makedirs(f"tmp/dry/{sid}",exist_ok=True)
for f in map(int,a[1].split(",")):
    t=time.time(); s.frame_set(f); u=time.time(); s.render.filepath=os.path.join(R,"tmp","dry",sid,f"{f:04d}.exr"); bpy.ops.render.render(write_still=True); print(f"DRY {sid} frame {f}: {time.time()-t:.1f}s (frame_set {u-t:.1f})",flush=True)
st.sample(); print(f"DRY {sid} VRAM {st.peak:.1f} RAM {st.ram():.1f} commit {st.ram(1):.1f} warnings {str(s.get('warnings'))[:300]}")
