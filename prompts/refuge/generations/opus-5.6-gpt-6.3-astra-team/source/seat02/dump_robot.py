import sys; sys.path[:0]=[r"{{FOLDER}}/common",r"{{FOLDER}}/seat02"]
import refuge_common as rc, bpy, dump_tris
rc.reset(); c=rc.append_collection(r"{{FOLDER}}/seat06/out/robot.blend","ROBOT"); dump_tris.dump(list(c.all_objects),r"{{FOLDER}}/seat02/tests/robot_tris.npz")
