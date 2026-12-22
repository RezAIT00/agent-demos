"""q.py cpu -- blender -b -Y --factory-startup --python work/PLANTS/publish.py : check.log OK -> save test.blend INTO publish/ (so relative texture paths are rewritten), verify every texture, swap in"""
import bpy,os,sys,re,collections
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); m=re.search(r'->\s+(\w+)',open(R+'/work/PLANTS/check.log').read())
def die(t): print('NOT PUBLISHED:',t,flush=True); os._exit(1)
if not m or m.group(1) not in('OK','WARN'): die('check: '+(m.group(1) if m else 'no result'))
bpy.ops.wm.open_mainfile(filepath=R+'/work/PLANTS/test.blend'); bpy.context.preferences.filepaths.save_version=0
for g in bpy.data.node_groups:
    if not g.name.startswith('PLANTS_'): g.name='PLANTS_'+g.name
t=os.path.join(R,'publish','.PLANTS_tmp.blend'); bpy.ops.wm.save_as_mainfile(filepath=t,compress=True,relative_remap=True)
bpy.ops.wm.open_mainfile(filepath=t); im=[i for i in bpy.data.images if i.source=='FILE']
bad=[i.filepath for i in im if not os.path.exists(bpy.path.abspath(i.filepath)) or not i.filepath.replace(chr(92),'/').startswith('//../assets')]
if bad: os.remove(t); die(f'{len(bad)} bad texture paths, e.g. {bad[:3]}')
d=os.path.join(R,'publish','PLANTS.blend')
import time
for k in range(20):
    try: os.replace(t,d); break
    except PermissionError: time.sleep(3)
else: die('file in use')
print(f'published {os.path.getsize(d)/1e6:.0f} MB, {len(im)} textures all found, e.g. {im[0].filepath}',flush=True)
