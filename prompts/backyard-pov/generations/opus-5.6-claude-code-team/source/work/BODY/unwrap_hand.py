"""Blender: own UVs for the dense hand. Two islands (back / palm), seam along the finger sides, then packed. Writes hand_uv.npz (per corner)."""
import bpy,numpy as np,sys; R="{{FOLDER}}/"; z=np.load(R+"work/BODY/hand_rest.npz"); v,f,p=z["v"],z["f"],z["posed"]
bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new("h"); me.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new("h",me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
# side test in the scan's spread pose: vertex normal toward viewer (+z in scan 'posed' = palm)
n=np.zeros_like(p); fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
for k in range(3): np.add.at(n,f[:,k],fn)
n/=np.linalg.norm(n,axis=1,keepdims=True)
# smooth normals so the split line is clean; palm normal = area mean of strongly facing palm verts
e=np.unique(np.sort(np.concatenate((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),1),axis=0); m=n.copy()
for _ in range(25):
    a=m.copy(); np.add.at(a,e[:,0],m[e[:,1]]); np.add.at(a,e[:,1],m[e[:,0]]); m=a/np.linalg.norm(a,axis=1,keepdims=True)
fc=m[f].mean(1); s=(fc[:,2]>.12)
# clean the labels (majority over neighbours)
ed={}; 
for i,t in enumerate(f):
    for a,b in((0,1),(1,2),(2,0)): ed.setdefault((min(t[a],t[b]),max(t[a],t[b])),[]).append(i)
pr=np.array([x for x in ed.values() if len(x)==2])
for _ in range(30):
    c=np.zeros(len(f)); k=np.zeros(len(f)); np.add.at(c,pr[:,0],s[pr[:,1]]); np.add.at(c,pr[:,1],s[pr[:,0]]); np.add.at(k,pr[:,0],1); np.add.at(k,pr[:,1],1); s=np.where(c/k>.6,True,np.where(c/k<.4,False,s))
key={tuple(sorted(x.vertices)):x for x in me.edges}
for (a,b),x in ed.items():
    if len(x)==2 and s[x[0]]!=s[x[1]]: key[(a,b)].use_seam=True
me.uv_layers.new(name="hand"); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.unwrap(method="MINIMUM_STRETCH",margin=.004,iterations=40) if "MINIMUM_STRETCH" in bpy.ops.uv.unwrap.get_rna_type().properties["method"].enum_items.keys() else bpy.ops.uv.unwrap(method="ANGLE_BASED",margin=.004)
bpy.ops.object.mode_set(mode="OBJECT"); u=np.empty(len(me.loops)*2,np.float32); me.uv_layers["hand"].data.foreach_get("uv",u); u=u.reshape(-1,3,2)
# density check
A3=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)/2; q=u; Auv=np.abs((q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,2,0]-q[:,0,0])*(q[:,1,1]-q[:,0,1]))/2
d=np.sqrt(Auv/A3)/1000; print("islands palm faces",s.sum(),"back",(~s).sum(),"uv/mm percentiles",np.percentile(d,[1,10,50,90,99]).round(5),"px/mm at 2K",round(float(np.median(d))*2048,1),"fill",round(float(Auv.sum()),2))
np.savez_compressed(R+"work/BODY/hand_uv.npz",uv=u,palm=s)
