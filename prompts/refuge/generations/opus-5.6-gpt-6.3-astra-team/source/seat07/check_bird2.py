import os,sys,ctypes
k=ctypes.windll.kernel32;k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
sys.dont_write_bytecode=True
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import bpy,numpy as np
bpy.ops.wm.open_mainfile(filepath=str(here.parent/'seat09/out/bird2.blend'),load_ui=False)
for o in bpy.data.objects:
 if o.type!='MESH' or not o.name.startswith('BIRD_A_'): continue
 me=o.data; n=len(me.vertices)
 print(o.name,n,me.materials[0].name,[a.name for a in me.attributes if not a.name.startswith('.')][:6],flush=True)
 if 'mantle.R' in o.name:
    p=np.empty(n*3,np.float32);me.vertices.foreach_get('co',p);p=p.reshape(-1,3)*1000
    uv=np.empty(n*3,np.float32);me.attributes['quill'].data.foreach_get('vector',uv);uv=uv.reshape(-1,3)
    c=np.empty(n*4,np.float32);me.color_attributes['pigment'].data.foreach_get('color',c);c=c.reshape(-1,4)
    breaks=np.r_[0,np.where(np.diff(uv[:,2])!=0)[0]+1,n]
    for j,(lo,hi) in enumerate(zip(breaks,breaks[1:])):
      if j not in [0,1,2,6,14,19,20,24,38,41,61,81,110]:continue
      print(j,lo,hi,uv[lo,2],p[lo].round(1),p[hi-1].round(1),uv[lo:hi,1].max(),c[lo:hi,0].max(),flush=True)
for m in bpy.data.materials:
 if m.name.startswith('S9_') and m.node_tree:print(m.name,[n.name for n in m.node_tree.nodes if n.type=='GROUP' or n.name in ['Jay markings','S7_wet_eye','S7_down']])
print('group versions',[(g.name,g.get('look2')) for g in bpy.data.node_groups if g.name.startswith('S7')])
