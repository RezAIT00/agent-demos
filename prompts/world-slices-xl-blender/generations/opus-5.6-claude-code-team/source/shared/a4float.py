"""Finds scattered things that hang in the air. No GPU, about 20 s.
blender -b X.blend --python shared/a4float.py -- <cc> [gap=.5] [ground=<name part>,<name part>]
For every instance and every small object: height of its lowest point over whatever is below it (ground meshes first, then a check that nothing else holds it up). Lists by source object: count, worst gap, places."""
import bpy,sys,collections,numpy as np,time
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a=sys.argv[sys.argv.index('--')+1:];cc=a[0];kw=dict(x.split('=') for x in a[1:] if '=' in x);GAP=float(kw.get('gap',.5));t0=time.time();sc=bpy.context.scene;sc.frame_set(int(kw.get('f',860)))
LC=bpy.context.view_layer.layer_collection
def on(l):
    l.exclude=False;l.hide_viewport=False;l.collection.hide_viewport=False
    for c in l.children: on(c)
on(LC);dg=bpy.context.evaluated_depsgraph_get()
G=kw['ground'].split(',') if 'ground' in kw else None;V=[];F=[];n=0;names=[]
for o in bpy.data.objects:
    if o.type!='MESH' or not o.visible_get(): continue
    d=o.dimensions
    if (any(o.name.startswith(g) for g in G) if G else (max(d.x,d.y)>60 and len(o.data.polygons)>200 and len(o.modifiers)==0)):
        m=o.data;v=np.empty(len(m.vertices)*3,'f4');m.vertices.foreach_get('co',v);v=v.reshape(-1,3);M=np.array(o.matrix_world);v=v@M[:3,:3].T+M[:3,3];m.calc_loop_triangles();q=np.empty(len(m.loop_triangles)*3,'i4');m.loop_triangles.foreach_get('vertices',q);V.append(v);F.append(q.reshape(-1,3)+n);n+=len(v);names.append(o.name)
print('FLOAT ground',len(names),names[:14],sum(map(len,F)),'tris');B=BVHTree.FromPolygons(np.concatenate(V).tolist(),np.concatenate(F).tolist());R=collections.defaultdict(list);C=collections.Counter();DN=Vector((0,0,-1));gs=set(names);BU=collections.Counter()
for i in dg.object_instances:
    o=i.object
    if o.type!='MESH' or o.name in gs or i.parent is None and max(o.dimensions)>40: continue
    M=i.matrix_world;P=[M@Vector(c) for c in o.bound_box];z=min(p.z for p in P);c=sum(P,Vector())/8;w=max((p-c).length for p in P)
    if w>25: continue
    src=(i.parent.name if i.parent else o.name)+' > '+o.name;C[src]+=1;h=B.ray_cast(Vector((c.x,c.y,z+2.5)),DN)
    if h[0] is None: continue
    g=z-h[0].z
    if g>GAP:
        u=B.ray_cast(Vector((c.x,c.y,z+2.4)),-DN)
        if g>12 and u[0] is not None and u[3]<40 or g>60: BU[src]+=1;continue
        ok,l,*_=sc.ray_cast(dg,Vector((c.x,c.y,z-.02)),DN)
        if ok and z-l.z<GAP: continue
        R[src].append((round(g,1),[round(q) for q in (c.x,c.y,z)]))
for k,v in sorted(R.items(),key=lambda q:-len(q[1])): v.sort(key=lambda q:-q[0]);print('FLOAT',f'{len(v)}/{C[k]}',k,'| worst',v[:3])
print('FLOAT below ground (harmless):',sum(BU.values()),BU.most_common(6));print('FLOAT done %.0f s'%(time.time()-t0))
