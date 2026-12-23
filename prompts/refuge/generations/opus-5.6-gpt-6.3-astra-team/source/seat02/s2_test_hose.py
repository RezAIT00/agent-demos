import sys; sys.path[:0]=[r"{{FOLDER}}/common",r"{{FOLDER}}/seat02"]
import refuge_common as rc, bpy, s2_hoses
s=rc.reset(); c=rc.collection("CAVITY"); s2_hoses.build(c); rc.standins(parts=("ground",)); rc.test_light(s,0)
bpy.ops.wm.save_as_mainfile(filepath=r"{{FOLDER}}/seat02/tests/hose_test.blend")
rc.preview_setup(s,24,50)
for f in [int(x) for x in sys.argv[sys.argv.index("--")+1:]]:
    s.frame_set(f); rc.beat_camera(s,f); rc.render_still(s,r"{{FOLDER}}/seat02/tests/hose_%03d.png"%f)
