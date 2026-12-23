"""droop the tail of the mule and horse props (bind pose has it level). blender -b <prop>.blend --python this"""
import bpy,numpy as np,math
o=[o for o in bpy.data.objects if o.type=='MESH'][0];me=o.data;v=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3)
if me.get('tail_done'): print('TAIL already')
else:
    H=v[:,2].max();yr=v[(v[:,2]<.50*H),1].max();T=(v[:,1]>yr-.02)&(v[:,2]>.45*H);r=T&(v[:,1]<yr+.10);z0=v[r,2].max()-.06;d=np.clip((v[:,1]-yr+.02)/.16,0,1);an=-math.radians(78)*d*d*(3-2*d)
    y,z=v[:,1]-yr,v[:,2]-z0;L=v[T,1].max()-yr;y2=y*np.cos(an)-z*np.sin(an);z2=y*np.sin(an)+z*np.cos(an);v[T,1]=yr+y2[T];v[T,2]=z0+z2[T];me.vertices.foreach_set('co',v.ravel());me.update();me['tail_done']=1;print('TAIL',o.name,'rump',round(yr,2),'root z',round(z0,2),'len',round(L,2),'verts',int(T.sum()),'min z tail',v[T,2].min().round(2));bpy.ops.wm.save_mainfile(compress=True)
