import bpy,os,shutil
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));bpy.ops.wm.open_mainfile(filepath=os.path.join(R,"work/PROPS/test.blend"));bpy.context.preferences.filepaths.save_version=0
p=os.path.join(R,"publish","PROPS.blend");t=os.path.join(R,"publish","PROPS_tmp.blend");bpy.ops.wm.save_as_mainfile(filepath=t,relative_remap=True,compress=True);os.replace(t,p);shutil.copy(os.path.join(R,"work/PROPS/test.blend"),os.path.join(R,"work/PROPS/last_good.blend"));print("PUBLISHED",p)
