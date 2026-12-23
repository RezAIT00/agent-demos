"""what moves in a country file between two scene frames: blender -b X.blend --python shared/a4moves.py -- f0 f1"""
import bpy,sys,numpy as np,collections
f0,f1=[float(x) for x in sys.argv[sys.argv.index('--')+1:][:2]];sc=bpy.context.scene
def snap(f):
    sc.frame_set(int(f),subframe=f%1);dg=bpy.context.evaluated_depsgraph_get();d=collections.defaultdict(list);m={}
    for i in dg.object_instances:
        k=(i.parent.name if i.is_instance and i.parent else i.object.name);d[k].append([v for r in i.matrix_world for v in r]);o=i.object
        if o.type=='MESH' and len(o.data.vertices)<400000 and (k,o.data.name) not in m:
            a=np.empty(len(o.data.vertices)*3,'f');o.data.vertices.foreach_get('co',a);m[k,o.data.name]=a
    return {k:np.array(v) for k,v in d.items()},m
A,ma=snap(f0);B,mb=snap(f1)
for k in A:
    if k in B and A[k].shape==B[k].shape:
        e=np.abs(A[k]-B[k]).max(1);n=int((e>1e-4).sum())
        if n: print('MOVES',k,n,'of',len(e),'max %.2f'%e.max())
    else: print('MOVES count changed',k)
for k in ma:
    if k in mb and ma[k].shape==mb[k].shape and len(ma[k]) and np.abs(ma[k]-mb[k]).max()>1e-4: print('DEFORMS',k,'max %.2f'%np.abs(ma[k]-mb[k]).max())
mt=[]
for m in list(bpy.data.materials)+list(bpy.data.node_groups):
    for t in (m,getattr(m,'node_tree',None)):
        a=getattr(t,'animation_data',None) if t else None
        if a and (a.action or any('frame' in v.driver.expression for v in a.drivers)): mt.append(m.name)
print('MOVES materials on time',sorted(set(mt)))
