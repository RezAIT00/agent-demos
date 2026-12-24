"""blender -b render/scenes/S08.blend --python work/KATANA/tip_test.py -- TAG FIX(0/1) frames [check]   never saves the scene"""
import bpy,sys,os,json; import numpy as np
R=os.getcwd(); sys.path[:0]=[os.path.join(R,p) for p in ('core','render','work/KATANA')]
a=sys.argv[sys.argv.index('--')+1:]; tag,do=a[0],int(a[1]); s=bpy.context.scene; b=bpy.data.objects['KATANA_B_BLADE']
def state(f):
    s.frame_set(int(f),subframe=f%1); e=b.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh(); v=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',v); e.to_mesh_clear(); return v,np.array(b.matrix_world)
T=(1,3,7,7.75,8,8.25,10,30,64)
if len(a)>3: A=[state(f) for f in T]
if do: import tip_fix; tip_fix.fix(beads=do==1)
if len(a)>3:
    for f,p in zip(T,A):
        q=state(f); same=len(q[0])==len(p[0]); print('CHECK',f,len(p[0])//3,len(q[0])//3,'max move',float(np.abs(q[0]-p[0]).max()) if same else 'count differs','matrix same',bool((q[1]==p[1]).all()),'hidden: real',b.hide_render,'stand-in',bpy.data.objects['KATANA_B_BLADE_TIP'].hide_render)
    sys.exit()
import finalset; o=json.load(open('render/final.json')); finalset.apply(s,{**o['base'],**o['S08']}); r=s.render; r.use_border=len(a)<=3 and not tag.startswith('F'); r.use_crop_to_border=False
r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=900/1920,1700/1920,1-560/1080,1.
for f in a[2].split(','): s.frame_set(int(f)); r.filepath=os.path.join(R,'tmp',f'TIP_{tag}_{int(f):04d}.exr'); bpy.ops.render.render(write_still=True); print('TIPR',f)
