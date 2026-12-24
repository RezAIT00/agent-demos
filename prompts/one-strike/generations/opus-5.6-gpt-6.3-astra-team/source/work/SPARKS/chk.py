import sys; sys.path.insert(0,'core'); from common import *
import types, sparks, cam
s=reset(); C=cam.apply('S08'); S=types.SimpleNamespace(scene=s,id='S08',n=72)
sparks.add(S); w=sparks.blowoff(S)
c=append_collection('publish/KATANA.blend','KATANA_A'); sparks.ring(S,[c])
for f in (10,12,14,30,72):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); n=0; vs=[]
    for i in dg.object_instances:
        if i.is_instance: n+=1
    for o in s.objects:
        if o.name.startswith('SPARKS_') and o.type=='MESH': vs.append((o.name,len(o.evaluated_get(dg).to_mesh().vertices)))
        if o.name.endswith('BLADE'):
            m=o.evaluated_get(dg).to_mesh(); vs.append(('ring',max(abs(a.co.x-b.co.x) for a,b in zip(m.vertices,o.data.vertices))))
    print('CHK',f,n,vs)
