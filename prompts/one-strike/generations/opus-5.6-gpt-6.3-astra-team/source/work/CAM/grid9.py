import sys
sys.argv += ["--", "S09", "--frames", "1", "--out", "tmp/cam/x"]
exec(open('work/CAM/previz.py').read())
A=json.load(open(P('work/CAM/grid9.json'))); cm=s.camera; cm.animation_data_clear(); cm.data.animation_data_clear(); s.frame_set(1); cm.data.dof.use_dof=False
for i,(tag,az,r_,z,tx,ty,tz,L) in enumerate(A):
    l=Vector((r_*math.cos(math.radians(az)),r_*math.sin(math.radians(az)),z)); cm.location=l; cm.rotation_quaternion=(Vector((tx,ty,tz))-l).to_track_quat('-Z','Y'); cm.data.lens=L
    s.render.filepath=P(f"tmp/cam/x/{i:02d}_{tag}_az{az}_r{r_}_z{z}.jpg"); bpy.ops.render.render(write_still=True)
