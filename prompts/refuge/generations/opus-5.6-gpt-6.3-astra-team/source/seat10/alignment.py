"""Headless CPU geometry audit of the two frozen scenes at each shared frame.
Check all evaluated bird mesh vertices and a regular sample on other direct meshes.
No rendering or modification of either file.
"""
import os,sys,ctypes,json,time
from pathlib import Path
if os.name=='nt':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
sys.dont_write_bytecode=True
import bpy,numpy as np
here=Path(__file__).resolve().parent/'out'
target='birds2' if '--birds2' in sys.argv else 'birds'
out=here/target/'alignment'
out.mkdir(exist_ok=True)
def sample(f):
    s=bpy.context.scene
    s.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get()
    cam=s.camera.evaluated_get(dg)
    proj=cam.calc_matrix_camera(dg,x=1920,y=1080)@cam.matrix_world.normalized().inverted()
    points={}
    for obj in dg.objects:
        if obj.type!='MESH' or obj.hide_render or obj.get('refuge_nowire'):continue
        # Redesigned plumage stays wholly left of the wipe (bird_box.py).
        if target=='birds2' and obj.name.startswith(('BIRD_','NEST_fine')):continue
        verts=obj.data.vertices
        n=len(verts)
        if not n:continue
        a=np.empty((n,3),np.float32)
        verts.foreach_get('co',a.ravel())
        if not obj.name.startswith('BIRD_'):a=a[::max(1,n//32)]
        m=np.array(proj@obj.matrix_world,dtype=np.float64)
        p=(a[:,0,None]*m[:,0]+a[:,1,None]*m[:,1]+a[:,2,None]*m[:,2])+m[:,3]
        uv=p[:,:2]/np.maximum(p[:,3:4],1.e-5)
        xy=uv*[960.,-540.]+[960.,540.]
        points[obj.name]=xy.astype(np.float32)
    return points
base={}
issues=[]
rows=[]
for tag in ('wide',target):
    bpy.ops.wm.open_mainfile(filepath=str(here/tag/'master.blend'),load_ui=False,use_scripts=True)
    for f in range(486,510):
        pts=sample(f)
        if tag=='wide':
            base[f]=pts
            continue
        prev=base.pop(f)
        n=0;birds=0;near=0;largest=0.;obj=''
        for key in sorted(set(prev)|set(pts)):
            a=prev.get(key);b=pts.get(key)
            if a is None or b is None or a.shape!=b.shape:
                issues.append((f,key,'changed topology'));continue
            use=(a[:,0]>=-5)&(a[:,0]<=1925)&(a[:,1]>=-5)&(a[:,1]<=1085)
            if not use.any():continue
            a=a[use];b=b[use]
            n+=len(a)
            if key.startswith('BIRD_'):birds+=len(a)
            delta=np.linalg.norm(a-b,axis=1)
            z=float(np.max(delta))
            if z>largest:largest=z;obj=key
            if z>1.:issues.append((f,key,round(z,4),int((delta>1.).sum())))
        rows.append(dict(f=f,samples=n,birds=birds,max_px=largest,object=obj))
        print('CHECK',rows[-1],flush=True)
report=dict(max_px=max(a['max_px'] for a in rows),samples=sum(a['samples'] for a in rows),birds=sum(a['birds'] for a in rows),issues=issues,frames=rows)
(out/'report.json').write_text(json.dumps(report,indent=1))
print('RESULT',report['max_px'],report['samples'],report['birds'],len(issues),issues[:10])
