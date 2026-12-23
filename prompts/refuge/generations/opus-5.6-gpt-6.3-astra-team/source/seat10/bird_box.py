"""Project all evaluated bird A meshes through the actual camera and compare against CTRL.wipe."""
import sys,os,ctypes,math,json
from pathlib import Path
if os.name=='nt':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
sys.dont_write_bytecode=True
import bpy,numpy as np
out=Path(__file__).resolve().parent/'out'/'birds2'
out.mkdir(exist_ok=True)
s=bpy.context.scene
rows=[]
for frame in range(486,510):
    samples=[]
    for dt in [-.21,0,.21]:
        x=frame+dt
        s.frame_set(math.floor(x),subframe=x%1)
        dg=bpy.context.evaluated_depsgraph_get()
        cam=s.camera.evaluated_get(dg)
        proj=cam.calc_matrix_camera(dg,x=1920,y=1080)@cam.matrix_world.normalized().inverted()
        pts=[];n=0;top=-1e9;who=''
        if dt==0:line=round(1920*float(bpy.data.objects['CTRL']['wipe']))
        for obj in dg.objects:
            if not obj.name.startswith('BIRD_A') or obj.type!='MESH' or obj.hide_render or not obj.visible_camera:continue
            verts=obj.data.vertices
            if not len(verts):continue
            a=np.empty((len(verts),3),np.float32)
            verts.foreach_get('co',a.ravel())
            m=np.array(proj@obj.matrix_world,dtype=np.float32)
            p=(a[:,0,None]*m[:,0]+a[:,1,None]*m[:,1]+a[:,2,None]*m[:,2])+m[:,3]
            p=p[p[:,3]>.001]
            if not len(p):continue
            xy=p[:,:2]/p[:,3:4]*[960.,-540.]+[960.,540.]
            pts.append([xy[:,0].min(),xy[:,1].min(),xy[:,0].max(),xy[:,1].max()])
            n+=len(xy)
            if pts[-1][2]>top:top=pts[-1][2];who=obj.name
        if pts:
            a=np.asarray(pts)
            box=[float(a[:,0].min()),float(a[:,1].min()),float(a[:,2].max()),float(a[:,3].max())]
        else:box=[-1e4]*4
        samples.append(dict(time=x,n=n,edge=who,box=[round(v,3) for v in box]))
    right=max(s['box'][2] for s in samples)
    row=dict(f=frame,wipe=line,box=samples[1]['box'],shutter_right=right,clearance=round(line-right,3),samples=samples)
    rows.append(row)
    print('BOX',frame,line,row['box'],right,row['clearance'],samples[1]['edge'],flush=True)
assert all(r['samples'][1]['n'] for r in rows[9:])
tag=Path(bpy.data.filepath).parent.name
(out/(tag+'_box.json')).write_text(json.dumps(rows,indent=1))
print('MINIMUM',min(r['clearance'] for r in rows))
