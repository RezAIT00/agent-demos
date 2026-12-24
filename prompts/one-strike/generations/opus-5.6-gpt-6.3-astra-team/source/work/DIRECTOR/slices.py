import bpy, os, numpy as np
f="assets/human/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend"
with bpy.data.libraries.load(os.path.abspath(f)) as (a,b): b.objects=['GEO-body_male_realistic']
o=b.objects[0]; bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
v=np.array([o.matrix_world@x.co for x in o.data.vertices]); v[:,0]-=o.location.x
s=1.75/(v[:,2].max()-v[:,2].min()); v[:,2]-=v[:,2].min(); v*=s
print("scale",s,"bb",v.min(0),v.max(0))
print("LEFT ARM/LEG slices (x>0)")
for z in np.arange(1.70,0.0,-0.05):
    m=abs(v[:,2]-z)<0.015; p=v[m&(v[:,0]>0)]
    if len(p)<4: continue
    xs=np.sort(p[:,0]); gaps=np.where(np.diff(xs)>0.02)[0]
    parts=np.split(xs,gaps+1); out=[]
    for q in parts:
        qq=p[(p[:,0]>=q[0])&(p[:,0]<=q[-1])]; out.append(f"x[{q[0]:.3f},{q[-1]:.3f}] y[{qq[:,1].min():.3f},{qq[:,1].max():.3f}]")
    print(f"z={z:.2f}", " | ".join(out))
h=v[(v[:,0]>0.33)&(v[:,2]<1.0)]; print("hand bb",h.min(0),h.max(0))
