import sys, re; sys.path[:0]=['core','work/COURT']
from common import *; import near, math, bmesh, numpy as np
s=reset(); append_collection("publish/COURT.blend","COURT")
src=open("shots/S10.py").read(); i=src.index("def ring_water"); j=src.index("\ndef build"); ns=dict(bpy=bpy,np=np,math=math,HIT=57.6,HIT2=65.4,P1=(-2.51,-3.0),P2=(-2.65,-2.99)); exec(src[i:j],ns)
class S: id="S10"; scene=s
fl=near.prepare(S); w=bpy.data.objects["COURT_WATER"]; rw=ns["ring_water"](S,w,ns["P2"],n=560); print("MEN",near.meniscus(rw))
for f in fl: f.modifiers.new('R','NODES').node_group=rw.modifiers['R'].node_group
for fr in (50,64,80):
    s.frame_set(fr); dg=bpy.context.evaluated_depsgraph_get()
    for o in [rw]+fl:
        e=o.evaluated_get(dg).to_mesh(); a=np.empty(len(e.vertices)*3,'f'); e.vertices.foreach_get("co",a); b=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get("co",b); d=(a-b)[2::3]; print("RING",fr,o.name,"dz %.4f %.4f"%(d.min(),d.max()))
print("LANTERNS",len([o for o in bpy.data.objects if o.get("lantern")]),"mat",rw.data.materials[0].name)
