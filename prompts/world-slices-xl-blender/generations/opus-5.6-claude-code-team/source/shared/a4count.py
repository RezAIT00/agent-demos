"""unique tris and instances without a render: blender -b X.blend --python shared/a4count.py"""
import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,R+'/lib')
import bpy,numpy as np
dg=bpy.context.evaluated_depsgraph_get();seen={};cnt={};n=0
T=math.tan(math.radians(22.5));over={}
cc=os.path.basename(bpy.data.filepath)[:2]
for i in dg.object_instances:
    o=i.object
    if o.type!='MESH': continue
    n+=1;d=o.data;k=(d.name,d.library.name if d.library else '')
    if k not in seen: seen[k]=len(d.loops)-2*len(d.polygons)
    cnt[k]=cnt.get(k,0)+1
    if not i.is_instance and len(d.vertices):
        v=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',v);v=v.reshape(-1,3);M=np.array(o.matrix_world);v=v@M[:3,:3].T+M[:3,3]
        e=(np.abs(v[:,0])-np.maximum(v[:,1],0)*T)*math.cos(math.radians(22.5));j=int(e.argmax())
        if e[j]>1.5: over[o.name]=(round(float(e[j]),1),[round(float(x)) for x in v[j]])
print('COUNT unique',sum(seen.values()),'instances',n)
for k,v in sorted(seen.items(),key=lambda x:-x[1])[:28]: print('COUNT %9d x%-6d %s %s'%(v,cnt[k],k[0],k[1]))
for k,v in sorted(over.items(),key=lambda x:-x[1][0])[:14]: print('COUNT OVER',k,v)
