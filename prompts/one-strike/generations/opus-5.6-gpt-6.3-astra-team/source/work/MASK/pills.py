import bpy,os,sys,numpy as np
sid=sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=f'render/scenes/{sid}.blend'); s=bpy.context.scene
print('PL',sid,'res',s.render.resolution_x,s.render.resolution_y,'dof',s.camera.data.dof.use_dof,'shutter',s.render.motion_blur_shutter)
for im in bpy.data.images:
    if im.source=='SEQUENCE': print('PL seq',im.name,im.filepath)
print('PL rain objs',[(o.name,o.type,len(o.data.vertices) if o.type=='MESH' else 0,o.hide_render) for o in s.objects if o.name.startswith('RAIN_')][:40])
for f in range(84,97):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); ce=s.camera.evaluated_get(dg); M=np.array(ce.matrix_world.inverted()); cd=ce.data; L=cd.lens/cd.sensor_width; R=[]
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name.startswith('RAIN_'):
            t=i.matrix_world; q=M[:3,:3]@np.array(t.translation)+M[:3,3]; d=-q[2]
            if d<=.02 or d>2.2: continue
            sc=t.to_scale(); x=960+1920*q[0]/d*L; y=540-1920*q[1]/d*L; w=1920*L*2*max(sc[0],sc[1])*1/d
            if -150<x<2070 and -250<y<1330 and max(sc)>0: R.append((round(float(d),2),i.parent.name,i.persistent_id[0],int(x),int(y),[round(v*1000,2) for v in sc]))
    print('PL f',f,'lens',round(cd.lens,1),'n',len(R)); 
    for r in sorted(R)[:14]: print('PL    ',*r)
