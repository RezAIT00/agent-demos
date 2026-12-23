"""Exercise the contracted wire setup, frame by frame, without starting a render."""
import sys,ctypes,os,json,types
from pathlib import Path
sys.dont_write_bytecode=True
if os.name=='nt':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
import bpy
loc=Path(__file__).resolve().parent
d=Path(bpy.data.filepath).parent
sys.path[:0]=[str(d),str(loc)]
import wire_pass
s=bpy.context.scene
names=['BIRD_A_fuzz','BIRD_B_fuzz','NEST_fine']
present=[o.name for o in bpy.data.objects if o.name.startswith(tuple(names))]
simulated=[]
for name in names:
    if not any(a.startswith(name) for a in present):
        mesh=bpy.data.meshes.new(name+'_test')
        ob=bpy.data.objects.new(name,mesh)
        s.collection.objects.link(ob)
        simulated.append(ob.name)
print('IN SCENE',present,'STAND-IN TEST ONLY',simulated,flush=True)
worker=wire_pass.prepare(s,types.SimpleNamespace(python=sys.argv[-1]))
try:
    hidden=sorted(o.name for o in worker.omit)
    assert set(present+simulated)<=set(hidden)
    for f in range(486,556):
        s.frame_set(f)
        worker.hide_details()
        dg=bpy.context.evaluated_depsgraph_get()
        for o in worker.omit:
            ev=o.evaluated_get(dg)
            if not ev.hide_render or ev.visible_camera:raise RuntimeError((o.name,f))
    result=dict(first=486,last=555,real=present,test_only=simulated,excluded=hidden,count=70)
    print('WIRE DRY PASS',result,flush=True)
    (d/'wire_test.json').write_text(json.dumps(result,indent=1))
finally:worker.close()
