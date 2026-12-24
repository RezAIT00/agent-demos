import sys; sys.argv += ["--", "S04", "--frames", "1", "--out", "tmp/cam/x"]
exec(open('work/CAM/previz.py').read())
T = Vector(SH["S04"]["points"]["tsuba"]); cm = s.camera; cm.animation_data_clear(); cm.data.animation_data_clear(); s.frame_set(1)
cm.data.lens = 60; cm.data.dof.use_dof = False; i = 0
for el in (-30, -12, 12):
    for az in (-60, -75, -90, -105, -125):
        d = Vector((math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
        cm.location = T + d * .5; cm.rotation_quaternion = (-d).to_track_quat('-Z', 'Y'); s.render.filepath = P(f"tmp/cam/x/t{i:02d}_az{az}_el{el}.jpg"); bpy.ops.render.render(write_still=True); i += 1
