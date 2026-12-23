"""What still moves? No GPU, about 30 s. blender -b X.blend --python shared/a4alive.py -- <cc> [f=960] [step=6]
Compares every instance and object between two frames, per collection (MAIN, NEAR, FAR): moved / total, largest step. Things that bend without moving (cloth, legs) are compared by their mesh points."""
import bpy,sys,collections,numpy as np
a=sys.argv[sys.argv.index('--')+1:];cc=a[0];kw=dict(x.split('=') for x in a[1:] if '=' in x);f0=int(kw.get('f',960));st=int(kw.get('step',6));sc=bpy.context.scene
def on(l):
    l.exclude=False;l.hide_viewport=False;l.collection.hide_viewport=False
    for c in l.children: on(c)
on(bpy.context.view_layer.layer_collection);W={}
for k in('MAIN','NEAR','FAR'):
    c=bpy.data.collections.get(f'{cc}_{k}')
    if c:
        for o in c.all_objects: W[o.name]=k
def snap(f):
    sc.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();D=collections.defaultdict(list);S={};Q={}
    for i in dg.object_instances:
        o=i.object;p=(i.parent.name if i.parent else o.name);M=np.array(i.matrix_world,dtype='f8')[:3].copy();b=np.array(o.bound_box).mean(0) if o.type=='MESH' else np.zeros(3);M[:,3]+=M[:,:3]@b;D[p].append(M.ravel())
        if o.type=='MESH' and i.is_instance: SR[p].add(o.name)
        if o.type=='MESH' and i.is_instance and o.name not in Q: v=np.empty(len(o.data.vertices)*3,'f4');o.data.vertices.foreach_get('co',v);Q[o.name]=v
        if o.type=='MESH' and not i.is_instance and o.name in W and 0<len(o.data.vertices)<60000 and (o.modifiers or o.data.shape_keys): v=np.empty(len(o.data.vertices)*3,'f4');o.data.vertices.foreach_get('co',v);S[o.name]=v.copy()
    return D,S,Q
SR=collections.defaultdict(set);snap(f0-3);A,Sa,Qa=snap(f0);B,Sb,Qb=snap(f0+st);BD={n for n in Qa if n in Qb and (len(Qa[n])!=len(Qb[n]) or len(Qa[n]) and np.abs(Qa[n]-Qb[n]).max()>1e-4)};R=collections.defaultdict(list)
for p,m in A.items():
    k=W.get(p)
    if not k: continue
    n=B.get(p,[])
    if len(n)!=len(m): R[k].append((len(m),len(m),99.,p+' (count changes)'));continue
    d=np.abs(np.array(m)-np.array(n));t=d[:,[3,7,11]].max(1);r=d.max(1)>1e-4
    if r.any(): R[k].append((int(r.sum()),len(m),round(float(t.max()),2),p))
    elif p in Sa and p in Sb and (len(Sa[p])!=len(Sb[p]) or np.abs(Sa[p]-Sb[p]).max()>1e-4): R[k].append((1,1,0.,p+' (bends)'))
for p,n in SR.items():
    if W.get(p) and n&BD: R[W[p]].append((len(n&BD),len(n),0.,p+' (its sources bend, %d points)'%sum(len(Qa[q])//3 for q in n&BD)))
print(f'ALIVE {cc} meshes that change between the frames:',len(BD),'instanced sources with',sum(len(Qa[q])//3 for q in BD),'points;',sum(1 for v in R.values() for q in v if '(bends)' in q[3]),'single meshes with',sum(len(Sa[q[3][:-8]])//3 for v in R.values() for q in v if '(bends)' in q[3]),'points')
for k,v in R.items(): v.sort(key=lambda q:-q[2]);print(f'ALIVE {cc} {k} f{f0}: {len(v)} things move:',', '.join(f'{p} {a}/{b} {t}m' for a,b,t,p in v))
