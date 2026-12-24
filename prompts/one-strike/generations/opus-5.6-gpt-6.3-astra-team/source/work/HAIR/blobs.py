import bpy,sys,numpy as np; from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='render/scenes/S03.blend'); s=bpy.context.scene
for f in (1,4,9,10,13):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); c=s.camera.evaluated_get(dg); M=c.matrix_world.inverted(); L=c.data.lens/36; foc=c.data.dof.focus_distance; ap=c.data.lens/1000/c.data.dof.aperture_fstop; R=[]
    for i in dg.object_instances:
        if not i.is_instance or i.object.type!='MESH': continue
        o=i.object; n=(i.parent.name if i.parent else '')+'>'+o.name
        p=M@i.matrix_world.translation; d=-p.z
        if d<.03 or d>1.9: continue
        x=p.x/d*L+.5; y=.5-p.y/d*L*1920/1080
        r=max(o.dimensions)*.5*max(i.matrix_world.to_scale())/max(max(o.scale),1e-9); coc=ap*abs(foc-d)/d/foc*1920*L*foc
        sz=r/d*L*1920*2+ap*abs(foc-d)/foc/d*foc*L*1920/1
        if -.1<x<1.1 and -.15<y<1.15: R.append((sz,n,round(d,2),round(x,2),round(y,2)))
    R.sort(reverse=True); print('BLOB f',f,'cam z %.2f'%c.matrix_world.translation.z,'count',len(R))
    for q in R[:7]: print('BLOB    size px %.0f'%q[0],q[1:])
for o in s.objects:
    if o.type=='LIGHT' and ('LIGHTNING' in o.name or 'FLASH' in o.name):
        v=[]; 
        for f in range(6,36): s.frame_set(f); v.append((f,round(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.energy/42000,2)))
        print('FLASH',o.name,[x for x in v if x[1]>.05])
